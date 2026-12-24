import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import type { InformeDePeriodo, ResultadoObjetivo } from '../../src/compartido/tipos';
import { comoSeLee, leerLibro, type HojaLeida, type LibroLeido } from '../ayuda/leerLibro';
import { abrirConReloj, consultar, elegirEnDialogo, ordenar, ponerReloj, type Programa } from './ayuda';

// H06.4 · Exportar a PDF y Excel, en el programa. «Las cifras coinciden con pantalla. El Excel neutraliza textos que empiecen con = , + , - o @».
// Casos de docs/CASOS-F06.md, sección 6. Datos ficticios (18.3).
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const P = 100;
const medir = (p: Programa, mes: string, credito: number) => ordenar(p, 'registrarMedicion', { mes, totalCentavos: 100_000 * P, creditoCentavos: credito * P, fuente: 'Reporte mensual (ficticio)' });
/** Si se pide (AXIOM_GUARDAR_EXPORTADOS=carpeta), deja una copia de lo exportado para abrirlo con otros programas. */
const conservar = (archivo: string): void => {
  const destino = process.env.AXIOM_GUARDAR_EXPORTADOS;
  if (destino) { mkdirSync(destino, { recursive: true }); copyFileSync(archivo, join(destino, archivo.split(/[\\/]/).pop()!)); }
};

async function marzoEmitido(p: Programa, nota: string | null): Promise<void> {
  await ordenar(p, 'fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 1_200_000 * P });
  await ponerReloj(p, '2027-02-02T09:00'); await medir(p, '2027-01', 50_000);
  await ponerReloj(p, '2027-03-02T09:00'); await medir(p, '2027-02', 55_000);
  await ordenar(p, 'anotarTiempo', { dia: '2027-03-01', desde: '09:00', hasta: '11:15', categoria: 'trabajo' });
  await ponerReloj(p, '2027-04-02T09:00'); await medir(p, '2027-03', 65_000);
  await ordenar(p, 'emitirInforme', { tipo: 'mensual', periodo: '2027-03', nota });
}
async function irAMarzo(p: Programa): Promise<void> {
  await x(p.ventana, 'nav-plan').click();
  await x(p.ventana, 'plan-pestana-objetivos').click();
  await x(p.ventana, 'plan-pestana-informes').click();
  await x(p.ventana, 'informe-ir-2027-03').click();
  await expect(x(p.ventana, 'informe-sello')).toBeVisible();
}
/** Los textos de una tabla de la pantalla: encabezados y renglones. */
async function tablaDePantalla(tabla: Locator): Promise<{ columnas: string[]; filas: string[][] }> {
  const columnas = await tabla.locator('thead th').allTextContents();   // el texto, no como lo pinta el estilo (los encabezados se ven en mayúsculas)
  const filas: string[][] = [];
  for (const tr of await tabla.locator('tbody tr').all()) filas.push((await tr.locator('th, td').allTextContents()).map((t) => t.trim()));
  return { columnas: columnas.map((c) => c.trim()), filas };
}
/** Las mismas celdas, leídas de una hoja del libro tal como Excel las mostraría. */
function tablaDelLibro(libro: LibroLeido, hoja: HojaLeida, columnas: number, renglones: number): { columnas: string[]; filas: string[][] } {
  const letra = (i: number): string => String.fromCharCode(65 + i);
  const ver = (ref: string): string => { const c = hoja.celdas.get(ref); return !c ? '' : c.tipo === 'texto' ? c.valor : comoSeLee(c.valor, libro.formatos.get(c.estilo)!); };
  return { columnas: Array.from({ length: columnas }, (_v, i) => ver(`${letra(i)}4`)), filas: Array.from({ length: renglones }, (_v, f) => Array.from({ length: columnas }, (_w, i) => ver(`${letra(i)}${5 + f}`))) };
}

test('T204 (programa) el Excel exportado trae, celda por celda, lo que se ve en la pantalla', async () => {
  const p = await abrirConReloj('2027-01-11T09:00');
  const carpeta = mkdtempSync(join(tmpdir(), 'axiom-informes-'));
  try {
    const v = p.ventana;
    await ordenar<ResultadoObjetivo>(p, 'crearObjetivo', { nombre: 'Visitas a proveedores', indicador: 'Visitas hechas', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 120, corte: '2027-12-31' });
    await marzoEmitido(p, 'Marzo cerró arriba de febrero.');
    const guardado = async (): Promise<string> => { const i = await consultar<InformeDePeriodo>(p, 'informe', { tipo: 'mensual', periodo: '2027-03' }); return JSON.stringify([i.informe, i.versiones, i.emitidos, i.conciliacion]); };
    const antes = await guardado();
    await irAMarzo(p);
    await elegirEnDialogo(p, carpeta);
    await x(v, 'informe-exportar-xlsx').click();
    await expect(x(v, 'informe-exportado')).toContainText('Guardado: AXIOM informe 2027-03 v1.xlsx');
    await expect(x(v, 'informe-exportado')).toContainText(carpeta);
    const archivo = (await x(v, 'informe-exportado').getAttribute('data-archivo'))!;
    expect(archivo).toBe(join(carpeta, 'AXIOM informe 2027-03 v1.xlsx'));
    conservar(archivo);
    const libro = leerLibro(readFileSync(archivo));
    expect(libro.hojas.map((h) => h.nombre)).toEqual(['Datos del informe', 'Crédito', 'Indicadores', 'Objetivos', 'Pendientes', 'Tiempo', 'Conciliación con las mediciones']);
    // Cada tabla de la pantalla, contra su hoja del libro.
    let celdas = 0;
    for (const [clave, n] of [['credito', 1], ['indicadores', 2], ['objetivos', 3], ['pendientes', 4], ['tiempo', 5]] as const) {
      const enPantalla = await tablaDePantalla(x(v, `hoja-${clave}`).locator('table'));
      expect(tablaDelLibro(libro, libro.hojas[n]!, enPantalla.columnas.length, enPantalla.filas.length), `la hoja de ${clave}`).toEqual(enPantalla);
      celdas += enPantalla.filas.flat().length;
    }
    await x(v, 'conciliacion-ver').click();
    const conciliacion = await tablaDePantalla(x(v, 'conciliacion-tabla'));
    expect(tablaDelLibro(libro, libro.hojas[6]!, conciliacion.columnas.length, conciliacion.filas.length)).toEqual(conciliacion);
    expect(conciliacion.filas[2]).toEqual(['Marzo', '$100,000.00', '$65,000.00', 'versión 1', '$100,000.00', '$65,000.00', 'Sí', 'igual']);
    expect(celdas).toBeGreaterThan(70);
    // Y las cifras grandes de arriba son las de la hoja de crédito.
    await expect(x(v, 'informe-cifra-mes')).toContainText('65.00%');
    await expect(x(v, 'informe-cifra-acumulado')).toContainText('56.66%');
    expect(libro.hojas[1]!.celdas.get('D7')).toMatchObject({ tipo: 'numero', valor: '0.65' });
    expect(libro.hojas[1]!.celdas.get('D8')).toMatchObject({ tipo: 'numero', valor: '0.5666' });
    expect(libro.hojas[0]!.celdas.get('B6')).toMatchObject({ tipo: 'texto', valor: 'viernes 2 de abril de 2027, 09:00' });
    // Exportar de nuevo no encima el archivo.
    await x(v, 'informe-exportar-xlsx').click();
    await expect(x(v, 'informe-exportado')).toContainText('Guardado: AXIOM informe 2027-03 v1 (2).xlsx');
    // Cerrar el diálogo sin elegir carpeta: no pasa nada, ni un error.
    await elegirEnDialogo(p, null);
    await x(v, 'informe-exportar-xlsx').click();
    await expect(x(v, 'informe-exportar-xlsx')).toBeEnabled();
    await expect(x(v, 'informe-exportado')).toHaveCount(0);
    await expect(x(v, 'informe-fallas')).toHaveCount(0);
    expect(readdirSync(carpeta).sort()).toEqual(['AXIOM informe 2027-03 v1 (2).xlsx', 'AXIOM informe 2027-03 v1.xlsx']);
    // Exportar solo lee: el informe y sus versiones siguen igual.
    expect(await guardado()).toBe(antes);
  } finally { await p.cerrar(); rmSync(carpeta, { recursive: true, force: true }); }
});

test('T205 (programa) el PDF se guarda y trae las cifras de la pantalla; una nota con «=» sale neutralizada en Excel y tal cual en pantalla', async () => {
  const p = await abrirConReloj('2027-01-11T09:00');
  const carpeta = mkdtempSync(join(tmpdir(), 'axiom-informes-'));
  try {
    const v = p.ventana;
    await ordenar<ResultadoObjetivo>(p, 'crearObjetivo', { nombre: '@compras: visitas', indicador: 'Visitas hechas', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 120, corte: '2027-12-31' });
    await marzoEmitido(p, '=SUMA(A1:A9) <b>nota</b>');
    await irAMarzo(p);
    await expect(x(v, 'informe-nota-escrita')).toContainText('=SUMA(A1:A9) <b>nota</b>');
    await elegirEnDialogo(p, carpeta);
    await x(v, 'informe-exportar-pdf').click();
    await expect(x(v, 'informe-exportado')).toContainText('Guardado: AXIOM informe 2027-03 v1.pdf', { timeout: 30_000 });
    const pdf = join(carpeta, 'AXIOM informe 2027-03 v1.pdf'), bytes = readFileSync(pdf);
    conservar(pdf);
    expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(bytes.subarray(-1024).toString('latin1')).toContain('%%EOF');
    expect(bytes.length).toBeGreaterThan(8_000);
    // Donde hay con qué leer el PDF (pdftotext), se comprueban las cifras dentro de él; donde no, se revisa a mano (manual-windows.md).
    // Se pide el texto en UTF-8: en Windows, pdftotext lo entrega en Latin-1 si no se le dice, y los acentos se leerían mal.
    const lector = spawnSync('pdftotext', ['-enc', 'UTF-8', '-layout', pdf, '-'], { encoding: 'utf8' });
    if (lector.status === 0) {
      const texto = lector.stdout;
      for (const cifra of ['Informe de marzo de 2027', 'Emitido el viernes 2 de abril de 2027, 09:00', 'Versión 1 · Periodo cerrado', '65.00%', '56.66%', '$300,000.00', '$170,000.00', '70.00%', '2 h 15 min',
        'Nota: =SUMA(A1:A9) <b>nota</b>', '@compras: visitas', 'Concilia con las mediciones originales']) expect(texto, `falta «${cifra}» en el PDF`).toContain(cifra);
      // Cada cifra de la tabla de crédito de la pantalla está en el PDF.
      for (const celda of await x(v, 'hoja-credito').locator('tbody td.informe-cifra').allTextContents()) if (celda.trim()) expect(texto).toContain(celda.trim());
    }
    // El Excel del mismo informe: la nota y el nombre del objetivo quedan como texto con apóstrofo.
    await x(v, 'informe-exportar-xlsx').click();
    await expect(x(v, 'informe-exportado')).toContainText('Guardado: AXIOM informe 2027-03 v1.xlsx');
    const xlsx = join(carpeta, 'AXIOM informe 2027-03 v1.xlsx');
    conservar(xlsx);
    const libro = leerLibro(readFileSync(xlsx));
    expect(libro.hojas[0]!.celdas.get('B9')).toEqual({ tipo: 'texto', valor: "'=SUMA(A1:A9) <b>nota</b>", estilo: 0 });
    expect(libro.hojas[3]!.celdas.get('A5')).toMatchObject({ tipo: 'texto', valor: "'@compras: visitas" });
    for (const h of libro.hojas) for (const [ref, c] of h.celdas) if (c.tipo === 'texto') expect(c.valor, `${h.nombre} ${ref}`).not.toMatch(/^[=+\-@\t\r\n]/);
    // Una carpeta que ya no existe: se dice, y no queda nada.
    await elegirEnDialogo(p, join(carpeta, 'ya-no-existe'));
    await x(v, 'informe-exportar-pdf').click();
    await expect(x(v, 'informe-fallas')).toBeVisible({ timeout: 30_000 });
    await expect(x(v, 'informe-exportado')).toHaveCount(0);
    expect(readdirSync(carpeta).sort()).toEqual(['AXIOM informe 2027-03 v1.pdf', 'AXIOM informe 2027-03 v1.xlsx']);
  } finally { await p.cerrar(); rmSync(carpeta, { recursive: true, force: true }); }
});
