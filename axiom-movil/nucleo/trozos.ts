// De un papel (una lista de páginas de texto) a trozos chicos que se pueden buscar y citar con su página.
// Regla pura: el mismo papel da siempre los mismos trozos. Sin React, sin reloj y sin base.

/** Cuántas letras lleva, más o menos, cada trozo: lo bastante para dar contexto y lo bastante poco para citar justo. */
export const LARGO_DE_TROZO = 700;
/** Topes de un papel: más que esto no es un papel de una persona, es un libro. */
export const MAXIMO_DE_PAGINAS = 200;
export const MAXIMO_DE_LETRAS = 600_000;
export const TITULO_DE_PAPEL_MAXIMO = 120;

export interface TrozoNuevo {
  /** Orden dentro del papel, desde 1. */
  n: number;
  /** Página de la que salió, desde 1. */
  pagina: number;
  texto: string;
}

/** Deja una página legible: saltos de línea parejos, sin caracteres de control y sin renglones vacíos de sobra. */
export function limpiarPagina(t: string): string {
  return t
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

/** Parte un texto largo en frases, sin perder ni una letra que no sea espacio. */
export function frasesDe(texto: string): string[] {
  return texto
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((f) => f.trim())
    .filter(Boolean);
}

function partirFraseLarga(frase: string, largo: number): string[] {
  const salida: string[] = [];
  let resto = frase;
  while (resto.length > largo) {
    const corte = resto.lastIndexOf(" ", largo);
    const hasta = corte > largo / 2 ? corte : largo;
    salida.push(resto.slice(0, hasta).trim());
    resto = resto.slice(hasta).trim();
  }
  if (resto) salida.push(resto);
  return salida;
}

/**
 * Los trozos de un papel. Cada trozo es de una sola página; se llena con párrafos completos y, si un párrafo no cabe,
 * con frases completas. Una página en blanco no da trozos, pero conserva su número: la cita sigue diciendo la página real.
 */
export function trocear(paginas: readonly string[], largo: number = LARGO_DE_TROZO): TrozoNuevo[] {
  const salida: TrozoNuevo[] = [];
  paginas.forEach((cruda, i) => {
    const pagina = i + 1;
    let actual = "";
    const cerrar = (): void => {
      if (actual.trim()) salida.push({ n: salida.length + 1, pagina, texto: actual.trim() });
      actual = "";
    };
    for (const parrafo of limpiarPagina(cruda).split(/\n{2,}/)) {
      const p = parrafo.trim();
      if (!p) continue;
      const piezas = p.length <= largo ? [p] : frasesDe(p).flatMap((f) => (f.length > largo ? partirFraseLarga(f, largo) : [f]));
      for (const pieza of piezas) {
        if (actual && actual.length + 1 + pieza.length > largo) cerrar();
        actual = actual ? `${actual}${piezas.length > 1 ? " " : "\n"}${pieza}` : pieza;
      }
    }
    cerrar();
  });
  return salida;
}

/** Cuántas letras tiene un papel, contando sus páginas ya limpias. */
export const letrasDe = (paginas: readonly string[]): number => paginas.reduce((s, p) => s + limpiarPagina(p).length, 0);

/** Un título para un papel que llegó sin nombre: su primer renglón con algo escrito, recortado. */
export function tituloSugerido(paginas: readonly string[]): string {
  for (const p of paginas)
    for (const renglon of limpiarPagina(p).split("\n")) {
      const r = renglon.replace(/\s+/g, " ").trim();
      if (r.length >= 3) return r.length > 60 ? `${r.slice(0, 57).trimEnd()}…` : r;
    }
  return "Papel sin título";
}
