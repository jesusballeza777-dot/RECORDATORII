// El reto de la semana: una sola invitación, distinta cada semana, que se cumple con lo mismo de siempre.
// Regla pura y sin guardar nada: el reto sale del lunes de esa semana y el avance, de las marcas y los pendientes hechos.
// No hay castigo por no hacerlo: un reto que no se cumple simplemente se va con su semana.
// Desde la 0.13.0 cada semana trae dos para elegir. El primero es el de siempre: si no se elige, ese queda, y las
// semanas de antes (que no tuvieron elección) conservan su reto y sus medallas.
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
  return armar(esperadas > 0 ? ORDEN[turnoDe(lunes)]! : "pendientes", esperadas);
}

const turnoDe = (lunes: string): number => {
  const n = Math.floor(diasDeUnDiaAOtro(LUNES_CERO, lunes) / 7);
  return ((n % ORDEN.length) + ORDEN.length) % ORDEN.length;
};

export const CLAVES_DE_RETO: readonly ClaveDeReto[] = ["dias", "marcas", "pendientes", "redonda"];

/**
 * Los retos de esa semana: el de siempre y otro distinto para elegir. El segundo va dos turnos adelante, así no repite
 * el de la semana que sigue. Sin objetivos solo hay uno (el de pendientes): no hay nada que elegir.
 */
export function retosPosibles(lunes: string, esperadas: number): Reto[] {
  const primero = retoDe(lunes, esperadas);
  if (esperadas <= 0) return [primero];
  return [primero, armar(ORDEN[(turnoDe(lunes) + 2) % ORDEN.length]!, esperadas)];
}

/** El reto que vale esa semana: el elegido, si es uno de los dos; si no se eligió (o ya no aplica), el de siempre. */
export const retoElegido = (lunes: string, esperadas: number, clave: string | null | undefined): Reto =>
  retosPosibles(lunes, esperadas).find((r) => r.clave === clave) ?? retoDe(lunes, esperadas);

function armar(clave: ClaveDeReto, esperadas: number): Reto {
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
