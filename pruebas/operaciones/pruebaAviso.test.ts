import { describe, expect, it, vi } from 'vitest';
import { crearPruebaDeAviso, FICHA_DE_PRUEBA } from '../../src/principal/escritorio/pruebaAviso';
import { crearRegistro } from '../../src/principal/escritorio/registro';
import type { AvisoPC, Salidas } from '../../src/principal/escritorio/notificador';

const ID_1 = '3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b';
const ID_2 = '9a7e1c2d-3e4f-4a6b-8f2b-8c1e5d4a4b6f';

function preparar() {
  const registro = crearRegistro();
  const mostrados: { aviso: AvisoPC; salidas: Salidas }[] = [];
  const pendientes: { fn: () => void; ms: number }[] = [];
  const abrirVentana = vi.fn();
  const prueba = crearPruebaDeAviso({
    registro, abrirVentana,
    mostrar: (aviso, salidas) => { mostrados.push({ aviso, salidas }); },
    textos: { numero: 'P-000', motivos: ['Aviso de prueba de AXIOM'] },
    esperar: (fn, ms) => { pendientes.push({ fn, ms }); },
  });
  const tipos = () => registro.leer().map((e) => e.tipo).reverse();
  return { registro, mostrados, pendientes, abrirVentana, prueba, tipos };
}

describe('H01.3 aviso de prueba', () => {
  it('"Probar ahora" manda un aviso con ficha ficticia y sin datos del negocio', () => {
    const t = preparar();
    expect(t.prueba.probar(ID_1, 0)).toEqual({ esperaSegundos: 0 });
    expect(t.mostrados).toHaveLength(1);
    expect(t.mostrados[0]!.aviso).toEqual({
      avisoIds: ['prueba'], fichaId: FICHA_DE_PRUEBA, numero: 'P-000',
      motivos: ['Aviso de prueba de AXIOM'], atrasado: false,
    });
    expect(t.tipos()).toEqual(['solicitado']);
  });

  it('"Probar en 10 segundos" espera antes de llamar a Windows, para poder cerrar la ventana', () => {
    const t = preparar();
    t.prueba.probar(ID_1, 10);
    expect(t.mostrados).toHaveLength(0);
    expect(t.pendientes.map((x) => x.ms)).toEqual([10_000]);
    t.pendientes[0]!.fn();
    expect(t.mostrados).toHaveLength(1);
  });

  it('R01 el mismo identificador de operacion no manda dos avisos (doble clic)', () => {
    const t = preparar();
    const primero = t.prueba.probar(ID_1, 0);
    const segundo = t.prueba.probar(ID_1, 0);
    expect(segundo).toBe(primero);
    expect(t.mostrados).toHaveLength(1);
    t.prueba.probar(ID_2, 0);
    expect(t.mostrados).toHaveLength(2);
  });

  it('T38 (parte automatica) el clic abre la ventana y "Posponer" solo se registra', () => {
    const t = preparar();
    t.prueba.probar(ID_1, 0);
    const { salidas } = t.mostrados[0]!;
    salidas.resultado(['prueba'], 'enviado');
    salidas.abrir(`ficha-${FICHA_DE_PRUEBA}`);
    expect(t.abrirVentana).toHaveBeenCalledTimes(1);
    salidas.posponer(`ficha-${FICHA_DE_PRUEBA}`, 15);
    expect(t.abrirVentana).toHaveBeenCalledTimes(1);          // posponer no abre nada
    expect(t.mostrados).toHaveLength(1);                      // ni manda otro aviso
    expect(t.tipos()).toEqual(['solicitado', 'enviado', 'abrir', 'posponer']);
    expect(t.registro.leer()[0]!.detalle).toBe(`ficha-${FICHA_DE_PRUEBA} · 15 min`);
  });

  it('anota tal cual el texto que entrega Windows (arguments) y el indice del boton', () => {
    const t = preparar();
    t.prueba.salidas.activacion!({ tipo: 'action', indice: 1, argumentos: 'texto-crudo-de-windows' });
    expect(t.registro.leer()[0]).toMatchObject({
      tipo: 'activacion',
      detalle: '{"tipo":"action","indice":1,"argumentos":"texto-crudo-de-windows"}',
    });
  });

  it('T33 (parte automatica) si Windows rechaza el aviso queda anotado como fallido', () => {
    const t = preparar();
    t.prueba.probar(ID_1, 0);
    t.mostrados[0]!.salidas.resultado(['prueba'], 'fallido', 'NO_SOPORTADO');
    expect(t.registro.leer()[0]).toMatchObject({ tipo: 'fallido', detalle: 'NO_SOPORTADO' });
  });

  it('el registro guarda la hora en UTC sin milisegundos y conserva solo lo reciente', () => {
    const registro = crearRegistro();
    registro.anotar('solicitado', null, new Date('2027-01-07T23:01:00.456Z'));
    expect(registro.leer()[0]!.en).toBe('2027-01-07T23:01:00Z');
    for (let i = 0; i < 100; i++) registro.anotar('enviado');
    expect(registro.leer()).toHaveLength(60);
  });
});
