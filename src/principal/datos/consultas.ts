import type Database from 'better-sqlite3';
import type { DetalleFicha, EventoHistorial } from '../../compartido/tipos';
import { ErrorOperacion } from './ejecutar';
import { aFicha, type FilaFicha } from './filas';

// Lecturas. Todas reciben el espacio: una ficha de otro espacio no existe (T16).

export interface Lector { db: Database.Database; espacioId: string; zona: string }

export function leerFicha(l: Lector, fichaId: string): FilaFicha {
  const f = l.db.prepare('SELECT * FROM ficha WHERE id = ? AND espacio_id = ?')
    .get(fichaId, l.espacioId) as FilaFicha | undefined;
  if (!f) throw new ErrorOperacion('NO_ENCONTRADA');
  return f;
}

interface FilaEvento {
  id: number; tipo: string; actor: EventoHistorial['actor'];
  antes: string | null; despues: string | null; motivo: string | null; ocurrido_en: string;
}
const json = (t: string | null): unknown => (t === null ? null : JSON.parse(t) as unknown);

export function leerHistorial(l: Lector, fichaId: string): EventoHistorial[] {
  leerFicha(l, fichaId);
  const filas = l.db.prepare(`SELECT id, tipo, actor, antes, despues, motivo, ocurrido_en
    FROM evento WHERE espacio_id = ? AND ficha_id = ? ORDER BY id DESC`).all(l.espacioId, fichaId) as FilaEvento[];
  return filas.map((e) => ({
    id: e.id, tipo: e.tipo, actor: e.actor, antes: json(e.antes), despues: json(e.despues),
    motivo: e.motivo, ocurridoEn: e.ocurrido_en,
  }));
}

export const consultarFicha = (l: Lector, fichaId: string): DetalleFicha =>
  ({ ficha: aFicha(leerFicha(l, fichaId)), historial: leerHistorial(l, fichaId) });
