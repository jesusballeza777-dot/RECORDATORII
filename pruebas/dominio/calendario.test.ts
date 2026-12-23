import { describe, expect, it } from 'vitest';
import { ajustarAlCalendario, calendarioDe, esLaboral, laboralDesde, laboralHasta, proximosLaborales } from '../../src/dominio/calendario';
import { restarHabiles } from '../../src/dominio/fechas';

// H03.1 · Calendario laboral. Enero de 2027: el lunes es 4; el viernes, 8. Datos ficticios (18.3).
const LV = [1, 2, 3, 4, 5];
const cal = (inhabiles: string[] = [], dias: number[] = LV) => calendarioDe({ dias, inhabiles });

describe('H03.1 calendario laboral', () => {
  it('CL01 se trabaja de lunes a viernes; sábado, domingo y los días inhábiles no', () => {
    const c = cal(['2027-01-06']);
    expect(['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10'].map((d) => esLaboral(d, c)))
      .toEqual([true, true, false, true, true, false, false]);
    // Quien trabaja los sábados lo marca en su jornada.
    expect(esLaboral('2027-01-09', cal([], [1, 2, 3, 4, 5, 6]))).toBe(true);
  });

  it('CL02 el siguiente y el anterior día de trabajo saltan fines de semana e inhábiles seguidos', () => {
    const c = cal(['2027-01-08', '2027-01-11']);
    expect(laboralDesde('2027-01-07', c)).toBe('2027-01-07');          // ya es de trabajo: se queda
    expect(laboralDesde('2027-01-08', c)).toBe('2027-01-12');          // viernes inhábil, fin de semana, lunes inhábil
    expect(laboralHasta('2027-01-11', c)).toBe('2027-01-07');
    expect(laboralHasta('2027-01-10', cal())).toBe('2027-01-08');
  });

  it('CL03 cambiar un día inhábil recalcula los próximos días de trabajo', () => {
    expect(proximosLaborales('2027-01-04', 5, cal())).toEqual(['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08']);
    expect(proximosLaborales('2027-01-04', 5, cal(['2027-01-06']))).toEqual(['2027-01-04', '2027-01-05', '2027-01-07', '2027-01-08', '2027-01-11']);
    expect(proximosLaborales('2027-01-09', 2, cal())).toEqual(['2027-01-11', '2027-01-12']);       // empezando en sábado
  });

  it('CL04 una fecha que cae en día sin trabajo se deja, se adelanta o se atrasa según la regla', () => {
    const c = cal(['2027-01-06']);
    expect(ajustarAlCalendario('2027-01-06', 'respetar', c)).toBe('2027-01-06');
    expect(ajustarAlCalendario('2027-01-06', 'anterior', c)).toBe('2027-01-05');
    expect(ajustarAlCalendario('2027-01-06', 'siguiente', c)).toBe('2027-01-07');
    expect(ajustarAlCalendario('2027-01-09', 'anterior', c)).toBe('2027-01-08');
    expect(ajustarAlCalendario('2027-01-05', 'siguiente', c)).toBe('2027-01-05');      // día de trabajo: no se mueve
  });

  it('CL05 sin días laborales no se calcula nada: responde SIN_DIAS_LABORALES en vez de dar vueltas', () => {
    expect(() => laboralDesde('2027-01-04', cal([], []))).toThrow('SIN_DIAS_LABORALES');
    expect(() => proximosLaborales('2027-01-04', 3, cal([], []))).toThrow('SIN_DIAS_LABORALES');
    expect(() => restarHabiles('2027-01-15', 3, [], new Set())).toThrow('SIN_DIAS_LABORALES');
  });

  it('CL06 tres días hábiles antes del viernes 15 es el martes 12; si el 13 es inhábil, el lunes 11 (5.6)', () => {
    expect(restarHabiles('2027-01-15', 3, LV, new Set())).toBe('2027-01-12');
    expect(restarHabiles('2027-01-15', 3, LV, new Set(['2027-01-13']))).toBe('2027-01-11');
  });
});
