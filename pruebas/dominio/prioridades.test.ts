import { describe, expect, it } from 'vitest';
import { cambioDePrioridades, faltaEnPrioridades, moverResultado, ponerResultado } from '../../src/dominio/prioridades';

// H03.6 · Tres resultados del día: máximo tres, distintos, en orden.
describe('H03.6 tres resultados, regla pura', () => {
  it('PR01 máximo tres y sin repetir', () => {
    expect(faltaEnPrioridades([])).toBeNull();
    expect(faltaEnPrioridades(['a', 'b', 'c'])).toBeNull();
    expect(faltaEnPrioridades(['a', 'b', 'c', 'd'])).toBe('MAXIMO_TRES_RESULTADOS');
    expect(faltaEnPrioridades(['a', 'b', 'a'])).toBe('RESULTADO_REPETIDO');
    expect(faltaEnPrioridades(['a', 'a', 'b', 'c'])).toBe('RESULTADO_REPETIDO');      // lo repetido se dice primero
  });

  it('PR02 qué cambió: quién entra, quién sale y si solo cambió el orden', () => {
    expect(cambioDePrioridades(['a', 'b'], ['a', 'b'])).toEqual({ igual: true, entran: [], salen: [] });
    expect(cambioDePrioridades(['a', 'b'], ['b', 'a'])).toEqual({ igual: false, entran: [], salen: [] });
    expect(cambioDePrioridades(['a', 'b'], ['a', 'c', 'd'])).toEqual({ igual: false, entran: ['c', 'd'], salen: ['b'] });
    expect(cambioDePrioridades(['a'], [])).toEqual({ igual: false, entran: [], salen: ['a'] });
  });

  it('PR03 subir, bajar y poner en un lugar', () => {
    expect(moverResultado(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moverResultado(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(moverResultado(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);           // en la orilla no cambia
    expect(moverResultado(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'b', 'c']);
    expect(ponerResultado(['a', 'b'], 3, 'c')).toEqual(['a', 'b', 'c']);                // lugar vacío: al final
    expect(ponerResultado(['a', 'b'], 1, 'c')).toEqual(['c', 'b']);                     // lugar ocupado: lo reemplaza
    expect(ponerResultado([], 3, 'a')).toEqual(['a']);
  });
});
