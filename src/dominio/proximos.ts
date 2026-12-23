// Lo que viene: cuanto falta para cada cosa y en que momentos la burbuja lo recuerda. Sin Electron, base ni React.

/** Minutos antes del momento en que la burbuja avisa: 2 horas, 1 hora, 30, 15 y 5 minutos, y al llegar la hora. */
export const HITOS_MIN = [120, 60, 30, 15, 5, 0] as const;
export type Hito = (typeof HITOS_MIN)[number];

export interface Falta { pasado: boolean; dias: number; horas: number; minutos: number; total: number }

/** Parte los minutos que faltan (o que ya pasaron, si es negativo) en dias, horas y minutos. */
export function faltaDe(total: number): Falta {
  const m = Math.abs(total);
  return { pasado: total < 0, dias: Math.floor(m / 1440), horas: Math.floor((m % 1440) / 60), minutos: m % 60, total };
}

export type Urgencia = 'vencido' | 'ya' | 'pronto' | 'hoy' | 'despues';
/** Que tan cerca esta: ya paso, faltan 15 min o menos, 2 horas o menos, 24 horas o menos, o mas. */
export const urgenciaDe = (minutos: number): Urgencia =>
  (minutos < 0 ? 'vencido' : minutos <= 15 ? 'ya' : minutos <= 120 ? 'pronto' : minutos <= 1440 ? 'hoy' : 'despues');

/**
 * El hito que se cruzo entre dos lecturas del reloj: de 61 a 59 minutos cruza el de 60.
 * Si se cruzaron varios (la computadora estuvo dormida) vale el mas cercano al momento. null = ninguno.
 */
export function hitoCruzado(antes: number, ahora: number): Hito | null {
  if (ahora >= antes || ahora < 0) return null;
  const cruzados = HITOS_MIN.filter((h) => ahora <= h && h < antes);
  return cruzados.length === 0 ? null : (Math.min(...cruzados) as Hito);
}

/** Cuanto del anillo queda pintado: lleno a 2 horas o mas, vacio al llegar la hora. */
export const porcionDelAnillo = (minutos: number): number => Math.max(0, Math.min(1, minutos / 120));
