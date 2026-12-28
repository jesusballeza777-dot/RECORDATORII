// Piezas comunes de las pantallas. Sin lógica de negocio.
import React, { useState, type ReactNode } from "react";
import { Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import { Check, ChevronLeft, ChevronRight } from "lucide-react-native";
import { color, s } from "./tema";
import { Salto, Toque } from "./vivo";

type Tono = "principal" | "claro" | "linea" | "peligro";

const FONDO: Record<Tono, string> = { principal: color.acento, claro: color.acentoSuave, linea: "transparent", peligro: color.rojoFondo };
const LETRA: Record<Tono, string> = { principal: color.sobre, claro: color.acento, linea: color.tinta, peligro: color.rojo };
const BORDE: Record<Tono, string> = { principal: color.acento, claro: color.acentoSuave, linea: color.linea, peligro: color.rojoFondo };

export function Boton({ t, fn, tono = "principal", icono, apagado = false, nombre, prueba }: { t: string; fn: () => void; tono?: Tono; icono?: ReactNode; apagado?: boolean; nombre?: string; prueba?: string }) {
  return (
    <Toque
      accessibilityRole="button"
      accessibilityLabel={nombre ?? t}
      accessibilityState={{ disabled: apagado }}
      disabled={apagado}
      testID={prueba}
      onPress={fn}
      style={[s.boton, { backgroundColor: FONDO[tono], borderWidth: 1.5, borderColor: BORDE[tono], opacity: apagado ? 0.4 : 1 }]}
    >
      {!!icono && <View>{icono}</View>}
      <Text style={{ fontSize: 16, fontWeight: "700", color: LETRA[tono], textAlign: "center", flexShrink: 1 }}>{t}</Text>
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
      style={[s.chip, activo && { backgroundColor: color.acentoSuave, borderColor: color.acento }]}
    >
      <Text style={{ fontSize: 15, fontWeight: "600", color: activo ? color.acento : color.tintaSuave, flexShrink: 1 }}>{activo ? "✓ " + t : t}</Text>
    </Toque>
  );
}

/** Barra de avance. `p` va de 0 a 100; null = sin datos. El texto de al lado siempre dice lo mismo con palabras. */
export function Barra({ p, nombre }: { p: number | null; nombre: string }) {
  const ancho = Math.max(0, Math.min(100, p ?? 0));
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={nombre} accessibilityValue={p === null ? { text: "Sin datos" } : { min: 0, max: 100, now: p }} style={{ height: 8, borderRadius: 4, backgroundColor: color.riel, overflow: "hidden" }}>
      <View style={{ height: 8, borderRadius: 4, width: `${ancho}%`, backgroundColor: color.acento }} />
    </View>
  );
}

export function Campo(p: TextInputProps & { nombre: string }) {
  const { nombre, style, onFocus, onBlur, ...resto } = p;
  const [activo, ponerActivo] = useState(false);
  return (
    <TextInput
      accessibilityLabel={nombre}
      placeholderTextColor={color.tenue}
      keyboardAppearance={color.oscura ? "dark" : "light"}
      selectionColor={color.acento}
      {...resto}
      onFocus={(e) => { ponerActivo(true); onFocus?.(e); }}
      onBlur={(e) => { ponerActivo(false); onBlur?.(e); }}
      style={[s.campo, style, activo && { borderColor: color.acento }, { outlineWidth: 0, outlineStyle: "solid" }]}
    />
  );
}

/** Un recuadro con una nota: información, advertencia o error. Lleva palabra además de color. */
export function Nota({ t, tono = "info", children }: { t: string; tono?: "info" | "alerta" | "error"; children?: ReactNode }) {
  const fondo = tono === "info" ? color.acentoSuave : tono === "alerta" ? color.ambarFondo : color.rojoFondo;
  const letra = tono === "info" ? color.acento : tono === "alerta" ? color.ambar : color.rojo;
  return (
    <View accessibilityRole={tono === "info" ? "text" : "alert"} style={{ backgroundColor: fondo, borderRadius: 16, padding: 14, gap: 10 }}>
      <Text style={{ color: letra, fontSize: 15, fontWeight: "600", lineHeight: 21 }}>{t}</Text>
      {children}
    </View>
  );
}

/** Encabezado de una pantalla que se abre encima: regresar y título. */
export function Encabezado({ titulo, atras, derecha }: { titulo: string; atras: () => void; derecha?: ReactNode }) {
  return (
    <View style={[s.linea, { justifyContent: "space-between" }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Regresar" testID="regresar" onPress={atras} style={({ pressed }) => [s.linea, { minHeight: 48, paddingLeft: 8, paddingRight: 16, gap: 2, borderRadius: 24, backgroundColor: color.panel, borderWidth: 1, borderColor: color.riel, opacity: pressed ? 0.6 : 1 }]}>
        <ChevronLeft size={24} color={color.tinta} />
        <Text style={[s.fuerte, { color: color.tinta }]}>Regresar</Text>
      </Pressable>
      <Text style={s.marca}>{titulo.toUpperCase()}</Text>
      {derecha ?? <View style={{ width: 8 }} />}
    </View>
  );
}

/** Título de sección: letras espaciadas y una línea fina que ordena la página. */
export function Seccion({ t, children }: { t: string; children?: ReactNode }) {
  return (
    <View style={[s.linea, { marginTop: 10, gap: 12 }]}>
      <Text accessibilityRole="header" style={[s.seccion, { flexShrink: 1 }]}>
        {t}
      </Text>
      <View style={{ flex: 1, minWidth: 12, height: 1, backgroundColor: color.linea }} />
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
    <View style={[s.panel, { padding: 8, gap: 4 }, !!etiqueta && { backgroundColor: color.acentoSuave, borderColor: color.acentoBorde }, hecha && { backgroundColor: color.fondo }]} testID={prueba}>
      {!!etiqueta && (
        <View style={[s.linea, { gap: 7, paddingLeft: 14, paddingTop: 10 }]}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: color.calido }} />
          <Text style={s.marca}>{etiqueta}</Text>
        </View>
      )}
      <View style={[s.linea, { gap: 2 }]}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: hecha }} accessibilityLabel={(hecha ? "Marcar como pendiente: " : "Completar: ") + titulo} testID={prueba ? prueba + "-marcar" : undefined} onPress={alMarcar} hitSlop={4} style={({ pressed }) => ({ width: 50, minHeight: 54, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
          <Salto senal={hecha}>
            <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: hecha ? 0 : 1.75, borderColor: etiqueta ? color.acento : color.contorno, backgroundColor: hecha ? color.acento : color.panel }}>
              {hecha && <Check size={17} color={color.sobre} strokeWidth={3} />}
            </View>
          </Salto>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${titulo}. ${detalle}`} testID={prueba ? prueba + "-abrir" : undefined} onPress={alAbrir} style={({ pressed }) => [s.linea, { flex: 1, minHeight: 54, paddingVertical: 6, paddingRight: 6, opacity: pressed ? 0.5 : 1 }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[s.fuerte, { fontSize: etiqueta ? 19 : 17 }, hecha && { textDecorationLine: "line-through", color: color.suave }]}>{titulo}</Text>
            <Text style={s.txt}>{detalle}</Text>
            {!!alerta && <Text style={[s.txt, { color: color.ambar, fontWeight: "700" }]}>{alerta}</Text>}
          </View>
          <ChevronRight size={20} color={color.contorno} />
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
      <View style={{ pointerEvents: "none", position: "absolute", left: 33, top: 30, bottom: 30, width: 1.5, borderRadius: 1, backgroundColor: color.linea }} />
      {children}
    </View>
  );
}
