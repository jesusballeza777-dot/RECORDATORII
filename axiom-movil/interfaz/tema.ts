// La identidad de AXIOM Personal («Órbita»): espacio profundo, luz de aurora y superficies de cristal.
// Texto escalable, botones de al menos 48 puntos y contraste alto: lo llamativo nunca le gana a lo legible.
import { StyleSheet } from "react-native";

export const color = {
  // Superficies, de la más profunda a la más cercana.
  fondo: "#070914",
  panel: "#111528",
  panelAlto: "#1A1F38",
  cristal: "rgba(20, 25, 48, 0.86)",
  linea: "#2C3355",
  borde: "rgba(255, 255, 255, 0.09)",
  riel: "#232A49",
  rielOscuro: "#2C3355",
  // Texto.
  tinta: "#F3F5FF",
  tintaSuave: "#D5DAF2",
  suave: "#A6ADCF",
  /** Texto que va encima de un relleno de acento (un botón encendido, por ejemplo). */
  sobre: "#06101A",
  // Acento: una aurora de tres luces. `verde` es el acento para letra e iconos; `menta` es su relleno.
  verde: "#6FF3D0",
  menta: "#6FF3D0",
  mentaSuave: "#0F2F33",
  violeta: "#8F7CFF",
  cian: "#3FDDF7",
  lima: "#BBFF6B",
  // Estados. Siempre acompañados de una palabra, nunca solo color.
  ambar: "#FFC76B",
  ambarFondo: "#2D2210",
  rojo: "#FF8696",
  rojoFondo: "#35141C",
} as const;

/** Las tres luces del fondo según la hora local: la app cambia de ambiente a lo largo del día. */
export type Fase = "amanecer" | "dia" | "tarde" | "noche";
export const LUCES: Record<Fase, readonly [string, string, string]> = {
  amanecer: ["#FF8E5E", "#FF5FA8", "#8F7CFF"],
  dia: ["#3FDDF7", "#8F7CFF", "#6FF3D0"],
  tarde: ["#FFB25E", "#E460FF", "#8F7CFF"],
  noche: ["#5A6CFF", "#8F7CFF", "#2BD4C0"],
};
export const SALUDO: Record<Fase, string> = { amanecer: "Buenos días", dia: "Buen día", tarde: "Buenas tardes", noche: "Buenas noches" };

/** "07:30" → fase del día. */
export function faseDe(hora: string): Fase {
  const h = Number(hora.slice(0, 2));
  return h >= 5 && h < 9 ? "amanecer" : h >= 9 && h < 17 ? "dia" : h >= 17 && h < 21 ? "tarde" : "noche";
}

export const s = StyleSheet.create({
  fondo: { backgroundColor: color.fondo, flex: 1 },
  pagina: { padding: 18, gap: 14, paddingBottom: 132 },
  marca: { fontSize: 11.5, fontWeight: "800", letterSpacing: 2.4, color: color.verde },
  titulo: { color: color.tinta, fontSize: 38, fontWeight: "800", letterSpacing: -1.2 },
  h: { color: color.tinta, fontSize: 19, fontWeight: "700", letterSpacing: -0.2 },
  seccion: { color: color.suave, fontSize: 12, fontWeight: "800", letterSpacing: 2, marginTop: 8 },
  txt: { color: color.suave, fontSize: 15, lineHeight: 21 },
  fuerte: { color: color.tinta, fontSize: 16, fontWeight: "600", lineHeight: 22 },
  cifra: { color: color.tinta, fontWeight: "800", letterSpacing: -1, fontVariant: ["tabular-nums"] },
  linea: { flexDirection: "row", gap: 10, alignItems: "center" },
  envuelve: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
  panel: { borderRadius: 24, padding: 16, gap: 10, backgroundColor: color.panel, borderWidth: 1, borderColor: color.borde },
  /** El panel protagonista: esquinas desiguales, como una pieza recortada y no una tarjeta más. */
  panelOscuro: { borderTopLeftRadius: 40, borderTopRightRadius: 24, borderBottomRightRadius: 40, borderBottomLeftRadius: 24, padding: 20, gap: 14, backgroundColor: color.cristal, borderWidth: 1, borderColor: "rgba(255,255,255,0.14)", overflow: "hidden" },
  /** Lo que AXIOM entendió y espera tu confirmación. */
  propuesta: { borderTopLeftRadius: 8, borderTopRightRadius: 28, borderBottomRightRadius: 28, borderBottomLeftRadius: 28, padding: 16, gap: 10, backgroundColor: color.panelAlto, borderWidth: 1.5, borderColor: "rgba(111, 243, 208, 0.6)" },
  boton: { minHeight: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", paddingHorizontal: 18, paddingVertical: 10, flexDirection: "row", gap: 8 },
  chip: { maxWidth: "100%", minHeight: 44, borderRadius: 22, paddingHorizontal: 15, paddingVertical: 9, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.linea, backgroundColor: color.panelAlto },
  campo: { padding: 14, borderWidth: 1.5, borderColor: color.linea, borderRadius: 18, fontSize: 16, color: color.tinta, backgroundColor: color.panel, minHeight: 52 },
  redondo: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: color.panelAlto, borderWidth: 1, borderColor: color.borde },
});
