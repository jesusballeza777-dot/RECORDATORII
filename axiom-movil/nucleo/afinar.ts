// Más definición para los dibujos chicos (0.16.0). Los compañeros y los premios ya vienen dibujados a 64 y a 32; la
// ropa y los muebles siguen hechos en la rejilla de 32. Aquí se les dobla el tamaño redondeando las escaleras (como
// lo haría quien los vuelve a dibujar) y se les adelgaza el contorno a un cuadrito, para que todo se vea del mismo trazo.
// Regla pura: no conoce React ni colores del tema.
import type { Tramo } from "./pixeles.ts";

/** Un dibujo ya en colores: renglones de arriba a abajo; null es transparente. */
export type Malla = (string | null)[][];

const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

/** De un color hacia otro: 0 deja el primero y 1 da el segundo. */
export function mezclar(a: string, b: string, t: number): string {
  const x = rgb(a);
  const y = rgb(b);
  return `#${x.map((v, i) => Math.round(v + (y[i]! - v) * t).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/** Los tramos, pintados en orden sobre una malla vacía (los de después tapan a los de antes, igual que en pantalla). */
export function mallaDe(tramos: readonly Tramo[], ancho: number, alto: number): Malla {
  const m: Malla = Array.from({ length: alto }, () => Array<string | null>(ancho).fill(null));
  for (const t of tramos) for (let x = Math.max(0, t.x); x < Math.min(ancho, t.x + t.ancho); x++) if (t.y >= 0 && t.y < alto) m[t.y]![x] = t.color;
  return m;
}

/** De vuelta a tramos: cuadritos seguidos del mismo color, unidos por renglón. */
export function tramosDeMalla(m: Malla, dx = 0, dy = 0): Tramo[] {
  const salida: Tramo[] = [];
  m.forEach((fila, y) => {
    let x = 0;
    while (x < fila.length) {
      const color = fila[x];
      let fin = x + 1;
      while (fin < fila.length && fila[fin] === color) fin++;
      if (color) salida.push({ x: x + dx, y: y + dy, ancho: fin - x, color });
      x = fin;
    }
  });
  return salida;
}

/**
 * El doble de cuadritos por lado, redondeando las esquinas de las escaleras (la regla «Scale2x»): una diagonal de
 * escalones de 1 queda como diagonal de escalones de 1 en la rejilla fina, no como escalones de 2.
 */
export function doble(m: Malla): Malla {
  const alto = m.length;
  const ancho = m[0]?.length ?? 0;
  const en = (x: number, y: number): string | null => (y >= 0 && y < alto && x >= 0 && x < ancho ? m[y]![x]! : null);
  const salida: Malla = Array.from({ length: alto * 2 }, () => Array<string | null>(ancho * 2).fill(null));
  for (let y = 0; y < alto; y++)
    for (let x = 0; x < ancho; x++) {
      const p = en(x, y);
      const a = en(x, y - 1);
      const b = en(x + 1, y);
      const c = en(x - 1, y);
      const d = en(x, y + 1);
      salida[2 * y]![2 * x] = c === a && c !== d && a !== b ? a : p;
      salida[2 * y]![2 * x + 1] = a === b && a !== c && b !== d ? b : p;
      salida[2 * y + 1]![2 * x] = d === c && d !== b && c !== a ? c : p;
      salida[2 * y + 1]![2 * x + 1] = b === d && b !== a && d !== c ? d : p;
    }
  return salida;
}

const OCHO: readonly (readonly [number, number])[] = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]];

/**
 * El contorno, de dos cuadritos a uno. Al doblar un dibujo su contorno queda de dos; aquí el cuadrito de afuera se
 * queda y el de adentro toma el color de lo que tiene junto, oscurecido: se lee como sombra del borde. Las rayas de
 * adentro (una boca, una duela) se quedan de un cuadrito, con su sombra abajo o a la derecha.
 */
export function adelgazar(m: Malla, contornos: ReadonlySet<string>): Malla {
  const alto = m.length;
  const ancho = m[0]?.length ?? 0;
  const en = (x: number, y: number): string | null => (y >= 0 && y < alto && x >= 0 && x < ancho ? m[y]![x]! : null);
  const esContorno = (x: number, y: number): boolean => {
    const c = en(x, y);
    return c !== null && contornos.has(c);
  };
  const deAfuera = (x: number, y: number): boolean => esContorno(x, y) && OCHO.some(([dx, dy]) => en(x + dx, y + dy) === null);
  const relleno = (x: number, y: number): string | null => {
    for (const [dx, dy] of OCHO) {
      const c = en(x + dx, y + dy);
      if (c !== null && !contornos.has(c)) return c;
    }
    return null;
  };
  const salida: Malla = m.map((f) => [...f]);
  for (let y = 0; y < alto; y++)
    for (let x = 0; x < ancho; x++) {
      if (!esContorno(x, y) || deAfuera(x, y)) continue;
      const propio = en(x, y)!;
      if (OCHO.some(([dx, dy]) => deAfuera(x + dx, y + dy))) {
        const junto = relleno(x, y);
        if (junto) salida[y]![x] = mezclar(junto, propio, 0.45);
        continue;
      }
      const abajo = en(x, y + 1);
      const derecha = en(x + 1, y);
      if (esContorno(x, y - 1) && abajo !== null && !contornos.has(abajo)) salida[y]![x] = mezclar(abajo, propio, 0.45);
      else if (esContorno(x - 1, y) && derecha !== null && !contornos.has(derecha)) salida[y]![x] = mezclar(derecha, propio, 0.45);
    }
  return salida;
}

/** Tramos de una rejilla de `ancho` × `alto`, al doble de definición: doblados, con el contorno adelgazado. */
export function afinar(tramos: readonly Tramo[], ancho: number, alto: number, contornos: ReadonlySet<string> = new Set()): Tramo[] {
  const fina = doble(mallaDe(tramos, ancho, alto));
  return tramosDeMalla(contornos.size ? adelgazar(fina, contornos) : fina);
}
