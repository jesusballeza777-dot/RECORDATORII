// Archivos del teléfono, solo para el respaldo: guardar un archivo en la carpeta que la persona elija y leer el que elija.
// Nemi no pide permiso de almacenamiento: es el propio sistema quien abre su selector y entrega solo esa carpeta o ese archivo.
import { getRandomBytes } from "expo-crypto";
import { Directory, File } from "expo-file-system";

/** Bytes al azar del sistema, para la sal y el nonce del cifrado. */
export const azar = (n: number): Uint8Array => getRandomBytes(n);

export type Guardado = { ok: true; nombre: string } | { ok: false; motivo: "cancelado" | "error" };
export type Elegido = { ok: true; nombre: string; texto: string } | { ok: false; motivo: "cancelado" | "error" | "grande" };

/** Un respaldo de años de uso pesa pocos MB. Más que esto no es un respaldo de Nemi. */
const MAXIMO = 64 * 1024 * 1024;

/**
 * Pide una carpeta y escribe ahí el archivo. Después lo vuelve a leer: solo dice que quedó guardado si lo leído es
 * idéntico a lo escrito.
 */
export async function guardarArchivo(nombre: string, texto: string): Promise<Guardado> {
  let carpeta: Directory;
  try {
    carpeta = await Directory.pickDirectoryAsync();
  } catch {
    return { ok: false, motivo: "cancelado" };
  }
  try {
    const archivo = carpeta.createFile(nombre, "application/octet-stream");
    archivo.write(texto);
    if ((await archivo.text()) !== texto) return { ok: false, motivo: "error" };
    return { ok: true, nombre: archivo.name || nombre };
  } catch {
    return { ok: false, motivo: "error" };
  }
}

export type CarpetaElegida = { ok: true; direccion: string } | { ok: false; motivo: "cancelado" | "error" };

/**
 * Pide una carpeta para el respaldo automático. Android deja el permiso de esa carpeta (y solo de esa) guardado para
 * esta app, así que después se puede escribir ahí sin volver a preguntar. Nemi sigue sin permiso de almacenamiento.
 */
export async function elegirCarpeta(): Promise<CarpetaElegida> {
  try {
    const carpeta = await Directory.pickDirectoryAsync();
    return carpeta.uri ? { ok: true, direccion: carpeta.uri } : { ok: false, motivo: "error" };
  } catch {
    return { ok: false, motivo: "cancelado" };
  }
}

/** Escribe el archivo en una carpeta ya elegida y lo vuelve a leer: solo dice que quedó si lo leído es idéntico. */
export async function guardarEnCarpeta(direccion: string, nombre: string, texto: string): Promise<Guardado> {
  try {
    const archivo = new Directory(direccion).createFile(nombre, "application/octet-stream");
    archivo.write(texto);
    if ((await archivo.text()) !== texto) return { ok: false, motivo: "error" };
    return { ok: true, nombre: archivo.name || nombre };
  } catch {
    return { ok: false, motivo: "error" };
  }
}

/** Pide un archivo y entrega su texto. */
export async function elegirArchivo(): Promise<Elegido> {
  let archivo: File;
  try {
    const elegido = await File.pickFileAsync();
    const uno = Array.isArray(elegido) ? elegido[0] : elegido;
    if (!uno) return { ok: false, motivo: "cancelado" };
    archivo = uno;
  } catch {
    return { ok: false, motivo: "cancelado" };
  }
  try {
    if (archivo.size > MAXIMO) return { ok: false, motivo: "grande" };
    return { ok: true, nombre: archivo.name, texto: await archivo.text() };
  } catch {
    return { ok: false, motivo: "error" };
  }
}

/** Dónde queda el archivo, dicho para esta plataforma. */
export const DONDE_QUEDA = "en la carpeta que elijas";
