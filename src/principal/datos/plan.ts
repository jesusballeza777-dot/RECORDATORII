import type Database from 'better-sqlite3';
import type { EventoHistorial, FichaDelPlan, HitoDeObjetivo, LecturaDeObjetivo, MesDeObjetivo, ObjetivoDetalle, ObjetivoResumen, Plan } from '../../compartido/tipos';
import { diasDeUnDiaAOtro, hoyLocal } from '../../dominio/fechas';
import { diaDeInicio,
  avanceDeObjetivo, avanceDeObjetivoDeCredito, avancePorHitos, avisoDeObjetivoDeCredito, faltaParaLaMeta, lecturaVigente, situacionDeObjetivo, situacionDeObjetivoDeCredito,
  type FuenteDeObjetivo, type UnidadDeObjetivo,
} from '../../dominio/plan';
import type { Lector } from './consultas';
import { consultarCredito } from './credito';
import { ErrorOperacion } from './ejecutar';
import { decisionesDe } from './decisiones';
import { cuentaDe, fichasDe, fichasPorHito, llegadasAObjetivo, proyectosDeObjetivo } from './proyectos';

// Plan maestro (F04). Solo lee. El objetivo de credito no guarda numeros propios: los toma de «Credito» (H04.2).

/** Las tablas llegan con la migracion de F04. */
export const hayPlan = (db: Database.Database): boolean =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'objetivo'").get() !== undefined;

export interface FilaObjetivo {
  id: string; espacio_id: string; version: number; nombre: string; nombre_norm: string; razon: string | null; indicador: string;
  unidad: UnidadDeObjetivo; fuente: FuenteDeObjetivo; fuente_nota: string | null; base: number | null; meta: number | null; anio: number | null;
  corte: string; archivado_en: string | null; creado_en: string; actualizado_en: string;
  /** Llega con la migracion de F06. */
  curva?: string | null;
  /** Llega con la migracion 011. */
  inicio?: string | null;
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

export interface FilaHito {
  id: string; objetivo_id: string; nombre: string; fecha: string | null; peso_pb: number; orden: number;
  aceptado_en: string | null; aceptado_nota: string | null; quitado_en: string | null; creado_en: string;
}
/** Los hitos vigentes de un objetivo, en su orden. Los quitados se conservan en la base pero ya no cuentan. */
export const hitosVivos = (db: Database.Database, objetivoId: string): FilaHito[] =>
  db.prepare('SELECT * FROM hito WHERE objetivo_id = ? AND quitado_en IS NULL ORDER BY orden, creado_en, id').all(objetivoId) as FilaHito[];
/** Avance por hitos: suma de los pesos aceptados (H04.3). */
export const avanceDeHitos = (filas: readonly FilaHito[]): number | null => avancePorHitos(filas.map((h) => ({ pesoPb: h.peso_pb, aceptado: h.aceptado_en !== null })));

/** El objetivo con su valor de hoy. El de credito lo lee de las mediciones; el manual, de su lectura vigente; el de hitos, de los aceptados. */
function resumir(l: Lector, f: FilaObjetivo, ahora: string, hoy: string): { objetivo: ObjetivoResumen; meses: MesDeObjetivo[]; lecturas: LecturaDeObjetivo[]; hitos: HitoDeObjetivo[]; fichas: FichaDelPlan[] } {
  let actual: number | null = null, actualDe: string | null = null, meta = f.meta, metaFijada = true;
  let credito: { asegurada: boolean; anioCerrado: boolean; meta: number } | null = null;
  let meses: MesDeObjetivo[] = [], lecturas: LecturaDeObjetivo[] = [];
  if (f.fuente === 'credito' && f.anio !== null) {
    const c = consultarCredito(l, ahora, f.anio);
    actual = c.resumen.avancePb; actualDe = c.resumen.ultimoMes; meta = c.meta.objetivoPb; metaFijada = c.meta.fijada;
    credito = { asegurada: c.resumen.situacion === 'meta_asegurada', anioCerrado: c.resumen.anioCerrado, meta: c.meta.objetivoPb };
    meses = c.meses.map((m) => ({ mes: m.mes, version: m.version, totalCentavos: m.totalCentavos, creditoCentavos: m.creditoCentavos, acumuladoPb: m.acumuladoPb }));
  } else if (f.fuente === 'manual') {
    lecturas = lecturasDe(l.db, f.id);
    const v = lecturas.find((x) => x.vigente);
    actual = v?.valor ?? null; actualDe = v?.fecha ?? null;
  }
  const filas = hitosVivos(l.db, f.id), porHitos = avanceDeHitos(filas);
  const fichas = fichasDe(l, llegadasAObjetivo(l.db, f.id)), deCadaHito = fichasPorHito(l.db, f.id);
  const hitos: HitoDeObjetivo[] = filas.map((h) => ({
    id: h.id, nombre: h.nombre, fecha: h.fecha, pesoPb: h.peso_pb, aceptadoEn: h.aceptado_en, aceptadoNota: h.aceptado_nota,
    atrasado: h.aceptado_en === null && h.fecha !== null && h.fecha < hoy, fichas: deCadaHito.get(h.id) ?? 0,
  }));
  if (f.fuente === 'hitos') {
    // Su numero es el avance por hitos; es «de» el dia de la ultima aceptacion.
    const ultima = filas.reduce<string | null>((m, h) => (h.aceptado_en !== null && (m === null || h.aceptado_en > m) ? h.aceptado_en : m), null);
    actual = porHitos; actualDe = ultima === null ? null : hoyLocal(ultima, l.zona);
  }
  const avancePb = credito ? avanceDeObjetivoDeCredito(f.base, credito.meta, actual) : avanceDeObjetivo(f.base, meta, actual);
  // El de credito se juzga por el año completo (15.1): ir arriba de la meta en febrero no es haberla logrado.
  const situacion = credito
    ? situacionDeObjetivoDeCredito({ hayDatos: actual !== null, asegurada: credito.asegurada, anioCerrado: credito.anioCerrado, corte: f.corte, hoy })
    : situacionDeObjetivo(avancePb, f.corte, hoy);
  const aviso = credito ? avisoDeObjetivoDeCredito({ base: f.base, meta: credito.meta, actual, situacion, anioCerrado: credito.anioCerrado, corte: f.corte, hoy }) : null;
  return {
    meses, lecturas, hitos, fichas,
    objetivo: {
      id: f.id, version: f.version, nombre: f.nombre, razon: f.razon, indicador: f.indicador, unidad: f.unidad, fuente: f.fuente, fuenteNota: f.fuente_nota,
      base: f.base, meta, metaFijada, actual, actualDe, avancePb, faltaParaLaMeta: credito ? (actual === null ? null : Math.max(0, credito.meta - actual)) : faltaParaLaMeta(meta, actual), situacion, aviso,
      corte: f.corte, diasAlCorte: diasDeUnDiaAOtro(hoy, f.corte), anio: f.anio, archivadoEn: f.archivado_en, creadoEn: f.creado_en,
      inicio: f.fuente === 'credito' ? null : f.inicio ?? null, empieza: f.fuente === 'credito' && f.anio !== null ? `${f.anio}-01-01` : diaDeInicio(f.inicio, hoyLocal(f.creado_en, l.zona)),
      hitos: { total: filas.length, aceptados: filas.filter((h) => h.aceptado_en !== null).length, avancePb: porHitos },
      fichas: cuentaDe(fichas),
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
/**
 * Los movimientos que nombran a algo del plan (un objetivo, un proyecto...), del mas nuevo al mas viejo. El historial no se edita.
 * Cuenta tambien el movimiento que lo nombra en «antes»: el proyecto o la decision que dejo de servirle.
 */
export function historialDelPlan(l: Lector, campo: 'objetivo_id' | 'proyecto_id' | 'decision_id', id: string): EventoHistorial[] {
  return (l.db.prepare(`SELECT id, tipo, actor, antes, despues, motivo, ocurrido_en FROM evento
    WHERE espacio_id = ? AND ((json_valid(despues) AND json_extract(despues, '$.${campo}') = ?) OR (json_valid(antes) AND json_extract(antes, '$.${campo}') = ?))
    ORDER BY id DESC`).all(l.espacioId, id, id) as FilaEvento[])
    .map((e) => ({ id: e.id, tipo: e.tipo, actor: e.actor, antes: e.antes === null ? null : JSON.parse(e.antes) as unknown,
      despues: e.despues === null ? null : JSON.parse(e.despues) as unknown, motivo: e.motivo, ocurridoEn: e.ocurrido_en }));
}

/** Un objetivo completo: de donde sale su numero (lecturas o meses de credito) y todo lo que le ha pasado. */
export function consultarObjetivo(l: Lector, id: string, ahora: string): ObjetivoDetalle {
  const hoy = hoyLocal(ahora, l.zona);
  const r = resumir(l, objetivoDelEspacio(l.db, l.espacioId, id), ahora, hoy);
  return { ahora, hoy, zona: l.zona, objetivo: r.objetivo, lecturas: r.lecturas, meses: r.meses, hitos: r.hitos, fichas: r.fichas, proyectos: proyectosDeObjetivo(l, id, hoy),
    decisiones: decisionesDe(l, 'objetivo_id', id, hoy), historial: historialDelPlan(l, 'objetivo_id', id) };
}
