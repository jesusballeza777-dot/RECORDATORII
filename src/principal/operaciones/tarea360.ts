import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoFicha } from '../../compartido/tipos';
import { estaCerrada } from '../../dominio/estados';
import { diaValido, hoyLocal } from '../../dominio/fechas';
import { cambiarFicha, ErrorOperacion, fichaVigente, type Tx } from '../datos/ejecutar';
import { conCodigo, type Ctx } from './comun';

// Tareas del sistema 360 (5.5, R16). AXIOM no se conecta al 360 ni hace nada alla: Francisco hace la tarea
// en el 360 y aqui solo anota el folio (o la referencia escrita, D18) y el dia en que la hizo.

/** ligar360 (14.2): dice que la ficha es una tarea del 360. Desde ese momento exige folio y fecha para completarse. */
export function ligar360(tx: Tx, e: Entrada<'ligar360'>): ResultadoFicha {
  const f = fichaVigente(tx, e.fichaId, e.version);
  if (estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
  if ((f.tarea360_tipo ?? null) === e.tipo) return { fichaId: f.id, version: f.version };
  // Al dejar de ser del 360, el folio y la fecha anotados salen de la ficha; quedan en el historial.
  const nueva = cambiarFicha(tx, f, 'tarea360', e.tipo === null
    ? { tarea360_tipo: null, tarea360_folio: null, tarea360_fecha: null }
    : { tarea360_tipo: e.tipo });
  return { fichaId: nueva.id, version: nueva.version };
}

/**
 * registrarFolio360 (14.2): anota el folio y el dia en que se hizo. Con los dos, la ficha ya se puede completar.
 * Sin folio es «la hice, me falta el folio»: guarda el dia y la ficha sigue abierta, a la vista en Hoy (11.1).
 */
export function registrarFolio360(tx: Tx, e: Entrada<'registrarFolio360'>, ctx: Ctx): ResultadoFicha {
  const f = fichaVigente(tx, e.fichaId, e.version);
  if (estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
  if (!f.tarea360_tipo) throw new ErrorOperacion('NO_LIGADA_360');
  const fecha = conCodigo(() => diaValido(e.fecha));
  // «Cuando se hizo» no puede ser un dia que todavia no llega.
  if (fecha > hoyLocal(tx.o.ahora, ctx.zona)) throw new ErrorOperacion('FECHA_FUTURA');
  const folio = e.folio?.trim() || null;
  // Guardar sin folio no borra el que ya estaba: para corregirlo se escribe el nuevo.
  const cambios = { tarea360_fecha: fecha, ...(folio === null ? {} : { tarea360_folio: folio }) };
  if (f.tarea360_fecha === fecha && (folio === null || f.tarea360_folio === folio)) return { fichaId: f.id, version: f.version };
  const nueva = cambiarFicha(tx, f, 'folio360', cambios);
  return { fichaId: nueva.id, version: nueva.version };
}
