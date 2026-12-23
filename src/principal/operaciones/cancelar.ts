import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoFicha } from '../../compartido/tipos';
import { liberarDependientes } from './bloqueos';
import { cambiarFicha, fichaVigente, type Tx } from '../datos/ejecutar';
import { contextoDe, exigir, invalidarPendientes } from './comun';
import { cerrarSolicitudes } from './entregas';

/** cancelar (14.2): igual que completar, pero exige motivo y no cuenta como resultado. */
export function cancelar(tx: Tx, e: Entrada<'cancelar'>): ResultadoFicha {
  const f = fichaVigente(tx, e.fichaId, e.version);
  const motivo = e.motivo?.trim() || null;
  exigir(f.estado, 'cancelada', contextoDe(tx, f, { motivo }));
  const nueva = cambiarFicha(tx, f, 'cancelada',
    { estado: 'cancelada', cerrada_en: tx.o.ahora, motivo_cierre: motivo, ...(f.estado === 'bloqueada' ? { bloqueo_causa: null, bloqueo_responsable: null } : {}) }, motivo ?? undefined);
  cerrarSolicitudes(tx, nueva, 'cancelada');
  liberarDependientes(tx, nueva, 'cancelada');
  invalidarPendientes(tx, f.id);
  return { fichaId: nueva.id, version: nueva.version };
}
