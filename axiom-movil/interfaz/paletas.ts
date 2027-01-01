// Los colores de AXIOM Personal, como datos. Sin React ni teléfono: así una prueba puede medir su contraste.
// ESTE ES EL ÚNICO ARCHIVO CON COLORES. Las pantallas los piden por nombre a través del tema (interfaz/tema.tsx).
//
// Dos paletas hermanas, «día» y «noche», con la misma idea (plan 1.0, fase 1):
// - Calma y azul agave. Mucha luz de día; de noche, un fondo hondo sin neones.
// - Un solo matiz de marca (azul agave) y un toque cálido (cempasúchil) que se usa SOLO para «lo que sigue» y el icono.
// - Los grises llevan una pizca del matiz de marca para que todo se sienta de la misma familia.
// - Atención (ámbar) y error (rojo) siempre van con su palabra; nunca solo color.

export type Fase = "amanecer" | "dia" | "tarde" | "noche";

export interface Paleta {
  /** true = fondo oscuro. Cambia la barra de estado y el teclado. */
  oscura: boolean;
  // Superficies, de la más lejana a la más cercana.
  fondo: string;
  panel: string;
  panelAlto: string;
  /** El carril vacío de una barra de avance. */
  riel: string;
  linea: string;
  /** Contorno de algo que se toca (el círculo de un pendiente). Contraste de 3 o más. */
  contorno: string;
  // Texto.
  tinta: string;
  tintaSuave: string;
  suave: string;
  /** Texto de ejemplo dentro de un campo. */
  tenue: string;
  // Marca. `acento` (agave) sirve para letra, iconos y rellenos; `sobre` es la letra encima de un relleno de acento.
  acento: string;
  sobre: string;
  /** Agave hondo: el encabezado de Hoy y el micrófono. */
  hondo: string;
  sobreHondo: string;
  suaveEnHondo: string;
  /** Solo adorno: no lleva información. */
  acentoMedio: string;
  /** Agave claro: fondo de lo elegido, de una nota de información y del botón secundario. */
  acentoSuave: string;
  acentoBorde: string;
  /** Cempasúchil. Solo «lo que sigue» y el icono; nunca letra. */
  calido: string;
  calidoSuave: string;
  // El agave de Hoy, sobre agave hondo.
  pencaCumplida: string;
  pencaFalta: string;
  // Estados. Siempre con una palabra al lado, nunca solo color.
  ambar: string;
  ambarFondo: string;
  rojo: string;
  rojoFondo: string;
  /** El mensaje de confirmación va invertido para que se distinga de todo lo demás. */
  inverso: string;
  sobreInverso: string;
}

/** Día: blanco de cal, azul agave, tinta de obsidiana y un punto de cempasúchil. */
const dia: Paleta = {
  oscura: false,
  fondo: "#EFF4F6",
  panel: "#FFFFFF",
  panelAlto: "#E6EEF1",
  riel: "#D5E0E4",
  linea: "#D5E0E4",
  contorno: "#6F838A",
  tinta: "#10252C",
  tintaSuave: "#2E444B",
  suave: "#4C6068",
  tenue: "#63757C",
  acento: "#1E6479",
  sobre: "#FFFFFF",
  hondo: "#0F4454",
  sobreHondo: "#FFFFFF",
  suaveEnHondo: "#BFDCE4",
  acentoMedio: "#6BA9BE",
  acentoSuave: "#D6EAF1",
  acentoBorde: "#9BC6D5",
  calido: "#F0BE5A",
  calidoSuave: "#FEEED3",
  pencaCumplida: "#7FBBCB",
  pencaFalta: "#1A5566",
  ambar: "#7C500F",
  ambarFondo: "#FCEED6",
  rojo: "#A83634",
  rojoFondo: "#FEEBEB",
  inverso: "#10252C",
  sobreInverso: "#FFFFFF",
};

/** Noche: el mismo agave con la luz apagada. Fondo hondo, letra clara y nada que brille de más. */
const noche: Paleta = {
  oscura: true,
  fondo: "#0E191D",
  panel: "#16252B",
  panelAlto: "#1B2E35",
  riel: "#24383F",
  linea: "#24383F",
  contorno: "#6E878F",
  tinta: "#E6EFF1",
  tintaSuave: "#C6D4D8",
  suave: "#9DB2B9",
  tenue: "#8499A0",
  acento: "#86C6D8",
  sobre: "#0E191D",
  hondo: "#12323D",
  sobreHondo: "#E6EFF1",
  suaveEnHondo: "#A9C6CF",
  acentoMedio: "#4F91A7",
  acentoSuave: "#1D3C47",
  acentoBorde: "#2F5C6B",
  calido: "#F0BE5A",
  calidoSuave: "#382C15",
  pencaCumplida: "#6FB0C2",
  pencaFalta: "#1B424F",
  // Los ámbares y rojos de día, calculados para fondo oscuro: misma familia, letra clara sobre un fondo apagado.
  ambar: "#EEC474",
  ambarFondo: "#2F2512",
  rojo: "#F4918E",
  rojoFondo: "#3A1D1C",
  inverso: "#E6EFF1",
  sobreInverso: "#0E191D",
};

export const PALETAS = { dia, noche } as const;

/** La sombra de lo que flota de día (agave hondo, muy transparente). De noche no hay sombra: hay borde. */
export const SOMBRA_DE_DIA = "0px 10px 28px rgba(15, 68, 84, 0.16)";
export type NombreDePaleta = keyof typeof PALETAS;

/** Lo que la persona elige en Ajustes. «automatico» sigue al teléfono. */
export const PREFERENCIAS_DE_TEMA = ["automatico", "claro", "oscuro"] as const;
export type PreferenciaDeTema = (typeof PREFERENCIAS_DE_TEMA)[number];
export const esPreferenciaDeTema = (v: unknown): v is PreferenciaDeTema => PREFERENCIAS_DE_TEMA.some((p) => p === v);

/** Qué paleta toca: la elegida, o la del teléfono si se dejó en automático. Sin dato del teléfono, de día. */
export function paletaPara(preferencia: PreferenciaDeTema, delTelefono: string | null | undefined): NombreDePaleta {
  if (preferencia === "claro") return "dia";
  if (preferencia === "oscuro") return "noche";
  return delTelefono === "dark" ? "noche" : "dia";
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

/**
 * Las parejas de letra y fondo que la app usa de verdad, con su mínimo: 4.5 para texto y 3 para contornos que se tocan
 * y para dibujos que llevan información. Si alguien cambia un color y una pareja baja del mínimo, la prueba M130 falla.
 */
export function parejasDe(p: Paleta): { que: string; letra: string; fondo: string; minimo: number }[] {
  const superficies = [p.fondo, p.panel, p.panelAlto, p.acentoSuave];
  return [
    ...superficies.flatMap((fondo) => [
      { que: "texto principal", letra: p.tinta, fondo, minimo: 4.5 },
      { que: "texto secundario", letra: p.tintaSuave, fondo, minimo: 4.5 },
      { que: "texto de apoyo", letra: p.suave, fondo, minimo: 4.5 },
      { que: "acento como letra", letra: p.acento, fondo, minimo: 4.5 },
      { que: "contorno que se toca", letra: p.contorno, fondo, minimo: 3 },
    ]),
    { que: "letra sobre botón de acento", letra: p.sobre, fondo: p.acento, minimo: 4.5 },
    { que: "texto de ejemplo en un campo", letra: p.tenue, fondo: p.panel, minimo: 4.5 },
    // El encabezado de Hoy y el micrófono, sobre agave hondo.
    { que: "cifra y títulos sobre agave hondo", letra: p.sobreHondo, fondo: p.hondo, minimo: 4.5 },
    { que: "texto suave sobre agave hondo", letra: p.suaveEnHondo, fondo: p.hondo, minimo: 4.5 },
    { que: "penca cumplida sobre agave hondo", letra: p.pencaCumplida, fondo: p.hondo, minimo: 3 },
    { que: "penca que sigue sobre agave hondo", letra: p.calido, fondo: p.hondo, minimo: 3 },
    { que: "icono del micrófono sobre agave hondo", letra: p.sobreHondo, fondo: p.hondo, minimo: 3 },
    // El punto de «lo que sigue» va junto a su letrero; aun así se pide que se vea.
    { que: "hábito cumplido: icono sobre acento", letra: p.sobre, fondo: p.acento, minimo: 3 },
    // Estados.
    { que: "atención sobre su fondo", letra: p.ambar, fondo: p.ambarFondo, minimo: 4.5 },
    { que: "atención sobre panel", letra: p.ambar, fondo: p.panel, minimo: 4.5 },
    { que: "atención sobre fondo", letra: p.ambar, fondo: p.fondo, minimo: 4.5 },
    { que: "error sobre su fondo", letra: p.rojo, fondo: p.rojoFondo, minimo: 4.5 },
    { que: "error sobre panel", letra: p.rojo, fondo: p.panel, minimo: 4.5 },
    { que: "error sobre fondo", letra: p.rojo, fondo: p.fondo, minimo: 4.5 },
    { que: "texto sobre aviso de atención", letra: p.tinta, fondo: p.ambarFondo, minimo: 4.5 },
    { que: "texto sobre aviso de error", letra: p.tinta, fondo: p.rojoFondo, minimo: 4.5 },
    { que: "mensaje de confirmación", letra: p.sobreInverso, fondo: p.inverso, minimo: 4.5 },
    { que: "palanca apagada del interruptor sobre su riel", letra: p.contorno, fondo: p.panelAlto, minimo: 3 },
    { que: "palanca encendida del interruptor", letra: p.sobre, fondo: p.acento, minimo: 3 },
    // El botón «Deshacer» del mensaje es un bloque de agave claro sobre el mensaje: su borde se tiene que ver.
    { que: "botón dentro del mensaje de confirmación", letra: p.acentoSuave, fondo: p.inverso, minimo: 3 },
  ];
}
