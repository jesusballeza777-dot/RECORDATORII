import { describe, expect, it, vi } from 'vitest';
import {
  CANAL_CONSULTAR, CANAL_ORDENAR, ErrorEsperado, consultar, ordenar, origenValido, registrarPuente,
  type Manejadores,
} from '../../src/principal/puente';

const ID = '3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b';

function manejadores(cambios: Partial<Manejadores> = {}): Manejadores {
  return {
    consultar: () => ({ version: '0.1.0' }),
    ordenar: (_nombre, _id, entrada) => entrada,
    ...cambios,
  };
}

describe('puente: validacion de lo que llega de la interfaz (apartado 12.4)', () => {
  it('atiende una consulta de la lista', () => {
    expect(consultar(manejadores(), 'diagnostico', undefined))
      .toEqual({ ok: true, datos: { version: '0.1.0' } });
  });

  it('rechaza nombres que no estan en la lista, sin llamar a nada', () => {
    const m = manejadores();
    const espia = vi.spyOn(m, 'consultar');
    expect(consultar(m, 'leerArchivo', {})).toEqual({ ok: false, codigo: 'NO_PERMITIDO' });
    expect(consultar(m, '__proto__', {})).toEqual({ ok: false, codigo: 'NO_PERMITIDO' });
    expect(ordenar(m, 'borrarTodo', ID, {})).toEqual({ ok: false, codigo: 'NO_PERMITIDO' });
    expect(ordenar(m, 42, ID, {})).toEqual({ ok: false, codigo: 'NO_PERMITIDO' });
    expect(espia).not.toHaveBeenCalled();
  });

  it('rechaza entradas que no cumplen su esquema', () => {
    const m = manejadores();
    expect(consultar(m, 'diagnostico', { extra: 1 })).toEqual({ ok: false, codigo: 'ENTRADA_INVALIDA' });
    expect(ordenar(m, 'probarAviso', ID, { esperaSegundos: 999 }))
      .toEqual({ ok: false, codigo: 'ENTRADA_INVALIDA' });
    expect(ordenar(m, 'probarAviso', ID, { esperaSegundos: 0, otro: 'x' }))
      .toEqual({ ok: false, codigo: 'ENTRADA_INVALIDA' });
  });

  it('exige un identificador de operacion con forma de UUID', () => {
    const m = manejadores();
    expect(ordenar(m, 'probarAviso', 'no-es-uuid', { esperaSegundos: 0 }))
      .toEqual({ ok: false, codigo: 'ENTRADA_INVALIDA' });
    expect(ordenar(m, 'probarAviso', undefined, { esperaSegundos: 0 }))
      .toEqual({ ok: false, codigo: 'ENTRADA_INVALIDA' });
    expect(ordenar(m, 'probarAviso', ID, { esperaSegundos: 10 }))
      .toEqual({ ok: true, datos: { esperaSegundos: 10 } });
  });

  it('un error esperado regresa con su codigo', () => {
    const m = manejadores({
      consultar: () => { throw new ErrorEsperado('NO_ENCONTRADA', { id: 'x' }); },
    });
    expect(consultar(m, 'diagnostico', undefined))
      .toEqual({ ok: false, codigo: 'NO_ENCONTRADA', detalle: { id: 'x' } });
  });

  it('un error inesperado devuelve ERROR_INTERNO y no filtra su mensaje', () => {
    const registrarFalla = vi.fn();
    const m = manejadores({
      consultar: () => { throw new Error('texto privado de un proveedor'); },
      registrarFalla,
    });
    const r = consultar(m, 'diagnostico', undefined);
    expect(r).toEqual({ ok: false, codigo: 'ERROR_INTERNO' });
    expect(JSON.stringify(r)).not.toContain('privado');
    expect(registrarFalla).toHaveBeenCalledWith(CANAL_CONSULTAR, 'diagnostico', expect.any(Error));
  });

  it('solo atiende al marco principal de una pagina propia', () => {
    expect(origenValido({ url: 'file:///C:/AXIOM/dist/interfaz/index.html', esMarcoPrincipal: true }))
      .toBe(true);
    expect(origenValido({ url: 'https://ejemplo.invalid/', esMarcoPrincipal: true })).toBe(false);
    expect(origenValido({ url: 'file:///C:/AXIOM/dist/interfaz/index.html', esMarcoPrincipal: false }))
      .toBe(false);
    expect(origenValido({ url: '', esMarcoPrincipal: true })).toBe(false);
  });

  it('registra exactamente dos canales y rechaza a un origen ajeno', async () => {
    type Manejador = (evento: unknown, ...args: unknown[]) => unknown;
    const canales = new Map<string, Manejador>();
    const ipc = { handle: (canal: string, fn: Manejador) => { canales.set(canal, fn); } };
    registrarPuente(ipc as never, manejadores());
    expect([...canales.keys()].sort()).toEqual([CANAL_CONSULTAR, CANAL_ORDENAR].sort());

    const marco = { url: 'file:///app/dist/interfaz/index.html' };
    const propio = { senderFrame: marco, sender: { mainFrame: marco } };
    const ajeno = { senderFrame: { url: 'https://ejemplo.invalid/' }, sender: { mainFrame: marco } };
    expect(canales.get(CANAL_CONSULTAR)!(propio, 'diagnostico', undefined))
      .toEqual({ ok: true, datos: { version: '0.1.0' } });
    expect(canales.get(CANAL_CONSULTAR)!(ajeno, 'diagnostico', undefined))
      .toEqual({ ok: false, codigo: 'NO_PERMITIDO' });
    expect(canales.get(CANAL_ORDENAR)!(ajeno, 'probarAviso', ID, { esperaSegundos: 0 }))
      .toEqual({ ok: false, codigo: 'NO_PERMITIDO' });
  });
});

describe('H01.10 el puente espera a las ordenes que responden despues', () => {
  it('una orden que devuelve una promesa responde con sus datos; si falla, con su codigo', async () => {
    const m = {
      consultar: () => null,
      ordenar: (nombre: string) => (nombre === 'elegirCarpeta'
        ? Promise.resolve({ carpeta: 'C:/respaldos' })
        : Promise.reject(new ErrorEsperado('CARPETA_NO_DISPONIBLE'))),
    };
    const id = '11111111-1111-4111-8111-111111111111';
    expect(await ordenar(m, 'elegirCarpeta', id, {})).toEqual({ ok: true, datos: { carpeta: 'C:/respaldos' } });
    expect(await ordenar(m, 'cerrarCaptura', id, {})).toMatchObject({ ok: false, codigo: 'CARPETA_NO_DISPONIBLE' });
  });
});
