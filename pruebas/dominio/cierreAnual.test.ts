import { describe, expect, it } from 'vitest';
import { anioTerminado, faltaParaCerrar, metaDelSiguiente, primerDiaParaCerrar } from '../../src/dominio/cierreAnual';

// H06.5 · Cambio de año: las reglas de cuándo se puede cerrar y qué pasa con la meta del año que se abre.
// Casos de docs/CASOS-F06.md, sección 7 (7B y 7C).
describe('H06.5 reglas del cambio de año', () => {
  it('T206 un año se cierra cuando ya terminó, una sola vez y dentro de los años que la base acepta (caso 7B)', () => {
    expect(primerDiaParaCerrar(2027)).toBe('2028-01-01');
    expect(anioTerminado(2027, '2027-12-31')).toBe(false);
    expect(anioTerminado(2027, '2028-01-01')).toBe(true);
    expect(anioTerminado(2027, '2031-06-15')).toBe(true);
    // El último día del año todavía no; el primero del siguiente, ya.
    expect(faltaParaCerrar(2027, '2027-12-31', false)).toBe('ANIO_EN_CURSO');
    expect(faltaParaCerrar(2027, '2028-01-01', false)).toBeNull();
    expect(faltaParaCerrar(2027, '2028-01-04', false)).toBeNull();
    // El año en curso y los que vienen no se cierran.
    expect(faltaParaCerrar(2028, '2028-01-04', false)).toBe('ANIO_EN_CURSO');
    expect(faltaParaCerrar(2029, '2028-01-04', false)).toBe('ANIO_EN_CURSO');
    // Un año atrasado sí se puede cerrar después.
    expect(faltaParaCerrar(2026, '2028-01-04', false)).toBeNull();
    // Una sola vez: «ya cerrado» gana aunque el año haya terminado.
    expect(faltaParaCerrar(2027, '2028-01-04', true)).toBe('ANIO_YA_CERRADO');
    // Fuera de lo que la base acepta, o que no es un año.
    for (const anio of [1999, 2101, 0, -2027, 2027.5, Number.NaN, Number.POSITIVE_INFINITY]) expect(faltaParaCerrar(anio, '2200-01-01', false)).toBe('ANIO_INVALIDO');
    expect(faltaParaCerrar(2000, '2028-01-04', false)).toBeNull();
    expect(faltaParaCerrar(2100, '2101-01-01', false)).toBeNull();
  });

  it('T207 la meta del año que se abre: se prepara igual, no se toca la que ya existe y no se inventa (caso 7C)', () => {
    const con70 = { fijada: true, objetivoPb: 7000 }, sin = { fijada: false, objetivoPb: 7000 };
    expect(metaDelSiguiente(con70, { fijada: false }, 2028, 2100)).toEqual({ que: 'creada', objetivoPb: 7000 });
    expect(metaDelSiguiente({ fijada: true, objetivoPb: 1 }, { fijada: false }, 2028, 2100)).toEqual({ que: 'creada', objetivoPb: 1 });
    expect(metaDelSiguiente(con70, { fijada: true }, 2028, 2100)).toEqual({ que: 'ya_estaba', objetivoPb: null });
    expect(metaDelSiguiente(sin, { fijada: true }, 2028, 2100)).toEqual({ que: 'ya_estaba', objetivoPb: null });
    // Sin meta en el año que se cierra no se inventa una (el 70.00% que trae «sin» es solo el valor de fábrica).
    expect(metaDelSiguiente(sin, { fijada: false }, 2028, 2100)).toEqual({ que: 'sin_meta', objetivoPb: null });
    // El año siguiente queda fuera de los años con meta: no se prepara.
    expect(metaDelSiguiente(con70, { fijada: false }, 2101, 2100)).toEqual({ que: 'sin_meta', objetivoPb: null });
  });
});
