import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoFicha } from '../../compartido/tipos';
import { estaCerrada } from '../../dominio/estados';
import { diaValido, localAUTC } from '../../dominio/fechas';
import { cambiarFicha, ErrorOperacion, fichaVigente, type Tx } from '../datos/ejecutar';
import { conCodigo, type Ctx } from './comun';

/**
 * fijarLimite (14.2): la primera vez llena el limite original y el vigente; despues solo el vigente
 * y exige motivo. El original no cambia nunca (candado de la base). Invalida el aviso del limite anterior.
 */
export function fijarLimite(tx: Tx, e: Entrada<'fijarLimite'>, ctx: Ctx): ResultadoFicha {
  const f = fichaVigente(tx, e.fichaId, e.version);
  if (estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
  const valor = conCodigo(() => (e.limite.tipo === 'dia'
    ? diaValido(e.limite.dia)
    : localAUTC(`${diaValido(e.limite.dia)}T${e.limite.hora}`, ctx.zona)));
  const motivo = e.motivo?.trim() || null;
  const primera = f.limite_original === null;
  if (!primera && !motivo) throw new ErrorOperacion('FALTA_MOTIVO', { faltantes: ['FALTA_MOTIVO'] });

  const nueva = cambiarFicha(tx, f, 'limite', primera
    ? { limite_tipo: e.limite.tipo, limite_original: valor, limite_vigente: valor }
    : { limite_tipo: e.limite.tipo, limite_vigente: valor }, motivo ?? undefined);
  tx.db.prepare(`UPDATE aviso SET estado = 'invalidado', resuelto_en = ?
    WHERE ficha_id = ? AND motivo = 'limite_vencido' AND estado IN ('pendiente', 'mostrado', 'pospuesto')`)
    .run(tx.o.ahora, f.id);
  return { fichaId: nueva.id, version: nueva.version };
}
