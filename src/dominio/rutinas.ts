// Rutinas (R10, H03.4): lo que se repite. Sin Electron, sin base, sin reloj propio.
// Una rutina dice en que fechas toca («fecha de la rutina»); el calendario laboral decide para que dia se planea.
import { ajustarAlCalendario, esLaboral, type Calendario, type ReglaDeInhabil } from './calendario';
import { diaDeSemanaDe, ocurrenciaMensual, sumarDias } from './fechas';

export const FRECUENCIAS = ['diaria', 'semanal', 'mensual'] as const;
export type Frecuencia = (typeof FRECUENCIAS)[number];
export const REGLAS_DE_INHABIL = ['respetar', 'anterior', 'siguiente'] as const;

/** Con cuantos dias de anticipacion se crean las fichas de una rutina (14.2: solo hoy y los 7 dias siguientes). */
export const DIAS_DE_ANTICIPACION = 7;

export interface ReglaDeRutina {
  frecuencia: Frecuencia;
  /** Semanal: 1 = lunes ... 7 = domingo. */
  diasSemana: readonly number[] | null;
  /** Mensual: 1 a 31. Si el mes no tiene ese dia se usa el ultimo, y el 31 se conserva para el mes siguiente (R10). */
  diaMes: number | null;
  inicia: string;
  termina: string | null;
  /** Que hacer si la fecha cae en dia sin trabajo: dejarla en su fecha, pasarla al dia habil anterior o al siguiente. */
  inhabil: ReglaDeInhabil;
}

/** Lo que le falta a una rutina para poder guardarse, como codigos (la interfaz los pone en palabras). */
export function faltantesDeRutina(r: ReglaDeRutina): string[] {
  const f: string[] = [];
  if (r.frecuencia === 'semanal' && (r.diasSemana ?? []).length === 0) f.push('FALTAN_DIAS_DE_RUTINA');
  if (r.frecuencia === 'mensual' && r.diaMes === null) f.push('FALTA_DIA_DEL_MES');
  if (r.termina !== null && r.termina < r.inicia) f.push('FIN_ANTES_DE_INICIO');
  return f;
}

/** ¿Toca la rutina en esa fecha? Diaria quiere decir «cada dia de trabajo». */
export function tocaEn(r: ReglaDeRutina, fecha: string, c: Calendario): boolean {
  if (fecha < r.inicia || (r.termina !== null && fecha > r.termina)) return false;
  if (r.frecuencia === 'diaria') return esLaboral(fecha, c);
  if (r.frecuencia === 'semanal') return (r.diasSemana ?? []).includes(diaDeSemanaDe(fecha));
  if (r.diaMes === null) return false;
  return ocurrenciaMensual(Number(fecha.slice(0, 4)), Number(fecha.slice(5, 7)), r.diaMes) === fecha;
}

/** Para que dia se planea la ocurrencia de esa fecha. Sin dias laborales no hay a donde moverla: se queda en su fecha. */
export function planDe(r: ReglaDeRutina, fecha: string, c: Calendario): string {
  if (r.frecuencia === 'diaria') return fecha;
  try { return ajustarAlCalendario(fecha, r.inhabil, c); } catch { return fecha; }
}

export interface Ocurrencia {
  /** La fecha de la rutina: con la rutina, identifica a la ocurrencia y no se repite (R10). */
  fecha: string;
  /** El dia para el que se planea (puede moverse por un dia inhabil). */
  plan: string;
}

/** Las ocurrencias con fecha entre «desde» y «hasta», los dos incluidos, en orden. */
export function ocurrenciasEntre(r: ReglaDeRutina, desde: string, hasta: string, c: Calendario): Ocurrencia[] {
  const lista: Ocurrencia[] = [];
  for (let d = desde > r.inicia ? desde : r.inicia; d <= hasta; d = sumarDias(d, 1)) {
    if (r.termina !== null && d > r.termina) break;
    if (tocaEn(r, d, c)) lista.push({ fecha: d, plan: planDe(r, d, c) });
  }
  return lista;
}

/** Las proximas n ocurrencias desde un dia (para mostrar «Próximas: ...»). Mira hasta dos años adelante. */
export function proximasOcurrencias(r: ReglaDeRutina, desde: string, n: number, c: Calendario): Ocurrencia[] {
  const lista: Ocurrencia[] = [];
  let d = desde > r.inicia ? desde : r.inicia;
  for (let i = 0; i < 740 && lista.length < n; i++, d = sumarDias(d, 1)) {
    if (r.termina !== null && d > r.termina) break;
    if (tocaEn(r, d, c)) lista.push({ fecha: d, plan: planDe(r, d, c) });
  }
  return lista;
}
