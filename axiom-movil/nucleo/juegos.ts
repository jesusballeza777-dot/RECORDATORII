// Los juegos del compañero (0.17.0): cuáles hay, qué medalla da cada marca, el reto de hoy y el empujón que da lo que
// cumples. El dueño pidió «casi casi un juego dinámico con el personaje… excepcional».
// Regla pura: no conoce React, reloj ni base. Las partidas llegan ya leídas del historial.
//
// Lo que se decidió a propósito:
// - Jugar NO cambia las barras del compañero, ni su energía, ni marca hábitos: eso solo lo mueve lo que cumples.
// - Al revés sí: lo que cumples hoy le da un empujón en el juego (un corazón o cinco segundos más, hasta dos).
// - No hay monedas, anuncios, vidas que se recargan con el tiempo ni rachas diarias que se rompen: se juega cuando se quiere.

import { puntosPor } from "./carrera.ts";
import { PAREJAS, puntosDePares } from "./pares.ts";

export type ClaveDeJuego = "carrera" | "cosecha" | "pares";

export interface Juego {
  clave: ClaveDeJuego;
  nombre: string;
  resumen: string;
  /** Cómo se juega, en dos o tres renglones. */
  como: readonly string[];
  /** Puntos para bronce, plata y oro. */
  medallas: readonly [number, number, number];
  /** El dibujo (un premio) que lo representa. */
  dibujo: string;
  /** false = no se mueve solo: sirve igual con «reducir movimiento». */
  seMueve: boolean;
}

export const JUEGOS: readonly Juego[] = [
  {
    clave: "carrera",
    nombre: "A brincar",
    resumen: "Corre por el patio y brinca lo que se atraviese.",
    como: ["Toca para brincar. Toca otra vez en el aire para un segundo brinco.", "Pasa por debajo de los pájaros: ahí no brinques.", "Junta estrellas. La burbuja aguanta un golpe y el imán las atrae."],
    medallas: [250, 700, 1500],
    dibujo: "tenis",
    seMueve: true,
  },
  {
    clave: "cosecha",
    nombre: "Lluvia de fruta",
    resumen: "Atrapa la fruta que cae del árbol. Dura un minuto.",
    como: ["Toca o arrastra: va a donde pongas el dedo.", "Cada cinco seguidas valen más: ×2, ×3 y ×4.", "Esquiva a los abejorros: lo aturden y cortan la racha."],
    // Medidas con jugadores de prueba: sin una sola falla salen unos 430; atrapando nueve de cada diez, unos 300; siete
    // de cada diez, unos 120; la mitad, unos 65.
    medallas: [60, 160, 300],
    dibujo: "manzana",
    seMueve: true,
  },
  {
    clave: "pares",
    nombre: "Pares",
    resumen: "Encuentra las ocho parejas. Sin reloj y sin prisa.",
    como: ["Toca dos cartas. Si son pareja, se quedan.", "Mientras menos intentos, más puntos: 100 es perfecto.", "Con 12 intentos o menos ganas el oro."],
    // Con memoria perfecta salen 12 o 13 intentos casi siempre (depende de la suerte al destapar): oro con 12 o menos,
    // plata con 15 o menos y bronce con 20 o menos. Pedir 9 habría sido pedir suerte, no memoria.
    medallas: [28, 58, 76],
    dibujo: "estrella",
    seMueve: false,
  },
];

export const juegoDe = (clave: string): Juego | null => JUEGOS.find((j) => j.clave === clave) ?? null;
export const esJuego = (clave: unknown): clave is ClaveDeJuego => typeof clave === "string" && JUEGOS.some((j) => j.clave === clave);

/** Una partida terminada, como queda en el historial. Los detalles dependen del juego. */
export interface Partida {
  juego: ClaveDeJuego;
  puntos: number;
  dia: string;
  metros?: number;
  estrellas?: number;
  cerquitas?: number;
  racha?: number;
  doradas?: number;
  intentos?: number;
}

const entero = (x: unknown, tope: number): number | undefined => (typeof x === "number" && Number.isInteger(x) && x >= 0 && x <= tope ? x : undefined);

/** Lee una partida del historial. Lo que no se entiende, no cuenta (null). */
export function leerPartida(x: unknown): Partida | null {
  if (typeof x !== "object" || x === null) return null;
  const o = x as Record<string, unknown>;
  const puntos = entero(o.puntos, TOPE_DE_PUNTOS);
  if (!esJuego(o.juego) || puntos === undefined || typeof o.dia !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(o.dia)) return null;
  const p: Partida = { juego: o.juego, puntos, dia: o.dia };
  for (const campo of ["metros", "estrellas", "cerquitas", "racha", "doradas", "intentos"] as const) {
    const v = entero(o[campo], TOPE_DE_PUNTOS);
    if (v !== undefined) p[campo] = v;
  }
  return p;
}

/**
 * Qué parte de su cuadro ocupa un dibujo, de los pies a la cabeza (de 0 a 1). Una cría ocupa la mitad de abajo: con
 * esto la canasta le queda en la cabeza y su caja de choque es la de su cuerpo, no la del cuadro.
 */
export function estaturaDe(filas: readonly string[]): number {
  const cabeza = filas.findIndex((fila) => /[^. ]/.test(fila));
  return cabeza < 0 || !filas.length ? 1 : (filas.length - cabeza) / filas.length;
}

export const TOPE_DE_PUNTOS = 1_000_000;
/** En un minuto (más diez segundos de empujón) no cabe más fruta que esta. */
const TOPE_DE_COSECHA = 1000;

/**
 * ¿Los números de la partida cuadran con su juego? Es lo que se exige para guardarla: los puntos de «A brincar» salen
 * de los metros, las estrellas y los «por poquito»; los de «Pares», de los intentos; y en «Lluvia de fruta» hay un tope.
 */
export function partidaCreible(p: Partida): boolean {
  if (p.juego === "carrera") return p.metros !== undefined && p.intentos === undefined && p.puntos === puntosPor(p.metros, p.estrellas ?? 0, p.cerquitas ?? 0);
  if (p.juego === "cosecha") return p.puntos <= TOPE_DE_COSECHA && (p.racha ?? 0) <= TOPE_DE_COSECHA && (p.doradas ?? 0) <= 40 && p.intentos === undefined;
  return p.intentos !== undefined && p.intentos >= PAREJAS && p.puntos === puntosDePares(p.intentos);
}

export type Medalla = 0 | 1 | 2 | 3;
export const NOMBRE_DE_MEDALLA: readonly string[] = ["Sin medalla", "Bronce", "Plata", "Oro"];

export function medallaDe(juego: ClaveDeJuego, puntos: number): Medalla {
  const m = juegoDe(juego)!.medallas;
  return puntos >= m[2] ? 3 : puntos >= m[1] ? 2 : puntos >= m[0] ? 1 : 0;
}

/** Lo que falta para la siguiente medalla; null si ya tiene el oro. */
export function siguienteMedalla(juego: ClaveDeJuego, mejor: number): { medalla: Medalla; faltan: number } | null {
  const m = juegoDe(juego)!.medallas;
  const tiene = medallaDe(juego, mejor);
  if (tiene === 3) return null;
  return { medalla: (tiene + 1) as Medalla, faltan: m[tiene]! - mejor };
}

export interface MarcaDeJuego {
  /** La mejor puntuación; 0 si nunca se ha jugado. */
  mejor: number;
  veces: number;
  /** La mejor de hoy y cuántas veces hoy. */
  hoy: number;
  vecesHoy: number;
  medalla: Medalla;
}

/** La marca de cada juego con todas las partidas. */
export function marcasDe(partidas: readonly Partida[], hoy: string): Record<ClaveDeJuego, MarcaDeJuego> {
  const salida = {} as Record<ClaveDeJuego, MarcaDeJuego>;
  for (const j of JUEGOS) salida[j.clave] = { mejor: 0, veces: 0, hoy: 0, vecesHoy: 0, medalla: 0 };
  for (const p of partidas) {
    const m = salida[p.juego];
    m.veces += 1;
    m.mejor = Math.max(m.mejor, p.puntos);
    if (p.dia === hoy) {
      m.vecesHoy += 1;
      m.hoy = Math.max(m.hoy, p.puntos);
    }
  }
  for (const j of JUEGOS) salida[j.clave].medalla = medallaDe(j.clave, salida[j.clave].mejor);
  return salida;
}

/** Cuántas medallas lleva en total (de nueve): una de oro vale por las tres. */
export const medallasGanadas = (marcas: Readonly<Record<ClaveDeJuego, MarcaDeJuego>>): number => JUEGOS.reduce((t, j) => t + marcas[j.clave].medalla, 0);
export const MEDALLAS_POSIBLES = JUEGOS.length * 3;

/** El empujón del día: cada cosa cumplida hoy (pendiente o hábito) da uno, hasta dos. */
export const impulsosDe = (cumplidasHoy: number): 0 | 1 | 2 => (cumplidasHoy >= 2 ? 2 : cumplidasHoy >= 1 ? 1 : 0);

/** Lo que el empujón da en cada juego, dicho en una línea. */
export function textoDeImpulso(juego: ClaveDeJuego, impulsos: number, nombre: string): string {
  if (juego === "pares") return "Pares no lleva empujón: es con calma.";
  const cosa = juego === "carrera" ? (n: number) => (n === 1 ? "1 corazón" : `${n} corazones`) : (n: number) => `${5 * n} segundos`;
  if (impulsos === 0) return `Cumple algo hoy y ${nombre} empieza con ${cosa(1)} más.`;
  if (impulsos === 1) return `Hoy cumpliste algo: ${nombre} empieza con ${cosa(1)} más. Con otra, ${cosa(2)}.`;
  return `Hoy ya cumpliste dos o más: ${nombre} empieza con ${cosa(2)} más.`;
}

export interface Reto {
  clave: string;
  juego: ClaveDeJuego;
  texto: string;
  cumple(p: Partida): boolean;
}

const RETOS: readonly Reto[] = [
  { clave: "metros", juego: "carrera", texto: "Llega a 300 metros en A brincar", cumple: (p) => (p.metros ?? 0) >= 300 },
  { clave: "estrellas", juego: "carrera", texto: "Junta 30 estrellas en una carrera", cumple: (p) => (p.estrellas ?? 0) >= 30 },
  { clave: "fruta", juego: "cosecha", texto: "Haz 80 puntos en Lluvia de fruta", cumple: (p) => p.puntos >= 80 },
  { clave: "racha", juego: "cosecha", texto: "Atrapa 12 seguidas en Lluvia de fruta", cumple: (p) => (p.racha ?? 0) >= 12 },
  { clave: "pares", juego: "pares", texto: "Termina Pares en 14 intentos o menos", cumple: (p) => (p.intentos ?? 99) <= 14 },
  { clave: "cerquita", juego: "carrera", texto: "Pasa dos veces por poquito en A brincar", cumple: (p) => (p.cerquitas ?? 0) >= 2 },
  { clave: "doradas", juego: "cosecha", texto: "Atrapa 4 estrellas doradas", cumple: (p) => (p.doradas ?? 0) >= 4 },
];

/** Un número que sale de un texto (FNV-1a): mismo texto, mismo número. */
export function semillaDe(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Los días contados desde una fecha fija (cuenta de calendario, sin reloj): así el reto rota en orden, día con día. */
function numeroDeDia(dia: string): number {
  const [a0, m0, d0] = dia.split("-").map(Number);
  const m = m0 || 1;
  const a = (a0 || 2027) - (m <= 2 ? 1 : 0);
  const era = Math.floor(a / 400);
  const delAnio = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + (d0 || 1) - 1;
  const deLaEra = (a - era * 400) * 365 + Math.floor((a - era * 400) / 4) - Math.floor((a - era * 400) / 100) + delAnio;
  return era * 146097 + deLaEra;
}

/** El reto de ese día: uno de siete, el mismo todo el día. No da premio: solo queda la palomita. */
export function retoDe(dia: string): Reto {
  const n = numeroDeDia(dia);
  return RETOS[((n % RETOS.length) + RETOS.length) % RETOS.length]!;
}

export const retoCumplido = (partidas: readonly Partida[], dia: string): boolean => {
  const r = retoDe(dia);
  return partidas.some((p) => p.dia === dia && p.juego === r.juego && r.cumple(p));
};

/** Cuántos días distintos se cumplió el reto de ese día. */
export function retosCumplidos(partidas: readonly Partida[]): number {
  const dias = new Set<string>();
  for (const p of partidas) {
    const r = retoDe(p.dia);
    if (p.juego === r.juego && r.cumple(p)) dias.add(p.dia);
  }
  return dias.size;
}

/** La semilla de una partida: el día, el juego y cuántas van. Sin reloj ni azar del teléfono. */
export const semillaDePartida = (dia: string, juego: ClaveDeJuego, cuantasVan: number): number => semillaDe(`${dia}:${juego}:${cuantasVan}`);

/**
 * Lo que se dice al terminar: si ganó medalla, si fue marca nueva y qué le falta para la siguiente. `veces` = cuántas
 * partidas de ese juego había antes de esta. Nunca regaña.
 */
export function fraseDeResultado(juego: ClaveDeJuego, puntos: number, antes: number, nombre: string, veces = antes > 0 ? 1 : 0): string {
  const medalla = medallaDe(juego, puntos);
  const tenia = medallaDe(juego, antes);
  if (medalla > tenia) return `¡Medalla de ${NOMBRE_DE_MEDALLA[medalla]!.toLowerCase()}! ${nombre} no cabe de gusto.`;
  if (puntos > antes && antes > 0) return `¡Marca nueva! Antes era ${antes}.`;
  if (veces === 0) return `Primera partida con ${nombre}. Ya hay una marca que vencer.`;
  if (puntos > antes) return "¡Marca nueva!";
  const sigue = siguienteMedalla(juego, Math.max(puntos, antes));
  if (puntos === antes) return "Igualaste tu mejor marca.";
  return sigue ? `Tu mejor marca es ${antes}. Faltan ${sigue.faltan} para ${NOMBRE_DE_MEDALLA[sigue.medalla]!.toLowerCase()}.` : `Tu mejor marca es ${antes}.`;
}
