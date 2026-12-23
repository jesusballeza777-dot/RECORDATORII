import { describe, expect, it } from 'vitest';
import { avanceCredito } from '../../src/dominio/calculos';
import { conUnDecimal, faltaEnMedicion, faltaEnMeta, mesValido, mesesDelAnio, puntosBase, resumenDeCredito, tablaDeCredito } from '../../src/dominio/credito';

// H03.8 · Compras a crédito (15.1, 21.8). Dinero en centavos; porcentajes en puntos base. Datos ficticios (18.3).
const P = 100;                                                     // un peso en centavos
const ENERO_A_MARZO = [
  { mes: '2027-01', version: 1, totalCentavos: 300_000 * P, creditoCentavos: 90_000 * P },
  { mes: '2027-02', version: 1, totalCentavos: 300_000 * P, creditoCentavos: 120_000 * P },
  { mes: '2027-03', version: 1, totalCentavos: 400_000 * P, creditoCentavos: 210_000 * P },
];
const META = { objetivoPb: 7000, estimadoCentavos: 4_000_000 * P };

describe('H03.8 reglas del crédito', () => {
  it('T31 compras 1,000,000, crédito 420,000 y año 4,000,000: avance 42.0%, ritmo 79.3%, alcanzable', () => {
    const r = avanceCredito({ total: 1_000_000 * P, credito: 420_000 * P, estimadoAnual: 4_000_000 * P, objetivoPb: 7000 });
    expect(r.situacion).toBe('alcanzable');
    expect(conUnDecimal(Math.round(r.avance! * 10_000))).toBe('42.0');
    expect(conUnDecimal(Math.round(r.ritmo! * 10_000))).toBe('79.3');
    // Lo mismo desde las mediciones mensuales del ejemplo (11.10).
    const tabla = tablaDeCredito(ENERO_A_MARZO);
    expect(tabla.map((f) => [conUnDecimal(f.delMesPb!), conUnDecimal(f.acumuladoPb!)])).toEqual([['30.0', '30.0'], ['40.0', '35.0'], ['52.5', '42.0']]);
    const res = resumenDeCredito(tabla, META, 2027);
    expect(res).toMatchObject({ totalCentavos: 1_000_000 * P, creditoCentavos: 420_000 * P, avancePb: 4200, ritmoPb: 7933, situacion: 'alcanzable', anioCerrado: false, ultimoMes: '2027-03' });
    expect([res.porComprarCentavos, res.faltaACreditoCentavos]).toEqual([3_000_000 * P, 2_380_000 * P]);
  });

  it('CR01 los otros casos del 15.1: imposible, asegurada, sin compras y sin estimado', () => {
    const imposible = avanceCredito({ total: 3_000_000 * P, credito: 1_000_000 * P, estimadoAnual: 4_000_000 * P, objetivoPb: 7000 });
    expect(imposible.situacion).toBe('no_alcanzable');
    expect(imposible.ritmo!).toBeGreaterThan(1);
    expect(avanceCredito({ total: 3_500_000 * P, credito: 2_800_000 * P, estimadoAnual: 4_000_000 * P, objetivoPb: 7000 })).toMatchObject({ situacion: 'meta_asegurada', ritmo: 0 });
    expect(avanceCredito({ total: 0, credito: 0, estimadoAnual: 4_000_000 * P, objetivoPb: 7000 })).toMatchObject({ avance: null, situacion: 'alcanzable' });
    expect(avanceCredito({ total: 1_000_000 * P, credito: 420_000 * P, estimadoAnual: null, objetivoPb: 7000 })).toEqual({ avance: 0.42, ritmo: null, situacion: 'sin_estimado' });
    // Ya se compró todo lo estimado y no se llegó: no hay con qué alcanzarla.
    expect(avanceCredito({ total: 4_000_000 * P, credito: 2_000_000 * P, estimadoAnual: 4_000_000 * P, objetivoPb: 7000 })).toMatchObject({ ritmo: null, situacion: 'no_alcanzable' });
    // Sin mediciones: «Sin datos» en el avance; el ritmo es la meta completa.
    expect(resumenDeCredito([], META, 2027)).toMatchObject({ avancePb: null, ritmoPb: 7000, situacion: 'alcanzable', ultimoMes: null, totalCentavos: 0 });
    expect(resumenDeCredito([], { objetivoPb: 7000, estimadoCentavos: null }, 2027)).toMatchObject({ avancePb: null, ritmoPb: null, situacion: 'sin_estimado' });
  });

  it('CR02 en diciembre se usa el total real; si lo comprado supera lo estimado se pide actualizarlo', () => {
    const anio = (creditoDic: number) => tablaDeCredito([...ENERO_A_MARZO, { mes: '2027-12', version: 1, totalCentavos: 1_000_000 * P, creditoCentavos: creditoDic * P }]);
    // Total real 2,000,000 (no los 4,000,000 estimados): 70% son 1,400,000.
    expect(resumenDeCredito(anio(980_000), META, 2027)).toMatchObject({ anioCerrado: true, anualCentavos: 2_000_000 * P, avancePb: 7000, situacion: 'meta_asegurada', ritmoPb: 0, porComprarCentavos: 0 });
    expect(resumenDeCredito(anio(500_000), META, 2027)).toMatchObject({ anioCerrado: true, avancePb: 4600, situacion: 'no_alcanzable', ritmoPb: null, faltaACreditoCentavos: 480_000 * P });
    // Sin estimado, diciembre también cierra el año con el total real.
    expect(resumenDeCredito(anio(980_000), { objetivoPb: 7000, estimadoCentavos: null }, 2027).situacion).toBe('meta_asegurada');
    // Marzo ya rebasó el estimado de 900,000: no se inventa un ritmo.
    expect(resumenDeCredito(tablaDeCredito(ENERO_A_MARZO), { objetivoPb: 7000, estimadoCentavos: 900_000 * P }, 2027)).toMatchObject({ situacion: 'estimado_rebasado', ritmoPb: null, avancePb: 4200, porComprarCentavos: null });
    // Justo en el estimado no es rebasar.
    expect(resumenDeCredito(tablaDeCredito(ENERO_A_MARZO), { objetivoPb: 7000, estimadoCentavos: 1_000_000 * P }, 2027).situacion).toBe('no_alcanzable');
  });

  it('CR03 la tabla ordena los meses, acumula en centavos enteros y un mes sin compras no divide entre cero', () => {
    const t = tablaDeCredito([
      { mes: '2027-03', version: 2, totalCentavos: 100_001, creditoCentavos: 33_334 },
      { mes: '2027-01', version: 1, totalCentavos: 0, creditoCentavos: 0 },
      { mes: '2027-02', version: 1, totalCentavos: 199_999, creditoCentavos: 66_666 },
    ]);
    expect(t.map((f) => f.mes)).toEqual(['2027-01', '2027-02', '2027-03']);
    expect(t[0]).toMatchObject({ delMesPb: null, acumuladoPb: null, acumuladoTotal: 0 });
    expect(t[2]).toMatchObject({ acumuladoTotal: 300_000, acumuladoCredito: 100_000, acumuladoPb: 3333, version: 2 });
    expect(t.every((f) => Number.isInteger(f.acumuladoTotal) && Number.isInteger(f.acumuladoCredito))).toBe(true);
    expect([conUnDecimal(3333), conUnDecimal(7000), conUnDecimal(5), conUnDecimal(10_000), conUnDecimal(7933)]).toEqual(['33.3', '70.0', '0.1', '100.0', '79.3']);
  });

  it('CR04 qué no deja guardar una medición o una meta', () => {
    const m = (cambios: object) => faltaEnMedicion({ mes: '2027-03', totalCentavos: 400_000 * P, creditoCentavos: 210_000 * P, fuente: 'Reporte de compras', ...cambios }, '2027-03');
    expect(m({})).toEqual([]);
    expect(m({ creditoCentavos: 400_000 * P })).toEqual([]);                          // todo a crédito sí se puede
    expect(m({ creditoCentavos: 400_000 * P + 1 })).toEqual(['CREDITO_MAYOR_QUE_TOTAL']);
    expect(m({ mes: '2027-04' })).toEqual(['MES_FUTURO']);
    expect(m({ mes: '2027-13' })).toEqual(['MES_INVALIDO']);
    expect(m({ mes: '2027-3' })).toEqual(['MES_INVALIDO']);
    expect(m({ totalCentavos: 10.5 })).toEqual(['CANTIDAD_INVALIDA']);
    expect(m({ totalCentavos: -1 })).toEqual(['CANTIDAD_INVALIDA']);
    expect(m({ fuente: '   ', creditoCentavos: 500_000 * P })).toEqual(['CREDITO_MAYOR_QUE_TOTAL', 'FALTA_FUENTE']);
    expect(() => mesValido('2027-00')).toThrow('MES_INVALIDO');
    expect(mesesDelAnio(2027)).toHaveLength(12);
    expect(mesesDelAnio(2027).at(-1)).toBe('2027-12');

    const meta = (cambios: object) => faltaEnMeta({ anio: 2027, objetivoPb: 7000, estimadoCentavos: 4_000_000 * P, ...cambios });
    expect(meta({})).toEqual([]);
    expect(meta({ estimadoCentavos: null })).toEqual([]);
    expect(meta({ objetivoPb: 1 })).toEqual([]);                                      // 0.01 %
    expect(meta({ objetivoPb: 10_000 })).toEqual([]);                                 // 100 %
    expect(meta({ objetivoPb: 0 })).toEqual(['OBJETIVO_INVALIDO']);
    expect(meta({ objetivoPb: 10_001 })).toEqual(['OBJETIVO_INVALIDO']);
    expect(meta({ estimadoCentavos: 0 })).toEqual(['ESTIMADO_INVALIDO']);
    expect(meta({ anio: 1999, objetivoPb: 70.5 })).toEqual(['ANIO_INVALIDO', 'OBJETIVO_INVALIDO']);
  });

  it('CR12 el decimal que se muestra es el redondeo del valor real: no se redondea dos veces', () => {
    const visto = (credito: number, total: number): string => conUnDecimal(puntosBase(credito, total)!);
    // 42.949 % es 42.9 %. Redondeado antes a la centésima (42.95) y luego a la décima se veía 43.0 %.
    expect(visto(429_490 * P, 1_000_000 * P)).toBe('42.9');
    expect(visto(429_500 * P, 1_000_000 * P)).toBe('43.0');
    expect(visto(429_499 * P, 1_000_000 * P)).toBe('42.9');
    expect(visto(699_499 * P, 1_000_000 * P)).toBe('69.9');           // 69.9499 % no es «70.0 %»: la meta no está alcanzada
    expect([visto(1, 3), visto(2, 3), visto(1, 1), visto(0, 5)]).toEqual(['33.3', '66.7', '100.0', '0.0']);
    expect(puntosBase(5, 0)).toBeNull();
    // Con las cantidades más grandes que el programa acepta la cuenta sigue siendo exacta (enteros, sin decimales flotantes).
    const tope = 100_000_000_000_00;
    expect(puntosBase(tope - 1, tope)).toBe(9999);
    expect(puntosBase(tope, tope)).toBe(10_000);
    // El ritmo necesario también: 79.3499 % se ve 79.3 % y 79.35 %, 79.4 %.
    const ritmo = (credito: number): string => conUnDecimal(resumenDeCredito(tablaDeCredito([{ mes: '2027-01', version: 1, totalCentavos: 0, creditoCentavos: 0 },
      { mes: '2027-02', version: 1, totalCentavos: 1_000_000, creditoCentavos: credito }]), { objetivoPb: 8000, estimadoCentavos: 2_000_000 }, 2027).ritmoPb!);
    expect(ritmo(806_501)).toBe('79.3');                              // (1,600,000 − 806,501) ÷ 1,000,000 = 79.3499 %
    expect(ritmo(806_500)).toBe('79.4');                              // 79.35 %
  });
});
