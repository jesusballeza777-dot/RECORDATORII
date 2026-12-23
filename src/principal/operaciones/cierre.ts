import type { Entrada } from '../../compartido/esquemas';
import type { DecisionGuardada, ResultadoCierreDelDia, ResultadoDecidir } from '../../compartido/tipos';
import { faltaEnDecisiones, opcionesDeCierre, resumenDeFoto, type FotoDelDia } from '../../dominio/cierre';
import { estaCerrada } from '../../dominio/estados';
import { diaValido, hoyLocal } from '../../dominio/fechas';
import { cierreGuardado, hayAvanceDeCierre, hayCierres, hechasElDia, pendientesDelCierre, tituloDeFicha } from '../datos/cierre';
import { ErrorOperacion, fichaDelEspacio, fichaVigente, type Tx } from '../datos/ejecutar';
import type { FilaFicha } from '../datos/filas';
import { hayPrioridades } from '../datos/prioridades';
import { cancelar } from './cancelar';
import { conCodigo, type Ctx } from './comun';
import { completar } from './completar';
import { editarFicha } from './editarFicha';
import { solicitar } from './solicitar';

type Decision = Entrada<'cerrarJornada'>['decisiones'][number]['decision'];

/** El dia que se cierra: valido, no futuro y todavia sin cerrar. */
function diaPorCerrar(tx: Tx, pedida: string, ctx: Ctx): string {
  if (!hayCierres(tx.db) || !hayAvanceDeCierre(tx.db)) throw new ErrorOperacion('NO_ENCONTRADA');
  const fecha = conCodigo(() => diaValido(pedida));
  if (fecha > hoyLocal(tx.o.ahora, ctx.zona)) throw new ErrorOperacion('CIERRE_DE_DIA_FUTURO');
  if (cierreGuardado(tx.db, tx.o.espacioId, fecha)) throw new ErrorOperacion('JORNADA_YA_CERRADA');
  return fecha;
}

/**
 * Aplica una decision a una ficha con las mismas operaciones de siempre (R09): completar, cambiar el dia planeado,
 * pedirle a alguien, cancelar o no tocar nada. Lo que cada una exige lo dice su propia regla.
 */
function aplicar(tx: Tx, f: FilaFicha, d: Decision, fecha: string, ctx: Ctx): { a?: string; contacto?: string } {
  if (!opcionesDeCierre(f.estado).includes(d.tipo)) throw new ErrorOperacion('DECISION_NO_PERMITIDA');
  const ficha = { fichaId: f.id, version: f.version };
  switch (d.tipo) {
    case 'completar': completar(tx, { ...ficha, resultado: d.resultado ?? null }, ctx); return {};
    case 'reprogramar': {
      if (!d.planFecha) throw new ErrorOperacion('FALTA_FECHA');
      const a = conCodigo(() => diaValido(d.planFecha!));
      if (a <= fecha) throw new ErrorOperacion('REPROGRAMAR_A_OTRO_DIA');
      // Al cerrar un dia atrasado (el lunes, ya en viernes) no se manda la ficha a un dia que tambien paso: naceria atrasada.
      if (a < hoyLocal(tx.o.ahora, ctx.zona)) throw new ErrorOperacion('REPROGRAMAR_A_DIA_PASADO');
      editarFicha(tx, { ...ficha, campos: { planFecha: a } });
      return { a };
    }
    case 'delegar': {
      solicitar(tx, { ...ficha, personas: d.contactoId ? [{ contactoId: d.contactoId }] : [], ...(d.queSePide ? { queSePide: d.queSePide } : {}), ...(d.revision ? { revision: d.revision } : {}) }, ctx);
      const nombre = tx.db.prepare('SELECT nombre FROM contacto WHERE id = ?').pluck().get(d.contactoId) as string | undefined;
      return { contacto: nombre ?? '' };
    }
    case 'cancelar': cancelar(tx, { ...ficha, motivo: d.motivo ?? null }); return {};
    case 'dejar': return {};
  }
}

const ENSAYO = Symbol('ensayo');
/** Prueba una decision sin dejar nada: se aplica dentro de un punto de guardado y se deshace. Si no se puede, sale su codigo. */
function ensayar(tx: Tx, hacer: () => void): void {
  try { tx.db.transaction(() => { hacer(); throw ENSAYO; })(); } catch (e) { if (e !== ENSAYO) throw e; }
}

/**
 * decidirEnCierre: guarda el avance del cierre, una decision por ficha («salir antes conserva el avance», 11.9).
 * No toca la ficha: la decision se ensaya para decir de una vez si no se puede, y se aplica al terminar el cierre.
 * decision null = quitar la decision guardada.
 */
export function decidirEnCierre(tx: Tx, e: Entrada<'decidirEnCierre'>, ctx: Ctx): ResultadoDecidir {
  const fecha = diaPorCerrar(tx, e.fecha, ctx);
  const f = fichaVigente(tx, e.fichaId, e.version);
  const pendientes = pendientesDelCierre(tx.db, tx.o.espacioId, fecha);
  if (!pendientes.some((p) => p.ficha.id === f.id)) throw new ErrorOperacion('FICHA_FUERA_DEL_CIERRE');
  if (e.decision === null) {
    tx.db.prepare('DELETE FROM cierre_avance WHERE espacio_id = ? AND fecha = ? AND ficha_id = ?').run(tx.o.espacioId, fecha, f.id);
  } else {
    const d = e.decision;
    ensayar(tx, () => { aplicar(tx, f, d, fecha, ctx); });
    const datos: DecisionGuardada = d.tipo === 'completar' ? { tipo: d.tipo, resultado: d.resultado?.trim() || null }
      : d.tipo === 'reprogramar' ? { tipo: d.tipo, planFecha: d.planFecha! }
      : d.tipo === 'delegar' ? { tipo: d.tipo, contactoId: d.contactoId!, queSePide: d.queSePide!.trim(), revision: d.revision! }
      : d.tipo === 'cancelar' ? { tipo: d.tipo, motivo: d.motivo!.trim() }
      : { tipo: 'dejar' };
    tx.db.prepare(`INSERT INTO cierre_avance (espacio_id, fecha, ficha_id, decision, datos, guardado_en) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT (espacio_id, fecha, ficha_id) DO UPDATE SET decision = excluded.decision, datos = excluded.datos, guardado_en = excluded.guardado_en`)
      .run(tx.o.espacioId, fecha, f.id, d.tipo, JSON.stringify(datos), tx.o.ahora);
  }
  const guardadas = new Set(tx.db.prepare('SELECT ficha_id FROM cierre_avance WHERE espacio_id = ? AND fecha = ?').pluck().all(tx.o.espacioId, fecha) as string[]);
  return { fecha, fichaId: f.id, decididas: pendientes.filter((p) => guardadas.has(p.ficha.id)).length, total: pendientes.length };
}

/**
 * cerrarJornada (14.2, R09): una decision por cada ficha abierta del dia. Aplica todas o ninguna y guarda la foto.
 * - Las decisiones deben cubrir exactamente la lista del dia: sin faltantes, sin repetidas y sin fichas de mas.
 * - Si una no se puede aplicar, no se aplica ninguna y el rechazo dice cual ficha fue.
 * - La foto no se reescribe: un dia cerrado no se vuelve a cerrar.
 */
export function cerrarJornada(tx: Tx, e: Entrada<'cerrarJornada'>, ctx: Ctx): ResultadoCierreDelDia {
  const fecha = diaPorCerrar(tx, e.fecha, ctx);
  const pendientes = pendientesDelCierre(tx.db, tx.o.espacioId, fecha);
  const numeroDe = new Map(pendientes.map((p) => [p.ficha.id, p.ficha.numero]));
  const falta = faltaEnDecisiones(pendientes.map((p) => p.ficha.id), e.decisiones.map((d) => d.fichaId));
  if (falta) {
    if (falta.codigo === 'FALTAN_DECISIONES') throw new ErrorOperacion(falta.codigo, { faltan: falta.faltan.length, fichas: falta.faltan.map((id) => numeroDe.get(id)) });
    throw new ErrorOperacion(falta.codigo, { fichaId: falta.fichaId, ...(numeroDe.has(falta.fichaId) ? { ficha: numeroDe.get(falta.fichaId) } : {}) });
  }
  const decisionDe = new Map(e.decisiones.map((d) => [d.fichaId, d]));
  // La pantalla decidio sobre lo que veia: si una ficha cambio desde entonces, se avisa antes de aplicar nada.
  for (const p of pendientes) {
    if (p.ficha.version !== decisionDe.get(p.ficha.id)!.version) throw new ErrorOperacion('CONFLICTO_VERSION', { ficha: p.ficha.numero, fichaId: p.ficha.id });
  }
  // Los resultados del dia se anotan antes de aplicar, para saber cuales se lograron.
  const resultados = hayPrioridades(tx.db)
    ? tx.db.prepare('SELECT p.orden, p.ficha_id FROM prioridad_dia p WHERE p.espacio_id = ? AND p.fecha = ? ORDER BY p.orden').all(tx.o.espacioId, fecha) as { orden: number; ficha_id: string }[] : [];

  const foto: FotoDelDia = { fecha, resultados: [], hechas: [], movidas: [], delegadas: [], canceladas: [], abiertas: [] };
  for (const p of pendientes) {
    const d = decisionDe.get(p.ficha.id)!.decision;
    // Aplicar una decision puede mover otra ficha (cerrar una previa libera a la que esperaba): se lee como esta ahora.
    const f = fichaDelEspacio(tx, p.ficha.id);
    const renglon = { numero: f.numero, titulo: tituloDeFicha(f) };
    try {
      const r = aplicar(tx, f, d, fecha, ctx);
      if (d.tipo === 'reprogramar') foto.movidas.push({ ...renglon, de: f.plan_fecha ?? null, a: r.a! });
      if (d.tipo === 'delegar') foto.delegadas.push({ ...renglon, a: r.contacto ?? '' });
      if (d.tipo === 'cancelar') foto.canceladas.push(renglon);
      if (d.tipo === 'dejar') foto.abiertas.push({ ...renglon, estado: f.estado });
    } catch (err) {
      if (err instanceof ErrorOperacion) {
        const detalle = typeof err.detalle === 'object' && err.detalle !== null ? err.detalle as Record<string, unknown> : {};
        throw new ErrorOperacion(err.codigo, { ...detalle, ficha: f.numero, fichaId: f.id, decision: d.tipo });
      }
      throw err;
    }
  }
  // Lo hecho ese dia: lo que ya estaba completado y lo que se completo al cerrar (una ficha puede quedar Por validar: esa sigue abierta).
  foto.hechas = hechasElDia(tx.db, tx.o.espacioId, fecha, ctx.zona).map((f) => ({ numero: f.numero, titulo: tituloDeFicha(f) }));
  foto.resultados = resultados.map((r) => {
    const f = fichaDelEspacio(tx, r.ficha_id);
    return { orden: r.orden, numero: f.numero, titulo: tituloDeFicha(f), lograda: f.estado === 'completada' };
  });
  for (const p of pendientes) {
    const d = decisionDe.get(p.ficha.id)!.decision, f = fichaDelEspacio(tx, p.ficha.id);
    if (d.tipo === 'completar' && !estaCerrada(f.estado)) foto.abiertas.push({ numero: f.numero, titulo: tituloDeFicha(f), estado: f.estado });
  }
  tx.db.prepare('INSERT INTO cierre_diario (espacio_id, fecha, foto, cerrado_en) VALUES (?, ?, ?, ?)').run(tx.o.espacioId, fecha, JSON.stringify(foto), tx.o.ahora);
  tx.db.prepare('DELETE FROM cierre_avance WHERE espacio_id = ? AND fecha = ?').run(tx.o.espacioId, fecha);
  const resumen = resumenDeFoto(foto);
  tx.evento({ tipo: 'cierre', despues: { fecha, ...resumen } });
  return { fecha, foto, resumen };
}
