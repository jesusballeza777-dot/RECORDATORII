// «Pares» (0.17.0): ocho parejas boca abajo; se voltean de dos en dos. Sin reloj y sin prisa: es el juego tranquilo,
// y el único que no se mueve solo (sirve igual con «reducir movimiento»). Regla pura.
import { LADO_DE_PREMIO } from "./criaturas.ts";

export const LADO_DE_CARTA = LADO_DE_PREMIO;
/** Los dibujos que pueden salir (son premios que ya existen en Nemi). Se usan ocho por partida. */
const BARAJA = ["manzana", "estrella", "corazon", "luna", "sol", "gota", "libro", "pesa", "loto", "hoja", "moneda", "tenis"] as const;
export const PAREJAS = 8;

export interface Carta {
  premio: string;
  vista: boolean;
  hallada: boolean;
}

export interface Pares {
  cartas: Carta[];
  intentos: number;
  halladas: number;
  /** La primera carta volteada de este intento. */
  primera: number | null;
  /** Dos cartas que no son pareja, a la vista hasta que se escondan (`esconder`). */
  espera: readonly [number, number] | null;
  fin: boolean;
}

function azar(e: { azar: number }): number {
  e.azar = (e.azar + 0x6d2b79f5) | 0;
  let t = Math.imul(e.azar ^ (e.azar >>> 15), 1 | e.azar);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function barajar<T>(lista: T[], e: { azar: number }): T[] {
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(azar(e) * (i + 1));
    [lista[i], lista[j]] = [lista[j]!, lista[i]!];
  }
  return lista;
}

export function nuevosPares(semilla: number): Pares {
  const e = { azar: semilla | 0 };
  const elegidos = barajar([...BARAJA], e).slice(0, PAREJAS);
  const cartas = barajar([...elegidos, ...elegidos], e).map((premio) => ({ premio, vista: false, hallada: false }));
  return { cartas, intentos: 0, halladas: 0, primera: null, espera: null, fin: false };
}

/** Voltea una carta. Si había dos esperando a esconderse, primero se esconden. No cambia el juego que recibe. */
export function voltear(p: Pares, i: number): Pares {
  const antes = p.espera ? esconder(p) : p;
  const c = antes.cartas[i];
  if (antes.fin || !c || c.vista || c.hallada) return antes;
  const cartas = antes.cartas.map((x, k) => (k === i ? { ...x, vista: true } : x));
  if (antes.primera === null) return { ...antes, cartas, primera: i };
  const otra = antes.primera;
  const intentos = antes.intentos + 1;
  if (cartas[otra]!.premio === c.premio) {
    const halladas = antes.halladas + 1;
    return { ...antes, cartas: cartas.map((x, k) => (k === i || k === otra ? { ...x, hallada: true } : x)), intentos, halladas, primera: null, fin: halladas === PAREJAS };
  }
  return { ...antes, cartas, intentos, primera: null, espera: [otra, i] };
}

/** Esconde las dos que no eran pareja. */
export function esconder(p: Pares): Pares {
  if (!p.espera) return p;
  const [a, b] = p.espera;
  return { ...p, cartas: p.cartas.map((x, k) => (k === a || k === b ? { ...x, vista: false } : x)), espera: null };
}

/** De 100 (sin un solo error) hacia abajo: seis puntos menos por cada intento de más. Nunca menos de 10. */
export const puntosDePares = (intentos: number): number => Math.max(10, 100 - 6 * Math.max(0, intentos - PAREJAS));
