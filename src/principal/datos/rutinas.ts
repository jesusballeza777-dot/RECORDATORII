import type Database from 'better-sqlite3';
import type { Rutina, Rutinas } from '../../compartido/tipos';
import { calendarioDe, type Calendario, type ReglaDeInhabil } from '../../dominio/calendario';
import { hoyLocal, sumarDias } from '../../dominio/fechas';
import { DIAS_DE_ANTICIPACION, ocurrenciasEntre, proximasOcurrencias, type Frecuencia, type ReglaDeRutina } from '../../dominio/rutinas';
import { leerConfiguracion } from './configuracion';
import type { Lector } from './consultas';

// Rutinas (R10): lecturas. Las escrituras viven en operaciones/series.ts.

export interface FilaSerie {
  id: string; espacio_id: string; titulo: string; frecuencia: Frecuencia; dias_semana: string | null; dia_mes: number | null;
  inicia: string; termina: string | null; inhabil: ReglaDeInhabil; activa: 0 | 1;
}

/** La base ya tiene las tablas de F03 (una base de F01 o F02 abierta en pruebas todavia no). */
export const hayRutinas = (db: Database.Database): boolean =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'serie'").get() !== undefined;

export const diasDe = (s: Pick<FilaSerie, 'dias_semana'>): number[] | null => (s.dias_semana === null ? null : JSON.parse(s.dias_semana) as number[]);
export const reglaDe = (s: FilaSerie): ReglaDeRutina =>
  ({ frecuencia: s.frecuencia, diasSemana: diasDe(s), diaMes: s.dia_mes, inicia: s.inicia, termina: s.termina, inhabil: s.inhabil });

export const calendarioDelEspacio = (db: Database.Database, espacioId: string): Calendario => calendarioDe(leerConfiguracion(db, espacioId).jornada);

/** Las fechas de la ventana (hoy y los 7 dias siguientes) que una rutina activa pide y todavia no tienen ficha. */
export function ocurrenciasQueFaltan(l: Lector, s: FilaSerie, hoy: string, hasta: string, c: Calendario): { fecha: string; plan: string }[] {
  const ya = new Set(l.db.prepare('SELECT fecha FROM serie_ocurrencia WHERE serie_id = ? AND fecha >= ? AND fecha <= ?').pluck().all(s.id, hoy, hasta) as string[]);
  return ocurrenciasEntre(reglaDe(s), hoy, hasta, c).filter((o) => !ya.has(o.fecha));
}

export const seriesActivas = (l: Lector): FilaSerie[] =>
  l.db.prepare('SELECT * FROM serie WHERE espacio_id = ? AND activa = 1 ORDER BY rowid').all(l.espacioId) as FilaSerie[];

/** ¿Hay alguna ficha de rutina por crear? Solo lee: el programador pregunta esto antes de ordenar nada. */
export function faltanOcurrencias(l: Lector, ahora: string): boolean {
  if (!hayRutinas(l.db)) return false;
  const series = seriesActivas(l);
  if (series.length === 0) return false;
  const hoy = hoyLocal(ahora, l.zona), hasta = sumarDias(hoy, DIAS_DE_ANTICIPACION), c = calendarioDelEspacio(l.db, l.espacioId);
  return series.some((s) => ocurrenciasQueFaltan(l, s, hoy, hasta, c).length > 0);
}

export function consultarRutinas(l: Lector, ahora: string): Rutinas {
  const hoy = hoyLocal(ahora, l.zona);
  const jornada = leerConfiguracion(l.db, l.espacioId).jornada;
  const base = { ahora, hoy, zona: l.zona, calendario: { dias: [...jornada.dias], inhabiles: [...jornada.inhabiles] } };
  if (!hayRutinas(l.db)) return { ...base, activas: [], terminadas: [] };
  const c = calendarioDe(jornada);
  const filas = l.db.prepare('SELECT * FROM serie WHERE espacio_id = ? ORDER BY activa DESC, rowid DESC').all(l.espacioId) as FilaSerie[];
  const creadas = l.db.prepare('SELECT COUNT(*) FROM serie_ocurrencia WHERE serie_id = ?').pluck();
  const abiertas = l.db.prepare(`SELECT f.id AS fichaId, f.numero, f.plan_fecha AS plan, f.estado FROM serie_ocurrencia o JOIN ficha f ON f.id = o.ficha_id
    WHERE o.serie_id = ? AND f.estado NOT IN ('completada', 'cancelada') ORDER BY o.fecha LIMIT 8`);
  const aRutina = (s: FilaSerie): Rutina => ({
    id: s.id, titulo: s.titulo, frecuencia: s.frecuencia, diasSemana: diasDe(s), diaMes: s.dia_mes,
    inicia: s.inicia, termina: s.termina, inhabil: s.inhabil, activa: s.activa === 1,
    proximas: s.activa === 1 ? proximasOcurrencias(reglaDe(s), hoy, 3, c) : [],
    creadas: creadas.get(s.id) as number,
    abiertas: abiertas.all(s.id) as Rutina['abiertas'],
  });
  const todas = filas.map(aRutina);
  return { ...base, activas: todas.filter((r) => r.activa), terminadas: todas.filter((r) => !r.activa) };
}

/** La rutina que creo una ficha, si viene de una. */
export function rutinaDeFicha(l: Lector, fichaId: string): { serieId: string; titulo: string; fecha: string; activa: boolean } | null {
  if (!hayRutinas(l.db)) return null;
  const r = l.db.prepare(`SELECT s.id AS serieId, s.titulo, o.fecha, s.activa FROM serie_ocurrencia o JOIN serie s ON s.id = o.serie_id WHERE o.ficha_id = ?`)
    .get(fichaId) as { serieId: string; titulo: string; fecha: string; activa: number } | undefined;
  return r ? { serieId: r.serieId, titulo: r.titulo, fecha: r.fecha, activa: r.activa === 1 } : null;
}
