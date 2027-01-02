// La única puerta de Nemi hacia internet: la API de Claude (Anthropic). Solo existe en la variante «nube»; la variante
// «local» se compila sin permiso de internet y aquí se contesta «sin_red» sin intentar nada.
// Nada sale si el dueño no encendió Claude en Ajustes y no guardó su llave. No hay telemetría ni otro destino.
import { fetch as pedirPorPartes } from "expo/fetch";
import type { Contestacion, Llamada, Llamar } from "../nucleo/orquesta";
import { armadorDeFlujo } from "../nucleo/flujo";
import type { Modelo } from "../nucleo/modelos";
import { cabecerasDe, cuerpoDe, cuerpoDeLectura, DIRECCION_DE_CLAUDE, leerContestacion, type ArchivoParaLeer } from "../nucleo/peticion";
import { variante } from "./diagnostico";
import { leerLlaveDeClaude } from "./secreto";

/** false en la variante sin internet: ahí Claude no se puede encender. */
export const hayInternetEnEstaInstalacion = (): boolean => variante() !== "local";

async function enviar(llave: string, modelo: Modelo, cuerpo: (minimo: boolean) => Record<string, unknown>, plazo: number): Promise<Contestacion> {
  if (!hayInternetEnEstaInstalacion()) return { ok: false, motivo: "sin_red" };
  const intento = async (minimo: boolean): Promise<Contestacion> => {
    const control = new AbortController();
    const corte = setTimeout(() => control.abort(), Math.max(1000, plazo));
    try {
      const r = await fetch(DIRECCION_DE_CLAUDE, { method: "POST", headers: cabecerasDe(llave, modelo, minimo), body: JSON.stringify(cuerpo(minimo)), signal: control.signal });
      let json: unknown = null;
      try {
        json = await r.json();
      } catch {
        json = null;
      }
      return leerContestacion(r.status, json);
    } catch {
      return { ok: false, motivo: control.signal.aborted ? "tiempo" : "sin_red" };
    } finally {
      clearTimeout(corte);
    }
  };
  const primero = await intento(false);
  // Si la API no aceptó algo opcional del cuerpo, se intenta una sola vez con lo mínimo.
  return !primero.ok && primero.motivo === "pedido" ? intento(true) : primero;
}

/**
 * La misma pregunta, pero pidiendo la respuesta por partes para enseñarla mientras llega (0.14.0). Usa el «fetch» de
 * Expo, que sí entrega la respuesta conforme llega (el de React Native la entrega hasta el final).
 * Devuelve null cuando ni siquiera pudo empezar o la API no aceptó el pedido así: entonces se usa el camino de siempre,
 * que no ha cobrado nada. Una vez que la respuesta empezó a llegar ya no se repite: o se completa, o se dice que se cortó.
 */
async function enviarPorPartes(llave: string, l: Llamada, alTexto: (texto: string) => void): Promise<Contestacion | null> {
  if (!hayInternetEnEstaInstalacion()) return { ok: false, motivo: "sin_red" };
  if (typeof TextDecoder === "undefined") return null;
  const control = new AbortController();
  const corte = setTimeout(() => control.abort(), Math.max(1000, l.plazo));
  let empezo = false;
  try {
    const r = await pedirPorPartes(DIRECCION_DE_CLAUDE, { method: "POST", headers: { ...cabecerasDe(llave, l.modelo), accept: "text/event-stream" }, body: JSON.stringify(cuerpoDe(l, false, true)), signal: control.signal });
    if (!r.ok) {
      let json: unknown = null;
      try {
        json = await r.json();
      } catch {
        json = null;
      }
      const falla = leerContestacion(r.status, json);
      // «pedido»: a la API no le gustó algo del cuerpo. El camino de siempre lo reintenta con lo mínimo.
      return !falla.ok && falla.motivo === "pedido" ? null : falla;
    }
    empezo = true;
    // Si el plazo se venció justo cuando llegaban las cabeceras, el «fetch» de Expo ya no entrega nada y la lectura se
    // quedaría esperando para siempre: se corta aquí.
    if (control.signal.aborted) return { ok: false, motivo: "tiempo" };
    const armador = armadorDeFlujo(alTexto);
    const lector = r.body?.getReader();
    if (!lector) {
      armador.recibir(await r.text());
      return armador.terminar();
    }
    const aTexto = new TextDecoder("utf-8");
    for (;;) {
      const { done, value } = await lector.read();
      if (done) break;
      if (value) armador.recibir(aTexto.decode(value, { stream: true }));
    }
    armador.recibir(aTexto.decode());
    return armador.terminar();
  } catch {
    if (control.signal.aborted) return { ok: false, motivo: "tiempo" };
    return empezo ? { ok: false, motivo: "sin_red", detalle: "flujo_cortado" } : null;
  } finally {
    clearTimeout(corte);
  }
}

/** Una vuelta de plática. Sin llave guardada no se intenta. Si quien llama quiere ver la respuesta mientras llega, se pide por partes. */
export const llamarAClaude: Llamar = async (l, alTexto) => {
  const llave = leerLlaveDeClaude();
  if (!llave) return { ok: false, motivo: "llave" };
  if (alTexto) {
    const r = await enviarPorPartes(llave, l, alTexto);
    if (r) return r;
    alTexto(""); // no se pudo por partes: lo que se haya enseñado se borra y se pide de un jalón
  }
  return enviar(llave, l.modelo, (minimo) => cuerpoDe(l, minimo), l.plazo);
};

/** Copia a texto un PDF o una foto. Solo se llama después de que la persona aprobó mandar ese papel. */
export function leerConClaude(archivo: ArchivoParaLeer, modelo: Modelo, plazo: number): Promise<Contestacion> {
  const llave = leerLlaveDeClaude();
  if (!llave) return Promise.resolve({ ok: false, motivo: "llave" });
  return enviar(llave, modelo, (minimo) => cuerpoDeLectura(modelo, archivo, minimo), plazo);
}

/** Prueba una llave con la pregunta más chica posible (cuesta una fracción de centavo). No la guarda. */
export function probarLlave(llave: string): Promise<Contestacion> {
  const modelo: Modelo = "claude-haiku-5-5";
  return enviar(llave, modelo, (minimo) => cuerpoDe({ modelo, sistema: "Contesta solo con la palabra: listo", mensajes: [{ role: "user", content: "¿Listo?" }], herramientas: [], salidaMaxima: 64, esfuerzo: "low", plazo: 20_000 }, minimo), 20_000);
}
