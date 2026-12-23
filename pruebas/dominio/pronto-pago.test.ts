import { describe, expect, it } from 'vitest';
import { diaDeRevision, instanteDeRevision, revisionDeProntoPago } from '../../src/dominio/prontoPago';

// H03.3 · Pronto pago (5.6, R17). Enero de 2027: viernes 15, martes 12, lunes 11. Monterrey va 6 horas detrás de UTC.
const ZONA = 'America/Monterrey';
const LV = { dias: [1, 2, 3, 4, 5], inhabiles: [] as string[], inicio: '09:00' };

describe('H03.3 pronto pago, regla pura', () => {
  it('T32 vence el viernes 15 de enero: la revisión es el martes 12; si el 13 es inhábil, el lunes 11', () => {
    expect(diaDeRevision('2027-01-15', 3, LV)).toBe('2027-01-12');
    expect(diaDeRevision('2027-01-15', 3, { ...LV, inhabiles: ['2027-01-13'] })).toBe('2027-01-11');
    // A la hora de entrada (5.6).
    expect(instanteDeRevision('2027-01-15', 3, LV, ZONA)).toBe('2027-01-12T15:00:00Z');
    expect(instanteDeRevision('2027-01-15', 3, { ...LV, inicio: '08:30' }, ZONA)).toBe('2027-01-12T14:30:00Z');
  });

  it('PP01 cuenta solo días de trabajo: brinca el fin de semana y los inhábiles seguidos', () => {
    expect(diaDeRevision('2027-01-12', 3, LV)).toBe('2027-01-07');                       // martes 12 → jueves 7
    expect(diaDeRevision('2027-01-18', 3, { ...LV, inhabiles: ['2027-01-14', '2027-01-15'] })).toBe('2027-01-11');
    expect(diaDeRevision('2027-01-15', 1, LV)).toBe('2027-01-14');
    expect(diaDeRevision('2027-01-15', 5, LV)).toBe('2027-01-08');
    expect(diaDeRevision('2027-01-16', 3, { ...LV, dias: [1, 2, 3, 4, 5, 6] })).toBe('2027-01-13');   // quien trabaja sábados
  });

  it('PP02 si la fecha de revisión ya pasó, se avisa al momento', () => {
    expect(revisionDeProntoPago('2027-01-15', 3, LV, ZONA, '2027-01-11T20:00:00Z')).toEqual({ venceEn: '2027-01-12T15:00:00Z', alMomento: false });
    expect(revisionDeProntoPago('2027-01-15', 3, LV, ZONA, '2027-01-12T15:00:00Z')).toEqual({ venceEn: '2027-01-12T15:00:00Z', alMomento: true });
    expect(revisionDeProntoPago('2027-01-15', 3, LV, ZONA, '2027-01-14T18:00:00Z')).toEqual({ venceEn: '2027-01-14T18:00:00Z', alMomento: true });
  });

  it('PP03 sin días laborales no hay cálculo: SIN_DIAS_LABORALES', () => {
    expect(() => diaDeRevision('2027-01-15', 3, { ...LV, dias: [] })).toThrow('SIN_DIAS_LABORALES');
  });
});
