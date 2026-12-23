import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoPosponer } from '../../compartido/tipos';
import { sumarMinutos, vencimientoDe } from '../../dominio/fechas';
import { ErrorOperacion, fichaDelEspacio, type Tx } from '../datos/ejecutar';
import type { Ctx } from './comun';
import { aInstante, avisoActivo } from './revisiones';

/**
 * posponerAviso (14.2, R07): cambia solo la hora de mostrarlo. No toca la revision, el limite ni la ficha.
 * Si la nueva hora rebasa el limite lo dice en el resultado; el riesgo sigue a la vista.
 */
export function posponerAviso(tx: Tx, e: Entrada<'posponerAviso'>, ctx: Ctx): ResultadoPosponer {
  const a = avisoActivo(tx, e.avisoId);
  const mostrarDesde = 'minutos' in e.hasta ? sumarMinutos(tx.o.ahora, e.hasta.minutos) : aInstante(e.hasta, ctx.zona);
  if (mostrarDesde <= tx.o.ahora) throw new ErrorOperacion('FECHA_PASADA');
  tx.db.prepare("UPDATE aviso SET estado = 'pospuesto', mostrar_desde = ? WHERE id = ?").run(mostrarDesde, a.id);
  tx.evento({
    fichaId: a.ficha_id, tipo: 'aviso_pospuesto',
    antes: { mostrar_desde: a.mostrar_desde }, despues: { mostrar_desde: mostrarDesde },
  });
  const f = fichaDelEspacio(tx, a.ficha_id);
  const rebasaLimite = f.limite_tipo !== null && f.limite_vigente !== null
    && mostrarDesde >= vencimientoDe({ tipo: f.limite_tipo, valor: f.limite_vigente }, ctx.zona);
  return { avisoId: a.id, mostrarDesde, rebasaLimite };
}
