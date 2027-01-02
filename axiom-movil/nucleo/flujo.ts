// La respuesta de Claude llegando poco a poco (0.14.0). La API la manda en trozos («eventos») y aquí se arma, trozo a
// trozo, la misma contestación que se habría recibido de un jalón. Regla pura: no hay red ni reloj; la red vive en
// nativo/claude.ts, que solo le pasa el texto conforme llega.
//
// Lo que cuida:
//  - Un trozo puede cortar un evento a la mitad: se guarda lo incompleto hasta que llega el resto.
//  - Los bloques de razonamiento se conservan enteros, con su firma, porque hay que regresarlos tal cual.
//  - Lo que Claude pide guardar llega como JSON en pedacitos: solo se acepta si al final es un JSON completo.
//    Uno cortado se descarta; jamás se propone algo a medias.
//  - Si la transmisión se corta antes del final, no hay respuesta: no se da por bueno un texto incompleto.
import type { Bloque, Contestacion } from "./orquesta.ts";
import { leerContestacion, usoDeLaRespuesta } from "./peticion.ts";

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const cadena = (x: unknown): string => (typeof x === "string" ? x : "");

export interface Armador {
  /** Un trozo de texto tal como llegó de la red. */
  recibir(trozo: string): void;
  /** Lo que se lleva escrito de la respuesta, para enseñarlo mientras llega. */
  texto(): string;
  /** Al cerrarse la transmisión: la contestación completa, o por qué no la hay. */
  terminar(): Contestacion;
}

export function armadorDeFlujo(alTexto?: (texto: string) => void): Armador {
  let pendiente = "";
  const bloques: (Record<string, unknown> | null)[] = [];
  const parciales = new Map<number, string>();
  let uso: Record<string, unknown> = {};
  let paro: string | null = null;
  let completo = false;
  let falla: string | null = null;
  let avisado = "";

  const texto = (): string =>
    bloques
      .filter((b): b is Record<string, unknown> => !!b && b.type === "text" && typeof b.text === "string" && b.text !== "")
      .map((b) => b.text as string)
      .join("\n\n");

  const avisar = (): void => {
    if (!alTexto) return;
    const t = texto();
    if (t === avisado) return;
    avisado = t;
    alTexto(t);
  };

  const atender = (e: Record<string, unknown>): void => {
    if (completo) return; // después del final ya no se escucha nada
    const indice = typeof e.index === "number" && Number.isInteger(e.index) && e.index >= 0 && e.index < 200 ? e.index : -1;
    switch (e.type) {
      case "message_start": {
        const m = esObjeto(e.message) ? e.message : {};
        if (esObjeto(m.usage)) uso = { ...uso, ...m.usage };
        return;
      }
      case "content_block_start": {
        if (indice < 0 || !esObjeto(e.content_block) || typeof e.content_block.type !== "string") return;
        bloques[indice] = { ...e.content_block };
        if (e.content_block.type === "tool_use") parciales.set(indice, "");
        return avisar();
      }
      case "content_block_delta": {
        const b = indice >= 0 ? bloques[indice] : null;
        if (!b || !esObjeto(e.delta)) return;
        const d = e.delta;
        if (d.type === "text_delta") b.text = cadena(b.text) + cadena(d.text);
        else if (d.type === "input_json_delta") parciales.set(indice, (parciales.get(indice) ?? "") + cadena(d.partial_json));
        else if (d.type === "thinking_delta") b.thinking = cadena(b.thinking) + cadena(d.thinking);
        else if (d.type === "signature_delta") b.signature = cadena(b.signature) + cadena(d.signature);
        else if (d.type === "citations_delta" && d.citation !== undefined) b.citations = [...(Array.isArray(b.citations) ? b.citations : []), d.citation];
        return avisar();
      }
      case "content_block_stop": {
        const b = indice >= 0 ? bloques[indice] : null;
        if (!b || !parciales.has(indice)) return;
        const crudo = parciales.get(indice)!;
        parciales.delete(indice);
        try {
          const entrada: unknown = crudo.trim() ? JSON.parse(crudo) : {};
          if (!esObjeto(entrada)) throw new Error("no es un objeto");
          b.input = entrada;
        } catch {
          bloques[indice] = null; // lo que pidió llegó cortado o mal formado: no se usa
        }
        return;
      }
      case "message_delta": {
        if (esObjeto(e.delta) && typeof e.delta.stop_reason === "string") paro = e.delta.stop_reason;
        if (esObjeto(e.usage)) uso = { ...uso, ...e.usage };
        return;
      }
      case "message_stop":
        completo = true;
        return;
      case "error":
        falla = esObjeto(e.error) && typeof e.error.type === "string" ? e.error.type.slice(0, 40) : "api_error";
        return;
      default:
        return; // «ping» y lo que la API agregue después: se deja pasar
    }
  };

  /** Un evento completo: sus renglones «data:» juntos son un JSON. Los demás renglones no hacen falta. */
  const evento = (crudo: string): void => {
    const datos = crudo
      .split("\n")
      .filter((r) => r.startsWith("data:"))
      .map((r) => r.slice(5).replace(/^ /, ""))
      .join("\n");
    if (!datos) return;
    try {
      const e: unknown = JSON.parse(datos);
      if (esObjeto(e)) atender(e);
    } catch {
      /* un evento ilegible no tumba la respuesta: si faltaba algo, «terminar» lo notará */
    }
  };

  return {
    recibir(trozo) {
      if (completo || !trozo) return;
      pendiente = (pendiente + trozo).replace(/\r\n/g, "\n");
      // Un \r suelto al final puede ser la mitad de un \r\n: se espera al siguiente trozo.
      let corte = pendiente.indexOf("\n\n");
      while (corte >= 0) {
        evento(pendiente.slice(0, corte));
        pendiente = pendiente.slice(corte + 2);
        corte = pendiente.indexOf("\n\n");
      }
    },
    texto,
    terminar() {
      if (!completo && pendiente.trim()) evento(pendiente);
      pendiente = "";
      if (falla && !completo) return leerContestacion(500, { error: { type: falla } });
      if (!completo) return { ok: false, motivo: "sin_red", detalle: "flujo_cortado" };
      // Un bloque que pedía guardar algo y nunca cerró tampoco se usa.
      const listos = bloques.filter((b, i): b is Record<string, unknown> => !!b && !parciales.has(i)) as unknown as Bloque[];
      return { ok: true, bloques: listos, paro: paro ?? "end_turn", uso: usoDeLaRespuesta(uso) };
    },
  };
}

/** El texto a medias, listo para enseñarse: sin las marcas de fuente ([c1]), que al final se acomodan y numeran. */
export const textoDeAvance = (t: string): string =>
  t
    .replace(/\s?\[c\d+\]/g, "")
    .replace(/\s?\[c?\d*$/, "")
    .trimStart();
