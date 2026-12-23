import { cuandoLocal } from '../../compartido/esquemas';
import type { MotivoDeRevision, ResultadoRevision } from '../../compartido/tipos';
import { estaCerrada } from '../../dominio/estados';
import { diaValido, localAUTC } from '../../dominio/fechas';
import type { z } from 'zod';
import { ErrorOperacion, nuevoId, type Tx } from '../datos/ejecutar';
import type { FilaFicha } from '../datos/filas';
import { conCodigo } from './comun';

export type CuandoLocal = z.infer<typeof cuandoLocal>;

/** Dia y hora locales a instante UTC. Rechaza dias u horas que no existen. */
export const aInstante = (c: CuandoLocal, zona: string): string =>
  conCodigo(() => localAUTC(`${diaValido(c.dia)}T${c.hora}`, zona));

const ACTIVOS = "('pendiente', 'mostrado', 'pospuesto')";

/**
 * Pone una revision con fecha y hora. Sustituye la revision activa del mismo motivo (14.2)
 * e invalida su aviso: el recordatorio viejo deja de sonar.
 */
export function ponerRevision(
  tx: Tx, f: FilaFicha, motivo: MotivoDeRevision, venceEn: string, o: { razon?: string | null; resuelve?: 'atendida' | 'sustituida'; solicitudId?: string | null; contacto?: string | null;
    /** Solo para el historial: por que se puso (por ejemplo, el pronto pago que la origina). */
    nota?: Record<string, unknown> } = {},
): ResultadoRevision {
  if (estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
  // Cada solicitud lleva su propia revision (R14): solo se sustituye la de la misma persona.
  const solicitudId = o.solicitudId ?? null;
  // Las revisiones de seguimiento siempre son de una solicitud; las demas (manual) nunca. Sin solicitud
  // se busca como en F01, que tambien sirve en una base que aun no tiene proveedores.
  const anterior = (solicitudId
    ? tx.db.prepare("SELECT id, vence_en FROM revision WHERE ficha_id = ? AND motivo = ? AND solicitud_id = ? AND estado = 'activa'").get(f.id, motivo, solicitudId)
    : tx.db.prepare("SELECT id, vence_en FROM revision WHERE ficha_id = ? AND motivo = ? AND estado = 'activa'").get(f.id, motivo)
  ) as { id: string; vence_en: string } | undefined;
  if (anterior) {
    tx.db.prepare('UPDATE revision SET estado = ?, resuelta_en = ? WHERE id = ?').run(o.resuelve ?? 'sustituida', tx.o.ahora, anterior.id);
    tx.db.prepare(`UPDATE aviso SET estado = 'invalidado', resuelto_en = ? WHERE clave = ? AND estado IN ${ACTIVOS}`)
      .run(tx.o.ahora, `rev:${anterior.id}`);
  }
  const revisionId = nuevoId();
  if (solicitudId) {
    tx.db.prepare('INSERT INTO revision (id, ficha_id, motivo, vence_en, creada_en, solicitud_id) VALUES (?,?,?,?,?,?)')
      .run(revisionId, f.id, motivo, venceEn, tx.o.ahora, solicitudId);
  } else {
    tx.db.prepare('INSERT INTO revision (id, ficha_id, motivo, vence_en, creada_en) VALUES (?,?,?,?,?)')
      .run(revisionId, f.id, motivo, venceEn, tx.o.ahora);
  }
  tx.evento({
    fichaId: f.id, tipo: 'revision', antes: anterior ? { vence_en: anterior.vence_en } : undefined,
    // Con nota, el evento dice cual revision puso el programa: asi se distingue de la que Francisco reprogramo a mano.
    despues: { vence_en: venceEn, ...(o.contacto ? { contacto: o.contacto } : {}), ...(o.nota ? { ...o.nota, revision_id: revisionId } : {}) }, motivo: o.razon ?? undefined,
  });
  return { fichaId: f.id, revisionId, venceEn };
}

interface FilaAviso {
  id: string; ficha_id: string; motivo: string; clave: string; estado: string; mostrar_desde: string; programado_en: string;
}
/** Aviso activo dentro del espacio. Uno resuelto o ajeno responde AVISO_INACTIVO o NO_ENCONTRADA. */
export function avisoActivo(tx: Tx, avisoId: string): FilaAviso {
  const a = tx.db.prepare(`SELECT a.id, a.ficha_id, a.motivo, a.clave, a.estado, a.mostrar_desde, a.programado_en
    FROM aviso a JOIN ficha f ON f.id = a.ficha_id WHERE a.id = ? AND f.espacio_id = ?`).get(avisoId, tx.o.espacioId) as FilaAviso | undefined;
  if (!a) throw new ErrorOperacion('NO_ENCONTRADA');
  if (!['pendiente', 'mostrado', 'pospuesto'].includes(a.estado)) throw new ErrorOperacion('AVISO_INACTIVO');
  return a;
}
