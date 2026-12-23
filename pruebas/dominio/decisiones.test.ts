import { describe, expect, it } from 'vitest';
import { decisionLimpia, faltaEnDecision, faltaEnEvaluacion, folioDeDecision, momentoDeDecision, recortar } from '../../src/dominio/decisiones';

// H04.5 · Decisión con fecha de evaluación. Reglas puras: sin base, sin pantalla, con «hoy» como parámetro. Datos ficticios.
const HOY = '2027-01-04';
const buena = { problema: 'El proveedor solo vende de contado', decision: 'Comprar con otro que da 30 días', razon: 'Libera efectivo', tomadaEl: HOY, evaluarEl: '2027-02-15' };

describe('H04.5 reglas de las decisiones', () => {
  it('T81 lo que le falta a una decisión se dice por su código; el día de evaluar va después de decidir y, si es nuevo, todavía no llega', () => {
    const d = decisionLimpia({ ...buena, alternativas: '  ', resultadoEsperado: ' 70 % a crédito ' });
    expect(d).toEqual({ ...buena, alternativas: null, resultadoEsperado: '70 % a crédito' });
    expect(faltaEnDecision(d, HOY, true)).toEqual([]);
    expect(faltaEnDecision(decisionLimpia({ ...buena, problema: ' ', decision: '', razon: '  ' }), HOY, true)).toEqual(['FALTA_PROBLEMA', 'FALTA_DECISION', 'FALTA_RAZON']);
    expect(faltaEnDecision(decisionLimpia({ ...buena, evaluarEl: '2027-02-30' }), HOY, true)).toEqual(['FECHA_INVALIDA']);
    expect(faltaEnDecision(decisionLimpia({ ...buena, tomadaEl: '2027-01-05' }), HOY, true)).toEqual(['DECISION_EN_EL_FUTURO']);
    // Evaluar el mismo día en que se decide (o antes) no evalúa nada.
    expect(faltaEnDecision(decisionLimpia({ ...buena, tomadaEl: '2026-12-01', evaluarEl: '2026-12-01' }), HOY, true)).toEqual(['EVALUAR_ANTES_DE_DECIDIR']);
    // Un día de evaluar nuevo debe ser de mañana en adelante: para hoy o para ayer, el recordatorio sonaría de inmediato.
    expect(faltaEnDecision(decisionLimpia({ ...buena, tomadaEl: '2026-12-01', evaluarEl: HOY }), HOY, true)).toEqual(['EVALUACION_PASADA']);
    expect(faltaEnDecision(decisionLimpia({ ...buena, tomadaEl: '2026-12-01', evaluarEl: '2027-01-05' }), HOY, true)).toEqual([]);
    // Si el día de evaluar no cambia, se respeta aunque ya haya pasado (se está corrigiendo otro texto).
    expect(faltaEnDecision(decisionLimpia({ ...buena, tomadaEl: '2026-12-01', evaluarEl: '2026-12-20' }), HOY, false)).toEqual([]);
    expect(faltaEnEvaluacion('   ')).toEqual(['FALTA_APRENDIZAJE']);
    expect(faltaEnEvaluacion('Llegó tarde')).toEqual([]);
  });

  it('T82 una decisión dice en qué momento está: esperando su día, toca pronto, ya toca o evaluada; con su folio y su texto corto', () => {
    expect(momentoDeDecision('2027-02-15', false, HOY)).toEqual({ momento: 'a_tiempo', dias: 42 });
    expect(momentoDeDecision('2027-01-12', false, HOY)).toEqual({ momento: 'a_tiempo', dias: 8 });
    expect(momentoDeDecision('2027-01-11', false, HOY)).toEqual({ momento: 'pronto', dias: 7 });
    expect(momentoDeDecision('2027-01-05', false, HOY)).toEqual({ momento: 'pronto', dias: 1 });
    expect(momentoDeDecision(HOY, false, HOY)).toEqual({ momento: 'toca', dias: 0 });
    expect(momentoDeDecision('2027-01-01', false, HOY)).toEqual({ momento: 'toca', dias: -3 });
    expect(momentoDeDecision('2027-01-01', true, HOY)).toEqual({ momento: 'evaluada', dias: -3 });
    expect(folioDeDecision(1)).toBe('D-001');
    expect(folioDeDecision(1234)).toBe('D-1234');
    expect(recortar('  Comprar   con otro\nproveedor ')).toBe('Comprar con otro proveedor');
    const largo = recortar('Comprar las llantas de camión con el proveedor de prueba que ofrece treinta días de crédito sin intereses y entrega en taller', 60);
    expect(largo.length).toBeLessThanOrEqual(60);
    expect(largo.endsWith('…')).toBe(true);
    expect(largo).toBe('Comprar las llantas de camión con el proveedor de prueba…');   // no corta a media palabra
  });
});
