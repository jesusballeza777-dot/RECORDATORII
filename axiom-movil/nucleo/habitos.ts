// Hábitos: algo que se repite y se marca cada día que se cumple. Reglas puras.
// La semana va de lunes a domingo y se mide contra una meta semanal, no contra «todos los días o nada»:
// fallar un día no rompe nada, y lo que se hace de más se cuenta, no se esconde.
import { diaDeSemanaDe, lunesDe, sumarDias } from "../dominio/fechas.ts";

export type Ritmo = "diario" | "laborables" | "semanal";

export interface HabitoMedible {
  ritmo: Ritmo;
  /** Días por semana con los que la semana cuenta como cumplida. */
  veces: number;
  /**
   * Días elegidos de la semana, escritos «1,3,5» (1 = lunes … 7 = domingo). Solo con ritmo «semanal».
   * Vacío = sin días fijos («4 veces por semana, cuando se pueda»).
   */
  dias?: string | null;
}

/** Los días elegidos, ordenados y sin repetir. Lo que no sea un día de la semana se ignora. */
export function diasDe(h: Pick<HabitoMedible, "dias" | "ritmo">): number[] {
  if (h.ritmo !== "semanal" || !h.dias) return [];
  const vistos = new Set<number>();
  for (const parte of h.dias.split(",")) {
    const n = Number(parte);
    if (/^[1-7]$/.test(parte) && Number.isInteger(n)) vistos.add(n);
  }
  return [...vistos].sort((x, y) => x - y);
}

/** Cómo se guardan los días elegidos. Ninguno = null. */
export const escribirDias = (dias: readonly number[]): string | null => {
  const limpios = [...new Set(dias.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7))].sort((x, y) => x - y);
  return limpios.length ? limpios.join(",") : null;
};

export const metaSemanal = (h: HabitoMedible): number => (h.ritmo === "diario" ? 7 : h.ritmo === "laborables" ? 5 : h.veces);

/**
 * ¿Ese día se espera el hábito? De lunes a viernes no se espera en fin de semana, y con días elegidos solo esos días.
 * Si se hace otro día, cuenta igual.
 */
export const tocaEseDia = (h: HabitoMedible, dia: string): boolean => {
  const elegidos = diasDe(h);
  if (elegidos.length) return elegidos.includes(diaDeSemanaDe(dia));
  return h.ritmo !== "laborables" || diaDeSemanaDe(dia) <= 5;
};

const CORTOS = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];

/** «Lun, mié y vie». */
export function textoDeDias(dias: readonly number[]): string {
  const nombres = dias.map((d) => CORTOS[d - 1]!);
  if (nombres.length <= 1) return nombres.join("");
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

export function textoDeRitmo(h: HabitoMedible): string {
  if (h.ritmo === "laborables") return "De lunes a viernes";
  const elegidos = diasDe(h);
  if (elegidos.length) {
    const texto = elegidos.length === 7 ? "todos los días" : textoDeDias(elegidos);
    const dicho = texto.charAt(0).toUpperCase() + texto.slice(1);
    return h.veces < elegidos.length ? `${dicho} · cumple con ${h.veces}` : dicho;
  }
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
  /** Con días elegidos: ya no alcanza con los días que quedan elegidos, pero sí reponiendo en otro día de esta semana. */
  reponer: boolean;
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
  let libres = 0;
  for (let i = 0; i < 7; i++) {
    const dia = sumarDias(lunes, i);
    const hecho = marcados.has(dia);
    const toca = tocaEseDia(h, dia);
    semana.push({ dia, hecho, toca, futuro: dia > hoy, hoy: dia === hoy });
    if (dia >= hoy && toca && !hecho) quedan++;
    if (dia >= hoy && !hecho) libres++;
  }
  const conDias = diasDe(h).length > 0;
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
  // Con días elegidos, faltar a uno no cierra la semana: se puede reponer en cualquier otro día que quede.
  const alcanza = faltan <= (conDias ? libres : quedan);
  return { semana, hechas, meta, cumplida, extra: Math.max(0, hechas - meta), faltan, quedan, alcanza, reponer: conDias && !cumplida && alcanza && faltan > quedan, hechoHoy: marcados.has(hoy), tocaHoy: tocaEseDia(h, hoy), racha };
}

/** «3 de 4 esta semana» · «Semana cumplida · 5 de 4». */
export const textoDeSemana = (e: Pick<EstadoDeHabito, "hechas" | "meta" | "cumplida">): string =>
  e.cumplida ? `Semana cumplida · ${e.hechas} de ${e.meta}` : `${e.hechas} de ${e.meta} esta semana`;

/** Lo que falta, dicho sin regaños. null cuando no hay nada que decir. */
export function textoDeFalta(e: Pick<EstadoDeHabito, "cumplida" | "faltan" | "quedan" | "alcanza" | "hechoHoy"> & { reponer?: boolean }): string | null {
  if (e.cumplida) return null;
  if (!e.alcanza) return "Esta semana ya no alcanza. El lunes empieza otra.";
  if (e.reponer) return `Te ${e.faltan === 1 ? "falta 1" : `faltan ${e.faltan}`}. Puedes reponerlo otro día de esta semana.`;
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
