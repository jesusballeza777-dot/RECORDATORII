// La geometría del anillo del día, sin React ni teléfono: así una prueba puede medirla (MV25).
// Un arco se dice en grados: 0 es arriba y se avanza en el sentido del reloj.
import { CLASES, type Clase } from "../nucleo/clases.ts";

/** Una cosa del día en el anillo: de qué clase es y si ya se cumplió. */
export interface Segmento {
  clase: Clase;
  hecho: boolean;
}

export interface Arco {
  desde: number;
  hasta: number;
  /** null = el aro vacío de cuando no hay nada. */
  clase: Clase | null;
  lleno: boolean;
  /** false en el modo proporcional: ahí lo cumplido y lo que falta de una clase van pegados, con punta recta. */
  suelto: boolean;
}

/** Hasta cuántas cosas se dibuja un segmento por cosa. Con más, el aro es proporcional por clase. */
export const MAXIMO_DE_SEGMENTOS = 12;
/** Los grados de hueco entre un segmento y el siguiente. */
export const HUECO_ENTRE_SEGMENTOS = 6;

/**
 * Los arcos del anillo.
 * - Sin cosas: un aro completo, vacío y sin clase.
 * - De 1 a 12: un arco por cosa, todos iguales, en el orden recibido, con hueco entre ellos (uno solo ocupa todo el aro).
 * - Más de 12: una parte por clase (en el orden de CLASES) según cuántas cosas tiene; dentro de su parte, primero lo
 *   cumplido y luego lo que falta, pegados.
 */
export function arcosDe(segmentos: readonly Segmento[]): Arco[] {
  const n = segmentos.length;
  if (n === 0) return [{ desde: 0, hasta: 360, clase: null, lleno: false, suelto: false }];
  if (n === 1) return [{ desde: 0, hasta: 360, clase: segmentos[0]!.clase, lleno: segmentos[0]!.hecho, suelto: false }];
  if (n <= MAXIMO_DE_SEGMENTOS) {
    const paso = 360 / n;
    return segmentos.map((s, i) => ({ desde: i * paso + HUECO_ENTRE_SEGMENTOS / 2, hasta: (i + 1) * paso - HUECO_ENTRE_SEGMENTOS / 2, clase: s.clase, lleno: s.hecho, suelto: true }));
  }
  const grupos = CLASES.map((c) => {
    const suyos = segmentos.filter((s) => s.clase === c.clave);
    return { clase: c.clave, total: suyos.length, hechos: suyos.filter((s) => s.hecho).length };
  }).filter((g) => g.total > 0);
  if (grupos.length === 1) {
    const g = grupos[0]!;
    const corte = (360 * g.hechos) / g.total;
    const arcos: Arco[] = [];
    if (g.hechos > 0) arcos.push({ desde: 0, hasta: corte, clase: g.clase, lleno: true, suelto: false });
    if (g.hechos < g.total) arcos.push({ desde: corte, hasta: 360, clase: g.clase, lleno: false, suelto: false });
    return arcos;
  }
  const util = 360 - HUECO_ENTRE_SEGMENTOS * grupos.length;
  const arcos: Arco[] = [];
  let desde = HUECO_ENTRE_SEGMENTOS / 2;
  for (const g of grupos) {
    const ancho = (util * g.total) / n;
    const corte = desde + (ancho * g.hechos) / g.total;
    if (g.hechos > 0) arcos.push({ desde, hasta: corte, clase: g.clase, lleno: true, suelto: false });
    if (g.hechos < g.total) arcos.push({ desde: corte, hasta: desde + ancho, clase: g.clase, lleno: false, suelto: false });
    desde += ancho + HUECO_ENTRE_SEGMENTOS;
  }
  return arcos;
}

const punto = (cx: number, cy: number, r: number, grados: number): string => {
  const a = ((grados - 90) * Math.PI) / 180;
  return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
};

/**
 * El trazo (el `d` de un <Path>) de un arco de círculo, de `desde` a `hasta` grados. Un aro completo se traza en dos
 * mitades, porque un solo arco de 360 grados empieza y termina en el mismo punto y no se dibuja.
 */
export function trazoDeArco(cx: number, cy: number, r: number, desde: number, hasta: number): string {
  if (hasta - desde >= 359.99) return `M ${punto(cx, cy, r, 0)} A ${r} ${r} 0 1 1 ${punto(cx, cy, r, 180)} A ${r} ${r} 0 1 1 ${punto(cx, cy, r, 360)}`;
  return `M ${punto(cx, cy, r, desde)} A ${r} ${r} 0 ${hasta - desde > 180 ? 1 : 0} 1 ${punto(cx, cy, r, hasta)}`;
}
