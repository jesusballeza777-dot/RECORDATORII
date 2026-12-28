// Micrófono de la vista previa: no escucha nada. Los resultados se simulan con `window.axiom.decir("…")`
// o, en modo demostración (?demo=1), el propio micrófono «dice» frases de ejemplo, palabra por palabra.
import { useCallback, useEffect, useRef } from "react";
import type { EventoDeVoz, FalloDeVoz } from "../nucleo/captura";
import { previa } from "./previa.web";

export interface Dictado {
  iniciar(sesion: string, corrige?: string): Promise<FalloDeVoz | null>;
  detener(): void;
  abortar(): void;
}

const FRASES = [
  "Agrega a mis pendientes de hoy llamar a mamá",
  "Mañana a las seis correr",
  "Leí 10 páginas más",
  "Agrega a mis pendientes de hoy comprar café y regar las plantas",
  "¿Qué tengo hoy?",
  "Recuérdame en 20 minutos leer",
  "¿Cómo voy con mis metas?",
  "Nota: el plomero cobra 500 pesos",
  "Ya fui al gym",
  "Reporte de la semana",
];
let turno = 0;
/** Lo que «dice» la demostración al tocar «Corregir con voz», según lo que haya en pantalla. */
const CORRECCIONES: Record<string, string[]> = {
  elegir_hora: ["de la tarde"],
  falta_hora: ["a las 6 de la tarde"],
  revisar: ["mejor el viernes", "no, a las siete y media de la tarde", "guárdalo"],
  varias: ["quita la segunda", "también pagar la luz", "guárdalas"],
};
const turnoDe: Record<string, number> = {};

export const avisoDeVoz: string | null = previa.demo
  ? "Vista previa: aquí el micrófono es simulado. Al tocarlo «escucha» una frase de ejemplo distinta cada vez, y «Corregir con voz» «escucha» una corrección de ejemplo. En el teléfono escucha tu voz."
  : null;

export function useDictado(alEvento: (e: EventoDeVoz) => void): Dictado {
  const avisar = useRef(alEvento);
  avisar.current = alEvento;
  const relojes = useRef<ReturnType<typeof setTimeout>[]>([]);
  const parar = () => {
    relojes.current.forEach(clearTimeout);
    relojes.current = [];
  };
  useEffect(() => {
    previa.alDictar = (e) => avisar.current(e);
    return () => {
      previa.alDictar = null;
      parar();
    };
  }, []);
  const iniciar = useCallback(async (id: string, corrige?: string): Promise<FalloDeVoz | null> => {
    if (previa.voz) return previa.voz;
    parar();
    previa.sesion = id;
    if (previa.demo) {
      const lista = corrige ? CORRECCIONES[corrige] : undefined;
      const frase = lista && corrige ? lista[(turnoDe[corrige] = (turnoDe[corrige] ?? -1) + 1) % lista.length]! : FRASES[turno++ % FRASES.length]!;
      const palabras = frase.split(" ");
      palabras.forEach((_, i) => {
        relojes.current.push(
          setTimeout(() => previa.sesion === id && avisar.current({ sesion: id, tipo: "parcial", texto: palabras.slice(0, i + 1).join(" ") }), 500 + i * 220),
        );
      });
      relojes.current.push(
        setTimeout(() => {
          if (previa.sesion !== id) return;
          previa.sesion = null;
          avisar.current({ sesion: id, tipo: "final", texto: palabras.join(" ") });
          avisar.current({ sesion: id, tipo: "fin" });
        }, 800 + palabras.length * 220),
      );
    }
    return null;
  }, []);
  const detener = useCallback(() => {
    if (!previa.sesion) return;
    const sesion = previa.sesion;
    previa.sesion = null;
    parar();
    avisar.current({ sesion, tipo: "fin" });
  }, []);
  const abortar = useCallback(() => {
    previa.sesion = null;
    parar();
  }, []);
  return { iniciar, detener, abortar };
}
