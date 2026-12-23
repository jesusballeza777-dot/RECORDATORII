import Database from 'better-sqlite3';

/**
 * H01.1: comprueba que better-sqlite3 abre dentro de Electron.
 * Usa una base en memoria: no crea archivos ni tablas (la migracion 001 llega en H01.4).
 */
export function versionDeSqlite(): string {
  const db = new Database(':memory:');
  try {
    const fila = db.prepare('SELECT sqlite_version() AS version').get() as { version: string };
    return fila.version;
  } finally {
    db.close();
  }
}
