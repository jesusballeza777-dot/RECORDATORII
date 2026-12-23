import { describe, expect, it } from 'vitest';
import { faltantesDevolver, minimoAlcanzable, promesaAlEntregar, situacionDeEspera } from '../../src/dominio/entregas';
import { faltantes, type Contexto } from '../../src/dominio/estados';

// H02.6 · Entregas y validación: reglas R05, R06 y R14 (5.3 y 5.4).
describe('H02.6 entregas (dominio)', () => {
  it('T26 tres personas y mínimo dos: tras la primera entrega, En espera; tras la segunda, Por validar', () => {
    expect(situacionDeEspera({ abiertas: 3, porRevisar: 0, aceptadas: 0, minimo: 2 })).toBe('en_espera');
    expect(situacionDeEspera({ abiertas: 2, porRevisar: 1, aceptadas: 0, minimo: 2 })).toBe('en_espera');
    expect(situacionDeEspera({ abiertas: 1, porRevisar: 2, aceptadas: 0, minimo: 2 })).toBe('por_validar');
    expect(situacionDeEspera({ abiertas: 0, porRevisar: 3, aceptadas: 0, minimo: 2 })).toBe('por_validar');
  });

  it('ED01 una entrega ya aceptada cuenta para el mínimo; si no queda nada por revisar, se sigue esperando al resto', () => {
    expect(situacionDeEspera({ abiertas: 1, porRevisar: 1, aceptadas: 1, minimo: 2 })).toBe('por_validar');
    expect(situacionDeEspera({ abiertas: 1, porRevisar: 0, aceptadas: 1, minimo: 2 })).toBe('en_espera');
    expect(situacionDeEspera({ abiertas: 1, porRevisar: 0, aceptadas: 2, minimo: 2 })).toBe('en_espera');
  });

  it('ED02 si ya no se espera a nadie, lo recibido se valida aunque no alcance el mínimo; sin nada, no queda dónde estar', () => {
    expect(situacionDeEspera({ abiertas: 0, porRevisar: 1, aceptadas: 0, minimo: 3 })).toBe('por_validar');
    expect(situacionDeEspera({ abiertas: 0, porRevisar: 0, aceptadas: 1, minimo: 1 })).toBe('por_validar');
    expect(situacionDeEspera({ abiertas: 0, porRevisar: 0, aceptadas: 0, minimo: 1 })).toBe('sin_pendientes');
  });

  it('ED03 la entrega a la hora exacta cumple la promesa; un segundo después, no (20.4)', () => {
    expect(promesaAlEntregar('2027-01-08T15:00:00Z', '2027-01-08T14:45:00Z')).toBe('cumplida');
    expect(promesaAlEntregar('2027-01-08T15:00:00Z', '2027-01-08T15:00:00Z')).toBe('cumplida');
    expect(promesaAlEntregar('2027-01-08T15:00:00Z', '2027-01-08T15:00:01Z')).toBe('incumplida');
  });

  it('T07 devolver pide motivo y una fecha nueva: la que prometió o cuándo volver a preguntar', () => {
    expect(faltantesDevolver({ motivo: '', promesa: false, revision: false })).toEqual(['FALTA_MOTIVO', 'FALTA_REVISION']);
    expect(faltantesDevolver({ motivo: '   ', promesa: true, revision: false })).toEqual(['FALTA_MOTIVO']);
    expect(faltantesDevolver({ motivo: 'Falta flete', promesa: false, revision: false })).toEqual(['FALTA_REVISION']);
    expect(faltantesDevolver({ motivo: 'Falta flete', promesa: true, revision: false })).toEqual([]);
    expect(faltantesDevolver({ motivo: 'Falta flete', promesa: false, revision: true })).toEqual([]);
  });

  it('ED04 el mínimo baja con las personas que quedan y nunca es menor que una', () => {
    expect(minimoAlcanzable(3, 2)).toBe(2);
    expect(minimoAlcanzable(2, 3)).toBe(2);
    expect(minimoAlcanzable(2, 0)).toBe(1);
  });

  it('ED05 R06: de En espera solo se pasa a Por validar con una entrega; la evidencia propia vale para el trabajo propio', () => {
    const c: Contexto = { requiereValidacion: false, requiereEvidencia: false, tieneEvidencia: true, siguienteAccion: null, planFecha: null, tieneRevisionActiva: true };
    expect(faltantes('en_espera', 'por_validar', c)).toEqual(['FALTA_ENTREGA']);
    expect(faltantes('en_espera', 'por_validar', { ...c, tieneEntregaPorRevisar: true })).toEqual([]);
    expect(faltantes('en_curso', 'por_validar', c)).toEqual([]);
    expect(faltantes('lista', 'por_validar', { ...c, tieneEvidencia: false })).toEqual(['FALTA_ENTREGA']);
  });
});
