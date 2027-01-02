// Las direcciones con las que se abre Nemi desde afuera (hoy, solo el widget «Dictar»: nemi://dictar).
import { Linking } from "react-native";
import * as SecureStore from "expo-secure-store";
import { atenderEnlaceInicial } from "../nucleo/widget";

/** La última dirección de arranque que ya se atendió. Es de este teléfono: no está en la base ni viaja en el respaldo. */
const CLAVE = "nemi.enlace.atendido";
/** Dentro de una misma corrida de la app, la dirección de arranque se mira una sola vez. */
let yaMirada = false;

/**
 * Avisa de la dirección con la que se abrió la app y de las que lleguen después. Devuelve cómo dejar de escuchar.
 * La de arranque se atiende una sola vez (ver `atenderEnlaceInicial`): Android la vuelve a entregar cuando restaura la
 * app, y sin esto el micrófono se abriría solo. Las que llegan con la app abierta son toques de ahora: siempre se atienden.
 */
export function alAbrirConEnlace(atender: (url: string) => void): () => void {
  if (!yaMirada) {
    yaMirada = true;
    void (async () => {
      try {
        const url = await Linking.getInitialURL();
        if (!url) return;
        let ultima: string | null = null;
        try {
          ultima = await SecureStore.getItemAsync(CLAVE);
        } catch {
          ultima = null;
        }
        if (!atenderEnlaceInicial(url, ultima)) return;
        // Primero se anota que ya se atendió, después se atiende: si no se puede anotar, no se abre el micrófono solo.
        await SecureStore.setItemAsync(CLAVE, url);
        atender(url);
      } catch {
        /* sin dirección de arranque: la app abre normal */
      }
    })();
  }
  const sub = Linking.addEventListener("url", (e) => {
    // También se anota como atendida: si Android restaura la app con esta misma dirección, el micrófono no se abre solo.
    void SecureStore.setItemAsync(CLAVE, e.url).catch(() => undefined);
    atender(e.url);
  });
  return () => sub.remove();
}
