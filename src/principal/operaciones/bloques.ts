import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoBloque } from '../../compartido/tipos';
import { aHora, aMinutosDelDia } from '../../dominio/calculos';
import { estaCerrada } from '../../dominio/estados';
import { diaValido, hoyLocal, inicioDelDia, sumarMinutos, vencimientoDe } from '../../dominio/fechas';
import { hayAgenda, type FilaBloque } from '../datos/agenda';
import { ErrorOperacion, cambiarFicha, fichaDelEspacio, nuevoId, type Tx } from '../datos/ejecutar';
import type { FilaFicha } from '../datos/filas';
import { conCodigo, type Ctx } from './comun';

// Agenda (H03.5, R07): un bloque aparta un rato de un dia. Mover un bloque cambia la agenda y, si es el trabajo de una
// ficha, su dia planeado. Nunca toca promesa, limite ni revision: esos se quedan como estan (T03).

function bloqueDelEspacio(tx: Tx, id: string): FilaBloque {
  if (!hayAgenda(tx.db)) throw new ErrorOperacion('BLOQUE_NO_ENCONTRADO');
  const b = tx.db.prepare('SELECT * FROM bloque WHERE id = ? AND espacio_id = ?').get(id, tx.o.espacioId) as FilaBloque | undefined;
  if (!b) throw new ErrorOperacion('BLOQUE_NO_ENCONTRADO');
  return b;
}

const fotoDe = (b: Pick<FilaBloque, 'fecha' | 'inicio_min' | 'fin_min'>) => ({ fecha: b.fecha, inicio: aHora(b.inicio_min), fin: aHora(b.fin_min) });

/** R07: si el bloque termina despues del limite de la ficha, se advierte (y no se impide). */
function rebasa(f: FilaFicha, fecha: string, finMin: number, zona: string): boolean {
  if (f.limite_tipo === null || f.limite_vigente === null) return false;
  return sumarMinutos(inicioDelDia(fecha, zona), finMin) > vencimientoDe({ tipo: f.limite_tipo, valor: f.limite_vigente }, zona);
}

/**
 * El dia planeado sigue al bloque de trabajo:
 * - si se movio el bloque que estaba en el dia planeado, el plan pasa al primer bloque que le queda de hoy en adelante;
 * - si la ficha no tenia dia, lo tenia vencido o lo tenia despues del bloque, el plan es el dia del bloque.
 * Solo cambia plan_fecha (T03). Devuelve el dia nuevo, o null si no cambio.
 */
function seguirPlan(tx: Tx, f: FilaFicha, fecha: string, hoy: string, estabaEnElPlan: boolean): string | null {
  let plan = f.plan_fecha;
  if (estabaEnElPlan) {
    plan = (tx.db.prepare("SELECT MIN(fecha) FROM bloque WHERE ficha_id = ? AND tipo = 'trabajo' AND fecha >= ?").pluck().get(f.id, hoy) as string | null) ?? plan;
  } else if (plan === null || plan < hoy || plan > fecha) plan = fecha;
  if (plan === f.plan_fecha || plan === null) return null;
  cambiarFicha(tx, f, 'editada', { plan_fecha: plan });
  return plan;
}

/** moverBloque (14.2): bloque nuevo o existente, fecha, inicio y fin. Fin mayor que inicio. */
export function moverBloque(tx: Tx, e: Entrada<'moverBloque'>, ctx: Ctx): ResultadoBloque {
  if (!hayAgenda(tx.db)) throw new ErrorOperacion('BLOQUE_NO_ENCONTRADO');
  const fecha = conCodigo(() => diaValido(e.fecha));
  const inicio = aMinutosDelDia(e.inicio), fin = aMinutosDelDia(e.fin);
  if (fin <= inicio) throw new ErrorOperacion('HORA_FIN_INVALIDA');
  const hoy = hoyLocal(tx.o.ahora, ctx.zona);

  if ('bloqueId' in e) {
    const b = bloqueDelEspacio(tx, e.bloqueId);
    const titulo = e.titulo === undefined ? b.titulo : e.titulo === '' ? null : e.titulo;
    if (b.ficha_id === null && titulo === null) throw new ErrorOperacion('FALTA_TITULO_DE_BLOQUE');
    const seMueve = fecha !== b.fecha || inicio !== b.inicio_min || fin !== b.fin_min;
    if (!seMueve && titulo === b.titulo) return { bloqueId: b.id, fichaId: b.ficha_id, planFecha: null, rebasaLimite: false };
    if (fecha !== b.fecha && fecha < hoy) throw new ErrorOperacion('BLOQUE_EN_DIA_PASADO');
    const f = b.ficha_id ? fichaDelEspacio(tx, b.ficha_id) : null;
    if (f && estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
    tx.db.prepare('UPDATE bloque SET fecha = ?, inicio_min = ?, fin_min = ?, titulo = ? WHERE id = ?').run(fecha, inicio, fin, titulo, b.id);
    tx.evento({
      ...(f ? { fichaId: f.id } : {}), tipo: 'bloque',
      antes: { ...fotoDe(b), ...(titulo !== b.titulo ? { titulo: b.titulo } : {}) },
      despues: { accion: seMueve ? 'movido' : 'renombrado', bloque_id: b.id, tipo: b.tipo, titulo, ...fotoDe({ fecha, inicio_min: inicio, fin_min: fin }) },
    });
    const planFecha = f && b.tipo === 'trabajo' && fecha !== b.fecha ? seguirPlan(tx, f, fecha, hoy, f.plan_fecha === b.fecha) : null;
    return { bloqueId: b.id, fichaId: b.ficha_id, planFecha, rebasaLimite: f !== null && seMueve && rebasa(f, fecha, fin, ctx.zona) };
  }

  const titulo = e.titulo === undefined || e.titulo === '' ? null : e.titulo;
  if (!e.fichaId && titulo === null) throw new ErrorOperacion('FALTA_TITULO_DE_BLOQUE');
  if (fecha < hoy) throw new ErrorOperacion('BLOQUE_EN_DIA_PASADO');
  const f = e.fichaId ? fichaDelEspacio(tx, e.fichaId) : null;
  if (f && estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
  if (f && f.estado === 'bandeja') throw new ErrorOperacion('FICHA_SIN_CLASIFICAR');
  const id = nuevoId();
  tx.db.prepare('INSERT INTO bloque (id, espacio_id, fecha, inicio_min, fin_min, tipo, ficha_id, titulo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, tx.o.espacioId, fecha, inicio, fin, e.tipo, f?.id ?? null, titulo);
  tx.evento({
    ...(f ? { fichaId: f.id } : {}), tipo: 'bloque',
    despues: { accion: 'creado', bloque_id: id, tipo: e.tipo, titulo, ...fotoDe({ fecha, inicio_min: inicio, fin_min: fin }) },
  });
  const planFecha = f ? seguirPlan(tx, f, fecha, hoy, false) : null;
  return { bloqueId: id, fichaId: f?.id ?? null, planFecha, rebasaLimite: f !== null && rebasa(f, fecha, fin, ctx.zona) };
}

/** Quitar un bloque libera ese rato. La ficha, su dia planeado, sus promesas y su limite se quedan igual; queda escrito en el historial. */
export function quitarBloque(tx: Tx, e: Entrada<'quitarBloque'>): ResultadoBloque {
  const b = bloqueDelEspacio(tx, e.bloqueId);
  tx.db.prepare('DELETE FROM bloque WHERE id = ?').run(b.id);
  tx.evento({
    ...(b.ficha_id ? { fichaId: b.ficha_id } : {}), tipo: 'bloque',
    antes: { ...fotoDe(b), titulo: b.titulo }, despues: { accion: 'quitado', bloque_id: b.id, tipo: b.tipo, titulo: b.titulo },
  });
  return { bloqueId: b.id, fichaId: b.ficha_id, planFecha: null, rebasaLimite: false };
}
