import type Database from 'better-sqlite3';
import type { EstadoDelPiloto, JornadaDePiloto } from '../../compartido/tipos';
import { calendarioDe, esLaboral } from '../../dominio/calendario';
import { hoyLocal, inicioDelDia, sumarDias } from '../../dominio/fechas';
import { jornadasDelPiloto, mediana, REQUISITOS, resumenDelPiloto, type Requisito } from '../../dominio/piloto';
import { leerConfiguracion } from './configuracion';

// Piloto (H03.10, 16.6 y 17.1). Lo que Francisco anota vive en la configuracion del espacio (clave «piloto»); lo demas se mide
// con lo que el programa ya guarda (historial y avisos). Nada sale de la PC.
export const CLAVE_DE_PILOTO = 'piloto';
export interface PilotoGuardado {
  inicio: string | null;
  jornadas: Record<string, { revisionMin: number | null; nota: string | null }>;
  /** Requisito del 17.1 -> instante en que Francisco lo dio por cumplido. */
  requisitos: Partial<Record<Requisito, string>>;
}
const VACIO: PilotoGuardado = { inicio: null, jornadas: {}, requisitos: {} };

/** Lo guardado del piloto. Lo ilegible se ignora. */
export function leerPiloto(db: Database.Database, espacioId: string): PilotoGuardado {
  const texto = db.prepare('SELECT valor FROM configuracion WHERE espacio_id = ? AND clave = ?').pluck().get(espacioId, CLAVE_DE_PILOTO) as string | undefined;
  if (texto === undefined) return structuredClone(VACIO);
  try {
    const x = JSON.parse(texto) as Partial<PilotoGuardado> | null;
    if (x === null || typeof x !== 'object') return structuredClone(VACIO);
    const jornadas: PilotoGuardado['jornadas'] = {};
    for (const [fecha, j] of Object.entries(x.jornadas ?? {})) {
      jornadas[fecha] = { revisionMin: typeof j?.revisionMin === 'number' ? j.revisionMin : null, nota: typeof j?.nota === 'string' && j.nota !== '' ? j.nota : null };
    }
    const requisitos: PilotoGuardado['requisitos'] = {};
    for (const r of REQUISITOS) { const desde = x.requisitos?.[r]; if (typeof desde === 'string') requisitos[r] = desde; }
    return { inicio: typeof x.inicio === 'string' ? x.inicio : null, jornadas, requisitos };
  } catch { return structuredClone(VACIO); }
}

/** Las jornadas del piloto segun el calendario laboral de hoy (dias de trabajo y dias inhabiles). */
export function jornadasDe(db: Database.Database, espacioId: string, inicio: string | null): string[] {
  if (inicio === null) return [];
  const calendario = calendarioDe(leerConfiguracion(db, espacioId).jornada);
  return jornadasDelPiloto(inicio, (d) => esLaboral(d, calendario));
}

const hayTabla = (db: Database.Database, nombre: string): boolean =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(nombre) !== undefined;
const hayColumna = (db: Database.Database, tabla: string, columna: string): boolean =>
  db.prepare('SELECT 1 FROM pragma_table_info(?) WHERE name = ?').get(tabla, columna) !== undefined;

/**
 * El piloto tal como se ve: la lista del 17.1, las diez jornadas y las seis medidas del 16.6.
 * - Una jornada «se uso» si Francisco hizo algo ese dia (anotar el piloto no cuenta).
 * - Seguimiento omitido: un aviso de seguimiento o de promesa incumplida que salio POR PRIMERA VEZ en una jornada ya terminada
 *   y, hasta acabar ese dia, ni se atendio ni se pospuso ni Francisco toco esa ficha. Lo que pase despues no lo borra.
 * - Aviso duplicado: dos avisos mostrados por el mismo hecho: la misma ficha, la misma clase de revision, la misma persona
 *   (o ninguna), la misma hora, y las dos revisiones vivas al mismo tiempo. Pedir lo mismo a dos personas a la misma hora son
 *   dos hechos (R14); un recordatorio y un pronto pago a la misma hora, tambien. La base ya lo impide: esto lo comprueba aparte.
 * - Ficha perdida: un numero que falta en la serie o una ficha sin su renglon de captura en el historial.
 */
export function consultarPiloto(l: { db: Database.Database; espacioId: string; zona: string }, ahora: string): EstadoDelPiloto {
  const g = leerPiloto(l.db, l.espacioId), hoy = hoyLocal(ahora, l.zona);
  const fechas = jornadasDe(l.db, l.espacioId, g.inicio);
  const usos = l.db.prepare("SELECT COUNT(*) FROM evento WHERE espacio_id = ? AND actor = 'francisco' AND tipo <> 'piloto' AND ocurrido_en >= ? AND ocurrido_en < ?").pluck();
  const capturas = l.db.prepare(`SELECT json_extract(despues, '$.captura_s') FROM evento WHERE espacio_id = ? AND tipo = 'capturada' AND actor = 'francisco'
    AND ocurrido_en >= ? AND ocurrido_en < ? AND json_extract(despues, '$.captura_s') IS NOT NULL ORDER BY id`).pluck();
  // Una base anterior a la migracion 007 solo conoce la ultima vez que se mostro.
  const salio = hayColumna(l.db, 'aviso', 'primera_vez_en') ? 'primera_vez_en' : 'mostrado_en';
  const omitidosDe = hayTabla(l.db, 'aviso') ? l.db.prepare(`SELECT COUNT(*) FROM aviso a JOIN ficha f ON f.id = a.ficha_id
    WHERE f.espacio_id = ? AND a.motivo IN ('revision_exigible', 'promesa_incumplida') AND a.${salio} >= ? AND a.${salio} < ?
      AND NOT (a.resuelto_en IS NOT NULL AND a.resuelto_en < ?)
      AND NOT EXISTS (SELECT 1 FROM evento e WHERE e.ficha_id = a.ficha_id AND e.actor = 'francisco' AND e.ocurrido_en >= a.${salio} AND e.ocurrido_en < ?)`).pluck() : null;
  let omitidos = 0;
  const medidas = fechas.map((fecha) => {
    const desde = inicioDelDia(fecha, l.zona), hasta = inicioDelDia(sumarDias(fecha, 1), l.zona), llego = fecha <= hoy;
    const segundos = llego ? (capturas.all(l.espacioId, desde, hasta) as number[]) : [];
    if (fecha < hoy && omitidosDe) omitidos += omitidosDe.get(l.espacioId, desde, hasta, hasta, hasta) as number;
    return { fecha, llego, usada: llego && (usos.get(l.espacioId, desde, hasta) as number) > 0, capturas: segundos, revisionMin: g.jornadas[fecha]?.revisionMin ?? null, nota: g.jornadas[fecha]?.nota ?? null };
  });
  const desdeElInicio = fechas.length > 0 ? inicioDelDia(fechas[0]!, l.zona) : null;
  // Parejas de avisos mostrados cuyas revisiones son el mismo hecho y estuvieron vivas a la vez.
  const persona = hayColumna(l.db, 'revision', 'solicitud_id') ? "ifnull(r.solicitud_id, '') = ifnull(s.solicitud_id, '')" : '1 = 1';
  const duplicados = desdeElInicio === null || !hayTabla(l.db, 'aviso') ? 0 : l.db.prepare(`SELECT COUNT(*) FROM aviso a
    JOIN ficha f ON f.id = a.ficha_id JOIN revision r ON a.clave = 'rev:' || r.id
    JOIN aviso b ON b.ficha_id = a.ficha_id AND b.rowid > a.rowid AND b.programado_en = a.programado_en
    JOIN revision s ON b.clave = 'rev:' || s.id
    WHERE f.espacio_id = ? AND a.mostrado_en >= ? AND b.mostrado_en >= ? AND r.motivo = s.motivo AND ${persona}
      AND s.creada_en < COALESCE(r.resuelta_en, '9999') AND r.creada_en < COALESCE(s.resuelta_en, '9999')`)
    .pluck().get(l.espacioId, desdeElInicio, desdeElInicio) as number;
  const serie = l.db.prepare('SELECT COALESCE(MAX(numero), 0) AS mayor, COUNT(*) AS cuantas FROM ficha WHERE espacio_id = ?').get(l.espacioId) as { mayor: number; cuantas: number };
  const sinCaptura = l.db.prepare(`SELECT COUNT(*) FROM ficha f WHERE f.espacio_id = ?
    AND NOT EXISTS (SELECT 1 FROM evento e WHERE e.ficha_id = f.id AND e.tipo = 'capturada')`).pluck().get(l.espacioId) as number;
  const perdidas = (serie.mayor - serie.cuantas) + sinCaptura;
  const jornadas: JornadaDePiloto[] = medidas.map((j) => ({
    fecha: j.fecha, llego: j.llego, esHoy: j.fecha === hoy, usada: j.usada, capturas: j.capturas.length, medianaS: mediana(j.capturas), revisionMin: j.revisionMin, nota: j.nota,
  }));
  const requisitos = REQUISITOS.map((requisito) => ({ requisito, desde: g.requisitos[requisito] ?? null }));
  return {
    ahora, hoy, zona: l.zona,
    requisitos, faltan: requisitos.filter((r) => r.desde === null).length,
    inicio: g.inicio, jornadas,
    resumen: resumenDelPiloto({ jornadas: medidas, hoy, omitidos, duplicados, perdidas }),
  };
}
