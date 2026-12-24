import { describe, expect, it } from 'vitest';
import { mesesDeUnMesAOtro } from '../../src/dominio/fechas';
import { comoValor, curvaDeHitos, curvaGuardada, desdeLaPartida, faltaEnCurva, mesesDelPeriodo, proyeccionLineal, proyeccionPorCurva } from '../../src/dominio/proyeccion';

// H06.1 · Proyección lineal y por curva planeada. Cada caso es el de docs/CASOS-F06.md, resuelto a mano antes de programar.
describe('proyección', () => {
  it('T19 meta 120, 32 logrados en 4 de 12 meses: ritmo 8, 96 proyectados, faltan 88 y 11 por mes', () => {
    expect(proyeccionLineal({ meta: 120, logrado: 32, transcurridos: 4, totales: 12 }))
      .toEqual({ transcurridos: 4, totales: 12, restantes: 8, ritmo: 8, proyectado: 96, faltan: 88, necesario: 11, terminado: false, topado: false, alcanza: false });
  });

  it('T155 línea recta: va sobrado, con decimales, sin meses restantes (resultado final), una meta que es bajar y «sin datos»', () => {
    // 1B
    expect(proyeccionLineal({ meta: 120, logrado: 90, transcurridos: 6, totales: 12 })).toMatchObject({ ritmo: 15, proyectado: 180, faltan: 30, necesario: 5, alcanza: true });
    // 1C: los decimales se redondean a dos, al final; 25 ÷ 3 × 12 da 100 justo y alcanza. Lo necesario va hacia arriba: 75 ÷ 9 = 8.333… → 8.34.
    expect(proyeccionLineal({ meta: 100, logrado: 25, transcurridos: 3, totales: 12 })).toMatchObject({ ritmo: 8.33, proyectado: 100, faltan: 75, necesario: 8.34, alcanza: true });
    // 1D: sin meses restantes muestra el resultado final.
    expect(proyeccionLineal({ meta: 120, logrado: 110, transcurridos: 12, totales: 12 })).toEqual({ transcurridos: 12, totales: 12, restantes: 0, ritmo: 9.17, proyectado: 110, faltan: 10, necesario: null, terminado: true, topado: false, alcanza: false });
    expect(proyeccionLineal({ meta: 120, logrado: 125, transcurridos: 12, totales: 12 })).toMatchObject({ proyectado: 125, faltan: 0, necesario: null, terminado: true, alcanza: true });
    expect(proyeccionLineal({ meta: 120, logrado: 110, transcurridos: 15, totales: 12 })).toMatchObject({ transcurridos: 12, restantes: 0, terminado: true });
    // 1E: sin meses transcurridos no hay ritmo ni proyectado (no es 0); sí se sabe cuánto hace falta por mes.
    expect(proyeccionLineal({ meta: 120, logrado: 0, transcurridos: 0, totales: 12 })).toEqual({ transcurridos: 0, totales: 12, restantes: 12, ritmo: null, proyectado: null, faltan: 120, necesario: 10, terminado: false, topado: false, alcanza: null });
    // 1E.3: sin meta hay ritmo y proyectado, pero no «faltan» ni «necesario».
    expect(proyeccionLineal({ meta: null, logrado: 240, transcurridos: 4, totales: 12 })).toMatchObject({ ritmo: 60, proyectado: 720, faltan: null, necesario: null, alcanza: null });
    // 1F: la meta es bajar de 20 a 8 y va en 17.
    const baja = desdeLaPartida(20, 8, 17);
    expect(baja).toEqual({ logrado: 3, meta: 12, sentido: -1 });
    const p = proyeccionLineal({ ...baja, transcurridos: 3, totales: 12 });
    expect(p).toMatchObject({ ritmo: 1, proyectado: 12, faltan: 9, necesario: 1, alcanza: true });
    expect(comoValor(20, baja.sentido, p.proyectado!)).toBe(8);
    expect(desdeLaPartida(20, 120, 52)).toEqual({ logrado: 32, meta: 100, sentido: 1 });
    expect(comoValor(20, 1, 96)).toBe(116);
    // Un escenario puede decir el ritmo de aquí en adelante: 32 + 12 × 8 = 128.
    expect(proyeccionLineal({ meta: 120, logrado: 32, transcurridos: 4, totales: 12, ritmoFuturo: 12 })).toMatchObject({ ritmo: 8, proyectado: 128, necesario: 11, alcanza: true });
    // Retroceder también se proyecta: no se esconde.
    expect(proyeccionLineal({ meta: 100, logrado: -6, transcurridos: 3, totales: 12 })).toMatchObject({ ritmo: -2, proyectado: -24, faltan: 106, alcanza: false });
  });

  it('T156 curva escrita (2A): planeado 30, desvío +2, proyectado 128 y lo necesario de cada mes según su peso', () => {
    const curva = [500, 500, 500, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 500];
    expect(faltaEnCurva(curva, 12)).toEqual([]);
    const c = proyeccionPorCurva({ meta: 120, logrado: 32, transcurridos: 4, totales: 12 }, curva);
    expect(c).toMatchObject({ planeadoPb: 2500, planeado: 30, desvio: 2, proyectado: 128, alcanza: true });
    expect(c.necesarioPorMes).toEqual([11.73, 11.73, 11.73, 11.73, 11.73, 11.73, 11.73, 5.87]);
    // La línea recta, con los mismos datos, dice 96: cambia el supuesto, no la cuenta.
    expect(proyeccionLineal({ meta: 120, logrado: 32, transcurridos: 4, totales: 12 }).proyectado).toBe(96);
    // Sin meses restantes: el resultado final.
    expect(proyeccionPorCurva({ meta: 120, logrado: 110, transcurridos: 12, totales: 12 }, curva)).toMatchObject({ planeadoPb: 10000, planeado: 120, desvio: -10, proyectado: 110, necesarioPorMes: [], alcanza: false });
    // Sin meta: no hay planeado ni desvío.
    expect(proyeccionPorCurva({ meta: null, logrado: 32, transcurridos: 4, totales: 12 }, curva)).toMatchObject({ planeado: null, desvio: null, proyectado: 128, necesarioPorMes: [], alcanza: null });
  });

  it('T157 la curva de los hitos (2B): va en el plan aunque la línea recta diga que no llega', () => {
    const hitos = [{ fecha: '2027-02-28', pesoPb: 2000 }, { fecha: '2027-06-30', pesoPb: 3000 }, { fecha: '2027-09-30', pesoPb: 3000 }, { fecha: '2027-12-15', pesoPb: 2000 }];
    const curva = curvaDeHitos(hitos, '2027-01', 12)!;
    expect(curva).toEqual([0, 2000, 0, 0, 0, 3000, 0, 0, 3000, 0, 0, 2000]);
    const datos = { meta: 10000, logrado: 2000, transcurridos: 4, totales: 12 };
    expect(proyeccionPorCurva(datos, curva)).toMatchObject({ planeadoPb: 2000, planeado: 2000, desvio: 0, proyectado: 10000, alcanza: true });
    expect(proyeccionLineal(datos)).toMatchObject({ ritmo: 500, proyectado: 6000, alcanza: false });
    // Sin fecha o después del corte pesa en el último mes; antes del inicio, en el primero.
    expect(curvaDeHitos([{ fecha: null, pesoPb: 4000 }, { fecha: '2028-03-01', pesoPb: 1000 }, { fecha: '2026-11-20', pesoPb: 5000 }], '2027-01', 3)).toEqual([5000, 0, 5000]);
    // Sin hitos, o con pesos que no suman 100 %, no hay curva.
    expect(curvaDeHitos([], '2027-01', 12)).toBeNull();
    expect(curvaDeHitos([{ fecha: '2027-02-28', pesoPb: 2000 }], '2027-01', 12)).toBeNull();
  });

  it('T158 sin datos y curvas que no se guardan (2C)', () => {
    // Lo planeado a la fecha es 0: el proyectado por curva es «sin datos», no una división entre cero.
    const c = proyeccionPorCurva({ meta: 80, logrado: 5, transcurridos: 1, totales: 4 }, [0, 0, 5000, 5000]);
    expect(c).toMatchObject({ planeadoPb: 0, planeado: 0, desvio: 5, proyectado: null, alcanza: null });
    expect(c.necesarioPorMes).toEqual([0, 37.5, 37.5]);
    // Todo el peso ya pasó: lo que falta se reparte parejo entre los meses que quedan.
    expect(proyeccionPorCurva({ meta: 80, logrado: 20, transcurridos: 2, totales: 4 }, [5000, 5000, 0, 0]).necesarioPorMes).toEqual([30, 30]);
    expect(faltaEnCurva([5000, 4000], 2)).toEqual(['CURVA_NO_SUMA']);
    expect(faltaEnCurva([5000, 5000], 3)).toEqual(['CURVA_NO_CORRESPONDE']);
    expect(faltaEnCurva([10000.5, -0.5], 2)).toEqual(['PESO_INVALIDO']);
    expect(faltaEnCurva([-1, 10001], 2)).toEqual(['PESO_INVALIDO']);
    expect(faltaEnCurva([], 0)).toEqual(['CURVA_NO_CORRESPONDE']);
    // La curva guardada deja de servir si el objetivo cambió de meses, o si no es una lista de números.
    expect(curvaGuardada('[5000,5000]', 2)).toEqual([5000, 5000]);
    expect(curvaGuardada('[5000,5000]', 3)).toBeNull();
    expect(curvaGuardada('{"a":1}', 2)).toBeNull();
    expect(curvaGuardada('no es json', 2)).toBeNull();
    expect(curvaGuardada(null, 2)).toBeNull();
  });

  it('T159 los meses de un objetivo: se cuentan los dos extremos', () => {
    expect(mesesDeUnMesAOtro('2027-01', '2027-04')).toBe(4);
    expect(mesesDeUnMesAOtro('2027-01', '2027-12')).toBe(12);
    expect(mesesDeUnMesAOtro('2027-11', '2028-02')).toBe(4);
    expect(mesesDeUnMesAOtro('2027-05', '2027-05')).toBe(1);
    expect(mesesDeUnMesAOtro('2027-05', '2027-04')).toBe(0);
    expect(mesesDelPeriodo('2027-11', 4)).toEqual(['2027-11', '2027-12', '2028-01', '2028-02']);
    expect(mesesDelPeriodo('2027-01', 0)).toEqual([]);
  });
});
