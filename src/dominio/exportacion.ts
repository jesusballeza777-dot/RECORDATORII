// F06 · Exportar un informe a PDF y Excel (H06.4). Reglas puras: que texto es peligroso, como se llama el archivo
// y que caracteres no caben en un XML.

export const FORMATOS_DE_INFORME = ['pdf', 'xlsx'] as const;
export type FormatoDeInforme = (typeof FORMATOS_DE_INFORME)[number];

/** Asi empieza un texto que una hoja de calculo podria tomar por formula: = + - @, o un tabulador o salto antes. */
const EMPIEZA_COMO_FORMULA = /^[=+\-@\t\r\n]/;
export const pareceFormula = (texto: string): boolean => EMPIEZA_COMO_FORMULA.test(texto);
/** El texto, con un apostrofo delante si podria ejecutarse como formula. Lo demas queda igual. */
export const neutralizar = (texto: string): string => (pareceFormula(texto) ? `'${texto}` : texto);

/** Sin los caracteres de control que un XML no admite (ni mitades sueltas de un caracter doble). */
export const textoParaXml = (texto: string): string => texto
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
  .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
const ENTIDADES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Un texto listo para ir dentro de un XML o de una pagina: nada de el se lee como etiqueta. */
export const escaparXml = (texto: string): string => textoParaXml(texto).replace(/[&<>"']/g, (c) => ENTIDADES[c]!);

/** «AXIOM informe 2027-03 v1.pdf» o «AXIOM informe anual 2027 v2.xlsx». */
export const nombreDeArchivoDeInforme = (tipo: 'mensual' | 'anual', periodo: string, version: number, formato: FormatoDeInforme): string =>
  `AXIOM informe ${tipo === 'anual' ? 'anual ' : ''}${periodo} v${version}.${formato}`;
/** El mismo nombre con «(2)», «(3)»… antes de la extension, para no encimar un archivo que ya existe. */
export function nombreSinEncimar(nombre: string, existe: (nombre: string) => boolean): string {
  if (!existe(nombre)) return nombre;
  const punto = nombre.lastIndexOf('.'), base = punto < 0 ? nombre : nombre.slice(0, punto), extension = punto < 0 ? '' : nombre.slice(punto);
  for (let n = 2; n < 1000; n++) if (!existe(`${base} (${n})${extension}`)) return `${base} (${n})${extension}`;
  throw new Error('demasiados archivos con el mismo nombre');
}

/** La letra de una columna de Excel: 1 es A, 27 es AA. */
export function letraDeColumna(n: number): string {
  let letras = '';
  for (let x = n; x > 0; x = Math.floor((x - 1) / 26)) letras = String.fromCharCode(65 + ((x - 1) % 26)) + letras;
  return letras;
}
/** Un numero como lo guarda Excel: sin notacion rara ni colas de punto flotante (0.5666, no 0.5665999999). */
export const numeroParaExcel = (n: number): string => (Number.isFinite(n) ? String(Number(n.toPrecision(15))) : '0');
