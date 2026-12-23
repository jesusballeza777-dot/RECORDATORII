import type { Entrada } from '../../compartido/esquemas';
import type { MotivoDeRevision } from '../../compartido/tipos';
import { ErrorOperacion, fichaDelEspacio, type Tx } from '../datos/ejecutar';
import { cancelar } from './cancelar';
import type { Ctx } from './comun';
import { completar } from './completar';
import { fijarLimite } from './fijarLimite';
import { aInstante, avisoActivo, ponerRevision } from './revisiones';

/**
 * atenderAviso (14.2, R03): el aviso se marca atendido junto con la accion que lo resuelve.
 * Ver, abrir o cerrar el aviso no lo atiende. Lo resuelven: reprogramar con motivo,
 * cambiar el limite con motivo, o cerrar la ficha.
 */
interface FilaRevision { motivo: MotivoDeRevision; solicitud_id: string | null; contacto: string | null }
const leerRevision = (tx: Tx, id: string): FilaRevision | undefined =>
  tx.db.prepare(`SELECT r.motivo, r.solicitud_id, c.nombre AS contacto FROM revision r
    LEFT JOIN solicitud s ON s.id = r.solicitud_id LEFT JOIN contacto c ON c.id = s.contacto_id WHERE r.id = ?`).get(id) as FilaRevision | undefined;

export function atenderAviso(tx: Tx, e: Entrada<'atenderAviso'>, ctx: Ctx): { avisoId: string; fichaId: string } {
  const a = avisoActivo(tx, e.avisoId);
  const f = fichaDelEspacio(tx, a.ficha_id);
  const r = e.resolucion;
  const base = { fichaId: f.id, version: f.version };
  if (r.tipo === 'reprogramar') {
    if (a.motivo !== 'revision_exigible') throw new ErrorOperacion('ENTRADA_INVALIDA');
    const motivo = r.motivo?.trim() || null;
    if (!motivo) throw new ErrorOperacion('FALTA_MOTIVO', { faltantes: ['FALTA_MOTIVO'] });
    const venceEn = aInstante(r.cuando, ctx.zona);
    if (venceEn <= tx.o.ahora) throw new ErrorOperacion('FECHA_PASADA');
    // La revision de una solicitud conserva a su persona: se sigue esperando a la misma (R14).
    const revision = leerRevision(tx, a.clave.slice(4));
    ponerRevision(tx, f, revision?.motivo ?? 'manual', venceEn, {
      razon: motivo, resuelve: 'atendida', solicitudId: revision?.solicitud_id ?? null, contacto: revision?.contacto ?? null,
    });
  } else if (r.tipo === 'cambiarLimite') {
    if (a.motivo !== 'limite_vencido') throw new ErrorOperacion('ENTRADA_INVALIDA');
    fijarLimite(tx, { ...base, limite: r.limite, motivo: r.motivo }, ctx);
  } else if (r.tipo === 'completar') {
    completar(tx, { ...base, resultado: r.resultado, evidencia: r.evidencia }, ctx);
  } else {
    cancelar(tx, { ...base, motivo: r.motivo });
  }
  // La accion anterior pudo dejarlo invalidado; el que se atendio de verdad queda como atendido.
  tx.db.prepare("UPDATE aviso SET estado = 'atendido', resuelto_en = ? WHERE id = ?").run(tx.o.ahora, a.id);
  tx.evento({ fichaId: f.id, tipo: 'aviso_atendido', despues: { motivo: a.motivo, resolucion: r.tipo } });
  return { avisoId: a.id, fichaId: f.id };
}
