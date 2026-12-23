import { expect, test, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { abrirConReloj, avanzarReloj, avisosEnPC, consultar, irA, ordenar, reabrir, type Programa } from './ayuda';

// Burbuja flotante: la ventana pequeña, siempre encima, que dice lo que viene y cuanto falta.
const CON_BURBUJA = { AXIOM_SIN_BURBUJA: '0' };
const abrir = (inicio: string): Promise<Programa> => abrirConReloj(inicio, [], undefined, CON_BURBUJA);

async function burbujaDe(p: Programa): Promise<Page> {
  let b: Page | undefined;
  await expect.poll(() => { b = p.app.windows().find((w) => w.url().endsWith('#burbuja')); return b !== undefined; }).toBe(true);
  await b!.waitForLoadState('domcontentloaded');
  return b!;
}
/** La ventana de la burbuja vista desde el programa: lugar, tamaño y si esta a la vista. */
const ventanaBurbuja = (p: Programa) => p.app.evaluate(({ BrowserWindow, screen }) => {
  const v = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().endsWith('#burbuja'));
  return v ? { ...v.getBounds(), visible: v.isVisible(), encima: v.isAlwaysOnTop(), ajustable: v.isResizable(), area: screen.getPrimaryDisplay().workArea } : null;
});
const principalVisible = (p: Programa) => p.app.evaluate(({ BrowserWindow }) =>
  BrowserWindow.getAllWindows().find((x) => !x.webContents.getURL().includes('#'))?.isVisible() ?? false);
const recordatorio = (p: Programa, texto: string, hora: string, dia = '2027-01-04') =>
  ordenar<{ fichaId: string }>(p, 'capturar', { texto, origen: 'manual', recordar: { dia, hora } });
const b = (pagina: Page, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);

test('B20 la burbuja aparece sola, encima de todo, abajo a la derecha, y dice lo que viene y cuanto falta', async () => {
  const p = await abrir('2027-01-04T15:02');
  try {
    expect(p.ventana.url()).not.toContain('#');                          // la primera ventana sigue siendo la principal
    const burbuja = await burbujaDe(p);
    await expect(b(burbuja, 'burbuja-vacia')).toBeVisible();
    await recordatorio(p, 'Llamar a Carlos por la carta de crédito', '16:00');
    await recordatorio(p, 'Enviar lista de precios', '17:30');
    await expect(b(burbuja, 'burbuja-falta')).toHaveText('en 58 min');
    await expect(b(burbuja, 'burbuja-abrir')).toHaveText('Llamar a Carlos por la carta de crédito');
    await expect(b(burbuja, 'burbuja-anillo')).toHaveText('58 min');
    await expect(b(burbuja, 'burbuja-siguiente')).toContainText('hoy 16:00');
    const v = (await ventanaBurbuja(p))!;
    expect(v).toMatchObject({ visible: true, encima: true, ajustable: false, width: 348, height: 190 });
    expect(v.x + v.width).toBe(v.area.x + v.area.width - 18);
    expect(v.y + v.height).toBe(v.area.y + v.area.height - 18);
    // El tiempo corre solo: un minuto despues falta un minuto menos.
    await avanzarReloj(p, 1);
    await expect(b(burbuja, 'burbuja-falta')).toHaveText('en 57 min');
    // La burbuja no crea avisos de Windows: esos siguen con sus reglas.
    expect(await avisosEnPC(p)).toHaveLength(0);
  } finally { await p.cerrar(); }
});

test('B21 avisa al cruzar 1 hora y 30 minutos, y cuando llega la hora manda al centro de avisos', async () => {
  const p = await abrir('2027-01-04T14:58');
  try {
    const burbuja = await burbujaDe(p);
    await recordatorio(p, 'Llamar a Carlos', '16:00');
    await expect(b(burbuja, 'burbuja-falta')).toHaveText('en 1 h 2 min');
    await expect(b(burbuja, 'burbuja-hito')).toHaveCount(0);
    await avanzarReloj(p, 2);
    await expect(b(burbuja, 'burbuja-hito')).toHaveAttribute('data-hito', '60');
    await expect(b(burbuja, 'burbuja-hito')).toContainText('Falta 1 hora');
    await expect(b(burbuja, 'burbuja-hito')).toContainText('P-001 · Llamar a Carlos');
    await avanzarReloj(p, 30);
    await expect(b(burbuja, 'burbuja-hito')).toHaveAttribute('data-hito', '30');
    await expect(b(burbuja, 'burbuja-hito')).toContainText('Faltan 30 minutos');
    await avanzarReloj(p, 30);                                            // 16:00: el aviso de Windows sale por su cuenta
    await expect(b(burbuja, 'burbuja-hito')).toHaveAttribute('data-hito', '0');
    await expect(b(burbuja, 'burbuja-vencidos')).toHaveText('1 por atender');
    expect(await avisosEnPC(p)).toHaveLength(1);
    await b(burbuja, 'burbuja-vencidos').click();
    await expect(p.ventana.locator('[data-prueba="titulo-avisos"]')).toBeVisible();
  } finally { await p.cerrar(); }
});

test('B22 desde la burbuja: "+1 h" mueve el recordatorio y "Hecho" completa la ficha, con historial', async () => {
  const p = await abrir('2027-01-04T15:00');
  try {
    const burbuja = await burbujaDe(p);
    const { fichaId } = await recordatorio(p, 'Llamar a Carlos', '15:30');
    await expect(b(burbuja, 'burbuja-falta')).toHaveText('en 30 min');
    await b(burbuja, 'burbuja-mas-hora').click();
    await expect(b(burbuja, 'burbuja-falta')).toHaveText('en 1 h 30 min');
    await expect(b(burbuja, 'burbuja-nota')).toContainText('P-001 se recordará hoy 16:30');
    await b(burbuja, 'burbuja-hecho').click();
    await expect(b(burbuja, 'burbuja-nota')).toHaveText('P-001 completada');
    await expect(b(burbuja, 'burbuja-vacia')).toBeVisible();
    const d = await consultar<{ ficha: { estado: string }; historial: { tipo: string }[] }>(p, 'ficha', { fichaId });
    expect(d.ficha.estado).toBe('completada');
    expect(d.historial.map((e) => e.tipo)).toEqual(['completada', 'revision', 'revision', 'capturada']);
    await expect(b(burbuja, 'burbuja-hoy')).toHaveText('1 hecha hoy');
  } finally { await p.cerrar(); }
});

test('B23 si a la ficha le falta algo para cerrarse, "Hecho" no la cierra: abre la ficha en AXIOM', async () => {
  const p = await abrir('2027-01-04T15:00');
  try {
    const burbuja = await burbujaDe(p);
    const { fichaId } = await recordatorio(p, 'Entregar contrato firmado', '15:30');
    await ordenar(p, 'editarFicha', { fichaId, version: 1, campos: { requiereEvidencia: true } });
    await expect(b(burbuja, 'burbuja-abrir')).toHaveText('Entregar contrato firmado');
    await p.app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows().find((x) => !x.webContents.getURL().includes('#'))!.close(); });
    await expect.poll(() => principalVisible(p)).toBe(false);
    expect((await ventanaBurbuja(p))!.visible).toBe(true);               // cerrar AXIOM con la X no quita la burbuja
    await b(burbuja, 'burbuja-hecho').click();
    await expect(b(burbuja, 'burbuja-nota')).toHaveText('Falta algo para cerrarla. Te abrí la ficha.');
    await expect.poll(() => principalVisible(p)).toBe(true);
    await expect(p.ventana.locator('[data-prueba="detalle-ficha"]')).toContainText('Entregar contrato firmado');
    await expect(p.ventana.locator('[data-prueba="estado-ficha"]')).toHaveText('En Bandeja');
  } finally { await p.cerrar(); }
});

test('B24 tres tamaños que crecen desde su esquina, se recuerdan al volver a abrir, y la burbuja recuerda a donde se movio', async () => {
  const p = await abrir('2027-01-04T15:00');
  let q: Programa | null = null;
  try {
    const burbuja = await burbujaDe(p);
    await recordatorio(p, 'Uno', '16:00');
    await recordatorio(p, 'Dos', '17:00');
    await recordatorio(p, 'Tres', '10:00', '2027-01-05');
    const normal = (await ventanaBurbuja(p))!;
    await b(burbuja, 'burbuja-lista').click();
    await expect(b(burbuja, 'burbuja-siguientes').locator('li')).toHaveCount(2);
    await expect(b(burbuja, 'burbuja-siguientes')).toContainText('P-003 Tres');
    await expect.poll(async () => (await ventanaBurbuja(p))!.height).toBe(420);
    const lista = (await ventanaBurbuja(p))!;
    expect([lista.x + lista.width, lista.y + lista.height]).toEqual([normal.x + normal.width, normal.y + normal.height]);
    await b(burbuja, 'burbuja-achicar').click();
    await expect(b(burbuja, 'burbuja-mini')).toContainText('en 1 h · P-001');
    await expect.poll(async () => { const v = (await ventanaBurbuja(p))!; return [v.width, v.height]; }).toEqual([236, 52]);
    // Moverla (como al arrastrarla): su esquina queda anotada.
    await burbuja.waitForTimeout(400);                                   // nadie arrastra en el mismo instante en que cambia el tamaño
    await p.app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().endsWith('#burbuja'))!.setPosition(300, 200); });
    const archivo = join(p.datos, 'burbuja.json');
    await expect.poll(() => (existsSync(archivo) ? (JSON.parse(readFileSync(archivo, 'utf8')) as { derecha: number }).derecha : null)).toBe(536);
    expect(JSON.parse(readFileSync(archivo, 'utf8'))).toEqual({ modo: 'mini', derecha: 536, abajo: 252 });
    await p.cerrar({ conservarDatos: true });
    q = await reabrir(p.datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-01-04T15:10', ...CON_BURBUJA });
    const otra = await burbujaDe(q);
    await expect(b(otra, 'burbuja-mini')).toContainText('en 50 min · P-001');
    expect(await ventanaBurbuja(q)).toMatchObject({ x: 300, y: 200, width: 236, height: 52 });
    await b(otra, 'burbuja-mini').click();                                // un clic la agranda, sin moverle la esquina
    await expect.poll(async () => { const v = (await ventanaBurbuja(q!))!; return [v.x + v.width, v.y + v.height, v.width]; }).toEqual([536, 252, 348]);
  } finally { if (q) await q.cerrar(); else await p.cerrar(); }
});

test('B25 privacidad y apagado: ocultar los textos, cerrar la burbuja y volver a encenderla en Configuracion', async () => {
  const p = await abrir('2027-01-04T15:00');
  try {
    const burbuja = await burbujaDe(p);
    await recordatorio(p, 'Negociar descuento con Aceros Muestra', '16:00');
    await expect(b(burbuja, 'burbuja-abrir')).toHaveText('Negociar descuento con Aceros Muestra');
    await b(burbuja, 'burbuja-ojo').click();
    await expect(b(burbuja, 'burbuja-abrir')).toHaveText('Recordatorio');
    await expect(b(burbuja, 'burbuja')).not.toContainText('Aceros');
    await expect(b(burbuja, 'burbuja')).toContainText('P-001');
    await b(burbuja, 'burbuja-ocultar').click();
    await expect.poll(async () => (await ventanaBurbuja(p))!.visible).toBe(false);
    expect((await consultar<{ burbuja: object }>(p, 'configuracion')).burbuja).toEqual({ activa: false, mostrarTexto: false });
    await irA(p, 'configuracion');
    await p.ventana.locator('[data-prueba="cfg-burbuja-activa"]').check();
    await p.ventana.locator('[data-prueba="cfg-burbuja-texto"]').check();
    await p.ventana.locator('[data-prueba="cfg-burbuja-guardar"]').click();
    await expect.poll(async () => (await ventanaBurbuja(p))!.visible).toBe(true);
    await expect(b(burbuja, 'burbuja-abrir')).toHaveText('Negociar descuento con Aceros Muestra');
    // Los cambios quedan en la Bitacora dichos en palabras.
    await irA(p, 'bitacora');
    await expect(p.ventana.getByText('Burbuja a la vista: no → sí')).toBeVisible();
  } finally { await p.cerrar(); }
});

test('B26 la burbuja abre la ficha y la captura rapida, y no estorba a los avisos de Windows', async () => {
  const p = await abrir('2027-01-04T15:00');
  try {
    const burbuja = await burbujaDe(p);
    await recordatorio(p, 'Revisar cotización de llantas', '15:20');
    await b(burbuja, 'burbuja-abrir').click();
    await expect(p.ventana.locator('[data-prueba="detalle-ficha"]')).toContainText('Revisar cotización de llantas');
    await b(burbuja, 'burbuja-capturar').click();
    await expect.poll(() => p.app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows().find((v) => v.webContents.getURL().endsWith('#captura'))?.isVisible() ?? false)).toBe(true);
    await avanzarReloj(p, 20);
    expect((await avisosEnPC(p)).map((a) => a.numero)).toEqual(['P-001']);
    await expect(b(burbuja, 'burbuja-vencidos')).toHaveText('1 por atender');
    await b(burbuja, 'burbuja-hoy').click();
    await expect(p.ventana.locator('[data-prueba="titulo-hoy"]')).toBeVisible();
  } finally { await p.cerrar(); }
});

test('B27 un doble clic en "Hecho" completa solo esa ficha: no alcanza a la que sigue', async () => {
  const p = await abrir('2027-01-04T15:00');
  try {
    const burbuja = await burbujaDe(p);
    const uno = await recordatorio(p, 'Llamar a Carlos', '15:30');
    const dos = await recordatorio(p, 'Enviar lista a Laura', '16:00');
    await expect(b(burbuja, 'burbuja-abrir')).toHaveText('Llamar a Carlos');
    await b(burbuja, 'burbuja-hecho').dblclick();
    await expect(b(burbuja, 'burbuja-abrir')).toHaveText('Enviar lista a Laura');
    await expect(b(burbuja, 'burbuja-hecho')).toBeEnabled();            // el candado se suelta solo
    const estado = async (fichaId: string) => (await consultar<{ ficha: { estado: string } }>(p, 'ficha', { fichaId })).ficha.estado;
    expect(await estado(uno.fichaId)).toBe('completada');
    expect(await estado(dos.fichaId)).toBe('bandeja');
    // Lo mismo con "+1 h": dos clics seguidos lo mueven una hora, no dos.
    await b(burbuja, 'burbuja-mas-hora').dblclick();
    await expect(b(burbuja, 'burbuja-falta')).toHaveText('en 2 h');
    await burbuja.waitForTimeout(900);
    await expect(b(burbuja, 'burbuja-falta')).toHaveText('en 2 h');
  } finally { await p.cerrar(); }
});

test('B28 si la computadora estuvo dormida, el aviso dice lo que falta de verdad; dos a la vez se cuentan', async () => {
  const p = await abrir('2027-01-04T15:02');
  try {
    const burbuja = await burbujaDe(p);
    await recordatorio(p, 'Llamar a Carlos', '17:00');
    await recordatorio(p, 'Enviar lista a Laura', '17:10');
    await expect(b(burbuja, 'burbuja-falta')).toHaveText('en 1 h 58 min');
    await avanzarReloj(p, 87);                                           // de 118 a 31 minutos: la marca de 1 hora ya quedo atras
    await expect(b(burbuja, 'burbuja-hito')).toHaveAttribute('data-hito', '60');
    await expect(b(burbuja, 'burbuja-hito')).toContainText('Viene en 31 min');
    await expect(b(burbuja, 'burbuja-hito')).toContainText('P-001 · Llamar a Carlos · y 1 más');
  } finally { await p.cerrar(); }
});

test('B31 (H03.6) la burbuja anuncia una junta de la agenda: cuánto falta, avisa al cruzar 1 hora y al tocarla abre la Agenda', async () => {
  const p = await abrir('2027-01-04T14:58');
  try {
    const burbuja = await burbujaDe(p);
    await ordenar(p, 'moverBloque', { tipo: 'reunion', titulo: 'Junta con Finanzas', fecha: '2027-01-04', inicio: '16:00', fin: '17:00' });
    await expect(b(burbuja, 'burbuja-falta')).toHaveText('en 1 h 2 min');
    await expect(b(burbuja, 'burbuja-abrir')).toHaveText('Junta con Finanzas');
    await expect(b(burbuja, 'burbuja-etiqueta')).toHaveText('Agenda · Reunión');
    // Una junta solo se anuncia: no se da por hecha ni se mueve desde la burbuja.
    await expect(b(burbuja, 'burbuja-hecho')).toHaveCount(0);
    await expect(b(burbuja, 'burbuja-mas-hora')).toHaveCount(0);
    await avanzarReloj(p, 2);
    await expect(b(burbuja, 'burbuja-hito')).toHaveAttribute('data-hito', '60');
    await expect(b(burbuja, 'burbuja-hito')).toContainText('Reunión · Junta con Finanzas');
    // Al tocarla se abre la ventana principal en la Agenda.
    await b(burbuja, 'burbuja-abrir').click();
    await expect(p.ventana.locator('[data-prueba="agenda-fecha"]')).toHaveText('Agenda · lunes 4 de enero');
    // La burbuja no crea avisos de Windows.
    expect(await avisosEnPC(p)).toHaveLength(0);
    // Cuando la junta empieza deja de anunciarse.
    await avanzarReloj(p, 61);
    await expect(b(burbuja, 'burbuja-vacia')).toBeVisible();
  } finally { await p.cerrar(); }
});
