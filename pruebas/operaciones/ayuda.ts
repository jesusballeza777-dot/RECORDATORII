import type Database from 'better-sqlite3';
import { DateTime } from 'luxon';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { abrirBase, leerMigraciones } from '../../src/principal/datos/conexion';
import { ErrorOperacion } from '../../src/principal/datos/ejecutar';
import { crearDatos, type Datos } from '../../src/principal/datos/nucleo';

export const DIR_SQL = resolve(__dirname, '../../sql');
export const ZONA = 'America/Monterrey';

/** Reloj controlado (18.4). Empieza el lunes 4 de enero de 2027 a las 08:00 de Monterrey. */
export function crearReloj(inicio = '2027-01-04T08:00') {
  let actual = DateTime.fromISO(inicio, { zone: ZONA });
  return {
    leer: (): Date => actual.toJSDate(),
    /** Hora local de Monterrey, "2027-01-08T13:00" o con segundos. */
    poner(local: string): void { actual = DateTime.fromISO(local, { zone: ZONA }); },
    avanzar(d: { days?: number; hours?: number; minutes?: number; seconds?: number }): void { actual = actual.plus(d); },
  };
}

export interface BaseDePrueba {
  carpeta: string; ruta: string; db: Database.Database; datos: Datos;
  reloj: ReturnType<typeof crearReloj>;
  cerrar(): void;
}

/** Base nueva en una carpeta temporal, con todas las migraciones y reloj controlado. */
export function crearBaseDePrueba(o: { hasta?: number } = {}): BaseDePrueba {
  const carpeta = mkdtempSync(join(tmpdir(), 'axiom-prueba-'));
  const ruta = join(carpeta, 'axiom.db');
  const reloj = crearReloj();
  const { db } = abrirBase({ ruta, dirSql: DIR_SQL, dirCopias: join(carpeta, 'copias'), marca: 'prueba', hasta: o.hasta });
  const datos = crearDatos(db, reloj.leer);
  return {
    carpeta, ruta, db, datos, reloj,
    cerrar() { if (db.open) db.close(); rmSync(carpeta, { recursive: true, force: true }); },
  };
}

/** La version de base que este programa conoce: el numero de la ultima migracion de sql/. */
export const VERSION_DE_LA_BASE = leerMigraciones(DIR_SQL).at(-1)!.numero;

export const uuid = (): string => randomUUID();

/** Ejecuta fn y devuelve el codigo del error que lanzo ("" si no lanzo). */
export function codigoDe(fn: () => unknown): string {
  try { fn(); return ''; } catch (e) {
    if (e instanceof ErrorOperacion) return e.codigo;
    // Un error sin codigo llegaria a la pantalla como ERROR_INTERNO: aqui no se disfraza de codigo.
    return `SIN_CODIGO:${e instanceof Error ? e.message : String(e)}`;
  }
}

export const contar = (db: Database.Database, sql: string, ...p: unknown[]): number =>
  (db.prepare(sql).get(...p) as { n: number }).n;
