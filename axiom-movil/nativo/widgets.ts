// El puente entre Nemi y sus widgets: guarda la foto (cifrada por el teléfono, en el almacén seguro) y pide repintar.
import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Almacen from "expo-secure-store";
import { requestPinWidget, requestWidgetUpdate, getWidgetInfo } from "react-native-android-widget";
import { instanteDe } from "../dominio/fechas";
import { WIDGETS, type FotoDeWidget, type NombreDeWidget } from "../nucleo/widget";
import { pintarWidget } from "../widgets/dibujos";

const CLAVE = "nemi.widget.foto";
const OPCIONES: Almacen.SecureStoreOptions = { keychainAccessible: Almacen.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

/** `nemi` en la app de siempre y `nemiprueba` en la de pruebas: así cada widget abre SU app. */
export function esquemaDeNemi(): string {
  const e = Constants.expoConfig?.scheme;
  return (Array.isArray(e) ? e[0] : e) || "nemi";
}

export const hayWidgets = (): boolean => Platform.OS === "android";

export async function fotoGuardada(): Promise<string | null> {
  try {
    return await Almacen.getItemAsync(CLAVE, OPCIONES);
  } catch {
    return null;
  }
}

/** Guarda la foto y repinta los widgets que estén puestos. Nunca truena: un widget no puede tirar la app. */
export async function dejarFoto(foto: FotoDeWidget): Promise<void> {
  if (!hayWidgets()) return;
  try {
    await Almacen.setItemAsync(CLAVE, JSON.stringify(foto), OPCIONES);
    const esquema = esquemaDeNemi();
    await Promise.all(WIDGETS.map((n) => requestWidgetUpdate({ widgetName: n, renderWidget: () => pintarWidget(n, foto, instanteDe(new Date()), esquema) })));
  } catch {
    /* la próxima vez que algo cambie se vuelve a intentar */
  }
}

/** Cuántos hay puestos de cada uno en la pantalla de inicio. */
export async function widgetsPuestos(): Promise<Record<NombreDeWidget, number>> {
  const salida: Record<NombreDeWidget, number> = { Dictar: 0, Hoy: 0, Companero: 0 };
  if (!hayWidgets()) return salida;
  for (const n of WIDGETS) {
    try {
      salida[n] = (await getWidgetInfo(n)).length;
    } catch {
      /* se queda en cero */
    }
  }
  return salida;
}

/** Le pide al teléfono ofrecer el widget para ponerlo en la pantalla de inicio. false = ese teléfono no lo permite así. */
export async function ponerEnInicio(nombre: NombreDeWidget): Promise<boolean> {
  if (!hayWidgets()) return false;
  try {
    return await requestPinWidget({ widgetName: nombre });
  } catch {
    return false;
  }
}
