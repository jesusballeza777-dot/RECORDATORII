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

// F06 · Migración 010 (en la especificación, «migración 006»): escenarios, curva planeada y cierre de año.
// La instrucción 20.8 pide respaldo antes de migrar; los datos anteriores no cambian. Datos ficticios (18.3).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const volcar = (db: Database.Database, tabla: string) => db.prepare(`SELECT * FROM ${tabla} ORDER BY rowid`).all() as Record<string, unknown>[];
const tablasDe = (db: Database.Database) => db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").pluck().all() as string[];
const NUEVAS = ['cierre_anual', 'escenario'];
const AHORA = '2027-01-04T14:00:00Z';
/** El mensaje del candado que detuvo la escritura ("" si la base la aceptó). */
const candado = (fn: () => unknown): string => { try { fn(); return ''; } catch (e) { return e instanceof Error ? e.message : String(e); } };

describe('F06 migración 010 sobre una base con datos de F05', () => {
  it('T153 guarda antes una copia verificada, no cambia ningún dato anterior, las tablas de F06 nacen vacías y los objetivos quedan sin curva', async () => {
    const f05 = crearBaseDePrueba({ hasta: 9 });
    try {
      const puente: PuenteDeSemilla = {
        ordenar: (nombre, entrada) => f05.datos.ordenar(nombre as never, uuid(), entrada as never) as never,
        consultar: (nombre, entrada) => (f05.datos.consultas as unknown as Record<string, (e: unknown) => unknown>)[nombre]!(entrada) as never,
      };
      await sembrar(puente);
      f05.reloj.poner('2027-04-05T09:00');
      await sembrarCredito(puente);
      // Algo de F04 y de F05: un objetivo con hitos, un resumen semanal, un tramo de tiempo y una calificación.
      const objetivo = f05.datos.ordenar('crearObjetivo', uuid(), { nombre: 'Proveedores con contrato', indicador: 'Avance por hitos', unidad: 'porcentaje', fuente: 'hitos', corte: '2027-12-31' }) as { objetivoId: string };
      f05.datos.ordenar('guardarHitos', uuid(), { objetivoId: objetivo.objetivoId, version: 1, hitos: [{ nombre: 'Diagnóstico', pesoPb: 4000 }, { nombre: 'Firma', pesoPb: 6000 }] });
      f05.datos.ordenar('generarResumen', uuid(), {});
      f05.datos.ordenar('anotarTiempo', uuid(), { dia: '2027-04-02', desde: '09:00', hasta: '10:30', categoria: 'trabajo' });
      f05.datos.ordenar('guardarConfiguracion', uuid(), { clave: 'puntaje', valor: { activo: true } });
      const abiertaF = f05.db.prepare("SELECT id FROM ficha WHERE estado NOT IN ('completada', 'cancelada') LIMIT 1").pluck().get() as string;
      f05.datos.ordenar('valorarFicha', uuid(), { fichaId: abiertaF, version: 0, valores: { impacto: 5, urgencia: 4, economico: 3, riesgo: 5, libera: 4, directivo: 5 } });
      const creditoAntes = f05.datos.consultas.credito({ anio: 2027 }) as CreditoDelAnio;
      const anteriores = tablasDe(f05.db);
      expect(anteriores).toEqual(expect.arrayContaining(['objetivo', 'informe', 'registro_tiempo', 'valoracion']));
      expect(anteriores).not.toEqual(expect.arrayContaining(['escenario']));
      const antes = anteriores.map((t) => volcar(f05.db, t));
      expect(antes[anteriores.indexOf('registro_tiempo')]).toHaveLength(1);
      expect(antes[anteriores.indexOf('valoracion')]).toHaveLength(1);
      expect(antes[anteriores.indexOf('objetivo')]).toHaveLength(1);
      const fichas = antes[anteriores.indexOf('ficha')]!.length;
      expect(f05.db.pragma('user_version', { simple: true })).toBe(9);
      f05.db.close();

      const abierta = abrirBase({ ruta: f05.ruta, dirSql: DIR_SQL, dirCopias: join(f05.carpeta, 'copias'), marca: 'antes-de-f06' });
      try {
        expect(abierta.db.pragma('user_version', { simple: true })).toBe(VERSION_DE_LA_BASE);
        expect(VERSION_DE_LA_BASE).toBeGreaterThanOrEqual(10);
        // Respaldo previo: existe, está sano y es la base de antes (versión 9, sin las tablas nuevas).
        expect(abierta.copiaPrevia).toBe(join(f05.carpeta, 'copias', 'axiom-antes-de-migrar-v9-antes-de-f06.db'));
        expect(existsSync(abierta.copiaPrevia!)).toBe(true);
        expect(() => revisarBase(abierta.copiaPrevia!)).not.toThrow();
        const copia = new Database(abierta.copiaPrevia!, { readonly: true });
        try {
          expect(copia.pragma('user_version', { simple: true })).toBe(9);
          expect(tablasDe(copia)).toEqual(anteriores);
          expect(volcar(copia, 'evento')).toEqual(antes[anteriores.indexOf('evento')]);
        } finally { copia.close(); }
        // Datos anteriores intactos, fila por fila. La única diferencia: `objetivo` tiene dos columnas más, vacías (la curva, de la 010, y el inicio, de la 011).
        expect(tablasDe(abierta.db)).toEqual([...anteriores, ...NUEVAS].sort());
        anteriores.forEach((t, i) => {
          const ahora = volcar(abierta.db, t);
          if (t !== 'objetivo') { expect(ahora, t).toEqual(antes[i]); return; }
          expect(ahora.map((f) => [f.curva, f.inicio])).toEqual([[null, null]]);
          expect(ahora.map(({ curva: _curva, inicio: _inicio, ...resto }) => resto)).toEqual(antes[i]);
        });
        for (const t of NUEVAS) expect(abierta.db.prepare(`SELECT COUNT(*) FROM ${t}`).pluck().get()).toBe(0);
        expect(abierta.db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'ix_aviso_ficha'").pluck().get()).toBe('ix_aviso_ficha');
        expect(abierta.db.pragma('foreign_key_check')).toEqual([]);
        expect(abierta.db.pragma('integrity_check', { simple: true })).toBe('ok');
        // Y el programa sigue trabajando: el crédito se lee igual y se puede capturar.
        const datos = crearDatos(abierta.db, f05.reloj.leer);
        expect(datos.consultas.credito({ anio: 2027 })).toEqual(creditoAntes);
        expect((datos.ordenar('capturar', uuid(), { texto: 'Después de migrar a F06', origen: 'manual' }) as ResultadoCapturar).numero).toBe(fichas + 1);
      } finally { abierta.db.close(); }
    } finally { f05.cerrar(); }
  });

  it('T154 candados de la base: un escenario no se borra ni cambia de objetivo, la curva es una lista válida y un año cerrado no se toca', () => {
    const db = b.db;
    const espacio = db.prepare('SELECT id FROM espacio').pluck().get() as string;
    const objetivo = (b.datos.ordenar('crearObjetivo', uuid(), { nombre: 'Visitas a proveedores', indicador: 'Visitas hechas', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 120, corte: '2027-12-31' }) as { objetivoId: string }).objetivoId;
    const otro = (b.datos.ordenar('crearObjetivo', uuid(), { nombre: 'Otro objetivo', indicador: 'Cosas', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 10, corte: '2027-12-31' }) as { objetivoId: string }).objetivoId;
    const escenario = (id: string, extra: Record<string, unknown> = {}) => {
      const f = { id, espacio_id: espacio, objetivo_id: objetivo, nombre: 'Si acelero', supuestos: '{"meta":120}', resultado: '{"proyectado":96}', base_usada: '{"logrado":32}', corte: AHORA, creado_en: AHORA, actualizado_en: AHORA, ...extra };
      const ks = Object.keys(f);
      return db.prepare(`INSERT INTO escenario (${ks.join(', ')}) VALUES (${ks.map((k) => `@${k}`).join(', ')})`).run(f);
    };
    expect(candado(() => escenario('e1'))).toBe('');
    expect(candado(() => escenario('e2', { nombre: '   ' }))).toMatch(/CHECK/);
    expect(candado(() => escenario('e2', { supuestos: 'no es json' }))).toMatch(/CHECK/);
    expect(candado(() => escenario('e2', { resultado: '{' }))).toMatch(/CHECK/);
    expect(candado(() => escenario('e2', { base_usada: '' }))).toMatch(/CHECK/);
    expect(candado(() => escenario('e2', { objetivo_id: 'no-existe' }))).toMatch(/FOREIGN KEY/);
    // Versión de una en una; no cambia de objetivo ni de espacio; no se borra: se archiva.
    expect(candado(() => db.prepare("UPDATE escenario SET nombre = 'Otro' WHERE id = 'e1'").run())).toBe('VERSION_INVALIDA');
    expect(candado(() => db.prepare("UPDATE escenario SET nombre = 'Otro', version = 2 WHERE id = 'e1'").run())).toBe('');
    expect(candado(() => db.prepare("UPDATE escenario SET objetivo_id = ?, version = 3 WHERE id = 'e1'").run(otro))).toBe('ESCENARIO_FIJO');
    expect(candado(() => db.prepare("UPDATE escenario SET creado_en = '2027-01-01T00:00:00Z', version = 3 WHERE id = 'e1'").run())).toBe('ESCENARIO_FIJO');
    expect(candado(() => db.prepare("DELETE FROM escenario WHERE id = 'e1'").run())).toBe('ESCENARIO_NO_SE_BORRA');
    expect(candado(() => db.prepare("UPDATE escenario SET archivado_en = ?, version = 3 WHERE id = 'e1'").run(AHORA))).toBe('');

    // La curva de un objetivo: vacía o una lista en JSON.
    const v = () => db.prepare('SELECT version FROM objetivo WHERE id = ?').pluck().get(objetivo) as number;
    expect(candado(() => db.prepare('UPDATE objetivo SET curva = ?, version = ? WHERE id = ?').run('no es json', v() + 1, objetivo))).toMatch(/CHECK/);
    expect(candado(() => db.prepare('UPDATE objetivo SET curva = ?, version = ? WHERE id = ?').run('[5000,5000]', v() + 1, objetivo))).toBe('');
    expect(candado(() => db.prepare('UPDATE objetivo SET curva = NULL, version = ? WHERE id = ?').run(v() + 1, objetivo))).toBe('');

    // Cierre de año: uno por año, con su informe, y ya no se cambia ni se borra.
    db.prepare(`INSERT INTO informe (id, espacio_id, tipo, periodo, version, corte, origen, contenido, creado_en) VALUES ('i1', ?, 'anual', '2027', 1, ?, 'generado', '{}', ?)`).run(espacio, AHORA, AHORA);
    const cerrar = (anio: number, informe = 'i1') => db.prepare('INSERT INTO cierre_anual (espacio_id, anio, cerrado_en, informe_id) VALUES (?, ?, ?, ?)').run(espacio, anio, AHORA, informe);
    expect(candado(() => cerrar(2027))).toBe('');
    expect(candado(() => cerrar(2027))).toMatch(/UNIQUE|PRIMARY/);
    expect(candado(() => cerrar(1999))).toMatch(/CHECK/);
    expect(candado(() => cerrar(2028, 'no-existe'))).toMatch(/FOREIGN KEY/);
    expect(candado(() => db.prepare("UPDATE cierre_anual SET cerrado_en = '2028-01-01T00:00:00Z' WHERE anio = 2027").run())).toBe('CIERRE_ANUAL_INMUTABLE');
    expect(candado(() => db.prepare('DELETE FROM cierre_anual WHERE anio = 2027').run())).toBe('CIERRE_ANUAL_INMUTABLE');
    expect(db.pragma('foreign_key_check')).toEqual([]);
  });
});
