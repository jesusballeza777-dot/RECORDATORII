// Los widgets en la vista previa: no hay pantalla de inicio, así que la foto se guarda en la página para poder verla
// y probarla. `hayWidgets` es falso: la pantalla lo dice tal cual.
import type { FotoDeWidget, NombreDeWidget } from "../nucleo/widget";
import { almacen } from "./previa.web";

const CLAVE = "axiom-widget";

export const esquemaDeNemi = (): string => "nemi";
export const hayWidgets = (): boolean => false;
export const fotoGuardada = async (): Promise<string | null> => almacen.leer(CLAVE);
export async function dejarFoto(foto: FotoDeWidget): Promise<void> {
  almacen.guardar(CLAVE, JSON.stringify(foto));
}
export const widgetsPuestos = async (): Promise<Record<NombreDeWidget, number>> => ({ Dictar: 0, Hoy: 0, Companero: 0 });
export const ponerEnInicio = async (_nombre: NombreDeWidget): Promise<boolean> => false;
