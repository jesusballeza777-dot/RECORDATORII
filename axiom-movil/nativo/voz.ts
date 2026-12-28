// Dictado en el propio teléfono. No se graba ni se envía audio: si el equipo no reconoce voz sin conexión, se usa el teclado.
import { useCallback, useRef } from "react";
import { Platform } from "react-native";
import { ExpoSpeechRecognitionModule as Voz, useSpeechRecognitionEvent } from "expo-speech-recognition";
import type { EventoDeVoz, FalloDeVoz } from "../nucleo/captura";

/** En el teléfono el micrófono es real: no hay nada que advertir. */
export const avisoDeVoz: string | null = null;

export interface Dictado {
  /**
   * Empieza a escuchar para esa sesión. Devuelve el motivo si no se pudo empezar.
   * `corrige` dice qué clase de propuesta se va a corregir; solo lo usa la demostración del navegador para elegir su frase de ejemplo.
   */
  iniciar(sesion: string, corrige?: string): Promise<FalloDeVoz | null>;
  /** Termina de escuchar y espera el resultado final. */
  detener(): void;
  /** Corta la sesión: lo que llegue después se ignora. */
  abortar(): void;
}

const FALLOS: Record<string, FalloDeVoz> = {
  "not-allowed": "sin_permiso",
  "service-not-allowed": "sin_servicio",
  "language-not-supported": "sin_idioma",
  "audio-capture": "sin_servicio",
  network: "sin_servicio",
  "no-speech": "sin_voz",
  interrupted: "interrumpida",
};

export function useDictado(alEvento: (e: EventoDeVoz) => void): Dictado {
  // La sesión que está viva en el micrófono. Los eventos nativos no traen identidad: se la pone este adaptador,
  // y solo desde que el micrófono confirma que arrancó. Lo que llegue antes es de una sesión anterior y se tira.
  const sesion = useRef<string | null>(null);
  const viva = useRef(false);
  const avisar = useRef(alEvento);
  avisar.current = alEvento;
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soltar = () => {
    if (espera.current) clearTimeout(espera.current);
    espera.current = null;
    sesion.current = null;
    viva.current = false;
  };

  useSpeechRecognitionEvent("start", () => {
    if (sesion.current) viva.current = true;
  });
  useSpeechRecognitionEvent("result", (ev) => {
    const texto = ev.results[0]?.transcript ?? "";
    if (!sesion.current || !viva.current) return;
    avisar.current({ sesion: sesion.current, tipo: ev.isFinal ? "final" : "parcial", texto });
  });
  useSpeechRecognitionEvent("error", (ev) => {
    if (!sesion.current || ev.error === "aborted") return;
    const id = sesion.current;
    soltar();
    avisar.current({ sesion: id, tipo: "fallo", fallo: FALLOS[ev.error] ?? "otro" });
  });
  useSpeechRecognitionEvent("end", () => {
    // Un «fin» que llega antes de que la sesión nueva arranque es de la sesión anterior: no la toca.
    if (!sesion.current || !viva.current) return;
    const id = sesion.current;
    soltar();
    avisar.current({ sesion: id, tipo: "fin" });
  });

  const iniciar = useCallback(async (id: string): Promise<FalloDeVoz | null> => {
    try {
      if ((Platform.OS === "android" && Number(Platform.Version) < 33) || !Voz.supportsOnDeviceRecognition()) return "sin_servicio";
      if (!(await Voz.requestPermissionsAsync()).granted) return "sin_permiso";
      soltar();
      sesion.current = id;
      Voz.start({ lang: "es-MX", requiresOnDeviceRecognition: true, continuous: false, interimResults: true });
      return null;
    } catch {
      soltar();
      return "otro";
    }
  }, []);
  // Si el teléfono no contesta, la pantalla no se queda «escuchando» para siempre: se cierra la sesión sin guardar nada.
  const cerrarSinRespuesta = (id: string) => {
    if (sesion.current !== id) return;
    soltar();
    try {
      Voz.abort();
    } catch {
      /* ya no había nada que cortar */
    }
    avisar.current({ sesion: id, tipo: "fin" });
  };
  const detener = useCallback(() => {
    const id = sesion.current;
    if (!id) return;
    if (!viva.current) return cerrarSinRespuesta(id); // nunca arrancó
    try {
      Voz.stop();
    } catch {
      return cerrarSinRespuesta(id);
    }
    if (espera.current) clearTimeout(espera.current);
    espera.current = setTimeout(() => cerrarSinRespuesta(id), 4000);
  }, []);
  const abortar = useCallback(() => {
    if (!sesion.current) return;
    soltar();
    try {
      Voz.abort();
    } catch {
      /* ya no había nada que cortar */
    }
  }, []);
  return { iniciar, detener, abortar };
}
