// El lector de fotos en la vista previa del navegador. Aquí no hay lector de verdad: una foto de mentira (las que dejan
// las pruebas o la demostración, ver papeles.web.ts) trae escrito en su dirección «lo que dice», y eso se entrega como
// si se hubiera leído. Dos o más espacios seguidos separan columnas, para ejercitar el armado de renglones.
// Una foto real elegida a mano en el navegador no se puede leer: se dice.
import type { LineaLeida } from "../nucleo/renglones";

export type Lectura = { ok: true; lineas: LineaLeida[] } | { ok: false; motivo: "sin_lector" | "error" };

export const PREFIJO_DE_FOTO = "previa:";

export const hayLector = (): boolean => true;

export function leerFoto(uri: string): Promise<Lectura> {
  if (!uri.startsWith(PREFIJO_DE_FOTO)) return Promise.resolve({ ok: false, motivo: "sin_lector" });
  const texto = decodeURIComponent(uri.slice(PREFIJO_DE_FOTO.length));
  if (texto === "@falla") return Promise.resolve({ ok: false, motivo: "error" });
  const lineas: LineaLeida[] = [];
  texto.split("\n").forEach((renglon, i) => {
    let x = 40;
    // Las columnas llegan revueltas a propósito: el lector de verdad tampoco las entrega en orden.
    const piezas = renglon.split(/\s{2,}|\t/).filter((p) => p.trim());
    piezas.forEach((p) => {
      lineas.push({ texto: p.trim(), x, y: 40 + i * 34 + (x > 40 ? 2 : 0), ancho: p.length * 11, alto: 24 });
      x += p.length * 11 + 60;
    });
  });
  return Promise.resolve({ ok: true, lineas: lineas.reverse() });
}
