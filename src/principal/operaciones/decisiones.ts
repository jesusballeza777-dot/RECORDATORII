import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoDecision } from '../../compartido/tipos';
import { decisionLimpia, faltaEnDecision, faltaEnEvaluacion, folioDeDecision, recortar, type DatosDeDecision } from '../../dominio/decisiones';
import { TRANSICIONES, estaCerrada } from '../../dominio/estados';
import { diasDeUnDiaAOtro, hoyLocal } from '../../dominio/fechas';
import { proyectoCerrado } from '../../dominio/proyectos';
import { textos } from '../../interfaz/textos';
import { leerConfiguracion } from '../datos/configuracion';
import { decisionDelEspacio, type FilaDecision } from '../datos/decisiones';
import { ErrorOperacion, cambiarFicha, fichaDelEspacio, huellaTexto, nuevoId, type Tx } from '../datos/ejecutar';
import type { FilaFicha } from '../datos/filas';
import { hayPlan, objetivoDelEspacio } from '../datos/plan';
import { proyectoDelEspacio } from '../datos/proyectos';
import { completar } from './completar';
import { contextoDe, exigir, type Ctx } from './comun';
import { aInstante, ponerRevision } from './revisiones';

// Decisiones (F04, H04.5): «Decision con fecha de evaluacion. Crea una revision que recuerda evaluarla».
// La decision crea su propia ficha-recordatorio, lista para el dia de evaluar, con una revision a la hora en que empieza la jornada.
// Evaluar la decision cierra esa ficha. Una decision evaluada queda como registro: ya no cambia. Nada se borra.

const tr = textos.plan.decisiones.recordatorio;

function decisionVigente(tx: Tx, id: string, version: number): FilaDecision {
  const f = decisionDelEspacio(tx.db, tx.o.espacioId, id);
  if (f.version !== version) throw new ErrorOperacion('CONFLICTO_VERSION');
  return f;
}

function exigirDecision(d: DatosDeDecision, hoy: string, fechaNueva: boolean): void {
  const faltas = faltaEnDecision(d, hoy, fechaNueva);
  if (faltas.length > 0) throw new ErrorOperacion(faltas[0]!, { faltantes: faltas });
}

/** A que sirve la decision: un objetivo y un proyecto que existan. Uno nuevo no puede estar archivado ni cerrado; el de siempre, si. */
function ligasDe(tx: Tx, objetivoId: string | null, proyectoId: string | null, revisar: { objetivo: boolean; proyecto: boolean }): { objetivo: string | null; proyecto: string | null } {
  const o = objetivoId === null ? null : objetivoDelEspacio(tx.db, tx.o.espacioId, objetivoId);
  if (o && revisar.objetivo && o.archivado_en !== null) throw new ErrorOperacion('OBJETIVO_ARCHIVADO');
  const p = proyectoId === null ? null : proyectoDelEspacio(tx.db, tx.o.espacioId, proyectoId);
  if (p && revisar.proyecto && proyectoCerrado(p.situacion)) throw new ErrorOperacion('PROYECTO_CERRADO');
  return { objetivo: o?.nombre ?? null, proyecto: p?.nombre ?? null };
}

const paraElHistorial = (d: DatosDeDecision, l: { objetivo: string | null; proyecto: string | null }): Record<string, unknown> => ({
  problema: d.problema, alternativas: d.alternativas, decision: d.decision, razon: d.razon, resultado_esperado: d.resultadoEsperado,
  tomada_el: d.tomadaEl, evaluar_el: d.evaluarEl, objetivo: l.objetivo, proyecto: l.proyecto,
});

/** El instante en que el recordatorio avisa: el dia de evaluar, a la hora en que empieza la jornada. */
const avisarEn = (tx: Tx, ctx: Ctx, dia: string): string => aInstante({ dia, hora: leerConfiguracion(tx.db, tx.o.espacioId).jornada.inicio }, ctx.zona);

/** La ficha que recuerda evaluar: nace lista (no pasa por la Bandeja), planeada para ese dia y con su revision. */
function crearRecordatorio(tx: Tx, ctx: Ctx, decisionId: string, folio: string, d: { decision: string; evaluarEl: string }): { id: string; numero: number } {
  const { numero } = tx.db.prepare('SELECT COALESCE(MAX(numero), 0) + 1 AS numero FROM ficha WHERE espacio_id = ?').get(tx.o.espacioId) as { numero: number };
  const fichaId = nuevoId(), titulo = tr.titulo(folio, recortar(d.decision));
  tx.db.prepare(`INSERT INTO ficha (id, espacio_id, numero, texto_original, huella_texto, origen, titulo, estado, siguiente_accion, plan_fecha, creada_en, actualizada_en)
    VALUES (?,?,?,?,?,'manual',?,'lista',?,?,?,?)`).run(fichaId, tx.o.espacioId, numero, titulo, huellaTexto(titulo), titulo, tr.siguiente, d.evaluarEl, tx.o.ahora, tx.o.ahora);
  tx.evento({ fichaId, tipo: 'capturada', actor: 'sistema', despues: { origen: 'manual', numero, decision_id: decisionId, decision: folio, plan_fecha: d.evaluarEl } });
  ponerRevision(tx, fichaDelEspacio(tx, fichaId), 'manual', avisarEn(tx, ctx, d.evaluarEl), { nota: { por: 'decision', decision_id: decisionId, decision: folio } });
  return { id: fichaId, numero };
}

/** registrarDecision: guarda la decision con su folio y crea la ficha que recuerda evaluarla. Puede nacer en una ficha y servir a un objetivo o a un proyecto. */
export function registrarDecision(tx: Tx, e: Entrada<'registrarDecision'>, ctx: Ctx): ResultadoDecision {
  if (!hayPlan(tx.db)) throw new ErrorOperacion('NO_ENCONTRADA');
  const hoy = hoyLocal(tx.o.ahora, ctx.zona);
  const d = decisionLimpia({ ...e, tomadaEl: e.tomadaEl ?? hoy });
  exigirDecision(d, hoy, true);
  const objetivoId = e.objetivoId ?? null, proyectoId = e.proyectoId ?? null;
  const ligas = ligasDe(tx, objetivoId, proyectoId, { objetivo: true, proyecto: true });
  const sobre = e.sobreFichaId ? fichaDelEspacio(tx, e.sobreFichaId) : null;
  const { numero } = tx.db.prepare('SELECT COALESCE(MAX(numero), 0) + 1 AS numero FROM decision WHERE espacio_id = ?').get(tx.o.espacioId) as { numero: number };
  const id = nuevoId(), folio = folioDeDecision(numero);
  const ficha = crearRecordatorio(tx, ctx, id, folio, d);
  tx.db.prepare(`INSERT INTO decision (id, espacio_id, numero, problema, alternativas, decision, razon, resultado_esperado, tomada_el, evaluar_el, ficha_id, sobre_ficha_id, objetivo_id, proyecto_id, creada_en, actualizada_en)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, tx.o.espacioId, numero, d.problema, d.alternativas, d.decision, d.razon, d.resultadoEsperado, d.tomadaEl, d.evaluarEl,
    ficha.id, sobre?.id ?? null, objetivoId, proyectoId, tx.o.ahora, tx.o.ahora);
  tx.evento({
    ...(sobre ? { fichaId: sobre.id } : {}), tipo: 'decision',
    despues: { accion: 'registrada', decision_id: id, numero, ...(objetivoId ? { objetivo_id: objetivoId } : {}), ...(proyectoId ? { proyecto_id: proyectoId } : {}),
      ...paraElHistorial(d, ligas), recordatorio: ficha.numero },
  });
  return { decisionId: id, numero, version: 1, cambio: true, fichaId: ficha.id, fichaCerrada: false };
}

/**
 * editarDecision: cambia lo que llega; lo que no llega se queda. Una decision evaluada ya no se edita.
 * Si cambia el dia de evaluar, el recordatorio se mueve con el: la misma ficha si sigue abierta, o una nueva si ya se habia cerrado.
 */
export function editarDecision(tx: Tx, e: Entrada<'editarDecision'>, ctx: Ctx): ResultadoDecision {
  const f = decisionVigente(tx, e.decisionId, e.version);
  if (f.evaluada_en !== null) throw new ErrorOperacion('DECISION_EVALUADA');
  const hoy = hoyLocal(tx.o.ahora, ctx.zona), folio = folioDeDecision(f.numero);
  const d = decisionLimpia({
    problema: e.problema ?? f.problema, alternativas: e.alternativas === undefined ? f.alternativas : e.alternativas, decision: e.decision ?? f.decision, razon: e.razon ?? f.razon,
    resultadoEsperado: e.resultadoEsperado === undefined ? f.resultado_esperado : e.resultadoEsperado, tomadaEl: e.tomadaEl ?? f.tomada_el, evaluarEl: e.evaluarEl ?? f.evaluar_el,
  });
  const cambiaFecha = d.evaluarEl !== f.evaluar_el;
  exigirDecision(d, hoy, cambiaFecha);
  const objetivoId = e.objetivoId === undefined ? f.objetivo_id : e.objetivoId, proyectoId = e.proyectoId === undefined ? f.proyecto_id : e.proyectoId;
  const ligas = ligasDe(tx, objetivoId, proyectoId, { objetivo: objetivoId !== f.objetivo_id, proyecto: proyectoId !== f.proyecto_id });
  const ligasAntes = ligasDe(tx, f.objetivo_id, f.proyecto_id, { objetivo: false, proyecto: false });
  const antes = paraElHistorial({ problema: f.problema, alternativas: f.alternativas, decision: f.decision, razon: f.razon, resultadoEsperado: f.resultado_esperado,
    tomadaEl: f.tomada_el, evaluarEl: f.evaluar_el }, ligasAntes);
  const despues = paraElHistorial(d, ligas);
  const cambiados = Object.keys(despues).filter((k) => despues[k] !== antes[k]);
  if (cambiados.length === 0 && objetivoId === f.objetivo_id && proyectoId === f.proyecto_id) {
    return { decisionId: f.id, numero: f.numero, version: f.version, cambio: false, fichaId: f.ficha_id, fichaCerrada: false };
  }

  // El recordatorio sigue a la decision: su dia y su titulo.
  let fichaId = f.ficha_id, recordatorio: number | undefined;
  const r = f.ficha_id === null ? null : fichaDelEspacio(tx, f.ficha_id);
  if (r !== null && !estaCerrada(r.estado)) {
    const cambios: Partial<FilaFicha> = {};
    if (cambiaFecha && r.plan_fecha !== d.evaluarEl) cambios.plan_fecha = d.evaluarEl;
    const titulo = tr.titulo(folio, recortar(d.decision));
    if (d.decision !== f.decision && r.titulo !== titulo) cambios.titulo = titulo;
    const ficha = Object.keys(cambios).length > 0 ? cambiarFicha(tx, r, 'editada', cambios) : r;
    if (cambiaFecha) ponerRevision(tx, ficha, 'manual', avisarEn(tx, ctx, d.evaluarEl), { nota: { por: 'decision', decision_id: f.id, decision: folio } });
  } else if (cambiaFecha) {
    const nueva = crearRecordatorio(tx, ctx, f.id, folio, d);
    fichaId = nueva.id; recordatorio = nueva.numero;
  }
  tx.db.prepare(`UPDATE decision SET problema = ?, alternativas = ?, decision = ?, razon = ?, resultado_esperado = ?, tomada_el = ?, evaluar_el = ?, ficha_id = ?, objetivo_id = ?, proyecto_id = ?,
    version = ?, actualizada_en = ? WHERE id = ?`).run(d.problema, d.alternativas, d.decision, d.razon, d.resultadoEsperado, d.tomadaEl, d.evaluarEl, fichaId, objetivoId, proyectoId,
    f.version + 1, tx.o.ahora, f.id);
  const solo = (m: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(cambiados.map((k) => [k, m[k]]));
  tx.evento({
    ...(f.sobre_ficha_id ? { fichaId: f.sobre_ficha_id } : {}), tipo: 'decision',
    // Si cambio de objetivo o de proyecto, el movimiento nombra tambien al que deja: asi sale en el historial de los dos.
    antes: { ...solo(antes), ...(f.objetivo_id !== null && f.objetivo_id !== objetivoId ? { objetivo_id: f.objetivo_id } : {}),
      ...(f.proyecto_id !== null && f.proyecto_id !== proyectoId ? { proyecto_id: f.proyecto_id } : {}) },
    despues: { accion: 'editada', decision_id: f.id, numero: f.numero, ...(objetivoId ? { objetivo_id: objetivoId } : {}), ...(proyectoId ? { proyecto_id: proyectoId } : {}),
      ...solo(despues), ...(recordatorio === undefined ? {} : { recordatorio }) },
  });
  return { decisionId: f.id, numero: f.numero, version: f.version + 1, cambio: true, fichaId, fichaCerrada: false };
}

/** La ficha-recordatorio se puede cerrar ahora mismo (no espera a nadie, no esta bloqueada y no le falta nada). */
function sePuedeCompletar(tx: Tx, r: FilaFicha): boolean {
  if (!TRANSICIONES[r.estado].includes('completada')) return false;
  try { exigir(r.estado, 'completada', contextoDe(tx, r)); return true; } catch (error) { if (error instanceof ErrorOperacion) return false; throw error; }
}

/**
 * evaluarDecision: como salio y que se aprendio. Se puede evaluar antes de su dia. Cierra la ficha que lo recordaba
 * (si se puede cerrar) y la decision queda como registro: ya no cambia. Si la ficha no se puede cerrar (esta detenida o
 * espera a alguien), se queda abierta pero deja de recordar la evaluacion: su revision se da por atendida y su aviso se apaga.
 */
export function evaluarDecision(tx: Tx, e: Entrada<'evaluarDecision'>, ctx: Ctx): ResultadoDecision {
  const f = decisionVigente(tx, e.decisionId, e.version);
  if (f.evaluada_en !== null) throw new ErrorOperacion('DECISION_EVALUADA');
  const faltas = faltaEnEvaluacion(e.aprendizaje);
  if (faltas.length > 0) throw new ErrorOperacion(faltas[0]!, { faltantes: faltas });
  const aprendizaje = e.aprendizaje.trim(), hoy = hoyLocal(tx.o.ahora, ctx.zona);
  tx.db.prepare('UPDATE decision SET valoracion = ?, aprendizaje = ?, evaluada_en = ?, version = ?, actualizada_en = ? WHERE id = ?')
    .run(e.valoracion, aprendizaje, tx.o.ahora, f.version + 1, tx.o.ahora, f.id);
  let fichaCerrada = false;
  const r = f.ficha_id === null ? null : fichaDelEspacio(tx, f.ficha_id);
  if (r !== null && !estaCerrada(r.estado) && sePuedeCompletar(tx, r)) {
    completar(tx, { fichaId: r.id, version: r.version, resultado: tr.resultado(textos.plan.decisiones.valoracion[e.valoracion], aprendizaje) }, ctx);
    fichaCerrada = true;
  } else if (r !== null && !estaCerrada(r.estado)) {
    // La ficha sigue abierta por otra razon, pero la decision ya esta evaluada: que no avise «Evaluar la decision…».
    const rev = tx.db.prepare("SELECT id, vence_en FROM revision WHERE ficha_id = ? AND motivo = 'manual' AND estado = 'activa'").get(r.id) as { id: string; vence_en: string } | undefined;
    if (rev) {
      tx.db.prepare("UPDATE revision SET estado = 'atendida', resuelta_en = ? WHERE id = ?").run(tx.o.ahora, rev.id);
      tx.db.prepare("UPDATE aviso SET estado = 'invalidado', resuelto_en = ? WHERE clave = ? AND estado IN ('pendiente', 'mostrado', 'pospuesto')").run(tx.o.ahora, `rev:${rev.id}`);
      tx.evento({ fichaId: r.id, tipo: 'revision', antes: { vence_en: rev.vence_en }, despues: { por: 'decision_evaluada', decision_id: f.id, decision: folioDeDecision(f.numero), revision_id: rev.id } });
    }
  }
  tx.evento({
    ...(f.sobre_ficha_id ? { fichaId: f.sobre_ficha_id } : {}), tipo: 'decision',
    despues: { accion: 'evaluada', decision_id: f.id, numero: f.numero, ...(f.objetivo_id ? { objetivo_id: f.objetivo_id } : {}), ...(f.proyecto_id ? { proyecto_id: f.proyecto_id } : {}),
      decision: f.decision, valoracion: e.valoracion, aprendizaje, evaluar_el: f.evaluar_el, dias: diasDeUnDiaAOtro(f.evaluar_el, hoy),
      ...(r ? { recordatorio: r.numero, recordatorio_cerrado: fichaCerrada } : {}) },
  });
  return { decisionId: f.id, numero: f.numero, version: f.version + 1, cambio: true, fichaId: f.ficha_id, fichaCerrada };
}
