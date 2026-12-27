// Piezas comunes de las pantallas. Sin lógica de negocio.
import React, { type ReactNode } from "react";
import { Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import { Check, ChevronLeft, ChevronRight } from "lucide-react-native";
import { color, s } from "./tema";
import { Filo, Relleno, Salto, Toque } from "./vivo";

type Tono = "principal" | "claro" | "linea" | "peligro";

const FONDO: Record<Tono, string> = { principal: color.verde, claro: color.mentaSuave, linea: "transparent", peligro: color.rojoFondo };
const LETRA: Record<Tono, string> = { principal: color.sobre, claro: color.verde, linea: color.tinta, peligro: color.rojo };
const BORDE: Record<Tono, string> = { principal: "transparent", claro: "rgba(111, 243, 208, 0.45)", linea: color.linea, peligro: "rgba(255, 134, 150, 0.45)" };

export function Boton({ t, fn, tono = "principal", icono, apagado = false, nombre, prueba }: { t: string; fn: () => void; tono?: Tono; icono?: ReactNode; apagado?: boolean; nombre?: string; prueba?: string }) {
  return (
    <Toque
      accessibilityRole="button"
      accessibilityLabel={nombre ?? t}
      accessibilityState={{ disabled: apagado }}
      disabled={apagado}
      testID={prueba}
      onPress={fn}
      style={[s.boton, { backgroundColor: FONDO[tono], borderWidth: 1.5, borderColor: BORDE[tono], opacity: apagado ? 0.4 : 1, overflow: "hidden" }]}
    >
      {tono === "principal" && <Relleno />}
      {!!icono && <View>{icono}</View>}
      <Text style={{ fontSize: 16, fontWeight: "800", color: LETRA[tono], textAlign: "center", flexShrink: 1 }}>{t}</Text>
    </Toque>
  );
}

export function Chip({ t, fn, activo = false, nombre, prueba }: { t: string; fn: () => void; activo?: boolean; nombre?: string; prueba?: string }) {
  return (
    <Toque
      accessibilityRole="button"
      accessibilityLabel={nombre ?? t}
      accessibilityState={{ selected: activo }}
      testID={prueba}
      onPress={fn}
      estiloExterior={{ maxWidth: "100%" }}
      style={[s.chip, activo && { backgroundColor: color.mentaSuave, borderColor: color.verde }]}
    >
      <Text style={{ fontSize: 15, fontWeight: "700", color: activo ? color.verde : color.tintaSuave, flexShrink: 1 }}>{activo ? "✓ " + t : t}</Text>
    </Toque>
  );
}

/** Barra de avance. `p` va de 0 a 100; null = sin datos. El texto de al lado siempre dice lo mismo con palabras. */
export function Barra({ p, nombre }: { p: number | null; oscura?: boolean; nombre: string }) {
  const ancho = Math.max(0, Math.min(100, p ?? 0));
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={nombre} accessibilityValue={p === null ? { text: "Sin datos" } : { min: 0, max: 100, now: p }} style={{ height: 8, borderRadius: 4, backgroundColor: color.riel, overflow: "hidden" }}>
      {ancho > 0 && (
        <View style={{ height: 8, borderRadius: 4, width: `${ancho}%`, overflow: "hidden" }}>
          <Relleno />
        </View>
      )}
    </View>
  );
}

export function Campo(p: TextInputProps & { nombre: string }) {
  const { nombre, style, ...resto } = p;
  return <TextInput accessibilityLabel={nombre} placeholderTextColor="#7F87AD" keyboardAppearance="dark" selectionColor={color.cian} {...resto} style={[s.campo, style]} />;
}

/** Un recuadro con una nota: información, advertencia o error. Lleva palabra además de color. */
export function Nota({ t, tono = "info", children }: { t: string; tono?: "info" | "alerta" | "error"; children?: ReactNode }) {
  const fondo = tono === "info" ? color.mentaSuave : tono === "alerta" ? color.ambarFondo : color.rojoFondo;
  const letra = tono === "info" ? color.verde : tono === "alerta" ? color.ambar : color.rojo;
  return (
    <View accessibilityRole={tono === "info" ? "text" : "alert"} style={{ backgroundColor: fondo, borderRadius: 18, borderTopLeftRadius: 6, padding: 14, gap: 10, borderLeftWidth: 3, borderLeftColor: letra }}>
      <Text style={{ color: letra, fontSize: 15, fontWeight: "600", lineHeight: 21 }}>{t}</Text>
      {children}
    </View>
  );
}

/** Encabezado de una pantalla que se abre encima: regresar y título. */
export function Encabezado({ titulo, atras, derecha }: { titulo: string; atras: () => void; derecha?: ReactNode }) {
  return (
    <View style={[s.linea, { justifyContent: "space-between" }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Regresar" testID="regresar" onPress={atras} style={({ pressed }) => [s.linea, { minHeight: 48, paddingLeft: 8, paddingRight: 16, gap: 2, borderRadius: 24, backgroundColor: color.panelAlto, borderWidth: 1, borderColor: color.borde, opacity: pressed ? 0.7 : 1 }]}>
        <ChevronLeft size={24} color={color.tinta} />
        <Text style={[s.fuerte, { color: color.tinta }]}>Regresar</Text>
      </Pressable>
      <Text style={s.marca}>{titulo.toUpperCase()}</Text>
      {derecha ?? <View style={{ width: 8 }} />}
    </View>
  );
}

/** Título de sección: una raya de luz y letras espaciadas. */
export function Seccion({ t, children }: { t: string; children?: ReactNode }) {
  return (
    <View style={[s.linea, { justifyContent: "space-between", marginTop: 8 }]}>
      <View style={[s.linea, { gap: 8, flexShrink: 1 }]}>
        <View style={{ width: 14, height: 3, borderRadius: 2, backgroundColor: color.violeta }} />
        <Text accessibilityRole="header" style={[s.seccion, { marginTop: 0, flexShrink: 1 }]}>
          {t}
        </Text>
      </View>
      {children}
    </View>
  );
}

/**
 * Un pendiente en una lista. El círculo completa (o deshace el cierre); tocar el texto abre el detalle.
 * Son dos botones distintos a propósito: abrir una tarea nunca la completa por accidente.
 */
export function Fila({ titulo, detalle, hecha, alMarcar, alAbrir, alerta, children, prueba, etiqueta }: { titulo: string; detalle: string; hecha: boolean; alMarcar: () => void; alAbrir: () => void; alerta?: string | null; children?: ReactNode; prueba?: string; etiqueta?: string }) {
  return (
    <View style={[s.panel, { padding: 8, gap: 4, overflow: "hidden" }, !!etiqueta && { backgroundColor: color.panelAlto, borderColor: "rgba(111, 243, 208, 0.55)", borderTopLeftRadius: 34, borderBottomRightRadius: 34 }, hecha && { backgroundColor: "rgba(17, 21, 40, 0.6)" }]} testID={prueba}>
      {!!etiqueta && <Filo />}
      {!!etiqueta && <Text style={[s.marca, { paddingLeft: 14, paddingTop: 10 }]}>{etiqueta}</Text>}
      <View style={[s.linea, { gap: 2 }]}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: hecha }} accessibilityLabel={(hecha ? "Marcar como pendiente: " : "Completar: ") + titulo} testID={prueba ? prueba + "-marcar" : undefined} onPress={alMarcar} hitSlop={4} style={({ pressed }) => ({ width: 50, minHeight: 54, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <Salto senal={hecha}>
            <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", overflow: "hidden", borderWidth: hecha ? 0 : 2, borderColor: etiqueta ? color.verde : "#5C6594", backgroundColor: hecha ? color.verde : "transparent" }}>
              {hecha && <Relleno />}
              {hecha && (
                <View>
                  <Check size={19} color={color.sobre} strokeWidth={3.2} />
                </View>
              )}
            </View>
          </Salto>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${titulo}. ${detalle}`} testID={prueba ? prueba + "-abrir" : undefined} onPress={alAbrir} style={({ pressed }) => [s.linea, { flex: 1, minHeight: 54, paddingVertical: 6, paddingRight: 6, opacity: pressed ? 0.6 : 1 }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[s.fuerte, { fontSize: etiqueta ? 19 : 17 }, hecha && { textDecorationLine: "line-through", color: color.suave }]}>{titulo}</Text>
            <Text style={s.txt}>{detalle}</Text>
            {!!alerta && <Text style={[s.txt, { color: color.ambar, fontWeight: "700" }]}>{alerta}</Text>}
          </View>
          <ChevronRight size={20} color={color.suave} />
        </Pressable>
      </View>
      {children}
    </View>
  );
}

/** Une con una línea los círculos de varias filas: el día se lee como un recorrido, no como una lista suelta. */
export function Recorrido({ children }: { children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ pointerEvents: "none", position: "absolute", left: 33, top: 30, bottom: 30, width: 2, borderRadius: 1, backgroundColor: color.linea }} />
      {children}
    </View>
  );
}
