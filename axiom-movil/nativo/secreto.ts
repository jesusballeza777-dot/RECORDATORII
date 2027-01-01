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

// --- La contraseña del respaldo automático (0.13.0) ---
// Para que Nemi pueda cifrar el respaldo de cada semana sin preguntar, la contraseña que el dueño eligió se queda en
// este mismo almacén seguro. Igual que la llave de Claude: no va a la base, ni a un respaldo, ni a un registro.
const NOMBRE_DE_RESPALDO = "nemi.respaldo.clave.v1";

export function leerClaveDeRespaldo(): string | null {
  try {
    return Almacen.getItem(NOMBRE_DE_RESPALDO, OPCIONES) || null;
  } catch {
    return null;
  }
}

/** Guarda la contraseña y la vuelve a leer. Solo dice que sí si lo leído es idéntico. */
export function guardarClaveDeRespaldo(clave: string): boolean {
  try {
    Almacen.setItem(NOMBRE_DE_RESPALDO, clave, OPCIONES);
    return Almacen.getItem(NOMBRE_DE_RESPALDO, OPCIONES) === clave;
  } catch {
    return false;
  }
}

export async function borrarClaveDeRespaldo(): Promise<boolean> {
  try {
    await Almacen.deleteItemAsync(NOMBRE_DE_RESPALDO, OPCIONES);
    return leerClaveDeRespaldo() === null;
  } catch {
    return false;
  }
}
