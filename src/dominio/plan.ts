// Plan maestro (F04, apartados 13.4 y 16.7): objetivos con su indicador. Reglas puras: no leen la base ni el reloj.
// Unidades: un porcentaje va en puntos base (70 % = 7000), el dinero en centavos y una cantidad en enteros.
import { aCentavos, aPuntosBase, pesosDe } from './condiciones';
import { conUnDecimal } from './credito';
import { diaValido } from './fechas';

export const UNIDADES_DE_OBJETIVO = ['porcentaje', 'cantidad', 'dinero'] as const;
export type UnidadDeObjetivo = (typeof UNIDADES_DE_OBJETIVO)[number];
/** De donde sale el numero: de las mediciones de «Credito», de los hitos aceptados o de lecturas que anota Francisco. */
export const FUENTES_DE_OBJETIVO = ['credito', 'hitos', 'manual'] as const;
export type FuenteDeObjetivo = (typeof FUENTES_DE_OBJETIVO)[number];
export type SituacionDeObjetivo = 'sin_datos' | 'en_curso' | 'logrado' | 'vencido';

export const MAXIMO_DE_UNIDAD: Record<UnidadDeObjetivo, number> = { porcentaje: 10_000, cantidad: 1_000_000_000, dinero: 100_000_000_000_00 };
export const TODO_EN_PUNTOS_BASE = 10_000;

const esDia = (d: string): boolean => { try { diaValido(d); return true; } catch { return false; } };
const enRango = (v: number, unidad: UnidadDeObjetivo): boolean => Number.isSafeInteger(v) && v >= 0 && v <= MAXIMO_DE_UNIDAD[unidad];

export interface DatosDeObjetivo {
  nombre: string; indicador: string; unidad: UnidadDeObjetivo; fuente: FuenteDeObjetivo;
  base: number | null; meta: number | null; corte: string; anio: number | null;
}

/**
 * Deja el objetivo como se guarda segun su fuente:
 * - credito: porcentaje, sin meta propia (vive en «Credito») y con el año de su corte;
 * - hitos: porcentaje de 0 a 100, que es la suma de los pesos de los hitos aceptados;
 * - manual: lo que Francisco diga; sin punto de partida, parte de cero.
 */
export function objetivoLimpio(o: DatosDeObjetivo): DatosDeObjetivo {
  const nombre = o.nombre.trim().replace(/\s+/g, ' '), indicador = o.indicador.trim();
  if (o.fuente === 'credito') return { ...o, nombre, indicador, unidad: 'porcentaje', meta: null, anio: esDia(o.corte) ? Number(o.corte.slice(0, 4)) : null };
  if (o.fuente === 'hitos') return { ...o, nombre, indicador, unidad: 'porcentaje', base: 0, meta: TODO_EN_PUNTOS_BASE, anio: null };
  return { ...o, nombre, indicador, base: o.base ?? 0, anio: null };
}

/** Que le falta a un objetivo (ya limpio) para guardarse. Lista vacia = se puede. */
export function faltaEnObjetivo(o: DatosDeObjetivo): string[] {
  const f: string[] = [];
  if (o.nombre === '') f.push('FALTA_NOMBRE_DE_OBJETIVO');
  if (o.indicador === '') f.push('FALTA_INDICADOR');
  if (!esDia(o.corte)) f.push('FECHA_INVALIDA');
  if (o.base !== null && !enRango(o.base, o.unidad)) f.push('VALOR_DE_OBJETIVO_INVALIDO');
  if (o.fuente !== 'credito') {
    if (o.meta === null) f.push('FALTA_META_DE_OBJETIVO');
    else if (!enRango(o.meta, o.unidad)) f.push('VALOR_DE_OBJETIVO_INVALIDO');
    else if (o.meta === (o.base ?? 0)) f.push('META_IGUAL_A_PARTIDA');
  }
  return [...new Set(f)];
}

/** Que le falta a una lectura: el valor del indicador en un dia que ya llego. */
export function faltaEnLectura(l: { fecha: string; valor: number }, unidad: UnidadDeObjetivo, hoy: string): string[] {
  const f: string[] = [];
  if (!esDia(l.fecha)) f.push('FECHA_INVALIDA');
  else if (l.fecha > hoy) f.push('FECHA_FUTURA');
  if (!enRango(l.valor, unidad)) f.push('VALOR_DE_OBJETIVO_INVALIDO');
  return f;
}

/** La lectura que vale: la del dia mas reciente y, si ese dia se corrigio, la ultima que se anoto. */
export function lecturaVigente<T extends { numero: number; fecha: string }>(lecturas: readonly T[]): T | null {
  return [...lecturas].sort((a, b) => (a.fecha === b.fecha ? b.numero - a.numero : a.fecha < b.fecha ? 1 : -1))[0] ?? null;
}

/**
 * Cuanto del camino se lleva, en puntos base de 0 a 10000: (actual − partida) ÷ (meta − partida).
 * Sirve igual cuando la meta es bajar (de 20 a 5). Con enteros exactos y truncado: 99.99 % no se ve como «logrado».
 * null: sin datos (no hay valor, no hay meta, o meta y partida son iguales).
 */
export function avanceDeObjetivo(base: number | null, meta: number | null, actual: number | null): number | null {
  if (meta === null || actual === null) return null;
  const partida = base ?? 0;
  if (meta === partida || ![partida, meta, actual].every(Number.isSafeInteger)) return null;
  const pb = Number((BigInt(actual - partida) * BigInt(TODO_EN_PUNTOS_BASE)) / BigInt(meta - partida));
  return Math.max(0, Math.min(TODO_EN_PUNTOS_BASE, pb));
}

/** Lo que falta para la meta, en la unidad del objetivo (nunca negativo). null: sin datos. */
export function faltaParaLaMeta(meta: number | null, actual: number | null): number | null {
  return meta === null || actual === null ? null : Math.abs(meta - actual);
}

/** Como va: logrado si ya llego; vencido si el corte paso sin llegar; sin datos si no hay con que medir. */
export function situacionDeObjetivo(avancePb: number | null, corte: string, hoy: string): SituacionDeObjetivo {
  if (avancePb !== null && avancePb >= TODO_EN_PUNTOS_BASE) return 'logrado';
  if (hoy > corte) return 'vencido';
  return avancePb === null ? 'sin_datos' : 'en_curso';
}

// --- Como se escribe y como se lee un valor segun su unidad ---

/** "42.5" a 4250 puntos base, "12" a 12, "150,000" a 15000000 centavos. null: eso no es un valor de esa unidad. */
export function aValorDeObjetivo(texto: string, unidad: UnidadDeObjetivo): number | null {
  if (unidad === 'porcentaje') return aPuntosBase(texto);
  if (unidad === 'dinero') return aCentavos(texto);
  const t = texto.replace(/[\s,]/g, '');
  return /^\d{1,10}$/.test(t) && Number(t) <= MAXIMO_DE_UNIDAD.cantidad ? Number(t) : null;
}

/** 4250 a "42.5%", 1200 a "1,200", 15000000 a "$150,000". */
export function valorDeObjetivoLegible(valor: number, unidad: UnidadDeObjetivo): string {
  if (unidad === 'porcentaje') return `${conUnDecimal(valor)}%`;
  if (unidad === 'dinero') return `$${pesosDe(valor)}`;
  return valor.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Lo mismo, para volver a ponerlo en un campo y editarlo ("42.5", "1200", "150,000"). */
export function valorDeObjetivoEditable(valor: number, unidad: UnidadDeObjetivo): string {
  if (unidad === 'porcentaje') return `${Math.trunc(valor / 100)}${valor % 100 === 0 ? '' : `.${(valor % 100).toString().padStart(2, '0').replace(/0$/, '')}`}`;
  if (unidad === 'dinero') return pesosDe(valor);
  return String(valor);
}
