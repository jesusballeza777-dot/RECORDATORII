// Las piezas que se dibujan y se mueven: el agave, el micrófono, el anillo de una meta, las entradas y los toques.
// Solo dibujan; no deciden nada. Reglas del movimiento (plan 1.0, fase 1, y lo que el dueño pidió en la 0.16.0:
// «quiero más movimientos llamativos»):
// - Lo que responde a un toque (botones, filas que entran, la palomita) dura 300 ms como mucho y nunca bloquea un toque.
// - Los festejos (chispas al completar, confeti al subir de nivel, la barra que se llena) ocurren UNA vez y duran
//   menos de un segundo (MS_DE_FIESTA). No vibran: solo se ven.
// - Lo único que se repite: el micrófono mientras escucha, el compañero mientras respira y, desde la 0.16.0, el
//   ambiente de su cuarto y su patio (nubes, columpio, mariposa) mientras esa escena está a la vista.
// - Con «reducir movimiento» activado en el teléfono, no hay animación: ni festejos ni ambiente.
// - Lo único que late es el micrófono mientras escucha (ahí el movimiento es información) y, desde la 0.9.0, el compañero
//   mientras está despierto: respira apenas un cuadrito. Los dos usan el mismo ciclo y los dos se detienen con «reducir movimiento».
import React, { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, View, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";
import { pencasDelAgave } from "../nucleo/agave";
import { PARTE_DE_PRESION } from "./paletas";
import { useTema } from "./tema";

const NATIVO = Platform.OS !== "web";
const sinToques = { pointerEvents: "none" } as const;
const oculto = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const;
/** El tope de lo que responde a un toque. */
export const MS = 300;
/** El tope de un festejo, que ocurre una sola vez. */
export const MS_DE_FIESTA = 900;

// «Reducir movimiento» se pregunta UNA vez, al cargar la app, y se recuerda: así cada pieza lo sabe desde su primer
// dibujo y nada alcanza a moverse ni un instante. Si la persona lo cambia con la app abierta, todas se enteran.
let quietoSabido = false;
const pendientesDeSaber = new Set<(v: boolean) => void>();
const saber = (v: boolean) => {
  quietoSabido = v;
  pendientesDeSaber.forEach((f) => f(v));
};
AccessibilityInfo.isReduceMotionEnabled().then(saber, () => undefined);
AccessibilityInfo.addEventListener("reduceMotionChanged", saber);

/** false cuando la persona pidió menos movimiento. */
export function useMovimiento(): boolean {
  const [quieto, ponerQuieto] = useState(quietoSabido);
  useEffect(() => {
    ponerQuieto(quietoSabido);
    pendientesDeSaber.add(ponerQuieto);
    return () => {
      pendientesDeSaber.delete(ponerQuieto);
    };
  }, []);
  return !quieto;
}

/** Un valor que va y viene entre 0 y 1 mientras `activo`. Para el micrófono escuchando y para el compañero que respira. */
function useLatido(ms: number, activo: boolean, desfase = 0): Animated.Value {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!activo) {
      v.setValue(0);
      return;
    }
    const ciclo = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: ms, delay: desfase, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVO }),
        Animated.timing(v, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVO }),
      ]),
    );
    ciclo.start();
    return () => ciclo.stop();
  }, [v, ms, activo, desfase]);
  return v;
}

/**
 * Un valor que corre de 0 a 1 y vuelve a empezar mientras `activo`: el ambiente de la escena del compañero (las nubes
 * que pasan, el columpio, la mariposa). Quien lo usa pide siempre «… && mueve»: con «reducir movimiento» se queda en 0.
 */
export function useCiclo(ms: number, activo: boolean): Animated.Value {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!activo) {
      v.setValue(0);
      return;
    }
    const ciclo = Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: NATIVO }));
    ciclo.start();
    return () => ciclo.stop();
  }, [v, ms, activo]);
  return v;
}

// --- Agave ---

/** Un agave pequeño de adorno (la figura de una meta): mismas pencas, en los tonos del acento sobre agave claro. */
export function Glifo({ semilla, tamano = 44 }: { semilla: string; tamano?: number }) {
  const { color } = useTema();
  let h = 2166136261;
  for (let i = 0; i < semilla.length; i++) h = Math.imul(h ^ semilla.charCodeAt(i), 16777619);
  const n = 3 + ((h >>> 0) % 3);
  const t = tamano * 0.52;
  const pencas = useMemo(() => pencasDelAgave(n, 0, t, false), [n, t]);
  const c = tamano / 2;
  return (
    <View {...oculto} style={[sinToques, { width: tamano, height: tamano, borderRadius: c, backgroundColor: color.acentoSuave }]}>
      <Svg width={tamano} height={tamano}>
        {pencas.map((p) => (
          <G key={p.i} transform={`translate(${c + p.x} ${c + t * 0.42 + p.y}) rotate(${p.angulo})`}>
            <Path d={p.trazo} fill={p.angulo === 0 || (n % 2 === 0 && p.i === n / 2) ? color.acento : color.contorno} stroke={color.acentoSuave} strokeWidth={1} strokeLinejoin="round" />
          </G>
        ))}
      </Svg>
    </View>
  );
}

// --- Micrófono ---

export type EstadoDelOrbe = "reposo" | "escuchando" | "activo";

/**
 * El círculo del micrófono: agave hondo, quieto. Mientras escucha, un aro late a su alrededor (es la señal de que te oye).
 * Es puro dibujo: quien lo use lo mete dentro de su propio botón.
 */
export function Orbe({ tamano, estado = "reposo", children }: { tamano: number; estado?: EstadoDelOrbe; children?: ReactNode }) {
  const { color } = useTema();
  const mueve = useMovimiento();
  const escucha = estado === "escuchando";
  const late = useLatido(620, escucha && mueve);
  const r = tamano / 2;
  return (
    <View style={[sinToques, { width: tamano, height: tamano, alignItems: "center", justifyContent: "center" }]}>
      {escucha && <Animated.View style={{ position: "absolute", width: tamano, height: tamano, borderRadius: r, backgroundColor: color.contorno, opacity: mueve ? late.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.5] }) : 0.35, transform: [{ scale: mueve ? late.interpolate({ inputRange: [0, 1], outputRange: [1, 1.16] }) : 1.12 }] }} />}
      <View style={{ position: "absolute", width: tamano, height: tamano, borderRadius: r, backgroundColor: escucha ? color.acento : color.acento, borderWidth: color.oscura ? 1 : 0, borderColor: color.acento }} />
      <View style={{ alignItems: "center", justifyContent: "center" }}>{children}</View>
    </View>
  );
}

/** Cinco barras que laten mientras el micrófono escucha. En reposo son cinco puntos. */
export function Onda({ activa, alto = 30 }: { activa: boolean; alto?: number }) {
  const { color } = useTema();
  const mueve = useMovimiento();
  const barras = [useLatido(420, activa && mueve, 0), useLatido(360, activa && mueve, 90), useLatido(300, activa && mueve, 30), useLatido(380, activa && mueve, 140), useLatido(440, activa && mueve, 60)];
  const fijas = [0.5, 0.85, 0.6, 1, 0.45];
  return (
    <View {...oculto} style={[sinToques, { flexDirection: "row", gap: 6, height: alto, alignItems: "center", justifyContent: "center" }]}>
      {barras.map((v, i) => (
        <Animated.View key={i} style={{ width: 5, height: alto, borderRadius: 3, backgroundColor: activa ? color.acento : color.linea, transform: [{ scaleY: !activa ? 0.17 : mueve ? v.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }) : fijas[i]! }] }} />
      ))}
    </View>
  );
}

// --- Anillo de una meta ---

const CirculoVivo = Animated.createAnimatedComponent(Circle);

/**
 * Un anillo que se llena. `p` de 0 a 100; null = sin datos (el anillo queda punteado y vacío: no es lo mismo que cero).
 * La cifra siempre va escrita al lado o dentro: el anillo acompaña, no sustituye al texto.
 */
export function Anillo({ p, tamano, grosor = 10, nombre, children }: { p: number | null; tamano: number; grosor?: number; nombre: string; children?: ReactNode }) {
  const { color } = useTema();
  const mueve = useMovimiento();
  const r = (tamano - grosor) / 2;
  const largo = 2 * Math.PI * r;
  const meta = Math.max(0, Math.min(100, p ?? 0)) / 100;
  const v = useRef(new Animated.Value(meta)).current;
  useEffect(() => {
    if (!mueve) {
      v.setValue(meta);
      return;
    }
    const anim = Animated.timing(v, { toValue: meta, duration: MS, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    anim.start();
    return () => anim.stop();
  }, [v, meta, mueve]);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={nombre} accessibilityValue={p === null ? { text: "Sin datos" } : { min: 0, max: 100, now: Math.round(meta * 100) }} style={{ width: tamano, height: tamano, alignItems: "center", justifyContent: "center" }}>
      <Svg width={tamano} height={tamano} style={{ position: "absolute" }}>
        <G rotation={-90} origin={`${tamano / 2}, ${tamano / 2}`}>
          <Circle cx={tamano / 2} cy={tamano / 2} r={r} fill="none" stroke={color.riel} strokeWidth={grosor} strokeDasharray={p === null ? `2 ${largo / 36 - 2}` : undefined} />
          {p !== null && <CirculoVivo cx={tamano / 2} cy={tamano / 2} r={r} fill="none" stroke={color.acento} strokeWidth={grosor} strokeLinecap="round" strokeDasharray={`${largo} ${largo}`} strokeDashoffset={v.interpolate({ inputRange: [0, 1], outputRange: [largo, 0] })} />}
        </G>
      </Svg>
      {children}
    </View>
  );
}

// --- Entradas y toques ---

/** Aparece subiendo un poco, en 300 ms como mucho contando su turno. Mientras entra ya se puede tocar. */
export function Entrada({ i = 0, children, style }: { i?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const mueve = useMovimiento();
  const v = useRef(new Animated.Value(mueve ? 0 : 1)).current;
  useEffect(() => {
    if (!mueve) {
      v.setValue(1);
      return;
    }
    const espera = Math.min(i, 4) * 20;
    const anim = Animated.timing(v, { toValue: 1, duration: 220, delay: espera, easing: Easing.out(Easing.back(1.4)), useNativeDriver: NATIVO });
    anim.start();
    return () => anim.stop();
  }, [v, i, mueve]);
  return (
    <Animated.View testID="entrada" style={[style, { opacity: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1], extrapolate: "clamp" }), transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** Cuánto baja lo que se toca mientras está presionado. */
export const HUNDIDO = 2;

/**
 * Lo que se toca. Presionado, baja 2 dp y se cubre con un velo de tinta al 8 %: en claro lo oscurece y en oscuro lo
 * aclara (oscurecer una superficie casi negra no se vería). No es una animación: es un estado, inmediato. Con
 * «reducir movimiento» no baja: solo lleva el velo. Con el foco del teclado lleva un contorno de 2 dp.
 */
export function Toque({ children, style, estiloExterior, ...resto }: PressableProps & { children: ReactNode; style?: StyleProp<ViewStyle>; estiloExterior?: StyleProp<ViewStyle> }) {
  const mueve = useMovimiento();
  const { color } = useTema();
  const [foco, ponerFoco] = useState(false);
  const radio = (StyleSheet.flatten(style) as ViewStyle | undefined)?.borderRadius;
  const capa = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: typeof radio === "number" ? radio : 0 } as const;
  return (
    <View style={estiloExterior}>
      <Pressable
        {...resto}
        onFocus={(e) => {
          // En el navegador un clic también da el foco; el contorno es solo para quien llega con el teclado.
          const destino = e.target as unknown as { matches?: (selector: string) => boolean };
          ponerFoco(Platform.OS !== "web" || destino.matches?.(":focus-visible") !== false);
          resto.onFocus?.(e);
        }}
        onBlur={(e) => { ponerFoco(false); resto.onBlur?.(e); }}
        style={({ pressed }) => [style, pressed && mueve && !resto.disabled ? { transform: [{ translateY: HUNDIDO }] } : null]}
      >
        {({ pressed }) => (
          <>
            {children}
            {pressed && !resto.disabled && <View pointerEvents="none" testID="velo-de-presion" style={[capa, { backgroundColor: color.tinta, opacity: PARTE_DE_PRESION }]} />}
            {foco && !resto.disabled && <View pointerEvents="none" style={[capa, { borderWidth: 2, borderColor: color.tinta }]} />}
          </>
        )}
      </Pressable>
    </View>
  );
}

/** Crece un instante cuando `senal` cambia a verdadero: la palomita al completar. No vibra: solo se ve. */
export function Salto({ senal, children }: { senal: boolean; children: ReactNode }) {
  const mueve = useMovimiento();
  const v = useRef(new Animated.Value(1)).current;
  const previa = useRef(senal);
  useEffect(() => {
    if (senal && !previa.current && mueve) {
      v.setValue(0.7);
      Animated.timing(v, { toValue: 1, duration: 220, easing: Easing.out(Easing.back(2)), useNativeDriver: NATIVO }).start();
    }
    previa.current = senal;
  }, [senal, v, mueve]);
  return <Animated.View style={{ transform: [{ scale: v }] }}>{children}</Animated.View>;
}

/** Las direcciones en que salen las chispas. */
const RUMBOS: readonly (readonly [number, number])[] = [[0, -1], [0.6, -0.8], [1, -0.2], [0.9, 0.5], [0.3, 1], [-0.3, 1], [-0.9, 0.5], [-1, -0.2], [-0.6, -0.8], [0, 0.6]];

// Quien completa algo avisa dónde fue el toque, y las chispas salen de ahí. No van en la fila porque en Hoy la fila
// completada se retira de la lista: el festejo tiene que sobrevivirla.
let alChispear: ((donde: { x: number; y: number }) => void) | null = null;

/** Suelta chispas donde se tocó. Se llama al completar un pendiente o marcar un hábito; nunca al desmarcar. */
export function chispear(e: GestureResponderEvent): void {
  const n = e.nativeEvent as unknown as { pageX?: number; pageY?: number };
  if (typeof n.pageX === "number" && typeof n.pageY === "number") alChispear?.({ x: n.pageX, y: n.pageY });
}

/**
 * Las chispas de cuadritos al completar: salen una vez del punto tocado, no estorban ningún toque y se van solas.
 * Va una sola vez, encima de todo (App.tsx). No vibra: solo se ve. Con «reducir movimiento» no sale nada.
 */
export function Chispas() {
  const mueve = useMovimiento();
  const { color } = useTema();
  const v = useRef(new Animated.Value(1)).current;
  const [donde, ponerDonde] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    if (!mueve) return;
    alChispear = (p) => {
      v.setValue(0);
      ponerDonde(p);
      Animated.timing(v, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVO }).start(({ finished }) => finished && ponerDonde(null));
    };
    return () => {
      alChispear = null;
    };
  }, [mueve, v]);
  if (!donde) return null;
  const tintas = [color.acento, color.secundario, color.contorno, color.atencion];
  return (
    <View testID="chispas" {...sinToques} {...oculto} style={{ position: "absolute", left: donde.x, top: donde.y, width: 0, height: 0 }}>
      {RUMBOS.map(([dx, dy], i) => {
        const lejos = i % 2 ? 30 : 44;
        const lado = i % 3 ? 6 : 8;
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              left: -lado / 2,
              top: -lado / 2,
              width: lado,
              height: lado,
              backgroundColor: tintas[i % tintas.length],
              opacity: v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
              transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [dx * 10, dx * lejos] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [dy * 10, dy * lejos + 8] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", i % 2 ? "90deg" : "-90deg"] }) }],
            }}
          />
        );
      })}
    </View>
  );
}

/** Rebota cuando `activa` pasa a verdadero: el ícono de la pestaña a la que acabas de llegar. */
export function Rebote({ activa, children }: { activa: boolean; children: ReactNode }) {
  const mueve = useMovimiento();
  const v = useRef(new Animated.Value(1)).current;
  const previa = useRef(activa);
  useEffect(() => {
    if (activa && !previa.current && mueve) {
      v.setValue(0);
      Animated.timing(v, { toValue: 1, duration: 260, easing: Easing.out(Easing.back(3)), useNativeDriver: NATIVO }).start();
    }
    previa.current = activa;
  }, [activa, v, mueve]);
  return <Animated.View style={{ alignItems: "center", gap: 3, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [7, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }}>{children}</Animated.View>;
}

/**
 * El relleno de una barra de avance: crece desde la izquierda al aparecer y cada vez que cambia. `p` va de 0 a 100.
 * El número que dice lo mismo siempre va escrito al lado: esto solo lo hace verse.
 */
export function Relleno({ p, alto, color: tinta }: { p: number; alto: number; color: string }) {
  const mueve = useMovimiento();
  const v = useRef(new Animated.Value(mueve && p > 0 ? 0 : 1)).current;
  const previa = useRef(0);
  useEffect(() => {
    if (mueve && p > 0 && p !== previa.current) {
      v.setValue(Math.min(1, previa.current / p));
      Animated.timing(v, { toValue: 1, duration: MS_DE_FIESTA - 300, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVO }).start();
    } else v.setValue(1);
    previa.current = p;
  }, [p, v, mueve]);
  return <Animated.View style={{ height: alto, borderRadius: alto / 2, width: `${p}%`, backgroundColor: tinta, transformOrigin: "left", transform: [{ scaleX: v }] }} />;
}

/** Cuántos papelitos caen. Sus colores son los del tema. */
const PAPELITOS = 26;

/**
 * Confeti de cuadritos que cae una vez cuando `senal` cambia a un valor nuevo (subir de nivel, crecer). Cubre lo que
 * envuelve, no estorba ningún toque y dura menos de un segundo.
 */
export function Confeti({ senal }: { senal: string | number | null }) {
  const mueve = useMovimiento();
  const { color } = useTema();
  const v = useRef(new Animated.Value(0)).current;
  const previa = useRef(senal);
  const [cae, ponerCae] = useState(false);
  useEffect(() => {
    if (senal !== null && senal !== previa.current && mueve) {
      v.setValue(0);
      ponerCae(true);
      Animated.timing(v, { toValue: 1, duration: MS_DE_FIESTA, easing: Easing.in(Easing.quad), useNativeDriver: NATIVO }).start(() => ponerCae(false));
    }
    previa.current = senal;
  }, [senal, v, mueve]);
  if (!cae) return null;
  const tintas = [color.acento, color.secundario, color.atencion, color.contorno, color.sobre];
  return (
    <View testID="confeti" {...sinToques} {...oculto} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, overflow: "hidden" }}>
      {Array.from({ length: PAPELITOS }, (_, i) => {
        const lado = 6 + (i % 3) * 2;
        const deriva = ((i * 37) % 60) - 30;
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              left: `${(i * 53) % 100}%`,
              top: -12 - ((i * 29) % 70),
              width: lado,
              height: lado,
              backgroundColor: tintas[i % tintas.length],
              opacity: v.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
              transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, 420 + ((i * 41) % 180)] }) }, { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, deriva] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", i % 2 ? "220deg" : "-220deg"] }) }],
            }}
          />
        );
      })}
    </View>
  );
}

// --- El compañero ---

/** El compañero respira: sube y baja `alto` puntos mientras está despierto. Quieto si duerme, está triste o se pidió menos movimiento. */
export function Respiro({ respira, alto, children }: { respira: boolean; alto: number; children: ReactNode }) {
  const mueve = useMovimiento();
  const v = useLatido(700, respira && mueve);
  return <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -alto] }) }] }}>{children}</Animated.View>;
}

/** Da un brinquito cuando `cuenta` sube: el compañero festeja lo que se acaba de cumplir. No vibra: solo se ve. */
export function Brinco({ cuenta, children }: { cuenta: number; children: ReactNode }) {
  const mueve = useMovimiento();
  const v = useRef(new Animated.Value(1)).current;
  const previa = useRef(cuenta);
  useEffect(() => {
    if (cuenta > previa.current && mueve) {
      v.setValue(0.82);
      Animated.timing(v, { toValue: 1, duration: 260, easing: Easing.out(Easing.back(2.4)), useNativeDriver: NATIVO }).start();
    }
    previa.current = cuenta;
  }, [cuenta, v, mueve]);
  return <Animated.View style={{ transform: [{ scale: v }] }}>{children}</Animated.View>;
}
