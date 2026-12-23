import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoFicha } from '../../compartido/tipos';
import { estaCerrada } from '../../dominio/estados';
import { diaValido } from '../../dominio/fechas';
import { cambiarFicha, ErrorOperacion, fichaVigente, type Tx } from '../datos/ejecutar';
import type { FilaFicha } from '../datos/filas';
import { terminarBloqueo } from './bloqueos';
import { conCodigo, contextoDe, exigir } from './comun';

/** moverEstado (14.2): matriz 6.2 y requisitos 6.3. Los datos que llegan se guardan en el mismo paso. */
export function moverEstado(tx: Tx, e: Entrada<'moverEstado'>): ResultadoFicha {
  const f = fichaVigente(tx, e.fichaId, e.version);
  // Una ficha cerrada solo vuelve con "reabrir", que pide motivo y conserva el cierre anterior (R08).
  if (estaCerrada(f.estado)) throw new ErrorOperacion('TRANSICION_NO_PERMITIDA', { faltantes: ['TRANSICION_NO_PERMITIDA'] });

  const cambios: Partial<FilaFicha> = { estado: e.destino };
  if (e.datos.siguienteAccion) cambios.siguiente_accion = e.datos.siguienteAccion;
  if (e.datos.planFecha) cambios.plan_fecha = conCodigo(() => diaValido(e.datos.planFecha!));
  exigir(f.estado, e.destino, contextoDe(tx, f, {
    siguienteAccion: cambios.siguiente_accion ?? f.siguiente_accion,
    planFecha: cambios.plan_fecha ?? f.plan_fecha,
  }));
  const nueva = cambiarFicha(tx, f, 'estado', { ...cambios, ...terminarBloqueo(tx, f) });
  return { fichaId: nueva.id, version: nueva.version };
}
