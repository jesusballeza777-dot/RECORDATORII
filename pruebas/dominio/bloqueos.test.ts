import { describe, expect, it } from 'vitest';
import { caminoDeCiclo, faltantesBloqueo, listaParaReanudar } from '../../src/dominio/bloqueos';

// H02.7 · Bloqueos y dependencias: lo que se exige y los círculos (R02, 6.3, T13).
describe('dominio/bloqueos', () => {
  it('BD01 bloquear exige causa, responsable y revisión; dice todo lo que falta', () => {
    expect(faltantesBloqueo({ causa: null, responsable: '  ', revision: null })).toEqual(['FALTA_CAUSA', 'FALTA_RESPONSABLE', 'FALTA_REVISION']);
    expect(faltantesBloqueo({ causa: 'Falta presupuesto', responsable: null, revision: { dia: '2027-01-05', hora: '10:00' } })).toEqual(['FALTA_RESPONSABLE']);
    expect(faltantesBloqueo({ causa: 'Falta presupuesto', responsable: 'Finanzas', revision: { dia: '2027-01-05', hora: '10:00' } })).toEqual([]);
  });

  it('T13 A depende de B: hacer que B dependa de A cerraría un círculo y se dice cuál es', () => {
    const vinculos = [{ ficha: 'A', previa: 'B' }];
    expect(caminoDeCiclo(vinculos, 'B', 'A')).toEqual(['A', 'B']);
    expect(caminoDeCiclo(vinculos, 'C', 'A')).toBeNull();
    expect(caminoDeCiclo(vinculos, 'A', 'C')).toBeNull();
  });

  it('BD02 el círculo también se detecta por una cadena larga, y una ficha no depende de sí misma', () => {
    const vinculos = [{ ficha: 'A', previa: 'B' }, { ficha: 'B', previa: 'C' }, { ficha: 'C', previa: 'D' }, { ficha: 'X', previa: 'D' }];
    expect(caminoDeCiclo(vinculos, 'D', 'A')).toEqual(['A', 'B', 'C', 'D']);
    expect(caminoDeCiclo(vinculos, 'D', 'X')).toEqual(['X', 'D']);
    expect(caminoDeCiclo(vinculos, 'A', 'X')).toBeNull();
    expect(caminoDeCiclo([], 'A', 'A')).toEqual(['A']);
  });

  it('BD03 con dos caminos (un rombo) no se confunde ni se queda dando vueltas', () => {
    const vinculos = [{ ficha: 'A', previa: 'B' }, { ficha: 'A', previa: 'C' }, { ficha: 'B', previa: 'D' }, { ficha: 'C', previa: 'D' }];
    expect(caminoDeCiclo(vinculos, 'E', 'A')).toBeNull();
    expect(caminoDeCiclo(vinculos, 'D', 'A')).toEqual(['A', 'B', 'D']);
  });

  it('BD04 se propone reanudar cuando ya no espera a nadie y algo quedó después de bloquearla', () => {
    const desde = '2027-01-04T15:00:00Z';
    expect(listaParaReanudar([], desde)).toBe(false);
    expect(listaParaReanudar([{ liberadaEn: '2027-01-05T15:00:00Z', cerrada: true }], desde)).toBe(true);
    expect(listaParaReanudar([{ liberadaEn: '2027-01-05T15:00:00Z', cerrada: true }, { liberadaEn: null, cerrada: false }], desde)).toBe(false);
    // Lo que quedó antes de este bloqueo ya no cuenta; un vínculo quitado a mano (su previa sigue abierta), tampoco.
    expect(listaParaReanudar([{ liberadaEn: '2027-01-03T15:00:00Z', cerrada: true }], desde)).toBe(false);
    expect(listaParaReanudar([{ liberadaEn: '2027-01-05T15:00:00Z', cerrada: false }], desde)).toBe(false);
  });
});
