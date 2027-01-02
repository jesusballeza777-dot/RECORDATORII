// De un dibujo de cuadritos (nucleo/criaturas.ts) a lo que se pinta: la cara según el ánimo y los tramos de color.
// Regla pura: no conoce React ni colores del tema.
import type { Animo } from "./companero.ts";

export interface Tramo {
  x: number;
  y: number;
  ancho: number;
  color: string;
}

/** La lágrima del compañero triste: azul, bajo un ojo (una gota de siete cuadritos en los dibujos de 64). */
export const COLOR_DE_LAGRIMA = "#6FB7E0";

const NO_ES_PIEL = new Set([".", "K", "E", "W", "e", "P", "T"]);
/** Lo que forma un ojo: la pupila «E», el iris «e» y los brillos «W». */
const DE_OJO = new Set(["E", "W", "e"]);

/** Cómo se le ve la cara: los cuatro ánimos, más «cansado» (ojos a medio cerrar) y «parpadeo» (un instante con los ojos cerrados). */
export type Cara = Animo | "cansado" | "parpadeo";

export interface Ojo {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/**
 * Los ojos de un dibujo: cada grupo de «E» (con su iris «e» y sus brillos «W» pegados) es un ojo. Sirve igual para
 * los dibujos de 64×64, donde es un bloque redondeado de 4 a 6 por 6 a 8, que para los de 32 y 16 de antes.
 */
export function ojosDe(filas: readonly string[]): Ojo[] {
  const visto = new Set<string>();
  const ojos: Ojo[] = [];
  const es = (x: number, y: number): boolean => DE_OJO.has(filas[y]?.[x] ?? ".");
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
 * - dormido: sin chapitas y con los ojos cerrados (un arco: la raya de abajo con sus puntas hacia arriba).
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
    const cerrado = cara === "dormido" || cara === "parpadeo";
    // En los dibujos de 64 un ojo cerrado es un arco (la raya de abajo y sus dos puntas hacia arriba); en los chicos, una raya.
    const arco = cerrado && alto >= 6 && o.x1 - o.x0 >= 3;
    // Cuántos renglones de arriba se tapan con el párpado: todos menos el de abajo al dormir o parpadear; la mitad al cansarse.
    const tapados = cerrado ? alto - 1 : cara === "cansado" ? Math.max(1, Math.floor(alto / 2)) : 0;
    for (let y = o.y0; y <= o.y1; y++)
      for (let x = o.x0; x <= o.x1; x++) {
        if (arco) {
          const raya = y === o.y1 && x > o.x0 && x < o.x1;
          const punta = y === o.y1 - 1 && (x === o.x0 || x === o.x1);
          if (raya || punta) m[y]![x] = "E";
          else if (DE_OJO.has(en(x, y))) m[y]![x] = piel(x, o.y0 - 1);
          continue;
        }
        if (!DE_OJO.has(en(x, y))) continue;
        if (y < o.y0 + tapados) m[y]![x] = piel(x, o.y0 - 1);
        else if (tapados && en(x, y) !== "E") m[y]![x] = "E"; // un ojo entrecerrado no brilla
      }
  }
  if (cara === "triste" && ojos.length) {
    const o = ojos[0]!;
    const cae = (x: number, y: number): void => {
      if (![".", "K", "E", "e", "W"].includes(en(x, y))) m[y]![x] = "T";
    };
    if (filas.length >= 64) {
      // Una gota bajo el ojo izquierdo: la punta arriba y tres renglones de dos.
      cae(o.x0 + 1, o.y1 + 2);
      for (let y = o.y1 + 3; y <= o.y1 + 5; y++) for (let x = o.x0 + 1; x <= o.x0 + 2; x++) cae(x, y);
    } else for (let y = o.y1 + 1; y <= o.y1 + (filas.length > 16 ? 2 : 1); y++) cae(o.x0, y);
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

/**
 * El mismo dibujo a la mitad de cuadritos por lado (de 64 a 32): la rejilla en la que se acomoda la ropa. Cada bloque
 * de 2 × 2 se vuelve un cuadrito: ojo si trae ojo, vacío si casi no trae nada, y si no, su letra más repetida.
 */
export function reducir(filas: readonly string[]): string[] {
  const salida: string[] = [];
  for (let y = 0; y + 1 < filas.length; y += 2) {
    let fila = "";
    for (let x = 0; x + 1 < filas[y]!.length; x += 2) {
      const bloque = [filas[y]![x]!, filas[y]![x + 1]!, filas[y + 1]![x]!, filas[y + 1]![x + 1]!];
      const llenos = bloque.filter((l) => l !== ".");
      if (bloque.includes("W")) fila += "W";
      else if (bloque.some((l) => l === "E" || l === "e")) fila += "E";
      else if (llenos.length < 2) fila += ".";
      else {
        const veces = new Map<string, number>();
        for (const l of llenos) veces.set(l, (veces.get(l) ?? 0) + 1);
        fila += [...veces.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]![0];
      }
    }
    salida.push(fila);
  }
  return salida;
}

/**
 * Los tramos juntos por color, cada color como un solo trazo de SVG. Pintar un compañero de 64 × 64 o una escena de
 * 160 × 104 cuesta así una docena de figuras y no cientos: en el teléfono se nota. El orden de los colores es el de
 * su primera aparición; como ningún cuadrito se encima con otro dentro del mismo dibujo, el resultado es idéntico.
 */
export function trazosDe(tramos: readonly Tramo[]): { color: string; d: string }[] {
  const porColor = new Map<string, string[]>();
  for (const t of tramos) {
    let lista = porColor.get(t.color);
    if (!lista) porColor.set(t.color, (lista = []));
    lista.push(`M${t.x} ${t.y}h${t.ancho}v1h-${t.ancho}z`);
  }
  return [...porColor].map(([color, partes]) => ({ color, d: partes.join("") }));
}
