// Piezas comunes de las pantallas. Sin lógica de negocio. Los colores vienen del tema; aquí no se escribe ninguno.
// «Mercado vivo» (0.18.0): ninguna pieza recibe un color a mano. Recibe una clase (de qué trata) o una intención.
// Todo lo que se toca mide al menos 48 puntos. Las medidas de cada pieza están en referencias/visual/FASE_2.md.
// Las piezas de caja y de lista viven en bloques.tsx; las del marco de la app (barra, hoja y franja), en marco.tsx.
import React, { useState, type ReactNode } from "react";
import { Text, TextInput, View, type TextInputProps } from "react-native";
import { Check, CircleAlert, Info, TriangleAlert, type LucideIcon } from "lucide-react-native";
import type { Clase } from "../nucleo/clases";
import { coloresDe } from "./intenciones";
import type { Paleta } from "./paletas";
import { F, letra, radio, renglon, useTema } from "./tema";
import { Relleno, Toque, chispear } from "./vivo";

export { coloresDe, type Intencion } from "./intenciones";
export { EncabezadoDePantalla, EncabezadoDePantalla as Encabezado, FilaDePendiente, FilaDePendiente as Fila } from "./bloques";

/** Los cuatro tonos de un botón. `claro` y `linea` son nombres de la 0.17.0 que se retiran en la fase 9. */
export type Tono = "principal" | "secundario" | "texto" | "peligro";
type TonoViejo = "claro" | "linea";

const fondoDe = (c: Paleta, t: Tono): string => (t === "principal" ? c.acento : t === "secundario" ? c.acentoSuave : t === "peligro" ? c.errorSuave : "transparent");
const letraDe = (c: Paleta, t: Tono): string => (t === "principal" ? c.sobre : t === "peligro" ? c.error : c.acento);

/**
 * Un botón. Principal (uno por pantalla), secundario, de texto o de peligro. 52 de alto como mínimo (48 si es compacto).
 * Apagado no se vuelve «más transparente»: cambia de color, y debajo dice qué falta (`motivo`).
 */
export function Boton({ t, fn, tono = "principal", compacto = false, icono, apagado = false, motivo, cargando = false, nombre, prueba, festeja = false }: {
  t: string;
  fn: () => void;
  tono?: Tono | TonoViejo;
  compacto?: boolean;
  icono?: ReactNode;
  apagado?: boolean;
  /** Por qué está apagado. Se ve debajo del botón y lo oye el lector de pantalla. */
  motivo?: string;
  /** Trabajando: no se puede tocar y el texto lleva puntos suspensivos. */
  cargando?: boolean;
  nombre?: string;
  prueba?: string;
  /** Suelta chispas al tocarlo: el «Hecho» de lo que sigue. */
  festeja?: boolean;
}) {
  const { color, s } = useTema();
  const real: Tono = tono === "claro" ? "secundario" : tono === "linea" ? "texto" : tono;
  const quieto = apagado || cargando;
  const fondo = quieto ? color.panelAlto : fondoDe(color, real);
  const tinta = quieto ? color.tintaSuave : tono === "linea" ? color.tinta : letraDe(color, real);
  const boton = (
    <Toque
      accessibilityRole="button"
      accessibilityLabel={nombre ?? t}
      accessibilityHint={apagado ? motivo : undefined}
      accessibilityState={{ disabled: quieto, busy: cargando }}
      disabled={quieto}
      testID={prueba}
      onPress={(e) => {
        if (festeja) chispear(e);
        fn();
      }}
      style={[s.boton, { minHeight: compacto ? 48 : 52, backgroundColor: fondo }, tono === "linea" && !quieto ? { borderWidth: 1.5, borderColor: color.contorno } : null]}
    >
      {!!icono && <View>{icono}</View>}
      <Text style={{ fontSize: letra.cuerpo, lineHeight: renglon.fuerte, fontFamily: F.negrita, color: tinta, textAlign: "center", flexShrink: 1 }}>{cargando ? t + "…" : t}</Text>
    </Toque>
  );
  if (!apagado || !motivo) return boton;
  return (
    <View style={{ gap: 4 }}>
      {boton}
      <Text testID={prueba ? prueba + "-motivo" : undefined} style={[s.txt, { textAlign: "center" }]}>
        {motivo}
      </Text>
    </View>
  );
}

/** Una ficha genérica que se elige (un filtro, una opción). Para el color de una clase existe FichaDeClase. */
export function Chip({ t, fn, activo = false, nombre, prueba }: { t: string; fn: () => void; activo?: boolean; nombre?: string; prueba?: string }) {
  const { color, s } = useTema();
  return (
    <Toque
      accessibilityRole="button"
      accessibilityLabel={nombre ?? t}
      accessibilityState={{ selected: activo }}
      aria-selected={activo}
      testID={prueba}
      onPress={fn}
      estiloExterior={{ maxWidth: "100%" }}
      style={[s.chip, { flexDirection: "row", gap: 6 }, activo && { backgroundColor: color.acentoSuave, borderColor: color.acento }]}
    >
      {activo && <Check size={14} color={color.acento} strokeWidth={3} />}
      <Text style={{ fontSize: letra.apoyo, lineHeight: renglon.apoyo, fontFamily: F.semi, color: activo ? color.acento : color.tintaSuave, flexShrink: 1 }}>{t}</Text>
    </Toque>
  );
}

/**
 * Barra de avance. `p` va de 0 a 100; null = sin datos. El texto de al lado siempre dice lo mismo con palabras.
 * El relleno es del color de su clase o, sin clase, de su intención (de fábrica, lo que se puede tocar).
 */
export function BarraDeAvance({ p, nombre, intencion = "accion", clase, alto = 8 }: { p: number | null; nombre: string; intencion?: "accion" | "identidad" | "exito"; clase?: Clase; alto?: 6 | 8 | 12 }) {
  const { color } = useTema();
  const ancho = Math.max(0, Math.min(100, p ?? 0));
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={nombre} accessibilityValue={p === null ? { text: "Sin datos" } : { min: 0, max: 100, now: Math.round(ancho) }} style={{ height: alto, borderRadius: alto / 2, backgroundColor: color.riel, overflow: "hidden" }}>
      <Relleno p={ancho} alto={alto} color={clase ? color.clase[clase].color : coloresDe(color, intencion).fuerte} />
    </View>
  );
}
export { BarraDeAvance as Barra };

/**
 * Un campo de texto. 52 de alto como mínimo. Enfocado, su borde es de acento. Con error, el borde es de error y debajo
 * va el motivo con su icono. Deshabilitado (`editable={false}`) cambia de fondo y de letra.
 */
export function Campo(p: TextInputProps & { nombre: string; error?: string | null; ayuda?: string }) {
  const { color, s } = useTema();
  const { nombre, style, onFocus, onBlur, error, ayuda, ...resto } = p;
  const [activo, ponerActivo] = useState(false);
  const apagado = resto.editable === false;
  const campo = (
    <TextInput
      accessibilityLabel={nombre}
      accessibilityHint={error ?? ayuda}
      placeholderTextColor={color.tenue}
      keyboardAppearance={color.oscura ? "dark" : "light"}
      selectionColor={color.acento}
      {...resto}
      onFocus={(e) => { ponerActivo(true); onFocus?.(e); }}
      onBlur={(e) => { ponerActivo(false); onBlur?.(e); }}
      style={[s.campo, style, apagado && { backgroundColor: color.panelAlto, color: color.tintaSuave }, error ? { borderColor: color.error } : activo ? { borderColor: color.acento } : null, { outlineWidth: 0, outlineStyle: "solid" }]}
    />
  );
  if (!error && !ayuda) return campo;
  return (
    <View style={{ gap: 4 }}>
      {campo}
      {error ? (
        <View accessibilityRole="alert" style={[s.linea, { gap: 6, alignItems: "flex-start" }]}>
          <CircleAlert size={16} color={color.error} strokeWidth={2.25} style={{ marginTop: 2 }} />
          <Text style={[s.txt, { flex: 1, color: color.error, fontFamily: F.semi }]}>{error}</Text>
        </View>
      ) : (
        <Text style={s.txt}>{ayuda}</Text>
      )}
    </View>
  );
}

const ICONO_DE_NOTA: Record<"info" | "alerta" | "error", LucideIcon> = { info: Info, alerta: TriangleAlert, error: CircleAlert };

/** Un recuadro con una nota: información, atención o error. Lleva icono además de color, y su texto dice qué pasa. */
export function Nota({ t, tono = "info", children }: { t: string; tono?: "info" | "alerta" | "error"; children?: ReactNode }) {
  const { color } = useTema();
  const { fuerte, suave } = coloresDe(color, tono === "info" ? "accion" : tono === "alerta" ? "atencion" : "error");
  const Icono = ICONO_DE_NOTA[tono];
  return (
    <View accessibilityRole={tono === "info" ? "text" : "alert"} style={{ backgroundColor: suave, borderRadius: radio.boton, padding: 14, gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
        <Icono size={18} color={fuerte} strokeWidth={2.25} style={{ marginTop: 1 }} />
        <Text style={{ flex: 1, color: fuerte, fontSize: letra.apoyo, fontFamily: F.semi, lineHeight: renglon.apoyo }}>{t}</Text>
      </View>
      {children}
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

/** Agrupa filas seguidas. (Antes dibujaba una línea entre círculos; ahora cada fila trae su propia línea fina.) */
export function Recorrido({ children }: { children: ReactNode }) {
  return <View>{children}</View>;
}

/**
 * Un interruptor de encendido y apagado. Se toca TODA la fila (no solo la palanca): así la zona de toque nunca es chica.
 * El lector de pantalla oye el título y si está encendido. Deshabilitado, dice por qué en lugar del detalle.
 */
export function Interruptor({ titulo, detalle, valor, alCambiar, prueba, apagado = false, motivo }: { titulo: string; detalle: string; valor: boolean; alCambiar: (v: boolean) => void; prueba: string; apagado?: boolean; motivo?: string }) {
  const { color, s } = useTema();
  const encendido = valor && !apagado;
  return (
    <Toque
      accessibilityRole="switch"
      accessibilityState={{ checked: valor, disabled: apagado }}
      aria-checked={valor}
      accessibilityLabel={titulo}
      accessibilityHint={apagado ? motivo : undefined}
      disabled={apagado}
      testID={prueba}
      onPress={() => alCambiar(!valor)}
      style={[s.panel, s.linea, { justifyContent: "space-between", gap: 14, minHeight: 64 }, apagado && { backgroundColor: color.panelAlto }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[s.fuerte, apagado && { color: color.tintaSuave }]}>{titulo}</Text>
        <Text style={s.txt}>{apagado && motivo ? motivo : detalle}</Text>
      </View>
      <View style={{ width: 52, height: 32, borderRadius: 16, padding: 3, justifyContent: "center", alignItems: valor ? "flex-end" : "flex-start", backgroundColor: encendido ? color.acento : color.panelAlto, borderWidth: 1.5, borderColor: encendido ? color.acento : color.contorno }}>
        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: encendido ? color.sobre : color.contorno }} />
      </View>
    </Toque>
  );
}

/**
 * Un control de dos o más opciones en una sola fila: «Automático · Claro · Oscuro». El fondo es una zona hundida
 * (panelAlto) y la opción elegida es una pastilla del color del panel con la letra en acento.
 */
export function Segmentado<T extends string>({ nombre, opciones, valor, alElegir, prueba }: { nombre: string; opciones: readonly { v: T; t: string }[]; valor: T; alElegir: (v: T) => void; prueba: string }) {
  const { color } = useTema();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={nombre} style={{ flexDirection: "row", borderRadius: radio.boton, backgroundColor: color.panelAlto, padding: 4, gap: 4 }}>
      {opciones.map((o) => {
        const elegida = o.v === valor;
        return (
          <Toque
            key={o.v}
            accessibilityRole="radio"
            accessibilityState={{ checked: elegida }}
            aria-checked={elegida}
            accessibilityLabel={o.t}
            testID={`${prueba}-${o.v}`}
            onPress={() => alElegir(o.v)}
            estiloExterior={{ flex: 1 }}
            style={{ minHeight: 48, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 6, backgroundColor: elegida ? color.panel : "transparent" }}
          >
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: letra.apoyo, lineHeight: renglon.apoyo, fontFamily: elegida ? F.negrita : F.semi, color: elegida ? color.acento : color.tintaSuave }}>
              {o.t}
            </Text>
          </Toque>
        );
      })}
    </View>
  );
}
export { Segmentado as Opciones };

/** Una cifra que se lee de lejos, en Bricolage con cifras tabulares, con su unidad chica al lado. */
export function Cifra({ valor, unidad, tamano = "grande", intencion = "neutro", prueba }: { valor: string; unidad?: string; tamano?: "grande" | "mediana"; intencion?: "neutro" | "accion" | "identidad"; prueba?: string }) {
  const { color } = useTema();
  const grande = tamano === "grande";
  return (
    <View accessible accessibilityLabel={unidad ? `${valor} ${unidad}` : valor} testID={prueba} style={{ flexDirection: "row", alignItems: "flex-end", gap: 6 }}>
      <Text style={{ fontSize: grande ? letra.cifra : letra.protagonista, lineHeight: grande ? renglon.cifra : renglon.protagonista, fontFamily: F.titulo, fontVariant: ["tabular-nums"], color: coloresDe(color, intencion).fuerte }}>{valor}</Text>
      {!!unidad && <Text style={{ fontSize: letra.minima, lineHeight: renglon.minima, fontFamily: F.semi, color: color.tintaSuave, marginBottom: grande ? 9 : 5 }}>{unidad}</Text>}
    </View>
  );
}

/**
 * Lo que se ve cuando todavía no hay nada: invita, no regaña. Un dibujo, una frase, una acción y, si ayuda, ejemplos
 * que se tocan. Nunca dice «0» ni «nada».
 */
export function EstadoVacio({ icono: Icono, titulo, texto, accion, ejemplos, prueba }: { icono?: LucideIcon; titulo: string; texto?: string; accion?: { t: string; fn: () => void; prueba?: string }; ejemplos?: readonly { t: string; fn: () => void }[]; prueba?: string }) {
  const { color, s } = useTema();
  return (
    <View testID={prueba} style={{ alignItems: "center", padding: 24, gap: 12 }}>
      {!!Icono && (
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: color.secundarioSuave, alignItems: "center", justifyContent: "center" }}>
          <Icono size={28} color={color.secundario} strokeWidth={2} />
        </View>
      )}
      <Text accessibilityRole="header" style={[s.h, { textAlign: "center" }]}>
        {titulo}
      </Text>
      {!!texto && <Text style={[s.txt, { textAlign: "center" }]}>{texto}</Text>}
      {!!accion && (
        <View style={{ alignSelf: "stretch" }}>
          <Boton t={accion.t} fn={accion.fn} prueba={accion.prueba} />
        </View>
      )}
      {!!ejemplos?.length && (
        <View style={[s.envuelve, { justifyContent: "center" }]}>
          {ejemplos.map((e) => (
            <Chip key={e.t} t={e.t} fn={e.fn} nombre={`Ejemplo: ${e.t}`} />
          ))}
        </View>
      )}
    </View>
  );
}
