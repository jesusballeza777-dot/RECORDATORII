// Lo que otra app le comparte a Nemi (0.15.0): un texto (un mensaje, una dirección) o una foto (un recibo, una cita).
// Regla pura: sin React, sin reloj y sin teléfono. Lo que llega de otra app NO es de confianza: aquí se revisa su forma
// y se recorta, y la app lo lleva siempre a revisión. Nada que llegue así se guarda solo.

/** Un texto compartido más largo que esto se recorta: Nemi guarda pendientes y notas, no documentos. */
export const LARGO_DE_COMPARTIDO = 300;

export type Compartido = { clase: "texto"; texto: string; recortado: boolean } | { clase: "foto"; uri: string };

/**
 * Lee lo que entregó el teléfono. Devuelve null si no tiene la forma esperada: un texto vacío, una clase desconocida o
 * una foto que no sea la copia que Nemi dejó en su propia carpeta (`file://…/compartido-…`).
 */
export function leerCompartido(crudo: unknown): Compartido | null {
  if (typeof crudo !== "object" || crudo === null) return null;
  const c = crudo as { clase?: unknown; texto?: unknown; uri?: unknown };
  if (c.clase === "texto" && typeof c.texto === "string") {
    // Sin caracteres de control ni saltos: una sola línea, como si se hubiera escrito en el campo.
    const limpio = c.texto.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
    if (!limpio) return null;
    const recortado = limpio.length > LARGO_DE_COMPARTIDO;
    return { clase: "texto", texto: recortado ? limpio.slice(0, LARGO_DE_COMPARTIDO).trimEnd() : limpio, recortado };
  }
  if (c.clase === "foto" && typeof c.uri === "string" && /^file:\/\/\/[^?#]*\/compartido-[0-9]+\.(jpg|png|webp)$/.test(c.uri) && !c.uri.includes("..")) return { clase: "foto", uri: c.uri };
  return null;
}

/** Lo que se le dice a la persona al llegar algo de otra app. */
export function avisoDeCompartido(c: Compartido): string {
  if (c.clase === "foto") return "Llegó una foto desde otra app. Nemi la lee aquí, en tu teléfono, y tú decides si se guarda.";
  return c.recortado ? "Llegó un texto desde otra app. Era largo y se recortó. Revísalo: no se guarda nada hasta que lo confirmes." : "Llegó un texto desde otra app. Revísalo: no se guarda nada hasta que lo confirmes.";
}
