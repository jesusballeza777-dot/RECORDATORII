// Piezas comunes de las pantallas. Sin lógica de negocio.
import React, { type ReactNode } from "react";
import { Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import { CheckCircle2, ChevronLeft, ChevronRight, Circle } from "lucide-react-native";
import { color, s } from "./tema";

type Tono = "principal" | "claro" | "linea" | "peligro";

const FONDO: Record<Tono, string> = { principal: color.tinta, claro: color.menta, linea: color.panel, peligro: color.rojoFondo };
const LETRA: Record<Tono, string> = { principal: "#FFFFFF", claro: color.tinta, linea: color.tinta, peligro: color.rojo };

export function Boton({ t, fn, tono = "principal", icono, apagado = false, nombre, prueba }: { t: string; fn: () => void; tono?: Tono; icono?: ReactNode; apagado?: boolean; nombre?: string; prueba?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nombre ?? t}
      accessibilityState={{ disabled: apagado }}
      disabled={apagado}
      testID={prueba}
      onPress={fn}
      style={({ pressed }) => [s.boton, { backgroundColor: FONDO[tono], opacity: apagado ? 0.45 : pressed ? 0.7 : 1 }, tono === "linea" && { borderWidth: 1.5, borderColor: color.linea }]}
    >
      {icono}
      <Text style={{ fontSize: 16, fontWeight: "700", color: LETRA[tono], textAlign: "center", flexShrink: 1 }}>{t}</Text>
    </Pressable>
  );
}

export function Chip({ t, fn, activo = false, nombre, prueba }: { t: string; fn: () => void; activo?: boolean; nombre?: string; prueba?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nombre ?? t}
      accessibilityState={{ selected: activo }}
      testID={prueba}
      onPress={fn}
      style={({ pressed }) => [s.chip, activo && { backgroundColor: color.menta, borderColor: color.verde }, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Text style={{ fontSize: 15, fontWeight: "700", color: color.tinta, flexShrink: 1 }}>{activo ? "✓ " + t : t}</Text>
    </Pressable>
  );
}

/** Barra de avance. `p` va de 0 a 100; null = sin datos. El texto de al lado siempre dice lo mismo con palabras. */
export function Barra({ p, oscura = false, nombre }: { p: number | null; oscura?: boolean; nombre: string }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={nombre} accessibilityValue={p === null ? { text: "Sin datos" } : { min: 0, max: 100, now: p }} style={{ height: 10, borderRadius: 6, backgroundColor: oscura ? color.rielOscuro : color.riel, overflow: "hidden" }}>
      <View style={{ height: 10, borderRadius: 6, backgroundColor: oscura ? color.menta : color.verde, width: `${Math.max(0, Math.min(100, p ?? 0))}%` }} />
    </View>
  );
}

export function Campo(p: TextInputProps & { nombre: string }) {
  const { nombre, style, ...resto } = p;
  return <TextInput accessibilityLabel={nombre} placeholderTextColor={color.suave} {...resto} style={[s.campo, style]} />;
}

/** Un recuadro con una nota: información, advertencia o error. Lleva palabra además de color. */
export function Nota({ t, tono = "info", children }: { t: string; tono?: "info" | "alerta" | "error"; children?: ReactNode }) {
  const fondo = tono === "info" ? color.mentaSuave : tono === "alerta" ? color.ambarFondo : color.rojoFondo;
  const letra = tono === "info" ? color.verde : tono === "alerta" ? color.ambar : color.rojo;
  return (
    <View accessibilityRole={tono === "info" ? "text" : "alert"} style={{ backgroundColor: fondo, borderRadius: 14, padding: 13, gap: 10 }}>
      <Text style={{ color: letra, fontSize: 15, fontWeight: "600", lineHeight: 21 }}>{t}</Text>
      {children}
    </View>
  );
}

/** Encabezado de una pantalla que se abre encima: regresar y título. */
export function Encabezado({ titulo, atras, derecha }: { titulo: string; atras: () => void; derecha?: ReactNode }) {
  return (
    <View style={[s.linea, { justifyContent: "space-between" }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Regresar" testID="regresar" onPress={atras} style={[s.linea, { minHeight: 48, paddingRight: 12, gap: 2 }]}>
        <ChevronLeft size={26} color={color.tinta} />
        <Text style={[s.fuerte, { color: color.tinta }]}>Regresar</Text>
      </Pressable>
      <Text style={s.marca}>{titulo.toUpperCase()}</Text>
      {derecha ?? <View style={{ width: 8 }} />}
    </View>
  );
}

/**
 * Un pendiente en una lista. El círculo completa (o deshace el cierre); tocar el texto abre el detalle.
 * Son dos botones distintos a propósito: abrir una tarea nunca la completa por accidente.
 */
export function Fila({ titulo, detalle, hecha, alMarcar, alAbrir, alerta, children, prueba, etiqueta }: { titulo: string; detalle: string; hecha: boolean; alMarcar: () => void; alAbrir: () => void; alerta?: string | null; children?: ReactNode; prueba?: string; etiqueta?: string }) {
  return (
    <View style={[s.panel, { padding: 8, gap: 4 }, !!etiqueta && { borderWidth: 2, borderColor: color.verde }]} testID={prueba}>
      {!!etiqueta && <Text style={[s.marca, { paddingLeft: 12, paddingTop: 6 }]}>{etiqueta}</Text>}
      <View style={[s.linea, { gap: 2 }]}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: hecha }} accessibilityLabel={(hecha ? "Marcar como pendiente: " : "Completar: ") + titulo} testID={prueba ? prueba + "-marcar" : undefined} onPress={alMarcar} hitSlop={4} style={{ width: 48, minHeight: 52, alignItems: "center", justifyContent: "center" }}>
          {hecha ? <CheckCircle2 size={28} color={color.verde} /> : <Circle size={28} color={color.suave} />}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${titulo}. ${detalle}`} testID={prueba ? prueba + "-abrir" : undefined} onPress={alAbrir} style={[s.linea, { flex: 1, minHeight: 52, paddingVertical: 6, paddingRight: 6 }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[s.fuerte, { fontSize: 17 }, hecha && { textDecorationLine: "line-through", color: color.suave }]}>{titulo}</Text>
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
