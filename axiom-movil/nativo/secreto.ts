// La llave de Claude. La escribe el dueño una sola vez en la pantalla «Claude» y vive en el almacén seguro del teléfono
// (Keystore en Android, llavero en iOS). Nunca se escribe en la base, en un respaldo, en un registro ni en el código,
// y nunca sale de aquí más que como cabecera de la petición a Anthropic (nativo/claude.ts).
import * as Almacen from "expo-secure-store";
import { FORMA_DE_LLAVE_DE_CLAUDE } from "../nucleo/peticion";

const NOMBRE = "nemi.claude.llave.v1";
const OPCIONES: Almacen.SecureStoreOptions = { keychainAccessible: Almacen.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

/** La llave guardada, o null si no hay (o si el almacén no la entrega). */
export function leerLlaveDeClaude(): string | null {
  try {
    const valor = Almacen.getItem(NOMBRE, OPCIONES);
    return valor && FORMA_DE_LLAVE_DE_CLAUDE.test(valor) ? valor : null;
  } catch {
    return null;
  }
}

/** Guarda la llave y la vuelve a leer. Solo dice que sí si lo leído es idéntico. */
export function guardarLlaveDeClaude(llave: string): boolean {
  const limpia = llave.trim();
  if (!FORMA_DE_LLAVE_DE_CLAUDE.test(limpia)) return false;
  try {
    Almacen.setItem(NOMBRE, limpia, OPCIONES);
    return Almacen.getItem(NOMBRE, OPCIONES) === limpia;
  } catch {
    return false;
  }
}

/** Quita la llave de este teléfono. */
export async function borrarLlaveDeClaude(): Promise<boolean> {
  try {
    await Almacen.deleteItemAsync(NOMBRE, OPCIONES);
    return leerLlaveDeClaude() === null;
  } catch {
    return false;
  }
}
