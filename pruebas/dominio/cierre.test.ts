import { describe, expect, it } from 'vitest';
import { faltaEnDecisiones, opcionesDeCierre, resumenDeFoto, type FotoDelDia } from '../../src/dominio/cierre';

// H03.7 · Cierre del día (flujo 7, R09): una decisión por ficha.
describe('H03.7 cierre del día, regla pura', () => {
  it('CD01 qué decisiones se ofrecen según dónde está la ficha; «dejar visible» siempre', () => {
    expect(opcionesDeCierre('lista')).toEqual(['completar', 'reprogramar', 'delegar', 'cancelar', 'dejar']);
    expect(opcionesDeCierre('en_curso')).toEqual(['completar', 'reprogramar', 'delegar', 'cancelar', 'dejar']);
    expect(opcionesDeCierre('bandeja')).toEqual(['completar', 'delegar', 'cancelar', 'dejar']);          // sin clasificar no tiene día que mover
    expect(opcionesDeCierre('en_espera')).toEqual(['completar', 'reprogramar', 'delegar', 'cancelar', 'dejar']);
    expect(opcionesDeCierre('bloqueada')).toEqual(['reprogramar', 'delegar', 'cancelar', 'dejar']);      // bloqueada no se completa directo
    expect(opcionesDeCierre('por_validar')).toEqual(['completar', 'reprogramar', 'delegar', 'cancelar', 'dejar']);
    expect(opcionesDeCierre('completada')).toEqual(['reprogramar', 'dejar']);
  });

  it('CD02 las decisiones deben cubrir exactamente lo pendiente: sin repetir, sin sobrar y sin faltar', () => {
    expect(faltaEnDecisiones(['a', 'b'], ['b', 'a'])).toBeNull();
    expect(faltaEnDecisiones([], [])).toBeNull();
    expect(faltaEnDecisiones(['a', 'b'], ['a', 'a'])).toEqual({ codigo: 'DECISION_REPETIDA', fichaId: 'a' });
    expect(faltaEnDecisiones(['a'], ['a', 'x'])).toEqual({ codigo: 'FICHA_FUERA_DEL_CIERRE', fichaId: 'x' });
    expect(faltaEnDecisiones(['a', 'b', 'c'], ['b'])).toEqual({ codigo: 'FALTAN_DECISIONES', faltan: ['a', 'c'] });
  });

  it('CD03 el resumen de la foto: hecho, movido, abierto', () => {
    const foto: FotoDelDia = {
      fecha: '2027-01-07',
      resultados: [{ orden: 1, numero: 35, titulo: 'Requisitos', lograda: true }, { orden: 2, numero: 41, titulo: 'Condiciones', lograda: false }],
      hechas: [{ numero: 35, titulo: 'Requisitos' }], movidas: [{ numero: 39, titulo: 'Cotizaciones', de: '2027-01-07', a: '2027-01-08' }],
      delegadas: [], canceladas: [], abiertas: [{ numero: 41, titulo: 'Condiciones', estado: 'lista' }, { numero: 45, titulo: 'Sin clasificar', estado: 'bandeja' }],
    };
    expect(resumenDeFoto(foto)).toEqual({ hecho: 1, movido: 1, delegado: 0, cancelado: 0, abierto: 2, resultados: 2, logrados: 1 });
  });
});
