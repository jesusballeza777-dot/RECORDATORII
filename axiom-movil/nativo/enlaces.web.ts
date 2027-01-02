// Enlaces en la vista previa: ?enlace=nemi://dictar al abrir, o window.axiom.abrirEnlace("nemi://dictar") después.
import { previa } from "./previa.web";

export function alAbrirConEnlace(atender: (url: string) => void): () => void {
  previa.alEnlace = atender;
  if (previa.enlaceInicial) {
    const url = previa.enlaceInicial;
    previa.enlaceInicial = null;
    atender(url);
  }
  return () => {
    previa.alEnlace = null;
  };
}
