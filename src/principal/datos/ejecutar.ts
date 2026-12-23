// Codigo de referencia del apartado 21.9. Cambios respecto al PDF: los "any" se sustituyen
// por FilaFicha (CLAUDE.md pide codigo sin any) y el conflicto entrega la ficha ya convertida.
import type Database from 'better-sqlite3';
import { createHash, randomUUID } from 'node:crypto';
import { aFicha, type FilaFicha } from './filas';

export class ErrorOperacion extends Error {
  constructor(public codigo: string, public detalle?: unknown) { super(codigo); }
}
/** identidad: lo que hace que dos envios sean «la misma orden». Si falta, es la entrada completa. */
export interface Orden { operacionId: string; espacioId: string; nombre: string; entrada: unknown; ahora: string; identidad?: unknown }
export interface Tx { db: Database.Database; o: Orden; evento(e: {
  fichaId?: string; tipo: string; actor?: 'francisco' | 'reloj' | 'sistema';
  antes?: unknown; despues?: unknown; motivo?: string }): void }

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export const nuevoId = () => randomUUID();
export const huellaTexto = (t: string) =>
  sha(t.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase());

/** Unica puerta de escritura: idempotente, atomica y con historial. */
export function ejecutar<T>(db: Database.Database, o: Orden, fn: (tx: Tx) => T): T {
  const huella = sha(JSON.stringify([o.nombre, o.identidad ?? o.entrada]));
  return db.transaction((): T => {
    const previa = db.prepare('SELECT huella, resultado FROM operacion WHERE id = ? AND espacio_id = ?')
      .get(o.operacionId, o.espacioId) as { huella: string; resultado: string } | undefined;
    if (previa) {
      if (previa.huella !== huella) throw new ErrorOperacion('OPERACION_REUTILIZADA');
      return JSON.parse(previa.resultado) as T;                     // reintento: mismo resultado
    }
    const r = fn({ db, o, evento: (e) => {
      db.prepare(`INSERT INTO evento
        (espacio_id, operacion_id, ficha_id, tipo, actor, antes, despues, motivo, ocurrido_en)
        VALUES (?,?,?,?,?,?,?,?,?)`).run(o.espacioId, o.operacionId, e.fichaId ?? null, e.tipo,
        e.actor ?? 'francisco', JSON.stringify(e.antes ?? null), JSON.stringify(e.despues ?? null),
        e.motivo ?? null, o.ahora);
    } });
    db.prepare(`INSERT INTO operacion (id, espacio_id, nombre, huella, resultado, aplicada_en)
      VALUES (?,?,?,?,?,?)`)
      .run(o.operacionId, o.espacioId, o.nombre, huella, JSON.stringify(r ?? null), o.ahora);
    return r;
  }).immediate();
}

/** Lee la ficha dentro del espacio y comprueba la version que vio la pantalla. */
export function fichaVigente(tx: Tx, id: string, version: number): FilaFicha {
  const f = fichaDelEspacio(tx, id);
  if (f.version !== version) throw new ErrorOperacion('CONFLICTO_VERSION', { vigente: aFicha(f) });
  return f;
}

/** Cambia campos de la ficha, sube la version y deja evento. */
export function cambiarFicha(
  tx: Tx, f: FilaFicha, tipo: string, cambios: Partial<FilaFicha>, motivo?: string,
  /** Solo para el historial: los nombres de lo que se ligo (un identificador no le dice nada a quien lo lee). */
  nombres?: { antes?: Record<string, unknown>; despues?: Record<string, unknown> }): FilaFicha {
  const c = { ...cambios, version: f.version + 1, actualizada_en: tx.o.ahora };
  const ks = Object.keys(c);
  tx.db.prepare(`UPDATE ficha SET ${ks.map((k) => `${k} = @${k}`).join(', ')} WHERE id = @id`)
    .run({ ...c, id: f.id });
  const antes = Object.fromEntries(
    (Object.keys(cambios) as (keyof FilaFicha)[]).map((k) => [k, f[k]]));
  tx.evento({ fichaId: f.id, tipo, antes: { ...antes, ...nombres?.antes }, despues: { ...cambios, ...nombres?.despues }, motivo });
  return { ...f, ...c };
}

// --- Extensiones propias de AXIOM (no vienen en el apartado 21.9) ---

/** Lee la ficha dentro del espacio, sin comprobar version. Otra ficha de otro espacio no existe (T16). */
export function fichaDelEspacio(tx: Pick<Tx, 'db' | 'o'>, id: string): FilaFicha {
  const f = tx.db.prepare('SELECT * FROM ficha WHERE id = ? AND espacio_id = ?')
    .get(id, tx.o.espacioId) as FilaFicha | undefined;
  if (!f) throw new ErrorOperacion('NO_ENCONTRADA');
  return f;
}
