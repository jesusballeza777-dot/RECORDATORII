// De lo que lee el teléfono en una foto a renglones de texto. El lector entrega líneas sueltas con el lugar que ocupan;
// en un recibo el rótulo («LÍMITE DE PAGO») y su dato («20 ENE 27») suelen venir en columnas distintas, así que aquí se
// vuelven a juntar las que están a la misma altura, de izquierda a derecha. Regla pura: sin React, sin reloj y sin base.

export interface LineaLeida {
  texto: string;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

/** Con menos letras que estas, la foto no se dio por leída. */
export const LETRAS_MINIMAS = 12;

/** Qué tan juntos deben estar los centros de dos líneas (en partes de su altura) para ser el mismo renglón. */
const TOLERANCIA = 0.55;

/** Los renglones de una foto, de arriba abajo. Dentro de cada renglón, las piezas van de izquierda a derecha. */
export function renglonesDe(lineas: readonly LineaLeida[]): string[] {
  const utiles = lineas.map((l) => ({ ...l, texto: l.texto.replace(/\s+/g, " ").trim() })).filter((l) => l.texto);
  if (!utiles.length) return [];
  // Sin medidas no hay nada que acomodar: se respeta el orden en que llegaron.
  if (utiles.every((l) => !l.alto)) return utiles.map((l) => l.texto);
  const centro = (l: LineaLeida): number => l.y + l.alto / 2;
  const orden = [...utiles].sort((a, b) => centro(a) - centro(b) || a.x - b.x);
  const grupos: { centro: number; alto: number; lineas: LineaLeida[] }[] = [];
  for (const l of orden) {
    const g = grupos[grupos.length - 1];
    const alto = l.alto || g?.alto || 1;
    if (g && Math.abs(centro(l) - g.centro) <= TOLERANCIA * Math.min(g.alto, alto)) {
      g.lineas.push(l);
      g.centro = (g.centro * (g.lineas.length - 1) + centro(l)) / g.lineas.length;
      g.alto = Math.min(g.alto, alto);
    } else grupos.push({ centro: centro(l), alto, lineas: [l] });
  }
  return grupos.map((g) => g.lineas.sort((a, b) => a.x - b.x).map((l) => l.texto).join("  "));
}

/** El texto de una foto leída, un renglón por línea. */
export const textoDeFoto = (lineas: readonly LineaLeida[]): string => renglonesDe(lineas).join("\n");

/** ¿Se alcanzó a leer algo? Cuenta letras y números, no signos sueltos. */
export const seLeyoAlgo = (texto: string): boolean => (texto.match(/[\p{L}\p{N}]/gu) ?? []).length >= LETRAS_MINIMAS;
