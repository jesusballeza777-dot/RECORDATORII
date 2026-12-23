import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Bitacora, CreditoDelAnio, ResultadoFijarMeta, ResultadoMedicion } from '../../src/compartido/tipos';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H03.8 · Crédito 70 % (11.10, 14.2, 15.1). Datos ficticios (18.3). El reloj se pone en abril de 2027 para medir enero a marzo.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); b.reloj.poner('2027-04-05T09:00'); });
afterEach(() => { b.cerrar(); });

const P = 100;
const ord = <T,>(nombre: string, entrada: unknown, id = uuid()) => b.datos.ordenar(nombre as never, id, entrada as never) as T;
const credito = (anio?: number) => b.datos.consultas.credito(anio === undefined ? undefined : { anio }) as CreditoDelAnio;
const medir = (mes: string, total: number, aCredito: number, fuente = 'Reporte mensual de compras') =>
  ord<ResultadoMedicion>('registrarMedicion', { mes, totalCentavos: total * P, creditoCentavos: aCredito * P, fuente });
const tabla = (nombre: string) => JSON.stringify(b.db.prepare(`SELECT * FROM ${nombre} ORDER BY 1, 2, 3`).all());
const todo = () => ['medicion_credito', 'meta_credito', 'evento', 'operacion', 'ficha'].map(tabla).join('|');
const eventos = (tipo: string) => b.db.prepare('SELECT antes, despues FROM evento WHERE tipo = ? ORDER BY rowid').all(tipo).map((e) => {
  const x = e as { antes: string | null; despues: string };
  return { antes: x.antes ? JSON.parse(x.antes) as Record<string, unknown> : null, despues: JSON.parse(x.despues) as Record<string, unknown> };
});
function ejemplo(): void {
  ord('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 4_000_000 * P });
  medir('2027-01', 300_000, 90_000); medir('2027-02', 300_000, 120_000); medir('2027-03', 400_000, 210_000);
}

describe('H03.8 Crédito 70 %', () => {
  it('T31 con el ejemplo del documento la pantalla da avance 42.0%, ritmo 79.3% y «alcanzable»', () => {
    ejemplo();
    const c = credito();
    expect(c).toMatchObject({ anio: 2027, disponible: true, mesActual: '2027-04', meta: { objetivoPb: 7000, estimadoCentavos: 4_000_000 * P, fijada: true } });
    expect(c.resumen).toMatchObject({ avancePb: 4200, ritmoPb: 7933, situacion: 'alcanzable', totalCentavos: 1_000_000 * P, creditoCentavos: 420_000 * P, ultimoMes: '2027-03', anioCerrado: false });
    expect(c.meses.map((m) => [m.mes, m.totalCentavos / P, m.creditoCentavos / P, m.delMesPb, m.acumuladoPb, m.version])).toEqual([
      ['2027-01', 300_000, 90_000, 3000, 3000, 1], ['2027-02', 300_000, 120_000, 4000, 3500, 1], ['2027-03', 400_000, 210_000, 5250, 4200, 1],
    ]);
    expect(c.porRegistrar).toEqual(['2027-04']);                                      // abril ya empezó y no tiene medición
  });

  it('CR05 registrar un mes guarda centavos enteros, deja historial y no toca nada más; repetir la orden no duplica', () => {
    const id = uuid();
    const r = ord<ResultadoMedicion>('registrarMedicion', { mes: '2027-01', totalCentavos: 30_000_050, creditoCentavos: 9_000_025, fuente: '  Reporte de enero  ' }, id);
    expect(r).toEqual({ mes: '2027-01', version: 1, nueva: true });
    expect(b.db.prepare('SELECT mes, version, total_centavos, credito_centavos, fuente, registrada_en FROM medicion_credito').all()).toEqual([
      { mes: '2027-01', version: 1, total_centavos: 30_000_050, credito_centavos: 9_000_025, fuente: 'Reporte de enero', registrada_en: '2027-04-05T15:00:00Z' },
    ]);
    expect(eventos('medicion_credito')).toEqual([{ antes: { mes: '2027-01' }, despues: { mes: '2027-01', version: 1, total_centavos: 30_000_050, credito_centavos: 9_000_025, fuente: 'Reporte de enero' } }]);
    const foto = todo();
    expect(ord<ResultadoMedicion>('registrarMedicion', { mes: '2027-01', totalCentavos: 30_000_050, creditoCentavos: 9_000_025, fuente: '  Reporte de enero  ' }, id)).toEqual(r);
    expect(todo()).toBe(foto);
    // Sin meta fijada: la del documento (70 %) y sin estimado, así que solo hay avance.
    expect(credito()).toMatchObject({ meta: { objetivoPb: 7000, estimadoCentavos: null, fijada: false }, resumen: { avancePb: 3000, ritmoPb: null, situacion: 'sin_estimado' } });
  });

  it('CR06 corregir un mes crea otra versión; la anterior se conserva y la base no deja cambiarla ni borrarla', () => {
    ejemplo();
    b.reloj.poner('2027-04-06T10:00');
    expect(medir('2027-02', 300_000, 150_000, 'Reporte corregido por Finanzas')).toEqual({ mes: '2027-02', version: 2, nueva: true });
    const c = credito();
    const febrero = c.meses[1]!;
    expect(febrero).toMatchObject({ version: 2, creditoCentavos: 150_000 * P, delMesPb: 5000, acumuladoPb: 4000, fuente: 'Reporte corregido por Finanzas' });
    expect(febrero.versiones.map((v) => [v.version, v.creditoCentavos / P, v.fuente, v.registradaEn])).toEqual([
      [2, 150_000, 'Reporte corregido por Finanzas', '2027-04-06T16:00:00Z'], [1, 120_000, 'Reporte mensual de compras', '2027-04-05T15:00:00Z'],
    ]);
    expect(c.resumen).toMatchObject({ avancePb: 4500, creditoCentavos: 450_000 * P });          // el acumulado usa la versión vigente
    expect(eventos('medicion_credito').at(-1)).toEqual({
      antes: { mes: '2027-02', version: 1, total_centavos: 300_000 * P, credito_centavos: 120_000 * P, fuente: 'Reporte mensual de compras' },
      despues: { mes: '2027-02', version: 2, total_centavos: 300_000 * P, credito_centavos: 150_000 * P, fuente: 'Reporte corregido por Finanzas' },
    });
    // Guardar lo mismo que ya está vigente no crea versión ni historial.
    const foto = [tabla('medicion_credito'), tabla('evento')].join('|');
    expect(medir('2027-02', 300_000, 150_000, 'Reporte corregido por Finanzas')).toEqual({ mes: '2027-02', version: 2, nueva: false });
    expect([tabla('medicion_credito'), tabla('evento')].join('|')).toBe(foto);
    // Volver a los números de antes también es una versión nueva: nada se reescribe.
    expect(medir('2027-02', 300_000, 120_000).version).toBe(3);
    expect(() => b.db.prepare("UPDATE medicion_credito SET credito_centavos = 1 WHERE mes = '2027-02' AND version = 1").run()).toThrow('MEDICION_INMUTABLE');
    expect(() => b.db.prepare("DELETE FROM medicion_credito WHERE mes = '2027-02'").run()).toThrow('MEDICION_INMUTABLE');
  });

  it('CR07 rechazos sin guardar nada: crédito mayor que el total, mes futuro o inválido, sin fuente, cantidades con decimales', () => {
    ejemplo();
    const foto = todo();
    const intento = (cambios: object) => codigoDe(() => ord('registrarMedicion', { mes: '2027-03', totalCentavos: 400_000 * P, creditoCentavos: 210_000 * P, fuente: 'Reporte', ...cambios }));
    expect(intento({ creditoCentavos: 400_000 * P + 1 })).toBe('CREDITO_MAYOR_QUE_TOTAL');
    expect(intento({ mes: '2027-05' })).toBe('MES_FUTURO');
    expect(intento({ mes: '2027-13' })).toBe('MES_INVALIDO');
    expect(intento({ fuente: '   ' })).toBe('FALTA_FUENTE');
    expect(intento({ totalCentavos: 100.5 })).toBe('ENTRADA_INVALIDA');
    expect(intento({ creditoCentavos: -1 })).toBe('ENTRADA_INVALIDA');
    expect(intento({ mes: 'marzo' })).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => ord('fijarMeta', { anio: 2027, objetivoPb: 0, estimadoCentavos: null }))).toBe('OBJETIVO_INVALIDO');
    expect(codigoDe(() => ord('fijarMeta', { anio: 2027, objetivoPb: 10_001, estimadoCentavos: null }))).toBe('OBJETIVO_INVALIDO');
    expect(codigoDe(() => ord('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 0 }))).toBe('ESTIMADO_INVALIDO');
    expect(codigoDe(() => ord('fijarMeta', { anio: 1999, objetivoPb: 7000, estimadoCentavos: null }))).toBe('ANIO_INVALIDO');
    expect(codigoDe(() => credito(1999))).toBe('ANIO_INVALIDO');
    expect(todo()).toBe(foto);
    // El mes en curso sí se puede medir (medición parcial); todo a crédito también.
    expect(medir('2027-04', 50_000, 50_000)).toMatchObject({ version: 1, nueva: true });
  });

  it('CR08 fijar la meta: de 0.01% a 100%, con o sin estimado; cada cambio deja el antes y el después; lo mismo no escribe', () => {
    expect(ord<ResultadoFijarMeta>('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: null })).toEqual({ anio: 2027, objetivoPb: 7000, estimadoCentavos: null, cambio: true });
    expect(ord<ResultadoFijarMeta>('fijarMeta', { anio: 2027, objetivoPb: 7000 }).cambio).toBe(false);
    expect(ord<ResultadoFijarMeta>('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 4_000_000 * P }).cambio).toBe(true);
    expect(ord<ResultadoFijarMeta>('fijarMeta', { anio: 2027, objetivoPb: 1, estimadoCentavos: 4_000_000 * P }).cambio).toBe(true);
    expect(ord<ResultadoFijarMeta>('fijarMeta', { anio: 2027, objetivoPb: 10_000, estimadoCentavos: 4_000_000 * P }).cambio).toBe(true);
    expect(eventos('meta_credito')).toEqual([
      { antes: { anio: 2027 }, despues: { anio: 2027, objetivo_pb: 7000, estimado_centavos: null } },
      { antes: { anio: 2027, objetivo_pb: 7000, estimado_centavos: null }, despues: { anio: 2027, objetivo_pb: 7000, estimado_centavos: 4_000_000 * P } },
      { antes: { anio: 2027, objetivo_pb: 7000, estimado_centavos: 4_000_000 * P }, despues: { anio: 2027, objetivo_pb: 1, estimado_centavos: 4_000_000 * P } },
      { antes: { anio: 2027, objetivo_pb: 1, estimado_centavos: 4_000_000 * P }, despues: { anio: 2027, objetivo_pb: 10_000, estimado_centavos: 4_000_000 * P } },
    ]);
    expect(b.db.prepare('SELECT COUNT(*) FROM meta_credito').pluck().get()).toBe(1);
    // Cada año tiene su meta y sus meses.
    ord('fijarMeta', { anio: 2026, objetivoPb: 5000, estimadoCentavos: 1_000_000 * P });
    medir('2026-12', 1_000_000, 600_000);
    expect(credito(2026)).toMatchObject({ meta: { objetivoPb: 5000 }, resumen: { anioCerrado: true, situacion: 'meta_asegurada', avancePb: 6000 }, porRegistrar: mesesAntesDe12() });
    expect(credito(2027).meses).toEqual([]);
    expect(credito(2028).porRegistrar).toEqual([]);                                   // un año que no ha empezado no tiene meses por registrar
    // Los cambios se ven en la Bitácora.
    const tipos = (b.datos.consultas.bitacora({ grupo: 'cambios' }) as Bitacora).eventos.map((e) => e.tipo);
    expect(tipos.filter((x) => x === 'meta_credito')).toHaveLength(5);
    expect(tipos.filter((x) => x === 'medicion_credito')).toHaveLength(1);
  });

  it('CR09 las situaciones del 15.1 en la pantalla: imposible, asegurada, estimado rebasado y año cerrado', () => {
    ord('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 4_000_000 * P });
    medir('2027-01', 3_000_000, 1_000_000);
    expect(credito().resumen).toMatchObject({ situacion: 'no_alcanzable', ritmoPb: 18_000 });
    medir('2027-01', 3_500_000, 2_800_000);
    expect(credito().resumen).toMatchObject({ situacion: 'meta_asegurada', ritmoPb: 0, avancePb: 8000 });
    medir('2027-02', 600_000, 0);
    expect(credito().resumen).toMatchObject({ situacion: 'estimado_rebasado', ritmoPb: null, anualCentavos: 4_000_000 * P });
    b.reloj.poner('2027-12-20T09:00');
    medir('2027-12', 0, 0);
    expect(credito().resumen).toMatchObject({ anioCerrado: true, anualCentavos: 4_100_000 * P, situacion: 'no_alcanzable', avancePb: 6829 });
  });

  it('CR10 una base de F02, sin las tablas de crédito, responde «no disponible» y rechaza con un código', () => {
    b.cerrar();
    b = crearBaseDePrueba({ hasta: 4 });
    expect(credito()).toMatchObject({ disponible: false, meses: [], resumen: { avancePb: null } });
    expect(codigoDe(() => medir('2027-01', 1, 1))).toBe('NO_ENCONTRADA');
    expect(codigoDe(() => ord('fijarMeta', { anio: 2027, objetivoPb: 7000 }))).toBe('NO_ENCONTRADA');
  });
});

const mesesAntesDe12 = (): string[] => Array.from({ length: 11 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`);
