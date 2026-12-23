import { diaValido, diasDeUnDiaAOtro } from './fechas';

// Decisiones (F04, H04.5): que se decidio, por que, y un dia para revisar como salio.
// Solo reglas: sin base, sin pantalla y sin reloj propio. «hoy» llega como parametro.

export const VALORACIONES = ['funciono', 'a_medias', 'no_funciono'] as const;
export type Valoracion = (typeof VALORACIONES)[number];

export interface DatosDeDecision {
  problema: string; alternativas: string | null; decision: string; razon: string; resultadoEsperado: string | null;
  /** El dia en que se tomo y el dia en que toca revisar como salio (AAAA-MM-DD). */
  tomadaEl: string; evaluarEl: string;
}

const limpio = (t: string | null | undefined): string | null => (t === null || t === undefined || t.trim() === '' ? null : t.trim());

export const decisionLimpia = (d: {
  problema: string; alternativas?: string | null | undefined; decision: string; razon: string; resultadoEsperado?: string | null | undefined; tomadaEl: string; evaluarEl: string;
}): DatosDeDecision => ({
  problema: d.problema.trim(), alternativas: limpio(d.alternativas), decision: d.decision.trim(), razon: d.razon.trim(),
  resultadoEsperado: limpio(d.resultadoEsperado), tomadaEl: d.tomadaEl, evaluarEl: d.evaluarEl,
});

const esDia = (d: string): boolean => { try { diaValido(d); return true; } catch { return false; } };

/**
 * Lo que le falta a una decision para guardarse, por su codigo. Vacio = se puede guardar.
 * fechaNueva: el dia de evaluar se esta poniendo o cambiando ahora, asi que debe ser un dia que todavia no llega
 * (un recordatorio para hoy o para ayer sonaria de inmediato). Si no cambia, se respeta el que ya tenia.
 */
export function faltaEnDecision(d: DatosDeDecision, hoy: string, fechaNueva: boolean): string[] {
  const f: string[] = [];
  if (d.problema === '') f.push('FALTA_PROBLEMA');
  if (d.decision === '') f.push('FALTA_DECISION');
  if (d.razon === '') f.push('FALTA_RAZON');
  if (!esDia(d.tomadaEl) || !esDia(d.evaluarEl)) return [...f, 'FECHA_INVALIDA'];
  if (d.tomadaEl > hoy) f.push('DECISION_EN_EL_FUTURO');
  if (d.evaluarEl <= d.tomadaEl) f.push('EVALUAR_ANTES_DE_DECIDIR');
  else if (fechaNueva && d.evaluarEl <= hoy) f.push('EVALUACION_PASADA');
  return f;
}

/** Lo que le falta a una evaluacion: como salio ya viene elegido; falta decir que se aprendio. */
export const faltaEnEvaluacion = (aprendizaje: string): string[] => (aprendizaje.trim() === '' ? ['FALTA_APRENDIZAJE'] : []);

/** En que momento esta: ya se evaluo, ya toca (llego su dia), toca pronto (7 dias o menos) o todavia falta. */
export type MomentoDeDecision = 'evaluada' | 'toca' | 'pronto' | 'a_tiempo';
export const DIAS_DE_PRONTO = 7;

/** dias: cuantos faltan para evaluarla (0 = hoy, negativo = dias de atraso). */
export function momentoDeDecision(evaluarEl: string, evaluada: boolean, hoy: string): { momento: MomentoDeDecision; dias: number } {
  const dias = diasDeUnDiaAOtro(hoy, evaluarEl);
  return { dias, momento: evaluada ? 'evaluada' : dias <= 0 ? 'toca' : dias <= DIAS_DE_PRONTO ? 'pronto' : 'a_tiempo' };
}

/** El folio de una decision: D-001. */
export const folioDeDecision = (numero: number): string => `D-${String(numero).padStart(3, '0')}`;

/** Un texto largo en una linea corta, sin cortar a media palabra cuando se puede. */
export function recortar(texto: string, max = 90): string {
  const t = texto.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const corte = t.slice(0, max - 1), espacio = corte.lastIndexOf(' ');
  return `${(espacio > max / 2 ? corte.slice(0, espacio) : corte).trimEnd()}…`;
}
