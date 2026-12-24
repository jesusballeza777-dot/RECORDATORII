import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { InformeDePeriodo, ResultadoObjetivo } from '../../src/compartido/tipos';
import type { HojaDeInforme } from '../../src/interfaz/informes/hojas';
import { libroDeExcel, RENGLON } from '../../src/principal/informes/excel';
import { contenidoDeExportacion, guardarExportacion, piezasDeInforme } from '../../src/principal/informes/exportar';
import { paginaDeInforme } from '../../src/principal/informes/pagina';
import { letraDeColumna } from '../../src/dominio/exportacion';
import { comoSeLee, leerLibro, leerZip, type LibroLeido } from '../ayuda/leerLibro';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H06.4 · Exportar a PDF y Excel. Condición: «Las cifras coinciden con pantalla. El Excel neutraliza textos que empiecen con = , + , - o @».
// El libro se lee con un lector hecho aparte (pruebas/ayuda/leerLibro.ts). Casos de docs/CASOS-F06.md, sección 6. Datos ficticios.
let b: BaseDePrueba;
let carpeta: string;
beforeEach(() => { b = crearBaseDePrueba(); b.reloj.poner('2027-01-04T09:00'); carpeta = mkdtempSync(join(tmpdir(), 'axiom-exportar-')); });
afterEach(() => { b.cerrar(); rmSync(carpeta, { recursive: true, force: true }); });

const P = 100;
const ord = <T,>(nombre: string, entrada: unknown): T => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const informe = (tipo: 'mensual' | 'anual', periodo: string, version?: number): InformeDePeriodo => b.datos.consultas.informe({ tipo, periodo, version } as never) as InformeDePeriodo;
const medir = (mes: string, credito: number): unknown => ord('registrarMedicion', { mes, totalCentavos: 100_000 * P, creditoCentavos: credito * P, fuente: 'Reporte mensual (ficticio)' });
const todo = (): string => JSON.stringify((b.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string }[])
  .map((t) => [t.name, b.db.prepare(`SELECT * FROM ${t.name} ORDER BY 1, 2`).all()]));
const sinImprimir = (): Promise<Buffer> => Promise.reject(new Error('aquí no se imprime'));

/** Marzo emitido (caso 5A), con lo que haga falta de más. */
function marzo(nota: string | null = null): InformeDePeriodo {
  ord('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 1_200_000 * P });
  b.reloj.poner('2027-02-02T09:00'); medir('2027-01', 50_000);
  b.reloj.poner('2027-03-02T09:00'); medir('2027-02', 55_000);
  ord('anotarTiempo', { dia: '2027-03-01', desde: '09:00', hasta: '11:15', categoria: 'trabajo' });
  b.reloj.poner('2027-04-02T09:00'); medir('2027-03', 65_000);
  ord('emitirInforme', { tipo: 'mensual', periodo: '2027-03', nota });
  return informe('mensual', '2027-03');
}
/** Cada celda del libro, comparada con la celda de la tabla: el texto igual, y la cifra como se leerá en Excel. */
function comparar(libro: LibroLeido, hojas: HojaDeInforme[]): number {
  let cifras = 0;
  expect(libro.hojas.map((h) => h.nombre)).toEqual(hojas.map((h) => h.titulo));
  hojas.forEach((h, n) => {
    const leida = libro.hojas[n]!;
    h.columnas.forEach((c, i) => expect(leida.celdas.get(`${letraDeColumna(i + 1)}${RENGLON.encabezado}`)).toMatchObject({ tipo: 'texto', valor: c }));
    h.filas.forEach((fila, f) => fila.forEach((celda, i) => {
      const ref = `${letraDeColumna(i + 1)}${RENGLON.datos + f}`, x = leida.celdas.get(ref);
      if (celda.texto === '') { expect(x, `${h.titulo} ${ref}`).toBeUndefined(); return; }
      if (celda.numero !== undefined) {
        expect(x, `${h.titulo} ${ref}`).toMatchObject({ tipo: 'numero' });
        expect(comoSeLee(x!.valor, libro.formatos.get(x!.estilo)!), `${h.titulo} ${ref}`).toBe(celda.texto);
        cifras += 1;
      } else expect(x, `${h.titulo} ${ref}`).toMatchObject({ tipo: 'texto', valor: /^[=+\-@\t\r\n]/.test(celda.texto) ? `'${celda.texto}` : celda.texto });
    }));
    expect(leida.celdas.size).toBe(2 + h.columnas.length + h.filas.flat().filter((c) => c.texto !== '').length + (h.pie ? 1 : 0));
  });
  return cifras;
}

describe('H06.4 exportar a PDF y Excel', () => {
  it('T200 el Excel trae las cifras de la pantalla, como números con su formato (6A)', () => {
    const p = marzo('Marzo cerró arriba de febrero.'), x = piezasDeInforme(p);
    expect(x.titulo).toBe('Informe de marzo de 2027');
    expect(x.sello).toEqual(['Emitido el viernes 2 de abril de 2027, 09:00', 'Versión 1 · Periodo cerrado', 'Nota: Marzo cerró arriba de febrero.']);
    expect(x.hojas.map((h) => h.clave)).toEqual(['resumen', 'credito', 'indicadores', 'objetivos', 'pendientes', 'tiempo', 'conciliacion']);
    const libro = leerLibro(libroDeExcel(x.hojas, x.titulo, x.fecha));
    expect(libro.archivos).toEqual(['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', ...x.hojas.map((_h, i) => `xl/worksheets/sheet${i + 1}.xml`)]);
    expect(comparar(libro, x.hojas)).toBeGreaterThan(40);
    // Las cifras del caso 6A, una por una: el valor guardado y cómo se lee.
    const credito = libro.hojas[1]!, de = (ref: string): [string, string] => { const c = credito.celdas.get(ref)!; return [c.valor, libro.formatos.get(c.estilo)!]; };
    expect(credito.celdas.get('A7')).toMatchObject({ tipo: 'texto', valor: 'Marzo' });
    expect(de('B7')).toEqual(['100000', '"$"#,##0.00']);
    expect(de('C7')).toEqual(['65000', '"$"#,##0.00']);
    expect(de('D7')).toEqual(['0.65', '0.00%']);
    expect(credito.celdas.get('A8')).toMatchObject({ valor: 'Acumulado' });
    expect(de('C8')).toEqual(['170000', '"$"#,##0.00']);
    expect(de('D8')).toEqual(['0.5666', '0.00%']);   // el número truncado del informe, no 0.566666…
    expect(comoSeLee('0.5666', '0.00%')).toBe('56.66%');
    expect(de('D9')).toEqual(['0.7', '0.00%']);
    const tiempo = libro.hojas[5]!;
    expect(tiempo.celdas.get('B5')).toMatchObject({ tipo: 'texto', valor: '2 h 15 min' });
    expect(tiempo.celdas.get('C5')).toMatchObject({ tipo: 'numero', valor: '135' });
    // Arriba de cada hoja, de qué informe es.
    for (const h of libro.hojas) expect(h.celdas.get('A1')).toMatchObject({ tipo: 'texto', valor: 'Informe de marzo de 2027' });
    // El mismo informe, exportado el mismo día, da el mismo archivo byte por byte: no lleva la hora de hoy.
    const otraVez = piezasDeInforme(informe('mensual', '2027-03'));
    expect(libroDeExcel(otraVez.hojas, otraVez.titulo, otraVez.fecha).equals(libroDeExcel(x.hojas, x.titulo, x.fecha))).toBe(true);
    // Otro día cambia una sola cosa: la fecha de la última columna de la conciliación, que es la única que se lee al exportar.
    b.reloj.poner('2027-06-01T12:00');
    const despues = piezasDeInforme(informe('mensual', '2027-03'));
    expect(despues.hojas.slice(0, -1)).toEqual(x.hojas.slice(0, -1));
    expect(x.hojas.at(-1)!.columnas.at(-1)).toMatch(/^Vigente al [a-zé]{3} \d{1,2} [a-z]{3} 2027$/);
    expect(despues.hojas.at(-1)!.columnas.at(-1)).toBe('Vigente al mar 1 jun 2027');
    expect({ ...despues.hojas.at(-1)!, columnas: despues.hojas.at(-1)!.columnas.slice(0, -1) }).toEqual({ ...x.hojas.at(-1)!, columnas: x.hojas.at(-1)!.columnas.slice(0, -1) });
  });

  it('T201 el Excel neutraliza los textos que empiezan con = + - @; nada entra como fórmula ni rompe el libro (6B)', () => {
    const peligrosos = ['=SUMA(A1:A9)', '+52 81 5550 0100', '-10% contra febrero', '@compras revisar'];
    for (const [i, nombre] of peligrosos.entries()) {
      ord<ResultadoObjetivo>('crearObjetivo', { nombre, indicador: `Indicador ${i}`, unidad: 'cantidad', fuente: 'manual', base: 0, meta: 10 + i, corte: '2027-12-31' });
    }
    ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Ahorro </t></is></c> & "comillas"', indicador: 'x', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 5, corte: '2027-12-31' });
    const p = marzo('=HIPERVINCULO("http://ejemplo.invalid";"clic")'), x = piezasDeInforme(p);
    const xlsx = libroDeExcel(x.hojas, x.titulo, x.fecha), libro = leerLibro(xlsx);
    comparar(libro, x.hojas);
    const objetivos = libro.hojas[3]!, nombres = [5, 6, 7, 8, 9].map((r) => objetivos.celdas.get(`A${r}`)!);
    expect(nombres.every((c) => c.tipo === 'texto')).toBe(true);
    expect(nombres.map((c) => c.valor).sort()).toEqual(["'+52 81 5550 0100", "'-10% contra febrero", "'=SUMA(A1:A9)", "'@compras revisar", 'Ahorro </t></is></c> & "comillas"'].sort());
    expect(libro.hojas[0]!.celdas.get('B9')).toEqual({ tipo: 'texto', valor: '\'=HIPERVINCULO("http://ejemplo.invalid";"clic")', estilo: 0 });
    // En todo el libro: ninguna fórmula, y ningún texto que empiece con un signo peligroso.
    for (const [nombre, contenido] of leerZip(xlsx)) {
      if (nombre.startsWith('xl/worksheets/')) expect(contenido.toString('utf8')).not.toMatch(/<f[ >]/);
    }
    for (const h of libro.hojas) for (const [ref, c] of h.celdas) if (c.tipo === 'texto') expect(c.valor, `${h.nombre} ${ref}`).not.toMatch(/^[=+\-@\t\r\n]/);
    // Los números negativos siguen siendo números, sin apóstrofo.
    const negativa: HojaDeInforme = { clave: 'tiempo', titulo: 'Prueba', columnas: ['Concepto', 'Valor'], filas: [[{ texto: 'Diferencia' }, { texto: '-45', numero: -45, formato: 'entero' }], [{ texto: '-45 como texto' }, { texto: '' }]] };
    const suelta = leerLibro(libroDeExcel([negativa], 'Prueba', x.fecha)).hojas[0]!;
    expect(suelta.celdas.get('B5')).toMatchObject({ tipo: 'numero', valor: '-45' });
    expect(suelta.celdas.get('A6')).toMatchObject({ tipo: 'texto', valor: "'-45 como texto" });
  });

  it('T202 el PDF sale de las mismas tablas: cada cifra de la pantalla está en la página, y ningún texto se vuelve parte de ella', async () => {
    ord<ResultadoObjetivo>('crearObjetivo', { nombre: '<script>alert(1)</script> & <b>negritas</b>', indicador: 'x', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 5, corte: '2027-12-31' });
    const p = marzo('<img src=x onerror=alert(1)> «nota»'), x = piezasDeInforme(p);
    let pagina = '';
    const pdf = await contenidoDeExportacion(p, 'pdf', (html) => { pagina = html; return Promise.resolve(Buffer.from('%PDF-prueba')); });
    expect(pdf.toString()).toBe('%PDF-prueba');
    expect(pagina).toBe(paginaDeInforme(x.titulo, x.sello, x.hojas.filter((h) => h.clave !== 'resumen'), x.pie));
    const escapar = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    // Cada celda de cada tabla está en la página, en su orden.
    let desde = 0, celdas = 0;
    for (const h of x.hojas.filter((y) => y.clave !== 'resumen')) {
      for (const t of [h.titulo, ...h.columnas, ...h.filas.flat().map((c) => c.texto).filter((c) => c !== ''), ...(h.pie ? [h.pie] : [])]) {
        const donde = pagina.indexOf(`>${escapar(t)}<`, desde);
        expect(donde, `falta «${t}» en la página`).toBeGreaterThan(-1);
        desde = donde + 1; celdas += 1;
      }
    }
    expect(celdas).toBeGreaterThan(90);
    for (const cifra of ['65.00%', '56.66%', '$170,000.00', '$300,000.00', '70.00%', '2 h 15 min']) expect(pagina).toContain(`>${cifra}<`);
    expect(pagina).toContain('<h1>Informe de marzo de 2027</h1>');
    expect(pagina).toContain('<p>Emitido el viernes 2 de abril de 2027, 09:00</p><p>Versión 1 · Periodo cerrado</p>');
    // Lo que escribió la persona es texto: ni programas ni etiquetas.
    expect(pagina).not.toMatch(/<script|<img|<b>|onerror=alert\(1\)>/);
    expect(pagina).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &lt;b&gt;negritas&lt;/b&gt;');
    expect(pagina).toContain('Nota: &lt;img src=x onerror=alert(1)&gt; «nota»');
    // La página no puede traer nada de fuera.
    expect(pagina).toContain("default-src 'none'");
    expect(pagina).not.toMatch(/https?:\/\/|<link|<iframe|url\(/);
  });

  it('T203 guardar: en la carpeta elegida, sin encimar, sin dejar archivos a medias y sin tocar la base (6C y 6D)', async () => {
    const p = marzo(), antes = todo();
    const xlsx = await contenidoDeExportacion(p, 'xlsx', sinImprimir);
    const r = guardarExportacion(p, 'xlsx', carpeta, xlsx);
    expect(r).toEqual({ archivo: join(carpeta, 'AXIOM informe 2027-03 v1.xlsx'), nombre: 'AXIOM informe 2027-03 v1.xlsx', carpeta, bytes: xlsx.length });
    expect(readFileSync(r.archivo).equals(xlsx)).toBe(true);
    expect(leerLibro(readFileSync(r.archivo)).hojas).toHaveLength(7);
    // Otra vez: no se encima.
    writeFileSync(r.archivo, 'lo que ya estaba');
    const dos = guardarExportacion(p, 'xlsx', carpeta, xlsx);
    expect(dos.nombre).toBe('AXIOM informe 2027-03 v1 (2).xlsx');
    expect(readFileSync(r.archivo, 'utf8')).toBe('lo que ya estaba');
    expect(guardarExportacion(p, 'pdf', carpeta, Buffer.from('%PDF-prueba')).nombre).toBe('AXIOM informe 2027-03 v1.pdf');
    expect(readdirSync(carpeta).sort()).toEqual(['AXIOM informe 2027-03 v1 (2).xlsx', 'AXIOM informe 2027-03 v1.pdf', 'AXIOM informe 2027-03 v1.xlsx']);
    // El anual y otra versión llevan su nombre.
    ord('emitirInforme', { tipo: 'anual', periodo: '2027' });
    const anual = informe('anual', '2027'), despuesDeEmitir = todo();
    expect(guardarExportacion(anual, 'xlsx', carpeta, await contenidoDeExportacion(anual, 'xlsx', sinImprimir)).nombre).toBe('AXIOM informe anual 2027 v1.xlsx');
    expect(leerLibro(readFileSync(join(carpeta, 'AXIOM informe anual 2027 v1.xlsx'))).hojas[1]!.celdas.get('A16')).toMatchObject({ valor: 'Diciembre' });
    // Lo que no se exporta (6D): un periodo sin informe, o una carpeta que no sirve. No queda nada a medias.
    const sinInforme = informe('mensual', '2027-02');
    expect(sinInforme.informe).toBeNull();
    expect(codigoDe(() => piezasDeInforme(sinInforme))).toBe('INFORME_NO_ENCONTRADO');
    expect(codigoDe(() => guardarExportacion(sinInforme, 'pdf', carpeta, Buffer.from('x')))).toBe('INFORME_NO_ENCONTRADO');
    expect(codigoDe(() => guardarExportacion(p, 'pdf', join(carpeta, 'no-existe'), Buffer.from('x')))).toBe('CARPETA_NO_DISPONIBLE');
    expect(codigoDe(() => guardarExportacion(p, 'pdf', r.archivo, Buffer.from('x')))).toBe('CARPETA_NO_DISPONIBLE');   // un archivo no es una carpeta
    expect(readdirSync(carpeta)).toHaveLength(4);
    expect(readdirSync(carpeta).some((n) => n.endsWith('.parcial'))).toBe(false);
    expect(existsSync(join(carpeta, 'no-existe'))).toBe(false);
    // Exportar solo lee: la base quedó como estaba (salvo el informe anual, que se emitió aparte).
    expect(todo()).toBe(despuesDeEmitir);
    expect(antes).not.toBe('');
    const soloLectura = todo();
    await contenidoDeExportacion(p, 'xlsx', sinImprimir); piezasDeInforme(anual);
    expect(todo()).toBe(soloLectura);
  });
});
