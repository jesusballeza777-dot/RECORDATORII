// Lo que Diagnóstico pregunta al teléfono. Solo lee: no pide permisos ni cambia nada.
import { Platform } from "react-native";
import * as Dispositivo from "expo-device";
import Constantes from "expo-constants";
import { ExpoSpeechRecognitionModule as Voz } from "expo-speech-recognition";
import type { Diagnostico, Permiso } from "../nucleo/diagnostico";

export const telefono = (): Pick<Diagnostico, "marca" | "modelo" | "sistema"> => ({
  marca: Dispositivo.brand ?? Dispositivo.manufacturer,
  modelo: Dispositivo.modelName,
  sistema: Dispositivo.osVersion ? `${Platform.OS === "ios" ? "iOS" : "Android"} ${Dispositivo.osVersion}${Dispositivo.platformApiLevel ? ` (nivel ${Dispositivo.platformApiLevel})` : ""}` : null,
});

/** La variante con que se compiló esta instalación: desarrollo, local o nube (app.config.ts). */
export const variante = (): string => {
  const v = (Constantes.expoConfig?.extra as { variante?: unknown } | undefined)?.variante;
  return typeof v === "string" ? v : "desconocida";
};

export async function permisoDeMicrofono(): Promise<Permiso> {
  try {
    const p = await Voz.getMicrophonePermissionsAsync();
    return p.granted ? "concedido" : p.canAskAgain ? "sin_preguntar" : "denegado";
  } catch {
    return "desconocido";
  }
}

const esEspanol = (l: string): boolean => /^es([-_]|$)/i.test(l);
const preferido = (lista: string[]): string | null => lista.find((l) => /^es[-_]MX$/i.test(l)) ?? lista.find((l) => /^es[-_]US$/i.test(l)) ?? lista.find(esEspanol) ?? null;

export async function vozEnEspanol(): Promise<Diagnostico["voz"]> {
  try {
    const r = await Voz.getSupportedLocales({});
    const instalada = preferido(r.installedLocales ?? []);
    if (instalada) return { estado: "instalada", idioma: instalada };
    const disponible = preferido(r.locales ?? []);
    if (disponible) return { estado: "disponible", idioma: disponible };
    // Android 12 o anterior no entrega la lista: no es lo mismo que «falta».
    return (r.locales ?? []).length + (r.installedLocales ?? []).length === 0 ? { estado: "desconocido", idioma: null } : { estado: "falta", idioma: null };
  } catch {
    return { estado: "desconocido", idioma: null };
  }
}
