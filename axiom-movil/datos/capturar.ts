// De la propuesta confirmada a la base. La clave de la tarea sale de la sesión: repetir el guardado no crea otra.
import { claveDeTarea, type Sesion } from "../nucleo/captura.ts";
import type { Base } from "./base.ts";
import { ejecutar, type Resultado } from "./ordenes.ts";

export interface TareaPorGuardar {
  titulo: string;
  dia: string;
  aviso: string | null;
  meta?: string | null;
}

/** Guarda la tarea n de una sesión. Llamarla dos veces con lo mismo deja una sola ficha y un solo renglón de historial. */
export function guardarCaptura(b: Base, s: Pick<Sesion, "id" | "origen" | "zona">, t: TareaPorGuardar, ahora: string, n = 0): Resultado & { ficha: string } {
  const id = claveDeTarea(s, n);
  const r = ejecutar(b, id, { tipo: "alta", titulo: t.titulo, dia: t.dia, aviso: t.aviso, meta: t.meta ?? null, origen: s.origen, zona: s.zona }, ahora);
  return { ...r, ficha: id };
}

/** «Deshacer»: una operación compensatoria con su propio renglón de historial. Repetirla no hace nada más. */
export const deshacerCaptura = (b: Base, ficha: string, ahora: string): Resultado => ejecutar(b, `deshacer:${ficha}`, { tipo: "deshacer", id: ficha }, ahora);

/** Registra una medición dictada. La clave sale de la sesión: dos reintentos suman una sola vez. */
export const guardarMedicion = (b: Base, s: Pick<Sesion, "id" | "origen">, meta: string, modo: "total" | "incremento", cantidad: number, ahora: string): Resultado =>
  ejecutar(b, `medir:${s.id}`, { tipo: "medir", meta, modo, cantidad, origen: s.origen }, ahora);
