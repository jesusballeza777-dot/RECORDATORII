// La identidad de AXIOM Personal: diseño «Órbita» con la paleta «Agave». Minimalista, clara y en calma.
// Los colores viven en paletas.ts (datos puros, con su contraste probado); aquí se vuelven estilos.
// Texto escalable, botones de al menos 48 puntos y un solo acento: lo bonito nunca le gana a lo legible.
import { StyleSheet } from "react-native";
import { PALETA_DE_AXIOM, PALETAS, type NombreDePaleta, type Paleta } from "./paletas";

export { faseDe, SALUDO, type Fase } from "./paletas";

/**
 * La app usa siempre la paleta de AXIOM. Solo la vista previa de navegador acepta «?paleta=salvia» u «?paleta=obsidiana»
 * para comparar alternativas con capturas; en el teléfono no existe esa dirección y esto no hace nada.
 */
function elegida(): NombreDePaleta {
  const direccion = (globalThis as { location?: { search?: string } }).location?.search ?? "";
  const pedida = /[?&]paleta=([a-z]+)/.exec(direccion)?.[1];
  return pedida && pedida in PALETAS ? (pedida as NombreDePaleta) : PALETA_DE_AXIOM;
}

export const color: Paleta = PALETAS[elegida()];

/** Una sola escala de espacios y de radios, para que todo se vea ordenado. */
export const espacio = { xs: 4, s: 8, m: 12, l: 16, xl: 24 } as const;
export const radio = { campo: 16, panel: 22, heroe: 28, pastilla: 26 } as const;

/** Ancho máximo del contenido: en una tableta o con el teléfono acostado no se estira, se centra. */
export const ANCHO_MAXIMO = 560;

export const s = StyleSheet.create({
  fondo: { backgroundColor: color.fondo, flex: 1 },
  pagina: { padding: 18, gap: 14, paddingBottom: 132, width: "100%", maxWidth: ANCHO_MAXIMO, alignSelf: "center" },
  marca: { fontSize: 11.5, fontWeight: "800", letterSpacing: 2.2, color: color.acento },
  titulo: { color: color.tinta, fontSize: 36, fontWeight: "700", letterSpacing: -1.1 },
  h: { color: color.tinta, fontSize: 19, fontWeight: "700", letterSpacing: -0.2 },
  seccion: { color: color.suave, fontSize: 12, fontWeight: "800", letterSpacing: 1.8 },
  txt: { color: color.suave, fontSize: 15, lineHeight: 21 },
  fuerte: { color: color.tinta, fontSize: 16, fontWeight: "600", lineHeight: 22 },
  cifra: { color: color.tinta, fontWeight: "700", letterSpacing: -1, fontVariant: ["tabular-nums"] },
  linea: { flexDirection: "row", gap: 10, alignItems: "center" },
  envuelve: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
  panel: { borderRadius: radio.panel, padding: 16, gap: 10, backgroundColor: color.panel, borderWidth: 1, borderColor: color.riel },
  /** El panel protagonista de una pantalla: el día en Hoy, el avance en una meta. */
  heroe: { borderRadius: radio.heroe, padding: 20, gap: 14, backgroundColor: color.panel, borderWidth: 1, borderColor: color.riel },
  /** Lo que AXIOM entendió y espera tu confirmación. */
  propuesta: { borderRadius: radio.panel, padding: 16, gap: 10, backgroundColor: color.panel, borderWidth: 1.5, borderColor: color.acentoBorde },
  boton: { minHeight: 50, borderRadius: radio.pastilla, alignItems: "center", justifyContent: "center", paddingHorizontal: 18, paddingVertical: 10, flexDirection: "row", gap: 8 },
  chip: { maxWidth: "100%", minHeight: 44, borderRadius: 22, paddingHorizontal: 15, paddingVertical: 9, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.linea, backgroundColor: color.panel },
  campo: { padding: 14, borderWidth: 1.5, borderColor: color.linea, borderRadius: radio.campo, fontSize: 16, color: color.tinta, backgroundColor: color.panel, minHeight: 52 },
  redondo: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: color.panel, borderWidth: 1, borderColor: color.riel },
});
