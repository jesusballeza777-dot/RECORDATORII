import { describe, expect, it } from 'vitest';
import { instanteMasProximo, pestanaDeSeguimiento } from '../../src/dominio/seguimiento';

// H02.8 · Seguimiento: en qué pestaña cae lo que se espera de alguien (11.5). Zona: Monterrey (UTC−6).
const ZONA = 'America/Monterrey';
const LUNES_10 = '2027-01-04T16:00:00Z';
const e = (x: Partial<{ porRevisar: boolean; promesaEn: string | null; revisionEn: string | null }>) =>
  ({ porRevisar: false, promesaEn: null, revisionEn: null, ...x });

describe('dominio/seguimiento', () => {
  it('SD01 lo que ya llegó y falta revisar va a Por validar, tenga las fechas que tenga', () => {
    expect(pestanaDeSeguimiento(e({ porRevisar: true, promesaEn: '2027-01-01T16:00:00Z' }), LUNES_10, ZONA)).toBe('por_validar');
  });

  it('SD02 Vencido: la promesa un segundo después de su hora; la revisión, en su hora exacta', () => {
    expect(pestanaDeSeguimiento(e({ promesaEn: LUNES_10 }), LUNES_10, ZONA)).toBe('hoy');
    expect(pestanaDeSeguimiento(e({ promesaEn: LUNES_10 }), '2027-01-04T16:00:01Z', ZONA)).toBe('vencido');
    expect(pestanaDeSeguimiento(e({ revisionEn: LUNES_10 }), '2027-01-04T15:59:59Z', ZONA)).toBe('hoy');
    expect(pestanaDeSeguimiento(e({ revisionEn: LUNES_10 }), LUNES_10, ZONA)).toBe('vencido');
    // Con una de las dos vencida basta.
    expect(pestanaDeSeguimiento(e({ promesaEn: '2027-01-08T16:00:00Z', revisionEn: '2027-01-04T15:00:00Z' }), LUNES_10, ZONA)).toBe('vencido');
  });

  it('SD03 Hoy y Próximo se deciden con el día local, no con el de UTC', () => {
    // Lunes 23:30 de Monterrey ya es martes en UTC: sigue siendo «hoy».
    expect(pestanaDeSeguimiento(e({ revisionEn: '2027-01-05T05:30:00Z' }), LUNES_10, ZONA)).toBe('hoy');
    expect(pestanaDeSeguimiento(e({ revisionEn: '2027-01-05T06:00:00Z' }), LUNES_10, ZONA)).toBe('proximo');
    // Cuenta lo que pasa primero: promesa el viernes, pero hoy toca volver a preguntar.
    expect(pestanaDeSeguimiento(e({ promesaEn: '2027-01-08T16:00:00Z', revisionEn: '2027-01-04T20:00:00Z' }), LUNES_10, ZONA)).toBe('hoy');
  });

  it('SD04 sin promesa ni revisión cae en Hoy, para que no se pierda', () => {
    expect(pestanaDeSeguimiento(e({}), LUNES_10, ZONA)).toBe('hoy');
  });

  it('SD06 con el límite de la ficha vencido, lo que se espera ya va tarde aunque la promesa siga viva; lo ya entregado sigue en Por validar', () => {
    expect(pestanaDeSeguimiento(e({ promesaEn: '2027-01-08T16:00:00Z', revisionEn: '2027-01-07T16:00:00Z' }), LUNES_10, ZONA)).toBe('proximo');
    expect(pestanaDeSeguimiento({ ...e({ promesaEn: '2027-01-08T16:00:00Z', revisionEn: '2027-01-07T16:00:00Z' }), limiteVencido: true }, LUNES_10, ZONA)).toBe('vencido');
    expect(pestanaDeSeguimiento({ ...e({ porRevisar: true }), limiteVencido: true }, LUNES_10, ZONA)).toBe('por_validar');
  });

  it('SD05 lo más próximo es lo que pasa primero', () => {
    expect(instanteMasProximo({ promesaEn: 'B', revisionEn: 'A' })).toBe('A');
    expect(instanteMasProximo({ promesaEn: 'A', revisionEn: null })).toBe('A');
    expect(instanteMasProximo({ promesaEn: null, revisionEn: null })).toBeNull();
  });
});
