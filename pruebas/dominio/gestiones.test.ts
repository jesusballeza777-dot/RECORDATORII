import { describe, expect, it } from 'vitest';
import { destinoDePromesa, faltantesGestion, sinRespuestaSeguidas, sugiereEscalar } from '../../src/dominio/gestiones';

// H02.5 · Gestiones y promesas: reglas R04, R05, R06 y R12.
describe('H02.5 gestiones (dominio)', () => {
  it('GD01 registrar una gestión toma tres campos: medio, qué respondió y próxima revisión', () => {
    expect(faltantesGestion({ medio: 'whatsapp', respuesta: 'sin_respuesta', revision: true, promesa: false })).toEqual([]);
    expect(faltantesGestion({ revision: false, promesa: false })).toEqual(['FALTA_MEDIO', 'FALTA_RESPUESTA', 'FALTA_REVISION']);
    expect(faltantesGestion({ medio: 'llamada', respuesta: 'acuse', revision: false, promesa: false })).toEqual(['FALTA_REVISION']);
  });

  it('GD02 si respondió con una fecha, esa promesa también es obligatoria', () => {
    expect(faltantesGestion({ medio: 'correo', respuesta: 'promesa', revision: true, promesa: false })).toEqual(['FALTA_PROMESA']);
    expect(faltantesGestion({ medio: 'correo', respuesta: 'promesa', revision: true, promesa: true })).toEqual([]);
  });

  it('T47 dos gestiones seguidas sin respuesta proponen escalar; con un acuse en medio, no', () => {
    expect(sugiereEscalar(['sin_respuesta'])).toBe(false);
    expect(sugiereEscalar(['sin_respuesta', 'sin_respuesta'])).toBe(true);
    expect(sugiereEscalar(['sin_respuesta', 'acuse', 'sin_respuesta'])).toBe(false);
    expect(sugiereEscalar(['sin_respuesta', 'promesa', 'sin_respuesta'])).toBe(false);
    expect(sugiereEscalar(['acuse', 'sin_respuesta', 'sin_respuesta'])).toBe(true);
    expect(sinRespuestaSeguidas(['sin_respuesta', 'sin_respuesta', 'sin_respuesta'])).toBe(3);
    expect(sinRespuestaSeguidas(['sin_respuesta', 'sin_respuesta', 'acuse'])).toBe(0);
    expect(sinRespuestaSeguidas([])).toBe(0);
  });

  it('GD03 una promesa se incumple un segundo después de su hora; antes, la nueva la renegocia', () => {
    expect(destinoDePromesa('2027-01-07T23:00:00Z', '2027-01-07T23:00:00Z')).toBe('renegociada');
    expect(destinoDePromesa('2027-01-07T23:00:00Z', '2027-01-07T23:00:01Z')).toBe('incumplida');
    expect(destinoDePromesa('2027-01-07T23:00:00Z', '2027-01-07T22:59:59Z')).toBe('renegociada');
  });
});
