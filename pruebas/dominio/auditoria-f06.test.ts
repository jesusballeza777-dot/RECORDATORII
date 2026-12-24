import { describe, expect, it } from 'vitest';
import { resolverEscenario, ritmoQueAlcanza, supuestosReales, type BaseDeEscenario } from '../../src/dominio/escenario';
import { diasDelInforme } from '../../src/dominio/informe';
import { diaDeInicio, faltaEnObjetivo, MAXIMO_DE_UNIDAD, objetivoLimpio } from '../../src/dominio/plan';
import { limitesDeLogro, proyeccionLineal, proyeccionPorCurva } from '../../src/dominio/proyeccion';

// Auditoría de F06: lo que encontró la revisión independiente, cada cosa con su prueba. Casos de docs/CASOS-F06.md, sección 8.
describe('auditoría de F06: reglas', () => {
  it('T214 lo necesario por mes va hacia arriba: con ese ritmo sí se llega, y lo exacto se queda exacto', () => {
    // 8A: meta 100, 25 en 3 de 12. 75 ÷ 9 = 8.333…; con 8.33 se llegaba a 99.97. Ahora 8.34.
    const p = proyeccionLineal({ meta: 100, logrado: 25, transcurridos: 3, totales: 12 });
    expect(p.necesario).toBe(8.34);
    expect(proyeccionLineal({ meta: 100, logrado: 25, transcurridos: 3, totales: 12, ritmoFuturo: p.necesario })).toMatchObject({ proyectado: 100.06, alcanza: true });
    expect(proyeccionLineal({ meta: 100, logrado: 25, transcurridos: 3, totales: 12, ritmoFuturo: 8.33 })).toMatchObject({ proyectado: 99.97, alcanza: false });
    // Lo que divide exacto no sube: 88 ÷ 8 = 11, 30 ÷ 6 = 5, 1 ÷ 4 = 0.25, y los decimales de la máquina no inventan un centésimo.
    expect(proyeccionLineal({ meta: 120, logrado: 32, transcurridos: 4, totales: 12 }).necesario).toBe(11);
    expect(proyeccionLineal({ meta: 120, logrado: 90, transcurridos: 6, totales: 12 }).necesario).toBe(5);
    expect(proyeccionLineal({ meta: 1, logrado: 0, transcurridos: 0, totales: 4 }).necesario).toBe(0.25);
    expect(proyeccionLineal({ meta: 0.3, logrado: 0, transcurridos: 0, totales: 3 }).necesario).toBe(0.1);
    // En el campo del escenario: en pesos y en porcentaje sube al centavo o a la centésima de punto; en cantidades va tal cual.
    expect(ritmoQueAlcanza(8.34, 'cantidad')).toBe('8.34');
    expect(ritmoQueAlcanza(714.29, 'porcentaje')).toBe('7.15');
    expect(ritmoQueAlcanza(75_000_00, 'dinero')).toBe('75,000');
    expect(ritmoQueAlcanza(75_000_00.4, 'dinero')).toBe('75,000.01');
    // 8B: crédito en porcentaje de 20.00 % a 70.00 %, va en 20.00 % en 5 de 12: 5000 ÷ 7 = 714.29 puntos base por mes.
    const base: BaseDeEscenario = { unidad: 'porcentaje', partida: 2000, meta: 7000, actual: 2000, transcurridos: 5, totales: 12, curva: null };
    const necesario = resolverEscenario(base, supuestosReales(base)).lineal.necesario!;
    expect(necesario).toBe(714.29);
    expect(resolverEscenario(base, { ...supuestosReales(base), ritmoFuturo: 715 })).toMatchObject({ alcanza: true, proyectadoComoValor: 7005 });
    expect(resolverEscenario(base, { ...supuestosReales(base), ritmoFuturo: 714 })).toMatchObject({ alcanza: false, proyectadoComoValor: 6998 });
  });

  it('T215 en el último mes todavía no hay «resultado final»: lo hay cuando ya no quedan meses y ya pasó el corte', () => {
    // 8C: meta 120, va en 110, la última lectura es de diciembre y hoy es 15 de diciembre (el corte es el 31).
    const enCurso = proyeccionLineal({ meta: 120, logrado: 110, transcurridos: 12, totales: 12, enCurso: true });
    expect(enCurso).toMatchObject({ restantes: 0, terminado: false, proyectado: 110, faltan: 10, necesario: null, alcanza: false });
    // El 4 de enero ya pasó el corte: ahora sí es el resultado final.
    expect(proyeccionLineal({ meta: 120, logrado: 110, transcurridos: 12, totales: 12, enCurso: false })).toMatchObject({ terminado: true, proyectado: 110, alcanza: false });
    expect(proyeccionLineal({ meta: 120, logrado: 110, transcurridos: 12, totales: 12 }).terminado).toBe(true);
    // Mientras queden meses, «en curso» no cambia nada.
    expect(proyeccionLineal({ meta: 120, logrado: 32, transcurridos: 4, totales: 12, enCurso: true })).toEqual(proyeccionLineal({ meta: 120, logrado: 32, transcurridos: 4, totales: 12 }));
    // En un escenario pasa igual.
    const base: BaseDeEscenario = { unidad: 'cantidad', partida: 0, meta: 120, actual: 110, transcurridos: 12, totales: 12, curva: null };
    expect(resolverEscenario(base, supuestosReales(base), true).lineal.terminado).toBe(false);
    expect(resolverEscenario(base, supuestosReales(base), false).lineal.terminado).toBe(true);
  });

  it('T216 lo proyectado no se sale de lo que puede valer el indicador, y se avisa', () => {
    // 8D: porcentaje de 20 % a 80 %; va en 60 % en 2 de 12 meses. La cuenta da 20 + 40 ÷ 2 × 12 = 260 %: se queda en 100 %.
    const sube = limitesDeLogro(2000, 1, MAXIMO_DE_UNIDAD.porcentaje);
    expect(sube).toEqual({ minimo: -2000, maximo: 8000 });
    expect(proyeccionLineal({ meta: 6000, logrado: 4000, transcurridos: 2, totales: 12, limites: sube })).toMatchObject({ proyectado: 8000, topado: true, alcanza: true });
    expect(proyeccionLineal({ meta: 6000, logrado: 4000, transcurridos: 2, totales: 12 })).toMatchObject({ proyectado: 24_000, topado: false });
    // 8E: días de respuesta de 30 a 10; va en 20 en 2 de 12. La cuenta da 30 − 60 = −30 días: se queda en 0.
    const baja = limitesDeLogro(30, -1, MAXIMO_DE_UNIDAD.cantidad);
    expect(baja.maximo).toBe(30);
    expect(proyeccionLineal({ meta: 20, logrado: 10, transcurridos: 2, totales: 12, limites: baja })).toMatchObject({ proyectado: 30, topado: true, alcanza: true });
    // Lo que cabe no se toca, y lo ya logrado al terminar tampoco (es un dato, no una cuenta).
    expect(proyeccionLineal({ meta: 6000, logrado: 1000, transcurridos: 4, totales: 12, limites: sube })).toMatchObject({ proyectado: 3000, topado: false, alcanza: false });
    expect(proyeccionLineal({ meta: 6000, logrado: 9000, transcurridos: 12, totales: 12, limites: sube })).toMatchObject({ proyectado: 9000, topado: false });
    // Por curva pasa igual: 4000 con el 10 % planeado daría 40 000.
    expect(proyeccionPorCurva({ meta: 6000, logrado: 4000, transcurridos: 1, totales: 2, limites: sube }, [1000, 9000]).proyectado).toBe(8000);
    // Un escenario puede suponer a propósito una meta fuera del rango: el rango se ensancha hasta ahí y no más.
    const base: BaseDeEscenario = { unidad: 'porcentaje', partida: 2000, meta: 8000, actual: 6000, transcurridos: 2, totales: 12, curva: null };
    expect(resolverEscenario(base, supuestosReales(base))).toMatchObject({ proyectadoComoValor: 10_000, alcanza: true });
    expect(resolverEscenario(base, supuestosReales(base)).lineal.topado).toBe(true);
    expect(resolverEscenario(base, { ...supuestosReales(base), meta: 15_000 })).toMatchObject({ proyectadoComoValor: 15_000, alcanza: true });
  });

  it('T217 un objetivo puede decir cuándo empieza; sin eso, cuenta desde el día en que se creó', () => {
    expect(diaDeInicio('2027-01-01', '2026-12-24')).toBe('2027-01-01');
    expect(diaDeInicio(null, '2026-12-24')).toBe('2026-12-24');
    expect(diaDeInicio(undefined, '2026-12-24')).toBe('2026-12-24');
    const o = { nombre: 'Visitas 2027', indicador: 'Visitas hechas', unidad: 'cantidad' as const, fuente: 'manual' as const, base: 0, meta: 120, corte: '2027-12-31', anio: null };
    expect(faltaEnObjetivo(objetivoLimpio({ ...o, inicio: '2027-01-01' }))).toEqual([]);
    expect(faltaEnObjetivo(objetivoLimpio({ ...o, inicio: '2027-12-31' }))).toEqual([]);
    expect(faltaEnObjetivo(objetivoLimpio({ ...o, inicio: '2028-01-01' }))).toEqual(['INICIO_DESPUES_DEL_CORTE']);
    expect(faltaEnObjetivo(objetivoLimpio({ ...o, inicio: '2027-02-30' }))).toEqual(['FECHA_INVALIDA']);
    expect(objetivoLimpio(o).inicio).toBeNull();
    // El de crédito no lo usa: su periodo es su año.
    expect(objetivoLimpio({ ...o, fuente: 'credito', unidad: 'porcentaje', meta: null, inicio: '2027-03-01' })).toMatchObject({ inicio: null, anio: 2027 });
  });

  it('T218 los informes van de 2000 a 2200, del mes o del año', () => {
    expect(diasDelInforme('mensual', '2027-03')).toMatchObject({ desde: '2027-03-01', hasta: '2027-03-31' });
    expect(diasDelInforme('mensual', '2000-01')).not.toBeNull();
    expect(diasDelInforme('mensual', '2200-12')).not.toBeNull();
    for (const malo of ['0001-01', '1999-12', '2201-01', '2027-13', '2027-3', 'abcd-01', '']) expect(diasDelInforme('mensual', malo), malo).toBeNull();
    expect(diasDelInforme('anual', '2000')).not.toBeNull();
    for (const malo of ['1999', '2201', '27', '2027-03', '']) expect(diasDelInforme('anual', malo), malo).toBeNull();
  });
});
