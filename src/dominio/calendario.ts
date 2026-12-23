// Calendario laboral (H03.1): que dias se trabaja y cuales no. Sin Electron, sin base, sin reloj propio.
// Lo usan el pronto pago (R17), las rutinas (R10), la agenda y el repaso de la mañana.
import { diaDeSemanaDe, sumarDias } from './fechas';

export interface Calendario {
  /** 1 = lunes ... 7 = domingo. */
  dias: readonly number[];
  /** Dias inhabiles, AAAA-MM-DD. */
  inhabiles: ReadonlySet<string>;
}

export const calendarioDe = (j: { dias: readonly number[]; inhabiles: readonly string[] }): Calendario =>
  ({ dias: j.dias, inhabiles: new Set(j.inhabiles) });

/** Se trabaja ese dia: es uno de los dias de la semana elegidos y no esta marcado como inhabil. */
export const esLaboral = (dia: string, c: Calendario): boolean => c.dias.includes(diaDeSemanaDe(dia)) && !c.inhabiles.has(dia);

// Tope para no dar vueltas sin fin si todos los dias quedaran inhabiles: un año de dias seguidos sin trabajo no existe.
const TOPE = 400;
function buscar(desde: string, paso: 1 | -1, c: Calendario): string {
  if (c.dias.length === 0) throw new Error('SIN_DIAS_LABORALES');
  let d = desde;
  for (let i = 0; i < TOPE; i++) {
    if (esLaboral(d, c)) return d;
    d = sumarDias(d, paso);
  }
  throw new Error('SIN_DIAS_LABORALES');
}
/** Ese dia si se trabaja; si no, el siguiente que si. */
export const laboralDesde = (dia: string, c: Calendario): string => buscar(dia, 1, c);
/** Ese dia si se trabaja; si no, el anterior que si. */
export const laboralHasta = (dia: string, c: Calendario): string => buscar(dia, -1, c);

/** Los proximos n dias de trabajo, contando el propio dia si se trabaja. */
export function proximosLaborales(desde: string, n: number, c: Calendario): string[] {
  const dias: string[] = [];
  let d = desde;
  while (dias.length < n) {
    d = laboralDesde(d, c);
    dias.push(d);
    d = sumarDias(d, 1);
  }
  return dias;
}

/** Que hacer cuando una fecha cae en dia sin trabajo: dejarla, adelantarla o atrasarla (rutinas, 21.3). */
export type ReglaDeInhabil = 'respetar' | 'anterior' | 'siguiente';
export const ajustarAlCalendario = (dia: string, regla: ReglaDeInhabil, c: Calendario): string =>
  (regla === 'respetar' || esLaboral(dia, c) ? dia : regla === 'anterior' ? laboralHasta(dia, c) : laboralDesde(dia, c));
