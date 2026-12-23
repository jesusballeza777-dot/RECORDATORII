import type { TipoDeCondicion } from './condiciones';
import { ETAPAS, type Etapa, type Situacion } from './expediente';

// Lo propio de AXIOM sobre las seis etapas (apartados 9.1 a 9.3). Las reglas de R15 viven, sin cambios, en expediente.ts.

/** A que situacion se puede llevar una etapa. Nunca se regresa a «sin iniciar» (Mapa 6). */
export const SITUACIONES_ELEGIBLES = ['en_negociacion', 'lograda', 'detenida', 'no_aplica'] as const;
export type SituacionElegible = (typeof SITUACIONES_ELEGIBLES)[number];

/** La condicion comercial que guarda cada etapa al lograrse (9.1). El acercamiento y el contrato no guardan ninguna. */
export const CONDICIONES_DE: Record<Etapa, readonly TipoDeCondicion[]> = {
  acercamiento: [], credito: ['plazo_credito', 'limite_credito'], lista_precios: ['lista_precios'],
  descuento_volumen: ['descuento_volumen'], descuento_pronto_pago: ['descuento_pronto_pago'], contrato: [],
};

export const estaResuelta = (s: Situacion): boolean => s === 'lograda' || s === 'no_aplica';

/**
 * De que etapa conviene proponer pendientes despues de un cambio (9.3: al entrar a una etapa se ofrecen sus titulos).
 * - Si entra en negociacion: los de esa misma etapa.
 * - Si se resuelve: los de la siguiente que falte, buscando hacia adelante y luego desde el principio.
 * - Si se detiene: ninguno; lo que toca es destrabarla.
 */
export function etapaQueSigue(etapa: Etapa, nueva: Situacion, situaciones: Record<Etapa, Situacion>): Etapa | null {
  if (nueva === 'en_negociacion') return etapa;
  if (!estaResuelta(nueva)) return null;
  const despues = { ...situaciones, [etapa]: nueva };
  const i = ETAPAS.indexOf(etapa);
  return [...ETAPAS.slice(i + 1), ...ETAPAS.slice(0, i)].find((x) => !estaResuelta(despues[x]) && despues[x] !== 'detenida') ?? null;
}
