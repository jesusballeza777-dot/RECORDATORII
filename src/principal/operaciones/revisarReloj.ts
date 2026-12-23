import { estaAtrasado } from '../../dominio/avisos';
import { nuevoId, type Tx } from '../datos/ejecutar';
import { hechosSinAviso } from '../datos/vigilancia';
import type { Ctx } from './comun';
import { cerrarPromesa } from './registrarGestion';

/**
 * revisarReloj (14.2): lo llama el programador, actor "reloj". Guarda un aviso por cada hecho
 * exigible que aun no lo tiene. La clave unica impide duplicados aunque se llame dos veces (10.2).
 * Lo atrasado lleva su marca y conserva la hora original (R18). Mostrarlo en Windows es un paso posterior.
 */
export function revisarReloj(tx: Tx, _e: unknown, ctx: Ctx): { creados: number; fichas: string[] } {
  const { ahora, espacioId } = tx.o;
  const insertar = tx.db.prepare(`INSERT OR IGNORE INTO aviso
    (id, ficha_id, motivo, clave, programado_en, mostrar_desde, atrasado) VALUES (?,?,?,?,?,?,?)`);
  const fichas = new Set<string>();
  let creados = 0;
  for (const h of hechosSinAviso({ db: tx.db, espacioId, zona: ctx.zona }, ahora)) {
    const atrasado = estaAtrasado(h.instante, ahora);
    if (insertar.run(nuevoId(), h.fichaId, h.motivo, h.clave, h.programadoEn, ahora, atrasado ? 1 : 0).changes === 0) continue;
    // R05: la promesa que paso su hora sin entrega queda incumplida, una sola vez.
    if (h.motivo === 'promesa_incumplida') {
      const p = tx.db.prepare(`SELECT p.id, p.version, p.vence_en, c.nombre AS contacto FROM promesa p JOIN solicitud s ON s.id = p.solicitud_id
        JOIN contacto c ON c.id = s.contacto_id WHERE p.id = ? AND p.resultado = 'vigente'`).get(h.clave.slice(4)) as
        { id: string; version: number; vence_en: string; contacto: string } | undefined;
      if (p) cerrarPromesa(tx, h.fichaId, p, p.contacto, 'reloj');
    }
    tx.evento({
      fichaId: h.fichaId, tipo: 'aviso', actor: 'reloj',
      despues: { motivo: h.motivo, programado_en: h.programadoEn, atrasado: atrasado ? 1 : 0 },
    });
    fichas.add(h.fichaId);
    creados++;
  }
  return { creados, fichas: [...fichas] };
}
