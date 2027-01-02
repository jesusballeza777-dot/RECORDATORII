// Enlaces en la vista previa: ?enlace=nemi://dictar al abrir, o window.axiom.abrirEnlace("nemi://dictar") después.
// Igual que en el teléfono, la dirección de arranque se atiende una sola vez: volver a cargar la misma página no abre
// el micrófono otra vez (es lo que pasa cuando Android restaura la app con la dirección vieja).
import { atenderEnlaceInicial } from "../nucleo/widget";
import { previa } from "./previa.web";

const CLAVE = "axiom-enlace-atendido";

export function alAbrirConEnlace(atender: (url: string) => void): () => void {
  previa.alEnlace = atender;
  if (previa.enlaceInicial) {
    const url = previa.enlaceInicial;
    previa.enlaceInicial = null;
    if (atenderEnlaceInicial(url, localStorage.getItem(CLAVE))) {
      localStorage.setItem(CLAVE, url);
      atender(url);
    }
  }
  return () => {
    previa.alEnlace = null;
  };
}
