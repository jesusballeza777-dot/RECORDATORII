// Hábitos: algo que se repite y se marca cada día que se cumple. Reglas puras.
// La semana va de lunes a domingo y se mide contra una meta semanal, no contra «todos los días o nada»:
// fallar un día no rompe nada, y lo que se hace de más se cuenta, no se esconde.
import { diaDeSemanaDe, lunesDe, sumarDias } from "../dominio/fechas.ts";

export type Ritmo = "diario" | "laborables" | "semanal";

export interface HabitoMedible {
  ritmo: Ritmo;
  /** Días por semana con los que la semana cuenta como cumplida. */
  veces: number;
}

export const metaSemanal = (h: HabitoMedible): number => (h.ritmo === "diario" ? 7 : h.ritmo === "laborables" ? 5 : h.veces);

/** ¿Ese día se espera el hábito? De lunes a viernes no se espera en fin de semana (pero si se hace, cuenta). */
export const tocaEseDia = (h: HabitoMedible, dia: string): boolean => h.ritmo !== "laborables" || diaDeSemanaDe(dia) <= 5;

export function textoDeRitmo(h: HabitoMedible): string {
  if (h.ritmo === "laborables") return "De lunes a viernes";
  const n = metaSemanal(h);
  return n === 7 ? "Todos los días" : n === 1 ? "1 vez por semana" : `${n} veces por semana`;
}

/**
 * La meta de una semana concreta. La semana en que nació el hábito pide solo lo que todavía se podía cumplir:
 * un «4 veces por semana» creado un viernes pide 3 esa primera semana.
 */
export function metaDeSemana(h: HabitoMedible, lunes: string, creadoEl: string): number {
  const meta = metaSemanal(h);
  if (creadoEl <= lunes) return meta;
  let posibles = 0;
  for (let i = 0; i < 7; i++) {
    const dia = sumarDias(lunes, i);
    if (dia >= creadoEl && tocaEseDia(h, dia)) posibles++;
  }
  return Math.max(1, Math.min(meta, posibles));
}

export interface DiaDeHabito {
  dia: string;
  hecho: boolean;
  /** Ese día se espera el hábito. */
  toca: boolean;
  futuro: boolean;
  hoy: boolean;
}

export interface EstadoDeHabito {
  /** De lunes a domingo. */
  semana: DiaDeHabito[];
  hechas: number;
  meta: number;
  cumplida: boolean;
  /** Días hechos por encima de la meta. */
  extra: number;
  faltan: number;
  /** Días de esta semana, de hoy en adelante, en los que todavía se puede cumplir. */
  quedan: number;
  alcanza: boolean;
  hechoHoy: boolean;
  tocaHoy: boolean;
  /** Semanas seguidas cumplidas, contando esta si ya se cumplió. */
  racha: number;
}

const hechasEn = (marcados: ReadonlySet<string>, lunes: string): number => {
  let n = 0;
  for (let i = 0; i < 7; i++) if (marcados.has(sumarDias(lunes, i))) n++;
  return n;
};

/** Cómo va un hábito esta semana. `marcados` son los días con marca vigente; `creadoEl`, el día local en que se creó. */
export function estadoDeHabito(h: HabitoMedible, marcados: ReadonlySet<string>, hoy: string, creadoEl: string): EstadoDeHabito {
  const lunes = lunesDe(hoy);
  const semana: DiaDeHabito[] = [];
  let quedan = 0;
  for (let i = 0; i < 7; i++) {
    const dia = sumarDias(lunes, i);
    const hecho = marcados.has(dia);
    const toca = tocaEseDia(h, dia);
    semana.push({ dia, hecho, toca, futuro: dia > hoy, hoy: dia === hoy });
    if (dia >= hoy && toca && !hecho) quedan++;
  }
  const hechas = semana.filter((d) => d.hecho).length;
  const meta = metaDeSemana(h, lunes, creadoEl);
  const cumplida = hechas >= meta;
  const faltan = Math.max(0, meta - hechas);

  // La racha mira hacia atrás semana por semana y se detiene en la primera que no se cumplió o antes de que el hábito existiera.
  let racha = cumplida ? 1 : 0;
  const primera = lunesDe(creadoEl);
  for (let l = sumarDias(lunes, -7); l >= primera && racha < 520; l = sumarDias(l, -7)) {
    if (hechasEn(marcados, l) < metaDeSemana(h, l, creadoEl)) break;
    racha++;
  }
  return { semana, hechas, meta, cumplida, extra: Math.max(0, hechas - meta), faltan, quedan, alcanza: faltan <= quedan, hechoHoy: marcados.has(hoy), tocaHoy: tocaEseDia(h, hoy), racha };
}

/** «3 de 4 esta semana» · «Semana cumplida · 5 de 4». */
export const textoDeSemana = (e: Pick<EstadoDeHabito, "hechas" | "meta" | "cumplida">): string =>
  e.cumplida ? `Semana cumplida · ${e.hechas} de ${e.meta}` : `${e.hechas} de ${e.meta} esta semana`;

/** Lo que falta, dicho sin regaños. null cuando no hay nada que decir. */
export function textoDeFalta(e: Pick<EstadoDeHabito, "cumplida" | "faltan" | "quedan" | "alcanza" | "hechoHoy">): string | null {
  if (e.cumplida) return null;
  if (!e.alcanza) return "Esta semana ya no alcanza. El lunes empieza otra.";
  const dias = e.quedan === 1 ? "queda 1 día" : `quedan ${e.quedan} días`;
  if (e.faltan === e.quedan) return e.hechoHoy ? `Te ${e.faltan === 1 ? "falta 1" : `faltan ${e.faltan}`} y ${dias}.` : `Te ${e.faltan === 1 ? "falta 1" : `faltan ${e.faltan}`} y ${dias}: hoy toca.`;
  return `Te ${e.faltan === 1 ? "falta 1" : `faltan ${e.faltan}`}; ${dias}.`;
}

export const textoDeRacha = (racha: number): string | null => (racha >= 2 ? `${racha} semanas seguidas` : null);

/** Los días marcados de cada hábito, listos para preguntar por ellos. */
export function diasMarcados(marcas: readonly { habito: string; dia: string }[]): Map<string, Set<string>> {
  const mapa = new Map<string, Set<string>>();
  for (const m of marcas) {
    let dias = mapa.get(m.habito);
    if (!dias) mapa.set(m.habito, (dias = new Set()));
    dias.add(m.dia);
  }
  return mapa;
}
