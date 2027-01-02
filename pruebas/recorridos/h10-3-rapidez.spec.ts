import { expect, test, type Locator, type Page } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import type { Bitacora } from '../../src/compartido/tipos';
import { PANTALLAS_MEDIDAS } from '../../src/compartido/tipos';
import { abrirConReloj, capturar, consultar, irA, ordenar } from './ayuda';

// H10.3 · Diagnóstico › Rapidez, visto en la pantalla. Datos ficticios (18.3).
// La medición con 10,000 pendientes es `npm run medir`; aquí el programa de pruebas usa un volumen pequeño para no tardar.
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const basesDeMedir = (): string[] => readdirSync(tmpdir()).filter((n) => n.startsWith('axiom-medir-'));

test('T242 (programa) Rapidez mide con mis datos sin guardar nada, y con datos de ejemplo en una base aparte que se borra', async () => {
  const p = await abrirConReloj('2027-01-11T09:00');
  try {
    const v = p.ventana;
    for (const texto of ['Pedir cotización de lámina', 'Confirmar entrega de tornillo', 'Revisar factura de solvente']) await ordenar(p, 'capturar', { texto, origen: 'manual' });
    const historial = (await consultar<Bitacora>(p, 'bitacora', {})).total;
    expect(historial).toBeGreaterThanOrEqual(3);
    const sobrantes = basesDeMedir();

    await irA(p, 'diagnostico');
    const tarjeta = x(v, 'rapidez');
    await expect(tarjeta.getByRole('heading', { name: 'Rapidez' })).toBeVisible();
    await expect(x(tarjeta, 'rapidez-resultado')).toHaveCount(0);
    // Sin pulsar nada ya dice cuánto tardó en abrir esta vez (en la PC de quien lo usa).
    await expect(x(tarjeta, 'rapidez-arranque')).toHaveText(/^Esta vez, AXIOM tardó [\d.]+ segundos? en abrir y tener listo Hoy\.( De eso, [\d.]+ segundos? fueron para revisar que tus datos estén sanos\.)?$/);

    // 1. Con mis datos: responde enseguida, dice con cuántos midió y lista las 16 pantallas.
    await x(tarjeta, 'medir-mis-datos').click();
    const resultado = x(tarjeta, 'rapidez-resultado');
    await expect(resultado).toHaveAttribute('data-con', 'mis_datos');
    await expect(x(tarjeta, 'rapidez-veredicto')).toContainText('Todo responde en menos de un segundo. Lo más lento fue');
    // (El historial completo tiene algún renglón más que la Bitácora: también cuenta lo que no es de un pendiente.)
    await expect(x(tarjeta, 'rapidez-volumen')).toHaveText(/^Medido con tus datos: 3 pendientes y \d renglones de historial\.$/);
    const conMisDatos = await x(tarjeta, 'rapidez-volumen').textContent();
    await expect(resultado.locator('tbody tr')).toHaveCount(PANTALLAS_MEDIDAS.length);
    await expect(x(resultado, 'rapidez-hoy').locator('th')).toHaveText('Hoy');
    await expect(x(resultado, 'rapidez-burbuja').locator('th')).toHaveText('Burbuja de próximos');
    // De la más lenta a la más rápida.
    const tiempos = (await resultado.locator('tbody td.rapidez-numero').allTextContents()).map(Number);
    expect(tiempos).toHaveLength(PANTALLAS_MEDIDAS.length);
    expect([...tiempos].sort((a, b) => b - a)).toEqual(tiempos);
    // Medir no guardó nada.
    expect((await consultar<Bitacora>(p, 'bitacora', {})).total).toBe(historial);

    // 2. Con datos de ejemplo: avisa que está trabajando, no deja pedir otra a la vez y entrega su resultado.
    await x(tarjeta, 'medir-ficticios').click();
    await expect(x(tarjeta, 'rapidez-avance')).toBeVisible();
    await expect(x(tarjeta, 'medir-mis-datos')).toBeDisabled();
    await expect(x(tarjeta, 'medir-ficticios')).toBeDisabled();
    await expect(resultado).toHaveAttribute('data-con', 'ficticios', { timeout: 60_000 });
    await expect(x(tarjeta, 'rapidez-avance')).toHaveCount(0);
    // «1 milésima» va en singular (textos.ts): en una máquina rápida la medición puede dar exactamente 1.
    await expect(x(tarjeta, 'rapidez-volumen')).toContainText(/^Medido con datos de ejemplo: 2\d\d pendientes y 2,\d{3} renglones de historial\. Guardar un pendiente con un avance tardó [\d.]+ milésimas? de segundo\.$/);
    await expect(x(tarjeta, 'rapidez-veredicto')).toContainText('Todo responde en menos de un segundo');
    await expect(resultado.locator('tbody tr')).toHaveCount(PANTALLAS_MEDIDAS.length);
    await expect(x(tarjeta, 'medir-ficticios')).toBeEnabled();

    // Mis datos siguen igual: los mismos tres pendientes y el mismo historial. Y la base de ejemplo ya no existe.
    expect((await consultar<Bitacora>(p, 'bitacora', {})).total).toBe(historial);
    expect(basesDeMedir()).toEqual(sobrantes);
    await x(tarjeta, 'medir-mis-datos').click();
    await expect(resultado).toHaveAttribute('data-con', 'mis_datos');
    await expect(x(tarjeta, 'rapidez-volumen')).toHaveText(conMisDatos!);
  } finally { await p.cerrar(); }
});

test('T244 (programa) mientras se mide con datos de ejemplo se puede seguir trabajando; al volver a Diagnóstico la medición sigue ahí y no se puede pedir dos veces', async () => {
  // Con 1,500 pendientes de ejemplo la medición dura lo suficiente para salir de la pantalla y volver.
  const p = await abrirConReloj('2027-01-11T09:00', [], undefined, { AXIOM_MEDIR_FICHAS: '1500' });
  try {
    const v = p.ventana;
    await irA(p, 'diagnostico');
    const tarjeta = x(v, 'rapidez');
    await x(tarjeta, 'medir-ficticios').click();
    await expect(x(tarjeta, 'rapidez-avance')).toContainText(/Creando los datos de ejemplo… \d+ %/);

    // Pedir otra a la vez, por fuera de los botones, se rechaza con su código.
    const otra = await v.evaluate(() => window.axiom.ordenar('medirRapidez', crypto.randomUUID(), { con: 'ficticios' }));
    expect(otra).toMatchObject({ ok: false, codigo: 'MEDICION_EN_CURSO' });

    // Se va a trabajar: captura un pendiente de verdad mientras la medición corre.
    await irA(p, 'bandeja');
    await capturar(p, 'Llamar a Aceros del Norte por la lámina');
    await expect(v.getByText('Llamar a Aceros del Norte por la lámina').first()).toBeVisible();

    // Vuelve: la tarjeta sigue midiendo (o ya terminó) y entrega su resultado sin pedirla otra vez.
    await irA(p, 'diagnostico');
    await expect(x(tarjeta, 'rapidez-avance').or(x(tarjeta, 'rapidez-resultado'))).toBeVisible();
    await expect(x(tarjeta, 'rapidez-resultado')).toHaveAttribute('data-con', 'ficticios', { timeout: 120_000 });
    await expect(x(tarjeta, 'rapidez-volumen')).toContainText(/^Medido con datos de ejemplo: 1,5\d\d pendientes y 15,\d{3} renglones de historial\./);

    // Lo capturado es lo único que hay en mis datos: nada de lo de ejemplo se coló.
    await x(tarjeta, 'medir-mis-datos').click();
    await expect(x(tarjeta, 'rapidez-resultado')).toHaveAttribute('data-con', 'mis_datos');
    await expect(x(tarjeta, 'rapidez-volumen')).toContainText('Medido con tus datos: 1 pendiente y');
    expect((await consultar<Bitacora>(p, 'bitacora', {})).eventos.every((e) => !JSON.stringify(e).includes('ficticio'))).toBe(true);
    expect(basesDeMedir()).toEqual([]);
  } finally { await p.cerrar(); }
});
