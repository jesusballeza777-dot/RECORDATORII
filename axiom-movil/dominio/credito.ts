// Compras a credito (15.1, H03.8). Sin Electron, sin base, sin reloj.
// Dinero en centavos enteros; porcentajes en puntos base (7000 = 70 %).
import { avanceCredito } from './calculos.ts';

/** D05: 70 % de las compras del año a credito. Vale mientras no se fije otra meta. */
export const OBJETIVO_POR_DEFECTO_PB = 7000;
export const MAXIMO_CENTAVOS = 100_000_000_000_00;
export const ANIO_MINIMO = 2020, ANIO_MAXIMO = 2100;

/** "2027-03" si es un mes de verdad. Lanza MES_INVALIDO. */
export function mesValido(mes: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(mes);
  const anio = m ? Number(m[1]) : 0, numero = m ? Number(m[2]) : 0;
  if (!m || anio < ANIO_MINIMO || anio > ANIO_MAXIMO || numero < 1 || numero > 12) throw new Error('MES_INVALIDO');
  return mes;
}
export const anioDe = (mes: string): number => Number(mes.slice(0, 4));
export const mesesDelAnio = (anio: number): string[] => Array.from({ length: 12 }, (_, i) => `${anio}-${String(i + 1).padStart(2, '0')}`);

/** Lo que no deja guardar una medicion: en orden, todo lo que falta. */
export function faltaEnMedicion(m: { mes: string; totalCentavos: number; creditoCentavos: number; fuente: string }, mesActual: string): string[] {
  const f: string[] = [];
  try { if (mesValido(m.mes) > mesActual) f.push('MES_FUTURO'); } catch { f.push('MES_INVALIDO'); }
  const cantidad = (n: number): boolean => Number.isInteger(n) && n >= 0 && n <= MAXIMO_CENTAVOS;
  if (!cantidad(m.totalCentavos) || !cantidad(m.creditoCentavos)) f.push('CANTIDAD_INVALIDA');
  else if (m.creditoCentavos > m.totalCentavos) f.push('CREDITO_MAYOR_QUE_TOTAL');
  if (m.fuente.trim() === '') f.push('FALTA_FUENTE');
  return f;
}

/** Lo que no deja guardar una meta: objetivo de 0.01 % a 100 % y, si hay estimado, mayor que cero. */
export function faltaEnMeta(m: { anio: number; objetivoPb: number; estimadoCentavos: number | null }): string[] {
  const f: string[] = [];
  if (!Number.isInteger(m.anio) || m.anio < ANIO_MINIMO || m.anio > ANIO_MAXIMO) f.push('ANIO_INVALIDO');
  if (!Number.isInteger(m.objetivoPb) || m.objetivoPb < 1 || m.objetivoPb > 10_000) f.push('OBJETIVO_INVALIDO');
  if (m.estimadoCentavos !== null && (!Number.isInteger(m.estimadoCentavos) || m.estimadoCentavos <= 0 || m.estimadoCentavos > MAXIMO_CENTAVOS)) f.push('ESTIMADO_INVALIDO');
  return f;
}

/** La medicion vigente de un mes: su ultima version. */
export interface MedicionVigente { mes: string; version: number; totalCentavos: number; creditoCentavos: number }
export interface FilaDeCredito extends MedicionVigente {
  /** Credito entre total de ese mes. null: ese mes no hubo compras. */
  delMesPb: number | null;
  acumuladoTotal: number; acumuladoCredito: number;
  /** Credito acumulado entre total acumulado hasta ese mes. null: todavia no hay compras. */
  acumuladoPb: number | null;
}
/**
 * Parte entre todo, en puntos base. Se TRUNCA a la centesima (no se redondea) y con enteros exactos: asi el decimal que se
 * muestra (conUnDecimal) es el redondeo del valor real. Redondear dos veces hacia que 42.949 % se viera como 43.0 %.
 */
export function puntosBase(parte: number, todo: number): number | null {
  if (!(todo > 0) || !Number.isSafeInteger(parte) || !Number.isSafeInteger(todo)) return null;
  return Number((BigInt(parte) * 10_000n) / BigInt(todo));
}
const pb = puntosBase;

/** La tabla del año: cada mes medido con su porcentaje y el acumulado hasta ahi. */
export function tablaDeCredito(mediciones: readonly MedicionVigente[]): FilaDeCredito[] {
  let total = 0, credito = 0;
  return [...mediciones].sort((a, b) => a.mes.localeCompare(b.mes)).map((m) => {
    total += m.totalCentavos; credito += m.creditoCentavos;
    return { ...m, delMesPb: pb(m.creditoCentavos, m.totalCentavos), acumuladoTotal: total, acumuladoCredito: credito, acumuladoPb: pb(credito, total) };
  });
}

/**
 * sin_estimado: solo hay avance; falta el total de compras del año.
 * estimado_rebasado: ya se compro mas de lo estimado; hay que actualizarlo.
 * meta_asegurada: el credito acumulado ya cubre la meta de todo el año.
 * no_alcanzable: ni comprando todo lo que falta a credito se llega.
 */
export type SituacionDeCredito = 'sin_estimado' | 'estimado_rebasado' | 'meta_asegurada' | 'no_alcanzable' | 'alcanzable';
export interface ResumenDeCredito {
  totalCentavos: number; creditoCentavos: number;
  /** null: «Sin datos» (todavia no hay compras). */
  avancePb: number | null;
  /** De lo que falta por comprar, cuanto debe ser a credito. null: no se puede calcular. */
  ritmoPb: number | null;
  situacion: SituacionDeCredito;
  /** Diciembre ya esta medido: se usa el total real, no el estimado. */
  anioCerrado: boolean;
  /** El total del año con el que se calculo el ritmo. */
  anualCentavos: number | null;
  /** Lo que falta por comprar en el año y cuanto de eso debe ser a credito para llegar. */
  porComprarCentavos: number | null; faltaACreditoCentavos: number | null;
  ultimoMes: string | null;
}

/** El avance y el ritmo necesario (15.1) con las reglas de diciembre y del estimado rebasado. */
export function resumenDeCredito(filas: readonly FilaDeCredito[], meta: { objetivoPb: number; estimadoCentavos: number | null }, anio: number): ResumenDeCredito {
  const ultima = filas.at(-1);
  const total = ultima?.acumuladoTotal ?? 0, credito = ultima?.acumuladoCredito ?? 0;
  const anioCerrado = filas.some((f) => f.mes === `${anio}-12`);
  const anual = anioCerrado ? total : meta.estimadoCentavos;
  const base = { totalCentavos: total, creditoCentavos: credito, avancePb: pb(credito, total), anioCerrado, ultimoMes: ultima?.mes ?? null };
  if (anual !== null && !anioCerrado && total > anual) {
    return { ...base, ritmoPb: null, situacion: 'estimado_rebasado', anualCentavos: anual, porComprarCentavos: null, faltaACreditoCentavos: null };
  }
  const r = avanceCredito({ total, credito, estimadoAnual: anual, objetivoPb: meta.objetivoPb });
  const falta = anual === null ? null : Math.max(0, Math.ceil((meta.objetivoPb * anual) / 10_000) - credito);
  return {
    ...base, situacion: r.situacion, anualCentavos: anual,
    // El mismo ritmo de avanceCredito, con enteros: (objetivo × anual − credito) ÷ (anual − total), truncado a la centesima.
    ritmoPb: r.ritmo === null || anual === null ? null : r.ritmo <= 0 ? 0
      : Number((BigInt(meta.objetivoPb) * BigInt(anual) - BigInt(credito) * 10_000n) / BigInt(anual - total)),
    porComprarCentavos: anual === null ? null : Math.max(0, anual - total), faltaACreditoCentavos: falta,
  };
}

/** Puntos base a "42.0": siempre con un decimal, como en la pantalla del 11.10. */
export const conUnDecimal = (puntosBase: number): string => (Math.round(puntosBase / 10) / 10).toFixed(1);
