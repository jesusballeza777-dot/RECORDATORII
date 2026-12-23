import { describe, expect, it } from 'vitest';
import { calendarioDe, esLaboral } from '../../src/dominio/calendario';
import { faltaEnInicio, faltaEnJornada, jornadasDelPiloto, mediana, resumenDelPiloto, REQUISITOS, type JornadaMedida } from '../../src/dominio/piloto';

// H03.10 · Preparar el piloto (16.6 y 17.1). Lunes 4 de enero de 2027. Datos ficticios.
const semana = calendarioDe({ dias: [1, 2, 3, 4, 5], inhabiles: ['2027-01-06'] });
const laboral = (d: string) => esLaboral(d, semana);
const DIEZ = jornadasDelPiloto('2027-01-04', laboral);
const jornada = (fecha: string, cambios: Partial<JornadaMedida> = {}): JornadaMedida => ({ fecha, usada: true, capturas: [], revisionMin: null, ...cambios });
const estados = (r: ReturnType<typeof resumenDelPiloto>) => Object.fromEntries(r.medidas.map((m) => [m.medida, [m.valor, m.estado]]));

describe('H03.10 reglas del piloto', () => {
  it('PL01 el piloto son diez jornadas de trabajo: se saltan fines de semana y días inhábiles', () => {
    expect(DIEZ).toEqual(['2027-01-04', '2027-01-05', '2027-01-07', '2027-01-08', '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15', '2027-01-18']);
    expect(jornadasDelPiloto('2027-01-09', laboral)[0]).toBe('2027-01-11');                 // empezar en sábado cuenta desde el lunes
    expect(jornadasDelPiloto('2027-01-04', () => false)).toEqual([]);                        // sin días laborales no hay piloto
    expect(REQUISITOS).toHaveLength(7);                                                      // los siete del 17.1
  });

  it('PL02 la mediana: el de en medio; con cantidad par, el promedio de los dos de en medio; sin valores, nada', () => {
    expect(mediana([])).toBeNull();
    expect(mediana([7])).toBe(7);
    expect(mediana([12, 4, 9])).toBe(9);
    expect(mediana([9, 12, 4, 8])).toBe(8.5);
    expect(mediana([6, 6, 6, 300])).toBe(6);                                                 // una captura olvidada abierta no mueve la mediana
  });

  it('PL03 antes de empezar nada tiene datos; en curso cada medida se compara con su meta del 16.6', () => {
    const antes = resumenDelPiloto({ jornadas: DIEZ.map((f) => jornada(f, { usada: false })), hoy: '2027-01-03', omitidos: 0, duplicados: 0, perdidas: 0 });
    expect(antes.medidas.map((m) => m.estado)).toEqual(['sin_datos', 'sin_datos', 'sin_datos', 'sin_datos', 'sin_datos', 'sin_datos']);
    expect([antes.transcurridas, antes.usadas, antes.terminado]).toEqual([0, 0, false]);

    const jornadas = DIEZ.map((f, i) => jornada(f, i === 0 ? { capturas: [8, 12, 9], revisionMin: 4 } : i === 1 ? { capturas: [10], revisionMin: 7 } : { usada: false }));
    const r = resumenDelPiloto({ jornadas, hoy: '2027-01-05', omitidos: 0, duplicados: 0, perdidas: 0 });
    expect(estados(r)).toEqual({
      captura: [9.5, 'cumple'], revision: [5.5, 'no_cumple'], omitidos: [0, 'cumple'], duplicados: [0, 'cumple'], perdidas: [0, 'cumple'], jornadas: [2, 'en_curso'],
    });
    expect([r.transcurridas, r.usadas, r.terminado]).toEqual([2, 2, false]);
    // Lo de días que no han llegado no cuenta.
    const futuro = jornadas.map((j, i) => (i === 5 ? { ...j, capturas: [500] } : j));
    expect(estados(resumenDelPiloto({ jornadas: futuro, hoy: '2027-01-05', omitidos: 0, duplicados: 0, perdidas: 0 })).captura).toEqual([9.5, 'cumple']);
    // Una falla basta.
    const fallas = estados(resumenDelPiloto({ jornadas, hoy: '2027-01-05', omitidos: 1, duplicados: 2, perdidas: 1 }));
    expect([fallas.omitidos, fallas.duplicados, fallas.perdidas]).toEqual([[1, 'no_cumple'], [2, 'no_cumple'], [1, 'no_cumple']]);
    expect(estados(resumenDelPiloto({ jornadas: jornadas.map((j) => ({ ...j, capturas: [11] })), hoy: '2027-01-05', omitidos: 0, duplicados: 0, perdidas: 0 })).captura).toEqual([11, 'no_cumple']);
  });

  it('PL04 jornadas usadas: 9 de 10 cumple; con dos jornadas terminadas sin uso ya no se puede; hoy todavía cuenta', () => {
    const con = (usadas: boolean[], hoy: string) => estados(resumenDelPiloto({ jornadas: DIEZ.map((f, i) => jornada(f, { usada: usadas[i] ?? false })), hoy, omitidos: 0, duplicados: 0, perdidas: 0 })).jornadas;
    const si = true, no = false;
    expect(con([si, no], '2027-01-05')).toEqual([1, 'en_curso']);                            // hoy (martes) aún puede usarse
    expect(con([si, no, si], '2027-01-07')).toEqual([2, 'en_curso']);                        // una sin uso: todavía alcanza para 9
    expect(con([si, no, no, si], '2027-01-08')).toEqual([2, 'no_cumple']);                   // dos sin uso: ya no
    expect(con([si, si, si, si, si, si, si, si, si, no], '2027-01-18')).toEqual([9, 'cumple']);
    expect(con([si, si, si, si, si, si, si, si, no, si], '2027-01-19')).toEqual([9, 'cumple']);
    const fin = resumenDelPiloto({ jornadas: DIEZ.map((f) => jornada(f)), hoy: '2027-01-19', omitidos: 0, duplicados: 0, perdidas: 0 });
    expect([fin.transcurridas, fin.usadas, fin.terminado]).toEqual([10, 10, true]);
    expect(resumenDelPiloto({ jornadas: DIEZ.map((f) => jornada(f)), hoy: '2027-01-18', omitidos: 0, duplicados: 0, perdidas: 0 }).terminado).toBe(false);   // el último día aún corre
  });

  it('PL05 qué no se anota: una jornada que no es del piloto o que no ha llegado, minutos imposibles, un inicio demasiado lejos', () => {
    const falta = (fecha: string, revisionMin: number | null, hoy = '2027-01-08') => faltaEnJornada({ fecha, revisionMin }, DIEZ, hoy);
    expect(falta('2027-01-05', 4)).toBeNull();
    expect(falta('2027-01-08', null)).toBeNull();                                            // hoy, solo con nota
    expect(falta('2027-01-06', 4)).toBe('JORNADA_FUERA_DEL_PILOTO');                          // día inhábil
    expect(falta('2027-01-09', 4)).toBe('JORNADA_FUERA_DEL_PILOTO');                          // sábado
    expect(falta('2027-01-11', 4)).toBe('JORNADA_FUTURA');
    expect([falta('2027-01-05', -1), falta('2027-01-05', 601), falta('2027-01-05', 2.5)]).toEqual(['MINUTOS_INVALIDOS', 'MINUTOS_INVALIDOS', 'MINUTOS_INVALIDOS']);
    expect(falta('2027-01-05', 0)).toBeNull();
    expect(faltaEnJornada({ fecha: '2027-01-05', revisionMin: 4 }, [], '2027-01-08')).toBe('PILOTO_SIN_EMPEZAR');
    expect(faltaEnInicio('2027-01-04', '2027-01-04')).toBeNull();
    expect(faltaEnInicio('2026-12-04', '2027-01-04')).toBeNull();                             // 31 días atrás
    expect(faltaEnInicio('2026-12-03', '2027-01-04')).toBe('INICIO_DE_PILOTO_INVALIDO');
    expect(faltaEnInicio('2027-03-05', '2027-01-04')).toBeNull();                             // 60 días adelante
    expect(faltaEnInicio('2027-03-06', '2027-01-04')).toBe('INICIO_DE_PILOTO_INVALIDO');
  });
});
