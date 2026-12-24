import { describe, expect, it } from 'vitest';
import { avanceDeEtapa, avanceDeProveedor, resumenDeEtapa, type CambioDeEtapa } from '../../src/dominio/avanceDeEtapas';
import { ETAPAS } from '../../src/dominio/expediente';
import { localAUTC } from '../../src/dominio/fechas';

// H05.2 · Los casos de docs/CASOS-F05.md (7A, 7B y 7C), resueltos a mano antes de programar.
const ZONA = 'America/Monterrey';
const en = (local: string): string => localAUTC(local, ZONA);
const corte = (local: string) => ({ ahora: en(local), zona: ZONA });
const cambio = (situacion: CambioDeEtapa['situacion'], local: string): CambioDeEtapa => ({ situacion, ocurridoEn: en(local) });
const HOY = corte('2027-03-15T09:00'), ALTA = en('2027-03-01T09:00');

describe('H05.2 avance de proveedores por etapa', () => {
  it('T119 caso 7A: una etapa que se detuvo y se logró da 4 días en negociación, 5 detenida y 5 lograda', () => {
    const a = avanceDeEtapa('acercamiento', ALTA, [
      cambio('en_negociacion', '2027-03-01T10:00'), cambio('detenida', '2027-03-03T12:00'),
      cambio('en_negociacion', '2027-03-08T09:00'), cambio('lograda', '2027-03-10T16:00'),
    ], HOY);
    expect(a.situacion).toBe('lograda');
    expect(a.desde).toBe('2027-03-10');
    expect(a.diasEnLaActual).toBe(5);
    expect(a.dias).toEqual({ sin_iniciar: 0, en_negociacion: 4, detenida: 5, lograda: 5, no_aplica: 0 });
    expect(a.cambios).toBe(4);
    expect(a.tramos.map((t) => [t.situacion, t.desde, t.hasta, t.dias])).toEqual([
      ['sin_iniciar', '2027-03-01', '2027-03-01', 0], ['en_negociacion', '2027-03-01', '2027-03-03', 2], ['detenida', '2027-03-03', '2027-03-08', 5],
      ['en_negociacion', '2027-03-08', '2027-03-10', 2], ['lograda', '2027-03-10', '2027-03-15', 5],
    ]);
    // La comprobación del caso: los tramos suman los 14 días que lleva dado de alta.
    expect(Object.values(a.dias).reduce((x, y) => x + y, 0)).toBe(14);
  });

  it('T119 caso 7B: sigue detenida, y un cambio a las 23:30 cuenta en su fecha local', () => {
    const a = avanceDeEtapa('credito', ALTA, [cambio('detenida', '2027-03-05T23:30')], HOY);
    expect(en('2027-03-05T23:30')).toBe('2027-03-06T05:30:00Z');           // en la base ya es sábado
    expect(a.situacion).toBe('detenida');
    expect(a.desde).toBe('2027-03-05');
    expect(a.diasEnLaActual).toBe(10);
    expect(a.dias).toEqual({ sin_iniciar: 4, en_negociacion: 0, detenida: 10, lograda: 0, no_aplica: 0 });
    // Al día siguiente el contador sigue corriendo.
    expect(avanceDeEtapa('credito', ALTA, [cambio('detenida', '2027-03-05T23:30')], corte('2027-03-16T00:05')).dias.detenida).toBe(11);
  });

  it('T119 caso 7C: sin movimientos todo dice «sin iniciar»; sin a quién aplicarle, el resumen es «sin datos»', () => {
    const rines = avanceDeProveedor(en('2027-03-08T11:00'), {}, HOY);
    expect(rines.map((a) => a.etapa)).toEqual([...ETAPAS]);
    for (const a of rines) {
      expect(a.situacion).toBe('sin_iniciar');
      expect(a.diasEnLaActual).toBe(7);
      expect(a.dias).toEqual({ sin_iniciar: 7, en_negociacion: 0, detenida: 0, lograda: 0, no_aplica: 0 });
      expect(a.cambios).toBe(0);
    }
    const neumaticos = avanceDeProveedor(ALTA, {
      acercamiento: [cambio('en_negociacion', '2027-03-01T10:00'), cambio('detenida', '2027-03-03T12:00'), cambio('en_negociacion', '2027-03-08T09:00'), cambio('lograda', '2027-03-10T16:00')],
      credito: [cambio('detenida', '2027-03-05T23:30')],
      descuento_volumen: [cambio('no_aplica', '2027-03-02T10:00')],
    }, HOY);
    const otro = avanceDeProveedor(en('2027-03-08T11:00'), { descuento_volumen: [cambio('no_aplica', '2027-03-09T10:00')] }, HOY);
    const de = (i: number) => resumenDeEtapa(ETAPAS[i]!, [neumaticos[i]!, otro[i]!]);
    expect(de(0)).toMatchObject({ etapa: 'acercamiento', logradas: 1, aplican: 2, pb: 5000, detenidaMasVieja: null });
    expect(de(0).cuentas).toEqual({ sin_iniciar: 1, en_negociacion: 0, lograda: 1, detenida: 0, no_aplica: 0 });
    expect(de(1)).toMatchObject({ etapa: 'credito', logradas: 0, aplican: 2, pb: 0, detenidaMasVieja: 10 });
    const volumen = ETAPAS.indexOf('descuento_volumen');
    expect(de(volumen)).toMatchObject({ logradas: 0, aplican: 0, pb: null });                 // a ninguno le aplica: sin datos, no 0 %
    expect(de(volumen).cuentas.no_aplica).toBe(2);
    // Sin proveedores: sin datos en las seis.
    for (const e of ETAPAS) expect(resumenDeEtapa(e, [])).toMatchObject({ aplican: 0, pb: null, detenidaMasVieja: null });
  });

  it('T120 bordes: dos cambios el mismo día dan 0; un cambio fuera de lugar no resta días; la suma siempre da los días de alta', () => {
    const mismoDia = avanceDeEtapa('contrato', ALTA, [cambio('en_negociacion', '2027-03-04T09:00'), cambio('detenida', '2027-03-04T17:00'), cambio('en_negociacion', '2027-03-04T18:00')], HOY);
    expect(mismoDia.dias).toEqual({ sin_iniciar: 3, en_negociacion: 11, detenida: 0, lograda: 0, no_aplica: 0 });
    expect(mismoDia.cambios).toBe(3);
    // Un cambio anotado antes del alta (no debería existir) cuenta desde el alta; uno después del corte, cuenta 0.
    const antes = avanceDeEtapa('credito', ALTA, [cambio('en_negociacion', '2027-02-20T09:00')], HOY);
    expect(antes.dias).toEqual({ sin_iniciar: 0, en_negociacion: 14, detenida: 0, lograda: 0, no_aplica: 0 });
    const despues = avanceDeEtapa('credito', ALTA, [cambio('detenida', '2027-03-20T09:00')], HOY);
    expect(despues.dias).toEqual({ sin_iniciar: 14, en_negociacion: 0, detenida: 0, lograda: 0, no_aplica: 0 });
    expect(despues.situacion).toBe('detenida');
    expect(despues.diasEnLaActual).toBe(0);
    // Alta hoy mismo: todo en cero, sin números negativos.
    const nuevo = avanceDeEtapa('acercamiento', en('2027-03-15T08:00'), [], HOY);
    expect(nuevo.dias.sin_iniciar).toBe(0);
    expect(nuevo.diasEnLaActual).toBe(0);
    for (const a of [mismoDia, antes, despues]) expect(Object.values(a.dias).reduce((x, y) => x + y, 0)).toBe(14);
    // La que más lleva detenida es el tramo que corre hoy, no el acumulado.
    const dosVeces = avanceDeEtapa('credito', ALTA, [cambio('detenida', '2027-03-02T09:00'), cambio('en_negociacion', '2027-03-06T09:00'), cambio('detenida', '2027-03-12T09:00')], HOY);
    expect(dosVeces.dias.detenida).toBe(7);
    expect(resumenDeEtapa('credito', [dosVeces]).detenidaMasVieja).toBe(3);
  });
});
