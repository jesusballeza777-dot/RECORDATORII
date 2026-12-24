import { describe, expect, it } from 'vitest';
import { CRITERIOS, PESOS, ordenarPorPuntaje, puntaje, valoresPuestos, type Valores } from '../../src/dominio/puntaje';

// H05.4 · Los casos de docs/CASOS-F05.md (9A, 9B y 9C), resueltos a mano antes de programar.
const de = (...n: (number | null)[]): Valores => Object.fromEntries(CRITERIOS.map((k, i) => [k, n[i] ?? null])) as Valores;

describe('H05.4 puntaje ponderado', () => {
  it('T133 caso 9A: 5, 4, 3, 5, 4 y 5 dan 88; todo 5 da 100, todo 3 da 60 y todo 0 da 0', () => {
    expect(Object.values(PESOS).reduce((a, b) => a + b, 0)).toBe(100);
    expect(CRITERIOS).toEqual(['impacto', 'urgencia', 'economico', 'riesgo', 'libera', 'directivo']);
    expect(puntaje(de(5, 4, 3, 5, 4, 5))).toBe(88);
    expect(puntaje(de(5, 5, 5, 5, 5, 5))).toBe(100);
    expect(puntaje(de(3, 3, 3, 3, 3, 3))).toBe(60);
    expect(puntaje(de(0, 0, 0, 0, 0, 0))).toBe(0);                      // calificado con cero: no es «sin calificar»
    // Cada criterio por separado vale su peso completo con un 5.
    for (const [i, k] of CRITERIOS.entries()) expect(puntaje(de(...CRITERIOS.map((_, j) => (j === i ? 5 : 0))))).toBe(PESOS[k]);
    // Con valores enteros el resultado siempre es entero.
    for (let a = 0; a <= 5; a += 1) for (let b = 0; b <= 5; b += 1) expect(Number.isInteger(puntaje(de(a, b, a, b, a, b)))).toBe(true);
  });

  it('T133 caso 9C: si falta un valor es «sin calificar» (null), nunca 0', () => {
    expect(puntaje(de())).toBeNull();
    expect(puntaje(de(5, 5, 5, 5, 5))).toBeNull();                     // falta el último
    expect(puntaje(de(null, 5, 5, 5, 5, 5))).toBeNull();
    expect(puntaje({})).toBeNull();
    expect(puntaje({ impacto: 5 })).toBeNull();
    expect(valoresPuestos(de(5, 5, 5, 5, 5))).toBe(5);
    expect(valoresPuestos(de())).toBe(0);
    expect(valoresPuestos(de(0, 0, 0, 0, 0, 0))).toBe(6);
  });

  it('T134 caso 9B: primero lo calificado de más a menos; los empates y lo sin calificar siguen el orden por fecha', () => {
    // La lista llega en su orden por fecha: P-001, P-005, P-002, P-004, P-006, P-003.
    const porFecha = [
      { n: 'P-001', v: de(5, 4, 3, 5, 4, 5) }, { n: 'P-005', v: de(5, 5, 5, 5, 5) }, { n: 'P-002', v: de(3, 3, 3, 3, 3, 3) },
      { n: 'P-004', v: de() }, { n: 'P-006', v: de(3, 3, 3, 3, 3, 3) }, { n: 'P-003', v: de(5, 5, 5, 5, 5, 5) },
    ];
    expect(ordenarPorPuntaje(porFecha, (x) => puntaje(x.v)).map((x) => x.n)).toEqual(['P-003', 'P-001', 'P-002', 'P-006', 'P-005', 'P-004']);
    // Nadie calificado: el orden por puntaje es idéntico al orden por fecha.
    const nadie = porFecha.map((x) => ({ ...x, v: de() }));
    expect(ordenarPorPuntaje(nadie, (x) => puntaje(x.v)).map((x) => x.n)).toEqual(porFecha.map((x) => x.n));
    // Un 0 calificado va antes que un «sin calificar», y la lista original no se toca.
    const mezcla = [{ n: 'sin', v: de() }, { n: 'cero', v: de(0, 0, 0, 0, 0, 0) }];
    expect(ordenarPorPuntaje(mezcla, (x) => puntaje(x.v)).map((x) => x.n)).toEqual(['cero', 'sin']);
    expect(mezcla.map((x) => x.n)).toEqual(['sin', 'cero']);
    expect(ordenarPorPuntaje([], () => null)).toEqual([]);
  });
});
