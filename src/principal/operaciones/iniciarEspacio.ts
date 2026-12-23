import type Database from 'better-sqlite3';
import { ejecutar, nuevoId } from '../datos/ejecutar';

export const ZONA_INICIAL = 'America/Monterrey';

/**
 * AXIOM es de un solo usuario: al abrir una base nueva se crea su unico espacio.
 * No es una de las 41 operaciones del apartado 14, pero usa ejecutar() como todas.
 */
export function iniciarEspacio(db: Database.Database, ahora: string): { espacioId: string; zona: string } {
  const existente = db.prepare('SELECT id, zona FROM espacio ORDER BY creado_en LIMIT 1')
    .get() as { id: string; zona: string } | undefined;
  if (existente) return { espacioId: existente.id, zona: existente.zona };
  const espacioId = nuevoId();
  ejecutar(db, { operacionId: nuevoId(), espacioId, nombre: 'iniciarEspacio', entrada: null, ahora }, (tx) => {
    tx.db.prepare('INSERT INTO espacio (id, nombre, zona, creado_en) VALUES (?,?,?,?)')
      .run(espacioId, 'Principal', ZONA_INICIAL, ahora);
    tx.evento({ tipo: 'espacio_creado', actor: 'sistema', despues: { zona: ZONA_INICIAL } });
    return null;
  });
  return { espacioId, zona: ZONA_INICIAL };
}
