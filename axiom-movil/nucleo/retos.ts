// El reto de la semana: una sola invitación, distinta cada semana, que se cumple con lo mismo de siempre.
// Regla pura y sin guardar nada: el reto sale del lunes de esa semana y el avance, de las marcas y los pendientes hechos.
// No hay castigo por no hacerlo: un reto que no se cumple simplemente se va con su semana.
import { diasDeUnDiaAOtro } from "../dominio/fechas.ts";

export type ClaveDeReto = "dias" | "marcas" | "pendientes" | "redonda";

export interface Reto {
  clave: ClaveDeReto;
  titulo: string;
  meta: number;
}

/** Lo que pasó en una semana, de lunes a domingo. */
export interface SemanaDeReto {
  /** Días distintos en los que se marcó al menos un objetivo. */
  dias: number;
  /** Marcas de objetivos (una por objetivo y día). */
  marcas: number;
  /** Pendientes hechos. */
  pendientes: number;
  /** Objetivos cuya semana quedó cumplida. */
  redondas: number;
}

export const SEMANA_VACIA: SemanaDeReto = { dias: 0, marcas: 0, pendientes: 0, redondas: 0 };

const ORDEN: readonly ClaveDeReto[] = ["dias", "pendientes", "redonda", "marcas"];
const entre = (v: number, minimo: number, maximo: number): number => Math.max(minimo, Math.min(maximo, v));
/** Un lunes de referencia para contar semanas. */
const LUNES_CERO = "2024-01-01";

/**
 * El reto de esa semana. `esperadas` es cuántas marcas pide en total la semana según los objetivos de la persona:
 * el reto nunca pide más de lo que su propio plan permite. Sin objetivos, el reto es de pendientes.
 */
export function retoDe(lunes: string, esperadas: number): Reto {
  const n = Math.floor(diasDeUnDiaAOtro(LUNES_CERO, lunes) / 7);
  const clave: ClaveDeReto = esperadas > 0 ? ORDEN[((n % ORDEN.length) + ORDEN.length) % ORDEN.length]! : "pendientes";
  if (clave === "dias") {
    const meta = entre(esperadas, 2, 5);
    return { clave, meta, titulo: `Cumple algo en ${meta} días distintos` };
  }
  if (clave === "marcas") {
    const meta = entre(Math.ceil(esperadas * 0.8), 2, 10);
    return { clave, meta, titulo: `Marca ${meta} veces tus objetivos` };
  }
  if (clave === "redonda") return { clave, meta: 1, titulo: "Cumple la semana completa de un objetivo" };
  return { clave, meta: 7, titulo: "Cierra 7 pendientes" };
}

/** Cuánto lleva la semana de ese reto. Nunca pasa de la meta. */
export const avanceDelReto = (r: Reto, s: SemanaDeReto): number => Math.min(r.meta, r.clave === "dias" ? s.dias : r.clave === "marcas" ? s.marcas : r.clave === "redonda" ? s.redondas : s.pendientes);

export const retoCumplido = (r: Reto, s: SemanaDeReto): boolean => avanceDelReto(r, s) >= r.meta;

/** Cada cuántas semanas de objetivo cumplidas llega un trofeo. */
export const SEMANAS_POR_TROFEO = 4;
