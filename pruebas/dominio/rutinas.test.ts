import { describe, expect, it } from 'vitest';
import { calendarioDe } from '../../src/dominio/calendario';
import { faltantesDeRutina, ocurrenciasEntre, planDe, proximasOcurrencias, tocaEn, type ReglaDeRutina } from '../../src/dominio/rutinas';

// H03.4 · Rutinas (R10). 2027: el 28 de febrero es domingo y el 31 de marzo, miércoles.
const LV = calendarioDe({ dias: [1, 2, 3, 4, 5], inhabiles: [] });
const base: ReglaDeRutina = { frecuencia: 'mensual', diasSemana: null, diaMes: 31, inicia: '2027-01-01', termina: null, inhabil: 'respetar' };

describe('H03.4 rutinas, regla pura', () => {
  it('T12 rutina mensual del día 31: toca el 28 de febrero y el 31 de marzo (conserva el 31)', () => {
    expect(ocurrenciasEntre(base, '2027-02-01', '2027-03-31', LV)).toEqual([
      { fecha: '2027-02-28', plan: '2027-02-28' }, { fecha: '2027-03-31', plan: '2027-03-31' },
    ]);
    // Abril tiene 30; mayo vuelve al 31. En bisiesto, febrero usa el 29.
    expect(proximasOcurrencias(base, '2027-04-01', 2, LV).map((o) => o.fecha)).toEqual(['2027-04-30', '2027-05-31']);
    expect(tocaEn(base, '2028-02-29', LV)).toBe(true);
    expect(tocaEn(base, '2028-02-28', LV)).toBe(false);
  });

  it('RU01 diaria quiere decir cada día de trabajo: brinca fines de semana e inhábiles', () => {
    const diaria: ReglaDeRutina = { ...base, frecuencia: 'diaria', diaMes: null };
    const c = calendarioDe({ dias: [1, 2, 3, 4, 5], inhabiles: ['2027-01-06'] });
    expect(ocurrenciasEntre(diaria, '2027-01-04', '2027-01-11', c).map((o) => o.fecha))
      .toEqual(['2027-01-04', '2027-01-05', '2027-01-07', '2027-01-08', '2027-01-11']);
    // Sin días laborales no toca nunca (y no truena).
    expect(ocurrenciasEntre(diaria, '2027-01-04', '2027-01-11', calendarioDe({ dias: [], inhabiles: [] }))).toEqual([]);
  });

  it('RU02 semanal: solo los días elegidos, entre el inicio y el fin', () => {
    const semanal: ReglaDeRutina = { ...base, frecuencia: 'semanal', diasSemana: [1, 4], diaMes: null, inicia: '2027-01-05', termina: '2027-01-18' };
    expect(ocurrenciasEntre(semanal, '2027-01-01', '2027-01-31', LV).map((o) => o.fecha)).toEqual(['2027-01-07', '2027-01-11', '2027-01-14', '2027-01-18']);
    expect(proximasOcurrencias(semanal, '2027-01-12', 5, LV).map((o) => o.fecha)).toEqual(['2027-01-14', '2027-01-18']);
  });

  it('RU03 si cae en día sin trabajo: se queda, se adelanta o se atrasa; la fecha de la rutina no cambia', () => {
    const c = calendarioDe({ dias: [1, 2, 3, 4, 5], inhabiles: ['2027-03-31'] });
    expect(planDe(base, '2027-02-28', c)).toBe('2027-02-28');                                  // respetar: domingo 28
    expect(planDe({ ...base, inhabil: 'anterior' }, '2027-02-28', c)).toBe('2027-02-26');      // viernes 26
    expect(planDe({ ...base, inhabil: 'siguiente' }, '2027-02-28', c)).toBe('2027-03-01');     // lunes 1
    expect(ocurrenciasEntre({ ...base, inhabil: 'siguiente' }, '2027-03-01', '2027-03-31', c)).toEqual([{ fecha: '2027-03-31', plan: '2027-04-01' }]);
    // Sin días laborales no hay a dónde moverla: se queda.
    expect(planDe({ ...base, inhabil: 'anterior' }, '2027-02-28', calendarioDe({ dias: [], inhabiles: [] }))).toBe('2027-02-28');
  });

  it('RU04 lo que le falta a una rutina', () => {
    expect(faltantesDeRutina(base)).toEqual([]);
    expect(faltantesDeRutina({ ...base, frecuencia: 'semanal', diasSemana: [] })).toEqual(['FALTAN_DIAS_DE_RUTINA']);
    expect(faltantesDeRutina({ ...base, diaMes: null })).toEqual(['FALTA_DIA_DEL_MES']);
    expect(faltantesDeRutina({ ...base, termina: '2026-12-31' })).toEqual(['FIN_ANTES_DE_INICIO']);
  });
});
