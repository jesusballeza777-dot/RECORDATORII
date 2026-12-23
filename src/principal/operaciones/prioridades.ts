import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoPrioridades } from '../../compartido/tipos';
import { estaCerrada } from '../../dominio/estados';
import { diaValido, hoyLocal } from '../../dominio/fechas';
import { cambioDePrioridades, faltaEnPrioridades } from '../../dominio/prioridades';
import { ErrorOperacion, fichaDelEspacio, type Tx } from '../datos/ejecutar';
import { cierreGuardado } from '../datos/cierre';
import { hayPrioridades, prioridadesDe } from '../datos/prioridades';
import { conCodigo, type Ctx } from './comun';

/**
 * fijarPrioridades (14.2): los resultados de un dia, hasta tres fichas abiertas distintas, en orden.
 * La lista que llega reemplaza a la del dia. Cambiarla deja registro: como estaba y como quedo.
 * - Lo que entra debe estar abierto y ya clasificado. Lo que ya estaba puede haberse cerrado: se queda (se logro) o se quita.
 * - Solo de hoy en adelante: los resultados de un dia que ya paso no se reescriben. Los de un dia ya cerrado, tampoco.
 * - No toca las fichas: ni su dia planeado, ni su estado, ni su version.
 */
export function fijarPrioridades(tx: Tx, e: Entrada<'fijarPrioridades'>, ctx: Ctx): ResultadoPrioridades {
  if (!hayPrioridades(tx.db)) throw new ErrorOperacion('NO_ENCONTRADA');
  const fecha = conCodigo(() => diaValido(e.fecha));
  const falta = faltaEnPrioridades(e.fichas);
  if (falta) throw new ErrorOperacion(falta);
  if (fecha < hoyLocal(tx.o.ahora, ctx.zona)) throw new ErrorOperacion('RESULTADOS_DE_DIA_PASADO');
  // Un dia cerrado ya tiene su foto, con los resultados y cuales se lograron: cambiarlos despues la contradiria.
  if (cierreGuardado(tx.db, tx.o.espacioId, fecha)) throw new ErrorOperacion('RESULTADOS_DE_DIA_CERRADO');
  const antes = prioridadesDe(tx.db, tx.o.espacioId, fecha);
  const cambio = cambioDePrioridades(antes, e.fichas);
  if (cambio.igual) return { fecha, fichas: antes };
  const fichas = new Map([...new Set([...antes, ...e.fichas])].map((id) => [id, fichaDelEspacio(tx, id)]));
  for (const id of cambio.entran) {
    const f = fichas.get(id)!;
    if (estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
    if (f.estado === 'bandeja') throw new ErrorOperacion('FICHA_SIN_CLASIFICAR');
  }
  tx.db.prepare('DELETE FROM prioridad_dia WHERE espacio_id = ? AND fecha = ?').run(tx.o.espacioId, fecha);
  const poner = tx.db.prepare('INSERT INTO prioridad_dia (espacio_id, fecha, orden, ficha_id) VALUES (?, ?, ?, ?)');
  e.fichas.forEach((id, i) => poner.run(tx.o.espacioId, fecha, i + 1, id));
  const lista = (ids: readonly string[]) => ids.map((id) => {
    const f = fichas.get(id)!;
    return { numero: f.numero, titulo: f.titulo && f.titulo.trim() !== '' ? f.titulo : f.texto_original.split('\n')[0]!.slice(0, 120) };
  });
  tx.evento({ tipo: 'prioridades', antes: { fecha, resultados: lista(antes) }, despues: { fecha, resultados: lista(e.fichas) } });
  return { fecha, fichas: [...e.fichas] };
}
