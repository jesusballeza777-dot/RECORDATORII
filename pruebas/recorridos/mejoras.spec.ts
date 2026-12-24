import { expect, test } from '@playwright/test';
import type { DetalleFicha } from '../../src/compartido/tipos';
import { abrirCaptura, abrirConReloj, capturaCerrada, consultar, ordenar, ponerReloj, type Programa } from './ayuda';

// Mejoras tomadas de los mejores programas de pendientes (docs/INVESTIGACION-PRODUCTOS.md).

async function enLista(p: Programa, texto: string): Promise<string> {
  const c = await ordenar<{ fichaId: string }>(p, 'capturar', { texto, origen: 'manual' });
  await ordenar(p, 'moverEstado', { fichaId: c.fichaId, version: 1, destino: 'lista', datos: { siguienteAccion: 'Hacerlo', planFecha: '2027-01-04' } });
  return c.fichaId;
}

test('captura: una fecha escrita con palabras se propone como recordatorio y Tab la acepta; el texto no cambia', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const c = await abrirCaptura(p);
    const texto = c.locator('[data-prueba="captura-texto"]');
    await texto.fill('Pedir la carta a Carlos');
    await expect(c.locator('[data-prueba="captura-sugerencia"]')).toHaveCount(0);            // sin fecha no propone nada
    await texto.fill('Pedir la carta a Carlos mañana 9');
    await expect(c.locator('[data-prueba="captura-sugerencia"]')).toContainText('¿Te recuerdo mañana a las 09:00?');
    await texto.press('Tab');
    await expect(c.locator('[data-prueba="captura-sugerencia"]')).toHaveCount(0);
    await expect(c.locator('[data-prueba="cap-dia"]')).toHaveValue('2027-01-05');
    await expect(c.locator('[data-prueba="cap-hora"]')).toHaveValue('09:00');
    await expect(texto).toBeFocused();                                                       // sigue listo para Enter
    await texto.press('Enter');
    await expect(c.locator('[data-prueba="captura-guardado"]')).toBeVisible();
    await capturaCerrada(p);

    const f = (await consultar<{ fichas: { id: string }[] }>(p, 'bandeja')).fichas[0];
    const d = await consultar<DetalleFicha>(p, 'ficha', { fichaId: f!.id });
    expect(d.ficha.textoOriginal).toBe('Pedir la carta a Carlos mañana 9');                          // tal como se escribio
    expect(d.revisiones.map((r) => r.venceEn)).toEqual(['2027-01-05T15:00:00Z']);            // 09:00 de Monterrey
  } finally { await p.cerrar(); }
});

test('captura: si no se acepta la propuesta, Enter guarda sin recordatorio', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const c = await abrirCaptura(p);
    await c.locator('[data-prueba="captura-texto"]').fill('Cotizar tarimas el viernes 5pm');
    await expect(c.locator('[data-prueba="captura-sugerencia"]')).toContainText('vie 8 ene a las 17:00');
    await c.locator('[data-prueba="captura-texto"]').press('Enter');
    await capturaCerrada(p);
    const d = await consultar<DetalleFicha>(p, 'ficha', { fichaId: (await consultar<{ fichas: { id: string }[] }>(p, 'bandeja')).fichas[0]!.id });
    expect(d.revisiones).toEqual([]);
    // Tambien se acepta con el raton.
    const otra = await abrirCaptura(p);
    await otra.locator('[data-prueba="captura-texto"]').fill('Revisar factura en 2 horas');
    await otra.locator('[data-prueba="captura-sugerencia"]').click();
    await expect(otra.locator('[data-prueba="cap-hora"]')).toHaveValue('10:00');
    await expect(otra.locator('[data-prueba="cap-dia"]')).toHaveValue('2027-01-04');
  } finally { await p.cerrar(); }
});

test('paleta: Ctrl+K o "/" abren el buscador, que tambien lleva a pantallas y acciones', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    const id = await enLista(p, 'Pedir carta a Carlos para la bitácora');
    await v.keyboard.press('Control+k');
    await expect(v.locator('[data-prueba="buscador"]')).toBeFocused();
    await expect(v.locator('[data-prueba="accion-hoy"]')).toContainText('Ir a Hoy');         // sin escribir: todo lo que se puede hacer
    await expect(v.locator('[data-prueba="accion-bandeja"] kbd')).toHaveText('Alt + 3');
    // Escribir filtra acciones sin importar acentos; Enter ejecuta.
    await v.keyboard.type('configuracion');
    await expect(v.locator('[data-prueba="resultados"] button')).toHaveCount(1);
    await v.keyboard.press('Enter');
    await expect(v.locator('[data-prueba="titulo-configuracion"]')).toBeVisible();
    await expect(v.locator('[data-prueba="resultados"]')).toHaveCount(0);
    // Si el texto coincide con fichas y con pantallas, la ficha va primero.
    await v.locator('h1').first().click();
    await v.keyboard.press('/');
    await expect(v.locator('[data-prueba="buscador"]')).toBeFocused();
    await v.keyboard.type('bitacora');
    await expect(v.locator('[data-prueba="resultados"] button').first()).toHaveAttribute('data-prueba', 'resultado-1');
    await expect(v.locator('[data-prueba="accion-bitacora"]')).toBeVisible();
    await v.keyboard.press('ArrowDown');
    await v.keyboard.press('Enter');
    await expect(v.locator('[data-prueba="titulo-bitacora"]')).toBeVisible();
    // Y la ficha se abre igual que antes.
    await v.keyboard.press('Control+k');
    await v.keyboard.type('carta a carlos');
    await expect(v.locator('[data-prueba="resultado-1"]')).toBeVisible();
    await v.keyboard.press('Enter');
    await expect(v.locator('[data-prueba="detalle-ficha"]')).toBeVisible();
    await expect(v.locator('[data-prueba="texto-original"]')).toHaveText('Pedir carta a Carlos para la bitácora');
    expect(id).toBeTruthy();
  } finally { await p.cerrar(); }
});

test('atajos: Alt + numero cambia de pantalla, C captura, ? muestra la lista con buscador; al escribir son texto', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    await v.locator('h1').first().click();
    await v.keyboard.press('Alt+3');
    await expect(v.locator('[data-prueba="nav-bandeja"]')).toHaveAttribute('aria-current', 'page');
    await v.keyboard.press('Alt+7');
    await expect(v.locator('[data-prueba="titulo-bitacora"]')).toBeVisible();
    await v.keyboard.press('Alt+r');                                                     // H05.1: Rendimiento
    await expect(v.locator('[data-prueba="nav-rendimiento"]')).toHaveAttribute('aria-current', 'page');
    await v.keyboard.press('Alt+1');
    await expect(v.locator('[data-prueba="titulo-hoy"]')).toBeVisible();

    await v.keyboard.press('?');
    await expect(v.locator('[data-prueba="atajos"]')).toBeVisible();
    await expect(v.locator('[data-prueba="atajos-lista"] > div')).toHaveCount(22);        // H03.4 sumó Alt + A (Agenda); H03.8, Alt + C (Crédito); H03.10, Alt + P (Piloto); H04.2, Alt + O (Plan); H05.1, Alt + R (Rendimiento)
    await v.keyboard.type('bitacora');                                                       // el foco esta en el buscador de atajos
    await expect(v.locator('[data-prueba="atajos-lista"] > div')).toHaveCount(1);
    await expect(v.locator('[data-prueba="atajos-lista"]')).toContainText('Alt + 7');
    await v.keyboard.press('Escape');
    await expect(v.locator('[data-prueba="atajos"]')).toHaveCount(0);
    await v.keyboard.press('F1');
    await expect(v.locator('[data-prueba="atajos"]')).toBeVisible();
    await v.locator('[data-prueba="atajos-cerrar"]').click();

    // Dentro de un campo, "c" y "?" son texto.
    await v.locator('[data-prueba="buscador"]').click();
    await v.keyboard.type('c?');
    await expect(v.locator('[data-prueba="buscador"]')).toHaveValue('c?');
    await expect(v.locator('[data-prueba="atajos"]')).toHaveCount(0);
    expect(p.app.windows().filter((w) => w.url().endsWith('#captura'))).toHaveLength(0);
    await v.keyboard.press('Escape');

    // Fuera de un campo, C abre la captura.
    await v.locator('h1').first().click();
    const [captura] = await Promise.all([p.app.waitForEvent('window'), v.keyboard.press('c')]);
    expect(captura.url()).toContain('#captura');
  } finally { await p.cerrar(); }
});

test('Bitacora: todo el historial junto, por dia, con filtros, busqueda y paso a la ficha', async () => {
  const p = await abrirConReloj('2027-01-04T09:00');
  try {
    const v = p.ventana;
    const uno = await enLista(p, 'Pedir carta a Carlos');
    await ponerReloj(p, '2027-01-05T11:00');
    await enLista(p, 'Cotizar tarimas con Laura');
    await ordenar(p, 'completar', { fichaId: uno, version: 2, resultado: 'Carta recibida' });

    await v.locator('[data-prueba="nav-bitacora"]').click();
    await expect(v.locator('[data-prueba="bitacora-cuenta"]')).toHaveText('5 movimientos');
    await expect(v.locator('[data-prueba="bitacora-dia-2027-01-05"] h2')).toContainText('Hoy');
    await expect(v.locator('[data-prueba="bitacora-dia-2027-01-04"] h2')).toContainText('Ayer');
    await expect(v.locator('[data-prueba="bitacora-dia-2027-01-05"] li')).toHaveCount(3);
    await expect(v.locator('[data-prueba="bitacora-dia-2027-01-05"] li').first()).toContainText('Completada');
    await expect(v.locator('[data-prueba="bitacora-dia-2027-01-05"] li').first()).toContainText('«Carta recibida»');

    await v.locator('[data-prueba="bitacora-grupo-cierres"]').click();
    await expect(v.locator('[data-prueba="bitacora-cuenta"]')).toHaveText('1 movimiento');
    await v.locator('[data-prueba="bitacora-grupo-todo"]').click();
    await v.locator('[data-prueba="bitacora-texto"]').fill('LAÚRA');          // sin importar mayusculas ni acentos
    await expect(v.locator('[data-prueba="bitacora-cuenta"]')).toHaveText('2 movimientos');
    await v.locator('[data-prueba="bitacora-texto"]').fill('nada de esto existe');
    await expect(v.locator('[data-prueba="bitacora-vacia"]')).toHaveText('Nada coincide con ese filtro.');
    await v.locator('[data-prueba="bitacora-texto"]').fill('');

    // Lo que se hace mientras la Bitacora esta abierta aparece solo.
    await ordenar(p, 'capturar', { texto: 'Llego mientras miraba', origen: 'manual' });
    await expect(v.locator('[data-prueba="bitacora-cuenta"]')).toHaveText('6 movimientos');
    await v.locator('[data-prueba="bitacora-ficha-1"]').first().click();
    await expect(v.locator('[data-prueba="texto-original"]')).toHaveText('Pedir carta a Carlos');
  } finally { await p.cerrar(); }
});

test('Bitacora: con mucho historial se ve por partes y no se salta nada', async () => {
  const p = await abrirConReloj('2027-01-04T09:00');
  try {
    const v = p.ventana;
    for (let i = 0; i < 65; i += 1) await ordenar(p, 'capturar', { texto: `Ficha ${i}`, origen: 'manual' });
    await v.locator('[data-prueba="nav-bitacora"]').click();
    await expect(v.locator('[data-prueba="bitacora-cuenta"]')).toHaveText('65 movimientos');
    await expect(v.locator('[data-prueba="bitacora-eventos"] li')).toHaveCount(60);
    await v.locator('[data-prueba="bitacora-mas"]').click();
    await expect(v.locator('[data-prueba="bitacora-eventos"] li')).toHaveCount(65);
    await expect(v.locator('[data-prueba="bitacora-mas"]')).toHaveCount(0);
  } finally { await p.cerrar(); }
});

test('Hecho hoy: lo completado y capturado del dia aparece en Hoy y lleva a la Bitacora', async () => {
  const p = await abrirConReloj('2027-01-04T09:00');
  try {
    const v = p.ventana;
    await expect(v.locator('[data-prueba="hecho-resumen"]')).toHaveText('Todavía no anotas nada hoy.');
    const uno = await enLista(p, 'Pedir carta a Carlos');
    await ordenar(p, 'completar', { fichaId: uno, version: 2 });
    await expect(v.locator('[data-prueba="hecho-resumen"]')).toHaveText('1 completada · 1 capturada · 3 movimientos');
    await expect(v.locator('[data-prueba="hecho-ficha-1"]')).toContainText('Pedir carta a Carlos');
    await ponerReloj(p, '2027-01-05T09:00');
    await v.locator('[data-prueba="nav-avisos"]').click();
    await v.locator('[data-prueba="nav-hoy"]').click();
    await expect(v.locator('[data-prueba="hecho-resumen"]')).toHaveText('Todavía no anotas nada hoy.');   // dia nuevo, cuenta nueva
    await v.locator('[data-prueba="hecho-bitacora"]').click();
    await expect(v.locator('[data-prueba="titulo-bitacora"]')).toBeVisible();
  } finally { await p.cerrar(); }
});

test('BU01 el buscador queda encima de cada pantalla: sus resultados se ven y se pulsan con el ratón', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    // De pantalla en pantalla, siempre con el ratón sobre la lista de resultados (antes quedaba detrás del contenido).
    const pantallas = ['avisos', 'bandeja', 'seguimiento', 'abiertas', 'agenda', 'credito', 'plan', 'rendimiento', 'cerradas', 'notas', 'proveedores', 'bitacora', 'configuracion', 'diagnostico', 'piloto', 'hoy'];
    await expect(v.locator('[data-prueba="nav-hoy"]')).toHaveAttribute('aria-current', 'page');
    for (const destino of pantallas) {
      await v.keyboard.press('Control+k');
      await expect(v.locator('[data-prueba="buscador"]')).toBeFocused();
      const accion = v.locator(`[data-prueba="accion-${destino}"]`);
      await accion.scrollIntoViewIfNeeded();
      // El punto del centro del renglón pertenece al renglón: nada lo tapa.
      const encima = await accion.evaluate((e) => { const r = e.getBoundingClientRect(); const arriba = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return arriba !== null && e.contains(arriba); });
      expect(encima, `en el camino a «${destino}» algo tapa la lista del buscador`).toBe(true);
      await accion.click();
      await expect(v.locator(`[data-prueba="nav-${destino}"]`)).toHaveAttribute('aria-current', 'page');
    }
  } finally { await p.cerrar(); }
});
