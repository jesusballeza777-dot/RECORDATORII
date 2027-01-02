// Recibir lo que otra app comparte con Nemi (0.15.0): «Compartir → Nemi» en WhatsApp, la galería o el navegador.
// La parte del teléfono vive en el módulo propio modules/nemi-lector. Si el módulo no está, no llega nada y ya.
import { requireOptionalNativeModule } from "expo";
import { AppState } from "react-native";
import { leerCompartido, type Compartido } from "../nucleo/compartido";

interface Modulo {
  compartidoAlAbrir(): Promise<unknown>;
  addListener(evento: "alCompartir", atender: (crudo: unknown) => void): { remove(): void };
}
const modulo = requireOptionalNativeModule<Modulo>("NemiLector");

/** Avisa de lo compartido con lo que se abrió la app y de lo que llegue después. Devuelve cómo dejar de escuchar. */
export function alRecibirCompartido(atender: (c: Compartido) => void): () => void {
  if (!modulo || typeof modulo.compartidoAlAbrir !== "function") return () => undefined;
  const entregar = (crudo: unknown): void => {
    const c = leerCompartido(crudo);
    if (c) atender(c);
  };
  const revisar = (): void => void modulo.compartidoAlAbrir().then(entregar, () => undefined);
  const sub = modulo.addListener("alCompartir", entregar);
  revisar();
  // Red de seguridad (0.16.0): al volver a la app se pregunta otra vez. Si lo compartido llegó cuando la app todavía
  // no escuchaba, aquí se recoge. El teléfono no entrega dos veces el mismo «compartir».
  const alVolver = AppState.addEventListener("change", (estado) => {
    if (estado === "active") revisar();
  });
  return () => {
    sub.remove();
    alVolver.remove();
  };
}
