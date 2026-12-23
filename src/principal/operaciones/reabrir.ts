import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoFicha } from '../../compartido/tipos';
import { diaValido } from '../../dominio/fechas';
import { cambiarFicha, fichaVigente, type Tx } from '../datos/ejecutar';
import { conCodigo, contextoDe, exigir } from './comun';

/**
 * reabrir (14.2, R08): una ficha cerrada vuelve a Lista. Exige motivo, siguiente accion y fecha.
 * Limpia el cierre vigente; el cierre anterior queda completo en el historial ("antes").
 */
export function reabrir(tx: Tx, e: Entrada<'reabrir'>): ResultadoFicha {
  const f = fichaVigente(tx, e.fichaId, e.version);
  const motivo = e.motivo?.trim() || null;
  const siguienteAccion = e.siguienteAccion?.trim() || null;
  const planFecha = e.planFecha ? conCodigo(() => diaValido(e.planFecha!)) : null;
  // La accion y la fecha anteriores no cuentan: al reabrir se decide de nuevo que sigue y cuando.
  exigir(f.estado, 'lista', contextoDe(tx, f, { motivo, siguienteAccion, planFecha, tieneRevisionActiva: false }));
  const nueva = cambiarFicha(tx, f, 'reabierta', {
    estado: 'lista', siguiente_accion: siguienteAccion, plan_fecha: planFecha,
    cerrada_en: null, motivo_cierre: null, resultado_real: null, archivada_en: null,
  }, motivo ?? undefined);
  return { fichaId: nueva.id, version: nueva.version };
}
