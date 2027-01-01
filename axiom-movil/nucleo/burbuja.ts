// Dónde vive el compañero flotante. Cuentas puras: no conocen React ni la pantalla; reciben medidas y devuelven medidas.
//
// Vive pegado a una orilla (izquierda o derecha), dentro de una franja que nunca toca el encabezado, la barra de
// abajo ni el micrófono. Si aparece el mensaje con «Deshacer», `abajo` crece y el compañero se sube: nunca lo tapa.

/** El disco donde se para el compañero flotante. Más de 48 puntos: se toca sin esfuerzo. */
export const DISCO_DE_BURBUJA = 72;
/** Cuánto se separa de la orilla y de lo que tiene debajo. */
export const ORILLA_DE_BURBUJA = 10;
/** Lo que se deja libre arriba: el encabezado con «Regresar» y los botones de buscar y ajustes. */
export const TECHO_DE_BURBUJA = 64;

export type Lado = "izq" | "der";
export interface Lugar {
  lado: Lado;
  /** Altura dentro de la franja: 0 arriba, 1 abajo. */
  altura: number;
}

export interface Franja {
  /** Ancho y alto de la ventana. */
  ancho: number;
  alto: number;
  /** El margen seguro de arriba (la barra de estado). */
  arriba: number;
  /** Lo que ocupa abajo la barra con el micrófono, más el mensaje con «Deshacer» si está a la vista. */
  abajo: number;
  /** El ancho máximo de la columna de contenido: en una pantalla ancha, el compañero se queda junto a la columna. */
  columna: number;
}

const entre = (n: number, a: number, b: number): number => Math.max(a, Math.min(b, n));

/** Lo guardado («der:0.82») → lugar. Algo mal escrito vale por el lugar de fábrica: abajo a la derecha. */
export function leerLugar(texto: string): Lugar {
  const m = /^(izq|der):(0|1|0\.\d{1,3})$/.exec(texto);
  return m ? { lado: m[1] as Lado, altura: Number(m[2]) } : { lado: "der", altura: 1 };
}
export const escribirLugar = (l: Lugar): string => `${l.lado}:${Math.round(entre(l.altura, 0, 1) * 1000) / 1000}`;

const margenDe = (f: Franja): number => Math.max(0, (f.ancho - f.columna) / 2);
const techoDe = (f: Franja): number => f.arriba + TECHO_DE_BURBUJA;
const pisoDe = (f: Franja): number => Math.max(techoDe(f), f.alto - f.abajo - ORILLA_DE_BURBUJA - DISCO_DE_BURBUJA);

/** Dónde queda el disco (su esquina de arriba a la izquierda) para un lugar y una franja. */
export function sitioDe(l: Lugar, f: Franja): { x: number; y: number } {
  return {
    x: l.lado === "izq" ? margenDe(f) + ORILLA_DE_BURBUJA : f.ancho - margenDe(f) - ORILLA_DE_BURBUJA - DISCO_DE_BURBUJA,
    y: Math.round(techoDe(f) + entre(l.altura, 0, 1) * (pisoDe(f) - techoDe(f))),
  };
}

/** El lugar que corresponde a soltar el disco en (x, y): la orilla más cercana y su altura dentro de la franja. */
export function lugarDe(x: number, y: number, f: Franja): Lugar {
  const [techo, piso] = [techoDe(f), pisoDe(f)];
  return { lado: x + DISCO_DE_BURBUJA / 2 < f.ancho / 2 ? "izq" : "der", altura: piso > techo ? entre((y - techo) / (piso - techo), 0, 1) : 1 };
}

/** El ancho del globo: lo que queda de la columna junto al disco, hasta 300 puntos. */
export const anchoDelGlobo = (f: Franja): number => Math.min(300, f.ancho - 2 * margenDe(f) - DISCO_DE_BURBUJA - 2 * ORILLA_DE_BURBUJA - 8);

/** true si el disco queda en la mitad de abajo de su franja: entonces el globo crece hacia arriba. */
export const globoHaciaArriba = (y: number, f: Franja): boolean => y + DISCO_DE_BURBUJA / 2 > (f.alto - f.abajo + f.arriba) / 2;
