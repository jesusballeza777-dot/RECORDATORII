import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { DetalleFicha, ListaDeFichas } from '../../src/compartido/tipos';
import { abrirConReloj, avanzarReloj, avisosEnPC, capturaCerrada, consultar, type Programa } from './ayuda';

/**
 * H10.4 · «Todo el recorrido funciona con teclado» (16.13). Una jornada completa SIN RATÓN: aquí no hay un solo clic,
 * ni se pone el foco «por dentro», ni se rellenan campos de golpe. Solo teclas, como quien no puede o no quiere usar
 * el ratón: letras, Tab, Mayús + Tab, flechas, Espacio, Enter, Escape y los atajos del programa.
 */
const x = (pagina: Page, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);

/** Pulsa Tab (o Mayús + Tab) hasta que el foco quede en el control pedido, o dentro de él. Devuelve cuántas veces hizo falta. */
async function tabHasta(pagina: Page, nombre: string, atras = false): Promise<number> {
  for (let veces = 1; veces <= 300; veces++) {
    await pagina.keyboard.press(atras ? 'Shift+Tab' : 'Tab');
    const llego = await pagina.evaluate((n) => document.activeElement?.closest(`[data-prueba="${n}"]`) !== null && document.activeElement !== document.body, nombre);
    if (llego) return veces;
  }
  throw new Error(`Con el teclado no se llega a «${nombre}»`);
}
const conFoco = (pagina: Page): Promise<string | null> => pagina.evaluate(() => document.activeElement?.getAttribute('data-prueba') ?? null);

/** La ventana de captura, abierta con la tecla «c» desde la ventana principal. */
async function capturaConTecla(p: Programa): Promise<Page> {
  await p.ventana.keyboard.press('c');
  let c: Page | undefined;
  await expect.poll(() => { c = p.app.windows().find((w) => w.url().endsWith('#captura')); return c !== undefined; }).toBe(true);
  await c!.waitForLoadState('domcontentloaded');
  await expect(x(c!, 'captura-texto')).toBeFocused();              // el cursor ya está donde se escribe
  return c!;
}

test('T252 (programa) una jornada completa solo con el teclado, sin un clic: capturar con recordatorio, clasificar, buscar, posponer un aviso, completar con nota, cambiar el tema y consultar los atajos', async () => {
  test.setTimeout(180_000);
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    await expect(x(v, 'nav-hoy')).toHaveAttribute('aria-current', 'page');

    // 1. Capturar. «c» abre la ventana con el cursor listo. Se escribe, se elige «hoy 16:00» con la flecha y se guarda.
    let c = await capturaConTecla(p);
    await c.keyboard.type('Pedir carta de condiciones al proveedor ficticio');
    await tabHasta(c, 'recordarme');
    await c.keyboard.press('ArrowRight');                           // de «No» a «hoy 16:00»
    await expect(x(c, 'recordarme').locator('input:checked')).toHaveValue('hoy');
    await tabHasta(c, 'captura-guardar');
    await c.keyboard.press('Enter');
    await expect(x(c, 'captura-guardado')).toHaveText('Guardado P-001');
    await capturaCerrada(p);
    // La segunda, a lo rápido: escribir y Enter.
    c = await capturaConTecla(p);
    await c.keyboard.type('Confirmar horario del taller');
    await c.keyboard.press('Enter');
    await expect(x(c, 'captura-guardado')).toHaveText('Guardado P-002');
    await capturaCerrada(p);

    // 2. Bandeja con Alt + 3. «1» = lo hago yo: el cursor cae en «qué sigue»; la fecha se elige con Tab y Espacio.
    await v.keyboard.press('Alt+3');
    await expect(v.locator('#titulo-clasificar')).toHaveText('¿Qué es P-001?');
    await v.keyboard.press('1');
    await expect(x(v, 'b-accion')).toBeFocused();
    await v.keyboard.type('Llamar y pedir la carta firmada');
    await tabHasta(v, 'b-fecha-hoy');
    await v.keyboard.press('Space');
    await tabHasta(v, 'clasificar-y-seguir');
    await v.keyboard.press('Enter');
    await expect(v.locator('#titulo-clasificar')).toHaveText('¿Qué es P-002?');
    // «4» = ya quedó, y Enter.
    await v.keyboard.press('4');
    await v.keyboard.press('Enter');
    await expect(x(v, 'bandeja-vacia')).toBeVisible();
    const abiertas = (await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'abiertas' })).fichas;
    expect(abiertas.map((f) => [f.numero, f.estado, f.siguienteAccion])).toEqual([[1, 'lista', 'Llamar y pedir la carta firmada']]);

    // 3. A las 16:00 llega el recordatorio. Avisos con Alt + 2; se pospone 15 minutos con Tab y Enter.
    await avanzarReloj(p, 8 * 60);
    await expect.poll(async () => (await avisosEnPC(p)).map((a) => a.numero)).toEqual(['P-001']);
    await v.keyboard.press('Alt+2');
    await expect(x(v, 'titulo-avisos')).toHaveText('Avisos · 1 sin atender');
    await tabHasta(v, 'aviso-posponer-15');
    await v.keyboard.press('Enter');
    await expect(x(v, 'pospuesto')).toBeVisible();

    // 4. Buscar con Ctrl + K, abrir con Enter y completar con una nota.
    await v.keyboard.press('Control+k');
    await expect(x(v, 'buscador')).toBeFocused();
    await v.keyboard.type('carta condiciones');
    await expect(x(v, 'resultados').locator('button')).toHaveCount(1);
    await v.keyboard.press('Enter');
    await expect(x(v, 'detalle-ficha').locator('h1')).toHaveText('P-001');
    await tabHasta(v, 'accion-completar');
    await v.keyboard.press('Enter');
    await expect(x(v, 'a-nota')).toBeFocused();                     // el cursor cae en el resultado
    await v.keyboard.type('Carta recibida por correo');
    await tabHasta(v, 'accion-confirmar');
    await v.keyboard.press('Enter');
    await expect(x(v, 'estado-ficha')).toHaveText('Completada');
    const cerradas = (await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'cerradas' })).fichas;
    expect(cerradas.map((f) => f.numero).sort()).toEqual([1, 2]);
    const d = await consultar<DetalleFicha>(p, 'ficha', { fichaId: cerradas.find((f) => f.numero === 1)!.id });
    expect(d.historial.map((e) => e.tipo)).toContain('completada');

    // 5. Configuración con Alt + 8: el tema se cambia con flechas y se guarda con Enter.
    await v.keyboard.press('Alt+8');
    await expect(x(v, 'nav-configuracion')).toHaveAttribute('aria-current', 'page');
    await tabHasta(v, 'cfg-tema');
    const tema = (): Promise<string | undefined> => v.evaluate(() => document.documentElement.dataset.tema);
    for (let i = 0; i < 3 && (await x(v, 'cfg-tema').locator('input:checked').getAttribute('value')) !== 'oscuro'; i++) await v.keyboard.press('ArrowRight');
    await expect(x(v, 'cfg-tema').locator('input:checked')).toHaveValue('oscuro');
    await tabHasta(v, 'cfg-programa-guardar');
    await v.keyboard.press('Enter');
    await expect.poll(tema).toBe('oscuro');
    // Al guardar, el botón se apaga (ya no hay nada que guardar). El teclado no se pierde: el siguiente Tab sigue
    // desde ahí, dentro de la pantalla, y no regresa al principio del menú.
    await expect(x(v, 'cfg-programa-guardar')).toBeDisabled();
    await v.keyboard.press('Tab');
    const sigue = await v.evaluate(() => ({ enLaPantalla: document.activeElement?.closest('main') !== null, cual: document.activeElement?.getAttribute('data-prueba') ?? null }));
    expect(sigue.enLaPantalla, `tras guardar, Tab cayó en ${sigue.cual}`).toBe(true);
    expect(sigue.cual).not.toBeNull();

    // 6. F1 abre la lista de atajos: el foco entra, Tab no se sale de ella, Escape la cierra y el foco regresa a donde estaba.
    await v.keyboard.press('F1');
    await expect(x(v, 'atajos-buscar')).toBeFocused();
    await v.keyboard.type('captur');
    await expect(x(v, 'atajos-lista').locator('dt')).toHaveCount(2);
    await v.keyboard.press('Tab');
    expect(await conFoco(v)).toBe('atajos-cerrar');
    await v.keyboard.press('Tab');
    expect(await conFoco(v)).toBe('atajos-buscar');                  // dio la vuelta dentro de la lista
    await v.keyboard.press('Shift+Tab');
    expect(await conFoco(v)).toBe('atajos-cerrar');
    await v.keyboard.press('Escape');
    await expect(x(v, 'atajos')).toHaveCount(0);
    expect(await conFoco(v)).toBe(sigue.cual);                       // el foco volvió al control desde el que se abrió

    // 7. De regreso a Hoy con Alt + 1.
    await v.keyboard.press('Alt+1');
    await expect(x(v, 'nav-hoy')).toHaveAttribute('aria-current', 'page');
  } finally { await p.cerrar(); }
});

test('T253 el recorrido de teclado de este archivo no usa el ratón ni atajos de la prueba (ni clic, ni rellenar de golpe, ni poner el foco por dentro)', () => {
  const fuente = readFileSync(__filename, 'utf8').split('\n').filter((l) => !l.includes('PROHIBIDO')).join('\n');
  const PROHIBIDO = /\.(click|dblclick|fill|focus|check|uncheck|hover|tap|dispatchEvent|selectOption|setInputFiles|dragTo|pressSequentially)\(|\.mouse\b/;
  expect(fuente).not.toMatch(PROHIBIDO);
});
