// La llave que cifra la base. Son 32 bytes al azar que se crean una sola vez y viven en el almacén seguro del teléfono
// (Keystore en Android, llavero en iOS). Nunca se escribe en la base, en un archivo, en un respaldo ni en un registro.
//
// A propósito SIN `requireAuthentication`: con esa opción el sistema invalida la llave cuando se agrega una huella
// nueva, y la base quedaría ilegible. Quién puede ABRIR la app se decide aparte (huella o PIN, más adelante);
// aquí solo se guarda con qué se cifra.
import { getRandomBytes } from "expo-crypto";
import * as Almacen from "expo-secure-store";
import { FORMA_DE_LA_LLAVE } from "../datos/apertura";

const NOMBRE = "axiom.base.llave.v1";
// En iOS: disponible después del primer desbloqueo y solo en este teléfono (no viaja en copias de iCloud).
const OPCIONES: Almacen.SecureStoreOptions = { keychainAccessible: Almacen.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

const aHex = (b: Uint8Array): string => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

/** La llave guardada, o null si este teléfono no tiene ninguna. Un fallo del almacén se lanza: no es lo mismo que «no hay». */
export function leerLlave(): string | null {
  const valor = Almacen.getItem(NOMBRE, OPCIONES);
  return valor && FORMA_DE_LA_LLAVE.test(valor) ? valor : null;
}

/** Crea la llave, la guarda y la vuelve a leer. Solo se da por buena si lo leído es idéntico a lo guardado. */
export function crearLlave(): string {
  if (leerLlave() !== null) throw new Error("Ya hay una llave guardada. No se crea otra encima.");
  const llave = aHex(getRandomBytes(32));
  Almacen.setItem(NOMBRE, llave, OPCIONES);
  if (Almacen.getItem(NOMBRE, OPCIONES) !== llave) throw new Error("El teléfono no guardó la llave de la base.");
  return llave;
}
