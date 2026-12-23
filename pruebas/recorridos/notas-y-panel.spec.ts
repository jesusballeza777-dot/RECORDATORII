import { expect, test, type Page } from '@playwright/test';
import { abrirConReloj, avanzarReloj, consultar, irA, ordenar, pasarTiempo, type Programa } from './ayuda';

// Notas rapidas, panel del dia y confirmaciones (rediseño de diciembre de 2026).
const v = (p: Programa, nombre: string) => p.ventana.locator(`[data-prueba="${nombre}"]`);
const notas = (p: Programa) => v(p, 'notas').locator('[data-prueba="nota"]');

test('N20 escribir una nota con color y fijada: Alt + N, Ctrl + Enter, y queda en la Bitacora', async () => {
  const p = await abrirConReloj();
  try {
    await p.ventana.locator('h1').first().click();
    await p.ventana.keyboard.press('Alt+n');
    await expect(v(p, 'titulo-notas')).toBeVisible();
    await expect(v(p, 'notas-vacio')).toBeVisible();
    await v(p, 'nota-guardar').click();
    await expect(v(p, 'notas-fallas')).toContainText('Escribe algo en la nota.');
    await v(p, 'nota-texto').fill('Teléfono de la aduana (ficticio): 555 010 0199');
    await v(p, 'nota-color-azul').check({ force: true });
    await v(p, 'nota-fijar').check();
    await v(p, 'nota-texto').press('Control+Enter');
    await expect(notas(p)).toHaveCount(1);
    await expect(notas(p)).toHaveAttribute('data-color', 'azul');
    await expect(notas(p)).toHaveAttribute('data-fijada', 'true');
    await expect(v(p, 'nota-texto')).toHaveValue('');
    await expect(v(p, 'notas-cuenta')).toHaveText('1 nota');
    await expect(v(p, 'tostada')).toHaveText('Nota guardada');
    await expect(v(p, 'tostada')).toHaveCount(0, { timeout: 6000 });           // se va sola
    await v(p, 'nota-texto').fill('Segunda nota');
    await v(p, 'nota-guardar').click();
    await expect(notas(p)).toHaveCount(2);
    await expect(notas(p).first()).toContainText('Teléfono de la aduana');     // la fijada va primero
    await v(p, 'notas-buscar').fill('segunda');
    await expect(notas(p)).toHaveCount(1);
    await v(p, 'notas-buscar').fill('nada de esto');
    await expect(v(p, 'notas-nada')).toBeVisible();
    await irA(p, 'bitacora');
    await v(p, 'bitacora-grupo-notas').click();
    await expect(p.ventana.getByText('Nota nueva')).toHaveCount(2);
    await expect(p.ventana.getByText('«Teléfono de la aduana (ficticio): 555 010 0199»')).toBeVisible();
  } finally { await p.cerrar(); }
});

test('N21 editar, cambiar color, soltar, archivar y restaurar: nada se borra', async () => {
  const p = await abrirConReloj();
  try {
    await ordenar(p, 'guardarNota', { texto: 'Pedir muestras', fijada: true });
    await irA(p, 'notas');
    await v(p, 'nota-abrir').click();
    await v(p, 'nota-editar-texto').fill('Pedir muestras de balatas');
    await p.ventana.locator('[data-prueba$="-color-verde"]').last().check({ force: true });
    await v(p, 'nota-editar-guardar').click();
    await expect(notas(p)).toContainText('Pedir muestras de balatas');
    await expect(notas(p)).toHaveAttribute('data-color', 'verde');
    await v(p, 'nota-fijar-boton').click();
    await expect(notas(p)).toHaveAttribute('data-fijada', 'false');
    await v(p, 'nota-archivar').click();
    await expect(notas(p)).toHaveCount(0);
    await expect(v(p, 'notas-aviso')).toContainText('Nota archivada');
    await expect(v(p, 'notas-archivadas')).toContainText('Archivadas (1)');
    await v(p, 'notas-archivadas').click();
    await expect(notas(p)).toContainText('Pedir muestras de balatas');
    await expect(v(p, 'nota-abrir')).toBeDisabled();                           // archivada no se edita
    await v(p, 'nota-restaurar').click();
    await expect(notas(p)).toHaveCount(0);
    await v(p, 'notas-activas').click();
    await expect(notas(p)).toHaveCount(1);
    const { notas: guardadas } = await consultar<{ notas: { version: number }[] }>(p, 'notas');
    expect(guardadas[0]!.version).toBe(5);                                     // texto+color, soltar, archivar, restaurar
    await irA(p, 'bitacora');
    for (const texto of ['Nota restaurada', 'Nota archivada', 'Texto: «Pedir muestras» → «Pedir muestras de balatas»', 'Color: Amarillo → Verde', 'Fijada: sí → no']) {
      await expect(p.ventana.getByText(texto)).toBeVisible();
    }
  } finally { await p.cerrar(); }
});

test('N22 convertir una nota en pendiente con recordatorio: nace la ficha, la nota queda archivada y ligada', async () => {
  const p = await abrirConReloj();
  try {
    await ordenar(p, 'guardarNota', { texto: 'Llamar a Laura por la lista de precios' });
    await irA(p, 'notas');
    await v(p, 'nota-convertir').click();
    await v(p, 'nota-recordar-manana').click();
    await expect(v(p, 'notas-aviso')).toContainText('La nota ya es el pendiente P-001.');
    await expect(notas(p)).toHaveCount(0);
    await v(p, 'notas-aviso-abrir').click();
    await expect(v(p, 'detalle-ficha')).toContainText('Llamar a Laura por la lista de precios');
    await expect(v(p, 'estado-ficha')).toHaveText('En Bandeja');
    await expect(v(p, 'historial')).toContainText('Nota convertida en P-001');
    const d = await consultar<{ fichas: { id: string }[] }>(p, 'bandeja');
    const f = await consultar<{ revisiones: { venceEn: string }[] }>(p, 'ficha', { fichaId: d.fichas[0]!.id });
    expect(f.revisiones.map((r) => r.venceEn)).toEqual(['2027-01-05T15:00:00Z']);   // mañana 9:00 de Monterrey
    await irA(p, 'notas');
    await v(p, 'notas-archivadas').click();
    await expect(v(p, 'nota-ficha')).toContainText('P-001');
    await v(p, 'nota-ficha').click();
    await expect(v(p, 'detalle-ficha')).toBeVisible();
  } finally { await p.cerrar(); }
});

test('N23 notas dentro de una ficha: se agregan en su detalle, salen en su historial y en la pantalla de Notas', async () => {
  const p = await abrirConReloj();
  try {
    const { fichaId } = await ordenar<{ fichaId: string }>(p, 'capturar', { texto: 'Negociar descuento con Aceros Muestra', origen: 'manual' });
    await ordenar(p, 'abrirFicha', { fichaId });
    await v(p, 'nota-ficha-texto').fill('Ofrecen 8 % si pagamos a 15 días');
    await v(p, 'nota-ficha-agregar').click();
    await expect(v(p, 'notas-de-ficha').locator('li')).toHaveCount(1);
    await expect(v(p, 'notas-de-ficha')).toContainText('Ofrecen 8 % si pagamos a 15 días');
    await expect(v(p, 'historial')).toContainText('Nota nueva');
    await expect(v(p, 'nota-ficha-texto')).toHaveValue('');
    await irA(p, 'notas');
    await expect(v(p, 'nota-ficha')).toContainText('P-001 Negociar descuento');
    await expect(v(p, 'nota-convertir')).toHaveCount(0);                      // ya acompaña a un pendiente
    await v(p, 'nota-ficha').click();
    await v(p, 'nota-ficha-archivar').click();
    await expect(v(p, 'notas-de-ficha').locator('li')).toHaveCount(0);
    await expect(v(p, 'historial')).toContainText('Nota archivada');
  } finally { await p.cerrar(); }
});

test('N24 panel del dia en Hoy: saludo, avance en el anillo, lo que viene con su cuenta regresiva y las notas fijadas', async () => {
  const p = await abrirConReloj('2027-01-04T10:02', [], undefined, { AXIOM_SIN_BURBUJA: '0' });
  try {
    await expect(v(p, 'panel-saludo')).toHaveText('Buenos días');
    await expect(v(p, 'panel-resumen')).toHaveText('Nada planeado para hoy todavía.');
    await expect(v(p, 'panel-vacio')).toBeVisible();
    const uno = await ordenar<{ fichaId: string }>(p, 'capturar', { texto: 'Llamar a Carlos', origen: 'manual', recordar: { dia: '2027-01-04', hora: '11:00' } });
    await ordenar(p, 'moverEstado', { fichaId: uno.fichaId, version: 1, destino: 'lista', datos: { siguienteAccion: 'Marcarle', planFecha: '2027-01-04' } });
    const dos = await ordenar<{ fichaId: string }>(p, 'capturar', { texto: 'Enviar lista', origen: 'manual' });
    await ordenar(p, 'moverEstado', { fichaId: dos.fichaId, version: 1, destino: 'lista', datos: { siguienteAccion: 'Enviarla', planFecha: '2027-01-04' } });
    await ordenar(p, 'guardarNota', { texto: 'Clave del almacén (ficticia): B-12', color: 'verde', fijada: true });
    await expect(v(p, 'panel-resumen')).toHaveText('Llevas 0 de 2 de hoy.');
    await expect(v(p, 'panel-anillo')).toHaveText('0%');
    await expect(v(p, 'proximo-1')).toContainText('en 58 min');
    await expect(v(p, 'proximo-1')).toContainText('P-001 · Llamar a Carlos');
    await avanzarReloj(p, 28);
    await expect(v(p, 'proximo-1')).toContainText('en 30 min');
    await ordenar(p, 'completar', { fichaId: dos.fichaId, version: 2 });
    await expect(v(p, 'panel-anillo')).toHaveText('50%');
    await expect(v(p, 'panel-resumen')).toHaveText('Llevas 1 de 2 de hoy.');
    // La nota fijada se ve en Hoy y en la burbuja (vista de lista); desde ahi se llega a Notas.
    await expect(v(p, 'panel-notas')).toContainText('Clave del almacén (ficticia): B-12');
    let burbuja: Page | undefined;
    await expect.poll(() => { burbuja = p.app.windows().find((w) => w.url().endsWith('#burbuja')); return burbuja !== undefined; }).toBe(true);
    await burbuja!.locator('[data-prueba="burbuja-lista"]').click();
    await expect(burbuja!.locator('[data-prueba="burbuja-nota-fijada"]')).toHaveText('Clave del almacén (ficticia): B-12');
    await burbuja!.locator('[data-prueba="burbuja-nota-fijada"]').click();
    await expect(v(p, 'titulo-notas')).toBeVisible();
    await irA(p, 'hoy');
    await v(p, 'proximo-1').click();
    await expect(v(p, 'detalle-ficha')).toContainText('Llamar a Carlos');
    // Completarla con los botones muestra la confirmacion, que se va sola.
    await v(p, 'accion-completar').click();
    await v(p, 'accion-confirmar').click();
    await expect(v(p, 'tostada')).toHaveText('¡Completada! Una menos.');
    await expect(v(p, 'estado-ficha')).toHaveText('Completada');
    // De tarde saluda distinto.
    await avanzarReloj(p, 240);
    await irA(p, 'hoy');
    await expect(v(p, 'panel-saludo')).toHaveText('Buenas tardes');
  } finally { await p.cerrar(); }
});

test('N25 "recordármelo en 1 hora" cuenta desde el momento del clic, aunque la pantalla lleve rato abierta', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    await ordenar(p, 'guardarNota', { texto: 'Pedir la carta de crédito' });
    await ordenar(p, 'guardarNota', { texto: 'Confirmar la entrega' });
    await irA(p, 'notas');
    await expect(notas(p)).toHaveCount(2);
    // El reloj avanza sin que la pantalla se entere (como cuando se deja abierta).
    await pasarTiempo(p, 75);
    await notas(p).filter({ hasText: 'Pedir la carta' }).locator('[data-prueba="nota-convertir"]').click();
    await v(p, 'nota-recordar-hora').click();
    await expect(v(p, 'notas-aviso')).toContainText('La nota ya es el pendiente P-001.');
    const d = await consultar<{ fichas: { id: string }[] }>(p, 'bandeja');
    const f = await consultar<{ revisiones: { venceEn: string }[] }>(p, 'ficha', { fichaId: d.fichas[0]!.id });
    expect(f.revisiones.map((r) => r.venceEn)).toEqual(['2027-01-04T16:15:00Z']);   // 09:15 + 1 h = 10:15 de Monterrey
  } finally { await p.cerrar(); }
});

