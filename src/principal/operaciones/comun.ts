import { ErrorOperacion, type Tx } from '../datos/ejecutar';

/** Lo que cada operacion sabe ademas de su entrada. La hora y el espacio viajan en tx.o. */
export interface Ctx { zona: string }

/** Convierte un error del dominio (FECHA_INVALIDA, SIN_DIAS_LABORALES) en error con codigo. */
export function conCodigo<T>(fn: () => T): T {
  try { return fn(); } catch (e) {
    if (e instanceof ErrorOperacion) throw e;
    if (e instanceof Error && /^[A-Z_0-9]+$/.test(e.message)) throw new ErrorOperacion(e.message);
    throw e;
  }
}

export const zonaDelEspacio = (tx: Pick<Tx, 'db' | 'o'>): string =>
  (tx.db.prepare('SELECT zona FROM espacio WHERE id = ?').get(tx.o.espacioId) as { zona: string }).zona;
