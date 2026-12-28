// Las piezas «vivas» de AXIOM: la bruma del fondo, el orbe de voz, el anillo de avance, los glifos y las entradas.
// Solo dibujan y se mueven; no deciden nada. Con «reducir movimiento» activado en el teléfono, todo se queda quieto.
// Regla de construcción: lo que se mueve es adorno suelto (no recibe toques) y va despacio; los botones nunca cambian de lugar.
// Sin degradados de colores: cada pieza usa el acento, sus tonos y, si acaso, un punto cálido.
import React, { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { color, type Fase } from "./tema";

const NATIVO = Platform.OS !== "web";
const sinToques = { pointerEvents: "none" } as const;
const oculto = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const;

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

const vuelta = (v: Animated.Value) => v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
const clave = (prefijo: string, id: string) => prefijo + id.replace(/[^a-zA-Z0-9]/g, "");

// --- Fondo ---

function Mancha({ tono, tamano, estilo, ms, mueve }: { tono: string; tamano: number; estilo: ViewStyle; ms: number; mueve: boolean }) {
  const id = clave("bruma", useId());
  const v = useVaiven(ms, mueve);
  return (
    <Animated.View style={[{ position: "absolute", width: tamano, height: tamano }, estilo, { transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-10, 12] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, -10] }) }] }]}>
      <Svg width={tamano} height={tamano}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={tono} stopOpacity={0.95} />
            <Stop offset="0.6" stopColor={tono} stopOpacity={0.35} />
            <Stop offset="1" stopColor={tono} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={tamano / 2} cy={tamano / 2} r={tamano / 2} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

/**
 * Dos brumas muy claras detrás de todo: una arriba y otra abajo. Cambian de tono con la hora del día
 * (rosada al amanecer, dorada por la tarde, azulada de noche) y se mueven muy despacio. No reciben toques.
 */
export function Bruma({ fase }: { fase: Fase }) {
  const mueve = useMovimiento();
  const [arriba, abajo] = color.luces[fase];
  return (
    <View {...oculto} style={[sinToques, { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, overflow: "hidden" }]}>
      <Mancha tono={arriba} tamano={460} estilo={{ top: -210, right: -170 }} ms={14000} mueve={mueve} />
      <Mancha tono={abajo} tamano={420} estilo={{ bottom: -180, left: -190 }} ms={18000} mueve={mueve} />
    </View>
  );
}

// --- Orbe de voz ---

export type EstadoDelOrbe = "reposo" | "escuchando" | "activo";

/**
 * El orbe: una esfera tranquila con una órbita fina y un punto cálido que la recorre. Al escuchar salen ondas.
 * Es puro dibujo: quien lo use lo mete dentro de su propio botón.
 */
export function Orbe({ tamano, estado = "reposo", children }: { tamano: number; estado?: EstadoDelOrbe; children?: ReactNode }) {
  const id = clave("orbe", useId());
  const mueve = useMovimiento();
  const escucha = estado === "escuchando";
  const respira = useVaiven(escucha ? 620 : 3200, mueve);
  const giro = useGiro(escucha ? 3200 : 14000, mueve);
  const onda = useGiro(1900, mueve && escucha);
  const r = tamano / 2;
  const margen = Math.max(4, tamano * 0.085);
  const punto = Math.max(2.5, tamano * 0.035);
  return (
    <View style={[sinToques, { width: tamano, height: tamano, alignItems: "center", justifyContent: "center" }]}>
      {escucha && (
        <Animated.View style={{ position: "absolute", width: tamano, height: tamano, borderRadius: r, borderWidth: 1.5, borderColor: color.acentoMedio, opacity: onda.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.8, 0] }), transform: [{ scale: onda.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }] }} />
      )}
      {/* La esfera respira apenas. */}
      <Animated.View style={{ position: "absolute", transform: [{ scale: respira.interpolate({ inputRange: [0, 1], outputRange: [1, escucha ? 1.05 : 1.02] }) }] }}>
        <Svg width={tamano} height={tamano}>
          <Defs>
            <RadialGradient id={id} cx="36%" cy="30%" r="78%">
              <Stop offset="0" stopColor={color.orbe[0]} />
              <Stop offset="0.14" stopColor={color.orbe[1]} />
              <Stop offset="0.36" stopColor={color.orbe[2]} />
              <Stop offset="1" stopColor={color.orbe[3]} />
            </RadialGradient>
          </Defs>
          <Circle cx={r} cy={r} r={r - margen} fill={`url(#${id})`} />
        </Svg>
      </Animated.View>
      {/* La órbita y su punto. */}
      <Animated.View style={{ position: "absolute", width: tamano, height: tamano, transform: [{ rotate: vuelta(giro) }] }}>
        <Svg width={tamano} height={tamano}>
          <Circle cx={r} cy={r} r={r - punto} fill="none" stroke={color.acentoBorde} strokeWidth={1.25} />
          <Circle cx={r} cy={punto} r={punto} fill={color.calido} />
        </Svg>
      </Animated.View>
      {/* En su propia capa: así el icono queda encima de la esfera también en la vista previa de navegador. */}
      <View style={{ alignItems: "center", justifyContent: "center" }}>{children}</View>
    </View>
  );
}

/** Cinco barras que laten mientras el micrófono escucha. En reposo son cinco puntos. */
export function Onda({ activa, alto = 30 }: { activa: boolean; alto?: number }) {
  const mueve = useMovimiento();
  const barras = [useVaiven(420, activa && mueve, 0), useVaiven(360, activa && mueve, 90), useVaiven(300, activa && mueve, 30), useVaiven(380, activa && mueve, 140), useVaiven(440, activa && mueve, 60)];
  return (
    <View {...oculto} style={[sinToques, { flexDirection: "row", gap: 6, height: alto, alignItems: "center", justifyContent: "center" }]}>
      {barras.map((v, i) => (
        <Animated.View key={i} style={{ width: 5, height: alto, borderRadius: 3, backgroundColor: activa ? color.acento : color.linea, transform: [{ scaleY: activa ? v.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }) : 0.17 }] }} />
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
    Animated.spring(v, { toValue: meta, speed: 5, bounciness: 5, useNativeDriver: false }).start();
  }, [v, meta, mueve]);
  const marcas = useMemo(() => Array.from({ length: 12 }, (_, i) => i * 30), []);
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={nombre} accessibilityValue={p === null ? { text: "Sin datos" } : { min: 0, max: 100, now: Math.round(meta * 100) }} style={{ width: tamano, height: tamano, alignItems: "center", justifyContent: "center" }}>
      <Svg width={tamano} height={tamano} style={{ position: "absolute" }}>
        <G rotation={-90} origin={`${tamano / 2}, ${tamano / 2}`}>
          <Circle cx={tamano / 2} cy={tamano / 2} r={r} fill="none" stroke={color.riel} strokeWidth={grosor} strokeDasharray={p === null ? `2 ${largo / 36 - 2}` : undefined} />
          {p !== null && <CirculoVivo cx={tamano / 2} cy={tamano / 2} r={r} fill="none" stroke={color.acento} strokeWidth={grosor} strokeLinecap="round" strokeDasharray={`${largo} ${largo}`} strokeDashoffset={v.interpolate({ inputRange: [0, 1], outputRange: [largo, 0], extrapolate: "clamp" })} />}
        </G>
        {/* Doce marcas finas por dentro, como la carátula de un reloj. */}
        {tamano >= 96 &&
          marcas.map((g) => <Line key={g} x1={tamano / 2} y1={grosor + 5} x2={tamano / 2} y2={grosor + (g % 90 === 0 ? 10 : 7)} stroke={color.contorno} strokeOpacity={g % 90 === 0 ? 0.6 : 0.3} strokeWidth={1.25} strokeLinecap="round" rotation={g} origin={`${tamano / 2}, ${tamano / 2}`} />)}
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

/** Una figura de órbitas que sale del nombre: la misma meta siempre tiene la misma. Es adorno, no información. */
export function Glifo({ semilla, tamano = 44 }: { semilla: string; tamano?: number }) {
  const h = semillaDe(semilla);
  const puntos = [color.calido, color.apoyo, color.acentoMedio];
  const c = tamano / 2;
  const orbitas = [0, 1, 2].map((i) => ({ giro: ((h >> (i * 5)) % 180) + i * 23, rx: c * (0.9 - i * 0.2), ry: c * (0.34 + ((h >> (i * 3 + 9)) % 30) / 100) }));
  return (
    <View {...oculto} style={[sinToques, { width: tamano, height: tamano, borderRadius: c, backgroundColor: color.acentoSuave }]}>
      <Svg width={tamano} height={tamano}>
        {orbitas.map((o, i) => (
          <G key={i} rotation={o.giro} origin={`${c}, ${c}`}>
            <Ellipse cx={c} cy={c} rx={o.rx * 0.86} ry={o.ry * 0.86} fill="none" stroke={color.acento} strokeWidth={1.3} strokeOpacity={1 - i * 0.28} />
            {i === h % 3 && <Circle cx={c + o.rx * 0.86} cy={c} r={tamano * 0.065} fill={puntos[(h >> 4) % puntos.length]} />}
          </G>
        ))}
        <Circle cx={c} cy={c} r={tamano * 0.075} fill={color.acento} />
      </Svg>
    </View>
  );
}

/** El emblema de AXIOM: un centro firme, su órbita y un punto que la recorre. */
export function Emblema({ tamano = 26 }: { tamano?: number }) {
  const c = tamano / 2;
  const r = c - 2.2;
  return (
    <View {...oculto} style={[sinToques, { width: tamano, height: tamano }]}>
      <Svg width={tamano} height={tamano}>
        <Circle cx={c} cy={c} r={r} fill="none" stroke={color.tinta} strokeWidth={1.8} />
        <Circle cx={c} cy={c} r={tamano * 0.17} fill={color.acento} />
        <Circle cx={c + r * 0.707} cy={c - r * 0.707} r={tamano * 0.13} fill={color.calido} stroke={color.fondo} strokeWidth={1.6} />
      </Svg>
    </View>
  );
}

/** Un velo al pie: lo que pasa por debajo de la barra flotante se desvanece en vez de amontonarse con ella. */
export function Velo({ alto = 140 }: { alto?: number }) {
  const id = clave("velo", useId());
  return (
    <View style={[sinToques, { position: "absolute", left: 0, right: 0, bottom: 0, height: alto }]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color.fondo} stopOpacity={0} />
            <Stop offset="0.6" stopColor={color.fondo} stopOpacity={0.92} />
            <Stop offset="1" stopColor={color.fondo} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${id})`} />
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
    const anim = Animated.timing(v, { toValue: 1, duration: 280, delay: Math.min(i, 8) * 45, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVO });
    anim.start();
    return () => anim.stop();
  }, [v, i, mueve]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>{children}</Animated.View>;
}

/** Un botón que se hunde un poco al tocarlo y regresa con resorte. */
export function Toque({ children, style, estiloExterior, ...resto }: PressableProps & { children: ReactNode; style?: StyleProp<ViewStyle>; estiloExterior?: StyleProp<ViewStyle> }) {
  const mueve = useMovimiento();
  const v = useRef(new Animated.Value(1)).current;
  const a = (n: number) => mueve && Animated.spring(v, { toValue: n, speed: 40, bounciness: 6, useNativeDriver: NATIVO }).start();
  return (
    <Animated.View style={[estiloExterior, { transform: [{ scale: v }] }]}>
      <Pressable {...resto} onPressIn={(e) => { a(0.96); resto.onPressIn?.(e); }} onPressOut={(e) => { a(1); resto.onPressOut?.(e); }} style={style}>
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
      v.setValue(0.6);
      Animated.spring(v, { toValue: 1, speed: 14, bounciness: 12, useNativeDriver: NATIVO }).start();
    }
    previa.current = senal;
  }, [senal, v, mueve]);
  return <Animated.View style={{ transform: [{ scale: v }] }}>{children}</Animated.View>;
}
