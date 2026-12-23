import { faltantes, type Contexto, type Estado } from '../../dominio/estados';
import { ErrorOperacion, type Tx } from '../datos/ejecutar';
import type { FilaFicha } from '../datos/filas';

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

// --- Reglas compartidas por las operaciones de estado (apartados 6.2, 6.3 y R08) ---

/** Lo que la base sabe de la ficha para decidir un cambio de estado. F02 y F03 lo amplian. */
export function contextoDe(tx: Pick<Tx, 'db'>, f: FilaFicha, extra: Partial<Contexto> = {}): Contexto {
  const cuenta = (sql: string): boolean => (tx.db.prepare(sql).get(f.id) as { n: number }).n > 0;
  return {
    requiereValidacion: f.requiere_validacion === 1,
    requiereEvidencia: f.requiere_evidencia === 1,
    tieneEvidencia: cuenta('SELECT COUNT(*) n FROM evidencia WHERE ficha_id = ?'),
    siguienteAccion: f.siguiente_accion,
    planFecha: f.plan_fecha,
    // La revision de un bloqueo solo sirve al bloqueo: no cuenta como fecha para Lista ni como seguimiento para En espera.
    tieneRevisionActiva: cuenta("SELECT COUNT(*) n FROM revision WHERE ficha_id = ? AND estado = 'activa' AND motivo <> 'bloqueo'"),
    tieneRecordatorio: cuenta("SELECT COUNT(*) n FROM revision WHERE ficha_id = ? AND estado = 'activa' AND motivo NOT IN ('bloqueo', 'seguimiento')"),
    // Solo una ficha que ya paso por la migracion 002 puede tener solicitudes.
    tieneSolicitud: 'minimo_respuestas' in f && cuenta("SELECT COUNT(*) n FROM solicitud WHERE ficha_id = ? AND estado = 'abierta'"),
    // Lo que ya llego de otros y sigue en pie: por revisar o aceptado (una entrega devuelta o sin elegir no cuenta).
    tieneEntregaPorRevisar: 'minimo_respuestas' in f && cuenta("SELECT COUNT(*) n FROM solicitud WHERE ficha_id = ? AND estado IN ('recibida', 'aceptada')"),
    // R16: una ficha ligada al 360 no se completa sin folio y fecha.
    tarea360Tipo: f.tarea360_tipo ?? null, tarea360Folio: f.tarea360_folio ?? null, tarea360Fecha: f.tarea360_fecha ?? null,
    ...extra,
  };
}

/** Rechaza con el primer codigo que falta y entrega la lista completa para que la pantalla la muestre. */
export function exigir(de: Estado, a: Estado, c: Contexto): void {
  const f = faltantes(de, a, c);
  if (f.length > 0) throw new ErrorOperacion(f[0]!, { faltantes: f });
}

/** R08: al cerrar se invalidan las revisiones y los avisos activos de la ficha. */
export function invalidarPendientes(tx: Tx, fichaId: string): { revisiones: number; avisos: number } {
  const revisiones = tx.db.prepare(
    "UPDATE revision SET estado = 'invalidada', resuelta_en = ? WHERE ficha_id = ? AND estado = 'activa'")
    .run(tx.o.ahora, fichaId).changes;
  const avisos = tx.db.prepare(
    `UPDATE aviso SET estado = 'invalidado', resuelto_en = ?
     WHERE ficha_id = ? AND estado IN ('pendiente', 'mostrado', 'pospuesto')`).run(tx.o.ahora, fichaId).changes;
  return { revisiones, avisos };
}
