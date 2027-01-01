// Los gestos del compañero: saluda, come, festeja, bosteza y parpadea; desde la 0.13.0 también asiente, duda, da una
// vuelta, se estira, piensa y se acerca a ver (cuál y cuándo: nucleo/gestos.ts). Solo dibujan; no deciden nada.
// El dueño pidió (0.10.0) un compañero «con gestos dinámicos». Reglas de estos gestos, que una prueba revisa (M284):
// - Cada gesto ocurre UNA vez, cuando algo pasa (abrir la app, darle un premio, cumplir algo). Ninguno se repite solo.
// - Un gesto son cuatro pasos de 220 ms como mucho: dura menos de un segundo y nunca bloquea un toque.
// - El parpadeo es un instante (130 ms) cada varios segundos, con un temporizador; no es una animación sin fin.
// - Con «reducir movimiento» activado en el teléfono, no hay gestos ni parpadeo.
import React, { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Platform } from "react-native";
import { useMovimiento } from "./vivo";
import type { TipoDeGesto } from "../nucleo/gestos";

export type { TipoDeGesto };

const NATIVO = Platform.OS !== "web";

export interface GestoPedido {
  tipo: TipoDeGesto;
  /** Cambia cada vez que se pide el gesto: así el mismo gesto puede repetirse. */
  n: number;
}

/** Lo que dura cada paso y cuántos pasos tiene un gesto. */
export const PASO_DE_GESTO = 220;
export const PASOS_DE_GESTO = 4;
/** Lo que duran cerrados los ojos al parpadear y cada cuánto parpadea (entre el mínimo y el mínimo más el azar). */
export const PARPADEO = { cerrado: 130, minimo: 2600, azar: 2800 } as const;
const PASO = PASO_DE_GESTO;
const TIEMPOS = [0, 1, 2, 3, 4];

/** Envuelve al compañero y lo mueve una vez cuando `gesto.n` cambia. */
export function Gesto({ gesto, alto, children }: { gesto?: GestoPedido | null; alto: number; children: ReactNode }) {
  const mueve = useMovimiento();
  const v = useRef(new Animated.Value(0)).current;
  const previa = useRef(gesto?.n ?? 0);
  const [tipo, ponerTipo] = useState<TipoDeGesto | null>(null);
  useEffect(() => {
    const n = gesto?.n ?? 0;
    if (gesto && n !== previa.current && mueve) {
      ponerTipo(gesto.tipo);
      v.setValue(0);
      const pasos = Array.from({ length: PASOS_DE_GESTO }, (_, i) => Animated.timing(v, { toValue: i + 1, duration: PASO, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVO }));
      Animated.sequence(pasos).start(() => {
        v.setValue(0);
        ponerTipo(null);
      });
    }
    previa.current = n;
  }, [gesto, v, mueve]);
  const de = (valores: readonly number[]) => v.interpolate({ inputRange: TIEMPOS, outputRange: [...valores] });
  const giro = (grados: readonly number[]) => v.interpolate({ inputRange: TIEMPOS, outputRange: grados.map((g) => `${g}deg`) });
  const transform =
    tipo === "saluda"
      ? [{ rotate: giro([0, -11, 11, -7, 0]) }]
      : tipo === "festeja"
        ? [{ translateY: de([0, -alto * 0.24, 0, -alto * 0.14, 0]) }, { rotate: giro([0, -6, 0, 6, 0]) }]
        : tipo === "come"
          ? [{ scaleX: de([1, 1.1, 0.96, 1.07, 1]) }, { scaleY: de([1, 0.88, 1.05, 0.93, 1]) }]
          : tipo === "bosteza"
            ? [{ scaleY: de([1, 1.05, 1.1, 1.04, 1]) }]
            : tipo === "asiente"
              ? [{ translateY: de([0, alto * 0.07, 0, alto * 0.05, 0]) }]
              : tipo === "duda"
                ? [{ translateX: de([0, -alto * 0.07, alto * 0.07, -alto * 0.04, 0]) }]
                : tipo === "gira"
                  ? [{ rotateY: giro([0, 90, 180, 270, 360]) }]
                  : tipo === "estira"
                    ? [{ scaleX: de([1, 0.95, 0.92, 0.97, 1]) }, { scaleY: de([1, 1.1, 1.16, 1.06, 1]) }]
                    : tipo === "piensa"
                      ? [{ rotate: giro([0, 8, 9, 8, 0]) }]
                      : tipo === "mira"
                        ? [{ scale: de([1, 1.08, 1.12, 1.06, 1]) }]
                        : [];
  return <Animated.View style={{ transform, transformOrigin: "bottom" }}>{children}</Animated.View>;
}

/** Lleva al compañero flotante a su sitio después de soltarlo: un instante, o de golpe si se pidió menos movimiento. */
export function asentar(v: Animated.ValueXY, mueve: boolean): void {
  if (mueve) Animated.timing(v, { toValue: { x: 0, y: 0 }, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVO }).start();
  else v.setValue({ x: 0, y: 0 });
}

/** true durante un instante cada varios segundos: el compañero parpadea. Nunca con «reducir movimiento». */
export function useParpadeo(activo: boolean): boolean {
  const mueve = useMovimiento();
  const [cerrado, cerrar] = useState(false);
  useEffect(() => {
    if (!activo || !mueve) {
      cerrar(false);
      return;
    }
    let abrir: ReturnType<typeof setTimeout> | undefined;
    let siguiente: ReturnType<typeof setTimeout>;
    const programar = () => {
      siguiente = setTimeout(
        () => {
          cerrar(true);
          abrir = setTimeout(() => {
            cerrar(false);
            programar();
          }, PARPADEO.cerrado);
        },
        PARPADEO.minimo + Math.random() * PARPADEO.azar,
      );
    };
    programar();
    return () => {
      clearTimeout(siguiente);
      if (abrir) clearTimeout(abrir);
    };
  }, [activo, mueve]);
  return cerrado;
}

/** true mientras dura un gesto de ese tipo (para cerrar los ojos al bostezar). */
export function useDuranteGesto(gesto: GestoPedido | null | undefined, tipo: TipoDeGesto): boolean {
  const mueve = useMovimiento();
  const [activo, poner] = useState(false);
  const previa = useRef(gesto?.n ?? 0);
  useEffect(() => {
    const n = gesto?.n ?? 0;
    const nuevo = !!gesto && n !== previa.current && gesto.tipo === tipo && mueve;
    previa.current = n;
    if (!nuevo) return;
    poner(true);
    const t = setTimeout(() => poner(false), PASO_DE_GESTO * PASOS_DE_GESTO);
    return () => clearTimeout(t);
  }, [gesto, tipo, mueve]);
  return activo;
}
