import { hoyLocal } from './fechas';

/** Seguimiento (11.5): en que pestaña cae lo que se espera de alguien. Sin base ni reloj propio. */
export const PESTANAS_DE_SEGUIMIENTO = ['vencido', 'hoy', 'proximo', 'por_validar'] as const;
export type PestanaDeSeguimiento = (typeof PESTANAS_DE_SEGUIMIENTO)[number];

export interface LoQueSeEspera {
  /** Ya llego la entrega y falta revisarla. */
  porRevisar: boolean;
  /** Hora de la promesa que sigue contando (vigente, o incumplida sin atender). null = sin promesa. */
  promesaEn: string | null;
  /** Cuando toca volver a preguntar. null = sin revision activa. */
  revisionEn: string | null;
  /** El limite de la ficha ya vencio: lo que se espera ya va tarde aunque la promesa siga viva. */
  limiteVencido?: boolean;
}

/**
 * Por validar: ya llego y falta revisarlo. Vencido: paso la hora prometida, ya toca volver a preguntar o vencio el limite.
 * Hoy: lo mas proximo cae hoy (dia local). Proximo: despues. Sin ninguna fecha cae en Hoy, para que no se pierda.
 */
export function pestanaDeSeguimiento(e: LoQueSeEspera, ahora: string, zona: string): PestanaDeSeguimiento {
  if (e.porRevisar) return 'por_validar';
  if (e.limiteVencido || (e.promesaEn !== null && ahora > e.promesaEn) || (e.revisionEn !== null && ahora >= e.revisionEn)) return 'vencido';
  const proxima = instanteMasProximo(e);
  if (proxima === null) return 'hoy';
  return hoyLocal(proxima, zona) === hoyLocal(ahora, zona) ? 'hoy' : 'proximo';
}

/** Lo que pasa primero: la promesa o la revision. Sirve para ordenar la lista. */
export function instanteMasProximo(e: Pick<LoQueSeEspera, 'promesaEn' | 'revisionEn'>): string | null {
  if (e.promesaEn === null) return e.revisionEn;
  if (e.revisionEn === null) return e.promesaEn;
  return e.promesaEn < e.revisionEn ? e.promesaEn : e.revisionEn;
}
