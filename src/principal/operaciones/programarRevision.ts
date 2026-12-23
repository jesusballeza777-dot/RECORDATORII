import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoRevision } from '../../compartido/tipos';
import { ErrorOperacion, fichaDelEspacio, type Tx } from '../datos/ejecutar';
import type { Ctx } from './comun';
import { aInstante, ponerRevision } from './revisiones';

/** programarRevision (14.2): hora futura, o confirmar si ya paso. Sustituye la activa del mismo motivo. */
export function programarRevision(tx: Tx, e: Entrada<'programarRevision'>, ctx: Ctx): ResultadoRevision {
  const f = fichaDelEspacio(tx, e.fichaId);
  const venceEn = aInstante(e.cuando, ctx.zona);
  if (venceEn <= tx.o.ahora && !e.confirmarPasada) throw new ErrorOperacion('FECHA_PASADA');
  return ponerRevision(tx, f, e.motivo, venceEn);
}
