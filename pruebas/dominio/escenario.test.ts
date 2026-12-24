import { describe, expect, it } from 'vitest';
import {
  aMeses, aRitmo, aValorSupuesto, baseDeEscenario, faltaEnSupuestos, resolverEscenario, ritmoEditable, supuestosAlDia, supuestosCambiados, supuestosReales, valorSupuestoEditable,
  type BaseDeEscenario,
} from '../../src/dominio/escenario';

// H06.2 · Escenarios. Los casos de docs/CASOS-F06.md, sección 4, resueltos a mano antes de programar.
const REAL: BaseDeEscenario = { unidad: 'cantidad', partida: 0, meta: 120, actual: 32, transcurridos: 4, totales: 12, curva: null };
const real = supuestosReales(REAL);

describe('escenarios', () => {
  it('T169 sin cambiar nada, el escenario da lo mismo que la proyección real (T19)', () => {
    expect(real).toEqual({ meta: 120, actual: 32, transcurridos: 4, totales: 12, ritmoFuturo: null });
    expect(supuestosCambiados(real, REAL)).toEqual([]);
    const r = resolverEscenario(REAL, real);
    expect(r).toMatchObject({ partida: 0, sentido: 1, meta: 120, logrado: 32, proyectadoComoValor: 96, alcanza: false, porCurva: null });
    expect(r.lineal).toEqual({ transcurridos: 4, totales: 12, restantes: 8, ritmo: 8, proyectado: 96, faltan: 88, necesario: 11, terminado: false, topado: false, alcanza: false });
  });

  it('T170 un supuesto a la vez (4A, 4B, 4C) y varios juntos (4D)', () => {
    // 4A: 11 por mes de aquí en adelante → 32 + 11 × 8 = 120: llega justo.
    const a = { ...real, ritmoFuturo: 11 };
    expect(supuestosCambiados(a, REAL)).toEqual(['ritmoFuturo']);
    expect(resolverEscenario(REAL, a).lineal).toMatchObject({ ritmo: 8, proyectado: 120, faltan: 88, necesario: 11, alcanza: true });
    // 4B: la meta baja a 100 → faltan 68 y 8.5 por mes; a 8 por mes sigue sin llegar.
    const b = { ...real, meta: 100 };
    expect(supuestosCambiados(b, REAL)).toEqual(['meta']);
    expect(resolverEscenario(REAL, b).lineal).toMatchObject({ ritmo: 8, proyectado: 96, faltan: 68, necesario: 8.5, alcanza: false });
    // 4C: hasta marzo (15 meses) → 8 × 15 = 120, 88 entre 11 meses = 8.
    const c = { ...real, totales: 15 };
    expect(resolverEscenario(REAL, c).lineal).toMatchObject({ restantes: 11, proyectado: 120, faltan: 88, necesario: 8, alcanza: true });
    // 4D: ya llevara 40, meta 150, a 12 por mes → 136; faltan 110; 13.75 por mes.
    const d = { ...real, actual: 40, meta: 150, ritmoFuturo: 12 };
    expect(supuestosCambiados(d, REAL)).toEqual(['meta', 'actual', 'ritmoFuturo']);
    expect(resolverEscenario(REAL, d)).toMatchObject({ logrado: 40, meta: 150, proyectadoComoValor: 136, alcanza: false });
    expect(resolverEscenario(REAL, d).lineal).toMatchObject({ ritmo: 10, proyectado: 136, faltan: 110, necesario: 13.75 });
    // Los datos reales que entraron siguen iguales: la regla no cambia lo que recibe.
    expect(REAL).toEqual({ unidad: 'cantidad', partida: 0, meta: 120, actual: 32, transcurridos: 4, totales: 12, curva: null });
  });

  it('T171 sobre un objetivo sin datos (4E), con una meta que es bajar y con curva', () => {
    // 4E: sin lecturas; se supone «voy en 10, en 2 de 12».
    const sinDatos: BaseDeEscenario = { ...REAL, actual: null, transcurridos: 0 };
    expect(supuestosReales(sinDatos)).toEqual({ meta: 120, actual: 0, transcurridos: 0, totales: 12, ritmoFuturo: null });
    expect(resolverEscenario(sinDatos, supuestosReales(sinDatos)).lineal).toMatchObject({ ritmo: null, proyectado: null, faltan: 120, necesario: 10 });
    expect(resolverEscenario(sinDatos, { ...supuestosReales(sinDatos), actual: 10, transcurridos: 2 }).lineal).toMatchObject({ ritmo: 5, proyectado: 60, faltan: 110, necesario: 11, alcanza: false });
    // Bajar de 20 a 8: va en 17. «¿Y si bajo 2 por mes?» → 17 − 2 × 9 = −1: llega, y como el indicador no baja de cero se queda en 0.
    const baja: BaseDeEscenario = { unidad: 'cantidad', partida: 20, meta: 8, actual: 17, transcurridos: 3, totales: 12, curva: null };
    const r = resolverEscenario(baja, { ...supuestosReales(baja), ritmoFuturo: 2 });
    expect(r).toMatchObject({ sentido: -1, meta: 12, logrado: 3, proyectadoComoValor: 0, alcanza: true });
    expect(r.lineal).toMatchObject({ proyectado: 20, faltan: 9, necesario: 1, topado: true });
    // Con curva: se conserva mientras no cambien los meses ni se ponga un ritmo propio.
    const curva = [500, 500, 500, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 500];
    const conCurva: BaseDeEscenario = { ...REAL, curva };
    expect(resolverEscenario(conCurva, real).porCurva).toMatchObject({ planeado: 30, desvio: 2, proyectado: 128 });
    expect(resolverEscenario(conCurva, { ...real, meta: 100 }).porCurva).toMatchObject({ planeado: 25, desvio: 7, proyectado: 128 });
    expect(resolverEscenario(conCurva, { ...real, totales: 15 }).porCurva).toBeNull();
    expect(resolverEscenario(conCurva, { ...real, ritmoFuturo: 11 }).porCurva).toBeNull();
    // Sin meta (crédito sin estimado): hay ritmo y proyectado; no hay «faltan».
    const sinMeta: BaseDeEscenario = { unidad: 'dinero', partida: 0, meta: null, actual: 24_000_000, transcurridos: 4, totales: 12, curva: null };
    expect(resolverEscenario(sinMeta, supuestosReales(sinMeta)).lineal).toMatchObject({ ritmo: 6_000_000, proyectado: 72_000_000, faltan: null, necesario: null, alcanza: null });
    expect(resolverEscenario(sinMeta, { ...supuestosReales(sinMeta), meta: 84_000_000 }).lineal).toMatchObject({ faltan: 60_000_000, necesario: 7_500_000, alcanza: false });
  });

  it('T172 supuestos que no se calculan (4F)', () => {
    expect(faltaEnSupuestos(real, REAL)).toEqual([]);
    expect(faltaEnSupuestos({ ...real, transcurridos: 13 }, REAL)).toEqual(['MESES_TRANSCURRIDOS_INVALIDOS']);
    expect(faltaEnSupuestos({ ...real, transcurridos: -1 }, REAL)).toEqual(['MESES_TRANSCURRIDOS_INVALIDOS']);
    expect(faltaEnSupuestos({ ...real, transcurridos: 2.5 }, REAL)).toEqual(['MESES_TRANSCURRIDOS_INVALIDOS']);
    expect(faltaEnSupuestos({ ...real, totales: 0 }, REAL)).toEqual(['MESES_TOTALES_INVALIDOS']);
    expect(faltaEnSupuestos({ ...real, totales: 601 }, REAL)).toEqual(['MESES_TOTALES_INVALIDOS']);
    expect(faltaEnSupuestos({ ...real, meta: 0 }, REAL)).toEqual(['META_IGUAL_A_PARTIDA']);
    expect(faltaEnSupuestos({ ...real, ritmoFuturo: -1 }, REAL)).toEqual(['SUPUESTO_INVALIDO']);
    expect(faltaEnSupuestos({ ...real, ritmoFuturo: Number.POSITIVE_INFINITY }, REAL)).toEqual(['SUPUESTO_INVALIDO']);
    expect(faltaEnSupuestos({ ...real, actual: 1.5 }, REAL)).toEqual(['SUPUESTO_INVALIDO']);
    expect(faltaEnSupuestos({ ...real, meta: Number.NaN }, REAL)).toEqual(['SUPUESTO_INVALIDO']);
    expect(faltaEnSupuestos({ ...real, ritmoFuturo: 8.5, meta: null }, REAL)).toEqual([]);
    // 12 de 12: ya no quedan meses; el ritmo propio no cambia el resultado final.
    expect(resolverEscenario(REAL, { ...real, transcurridos: 12, ritmoFuturo: 50 }).lineal).toMatchObject({ terminado: true, proyectado: 32, necesario: null });
  });

  it('T179 poner al día un escenario: lo que cambió a propósito se queda; lo demás toma los datos de hoy', () => {
    const hoy: BaseDeEscenario = { ...REAL, actual: 90, transcurridos: 6 };
    // «Si hago 11 por mes», guardado con 32 en 4 meses → hoy son 90 en 6 meses, y sigue siendo 11 por mes.
    expect(supuestosAlDia({ ...real, ritmoFuturo: 11 }, REAL, hoy)).toEqual({ meta: 120, actual: 90, transcurridos: 6, totales: 12, ritmoFuturo: 11 });
    // «Si la meta fuera 100» conserva su meta. «Si ya llevara 40» conserva sus 40.
    expect(supuestosAlDia({ ...real, meta: 100 }, REAL, hoy)).toEqual({ meta: 100, actual: 90, transcurridos: 6, totales: 12, ritmoFuturo: null });
    expect(supuestosAlDia({ ...real, actual: 40 }, REAL, hoy)).toEqual({ meta: 120, actual: 40, transcurridos: 6, totales: 12, ritmoFuturo: null });
    // Sin cambios en los datos, queda igual.
    expect(supuestosAlDia({ ...real, totales: 15 }, REAL, REAL)).toEqual({ ...real, totales: 15 });
  });

  it('T180 los supuestos se escriben y se leen según la unidad', () => {
    expect(aRitmo('11', 'cantidad')).toBe(11);
    expect(aRitmo('8.5', 'cantidad')).toBe(8.5);
    expect(aRitmo('1,250', 'cantidad')).toBe(1250);
    expect(aRitmo('8.555', 'cantidad')).toBeNull();
    expect(aRitmo('-1', 'cantidad')).toBeNull();
    expect(aRitmo('once', 'cantidad')).toBeNull();
    expect(aRitmo('75,000', 'dinero')).toBe(7_500_000);
    expect(aRitmo('2.5', 'porcentaje')).toBe(250);
    expect(aValorSupuesto('100', 'cantidad')).toBe(100);
    expect(aValorSupuesto('-3', 'cantidad')).toBe(-3);
    expect(aValorSupuesto('-3', 'dinero')).toBeNull();
    expect(aValorSupuesto('840,000', 'dinero')).toBe(84_000_000);
    expect(aValorSupuesto('62.5', 'porcentaje')).toBe(6250);
    expect(aValorSupuesto('', 'cantidad')).toBeNull();
    expect(aMeses('12')).toBe(12);
    expect(aMeses('1.5')).toBeNull();
    expect(aMeses('-1')).toBeNull();
    expect(valorSupuestoEditable(-3, 'cantidad')).toBe('-3');
    expect(valorSupuestoEditable(84_000_000, 'dinero')).toBe('840,000');
    expect(valorSupuestoEditable(6250, 'porcentaje')).toBe('62.5');
    expect(ritmoEditable(8.5, 'cantidad')).toBe('8.5');
    expect(ritmoEditable(7_500_000, 'dinero')).toBe('75,000');
    expect(ritmoEditable(250, 'porcentaje')).toBe('2.5');
  });

  it('T173 de los números de una proyección a los datos reales como se leen en el objetivo', () => {
    expect(baseDeEscenario({ unidad: 'cantidad', partida: 20, sentido: -1, meta: 12, logrado: 3, sinDatos: null, transcurridos: 3, totales: 12, curva: null }))
      .toEqual({ unidad: 'cantidad', partida: 20, meta: 8, actual: 17, transcurridos: 3, totales: 12, curva: null });
    expect(baseDeEscenario({ unidad: 'dinero', partida: 0, sentido: 1, meta: null, logrado: 0, sinDatos: 'sin_mediciones', transcurridos: 0, totales: 12, curva: { pesos: [10_000] } }))
      .toEqual({ unidad: 'dinero', partida: 0, meta: null, actual: null, transcurridos: 0, totales: 12, curva: [10_000] });
  });
});
