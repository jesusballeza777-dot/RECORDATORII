import { describe, expect, it } from 'vitest';
import type { Estado } from '../../src/dominio/estados';
import { COLUMNAS_DE_TABLERO, columnaDe, contarFichas, faltaEnProyecto, proyectoCerrado, proyectoLimpio, situacionPideMotivo } from '../../src/dominio/proyectos';

// H04.4 · Reglas puras de los proyectos: qué le falta a uno, en qué columna cae cada ficha y cómo se cuentan sin repetir.
describe('H04.4 reglas de los proyectos', () => {
  it('T73 una ficha con varios vínculos cuenta una sola vez; el avance son las completadas entre las que no se cancelaron', () => {
    expect(contarFichas([])).toEqual({ total: 0, abiertas: 0, completadas: 0, canceladas: 0, avancePb: null });
    // La misma ficha llega tres veces (objetivo, hito y proyecto): es UNA.
    const tres = [{ id: 'a', estado: 'lista' as Estado }, { id: 'a', estado: 'lista' as Estado }, { id: 'a', estado: 'lista' as Estado }];
    expect(contarFichas(tres)).toEqual({ total: 1, abiertas: 1, completadas: 0, canceladas: 0, avancePb: 0 });
    const varias: { id: string; estado: Estado }[] = [
      { id: 'a', estado: 'completada' }, { id: 'b', estado: 'en_curso' }, { id: 'a', estado: 'completada' }, { id: 'c', estado: 'cancelada' },
      { id: 'd', estado: 'bloqueada' }, { id: 'b', estado: 'en_curso' }, { id: 'e', estado: 'completada' },
    ];
    // 7 llegadas, 5 fichas: 2 completadas de 4 que cuentan (la cancelada no cuenta) = 50 %.
    expect(contarFichas(varias)).toEqual({ total: 5, abiertas: 2, completadas: 2, canceladas: 1, avancePb: 5000 });
    // Solo canceladas: no hay avance que decir. Una de tres: 33.33 %, sin redondear hacia arriba.
    expect(contarFichas([{ id: 'x', estado: 'cancelada' }]).avancePb).toBeNull();
    expect(contarFichas([{ id: '1', estado: 'completada' }, { id: '2', estado: 'lista' }, { id: '3', estado: 'bandeja' }]).avancePb).toBe(3333);
    // El orden en que llegan no cambia la cuenta.
    expect(contarFichas([...varias].reverse())).toEqual(contarFichas(varias));
  });

  it('T74 lo que le falta a un proyecto, cuándo pide motivo y en qué columna del tablero cae cada ficha', () => {
    const p = (extra: Record<string, unknown> = {}) => proyectoLimpio({ nombre: '  Crédito   con Llantas Muestra ', ...extra });
    expect(p()).toEqual({ nombre: 'Crédito con Llantas Muestra', alcance: null, resultado: null, inicio: null, fin: null });
    expect(p({ alcance: '   ', resultado: ' Contrato firmado ' })).toMatchObject({ alcance: null, resultado: 'Contrato firmado' });
    expect(faltaEnProyecto(p())).toEqual([]);
    expect(faltaEnProyecto(proyectoLimpio({ nombre: '   ' }))).toEqual(['FALTA_NOMBRE_DE_PROYECTO']);
    expect(faltaEnProyecto(p({ inicio: '2027-02-30' }))).toEqual(['FECHA_INVALIDA']);
    expect(faltaEnProyecto(p({ fin: '27-03-01' }))).toEqual(['FECHA_INVALIDA']);
    expect(faltaEnProyecto(p({ inicio: '2027-03-01', fin: '2027-02-28' }))).toEqual(['FIN_ANTES_DE_INICIO']);
    expect(faltaEnProyecto(p({ inicio: '2027-03-01', fin: '2027-03-01' }))).toEqual([]);                 // un solo día vale
    expect(faltaEnProyecto(p({ fin: '2027-03-01' }))).toEqual([]);                                        // solo fin vale

    expect(['activo', 'en_pausa', 'terminado', 'cancelado'].map((s) => situacionPideMotivo(s as never))).toEqual([false, true, false, true]);
    expect(['activo', 'en_pausa', 'terminado', 'cancelado'].map((s) => proyectoCerrado(s as never))).toEqual([false, false, true, true]);

    const estados: Estado[] = ['bandeja', 'lista', 'en_curso', 'en_espera', 'bloqueada', 'por_validar', 'completada', 'cancelada'];
    expect(estados.map(columnaDe)).toEqual(['por_hacer', 'por_hacer', 'en_curso', 'en_espera', 'bloqueada', 'por_validar', 'cerrada', 'cerrada']);
    // Toda columna recibe al menos un estado y todo estado cae en una columna que existe.
    expect(new Set(estados.map(columnaDe))).toEqual(new Set(COLUMNAS_DE_TABLERO));
  });
});
