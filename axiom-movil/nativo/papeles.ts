// Elegir un papel del teléfono, o tomarle una foto, para guardarlo en la Biblioteca. Nemi no pide permiso de
// almacenamiento: el selector del sistema entrega solo el archivo que la persona elige. El permiso de cámara se pide
// hasta que se toca «Tomar una foto» (0.13.0) y solo sirve para eso.
// Un archivo de texto se lee aquí mismo. Una foto se lee dentro del teléfono (nativo/lector.ts). Un PDF, o una foto que
// se quiera releer mejor, solo se PREPARAN: no salen del teléfono hasta que la persona aprueba mandarlos a Claude.
import { File } from "expo-file-system";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Image } from "react-native";
import { LADO_DE_FOTO, MAXIMO_DE_FOTO, MAXIMO_DE_PDF, type ArchivoParaLeer } from "../nucleo/peticion";

export type PapelElegido =
  | { ok: true; nombre: string; clase: "texto"; texto: string }
  /** `uri` (solo en fotos): la foto lista para leerla dentro del teléfono. */
  | { ok: true; nombre: string; clase: "pdf" | "foto"; archivo: ArchivoParaLeer; bytes: number; uri?: string }
  | { ok: false; motivo: "cancelado" | "error" | "grande" | "desconocido" | "sin_permiso" };

const MAXIMO_DE_TEXTO = 2 * 1024 * 1024;
const ES_TEXTO = /\.(txt|md|csv|tsv|json|log|rtf)$/i;
const ES_FOTO = /\.(jpe?g|png|webp|heic|heif)$/i;
/** El ancho con el que se lee una foto dentro del teléfono: letras chicas legibles sin llenar la memoria. */
const LADO_PARA_LEER = 2400;

/** ¿La foto es más ancha que lo que se lee? Cuando no se sabe su ancho se mide; si no se puede medir, vale `siNoSeSabe`. */
async function esAncha(uri: string, siNoSeSabe: boolean): Promise<boolean> {
  try {
    const { width } = await Image.getSize(uri);
    return width > 0 ? width > LADO_PARA_LEER : siNoSeSabe;
  } catch {
    return siNoSeSabe;
  }
}

/**
 * Una foto lista para las dos lecturas: una copia para leerla aquí (`uri`) y otra, más chica, por si la persona
 * aprueba mandarla a Claude (`archivo`). Una foto chica no se agranda: `pesada` solo debe ser cierto si la foto es
 * más ancha que `LADO_PARA_LEER` (el cambio de tamaño agranda sin preguntar).
 */
async function prepararFoto(origen: string, nombre: string, pesada: boolean): Promise<PapelElegido> {
  const paraLeer = await manipulateAsync(origen, pesada ? [{ resize: { width: LADO_PARA_LEER } }] : [], { compress: 0.9, format: SaveFormat.JPEG });
  // Se achica y se pasa a JPEG: pesa menos, cuesta menos y se lee igual.
  const achicada = await manipulateAsync(paraLeer.uri, paraLeer.width > LADO_DE_FOTO ? [{ resize: { width: LADO_DE_FOTO } }] : [], { compress: 0.82, format: SaveFormat.JPEG, base64: true });
  if (!achicada.base64) return { ok: false, motivo: "error" };
  const bytes = Math.floor((achicada.base64.length * 3) / 4);
  if (bytes > MAXIMO_DE_FOTO) return { ok: false, motivo: "grande" };
  return { ok: true, nombre, clase: "foto", archivo: { clase: "foto", tipo: "image/jpeg", base64: achicada.base64 }, bytes, uri: paraLeer.uri };
}

const nombreDeFoto = (): string => "Foto";

/** Abre la cámara del teléfono. El permiso se pide aquí, la primera vez. */
export async function tomarFoto(): Promise<PapelElegido> {
  try {
    const permiso = await ImagePicker.requestCameraPermissionsAsync();
    if (!permiso.granted) return { ok: false, motivo: "sin_permiso" };
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 1 });
    const foto = r.canceled ? null : r.assets[0];
    if (!foto) return { ok: false, motivo: "cancelado" };
    return await prepararFoto(foto.uri, nombreDeFoto(), foto.width > LADO_PARA_LEER);
  } catch {
    return { ok: false, motivo: "error" };
  }
}

/** Abre el selector de fotos del sistema (no pide permiso: entrega solo la foto elegida). */
export async function elegirFoto(): Promise<PapelElegido> {
  try {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 });
    const foto = r.canceled ? null : r.assets[0];
    if (!foto) return { ok: false, motivo: "cancelado" };
    return await prepararFoto(foto.uri, foto.fileName ? foto.fileName.replace(/\.[a-z0-9]{2,5}$/i, "") : nombreDeFoto(), foto.width > LADO_PARA_LEER);
  } catch {
    return { ok: false, motivo: "error" };
  }
}

/** Una foto que otra app compartió con Nemi (0.15.0): ya es una copia en la carpeta temporal de Nemi. */
export async function fotoCompartida(uri: string): Promise<PapelElegido> {
  try {
    // Una captura de pantalla compartida suele ser angosta: se mide antes, para no agrandarla (0.16.0).
    return await prepararFoto(uri, nombreDeFoto(), await esAncha(uri, true));
  } catch {
    return { ok: false, motivo: "error" };
  }
}

export async function elegirPapel(): Promise<PapelElegido> {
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
    const nombre = archivo.name || "Papel";
    const tipo = (archivo.type || "").toLowerCase();
    if (tipo === "application/pdf" || /\.pdf$/i.test(nombre)) {
      if (archivo.size > MAXIMO_DE_PDF) return { ok: false, motivo: "grande" };
      return { ok: true, nombre, clase: "pdf", archivo: { clase: "pdf", tipo: "application/pdf", base64: await archivo.base64() }, bytes: archivo.size };
    }
    if (tipo.startsWith("image/") || ES_FOTO.test(nombre)) {
      // Se mide su ancho; si no se puede, una foto que pesa más de 1.5 MB se trata como grande.
      return await prepararFoto(archivo.uri, nombre, await esAncha(archivo.uri, archivo.size > 1_500_000));
    }
    if (tipo.startsWith("text/") || ES_TEXTO.test(nombre)) {
      if (archivo.size > MAXIMO_DE_TEXTO) return { ok: false, motivo: "grande" };
      return { ok: true, nombre, clase: "texto", texto: await archivo.text() };
    }
    return { ok: false, motivo: "desconocido" };
  } catch {
    return { ok: false, motivo: "error" };
  }
}
