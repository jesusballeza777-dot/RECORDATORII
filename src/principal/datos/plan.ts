import type Database from 'better-sqlite3';
import type { EventoHistorial, LecturaDeObjetivo, MesDeObjetivo, ObjetivoDetalle, ObjetivoResumen, Plan } from '../../compartido/tipos';
import { diasDeUnDiaAOtro, hoyLocal } from '../../dominio/fechas';
import { avanceDeObjetivo, faltaParaLaMeta, lecturaVigente, situacionDeObjetivo, type FuenteDeObjetivo, type UnidadDeObjetivo } from '../../dominio/plan';
import type { Lector } from './consultas';
import { consultarCredito } from './credito';
import { ErrorOperacion } from './ejecutar';

// Plan maestro (F04). Solo lee. El objetivo de credito no guarda numeros propios: los toma de «Credito» (H04.2).

/** Las tablas llegan con la migracion de F04. */
export const hayPlan = (db: Database.Database): boolean =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'objetivo'").get() !== undefined;

export interface FilaObjetivo {
  id: string; espacio_id: string; version: number; nombre: string; nombre_norm: string; razon: string | null; indicador: string;
  unidad: UnidadDeObjetivo; fuente: FuenteDeObjetivo; fuente_nota: string | null; base: number | null; meta: number | null; anio: number | null;
  corte: string; archivado_en: string | null; creado_en: string; actualizado_en: string;
}

/** El objetivo dentro del espacio. Uno de otro espacio no existe. */
export function objetivoDelEspacio(db: Database.Database, espacioId: string, id: string): FilaObjetivo {
  const f = hayPlan(db) ? db.prepare('SELECT * FROM objetivo WHERE id = ? AND espacio_id = ?').get(id, espacioId) as FilaObjetivo | undefined : undefined;
  if (!f) throw new ErrorOperacion('OBJETIVO_NO_ENCONTRADO');
  return f;
}

interface FilaLectura { numero: number; fecha: string; valor: number; nota: string | null; registrada_en: string }
/** Las lecturas de un objetivo, de la mas reciente a la mas vieja. Vale la primera. */
export function lecturasDe(db: Database.Database, objetivoId: string): LecturaDeObjetivo[] {
  const filas = db.prepare('SELECT numero, fecha, valor, nota, registrada_en FROM lectura_objetivo WHERE objetivo_id = ? ORDER BY fecha DESC, numero DESC').all(objetivoId) as FilaLectura[];
  const vigente = lecturaVigente(filas);
  return filas.map((f) => ({ numero: f.numero, fecha: f.fecha, valor: f.valor, nota: f.nota, registradaEn: f.registrada_en, vigente: f.numero === vigente?.numero }));
}

/** El objetivo con su valor de hoy. El de credito lo lee de las mediciones; el manual, de su lectura vigente. */
function resumir(l: Lector, f: FilaObjetivo, ahora: string, hoy: string): { objetivo: ObjetivoResumen; meses: MesDeObjetivo[]; lecturas: LecturaDeObjetivo[] } {
  let actual: number | null = null, actualDe: string | null = null, meta = f.meta, metaFijada = true;
  let meses: MesDeObjetivo[] = [], lecturas: LecturaDeObjetivo[] = [];
  if (f.fuente === 'credito' && f.anio !== null) {
    const c = consultarCredito(l, ahora, f.anio);
    actual = c.resumen.avancePb; actualDe = c.resumen.ultimoMes; meta = c.meta.objetivoPb; metaFijada = c.meta.fijada;
    meses = c.meses.map((m) => ({ mes: m.mes, version: m.version, totalCentavos: m.totalCentavos, creditoCentavos: m.creditoCentavos, acumuladoPb: m.acumuladoPb }));
  } else if (f.fuente === 'manual') {
    lecturas = lecturasDe(l.db, f.id);
    const v = lecturas.find((x) => x.vigente);
    actual = v?.valor ?? null; actualDe = v?.fecha ?? null;
  }
  const avancePb = avanceDeObjetivo(f.base, meta, actual);
  return {
    meses, lecturas,
    objetivo: {
      id: f.id, version: f.version, nombre: f.nombre, razon: f.razon, indicador: f.indicador, unidad: f.unidad, fuente: f.fuente, fuenteNota: f.fuente_nota,
      base: f.base, meta, metaFijada, actual, actualDe, avancePb, faltaParaLaMeta: faltaParaLaMeta(meta, actual), situacion: situacionDeObjetivo(avancePb, f.corte, hoy),
      corte: f.corte, diasAlCorte: diasDeUnDiaAOtro(hoy, f.corte), anio: f.anio, archivadoEn: f.archivado_en, creadoEn: f.creado_en,
    },
  };
}

/** La pestaña «Objetivos»: los vigentes por fecha de corte y, aparte, los archivados. */
export function consultarObjetivos(l: Lector, ahora: string): Plan {
  const hoy = hoyLocal(ahora, l.zona), base = { ahora, hoy, zona: l.zona };
  if (!hayPlan(l.db)) return { ...base, disponible: false, objetivos: [], archivados: [] };
  const filas = l.db.prepare('SELECT * FROM objetivo WHERE espacio_id = ? ORDER BY corte, creado_en, id').all(l.espacioId) as FilaObjetivo[];
  const todos = filas.map((f) => resumir(l, f, ahora, hoy).objetivo);
  return { ...base, disponible: true, objetivos: todos.filter((o) => o.archivadoEn === null), archivados: todos.filter((o) => o.archivadoEn !== null) };
}

interface FilaEvento { id: number; tipo: string; actor: EventoHistorial['actor']; antes: string | null; despues: string | null; motivo: string | null; ocurrido_en: string }
/** Los movimientos que nombran a algo del plan (un objetivo, un proyecto...), del mas nuevo al mas viejo. El historial no se edita. */
export function historialDelPlan(l: Lector, campo: 'objetivo_id' | 'proyecto_id' | 'decision_id', id: string): EventoHistorial[] {
  return (l.db.prepare(`SELECT id, tipo, actor, antes, despues, motivo, ocurrido_en FROM evento
    WHERE espacio_id = ? AND json_valid(despues) AND json_extract(despues, '$.${campo}') = ? ORDER BY id DESC`).all(l.espacioId, id) as FilaEvento[])
    .map((e) => ({ id: e.id, tipo: e.tipo, actor: e.actor, antes: e.antes === null ? null : JSON.parse(e.antes) as unknown,
      despues: e.despues === null ? null : JSON.parse(e.despues) as unknown, motivo: e.motivo, ocurridoEn: e.ocurrido_en }));
}

/** Un objetivo completo: de donde sale su numero (lecturas o meses de credito) y todo lo que le ha pasado. */
export function consultarObjetivo(l: Lector, id: string, ahora: string): ObjetivoDetalle {
  const hoy = hoyLocal(ahora, l.zona);
  const r = resumir(l, objetivoDelEspacio(l.db, l.espacioId, id), ahora, hoy);
  return { ahora, hoy, zona: l.zona, objetivo: r.objetivo, lecturas: r.lecturas, meses: r.meses, historial: historialDelPlan(l, 'objetivo_id', id) };
}
