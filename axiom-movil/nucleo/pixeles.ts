// De un dibujo de cuadritos (nucleo/criaturas.ts) a lo que se pinta: la cara según el ánimo y los tramos de color.
// Regla pura: no conoce React ni colores del tema.
import type { Animo } from "./companero.ts";

export interface Tramo {
  x: number;
  y: number;
  ancho: number;
  color: string;
}

/** La lágrima del compañero triste: azul, bajo un ojo (un cuadrito en los dibujos de 16, dos en los de 32). */
export const COLOR_DE_LAGRIMA = "#6FB7E0";

const NO_ES_PIEL = new Set([".", "K", "E", "W", "P", "T"]);

/** Cómo se le ve la cara: los cuatro ánimos, más «cansado» (ojos a medio cerrar) y «parpadeo» (un instante con los ojos cerrados). */
export type Cara = Animo | "cansado" | "parpadeo";

export interface Ojo {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/**
 * Los ojos de un dibujo: cada grupo de «E» (con su brillo «W» pegado) es un ojo. Sirve igual para los dibujos de
 * 16×16, donde un ojo son dos «E» en vertical, que para los de 32×32, donde es un bloque de 2 o 3 por 3 o 4.
 */
export function ojosDe(filas: readonly string[]): Ojo[] {
  const visto = new Set<string>();
  const ojos: Ojo[] = [];
  const es = (x: number, y: number): boolean => filas[y]?.[x] === "E" || filas[y]?.[x] === "W";
  for (let y = 0; y < filas.length; y++)
    for (let x = 0; x < filas[y]!.length; x++) {
      if (filas[y]![x] !== "E" || visto.has(`${x},${y}`)) continue;
      const ojo: Ojo = { x0: x, x1: x, y0: y, y1: y };
      const cola: [number, number][] = [[x, y]];
      visto.add(`${x},${y}`);
      while (cola.length) {
        const [cx, cy] = cola.pop()!;
        ojo.x0 = Math.min(ojo.x0, cx);
        ojo.x1 = Math.max(ojo.x1, cx);
        ojo.y0 = Math.min(ojo.y0, cy);
        ojo.y1 = Math.max(ojo.y1, cy);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const k = `${cx + dx},${cy + dy}`;
          if (es(cx + dx, cy + dy) && !visto.has(k)) {
            visto.add(k);
            cola.push([cx + dx, cy + dy]);
          }
        }
      }
      ojos.push(ojo);
    }
  return ojos.sort((a, b) => a.x0 - b.x0);
}

/**
 * La misma criatura con otra cara:
 * - feliz y tranquilo: tal cual está dibujada (con chapitas).
 * - triste: sin chapitas y con una lágrima bajo el ojo izquierdo.
 * - dormido: sin chapitas y con los ojos cerrados (queda la raya de abajo de cada ojo).
 * - cansado: sin chapitas y con los ojos a medio cerrar.
 * - parpadeo: los ojos cerrados un instante; lo demás, igual.
 */
export function caraSegunAnimo(filas: readonly string[], cara: Cara): string[] {
  if (cara === "feliz" || cara === "tranquilo") return [...filas];
  const m = filas.map((f) => f.split(""));
  const en = (x: number, y: number): string => filas[y]?.[x] ?? ".";
  const piel = (x: number, y: number): string => (NO_ES_PIEL.has(en(x, y)) ? "A" : en(x, y));
  if (cara !== "parpadeo") for (let y = 0; y < m.length; y++) for (let x = 0; x < m[y]!.length; x++) if (m[y]![x] === "P") m[y]![x] = "A";
  const ojos = ojosDe(filas);
  for (const o of ojos) {
    const alto = o.y1 - o.y0 + 1;
    // Cuántos renglones de arriba se tapan con el párpado: todos menos el de abajo al dormir o parpadear; la mitad al cansarse.
    const tapados = cara === "dormido" || cara === "parpadeo" ? alto - 1 : cara === "cansado" ? Math.max(1, Math.floor(alto / 2)) : 0;
    for (let y = o.y0; y <= o.y1; y++)
      for (let x = o.x0; x <= o.x1; x++) {
        if (en(x, y) !== "E" && en(x, y) !== "W") continue;
        if (y < o.y0 + tapados) m[y]![x] = piel(x, o.y0 - 1);
        else if (tapados && en(x, y) === "W") m[y]![x] = "E"; // un ojo entrecerrado no brilla
      }
  }
  if (cara === "triste" && ojos.length) {
    const o = ojos[0]!;
    // La lágrima cae bajo el ojo izquierdo: un cuadrito en los dibujos chicos, dos en los grandes.
    for (let y = o.y1 + 1; y <= o.y1 + (filas.length > 16 ? 2 : 1); y++) if (en(o.x0, y) !== "." && en(o.x0, y) !== "K" && en(o.x0, y) !== "E") m[y]![o.x0] = "T";
  }
  return m.map((f) => f.join(""));
}

/**
 * Dónde se apoya la corona: a media cabeza (entre los dos ojos) y en el primer renglón pintado de esas columnas.
 * Así una oreja o una antena a un lado no la levanta. Sin ojos (no debería pasar) se usa el centro del dibujo.
 */
export function coronillaDe(filas: readonly string[]): { y: number; x: number } {
  const ojos = ojosDe(filas);
  const x = ojos.length >= 2 ? (ojos[0]!.x0 + ojos[ojos.length - 1]!.x1 + 1) / 2 : (filas[0]?.length ?? 0) / 2;
  const columnas = [Math.floor(x) - 1, Math.floor(x)];
  for (let y = 0; y < filas.length; y++) if (columnas.some((c) => (filas[y]?.[c] ?? ".") !== ".")) return { y, x };
  return { y: 0, x };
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
