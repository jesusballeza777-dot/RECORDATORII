// Claude en la vista previa del navegador: NUNCA se conecta a internet. Es un doble que contesta siempre lo mismo para
// poder ver las pantallas y probarlas: ?claude=simulado contesta; ?claude=caido falla como si no hubiera internet.
// Lo que «contesta» sale de lo mismo que se le mandó (la primera fuente), así que no inventa datos.
import type { Bloque, Contestacion, Llamada, Llamar } from "../nucleo/orquesta";
import type { Modelo } from "../nucleo/modelos";
import type { ArchivoParaLeer } from "../nucleo/peticion";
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
  const entrada = fichas(l.sistema + JSON.stringify(l.mensajes));
  const dice = (text: string): Contestacion => ({ ok: true, bloques: [{ type: "text", text }], paro: "end_turn", uso: { entrada, salida: fichas(text) } });
  if (typeof ultimo.content !== "string") return dice("Lo dejé listo para que lo apruebes. No guardo nada hasta que digas que sí.");
  const frase = (/La persona dice:\n([\s\S]*)$/.exec(ultimo.content)?.[1] ?? ultimo.content).trim();
  const dato = /<dato id="c1"[^>]*>\n?([\s\S]*?)\n?<\/dato>/.exec(ultimo.content)?.[1]?.trim();
  const hoy = /\((\d{4}-\d{2}-\d{2})\)/.exec(l.sistema)?.[1];
  if (/prop[oó]n(?:me)? un pendiente/i.test(frase) && hoy) {
    const bloque: Bloque = { type: "tool_use", id: "doble-1", name: "proponer_pendiente", input: { titulo: "Revisar lo que platicamos", dia: hoy, hora: null, ...(dato ? { cita: 1 } : {}) } };
    return { ok: true, bloques: [bloque], paro: "tool_use", uso: { entrada, salida: 40 } };
  }
  if (dato) return dice(`Según lo que guardaste: ${dato.split(/(?<=[.!?])\s+|\n/)[0]!.slice(0, 220)} [c1]`);
  if (/s[uú]per|lista/i.test(frase)) return dice("Va una lista base para el súper: fruta, verdura, huevo, leche, tortillas, arroz y frijol. Dime «hazme una lista del súper: …» con lo tuyo y la dejo lista para guardar.");
  return dice("Soy el Claude de mentira de la vista previa: en tu teléfono aquí contesta el Claude de verdad, con tu llave.");
}

export const llamarAClaude: Llamar = async (l) => {
  if (!leerLlaveDeClaude()) return { ok: false, motivo: "llave" };
  recibido.llamadas.push(l);
  await espera(250);
  if (previa.claude === "caido") return { ok: false, motivo: "sin_red" };
  return contestar(l);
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
