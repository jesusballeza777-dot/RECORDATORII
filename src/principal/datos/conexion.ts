import Database from 'better-sqlite3';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { textoPlano } from '../../dominio/texto';
import { ErrorOperacion } from './ejecutar';
import { revisarBase } from './respaldo';

// Reglas de conexion y migracion (apartado 13.3).

export interface Migracion { numero: number; archivo: string; sql: string }

/** Lee sql/NNN_nombre.sql en orden. Una migracion publicada no se edita: se agrega otra. */
export function leerMigraciones(dirSql: string): Migracion[] {
  return readdirSync(dirSql)
    .filter((a) => /^\d{3}_.+\.sql$/.test(a))
    .sort()
    .map((archivo) => ({
      numero: Number(archivo.slice(0, 3)), archivo, sql: readFileSync(join(dirSql, archivo), 'utf8'),
    }));
}

/**
 * Funciones de la conexion (no del archivo): plano(texto) quita mayusculas y acentos para buscar.
 * Solo se usa en consultas; ninguna tabla, indice o disparador depende de ella.
 */
function prepararConexion(db: Database.Database): Database.Database {
  db.function('plano', { deterministic: true }, (t: unknown) => (typeof t === 'string' ? textoPlano(t) : t));
  return db;
}

export interface OpcionesBase {
  ruta: string;
  dirSql: string;
  /** Carpeta de las copias previas a migrar. Va junto a la base, nunca en la nube. */
  dirCopias: string;
  /** Texto para el nombre de la copia, por ejemplo "2027-01-08-1755". */
  marca: string;
  /** Solo para pruebas: aplicar migraciones hasta este numero. */
  hasta?: number;
}

export interface BaseAbierta { db: Database.Database; version: number; copiaPrevia: string | null }

/**
 * Abre la unica conexion del programa.
 * - Base de un programa mas nuevo: no se abre (BASE_MAS_NUEVA).
 * - Base danada: no se abre para escribir ni se migra (BASE_DANADA).
 * - Antes de migrar una base con datos se crea y verifica una copia.
 * - Cada migracion va en una transaccion junto con su user_version: si falla, no queda nada.
 */
export function abrirBase(o: OpcionesBase): BaseAbierta {
  const migraciones = leerMigraciones(o.dirSql).filter((m) => o.hasta === undefined || m.numero <= o.hasta);
  const conocida = migraciones.at(-1)?.numero ?? 0;
  const db = prepararConexion(new Database(o.ruta));
  try {
    db.pragma('foreign_keys = ON');
    db.pragma('journal_mode = WAL');
    db.pragma('synchronous = FULL');
    db.pragma('busy_timeout = 5000');

    const actual = db.pragma('user_version', { simple: true }) as number;
    if (actual > conocida) throw new ErrorOperacion('BASE_MAS_NUEVA', { actual, conocida });
    if (db.pragma('quick_check', { simple: true }) !== 'ok') throw new ErrorOperacion('BASE_DANADA');

    const pendientes = migraciones.filter((m) => m.numero > actual);
    let copiaPrevia: string | null = null;
    if (pendientes.length > 0 && actual > 0) {
      mkdirSync(o.dirCopias, { recursive: true });
      copiaPrevia = join(o.dirCopias, `axiom-antes-de-migrar-v${actual}-${o.marca}.db`);
      if (existsSync(copiaPrevia)) throw new ErrorOperacion('COPIA_PREVIA_YA_EXISTE');
      db.prepare('VACUUM INTO ?').run(copiaPrevia);
      revisarBase(copiaPrevia);                       // sin copia verificada no se migra
    }
    for (const m of pendientes) {
      db.transaction(() => {
        db.exec(m.sql);
        db.pragma(`user_version = ${m.numero}`);
      }).immediate();
    }
    return { db, version: conocida, copiaPrevia };
  } catch (e) {
    db.close();
    throw e;
  }
}

/** Base danada (17.4): se abre solo para leer y no se migra. */
export function abrirSoloLectura(ruta: string): Database.Database {
  return prepararConexion(new Database(ruta, { readonly: true, fileMustExist: true }));
}
