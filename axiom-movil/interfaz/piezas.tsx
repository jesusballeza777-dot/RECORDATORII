// Piezas comunes de las pantallas. Sin lógica de negocio. Los colores vienen del tema; aquí no se escribe ninguno.
// Todo lo que se toca mide al menos 48 puntos.
import React, { useState, type ReactNode } from "react";
import { Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import { Check, ChevronLeft } from "lucide-react-native";
import type { Paleta } from "./paletas";
import { F, letra, useTema } from "./tema";
import { Relleno, Salto, Toque, chispear } from "./vivo";

type Tono = "principal" | "claro" | "linea" | "peligro";

const fondoDe = (c: Paleta, t: Tono): string => (t === "principal" ? c.acento : t === "claro" ? c.acentoSuave : t === "peligro" ? c.errorSuave : "transparent");
const letraDe = (c: Paleta, t: Tono): string => (t === "principal" ? c.sobre : t === "claro" ? c.acento : t === "peligro" ? c.error : c.tinta);
const bordeDe = (c: Paleta, t: Tono): string => (t === "linea" ? c.contorno : fondoDe(c, t));

export function Boton({ t, fn, tono = "principal", icono, apagado = false, nombre, prueba, festeja = false }: { t: string; fn: () => void; tono?: Tono; icono?: ReactNode; apagado?: boolean; nombre?: string; prueba?: string; /** Suelta chispas al tocarlo: el «Hecho» de lo que sigue. */ festeja?: boolean }) {
  const { color, s } = useTema();
  return (
    <Toque
      accessibilityRole="button"
      accessibilityLabel={nombre ?? t}
      accessibilityState={{ disabled: apagado }}
      disabled={apagado}
      testID={prueba}
      onPress={(e) => {
        if (festeja) chispear(e);
        fn();
      }}
      style={[s.boton, { backgroundColor: fondoDe(color, tono), borderWidth: 1.25, borderColor: bordeDe(color, tono), opacity: apagado ? 0.4 : 1 }]}
    >
      {!!icono && <View>{icono}</View>}
      <Text style={{ fontSize: letra.cuerpo, fontFamily: F.negrita, color: letraDe(color, tono), textAlign: "center", flexShrink: 1 }}>{t}</Text>
    </Toque>
  );
}

export function Chip({ t, fn, activo = false, nombre, prueba }: { t: string; fn: () => void; activo?: boolean; nombre?: string; prueba?: string }) {
  const { color, s } = useTema();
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
      <Text style={{ fontSize: letra.apoyo, fontFamily: F.semi, color: activo ? color.acento : color.tintaSuave, flexShrink: 1 }}>{activo ? "✓ " + t : t}</Text>
    </Toque>
  );
}

/** Barra de avance. `p` va de 0 a 100; null = sin datos. El texto de al lado siempre dice lo mismo con palabras. */
export function Barra({ p, nombre }: { p: number | null; nombre: string }) {
  const { color } = useTema();
  const ancho = Math.max(0, Math.min(100, p ?? 0));
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={nombre} accessibilityValue={p === null ? { text: "Sin datos" } : { min: 0, max: 100, now: p }} style={{ height: 8, borderRadius: 4, backgroundColor: color.riel, overflow: "hidden" }}>
      <Relleno p={ancho} alto={8} color={color.acento} />
    </View>
  );
}

export function Campo(p: TextInputProps & { nombre: string }) {
  const { color, s } = useTema();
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
  const { color } = useTema();
  const fondo = tono === "info" ? color.acentoSuave : tono === "alerta" ? color.atencionSuave : color.errorSuave;
  const tinta = tono === "info" ? color.acento : tono === "alerta" ? color.atencion : color.error;
  return (
    <View accessibilityRole={tono === "info" ? "text" : "alert"} style={{ backgroundColor: fondo, borderRadius: 14, padding: 14, gap: 10 }}>
      <Text style={{ color: tinta, fontSize: letra.apoyo, fontFamily: F.semi, lineHeight: 21 }}>{t}</Text>
      {children}
    </View>
  );
}

/** Encabezado de una pantalla que se abre encima: regresar arriba y, debajo, el título grande. */
export function Encabezado({ titulo, atras, derecha }: { titulo: string; atras: () => void; derecha?: ReactNode }) {
  const { color, s } = useTema();
  return (
    <View style={{ gap: 2 }}>
      <View style={[s.linea, { justifyContent: "space-between", minHeight: 48 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Regresar" testID="regresar" onPress={atras} hitSlop={6} style={({ pressed }) => [s.linea, { minHeight: 48, marginLeft: -8, paddingRight: 14, gap: 0, opacity: pressed ? 0.5 : 1 }]}>
          <ChevronLeft size={26} color={color.acento} />
          <Text style={{ fontSize: letra.cuerpo, fontFamily: F.semi, color: color.acento }}>Regresar</Text>
        </Pressable>
        {derecha}
      </View>
      <Text accessibilityRole="header" testID="titulo-de-pantalla" style={[s.titulo, { fontSize: 32, lineHeight: 37 }]}>
        {titulo}
      </Text>
    </View>
  );
}

/** Título de sección dentro de una pantalla. Sin mayúsculas sostenidas. */
export function Seccion({ t, children }: { t: string; children?: ReactNode }) {
  const { s } = useTema();
  return (
    <View style={[s.linea, { marginTop: 12, gap: 12, justifyContent: "space-between", minHeight: children ? 48 : 24 }]}>
      <Text accessibilityRole="header" style={[s.seccion, { flexShrink: 1 }]}>
        {t}
      </Text>
      {children}
    </View>
  );
}

/**
 * Un pendiente en una lista: una fila con línea fina, sin tarjeta. El círculo completa (o deshace el cierre);
 * tocar el texto abre el detalle. Son dos botones distintos a propósito: abrir una tarea nunca la completa por accidente.
 * `derecha` es un dato corto al final de la fila (la hora, por ejemplo).
 */
export function Fila({ titulo, detalle, hecha, alMarcar, alAbrir, alerta, children, prueba, etiqueta, derecha, tipo }: { titulo: string; detalle?: string; hecha: boolean; alMarcar: () => void; alAbrir: () => void; alerta?: string | null; children?: ReactNode; prueba?: string; etiqueta?: string; derecha?: string | null; /** El tipo del pendiente, ya dibujado (un icono chico con su nombre). */ tipo?: ReactNode }) {
  const { color, s } = useTema();
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: color.linea }} testID={prueba}>
      <View style={[s.linea, { gap: 0 }]}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: hecha }} accessibilityLabel={(hecha ? "Marcar como pendiente: " : "Completar: ") + titulo} testID={prueba ? prueba + "-marcar" : undefined} onPress={(e) => { if (!hecha) chispear(e); alMarcar(); }} hitSlop={4} style={({ pressed }) => ({ width: 48, minHeight: 56, marginLeft: -8, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.5 : 1 })}>
          <Salto senal={hecha}>
            <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", borderWidth: hecha ? 0 : 1.75, borderColor: color.contorno, backgroundColor: hecha ? color.acento : "transparent" }}>
              {hecha && <Check size={16} color={color.sobre} strokeWidth={3} />}
            </View>
          </Salto>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${titulo}${detalle ? ". " + detalle : ""}`} testID={prueba ? prueba + "-abrir" : undefined} onPress={alAbrir} style={({ pressed }) => [s.linea, { flex: 1, minHeight: 56, paddingVertical: 10, paddingLeft: 6, opacity: pressed ? 0.5 : 1 }]}>
          <View style={{ flex: 1, gap: 2 }}>
            {!!etiqueta && <Text style={[s.marca, { fontSize: letra.minima }]}>{etiqueta}</Text>}
            <Text style={[s.fuerte, hecha && { textDecorationLine: "line-through", color: color.tintaSuave, fontFamily: F.regular }]}>{titulo}</Text>
            {!!tipo && <View testID={prueba ? prueba + "-tipo" : undefined}>{tipo}</View>}
            {!!detalle && <Text style={s.txt}>{detalle}</Text>}
            {!!alerta && <Text style={[s.txt, { color: color.atencion, fontFamily: F.negrita }]}>{alerta}</Text>}
          </View>
          {!!derecha && <Text style={[s.txt, { color: hecha ? color.tintaSuave : color.acento, fontFamily: F.negrita, fontVariant: ["tabular-nums"] }]}>{derecha}</Text>}
        </Pressable>
      </View>
      {children}
    </View>
  );
}

/** Agrupa filas seguidas. (Antes dibujaba una línea entre círculos; ahora cada fila trae su propia línea fina.) */
export function Recorrido({ children }: { children: ReactNode }) {
  return <View>{children}</View>;
}

/**
 * Un interruptor de encendido y apagado. Se toca TODA la fila (no solo la palanca): así la zona de toque nunca es chica.
 * El lector de pantalla oye el título y si está encendido.
 */
export function Interruptor({ titulo, detalle, valor, alCambiar, prueba }: { titulo: string; detalle: string; valor: boolean; alCambiar: (v: boolean) => void; prueba: string }) {
  const { color, s } = useTema();
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: valor }} aria-checked={valor} accessibilityLabel={titulo} testID={prueba} onPress={() => alCambiar(!valor)} style={({ pressed }) => [s.panel, s.linea, { justifyContent: "space-between", gap: 14, minHeight: 64, opacity: pressed ? 0.7 : 1 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.fuerte}>{titulo}</Text>
        <Text style={s.txt}>{detalle}</Text>
      </View>
      <View style={{ width: 52, height: 32, borderRadius: 16, padding: 3, justifyContent: "center", alignItems: valor ? "flex-end" : "flex-start", backgroundColor: valor ? color.acento : color.panelAlto, borderWidth: 1.5, borderColor: valor ? color.acento : color.contorno }}>
        <View style={{ width: 23, height: 23, borderRadius: 12, backgroundColor: valor ? color.sobre : color.contorno }} />
      </View>
    </Pressable>
  );
}

/** Un interruptor de tres o más opciones en una sola fila: «Automático · Claro · Oscuro». */
export function Opciones<T extends string>({ nombre, opciones, valor, alElegir, prueba }: { nombre: string; opciones: readonly { v: T; t: string }[]; valor: T; alElegir: (v: T) => void; prueba: string }) {
  const { color } = useTema();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={nombre} style={{ flexDirection: "row", borderRadius: 14, borderWidth: 1, borderColor: color.linea, backgroundColor: color.panel, padding: 4, gap: 4 }}>
      {opciones.map((o) => {
        const elegida = o.v === valor;
        return (
          <Pressable key={o.v} accessibilityRole="radio" accessibilityState={{ checked: elegida }} aria-checked={elegida} accessibilityLabel={o.t} testID={`${prueba}-${o.v}`} onPress={() => alElegir(o.v)} style={({ pressed }) => ({ flex: 1, minHeight: 48, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 6, backgroundColor: elegida ? color.acentoSuave : "transparent", opacity: pressed ? 0.6 : 1 })}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: letra.apoyo, fontFamily: elegida ? F.negrita : F.semi, color: elegida ? color.acento : color.tintaSuave }}>
              {o.t}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
