import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoFicha } from '../../compartido/tipos';
import { estaCerrada } from '../../dominio/estados';
import { cambiarFicha, ErrorOperacion, fichaVigente, type Tx } from '../datos/ejecutar';

/** archivar (14.2): solo una ficha cerrada. La oculta de las vistas diarias; no borra nada. */
export function archivar(tx: Tx, e: Entrada<'archivar'>): ResultadoFicha {
  const f = fichaVigente(tx, e.fichaId, e.version);
  if (!estaCerrada(f.estado) || f.archivada_en !== null) {
    throw new ErrorOperacion('TRANSICION_NO_PERMITIDA', { faltantes: ['TRANSICION_NO_PERMITIDA'] });
  }
  const nueva = cambiarFicha(tx, f, 'archivada', { archivada_en: tx.o.ahora });
  return { fichaId: nueva.id, version: nueva.version };
}
