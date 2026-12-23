import { describe, expect, it } from 'vitest';
import { aCentavos, aPuntosBase, faltantesCondicion, pesosDe, porcentajeDe, vigenteEn } from '../../src/dominio/condiciones';
import { ETAPAS, type Etapa, type Situacion } from '../../src/dominio/expediente';
import { columnasDe, senalDe, type FichaEnTablero } from '../../src/dominio/tablero';

const ZONA = 'America/Monterrey';
const AHORA = '2027-01-07T16:00:00Z';                                   // jueves 7 de enero, 10:00 de Monterrey
const con = (cambios: Partial<Record<Etapa, Situacion>>): Record<Etapa, Situacion> =>
  ({ ...Object.fromEntries(ETAPAS.map((e) => [e, 'sin_iniciar'])), ...cambios }) as Record<Etapa, Situacion>;
const ficha = (f: Partial<FichaEnTablero>): FichaEnTablero => ({ estado: 'lista', limite: null, revision: null, ...f });

describe('H02.2 tablero: en que columnas aparece un proveedor (11.6)', () => {
  it('TB01 recien creado aparece en la primera etapa sin resolver: Acercamiento', () => {
    expect(columnasDe(con({}))).toEqual(['acercamiento']);
  });
  it('TB02 aparece en cada etapa que tenga en negociacion o detenida, en su orden', () => {
    expect(columnasDe(con({ acercamiento: 'lograda', descuento_volumen: 'detenida', credito: 'en_negociacion' }))).toEqual(['credito', 'descuento_volumen']);
    expect(columnasDe(con({ descuento_pronto_pago: 'en_negociacion' }))).toEqual(['descuento_pronto_pago']);   // el orden guia, no obliga
  });
  it('TB03 si no tiene ninguna activa, va en la primera sin resolver (las logradas y las que no aplican se saltan)', () => {
    expect(columnasDe(con({ acercamiento: 'lograda', credito: 'no_aplica' }))).toEqual(['lista_precios']);
  });
  it('TB04 con todo resuelto se queda en la ultima columna (L103)', () => {
    const todo = Object.fromEntries(ETAPAS.map((e) => [e, 'lograda'])) as Record<Etapa, Situacion>;
    expect(columnasDe(todo)).toEqual(['contrato']);
  });
  it('TB05 la señal de la tarjeta: primero lo vencido, luego lo que hay que validar, luego la revision mas cercana', () => {
    expect(senalDe([], AHORA, ZONA)).toBeNull();
    expect(senalDe([ficha({})], AHORA, ZONA)).toBeNull();
    const revisar = ficha({ revision: '2027-01-08T15:00:00Z' });
    expect(senalDe([ficha({ revision: '2027-01-09T15:00:00Z' }), revisar], AHORA, ZONA)).toEqual({ clase: 'revisar', cuando: '2027-01-08T15:00:00Z' });
    expect(senalDe([revisar, ficha({ estado: 'por_validar' })], AHORA, ZONA)).toEqual({ clase: 'por_validar' });
    expect(senalDe([revisar, ficha({ estado: 'por_validar' }), ficha({ limite: { tipo: 'dia', valor: '2027-01-06' } })], AHORA, ZONA)).toEqual({ clase: 'vencida' });
    // Un limite de dia completo vence al empezar el dia siguiente: el de hoy todavia no cuenta.
    expect(senalDe([ficha({ limite: { tipo: 'dia', valor: '2027-01-07' } })], AHORA, ZONA)).toBeNull();
    expect(senalDe([ficha({ limite: { tipo: 'instante', valor: '2027-01-07T15:59:00Z' } })], AHORA, ZONA)).toEqual({ clase: 'vencida' });
  });
});

describe('H02.2 condiciones comerciales: unidades y versiones', () => {
  it('CD01 dinero a centavos enteros, sin perder ni inventar', () => {
    expect(aCentavos('150000')).toBe(15_000_000);
    expect(aCentavos('$150,000.50')).toBe(15_000_050);
    expect(aCentavos('1 500.5')).toBe(150_050);
    expect(aCentavos('0.07')).toBe(7);
    expect(aCentavos('19.99')).toBe(1999);                              // nada de 1998.9999
    for (const malo of ['', 'mucho', '-5', '1.234', '1,5,0.1.2', '1e5']) expect(aCentavos(malo)).toBeNull();
    expect(pesosDe(15_000_050)).toBe('150,000.50');
    expect(pesosDe(15_000_000)).toBe('150,000');
    expect(pesosDe(7)).toBe('0.07');
  });
  it('CD02 porcentajes a puntos base', () => {
    expect(aPuntosBase('2.5')).toBe(250);
    expect(aPuntosBase('2,5 %')).toBe(250);
    expect(aPuntosBase('8')).toBe(800);
    expect(aPuntosBase('0.07')).toBe(7);
    expect(aPuntosBase('100')).toBe(10_000);
    for (const malo of ['', '101', '-1', '2.555', 'ocho']) expect(aPuntosBase(malo)).toBeNull();
    expect(porcentajeDe(250)).toBe('2.5');
    expect(porcentajeDe(800)).toBe('8');
    expect(porcentajeDe(7)).toBe('0.07');
    expect(porcentajeDe(1025)).toBe('10.25');
  });
  it('CD03 cada tipo pide lo suyo: el plazo y el limite un numero, la lista su referencia', () => {
    expect(faltantesCondicion('plazo_credito', 30, '')).toEqual([]);
    expect(faltantesCondicion('plazo_credito', null, 'treinta dias')).toEqual(['FALTA_VALOR']);
    expect(faltantesCondicion('plazo_credito', 4000, '')).toEqual(['VALOR_INVALIDO']);
    expect(faltantesCondicion('limite_credito', -1, '')).toEqual(['VALOR_INVALIDO']);
    expect(faltantesCondicion('limite_credito', 1.5, '')).toEqual(['VALOR_INVALIDO']);
    expect(faltantesCondicion('lista_precios', null, 'Lista enero 2027.pdf')).toEqual([]);
    expect(faltantesCondicion('lista_precios', null, '  ')).toEqual(['FALTA_DETALLE']);
    expect(faltantesCondicion('lista_precios', 5, 'Lista')).toEqual(['VALOR_INVALIDO']);
    expect(faltantesCondicion('descuento_volumen', null, '3 % desde 100 piezas')).toEqual([]);
    expect(faltantesCondicion('descuento_pronto_pago', null, '')).toEqual(['FALTA_VALOR', 'FALTA_DETALLE']);
    expect(faltantesCondicion('descuento_pronto_pago', 10_001, 'a 10 dias')).toEqual(['VALOR_INVALIDO']);
  });
  it('CD04 la vigente es la version mas nueva que ya empezo y no ha terminado', () => {
    const v = (version: number, vigenteDesde: string, vigenteHasta: string | null) => ({ version, vigenteDesde, vigenteHasta });
    const versiones = [v(1, '2026-01-01', '2026-12-31'), v(2, '2027-01-01', null), v(3, '2027-03-01', null)];
    expect(vigenteEn(versiones, '2026-06-01')?.version).toBe(1);
    expect(vigenteEn(versiones, '2027-01-07')?.version).toBe(2);
    expect(vigenteEn(versiones, '2027-03-01')?.version).toBe(3);
    expect(vigenteEn(versiones, '2025-12-31')).toBeNull();
    expect(vigenteEn([v(1, '2027-01-07', '2027-01-07'), v(2, '2027-01-07', null)], '2027-01-07')?.version).toBe(2);
  });
});
