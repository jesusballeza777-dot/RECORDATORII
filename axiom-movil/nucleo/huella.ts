// La huella de un texto: 64 letras que cambian por completo si el texto cambia en una sola coma (SHA-256).
// Sirve para tres cosas: saber si un papel ya está guardado, no dejar el texto entero de un papel en el historial,
// y comprobar que lo que la persona aprobó es exactamente lo que se va a guardar. Sin React, sin reloj y sin base.
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { aUtf8 } from "./cofre.ts";

export const huellaDe = (texto: string): string => bytesToHex(sha256(aUtf8(texto)));

/** El mismo objeto da siempre el mismo texto: las llaves se ordenan. Lo indefinido no cuenta. */
export function textoEstable(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return `[${v.map(textoEstable).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${textoEstable(o[k])}`)
    .join(",")}}`;
}

/** La huella de un objeto, sin importar en qué orden vengan sus llaves. */
export const huellaDeObjeto = (v: unknown): string => huellaDe(textoEstable(v));
