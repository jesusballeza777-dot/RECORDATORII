// Agenda y capacidad del dia (H03.5, 11.8 y 15.2). Sin Electron, sin base, sin reloj.
// La cuenta la hace calculos.capacidad (21.8); aqui se decide que entra en ella.
import { aHora, aMinutosDelDia, capacidad, minutosOcupados, recortar, seEnciman, type Tramo } from './calculos.ts';
import { minutosUtiles, type ConfigJornada } from './configuracion.ts';

export const TIPOS_DE_BLOQUE = ['trabajo', 'reunion', 'ocupado'] as const;
export type TipoDeBloque = (typeof TIPOS_DE_BLOQUE)[number];

export interface BloqueDelDia extends Tramo {
  id: string; tipo: TipoDeBloque; fichaId: string | null;
  /** false: bloque de trabajo de una ficha que ya se cerro y cuyo dia no ha llegado: ya no aparta tiempo. */
  cuenta: boolean;
}
/** Una ficha planeada para ese dia. duracionMin null = sin duracion. */
export interface PlaneadaDelDia {
  fichaId: string; duracionMin: number | null;
  /** Minutos de esta ficha que ya tienen bloque de trabajo en OTROS dias: ese tiempo no vuelve a pedirse aqui. */
  enOtrosDias?: number;
}

export interface CapacidadDelDia {
  utiles: number; ocupado: number; reserva: number; disponibles: number;
  /** Planeado = con horario (bloques de trabajo) + sin lugar (minutos de fichas del dia que no tienen bloque). */
  planeados: number; conHorario: number; sinLugar: number;
  exceso: number; sinDuracion: number;
}
export interface RepartoDeFicha { fichaId: string; duracionMin: number | null; enBloques: number; falta: number | null }

type Horario = Pick<ConfigJornada, 'inicio' | 'fin' | 'reservaMin' | 'comidaMin'>;
export const ventanaDe = (j: Pick<ConfigJornada, 'inicio' | 'fin'>): Tramo => ({ inicio: aMinutosDelDia(j.inicio), fin: aMinutosDelDia(j.fin) });

/**
 * Capacidad de un dia (15.2). Disponible = jornada util − ocupado (juntas y tiempo ocupado dentro de la jornada, sin contar
 * dos veces lo encimado) − reserva. En un dia sin trabajo no hay nada disponible.
 * Lo planeado: cada bloque de trabajo cuenta su tiempo; una ficha del dia cuenta ademas los minutos de su duracion que
 * todavia no tienen bloque («sin lugar»), ni aqui ni en otro dia: «hoy empiezo y el viernes termino» no se cuenta dos veces.
 * Una ficha sin duracion y sin bloque se cuenta aparte.
 * Nada se mueve: solo se dice cuanto sobra (T17).
 */
export function capacidadDelDia(j: Horario, laboral: boolean, bloques: readonly BloqueDelDia[], planeadas: readonly PlaneadaDelDia[]):
  { capacidad: CapacidadDelDia; reparto: RepartoDeFicha[] } {
  const ventana = ventanaDe(j);
  const ocupados = bloques.filter((b) => b.tipo !== 'trabajo').map((b) => recortar(b, ventana)).filter((x): x is Tramo => x !== null);
  const trabajo = bloques.filter((b) => b.tipo === 'trabajo' && b.cuenta);
  const enBloques = new Map<string, number>();
  for (const b of trabajo) if (b.fichaId) enBloques.set(b.fichaId, (enBloques.get(b.fichaId) ?? 0) + (b.fin - b.inicio));
  const reparto: RepartoDeFicha[] = planeadas.map((p) => {
    const ya = enBloques.get(p.fichaId) ?? 0;
    return { fichaId: p.fichaId, duracionMin: p.duracionMin, enBloques: ya, falta: p.duracionMin === null ? (ya > 0 ? 0 : null) : Math.max(0, p.duracionMin - ya - (p.enOtrosDias ?? 0)) };
  });
  const conHorario = trabajo.reduce((s, b) => s + (b.fin - b.inicio), 0);
  const sinLugar = reparto.reduce((s, x) => s + (x.falta ?? 0), 0);
  const planes: (number | null)[] = [...trabajo.map((b) => b.fin - b.inicio), ...reparto.filter((x) => x.falta !== 0).map((x) => x.falta)];
  const utiles = laboral ? minutosUtiles(j) : 0, reserva = laboral ? j.reservaMin : 0;
  const c = capacidad(utiles, laboral ? ocupados : [], reserva, planes);
  return {
    capacidad: { utiles, ocupado: laboral ? minutosOcupados(ocupados) : 0, reserva, disponibles: c.disponibles, planeados: c.planeados, conHorario, sinLugar, exceso: c.exceso, sinDuracion: c.sinDuracion },
    reparto,
  };
}

/** Lo que una ficha puede esperar: su limite en dia local (null = sin limite). */
export interface Movible { fichaId: string; limiteDia: string | null; enCurso: boolean }
/**
 * Cuando el dia se pasa, cual ficha podria moverse (11.8: «P-039 puede moverse: vence el martes»): la que tiene el limite
 * mas lejano (o ninguno), que no este en curso y cuyo limite no caiga ese dia ni antes. Es una sugerencia: nadie la mueve.
 */
export function sugerirMovible(dia: string, fichas: readonly Movible[]): Movible | null {
  const candidatas = fichas.filter((f) => !f.enCurso && (f.limiteDia === null || f.limiteDia > dia));
  if (candidatas.length === 0) return null;
  return [...candidatas].sort((a, b) => (a.limiteDia === null ? (b.limiteDia === null ? 0 : -1) : b.limiteDia === null ? 1 : b.limiteDia.localeCompare(a.limiteDia)))[0]!;
}

/** Cuales bloques se enciman con algun otro. */
export const encimados = (bloques: readonly (Tramo & { id: string })[]): Set<string> =>
  new Set(bloques.filter((a) => bloques.some((b) => b.id !== a.id && seEnciman(a, b))).map((a) => a.id));

/**
 * Acomoda los bloques en carriles para dibujarlos lado a lado cuando se enciman. Cada grupo de bloques encimados
 * reparte el ancho entre los carriles que necesita.
 */
export function acomodar<T extends Tramo & { id: string }>(bloques: readonly T[]): Map<string, { carril: number; carriles: number }> {
  const orden = [...bloques].sort((a, b) => a.inicio - b.inicio || b.fin - a.fin || a.id.localeCompare(b.id));
  const salida = new Map<string, { carril: number; carriles: number }>();
  let grupo: { id: string; carril: number }[] = [], finDeCarril: number[] = [], finDelGrupo = -1;
  const cerrar = (): void => { for (const x of grupo) salida.set(x.id, { carril: x.carril, carriles: finDeCarril.length }); grupo = []; finDeCarril = []; };
  for (const b of orden) {
    if (grupo.length > 0 && b.inicio >= finDelGrupo) cerrar();
    let carril = finDeCarril.findIndex((fin) => fin <= b.inicio);
    if (carril === -1) { carril = finDeCarril.length; finDeCarril.push(b.fin); } else finDeCarril[carril] = b.fin;
    grupo.push({ id: b.id, carril });
    finDelGrupo = Math.max(finDelGrupo, b.fin);
  }
  cerrar();
  return salida;
}

/**
 * El primer hueco libre de `minutos` dentro de la jornada, a partir de `desde` (redondeado al siguiente cuarto de hora).
 * null si no cabe: entonces lo decide quien planea.
 */
export function huecoLibre(ventana: Tramo, ocupados: readonly Tramo[], minutos: number, desde = ventana.inicio): Tramo | null {
  let inicio = Math.max(ventana.inicio, Math.ceil(desde / 15) * 15);
  const orden = [...ocupados].sort((a, b) => a.inicio - b.inicio);
  for (let vuelta = 0; vuelta <= orden.length; vuelta++) {
    const choque = orden.find((o) => seEnciman({ inicio, fin: inicio + minutos }, o));
    if (!choque) return inicio + minutos <= ventana.fin ? { inicio, fin: inicio + minutos } : null;
    inicio = choque.fin;
  }
  return null;
}

/** «10:00 – 11:30». */
export const textoDeTramo = (t: Tramo): string => `${aHora(t.inicio)} – ${aHora(t.fin)}`;
