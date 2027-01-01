// El compañero: el personaje que crece con lo que la persona cumple. Regla pura.
//
// Nada de esto se guarda: la energía, el nivel, los premios y el ánimo se calculan cada vez a partir de las marcas de
// los hábitos y de los pendientes hechos. Por eso «Deshacer» también deshace el premio, un respaldo restaurado trae al
// compañero tal como estaba, y nunca puede quedar desfasado de la verdad.
//
// Lo que investigamos antes de escribirlo (ver DISENO.md): los juegos de hábitos que castigan (perder vida, «morir»,
// romper rachas) terminan alejando a la gente. Aquí el compañero nunca pierde nada: si ayer no se pudo, hoy amanece
// triste un rato y se le pasa con una sola cosa; si pasan varios días, se duerme y despierta cuando la persona vuelve.
import { diasDeUnDiaAOtro, lunesDe, sumarDias } from "../dominio/fechas.ts";
import { habitoCuentaHoy } from "./agave.ts";
import { ATRIBUTOS, objetivoDe, type Atributo } from "./catalogo.ts";
import { metaDeSemana, type HabitoMedible } from "./habitos.ts";
import { avanceDelReto, retoCumplido, retoElegido, retosPosibles, SEMANAS_POR_TROFEO, type Reto, type SemanaDeReto } from "./retos.ts";

export const ENERGIA_POR_MARCA = 2;
export const ENERGIA_POR_PENDIENTE = 1;
export const ENERGIA_POR_SEMANA = 5;

export interface HabitoDelCompanero extends HabitoMedible {
  id: string;
  nombre: string;
  clase?: string | null;
  /** Día local (AAAA-MM-DD) en que se creó. */
  creadoEl: string;
  /** Un hábito archivado ya no se espera, pero lo que dio se conserva. */
  archivado?: boolean;
  /** Día local en que se archivó, si se sabe. Sirve para que el reto de una semana pasada no cambie después. */
  archivadoEl?: string | null;
}

export interface EntradaDelCompanero {
  /** Todos los hábitos, también los archivados. */
  habitos: readonly HabitoDelCompanero[];
  /** Marcas vigentes (las anuladas no cuentan). */
  marcas: readonly { habito: string; dia: string }[];
  /** El día local en que se cerró cada pendiente hecho. */
  cerrados: readonly string[];
  hoy: string;
  /** El reto elegido en cada semana (por su lunes). Las semanas sin elección usan el de siempre. */
  retos?: Readonly<Record<string, string>>;
}

export type Animo = "feliz" | "tranquilo" | "triste" | "dormido";
/** 0 cría · 1 joven · 2 grande. */
export type EtapaDelCompanero = 0 | 1 | 2;

export interface EstadoDelCompanero {
  energia: number;
  nivel: number;
  etapa: EtapaDelCompanero;
  /** Energía ganada dentro de este nivel y la que pide el nivel completo. */
  avance: { tiene: number; pide: number };
  animo: Animo;
  /** Cuántos premios de cada dibujo, de más a menos. */
  premios: { premio: string; cuantos: number }[];
  atributos: Record<Atributo, number>;
  /** Semanas de hábito cumplidas, en total. */
  semanas: number;
  /** El reto de esta semana y cuánto lleva. */
  reto: Reto & { lleva: number; cumplido: boolean; /** El lunes de la semana que corre. */ semana: string; /** Los retos de esta semana para elegir (uno o dos), con lo que lleva cada uno. */ opciones: (Reto & { lleva: number })[]; /** Si la persona eligió el suyo esta semana. */ elegido: boolean };
  /** Retos cumplidos en total: cada uno dio una medalla. */
  medallas: number;
  /** Uno por cada cuatro semanas de objetivo cumplidas. */
  trofeos: number;
}

/** A partir de este nivel el compañero lleva corona. */
export const NIVEL_DE_CORONA = 10;

/** La energía con la que se llega a un nivel: 0, 20, 80, 180, 320, 500… Cada nivel cuesta un poco más que el anterior. */
export const energiaDelNivel = (nivel: number): number => 20 * Math.max(0, nivel - 1) ** 2;
export const nivelDe = (energia: number): number => Math.floor(Math.sqrt(Math.max(0, energia) / 20)) + 1;
/** Cría hasta el nivel 2, joven del 3 al 5, grande desde el 6. */
export const etapaDe = (nivel: number): EtapaDelCompanero => (nivel >= 6 ? 2 : nivel >= 3 ? 1 : 0);
export const NOMBRE_DE_ETAPA: readonly string[] = ["Cría", "Joven", "Grande"];

export function estadoDelCompanero(x: EntradaDelCompanero): EstadoDelCompanero {
  const atributos: Record<Atributo, number> = { fuerza: 0, salud: 0, mente: 0, orden: 0 };
  const premios = new Map<string, number>();
  const sumar = (premio: string, n: number): void => void premios.set(premio, (premios.get(premio) ?? 0) + n);
  const porHabito = new Map(x.habitos.map((h) => [h.id, h]));
  const dias = new Map<string, Set<string>>();
  let sueltas = 0;
  for (const m of x.marcas) {
    if (m.dia > x.hoy) continue;
    const h = porHabito.get(m.habito);
    if (!h) {
      // Una marca cuyo hábito ya no se conoce: sigue valiendo, como estrella.
      sueltas++;
      continue;
    }
    let suyos = dias.get(h.id);
    if (!suyos) dias.set(h.id, (suyos = new Set()));
    suyos.add(m.dia);
  }
  let semanas = 0;
  // Lo que pasó en cada semana, para el reto: días con algo, marcas, pendientes y semanas de objetivo cumplidas.
  const porLunes = new Map<string, { dias: Set<string>; marcas: number; pendientes: number; redondas: number }>();
  const semanaDe = (lunes: string) => {
    let v = porLunes.get(lunes);
    if (!v) porLunes.set(lunes, (v = { dias: new Set(), marcas: 0, pendientes: 0, redondas: 0 }));
    return v;
  };
  for (const h of x.habitos) {
    const suyos = dias.get(h.id);
    if (!suyos?.size) continue;
    const o = objetivoDe(h);
    sumar(o.premio, suyos.size);
    atributos[o.atributo] += suyos.size * ENERGIA_POR_MARCA;
    const porSemana = new Map<string, number>();
    for (const d of suyos) {
      porSemana.set(lunesDe(d), (porSemana.get(lunesDe(d)) ?? 0) + 1);
      const s = semanaDe(lunesDe(d));
      s.dias.add(d);
      s.marcas++;
    }
    for (const [lunes, hechas] of porSemana)
      if (hechas >= metaDeSemana(h, lunes, h.creadoEl)) {
        semanas++;
        semanaDe(lunes).redondas++;
        atributos[o.atributo] += ENERGIA_POR_SEMANA;
      }
  }
  if (sueltas) {
    sumar("estrella", sueltas);
    atributos.orden += sueltas * ENERGIA_POR_MARCA;
  }
  const cerrados = x.cerrados.filter((d) => d <= x.hoy);
  if (cerrados.length) {
    sumar("chispa", cerrados.length);
    atributos.orden += cerrados.length * ENERGIA_POR_PENDIENTE;
    for (const d of cerrados) semanaDe(lunesDe(d)).pendientes++;
  }
  // Retos: cada semana tuvo el suyo; los cumplidos dieron una medalla. Los premios raros no dan energía: son para cuidarlo.
  const esteLunes = lunesDe(x.hoy);
  const esperadasEn = (lunes: string): number => {
    const domingo = sumarDias(lunes, 6);
    let n = 0;
    // Un objetivo archivado ya no se espera desde la semana en que se archivó, pero sí contó en las semanas anteriores.
    // Así el reto de una semana pide lo mismo mientras corre y cuando ya pasó: una medalla ganada no se pierde el lunes.
    // (Si no se sabe cuándo se archivó, se toma que fue esta semana.)
    const vivo = (h: HabitoDelCompanero): boolean => !h.archivado || (h.archivadoEl ? h.archivadoEl > domingo : lunes < esteLunes);
    for (const h of x.habitos) if (h.creadoEl <= domingo && vivo(h)) n += metaDeSemana(h, lunes, h.creadoEl);
    return n;
  };
  const cuentaDe = (lunes: string): SemanaDeReto => {
    const v = porLunes.get(lunes);
    return v ? { dias: v.dias.size, marcas: v.marcas, pendientes: v.pendientes, redondas: v.redondas } : { dias: 0, marcas: 0, pendientes: 0, redondas: 0 };
  };
  let medallas = 0;
  const retoEn = (lunes: string): Reto => retoElegido(lunes, esperadasEn(lunes), x.retos?.[lunes]);
  for (const lunes of porLunes.keys()) if (retoCumplido(retoEn(lunes), cuentaDe(lunes))) medallas++;
  const trofeos = Math.floor(semanas / SEMANAS_POR_TROFEO);
  if (medallas) sumar("medalla", medallas);
  if (trofeos) sumar("trofeo", trofeos);
  const retoDeHoy = retoEn(esteLunes);
  const lleva = avanceDelReto(retoDeHoy, cuentaDe(esteLunes));
  const opciones = retosPosibles(esteLunes, esperadasEn(esteLunes)).map((r) => ({ ...r, lleva: avanceDelReto(r, cuentaDe(esteLunes)) }));
  const energia = ATRIBUTOS.reduce((t, a) => t + atributos[a.clave], 0);
  const nivel = nivelDe(energia);
  const piso = energiaDelNivel(nivel);
  return {
    energia,
    nivel,
    etapa: etapaDe(nivel),
    avance: { tiene: energia - piso, pide: energiaDelNivel(nivel + 1) - piso },
    animo: animoDe(x, dias, cerrados),
    premios: [...premios].map(([premio, cuantos]) => ({ premio, cuantos })).sort((a, b) => b.cuantos - a.cuantos || (a.premio < b.premio ? -1 : 1)),
    atributos,
    semanas,
    reto: { ...retoDeHoy, lleva, cumplido: lleva >= retoDeHoy.meta, semana: esteLunes, opciones, elegido: opciones.some((r) => r.clave === x.retos?.[esteLunes]) },
    medallas,
    trofeos,
  };
}

/** Días sin hacer nada a partir de los cuales el compañero se duerme en vez de estar triste. */
export const DIAS_PARA_DORMIR = 3;

function animoDe(x: EntradaDelCompanero, dias: ReadonlyMap<string, ReadonlySet<string>>, cerrados: readonly string[]): Animo {
  let ultimo = "";
  for (const suyos of dias.values()) for (const d of suyos) if (d > ultimo) ultimo = d;
  for (const d of cerrados) if (d > ultimo) ultimo = d;
  if (ultimo === x.hoy) return "feliz";
  // Nunca ha hecho nada: acaba de llegar, está tranquilo.
  if (!ultimo) return "tranquilo";
  if (diasDeUnDiaAOtro(ultimo, x.hoy) >= DIAS_PARA_DORMIR) return "dormido";
  const ayer = sumarDias(x.hoy, -1);
  if (ultimo === ayer) return "tranquilo";
  const vacio: ReadonlySet<string> = new Set();
  const tocaba = x.habitos.some((h) => !h.archivado && h.creadoEl <= ayer && habitoCuentaHoy(h, dias.get(h.id) ?? vacio, ayer, h.creadoEl));
  return tocaba ? "triste" : "tranquilo";
}

/** Lo que se le dice a la persona sobre el ánimo. Sin regaños, sin rojo, sin «fallaste». */
export function fraseDeAnimo(animo: Animo, nombre: string): string {
  if (animo === "feliz") return `${nombre} está feliz: hoy ya cumpliste algo.`;
  if (animo === "triste") return `${nombre} te extrañó ayer. Con una sola cosa de hoy se le pasa.`;
  if (animo === "dormido") return `${nombre} duerme tranquilo. Despierta en cuanto cumplas algo.`;
  return `${nombre} está tranquilo, listo para hoy.`;
}

/** Lo que cambió entre dos momentos: sirve para festejar justo después de marcar algo. */
export function cambioDelCompanero(antes: Pick<EstadoDelCompanero, "nivel" | "etapa">, despues: Pick<EstadoDelCompanero, "nivel" | "etapa">): { subio: boolean; crecio: boolean } {
  return { subio: despues.nivel > antes.nivel, crecio: despues.etapa > antes.etapa };
}
