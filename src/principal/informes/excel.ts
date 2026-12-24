import { escaparXml, letraDeColumna, neutralizar, numeroParaExcel } from '../../dominio/exportacion';
import type { Celda, FormatoDeCelda, HojaDeInforme } from '../../interfaz/informes/hojas';
import { armarZip, type FechaDeZip } from './zip';

// F06 · El informe como libro de Excel (H06.4). Un .xlsx es un .zip con unos XML dentro; aqui se escriben los minimos.
// Cada tabla del informe es una hoja. Las cifras van como numeros con su formato (se leen igual que en pantalla y se pueden sumar);
// los textos van como texto y, si empiezan con = + - @, con un apostrofo delante: nunca se ejecutan.

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const PRINCIPAL = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const RELACIONES = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

/** Los estilos del libro, por numero. Cada formato tiene su version en negritas, tres lugares despues. */
export const ESTILO = { normal: 0, encabezado: 1, dinero: 2, porcentaje: 3, entero: 4, decimal: 5, fuerte: 6, dineroFuerte: 7, porcentajeFuerte: 8, enteroFuerte: 9, decimalFuerte: 10, titulo: 11, pie: 12 } as const;
export const FORMATO_DE_NUMERO: Record<FormatoDeCelda, string> = { dinero: '"$"#,##0.00', porcentaje: '0.00%', entero: '#,##0', decimal: '#,##0.00' };
const ESTILO_DE: Record<FormatoDeCelda, number> = { dinero: ESTILO.dinero, porcentaje: ESTILO.porcentaje, entero: ESTILO.entero, decimal: ESTILO.decimal };

const ESTILOS = `${XML}<styleSheet xmlns="${PRINCIPAL}">` +
  `<numFmts count="1"><numFmt numFmtId="164" formatCode="${escaparXml(FORMATO_DE_NUMERO.dinero)}"/></numFmts>` +
  '<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><i/><sz val="10"/><name val="Calibri"/></font></fonts>' +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3E9F2"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="13">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
  [164, 10, 3, 4].map((f) => `<xf numFmtId="${f}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>`).join('') +
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  [164, 10, 3, 4].map((f) => `<xf numFmtId="${f}" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>`).join('') +
  '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

/** En que renglon empieza cada cosa de una hoja: titulo del informe, nombre de la tabla, encabezados y datos. */
export const RENGLON = { titulo: 1, tabla: 2, encabezado: 4, datos: 5 } as const;

const celdaDeTexto = (ref: string, texto: string, estilo: number): string =>
  (texto === '' ? '' : `<c r="${ref}" s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${escaparXml(neutralizar(texto))}</t></is></c>`);
function celda(ref: string, c: Celda): string {
  if (c.numero !== undefined && c.formato !== undefined) return `<c r="${ref}" s="${ESTILO_DE[c.formato] + (c.fuerte ? 5 : 0)}"><v>${numeroParaExcel(c.numero)}</v></c>`;
  return celdaDeTexto(ref, c.texto, c.fuerte ? ESTILO.fuerte : ESTILO.normal);
}
const renglon = (n: number, celdas: string): string => (celdas === '' ? '' : `<row r="${n}">${celdas}</row>`);

function hoja(h: HojaDeInforme, titulo: string): string {
  const anchos = h.columnas.map((c, i) => Math.min(60, Math.max(10, c.length + 2, ...h.filas.map((f) => (f[i]?.texto.length ?? 0) + 2))));
  const filas = [
    renglon(RENGLON.titulo, celdaDeTexto('A1', titulo, ESTILO.titulo)),
    renglon(RENGLON.tabla, celdaDeTexto('A2', h.titulo, ESTILO.fuerte)),
    renglon(RENGLON.encabezado, h.columnas.map((c, i) => celdaDeTexto(`${letraDeColumna(i + 1)}${RENGLON.encabezado}`, c, ESTILO.encabezado)).join('')),
    ...h.filas.map((f, n) => renglon(RENGLON.datos + n, f.map((c, i) => celda(`${letraDeColumna(i + 1)}${RENGLON.datos + n}`, c)).join(''))),
    ...(h.pie ? [renglon(RENGLON.datos + h.filas.length + 1, celdaDeTexto(`A${RENGLON.datos + h.filas.length + 1}`, h.pie, ESTILO.pie))] : []),
  ];
  return `${XML}<worksheet xmlns="${PRINCIPAL}"><cols>${anchos.map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`).join('')}</cols>` +
    `<sheetData>${filas.join('')}</sheetData></worksheet>`;
}

/** Un nombre de hoja que Excel acepta: sin \\ / ? * [ ] :, de 31 letras cuando mucho y sin repetir. */
function nombresDeHoja(hojas: HojaDeInforme[]): string[] {
  const usados = new Set<string>();
  return hojas.map((h, i) => {
    let nombre = h.titulo.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || `Hoja ${i + 1}`;
    if (usados.has(nombre.toLowerCase())) nombre = `${nombre.slice(0, 27)} (${i + 1})`;
    usados.add(nombre.toLowerCase());
    return nombre;
  });
}

/** El libro completo: una hoja por tabla, con el titulo del informe arriba de cada una. */
export function libroDeExcel(hojas: HojaDeInforme[], titulo: string, fecha: FechaDeZip): Buffer {
  const nombres = nombresDeHoja(hojas);
  const x = (s: string): Buffer => Buffer.from(s, 'utf8');
  return armarZip([
    { nombre: '[Content_Types].xml', contenido: x(`${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      hojas.map((_h, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>') },
    { nombre: '_rels/.rels', contenido: x(`${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="${RELACIONES}/officeDocument" Target="xl/workbook.xml"/></Relationships>`) },
    { nombre: 'xl/workbook.xml', contenido: x(`${XML}<workbook xmlns="${PRINCIPAL}" xmlns:r="${RELACIONES}"><sheets>` +
      nombres.map((n, i) => `<sheet name="${escaparXml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>') },
    { nombre: 'xl/_rels/workbook.xml.rels', contenido: x(`${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      hojas.map((_h, i) => `<Relationship Id="rId${i + 1}" Type="${RELACIONES}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
      `<Relationship Id="rId${hojas.length + 1}" Type="${RELACIONES}/styles" Target="styles.xml"/></Relationships>`) },
    { nombre: 'xl/styles.xml', contenido: x(ESTILOS) },
    ...hojas.map((h, i) => ({ nombre: `xl/worksheets/sheet${i + 1}.xml`, contenido: x(hoja(h, titulo)) })),
  ], fecha);
}
