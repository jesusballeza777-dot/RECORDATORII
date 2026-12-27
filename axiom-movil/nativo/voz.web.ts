// Micrófono de la vista previa: no escucha nada. Los resultados se simulan con `window.axiom.decir("…")`.
import { useCallback, useEffect, useRef } from "react";
import type { EventoDeVoz, FalloDeVoz } from "../nucleo/captura";
import { previa } from "./previa.web";

export interface Dictado {
  iniciar(sesion: string): Promise<FalloDeVoz | null>;
  detener(): void;
  abortar(): void;
}

export function useDictado(alEvento: (e: EventoDeVoz) => void): Dictado {
  const avisar = useRef(alEvento);
  avisar.current = alEvento;
  useEffect(() => {
    previa.alDictar = (e) => avisar.current(e);
    return () => {
      previa.alDictar = null;
    };
  }, []);
  const iniciar = useCallback(async (id: string): Promise<FalloDeVoz | null> => {
    if (previa.voz) return previa.voz;
    previa.sesion = id;
    return null;
  }, []);
  const detener = useCallback(() => {
    if (!previa.sesion) return;
    const sesion = previa.sesion;
    previa.sesion = null;
    avisar.current({ sesion, tipo: "fin" });
  }, []);
  const abortar = useCallback(() => {
    previa.sesion = null;
  }, []);
  return { iniciar, detener, abortar };
}
