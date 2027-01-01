// El agave de Hoy: una penca por cada cosa que toca hoy. Aquí viven la cuenta y la geometría, puras y probadas.
// No conoce React, reloj ni base: recibe los datos y el día, y devuelve números y trazos.
import { diasDe, estadoDeHabito, type HabitoMedible } from "./habitos.ts";

export interface FichaContable {
  dia: string;
  hecha: number;
  cancelada?: number;
}

export interface HabitoContable extends HabitoMedible {
  id: string;
  /** Día local (AAAA-MM-DD) en que se creó. */
  creadoEl: string;
}

export interface CuentaDelDia {
  /** Cosas que tocan hoy: pendientes planeados para hoy y hábitos que hoy cuentan. */
  total: number;
  hechas: number;
  pendientes: { total: number; hechas: number };
  habitos: { total: number; hechas: number };
}

/**
 * ¿Este hábito cuenta hoy?
 * - Diario: sí. De lunes a viernes: sí entre semana.
 * - N veces por semana: SOLO si ya se marcó hoy, o si hoy es indispensable para cumplir la semana
 *   (lo que falta es justo lo que queda). Así un «gym 4 veces» no pesa el lunes, pero sí el jueves si no has ido.
 * - Con días elegidos («lunes, miércoles y viernes»): cuenta esos días, mientras la semana no esté cumplida.
 * - Cualquiera que ya se marcó hoy cuenta (y cuenta como hecho), aunque no tocara.
 * - Si la semana ya se cumplió, o ya no alcanza, hoy no pesa: nada de perseguir lo imposible.
 */
export function habitoCuentaHoy(h: HabitoMedible, marcados: ReadonlySet<string>, hoy: string, creadoEl: string): boolean {
  const e = estadoDeHabito(h, marcados, hoy, creadoEl);
  if (e.hechoHoy) return true;
  if (diasDe(h).length) return e.tocaHoy && !e.cumplida;
  if (h.ritmo === "semanal") return !e.cumplida && e.alcanza && e.faltan === e.quedan;
  return e.tocaHoy;
}

/**
 * La cuenta que enseña Hoy («3 de 7») y que dibuja el agave.
 * Los pendientes de días anteriores NO cuentan: conservan su fecha y se deciden aparte.
 * Completar un pendiente no marca un hábito ni al revés: aquí solo se suman, cada uno por su lado.
 */
export function cuentaDelDia(fichas: readonly FichaContable[], habitos: readonly HabitoContable[], marcados: ReadonlyMap<string, ReadonlySet<string>>, hoy: string): CuentaDelDia {
  const plan = fichas.filter((f) => !f.cancelada && f.dia === hoy);
  const pendientes = { total: plan.length, hechas: plan.filter((f) => f.hecha).length };
  const vacio: ReadonlySet<string> = new Set();
  let total = 0;
  let hechas = 0;
  for (const h of habitos) {
    const dias = marcados.get(h.id) ?? vacio;
    if (!habitoCuentaHoy(h, dias, hoy, h.creadoEl)) continue;
    total++;
    if (dias.has(hoy)) hechas++;
  }
  return { total: pendientes.total + total, hechas: pendientes.hechas + hechas, pendientes, habitos: { total, hechas } };
}

const NUMEROS = ["cero", "una", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce"];
const enLetra = (n: number): string => NUMEROS[n] ?? String(n);

/** La frase bajo la cifra: «Te quedan cuatro para hoy», «Te queda una para hoy», «Cumpliste todo lo de hoy», «Planea tu día». */
export function fraseDelDia(c: Pick<CuentaDelDia, "total" | "hechas">): string {
  if (c.total === 0) return "Planea tu día";
  const faltan = c.total - c.hechas;
  if (faltan === 0) return "Cumpliste todo lo de hoy";
  return faltan === 1 ? "Te queda una para hoy" : `Te quedan ${enLetra(faltan)} para hoy`;
}

/** Lo que oye quien usa lector de pantalla: «3 de 7 cumplidas hoy». La cifra escrita dice lo mismo. */
export function etiquetaDelAgave(c: Pick<CuentaDelDia, "total" | "hechas">): string {
  if (c.total === 0) return "Sin nada planeado para hoy";
  return c.total === 1 ? `${c.hechas} de 1 cumplida hoy` : `${c.hechas} de ${c.total} cumplidas hoy`;
}

// --- Geometría -------------------------------------------------------------------------------------------------------------

export type EstadoDePenca = "cumplida" | "sigue" | "falta" | "tenue";

export interface Penca {
  /** Posición de izquierda (0) a derecha. */
  i: number;
  /** Grados desde la vertical: negativo a la izquierda. */
  angulo: number;
  largo: number;
  ancho: number;
  /** Dónde nace, con el origen en el centro de la base del agave e «y» hacia abajo. */
  x: number;
  y: number;
  estado: EstadoDePenca;
  /** El trazo SVG de la penca parada (base en 0,0 y punta hacia arriba). Se mueve con translate(x,y) rotate(angulo). */
  trazo: string;
}

/** Como mucho se dibujan 12 pencas; con más cosas, cada penca vale por varias y la cifra escrita dice la verdad. */
export const MAXIMO_DE_PENCAS = 12;
const ABANICO = 78;
/** Con el día vacío: cinco pencas tenues, solo de adorno. */
const PENCAS_DEL_DIA_VACIO = 5;

const n2 = (v: number): string => String(Math.round(v * 100) / 100);

/** El trazo de una penca de largo L y ancho W, con la base centrada en (0,0) y la punta en (0,−L). */
export function trazoDePenca(L: number, W: number): string {
  const k = W / 2;
  const p = (x: number, y: number): string => `${n2(x * k)} ${n2(-y * L)}`;
  return [
    "M 0 0",
    `L ${p(0.72, 0)}`,
    `C ${p(0.98, 0.12)}, ${p(1.12, 0.34)}, ${p(0.86, 0.54)}`,
    `C ${p(0.62, 0.72)}, ${p(0.16, 0.84)}, ${p(0, 1)}`,
    `C ${p(-0.16, 0.84)}, ${p(-0.62, 0.72)}, ${p(-0.86, 0.54)}`,
    `C ${p(-1.12, 0.34)}, ${p(-0.98, 0.12)}, ${p(-0.72, 0)}`,
    "Z",
  ].join(" ");
}

/**
 * Cuántas pencas se dibujan y cuántas de ellas van llenas.
 * Hasta 12 cosas: una penca por cosa. Con más: 12 pencas en proporción, sin mentir en los extremos
 * (ninguna llena si no hay nada hecho; todas llenas solo si todo está hecho).
 */
export function repartoDePencas(total: number, hechas: number): { pencas: number; llenas: number } {
  const t = Math.max(0, Math.floor(total));
  const h = Math.max(0, Math.min(t, Math.floor(hechas)));
  if (t <= MAXIMO_DE_PENCAS) return { pencas: t, llenas: h };
  if (h === 0) return { pencas: MAXIMO_DE_PENCAS, llenas: 0 };
  if (h === t) return { pencas: MAXIMO_DE_PENCAS, llenas: MAXIMO_DE_PENCAS };
  return { pencas: MAXIMO_DE_PENCAS, llenas: Math.max(1, Math.min(MAXIMO_DE_PENCAS - 1, Math.round((h * MAXIMO_DE_PENCAS) / t))) };
}

/**
 * Las pencas del agave, ya en el orden en que se pintan: primero las de afuera y al final la del centro.
 * Se llenan de izquierda a derecha; la que sigue va en cempasúchil solo si de verdad hay algo que sigue.
 */
export function pencasDelAgave(total: number, hechas: number, tamano: number, hayLaQueSigue: boolean): Penca[] {
  const { pencas: n, llenas } = repartoDePencas(total, hechas);
  const vacio = n === 0;
  const cuantas = vacio ? PENCAS_DEL_DIA_VACIO : n;
  const ancho = Math.min(0.3 * tamano, (2.15 * tamano) / cuantas);
  const r = 0.1 * tamano;
  const lista: Penca[] = [];
  for (let i = 0; i < cuantas; i++) {
    const angulo = cuantas === 1 ? 0 : -ABANICO + (2 * ABANICO * i) / (cuantas - 1);
    const rad = (angulo * Math.PI) / 180;
    const largo = 0.92 * tamano * (1 - (0.16 * Math.abs(angulo)) / 90);
    const estado: EstadoDePenca = vacio ? "tenue" : i < llenas ? "cumplida" : i === llenas && hayLaQueSigue ? "sigue" : "falta";
    lista.push({ i, angulo, largo, ancho, x: r * Math.sin(rad), y: r * (1 - Math.cos(rad)), estado, trazo: trazoDePenca(largo, ancho) });
  }
  // De afuera hacia el centro; entre dos igual de lejos, primero la izquierda.
  return lista.sort((a, b) => Math.abs(b.angulo) - Math.abs(a.angulo) || a.i - b.i);
}

/** El lienzo que ocupa un agave de ese tamaño: caben todas las pencas con su borde. El origen de las pencas queda en (cx, cy). */
export function lienzoDelAgave(tamano: number): { ancho: number; alto: number; cx: number; cy: number } {
  const borde = bordeDelAgave(tamano);
  const medio = 0.92 * tamano * (1 - (0.16 * ABANICO) / 90) * Math.sin((ABANICO * Math.PI) / 180) + 0.1 * tamano + 0.15 * tamano + borde;
  const arriba = 0.92 * tamano + borde;
  const abajo = 0.1 * tamano + 0.15 * tamano + borde;
  return { ancho: Math.ceil(medio * 2), alto: Math.ceil(arriba + abajo), cx: Math.ceil(medio), cy: Math.ceil(arriba) };
}

/** El borde entre pencas, del color del fondo: 3 puntos cuando el agave mide 150. */
export const bordeDelAgave = (tamano: number): number => Math.max(1, (3 * tamano) / 150);
