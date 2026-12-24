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

// H04.1 · Migración de F04 (la 008; en la especificación, «migración 004»): objetivo, hito, proyecto, decisión e informe.
// Aceptación (16.7): respaldo previo; datos anteriores intactos. Datos ficticios (18.3).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const volcar = (db: Database.Database, tabla: string) => db.prepare(`SELECT * FROM ${tabla} ORDER BY rowid`).all() as Record<string, unknown>[];
const tablasDe = (db: Database.Database) => db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").pluck().all() as string[];
const NUEVAS = ['decision', 'hito', 'informe', 'lectura_objetivo', 'objetivo', 'proyecto', 'vinculo_plan'];
const POSTERIORES = ['registro_tiempo', 'valoracion', 'escenario', 'cierre_anual'];
const AHORA = '2027-01-04T14:00:00Z';
/** El mensaje del candado que detuvo la escritura ("" si la base la aceptó). */
const candado = (fn: () => unknown): string => { try { fn(); return ''; } catch (e) { return e instanceof Error ? e.message : String(e); } };

describe('H04.1 migración 008 sobre una base con datos de F03', () => {
  it('T48 guarda antes una copia verificada, no cambia ningún dato anterior y las tablas de F04 nacen vacías', async () => {
    const f03 = crearBaseDePrueba({ hasta: 7 });
    try {
      const puente: PuenteDeSemilla = {
        ordenar: (nombre, entrada) => f03.datos.ordenar(nombre as never, uuid(), entrada as never) as never,
        consultar: (nombre, entrada) => (f03.datos.consultas as unknown as Record<string, (e: unknown) => unknown>)[nombre]!(entrada) as never,
      };
      await sembrar(puente);                                             // 6 proveedores, 20 fichas, juntas, solicitudes, bloqueos...
      f03.reloj.poner('2027-04-05T09:00');
      await sembrarCredito(puente);                                      // enero a marzo: 42.0 % de avance
      const creditoAntes = f03.datos.consultas.credito({ anio: 2027 }) as CreditoDelAnio;
      const anteriores = tablasDe(f03.db);
      expect(anteriores).not.toEqual(expect.arrayContaining(['objetivo']));
      const antes = anteriores.map((t) => volcar(f03.db, t));
      expect(antes[anteriores.indexOf('ficha')]).toHaveLength(20);
      expect(antes[anteriores.indexOf('evento')]!.length).toBeGreaterThan(60);
      expect(f03.db.pragma('user_version', { simple: true })).toBe(7);
      f03.db.close();

      const abierta = abrirBase({ ruta: f03.ruta, dirSql: DIR_SQL, dirCopias: join(f03.carpeta, 'copias'), marca: 'antes-de-f04' });
      try {
        expect(abierta.db.pragma('user_version', { simple: true })).toBe(VERSION_DE_LA_BASE);
        expect(VERSION_DE_LA_BASE).toBeGreaterThanOrEqual(8);
        // Respaldo previo: existe, está sano y es la base de antes (versión 7, sin las tablas nuevas).
        expect(abierta.copiaPrevia).toBe(join(f03.carpeta, 'copias', 'axiom-antes-de-migrar-v7-antes-de-f04.db'));
        expect(existsSync(abierta.copiaPrevia!)).toBe(true);
        expect(() => revisarBase(abierta.copiaPrevia!)).not.toThrow();
        const copia = new Database(abierta.copiaPrevia!, { readonly: true });
        try {
          expect(copia.pragma('user_version', { simple: true })).toBe(7);
          expect(tablasDe(copia)).toEqual(anteriores);
          expect(volcar(copia, 'ficha')).toEqual(antes[anteriores.indexOf('ficha')]);
        } finally { copia.close(); }
        // Datos anteriores intactos: las mismas tablas, con las mismas columnas y los mismos valores, fila por fila.
        // La base se abre hasta la migración más nueva: lo que llegó después de F04 (el tiempo y la valoración de F05) no se compara aquí.
        expect(tablasDe(abierta.db).filter((t) => !POSTERIORES.includes(t))).toEqual([...anteriores, ...NUEVAS].sort());
        expect(anteriores.map((t) => volcar(abierta.db, t))).toEqual(antes);
        // Las tablas de F04 nacen vacías.
        for (const t of NUEVAS) expect(abierta.db.prepare(`SELECT COUNT(*) FROM ${t}`).pluck().get()).toBe(0);
        expect(abierta.db.pragma('foreign_key_check')).toEqual([]);
        expect(abierta.db.pragma('integrity_check', { simple: true })).toBe('ok');
        // Y el programa sigue trabajando: el crédito se lee igual y se puede capturar.
        const datos = crearDatos(abierta.db, f03.reloj.leer);
        expect(datos.consultas.credito({ anio: 2027 })).toEqual(creditoAntes);
        expect((datos.ordenar('capturar', uuid(), { texto: 'Después de migrar a F04', origen: 'manual' }) as ResultadoCapturar).numero).toBe(21);
      } finally { abierta.db.close(); }
    } finally { f03.cerrar(); }
  });

  it('T49 candados de la base: nada de F04 se borra, las versiones suben de una en una y lo que es registro no cambia', () => {
    const db = b.db;
    const espacio = db.prepare('SELECT id FROM espacio').pluck().get() as string;
    const ficha = (b.datos.ordenar('capturar', uuid(), { texto: 'Pedir requisitos de crédito', origen: 'manual' }) as ResultadoCapturar).fichaId;
    const objetivo = (id: string, extra: Record<string, unknown> = {}) => {
      const f = { id, espacio_id: espacio, nombre: `Objetivo ${id}`, nombre_norm: `objetivo ${id}`, indicador: 'Contratos firmados', unidad: 'cantidad', fuente: 'manual',
        base: 0, meta: 12, anio: null, corte: '2027-12-31', creado_en: AHORA, actualizado_en: AHORA, ...extra };
      const ks = Object.keys(f);
      return db.prepare(`INSERT INTO objetivo (${ks.join(', ')}) VALUES (${ks.map((k) => `@${k}`).join(', ')})`).run(f);
    };
    objetivo('o1');

    // Objetivo: versión de una en una, fuente y unidad fijas, no se borra, nombre sin repetir, reglas por fuente.
    expect(candado(() => db.prepare("UPDATE objetivo SET nombre = 'Otro' WHERE id = 'o1'").run())).toBe('VERSION_INVALIDA');
    expect(candado(() => db.prepare("UPDATE objetivo SET nombre = 'Otro', version = 3 WHERE id = 'o1'").run())).toBe('VERSION_INVALIDA');
    expect(candado(() => db.prepare("UPDATE objetivo SET nombre = 'Otro', version = 2 WHERE id = 'o1'").run())).toBe('');
    expect(candado(() => db.prepare("UPDATE objetivo SET unidad = 'dinero', version = 3 WHERE id = 'o1'").run())).toBe('OBJETIVO_FIJO');
    expect(candado(() => db.prepare("UPDATE objetivo SET fuente = 'hitos', version = 3 WHERE id = 'o1'").run())).not.toBe('');
    expect(candado(() => db.prepare("DELETE FROM objetivo WHERE id = 'o1'").run())).toBe('OBJETIVO_NO_SE_BORRA');
    expect(candado(() => objetivo('o2', { nombre_norm: 'objetivo o1' }))).toMatch(/UNIQUE/);
    expect(candado(() => objetivo('o3', { meta: 0 }))).toMatch(/CHECK/);                                   // meta igual a la base
    expect(candado(() => objetivo('o4', { fuente: 'manual', meta: null }))).toMatch(/CHECK/);
    expect(candado(() => objetivo('o5', { fuente: 'credito', unidad: 'porcentaje', meta: 7000, anio: 2027 }))).toMatch(/CHECK/);   // la meta de crédito vive en Crédito
    expect(candado(() => objetivo('o6', { fuente: 'credito', unidad: 'porcentaje', meta: null, anio: 2027 }))).toBe('');
    expect(candado(() => objetivo('o7', { fuente: 'credito', unidad: 'porcentaje', meta: null, anio: 2027 }))).toMatch(/UNIQUE/); // uno por año
    expect(candado(() => objetivo('o8', { fuente: 'hitos', unidad: 'porcentaje', base: 0, meta: 9000 }))).toMatch(/CHECK/);
    expect(candado(() => objetivo('o9', { fuente: 'hitos', unidad: 'porcentaje', base: 0, meta: 10000 }))).toBe('');
    expect(candado(() => objetivo('o10', { corte: '31/12/2027' }))).toMatch(/CHECK/);

    // Lecturas: se agregan; no se cambian ni se borran.
    db.prepare("INSERT INTO lectura_objetivo (objetivo_id, numero, fecha, valor, registrada_en) VALUES ('o1', 1, '2027-01-04', 2, ?)").run(AHORA);
    expect(candado(() => db.prepare("UPDATE lectura_objetivo SET valor = 9 WHERE objetivo_id = 'o1'").run())).toBe('LECTURA_INMUTABLE');
    expect(candado(() => db.prepare("DELETE FROM lectura_objetivo WHERE objetivo_id = 'o1'").run())).toBe('LECTURA_INMUTABLE');
    expect(candado(() => db.prepare("INSERT INTO lectura_objetivo (objetivo_id, numero, fecha, valor, registrada_en) VALUES ('o1', 2, '2027-01-04', -1, ?)").run(AHORA))).toMatch(/CHECK/);

    // Hito: peso de 1 a 10000, un aceptado no se quita, uno quitado no regresa, no se borra ni cambia de objetivo.
    const hito = (id: string, peso: number) => db.prepare("INSERT INTO hito (id, objetivo_id, nombre, peso_pb, orden, creado_en) VALUES (?, 'o9', ?, ?, 1, ?)").run(id, `Hito ${id}`, peso, AHORA);
    hito('h1', 2000); hito('h2', 8000);
    expect(candado(() => hito('h3', 0))).toMatch(/CHECK/);
    expect(candado(() => hito('h3', 10001))).toMatch(/CHECK/);
    db.prepare("UPDATE hito SET aceptado_en = ? WHERE id = 'h1'").run(AHORA);
    expect(candado(() => db.prepare("UPDATE hito SET quitado_en = ? WHERE id = 'h1'").run(AHORA))).toMatch(/CHECK/);
    expect(candado(() => db.prepare("UPDATE hito SET objetivo_id = 'o1' WHERE id = 'h1'").run())).toBe('HITO_FIJO');
    db.prepare("UPDATE hito SET quitado_en = ? WHERE id = 'h2'").run(AHORA);
    expect(candado(() => db.prepare("UPDATE hito SET quitado_en = NULL WHERE id = 'h2'").run())).toBe('HITO_FIJO');
    expect(candado(() => db.prepare("DELETE FROM hito WHERE id = 'h2'").run())).toBe('HITO_NO_SE_BORRA');

    // Proyecto: versión, fechas en orden, pausa y cancelación con motivo, cierre con su hora, no se borra.
    const proyecto = (id: string, extra: Record<string, unknown> = {}) => {
      const f = { id, espacio_id: espacio, nombre: `Proyecto ${id}`, nombre_norm: `proyecto ${id}`, creado_en: AHORA, actualizado_en: AHORA, ...extra };
      const ks = Object.keys(f);
      return db.prepare(`INSERT INTO proyecto (${ks.join(', ')}) VALUES (${ks.map((k) => `@${k}`).join(', ')})`).run(f);
    };
    proyecto('p1', { inicio: '2027-01-04', fin: '2027-03-31', objetivo_id: 'o6' });
    expect(candado(() => proyecto('p2', { inicio: '2027-03-01', fin: '2027-02-01' }))).toMatch(/CHECK/);
    expect(candado(() => proyecto('p3', { nombre_norm: 'proyecto p1' }))).toMatch(/UNIQUE/);
    expect(candado(() => db.prepare("UPDATE proyecto SET situacion = 'en_pausa', version = 2 WHERE id = 'p1'").run())).toMatch(/CHECK/);
    expect(candado(() => db.prepare("UPDATE proyecto SET situacion = 'cancelado', motivo = 'Ya no aplica', version = 2 WHERE id = 'p1'").run())).toMatch(/CHECK/);   // sin hora de cierre
    expect(candado(() => db.prepare("UPDATE proyecto SET situacion = 'terminado', cerrado_en = ? WHERE id = 'p1'").run(AHORA))).toBe('VERSION_INVALIDA');
    expect(candado(() => db.prepare("UPDATE proyecto SET situacion = 'terminado', cerrado_en = ?, version = 2 WHERE id = 'p1'").run(AHORA))).toBe('');
    expect(candado(() => proyecto('p4', { nombre_norm: 'proyecto p1' }))).toBe('');                        // el nombre de uno terminado queda libre
    expect(candado(() => db.prepare("DELETE FROM proyecto WHERE id = 'p1'").run())).toBe('PROYECTO_NO_SE_BORRA');

    // Vínculo: exactamente un destino, sin repetir mientras esté vigente, solo cambia para quitarse y una vez.
    const vinculo = (id: string, destino: Record<string, string>) => {
      const f = { id, espacio_id: espacio, ficha_id: ficha, creado_en: AHORA, ...destino };
      const ks = Object.keys(f);
      return db.prepare(`INSERT INTO vinculo_plan (${ks.join(', ')}) VALUES (${ks.map((k) => `@${k}`).join(', ')})`).run(f);
    };
    vinculo('v1', { proyecto_id: 'p4' }); vinculo('v2', { hito_id: 'h1' }); vinculo('v3', { objetivo_id: 'o9' });
    expect(candado(() => vinculo('v4', {}))).toMatch(/CHECK/);
    expect(candado(() => vinculo('v4', { proyecto_id: 'p4', hito_id: 'h1' }))).toMatch(/CHECK/);
    expect(candado(() => vinculo('v4', { proyecto_id: 'p4' }))).toMatch(/UNIQUE/);
    expect(candado(() => db.prepare("UPDATE vinculo_plan SET proyecto_id = 'p1' WHERE id = 'v1'").run())).toBe('VINCULO_FIJO');
    expect(candado(() => db.prepare("UPDATE vinculo_plan SET quitado_en = ? WHERE id = 'v1'").run(AHORA))).toBe('');
    expect(candado(() => db.prepare("UPDATE vinculo_plan SET quitado_en = NULL WHERE id = 'v1'").run())).toBe('VINCULO_FIJO');
    expect(candado(() => vinculo('v5', { proyecto_id: 'p4' }))).toBe('');                                  // quitado: se puede volver a ligar
    expect(candado(() => db.prepare("DELETE FROM vinculo_plan WHERE id = 'v1'").run())).toBe('VINCULO_NO_SE_BORRA');
    expect(candado(() => vinculo('v6', { proyecto_id: 'no-existe' }))).toMatch(/FOREIGN KEY/);

    // Decisión: número sin repetir, evaluación completa o nada, evaluada ya no cambia, no se borra.
    const decision = (id: string, numero: number) => db.prepare(`INSERT INTO decision (id, espacio_id, numero, problema, decision, razon, tomada_el, evaluar_el, creada_en, actualizada_en)
      VALUES (?, ?, ?, 'Dos proveedores de llantas', 'Probar tres meses con Llantas Muestra', 'Da 30 días de crédito', '2027-01-04', '2027-04-05', ?, ?)`).run(id, espacio, numero, AHORA, AHORA);
    decision('d1', 1);
    expect(candado(() => decision('d2', 1))).toMatch(/UNIQUE/);
    expect(candado(() => db.prepare("UPDATE decision SET razon = 'Otra', version = 3 WHERE id = 'd1'").run())).toBe('VERSION_INVALIDA');
    expect(candado(() => db.prepare("UPDATE decision SET evaluada_en = ?, version = 2 WHERE id = 'd1'").run(AHORA))).toMatch(/CHECK/);
    expect(candado(() => db.prepare("UPDATE decision SET evaluada_en = ?, valoracion = 'quizas', aprendizaje = 'x', version = 2 WHERE id = 'd1'").run(AHORA))).toMatch(/CHECK/);
    expect(candado(() => db.prepare("UPDATE decision SET evaluada_en = ?, valoracion = 'funciono', aprendizaje = 'Conviene pedir crédito desde el inicio', version = 2 WHERE id = 'd1'").run(AHORA))).toBe('');
    expect(candado(() => db.prepare("UPDATE decision SET razon = 'Otra', version = 3 WHERE id = 'd1'").run())).toBe('DECISION_EVALUADA');
    expect(candado(() => db.prepare("DELETE FROM decision WHERE id = 'd1'").run())).toBe('DECISION_NO_SE_BORRA');

    // Informe: su periodo corresponde a su tipo, el contenido es JSON, una versión no se repite, no se cambia ni se borra.
    const informe = (id: string, tipo: string, periodo: string, version: number, contenido = '{}') => db.prepare(
      "INSERT INTO informe (id, espacio_id, tipo, periodo, version, corte, origen, contenido, creado_en) VALUES (?, ?, ?, ?, ?, ?, 'generado', ?, ?)").run(id, espacio, tipo, periodo, version, AHORA, contenido, AHORA);
    informe('i1', 'semanal', '2027-01-04', 1);
    expect(candado(() => informe('i2', 'semanal', '2027-01-04', 1))).toMatch(/UNIQUE/);
    expect(candado(() => informe('i2', 'semanal', '2027-01', 1))).toMatch(/CHECK/);
    expect(candado(() => informe('i2', 'mensual', '2027-01', 1))).toBe('');
    expect(candado(() => informe('i3', 'anual', '2027', 1))).toBe('');
    expect(candado(() => informe('i4', 'semanal', '2027-01-11', 1, 'no es json'))).toMatch(/CHECK/);
    expect(candado(() => db.prepare("UPDATE informe SET contenido = '{\"a\":1}' WHERE id = 'i1'").run())).toBe('INFORME_INMUTABLE');
    expect(candado(() => db.prepare("DELETE FROM informe WHERE id = 'i1'").run())).toBe('INFORME_INMUTABLE');

    expect(db.pragma('foreign_key_check')).toEqual([]);
    expect(db.pragma('integrity_check', { simple: true })).toBe('ok');
  });

  it('T50 una base que se quedó en F03 sigue abriendo y trabajando sin las tablas de F04', () => {
    const vieja = crearBaseDePrueba({ hasta: 7 });
    try {
      expect(tablasDe(vieja.db)).not.toEqual(expect.arrayContaining(['objetivo']));
      const r = vieja.datos.ordenar('capturar', uuid(), { texto: 'Sigo trabajando', origen: 'manual' }) as ResultadoCapturar;
      expect(r.numero).toBe(1);
      expect((vieja.datos.consultas.credito({ anio: 2027 }) as CreditoDelAnio).disponible).toBe(true);
    } finally { vieja.cerrar(); }
  });
});
