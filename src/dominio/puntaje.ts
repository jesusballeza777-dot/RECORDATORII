// F05 · H05.4 Puntaje ponderado opcional (15.4). Viene apagado. Ordena pendientes; no se usa para evaluar personas.
// Casos a mano: docs/CASOS-F05.md (9A a 9C).

/** Los seis criterios, en el orden del documento, con su peso. Los pesos suman 100. */
export const PESOS = { impacto: 30, urgencia: 20, economico: 15, riesgo: 15, libera: 10, directivo: 10 } as const;
export type Criterio = keyof typeof PESOS;
export const CRITERIOS = Object.keys(PESOS) as Criterio[];
/** Cada valor va de 0 a 5. null = todavia no se dice. */
export const VALOR_MAXIMO = 5;
export type Valores = Record<Criterio, number | null>;
export const SIN_VALORES: Valores = { impacto: null, urgencia: null, economico: null, riesgo: null, libera: null, directivo: null };

/** Puntos = suma de peso × valor ÷ 5 (de 0 a 100). Si falta un valor: null, que es «sin calificar». */
export function puntaje(v: Partial<Record<Criterio, number | null | undefined>>): number | null {
  let s = 0;
  for (const k of CRITERIOS) {
    const x = v[k];
    if (x === undefined || x === null) return null;                     // «sin calificar»
    s += (PESOS[k] * x) / VALOR_MAXIMO;
  }
  return s;
}

/** Cuantos de los seis valores ya estan puestos. */
export const valoresPuestos = (v: Partial<Record<Criterio, number | null | undefined>>): number => CRITERIOS.filter((k) => typeof v[k] === 'number').length;

/**
 * Orden por puntaje: primero lo calificado, de mas a menos puntos; despues lo «sin calificar».
 * `lista` llega en su orden por fecha, y ese orden decide los empates y el lugar de lo que no tiene puntos.
 */
export function ordenarPorPuntaje<T>(lista: readonly T[], puntosDe: (x: T) => number | null): T[] {
  return lista.map((x, i) => ({ x, i, p: puntosDe(x) }))
    .sort((a, b) => (a.p === null ? (b.p === null ? a.i - b.i : 1) : b.p === null ? -1 : b.p - a.p || a.i - b.i))
    .map((y) => y.x);
}
