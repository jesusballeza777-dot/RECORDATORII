import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoFicha } from '../../compartido/tipos';
import { estaCerrada } from '../../dominio/estados';
import { diaValido } from '../../dominio/fechas';
import { cambiarFicha, ErrorOperacion, fichaVigente, type Tx } from '../datos/ejecutar';
import { conCodigo, contextoDe, exigir, type Ctx } from './comun';
import { reponerProntoPago } from './prontoPago';

/**
 * reabrir (14.2, R08): una ficha cerrada vuelve a Lista. Exige motivo, siguiente accion y fecha.
 * Limpia el cierre vigente; el cierre anterior queda completo en el historial ("antes").
 */
export function reabrir(tx: Tx, e: Entrada<'reabrir'>, ctx: Ctx): ResultadoFicha {
  const f = fichaVigente(tx, e.fichaId, e.version);
  // Solo se reabre lo cerrado (6.2). Una ficha abierta cambia de estado con «mover»: si no, quedaria anotada como reabierta sin serlo.
  if (!estaCerrada(f.estado)) throw new ErrorOperacion('TRANSICION_NO_PERMITIDA', { faltantes: ['TRANSICION_NO_PERMITIDA'] });
  const motivo = e.motivo?.trim() || null;
  const siguienteAccion = e.siguienteAccion?.trim() || null;
  const planFecha = e.planFecha ? conCodigo(() => diaValido(e.planFecha!)) : null;
  // La accion y la fecha anteriores no cuentan: al reabrir se decide de nuevo que sigue y cuando.
  exigir(f.estado, 'lista', contextoDe(tx, f, { motivo, siguienteAccion, planFecha, tieneRevisionActiva: false, tieneRecordatorio: false }));
  const nueva = cambiarFicha(tx, f, 'reabierta', {
    estado: 'lista', siguiente_accion: siguienteAccion, plan_fecha: planFecha,
    cerrada_en: null, motivo_cierre: null, resultado_real: null, archivada_en: null,
  }, motivo ?? undefined);
  // R17: si tenia pronto pago y el descuento aun no se pierde, vuelve su revision.
  reponerProntoPago(tx, nueva, ctx);
  return { fichaId: nueva.id, version: nueva.version };
}
