import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FichaResumen, ResultadoCapturar } from '../../src/compartido/tipos';
import { crearBorrador } from '../../src/principal/escritorio/borrador';
import { crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const capturar = (texto: string) => b.datos.ordenar('capturar', uuid(), { texto, origen: 'whatsapp' }) as ResultadoCapturar;
const buscar = (texto: string, exacto: boolean) => b.datos.consultas.buscar({ texto, exacto }) as FichaResumen[];

describe('H01.5 texto repetido (R13)', () => {
  it('T34 el mismo texto con otras mayusculas y espacios se detecta, y se puede guardar de todos modos', () => {
    const primera = capturar('Paco, te paso la carta de crédito el jueves.');
    const iguales = buscar('  PACO,   te paso la CARTA de crédito el jueves. ', true);
    expect(iguales.map((f) => f.id)).toEqual([primera.fichaId]);

    const segunda = capturar('  PACO,   te paso la CARTA de crédito el jueves. ');
    expect(segunda.numero).toBe(2);
    expect(segunda.repetidas).toEqual([{ id: primera.fichaId, numero: 1 }]);
    expect(buscar('paco, te paso la carta de crédito el jueves.', true).map((f) => f.numero)).toEqual([2, 1]);
  });

  it('un texto distinto no se marca como repetido', () => {
    capturar('Pedir carta a Carlos');
    expect(buscar('Pedir carta a Carla', true)).toEqual([]);
    expect(capturar('Pedir carta a Carla').repetidas).toEqual([]);
  });

  it('compara igual un texto con acentos escritos de dos formas (NFC)', () => {
    capturar('Cotizaci\u00f3n de frenos');
    expect(buscar('Cotizacio\u0301n de frenos', true)).toHaveLength(1);
  });
});

describe('H01.5 buscar por palabras', () => {
  it('encuentra por palabra, por varias palabras y por numero de ficha', () => {
    capturar('Pedir carta a Carlos');
    capturar('Adjunto lista de precios vigente');
    capturar('Preguntar por el taller nuevo');
    expect(buscar('carta', false).map((f) => f.numero)).toEqual([1]);
    expect(buscar('LISTA precios', false).map((f) => f.numero)).toEqual([2]);
    expect(buscar('P-003', false).map((f) => f.numero)).toEqual([3]);
    expect(buscar('p3', false).map((f) => f.numero)).toEqual([3]);
    expect(buscar('   ', false)).toEqual([]);
    expect(buscar('nada-que-ver', false)).toEqual([]);
  });

  it('trata % y _ como texto, no como comodines', () => {
    capturar('Descuento del 5% por volumen');
    capturar('Descuento del 50 por volumen');
    expect(buscar('5%', false).map((f) => f.numero)).toEqual([1]);
  });
});

describe('H01.5 borrador de la captura', () => {
  let carpeta: string;
  beforeEach(() => { carpeta = mkdtempSync(join(tmpdir(), 'axiom-borrador-')); });
  afterEach(() => { rmSync(carpeta, { recursive: true, force: true }); });
  const ID = '3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b';

  it('lo guardado se lee igual despues de "reiniciar" (otro almacen sobre el mismo archivo)', () => {
    const ruta = join(carpeta, 'borrador.json');
    crearBorrador(ruta).guardar({ texto: 'A medio escribir', origen: 'correo', operacionId: ID });
    expect(crearBorrador(ruta).leer()).toEqual({ texto: 'A medio escribir', origen: 'correo', operacionId: ID });
  });

  it('un texto vacio borra el borrador', () => {
    const ruta = join(carpeta, 'borrador.json');
    const a = crearBorrador(ruta);
    a.guardar({ texto: 'algo', origen: 'manual', operacionId: ID });
    a.guardar({ texto: '   ', origen: 'manual', operacionId: ID });
    expect(a.leer()).toBeNull();
  });

  it('un archivo dañado o ajeno se ignora sin fallar', () => {
    const ruta = join(carpeta, 'borrador.json');
    writeFileSync(ruta, '{"texto": "cortado a la mit');
    expect(crearBorrador(ruta).leer()).toBeNull();
    writeFileSync(ruta, JSON.stringify({ texto: 'x', origen: 'telegrama', operacionId: ID }));
    expect(crearBorrador(ruta).leer()).toBeNull();
    expect(readFileSync(ruta, 'utf8')).toContain('telegrama');      // no lo borra: solo lo ignora
  });
});
