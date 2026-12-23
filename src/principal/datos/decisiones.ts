import type Database from 'better-sqlite3';
import type { DecisionDetalle, DecisionResumen, Decisiones, DecisionesDeFicha, EstadoFicha } from '../../compartido/tipos';
import { momentoDeDecision, type Valoracion } from '../../dominio/decisiones';
import { estaCerrada } from '../../dominio/estados';
import { hoyLocal } from '../../dominio/fechas';
import { leerFicha, type Lector } from './consultas';
import { ErrorOperacion } from './ejecutar';
import { hayPlan, historialDelPlan } from './plan';

// Decisiones (F04, H04.5). Solo lee. Una decision evaluada queda como registro: la base ya no deja cambiarla.

export interface FilaDecision {
  id: string; espacio_id: string; numero: number; version: number; problema: string; alternativas: string | null; decision: string; razon: string;
  resultado_esperado: string | null; tomada_el: string; evaluar_el: string; valoracion: Valoracion | null; aprendizaje: string | null; evaluada_en: string | null;
  ficha_id: string | null; sobre_ficha_id: string | null; objetivo_id: string | null; proyecto_id: string | null; creada_en: string; actualizada_en: string;
}

/** La decision dentro del espacio. Una de otro espacio no existe. */
export function decisionDelEspacio(db: Database.Database, espacioId: string, id: string): FilaDecision {
  const f = hayPlan(db) ? db.prepare('SELECT * FROM decision WHERE id = ? AND espacio_id = ?').get(id, espacioId) as FilaDecision | undefined : undefined;
  if (!f) throw new ErrorOperacion('DECISION_NO_ENCONTRADA');
  return f;
}

interface FichaCorta { id: string; numero: number; estado: EstadoFicha; titulo: string | null; texto_original: string }
const fichaCorta = (db: Database.Database, id: string | null): FichaCorta | undefined =>
  (id === null ? undefined : db.prepare('SELECT id, numero, estado, titulo, texto_original FROM ficha WHERE id = ?').get(id) as FichaCorta | undefined);
const nombreDe = (db: Database.Database, tabla: 'objetivo' | 'proyecto', id: string | null): { id: string; nombre: string } | null =>
  (id === null ? null : (db.prepare(`SELECT id, nombre FROM ${tabla} WHERE id = ?`).get(id) as { id: string; nombre: string } | undefined) ?? null);

/** Una decision lista para la pantalla: con su momento (ya toca, pronto...), su recordatorio y a que sirve. */
export function resumirDecision(l: Lector, f: FilaDecision, hoy: string): DecisionResumen {
  const r = fichaCorta(l.db, f.ficha_id), s = fichaCorta(l.db, f.sobre_ficha_id);
  return {
    id: f.id, version: f.version, numero: f.numero, problema: f.problema, alternativas: f.alternativas, decision: f.decision, razon: f.razon,
    resultadoEsperado: f.resultado_esperado, tomadaEl: f.tomada_el, evaluarEl: f.evaluar_el,
    valoracion: f.valoracion, aprendizaje: f.aprendizaje, evaluadaEn: f.evaluada_en,
    ...momentoDeDecision(f.evaluar_el, f.evaluada_en !== null, hoy),
    recordatorio: r ? { id: r.id, numero: r.numero, estado: r.estado, abierta: !estaCerrada(r.estado) } : null,
    sobreFicha: s ? { id: s.id, numero: s.numero, titulo: s.titulo ?? s.texto_original } : null,
    objetivo: nombreDe(l.db, 'objetivo', f.objetivo_id), proyecto: nombreDe(l.db, 'proyecto', f.proyecto_id),
  };
}

/** Todas las decisiones: primero las que faltan por evaluar (la que toca antes, arriba); aparte, las ya evaluadas (la mas reciente arriba). */
export function consultarDecisiones(l: Lector, ahora: string): Decisiones {
  const hoy = hoyLocal(ahora, l.zona), base = { ahora, hoy, zona: l.zona };
  if (!hayPlan(l.db)) return { ...base, disponible: false, pendientes: [], evaluadas: [] };
  const filas = l.db.prepare('SELECT * FROM decision WHERE espacio_id = ? ORDER BY numero').all(l.espacioId) as FilaDecision[];
  const todas = filas.map((f) => resumirDecision(l, f, hoy));
  return {
    ...base, disponible: true,
    pendientes: todas.filter((d) => d.evaluadaEn === null).sort((a, b) => a.evaluarEl.localeCompare(b.evaluarEl) || a.numero - b.numero),
    evaluadas: todas.filter((d) => d.evaluadaEn !== null).sort((a, b) => b.evaluadaEn!.localeCompare(a.evaluadaEn!) || b.numero - a.numero),
  };
}

/** Una decision completa, con todo lo que le ha pasado. */
export function consultarDecision(l: Lector, id: string, ahora: string): DecisionDetalle {
  const hoy = hoyLocal(ahora, l.zona);
  return { ahora, hoy, zona: l.zona, decision: resumirDecision(l, decisionDelEspacio(l.db, l.espacioId, id), hoy), historial: historialDelPlan(l, 'decision_id', id) };
}

/** Las decisiones que sirven a un objetivo o a un proyecto, por su folio. */
export function decisionesDe(l: Lector, campo: 'objetivo_id' | 'proyecto_id', id: string, hoy: string): DecisionResumen[] {
  if (!hayPlan(l.db)) return [];
  return (l.db.prepare(`SELECT * FROM decision WHERE espacio_id = ? AND ${campo} = ? ORDER BY numero`).all(l.espacioId, id) as FilaDecision[]).map((f) => resumirDecision(l, f, hoy));
}

/** Lo que una ficha tiene que ver con las decisiones: la que recuerda evaluar (si es un recordatorio) y las que nacieron en ella. */
export function consultarDecisionesDeFicha(l: Lector, fichaId: string, ahora: string): DecisionesDeFicha {
  leerFicha(l, fichaId);
  if (!hayPlan(l.db)) return { disponible: false, recuerda: null, nacidas: [] };
  const hoy = hoyLocal(ahora, l.zona);
  const recuerda = l.db.prepare('SELECT * FROM decision WHERE espacio_id = ? AND ficha_id = ? ORDER BY numero DESC LIMIT 1').get(l.espacioId, fichaId) as FilaDecision | undefined;
  const nacidas = l.db.prepare('SELECT * FROM decision WHERE espacio_id = ? AND sobre_ficha_id = ? ORDER BY numero').all(l.espacioId, fichaId) as FilaDecision[];
  return { disponible: true, recuerda: recuerda ? resumirDecision(l, recuerda, hoy) : null, nacidas: nacidas.map((f) => resumirDecision(l, f, hoy)) };
}
