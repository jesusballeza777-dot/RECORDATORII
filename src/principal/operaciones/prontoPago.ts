import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoProntoPago } from '../../compartido/tipos';
import type { Configuracion } from '../../dominio/configuracion';
import { estaCerrada } from '../../dominio/estados';
import { diaValido, hoyLocal } from '../../dominio/fechas';
import { instanteDeRevision, revisionDeProntoPago } from '../../dominio/prontoPago';
import { leerConfiguracion } from '../datos/configuracion';
import { cambiarFicha, ErrorOperacion, fichaVigente, type Tx } from '../datos/ejecutar';
import type { FilaFicha } from '../datos/filas';
import { conCodigo, type Ctx } from './comun';
import { ponerRevision } from './revisiones';

// Pronto pago (5.6, R17): se anota el dia en que se pierde el descuento y AXIOM pone una revision
// unos dias habiles antes, a la hora de entrada. AXIOM no paga ni programa nada: solo avisa.

const activa = (tx: Pick<Tx, 'db'>, fichaId: string): { id: string; vence_en: string } | undefined =>
  tx.db.prepare("SELECT id, vence_en FROM revision WHERE ficha_id = ? AND motivo = 'pronto_pago' AND estado = 'activa'").get(fichaId) as { id: string; vence_en: string } | undefined;

/** Retira la revision del pronto pago y su aviso: ya no hay descuento que cuidar en esta ficha. */
function retirarRevision(tx: Tx, fichaId: string): void {
  const r = activa(tx, fichaId);
  if (!r) return;
  tx.db.prepare("UPDATE revision SET estado = 'invalidada', resuelta_en = ? WHERE id = ?").run(tx.o.ahora, r.id);
  tx.db.prepare("UPDATE aviso SET estado = 'invalidado', resuelto_en = ? WHERE clave = ? AND estado IN ('pendiente', 'mostrado', 'pospuesto')")
    .run(tx.o.ahora, `rev:${r.id}`);
}

/**
 * fijarProntoPago (14.2): guarda el dia en que se pierde el descuento y pone la revision R17.
 * Exige dias laborales configurados. Si la fecha de revision ya paso, avisa al momento. Con fecha vacia lo quita.
 */
export function fijarProntoPago(tx: Tx, e: Entrada<'fijarProntoPago'>, ctx: Ctx): ResultadoProntoPago {
  const f = fichaVigente(tx, e.fichaId, e.version);
  if (estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
  if (e.fecha === null) {
    if (!f.pronto_pago_vence) return { fichaId: f.id, version: f.version, revisionEn: null, alMomento: false };
    const sin = cambiarFicha(tx, f, 'pronto_pago', { pronto_pago_vence: null });
    retirarRevision(tx, f.id);
    return { fichaId: sin.id, version: sin.version, revisionEn: null, alMomento: false };
  }
  const fecha = conCodigo(() => diaValido(e.fecha!));
  const c = leerConfiguracion(tx.db, tx.o.espacioId);
  if (c.jornada.dias.length === 0) throw new ErrorOperacion('SIN_DIAS_LABORALES');
  // Un descuento que ya se perdio no se cuida: el dia tiene que ser hoy o despues.
  if (fecha < hoyLocal(tx.o.ahora, ctx.zona)) throw new ErrorOperacion('PRONTO_PAGO_PASADO');
  const ya = activa(tx, f.id);
  if (f.pronto_pago_vence === fecha && ya) return { fichaId: f.id, version: f.version, revisionEn: ya.vence_en, alMomento: false };
  const r = conCodigo(() => revisionDeProntoPago(fecha, c.reglas.diasProntoPago, c.jornada, ctx.zona, tx.o.ahora));
  const nueva = f.pronto_pago_vence === fecha ? f : cambiarFicha(tx, f, 'pronto_pago', { pronto_pago_vence: fecha });
  ponerRevision(tx, nueva, 'pronto_pago', r.venceEn, { nota: { por: 'pronto_pago', descuento: fecha, ...(r.alMomento ? { al_momento: true } : {}) } });
  return { fichaId: nueva.id, version: nueva.version, revisionEn: r.venceEn, alMomento: r.alMomento };
}

/** Al reabrir una ficha con pronto pago que todavia no se pierde, vuelve su revision (al cerrar se habia invalidado). */
export function reponerProntoPago(tx: Tx, f: FilaFicha, ctx: Ctx): void {
  if (!f.pronto_pago_vence || f.pronto_pago_vence < hoyLocal(tx.o.ahora, ctx.zona) || activa(tx, f.id)) return;
  const c = leerConfiguracion(tx.db, tx.o.espacioId);
  if (c.jornada.dias.length === 0) return;
  const r = revisionDeProntoPago(f.pronto_pago_vence, c.reglas.diasProntoPago, c.jornada, ctx.zona, tx.o.ahora);
  ponerRevision(tx, f, 'pronto_pago', r.venceEn, { nota: { por: 'pronto_pago', descuento: f.pronto_pago_vence, ...(r.alMomento ? { al_momento: true } : {}) } });
}

/**
 * «Cambiar un dia inhabil recalcula lo futuro» (H03.1): al cambiar la jornada o las reglas, las revisiones de
 * pronto pago que todavia no llegan y siguen donde AXIOM las puso se mueven a su nueva fecha. La que Francisco
 * reprogramo a mano, o la que ya esta avisando, no se toca.
 */
export function recalcularProntoPago(tx: Tx, c: Configuracion, ctx: Ctx): number {
  const calcular = (vence: string): string | null => {
    try { return instanteDeRevision(vence, c.reglas.diasProntoPago, c.jornada, ctx.zona); } catch { return null; }
  };
  // La revision es «de AXIOM» si el evento que la puso lleva su identificador (lo escribe ponerRevision con nota).
  const esDeAxiom = tx.db.prepare("SELECT 1 FROM evento WHERE ficha_id = ? AND tipo = 'revision' AND json_extract(despues, '$.revision_id') = ?");
  const fichas = tx.db.prepare(`SELECT f.* FROM ficha f WHERE f.espacio_id = ? AND f.pronto_pago_vence IS NOT NULL
    AND f.estado NOT IN ('completada', 'cancelada') ORDER BY f.numero`).all(tx.o.espacioId) as FilaFicha[];
  let movidas = 0;
  for (const f of fichas) {
    const r = activa(tx, f.id);
    if (!r || r.vence_en <= tx.o.ahora) continue;
    if (esDeAxiom.get(f.id, r.id) === undefined) continue;
    const nuevo = calcular(f.pronto_pago_vence!);
    if (nuevo === null || nuevo === r.vence_en) continue;
    const alMomento = nuevo <= tx.o.ahora;
    ponerRevision(tx, f, 'pronto_pago', alMomento ? tx.o.ahora : nuevo, { nota: { por: 'calendario', descuento: f.pronto_pago_vence, ...(alMomento ? { al_momento: true } : {}) } });
    movidas += 1;
  }
  return movidas;
}
