import type Database from 'better-sqlite3';
import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Momento, ResultadoCapturar } from '../../src/compartido/tipos';
import { abrirBase } from '../../src/principal/datos/conexion';
import { crearDatos } from '../../src/principal/datos/nucleo';
import { aplicarRestauracionPendiente, crearRespaldos, dejarRestauracionPendiente, type AlmacenDeFrase, type Respaldos } from '../../src/principal/respaldos/servicio';
import { llenar } from '../rendimiento/generador';
import { ErrorOperacion } from '../../src/principal/datos/ejecutar';
import { crearBaseDePrueba, DIR_SQL, uuid, VERSION_DE_LA_BASE, type BaseDePrueba } from './ayuda';

/**
 * H10.2 · Ensayo de recuperación en otra PC, sin ventana. La «otra PC» es otra carpeta de datos, con su propio almacén de
 * frase (vacío) y sin la carpeta de respaldos de la primera. El recorrido con pantalla es T245.
 */
const FRASE = 'caballo-verde-7-lunas';
const almacen = (inicial: string | null): AlmacenDeFrase & { ver(): string | null } => {
  let guardada = inicial;
  return { disponible: () => true, leer: () => guardada, guardar: (f) => { guardada = f; }, ver: () => guardada };
};
const servicio = (b: BaseDePrueba, db: Database.Database, carpeta: () => string | null, frase: AlmacenDeFrase): Respaldos => crearRespaldos({
  db, momento: () => crearDatos(db, b.reloj.leer).consultas.momento(undefined) as Momento, carpeta, frase,
  carpetaDeDatos: b.carpeta, versionConocida: VERSION_DE_LA_BASE,
});
const codigoDe = async (fn: () => Promise<unknown>): Promise<string> => {
  try { await fn(); return ''; } catch (e) { return e instanceof ErrorOperacion ? e.codigo : `otro: ${String(e)}`; }
};
const volcar = (db: Database.Database): Record<string, unknown[]> => {
  const tablas = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").pluck().all() as string[];
  return Object.fromEntries(tablas.map((t) => [t, db.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()]));
};

let carpetaDeA: string, memoria: string, carpetaDeB: string;
beforeEach(() => {
  carpetaDeA = mkdtempSync(join(tmpdir(), 'axiom-respaldos-a-'));
  memoria = mkdtempSync(join(tmpdir(), 'axiom-memoria-'));
  carpetaDeB = mkdtempSync(join(tmpdir(), 'axiom-respaldos-b-'));
});
afterEach(() => { for (const c of [carpetaDeA, memoria, carpetaDeB]) rmSync(c, { recursive: true, force: true }); });

/** Restaura `archivo` en la PC `b` (que arranca vacía) y devuelve su base ya reabierta. */
function restaurarEn(b: BaseDePrueba, archivo: string, marca: string): Database.Database {
  const enB = servicio(b, b.db, () => null, almacen(null));
  const r = enB.prepararRestauracion(archivo, FRASE);
  dejarRestauracionPendiente(b.carpeta, r);
  b.db.close();
  expect(aplicarRestauracionPendiente(b.carpeta, b.ruta)).toBe('aplicada');
  return abrirBase({ ruta: b.ruta, dirSql: DIR_SQL, dirCopias: join(b.carpeta, 'copias-antes-de-migrar'), marca }).db;
}

describe('H10.2 recuperación en otra PC', () => {
  it('T246 en la PC nueva: los datos son idénticos, la frase y la carpeta de antes no están, y con las suyas vuelve a respaldar sin tocar archivos ajenos', async () => {
    const a = crearBaseDePrueba(), b = crearBaseDePrueba();
    let dbB: Database.Database | null = null;
    try {
      llenar(a, { fichas: 60, eventos: 0 });
      const enA = servicio(a, a.db, () => carpetaDeA, almacen(FRASE));
      const respaldo = await enA.respaldar();
      expect(enA.estado()).toMatchObject({ carpeta: carpetaDeA, carpetaExiste: true, hayFrase: true });
      const original = volcar(a.db);
      a.db.close();
      // A la otra PC solo llega el archivo, por una memoria. La carpeta de respaldos de la primera ya no existe.
      copyFileSync(join(carpetaDeA, respaldo.archivo), join(memoria, respaldo.archivo));
      rmSync(carpetaDeA, { recursive: true, force: true });

      dbB = restaurarEn(b, join(memoria, respaldo.archivo), 'pc-nueva');
      // Todas las tablas, fila por fila. (La tabla de respaldos no trae el renglón de su propio respaldo: se anota después de hacerlo.)
      const restaurada = volcar(dbB);
      expect(Object.keys(restaurada)).toEqual(Object.keys(original));
      for (const tabla of Object.keys(original)) if (tabla !== 'respaldo') expect(restaurada[tabla], tabla).toEqual(original[tabla]);
      expect(restaurada.ficha).toHaveLength(60);
      expect(dbB.pragma('integrity_check', { simple: true })).toBe('ok');
      expect(dbB.pragma('foreign_key_check')).toEqual([]);

      // En esta PC: sin frase (Windows la guardaba en la otra) y con una carpeta configurada que aquí no existe.
      const fraseDeB = almacen(null);
      let carpetaElegida: string | null = carpetaDeA;                  // la que venía en la configuración
      const enB = servicio(b, dbB, () => carpetaElegida, fraseDeB);
      expect(enB.estado()).toMatchObject({ carpeta: carpetaDeA, carpetaExiste: false, hayFrase: false });
      expect(await enB.siToca()).toBeNull();                           // sin frase, el automático ni lo intenta
      expect(await codigoDe(() => enB.respaldar())).toBe('CARPETA_NO_DISPONIBLE');   // lo primero que falta: dónde guardar
      enB.guardarFrase(FRASE, FRASE);
      expect(await codigoDe(() => enB.respaldar())).toBe('CARPETA_NO_DISPONIBLE');
      expect(await enB.siToca()).toBeNull();                           // el automático lo intenta, falla y lo anota sin tronar
      expect(enB.estado().ultimaFalla?.codigo).toBe('CARPETA_NO_DISPONIBLE');
      expect(readdirSync(memoria)).toEqual([respaldo.archivo]);
      // Se elige la memoria, donde ya está el respaldo que vino de la otra PC.
      carpetaElegida = memoria;
      expect(enB.estado()).toMatchObject({ carpeta: memoria, carpetaExiste: true, hayFrase: true });
      a.reloj.avanzar({ days: 1 }); b.reloj.avanzar({ days: 1 });
      const nuevo = await enB.respaldar();
      expect(nuevo.archivo).not.toBe(respaldo.archivo);
      // El respaldo que vino de la otra PC sigue ahí: esta base no lo hizo y no lo borra.
      expect(readdirSync(memoria).sort()).toEqual([respaldo.archivo, nuevo.archivo].sort());
      expect(enB.estado()).toMatchObject({ atrasado: false, ultimo: { archivo: nuevo.archivo, carpeta: memoria } });
    } finally { dbB?.close(); a.cerrar(); b.cerrar(); }
  }, 60_000);

  it('T247 un respaldo hecho con la versión anterior de AXIOM se restaura en el programa nuevo: saca copia, migra y no pierde nada', async () => {
    // Caso real: el respaldo es de la semana pasada y en la PC nueva se instala el AXIOM más reciente.
    const a = crearBaseDePrueba({ hasta: VERSION_DE_LA_BASE - 1 }), b = crearBaseDePrueba();
    let dbB: Database.Database | null = null;
    try {
      llenar(a, { fichas: 40, eventos: 0 });
      expect(a.db.pragma('user_version', { simple: true })).toBe(VERSION_DE_LA_BASE - 1);
      const enA = crearRespaldos({
        db: a.db, momento: () => a.datos.consultas.momento(undefined) as Momento, carpeta: () => carpetaDeA, frase: almacen(FRASE),
        carpetaDeDatos: a.carpeta, versionConocida: VERSION_DE_LA_BASE - 1,
      });
      const respaldo = await enA.respaldar();
      const original = volcar(a.db);
      a.db.close();

      dbB = restaurarEn(b, join(carpetaDeA, respaldo.archivo), 'version-anterior');
      expect(dbB.pragma('user_version', { simple: true })).toBe(VERSION_DE_LA_BASE);
      // Antes de migrar la base restaurada se guardó una copia de ella, como en cualquier migración.
      expect(readdirSync(join(b.carpeta, 'copias-antes-de-migrar'))).toEqual([`axiom-antes-de-migrar-v${VERSION_DE_LA_BASE - 1}-version-anterior.db`]);
      const restaurada = volcar(dbB);
      for (const tabla of Object.keys(original)) if (tabla !== 'respaldo') expect(restaurada[tabla], tabla).toEqual(original[tabla]);
      expect(dbB.pragma('integrity_check', { simple: true })).toBe('ok');
      expect(dbB.pragma('foreign_key_check')).toEqual([]);
      // Y se sigue trabajando con la numeración en su lugar.
      const datos = crearDatos(dbB, b.reloj.leer);
      expect((datos.ordenar('capturar', uuid(), { texto: 'Primer pendiente en la PC nueva', origen: 'manual' }) as ResultadoCapturar).numero).toBe(41);
      expect(existsSync(join(b.carpeta, 'copias-antes-de-restaurar'))).toBe(true);
    } finally { dbB?.close(); a.cerrar(); b.cerrar(); }
  }, 60_000);
});
