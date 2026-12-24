import { describe, expect, it } from 'vitest';
import type { MedicionVigente } from '../../src/dominio/credito';
import {
  conciliar, creditoDeInforme, diasDelInforme, dineroDeInforme, mismoInforme, notaDeInforme, numeroDeInforme, periodoDeInforme, periodoVecinoDeInforme, porcentajeDeInforme, tiempoDeInforme,
  type ContenidoDeInforme,
} from '../../src/dominio/informe';

// H06.3 · Informe mensual y anual con corte. Los casos de docs/CASOS-F06.md, sección 5, resueltos a mano antes de programar.
const P = 100;
const m = (mes: string, credito: number, version = 1, total = 100_000): MedicionVigente => ({ mes, version, totalCentavos: total * P, creditoCentavos: credito * P });
const TRES = [m('2027-01', 50_000), m('2027-02', 55_000), m('2027-03', 65_000)];

describe('informe mensual y anual', () => {
  it('T184 el periodo: un mes o un año, con sus días y sus vecinos', () => {
    expect(diasDelInforme('mensual', '2027-03')).toEqual({ desde: '2027-03-01', hasta: '2027-03-31', meses: ['2027-03'] });
    expect(diasDelInforme('mensual', '2028-02')).toMatchObject({ hasta: '2028-02-29' });
    expect(diasDelInforme('anual', '2027')).toMatchObject({ desde: '2027-01-01', hasta: '2027-12-31' });
    expect(diasDelInforme('anual', '2027')!.meses).toHaveLength(12);
    expect(diasDelInforme('anual', '2027')!.meses[11]).toBe('2027-12');
    for (const malo of ['2027-13', '27', '2027-3', '2027', '']) expect(diasDelInforme('mensual', malo)).toBeNull();
    for (const malo of ['2027-03', '27', '1999', '20270', '']) expect(diasDelInforme('anual', malo)).toBeNull();
    expect(periodoVecinoDeInforme('mensual', '2027-12', 1)).toBe('2028-01');
    expect(periodoVecinoDeInforme('mensual', '2027-01', -1)).toBe('2026-12');
    expect(periodoVecinoDeInforme('anual', '2027', 1)).toBe('2028');
    expect(periodoDeInforme('mensual', '2027-04-02')).toBe('2027-04');
    expect(periodoDeInforme('anual', '2027-04-02')).toBe('2027');
  });

  it('T185 crédito del informe de marzo (5A): 65.00% del mes y 56.66% acumulado, sin redondear', () => {
    const c = creditoDeInforme('mensual', '2027-03', TRES, 7000, '2027-04');
    expect(c).toEqual({
      objetivoPb: 7000, mediciones: TRES, mesesSinMedir: [],
      delMes: { totalCentavos: 100_000 * P, creditoCentavos: 65_000 * P, pb: 6500 },
      acumulado: { totalCentavos: 300_000 * P, creditoCentavos: 170_000 * P, pb: 5666 },
    });
    // 5B: con marzo corregido a 70,000 (versión 2) → 70.00% y 58.33%.
    const corregido = creditoDeInforme('mensual', '2027-03', [TRES[0]!, TRES[1]!, m('2027-03', 70_000, 2)], 7000, '2027-04');
    expect(corregido.delMes).toMatchObject({ creditoCentavos: 70_000 * P, pb: 7000 });
    expect(corregido.acumulado).toMatchObject({ creditoCentavos: 175_000 * P, pb: 5833 });
    expect(corregido.mediciones[2]).toMatchObject({ mes: '2027-03', version: 2 });
    // Lo de abril en adelante y lo de otros años no entra en el informe de marzo.
    const conMas = creditoDeInforme('mensual', '2027-03', [...TRES, m('2027-04', 90_000), m('2026-12', 10_000), m('2028-01', 10_000)], 7000, '2027-05');
    expect(conMas.acumulado).toEqual(c.acumulado);
    expect(conMas.mediciones).toHaveLength(3);
  });

  it('T186 un mes sin medición dice «sin medición», no cero (5D); el anual suma lo que hay (5E)', () => {
    const feb = creditoDeInforme('mensual', '2027-02', [TRES[0]!], 7000, '2027-03');
    expect(feb.delMes).toBeNull();
    expect(feb.mesesSinMedir).toEqual(['2027-02']);
    expect(feb.acumulado).toEqual({ totalCentavos: 100_000 * P, creditoCentavos: 50_000 * P, pb: 5000 });
    // Sin ninguna medición: acumulado en ceros con porcentaje «sin datos».
    const nada = creditoDeInforme('mensual', '2027-02', [], 7000, '2027-03');
    expect(nada).toMatchObject({ delMes: null, mesesSinMedir: ['2027-01', '2027-02'], acumulado: { totalCentavos: 0, creditoCentavos: 0, pb: null } });
    // Un mes con compras en cero: hay medición, pero su porcentaje es «sin datos».
    expect(creditoDeInforme('mensual', '2027-01', [m('2027-01', 0, 1, 0)], 7000, '2027-02').delMes).toEqual({ totalCentavos: 0, creditoCentavos: 0, pb: null });
    // Anual emitido en abril con tres meses medidos: abril falta; de mayo a diciembre todavía no empiezan.
    const anual = creditoDeInforme('anual', '2027', TRES, 7000, '2027-04');
    expect(anual.delMes).toBeNull();
    expect(anual.mesesSinMedir).toEqual(['2027-04']);
    expect(anual.acumulado).toEqual({ totalCentavos: 300_000 * P, creditoCentavos: 170_000 * P, pb: 5666 });
    // El mismo anual, emitido en enero del año siguiente: faltan de abril a diciembre.
    expect(creditoDeInforme('anual', '2027', TRES, 7000, '2028-01').mesesSinMedir).toHaveLength(9);
    // Un informe de un mes en curso no reclama los meses que no han empezado.
    expect(creditoDeInforme('mensual', '2027-03', [TRES[0]!], 7000, '2027-02').mesesSinMedir).toEqual(['2027-02']);
  });

  it('T187 conciliar (5C): cada número del informe es el de la medición que usó, aunque después se haya corregido', () => {
    const c = creditoDeInforme('mensual', '2027-03', TRES, 7000, '2027-04');
    // Sin cambios posteriores.
    const limpio = conciliar('mensual', '2027-03', c, TRES);
    expect(limpio).toMatchObject({ concilia: true, sumaCoincide: true, delMesCoincide: true, cambiaronDespues: [], medidosDespues: [] });
    expect(limpio.suma).toEqual({ totalCentavos: 300_000 * P, creditoCentavos: 170_000 * P, pb: 5666 });
    expect(limpio.renglones.map((r) => [r.mes, r.coincide, r.vigenteHoy])).toEqual([['2027-01', true, null], ['2027-02', true, null], ['2027-03', true, null]]);
    // 5C: marzo se corrigió después (versión 2). El informe sigue conciliando con la versión 1 y avisa que marzo cambió.
    const todas = [...TRES, m('2027-03', 70_000, 2)];
    const r = conciliar('mensual', '2027-03', c, todas);
    expect(r).toMatchObject({ concilia: true, cambiaronDespues: ['2027-03'], medidosDespues: [] });
    expect(r.renglones[2]).toMatchObject({ coincide: true, original: { creditoCentavos: 65_000 * P }, vigenteHoy: { version: 2, creditoCentavos: 70_000 * P } });
    // Un mes que se midió después de emitir (5D): se dice aparte.
    const feb = creditoDeInforme('mensual', '2027-02', [TRES[0]!], 7000, '2027-03');
    expect(conciliar('mensual', '2027-02', feb, [TRES[0]!, TRES[1]!])).toMatchObject({ concilia: true, medidosDespues: ['2027-02'], delMesCoincide: true });
    // Si un número del informe no fuera el de su medición, no concilia y dice cuál.
    const alterado = { ...c, mediciones: [c.mediciones[0]!, { ...c.mediciones[1]!, creditoCentavos: 56_000 * P }, c.mediciones[2]!] };
    const mal = conciliar('mensual', '2027-03', alterado, TRES);
    expect(mal.concilia).toBe(false);
    expect(mal.renglones.map((x) => x.coincide)).toEqual([true, false, true]);
    // Si el acumulado no fuera la suma, tampoco.
    expect(conciliar('mensual', '2027-03', { ...c, acumulado: { ...c.acumulado, creditoCentavos: 171_000 * P } }, TRES)).toMatchObject({ concilia: false, sumaCoincide: false });
    expect(conciliar('mensual', '2027-03', { ...c, delMes: { ...c.delMes!, pb: 6501 } }, TRES)).toMatchObject({ concilia: false, delMesCoincide: false });
    // Una medición usada que ya no está en la base: no concilia.
    expect(conciliar('mensual', '2027-03', c, TRES.slice(0, 2))).toMatchObject({ concilia: false });
    // Anual.
    expect(conciliar('anual', '2027', creditoDeInforme('anual', '2027', TRES, 7000, '2027-04'), todas)).toMatchObject({ concilia: true, cambiaronDespues: ['2027-03'], delMesCoincide: true });
  });

  it('T188 las cifras de un informe se escriben exactas: centavos siempre y porcentaje con dos decimales sin redondear', () => {
    expect(dineroDeInforme(10_000_000)).toBe('$100,000.00');
    expect(dineroDeInforme(15_000_050)).toBe('$150,000.50');
    expect(dineroDeInforme(0)).toBe('$0.00');
    expect(dineroDeInforme(-250)).toBe('-$2.50');
    expect(porcentajeDeInforme(5666)).toBe('56.66%');
    expect(porcentajeDeInforme(7000)).toBe('70.00%');
    expect(porcentajeDeInforme(5)).toBe('0.05%');
    expect(porcentajeDeInforme(10_000)).toBe('100.00%');
    expect(numeroDeInforme(96)).toBe('96.00');
    expect(numeroDeInforme(1234.5)).toBe('1,234.50');
    expect(numeroDeInforme(-8.33)).toBe('-8.33');
    expect(tiempoDeInforme(135)).toBe('2 h 15 min');
    expect(tiempoDeInforme(5)).toBe('0 h 05 min');
    expect(notaDeInforme('  ')).toBeNull();
    expect(notaDeInforme(' Cerramos bien.\r\nFalta abril. ')).toBe('Cerramos bien.\nFalta abril.');
    const base: ContenidoDeInforme = {
      forma: 1, tipo: 'mensual', periodo: '2027-03', desde: '2027-03-01', hasta: '2027-03-31', enCurso: false, nota: null,
      credito: creditoDeInforme('mensual', '2027-03', TRES, 7000, '2027-04'), indicadores: [], objetivos: [],
      pendientes: { creados: 4, completados: 2, cancelados: 1, abiertosAlCorte: 1, vencidosAlCorte: 1 }, tiempo: { realMin: null, planeadoMin: null, diasConRegistro: 0 },
    };
    expect(mismoInforme(base, JSON.parse(JSON.stringify(base)) as ContenidoDeInforme)).toBe(true);
    expect(mismoInforme(base, { ...base, pendientes: { ...base.pendientes, creados: 5 } })).toBe(false);
    expect(mismoInforme(base, { ...base, nota: 'Otra' })).toBe(false);
  });
});
