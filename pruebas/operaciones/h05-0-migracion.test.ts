import Database from 'better-sqlite3';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CreditoDelAnio, ResultadoCapturar } from '../../src/compartido/tipos';
import { abrirBase } from '../../src/principal/datos/conexion';
import { revisarBase } from '../../src/principal/datos/respaldo';
import { crearDatos } from '../../src/principal/datos/nucleo';
import { sembrar, sembrarCredito, type PuenteDeSemilla } from '../semilla';
import { crearBaseDePrueba, DIR_SQL, uuid, VERSION_DE_LA_BASE, type BaseDePrueba } from './ayuda';

// F05 · Migración 009 (en la especificación, «migración 005»): registro de tiempo y valoración.
// La instrucción 20.7 pide respaldo antes de migrar; los datos anteriores no cambian. Datos ficticios (18.3).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const volcar = (db: Database.Database, tabla: string) => db.prepare(`SELECT * FROM ${tabla} ORDER BY rowid`).all() as Record<string, unknown>[];
const tablasDe = (db: Database.Database) => db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").pluck().all() as string[];
const NUEVAS = ['registro_tiempo', 'valoracion'];
const AHORA = '2027-01-04T14:00:00Z';
/** El mensaje del candado que detuvo la escritura ("" si la base la aceptó). */
const candado = (fn: () => unknown): string => { try { fn(); return ''; } catch (e) { return e instanceof Error ? e.message : String(e); } };

describe('F05 migración 009 sobre una base con datos de F04', () => {
  it('T107 guarda antes una copia verificada, no cambia ningún dato anterior y las tablas de F05 nacen vacías', async () => {
    const f04 = crearBaseDePrueba({ hasta: 8 });
    try {
      const puente: PuenteDeSemilla = {
        ordenar: (nombre, entrada) => f04.datos.ordenar(nombre as never, uuid(), entrada as never) as never,
        consultar: (nombre, entrada) => (f04.datos.consultas as unknown as Record<string, (e: unknown) => unknown>)[nombre]!(entrada) as never,
      };
      await sembrar(puente);                                             // 6 proveedores, 20 fichas, juntas, solicitudes, bloqueos...
      f04.reloj.poner('2027-04-05T09:00');
      await sembrarCredito(puente);                                      // enero a marzo
      // Algo de F04: un objetivo con hitos, un proyecto, una decisión y un resumen semanal.
      const objetivo = f04.datos.ordenar('crearObjetivo', uuid(), { nombre: 'Proveedores con contrato', indicador: 'Avance por hitos', unidad: 'porcentaje', fuente: 'hitos', corte: '2027-12-31' }) as { objetivoId: string };
      f04.datos.ordenar('guardarHitos', uuid(), { objetivoId: objetivo.objetivoId, version: 1, hitos: [{ nombre: 'Diagnóstico', pesoPb: 4000 }, { nombre: 'Firma', pesoPb: 6000 }] });
      f04.datos.ordenar('crearProyecto', uuid(), { nombre: 'Crédito con Llantas Ejemplo', objetivoId: objetivo.objetivoId });
      f04.datos.ordenar('registrarDecision', uuid(), { problema: 'Dos proveedores piden anticipo.', decision: 'Negociar primero con el de mayor volumen', razon: 'Libera más efectivo.', evaluarEl: '2027-05-03' });
      f04.datos.ordenar('generarResumen', uuid(), {});
      const creditoAntes = f04.datos.consultas.credito({ anio: 2027 }) as CreditoDelAnio;
      const anteriores = tablasDe(f04.db);
      expect(anteriores).toEqual(expect.arrayContaining(['objetivo', 'informe']));
      expect(anteriores).not.toEqual(expect.arrayContaining(['registro_tiempo']));
      const antes = anteriores.map((t) => volcar(f04.db, t));
      expect(antes[anteriores.indexOf('ficha')]).toHaveLength(21);       // las 20 de la semilla y el recordatorio de la decisión
      expect(antes[anteriores.indexOf('hito')]).toHaveLength(2);
      expect(antes[anteriores.indexOf('informe')]).toHaveLength(1);
      expect(f04.db.pragma('user_version', { simple: true })).toBe(8);
      f04.db.close();

      const abierta = abrirBase({ ruta: f04.ruta, dirSql: DIR_SQL, dirCopias: join(f04.carpeta, 'copias'), marca: 'antes-de-f05' });
      try {
        expect(abierta.db.pragma('user_version', { simple: true })).toBe(VERSION_DE_LA_BASE);
        expect(VERSION_DE_LA_BASE).toBeGreaterThanOrEqual(9);
        // Respaldo previo: existe, está sano y es la base de antes (versión 8, sin las tablas nuevas).
        expect(abierta.copiaPrevia).toBe(join(f04.carpeta, 'copias', 'axiom-antes-de-migrar-v8-antes-de-f05.db'));
        expect(existsSync(abierta.copiaPrevia!)).toBe(true);
        expect(() => revisarBase(abierta.copiaPrevia!)).not.toThrow();
        const copia = new Database(abierta.copiaPrevia!, { readonly: true });
        try {
          expect(copia.pragma('user_version', { simple: true })).toBe(8);
          expect(tablasDe(copia)).toEqual(anteriores);
          expect(volcar(copia, 'evento')).toEqual(antes[anteriores.indexOf('evento')]);
        } finally { copia.close(); }
        // Datos anteriores intactos: las mismas tablas, con las mismas columnas y los mismos valores, fila por fila.
        expect(tablasDe(abierta.db).filter((t) => anteriores.includes(t))).toEqual(anteriores);
        expect(tablasDe(abierta.db)).toEqual(expect.arrayContaining(NUEVAS));
        // (Las migraciones 010 y 011, de F06, agregaron después dos columnas opcionales a `objetivo`: nacen vacías y aquí no se comparan.)
        const sinLoPosterior = (filas: Record<string, unknown>[]) => filas.map(({ curva, inicio, ...resto }) => { expect(curva ?? null).toBeNull(); expect(inicio ?? null).toBeNull(); return resto; });
        anteriores.forEach((t, i) => expect(t === 'objetivo' ? sinLoPosterior(volcar(abierta.db, t)) : volcar(abierta.db, t), t).toEqual(antes[i]));
        // Las tablas de F05 nacen vacías.
        for (const t of NUEVAS) expect(abierta.db.prepare(`SELECT COUNT(*) FROM ${t}`).pluck().get()).toBe(0);
        expect(abierta.db.pragma('foreign_key_check')).toEqual([]);
        expect(abierta.db.pragma('integrity_check', { simple: true })).toBe('ok');
        // Y el programa sigue trabajando: el crédito se lee igual y se puede capturar.
        const datos = crearDatos(abierta.db, f04.reloj.leer);
        expect(datos.consultas.credito({ anio: 2027 })).toEqual(creditoAntes);
        expect((datos.ordenar('capturar', uuid(), { texto: 'Después de migrar a F05', origen: 'manual' }) as ResultadoCapturar).numero).toBe(22);
      } finally { abierta.db.close(); }
    } finally { f04.cerrar(); }
  });

  it('T108 candados de la base: el tiempo no se borra, un tramo anulado no revive, solo un reloj corre a la vez y los valores van de 0 a 5', () => {
    const db = b.db;
    const espacio = db.prepare('SELECT id FROM espacio').pluck().get() as string;
    const ficha = (b.datos.ordenar('capturar', uuid(), { texto: 'Pedir requisitos de crédito', origen: 'manual' }) as ResultadoCapturar).fichaId;
    const tramo = (id: string, extra: Record<string, unknown> = {}) => {
      const f = { id, espacio_id: espacio, fecha: '2027-01-04', inicio: '2027-01-04T15:00:00Z', fin: '2027-01-04T16:00:00Z', categoria: 'trabajo', ficha_id: null, origen: 'reloj',
        creado_en: AHORA, actualizado_en: AHORA, ...extra };
      const ks = Object.keys(f);
      return db.prepare(`INSERT INTO registro_tiempo (${ks.join(', ')}) VALUES (${ks.map((k) => `@${k}`).join(', ')})`).run(f);
    };
    tramo('t1', { ficha_id: ficha });
    // El fin va después del inicio; la categoría y el día tienen forma fija.
    expect(candado(() => tramo('t2', { fin: '2027-01-04T15:00:00Z' }))).toMatch(/CHECK/);
    expect(candado(() => tramo('t2', { fin: '2027-01-04T14:00:00Z' }))).toMatch(/CHECK/);
    expect(candado(() => tramo('t2', { categoria: 'descanso' }))).toMatch(/CHECK/);
    expect(candado(() => tramo('t2', { fecha: '04/01/2027' }))).toMatch(/CHECK/);
    expect(candado(() => tramo('t2', { origen: 'importado' }))).toMatch(/CHECK/);
    expect(candado(() => tramo('t2', { ficha_id: 'no-existe' }))).toMatch(/FOREIGN KEY/);
    // Un solo reloj corriendo a la vez.
    expect(candado(() => tramo('t3', { fin: null }))).toBe('');
    expect(candado(() => tramo('t4', { fin: null }))).toMatch(/UNIQUE/);
    // Versión de una en una; el espacio, el origen y la hora de creación no cambian; no se borra.
    expect(candado(() => db.prepare("UPDATE registro_tiempo SET categoria = 'reunion' WHERE id = 't1'").run())).toBe('VERSION_INVALIDA');
    expect(candado(() => db.prepare("UPDATE registro_tiempo SET categoria = 'reunion', version = 3 WHERE id = 't1'").run())).toBe('VERSION_INVALIDA');
    expect(candado(() => db.prepare("UPDATE registro_tiempo SET categoria = 'reunion', version = 2 WHERE id = 't1'").run())).toBe('');
    expect(candado(() => db.prepare("UPDATE registro_tiempo SET origen = 'a_mano', version = 3 WHERE id = 't1'").run())).toBe('TIEMPO_FIJO');
    expect(candado(() => db.prepare("UPDATE registro_tiempo SET creado_en = '2027-01-01T00:00:00Z', version = 3 WHERE id = 't1'").run())).toBe('TIEMPO_FIJO');
    expect(candado(() => db.prepare("DELETE FROM registro_tiempo WHERE id = 't1'").run())).toBe('TIEMPO_NO_SE_BORRA');
    // Anular pide motivo y un tramo ya detenido; lo anulado ya no cambia.
    expect(candado(() => db.prepare("UPDATE registro_tiempo SET anulado_en = ?, version = 3 WHERE id = 't1'").run(AHORA))).toMatch(/CHECK/);
    expect(candado(() => db.prepare("UPDATE registro_tiempo SET anulado_en = ?, motivo_anulado = '  ', version = 3 WHERE id = 't1'").run(AHORA))).toMatch(/CHECK/);
    expect(candado(() => db.prepare("UPDATE registro_tiempo SET anulado_en = ?, motivo_anulado = 'Lo inicié por error', version = 2 WHERE id = 't3'").run(AHORA))).toMatch(/CHECK/);   // sigue corriendo
    expect(candado(() => db.prepare("UPDATE registro_tiempo SET anulado_en = ?, motivo_anulado = 'Lo inicié por error', version = 3 WHERE id = 't1'").run(AHORA))).toBe('');
    expect(candado(() => db.prepare("UPDATE registro_tiempo SET anulado_en = NULL, motivo_anulado = NULL, version = 4 WHERE id = 't1'").run())).toBe('TIEMPO_ANULADO');
    expect(candado(() => db.prepare("UPDATE registro_tiempo SET categoria = 'otro', version = 4 WHERE id = 't1'").run())).toBe('TIEMPO_ANULADO');
    // Con el que corría detenido, puede correr otro.
    expect(candado(() => db.prepare("UPDATE registro_tiempo SET fin = '2027-01-04T17:00:00Z', version = 2 WHERE id = 't3'").run())).toBe('');
    expect(candado(() => tramo('t4', { fin: null }))).toBe('');

    // Valoración: una por ficha, valores de 0 a 5 o vacíos, versión de una en una, no se borra.
    const valorar = (fichaId: string, extra: Record<string, unknown> = {}) => {
      const f = { ficha_id: fichaId, impacto: 5, urgencia: 4, economico: 3, riesgo: 5, libera: 4, directivo: 5, valorada_en: AHORA, ...extra };
      const ks = Object.keys(f);
      return db.prepare(`INSERT INTO valoracion (${ks.join(', ')}) VALUES (${ks.map((k) => `@${k}`).join(', ')})`).run(f);
    };
    const otra = (b.datos.ordenar('capturar', uuid(), { texto: 'Revisar lista de precios', origen: 'manual' }) as ResultadoCapturar).fichaId;
    expect(candado(() => valorar(ficha))).toBe('');
    expect(candado(() => valorar(ficha))).toMatch(/UNIQUE|PRIMARY/);
    expect(candado(() => valorar(otra, { impacto: 6 }))).toMatch(/CHECK/);
    expect(candado(() => valorar(otra, { riesgo: -1 }))).toMatch(/CHECK/);
    expect(candado(() => valorar('no-existe'))).toMatch(/FOREIGN KEY/);
    expect(candado(() => valorar(otra, { impacto: null, directivo: null }))).toBe('');                    // a medias: «sin calificar»
    expect(candado(() => db.prepare('UPDATE valoracion SET impacto = 2 WHERE ficha_id = ?').run(ficha))).toBe('VERSION_INVALIDA');
    expect(candado(() => db.prepare('UPDATE valoracion SET impacto = 2, version = 2 WHERE ficha_id = ?').run(ficha))).toBe('');
    expect(candado(() => db.prepare('UPDATE valoracion SET ficha_id = ?, version = 3 WHERE ficha_id = ?').run('x', ficha))).not.toBe('');
    expect(candado(() => db.prepare('DELETE FROM valoracion WHERE ficha_id = ?').run(ficha))).toBe('VALORACION_NO_SE_BORRA');
    expect(db.pragma('foreign_key_check')).toEqual([]);
  });
});
