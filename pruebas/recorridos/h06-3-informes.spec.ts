import { expect, test, type Locator, type Page } from '@playwright/test';
import type { InformeDePeriodo } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, ponerReloj, type Programa } from './ayuda';

// H06.3 · Informe mensual y anual con corte, en la pantalla. Casos de docs/CASOS-F06.md, sección 5. Datos ficticios (18.3).
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const P = 100;
const medir = (p: Programa, mes: string, credito: number) => ordenar(p, 'registrarMedicion', { mes, totalCentavos: 100_000 * P, creditoCentavos: credito * P, fuente: 'Reporte mensual (ficticio)' });
const celdas = (v: Page, hoja: string, renglon: string) => x(v, `hoja-${hoja}`).locator('tbody tr').filter({ hasText: renglon }).locator('th, td');

/** Enero, febrero y marzo medidos; el reloj queda en el 2 de abril. */
async function tresMeses(p: Programa): Promise<void> {
  await ordenar(p, 'fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 1_200_000 * P });
  await ponerReloj(p, '2027-02-02T09:00'); await medir(p, '2027-01', 50_000);
  await ponerReloj(p, '2027-03-02T09:00'); await medir(p, '2027-02', 55_000);
  await ponerReloj(p, '2027-04-02T09:00'); await medir(p, '2027-03', 65_000);
}
async function irAInformes(p: Programa): Promise<void> {
  await x(p.ventana, 'nav-plan').click();
  await x(p.ventana, 'plan-pestana-objetivos').click();
  await x(p.ventana, 'plan-pestana-informes').click();
  await expect(x(p.ventana, 'informes')).toBeVisible();
}

test('T194 (programa) emitir el informe de marzo: las cifras de la pantalla son las del caso 5A y concilian con las mediciones', async () => {
  const p = await abrirConReloj('2027-01-11T09:00');
  try {
    const v = p.ventana;
    await tresMeses(p);
    await irAInformes(p);
    // Abre en el mes en curso (abril), sin informe; se retrocede a marzo.
    await expect(x(v, 'informe-periodo')).toHaveText('Informe de abril de 2027');
    await expect(x(v, 'informe-sera-parcial')).toBeVisible();
    await expect(x(v, 'informe-siguiente')).toBeDisabled();
    await x(v, 'informe-anterior').click();
    await expect(x(v, 'informe-periodo')).toHaveText('Informe de marzo de 2027');
    await expect(x(v, 'informe-vacio')).toContainText('Todavía no hay informe de marzo de 2027.');
    await expect(x(v, 'informe-sera-parcial')).toHaveCount(0);
    await x(v, 'informe-nota').fill('Marzo cerró arriba de febrero.');
    await x(v, 'informe-emitir').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Versión 1 emitida. Es una foto de este momento.');
    await expect(x(v, 'informe-sello')).toContainText('Versión 1. Es una foto de ese momento: no cambia aunque edites tus datos.');
    await expect(x(v, 'informe-estado')).toHaveText('Periodo cerrado');
    // Las cifras del caso 5A.
    await expect(x(v, 'informe-cifra-mes')).toContainText('65.00%');
    await expect(x(v, 'informe-cifra-mes')).toContainText('$65,000.00 de $100,000.00');
    await expect(x(v, 'informe-cifra-acumulado')).toContainText('56.66%');
    await expect(x(v, 'informe-cifra-acumulado')).toContainText('$170,000.00 de $300,000.00 · Objetivo del año: 70.00%');
    await expect(x(v, 'informe-nota-escrita')).toContainText('Marzo cerró arriba de febrero.');
    await expect(celdas(v, 'credito', 'Enero')).toHaveText(['Enero', '$100,000.00', '$50,000.00', '50.00%', 'versión 1']);
    await expect(celdas(v, 'credito', 'Marzo')).toHaveText(['Marzo', '$100,000.00', '$65,000.00', '65.00%', 'versión 1']);
    await expect(celdas(v, 'credito', 'Acumulado')).toHaveText(['Acumulado', '$300,000.00', '$170,000.00', '56.66%', '']);
    await expect(x(v, 'hoja-indicadores').locator('tbody tr')).toHaveCount(6);
    // Lo que se ve es lo que quedó guardado.
    const guardado = await consultar<InformeDePeriodo>(p, 'informe', { tipo: 'mensual', periodo: '2027-03' });
    expect(guardado.informe!.contenido.credito).toMatchObject({ delMes: { pb: 6500 }, acumulado: { totalCentavos: 300_000 * P, creditoCentavos: 170_000 * P, pb: 5666 } });
    // Puerta de salida: concilia con las mediciones originales, renglón por renglón.
    await expect(x(v, 'conciliacion-resultado')).toHaveText('Concilia con las mediciones originales');
    await expect(x(v, 'conciliacion-cambiaron')).toHaveCount(0);
    await x(v, 'conciliacion-ver').click();
    await expect(x(v, 'conciliacion-2027-03').locator('th, td')).toHaveText(['Marzo', '$100,000.00', '$65,000.00', 'versión 1', '$100,000.00', '$65,000.00', 'Sí', 'igual']);
    await expect(x(v, 'conciliacion-suma').locator('th, td')).toHaveText(['Suma', '$300,000.00', '$170,000.00', '', '$300,000.00', '$170,000.00', 'Sí', '']);
    // Emitir otra vez sin cambios no guarda otra versión.
    await x(v, 'informe-emitir').click();
    await expect(x(v, 'plan-dicho')).toHaveText('No hay cambios desde la versión 1: no se guardó otra.');
    await expect(x(v, 'informes')).toHaveAttribute('data-version', '1');
    // Queda en la bitácora.
    await x(v, 'nav-bitacora').click();
    await expect(x(v, 'titulo-bitacora')).toBeVisible();
    await expect(v.locator('main')).toContainText('Emitiste el informe de marzo de 2027 (versión 1)');
    await expect(v.locator('main')).toContainText('Crédito acumulado: 56.66% ($170,000.00 de $300,000.00)');
  } finally { await p.cerrar(); }
});

test('T195 (programa) corregir un dato después no cambia el informe emitido; la versión nueva trae lo corregido y la anterior se puede ver', async () => {
  const p = await abrirConReloj('2027-01-11T09:00');
  try {
    const v = p.ventana;
    await tresMeses(p);
    await ordenar(p, 'emitirInforme', { tipo: 'mensual', periodo: '2027-03' });
    const antes = JSON.stringify((await consultar<InformeDePeriodo>(p, 'informe', { tipo: 'mensual', periodo: '2027-03' })).informe);
    // El 5 de abril se corrige marzo en «Crédito».
    await ponerReloj(p, '2027-04-05T10:00');
    await medir(p, '2027-03', 70_000);
    expect(JSON.stringify((await consultar<InformeDePeriodo>(p, 'informe', { tipo: 'mensual', periodo: '2027-03' })).informe)).toBe(antes);
    await irAInformes(p);
    await x(v, 'informe-ir-2027-03').click();
    // El informe sigue diciendo lo que valía al emitirlo, y avisa que marzo se corrigió después.
    await expect(x(v, 'informe-cifra-mes')).toContainText('65.00%');
    await expect(x(v, 'informe-cifra-acumulado')).toContainText('56.66%');
    await expect(x(v, 'conciliacion-resultado')).toHaveText('Concilia con las mediciones originales');
    await expect(x(v, 'conciliacion-cambiaron')).toHaveText('Después de emitir se corrigió: marzo. El informe conserva lo que valía entonces.');
    await x(v, 'conciliacion-ver').click();
    await expect(x(v, 'conciliacion-2027-03').locator('th, td')).toHaveText(['Marzo', '$100,000.00', '$65,000.00', 'versión 1', '$100,000.00', '$65,000.00', 'Sí', 'cambió · versión 2: $100,000.00 · $70,000.00']);
    // Versión nueva: 70.00% y 58.33%.
    await x(v, 'informe-emitir').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Versión 2 emitida. Es una foto de este momento.');
    await expect(x(v, 'informe-cifra-mes')).toContainText('70.00%');
    await expect(x(v, 'informe-cifra-acumulado')).toContainText('58.33%');
    await expect(celdas(v, 'credito', 'Marzo')).toHaveText(['Marzo', '$100,000.00', '$70,000.00', '70.00%', 'versión 2']);
    await expect(x(v, 'conciliacion-cambiaron')).toHaveCount(0);
    // La versión 1 sigue ahí, idéntica.
    await x(v, 'informe-ver-version-1').click();
    await expect(x(v, 'informes')).toHaveAttribute('data-version', '1');
    await expect(x(v, 'informe-cifra-mes')).toContainText('65.00%');
    await expect(x(v, 'informe-cifra-acumulado')).toContainText('56.66%');
    await expect(x(v, 'informe-otra')).toHaveCount(0);   // solo se emite desde la más nueva
    expect(JSON.stringify((await consultar<InformeDePeriodo>(p, 'informe', { tipo: 'mensual', periodo: '2027-03', version: 1 })).informe)).toBe(antes);
  } finally { await p.cerrar(); }
});

test('T196 (programa) informe anual: doce meses, lo medido sumado y «falta medir»; un periodo que no empieza no se emite', async () => {
  const p = await abrirConReloj('2027-01-11T09:00');
  try {
    const v = p.ventana;
    await tresMeses(p);
    await irAInformes(p);
    await x(v, 'informe-tipo-anual').click();
    await expect(x(v, 'informe-periodo')).toHaveText('Informe anual 2027');
    await expect(x(v, 'informe-sera-parcial')).toBeVisible();
    await x(v, 'informe-emitir').click();
    await expect(x(v, 'informe-estado')).toHaveText('Parcial: el periodo no había terminado');
    await expect(x(v, 'informe-cifra-mes')).toHaveCount(0);
    await expect(x(v, 'informe-cifra-acumulado')).toContainText('56.66%');
    await expect(x(v, 'hoja-credito').locator('tbody tr')).toHaveCount(14);   // doce meses, acumulado y objetivo
    await expect(celdas(v, 'credito', 'Abril')).toHaveText(['Abril', 'Sin medición', '', '', '']);
    await expect(x(v, 'hoja-credito-pie')).toHaveText('Falta medir: abril.');
    await expect(x(v, 'hoja-indicadores').locator('tbody tr')).toHaveCount(4);   // enero a abril
    await expect(x(v, 'conciliacion-resultado')).toHaveText('Concilia con las mediciones originales');
    // El mensual y el anual no se mezclan.
    await x(v, 'informe-tipo-mensual').click();
    await expect(x(v, 'informe-periodo')).toHaveText('Informe de abril de 2027');
    await expect(x(v, 'informe-vacio')).toBeVisible();
    await expect(x(v, 'informe-emitidos')).toHaveCount(0);
    // Un mes que todavía no empieza se rechaza y no deja nada.
    await expect(ordenar(p, 'emitirInforme', { tipo: 'mensual', periodo: '2027-05' })).rejects.toThrow(/PERIODO_FUTURO/);
    expect((await consultar<InformeDePeriodo>(p, 'informe', { tipo: 'mensual', periodo: '2027-05' })).versiones).toEqual([]);
  } finally { await p.cerrar(); }
});
