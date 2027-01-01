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
