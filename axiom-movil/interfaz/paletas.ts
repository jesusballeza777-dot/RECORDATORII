// Los colores de AXIOM Personal, como datos. Sin React ni teléfono: así una prueba puede medir su contraste.
//
// Cómo se eligieron (detalle y fuentes en DISENO.md):
// - Calma = mucha luz y poca saturación. La saturación sube la activación; la claridad la baja.
// - Un solo matiz de marca (azul agave, tono 222 en OKLCH) y un toque cálido (cempasúchil, tono 82) usado muy poco.
// - Los grises no son grises: llevan una pizca del matiz de marca para que todo se sienta de la misma familia.
// - Lejos de lo ya visto: ni el naranja sobre crema, ni el verde esmeralda, ni el morado con degradados de las apps de IA.
// Cada color se calculó en OKLCH (claridad, croma, tono) y se pasó a hexadecimal; al lado va su fórmula.

export type Fase = "amanecer" | "dia" | "tarde" | "noche";

export interface Paleta {
  /** true = fondo oscuro. Cambia la barra de estado y el teclado. */
  oscura: boolean;
  // Superficies, de la más lejana a la más cercana.
  fondo: string;
  panel: string;
  panelAlto: string;
  /** El carril vacío de un anillo o una barra. */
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
  // Marca. `acento` sirve para letra, iconos y rellenos; `sobre` es la letra encima de un relleno de acento.
  acento: string;
  sobre: string;
  /** Solo adorno (orbe, glifos): no lleva información. */
  acentoMedio: string;
  acentoSuave: string;
  acentoBorde: string;
  /** El toque cálido. Solo adorno o relleno con borde; nunca letra. */
  calido: string;
  calidoSuave: string;
  /** Segundo adorno para los glifos. */
  apoyo: string;
  // Estados. Siempre con una palabra al lado, nunca solo color.
  ambar: string;
  ambarFondo: string;
  rojo: string;
  rojoFondo: string;
  /** El mensaje de confirmación va invertido para que se distinga de todo lo demás. */
  inverso: string;
  sobreInverso: string;
  /** La esfera del orbe: brillo, medio, cuerpo y sombra. */
  orbe: readonly [string, string, string, string];
  /** Las dos brumas del fondo según la hora local. Muy claras (u oscuras): no compiten con el texto. */
  luces: Record<Fase, readonly [string, string]>;
}

/** «Agave»: blanco de cal, azul agave, tinta de obsidiana y un punto de cempasúchil. La paleta de AXIOM. */
const agave: Paleta = {
  oscura: false,
  fondo: "#EFF4F6", // oklch(0.965 0.006 222)
  panel: "#FCFEFE", // oklch(0.995 0.002 222)
  panelAlto: "#E8EFF2", // oklch(0.948 0.009 222)
  riel: "#DBE5E8", // oklch(0.915 0.011 222)
  linea: "#CED8DB", // oklch(0.875 0.012 222)
  contorno: "#71848B", // oklch(0.60 0.025 222)
  tinta: "#10252C", // oklch(0.25 0.030 222)
  tintaSuave: "#2E444B", // oklch(0.37 0.030 222)
  suave: "#51646B", // oklch(0.49 0.025 222)
  tenue: "#65747A", // oklch(0.55 0.020 222)
  acento: "#1E6479", // oklch(0.47 0.075 222)
  sobre: "#FCFEFE",
  acentoMedio: "#6BA9BE", // oklch(0.70 0.071 222)
  acentoSuave: "#DEF1F8", // oklch(0.945 0.022 222)
  acentoBorde: "#9BC6D5", // oklch(0.80 0.050 222)
  calido: "#E9B95A", // oklch(0.81 0.125 82)
  calidoSuave: "#FEEED3", // oklch(0.955 0.040 82)
  apoyo: "#B5797D", // oklch(0.64 0.075 15)
  ambar: "#7C500F", // oklch(0.47 0.095 70)
  ambarFondo: "#FCEED6", // oklch(0.955 0.035 82)
  rojo: "#A83634", // oklch(0.50 0.150 25)
  rojoFondo: "#FEEBEB", // oklch(0.955 0.020 20)
  inverso: "#10252C",
  sobreInverso: "#FCFEFE",
  orbe: ["#DAF4FD", "#6BA9BE", "#1E6479", "#063B4D"],
  luces: {
    amanecer: ["#FFE2DA", "#DEF1F8"],
    dia: ["#DEF1F8", "#FCEED6"],
    tarde: ["#FCE9C6", "#DEF1F8"],
    noche: ["#D5E5F7", "#DEF1F8"],
  },
};

/** «Salvia»: la misma estructura con verde gris. Alternativa para comparar. */
const salvia: Paleta = {
  oscura: false,
  fondo: "#F0F5F2", // oklch(0.965 0.006 155)
  panel: "#FCFEFD",
  panelAlto: "#E9F0EB",
  riel: "#DDE5E0",
  linea: "#D0D8D2",
  contorno: "#75857A",
  tinta: "#16261B", // oklch(0.25 0.030 155)
  tintaSuave: "#334539",
  suave: "#56655A",
  tenue: "#69756C",
  acento: "#395F47", // oklch(0.45 0.060 155)
  sobre: "#FCFEFD",
  acentoMedio: "#83A98F",
  acentoSuave: "#E2F1E6",
  acentoBorde: "#A5C8B0",
  calido: "#FCAD6A", // oklch(0.81 0.125 60)
  calidoSuave: "#FFEBD6",
  apoyo: "#B5797D",
  ambar: "#854827",
  ambarFondo: "#FFEBD9",
  rojo: "#A83634",
  rojoFondo: "#FEEBEB",
  inverso: "#16261B",
  sobreInverso: "#FCFEFD",
  orbe: ["#E0F5E6", "#83A98F", "#395F47", "#133F2B"],
  luces: {
    amanecer: ["#FFE2DA", "#E2F1E6"],
    dia: ["#E2F1E6", "#FFEBD9"],
    tarde: ["#FFE4CA", "#E2F1E6"],
    noche: ["#CEEAE5", "#E2F1E6"],
  },
};

/** «Obsidiana»: Agave de noche. Mismo matiz, fondo oscuro y sin neones. Alternativa para comparar. */
const obsidiana: Paleta = {
  oscura: true,
  fondo: "#0B1214", // oklch(0.175 0.012 222)
  panel: "#121B1E", // oklch(0.215 0.014 222)
  panelAlto: "#1A2528", // oklch(0.255 0.016 222)
  riel: "#222D32",
  linea: "#2A383D",
  contorno: "#71848B", // oklch(0.60 0.025 222)
  tinta: "#F0EEE9", // oklch(0.95 0.008 92)
  tintaSuave: "#CED6D9",
  suave: "#99A7AD",
  tenue: "#808F95",
  acento: "#86C9E1", // oklch(0.80 0.075 222)
  sobre: "#0B1214",
  acentoMedio: "#4F91A7",
  acentoSuave: "#162F38",
  acentoBorde: "#2F5C6B",
  calido: "#F0BF61",
  calidoSuave: "#382C15",
  apoyo: "#C98B8F",
  ambar: "#EEC474",
  ambarFondo: "#2F2512",
  rojo: "#F4918E",
  rojoFondo: "#3A1D1C",
  inverso: "#F0EEE9",
  sobreInverso: "#0B1214",
  orbe: ["#CCEFFB", "#86C9E1", "#4F91A7", "#003345"],
  luces: {
    amanecer: ["#371F19", "#162F38"],
    dia: ["#162F38", "#30240E"],
    tarde: ["#30240E", "#162F38"],
    noche: ["#132334", "#162F38"],
  },
};

export const PALETAS = { agave, salvia, obsidiana } as const;
export type NombreDePaleta = keyof typeof PALETAS;
export const PALETA_DE_AXIOM: NombreDePaleta = "agave";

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
 * Las parejas de letra y fondo que la app usa de verdad, con su mínimo: 4.5 para texto y 3 para contornos que se tocan.
 * Si alguien cambia un color y una pareja baja del mínimo, la prueba M130 falla.
 */
export function parejasDe(p: Paleta): { que: string; letra: string; fondo: string; minimo: number }[] {
  const luces = [...new Set(Object.values(p.luces).flat())];
  return [
    ...[p.fondo, p.panel, p.panelAlto, p.acentoSuave, ...luces].flatMap((fondo) => [
      { que: "texto principal", letra: p.tinta, fondo, minimo: 4.5 },
      { que: "texto secundario", letra: p.tintaSuave, fondo, minimo: 4.5 },
      { que: "texto de apoyo", letra: p.suave, fondo, minimo: 4.5 },
    ]),
    ...[p.fondo, p.panel, p.panelAlto, p.acentoSuave].map((fondo) => ({ que: "acento como letra", letra: p.acento, fondo, minimo: 4.5 })),
    { que: "letra sobre botón de acento", letra: p.sobre, fondo: p.acento, minimo: 4.5 },
    { que: "letra secundaria sobre acento", letra: p.acentoSuave, fondo: p.acento, minimo: 4.5 },
    { que: "texto de ejemplo en un campo", letra: p.tenue, fondo: p.panel, minimo: 4.5 },
    { que: "atención sobre su fondo", letra: p.ambar, fondo: p.ambarFondo, minimo: 4.5 },
    { que: "atención sobre panel", letra: p.ambar, fondo: p.panel, minimo: 4.5 },
    { que: "atención sobre toque cálido", letra: p.ambar, fondo: p.calidoSuave, minimo: 4.5 },
    { que: "error sobre su fondo", letra: p.rojo, fondo: p.rojoFondo, minimo: 4.5 },
    { que: "error sobre panel", letra: p.rojo, fondo: p.panel, minimo: 4.5 },
    { que: "texto sobre aviso de atención", letra: p.tinta, fondo: p.ambarFondo, minimo: 4.5 },
    { que: "texto sobre aviso de error", letra: p.tinta, fondo: p.rojoFondo, minimo: 4.5 },
    { que: "mensaje de confirmación", letra: p.sobreInverso, fondo: p.inverso, minimo: 4.5 },
    { que: "contorno del círculo sobre panel", letra: p.contorno, fondo: p.panel, minimo: 3 },
    { que: "contorno del círculo sobre acento suave", letra: p.contorno, fondo: p.acentoSuave, minimo: 3 },
    { que: "icono blanco sobre el cuerpo del orbe", letra: "#FFFFFF", fondo: p.orbe[2], minimo: 3 },
  ];
}
