// Las piezas «vivas» de AXIOM: el fondo de aurora, el orbe de voz, el anillo de avance, los glifos y las entradas.
// Solo dibujan y se mueven; no deciden nada. Con «reducir movimiento» activado en el teléfono, todo se queda quieto.
// Regla de construcción: lo que se mueve es decoración suelta (no recibe toques); los botones nunca cambian de lugar.
import React, { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { color, LUCES, type Fase } from "./tema";

const NATIVO = Platform.OS !== "web";

/** false cuando la persona pidió menos movimiento. */
export function useMovimiento(): boolean {
  const [quieto, ponerQuieto] = useState(false);
  useEffect(() => {
    let vivo = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => vivo && ponerQuieto(v), () => undefined);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", ponerQuieto);
    return () => {
      vivo = false;
      sub.remove();
    };
  }, []);
  return !quieto;
}

/** Un valor que va y viene sin parar entre 0 y 1. */
function useVaiven(ms: number, activo: boolean, desfase = 0): Animated.Value {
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

/** Un valor que gira: de 0 a 1 y vuelve a empezar. */
function useGiro(ms: number, activo: boolean): Animated.Value {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!activo) return;
    const ciclo = Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: NATIVO }));
    ciclo.start();
    return () => ciclo.stop();
  }, [v, ms, activo]);
  return v;
}

const vuelta = (v: Animated.Value, sentido = 1) => v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${360 * sentido}deg`] });

// --- Fondo ---

function Luz({ tono, tamano, estilo, ms, mueve }: { tono: string; tamano: number; estilo: ViewStyle; ms: number; mueve: boolean }) {
  const id = "luz" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const v = useVaiven(ms, mueve);
  return (
    <Animated.View
      style={[
        { position: "absolute", width: tamano, height: tamano },
        estilo,
        { transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-18, 22] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, -20] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) }] },
      ]}
    >
      <Svg width={tamano} height={tamano}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={tono} stopOpacity={0.4} />
            <Stop offset="0.55" stopColor={tono} stopOpacity={0.14} />
            <Stop offset="1" stopColor={tono} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={tamano / 2} cy={tamano / 2} r={tamano / 2} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** Tres luces que se desplazan despacio detrás de todo. Cambian de color con la hora del día. No reciben toques. */
export function Aurora({ fase }: { fase: Fase }) {
  const mueve = useMovimiento();
  const [a, b, c] = LUCES[fase];
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ pointerEvents: "none", position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden" }}>
      <Luz tono={a} tamano={420} estilo={{ top: -170, left: -150 }} ms={9000} mueve={mueve} />
      <Luz tono={b} tamano={380} estilo={{ top: 150, right: -210 }} ms={12000} mueve={mueve} />
      <Luz tono={c} tamano={440} estilo={{ bottom: -230, left: -120 }} ms={15000} mueve={mueve} />
    </View>
  );
}

// --- Orbe de voz ---

export type EstadoDelOrbe = "reposo" | "escuchando" | "activo";

/**
 * El orbe: una esfera de luz con un anillo que gira y ondas que salen cuando escucha.
 * Es puro dibujo: quien lo use lo mete dentro de su propio botón.
 */
export function Orbe({ tamano, estado = "reposo", children }: { tamano: number; estado?: EstadoDelOrbe; children?: ReactNode }) {
  const id = "orbe" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const mueve = useMovimiento();
  const escucha = estado === "escuchando";
  const respira = useVaiven(escucha ? 520 : 2600, mueve);
  const giro = useGiro(escucha ? 2600 : 9000, mueve);
  const onda = useGiro(1700, mueve && escucha);
  const onda2 = useGiro(1700, mueve && escucha);
  const r = tamano / 2;
  const aro = Math.max(2, tamano * 0.035);
  return (
    <View style={{ pointerEvents: "none", width: tamano, height: tamano, alignItems: "center", justifyContent: "center" }}>
      {escucha &&
        [onda, onda2].map((o, i) => (
          <Animated.View
            key={i}
            style={{ position: "absolute", width: tamano, height: tamano, borderRadius: r, borderWidth: 2, borderColor: i ? color.violeta : color.cian, opacity: o.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.7, 0] }), transform: [{ scale: o.interpolate({ inputRange: [0, 1], outputRange: [i ? 0.9 : 1, i ? 1.75 : 1.5] }) }] }}
          />
        ))}
      {/* Resplandor que respira. */}
      <Animated.View style={{ position: "absolute", width: tamano * 1.5, height: tamano * 1.5, opacity: respira.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }), transform: [{ scale: respira.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.06] }) }] }}>
        <Svg width={tamano * 1.5} height={tamano * 1.5}>
          <Defs>
            <RadialGradient id={id + "h"} cx="50%" cy="50%" r="50%">
              <Stop offset="0.45" stopColor={escucha ? color.cian : color.violeta} stopOpacity={0.55} />
              <Stop offset="1" stopColor={color.violeta} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={tamano * 0.75} cy={tamano * 0.75} r={tamano * 0.75} fill={`url(#${id}h)`} />
        </Svg>
      </Animated.View>
      {/* La esfera. */}
      <Svg width={tamano} height={tamano} style={{ position: "absolute" }}>
        <Defs>
          <RadialGradient id={id + "e"} cx="34%" cy="28%" r="80%">
            <Stop offset="0" stopColor="#E9FBFF" />
            <Stop offset="0.22" stopColor={color.cian} />
            <Stop offset="0.62" stopColor={color.violeta} />
            <Stop offset="1" stopColor="#2A1F7A" />
          </RadialGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r - aro * 1.6} fill={`url(#${id}e)`} />
      </Svg>
      {/* El anillo que gira. */}
      <Animated.View style={{ position: "absolute", width: tamano, height: tamano, transform: [{ rotate: vuelta(giro) }] }}>
        <Svg width={tamano} height={tamano}>
          <Defs>
            <LinearGradient id={id + "a"} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={color.lima} />
              <Stop offset="0.5" stopColor={color.cian} stopOpacity={0.9} />
              <Stop offset="1" stopColor={color.violeta} stopOpacity={0.1} />
            </LinearGradient>
          </Defs>
          <Circle cx={r} cy={r} r={r - aro / 2} fill="none" stroke={`url(#${id}a)`} strokeWidth={aro} strokeLinecap="round" strokeDasharray={`${Math.PI * (tamano - aro) * 0.62} ${Math.PI * (tamano - aro)}`} />
        </Svg>
      </Animated.View>
      {/* En su propia capa: así el icono queda encima de la esfera también en la vista previa de navegador. */}
      <View style={{ alignItems: "center", justifyContent: "center" }}>{children}</View>
    </View>
  );
}

/** Cinco barras que laten mientras el micrófono escucha. */
export function Onda({ activa, alto = 34 }: { activa: boolean; alto?: number }) {
  const mueve = useMovimiento();
  const barras = [useVaiven(420, activa && mueve, 0), useVaiven(360, activa && mueve, 90), useVaiven(300, activa && mueve, 30), useVaiven(380, activa && mueve, 140), useVaiven(440, activa && mueve, 60)];
  const tonos = [color.violeta, color.cian, color.verde, color.cian, color.violeta];
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ pointerEvents: "none", flexDirection: "row", gap: 6, height: alto, alignItems: "center", justifyContent: "center" }}>
      {barras.map((v, i) => (
        <Animated.View key={i} style={{ width: 6, height: alto, borderRadius: 3, backgroundColor: tonos[i], opacity: activa ? 1 : 0.35, transform: [{ scaleY: activa ? v.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }) : 0.2 }] }} />
      ))}
    </View>
  );
}

// --- Anillo de avance ---

const CirculoVivo = Animated.createAnimatedComponent(Circle);

/**
 * Un anillo que se llena. `p` de 0 a 100; null = sin datos (el anillo queda punteado y vacío: no es lo mismo que cero).
 * La cifra siempre va escrita al lado o dentro: el anillo acompaña, no sustituye al texto.
 */
export function Anillo({ p, tamano, grosor = 10, nombre, children }: { p: number | null; tamano: number; grosor?: number; nombre: string; children?: ReactNode }) {
  const id = "anillo" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const mueve = useMovimiento();
  const r = (tamano - grosor) / 2;
  const largo = 2 * Math.PI * r;
  const meta = Math.max(0, Math.min(100, p ?? 0)) / 100;
  const v = useRef(new Animated.Value(mueve ? 0 : meta)).current;
  useEffect(() => {
    if (!mueve) {
      v.setValue(meta);
      return;
    }
    Animated.spring(v, { toValue: meta, speed: 5, bounciness: 7, useNativeDriver: false }).start();
  }, [v, meta, mueve]);
  const marcas = useMemo(() => Array.from({ length: 24 }, (_, i) => (i * 360) / 24), []);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={nombre} accessibilityValue={p === null ? { text: "Sin datos" } : { min: 0, max: 100, now: Math.round(meta * 100) }} style={{ width: tamano, height: tamano, alignItems: "center", justifyContent: "center" }}>
      <Svg width={tamano} height={tamano} style={{ position: "absolute" }}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={color.lima} />
            <Stop offset="0.5" stopColor={color.verde} />
            <Stop offset="1" stopColor={color.cian} />
          </LinearGradient>
        </Defs>
        <G rotation={-90} origin={`${tamano / 2}, ${tamano / 2}`}>
          <Circle cx={tamano / 2} cy={tamano / 2} r={r} fill="none" stroke={color.riel} strokeWidth={grosor} strokeDasharray={p === null ? `2 ${largo / 36 - 2}` : undefined} />
          {p !== null && <CirculoVivo cx={tamano / 2} cy={tamano / 2} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={grosor} strokeLinecap="round" strokeDasharray={`${largo} ${largo}`} strokeDashoffset={v.interpolate({ inputRange: [0, 1], outputRange: [largo, 0], extrapolate: "clamp" })} />}
        </G>
        {/* Marcas de cronógrafo por dentro. */}
        {tamano >= 96 &&
          marcas.map((g) => (
            <Line key={g} x1={tamano / 2} y1={grosor + 5} x2={tamano / 2} y2={grosor + (g % 90 === 0 ? 12 : 8)} stroke={color.suave} strokeOpacity={g % 90 === 0 ? 0.7 : 0.28} strokeWidth={1.5} strokeLinecap="round" rotation={g} origin={`${tamano / 2}, ${tamano / 2}`} />
          ))}
      </Svg>
      {children}
    </View>
  );
}

// --- Glifo: la figura abstracta de cada meta ---

function semillaDe(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Una figura de órbitas que sale del nombre: la misma meta siempre tiene la misma. Decorativa. */
export function Glifo({ semilla, tamano = 44 }: { semilla: string; tamano?: number }) {
  const id = "glifo" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const h = semillaDe(semilla);
  const pares: [string, string][] = [[color.cian, color.violeta], [color.lima, color.cian], [color.violeta, "#FF7FC8"], ["#FFB25E", color.violeta], [color.verde, color.lima]];
  const [uno, dos] = pares[h % pares.length]!;
  const c = tamano / 2;
  const orbitas = [0, 1, 2].map((i) => ({ giro: ((h >> (i * 5)) % 180) + i * 23, rx: c * (0.92 - i * 0.2), ry: c * (0.34 + ((h >> (i * 3 + 9)) % 30) / 100) }));
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ pointerEvents: "none", width: tamano, height: tamano }}>
      <Svg width={tamano} height={tamano}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={uno} />
            <Stop offset="1" stopColor={dos} />
          </LinearGradient>
        </Defs>
        {orbitas.map((o, i) => (
          <G key={i} rotation={o.giro} origin={`${c}, ${c}`}>
            <Ellipse cx={c} cy={c} rx={o.rx} ry={o.ry} fill="none" stroke={`url(#${id})`} strokeWidth={1.6} strokeOpacity={1 - i * 0.22} />
            <Circle cx={c + o.rx} cy={c} r={tamano * 0.055} fill={i % 2 ? dos : uno} />
          </G>
        ))}
        <Circle cx={c} cy={c} r={tamano * 0.09} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** El emblema de AXIOM: tres arcos que no llegan a cerrarse. */
export function Emblema({ tamano = 26 }: { tamano?: number }) {
  const id = "emblema" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const c = tamano / 2;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ pointerEvents: "none", width: tamano, height: tamano }}>
      <Svg width={tamano} height={tamano}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={color.lima} />
            <Stop offset="0.5" stopColor={color.cian} />
            <Stop offset="1" stopColor={color.violeta} />
          </LinearGradient>
        </Defs>
        {[0.92, 0.62, 0.32].map((k, i) => {
          const r = c * k - 1;
          const largo = 2 * Math.PI * r;
          return <Circle key={k} cx={c} cy={c} r={r} fill="none" stroke={`url(#${id})`} strokeWidth={2.4} strokeLinecap="round" strokeDasharray={`${largo * 0.7} ${largo}`} rotation={i * 115 - 40} origin={`${c}, ${c}`} />;
        })}
      </Svg>
    </View>
  );
}

/** Un filo de luz arriba de un panel. */
export function Filo({ tonos = [color.lima, color.cian, color.violeta] }: { tonos?: readonly string[] }) {
  const id = "filo" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <View style={{ pointerEvents: "none", position: "absolute", top: 0, left: 0, right: 0, height: 3 }}>
      <Svg width="100%" height={3}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
            {tonos.map((t, i) => (
              <Stop key={i} offset={i / Math.max(1, tonos.length - 1)} stopColor={t} stopOpacity={i === tonos.length - 1 ? 0.15 : 1} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height={3} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

// --- Entradas y toques ---

/** Aparece subiendo un poco. `i` escalona las piezas de una lista. Al terminar queda quieta. */
export function Entrada({ i = 0, children, style }: { i?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const mueve = useMovimiento();
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!mueve) {
      v.setValue(1);
      return;
    }
    const anim = Animated.timing(v, { toValue: 1, duration: 320, delay: Math.min(i, 8) * 45, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVO });
    anim.start();
    return () => anim.stop();
  }, [v, i, mueve]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>{children}</Animated.View>;
}

/** Un botón que se hunde un poco al tocarlo y regresa con resorte. */
export function Toque({ children, style, estiloExterior, ...resto }: PressableProps & { children: ReactNode; style?: StyleProp<ViewStyle>; estiloExterior?: StyleProp<ViewStyle> }) {
  const mueve = useMovimiento();
  const v = useRef(new Animated.Value(1)).current;
  const a = (n: number) => mueve && Animated.spring(v, { toValue: n, speed: 40, bounciness: 9, useNativeDriver: NATIVO }).start();
  return (
    <Animated.View style={[estiloExterior, { transform: [{ scale: v }] }]}>
      <Pressable {...resto} onPressIn={(e) => { a(0.95); resto.onPressIn?.(e); }} onPressOut={(e) => { a(1); resto.onPressOut?.(e); }} style={style}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

/** Salta un instante cuando `senal` cambia a verdadero: la palomita al completar, por ejemplo. */
export function Salto({ senal, children }: { senal: boolean; children: ReactNode }) {
  const mueve = useMovimiento();
  const v = useRef(new Animated.Value(1)).current;
  const previa = useRef(senal);
  useEffect(() => {
    if (senal && !previa.current && mueve) {
      v.setValue(0.55);
      Animated.spring(v, { toValue: 1, speed: 14, bounciness: 16, useNativeDriver: NATIVO }).start();
    }
    previa.current = senal;
  }, [senal, v, mueve]);
  return <Animated.View style={{ transform: [{ scale: v }] }}>{children}</Animated.View>;
}

/** Relleno de luz para lo que está encendido: el botón principal, una barra de avance. Va detrás del contenido. */
export function Relleno({ tonos = [color.lima, color.verde, color.cian] }: { tonos?: readonly string[] }) {
  const id = "relleno" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <View style={{ pointerEvents: "none", position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            {tonos.map((t, i) => (
              <Stop key={i} offset={i / Math.max(1, tonos.length - 1)} stopColor={t} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** Un velo al pie: lo que pasa por debajo de la barra flotante se apaga en vez de amontonarse con ella. */
export function Velo({ alto = 140 }: { alto?: number }) {
  const id = "velo" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <View style={{ pointerEvents: "none", position: "absolute", left: 0, right: 0, bottom: 0, height: alto }}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color.fondo} stopOpacity={0} />
            <Stop offset="0.6" stopColor={color.fondo} stopOpacity={0.9} />
            <Stop offset="1" stopColor={color.fondo} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
