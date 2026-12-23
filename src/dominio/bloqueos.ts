/** Bloqueos y dependencias (R02, apartado 6.3 y prueba T13). Sin base, sin reloj propio. */

/** Lo que se exige para bloquear: que la detiene, quien puede resolverlo y cuando se vuelve a revisar. */
export function faltantesBloqueo(b: { causa: string | null; responsable: string | null; revision: unknown }): string[] {
  const f: string[] = [];
  if (!b.causa?.trim()) f.push('FALTA_CAUSA');
  if (!b.responsable?.trim()) f.push('FALTA_RESPONSABLE');
  if (!b.revision) f.push('FALTA_REVISION');
  return f;
}

/** «ficha» depende de «previa»: no avanza hasta que la previa quede. */
export interface Vinculo { ficha: string; previa: string }

/**
 * Si «ficha» pasara a depender de «previa», ¿se bloquearian entre si? Devuelve la cadena que ya existe,
 * de la previa hasta la ficha ([previa, …, ficha]: cada una depende de la siguiente). null = se puede ligar.
 */
export function caminoDeCiclo(vinculos: readonly Vinculo[], ficha: string, previa: string): string[] | null {
  if (ficha === previa) return [ficha];
  const previasDe = new Map<string, string[]>();
  for (const v of vinculos) previasDe.set(v.ficha, [...(previasDe.get(v.ficha) ?? []), v.previa]);
  const llegoDesde = new Map<string, string | null>([[previa, null]]);
  const cola = [previa];
  while (cola.length > 0) {
    const actual = cola.shift()!;
    for (const p of previasDe.get(actual) ?? []) {
      if (llegoDesde.has(p)) continue;
      llegoDesde.set(p, actual);
      if (p === ficha) {
        const camino: string[] = [];
        for (let x: string | null = p; x !== null; x = llegoDesde.get(x) ?? null) camino.unshift(x);
        return camino;
      }
      cola.push(p);
    }
  }
  return null;
}

/**
 * ¿Ya se puede proponer reanudar? Si: ninguna previa sigue pendiente y al menos una quedo cerrada
 * despues de que la ficha se bloqueo (lo anterior a ese bloqueo ya no cuenta).
 */
export function listaParaReanudar(previas: readonly { liberadaEn: string | null; cerrada: boolean }[], bloqueadaDesde: string | null): boolean {
  if (previas.some((p) => p.liberadaEn === null)) return false;
  return previas.some((p) => p.liberadaEn !== null && p.cerrada && (bloqueadaDesde === null || p.liberadaEn >= bloqueadaDesde));
}
