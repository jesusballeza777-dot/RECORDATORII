import { describe, expect, it } from 'vitest';
import {
  aTextoUTC, estaVencido, hoyLocal, instanteDe, localAUTC, mostrarConSegundos, mostrarEn,
  ocurrenciaMensual, restarHabiles, type Limite,
} from '../../src/dominio/fechas';
import { DateTime } from 'luxon';

const MTY = 'America/Monterrey';

// Estas pruebas comprueban la REGLA en el dominio. La prueba completa de cada T
// (con base de datos y pantalla) se cierra en su historia: H01.7 y H01.8.
describe('fechas (dominio)', () => {
  it('T10 limite exacto: vigente a las 13:00:00 y vencido a las 13:00:01', () => {
    const limite: Limite = { tipo: 'instante', valor: localAUTC('2027-01-08T13:00', MTY) };
    expect(limite.valor).toBe('2027-01-08T19:00:00Z');
    expect(estaVencido(limite, '2027-01-08T19:00:00Z', MTY)).toBe(false);
    expect(estaVencido(limite, '2027-01-08T19:00:01Z', MTY)).toBe(true);
  });

  it('T11 limite de dia completo: vigente a las 23:59 del 8 y vencido a las 00:00 del 9', () => {
    const limite: Limite = { tipo: 'dia', valor: '2027-01-08' };
    const a2359 = `${localAUTC('2027-01-08T23:59', MTY).slice(0, 17)}59Z`;
    const a0000 = localAUTC('2027-01-09T00:00', MTY);
    expect(estaVencido(limite, a2359, MTY)).toBe(false);
    expect(estaVencido(limite, a0000, MTY)).toBe(true);
  });

  it('los instantes se guardan en UTC, sin milisegundos y comparables como texto', () => {
    const d = DateTime.fromISO('2027-01-07T17:00:00.789', { zone: MTY });
    expect(aTextoUTC(d)).toBe('2027-01-07T23:00:00Z');
    expect(instanteDe(new Date('2027-01-07T23:00:00.999Z'))).toBe('2027-01-07T23:00:00Z');
    expect('2027-01-07T23:00:00Z' < '2027-01-08T00:00:00Z').toBe(true);
  });

  it('rechaza horas que no existen o mal escritas con FECHA_INVALIDA', () => {
    expect(() => localAUTC('2027-02-30T10:00', MTY)).toThrow('FECHA_INVALIDA');
    expect(() => localAUTC('2027-01-07 17:00', MTY)).toThrow('FECHA_INVALIDA');
    expect(() => localAUTC('2027-01-07T25:00', MTY)).toThrow('FECHA_INVALIDA');
  });

  it('muestra la hora en la zona pedida (ejemplo del apartado 7.3)', () => {
    const cancun = localAUTC('2027-01-07T17:00', 'America/Cancun');
    const hermosillo = localAUTC('2027-01-07T17:00', 'America/Hermosillo');
    expect(mostrarEn(cancun, MTY)).toBe('2027-01-07 16:00');
    expect(mostrarEn(hermosillo, MTY)).toBe('2027-01-07 18:00');
    expect(mostrarConSegundos('2027-01-07T23:00:05Z', MTY)).toBe('17:00:05');
  });

  it('hoy depende de la zona, no del reloj de la PC', () => {
    expect(hoyLocal('2027-01-08T05:30:00Z', MTY)).toBe('2027-01-07');
    expect(hoyLocal('2027-01-08T06:00:00Z', MTY)).toBe('2027-01-08');
  });

  it('resta dias habiles: viernes 15 de enero de 2027 menos 3 es martes 12', () => {
    const lunesAViernes = [1, 2, 3, 4, 5];
    expect(restarHabiles('2027-01-15', 3, lunesAViernes, new Set())).toBe('2027-01-12');
    expect(restarHabiles('2027-01-15', 3, lunesAViernes, new Set(['2027-01-13']))).toBe('2027-01-11');
    expect(() => restarHabiles('2027-01-15', 3, [], new Set())).toThrow('SIN_DIAS_LABORALES');
  });

  it('ocurrencia mensual: sin dia 31 usa el ultimo del mes', () => {
    expect(ocurrenciaMensual(2027, 2, 31)).toBe('2027-02-28');
    expect(ocurrenciaMensual(2027, 3, 31)).toBe('2027-03-31');
  });
});
