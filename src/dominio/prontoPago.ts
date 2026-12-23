// Pronto pago (5.6, R17): AXIOM avisa unos dias habiles antes de que se pierda el descuento.
// Sin Electron, sin base, sin reloj propio: la hora llega como parametro.
import { localAUTC, restarHabiles } from './fechas';

export interface CalendarioDePago {
  /** 1 = lunes ... 7 = domingo. */
  dias: readonly number[];
  inhabiles: readonly string[];
  /** Hora de entrada, HH:mm local: a esa hora se pone la revision (5.6). */
  inicio: string;
}

/** El dia en que toca revisar: n dias habiles antes de que se pierda el descuento, sin contar inhabiles. */
export const diaDeRevision = (vence: string, diasHabiles: number, c: CalendarioDePago): string =>
  restarHabiles(vence, diasHabiles, [...c.dias], new Set(c.inhabiles));

/** El instante en que toca revisar: ese dia, a la hora de entrada. Lanza SIN_DIAS_LABORALES si no hay dias de trabajo. */
export const instanteDeRevision = (vence: string, diasHabiles: number, c: CalendarioDePago, zona: string): string =>
  localAUTC(`${diaDeRevision(vence, diasHabiles, c)}T${c.inicio}`, zona);

/** R17: si la fecha de revision ya paso, se avisa al momento. */
export function revisionDeProntoPago(vence: string, diasHabiles: number, c: CalendarioDePago, zona: string, ahora: string): { venceEn: string; alMomento: boolean } {
  const cuando = instanteDeRevision(vence, diasHabiles, c, zona);
  return cuando <= ahora ? { venceEn: ahora, alMomento: true } : { venceEn: cuando, alMomento: false };
}
