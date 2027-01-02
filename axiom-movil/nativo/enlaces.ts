// Las direcciones con las que se abre Nemi desde afuera (hoy, solo el widget «Dictar»: nemi://dictar).
import { Linking } from "react-native";

/** Avisa de la dirección con la que se abrió la app y de las que lleguen después. Devuelve cómo dejar de escuchar. */
export function alAbrirConEnlace(atender: (url: string) => void): () => void {
  void Linking.getInitialURL().then((url) => {
    if (url) atender(url);
  }, () => undefined);
  const sub = Linking.addEventListener("url", (e) => atender(e.url));
  return () => sub.remove();
}
