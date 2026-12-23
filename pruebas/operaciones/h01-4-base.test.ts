import Database from 'better-sqlite3';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DetalleFicha, ResultadoCapturar, ResultadoFicha } from '../../src/compartido/tipos';
import { abrirBase } from '../../src/principal/datos/conexion';
import { ErrorOperacion } from '../../src/principal/datos/ejecutar';
import { crearDatos } from '../../src/principal/datos/nucleo';
import { revisarBase } from '../../src/principal/datos/respaldo';
import { codigoDe, contar, crearBaseDePrueba, crearReloj, DIR_SQL, uuid, type BaseDePrueba, VERSION_DE_LA_BASE } from './ayuda';

let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const capturar = (texto = 'Pedir carta a Carlos', id = uuid()) =>
  b.datos.ordenar('capturar', id, { texto, origen: 'whatsapp' }) as ResultadoCapturar;

describe('H01.4 conexion y migracion (13.3)', () => {
  it('abre con llaves foraneas, WAL, synchronous FULL y espera de 5 s', () => {
    expect(b.db.pragma('foreign_keys', { simple: true })).toBe(1);
    expect(b.db.pragma('journal_mode', { simple: true })).toBe('wal');
    expect(b.db.pragma('synchronous', { simple: true })).toBe(2);
    expect(b.db.pragma('busy_timeout', { simple: true })).toBe(5000);
    expect(b.db.pragma('user_version', { simple: true })).toBe(VERSION_DE_LA_BASE);
  });

  it('una base nueva queda con un solo espacio en la zona de Monterrey', () => {
    expect(b.db.prepare('SELECT nombre, zona FROM espacio').all()).toEqual([{ nombre: 'Principal', zona: 'America/Monterrey' }]);
    expect(b.datos.zona).toBe('America/Monterrey');
  });

  it('no abre una base de un programa mas nuevo y no la toca', () => {
    capturar();
    b.db.pragma('user_version = 99');
    b.db.close();
    const abrir = () => abrirBase({ ruta: b.ruta, dirSql: DIR_SQL, dirCopias: join(b.carpeta, 'copias'), marca: 'x' });
    expect(codigoDe(abrir)).toBe('BASE_MAS_NUEVA');
    const x = new Database(b.ruta, { readonly: true });
    expect(x.pragma('user_version', { simple: true })).toBe(99);
    expect(contar(x, 'SELECT COUNT(*) n FROM ficha')).toBe(1);
    x.close();
  });

  it('los datos persisten al cerrar y volver a abrir, sin duplicar el espacio', () => {
    const r = capturar();
    b.db.close();
    const { db } = abrirBase({ ruta: b.ruta, dirSql: DIR_SQL, dirCopias: join(b.carpeta, 'copias'), marca: 'x' });
    const datos = crearDatos(db, crearReloj().leer);
    expect(datos.espacioId).toBe(b.datos.espacioId);
    expect((datos.consultas.ficha({ fichaId: r.fichaId }) as DetalleFicha).ficha.textoOriginal).toBe('Pedir carta a Carlos');
    expect(contar(db, 'SELECT COUNT(*) n FROM espacio')).toBe(1);
    db.close();
  });

  describe('con una migracion nueva', () => {
    let dirSql: string;
    beforeEach(() => {
      dirSql = mkdtempSync(join(tmpdir(), 'axiom-sql-'));
      for (const a of readdirSync(DIR_SQL)) if (a.startsWith('001_')) copyFileSync(join(DIR_SQL, a), join(dirSql, a));
    });
    afterEach(() => { rmSync(dirSql, { recursive: true, force: true }); });

    it('antes de migrar crea una copia verificada con los datos', () => {
      const r = capturar();
      b.db.close();
      writeFileSync(join(dirSql, '900_prueba.sql'), 'CREATE TABLE prueba_migracion (id TEXT PRIMARY KEY) STRICT;');
      const abierta = abrirBase({ ruta: b.ruta, dirSql, dirCopias: join(b.carpeta, 'copias'), marca: '2027-01-04-0800' });
      expect(abierta.copiaPrevia).toBe(join(b.carpeta, 'copias', `axiom-antes-de-migrar-v${VERSION_DE_LA_BASE}-2027-01-04-0800.db`));
      expect(existsSync(abierta.copiaPrevia!)).toBe(true);
      revisarBase(abierta.copiaPrevia!);
      const copia = new Database(abierta.copiaPrevia!, { readonly: true });
      expect(copia.pragma('user_version', { simple: true })).toBe(VERSION_DE_LA_BASE);
      expect(contar(copia, 'SELECT COUNT(*) n FROM ficha WHERE id = ?', r.fichaId)).toBe(1);
      copia.close();
      expect(abierta.db.pragma('user_version', { simple: true })).toBe(900);
      abierta.db.close();
    });

    it('una migracion que falla se deshace completa y la base sigue en su version', () => {
      capturar();
      b.db.close();
      writeFileSync(join(dirSql, '900_rota.sql'),
        'CREATE TABLE a_medias (id TEXT PRIMARY KEY) STRICT; INSERT INTO tabla_que_no_existe VALUES (1);');
      const abrir = () => abrirBase({ ruta: b.ruta, dirSql, dirCopias: join(b.carpeta, 'copias'), marca: 'x' });
      expect(abrir).toThrow(/no such table/);
      const x = new Database(b.ruta, { readonly: true });
      expect(x.pragma('user_version', { simple: true })).toBe(VERSION_DE_LA_BASE);
      expect(contar(x, "SELECT COUNT(*) n FROM sqlite_master WHERE name = 'a_medias'")).toBe(0);
      expect(contar(x, 'SELECT COUNT(*) n FROM ficha')).toBe(1);
      x.close();
    });

    it('una base nueva no necesita copia previa', () => {
      const carpeta = mkdtempSync(join(tmpdir(), 'axiom-nueva-'));
      mkdirSync(join(carpeta, 'copias'));
      const abierta = abrirBase({ ruta: join(carpeta, 'axiom.db'), dirSql, dirCopias: join(carpeta, 'copias'), marca: 'x' });
      expect(abierta.copiaPrevia).toBeNull();
      expect(readdirSync(join(carpeta, 'copias'))).toEqual([]);
      abierta.db.close();
      rmSync(carpeta, { recursive: true, force: true });
    });
  });
});

describe('H01.4 escritura unica', () => {
  it('T01 guardar dos veces con el mismo identificador crea una sola ficha', () => {
    const id = uuid();
    const primero = capturar('Pedir carta a Carlos', id);
    const segundo = capturar('Pedir carta a Carlos', id);
    expect(segundo).toEqual(primero);
    expect(contar(b.db, 'SELECT COUNT(*) n FROM ficha')).toBe(1);
    expect(contar(b.db, 'SELECT COUNT(*) n FROM evento WHERE ficha_id = ?', primero.fichaId)).toBe(1);
    expect(contar(b.db, 'SELECT COUNT(*) n FROM operacion WHERE id = ?', id)).toBe(1);
    expect(primero).toMatchObject({ numero: 1, version: 1, repetidas: [] });
  });

  it('T01 el mismo identificador con otros datos se rechaza: OPERACION_REUTILIZADA', () => {
    const id = uuid();
    capturar('Pedir carta a Carlos', id);
    expect(codigoDe(() => capturar('Otro texto distinto', id))).toBe('OPERACION_REUTILIZADA');
    expect(contar(b.db, 'SELECT COUNT(*) n FROM ficha')).toBe(1);
  });

  it('cada ficha recibe el numero siguiente y nace en Bandeja', () => {
    capturar('uno'); capturar('dos');
    const tres = capturar('tres');
    expect(tres.numero).toBe(3);
    expect((b.datos.consultas.ficha({ fichaId: tres.fichaId }) as DetalleFicha).ficha)
      .toMatchObject({ estado: 'bandeja', origen: 'whatsapp', version: 1, creadaEn: '2027-01-04T14:00:00Z' });
  });

  it('T14 guardar desde una pantalla con version vieja: CONFLICTO_VERSION con la ficha vigente', () => {
    const f = capturar();
    const v2 = b.datos.ordenar('editarFicha', uuid(), { fichaId: f.fichaId, version: 1, campos: { titulo: 'Carta de credito' } }) as ResultadoFicha;
    expect(v2.version).toBe(2);
    let error: unknown;
    try { b.datos.ordenar('editarFicha', uuid(), { fichaId: f.fichaId, version: 1, campos: { titulo: 'Otro titulo' } }); }
    catch (e) { error = e; }
    expect(error).toBeInstanceOf(ErrorOperacion);
    expect((error as ErrorOperacion).codigo).toBe('CONFLICTO_VERSION');
    expect((error as ErrorOperacion).detalle).toMatchObject({ vigente: { version: 2, titulo: 'Carta de credito' } });
    const d = b.datos.consultas.ficha({ fichaId: f.fichaId }) as DetalleFicha;
    expect(d.ficha.titulo).toBe('Carta de credito');
    expect(d.historial.map((e) => e.tipo)).toEqual(['editada', 'capturada']);
    expect(d.historial[0]).toMatchObject({ antes: { titulo: null }, despues: { titulo: 'Carta de credito' }, actor: 'francisco' });
  });

  it('T16 una ficha del espacio 1 no existe para el espacio 2: NO_ENCONTRADA, sin datos', () => {
    const f = capturar();
    // Preparacion de la prueba: un segundo espacio en la misma base.
    b.db.prepare("INSERT INTO espacio (id, nombre, creado_en) VALUES ('espacio-2', 'Otro', '2027-01-04T14:00:00Z')").run();
    const ajena = crearDatos(b.db, b.reloj.leer, 'espacio-2');
    let error: unknown;
    try { ajena.consultas.ficha({ fichaId: f.fichaId }); } catch (e) { error = e; }
    expect((error as ErrorOperacion).codigo).toBe('NO_ENCONTRADA');
    expect((error as ErrorOperacion).detalle).toBeUndefined();
    expect(codigoDe(() => ajena.ordenar('editarFicha', uuid(), { fichaId: f.fichaId, version: 1, campos: { titulo: 'x' } })))
      .toBe('NO_ENCONTRADA');
    expect((b.datos.consultas.ficha({ fichaId: f.fichaId }) as DetalleFicha).ficha.version).toBe(1);
  });

  it('un guardado que falla a la mitad no deja nada escrito', () => {
    const antes = contar(b.db, 'SELECT COUNT(*) n FROM operacion');
    // El candado de la base rechaza un origen desconocido aunque el programa tuviera un error.
    const mala = () => b.db.transaction(() => {
      b.db.prepare(`INSERT INTO ficha (id, espacio_id, numero, texto_original, huella_texto, origen, creada_en, actualizada_en)
        VALUES ('f-x', ?, 99, 'texto', 'h', 'telegrama', 'a', 'a')`).run(b.datos.espacioId);
    })();
    expect(mala).toThrow(/CHECK constraint failed/);
    expect(codigoDe(() => b.datos.ordenar('capturar', uuid(), { texto: '   ', origen: 'whatsapp' }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => b.datos.ordenar('capturar', uuid(), { texto: 'x'.repeat(10_001), origen: 'whatsapp' }))).toBe('ENTRADA_INVALIDA');
    expect(contar(b.db, 'SELECT COUNT(*) n FROM ficha')).toBe(0);
    expect(contar(b.db, 'SELECT COUNT(*) n FROM operacion')).toBe(antes);
  });

  it('acepta un texto de 10,000 caracteres exactos', () => {
    expect(capturar('x'.repeat(10_000)).numero).toBe(1);
  });

  it('editarFicha rechaza un dia que no existe: FECHA_INVALIDA', () => {
    const f = capturar();
    expect(codigoDe(() => b.datos.ordenar('editarFicha', uuid(), { fichaId: f.fichaId, version: 1, campos: { planFecha: '2027-02-30' } })))
      .toBe('FECHA_INVALIDA');
  });
});

describe('H01.4 candados de la base (13.2)', () => {
  it('el historial no se edita ni se borra', () => {
    capturar();
    expect(() => b.db.prepare("UPDATE evento SET tipo = 'otro'").run()).toThrow('HISTORIAL_INMUTABLE');
    expect(() => b.db.prepare('DELETE FROM evento').run()).toThrow('HISTORIAL_INMUTABLE');
    expect(contar(b.db, 'SELECT COUNT(*) n FROM evento')).toBe(2);       // espacio creado + capturada
  });

  it('una ficha no se borra ni cambia de espacio', () => {
    const f = capturar();
    expect(() => b.db.prepare('DELETE FROM ficha WHERE id = ?').run(f.fichaId)).toThrow('FICHA_NO_SE_BORRA');
    b.db.prepare("INSERT INTO espacio (id, nombre, creado_en) VALUES ('espacio-2', 'Otro', 'x')").run();
    expect(() => b.db.prepare("UPDATE ficha SET espacio_id = 'espacio-2', version = version + 1 WHERE id = ?").run(f.fichaId))
      .toThrow('ESPACIO_INMUTABLE');
  });

  it('no se puede guardar sin subir la version exactamente en uno', () => {
    const f = capturar();
    expect(() => b.db.prepare("UPDATE ficha SET titulo = 'x' WHERE id = ?").run(f.fichaId)).toThrow('VERSION_INVALIDA');
    expect(() => b.db.prepare("UPDATE ficha SET titulo = 'x', version = version + 2 WHERE id = ?").run(f.fichaId)).toThrow('VERSION_INVALIDA');
    expect(() => b.db.prepare("UPDATE ficha SET titulo = 'x', version = version - 1 WHERE id = ?").run(f.fichaId)).toThrow();
    b.db.prepare("UPDATE ficha SET titulo = 'x', version = version + 1 WHERE id = ?").run(f.fichaId);
  });

  it('el limite original no cambia una vez fijado', () => {
    const f = capturar();
    b.db.prepare(`UPDATE ficha SET limite_tipo = 'instante', limite_original = '2027-01-08T19:00:00Z',
      limite_vigente = '2027-01-08T19:00:00Z', version = version + 1 WHERE id = ?`).run(f.fichaId);
    expect(() => b.db.prepare("UPDATE ficha SET limite_original = '2027-01-09T19:00:00Z', version = version + 1 WHERE id = ?").run(f.fichaId))
      .toThrow('LIMITE_ORIGINAL_INMUTABLE');
    expect(() => b.db.prepare('UPDATE ficha SET limite_original = NULL, limite_vigente = NULL, limite_tipo = NULL, version = version + 1 WHERE id = ?').run(f.fichaId))
      .toThrow('LIMITE_ORIGINAL_INMUTABLE');
    b.db.prepare("UPDATE ficha SET limite_vigente = '2027-01-11T19:00:00Z', version = version + 1 WHERE id = ?").run(f.fichaId);
  });

  it('no se cierra sin hora ni se cancela sin motivo', () => {
    const f = capturar();
    expect(() => b.db.prepare("UPDATE ficha SET estado = 'completada', version = version + 1 WHERE id = ?").run(f.fichaId)).toThrow(/CHECK/);
    expect(() => b.db.prepare("UPDATE ficha SET estado = 'cancelada', cerrada_en = 'x', motivo_cierre = '  ', version = version + 1 WHERE id = ?").run(f.fichaId)).toThrow(/CHECK/);
    expect(() => b.db.prepare("UPDATE ficha SET archivada_en = 'x', version = version + 1 WHERE id = ?").run(f.fichaId)).toThrow(/CHECK/);
  });

  it('las llaves foraneas rechazan una revision de una ficha que no existe', () => {
    expect(() => b.db.prepare("INSERT INTO revision (id, ficha_id, motivo, vence_en, creada_en) VALUES ('r', 'no-existe', 'manual', 'x', 'x')").run())
      .toThrow(/FOREIGN KEY/);
  });
});
