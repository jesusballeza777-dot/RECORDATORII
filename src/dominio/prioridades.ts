// Tres resultados del dia (H03.6, M04). Sin Electron, sin base, sin reloj.
// Cada dia se eligen hasta tres fichas abiertas distintas, en orden. Cambiarlas deja registro.

export const MAXIMO_DE_RESULTADOS = 3;

/** Por que una lista no se puede fijar: mas de tres o una ficha repetida. null = esta bien. */
export function faltaEnPrioridades(fichas: readonly string[]): 'MAXIMO_TRES_RESULTADOS' | 'RESULTADO_REPETIDO' | null {
  if (new Set(fichas).size !== fichas.length) return 'RESULTADO_REPETIDO';
  if (fichas.length > MAXIMO_DE_RESULTADOS) return 'MAXIMO_TRES_RESULTADOS';
  return null;
}

/** Que cambio entre una lista y otra: quien entra, quien sale y si lo que queda cambio de lugar. */
export function cambioDePrioridades(antes: readonly string[], despues: readonly string[]): { igual: boolean; entran: string[]; salen: string[] } {
  return {
    igual: antes.length === despues.length && antes.every((x, i) => x === despues[i]),
    entran: despues.filter((x) => !antes.includes(x)),
    salen: antes.filter((x) => !despues.includes(x)),
  };
}

/** La lista con un resultado movido un lugar hacia arriba (-1) o hacia abajo (+1). En la orilla no cambia. */
export function moverResultado(fichas: readonly string[], indice: number, paso: -1 | 1): string[] {
  const destino = indice + paso;
  if (indice < 0 || indice >= fichas.length || destino < 0 || destino >= fichas.length) return [...fichas];
  const copia = [...fichas];
  [copia[indice], copia[destino]] = [copia[destino]!, copia[indice]!];
  return copia;
}

/** La lista con una ficha puesta en un lugar (1 a 3): reemplaza a la que estaba ahi; en un lugar vacio, se agrega al final. */
export function ponerResultado(fichas: readonly string[], orden: number, fichaId: string): string[] {
  const copia = [...fichas];
  if (orden >= 1 && orden <= copia.length) copia[orden - 1] = fichaId; else copia.push(fichaId);
  return copia;
}
