// «Haz que tus avisos lleguen» en la vista previa: el mismo teléfono de mentira que usan los demás avisos.
import { ID_DE_PRUEBA, TEXTO_DE_PRUEBA, type DestinoDeAjuste } from "../nucleo/llegada";
import { almacen, previa } from "./previa.web";

const CLAVE = "axiom-telefono";
const ABIERTOS = "axiom-ajustes-abiertos";

/** En la vista previa no hay ajustes del sistema: se anota cuál se pidió, para que las pruebas lo vean. */
export async function abrirAjuste(destino: DestinoDeAjuste): Promise<boolean> {
  if (previa.telefonoApagado) return false;
  almacen.guardar(ABIERTOS, JSON.stringify([...(JSON.parse(almacen.leer(ABIERTOS) ?? "[]") as string[]), destino]));
  return true;
}

export async function programarPrueba(instante: string): Promise<void> {
  if (!previa.avisos) throw new Error("Sin permiso de notificaciones");
  if (previa.telefonoApagado) throw new Error("El teléfono no confirmó el aviso.");
  const t = JSON.parse(almacen.leer(CLAVE) ?? "{}") as Record<string, unknown>;
  almacen.guardar(CLAVE, JSON.stringify({ ...t, [ID_DE_PRUEBA]: { instante, ficha: null, ...TEXTO_DE_PRUEBA } }));
}

export const pruebaALaVista = async (): Promise<boolean> => false;
