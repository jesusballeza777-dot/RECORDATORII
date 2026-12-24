import type Database from 'better-sqlite3';
import type { CandidataAResultado, DespuesDeHoy, ResultadoDelDia, ResultadosDelDia, TipoDeBloque } from '../../compartido/tipos';
import { aHora, aMinutosDelDia } from '../../dominio/calculos';
import { estaCerrada, type Estado } from '../../dominio/estados';
import { diaValido, horaLocal, hoyLocal } from '../../dominio/fechas';
import { calendarioDe, esLaboral } from '../../dominio/calendario';
import { hayAgenda } from './agenda';
import { estadoDelCierre } from './cierre';
import { leerConfiguracion } from './configuracion';
import { porPuntaje, puntajesDelEspacio } from './puntaje';
import type { Lector } from './consultas';
import { ErrorOperacion } from './ejecutar';

// Los tres resultados del dia (H03.6). Solo lee.

/** La tabla llega con la migracion de F03. */
export const hayPrioridades = (db: Database.Database): boolean =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'prioridad_dia'").get() !== undefined;

const tituloDe = (titulo: string | null, texto: string): string => (titulo && titulo.trim() !== '' ? titulo : texto.split('\n')[0]!.slice(0, 120));

/** Las fichas elegidas para un dia, en orden. */
export const prioridadesDe = (db: Database.Database, espacioId: string, fecha: string): string[] =>
  (hayPrioridades(db) ? db.prepare('SELECT ficha_id FROM prioridad_dia WHERE espacio_id = ? AND fecha = ? ORDER BY orden').pluck().all(espacioId, fecha) as string[] : []);

interface FilaResultado {
  orden: number; id: string; numero: number; version: number; titulo: string | null; texto_original: string; estado: Estado;
  duracion_min: number | null; plan_fecha: string | null; siguiente_accion: string | null;
}

export function consultarResultados(l: Lector, ahora: string, pedida?: string): ResultadosDelDia {
  const hoy = hoyLocal(ahora, l.zona);
  let fecha = hoy;
  if (pedida !== undefined) { try { fecha = diaValido(pedida); } catch { throw new ErrorOperacion('FECHA_INVALIDA'); } }
  const base = { ahora, hoy, zona: l.zona, fecha };
  if (!hayPrioridades(l.db)) return { ...base, resultados: [], candidatas: [], despues: [], cierre: null };
  const filas = l.db.prepare(`SELECT p.orden, f.id, f.numero, f.version, f.titulo, f.texto_original, f.estado, f.duracion_min, f.plan_fecha, f.siguiente_accion
    FROM prioridad_dia p JOIN ficha f ON f.id = p.ficha_id WHERE p.espacio_id = ? AND p.fecha = ? ORDER BY p.orden`).all(l.espacioId, fecha) as FilaResultado[];
  const resultados = filas.map((f): ResultadoDelDia => ({
    orden: f.orden, fichaId: f.id, numero: f.numero, version: f.version, titulo: tituloDe(f.titulo, f.texto_original), estado: f.estado,
    lograda: f.estado === 'completada', cancelada: f.estado === 'cancelada', duracionMin: f.duracion_min, siguienteAccion: f.siguiente_accion,
  }));
  const elegidas = new Set(filas.map((f) => f.id));
  // H05.4: con el puntaje encendido, dentro de cada grupo va primero lo de mas puntos; lo sin calificar sigue por fecha.
  const puntajes = puntajesDelEspacio(l);
  // Lo que se puede elegir: abierto y ya clasificado. Primero lo planeado ese dia, luego lo atrasado, luego lo demas.
  const candidatas = (l.db.prepare(`SELECT id, numero, titulo, texto_original, estado, duracion_min, plan_fecha FROM ficha
    WHERE espacio_id = ? AND estado NOT IN ('bandeja', 'completada', 'cancelada')
    ORDER BY CASE WHEN plan_fecha = ? THEN 0 WHEN plan_fecha < ? THEN 1 ELSE 2 END, (plan_fecha IS NULL), plan_fecha, numero LIMIT 300`).all(l.espacioId, fecha, fecha) as
    { id: string; numero: number; titulo: string | null; texto_original: string; estado: Estado; duracion_min: number | null; plan_fecha: string | null }[])
    .filter((f) => !elegidas.has(f.id) && !estaCerrada(f.estado))
    .map((f): CandidataAResultado => ({
      ...(puntajes === null ? {} : { puntos: puntajes.get(f.id)?.puntos ?? null }),
      fichaId: f.id, numero: f.numero, titulo: tituloDe(f.titulo, f.texto_original), estado: f.estado, duracionMin: f.duracion_min, planFecha: f.plan_fecha,
      grupo: f.plan_fecha === fecha ? 'del_dia' : f.plan_fecha !== null && f.plan_fecha < fecha ? 'atrasada' : 'otra',
    }));
  const j = leerConfiguracion(l.db, l.espacioId).jornada;
  const laboral = esLaboral(fecha, calendarioDe(j));
  const cierre = fecha === hoy ? { hora: laboral ? j.fin : null, ...estadoDelCierre(l, hoy) } : null;
  const ordenadas = puntajes === null ? candidatas : porPuntaje(candidatas, (c) => c.fichaId, puntajes);
  return { ...base, resultados, candidatas: ordenadas, despues: despuesDe(l, ahora, fecha, hoy), cierre };
}

/** «Despues» (11.1): los bloques del dia que todavia no terminan, en orden. Si el dia es hoy, de ahora en adelante. */
function despuesDe(l: Lector, ahora: string, fecha: string, hoy: string): DespuesDeHoy[] {
  if (!hayAgenda(l.db)) return [];
  const desde = fecha === hoy ? aMinutosDelDia(horaLocal(ahora, l.zona)) : 0;
  return (l.db.prepare(`SELECT b.id, b.inicio_min, b.fin_min, b.tipo, b.titulo, b.ficha_id, f.numero, f.titulo AS titulo_ficha, f.texto_original, f.estado
    FROM bloque b LEFT JOIN ficha f ON f.id = b.ficha_id WHERE b.espacio_id = ? AND b.fecha = ? AND b.fin_min > ? ORDER BY b.inicio_min, b.fin_min, b.id`)
    .all(l.espacioId, fecha, desde) as { id: string; inicio_min: number; fin_min: number; tipo: TipoDeBloque; titulo: string | null; ficha_id: string | null;
      numero: number | null; titulo_ficha: string | null; texto_original: string | null; estado: Estado | null }[])
    .filter((b) => !(b.estado !== null && estaCerrada(b.estado)))
    .map((b) => ({
      bloqueId: b.id, inicio: aHora(b.inicio_min), fin: aHora(b.fin_min), tipo: b.tipo, enCurso: fecha === hoy && b.inicio_min <= desde,
      titulo: b.titulo && b.titulo.trim() !== '' ? b.titulo : tituloDe(b.titulo_ficha, b.texto_original ?? ''), fichaId: b.ficha_id, numero: b.numero,
    }));
}

/** En que lugar esta una ficha entre los resultados de hoy (1 a 3), o null. */
export function resultadoDeHoy(l: Lector, fichaId: string, hoy: string): number | null {
  if (!hayPrioridades(l.db)) return null;
  return (l.db.prepare('SELECT orden FROM prioridad_dia WHERE espacio_id = ? AND fecha = ? AND ficha_id = ?').pluck().get(l.espacioId, hoy, fichaId) as number | undefined) ?? null;
}
