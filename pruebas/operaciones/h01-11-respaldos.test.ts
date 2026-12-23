import Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Hoy, Momento, ResultadoCapturar } from '../../src/compartido/tipos';
import { sumarDias } from '../../src/dominio/fechas';
import { abrirBase } from '../../src/principal/datos/conexion';
import { ErrorOperacion } from '../../src/principal/datos/ejecutar';
import { crearDatos } from '../../src/principal/datos/nucleo';
import {
  aplicarRestauracionPendiente, crearRespaldos, dejarRestauracionPendiente, prepararRescate, type AlmacenDeFrase, type Respaldos,
} from '../../src/principal/respaldos/servicio';
import { crearBaseDePrueba, DIR_SQL, uuid, VERSION_DE_LA_BASE, type BaseDePrueba } from './ayuda';

const FRASE = 'caballo-verde-7-lunas';
let b: BaseDePrueba;
let carpeta: string;
let guardada: string | null;
let respaldos: Respaldos;
const frase: AlmacenDeFrase = { disponible: () => true, leer: () => guardada, guardar: (f) => { guardada = f; } };

beforeEach(() => {
  b = crearBaseDePrueba();
  carpeta = mkdtempSync(join(tmpdir(), 'axiom-respaldos-'));
  guardada = FRASE;
  respaldos = crearRespaldos({
    db: b.db, momento: () => b.datos.consultas.momento(undefined) as Momento, carpeta: () => carpeta, frase,
    carpetaDeDatos: b.carpeta, versionConocida: b.db.pragma('user_version', { simple: true }) as number,
  });
});
afterEach(() => { b.cerrar(); rmSync(carpeta, { recursive: true, force: true }); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const codigoAsinc = async (fn: () => unknown): Promise<string> => {
  try { await fn(); return ''; } catch (e) { return e instanceof ErrorOperacion ? e.codigo : `otro: ${String(e)}`; }
};
const huella = (ruta: string): string => createHash('sha256').update(readFileSync(ruta)).digest('hex');
/** Todas las tablas de una base, fila por fila, para comparar dos bases. */
function volcar(db: Database.Database, sin: string[] = []): Record<string, unknown[]> {
  const tablas = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").pluck().all() as string[];
  return Object.fromEntries(tablas.filter((t) => !sin.includes(t)).map((t) => [t, db.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()]));
}
/** 50 fichas con historial: clasificadas, con limite, recordatorio, evidencia y cierre. */
function llenar(n = 50): void {
  for (let i = 1; i <= n; i++) {
    const c = ord<ResultadoCapturar>('capturar', { texto: `Pendiente ficticio ${i}`, origen: 'manual' });
    ord('moverEstado', { fichaId: c.fichaId, version: 1, destino: 'lista', datos: { siguienteAccion: `Paso ${i}`, planFecha: '2027-01-05' } });
    if (i % 2 === 0) ord('fijarLimite', { fichaId: c.fichaId, version: 2, limite: { tipo: 'dia', dia: '2027-01-08' } });
    if (i % 3 === 0) ord('programarRevision', { fichaId: c.fichaId, motivo: 'manual', cuando: { dia: '2027-01-06', hora: '10:00' } });
    if (i % 5 === 0) ord('agregarEvidencia', { fichaId: c.fichaId, tipo: 'nota', contenido: `Nota ${i}` });
    if (i % 7 === 0) ord('cancelar', { fichaId: c.fichaId, version: i % 2 === 0 ? 3 : 2, motivo: 'Ya no aplica' });
  }
}

describe('H01.11 respaldar', () => {
  it('T21 50 fichas con historial: respaldar y restaurar en otra ruta da tablas identicas e integridad correcta', async () => {
    llenar(50);
    const antes = volcar(b.db);
    expect((antes.ficha as unknown[]).length).toBe(50);
    expect((antes.evento as unknown[]).length).toBeGreaterThan(100);

    const r = await respaldos.respaldar();
    expect(r.archivo).toBe('axiom-2027-01-04-0800.axbk');
    const archivo = join(carpeta, r.archivo);
    // El archivo va cifrado: no se puede leer como base ni contiene el texto de las fichas.
    const crudo = readFileSync(archivo);
    expect(crudo.subarray(0, 8).toString()).toBe('AXIOMBK1');
    expect(crudo.includes(Buffer.from('Pendiente ficticio'))).toBe(false);
    expect(readdirSync(carpeta)).toEqual([r.archivo]);                       // sin archivos temporales
    expect(readdirSync(b.carpeta).filter((n) => n.startsWith('respaldo-en-curso'))).toEqual([]);   // ni en la carpeta de datos

    const otra = mkdtempSync(join(tmpdir(), 'axiom-otra-ruta-'));
    try {
      const destino = crearRespaldos({
        db: b.db, momento: () => b.datos.consultas.momento(undefined) as Momento, carpeta: () => carpeta, frase,
        carpetaDeDatos: otra, versionConocida: VERSION_DE_LA_BASE,
      }).prepararRestauracion(archivo, FRASE);
      const restaurada = new Database(destino.nueva, { readonly: true });
      try {
        expect(restaurada.pragma('integrity_check', { simple: true })).toBe('ok');
        expect(restaurada.pragma('foreign_key_check')).toEqual([]);
        expect(volcar(restaurada)).toEqual(antes);                           // tablas identicas
      } finally { restaurada.close(); }
    } finally { rmSync(otra, { recursive: true, force: true }); }
  }, 30_000);

  it('queda registrado con su huella y dos clics seguidos hacen un solo respaldo', async () => {
    ord('capturar', { texto: 'Una ficha', origen: 'manual' });
    const [a, c] = await Promise.all([respaldos.respaldar(), respaldos.respaldar()]);
    expect(a).toBe(c);
    const filas = b.db.prepare('SELECT * FROM respaldo').all() as { ruta: string; huella: string; bytes: number; resultado: string; creado_en: string }[];
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ ruta: join(carpeta, a.archivo), resultado: 'verificado', creado_en: '2027-01-04T14:00:00Z' });
    expect(filas[0]!.huella).toBe(huella(join(carpeta, a.archivo)));
    expect(respaldos.estado()).toMatchObject({ hayFrase: true, atrasado: false, ultimo: { archivo: a.archivo, carpeta, creadoEn: '2027-01-04T14:00:00Z' } });
  }, 30_000);

  it('sin carpeta, sin frase o con una carpeta que no existe no respalda y dice por que', async () => {
    guardada = null;
    expect(await codigoAsinc(() => respaldos.respaldar())).toBe('FALTA_FRASE');
    guardada = FRASE;
    const original = carpeta;
    carpeta = join(original, 'no-existe');
    expect(await codigoAsinc(() => respaldos.respaldar())).toBe('CARPETA_NO_DISPONIBLE');
    carpeta = original;
    const sinCarpeta = crearRespaldos({
      db: b.db, momento: () => b.datos.consultas.momento(undefined) as Momento, carpeta: () => null, frase, carpetaDeDatos: b.carpeta, versionConocida: VERSION_DE_LA_BASE,
    });
    expect(await codigoAsinc(() => sinCarpeta.respaldar())).toBe('FALTA_CARPETA_DE_RESPALDO');
    expect(b.db.prepare('SELECT COUNT(*) FROM respaldo').pluck().get()).toBe(0);
    expect(readdirSync(carpeta)).toEqual([]);
  });

  it('la frase: 12 caracteres o mas, dos veces igual, y no se guarda en la base', () => {
    guardada = null;
    const codigo = (f: string, c: string) => { try { respaldos.guardarFrase(f, c); return ''; } catch (e) { return (e as ErrorOperacion).codigo; } };
    expect(codigo('corta', 'corta')).toBe('FRASE_CORTA');
    expect(codigo('frase de doce o mas', 'frase de doce o mas!')).toBe('FRASES_DISTINTAS');
    expect(guardada).toBeNull();
    expect(codigo('frase de doce o mas', 'frase de doce o mas')).toBe('');
    expect(guardada).toBe('frase de doce o mas');
    b.db.pragma('wal_checkpoint(TRUNCATE)');
    expect(readFileSync(b.ruta).includes(Buffer.from('frase de doce o mas'))).toBe(false);
  });

  it('conserva 14 diarios y 8 semanales en la carpeta y no toca archivos ajenos', async () => {
    const dias = Array.from({ length: 30 }, (_, i) => sumarDias('2026-12-05', i));       // 5 de dic al 3 de ene
    const anotar = b.db.prepare("INSERT INTO respaldo (id, ruta, huella, bytes, resultado, creado_en) VALUES (?,?,?,5,'verificado',?)");
    for (const d of dias) {                                                              // respaldos que esta base hizo esos dias
      writeFileSync(join(carpeta, `axiom-${d}-0900.axbk`), 'viejo');
      anotar.run(uuid(), join(carpeta, `axiom-${d}-0900.axbk`), 'x', `${d}T15:00:00Z`);
    }
    writeFileSync(join(carpeta, 'mis-notas.txt'), 'no es de AXIOM');
    const r = await respaldos.respaldar();                                               // el del 4 de enero
    const quedan = readdirSync(carpeta).sort();
    expect(quedan).toContain('mis-notas.txt');
    expect(quedan).toContain(r.archivo);
    const propios = quedan.filter((n) => n.endsWith('.axbk'));
    // 14 diarios: 22 de dic al 4 de ene. Semanales de lo anterior: 21, 20 (semana 51), 13 (semana 50) y 6 (semana 49).
    expect(propios.slice(-14)[0]).toBe('axiom-2026-12-22-0900.axbk');
    expect(propios.slice(0, -14)).toEqual(['axiom-2026-12-06-0900.axbk', 'axiom-2026-12-13-0900.axbk', 'axiom-2026-12-20-0900.axbk', 'axiom-2026-12-21-0900.axbk']);
    expect(r.borrados).toBe(31 - 18);
  }, 30_000);
});

describe('H01.11 un respaldo que esta base no hizo nunca se borra', () => {
  it('programa recien instalado en la misma carpeta: el respaldo bueno de hoy y los viejos siguen ahi', async () => {
    // En la carpeta hay respaldos de otra instalacion (la PC anterior): uno de hoy y muchos viejos.
    writeFileSync(join(carpeta, 'axiom-2027-01-04-0730.axbk'), 'el bueno de esta mañana');
    for (let i = 1; i <= 40; i += 1) writeFileSync(join(carpeta, `axiom-${sumarDias('2026-11-01', i)}-0900.axbk`), 'viejo');
    // La base nueva esta vacia: el respaldo automatico no hace nada.
    expect(await respaldos.siToca()).toBeNull();
    // Aunque Francisco capture algo y respalde a mano, lo ajeno no se toca.
    ord('capturar', { texto: 'Primera ficha de la instalacion nueva', origen: 'manual' });
    const r = await respaldos.respaldar();
    expect(r.borrados).toBe(0);
    expect(readFileSync(join(carpeta, 'axiom-2027-01-04-0730.axbk'), 'utf8')).toBe('el bueno de esta mañana');
    expect(readdirSync(carpeta).filter((n) => n.endsWith('.axbk'))).toHaveLength(42);
  }, 30_000);
});

describe('H01.11 lo que no va cifrado no sale de la PC', () => {
  it('si la carpeta de respaldos deja de aceptar archivos a medio camino, ahi no queda nada sin cifrar', async () => {
    llenar(3);
    // La carpeta de respaldos "se llena": el archivo cifrado no puede escribirse (ya existe una carpeta con ese nombre).
    mkdirSync(join(carpeta, 'axiom-2027-01-04-0800.axbk.parcial'));
    expect(await codigoAsinc(() => respaldos.respaldar())).not.toBe('');
    const restos = readdirSync(carpeta).filter((n) => n !== 'axiom-2027-01-04-0800.axbk.parcial');
    expect(restos).toEqual([]);
    expect(readdirSync(b.carpeta).filter((n) => n.startsWith('respaldo-en-curso'))).toEqual([]);
    expect(b.db.prepare('SELECT COUNT(*) FROM respaldo').pluck().get()).toBe(0);
  }, 30_000);
});

describe('H01.11 respaldo automatico y aviso de 48 horas', () => {
  it('A12 con una sola nota (sin fichas) ya hay algo que cuidar: el respaldo automatico se hace', async () => {
    expect(await respaldos.siToca()).toBeNull();
    ord('guardarNota', { texto: 'Dato que no quiero perder' });
    expect((await respaldos.siToca())?.archivo).toBe('axiom-2027-01-04-0800.axbk');
  }, 30_000);

  it('el primer uso del dia respalda una vez; el mismo dia ya no; al dia siguiente otra vez', async () => {
    ord('capturar', { texto: 'Una ficha', origen: 'manual' });
    expect((await respaldos.siToca())?.archivo).toBe('axiom-2027-01-04-0800.axbk');
    b.reloj.poner('2027-01-04T17:30');
    expect(await respaldos.siToca()).toBeNull();
    b.reloj.poner('2027-01-05T08:10');
    expect((await respaldos.siToca())?.archivo).toBe('axiom-2027-01-05-0810.axbk');
    expect(b.db.prepare('SELECT COUNT(*) FROM respaldo').pluck().get()).toBe(2);
  }, 30_000);

  it('sin carpeta o sin frase no intenta nada; si falla, lo anota y espera una hora para reintentar', async () => {
    ord('capturar', { texto: 'Una ficha', origen: 'manual' });
    guardada = null;
    expect(await respaldos.siToca()).toBeNull();
    expect(respaldos.estado().ultimaFalla).toBeNull();
    guardada = FRASE;
    const original = carpeta;
    carpeta = join(original, 'usb-desconectada');
    expect(await respaldos.siToca()).toBeNull();
    expect(respaldos.estado().ultimaFalla).toEqual({ codigo: 'CARPETA_NO_DISPONIBLE', en: '2027-01-04T14:00:00Z' });
    mkdirSync(carpeta);                                                                 // vuelve la USB
    b.reloj.avanzar({ minutes: 30 });
    expect(await respaldos.siToca()).toBeNull();                                         // todavia no reintenta
    b.reloj.avanzar({ minutes: 31 });
    expect((await respaldos.siToca())?.archivo).toBe('axiom-2027-01-04-0901.axbk');
    expect(respaldos.estado().ultimaFalla).toBeNull();
    carpeta = original;
  }, 30_000);

  it('Hoy avisa si hay fichas y el ultimo respaldo tiene 48 horas o mas, o no existe', async () => {
    const hoy = () => (b.datos.consultas.hoy(undefined) as Hoy).respaldo;
    expect(hoy()).toEqual({ ultimo: null, atrasado: false });                            // programa vacio: no molesta
    ord('capturar', { texto: 'Una ficha', origen: 'manual' });
    expect(hoy()).toEqual({ ultimo: null, atrasado: true });
    await respaldos.respaldar();
    expect(hoy()).toEqual({ ultimo: '2027-01-04T14:00:00Z', atrasado: false });
    b.reloj.poner('2027-01-06T07:59');
    expect(hoy().atrasado).toBe(false);
    b.reloj.poner('2027-01-06T08:00');
    expect(hoy().atrasado).toBe(true);
  }, 30_000);
});

describe('H01.11 restaurar', () => {
  it('T45 con frase equivocada rechaza y no toca la base actual', async () => {
    ord('capturar', { texto: 'Antes del respaldo', origen: 'manual' });
    const r = await respaldos.respaldar();
    ord('capturar', { texto: 'Despues del respaldo', origen: 'manual' });
    b.db.pragma('wal_checkpoint(TRUNCATE)');
    const antes = { huella: huella(b.ruta), archivos: readdirSync(b.carpeta).sort(), tablas: volcar(b.db) };

    expect(await codigoAsinc(() => respaldos.prepararRestauracion(join(carpeta, r.archivo), 'otra-frase-distinta'))).toBe('FRASE_INCORRECTA_O_ARCHIVO_DANADO');
    // Un archivo alterado tampoco abre, aunque la frase sea la buena.
    const alterado = join(carpeta, 'axiom-2027-01-04-0801.axbk');
    const bytes = readFileSync(join(carpeta, r.archivo));
    bytes[bytes.length - 10]! ^= 0xff;
    writeFileSync(alterado, bytes);
    expect(await codigoAsinc(() => respaldos.prepararRestauracion(alterado, FRASE))).toBe('FRASE_INCORRECTA_O_ARCHIVO_DANADO');
    // Un archivo que no es respaldo de AXIOM.
    const ajeno = join(carpeta, 'ajeno.axbk');
    writeFileSync(ajeno, 'esto no es un respaldo');
    expect(await codigoAsinc(() => respaldos.prepararRestauracion(ajeno, FRASE))).toBe('RESPALDO_INVALIDO');
    expect(await codigoAsinc(() => respaldos.prepararRestauracion(join(carpeta, 'no-existe.axbk'), FRASE))).toBe('RESPALDO_INVALIDO');

    b.db.pragma('wal_checkpoint(TRUNCATE)');
    expect(huella(b.ruta)).toBe(antes.huella);                              // la base actual, byte por byte
    expect(readdirSync(b.carpeta).sort()).toEqual(antes.archivos);          // ni restos ni copias a medias
    expect(volcar(b.db)).toEqual(antes.tablas);
    expect(ord<ResultadoCapturar>('capturar', { texto: 'Sigo trabajando', origen: 'manual' }).numero).toBe(3);
  }, 30_000);

  it('con la frase correcta: copia verificada de la base actual, cambia de base y lo posterior al respaldo queda en la copia', async () => {
    ord('capturar', { texto: 'Antes del respaldo', origen: 'manual' });
    const r = await respaldos.respaldar();
    ord('capturar', { texto: 'Despues del respaldo', origen: 'manual' });

    const x = respaldos.prepararRestauracion(join(carpeta, r.archivo), FRASE);
    expect(existsSync(x.nueva) && existsSync(x.copiaDeLaActual!)).toBe(true);
    const copia = new Database(x.copiaDeLaActual!, { readonly: true });
    try { expect(copia.prepare('SELECT texto_original FROM ficha ORDER BY numero').pluck().all()).toEqual(['Antes del respaldo', 'Despues del respaldo']); }
    finally { copia.close(); }

    dejarRestauracionPendiente(b.carpeta, x);                               // queda anotado...
    b.db.close();                                                           // ...el programa se cierra...
    expect(aplicarRestauracionPendiente(b.carpeta, b.ruta)).toBe('aplicada'); // ...y al volver a abrir cambia de base
    expect(aplicarRestauracionPendiente(b.carpeta, b.ruta)).toBeNull();     // una sola vez
    const { db } = abrirBase({ ruta: b.ruta, dirSql: DIR_SQL, dirCopias: join(b.carpeta, 'copias'), marca: 'tras-restaurar' });   // ...y reinicia
    try {
      const datos = crearDatos(db, b.reloj.leer);
      expect(db.prepare('SELECT texto_original FROM ficha ORDER BY numero').pluck().all()).toEqual(['Antes del respaldo']);
      expect(existsSync(x.nueva)).toBe(false);
      // El programa sigue funcionando sobre la base restaurada, con la numeracion en su lugar.
      expect((datos.ordenar('capturar', uuid(), { texto: 'Nueva tras restaurar', origen: 'manual' }) as ResultadoCapturar).numero).toBe(2);
    } finally { db.close(); }
  }, 30_000);

  it('un respaldo de un programa mas nuevo no se restaura', async () => {
    ord('capturar', { texto: 'Una ficha', origen: 'manual' });
    const r = await respaldos.respaldar();
    const viejo = crearRespaldos({
      db: b.db, momento: () => b.datos.consultas.momento(undefined) as Momento, carpeta: () => carpeta, frase, carpetaDeDatos: b.carpeta, versionConocida: 0,
    });
    const antes = readdirSync(b.carpeta).sort();
    expect(await codigoAsinc(() => viejo.prepararRestauracion(join(carpeta, r.archivo), FRASE))).toBe('BASE_MAS_NUEVA');
    expect(readdirSync(b.carpeta).sort()).toEqual(antes);
  }, 30_000);
});

describe('H01.11 restaurar cuando algo sale mal', () => {
  it('si el cambio de base no se puede hacer, la base sigue como estaba y queda dicho', async () => {
    ord('capturar', { texto: 'Antes del respaldo', origen: 'manual' });
    const r = await respaldos.respaldar();
    ord('capturar', { texto: 'Despues del respaldo', origen: 'manual' });
    const x = respaldos.prepararRestauracion(join(carpeta, r.archivo), FRASE);
    dejarRestauracionPendiente(b.carpeta, x);
    rmSync(x.nueva);                                                        // algo se llevo el archivo restaurado
    expect(aplicarRestauracionPendiente(b.carpeta, b.ruta)).toBe('fallida');
    expect(aplicarRestauracionPendiente(b.carpeta, b.ruta)).toBeNull();     // no se reintenta sola
    expect(b.db.prepare('SELECT texto_original FROM ficha ORDER BY numero').pluck().all()).toEqual(['Antes del respaldo', 'Despues del respaldo']);
  }, 30_000);

  it('un marcador con nombres raros no mueve ningun archivo', () => {
    ord('capturar', { texto: 'Mi ficha', origen: 'manual' });
    writeFileSync(join(b.carpeta, 'restauracion-pendiente.json'), JSON.stringify({ nueva: '../otra/axiom.db', apartar: null }));
    expect(aplicarRestauracionPendiente(b.carpeta, b.ruta)).toBe('fallida');
    expect(b.db.prepare('SELECT COUNT(*) FROM ficha').pluck().get()).toBe(1);
  });

  it('base dañada: el respaldo ocupa su lugar y el archivo dañado se aparta, no se borra', async () => {
    ord('capturar', { texto: 'Lo que estaba en el respaldo', origen: 'manual' });
    const r = await respaldos.respaldar();
    b.db.close();
    writeFileSync(b.ruta, 'esto ya no es una base de datos');               // la base se daño
    rmSync(`${b.ruta}-wal`, { force: true }); rmSync(`${b.ruta}-shm`, { force: true });

    const datosDe = { carpetaDeDatos: b.carpeta, marca: '2027-01-04-100000', versionConocida: VERSION_DE_LA_BASE };
    expect(await codigoAsinc(() => prepararRescate({ ...datosDe, archivo: join(carpeta, r.archivo), frase: 'otra-frase-distinta' })))
      .toBe('FRASE_INCORRECTA_O_ARCHIVO_DANADO');
    expect(readFileSync(b.ruta, 'utf8')).toBe('esto ya no es una base de datos');   // sin la frase no se toca nada
    const x = prepararRescate({ ...datosDe, archivo: join(carpeta, r.archivo), frase: FRASE });
    expect(x.copiaDeLaActual).toBeNull();
    dejarRestauracionPendiente(b.carpeta, x);
    expect(aplicarRestauracionPendiente(b.carpeta, b.ruta)).toBe('aplicada');
    expect(readFileSync(x.apartar!, 'utf8')).toBe('esto ya no es una base de datos');
    const { db } = abrirBase({ ruta: b.ruta, dirSql: DIR_SQL, dirCopias: join(b.carpeta, 'copias'), marca: 'tras-rescate' });
    try { expect(db.prepare('SELECT texto_original FROM ficha').pluck().all()).toEqual(['Lo que estaba en el respaldo']); }
    finally { db.close(); }
  }, 30_000);
});

describe('H01.11 exportar', () => {
  beforeEach(() => {
    const c = ord<ResultadoCapturar>('capturar', { texto: 'Texto con "comillas", comas\ny dos renglones', origen: 'manual' });
    ord('editarFicha', { fichaId: c.fichaId, version: 1, campos: { titulo: '=SUMA(A1:A9)' } });
    ord('capturar', { texto: 'Segunda ficha', origen: 'correo' });
  });

  it('JSON: un archivo con todas las tablas y el historial, igual a la base', () => {
    const r = respaldos.exportar('json', carpeta);
    expect(r).toMatchObject({ carpeta: join(carpeta, 'axiom-exportacion-2027-01-04-0800'), archivos: 1 });
    const j = JSON.parse(readFileSync(join(r.carpeta, 'axiom.json'), 'utf8')) as { programa: string; tablas: Record<string, unknown[]> };
    expect(j.programa).toBe('AXIOM');
    expect(j.tablas).toEqual(volcar(b.db));
    expect(Object.keys(j.tablas)).toEqual(expect.arrayContaining(['ficha', 'evento', 'aviso', 'revision', 'evidencia', 'configuracion', 'respaldo']));
    expect(j.tablas.evento!.length).toBeGreaterThanOrEqual(3);                 // dos capturas y una edicion, al menos
  });

  it('CSV: un archivo por tabla, que Excel abre, sin formulas ejecutables', () => {
    const r = respaldos.exportar('csv', carpeta);
    const archivos = readdirSync(r.carpeta).sort();
    expect(archivos).toEqual(Object.keys(volcar(b.db)).map((t) => `${t}.csv`).sort());
    expect(r.archivos).toBe(archivos.length);
    const ficha = readFileSync(join(r.carpeta, 'ficha.csv'), 'utf8');
    expect(ficha.startsWith('\uFEFFid,')).toBe(true);
    expect(ficha).toContain('"Texto con ""comillas"", comas\ny dos renglones"');
    expect(ficha).toContain("'=SUMA(A1:A9)");
    expect(ficha).not.toMatch(/,=SUMA/);
    expect(ficha.trimEnd().split('\r\n')).toHaveLength(3);                   // encabezado y dos fichas
  });

  it('en una carpeta que no existe responde CARPETA_NO_DISPONIBLE', () => {
    try { respaldos.exportar('csv', join(carpeta, 'no-existe')); expect.unreachable(); }
    catch (e) { expect((e as ErrorOperacion).codigo).toBe('CARPETA_NO_DISPONIBLE'); }
  });
});
