import { expect, test, type Page } from '@playwright/test';
import Database from 'better-sqlite3';
import { join } from 'node:path';
import type { FichaResumen, Respuesta } from '../../src/compartido/tipos';
import { abrirAxiom, type Programa } from './ayuda';

/** Pulsa "+ Capturar" y devuelve la ventana de captura rapida. */
async function abrirCaptura(p: Programa): Promise<Page> {
  const existente = p.app.windows().find((w) => w.url().endsWith('#captura'));
  if (existente) {
    await p.ventana.locator('[data-prueba="nav-capturar"]').click();
    await expect.poll(() => visible(p)).toBe(true);
    return existente;
  }
  const [captura] = await Promise.all([
    p.app.waitForEvent('window'),
    p.ventana.locator('[data-prueba="nav-capturar"]').click(),
  ]);
  await captura.waitForLoadState('domcontentloaded');
  await expect.poll(() => visible(p)).toBe(true);
  return captura;
}

const visible = (p: Programa) => p.app.evaluate(({ BrowserWindow }) =>
  BrowserWindow.getAllWindows().find((v) => v.webContents.getURL().endsWith('#captura'))?.isVisible() ?? false);

const buscar = (p: Programa, texto: string) => p.ventana.evaluate((t) =>
  window.axiom.consultar('buscar', { texto: t, exacto: false }), texto) as Promise<Respuesta<FichaResumen[]>>;

test('H01.5 capturar con Enter guarda, avisa "Guardado P-001" y cierra la ventana', async () => {
  const p = await abrirAxiom();
  try {
    const c = await abrirCaptura(p);
    const propiedades = await p.app.evaluate(({ BrowserWindow }) => {
      const v = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().endsWith('#captura'))!;
      return { encima: v.isAlwaysOnTop(), ancho: v.getSize()[0] };
    });
    expect(propiedades.encima).toBe(true);
    expect(propiedades.ancho).toBeLessThan(700);

    const texto = c.locator('[data-prueba="captura-texto"]');
    await expect(texto).toBeFocused();
    await expect(texto).toHaveValue('');                       // al abrir no pega solo
    await texto.fill('Paco, te paso la carta de crédito el jueves en la tarde. Carlos');
    await texto.press('Shift+Enter');                          // agrega un renglon, no guarda
    await texto.pressSequentially('Segundo renglón');
    await c.getByText('WhatsApp').click();
    await texto.press('Enter');
    await expect(c.locator('[data-prueba="captura-guardado"]')).toHaveText('Guardado P-001');
    await expect.poll(() => visible(p)).toBe(false);

    const r = await buscar(p, 'carta crédito');
    expect(r.ok && r.datos).toHaveLength(1);
    expect(r.ok && r.datos[0]).toMatchObject({ numero: 1, origen: 'whatsapp', estado: 'bandeja' });
    expect(r.ok && r.datos[0]!.texto).toContain('Carlos\nSegundo renglón');

    // La siguiente captura empieza vacia y recuerda el ultimo origen.
    const otra = await abrirCaptura(p);
    await expect(otra.locator('[data-prueba="captura-texto"]')).toHaveValue('');
    await expect(otra.getByRole('radio', { name: 'WhatsApp' })).toBeChecked();
  } finally {
    await p.cerrar();
  }
});

test('T34 (programa) un texto repetido avisa, ofrece abrir la anterior y permite guardar', async () => {
  const p = await abrirAxiom();
  try {
    let c = await abrirCaptura(p);
    await c.locator('[data-prueba="captura-texto"]').fill('Pedir carta a Carlos');
    await c.locator('[data-prueba="captura-texto"]').press('Enter');
    await expect.poll(() => visible(p)).toBe(false);

    c = await abrirCaptura(p);
    const texto = c.locator('[data-prueba="captura-texto"]');
    await texto.fill('  PEDIR   carta a carlos ');
    await texto.press('Enter');
    await expect(c.locator('[data-prueba="captura-repetido"]')).toContainText('Ya capturaste este mismo texto: P-001');
    await expect(c.locator('[data-prueba="captura-abrir-anterior"]')).toHaveText('Abrir P-001');
    let r = await buscar(p, 'carta');
    expect(r.ok && r.datos).toHaveLength(1);                    // todavia no se guardo la segunda

    await c.locator('[data-prueba="captura-guardar"]').click(); // "Guardar de todos modos"
    await expect(c.locator('[data-prueba="captura-guardado"]')).toHaveText('Guardado P-002');
    r = await buscar(p, 'carta');
    expect(r.ok && r.datos.map((f) => f.numero)).toEqual([2, 1]);
  } finally {
    await p.cerrar();
  }
});

test('T34 (programa) "Abrir P-001" muestra la ficha anterior en la ventana principal', async () => {
  const p = await abrirAxiom();
  try {
    let c = await abrirCaptura(p);
    await c.locator('[data-prueba="captura-texto"]').fill('Preguntar por el taller nuevo');
    await c.locator('[data-prueba="captura-texto"]').press('Enter');
    await expect.poll(() => visible(p)).toBe(false);
    c = await abrirCaptura(p);
    await c.locator('[data-prueba="captura-texto"]').fill('preguntar por el taller nuevo');
    await c.locator('[data-prueba="captura-texto"]').press('Enter');
    await c.locator('[data-prueba="captura-abrir-anterior"]').click();
    await expect(p.ventana.locator('[data-prueba="detalle-ficha"]')).toContainText('P-001');
    await expect(p.ventana.locator('[data-prueba="texto-original"]')).toHaveText('Preguntar por el taller nuevo');
  } finally {
    await p.cerrar();
  }
});

test('H01.5 Escape con texto conserva el borrador para la proxima vez', async () => {
  const p = await abrirAxiom();
  try {
    let c = await abrirCaptura(p);
    await c.locator('[data-prueba="captura-texto"]').fill('Texto a medias');
    await c.getByText('Correo').click();
    await c.locator('[data-prueba="captura-texto"]').press('Escape');
    await expect.poll(() => visible(p)).toBe(false);
    c = await abrirCaptura(p);
    await expect(c.locator('[data-prueba="captura-texto"]')).toHaveValue('Texto a medias');
    await expect(c.getByRole('radio', { name: 'Correo' })).toBeChecked();
    const r = await buscar(p, 'medias');
    expect(r.ok && r.datos).toHaveLength(0);
  } finally {
    await p.cerrar();
  }
});

test('H01.5 el borrador sobrevive a un cierre inesperado del programa', async () => {
  const p = await abrirAxiom();
  const c = await abrirCaptura(p);
  await c.locator('[data-prueba="captura-texto"]').fill('Esto no se debe perder aunque se vaya la luz');
  await expect.poll(async () => {
    const b = await p.ventana.evaluate(() => window.axiom.consultar<{ texto: string } | null>('borrador', undefined));
    return b.ok ? b.datos?.texto : null;
  }).toBe('Esto no se debe perder aunque se vaya la luz');
  const proceso = p.app.process();
  const muerto = new Promise<void>((listo) => proceso.once('exit', () => listo()));
  proceso.kill('SIGKILL');                                     // sin despedirse
  await muerto;

  const q = await abrirAxiom([], p.datos);
  try {
    const c2 = await abrirCaptura(q);
    await expect(c2.locator('[data-prueba="captura-texto"]')).toHaveValue('Esto no se debe perder aunque se vaya la luz');
  } finally {
    await q.cerrar();
  }
});

test('H01.5 un fallo de escritura no pierde el texto y Reintentar guarda una sola vez', async () => {
  const p = await abrirAxiom();
  // Preparacion: otro proceso toma la base, como haria un antivirus o un respaldo externo.
  const intruso = new Database(join(p.datos, 'axiom.db'));
  try {
    const c = await abrirCaptura(p);
    const texto = c.locator('[data-prueba="captura-texto"]');
    await texto.fill('No se pudo guardar a la primera');
    intruso.exec('BEGIN EXCLUSIVE');
    await texto.press('Enter');
    await expect(c.locator('[data-prueba="captura-fallo"]')).toContainText('Sin guardar. Tu texto sigue aquí.', { timeout: 15_000 });
    await expect(texto).toHaveValue('No se pudo guardar a la primera');
    await expect(c.locator('[data-prueba="captura-guardar"]')).toHaveText('Reintentar · Enter');

    intruso.exec('ROLLBACK');
    await c.locator('[data-prueba="captura-guardar"]').click();
    await expect(c.locator('[data-prueba="captura-guardado"]')).toHaveText('Guardado P-001');
    const r = await buscar(p, 'primera');
    expect(r.ok && r.datos).toHaveLength(1);
  } finally {
    intruso.close();
    await p.cerrar();
  }
});
