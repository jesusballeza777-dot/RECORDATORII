import { escaparXml } from '../../dominio/exportacion';
import type { HojaDeInforme } from '../../interfaz/informes/hojas';

// F06 · El informe como pagina para imprimir a PDF (H06.4). Una pagina fija: sin programas, sin imagenes y sin nada de fuera.
// Sale de las mismas tablas que la pantalla; todo texto se escribe como texto, nunca como parte de la pagina.

const ESTILO = `
  @page { size: Letter; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Segoe UI', Arial, Helvetica, sans-serif; font-size: 10.5pt; color: #14233b; margin: 0; }
  h1 { font-size: 18pt; margin: 0 0 2mm; color: #0f2a55; }
  h2 { font-size: 12.5pt; margin: 0 0 2mm; color: #0f2a55; }
  .sello { margin: 0 0 5mm; padding: 2.5mm 3.5mm; border-left: 1.2mm solid #1d5bbf; background: #e9f0fb; }
  .sello p { margin: 0.6mm 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  section { margin: 0 0 6mm; break-inside: avoid; }
  table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  th, td { text-align: left; padding: 1.4mm 2mm; border-bottom: 0.2mm solid #cfd8e6; vertical-align: top; }
  thead th { font-size: 8pt; text-transform: uppercase; letter-spacing: 0.04em; color: #55647c; white-space: nowrap; }
  tbody th { font-weight: 500; }
  .cifra { text-align: right; white-space: nowrap; }
  .corta { white-space: nowrap; }
  .fuerte { font-weight: 700; color: #0f2a55; }
  .pie { margin: 1.5mm 0 0; font-size: 9pt; color: #55647c; }
  footer { margin-top: 4mm; font-size: 8.5pt; color: #55647c; }
`;

/** La pagina completa. `sello` son los renglones de arriba (emitido, version, estado, nota); `pie`, la linea final. */
export function paginaDeInforme(titulo: string, sello: string[], hojas: HojaDeInforme[], pie: string): string {
  const tabla = (h: HojaDeInforme): string => `<section><h2>${escaparXml(h.titulo)}</h2><table><thead><tr>` +
    h.columnas.map((c, i) => `<th${i > 0 && h.filas.some((f) => f[i]?.numero !== undefined) ? ' class="cifra"' : ''}>${escaparXml(c)}</th>`).join('') + '</tr></thead><tbody>' +
    h.filas.map((f) => '<tr>' + f.map((c, i) => {
      const clase = [c.numero !== undefined ? 'cifra' : c.texto.length <= 28 ? 'corta' : '', c.fuerte ? 'fuerte' : ''].filter(Boolean).join(' ');
      return `<${i === 0 ? 'th' : 'td'}${clase ? ` class="${clase}"` : ''}>${escaparXml(c.texto)}</${i === 0 ? 'th' : 'td'}>`;
    }).join('') + '</tr>').join('') + `</tbody></table>${h.pie ? `<p class="pie">${escaparXml(h.pie)}</p>` : ''}</section>`;
  return '<!doctype html><html lang="es-MX"><head><meta charset="utf-8">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'">' +
    `<title>${escaparXml(titulo)}</title><style>${ESTILO}</style></head><body><h1>${escaparXml(titulo)}</h1>` +
    `<div class="sello">${sello.map((s) => `<p>${escaparXml(s)}</p>`).join('')}</div>${hojas.map(tabla).join('')}<footer>${escaparXml(pie)}</footer></body></html>`;
}
