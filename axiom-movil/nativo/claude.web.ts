// Claude en la vista previa del navegador: NUNCA se conecta a internet. Es un doble que contesta siempre lo mismo para
// poder ver las pantallas y probarlas: ?claude=simulado contesta; ?claude=caido falla como si no hubiera internet.
// Lo que «contesta» sale de lo mismo que se le mandó (la primera fuente), así que no inventa datos.
import type { Bloque, Contestacion, Llamada, Llamar } from "../nucleo/orquesta";
import type { Modelo } from "../nucleo/modelos";
import type { ArchivoParaLeer } from "../nucleo/peticion";
import { armadorDeFlujo } from "../nucleo/flujo";
import { previa } from "./previa.web";
import { leerLlaveDeClaude } from "./secreto";

export const hayInternetEnEstaInstalacion = (): boolean => true;

/** Lo que el doble recibió, para que las pruebas de pantalla vean qué habría salido del teléfono. */
const recibido: { llamadas: Llamada[]; lecturas: { clase: string; tipo: string; bytes: number }[] } = { llamadas: [], lecturas: [] };
(globalThis as unknown as { axiom: { claude: typeof recibido } }).axiom.claude = recibido;

const fichas = (t: string): number => Math.ceil(t.length / 4);
const espera = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function contestar(l: Llamada): Contestacion {
  const ultimo = l.mensajes[l.mensajes.length - 1]!;
  const entrada = fichas(l.sistema + (l.momento ?? "") + JSON.stringify(l.mensajes));
  const dice = (text: string): Contestacion => ({ ok: true, bloques: [{ type: "text", text }], paro: "end_turn", uso: { entrada, salida: fichas(text) } });
  if (typeof ultimo.content !== "string") return dice("Lo dejé listo para que lo apruebes. No guardo nada hasta que digas que sí.");
  const frase = (/La persona dice:\n([\s\S]*)$/.exec(ultimo.content)?.[1] ?? ultimo.content).trim();
  const dato = /<dato id="c1"[^>]*>\n?([\s\S]*?)\n?<\/dato>/.exec(ultimo.content)?.[1]?.trim();
  const hoy = /\((\d{4}-\d{2}-\d{2})\)/.exec(l.momento ?? l.sistema)?.[1];
  if (/prop[oó]n(?:me)? un pendiente/i.test(frase) && hoy) {
    const bloque: Bloque = { type: "tool_use", id: "doble-1", name: "proponer_pendiente", input: { titulo: "Revisar lo que platicamos", dia: hoy, hora: null, ...(dato ? { cita: 1 } : {}) } };
    return { ok: true, bloques: [bloque], paro: "tool_use", uso: { entrada, salida: 40 } };
  }
  if (dato) return dice(`Según lo que guardaste: ${dato.split(/(?<=[.!?])\s+|\n/)[0]!.slice(0, 220)} [c1]`);
  if (/s[uú]per|lista/i.test(frase)) return dice("Va una lista base para el súper: fruta, verdura, huevo, leche, tortillas, arroz y frijol. Dime «hazme una lista del súper: …» con lo tuyo y la dejo lista para guardar.");
  return dice("Soy el Claude de mentira de la vista previa: en tu teléfono aquí contesta el Claude de verdad, con tu llave.");
}

/**
 * La contestación del doble, escrita como la mandaría la API por partes (eventos de texto). Así la vista previa ejercita
 * el mismo armador que usa el teléfono, sin tocar internet.
 */
function comoFlujo(c: Extract<Contestacion, { ok: true }>): string {
  const e = (x: Record<string, unknown>): string => `event: ${String(x.type)}\ndata: ${JSON.stringify(x)}\n\n`;
  let t = e({ type: "message_start", message: { usage: { input_tokens: c.uso.entrada, output_tokens: 1 } } });
  c.bloques.forEach((b, index) => {
    if (b.type === "text" && typeof (b as { text?: unknown }).text === "string") {
      const texto = (b as { text: string }).text;
      t += e({ type: "content_block_start", index, content_block: { type: "text", text: "" } });
      for (let i = 0; i < texto.length; i += 9) t += e({ type: "content_block_delta", index, delta: { type: "text_delta", text: texto.slice(i, i + 9) } });
    } else if (b.type === "tool_use") {
      const u = b as { id: string; name: string; input: unknown };
      const json = JSON.stringify(u.input);
      t += e({ type: "content_block_start", index, content_block: { type: "tool_use", id: u.id, name: u.name, input: {} } });
      for (let i = 0; i < json.length; i += 11) t += e({ type: "content_block_delta", index, delta: { type: "input_json_delta", partial_json: json.slice(i, i + 11) } });
    } else t += e({ type: "content_block_start", index, content_block: b });
    t += e({ type: "content_block_stop", index });
  });
  return t + e({ type: "message_delta", delta: { stop_reason: c.paro }, usage: { output_tokens: c.uso.salida } }) + e({ type: "message_stop" });
}

export const llamarAClaude: Llamar = async (l, alTexto) => {
  if (!leerLlaveDeClaude()) return { ok: false, motivo: "llave" };
  recibido.llamadas.push(l);
  await espera(250);
  if (previa.claude === "caido") return { ok: false, motivo: "sin_red" };
  const c = contestar(l);
  if (!alTexto || !c.ok) return c;
  // Por partes, en trozos que cortan los eventos donde caiga, con una pausa chica entre uno y otro para que se vea llegar.
  const flujo = comoFlujo(c);
  const armador = armadorDeFlujo(alTexto);
  const paso = Math.max(40, Math.ceil(flujo.length / 6));
  for (let i = 0; i < flujo.length; i += paso) {
    armador.recibir(flujo.slice(i, i + paso));
    await espera(110);
  }
  return armador.terminar();
};

const RECIBO_FICTICIO = `=== página 1 ===
Comisión Ficticia de Luz
Recibo del periodo noviembre-diciembre
Titular: Persona de Prueba
Total a pagar: $684.00
Fecha límite de pago: 20 de enero de 2027
Número de servicio: 123 456 789 012
CONFIANZA: alta`;

export async function leerConClaude(archivo: ArchivoParaLeer, _modelo: Modelo, _plazo: number): Promise<Contestacion> {
  if (!leerLlaveDeClaude()) return { ok: false, motivo: "llave" };
  recibido.lecturas.push({ clase: archivo.clase, tipo: archivo.tipo, bytes: Math.floor((archivo.base64.length * 3) / 4) });
  await espera(250);
  if (previa.claude === "caido") return { ok: false, motivo: "sin_red" };
  return { ok: true, bloques: [{ type: "text", text: RECIBO_FICTICIO }], paro: "end_turn", uso: { entrada: 1800, salida: fichas(RECIBO_FICTICIO) } };
}

export async function probarLlave(_llave: string): Promise<Contestacion> {
  await espera(250);
  if (previa.claude === "caido") return { ok: false, motivo: "sin_red" };
  return { ok: true, bloques: [{ type: "text", text: "listo" }], paro: "end_turn", uso: { entrada: 20, salida: 2 } };
}
