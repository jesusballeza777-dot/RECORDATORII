// Las piezas que se dibujan y se mueven: el agave, el micrófono, el anillo de una meta, las entradas y los toques.
// Solo dibujan; no deciden nada. Reglas del movimiento (plan 1.0, fase 1):
// - Nada dura más de 300 ms y nada bloquea un toque. Nada gira ni flota para siempre.
// - Con «reducir movimiento» activado en el teléfono, no hay animación.
// - Lo único que late es el micrófono mientras escucha (ahí el movimiento es información) y, desde la 0.9.0, el compañero
//   mientras está despierto: respira apenas un cuadrito. Los dos usan el mismo ciclo y los dos se detienen con «reducir movimiento».
import React, { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";
import { bordeDelAgave, lienzoDelAgave, pencasDelAgave, repartoDePencas, type EstadoDePenca } from "../nucleo/agave";
import { useTema } from "./tema";

const NATIVO = Platform.OS !== "web";
const sinToques = { pointerEvents: "none" } as const;
const oculto = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const;
/** El tope de cualquier animación de la app. */
export const MS = 300;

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

// --- Agave ---

/**
 * El agave de Hoy: una penca por cada cosa que toca hoy. Se llenan de izquierda a derecha; la que sigue va en cempasúchil
 * y las que faltan, atenuadas. La cuenta y la geometría vienen de nucleo/agave.ts (puras y probadas).
 * La cifra SIEMPRE va escrita al lado: el dibujo acompaña, no sustituye. `nombre` es lo que oye el lector de pantalla.
 * `sobre` es el color de la superficie donde se dibuja: el borde entre pencas lleva ese color.
 */
export function Agave({ total, hechas, tamano, hayLaQueSigue, nombre, sobre }: { total: number; hechas: number; tamano: number; hayLaQueSigue: boolean; nombre: string; sobre?: string }) {
  const { color } = useTema();
  const fondo = sobre ?? color.hondo;
  const lienzo = useMemo(() => lienzoDelAgave(tamano), [tamano]);
  const pencas = useMemo(() => pencasDelAgave(total, hechas, tamano, hayLaQueSigue), [total, hechas, tamano, hayLaQueSigue]);
  const relleno: Record<EstadoDePenca, string> = { cumplida: color.pencaCumplida, sigue: color.calido, falta: color.pencaFalta, tenue: color.pencaFalta };
  // La penca se pinta al cumplir: la que acaba de llenarse conserva un instante su color anterior (cempasúchil), que se
  // desvanece en 300 ms y deja ver el de «cumplida». Nunca bloquea un toque y no ocurre con «reducir movimiento».
  const mueve = useMovimiento();
  const llenas = repartoDePencas(total, hechas).llenas;
  const antes = useRef(llenas);
  const [pintando, ponerPintando] = useState<number | null>(null);
  const velo = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const previas = antes.current;
    antes.current = llenas;
    if (!mueve || llenas !== previas + 1) return;
    ponerPintando(previas);
    velo.setValue(1);
    const anim = Animated.timing(velo, { toValue: 0, duration: MS, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVO });
    anim.start(({ finished }) => finished && ponerPintando(null));
    return () => anim.stop();
  }, [llenas, mueve, velo]);
  const recien = pintando === null ? undefined : pencas.find((p) => p.i === pintando);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={nombre} testID="agave" style={[sinToques, { width: lienzo.ancho, height: lienzo.alto }]}>
      <Svg width={lienzo.ancho} height={lienzo.alto}>
        {pencas.map((p) => (
          <G key={p.i} transform={`translate(${lienzo.cx + p.x} ${lienzo.cy + p.y}) rotate(${p.angulo})`}>
            <Path d={p.trazo} fill={relleno[p.estado]} stroke={fondo} strokeWidth={bordeDelAgave(tamano)} strokeLinejoin="round" />
          </G>
        ))}
      </Svg>
      {recien && (
        <Animated.View style={{ position: "absolute", left: 0, top: 0, opacity: velo }}>
          <Svg width={lienzo.ancho} height={lienzo.alto}>
            <G transform={`translate(${lienzo.cx + recien.x} ${lienzo.cy + recien.y}) rotate(${recien.angulo})`}>
              <Path d={recien.trazo} fill={color.calido} stroke={fondo} strokeWidth={bordeDelAgave(tamano)} strokeLinejoin="round" />
            </G>
          </Svg>
        </Animated.View>
      )}
    </View>
  );
}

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
            <Path d={p.trazo} fill={p.angulo === 0 || (n % 2 === 0 && p.i === n / 2) ? color.acento : color.acentoMedio} stroke={color.acentoSuave} strokeWidth={1} strokeLinejoin="round" />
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
      {escucha && <Animated.View style={{ position: "absolute", width: tamano, height: tamano, borderRadius: r, backgroundColor: color.acentoMedio, opacity: mueve ? late.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.5] }) : 0.35, transform: [{ scale: mueve ? late.interpolate({ inputRange: [0, 1], outputRange: [1, 1.16] }) : 1.12 }] }} />}
      <View style={{ position: "absolute", width: tamano, height: tamano, borderRadius: r, backgroundColor: escucha ? color.acento : color.hondo, borderWidth: color.oscura ? 1 : 0, borderColor: color.acentoBorde }} />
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
    const anim = Animated.timing(v, { toValue: 1, duration: 220, delay: espera, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVO });
    anim.start();
    return () => anim.stop();
  }, [v, i, mueve]);
  return (
    <Animated.View testID="entrada" style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** Un botón que se hunde un poco al tocarlo y regresa enseguida. */
export function Toque({ children, style, estiloExterior, ...resto }: PressableProps & { children: ReactNode; style?: StyleProp<ViewStyle>; estiloExterior?: StyleProp<ViewStyle> }) {
  const mueve = useMovimiento();
  const v = useRef(new Animated.Value(1)).current;
  const a = (n: number) => mueve && Animated.timing(v, { toValue: n, duration: 90, easing: Easing.out(Easing.quad), useNativeDriver: NATIVO }).start();
  return (
    <Animated.View style={[estiloExterior, { transform: [{ scale: v }] }]}>
      <Pressable {...resto} onPressIn={(e) => { a(0.97); resto.onPressIn?.(e); }} onPressOut={(e) => { a(1); resto.onPressOut?.(e); }} style={style}>
        {children}
      </Pressable>
    </Animated.View>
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
