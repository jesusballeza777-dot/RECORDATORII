import { expect, test } from '@playwright/test';
import { spawn } from 'node:child_process';
import { abrirEnDiagnostico, argumentos, type Programa } from './ayuda';

// Parte L (Linux) de T35 y T40. La parte W se hace a mano en Windows: pruebas/manual-windows.md.

const estadoDeVentanas = (p: Programa) => p.app.evaluate(({ BrowserWindow }) =>
  BrowserWindow.getAllWindows().map((v) => ({ visible: v.isVisible(), destruida: v.isDestroyed() })));

/** Lo mismo que pulsar la X de la ventana. */
const cerrarConLaX = (p: Programa) => p.app.evaluate(({ BrowserWindow }) => {
  BrowserWindow.getAllWindows()[0]!.close();
});

test('T35 (L) cerrar con la X no termina el programa; Salir si lo termina', async () => {
  const p = await abrirEnDiagnostico();
  try {
    await expect.poll(() => estadoDeVentanas(p)).toEqual([{ visible: true, destruida: false }]);

    await cerrarConLaX(p);
    await expect.poll(() => estadoDeVentanas(p)).toEqual([{ visible: false, destruida: false }]);

    // El programa sigue vivo y atiende a la interfaz aunque la ventana este oculta.
    const r = await p.ventana.evaluate(() => window.axiom.consultar('diagnostico', undefined));
    expect(r.ok).toBe(true);
    expect(p.app.process().exitCode).toBeNull();

    // "Salir" del menu del icono llama a app.quit(): ahora si termina.
    const proceso = p.app.process();               // se guarda antes: al apagarse ya no se puede pedir
    const terminado = new Promise<void>((listo) => proceso.once('exit', () => listo()));
    // Se pide un instante despues, para que el programa alcance a contestar esta llamada
    // antes de apagarse (si no, la prueba falla a veces aunque el programa este bien).
    await p.app.evaluate(({ app }) => { setTimeout(() => app.quit(), 100); });
    await terminado;
    expect(proceso.exitCode).toBe(0);
  } finally {
    await p.cerrar();
  }
});

test('T40 (L) abrirlo otra vez no crea un segundo proceso y muestra la ventana', async () => {
  const p = await abrirEnDiagnostico();
  try {
    await cerrarConLaX(p);
    await expect.poll(() => estadoDeVentanas(p)).toEqual([{ visible: false, destruida: false }]);

    // Segunda apertura con la misma carpeta de datos, como un doble clic en el acceso directo.
    const electron = (await import('electron')).default as unknown as string;
    const segundo = spawn(electron, argumentos(), {
      env: { ...process.env, AXIOM_DATOS: p.datos }, stdio: 'ignore',
    });
    const codigo = await new Promise<number | null>((listo) => segundo.once('exit', listo));
    expect(codigo).toBe(0);

    // Sigue habiendo una sola ventana, y ahora esta a la vista.
    await expect.poll(() => estadoDeVentanas(p)).toEqual([{ visible: true, destruida: false }]);
    expect(p.app.process().exitCode).toBeNull();
  } finally {
    await p.cerrar();
  }
});

test('H01.2 con --oculto arranca sin mostrar la ventana y sigue vivo', async () => {
  const p = await abrirEnDiagnostico(['--oculto']);
  try {
    await p.ventana.waitForLoadState('load');
    await expect(p.ventana.getByRole('heading', { name: 'Estado del programa' })).toBeAttached();
    expect(await estadoDeVentanas(p)).toEqual([{ visible: false, destruida: false }]);
    expect(p.app.process().exitCode).toBeNull();
  } finally {
    await p.cerrar();
  }
});

test('H01.2 el atajo Ctrl+Alt+A queda registrado o se informa que esta ocupado', async () => {
  const p = await abrirEnDiagnostico();
  try {
    await expect(p.ventana.locator('[data-prueba="atajo"]'))
      .toContainText(/Listo para capturar|Otro programa lo está usando/);
  } finally {
    await p.cerrar();
  }
});

test('H01.2 el menu Capturar abre la ventana de captura aunque la principal este cerrada', async () => {
  const p = await abrirEnDiagnostico();
  try {
    await cerrarConLaX(p);
    await expect.poll(() => estadoDeVentanas(p)).toEqual([{ visible: false, destruida: false }]);
    // Lo mismo que elegir "Capturar" en el menu del icono o pulsar el atajo.
    const [captura] = await Promise.all([
      p.app.waitForEvent('window'),
      p.ventana.evaluate(() => window.axiom.ordenar('abrirCaptura', crypto.randomUUID(), undefined)),
    ]);
    await expect(captura.locator('[data-prueba="captura-texto"]')).toBeVisible();
    // La ventana principal sigue oculta: capturar no obliga a abrir todo el programa.
    expect((await estadoDeVentanas(p)).some((v) => !v.visible)).toBe(true);
  } finally {
    await p.cerrar();
  }
});
