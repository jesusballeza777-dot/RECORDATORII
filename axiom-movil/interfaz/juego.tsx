// Los juegos del compañero (0.17.0): los tableros de «A brincar», «Lluvia de fruta» y «Pares». Solo dibujan y llevan
// el dedo al juego: qué pasa en cada paso lo deciden nucleo/carrera.ts, nucleo/cosecha.ts y nucleo/pares.ts.
// Nada de lo que pasa aquí se guarda: al terminar se avisa con `alTerminar` y la pantalla lo apunta por la puerta de
// escritura (pantallas/Juegos.tsx).
// Reglas del movimiento de estos tableros (una prueba las revisa):
// - Un juego se mueve solo mientras se juega: el único motor es `useBucle`, que se apaga al pausar, al terminar, al
//   salir de la pantalla y cuando la app se va al fondo. Es el único lugar de Nemi que usa requestAnimationFrame.
// - Aquí no hay Animated.timing ni ciclos: cada cuadro se acomoda a mano con lo que dice el juego.
// - Con «reducir movimiento» el juego sigue (la persona eligió jugar), pero sin polvo, destellos, sacudidas ni estirones.
// - Sin reloj del teléfono ni azar propio: el tiempo lo da el motor y el azar, la semilla de la partida.
import React, { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, AppState, PixelRatio, Platform, Pressable, Text, useWindowDimensions, View, type GestureResponderEvent } from "react-native";
import { COSAS_DE_JUEGO, FRANJAS } from "../nucleo/arteDeJuego";
import { EL, MEDIDAS, PASO, PISTA, cuerpoDe, metrosDe, nuevaCarrera, pasoDeCarrera, puntosDeCarrera, robotDeCarrera, type Carrera, type Suceso, type TipoDeCosa } from "../nucleo/carrera";
import type { EtapaDelCompanero } from "../nucleo/companero";
import { ESPECIES } from "../nucleo/criaturas";
import { estaturaDe } from "../nucleo/juegos";
import { HUERTO, LADO_DE_FRUTA, RECOLECTOR, multiplicadorDe, nuevaCosecha, pasoDeCosecha, quedaDe, xDelDedo, type Cosecha, type SucesoDeCosecha, type TipoDeFruta } from "../nucleo/cosecha";
import { astroDe, capasDelFondo, cosa, tenir, type Momento } from "../nucleo/escena";
import { FONDOS } from "../nucleo/escenas";
import { LADO_DE_CARTA, PAREJAS, esconder, nuevosPares, puntosDePares, voltear, type Pares } from "../nucleo/pares";
import { NOMBRE_DE_PREMIO } from "../nucleo/premios";
import { tramosDe } from "../nucleo/pixeles";
import { Criatura, Pintura, Premio } from "./criatura";
import { ANCHO_MAXIMO, F, MARGEN, radio, useTema } from "./tema";

const sinToques = { pointerEvents: "none" } as const;
const oculto = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" } as const;
const MOMENTOS: readonly Momento[] = ["manana", "tarde", "atardecer", "noche"];
/** Cuánto cielo hay entre una nube y la siguiente en «A brincar». */
const HUECO_DE_NUBES = 72;
/** Fuera de la vista: ahí esperan los dibujos que no se usan. */
const FUERA = -4000;

/** Quién juega: el compañero tal como se ve hoy. */
export interface Jugador {
  nombre: string;
  especie: string;
  etapa: EtapaDelCompanero;
  prendas?: readonly string[];
  corona?: boolean;
}

/** Qué parte de su cuadro ocupa el dibujo de quien juega (una cría, la mitad de abajo). */
function estaturaDelJugador(j: Jugador): number {
  const especie = ESPECIES.find((e) => e.clave === j.especie);
  return especie ? estaturaDe(especie.formas[j.etapa]) : 1;
}

/** Cuántos puntos mide un cuadrito para que un tablero de `ancho` cuadritos llene la columna. */
function usePx(ancho: number): number {
  const ventana = useWindowDimensions();
  const columna = Math.min(ventana.width, ANCHO_MAXIMO) - 2 * MARGEN;
  const finura = Math.max(2, PixelRatio.get());
  return Math.max(1, Math.floor((columna / ancho) * finura) / finura);
}

/**
 * El motor de un juego: mientras `activo`, llama a `cuadro` en cada pintada con cuántos pasos fijos tocan y cuánto
 * tiempo sobró del último (menos de un paso). Las reglas avanzan a pasos iguales; el dibujo usa ese sobrante para
 * adelantarse un pelito y que todo corra parejo en pantallas de 60, 90 o 120 cuadros. Se apaga solo al desmontar y
 * cuando la app se va al fondo (ahí avisa con `alIrse`, para poner pausa).
 */
export function useBucle(activo: boolean, cuadro: (pasos: number, sobra: number) => void, alIrse?: () => void): void {
  const fn = useRef(cuadro);
  fn.current = cuadro;
  const irse = useRef(alIrse);
  irse.current = alIrse;
  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    let id = 0;
    let antes: number | null = null;
    let resto = 0;
    const tic = (t: number) => {
      if (!vivo) return;
      if (antes !== null) {
        // Si la pantalla se atoró un momento, no se adelanta de golpe: a lo más una décima de segundo.
        resto += Math.min(0.1, Math.max(0, (t - antes) / 1000));
        const pasos = Math.floor(resto / PASO);
        resto -= pasos * PASO;
        fn.current(pasos, resto);
      }
      antes = t;
      id = requestAnimationFrame(tic);
    };
    id = requestAnimationFrame(tic);
    const oye = AppState.addEventListener("change", (estado) => {
      if (estado !== "active") irse.current?.();
    });
    return () => {
      vivo = false;
      cancelAnimationFrame(id);
      oye.remove();
    };
  }, [activo]);
}

/** En la vista previa y en una computadora: las teclas también juegan. */
function useTeclas(activo: boolean, alTocar: (tecla: string) => void): void {
  const fn = useRef(alTocar);
  fn.current = alTocar;
  useEffect(() => {
    if (!activo || Platform.OS !== "web") return;
    const mundo = globalThis as unknown as { addEventListener?: (t: string, f: (e: { key: string; preventDefault(): void }) => void) => void; removeEventListener?: (t: string, f: (e: { key: string; preventDefault(): void }) => void) => void };
    const oye = (e: { key: string; preventDefault(): void }) => {
      if ([" ", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        fn.current(e.key);
      }
    };
    mundo.addEventListener?.("keydown", oye);
    return () => mundo.removeEventListener?.("keydown", oye);
  }, [activo]);
}

// ───────────────────────── Piezas que se mueven a mano ─────────────────────────

interface Sitio {
  x: Animated.Value;
  y: Animated.Value;
  ux: number;
  uy: number;
}
const nuevoSitio = (): Sitio => ({ x: new Animated.Value(FUERA), y: new Animated.Value(0), ux: FUERA, uy: 0 });
function mover(s: Sitio, x: number, y: number): void {
  if (x !== s.ux) {
    s.ux = x;
    s.x.setValue(x);
  }
  if (y !== s.uy) {
    s.uy = y;
    s.y.setValue(y);
  }
}
interface Valor {
  v: Animated.Value;
  u: number;
}
const nuevoValor = (inicial: number): Valor => ({ v: new Animated.Value(inicial), u: inicial });
function poner(a: Valor, n: number): void {
  if (n !== a.u) {
    a.u = n;
    a.v.setValue(n);
  }
}

/** Las cosas que brillan con luz propia: de noche no se oscurecen. */
const BRILLAN = new Set(["estrella", "dorada", "corazon", "burbuja", "escudo"]);

/** Un dibujo de los juegos, a la luz de esa hora. Mide en el tablero la mitad de sus cuadritos. */
function Cosita({ nombre, momento, px }: { nombre: string; momento: Momento; px: number }) {
  const d = COSAS_DE_JUEGO[nombre]!;
  const tramos = useMemo(() => tramosDe(d.filas, BRILLAN.has(nombre) || momento === "tarde" ? d.colores : Object.fromEntries(Object.entries(d.colores).map(([k, v]) => [k, tenir(v, momento)]))), [d, nombre, momento]);
  return <Pintura tramos={tramos} ancho={d.filas[0]!.length} alto={d.filas.length} px={px / 2} />;
}

/** Una franja del fondo, dos veces seguidas, para que al correr nunca se le vea el final. */
function Franja({ cual, momento, px }: { cual: keyof typeof FRANJAS; momento: Momento; px: number }) {
  const d = FRANJAS[cual];
  const tramos = useMemo(() => {
    const colores = momento === "tarde" ? d.colores : Object.fromEntries(Object.entries(d.colores).map(([k, v]) => [k, tenir(v, momento)]));
    return tramosDe(d.filas.map((f) => f + f), colores);
  }, [d, momento]);
  return <Pintura tramos={tramos} ancho={d.filas[0]!.length * 2} alto={d.filas.length} px={px} />;
}

interface Mota {
  s: Sitio;
  o: Valor;
  x: number;
  y: number;
  vx: number;
  vy: number;
  vida: number;
  dura: number;
}
type GrupoDeMotas = "luz" | "polvo" | "golpe";
const MOTAS: Readonly<Record<GrupoDeMotas, { desde: number; cuantas: number }>> = { luz: { desde: 0, cuantas: 10 }, polvo: { desde: 10, cuantas: 6 }, golpe: { desde: 16, cuantas: 8 } };
const TOTAL_DE_MOTAS = 24;

/** Destellos, polvo y astillas: cuadritos que salen disparados y se apagan. Sin azar: el reparto sale de una cuenta. */
function useMotas(px: number) {
  const motas = useRef<Mota[]>(Array.from({ length: TOTAL_DE_MOTAS }, () => ({ s: nuevoSitio(), o: nuevoValor(0), x: 0, y: 0, vx: 0, vy: 0, vida: 0, dura: 1 }))).current;
  const turno = useRef({ luz: 0, polvo: 0, golpe: 0, cuenta: 0 }).current;
  const soltar = useCallback(
    (grupo: GrupoDeMotas, cuantas: number, x: number, y: number, fuerza: number) => {
      const g = MOTAS[grupo];
      for (let i = 0; i < cuantas; i++) {
        const m = motas[g.desde + (turno[grupo]++ % g.cuantas)]!;
        const giro = ((turno.cuenta++ * 137.5) % 360) * (Math.PI / 180);
        const empuje = fuerza * (0.55 + ((turno.cuenta * 31) % 50) / 100);
        m.x = x;
        m.y = y;
        m.vx = Math.cos(giro) * empuje;
        m.vy = Math.sin(giro) * empuje - fuerza * 0.5;
        m.dura = grupo === "polvo" ? 0.32 : 0.5;
        m.vida = m.dura;
      }
    },
    [motas, turno],
  );
  const avanzar = useCallback(
    (dt: number) => {
      for (const m of motas) {
        if (m.vida <= 0) continue;
        m.vida -= dt;
        if (m.vida <= 0) {
          mover(m.s, FUERA, 0);
          poner(m.o, 0);
          continue;
        }
        m.vy += 260 * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        mover(m.s, m.x * px, m.y * px);
        poner(m.o, Math.ceil((m.vida / m.dura) * 4) / 4);
      }
    },
    [motas, px],
  );
  const limpiar = useCallback(() => {
    for (const m of motas) {
      m.vida = 0;
      mover(m.s, FUERA, 0);
      poner(m.o, 0);
    }
  }, [motas]);
  return { motas, soltar, avanzar, limpiar };
}

function Motas({ motas, px, tintas }: { motas: readonly Mota[]; px: number; tintas: Readonly<Record<GrupoDeMotas, readonly string[]>> }) {
  return (
    <>
      {motas.map((m, i) => {
        const grupo: GrupoDeMotas = i < MOTAS.polvo.desde ? "luz" : i < MOTAS.golpe.desde ? "polvo" : "golpe";
        const lista = tintas[grupo];
        const lado = (grupo === "polvo" ? 2 : 1.5 + (i % 2)) * px;
        return <Animated.View key={i} testID="mota" {...oculto} style={{ position: "absolute", left: 0, top: 0, width: lado, height: lado, backgroundColor: lista[i % lista.length], opacity: m.o.v, transform: [{ translateX: m.s.x }, { translateY: m.s.y }] }} />;
      })}
    </>
  );
}

interface Letrero {
  s: Sitio;
  o: Valor;
  y: number;
  vida: number;
}

interface VozDeLetreros {
  pon: (cual: number, texto: string) => void;
}

/**
 * Letreros que suben y se apagan: «+5», «¡Por poquito!», «×2». Tres a la vez. El texto vive en su propia pieza
 * (`Letreros`): cambiarlo no vuelve a pintar el tablero, que tiene decenas de dibujos.
 */
function useLetreros(px: number) {
  const letreros = useRef<Letrero[]>(Array.from({ length: 3 }, () => ({ s: nuevoSitio(), o: nuevoValor(0), y: 0, vida: 0 }))).current;
  const voz = useRef<VozDeLetreros>(null);
  const turno = useRef(0);
  const decir = useCallback(
    (texto: string, x: number, y: number) => {
      const i = turno.current++ % letreros.length;
      const l = letreros[i]!;
      l.y = y;
      l.vida = 0.8;
      mover(l.s, x * px, y * px);
      poner(l.o, 1);
      voz.current?.pon(i, texto);
    },
    [letreros, px],
  );
  const avanzar = useCallback(
    (dt: number) => {
      for (const l of letreros) {
        if (l.vida <= 0) continue;
        l.vida -= dt;
        l.y -= 22 * dt;
        if (l.vida <= 0) {
          mover(l.s, FUERA, 0);
          poner(l.o, 0);
        } else {
          mover(l.s, l.s.ux, l.y * px);
          poner(l.o, l.vida > 0.3 ? 1 : Math.round((l.vida / 0.3) * 10) / 10);
        }
      }
    },
    [letreros, px],
  );
  const limpiar = useCallback(() => {
    for (const l of letreros) {
      l.vida = 0;
      mover(l.s, FUERA, 0);
      poner(l.o, 0);
    }
  }, [letreros]);
  return { letreros, voz, decir, avanzar, limpiar };
}

const Letreros = forwardRef<VozDeLetreros, { letreros: readonly Letrero[] }>(function Letreros({ letreros }, ref) {
  const { color } = useTema();
  const [textos, ponerTextos] = useState<readonly string[]>(["", "", ""]);
  useImperativeHandle(ref, () => ({ pon: (cual, texto) => ponerTextos((t) => t.map((v, k) => (k === cual ? texto : v))) }), []);
  return (
    <>
      {letreros.map((l, i) => (
        <Animated.View key={i} {...oculto} {...sinToques} style={{ position: "absolute", left: -60, top: 0, width: 120, alignItems: "center", opacity: l.o.v, transform: [{ translateX: l.s.x }, { translateY: l.s.y }] }}>
          <Text style={{ color: color.tinta, backgroundColor: color.panel, fontFamily: F.negrita, fontSize: 14.5, lineHeight: 20, paddingHorizontal: 8, borderRadius: 10, overflow: "hidden" }}>{textos[i]}</Text>
        </Animated.View>
      ))}
    </>
  );
});

/** El cielo del patio a esa hora: tres franjas, con su sol o su luna. */
function Cielo({ momento, px, ancho, alto }: { momento: Momento; px: number; ancho: number; alto: number }) {
  const n = MOMENTOS.indexOf(momento);
  const propios = FONDOS.patio.propios;
  const astro = astroDe(momento);
  const sol = useMemo(() => cosa(astro.cual, momento), [astro.cual, momento]);
  return (
    <View {...oculto} style={{ position: "absolute", left: 0, top: 0, width: ancho * px, height: alto * px, backgroundColor: propios.c![n] }}>
      <View style={{ height: alto * 0.3 * px, backgroundColor: propios.a![n] }} />
      <View style={{ height: alto * 0.22 * px, backgroundColor: propios.b![n] }} />
      <View style={{ position: "absolute", left: (astro.x + 30) * px, top: (astro.y + 6) * px }}>
        <Pintura tramos={sol.tramos} ancho={sol.ancho} alto={sol.alto} px={px} />
      </View>
    </View>
  );
}

/** Lo de arriba del tablero: lo que lleva y un botón de pausa. Se actualiza solo cuando algo cambia. */
interface Marcador {
  pon(lineas: { grande: string; chico: string; vidas?: number; aviso?: string }): void;
}
// En piezas: los puntos cambian varias veces por segundo y solo se vuelve a pintar su número, no los corazones.
const PuntosDelMarcador = memo(function PuntosDelMarcador({ t }: { t: string }) {
  const { color } = useTema();
  return (
    <View style={{ backgroundColor: color.panel, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text testID="juego-puntos" style={{ color: color.tinta, fontFamily: F.titulo, fontSize: 22, lineHeight: 26 }}>{t}</Text>
    </View>
  );
});
const VidasDelMarcador = memo(function VidasDelMarcador({ n }: { n: number }) {
  return (
    <View testID="juego-vidas" accessible accessibilityLabel={n === 1 ? "1 corazón" : `${n} corazones`} style={{ flexDirection: "row", gap: 2 }}>
      {Array.from({ length: n }, (_, i) => (
        <Premio key={i} premio="corazon" lado={24} />
      ))}
    </View>
  );
});
const ChicoDelMarcador = memo(function ChicoDelMarcador({ t }: { t: string }) {
  const { color, s } = useTema();
  return (
    <Text testID="juego-chico" numberOfLines={1} style={[s.marca, { backgroundColor: color.panel, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, overflow: "hidden", flexShrink: 1 }]}>
      {t}
    </Text>
  );
});

const MarcadorDeJuego = forwardRef<Marcador, { alPausar: () => void; jugando: boolean }>(function MarcadorDeJuego({ alPausar, jugando }, ref) {
  const { color } = useTema();
  const [l, ponerL] = useState<{ grande: string; chico: string; vidas?: number; aviso?: string }>({ grande: "0", chico: "" });
  useImperativeHandle(ref, () => ({ pon: ponerL }), []);
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 8, right: 8, top: 8, flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
      <View {...sinToques} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
        <PuntosDelMarcador t={l.grande} />
        {l.vidas !== undefined && <VidasDelMarcador n={l.vidas} />}
        {!!l.chico && <ChicoDelMarcador t={l.chico} />}
      </View>
      {jugando && (
        <Pressable testID="juego-pausa" accessibilityRole="button" accessibilityLabel="Pausa" hitSlop={8} onPress={alPausar} style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, backgroundColor: color.panel, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 5, opacity: pressed ? 0.7 : 1 })}>
          <View style={{ width: 5, height: 16, borderRadius: 2, backgroundColor: color.tinta }} />
          <View style={{ width: 5, height: 16, borderRadius: 2, backgroundColor: color.tinta }} />
        </Pressable>
      )}
    </View>
  );
});

/** Cuánto dura la cuenta al volver de una pausa: «3, 2, 1» y todo se mueve otra vez. */
const CUENTA = 1.5;
interface Cuenta {
  pon(n: number): void;
}
const CuentaAtras = forwardRef<Cuenta>(function CuentaAtras(_, ref) {
  const { color } = useTema();
  const [n, ponerN] = useState(0);
  useImperativeHandle(ref, () => ({ pon: ponerN }), []);
  if (n <= 0) return null;
  return (
    <View testID="juego-cuenta" {...sinToques} accessible accessibilityLiveRegion="polite" accessibilityLabel={`Sigue en ${n}`} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
      <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: color.panel, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: color.tinta, fontFamily: F.titulo, fontSize: 40, lineHeight: 46 }}>{n}</Text>
      </View>
    </View>
  );
});

/**
 * Al volver de una pausa nada arranca de golpe: el motor espera la cuenta. `enCurso` dice si la partida ya iba
 * andando (una que apenas empieza no espera). `espera(dt)` se llama en cada cuadro y dice si todavía no se juega.
 */
function useCuenta(jugando: boolean, enCurso: () => boolean): { voz: React.RefObject<Cuenta | null>; espera: (dt: number) => boolean } {
  const falta = useRef(0);
  const dicho = useRef(0);
  const voz = useRef<Cuenta>(null);
  const decir = useCallback(() => {
    const n = Math.ceil(falta.current / (CUENTA / 3));
    if (n !== dicho.current) {
      dicho.current = n;
      voz.current?.pon(n);
    }
  }, []);
  useEffect(() => {
    falta.current = jugando && enCurso() ? CUENTA : 0;
    decir();
    // Solo cuando se prende o se apaga el juego.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jugando]);
  const espera = useCallback(
    (dt: number): boolean => {
      if (falta.current <= 0) return false;
      falta.current = Math.max(0, falta.current - dt);
      decir();
      return true;
    },
    [decir],
  );
  return { voz, espera };
}

// ───────────────────────── A brincar ─────────────────────────

/**
 * El botón grande de brincar. Responde en cuanto el dedo toca (no al soltarlo ni después de una espera): en un juego
 * de brincar, esas centésimas se sienten. Por eso no es un botón común, sino una pieza que atiende el toque directo.
 */
function BotonDeBrincar({ alTocar }: { alTocar: () => void }) {
  const { color, s } = useTema();
  const [hundido, hundir] = useState(false);
  return (
    <View
      testID="brincar"
      accessible
      accessibilityRole="button"
      accessibilityLabel="Brincar"
      accessibilityActions={[{ name: "activate" }]}
      onAccessibilityAction={alTocar}
      onStartShouldSetResponder={() => true}
      // Devolver true le quita el toque a la página (que no se deslice a media partida).
      onResponderGrant={() => true}
      // Cada dedo que llega brinca, también el segundo si el primero sigue apoyado (o si está apoyado en el dibujo).
      onResponderStart={() => {
        alTocar();
        hundir(true);
      }}
      onResponderRelease={() => hundir(false)}
      onResponderTerminate={() => hundir(false)}
      onResponderTerminationRequest={() => false}
      style={{ minHeight: 132, borderRadius: radio.heroe, borderWidth: 2, borderColor: color.acentoBorde, backgroundColor: hundido ? color.acentoBorde : color.acentoSuave, alignItems: "center", justifyContent: "center", gap: 4 }}
    >
      <Text {...sinToques} style={{ color: color.acento, fontFamily: F.titulo, fontSize: 26, lineHeight: 32 }}>Brincar</Text>
      <Text {...sinToques} style={[s.txt, { color: color.acento }]}>Toca aquí o en el dibujo</Text>
    </View>
  );
}

export interface FinDeCarrera {
  puntos: number;
  metros: number;
  estrellas: number;
  cerquitas: number;
}

/**
 * Cuántos dibujos de cada cosa esperan listos. Son más de los que las reglas llegan a poner a la vez (la simulación
 * S66 lo mide: si una pista pusiera más, la cosa chocaría sin verse).
 */
const FONDO_DE_COSAS: readonly [TipoDeCosa, number][] = [["maceta", 3], ["cubeta", 3], ["tronco", 3], ["nopal", 3], ["pajaro", 3], ["estrella", 16], ["corazon", 2], ["iman", 2], ["burbuja", 2]];

/**
 * El tablero de «A brincar». `partida` cambia para empezar otra; `jugando` prende y apaga el motor. Debajo del dibujo va
 * el botón grande de brincar (o `children`: las instrucciones, la pausa o el resultado).
 */
export function TableroDeCarrera({ jugador, momento, semilla, vidas, marca, partida, jugando, mueve, primera = false, alTerminar, alPausar, children }: { jugador: Jugador; momento: Momento; semilla: number; vidas: number; marca: number; partida: number; jugando: boolean; mueve: boolean; /** Nunca ha jugado: se le avisa cuándo tocar la primera vez. */ primera?: boolean; alTerminar: (f: FinDeCarrera) => void; alPausar: () => void; children?: ReactNode }) {
  const { color, s } = useTema();
  const px = usePx(PISTA.ancho);
  // Las crías son bajitas: chocan con su cuerpo de verdad, no con el cuadro entero.
  const estatura = EL.lado * estaturaDelJugador(jugador);
  const cuerpo = cuerpoDe(estatura);
  /** El golpe se nota: todo se detiene un instante (sin sonido ni vibración). */
  const congela = useRef(0);
  /** En su primera partida: ya se le dijo cuándo tocar (o ya brincó por su cuenta). */
  const ensenado = useRef(false);
  const juego = useRef<Carrera>(nuevaCarrera(semilla, vidas, marca, cuerpo));
  const toques = useRef(0);
  const marcador = useRef<Marcador>(null);
  const avisado = useRef(false);
  const [escudo, ponerEscudo] = useState(false);

  const sitios = useMemo(() => FONDO_DE_COSAS.map(([tipo, n]) => ({ tipo, lista: Array.from({ length: n }, nuevoSitio) })), []);
  const el = useRef({ y: nuevoValor(0), sx: nuevoValor(1), sy: nuevoValor(1), o: nuevoValor(1), aplasta: 0 }).current;
  const capas = useRef({ lomas: nuevoValor(0), cerca: nuevoValor(0), suelo: nuevoValor(0), nube: nuevoValor(0), mundo: nuevoValor(0), temblor: nuevoValor(0), aleteo: nuevoValor(0), tiembla: 0 }).current;
  const { motas, soltar, avanzar: avanzarMotas, limpiar: limpiarMotas } = useMotas(px);
  const { letreros, voz, decir, avanzar: avanzarLetreros, limpiar: limpiarLetreros } = useLetreros(px);
  const visto = useRef({ grande: "", chico: "", vidas: -1, t: -1 });
  const { voz: cuenta, espera } = useCuenta(jugando, () => juego.current.t > 0 && !juego.current.fin);
  /** En una pantalla angosta el letrero chico solo dice los metros: completo no cabe junto a la pausa. */
  const angosto = PISTA.ancho * px < 300;
  const nube = useMemo(() => cosa("nube", momento), [momento]);
  /** Las nubes van de dos en dos (una alta y una baja): cada cuánto se repite el par. */
  const parDeNubes = 2 * (nube.ancho + HUECO_DE_NUBES);

  const pintar = useCallback(
    (e: Carrera, sobra = 0) => {
      // El dibujo se adelanta lo que sobró del último paso: así el camino avanza lo mismo en cada cuadro.
      const avance = e.avance + e.v * sobra;
      poner(capas.lomas, -((avance * 0.12) % 160) * px);
      poner(capas.cerca, -((avance * 0.45) % 160) * px);
      poner(capas.suelo, -(avance % 160) * px);
      poner(capas.nube, -((avance * 0.04) % parDeNubes) * px);
      // Todas las cosas van dentro de una sola capa que se recorre con el camino: así, en cada cuadro se mueve la
      // capa y no cada cosa (una maceta se acomoda una vez, al salir; solo los pájaros y lo que jala el imán se mueven
      // por su cuenta). Su lugar en el camino se redondea al cuarto de punto, para que las cuentas con decimales no
      // las hagan «moverse» cuando no se movieron.
      poner(capas.mundo, -avance * px);
      const cuenta: Partial<Record<TipoDeCosa, number>> = {};
      let hayPajaro = false;
      for (const c of e.cosas) {
        if (!c.viva) continue;
        if (c.tipo === "pajaro") hayPajaro = true;
        const grupo = sitios.find((g) => g.tipo === c.tipo)!;
        const i = cuenta[c.tipo] ?? 0;
        if (i >= grupo.lista.length) continue;
        cuenta[c.tipo] = i + 1;
        mover(grupo.lista[i]!, Math.round((c.x + e.avance) * px * 4) / 4, (PISTA.piso - c.h - MEDIDAS[c.tipo].alto) * px);
      }
      for (const g of sitios) for (let i = cuenta[g.tipo] ?? 0; i < g.lista.length; i++) mover(g.lista[i]!, FUERA, 0);
      // Las alas solo se mueven si hay un pájaro a la vista.
      poner(capas.aleteo, hayPajaro ? Math.floor(e.t / 0.14) % 2 : 0);
      // Él: sube y baja, se estira al subir y se aplasta al caer; al correr da pasitos.
      const enPiso = e.h <= 0;
      const pasito = enPiso && mueve ? Math.abs(Math.sin(avance * 0.12)) * 1.4 : 0;
      poner(el.y, -(Math.max(0, enPiso ? 0 : e.h + e.vh * sobra) + pasito) * px);
      if (mueve) {
        const estira = el.aplasta > 0 ? 0.84 + 0.16 * (1 - el.aplasta / 0.12) : enPiso ? 1 : 1 + Math.max(-0.1, Math.min(0.14, e.vh / 900));
        poner(el.sy, Math.round(estira * 100) / 100);
        poner(el.sx, Math.round((2 - estira) * 100) / 100);
      }
      // Recién golpeado parpadea; con «reducir movimiento» se queda a media tinta, sin parpadear.
      poner(el.o, e.intocable <= 0 ? 1 : !mueve ? 0.5 : Math.floor(e.t / 0.09) % 2 === 0 ? 0.35 : 1);
      // Los números del marcador no se repintan en cada metro: unas siete veces por segundo bastan para leerlos, y
      // el teléfono queda libre para mover el dibujo. Un corazón que cambia y el final se pintan en el acto.
      const v = visto.current;
      if (e.vidas !== v.vidas || e.fin || e.t < v.t || e.t - v.t >= 0.15) {
        const puntos = String(puntosDeCarrera(e));
        const chico = e.iman > 0 ? `Imán ${Math.ceil(e.iman)} s` : angosto ? `${metrosDe(e)} m` : `${metrosDe(e)} m · ${e.estrellas === 1 ? "1 estrella" : `${e.estrellas} estrellas`}`;
        const cambio = puntos !== v.grande || chico !== v.chico || e.vidas !== v.vidas;
        visto.current = { grande: puntos, chico, vidas: e.vidas, t: e.t };
        if (cambio) marcador.current?.pon({ grande: puntos, chico, vidas: e.vidas });
      }
    },
    [angosto, capas, el, mueve, parDeNubes, px, sitios],
  );

  // Si cambia el tamaño del dibujo (al girar el teléfono en pausa), todo se vuelve a acomodar.
  useEffect(() => pintar(juego.current), [pintar]);

  // Una partida nueva: todo vuelve al principio.
  useEffect(() => {
    juego.current = nuevaCarrera(semilla, vidas, marca, cuerpo);
    toques.current = 0;
    avisado.current = false;
    congela.current = 0;
    ensenado.current = false;
    el.aplasta = 0;
    capas.tiembla = 0;
    poner(capas.temblor, 0);
    poner(el.sx, 1);
    poner(el.sy, 1);
    ponerEscudo(false);
    limpiarMotas();
    limpiarLetreros();
    visto.current = { grande: "", chico: "", vidas: -1, t: -1 };
    pintar(juego.current);
    // Solo al empezar otra partida.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partida]);

  const festejar = useCallback(
    (x: Suceso, e: Carrera) => {
      const pies = { x: EL.x + EL.lado / 2, y: PISTA.piso };
      if (x.tipo === "estrella") {
        if (mueve) soltar("luz", 3, x.x, x.y, 46);
      } else if (x.tipo === "poder") {
        if (mueve) soltar("luz", 8, x.x, x.y, 70);
        decir(x.cual === "corazon" ? "+1 corazón" : x.cual === "burbuja" ? "¡Burbuja!" : "¡Imán!", x.x, x.y - 8);
        ponerEscudo(e.escudo);
      } else if (x.tipo === "golpe") {
        if (mueve) {
          soltar("golpe", 8, x.x, x.y, 90);
          capas.tiembla = 0.25;
          congela.current = 0.06;
        }
        ponerEscudo(e.escudo);
      } else if (x.tipo === "aterriza") {
        if (mueve) {
          soltar("polvo", 3, pies.x, pies.y - 1, 34);
          el.aplasta = 0.12;
        }
      } else if (x.tipo === "doble") {
        if (mueve) soltar("polvo", 3, pies.x, pies.y - e.h - 2, 30);
      } else if (x.tipo === "brinco") ensenado.current = true;
      else if (x.tipo === "cerquita") decir("¡Por poquito! +10", pies.x + 10, pies.y - e.h - estatura - 6);
      else if (x.tipo === "marca") decir("¡Marca nueva!", PISTA.ancho / 2, 30);
      else if (x.tipo === "escudo") decir("La burbuja aguantó", pies.x + 10, pies.y - e.h - estatura - 6);
    },
    [capas, decir, el, estatura, mueve, soltar],
  );

  useBucle(
    jugando,
    (pasos, sobra) => {
      const e = juego.current;
      // Al volver de una pausa: «3, 2, 1». Lo que se toque mientras tanto no cuenta.
      if (espera(pasos * PASO)) {
        toques.current = 0;
        return;
      }
      // Un golpe detiene todo un instante (los pedacitos siguen volando): se nota sin sonido ni vibración.
      if (congela.current > 0) {
        congela.current -= pasos * PASO;
        avanzarMotas(pasos * PASO);
        return;
      }
      // La primera vez que juega: se le dice cuándo tocar, justo cuando conviene brincar lo primero que viene.
      if (primera && !ensenado.current && pasos > 0 && robotDeCarrera(e)) {
        ensenado.current = true;
        decir("¡Toca ahora!", EL.x + EL.lado / 2 + 14, PISTA.piso - estatura - 12);
      }
      // Un toque por cuadro, como mucho: si el teléfono se atoró y se juntaron dos, el segundo espera al siguiente
      // cuadro (así dos toques seguidos siguen siendo brinco y segundo brinco, no uno encimado en el otro).
      const toca = pasos > 0 && toques.current > 0;
      if (toca) toques.current -= 1;
      for (let i = 0; i < pasos && !e.fin; i++) pasoDeCarrera(e, toca && i === 0);
      const dt = pasos * PASO;
      for (const x of e.sucesos) festejar(x, e);
      e.sucesos.length = 0;
      if (el.aplasta > 0) el.aplasta = Math.max(0, el.aplasta - dt);
      if (capas.tiembla > 0) {
        capas.tiembla = Math.max(0, capas.tiembla - dt);
        poner(capas.temblor, capas.tiembla > 0 ? (Math.floor(e.t / 0.04) % 2 ? 2 : -2) : 0);
      }
      avanzarMotas(dt);
      avanzarLetreros(dt);
      pintar(e, e.fin || congela.current > 0 ? 0 : sobra);
      if (e.fin && !avisado.current) {
        avisado.current = true;
        // El motor se apaga en este cuadro: nada se queda a medias sobre el resultado (pedacitos, sacudida, parpadeo).
        limpiarMotas();
        limpiarLetreros();
        capas.tiembla = 0;
        poner(capas.temblor, 0);
        poner(el.o, 1);
        poner(el.sx, 1);
        poner(el.sy, 1);
        alTerminar({ puntos: puntosDeCarrera(e), metros: metrosDe(e), estrellas: e.estrellas, cerquitas: e.cerquitas });
      }
    },
    alPausar,
  );

  const brincar = useCallback(() => {
    if (jugando) toques.current = Math.min(2, toques.current + 1);
  }, [jugando]);
  useTeclas(jugando, (tecla) => {
    if (tecla === " " || tecla === "ArrowUp") brincar();
  });

  const tintas = useMemo(
    () => ({ luz: [COSAS_DE_JUEGO.estrella!.colores.A!, COSAS_DE_JUEGO.estrella!.colores.W!, color.calido], polvo: [FRANJAS.suelo.colores.A!, FRANJAS.suelo.colores.z!], golpe: [COSAS_DE_JUEGO.corazon!.colores.A!, color.panel, COSAS_DE_JUEGO.maceta!.colores.A!] }),
    [color],
  );
  const lado = EL.lado * px;
  const ancho = PISTA.ancho * px;
  const alto = PISTA.alto * px;
  const capa = { position: "absolute", left: 0 } as const;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ alignSelf: "center", width: ancho, height: alto, borderRadius: radio.panel, overflow: "hidden", borderWidth: 1, borderColor: color.linea }}>
        {/* El dibujo se describe con una frase; la pausa, los corazones y los puntos quedan aparte para el lector de pantalla. */}
        <Animated.View testID="tablero-carrera" accessible accessibilityRole="image" accessibilityLabel={`A brincar: ${jugador.nombre} corre por el patio.`} style={{ width: ancho, height: alto, transform: [{ translateX: capas.temblor.v }] }}>
          <Cielo momento={momento} px={px} ancho={PISTA.ancho} alto={PISTA.alto} />
          {momento !== "noche" && (
            <Animated.View {...oculto} style={[capa, { top: 14 * px, transform: [{ translateX: capas.nube.v }] }]}>
              <View style={{ flexDirection: "row", gap: HUECO_DE_NUBES * px }}>
                {[0, 1, 2, 3].map((i) => (
                  <View key={i} style={{ marginTop: (i % 2) * 12 * px, opacity: i % 2 ? 0.8 : 1 }}>
                    <Pintura tramos={nube.tramos} ancho={nube.ancho} alto={nube.alto} px={px} />
                  </View>
                ))}
              </View>
            </Animated.View>
          )}
          <Animated.View {...oculto} style={[capa, { top: (PISTA.piso - 2 - FRANJAS.lomas.filas.length) * px, transform: [{ translateX: capas.lomas.v }] }]}>
            <Franja cual="lomas" momento={momento} px={px} />
          </Animated.View>
          <Animated.View {...oculto} style={[capa, { top: (PISTA.piso - 24) * px, transform: [{ translateX: capas.cerca.v }] }]}>
            <Franja cual="cerca" momento={momento} px={px} />
          </Animated.View>
          <Animated.View {...oculto} style={[capa, { top: (PISTA.piso - 2) * px, transform: [{ translateX: capas.suelo.v }] }]}>
            <Franja cual="suelo" momento={momento} px={px} />
          </Animated.View>
          <Animated.View {...oculto} style={{ position: "absolute", left: 0, top: 0, width: PISTA.ancho * px, height: PISTA.alto * px, transform: [{ translateX: capas.mundo.v }] }}>
            {sitios.map((g) =>
              g.lista.map((sitio, i) => (
                <Animated.View key={g.tipo + i} {...oculto} style={{ position: "absolute", left: 0, top: 0, transform: [{ translateX: sitio.x }, { translateY: sitio.y }] }}>
                  {g.tipo === "pajaro" ? (
                    <>
                      <Animated.View style={{ opacity: capas.aleteo.v }}>
                        <Cosita nombre="pajaro" momento={momento} px={px} />
                      </Animated.View>
                      <Animated.View style={{ position: "absolute", left: 0, top: 0, opacity: capas.aleteo.v.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
                        <Cosita nombre="pajaro2" momento={momento} px={px} />
                      </Animated.View>
                    </>
                  ) : (
                    <Cosita nombre={g.tipo} momento={momento} px={px} />
                  )}
                </Animated.View>
              )),
            )}
          </Animated.View>
          <Animated.View testID="corredor" style={{ position: "absolute", left: EL.x * px, top: (PISTA.piso - EL.lado) * px, width: lado, height: lado, opacity: el.o.v, transformOrigin: "bottom", transform: [{ translateY: el.y.v }, { scaleX: el.sx.v }, { scaleY: el.sy.v }] }}>
            <Criatura especie={jugador.especie} etapa={jugador.etapa} animo="feliz" lado={lado} prendas={jugador.prendas} corona={jugador.corona} quieto />
            {escudo && (
              <View testID="escudo" {...oculto} style={{ position: "absolute", left: -3 * px, top: -3 * px, transformOrigin: "bottom", transform: [{ scale: Math.max(0.62, Math.min(1, (estatura + 6) / (EL.lado + 6))) }] }}>
                <Cosita nombre="escudo" momento={momento} px={px} />
              </View>
            )}
          </Animated.View>
          <Motas motas={motas} px={px} tintas={tintas} />
          <Letreros ref={voz} letreros={letreros} />
        </Animated.View>
        <View testID="carrera-tocar" {...oculto} onStartShouldSetResponder={() => jugando} onResponderGrant={() => true} onResponderStart={brincar} onResponderTerminationRequest={() => false} style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }} />
        <MarcadorDeJuego ref={marcador} alPausar={alPausar} jugando={jugando} />
        <CuentaAtras ref={cuenta} />
      </View>
      {jugando ? (
        <BotonDeBrincar alTocar={brincar} />
      ) : (
        children
      )}
    </View>
  );
}

// ───────────────────────── Lluvia de fruta ─────────────────────────

export interface FinDeCosecha {
  puntos: number;
  racha: number;
  doradas: number;
  atrapadas: number;
}

/** Igual que en «A brincar»: más dibujos listos de los que llegan a caer a la vez (lo mide la simulación S68). */
const FONDO_DE_FRUTAS: readonly [TipoDeFruta, number][] = [["manzana", 5], ["naranja", 5], ["pera", 5], ["dorada", 2], ["abejorro", 4]];

export function TableroDeCosecha({ jugador, momento, semilla, impulsos, partida, jugando, mueve, alTerminar, alPausar, children }: { jugador: Jugador; momento: Momento; semilla: number; impulsos: number; partida: number; jugando: boolean; mueve: boolean; alTerminar: (f: FinDeCosecha) => void; alPausar: () => void; children?: ReactNode }) {
  const { color, s } = useTema();
  const px = usePx(HUERTO.ancho);
  // La canasta va en su cabeza, esté donde esté: una cría la lleva más abajo.
  const cabeza = Math.round(RECOLECTOR.lado * estaturaDelJugador(jugador));
  const juego = useRef<Cosecha>(nuevaCosecha(semilla, impulsos, cabeza));
  const meta = useRef<number | null>(null);
  const marcador = useRef<Marcador>(null);
  const avisado = useRef(false);
  const { voz: cuenta, espera } = useCuenta(jugando, () => juego.current.t > 0 && !juego.current.fin);
  const sitios = useMemo(() => FONDO_DE_FRUTAS.map(([tipo, n]) => ({ tipo, lista: Array.from({ length: n }, nuevoSitio) })), []);
  const el = useRef({ x: nuevoValor(0), sy: nuevoValor(1), o: nuevoValor(1), aleteo: nuevoValor(0), rebote: 0 }).current;
  const { motas, soltar, avanzar: avanzarMotas, limpiar: limpiarMotas } = useMotas(px);
  const { letreros, voz, decir, avanzar: avanzarLetreros, limpiar: limpiarLetreros } = useLetreros(px);
  const visto = useRef({ grande: "", chico: "" });
  const capas = useMemo(() => capasDelFondo("patio", momento), [momento]);

  const pintar = useCallback(
    (e: Cosecha, sobra = 0) => {
      poner(el.x, (e.x - RECOLECTOR.lado / 2) * px);
      poner(el.aleteo, Math.floor(e.t / 0.1) % 2);
      poner(el.o, e.aturdido <= 0 ? 1 : !mueve ? 0.5 : Math.floor(e.t / 0.09) % 2 === 0 ? 0.4 : 1);
      if (mueve) poner(el.sy, el.rebote > 0 ? Math.round((0.9 + 0.1 * (1 - el.rebote / 0.12)) * 100) / 100 : 1);
      const cuenta: Partial<Record<TipoDeFruta, number>> = {};
      for (const f of e.frutas) {
        if (!f.viva) continue;
        const grupo = sitios.find((g) => g.tipo === f.tipo)!;
        const i = cuenta[f.tipo] ?? 0;
        if (i >= grupo.lista.length) continue;
        cuenta[f.tipo] = i + 1;
        mover(grupo.lista[i]!, (f.x - LADO_DE_FRUTA / 2) * px, (f.y + f.vy * sobra) * px);
      }
      for (const g of sitios) for (let i = cuenta[g.tipo] ?? 0; i < g.lista.length; i++) mover(g.lista[i]!, FUERA, 0);
      const grande = String(e.puntos);
      const veces = multiplicadorDe(e.racha);
      const chico = `${quedaDe(e)} s${veces > 1 ? ` · ×${veces}` : ""}`;
      if (grande !== visto.current.grande || chico !== visto.current.chico) {
        visto.current = { grande, chico };
        marcador.current?.pon({ grande, chico });
      }
    },
    [el, mueve, px, sitios],
  );

  useEffect(() => pintar(juego.current), [pintar]);

  useEffect(() => {
    juego.current = nuevaCosecha(semilla, impulsos, cabeza);
    meta.current = null;
    avisado.current = false;
    el.rebote = 0;
    poner(el.sy, 1);
    limpiarMotas();
    limpiarLetreros();
    visto.current = { grande: "", chico: "" };
    pintar(juego.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partida]);

  const festejar = useCallback(
    (x: SucesoDeCosecha) => {
      if (x.tipo === "atrapa" || x.tipo === "dorada") {
        if (mueve) {
          soltar("luz", x.tipo === "dorada" ? 8 : 3, x.x, x.y, x.tipo === "dorada" ? 70 : 44);
          el.rebote = 0.12;
        }
        if (x.tipo === "dorada" || (x.vale ?? 1) > 1) decir(`+${x.vale}`, x.x, x.y - 6);
      } else if (x.tipo === "cae") {
        if (mueve) soltar("polvo", 3, x.x, x.y, 30);
      } else if (x.tipo === "pica") {
        if (mueve) soltar("golpe", 6, x.x, x.y, 70);
        decir("¡Ay!", x.x, x.y - 6);
      } else if (x.tipo === "sube") decir(`×${multiplicadorDe(juego.current.racha)}`, juego.current.x, HUERTO.piso - juego.current.cabeza - 22);
    },
    [decir, el, mueve, soltar],
  );

  useBucle(
    jugando,
    (pasos, sobra) => {
      const e = juego.current;
      if (espera(pasos * PASO)) return;
      const antes = quedaDe(e);
      for (let i = 0; i < pasos && !e.fin; i++) pasoDeCosecha(e, meta.current);
      const dt = pasos * PASO;
      for (const x of e.sucesos) festejar(x);
      e.sucesos.length = 0;
      if (el.rebote > 0) el.rebote = Math.max(0, el.rebote - dt);
      // El último tramo se avisa una vez, para que no lo agarre por sorpresa.
      if (antes > 5 && quedaDe(e) === 5) decir("¡Últimos 5!", HUERTO.ancho / 2, 40);
      avanzarMotas(dt);
      avanzarLetreros(dt);
      pintar(e, e.fin ? 0 : sobra);
      if (e.fin && !avisado.current) {
        avisado.current = true;
        // Igual que en «A brincar»: nada se queda a medias sobre el resultado.
        limpiarMotas();
        limpiarLetreros();
        poner(el.o, 1);
        poner(el.sy, 1);
        alTerminar({ puntos: e.puntos, racha: e.mejorRacha, doradas: e.doradas, atrapadas: e.atrapadas });
      }
    },
    alPausar,
  );

  /** El dedo (en el dibujo o en la franja de abajo) dice a dónde va. */
  const marco = useRef<View>(null);
  const orilla = useRef<number | null>(null);
  const dueno = useRef<string | number | null>(null);
  /** Dónde queda la orilla izquierda del tablero en la pantalla (la franja de abajo mide lo mismo y está alineada). */
  const medir = useCallback(() => {
    marco.current?.measureInWindow((x) => {
      if (Number.isFinite(x)) orilla.current = x;
    });
  }, []);
  const llevar = useCallback(
    (e: GestureResponderEvent, nuevo = false) => {
      const n = e.nativeEvent as unknown as { pageX?: number; locationX?: number; identifier?: string | number };
      // Manda el primer dedo que tocó: un segundo dedo no se lo lleva a otro lado.
      if (nuevo) dueno.current = n.identifier ?? null;
      else if (dueno.current !== null && n.identifier !== undefined && n.identifier !== dueno.current) return;
      // Su lugar en la pantalla menos la orilla del tablero. (En el teléfono, «dónde cayó dentro de lo que tocó» se
      // mide contra el letrero o el botón que quede debajo del dedo.) Solo si aún no se midió, lo de antes.
      const x = orilla.current !== null && n.pageX !== undefined ? xDelDedo(n.pageX, orilla.current, px) : xDelDedo(n.locationX ?? Number.NaN, 0, px);
      if (x !== null) meta.current = x;
    },
    [px],
  );
  const empujar = useCallback((cuanto: number) => {
    meta.current = Math.max(0, Math.min(HUERTO.ancho, (meta.current ?? juego.current.x) + cuanto));
  }, []);
  useTeclas(jugando, (tecla) => {
    if (tecla === "ArrowLeft" || tecla === "ArrowRight") empujar(tecla === "ArrowLeft" ? -16 : 16);
  });

  const tintas = useMemo(
    () => ({ luz: [COSAS_DE_JUEGO.dorada!.colores.A!, COSAS_DE_JUEGO.dorada!.colores.W!, color.calido], polvo: [COSAS_DE_JUEGO.manzana!.colores.A!, COSAS_DE_JUEGO.pera!.colores.A!], golpe: [COSAS_DE_JUEGO.abejorro!.colores.A!, color.panel] }),
    [color],
  );
  const lado = RECOLECTOR.lado * px;
  const ancho = HUERTO.ancho * px;
  const alto = HUERTO.alto * px;
  const capa = { position: "absolute", left: 0, top: 0 } as const;
  // El dedo manda desde el dibujo o desde la franja: en los dos, mientras se arrastra, la página no se desliza.
  // (Devolver true al recibir el toque es lo que le quita el arrastre a la página.)
  const dedo = {
    onStartShouldSetResponder: () => jugando,
    onMoveShouldSetResponder: () => jugando,
    onResponderGrant: (e: GestureResponderEvent) => {
      medir();
      llevar(e, true);
      return true;
    },
    onResponderMove: (e: GestureResponderEvent) => llevar(e),
    onResponderTerminationRequest: () => false,
  } as const;
  return (
    <View style={{ gap: 12 }}>
      <View ref={marco} onLayout={medir} style={{ alignSelf: "center", width: ancho, height: alto, borderRadius: radio.panel, overflow: "hidden", borderWidth: 1, borderColor: color.linea }}>
        {/* La frase que describe el dibujo; la pausa y los puntos quedan aparte para el lector de pantalla. */}
        <View testID="tablero-cosecha" accessible accessibilityRole="image" accessibilityLabel={`Lluvia de fruta: ${jugador.nombre} atrapa lo que cae del árbol.`} style={{ position: "absolute", left: 0, top: 0, width: ancho, height: alto }} />
        <View {...oculto} style={capa}>
          <Pintura tramos={capas.atras} ancho={HUERTO.ancho} alto={HUERTO.alto} px={px} />
        </View>
        <View {...oculto} style={capa}>
          <Pintura tramos={capas.frente} ancho={HUERTO.ancho} alto={HUERTO.alto} px={px} />
        </View>
        <Animated.View testID="recolector" style={{ position: "absolute", left: 0, top: (HUERTO.piso - RECOLECTOR.lado) * px, width: lado, height: lado, opacity: el.o.v, transformOrigin: "bottom", transform: [{ translateX: el.x.v }, { scaleY: el.sy.v }] }}>
          <Criatura especie={jugador.especie} etapa={jugador.etapa} animo="feliz" lado={lado} prendas={jugador.prendas} quieto />
          <View {...oculto} style={{ position: "absolute", left: ((RECOLECTOR.lado - RECOLECTOR.canasta.ancho) / 2) * px, top: (RECOLECTOR.lado - cabeza - RECOLECTOR.canasta.alto + 2) * px }}>
            <Cosita nombre="canasta" momento={momento} px={px} />
          </View>
        </Animated.View>
        {sitios.map((g) =>
          g.lista.map((sitio, i) => (
            <Animated.View key={g.tipo + i} {...oculto} style={{ position: "absolute", left: 0, top: 0, transform: [{ translateX: sitio.x }, { translateY: sitio.y }] }}>
              {g.tipo === "abejorro" ? (
                <>
                  <Animated.View style={{ opacity: el.aleteo.v }}>
                    <Cosita nombre="abejorro" momento={momento} px={px} />
                  </Animated.View>
                  <Animated.View style={{ position: "absolute", left: 0, top: 0, opacity: el.aleteo.v.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
                    <Cosita nombre="abejorro2" momento={momento} px={px} />
                  </Animated.View>
                </>
              ) : (
                <Cosita nombre={g.tipo} momento={momento} px={px} />
              )}
            </Animated.View>
          )),
        )}
        <Motas motas={motas} px={px} tintas={tintas} />
        <Letreros ref={voz} letreros={letreros} />
        <View testID="cosecha-tocar" {...oculto} {...dedo} style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }} />
        <MarcadorDeJuego ref={marcador} alPausar={alPausar} jugando={jugando} />
        <CuentaAtras ref={cuenta} />
      </View>
      {jugando ? (
        <View
          testID="cosecha-franja"
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`Desliza el dedo aquí para mover a ${jugador.nombre}`}
          // Con lector de pantalla: subir lo lleva a la derecha y bajar a la izquierda, un tramo cada vez.
          accessibilityActions={[{ name: "increment", label: "A la derecha" }, { name: "decrement", label: "A la izquierda" }]}
          onAccessibilityAction={(e) => empujar(e.nativeEvent.actionName === "increment" ? 24 : -24)}
          {...dedo} style={{ alignSelf: "center", width: ancho, minHeight: 132, borderRadius: radio.heroe, borderWidth: 2, borderColor: color.acentoBorde, backgroundColor: color.acentoSuave, alignItems: "center", justifyContent: "center", gap: 4 }}>
          {/* Los letreros van dentro de una caja que no recibe toques: en Android un texto solo sí los recibiría. */}
          <View {...sinToques} style={{ alignItems: "center", gap: 4 }}>
            <Text selectable={false} style={{ color: color.acento, fontFamily: F.titulo, fontSize: 22, lineHeight: 28 }}>◀  Desliza aquí  ▶</Text>
            <Text selectable={false} style={[s.txt, { color: color.acento, textAlign: "center" }]}>o toca el dibujo: va a donde pongas el dedo</Text>
          </View>
        </View>
      ) : (
        children
      )}
    </View>
  );
}

// ───────────────────────── Pares ─────────────────────────

export interface FinDePares {
  puntos: number;
  intentos: number;
}

/** Las dos cartas que no eran pareja se quedan a la vista este rato, para alcanzar a verlas. */
const MS_PARA_VER = 900;

export function TableroDePares({ semilla, partida, jugando, alTerminar, children }: { semilla: number; partida: number; jugando: boolean; alTerminar: (f: FinDePares) => void; children?: ReactNode }) {
  const { color, s } = useTema();
  const ventana = useWindowDimensions();
  // Las cartas van junto con el número de su partida: así, al pedir «otra vez», la que ya terminó no se avisa dos veces.
  const [estado, ponerEstado] = useState<{ n: number; p: Pares }>(() => ({ n: partida, p: nuevosPares(semilla) }));
  const p = estado.p;
  const ponerP = useCallback((fn: (antes: Pares) => Pares) => ponerEstado((e) => ({ n: e.n, p: fn(e.p) })), []);
  const avisado = useRef(-1);
  useEffect(() => {
    ponerEstado({ n: partida, p: nuevosPares(semilla) });
    // Solo al empezar otra partida.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partida]);
  // Las que no eran pareja se esconden solas al rato (o antes, al tocar otra carta).
  useEffect(() => {
    if (!p.espera) return;
    const t = setTimeout(() => ponerP(esconder), MS_PARA_VER);
    return () => clearTimeout(t);
  }, [p.espera, ponerP]);
  useEffect(() => {
    if (p.fin && estado.n === partida && avisado.current !== partida) {
      avisado.current = partida;
      alTerminar({ puntos: puntosDePares(p.intentos), intentos: p.intentos });
    }
  }, [p.fin, p.intentos, estado.n, partida, alTerminar]);
  const columna = Math.min(ventana.width, ANCHO_MAXIMO) - 2 * MARGEN;
  const hueco = 10;
  const lado = Math.floor((columna - 3 * hueco) / 4);
  const dibujo = LADO_DE_CARTA * Math.max(1, Math.floor((lado - 16) / LADO_DE_CARTA));
  return (
    <View style={{ gap: 12 }}>
      {/* Las instrucciones y el resultado van arriba de las cartas: así el resultado se ve sin tener que bajar. */}
      {!jugando && children}
      <View testID="tablero-pares" style={{ flexDirection: "row", flexWrap: "wrap", gap: hueco, justifyContent: "center" }}>
        {p.cartas.map((c, i) => {
          const abierta = c.vista || c.hallada;
          const nombre = NOMBRE_DE_PREMIO[c.premio]?.[0] ?? c.premio;
          return (
            <Pressable
              key={i}
              testID={`carta-${i}`}
              accessibilityRole="button"
              accessibilityLabel={c.hallada ? `Carta ${i + 1}: ${nombre}, ya con su pareja` : c.vista ? `Carta ${i + 1}: ${nombre}` : `Carta ${i + 1}, boca abajo`}
              disabled={!jugando || abierta}
              onPress={() => ponerP((antes) => voltear(antes, i))}
              style={({ pressed }) => ({ width: lado, height: lado, borderRadius: 16, borderWidth: 2, alignItems: "center", justifyContent: "center", borderColor: c.hallada ? color.acento : abierta ? color.acentoBorde : color.hondo, backgroundColor: abierta ? color.panel : color.hondo, opacity: pressed ? 0.7 : 1 })}
            >
              {abierta ? (
                <View testID={`carta-${i}-${c.premio}`} style={{ opacity: c.hallada ? 1 : 0.95 }}>
                  <Premio premio={c.premio} lado={dibujo} />
                </View>
              ) : (
                <View {...oculto} style={{ width: lado * 0.36, height: lado * 0.36, borderRadius: 8, borderWidth: 3, borderColor: color.suaveEnHondo, transform: [{ rotate: "45deg" }] }} />
              )}
            </Pressable>
          );
        })}
      </View>
      <Text testID="pares-cuenta" accessibilityLiveRegion="polite" style={[s.txt, { textAlign: "center" }]}>
        {p.halladas} de {PAREJAS} parejas · {p.intentos === 1 ? "1 intento" : `${p.intentos} intentos`}
      </Text>
    </View>
  );
}
