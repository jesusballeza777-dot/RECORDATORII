// La identidad de AXIOM Personal: azul profundo, verde y menta. Texto escalable y botones de al menos 48 puntos.
import { StyleSheet } from "react-native";

export const color = {
  tinta: "#14273B",
  tintaSuave: "#22384F",
  menta: "#B8F4D3",
  mentaSuave: "#E4FAEE",
  verde: "#11674F",
  suave: "#536579",
  fondo: "#F3F6F7",
  panel: "#FFFFFF",
  linea: "#D5DEE4",
  riel: "#E2E9ED",
  rielOscuro: "#3A4F63",
  ambar: "#8A5A00",
  ambarFondo: "#FFF3D6",
  rojo: "#A3312B",
  rojoFondo: "#FCE8E6",
} as const;

export const s = StyleSheet.create({
  fondo: { backgroundColor: color.fondo, flex: 1 },
  pagina: { padding: 18, gap: 14, paddingBottom: 28 },
  marca: { fontSize: 12, fontWeight: "800", letterSpacing: 2, color: color.verde },
  titulo: { color: color.tinta, fontSize: 30, fontWeight: "800", letterSpacing: -0.5 },
  h: { color: color.tinta, fontSize: 18, fontWeight: "700" },
  seccion: { color: color.suave, fontSize: 13, fontWeight: "800", letterSpacing: 1.2, marginTop: 6 },
  txt: { color: color.suave, fontSize: 15, lineHeight: 21 },
  fuerte: { color: color.tinta, fontSize: 16, fontWeight: "600", lineHeight: 22 },
  linea: { flexDirection: "row", gap: 10, alignItems: "center" },
  envuelve: { flexDirection: "row", gap: 8, flexWrap: "wrap", alignItems: "center" },
  panel: { borderRadius: 20, padding: 16, gap: 10, backgroundColor: color.panel },
  panelOscuro: { borderRadius: 22, padding: 20, gap: 12, backgroundColor: color.tinta },
  boton: { minHeight: 48, borderRadius: 15, alignItems: "center", justifyContent: "center", paddingHorizontal: 16, paddingVertical: 10, flexDirection: "row", gap: 8 },
  chip: { maxWidth: "100%", minHeight: 44, borderRadius: 22, paddingHorizontal: 15, paddingVertical: 9, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: color.linea, backgroundColor: color.panel },
  campo: { padding: 13, borderWidth: 1.5, borderColor: color.linea, borderRadius: 14, fontSize: 16, color: color.tinta, backgroundColor: color.panel, minHeight: 50 },
  pie: { flexDirection: "row", backgroundColor: color.panel, paddingHorizontal: 6, paddingTop: 6, paddingBottom: 6, alignItems: "flex-end", justifyContent: "space-around", borderTopWidth: 1, borderTopColor: color.riel },
  tab: { paddingVertical: 6, paddingHorizontal: 4, alignItems: "center", gap: 3, minWidth: 62, minHeight: 54, justifyContent: "center", borderRadius: 16 },
});
