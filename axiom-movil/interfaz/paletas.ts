// Los colores de Nemi, como datos. Sin React ni teléfono: así una prueba puede medir su contraste.
// ESTE ES EL ÚNICO ARCHIVO CON COLORES. Las pantallas los piden por nombre a través del tema (interfaz/tema.tsx).
//
// «Mercado vivo» (0.18.0): un mercado mexicano por la mañana. Fondo claro y cálido, puestos bien acomodados y cada
// producto con su color. El orden viene de la cuadrícula; la alegría, del color y del personaje.
//
// Un color, un significado:
// - `acento` es «lo que puedes tocar» (botón principal, lugar activo, lo elegido).
// - El color de clase es «de qué trata» (ejercicio, salud, dinero…). Es igual en las seis paletas: se aprende una vez.
// - `secundario` es identidad y celebración. Nunca es un botón de guardar.
// - Éxito, atención y error son estados, y siempre van con su palabra o su icono; nunca solo color.
//
// Seis paletas que la persona elige (Yo › Ajustes › Apariencia), cada una en claro y en oscuro. Los valores son los del
// encargo (referencias/PROMPT_1_VISUAL.md, sección 4.2) y la prueba MV01 los compara uno por uno contra ese documento.
//
// Dos reglas que salen de medir esos valores (prueba MV02):
// 1. Sobre `panelAlto` (zonas hundidas y controles segmentados) solo van `tinta`, `tintaSuave` y `acento`: un color de
//    clase o de estado ahí baja de 4.5 en varias paletas.
// 2. `contorno` es borde solo sobre `fondo`, `panel` y `panelAlto`. Lo elegido (sobre `acentoSuave`) lleva borde de `acento`.
import type { Clase } from "../nucleo/clases";

export type ClaveDePaleta = "mercado" | "cempasuchil" | "laguna" | "nopal" | "jacaranda" | "contraste";
export type Modo = "claro" | "oscuro";
export type Fase = "amanecer" | "dia" | "tarde" | "noche";

/** El color propio de una clase de pendiente. */
export interface ColorDeClase {
  /** El color: banda, icono, relleno de un círculo cumplido, segmento del anillo. */
  color: string;
  /** La letra o el icono encima de ese color. */
  sobre: string;
  /** El fondo de su ficha: el panel con una pizca del color. */
  suave: string;
}

export interface Paleta {
  /** true = fondo oscuro. Cambia la barra de estado y el teclado. */
  oscura: boolean;
  /** La página. */
  fondo: string;
  /** Tarjetas, barra de abajo y campos. */
  panel: string;
  /** Fondo de controles segmentados y zonas hundidas. Encima solo van tinta, tintaSuave y acento. */
  panelAlto: string;
  /** Texto principal. */
  tinta: string;
  /** Texto de apoyo. */
  tintaSuave: string;
  /** Texto de ejemplo dentro de un campo. */
  tenue: string;
  /** Separadores decorativos: no llevan información. */
  linea: string;
  /** La parte vacía de una barra o de un anillo. */
  riel: string;
  /** Borde de algo que se toca. Contraste de 3 o más sobre fondo, panel y panelAlto. */
  contorno: string;
  /** Lo que puedes tocar: botón principal, lugar activo, lo elegido. Sirve de letra, de icono y de relleno. */
  acento: string;
  /** La letra encima de un relleno de acento (y de secundario). */
  sobre: string;
  /** Botón secundario y elementos elegidos. */
  acentoSuave: string;
  /** Identidad, celebración y detalles. NUNCA un botón de guardar. */
  secundario: string;
  secundarioSuave: string;
  // Estados. Siempre con su palabra o su icono al lado, nunca solo color.
  exito: string;
  exitoSuave: string;
  atencion: string;
  atencionSuave: string;
  error: string;
  errorSuave: string;
  /** La franja de Deshacer va invertida para que se distinga de todo lo demás. */
  inverso: string;
  sobreInverso: string;
  /** El fondo del botón dentro de esa franja. Su letra es `inverso`, en claro y en oscuro. */
  accionEnInverso: string;
  /** El color propio de cada clase de pendiente. */
  clase: Record<Clase, ColorDeClase>;
}

export interface DefinicionDePaleta {
  clave: ClaveDePaleta;
  /** El nombre que se ve en el selector. */
  nombre: string;
  descripcion: string;
  claro: Paleta;
  oscuro: Paleta;
}

/** Lo que cada paleta trae escrito: todo menos `oscura` y `clase`, que se calculan. */
type Base = Omit<Paleta, "oscura" | "clase">;

const HEX = /^#[0-9A-Fa-f]{6}$/;

/**
 * Mezcla dos colores «#RRGGBB»: `a` con una parte `t` de `b` (0 = todo `a`, 1 = todo `b`). Función pura.
 * Una parte fuera de 0 a 1 se acota; si no es un número, cuenta como 0.
 */
export function mezclar(a: string, b: string, t: number): string {
  if (!HEX.test(a) || !HEX.test(b)) throw new Error(`mezclar: se esperaban dos colores #RRGGBB y llegaron «${a}» y «${b}»`);
  const parte = Number.isFinite(t) ? Math.max(0, Math.min(1, t)) : 0;
  let salida = "#";
  for (const i of [1, 3, 5]) {
    const canal = Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - parte) + parseInt(b.slice(i, i + 2), 16) * parte);
    salida += canal.toString(16).padStart(2, "0");
  }
  return salida.toUpperCase();
}

/**
 * El color de cada clase, igual en las seis paletas para que se aprenda una sola vez (encargo, sección 4.3).
 * Varias clases se parecen para quien distingue mal los colores: por eso el color siempre va con su icono y, cuando
 * hay espacio, con su nombre.
 */
export const COLOR_DE_CLASE: Record<Clase, Record<Modo, string>> = {
  ejercicio: { claro: "#B84600", oscuro: "#FFA060" },
  salud: { claro: "#C0204A", oscuro: "#FF80AA" },
  personas: { claro: "#B02080", oscuro: "#FF88D8" },
  trabajo: { claro: "#0058C0", oscuro: "#80B8FF" },
  estudio: { claro: "#8A30A0", oscuro: "#E0A0F0" },
  dinero: { claro: "#00704A", oscuro: "#58D0A0" },
  compras: { claro: "#8A5A00", oscuro: "#FFD040" },
  casa: { claro: "#006C80", oscuro: "#40D0E0" },
  otro: { claro: "#505A70", oscuro: "#B8C0D0" },
};

/** La letra o el icono encima del color de una clase. */
export const SOBRE_CLASE: Record<Modo, string> = { claro: "#FFFFFF", oscuro: "#141020" };
/** Cuánto del color de la clase lleva su tono suave: 8 % en claro y 14 % en oscuro. */
export const PARTE_DE_CLASE: Record<Modo, number> = { claro: 0.08, oscuro: 0.14 };

const ORDEN_DE_CLASES: readonly Clase[] = ["ejercicio", "salud", "personas", "trabajo", "estudio", "dinero", "compras", "casa", "otro"];

/** Los colores de clase de una paleta. En «Alto contraste» el suave es el panel: la ficha se distingue por su borde. */
function clasesDe(panel: string, modo: Modo, sinSuave: boolean): Record<Clase, ColorDeClase> {
  const salida = {} as Record<Clase, ColorDeClase>;
  for (const c of ORDEN_DE_CLASES) {
    const color = COLOR_DE_CLASE[c][modo];
    salida[c] = { color, sobre: SOBRE_CLASE[modo], suave: sinSuave ? panel : mezclar(panel, color, PARTE_DE_CLASE[modo]) };
  }
  return salida;
}

function definir(clave: ClaveDePaleta, nombre: string, descripcion: string, claro: Base, oscuro: Base): DefinicionDePaleta {
  const sinSuave = clave === "contraste";
  return {
    clave,
    nombre,
    descripcion,
    claro: { oscura: false, ...claro, clase: clasesDe(claro.panel, "claro", sinSuave) },
    oscuro: { oscura: true, ...oscuro, clase: clasesDe(oscuro.panel, "oscuro", sinSuave) },
  };
}

/** Las seis paletas, con los valores exactos del encargo. La primera es la recomendada y la de fábrica. */
export const PALETAS: Record<ClaveDePaleta, DefinicionDePaleta> = {
  mercado: definir("mercado", "Mercado", "Añil y rosa mexicano sobre crema", {
    fondo: "#FAF6F0", panel: "#FFFFFF", panelAlto: "#EDE8E4",
    tinta: "#1A1430", tintaSuave: "#5A5070", tenue: "#716C7B",
    linea: "#DDD9D7", riel: "#DDD9D7", contorno: "#86808C",
    acento: "#4A30C0", sobre: "#FFFFFF", acentoSuave: "#F1EEFA",
    secundario: "#C81E66", secundarioSuave: "#FBEDF3",
    exito: "#207840", exitoSuave: "#EDF4F0",
    atencion: "#B05000", atencionSuave: "#F9F1EB",
    error: "#C0202A", errorSuave: "#FAEDEE",
    inverso: "#1A1430", sobreInverso: "#FAF6F0", accionEnInverso: "#8876D5",
  }, {
    fondo: "#141020", panel: "#201A30", panelAlto: "#2F2B3A",
    tinta: "#F6F0FA", tintaSuave: "#C0B8D8", tenue: "#8C8794",
    linea: "#3D3847", riel: "#3D3847", contorno: "#7C7784",
    acento: "#AAA0FF", sobre: "#141020", acentoSuave: "#332D4D",
    secundario: "#FF6CA8", secundarioSuave: "#3F2541",
    exito: "#58D088", exitoSuave: "#28333C",
    atencion: "#FFB040", atencionSuave: "#3F2F32",
    error: "#FF7077", errorSuave: "#3F263A",
    inverso: "#F6F0FA", sobreInverso: "#141020", accionEnInverso: "#6B64A1",
  }),
  cempasuchil: definir("cempasuchil", "Cempasúchil", "Naranja de flor y azul talavera", {
    fondo: "#FCF6EE", panel: "#FFFFFF", panelAlto: "#EFE9E1",
    tinta: "#2A1A10", tintaSuave: "#6C5040", tenue: "#786B62",
    linea: "#E1D9D1", riel: "#E1D9D1", contorno: "#8B7F76",
    acento: "#B04A00", sobre: "#FFFFFF", acentoSuave: "#F9F1EB",
    secundario: "#0060A0", secundarioSuave: "#EBF2F7",
    exito: "#207840", exitoSuave: "#EDF4F0",
    atencion: "#8A5A00", atencionSuave: "#F6F2EB",
    error: "#C0202A", errorSuave: "#FAEDEE",
    inverso: "#2A1A10", sobreInverso: "#FCF6EE", accionEnInverso: "#C8804C",
  }, {
    fondo: "#181010", panel: "#2A2018", panelAlto: "#332C2B",
    tinta: "#FCF6EE", tintaSuave: "#D8C0A8", tenue: "#938C88",
    linea: "#413938", riel: "#413938", contorno: "#7F7874",
    acento: "#FFA040", sobre: "#181010", acentoSuave: "#48321E",
    secundario: "#60B8FF", secundarioSuave: "#323538",
    exito: "#58D088", exitoSuave: "#303928",
    atencion: "#FFD040", atencionSuave: "#48391E",
    error: "#FF7077", errorSuave: "#482B25",
    inverso: "#FCF6EE", sobreInverso: "#181010", accionEnInverso: "#99612B",
  }),
  laguna: definir("laguna", "Laguna", "Azul de agua y rosa de nenúfar", {
    fondo: "#F0F8FA", panel: "#FFFFFF", panelAlto: "#E3ECEE",
    tinta: "#10283A", tintaSuave: "#406078", tenue: "#5E717D",
    linea: "#D3DDE1", riel: "#D3DDE1", contorno: "#73848E",
    acento: "#006C80", sobre: "#FFFFFF", acentoSuave: "#EBF3F5",
    secundario: "#C0306C", secundarioSuave: "#FAEEF3",
    exito: "#207840", exitoSuave: "#EDF4F0",
    atencion: "#A05800", atencionSuave: "#F7F2EB",
    error: "#C0202A", errorSuave: "#FAEDEE",
    inverso: "#10283A", sobreInverso: "#F0F8FA", accionEnInverso: "#529BA9",
  }, {
    fondo: "#101820", panel: "#182830", panelAlto: "#2B333A",
    tinta: "#F0F8FA", tintaSuave: "#B0C8D0", tenue: "#899196",
    linea: "#384047", riel: "#384047", contorno: "#798186",
    acento: "#40D0E0", sobre: "#101820", acentoSuave: "#1E4049",
    secundario: "#FF80AA", secundarioSuave: "#383441",
    exito: "#58D088", exitoSuave: "#21403C",
    atencion: "#FFB040", atencionSuave: "#383B32",
    error: "#FF7077", errorSuave: "#38323A",
    inverso: "#F0F8FA", sobreInverso: "#101820", accionEnInverso: "#297884",
  }),
  nopal: definir("nopal", "Nopal", "Verde de penca y rosa de tuna", {
    fondo: "#F4F8F0", panel: "#FFFFFF", panelAlto: "#E7EBE3",
    tinta: "#142014", tintaSuave: "#506050", tenue: "#677065",
    linea: "#D7DCD3", riel: "#D7DCD3", contorno: "#7B8379",
    acento: "#207040", sobre: "#FFFFFF", acentoSuave: "#EDF4F0",
    secundario: "#C03080", secundarioSuave: "#FAEEF5",
    exito: "#007A3C", exitoSuave: "#EBF4EF",
    atencion: "#A05800", atencionSuave: "#F7F2EB",
    error: "#C0202A", errorSuave: "#FAEDEE",
    inverso: "#142014", sobreInverso: "#F4F8F0", accionEnInverso: "#639B79",
  }, {
    fondo: "#101810", panel: "#1A281A", panelAlto: "#2B332B",
    tinta: "#F4F8F0", tintaSuave: "#C0D0B8", tenue: "#8B9189",
    linea: "#394038", riel: "#394038", contorno: "#797F77",
    acento: "#88E088", sobre: "#101810", acentoSuave: "#294229",
    secundario: "#FF88C8", secundarioSuave: "#3A3532",
    exito: "#58D088", exitoSuave: "#234029",
    atencion: "#FFB040", atencionSuave: "#3A3B1F",
    error: "#FF7077", errorSuave: "#3A3227",
    inverso: "#F4F8F0", sobreInverso: "#101810", accionEnInverso: "#4A784A",
  }),
  jacaranda: definir("jacaranda", "Jacaranda", "Morado de flor y azul de tarde", {
    fondo: "#F8F4FC", panel: "#FFFFFF", panelAlto: "#EBE7F0",
    tinta: "#201430", tintaSuave: "#605070", tenue: "#72697E",
    linea: "#DCD7E1", riel: "#DCD7E1", contorno: "#867D90",
    acento: "#7030B0", sobre: "#FFFFFF", acentoSuave: "#F4EEF9",
    secundario: "#006C80", secundarioSuave: "#EBF3F5",
    exito: "#207840", exitoSuave: "#EDF4F0",
    atencion: "#A05800", atencionSuave: "#F7F2EB",
    error: "#C0202A", errorSuave: "#FAEDEE",
    inverso: "#201430", sobreInverso: "#F8F4FC", accionEnInverso: "#9E72C9",
  }, {
    fondo: "#181020", panel: "#281A38", panelAlto: "#332B3A",
    tinta: "#F8F4FC", tintaSuave: "#D0C0E0", tenue: "#8F8995",
    linea: "#403948", riel: "#403948", contorno: "#7F7985",
    acento: "#C8A0FF", sobre: "#181020", acentoSuave: "#3E2D54",
    secundario: "#40D0E0", secundarioSuave: "#2B3350",
    exito: "#58D088", exitoSuave: "#2F3343",
    atencion: "#FFB040", atencionSuave: "#462F39",
    error: "#FF7077", errorSuave: "#462641",
    inverso: "#F8F4FC", sobreInverso: "#181020", accionEnInverso: "#7B619D",
  }),
  contraste: definir("contraste", "Alto contraste", "Blanco y negro, con lo mínimo de color", {
    fondo: "#FFFFFF", panel: "#F4F4F4", panelAlto: "#F0F0F0",
    tinta: "#000000", tintaSuave: "#333333", tenue: "#6B6B6B",
    linea: "#DEDEDE", riel: "#DEDEDE", contorno: "#878787",
    acento: "#0030A0", sobre: "#FFFFFF", acentoSuave: "#E0E4ED",
    secundario: "#A00060", secundarioSuave: "#EDE0E8",
    exito: "#005A20", exitoSuave: "#E0E8E3",
    atencion: "#804000", atencionSuave: "#EBE6E0",
    error: "#A00000", errorSuave: "#EDE0E0",
    inverso: "#000000", sobreInverso: "#FFFFFF", accionEnInverso: "#5776C0",
  }, {
    fondo: "#000000", panel: "#141414", panelAlto: "#1F1F1F",
    tinta: "#FFFFFF", tintaSuave: "#D0D0D0", tenue: "#828282",
    linea: "#2E2E2E", riel: "#2E2E2E", contorno: "#6E6E6E",
    acento: "#FFD040", sobre: "#000000", acentoSuave: "#352E1A",
    secundario: "#FF88C8", secundarioSuave: "#35242D",
    exito: "#58D088", exitoSuave: "#1E2E24",
    atencion: "#FFB040", atencionSuave: "#352A1A",
    error: "#FF7077", errorSuave: "#352122",
    inverso: "#FFFFFF", sobreInverso: "#000000", accionEnInverso: "#8A7023",
  }),
};

/** En el orden en que se ofrecen en el selector. */
export const CLAVES_DE_PALETA: readonly ClaveDePaleta[] = ["mercado", "cempasuchil", "laguna", "nopal", "jacaranda", "contraste"];
/** La recomendada: añil para actuar y rosa mexicano para identidad, sobre crema. */
export const PALETA_DE_FABRICA: ClaveDePaleta = "mercado";

export const esClaveDePaleta = (v: unknown): v is ClaveDePaleta => typeof v === "string" && CLAVES_DE_PALETA.some((c) => c === v);
/** La paleta guardada; lo que falta o no se reconoce es la de fábrica, sin error. */
export const leerClaveDePaleta = (v: unknown): ClaveDePaleta => (esClaveDePaleta(v) ? v : PALETA_DE_FABRICA);
export const paletaDe = (clave: ClaveDePaleta, modo: Modo): Paleta => PALETAS[clave][modo];

/**
 * La única sombra de la app, muy suave y solo en claro: la lleva la hoja de crear y la franja de Deshacer.
 * En oscuro no hay sombra: hay borde de `linea`.
 */
export const SOMBRA: Record<Modo, string | undefined> = { claro: "0px 8px 24px rgba(26, 20, 48, 0.12)", oscuro: undefined };

/** Lo que se toca, mientras está presionado, se cubre con un velo de tinta a esta opacidad: 8 %. */
export const PARTE_DE_PRESION = 0.08;
/** El velo detrás de una hoja inferior: el color inverso a esta opacidad. */
export const PARTE_DE_VELO = 0.4;

/** Lo que la persona elige en Ajustes. «automatico» sigue al teléfono. */
export const PREFERENCIAS_DE_TEMA = ["automatico", "claro", "oscuro"] as const;
export type PreferenciaDeTema = (typeof PREFERENCIAS_DE_TEMA)[number];
export const esPreferenciaDeTema = (v: unknown): v is PreferenciaDeTema => PREFERENCIAS_DE_TEMA.some((p) => p === v);

/** Qué modo toca: el elegido, o el del teléfono si se dejó en automático. Sin dato del teléfono, claro. */
export function modoPara(preferencia: PreferenciaDeTema, delTelefono: string | null | undefined): Modo {
  if (preferencia === "claro") return "claro";
  if (preferencia === "oscuro") return "oscuro";
  return delTelefono === "dark" ? "oscuro" : "claro";
}

export const SALUDO: Record<Fase, string> = { amanecer: "Buenos días", dia: "Buen día", tarde: "Buenas tardes", noche: "Buenas noches" };

/** "07:30" → fase del día. */
export function faseDe(hora: string): Fase {
  const h = Number(hora.slice(0, 2));
  return h >= 5 && h < 9 ? "amanecer" : h >= 9 && h < 17 ? "dia" : h >= 17 && h < 21 ? "tarde" : "noche";
}

const luminancia = (hex: string): number => {
  const canal = (i: number): number => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
};

/** Contraste entre dos colores «#RRGGBB» según WCAG: de 1 (iguales) a 21 (negro sobre blanco). */
export function contraste(a: string, b: string): number {
  const [clara, oscura] = [luminancia(a), luminancia(b)].sort((x, y) => y - x) as [number, number];
  return (clara + 0.05) / (oscura + 0.05);
}

export interface Pareja {
  que: string;
  letra: string;
  fondo: string;
  /** 4.5 para texto; 3 para contornos que se tocan y dibujos que llevan información. */
  minimo: 4.5 | 3;
}

/**
 * Las parejas de letra y fondo que la app usa de verdad, con su mínimo. Si alguien cambia un color y una pareja baja
 * del mínimo, las pruebas M130 y MV02 fallan. Lo que NO está aquí no se usa (ver las dos reglas del encabezado).
 */
export function parejasDe(p: Paleta): Pareja[] {
  const parejas: Pareja[] = [];
  const texto = (que: string, letra: string, fondo: string): void => void parejas.push({ que, letra, fondo, minimo: 4.5 });
  const dibujo = (que: string, letra: string, fondo: string): void => void parejas.push({ que, letra, fondo, minimo: 3 });
  const superficies: [string, string][] = [["fondo", p.fondo], ["panel", p.panel], ["panelAlto", p.panelAlto], ["acentoSuave", p.acentoSuave], ["secundarioSuave", p.secundarioSuave]];
  for (const [nombre, fondo] of superficies) {
    texto(`texto principal sobre ${nombre}`, p.tinta, fondo);
    texto(`texto de apoyo sobre ${nombre}`, p.tintaSuave, fondo);
    texto(`acento como letra sobre ${nombre}`, p.acento, fondo);
  }
  for (const [nombre, fondo] of superficies.slice(0, 3)) dibujo(`contorno que se toca sobre ${nombre}`, p.contorno, fondo);
  for (const [nombre, fondo] of superficies.slice(0, 2)) {
    texto(`secundario como letra sobre ${nombre}`, p.secundario, fondo);
    texto(`éxito sobre ${nombre}`, p.exito, fondo);
    texto(`atención sobre ${nombre}`, p.atencion, fondo);
    texto(`error sobre ${nombre}`, p.error, fondo);
    texto(`texto de ejemplo en un campo sobre ${nombre}`, p.tenue, fondo);
  }
  texto("letra sobre botón de acento", p.sobre, p.acento);
  texto("letra sobre secundario", p.sobre, p.secundario);
  texto("secundario sobre su suave", p.secundario, p.secundarioSuave);
  texto("éxito sobre su suave", p.exito, p.exitoSuave);
  texto("atención sobre su suave", p.atencion, p.atencionSuave);
  texto("error sobre su suave", p.error, p.errorSuave);
  texto("texto sobre aviso de éxito", p.tinta, p.exitoSuave);
  texto("texto sobre aviso de atención", p.tinta, p.atencionSuave);
  texto("texto sobre aviso de error", p.tinta, p.errorSuave);
  texto("franja de Deshacer", p.sobreInverso, p.inverso);
  texto("letra del botón dentro de la franja", p.inverso, p.accionEnInverso);
  dibujo("botón dentro de la franja contra la franja", p.accionEnInverso, p.inverso);
  dibujo("parte llena de una barra contra la vacía", p.acento, p.riel);
  dibujo("palanca encendida del interruptor", p.sobre, p.acento);
  dibujo("palanca apagada del interruptor sobre su riel", p.contorno, p.panelAlto);
  for (const c of ORDEN_DE_CLASES) {
    const k = p.clase[c];
    texto(`clase ${c} sobre fondo`, k.color, p.fondo);
    texto(`clase ${c} sobre panel`, k.color, p.panel);
    texto(`clase ${c} sobre su suave`, k.color, k.suave);
    texto(`letra sobre el color de ${c}`, k.sobre, k.color);
    texto(`texto principal sobre el suave de ${c}`, p.tinta, k.suave);
    dibujo(`segmento cumplido de ${c} contra el que falta`, k.color, p.riel);
  }
  return parejas;
}
