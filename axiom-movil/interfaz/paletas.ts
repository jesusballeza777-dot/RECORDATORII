// Los colores de Nemi, como datos. Sin React ni teléfono: así una prueba puede medir su contraste.
// ESTE ES EL ÚNICO ARCHIVO CON COLORES. Las pantallas los piden por nombre a través del tema (interfaz/tema.tsx).
//
// Dos paletas hermanas, «día» y «noche», con la misma idea (plan 1.0, fase 1):
// - Calma y azul agave. Mucha luz de día; de noche, un fondo hondo sin neones.
// - Desde la 0.11.0, «Agave suave»: el dueño pidió colores más amables. Es la misma familia con menos peso: el agave
//   hondo del encabezado se aclara, la tinta deja de ser casi negra, el fondo pierde frío y el cempasúchil se vuelve miel.
//   Todo sigue pasando el contraste de lectura (M130).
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

/** Día: blanco de cal, agave suave, tinta de pizarra y un punto de cempasúchil color miel. */
const dia: Paleta = {
  oscura: false,
  fondo: "#F2F6F6",
  panel: "#FFFFFF",
  panelAlto: "#E8F0F0",
  riel: "#D9E4E4",
  linea: "#D9E4E4",
  contorno: "#718689",
  tinta: "#1A2F34",
  tintaSuave: "#34494E",
  suave: "#4F6468",
  tenue: "#62767A",
  acento: "#1F6C7E",
  sobre: "#FFFFFF",
  hondo: "#1F6977",
  sobreHondo: "#FFFFFF",
  suaveEnHondo: "#D3E8EC",
  acentoMedio: "#76B4BF",
  acentoSuave: "#DCEEF1",
  acentoBorde: "#A6CDD4",
  calido: "#F4C56E",
  calidoSuave: "#FEF1DA",
  pencaCumplida: "#9DD0D8",
  pencaFalta: "#2C7C8A",
  ambar: "#7A5212",
  ambarFondo: "#FCF0DA",
  rojo: "#A63D3B",
  rojoFondo: "#FDEDEC",
  inverso: "#1A2F34",
  sobreInverso: "#FFFFFF",
};

/** Noche: el mismo agave con la luz apagada. Fondo hondo, letra clara y nada que brille de más. */
const noche: Paleta = {
  oscura: true,
  fondo: "#111C1F",
  panel: "#19282C",
  panelAlto: "#1B2C31",
  riel: "#283C41",
  linea: "#283C41",
  contorno: "#72898D",
  tinta: "#E8F0F1",
  tintaSuave: "#C9D6D8",
  suave: "#A1B5B9",
  tenue: "#889CA0",
  acento: "#8FCAD8",
  sobre: "#111C1F",
  hondo: "#17393F",
  sobreHondo: "#E8F0F1",
  suaveEnHondo: "#AECACF",
  acentoMedio: "#5598A5",
  acentoSuave: "#203F46",
  acentoBorde: "#325F69",
  calido: "#F4C56E",
  calidoSuave: "#3A2E17",
  pencaCumplida: "#78B7C2",
  pencaFalta: "#1F4750",
  // Los ámbares y rojos de día, calculados para fondo oscuro: misma familia, letra clara sobre un fondo apagado.
  ambar: "#EEC77C",
  ambarFondo: "#312714",
  rojo: "#F39A97",
  rojoFondo: "#3B201F",
  inverso: "#E8F0F1",
  sobreInverso: "#111C1F",
};

export const PALETAS = { dia, noche } as const;

/** La sombra de lo que flota de día (agave hondo, muy transparente). De noche no hay sombra: hay borde. */
export const SOMBRA_DE_DIA = "0px 10px 28px rgba(31, 105, 119, 0.14)";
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
