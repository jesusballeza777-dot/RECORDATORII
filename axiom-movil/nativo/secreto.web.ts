// La llave de Claude en la vista previa del navegador: vive solo en la memoria de la página y se pierde al cerrarla.
// Con ?claude=simulado o ?claude=caido ya hay una llave de mentira puesta, para ver las pantallas sin escribir nada.
import { FORMA_DE_LLAVE_DE_CLAUDE } from "../nucleo/peticion";
import { previa } from "./previa.web";

let llave: string | null = previa.claude ? "sk-ant-vista-previa-sin-valor-0000" : null;

export const leerLlaveDeClaude = (): string | null => llave;

export function guardarLlaveDeClaude(nueva: string): boolean {
  const limpia = nueva.trim();
  if (!FORMA_DE_LLAVE_DE_CLAUDE.test(limpia)) return false;
  llave = limpia;
  return true;
}

export async function borrarLlaveDeClaude(): Promise<boolean> {
  llave = null;
  return true;
}

// La contraseña del respaldo automático en la vista previa: vive en la sesión de la pestaña (para poder probar «cerrar
// y abrir»). Es una vista previa con datos de ejemplo: en el teléfono vive en el almacén seguro (nativo/secreto.ts).
const NOMBRE_DE_RESPALDO = "nemi.previa.respaldo.clave";
const sesion = (): Storage | null => {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
};
let claveDeRespaldo: string | null = sesion()?.getItem(NOMBRE_DE_RESPALDO) ?? null;

export const leerClaveDeRespaldo = (): string | null => claveDeRespaldo;

export function guardarClaveDeRespaldo(clave: string): boolean {
  claveDeRespaldo = clave;
  sesion()?.setItem(NOMBRE_DE_RESPALDO, clave);
  return true;
}

export async function borrarClaveDeRespaldo(): Promise<boolean> {
  claveDeRespaldo = null;
  sesion()?.removeItem(NOMBRE_DE_RESPALDO);
  return true;
}
