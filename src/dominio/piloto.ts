// Piloto (16.6) y lista «Antes de usar datos reales» (17.1). Sin Electron, sin base, sin reloj propio.
import { sumarDias } from './fechas';

/** Los siete requisitos del 17.1, en el orden del documento. Solo Francisco puede darlos por cumplidos. */
export const REQUISITOS = ['autorizacion', 'pc_permitida', 'disco_cifrado', 'respaldo_externo', 'restauracion_propia', 'frase_segura', 'puerta_f01'] as const;
export type Requisito = (typeof REQUISITOS)[number];

export const JORNADAS_DEL_PILOTO = 10;
/** Metas propuestas del 16.6. */
export const METAS_DEL_PILOTO = { capturaS: 10, revisionMin: 5, omitidos: 0, duplicados: 0, perdidas: 0, jornadasUsadas: 9 } as const;
/** Las seis medidas del 16.6, en el orden del documento. */
export const MEDIDAS_DEL_PILOTO = ['captura', 'revision', 'omitidos', 'duplicados', 'perdidas', 'jornadas'] as const;
export type MedidaDelPiloto = (typeof MEDIDAS_DEL_PILOTO)[number];
/** en_curso: todavía puede cumplirse o fallar. sin_datos: no hay con qué medir. */
export type EstadoDeMedida = 'cumple' | 'no_cumple' | 'en_curso' | 'sin_datos';

export const MAXIMO_DE_REVISION_MIN = 600, MAXIMO_DE_CAPTURA_S = 3600;
/** El piloto puede empezar hasta 31 días atrás (si ya se venía usando) o hasta 60 días adelante. */
export const DIAS_ATRAS_DE_INICIO = 31, DIAS_ADELANTE_DE_INICIO = 60;

/** Las jornadas de trabajo del piloto, contando el día de inicio si es laboral. Sin días laborales no hay piloto: lista vacía. */
export function jornadasDelPiloto(inicio: string, esLaboral: (dia: string) => boolean, cuantas: number = JORNADAS_DEL_PILOTO): string[] {
  const dias: string[] = [];
  for (let d = inicio, vueltas = 0; dias.length < cuantas && vueltas < 400; d = sumarDias(d, 1), vueltas += 1) if (esLaboral(d)) dias.push(d);
  return dias;
}

/** El valor de en medio; con cantidad par, el promedio de los dos de en medio. Sin valores, null. */
export function mediana(valores: readonly number[]): number | null {
  if (valores.length === 0) return null;
  const o = [...valores].sort((a, b) => a - b), m = Math.floor(o.length / 2);
  return o.length % 2 === 1 ? o[m]! : (o[m - 1]! + o[m]!) / 2;
}

export function faltaEnInicio(inicio: string, hoy: string): string | null {
  return inicio < sumarDias(hoy, -DIAS_ATRAS_DE_INICIO) || inicio > sumarDias(hoy, DIAS_ADELANTE_DE_INICIO) ? 'INICIO_DE_PILOTO_INVALIDO' : null;
}

/** Lo que no deja anotar una jornada: que no sea del piloto, que no haya llegado o minutos que no pueden ser. */
export function faltaEnJornada(a: { fecha: string; revisionMin: number | null }, jornadas: readonly string[], hoy: string): string | null {
  if (jornadas.length === 0) return 'PILOTO_SIN_EMPEZAR';
  if (!jornadas.includes(a.fecha)) return 'JORNADA_FUERA_DEL_PILOTO';
  if (a.fecha > hoy) return 'JORNADA_FUTURA';
  if (a.revisionMin !== null && (!Number.isInteger(a.revisionMin) || a.revisionMin < 0 || a.revisionMin > MAXIMO_DE_REVISION_MIN)) return 'MINUTOS_INVALIDOS';
  return null;
}

/** Una jornada del piloto. capturas: los segundos que tomó cada captura medida ese día. */
export interface JornadaMedida { fecha: string; usada: boolean; capturas: readonly number[]; revisionMin: number | null }
export interface ResultadoDeMedida { medida: MedidaDelPiloto; valor: number | null; estado: EstadoDeMedida }
export interface ResumenDelPiloto {
  medidas: ResultadoDeMedida[];
  /** Jornadas que ya llegaron (hoy incluido) y cuántas de ellas se usaron. */
  transcurridas: number; usadas: number;
  /** Ya pasaron las diez jornadas completas. */
  terminado: boolean;
}

const contra = (valor: number | null, meta: number): EstadoDeMedida => (valor === null ? 'sin_datos' : valor <= meta ? 'cumple' : 'no_cumple');

/**
 * Las seis medidas del 16.6 con su estado. Mientras el piloto no empieza, nada tiene datos.
 * Jornadas usadas: cumple al llegar a 9; no cumple cuando ya son dos las jornadas terminadas sin uso (hoy todavía puede usarse).
 */
export function resumenDelPiloto(d: { jornadas: readonly JornadaMedida[]; hoy: string; omitidos: number; duplicados: number; perdidas: number }): ResumenDelPiloto {
  const llegaron = d.jornadas.filter((j) => j.fecha <= d.hoy);
  const usadas = llegaron.filter((j) => j.usada).length;
  const sinUso = d.jornadas.filter((j) => j.fecha < d.hoy && !j.usada).length;
  const ultima = d.jornadas.at(-1);
  const terminado = ultima !== undefined && d.jornadas.length >= JORNADAS_DEL_PILOTO && ultima.fecha < d.hoy;
  const empezo = llegaron.length > 0;
  const cuenta = (medida: MedidaDelPiloto, valor: number, meta: number): ResultadoDeMedida => ({ medida, valor: empezo ? valor : null, estado: empezo ? contra(valor, meta) : 'sin_datos' });
  const captura = mediana(llegaron.flatMap((j) => j.capturas));
  const revision = mediana(llegaron.flatMap((j) => (j.revisionMin === null ? [] : [j.revisionMin])));
  const m = METAS_DEL_PILOTO;
  return {
    medidas: [
      { medida: 'captura', valor: captura, estado: contra(captura, m.capturaS) },
      { medida: 'revision', valor: revision, estado: contra(revision, m.revisionMin) },
      cuenta('omitidos', d.omitidos, m.omitidos),
      cuenta('duplicados', d.duplicados, m.duplicados),
      cuenta('perdidas', d.perdidas, m.perdidas),
      {
        medida: 'jornadas', valor: empezo ? usadas : null,
        estado: !empezo ? 'sin_datos' : usadas >= m.jornadasUsadas ? 'cumple' : sinUso > JORNADAS_DEL_PILOTO - m.jornadasUsadas || terminado ? 'no_cumple' : 'en_curso',
      },
    ],
    transcurridas: llegaron.length, usadas, terminado,
  };
}
