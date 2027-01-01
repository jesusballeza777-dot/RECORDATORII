// Elegir un papel del teléfono para guardarlo en la Biblioteca. Nemi no pide permiso de almacenamiento ni de cámara:
// el selector del sistema entrega solo el archivo que la persona elige (la foto se toma antes, con la cámara del teléfono).
// Un archivo de texto se lee aquí mismo. Un PDF o una foto solo se PREPARAN: no salen del teléfono hasta que la persona
// aprueba mandarlos a leer con Claude (pantallas/NuevoPapel.tsx).
import { File } from "expo-file-system";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { LADO_DE_FOTO, MAXIMO_DE_FOTO, MAXIMO_DE_PDF, type ArchivoParaLeer } from "../nucleo/peticion";

export type PapelElegido =
  | { ok: true; nombre: string; clase: "texto"; texto: string }
  | { ok: true; nombre: string; clase: "pdf" | "foto"; archivo: ArchivoParaLeer; bytes: number }
  | { ok: false; motivo: "cancelado" | "error" | "grande" | "desconocido" };

const MAXIMO_DE_TEXTO = 2 * 1024 * 1024;
const ES_TEXTO = /\.(txt|md|csv|tsv|json|log|rtf)$/i;
const ES_FOTO = /\.(jpe?g|png|webp|heic|heif)$/i;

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
      // Se achica y se pasa a JPEG: pesa menos, cuesta menos y se lee igual. Una foto chica no se agranda.
      const achicada = await manipulateAsync(archivo.uri, archivo.size > 500_000 ? [{ resize: { width: LADO_DE_FOTO } }] : [], { compress: 0.82, format: SaveFormat.JPEG, base64: true });
      if (!achicada.base64) return { ok: false, motivo: "error" };
      const bytes = Math.floor((achicada.base64.length * 3) / 4);
      if (bytes > MAXIMO_DE_FOTO) return { ok: false, motivo: "grande" };
      return { ok: true, nombre, clase: "foto", archivo: { clase: "foto", tipo: "image/jpeg", base64: achicada.base64 }, bytes };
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
