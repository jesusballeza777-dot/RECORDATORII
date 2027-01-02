// La ropa del compañero, su cuarto y los «días contigo». Regla pura: sin React, sin reloj y sin base.
//
// Nada de lo ganado se guarda: las prendas y las cosas del cuarto se calculan cada vez con cuatro números que ya
// existen (nivel, retos semanales cumplidos, días contigo y logros de metas). Lo único guardado es qué lleva puesto
// (el ajuste «atuendo») y desde qué día hay compañero (el ajuste «companeroDesde»).
//
// Arte original de cuadritos, con el mismo formato que nucleo/criaturas.ts: cada letra es un cuadrito y «.» es
// transparente. Los colores de cada dibujo van en el dibujo. Un sombrero es un dibujo fijo; unos lentes se arman
// alrededor de los ojos de cada personaje y lo del cuello se estira a su ancho, para que quede bien en los 30 dibujos.
import { diasDeUnDiaAOtro } from "../dominio/fechas.ts";
import type { Dibujo, Etapa } from "./criaturas.ts";
import { afinar } from "./afinar.ts";
import { coronillaDe, ojosDe, reducir, tramosDe, type Ojo, type Tramo } from "./pixeles.ts";

// ───────────────────────── Lo que se ha logrado ─────────────────────────

/** Los cuatro números con los que se gana todo. Salen de lo que ya existe (interfaz/companero.ts los junta). */
export interface EntradaDeAtuendo {
  /** Nivel del compañero (nucleo/companero.ts). */
  nivel: number;
  /** Retos semanales cumplidos en total (las medallas). */
  retos: number;
  /** Días contigo: el día en que se eligió cuenta como 1. */
  dias: number;
  /** Tramos de metas logrados (25, 50, 75 y 100 % de cada meta), los mismos de la pantalla Logros. */
  logros: number;
}

export type Medida = keyof EntradaDeAtuendo;

export interface Requisito {
  que: Medida;
  cuanto: number;
}

const entero = (n: number): number => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0);

/** Cómo se gana, dicho corto: «Llega al nivel 3», «Cumple 2 retos semanales», «30 días contigo». */
export function comoSeGana(r: Requisito): string {
  if (r.que === "nivel") return r.cuanto <= 1 ? "Desde el primer día" : `Llega al nivel ${r.cuanto}`;
  if (r.que === "retos") return r.cuanto === 1 ? "Cumple 1 reto semanal" : `Cumple ${r.cuanto} retos semanales`;
  if (r.que === "logros") return r.cuanto === 1 ? "Gana 1 logro en tus metas" : `Gana ${r.cuanto} logros en tus metas`;
  return r.cuanto <= 1 ? "Desde el primer día" : `${r.cuanto} días contigo`;
}

/** Lo que falta, con palabras: «faltan 2 niveles», «falta 1 reto semanal». Vacío si ya se ganó. */
export function loQueFalta(r: Requisito, x: EntradaDeAtuendo): string {
  const n = r.cuanto - entero(x[r.que]);
  if (n <= 0) return "";
  const uno = n === 1;
  if (r.que === "nivel") return uno ? "falta 1 nivel" : `faltan ${n} niveles`;
  if (r.que === "retos") return uno ? "falta 1 reto semanal" : `faltan ${n} retos semanales`;
  if (r.que === "logros") return uno ? "falta 1 logro" : `faltan ${n} logros`;
  return uno ? "falta 1 día contigo" : `faltan ${n} días contigo`;
}

const cumple = (r: Requisito, x: EntradaDeAtuendo): boolean => entero(x[r.que]) >= r.cuanto;

/**
 * Los días contigo: el día en que se eligió al compañero es el día 1. Si no se sabe desde cuándo (o la fecha viene
 * mal o es de mañana), se toma que empezó hoy. Días de calendario, sin horas.
 */
export function diasContigo(desde: string, hoy: string): number {
  const dia = /^\d{4}-\d{2}-\d{2}$/;
  if (!dia.test(desde) || !dia.test(hoy)) return 1;
  const n = diasDeUnDiaAOtro(desde, hoy);
  return Number.isFinite(n) && n > 0 ? n + 1 : 1;
}

// ───────────────────────── Las prendas ─────────────────────────

export type Ranura = "cabeza" | "ojos" | "cuello";
/** En el orden en que se leen en el ropero. */
export const RANURAS: readonly Ranura[] = ["cabeza", "ojos", "cuello"];
export const NOMBRE_DE_RANURA: Readonly<Record<Ranura, string>> = { cabeza: "Cabeza", ojos: "Ojos", cuello: "Cuello" };

export interface Prenda {
  /** Minúsculas sin acentos: "gorra". */
  clave: string;
  nombre: string;
  ranura: Ranura;
  /** Cómo se ve sola, en el ropero. */
  dibujo: Dibujo;
  pide: Requisito;
  /** Cómo se gana, para leerlo: «Llega al nivel 3». */
  como: string;
}

/** Un sombrero: cuántos renglones se hunde en la cabeza y qué columna suya va a media cabeza. */
interface EnLaCabeza {
  hundido: number;
  eje: number;
}

type Lentes = "marco" | "sol" | "antifaz";

/** Algo del cuello: una banda que se estira al ancho del personaje y algo que cuelga al centro. */
interface EnElCuello {
  /** Un patrón por renglón de la banda; se repite a lo ancho. Sin renglones = sin banda. */
  banda: readonly string[];
  colgante: readonly string[];
  /** En qué renglón (contando desde arriba de la banda) empieza lo que cuelga. */
  desde: number;
}

const EN_LA_CABEZA: Record<string, EnLaCabeza> = {};
const EN_LOS_OJOS: Record<string, Lentes> = {};
const EN_EL_CUELLO: Record<string, EnElCuello> = {};

/** El ancho con el que se dibuja en el ropero lo del cuello, y el mínimo que mide puesto. */
const ANCHO_DE_CUELLO = 10;
/** Dos ojos de muestra para dibujar los lentes solos en el ropero. */
const OJOS_DE_MUESTRA: readonly Ojo[] = [
  { x0: 2, x1: 4, y0: 1, y1: 4 },
  { x0: 9, x1: 11, y0: 1, y1: 4 },
];

const lienzo = (ancho: number, alto: number): string[][] => Array.from({ length: alto }, () => Array.from({ length: ancho }, () => "."));

/** Los lentes alrededor de dos ojos: el marco deja ver el ojo, los de sol lo tapan y el antifaz cruza toda la cara. */
function armarLentes(estilo: Lentes, ojos: readonly Ojo[], ancho: number, alto: number): { x: number; y: number; filas: string[] } | null {
  if (ojos.length < 2) return null;
  const a = ojos[0]!;
  const b = ojos[ojos.length - 1]!;
  const x0 = Math.max(0, a.x0 - 2);
  const x1 = Math.min(ancho - 1, b.x1 + 2);
  const y0 = Math.max(0, Math.min(a.y0, b.y0) - 1);
  const y1 = Math.min(alto - 1, Math.max(a.y1, b.y1) + 1);
  const m = lienzo(x1 - x0 + 1, y1 - y0 + 1);
  const poner = (x: number, y: number, letra: string): void => {
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1) m[y - y0]![x - x0] = letra;
  };
  if (estilo === "antifaz") {
    const ya = Math.min(a.y0, b.y0) - 1;
    const yb = Math.max(a.y1, b.y1) + 1;
    for (let y = ya; y <= yb; y++)
      for (let x = a.x0 - 2; x <= b.x1 + 2; x++) {
        const orilla = x === a.x0 - 2 || x === b.x1 + 2;
        if (orilla && (y === ya || y === yb)) continue; // esquinas redondas
        poner(x, y, y === ya ? "C" : y === yb ? "B" : "A");
      }
    // Los ojos se siguen viendo por sus dos huecos, y abajo queda una muesca para la nariz.
    for (const o of [a, b]) for (let y = o.y0; y <= o.y1; y++) for (let x = o.x0; x <= o.x1; x++) poner(x, y, ".");
    const hueco = b.x0 - a.x1 - 1;
    if (hueco >= 4) for (let x = a.x1 + 2; x <= b.x0 - 2; x++) poner(x, yb, ".");
  } else {
    for (const o of [a, b])
      for (let y = o.y0 - 1; y <= o.y1 + 1; y++)
        for (let x = o.x0 - 1; x <= o.x1 + 1; x++) {
          const enX = x === o.x0 - 1 || x === o.x1 + 1;
          const enY = y === o.y0 - 1 || y === o.y1 + 1;
          if (enX && enY) continue; // esquinas redondas
          if (enX || enY) poner(x, y, "A");
          else if (estilo === "sol") poner(x, y, (x === o.x0 && y === o.y0 + 1) || (x === o.x0 + 1 && y === o.y0) ? "C" : "B");
        }
    // El puente entre los dos y las patitas hacia afuera.
    for (let x = a.x1 + 2; x <= b.x0 - 2; x++) poner(x, a.y0, "A");
    poner(a.x0 - 2, a.y0, "D");
    poner(b.x1 + 2, b.y0, "D");
  }
  return { x: x0, y: y0, filas: m.map((f) => f.join("")) };
}

/** Lo del cuello, estirado a `ancho`: la banda con sus orillas y, encima, lo que cuelga al centro. */
function armarCuello(f: EnElCuello, ancho: number): string[] {
  const alto = Math.max(f.banda.length, f.desde + f.colgante.length);
  const m = lienzo(ancho, alto);
  f.banda.forEach((patron, i) => {
    // El renglón de abajo de una banda doble entra un cuadrito por lado: se ve redonda.
    const entra = i > 0 ? 1 : 0;
    for (let x = entra; x < ancho - entra; x++) m[i]![x] = x === entra || x === ancho - 1 - entra ? "K" : patron[(x - entra - 1) % patron.length]!;
  });
  const largo = f.colgante[0]?.length ?? 0;
  const izq = Math.floor((ancho - largo) / 2);
  f.colgante.forEach((fila, j) => {
    for (let i = 0; i < fila.length; i++) if (fila[i] !== "." && izq + i >= 0 && izq + i < ancho) m[f.desde + j]![izq + i] = fila[i]!;
  });
  return m.map((x) => x.join(""));
}

const prenda = (clave: string, nombre: string, ranura: Ranura, pide: Requisito, colores: Readonly<Record<string, string>>, filas: readonly string[]): Prenda => ({ clave, nombre, ranura, dibujo: { colores, filas }, pide, como: comoSeGana(pide) });

function cabeza(clave: string, nombre: string, pide: Requisito, colores: Readonly<Record<string, string>>, filas: readonly string[], hundido: number, eje = (filas[0]?.length ?? 0) / 2): Prenda {
  EN_LA_CABEZA[clave] = { hundido, eje };
  return prenda(clave, nombre, "cabeza", pide, colores, filas);
}

function ojos(clave: string, nombre: string, pide: Requisito, colores: Readonly<Record<string, string>>, estilo: Lentes): Prenda {
  EN_LOS_OJOS[clave] = estilo;
  return prenda(clave, nombre, "ojos", pide, colores, armarLentes(estilo, OJOS_DE_MUESTRA, 14, 6)!.filas);
}

function cuello(clave: string, nombre: string, pide: Requisito, colores: Readonly<Record<string, string>>, forma: EnElCuello): Prenda {
  EN_EL_CUELLO[clave] = forma;
  return prenda(clave, nombre, "cuello", pide, colores, armarCuello(forma, ANCHO_DE_CUELLO));
}

/**
 * El ropero completo. Tres prendas vienen desde el primer día o llegan en la primera semana; las demás se van
 * ganando con nivel, retos semanales, días contigo y logros de metas. Mientras esos números no bajen, ninguna se pierde.
 */
export const PRENDAS: readonly Prenda[] = [
  cabeza(
    "gorra",
    "Gorra",
    { que: "dias", cuanto: 1 },
    { K: "#1B2B5E", A: "#3B6FD4", B: "#2C55A8", C: "#8FB2F5", D: "#F2B632" },
    [
      "...KKKKK.....",
      "..KACAAAK....",
      ".KACAAAAAK...",
      ".KAAAAAAAKKK.",
      ".KBBBBBBBDDDK",
      "..KKKKKKKKKK.",
    ],
    2,
    5.5,
  ),
  cabeza(
    "mono",
    "Moño",
    { que: "nivel", cuanto: 2 },
    { K: "#3A1F66", A: "#8A4FD0", B: "#6636A6", C: "#C9B0F2", D: "#F2B632" },
    [
      "KKK.....KKK",
      "KACKK.KKCAK",
      "KAAAKDKAAAK",
      "KABKK.KKBAK",
      "KKK.....KKK",
    ],
    2,
  ),
  cabeza(
    "flor",
    "Flor",
    { que: "retos", cuanto: 1 },
    { K: "#8F1F55", A: "#F06AA6", C: "#FBB4D2", D: "#FFD23F" },
    [
      ".KK...KK.",
      "KCAK.KCAK",
      "KAAAKAAAK",
      ".KADDDAK.",
      "KAAAKAAAK",
      "KAAK.KAAK",
      ".KK...KK.",
    ],
    2,
  ),
  cabeza(
    "gorro",
    "Gorro de lana",
    { que: "nivel", cuanto: 3 },
    { K: "#1C5E5B", A: "#27B5B0", D: "#8FE3DD", C: "#FBF4E6", B: "#D9CDB4" },
    [
      ".....KK.....",
      "...KKCCKK...",
      "..KAAKKAAK..",
      ".KADAADAADK.",
      "KAAAAAAAAAAK",
      "KCCCCCCCCCCK",
      "KBCBCBCBCBCK",
    ],
    2,
  ),
  cabeza(
    "sombrero",
    "Sombrero de paja",
    { que: "retos", cuanto: 3 },
    { K: "#7A5518", A: "#E8C66A", B: "#C99E3E", C: "#F7E3A1", D: "#C4513D" },
    [
      ".....KKKKKK.....",
      "....KACAAAAK....",
      "....KDDDDDDK....",
      ".KKKKAAAAAABKKK.",
      "KACAAAAAAAAAABBK",
      ".KKKKKKKKKKKKKK.",
    ],
    2,
  ),
  cabeza(
    "fiesta",
    "Gorrito de fiesta",
    { que: "logros", cuanto: 4 },
    { K: "#8A5A12", A: "#F6C945", D: "#E8577E", C: "#5CC6C0" },
    [
      "..KKK..",
      "..KCK..",
      "..KAK..",
      ".KADAK.",
      ".KDAAK.",
      "KAADAAK",
      "KKKKKKK",
    ],
    1,
  ),
  cabeza(
    "boina",
    "Boina",
    { que: "nivel", cuanto: 7 },
    { K: "#6E1B1B", A: "#D8433B", B: "#A92F2A", C: "#F28B7D" },
    [
      ".....KK....",
      "..KKKAAKKK.",
      ".KAACAAAAAK",
      "KAAAAAAAABK",
      ".KKBBBBBKK.",
      "...KKKKK...",
    ],
    2,
    5.5,
  ),
  ojos("lentes", "Lentes", { que: "dias", cuanto: 3 }, { A: "#3B6FD4", D: "#2C55A8" }, "marco"),
  ojos("sol", "Lentes de sol", { que: "nivel", cuanto: 5 }, { A: "#14161F", B: "#34415F", C: "#9DB2D9", D: "#14161F" }, "sol"),
  ojos("antifaz", "Antifaz", { que: "retos", cuanto: 6 }, { A: "#D6408B", B: "#A82A68", C: "#F08CBF" }, "antifaz"),
  cuello("paliacate", "Paliacate", { que: "dias", cuanto: 1 }, { K: "#6E1B1B", A: "#D8433B", B: "#A92F2A", C: "#FBEFE3" }, { banda: ["AAC", "B"], colgante: ["KACAK", ".KAK."], desde: 2 }),
  cuello("bufanda", "Bufanda", { que: "dias", cuanto: 7 }, { K: "#3A1F66", A: "#8A4FD0", B: "#6636A6", D: "#FBF4E6" }, { banda: ["AAD", "BBD"], colgante: ["KAAK....", "KDDK...."], desde: 2 }),
  cuello("corbata", "Corbata de moño", { que: "logros", cuanto: 1 }, { K: "#14245C", A: "#2F5FD0", C: "#8FB2F5", D: "#F2B632" }, { banda: [], colgante: ["KK...KK", "KCKDKAK", "KAKDKAK", "KK...KK"], desde: 0 }),
  cuello("collar", "Collar", { que: "dias", cuanto: 30 }, { K: "#1C5E5B", A: "#27B5B0", C: "#FBF4E6", D: "#F2B632", E: "#8A5A12" }, { banda: ["AC"], colgante: ["EDE", "EDE", ".E."], desde: 1 }),
];

const PRENDA_DE: ReadonlyMap<string, Prenda> = new Map(PRENDAS.map((p) => [p.clave, p]));

export const prendaDe = (clave: string): Prenda | null => PRENDA_DE.get(clave) ?? null;

export interface PrendaGanada {
  prenda: Prenda;
  ganada: boolean;
  /** Lo que falta, con palabras; vacío si ya es suya. */
  falta: string;
}

/** Todo el ropero, en su orden: cuáles ya son suyas y cuánto falta para las demás. */
export const prendasGanadas = (x: EntradaDeAtuendo): PrendaGanada[] => PRENDAS.map((p) => ({ prenda: p, ganada: cumple(p.pide, x), falta: loQueFalta(p.pide, x) }));

// ───────────────────────── Lo que lleva puesto ─────────────────────────

/** Una prenda por ranura, como mucho. */
export type Atuendo = Readonly<Partial<Record<Ranura, string>>>;

/** Lo guardado, tolerante a basura: lo que no sea una prenda del catálogo en su propia ranura se ignora. */
export function leerAtuendo(texto: string): Atuendo {
  let crudo: unknown;
  try {
    crudo = JSON.parse(texto);
  } catch {
    return {};
  }
  if (typeof crudo !== "object" || crudo === null || Array.isArray(crudo)) return {};
  const salida: Partial<Record<Ranura, string>> = {};
  for (const r of RANURAS) {
    const v = (crudo as Record<string, unknown>)[r];
    if (typeof v === "string" && PRENDA_DE.get(v)?.ranura === r) salida[r] = v;
  }
  return salida;
}

/** Cómo se guarda: vacío si no lleva nada; si no, JSON con las ranuras siempre en el mismo orden. */
export function escribirAtuendo(a: Atuendo): string {
  const limpio: Partial<Record<Ranura, string>> = {};
  for (const r of RANURAS) {
    const v = a[r];
    if (typeof v === "string" && PRENDA_DE.get(v)?.ranura === r) limpio[r] = v;
  }
  return Object.keys(limpio).length ? JSON.stringify(limpio) : "";
}

/**
 * Tocar una prenda del ropero: se pone (y quita la que hubiera en esa ranura) o, si ya la llevaba, se la quita.
 * Una prenda que no existe o que todavía no se gana no cambia nada.
 */
export function alternarPrenda(a: Atuendo, clave: string, x: EntradaDeAtuendo): Atuendo {
  const p = PRENDA_DE.get(clave);
  if (!p || !cumple(p.pide, x)) return a;
  const salida: Partial<Record<Ranura, string>> = { ...a };
  if (salida[p.ranura] === clave) delete salida[p.ranura];
  else salida[p.ranura] = clave;
  return salida;
}

/** Las claves de lo que de verdad lleva: solo prendas ganadas, una por ranura. */
export function prendasPuestas(a: Atuendo, x: EntradaDeAtuendo): string[] {
  const salida: string[] = [];
  for (const r of RANURAS) {
    const p = PRENDA_DE.get(a[r] ?? "");
    if (p && p.ranura === r && cumple(p.pide, x)) salida.push(p.clave);
  }
  return salida;
}

/** Si entre esas prendas hay una de cabeza (entonces la corona no se dibuja: manda la prenda). */
export const llevaEnLaCabeza = (claves: readonly string[]): boolean => claves.some((c) => PRENDA_DE.get(c)?.ranura === "cabeza");

// ───────────────────────── Dónde va cada prenda ─────────────────────────

/** El ajuste fino de un dibujo: cuánto se corre lo de la cabeza y en qué renglón y entre qué columnas va lo del cuello. */
export interface AjusteDeForma {
  cabeza: { dx: number; dy: number };
  cuello: { y: number; izq: number; der: number };
}

type Fino = readonly [dx: number, dy: number, y: number, izq: number, der: number];

// Por especie y etapa (cría, joven, grande): [corrimiento de la cabeza en x, en y, renglón del cuello, de columna, a columna].
// La cabeza solo se corre donde hay un copete, una cresta o una flor en medio (colibrí cría, xolo, nopal cría).
// El cuello va donde termina la cara: bajo la boca en las crías y en la unión de cabeza y cuerpo en las demás.
const AJUSTES: Readonly<Record<string, readonly [Fino, Fino, Fino]>> = {
  ajolote: [[0, 0, 27, 8, 23], [0, 0, 23, 10, 21], [0, 0, 20, 9, 22]],
  colibri: [[0, 3, 27, 9, 20], [0, 0, 21, 9, 19], [0, 0, 16, 8, 19]],
  xolo: [[0, 2, 28, 10, 20], [0, 4, 24, 10, 21], [0, 5, 22, 9, 22]],
  jaguar: [[0, 0, 28, 7, 20], [0, 0, 23, 8, 19], [0, 0, 20, 8, 21]],
  conejo: [[0, 0, 28, 9, 22], [0, 0, 23, 10, 21], [0, 0, 20, 6, 25]],
  tlacuache: [[0, 0, 28, 8, 21], [0, 0, 23, 9, 20], [0, 0, 21, 8, 21]],
  tortuga: [[0, 0, 27, 5, 15], [0, 0, 24, 3, 15], [0, 0, 22, 2, 13]],
  tecolote: [[0, 0, 26, 8, 23], [0, 0, 20, 10, 21], [0, 0, 17, 9, 22]],
  monarca: [[0, 0, 27, 6, 17], [0, 0, 19, 12, 19], [0, 0, 15, 12, 19]],
  nopal: [[1, 4, 27, 9, 22], [0, 0, 26, 7, 22], [0, 0, 25, 7, 26]],
};

/** El ajuste fino de esa especie y etapa, o null si el dibujo no está en la tabla (entonces se usa la regla general). */
export function ajusteDe(especie: string, etapa: Etapa): AjusteDeForma | null {
  const f = AJUSTES[especie]?.[etapa];
  return f ? { cabeza: { dx: f[0], dy: f[1] }, cuello: { y: f[2], izq: f[3], der: f[4] } } : null;
}

export interface LugarDePrenda {
  /** Columna y renglón del dibujo del compañero donde cae la esquina de arriba a la izquierda. */
  x: number;
  y: number;
  /** El dibujo tal como queda puesto (los lentes y lo del cuello se arman a la medida). */
  filas: string[];
}

const dentro = (v: number, minimo: number, maximo: number): number => Math.max(minimo, Math.min(maximo, v));

/** Sin tabla: el cuello va tres renglones bajo los ojos, tan ancho como el cuerpo que haya ahí entre los dos ojos. */
function cuelloGeneral(filas: readonly string[], dos: readonly Ojo[]): AjusteDeForma["cuello"] {
  const ancho = filas[0]?.length ?? 0;
  const a = dos[0];
  const b = dos[dos.length - 1];
  if (!a || !b) return { y: Math.floor(filas.length * 0.8), izq: Math.floor(ancho / 2) - 5, der: Math.floor(ancho / 2) + 4 };
  const centro = Math.floor((a.x0 + b.x1 + 1) / 2);
  let y = Math.min(filas.length - 1, Math.max(a.y1, b.y1) + 3);
  while (y > 0 && (filas[y]?.[centro] ?? ".") === ".") y--;
  let izq = centro;
  let der = centro;
  while (izq > Math.max(0, a.x0 - 1) && (filas[y]?.[izq - 1] ?? ".") !== ".") izq--;
  while (der < Math.min(ancho - 1, b.x1 + 1) && (filas[y]?.[der + 1] ?? ".") !== ".") der++;
  return { y, izq, der };
}

/**
 * Dónde va una prenda sobre un dibujo del compañero (`filas` es el dibujo tal cual, sin cambiarle la cara):
 * - cabeza: sobre la coronilla, hundida uno o dos renglones para que no flote;
 * - ojos: armada alrededor de los dos ojos;
 * - cuello: bajo la cara, a lo ancho del personaje.
 * Nunca se sale del lienzo. `ajuste` es el de su especie y etapa (`ajusteDe`); sin él se usa la regla general.
 */
export function lugarDePrenda(p: Prenda, filas: readonly string[], ajuste?: AjusteDeForma | null): LugarDePrenda | null {
  const alto = filas.length;
  const ancho = filas[0]?.length ?? 0;
  if (!alto || !ancho) return null;
  if (p.ranura === "ojos") {
    const estilo = EN_LOS_OJOS[p.clave];
    return estilo ? armarLentes(estilo, ojosDe(filas), ancho, alto) : null;
  }
  if (p.ranura === "cuello") {
    const forma = EN_EL_CUELLO[p.clave];
    if (!forma) return null;
    const c = ajuste?.cuello ?? cuelloGeneral(filas, ojosDe(filas));
    const largo = Math.min(ancho, Math.max(ANCHO_DE_CUELLO - 2, c.der - c.izq + 1));
    const dibujo = armarCuello(forma, largo);
    const x = dentro(c.izq - Math.floor((largo - (c.der - c.izq + 1)) / 2), 0, ancho - largo);
    return { x, y: dentro(c.y, 0, alto - dibujo.length), filas: dibujo };
  }
  const forma = EN_LA_CABEZA[p.clave];
  if (!forma) return null;
  const cima = coronillaDe(filas);
  const suAncho = p.dibujo.filas[0]?.length ?? 0;
  const suAlto = p.dibujo.filas.length;
  const x = Math.round(cima.x - forma.eje) + (ajuste?.cabeza.dx ?? 0);
  const y = cima.y + (ajuste?.cabeza.dy ?? 0) + forma.hundido - suAlto;
  return { x: dentro(x, 0, ancho - suAncho), y: dentro(y, 0, alto - suAlto), filas: [...p.dibujo.filas] };
}

/**
 * Los cuadritos de todo lo que lleva puesto, ya en su lugar sobre el dibujo: primero el cuello, luego los ojos y
 * arriba la cabeza. Se pintan encima del compañero, en el mismo lienzo, así respiran y brincan con él.
 */
export function tramosDelAtuendo(claves: readonly string[], filas: readonly string[], ajuste?: AjusteDeForma | null): Tramo[] {
  const salida: Tramo[] = [];
  for (const ranura of ["cuello", "ojos", "cabeza"] as const) {
    const p = claves.map((c) => PRENDA_DE.get(c)).find((x) => x?.ranura === ranura);
    const lugar = p ? lugarDePrenda(p, filas, ajuste) : null;
    if (!p || !lugar) continue;
    for (const t of tramosDe(lugar.filas, p.dibujo.colores)) salida.push({ ...t, x: t.x + lugar.x, y: t.y + lugar.y });
  }
  return salida;
}

/** La rejilla en la que se acomoda la ropa: la mitad de la del compañero (que desde la 0.16.0 mide 64). */
export const LADO_DE_ROPA = 32;

/**
 * La ropa sobre un compañero de 64 × 64. Se acomoda en la rejilla de 32 (sobre el dibujo reducido a la mitad, con las
 * mismas reglas de siempre) y luego se dobla redondeando sus escaleras y adelgazando su contorno, para que tenga el
 * mismo trazo que el compañero. Devuelve tramos en la rejilla de 64.
 */
export function tramosFinosDelAtuendo(claves: readonly string[], filas: readonly string[], ajuste?: AjusteDeForma | null): Tramo[] {
  const chicos = tramosDelAtuendo(claves, reducir(filas), ajuste);
  if (!chicos.length) return [];
  const contornos = new Set<string>();
  for (const c of claves) {
    const k = PRENDA_DE.get(c)?.dibujo.colores.K;
    if (k) contornos.add(k);
  }
  return afinar(chicos, LADO_DE_ROPA, LADO_DE_ROPA, contornos);
}

/** Un dibujo suelto (una prenda, un mueble) al doble de definición: su ancho y alto finos y sus tramos. */
export function dibujoFino(d: Dibujo): { ancho: number; alto: number; tramos: Tramo[] } {
  const ancho = d.filas[0]?.length ?? 0;
  const alto = d.filas.length;
  return { ancho: ancho * 2, alto: alto * 2, tramos: afinar(tramosDe(d.filas, d.colores), ancho, alto, new Set(d.colores.K ? [d.colores.K] : [])) };
}

// ───────────────────────── Su cuarto ─────────────────────────

/** El cuarto es una rejilla fija de cuadritos. El compañero (32 × 32) se para en `companero`, con los pies en el tapete. */
export const CUARTO = { ancho: 80, alto: 52, companero: { x: 24, y: 16 } } as const;

const PARED = "#F1E3CB";
const ZOCLO = "#B88A5B";
const PISO = "#DDB383";
const DUELA = "#CFA271";
/** El primer renglón del piso. */
const RENGLON_DEL_PISO = 37;

export interface ObjetoDelCuarto {
  clave: string;
  nombre: string;
  dibujo: Dibujo;
  /** Su lugar en la rejilla del cuarto: la esquina de arriba a la izquierda. */
  x: number;
  y: number;
  pide: Requisito;
  como: string;
  ganado: boolean;
  /** Lo que falta, con palabras; vacío si ya está en el cuarto. */
  falta: string;
}

/** «6. 28K 6.» → seis puntos, veintiocho K y seis puntos: para los renglones largos. */
const tira = (receta: string): string =>
  receta
    .split(" ")
    .map((t) => t.slice(-1).repeat(Number(t.slice(0, -1))))
    .join("");

/** El papel picado: un cordón y banderitas de cinco colores que se repiten. */
function papelPicado(banderas: number): string[] {
  const motivo = ["xxxxx", "x.x.x", "xxxxx", "xx.xx", "x.x.x"];
  const largo = banderas * 7 - 2;
  return ["K".repeat(largo), ...motivo.map((m) => Array.from({ length: banderas }, (_, i) => m.split("x").join("ABCDE"[i % 5]!)).join(".."))];
}

const COPA: readonly string[] = [
  "KKKKKK",
  "KACAAK",
  "KACAAK",
  "KACAAK",
  ".KAAK.",
  "..KK..",
  ".KBBK.",
  "KKKKKK",
];

const MADERA = { K: "#6B4A2B", M: "#C79A62" } as const;

interface Mueble {
  clave: string;
  nombre: string;
  x: number;
  y: number;
  pide: Requisito;
  dibujo: Dibujo;
}

// En el orden en que se pintan: primero lo de la pared, luego lo del piso. Los trofeos piden más retos que la
// repisa donde se paran, así nunca flotan. Ventana, tapete y planta están desde el primer día.
const MUEBLES: readonly Mueble[] = [
  {
    clave: "ventana",
    nombre: "Ventana",
    x: 4,
    y: 9,
    pide: { que: "dias", cuanto: 1 },
    dibujo: {
      colores: { ...MADERA, S: "#9ED3F0", C: "#FFFFFF", Y: "#FFD35A", G: "#7CC27A", R: "#A97C48" },
      filas: [
        "KKKKKKKKKKKKKKKK",
        "KMMMMMMMMMMMMMMK",
        "KMSSSSSSMSSSSSMK",
        "KMSSCCSSMSSYYSMK",
        "KMSCCCCSMSSYYSMK",
        "KMSSSSSSMSSSSSMK",
        "KMMMMMMMMMMMMMMK",
        "KMSSSSSSMSSSSSMK",
        "KMSSSSSSMSCCSSMK",
        "KMGGSSSSMCCCCSMK",
        "KMGGGGSSMSSGGGMK",
        "KMGGGGGGMGGGGGMK",
        "KMMMMMMMMMMMMMMK",
        "KRRRRRRRRRRRRRRK",
        "KKKKKKKKKKKKKKKK",
      ],
    },
  },
  {
    clave: "cuadro",
    nombre: "Cuadro",
    x: 61,
    y: 8,
    pide: { que: "nivel", cuanto: 4 },
    dibujo: {
      colores: { K: "#6B4A2B", M: "#E8C66A", S: "#BFE6F5", Y: "#FFD35A", G: "#6FBF73" },
      filas: [
        "KKKKKKKKKKKKKK",
        "KMMMMMMMMMMMMK",
        "KMSSSSSSSSSSMK",
        "KMSSSSYYSSSSMK",
        "KMSSSSYYSSSSMK",
        "KMSSGSSSSGSSMK",
        "KMSGGGSSGGGSMK",
        "KMGGGGGGGGGGMK",
        "KMMMMMMMMMMMMK",
        "KKKKKKKKKKKKKK",
      ],
    },
  },
  {
    clave: "diploma",
    nombre: "Diploma",
    x: 7,
    y: 26,
    pide: { que: "logros", cuanto: 4 },
    dibujo: {
      colores: { K: "#6B4A2B", C: "#FBF4E6", L: "#B9A98A", D: "#F2B632" },
      filas: [
        "KKKKKKKKKK",
        "KCCCCCCCCK",
        "KCLLLLLLCK",
        "KCCCCCCCCK",
        "KCLLLLCCCK",
        "KCCCCCDDCK",
        "KCLLLCDDCK",
        "KKKKKKKKKK",
      ],
    },
  },
  {
    clave: "papel",
    nombre: "Papel picado",
    x: 2,
    y: 1,
    pide: { que: "dias", cuanto: 30 },
    dibujo: { colores: { K: "#8A7A66", A: "#E8577E", B: "#F2B632", C: "#27B5B0", D: "#8A4FD0", E: "#F07A3A" }, filas: papelPicado(11) },
  },
  {
    clave: "repisa",
    nombre: "Repisa",
    x: 56,
    y: 27,
    pide: { que: "retos", cuanto: 1 },
    dibujo: { colores: MADERA, filas: [tira("22K"), tira("1K 20M 1K"), tira("22K"), tira("2. 2K 14. 2K 2.")] },
  },
  { clave: "bronce", nombre: "Trofeo de bronce", x: 58, y: 19, pide: { que: "retos", cuanto: 2 }, dibujo: { colores: { K: "#5E3614", A: "#C8813F", B: "#9A5F2A", C: "#E8B07A" }, filas: COPA } },
  { clave: "plata", nombre: "Trofeo de plata", x: 65, y: 19, pide: { que: "retos", cuanto: 4 }, dibujo: { colores: { K: "#4A5660", A: "#B9C4CC", B: "#8896A0", C: "#F1F5F7" }, filas: COPA } },
  { clave: "oro", nombre: "Trofeo de oro", x: 72, y: 19, pide: { que: "retos", cuanto: 8 }, dibujo: { colores: { K: "#7A5208", A: "#F2B632", B: "#C98A14", C: "#FFE08A" }, filas: COPA } },
  {
    clave: "tapete",
    nombre: "Tapete",
    x: 20,
    y: 43,
    pide: { que: "dias", cuanto: 1 },
    dibujo: {
      colores: { K: "#1C5E5B", A: "#27B5B0", D: "#FBF4E6", C: "#5CC6C0" },
      filas: [tira("6. 28K 6."), tira("3. 3K 28A 3K 3."), tira("1. 2K 3A 28D 3A 2K 1."), tira("1K 3A 3D 26C 3D 3A 1K"), tira("1. 2K 3A 28D 3A 2K 1."), tira("3. 3K 28A 3K 3."), tira("6. 28K 6.")],
    },
  },
  {
    clave: "cojin",
    nombre: "Cojín",
    x: 2,
    y: 40,
    pide: { que: "nivel", cuanto: 2 },
    dibujo: {
      colores: { K: "#7A3324", A: "#F08A6B", B: "#C9634A", C: "#FBD3C4" },
      filas: [tira("2. 16K 2."), tira("1. 1K 16A 1K 1."), tira("1K 1A 16C 1A 1K"), tira("1K 1A 16C 1A 1K"), tira("1K 2A 14C 2A 1K"), tira("1K 1B 16A 1B 1K"), tira("1K 18B 1K"), tira("1. 18K 1.")],
    },
  },
  {
    clave: "planta",
    nombre: "Planta",
    x: 65,
    y: 34,
    pide: { que: "dias", cuanto: 1 },
    dibujo: {
      colores: { K: "#2E4B34", G: "#5FB36B", H: "#9BDB8F", M: "#D9794A", C: "#F2A57C", D: "#B65C33" },
      filas: [
        ".....KK.....",
        "....KGGK....",
        ".KK.KGHK.KK.",
        "KGGKKGGKKGGK",
        "KGHGKGGKGHGK",
        ".KGGGKKGGGK.",
        "..KGGGGGGK..",
        "...KKGGKK...",
        "..KKKKKKKK..",
        "..KMCMMMMK..",
        "..KMMMMMDK..",
        "...KMMMDK...",
        "...KMMMDK...",
        "...KKKKKK...",
      ],
    },
  },
  {
    clave: "libros",
    nombre: "Libros",
    x: 56,
    y: 41,
    pide: { que: "logros", cuanto: 2 },
    dibujo: {
      colores: { K: "#3A2A22", A: "#D8433B", D: "#3B6FD4", E: "#3FA06B", C: "#FBF4E6" },
      filas: [
        "..KKKKKK.",
        "..KACAAK.",
        ".KKKKKKKK",
        ".KDDDDCDK",
        "KKKKKKKKK",
        "KEECEEEEK",
        "KKKKKKKKK",
      ],
    },
  },
  {
    clave: "pelota",
    nombre: "Pelota",
    x: 15,
    y: 46,
    pide: { que: "dias", cuanto: 3 },
    dibujo: {
      colores: { K: "#1F4E7A", A: "#4FA3E0", C: "#FFFFFF", D: "#2F7FC0" },
      filas: [
        ".KKKK.",
        "KACCAK",
        "KAACCK",
        "KDAAAK",
        "KDDAAK",
        ".KKKK.",
      ],
    },
  },
];

/**
 * El cuarto del compañero: todos sus muebles y trofeos, en el orden en que se pintan, con cuáles ya se ganaron.
 * Se va llenando con lo logrado: mientras los números no bajen, nada se quita. Recién empezado ya trae ventana, tapete y planta.
 */
export const cuartoDe = (x: EntradaDeAtuendo): ObjetoDelCuarto[] => MUEBLES.map((m) => ({ ...m, como: comoSeGana(m.pide), ganado: cumple(m.pide, x), falta: loQueFalta(m.pide, x) }));

/** Los cuadritos del cuarto: la pared, el zoclo, el piso de duela y, encima, lo que ya se ganó. */
export function tramosDelCuarto(objetos: readonly ObjetoDelCuarto[]): Tramo[] {
  const salida: Tramo[] = [];
  for (let y = 0; y < CUARTO.alto; y++) {
    const enPiso = y - RENGLON_DEL_PISO;
    salida.push({ x: 0, y, ancho: CUARTO.ancho, color: enPiso < -1 ? PARED : enPiso === -1 ? ZOCLO : enPiso % 5 === 4 ? DUELA : PISO });
  }
  for (const o of objetos) if (o.ganado) for (const t of tramosDe(o.dibujo.filas, o.dibujo.colores)) salida.push({ ...t, x: t.x + o.x, y: t.y + o.y });
  return salida;
}

/**
 * Lo que sigue por ganar, en una línea: «Sigue: pelota (faltan 2 días contigo) y cojín (falta 1 nivel).»
 * Primero lo que está más cerca. Vacío si ya se ganó todo.
 */
export function loQueSigue(cosas: readonly { nombre: string; pide: Requisito }[], x: EntradaDeAtuendo, cuantos = 2): string {
  const cerca = (r: Requisito): number => (r.cuanto - entero(x[r.que])) / r.cuanto;
  const lista = cosas
    .filter((c) => !cumple(c.pide, x))
    .sort((a, b) => cerca(a.pide) - cerca(b.pide) || a.pide.cuanto - b.pide.cuanto)
    .slice(0, cuantos)
    .map((c) => `${c.nombre.toLowerCase()} (${loQueFalta(c.pide, x)})`);
  return lista.length ? `Sigue: ${lista.join(" y ")}.` : "";
}
