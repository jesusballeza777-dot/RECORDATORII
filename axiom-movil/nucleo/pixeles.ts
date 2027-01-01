// De un dibujo de cuadritos (nucleo/criaturas.ts) a lo que se pinta: la cara según el ánimo y los tramos de color.
// Regla pura: no conoce React ni colores del tema.
import type { Animo } from "./companero.ts";

export interface Tramo {
  x: number;
  y: number;
  ancho: number;
  color: string;
}

/** La lágrima del compañero triste: un solo cuadrito azul bajo un ojo. */
export const COLOR_DE_LAGRIMA = "#6FB7E0";

const NO_ES_PIEL = new Set([".", "K", "E", "W", "P", "T"]);

/**
 * La misma criatura con otra cara:
 * - feliz y tranquilo: tal cual está dibujada (con chapitas).
 * - triste: sin chapitas y con una lágrima bajo el ojo izquierdo.
 * - dormido: sin chapitas y con los ojos cerrados (queda la raya de abajo de cada ojo).
 * Cada ojo está dibujado como dos «E», una encima de la otra.
 */
export function caraSegunAnimo(filas: readonly string[], animo: Animo): string[] {
  if (animo === "feliz" || animo === "tranquilo") return [...filas];
  const m = filas.map((f) => f.split(""));
  const en = (x: number, y: number): string => filas[y]?.[x] ?? ".";
  const piel = (x: number, y: number): string => (NO_ES_PIEL.has(en(x, y)) ? "A" : en(x, y));
  let lagrima: { x: number; y: number } | null = null;
  for (let y = 0; y < filas.length; y++)
    for (let x = 0; x < filas[y]!.length; x++) {
      const c = en(x, y);
      if (c === "P") m[y]![x] = "A";
      if (c !== "E") continue;
      const esArriba = en(x, y + 1) === "E";
      const esAbajo = en(x, y - 1) === "E";
      if (animo === "dormido" && esArriba) {
        m[y]![x] = piel(x, y - 1);
        // El brillo del ojo no tiene sentido con el ojo cerrado.
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [-1, 1], [1, 1], [-1, -1], [1, -1]] as const) if (en(x + dx, y + dy) === "W") m[y + dy]![x + dx] = piel(x, y - 1);
      }
      if (animo === "triste" && esAbajo && (!lagrima || x < lagrima.x)) lagrima = { x, y: y + 1 };
    }
  if (lagrima && en(lagrima.x, lagrima.y) !== "." && en(lagrima.x, lagrima.y) !== "K") m[lagrima.y]![lagrima.x] = "T";
  return m.map((f) => f.join(""));
}

/** Los cuadritos de un dibujo, unidos por renglón cuando son del mismo color: así se pintan pocos rectángulos. */
export function tramosDe(filas: readonly string[], colores: Readonly<Record<string, string>>): Tramo[] {
  const salida: Tramo[] = [];
  filas.forEach((fila, y) => {
    let x = 0;
    while (x < fila.length) {
      const letra = fila[x]!;
      let fin = x + 1;
      while (fin < fila.length && fila[fin] === letra) fin++;
      const color = letra === "T" ? COLOR_DE_LAGRIMA : colores[letra];
      if (letra !== "." && color) salida.push({ x, y, ancho: fin - x, color });
      x = fin;
    }
  });
  return salida;
}
