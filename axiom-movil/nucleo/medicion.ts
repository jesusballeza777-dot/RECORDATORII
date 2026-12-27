// Mediciones de una meta: totales, incrementos y correcciones. Reglas puras: no conocen la base, el reloj ni la pantalla.
import { textoPlano } from "../dominio/texto.ts";
import type { Lectura, ModoDeLectura } from "../datos/base.ts";

export interface PasoDeSerie {
  /** La lectura que se capturó primero en ese lugar de la serie. */
  original: Lectura;
  /** La que vale hoy: la misma, o su corrección más reciente. */
  efectiva: Lectura;
  modo: ModoDeLectura;
  cantidad: number;
  /** Total antes de este paso. null = todavía no había dato. */
  anterior: number | null;
  /** Total después de este paso. */
  total: number | null;
  corregida: boolean;
}

/**
 * Reconstruye la serie de una meta. Una corrección no borra: ocupa el lugar de la lectura que corrige, y los incrementos
 * posteriores se vuelven a sumar hasta el siguiente total. Así «leí 10 más» nunca se pierde ni se cuenta dos veces.
 */
export function serieDe(lecturas: readonly Lectura[], base = 0): PasoDeSerie[] {
  const orden = [...lecturas].sort((a, b) => a.id - b.id);
  const correccion = new Map<number, Lectura>();
  for (const l of orden) if (l.corrige !== null) correccion.set(l.corrige, l);
  const pasos: PasoDeSerie[] = [];
  let total: number | null = null;
  for (const original of orden) {
    if (original.corrige !== null) continue;
    let efectiva = original;
    for (let vueltas = 0; correccion.has(efectiva.id) && vueltas <= orden.length; vueltas++) efectiva = correccion.get(efectiva.id)!;
    const cantidad = efectiva.cantidad ?? efectiva.valor;
    const anterior = total;
    if (efectiva.modo === "total") total = cantidad;
    else if (efectiva.modo === "incremento") total = (total ?? base) + cantidad;
    pasos.push({ original, efectiva, modo: efectiva.modo, cantidad, anterior, total, corregida: efectiva !== original });
  }
  return pasos;
}

/** El total vigente de una meta. null = sin datos (no es lo mismo que cero). */
export function valorVigente(lecturas: readonly Lectura[], base = 0): number | null {
  const vivos = serieDe(lecturas, base).filter((p) => p.modo !== "anulada");
  return vivos.length ? vivos[vivos.length - 1]!.total : null;
}

/** El total más alto que la meta llegó a mostrar. Sirve para explicar un logro que se alcanzó y luego se corrigió. */
export const maximoMostrado = (lecturas: readonly Lectura[]): number | null =>
  lecturas.length ? Math.max(...lecturas.filter((l) => l.modo !== "anulada").map((l) => l.valor), Number.NEGATIVE_INFINITY) : null;

export const MAXIMO_DE_MEDICION = 1_000_000_000;

/** La cuenta que se enseña antes de confirmar: «120 + 10 = 130». */
export interface CuentaDeMedicion {
  modo: "total" | "incremento";
  cantidad: number;
  anterior: number | null;
  nuevo: number;
}

export type FaltaEnMedicion = "no_entera" | "negativa" | "cero" | "demasiado" | "sin_base";

export function cuentaDeMedicion(modo: "total" | "incremento", cantidad: number, anterior: number | null): CuentaDeMedicion | FaltaEnMedicion {
  if (!Number.isSafeInteger(cantidad)) return "no_entera";
  if (cantidad < 0) return "negativa";
  if (modo === "incremento") {
    if (cantidad === 0) return "cero";
    if (anterior === null) return "sin_base";
  }
  const nuevo = modo === "total" ? cantidad : anterior! + cantidad;
  if (nuevo > MAXIMO_DE_MEDICION) return "demasiado";
  return { modo, cantidad, anterior, nuevo };
}

export const TEXTO_DE_FALTA: Record<FaltaEnMedicion, string> = {
  no_entera: "Usa un número entero.",
  negativa: "La cantidad no puede ser negativa.",
  cero: "Para sumar, la cantidad debe ser mayor que cero.",
  demasiado: "Esa cantidad es demasiado grande.",
  sin_base: "Primero registra cuánto llevas en total.",
};

// --- Entender «Llevo 120 páginas» y «Leí 10 páginas más» ---

/** Para comparar unidades: sin acentos ni mayúsculas, y en singular («páginas» = «pagina», «lecciones» = «leccion»). */
export function unidadNormal(u: string): string {
  return textoPlano(u)
    .replace(/[^a-z0-9 ]/g, " ")
    .trim()
    .split(/\s+/)
    .map((p) => (p.length > 4 && p.endsWith("ces") ? p.slice(0, -3) + "z" : p))
    .map((p) => (p.length > 3 && p.endsWith("s") ? p.slice(0, -1) : p))
    .map((p) => (p.length > 3 && /[^aeiou]e$/.test(p) ? p.slice(0, -1) : p))
    .join(" ");
}

export interface MetaMedible {
  id: string;
  nombre: string;
  unidad: string;
}

export type MedicionDicha =
  | { tipo: "medicion"; modo: "total" | "incremento"; cantidad: number; unidad: string; candidatas: string[] }
  | { tipo: "sin_meta"; unidad: string }
  | { tipo: "no_entera" };

const QUITA_PUNTUACION = (frase: string): string =>
  textoPlano(frase.normalize("NFC"))
    .replace(/[¿?¡!;:]+/g, " ")
    .replace(/[.,]/g, (m, i: number, s: string) => (/\d/.test(s[i - 1] ?? "") && /\d/.test(s[i + 1] ?? "") ? m : " "))
    .replace(/\s+/g, " ")
    .trim();

/** Una orden de alta explícita nunca es una medición: «Agrega a mis pendientes de hoy leer 10 páginas» crea un pendiente. */
const ES_ALTA_EXPLICITA = /^(?:agrega(?:r)?|anade|anota|pon|apunta|recuerdame)(?:me)?\b.*\bpendientes?\b|^recuerdame\b/;

/**
 * Distingue cuánto llevas de cuánto añadiste. Solo propone: quien confirma es la persona, viendo la cuenta.
 * Devuelve null cuando la frase no habla de una medición.
 */
export function leerMedicion(frase: string, metas: readonly MetaMedible[]): MedicionDicha | null {
  const t = QUITA_PUNTUACION(frase);
  if (!t || ES_ALTA_EXPLICITA.test(t)) return null;
  const m = t.match(/^(.*?)\b(\d+(?:[.,]\d+)?)\s+(?:de\s+)?([a-z][a-z ]*?)(\s+mas)?(?:\s+(?:de|en|a|para|al|del)\s+(?:mi |la |el |mis )?(.+))?$/);
  if (!m) return null;
  const antes = m[1]!.trim();
  const esTotal = /^(?:ya |hoy |hasta hoy )?(?:llevo|voy en|voy|van|acumulo|tengo ya)$/.test(antes);
  const verbo = antes.split(" ").pop() ?? "";
  const esPasado = /^(?:hoy |ya |ayer )?[a-z]+$/.test(antes) && /(?:e|i|ice|uve)$/.test(verbo) && !/(?:ar|er|ir)$/.test(verbo);
  const esSuma = /^(?:hoy |ya )?(?:suma|sumale|sumar|sume|agrega|agregale|anade|registra|anota)$/.test(antes);
  const dijoMas = !!m[4];
  const fuerte = esTotal || dijoMas;
  if (!fuerte && !esPasado && !esSuma) return null;
  const unidad = unidadNormal(m[3]!);
  const filtro = m[5] ? textoPlano(m[5]).trim() : "";
  let candidatas = metas.filter((x) => unidadNormal(x.unidad) === unidad);
  if (filtro && candidatas.length > 1) {
    const porNombre = candidatas.filter((x) => textoPlano(x.nombre).includes(filtro));
    if (porNombre.length) candidatas = porNombre;
  }
  if (!candidatas.length) return fuerte ? { tipo: "sin_meta", unidad: m[3]!.trim() } : null;
  if (/[.,]/.test(m[2]!)) return { tipo: "no_entera" };
  return { tipo: "medicion", modo: esTotal ? "total" : "incremento", cantidad: Number(m[2]), unidad: m[3]!.trim(), candidatas: candidatas.map((x) => x.id) };
}
