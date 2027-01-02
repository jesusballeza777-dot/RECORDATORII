// Lo compartido en la vista previa: ?compartido=<texto> al abrir, o window.axiom.compartir({ clase, ... }) después.
// Una foto de mentira se «comparte» con window.axiom.compartir({ clase: "foto", uri: "file:///cache/compartido-1.jpg" })
// después de dejar en window.axiom.papeles.aTomar lo que «dice».
import { leerCompartido, type Compartido } from "../nucleo/compartido";
import { previa } from "./previa.web";

export function alRecibirCompartido(atender: (c: Compartido) => void): () => void {
  const entregar = (crudo: unknown): void => {
    const c = leerCompartido(crudo);
    if (c) atender(c);
  };
  previa.alCompartir = entregar;
  if (previa.compartidoInicial) {
    const texto = previa.compartidoInicial;
    previa.compartidoInicial = null;
    entregar({ clase: "texto", texto });
  }
  return () => {
    previa.alCompartir = null;
  };
}
