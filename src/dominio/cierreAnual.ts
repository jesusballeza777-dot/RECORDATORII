// F06 · Cambio de año (H06.5): cerrar un año y abrir el siguiente. «Los abiertos siguen visibles, sin copia» (16.9).
// Reglas puras. Cerrar un año es dejar su informe anual como el oficial y preparar la meta del siguiente:
// no mueve, no copia y no cierra ningún pendiente.

/** Los años que la base acepta para un cierre (migración 010). */
export const PRIMER_ANIO_DE_CIERRE = 2000, ULTIMO_ANIO_DE_CIERRE = 2100;

export type FaltaParaCerrar = 'ANIO_INVALIDO' | 'ANIO_EN_CURSO' | 'ANIO_YA_CERRADO';

/** El primer día en que un año se puede cerrar: el 1 de enero del siguiente. */
export const primerDiaParaCerrar = (anio: number): string => `${anio + 1}-01-01`;
/** Un año ya terminó cuando hoy es del año siguiente o de después. `hoy` es el día local, AAAA-MM-DD. */
export const anioTerminado = (anio: number, hoy: string): boolean => hoy >= primerDiaParaCerrar(anio);

/** Por qué no se puede cerrar ese año, o null si sí se puede. */
export function faltaParaCerrar(anio: number, hoy: string, yaCerrado: boolean): FaltaParaCerrar | null {
  if (!Number.isInteger(anio) || anio < PRIMER_ANIO_DE_CIERRE || anio > ULTIMO_ANIO_DE_CIERRE) return 'ANIO_INVALIDO';
  if (yaCerrado) return 'ANIO_YA_CERRADO';
  if (!anioTerminado(anio, hoy)) return 'ANIO_EN_CURSO';
  return null;
}

/** Qué pasa con la meta de crédito del año que se abre. */
export type MetaDelSiguiente = 'creada' | 'ya_estaba' | 'sin_meta';
/**
 * La meta del año siguiente: si ya tiene una, no se toca; si no y el año que se cierra tenía, se prepara con el mismo
 * porcentaje y sin estimado de compras (ese lo pone la persona); si ninguno tenía, no se inventa.
 */
export function metaDelSiguiente(delQueSeCierra: { fijada: boolean; objetivoPb: number }, delSiguiente: { fijada: boolean }, anioSiguiente: number, ultimoAnioConMeta: number):
  { que: MetaDelSiguiente; objetivoPb: number | null } {
  if (delSiguiente.fijada) return { que: 'ya_estaba', objetivoPb: null };
  if (!delQueSeCierra.fijada || anioSiguiente > ultimoAnioConMeta) return { que: 'sin_meta', objetivoPb: null };
  return { que: 'creada', objetivoPb: delQueSeCierra.objetivoPb };
}
