// Sonidos cortos de Nemi: uno al ganar un premio y otro al subir de nivel. Se apagan en Ajustes.
// No piden permiso y no le quitan el sonido a la música que ya esté sonando. En Android salen por el volumen de
// multimedia (con ese volumen en cero no se oyen); en iOS, además, respetan el interruptor de silencio.
// Si algo falla, no pasa nada: un sonido nunca debe estorbar lo que la persona estaba haciendo.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";

export type Sonido = "premio" | "nivel";

const ARCHIVOS: Record<Sonido, number> = {
  premio: require("../assets/sonidos/premio.wav") as number,
  nivel: require("../assets/sonidos/nivel.wav") as number,
};

const listos: Partial<Record<Sonido, AudioPlayer>> = {};
let preparado = false;

export function sonar(cual: Sonido): void {
  try {
    if (!preparado) {
      preparado = true;
      void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers", shouldPlayInBackground: false }).catch(() => undefined);
    }
    let p = listos[cual];
    if (!p) {
      p = createAudioPlayer(ARCHIVOS[cual]);
      p.volume = 0.6;
      listos[cual] = p;
    }
    void p.seekTo(0).catch(() => undefined);
    p.play();
  } catch {
    /* sin sonido: la app sigue igual */
  }
}
