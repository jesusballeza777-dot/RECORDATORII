import { minutosOcupados, seEnciman, type Tramo } from './calculos';
import { alMinuto, minutosEntre } from './fechas';

// F05 · H05.3 Registro de tiempo por bloque: iniciar, detener y corregir (16.8).
// «Los traslapes se detectan y no se suman dos veces»: el tiempo real de un dia son los minutos cubiertos por al menos
// un tramo. M10 «Planeado contra real»: lo planeado sale de los bloques de la Agenda. Casos a mano: docs/CASOS-F05.md (8A a 8C).

export const CATEGORIAS_DE_TIEMPO = ['trabajo', 'reunion', 'imprevisto', 'otro'] as const;
export type CategoriaDeTiempo = (typeof CATEGORIAS_DE_TIEMPO)[number];

/** Un tramo no dura mas de 16 horas: un reloj que lleva mas se quedo olvidado y hay que decir a que hora termino de verdad. */
export const TOPE_DE_UN_TRAMO_MIN = 16 * 60;

/** Un tramo real. fin null = el reloj sigue corriendo: cuenta hasta el momento en que se mira. */
export interface TramoReal { id: string; inicio: string; fin: string | null; categoria: CategoriaDeTiempo; fichaId: string | null }

const ORIGEN = '2000-01-01T00:00:00Z';
/**
 * El tramo en minutos sobre una misma regla, para poder unir y comparar. El reloj que sigue corriendo cuenta hasta `ahora`,
 * pero nunca mas que el tope: un reloj olvidado tres dias no convierte un lunes en un dia de 50 horas.
 */
const enMinutos = (t: Pick<TramoReal, 'inicio' | 'fin'>, ahora: string): Tramo => {
  const inicio = minutosEntre(ORIGEN, t.inicio);
  return { inicio, fin: t.fin === null ? Math.min(minutosEntre(ORIGEN, alMinuto(ahora)), inicio + TOPE_DE_UN_TRAMO_MIN) : minutosEntre(ORIGEN, t.fin) };
};

/** Minutos que cuenta un tramo; el que sigue corriendo, hasta `ahora` y con el tope de 16 horas. Nunca negativo. */
export const minutosDeTramo = (t: Pick<TramoReal, 'inicio' | 'fin'>, ahora: string): number => {
  const m = enMinutos(t, ahora);
  return Math.max(0, m.fin - m.inicio);
};

/** Un reloj que lleva corriendo mas de lo que puede durar un tramo. */
export const relojOlvidado = (t: Pick<TramoReal, 'inicio' | 'fin'>, ahora: string): boolean =>
  t.fin === null && minutosEntre(t.inicio, alMinuto(ahora)) > TOPE_DE_UN_TRAMO_MIN;

export interface ResumenDeTramos {
  /** Minutos cubiertos por al menos un tramo: lo encimado cuenta una vez. null = no hay ningun tramo («sin registro»). */
  realMin: number | null;
  /** La suma simple de los tramos, y lo que se encima (bruto − real). */
  brutoMin: number; traslapeMin: number;
  porCategoria: Record<CategoriaDeTiempo, number>;
  /** Minutos por ficha (lo encimado dentro de la misma ficha cuenta una vez). */
  porFicha: Map<string, number>;
  /** Los tramos que se enciman con algun otro. */
  encimados: Set<string>;
  /** Alguno se encima con un tramo que empezo el dia anterior (ese rato ya se conto alla) o con uno del dia siguiente (se cuenta aqui). */
  conElAnterior: boolean; conElSiguiente: boolean;
}

/** Los tramos de los dias de junto. Un tramo cuenta en el dia en que empieza, y puede terminar pasada la medianoche. */
export interface TramosVecinos { anteriores: readonly TramoReal[]; siguientes: readonly TramoReal[] }

/**
 * El resumen de un grupo de tramos (los de un dia, o los de una ficha). No recibe tramos anulados.
 * Con `vecinos` (al resumir un dia): el rato que ya cubre un tramo del dia anterior no se vuelve a contar en este, y los
 * tramos que se enciman con uno de otro dia tambien quedan marcados. Asi la semana no suma dos veces un rato de madrugada.
 */
export function resumenDeTramos(tramos: readonly TramoReal[], ahora: string, vecinos?: TramosVecinos): ResumenDeTramos {
  const t = tramos.map((x) => ({ ...x, m: enMinutos(x, ahora) })).filter((x) => x.m.fin > x.m.inicio);
  const union = (de: typeof t): number => minutosOcupados(de.map((x) => x.m));
  const otroDia = (de: readonly TramoReal[] | undefined): Tramo[] => (de ?? []).map((x) => enMinutos(x, ahora)).filter((m) => m.fin > m.inicio);
  const antes = otroDia(vecinos?.anteriores), despues = otroDia(vecinos?.siguientes);
  const porCategoria = Object.fromEntries(CATEGORIAS_DE_TIEMPO.map((c) => [c, union(t.filter((x) => x.categoria === c))])) as Record<CategoriaDeTiempo, number>;
  const porFicha = new Map<string, number>();
  // Tambien la ficha cuyo unico tramo es un reloj recien iniciado (0 minutos): tiene registro, aunque todavia no sume.
  for (const id of new Set(tramos.flatMap((x) => (x.fichaId === null ? [] : [x.fichaId])))) porFicha.set(id, union(t.filter((x) => x.fichaId === id)));
  const encimados = new Set<string>();
  for (let i = 0; i < t.length; i += 1) for (let j = i + 1; j < t.length; j += 1) {
    if (seEnciman(t[i]!.m, t[j]!.m)) { encimados.add(t[i]!.id); encimados.add(t[j]!.id); }
  }
  let conElAnterior = false, conElSiguiente = false;
  for (const x of t) {
    if (antes.some((v) => seEnciman(x.m, v))) { encimados.add(x.id); conElAnterior = true; }
    if (despues.some((v) => seEnciman(x.m, v))) { encimados.add(x.id); conElSiguiente = true; }
  }
  const brutoMin = t.reduce((n, x) => n + (x.m.fin - x.m.inicio), 0);
  // Lo cubierto por estos tramos que no estaba ya cubierto por los del dia anterior.
  const real = antes.length === 0 ? union(t) : minutosOcupados([...t.map((x) => x.m), ...antes]) - minutosOcupados(antes);
  return { realMin: tramos.length === 0 ? null : real, brutoMin, traslapeMin: brutoMin - real, porCategoria, porFicha, encimados, conElAnterior, conElSiguiente };
}

/** Cuantos minutos de un tramo se enciman con otros (para avisarlo al guardar). */
export function minutosEncimados(tramo: Pick<TramoReal, 'inicio' | 'fin'>, otros: readonly Pick<TramoReal, 'inicio' | 'fin'>[], ahora: string): number {
  const m = enMinutos(tramo, ahora);
  const cortes = otros.map((o) => enMinutos(o, ahora)).filter((o) => seEnciman(m, o)).map((o) => ({ inicio: Math.max(o.inicio, m.inicio), fin: Math.min(o.fin, m.fin) }));
  return minutosOcupados(cortes);
}

/** Planeado contra real. Sin real no hay diferencia: no anotar no es lo mismo que no trabajar. */
export const diferenciaDeTiempo = (planeadoMin: number | null, realMin: number | null): number | null =>
  (planeadoMin === null || realMin === null ? null : realMin - planeadoMin);
