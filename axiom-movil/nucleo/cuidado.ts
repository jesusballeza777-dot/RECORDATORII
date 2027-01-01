// Cuidar al compañero: los premios que la persona gana se le pueden dar, y con eso se mantienen sus cuatro cualidades
// (fuerza, salud, mente y orden). Regla pura: recibe lo que se le ha dado y dice cómo está hoy.
//
// Lo que el dueño pidió (0.10.0): «usarlo para mi personaje y mantenerlo saludable en diversos aspectos» y que, si se
// descuida, las barras «bajen poco a poco». Lo que la investigación de la 0.9.0 pide cuidar: que bajar no se sienta castigo.
// Por eso:
// - Una barra que nunca se ha alimentado no baja ni cuenta: está esperando su primer premio.
// - Bajan despacio (8 puntos al día), tienen piso (10) y nunca tocan el nivel, la etapa, la energía ni los premios ganados.
// - Cada premio sube según el plan de la propia persona: con cumplir cuatro quintas partes de lo que ella misma se
//   propuso, la barra se sostiene. Un objetivo de una vez por semana llena tanto como uno diario en su semana.
// - Lo que se gana y no se da se queda guardado: sirve para los días flojos.
import { sumarDias } from "../dominio/fechas.ts";
import { ATRIBUTOS, CUALIDAD_DE_PREMIO, objetivoDe, type Atributo } from "./catalogo.ts";
import { metaSemanal, type HabitoMedible } from "./habitos.ts";

export const BARRA_AL_EMPEZAR = 50;
export const PISO_DE_BARRA = 10;
export const TOPE_DE_BARRA = 100;
export const BAJA_POR_DIA = 8;
/** Con esta parte de su propio plan, la barra ni sube ni baja. */
const PARTE_QUE_SOSTIENE = 0.8;
/** Lo que sube una chispa (un pendiente hecho): poco, porque llegan muchas. */
export const SUBE_UNA_CHISPA = 6;
export const SUBE_UNA_MEDALLA = 8;
export const SUBE_UN_TROFEO = 15;

/** Una vez que se le dieron premios. `premios` dice cuántos de cada dibujo. */
export interface Cuidado {
  dia: string;
  premios: Readonly<Record<string, number>>;
}

export interface HabitoQueCuida extends HabitoMedible {
  nombre: string;
  clase?: string | null;
  creadoEl: string;
  archivado?: boolean;
}

export type NivelDeBarra = "nueva" | "baja" | "bien" | "alta";

export interface BarraDeCuidado {
  /** De 10 a 100. Sin alimentar todavía, 50. */
  valor: number;
  /** Ya recibió al menos un premio suyo. Mientras no, ni baja ni cuenta. */
  alimentada: boolean;
  /** Ya no hay ningún objetivo vivo de esta cualidad: se queda como está y no cuenta. (El orden siempre cuenta: lo cuidan los pendientes.) */
  enPausa: boolean;
  nivel: NivelDeBarra;
}

export type Vitalidad = "nuevo" | "cansado" | "bien" | "radiante";

export interface EstadoDeCuidado {
  barras: Record<Atributo, BarraDeCuidado>;
  /** Promedio de las barras que cuentan. null = todavía no se le ha dado nada. */
  vitalidad: number | null;
  estado: Vitalidad;
  /** La cualidad más baja, si de verdad está baja. */
  necesita: Atributo | null;
  /** Premios ganados que todavía no se le dan, de más a menos. */
  guardados: { premio: string; cuantos: number }[];
  /** Cuántos premios se le han dado en total. */
  dados: number;
}

/** Las cualidades que cuida un premio. Un dibujo desconocido cuida el orden, como la estrella. */
export function cualidadesDe(premio: string): readonly Atributo[] {
  const c = CUALIDAD_DE_PREMIO[premio] ?? "orden";
  return c === "todas" ? ATRIBUTOS.map((a) => a.clave) : [c];
}

/** Marcas por semana que los objetivos vivos de una cualidad pedían ese día. */
export function esperadasDe(habitos: readonly HabitoQueCuida[], atributo: Atributo, dia: string): number {
  let n = 0;
  for (const h of habitos) if (!h.archivado && h.creadoEl <= dia && objetivoDe(h).atributo === atributo) n += metaSemanal(h);
  return n;
}

/** Cuánto sube la barra con un premio, según lo que la persona se propuso en esa cualidad. */
export function subeCon(premio: string, esperadas: number): number {
  if (premio === "chispa") return SUBE_UNA_CHISPA;
  if (premio === "medalla") return SUBE_UNA_MEDALLA;
  if (premio === "trofeo") return SUBE_UN_TROFEO;
  return Math.max(6, Math.min(60, Math.round((BAJA_POR_DIA * 7) / (PARTE_QUE_SOSTIENE * Math.max(1, esperadas)))));
}

const nivelDe = (valor: number, alimentada: boolean): NivelDeBarra => (!alimentada ? "nueva" : valor < 35 ? "baja" : valor < 75 ? "bien" : "alta");

export interface EntradaDeCuidado {
  habitos: readonly HabitoQueCuida[];
  /** Solo los cuidados vigentes (los deshechos no cuentan). */
  cuidados: readonly Cuidado[];
  /** Los premios ganados (nucleo/companero.ts). */
  ganados: readonly { premio: string; cuantos: number }[];
  hoy: string;
}

export function estadoDeCuidado(x: EntradaDeCuidado): EstadoDeCuidado {
  const cuidados = x.cuidados.filter((c) => c.dia <= x.hoy);
  const barras = {} as Record<Atributo, BarraDeCuidado>;
  for (const { clave } of ATRIBUTOS) {
    // Lo que recibió cada día: premios suyos (que la despiertan) y premios raros (que solo suman si ya despertó).
    const propios = new Map<string, { premio: string; cuantos: number }[]>();
    const raros = new Map<string, { premio: string; cuantos: number }[]>();
    let primero = "";
    for (const c of cuidados)
      for (const [premio, cuantos] of Object.entries(c.premios)) {
        if (!(cuantos > 0) || !cualidadesDe(premio).includes(clave)) continue;
        const suyo = cualidadesDe(premio).length === 1;
        const mapa = suyo ? propios : raros;
        mapa.set(c.dia, [...(mapa.get(c.dia) ?? []), { premio, cuantos }]);
        if (suyo && (!primero || c.dia < primero)) primero = c.dia;
      }
    const enPausa = clave !== "orden" && esperadasDe(x.habitos, clave, x.hoy) === 0;
    if (!primero) {
      barras[clave] = { valor: BARRA_AL_EMPEZAR, alimentada: false, enPausa, nivel: "nueva" };
      continue;
    }
    let valor = BARRA_AL_EMPEZAR;
    for (let dia = primero; dia <= x.hoy; dia = sumarDias(dia, 1)) {
      if (dia > primero) valor = Math.max(PISO_DE_BARRA, valor - BAJA_POR_DIA);
      const esperadas = esperadasDe(x.habitos, clave, dia);
      for (const p of [...(propios.get(dia) ?? []), ...(raros.get(dia) ?? [])]) valor = Math.min(TOPE_DE_BARRA, valor + p.cuantos * subeCon(p.premio, esperadas));
    }
    barras[clave] = { valor, alimentada: true, enPausa, nivel: nivelDe(valor, true) };
  }
  const cuentan = ATRIBUTOS.map((a) => barras[a.clave]).filter((b) => b.alimentada && !b.enPausa);
  const vitalidad = cuentan.length ? Math.round(cuentan.reduce((t, b) => t + b.valor, 0) / cuentan.length) : null;
  let necesita: Atributo | null = null;
  for (const { clave } of ATRIBUTOS) {
    const b = barras[clave];
    if (b.alimentada && !b.enPausa && b.nivel === "baja" && (!necesita || b.valor < barras[necesita].valor)) necesita = clave;
  }
  const dado = new Map<string, number>();
  let dados = 0;
  for (const c of cuidados)
    for (const [premio, cuantos] of Object.entries(c.premios)) {
      dado.set(premio, (dado.get(premio) ?? 0) + cuantos);
      dados += cuantos;
    }
  // Si se deshizo una marca después de dar su premio, la cuenta no baja de cero: ese premio ya se usó.
  const guardados = x.ganados
    .map((g) => ({ premio: g.premio, cuantos: Math.max(0, g.cuantos - (dado.get(g.premio) ?? 0)) }))
    .filter((g) => g.cuantos > 0)
    .sort((a, b) => b.cuantos - a.cuantos || (a.premio < b.premio ? -1 : 1));
  return { barras, vitalidad, estado: vitalidad === null ? "nuevo" : vitalidad < 40 ? "cansado" : vitalidad < 75 ? "bien" : "radiante", necesita, guardados, dados };
}

/**
 * «Darle lo que necesita»: cuántos premios de cada uno hacen falta para llenar sus barras, sin gastar de más.
 * Los raros (medalla, trofeo) se guardan para el final y solo se usan si todavía falta.
 */
export function loQueNecesita(x: EntradaDeCuidado): Record<string, number> {
  const e = estadoDeCuidado(x);
  const valor = Object.fromEntries(ATRIBUTOS.map((a) => [a.clave, e.barras[a.clave].valor])) as Record<Atributo, number>;
  const viva = Object.fromEntries(ATRIBUTOS.map((a) => [a.clave, e.barras[a.clave].alimentada])) as Record<Atributo, boolean>;
  const plan: Record<string, number> = {};
  const propios = e.guardados.filter((g) => cualidadesDe(g.premio).length === 1);
  for (const g of propios) {
    const [cualidad] = cualidadesDe(g.premio) as [Atributo];
    const sube = subeCon(g.premio, esperadasDe(x.habitos, cualidad, x.hoy));
    let n = 0;
    while (n < g.cuantos && valor[cualidad] < TOPE_DE_BARRA) {
      valor[cualidad] = Math.min(TOPE_DE_BARRA, valor[cualidad] + sube);
      viva[cualidad] = true;
      n++;
    }
    if (n) plan[g.premio] = n;
  }
  for (const g of e.guardados.filter((g) => cualidadesDe(g.premio).length > 1)) {
    const sube = subeCon(g.premio, 0);
    let n = 0;
    while (n < g.cuantos && ATRIBUTOS.some((a) => viva[a.clave] && valor[a.clave] <= TOPE_DE_BARRA - sube)) {
      for (const a of ATRIBUTOS) if (viva[a.clave]) valor[a.clave] = Math.min(TOPE_DE_BARRA, valor[a.clave] + sube);
      n++;
    }
    if (n) plan[g.premio] = n;
  }
  return plan;
}

export const NOMBRE_DE_CUALIDAD: Readonly<Record<Atributo, string>> = { fuerza: "Fuerza", salud: "Salud", mente: "Mente", orden: "Orden" };

/** Cómo dice el compañero que le falta una cualidad. Sin regaño: es una invitación. */
export const FRASE_DE_FALTA: Readonly<Record<Atributo, string>> = {
  fuerza: "Me siento flojito. Un premio de fuerza y me paro de un brinco.",
  salud: "Tengo hambre. ¿Me das un premio de salud?",
  mente: "Ando distraído. Un premio de mente me despeja.",
  orden: "Traigo un relajo. Un premio de orden me acomoda.",
};

export function fraseDeVitalidad(e: Pick<EstadoDeCuidado, "estado" | "necesita">, nombre: string): string {
  if (e.estado === "nuevo") return `Dale a ${nombre} su primer premio y verás cómo se pone.`;
  if (e.estado === "radiante") return `${nombre} está radiante: lo tienes muy bien cuidado.`;
  if (e.necesita) return `A ${nombre} le falta ${NOMBRE_DE_CUALIDAD[e.necesita].toLowerCase()}. Con un premio se repone.`;
  if (e.estado === "cansado") return `${nombre} anda cansado. Con unos premios se repone.`;
  return `${nombre} está bien cuidado.`;
}
