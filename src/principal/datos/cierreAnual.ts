import type Database from 'better-sqlite3';
import type { CambioDeAnio } from '../../compartido/tipos';
import { anioTerminado, primerDiaParaCerrar, PRIMER_ANIO_DE_CIERRE, ULTIMO_ANIO_DE_CIERRE } from '../../dominio/cierreAnual';
import { ANIO_MAXIMO, ANIO_MINIMO } from '../../dominio/credito';
import { inicioDelDia } from '../../dominio/fechas';
import { metaDelAnio } from './credito';

// F06 · H06.5 Cambio de año: lo que la pantalla necesita para cerrar un año y lo que quedó de un año cerrado. Solo lee.

export const hayCierreAnual = (db: Database.Database): boolean =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'cierre_anual'").get() !== undefined;

export interface CierreGuardado { cerradoEn: string; informeId: string; version: number }
/** El cierre de ese año, con la versión del informe anual que quedó como oficial; null si sigue abierto. */
export function cierreDelAnio(db: Database.Database, espacioId: string, anio: number): CierreGuardado | null {
  const f = db.prepare(`SELECT c.cerrado_en AS cerradoEn, c.informe_id AS informeId, i.version FROM cierre_anual c JOIN informe i ON i.id = c.informe_id
    WHERE c.espacio_id = ? AND c.anio = ?`).get(espacioId, anio) as CierreGuardado | undefined;
  return f ?? null;
}
/** Los pendientes que no están cerrados: los de la Bandeja y todos los abiertos. Son los que «siguen visibles». */
export const sinCerrar = (db: Database.Database, espacioId: string): number =>
  db.prepare("SELECT COUNT(*) FROM ficha WHERE espacio_id = ? AND estado NOT IN ('completada', 'cancelada')").pluck().get(espacioId) as number;

/**
 * El año pasado, si falta cerrarlo y hubo algo en él: una medición o una meta de crédito de ese año, o un pendiente capturado antes de este
 * (antes de la medianoche del 1 de enero en la zona de la persona, no en UTC).
 * Con el programa recién instalado no hay nada que cerrar y no se recuerda nada.
 */
export function anioPorCerrar(db: Database.Database, espacioId: string, hoy: string, zona: string): number | null {
  const anio = Number(hoy.slice(0, 4)) - 1;
  if (!hayCierreAnual(db) || anio < PRIMER_ANIO_DE_CIERRE || cierreDelAnio(db, espacioId, anio) !== null) return null;
  const hubo = db.prepare(`SELECT EXISTS (SELECT 1 FROM medicion_credito WHERE espacio_id = @e AND mes >= @desde AND mes <= @hasta)
    OR EXISTS (SELECT 1 FROM meta_credito WHERE espacio_id = @e AND anio = @anio)
    OR EXISTS (SELECT 1 FROM ficha WHERE espacio_id = @e AND creada_en < @fin)`).pluck().get({ e: espacioId, anio, desde: `${anio}-01`, hasta: `${anio}-12`, fin: inicioDelDia(`${anio + 1}-01-01`, zona) }) as number;
  return hubo === 1 ? anio : null;
}

/** El cambio de año visto desde hoy, para ese año: si ya terminó, si ya se cerró y qué pasaría (o pasó) al cerrarlo. */
export function cambioDeAnio(db: Database.Database, espacioId: string, anio: number, hoy: string): CambioDeAnio | null {
  if (!hayCierreAnual(db) || anio < PRIMER_ANIO_DE_CIERRE || anio > ULTIMO_ANIO_DE_CIERRE) return null;
  const conMeta = (a: number): { fijada: boolean; objetivoPb: number; estimadoCentavos: number | null } =>
    (a >= ANIO_MINIMO && a <= ANIO_MAXIMO ? metaDelAnio(db, espacioId, a) : { fijada: false, objetivoPb: 0, estimadoCentavos: null });
  const suMeta = conMeta(anio), laSiguiente = conMeta(anio + 1);
  const medidos = db.prepare('SELECT COUNT(DISTINCT mes) FROM medicion_credito WHERE espacio_id = ? AND mes >= ? AND mes <= ?').pluck().get(espacioId, `${anio}-01`, `${anio}-12`) as number;
  return {
    anio, siguiente: anio + 1, terminado: anioTerminado(anio, hoy), desde: primerDiaParaCerrar(anio), cierre: cierreDelAnio(db, espacioId, anio),
    abiertos: sinCerrar(db, espacioId), mesesMedidos: medidos,
    meta: suMeta.fijada ? { objetivoPb: suMeta.objetivoPb } : null,
    metaSiguiente: laSiguiente.fijada ? { objetivoPb: laSiguiente.objetivoPb, estimadoCentavos: laSiguiente.estimadoCentavos } : null,
  };
}
