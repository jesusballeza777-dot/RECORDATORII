import { expect, test } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AcercaDe, Diagnostico } from '../../src/compartido/tipos';
import type { Configuracion } from '../../src/dominio/configuracion';
import {
  abrirCaptura, abrirConReloj, avisosEnPC, consultar, elegirEnDialogo, ordenar, ponerReloj, simulacion, type Programa,
} from './ayuda';

const irAConfiguracion = async (p: Programa) => {
  await p.ventana.locator('[data-prueba="nav-configuracion"]').click();
  await expect(p.ventana.locator('[data-prueba="titulo-configuracion"]')).toBeVisible();
};
const ordenarCrudo = (p: Programa, nombre: string, entrada: unknown) =>
  p.ventana.evaluate(([n, e]) => (window as unknown as { axiom: { ordenar(a: string, b: string, c: unknown): Promise<{ ok: boolean; codigo?: string }> } })
    .axiom.ordenar(n as string, crypto.randomUUID(), e), [nombre, entrada] as const);

test('H01.10 Configuracion muestra los valores del documento y lo guardado sigue al volver a abrir', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  const v = p.ventana;
  await irAConfiguracion(p);
  await expect(v.locator('[data-prueba="cfg-mostrar-titulo"]')).not.toBeChecked();
  await expect(v.locator('[data-prueba="cfg-silencio-desde"]')).toHaveValue('20:00');
  await expect(v.locator('[data-prueba="cfg-silencio-hasta"]')).toHaveValue('07:30');
  await expect(v.locator('[data-prueba="cfg-repaso"]')).toBeChecked();
  await expect(v.locator('[data-prueba="cfg-inicio"]')).toBeChecked();
  await expect(v.locator('[data-prueba="cfg-atajo-en-uso"]')).toHaveText('En uso: Ctrl + Alt + A');
  await expect(v.locator('[data-prueba="cfg-jornada-util"]')).toHaveText('Jornada útil: 480 minutos');
  await expect(v.locator('[data-prueba="cfg-avisos-guardar"]')).toBeDisabled();       // nada que guardar todavia

  // Jornada: sabado laboral, salida 17:00, un dia inhabil.
  await v.locator('[data-prueba="cfg-dia-6"]').check();
  await v.locator('[data-prueba="cfg-jornada-fin"]').fill('17:00');
  await expect(v.locator('[data-prueba="cfg-jornada-util"]')).toHaveText('Jornada útil: 420 minutos');
  await v.locator('[data-prueba="cfg-inhabil-dia"]').fill('2027-02-01');
  await v.locator('[data-prueba="cfg-inhabil-agregar"]').click();
  await expect(v.locator('[data-prueba="cfg-inhabiles"]')).toContainText('lunes 1 de febrero de 2027');
  await v.locator('[data-prueba="cfg-jornada-guardar"]').click();
  await expect(v.locator('[data-prueba="cfg-jornada-guardado"]')).toBeVisible();

  // Una salida antes de la entrada no se guarda.
  await v.locator('[data-prueba="cfg-jornada-fin"]').fill('08:00');
  await v.locator('[data-prueba="cfg-jornada-guardar"]').click();
  await expect(v.locator('[data-prueba="cfg-jornada-fallas"]')).toHaveText('La salida debe ser después de la entrada.');

  await v.locator('[data-prueba="cfg-silencio-desde"]').fill('21:15');
  await v.locator('[data-prueba="cfg-avisos-guardar"]').click();
  await expect(v.locator('[data-prueba="cfg-avisos-guardado"]')).toBeVisible();
  await p.cerrar({ conservarDatos: true });

  const q = await abrirConReloj('2027-01-04T08:05', [], p.datos);
  try {
    const c = await consultar<Configuracion>(q, 'configuracion');
    expect(c.jornada).toEqual({ dias: [1, 2, 3, 4, 5, 6], inicio: '09:00', fin: '17:00', reservaMin: 60, inhabiles: ['2027-02-01'] });
    expect(c.avisos.silencioDesde).toBe('21:15');
    await irAConfiguracion(q);
    await expect(q.ventana.locator('[data-prueba="cfg-silencio-desde"]')).toHaveValue('21:15');
  } finally {
    await q.cerrar();
  }
});

test('T44 (programa, otro programa simulado) atajo ocupado: lo informa y permite elegir otro', async () => {
  const p = await abrirConReloj('2027-01-04T08:00', [], undefined, { AXIOM_ATAJOS_OCUPADOS: 'Control+Alt+A,Control+Alt+B' });
  try {
    const v = p.ventana;
    // Lo informa en Hoy, con el camino para arreglarlo.
    await expect(v.locator('[data-prueba="franja-atajo"]')).toContainText('Otro programa usa Ctrl + Alt + A.');
    await v.locator('[data-prueba="franja-atajo-boton"]').click();
    await expect(v.locator('[data-prueba="cfg-atajo-ocupado"]')).toContainText('Otro programa usa Ctrl + Alt + A.');
    expect((await consultar<Diagnostico>(p, 'diagnostico')).atajoListo).toBe(false);

    // Otro atajo que tambien esta ocupado: se rechaza y no se guarda.
    await v.locator('[data-prueba="cfg-atajo-tecla"]').selectOption('B');
    await v.locator('[data-prueba="cfg-programa-guardar"]').click();
    await expect(v.locator('[data-prueba="cfg-programa-fallas"]')).toHaveText('Otro programa ya usa ese atajo. Elige otro.');
    expect((await consultar<Configuracion>(p, 'configuracion')).programa.atajo).toBe('Control+Alt+A');

    // Uno libre: queda en uso y el aviso desaparece.
    await v.locator('[data-prueba="cfg-atajo-tecla"]').selectOption('Q');
    await v.locator('[data-prueba="cfg-programa-guardar"]').click();
    await expect(v.locator('[data-prueba="cfg-atajo-en-uso"]')).toHaveText('En uso: Ctrl + Alt + Q');
    await expect(v.locator('[data-prueba="cfg-atajo-ocupado"]')).toHaveCount(0);
    expect(await p.app.evaluate(({ globalShortcut }) => [globalShortcut.isRegistered('Control+Alt+Q'), globalShortcut.isRegistered('Control+Alt+A')]))
      .toEqual([true, false]);
    await v.locator('[data-prueba="nav-hoy"]').click();
    await expect(v.locator('[data-prueba="franja-atajo"]')).toHaveCount(0);
    const c = await abrirCaptura(p);
    await expect(c.locator('[data-prueba="captura-atajo"]')).toHaveText('Ctrl + Alt + Q');

    // Sin Ctrl ni Alt no se acepta.
    await irAConfiguracion(p);
    await v.locator('[data-prueba="cfg-atajo-Control"]').uncheck();
    await v.locator('[data-prueba="cfg-atajo-Alt"]').uncheck();
    await v.locator('[data-prueba="cfg-atajo-Shift"]').check();
    await v.locator('[data-prueba="cfg-programa-guardar"]').click();
    await expect(v.locator('[data-prueba="cfg-programa-fallas"]')).toHaveText('Elige Ctrl o Alt además de la tecla.');
  } finally {
    await p.cerrar();
  }
});

test('T44 el atajo elegido sigue al volver a abrir y cambiarlo suelta el anterior', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  await ordenar(p, 'guardarConfiguracion', { clave: 'programa', valor: { iniciarConWindows: true, atajo: 'Control+Shift+F9', tema: 'sistema' } });
  expect(await p.app.evaluate(({ globalShortcut }) => [globalShortcut.isRegistered('Control+Shift+F9'), globalShortcut.isRegistered('Control+Alt+A')]))
    .toEqual([true, false]);
  await p.cerrar({ conservarDatos: true });
  const q = await abrirConReloj('2027-01-04T08:05', [], p.datos);
  try {
    expect((await consultar<AcercaDe>(q, 'acercaDe')).atajoEnUso).toBe('Control+Shift+F9');
    await q.ventana.locator('[data-prueba="nav-diagnostico"]').click();
    await expect(q.ventana.locator('[data-prueba="atajo"]')).toContainText('Atajo Ctrl + Mayús + F9');
  } finally {
    await q.cerrar();
  }
});

test('T36 (L) inicio con Windows: se pide al sistema al arrancar y al cambiarlo; arranca oculto y recupera lo atrasado', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  expect((await simulacion(p)).inicioConWindows).toBe(true);           // valor inicial del documento: si
  await irAConfiguracion(p);
  await expect(p.ventana.locator('[data-prueba="cfg-inicio-real"]')).toHaveText('Windows lo tiene activado.');
  await p.ventana.locator('[data-prueba="cfg-inicio"]').uncheck();
  await p.ventana.locator('[data-prueba="cfg-programa-guardar"]').click();
  await expect(p.ventana.locator('[data-prueba="cfg-inicio-real"]')).toHaveText('Windows lo tiene desactivado.');
  expect((await simulacion(p)).inicioConWindows).toBe(false);
  await p.ventana.locator('[data-prueba="cfg-inicio"]').check();
  await p.ventana.locator('[data-prueba="cfg-programa-guardar"]').click();
  await expect(p.ventana.locator('[data-prueba="cfg-inicio-real"]')).toHaveText('Windows lo tiene activado.');
  await ordenar(p, 'capturar', { texto: 'Pendiente de antes de apagar', origen: 'manual', recordar: { dia: '2027-01-04', hora: '17:00' } });
  await p.cerrar({ conservarDatos: true });

  // "Reinicio de la PC": Windows abre AXIOM con --oculto al dia siguiente.
  const q = await abrirConReloj('2027-01-05T08:40', ['--oculto'], p.datos);
  try {
    expect(await q.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((x) => x.isVisible()).length)).toBe(0);
    await expect.poll(async () => (await avisosEnPC(q)).length).toBe(1);
    expect((await avisosEnPC(q))[0]).toMatchObject({ numero: 'P-001', atrasado: true });
  } finally {
    await q.cerrar();
  }
});

test('H01.10 tema: oscuro y claro cambian los colores; "El de Windows" lo deja al sistema', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    const fondo = () => v.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const fuente = () => p.app.evaluate(({ nativeTheme }) => nativeTheme.themeSource);
    const marca = () => v.evaluate(() => document.documentElement.dataset.tema);
    expect(await fuente()).toBe('system');
    await irAConfiguracion(p);
    await v.locator('[data-prueba="cfg-tema"]').getByText('Oscuro').click();
    await v.locator('[data-prueba="cfg-programa-guardar"]').click();
    await expect.poll(fuente).toBe('dark');
    await expect.poll(fondo).toBe('rgb(15, 24, 38)');
    expect(await marca()).toBe('oscuro');
    const c = await abrirCaptura(p);                              // la ventana de captura usa el mismo tema
    await expect.poll(() => c.evaluate(() => document.documentElement.dataset.tema)).toBe('oscuro');
    await v.locator('[data-prueba="cfg-tema"]').getByText('Claro').click();
    await v.locator('[data-prueba="cfg-programa-guardar"]').click();
    await expect.poll(fuente).toBe('light');
    await expect.poll(fondo).toBe('rgb(243, 246, 251)');
  } finally {
    await p.cerrar();
  }
});

test('H01.10 carpeta de respaldo: se elige, se guarda y una carpeta que no existe se rechaza', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    const carpeta = mkdtempSync(join(tmpdir(), 'axiom-respaldos-'));
    await irAConfiguracion(p);
    await expect(v.locator('[data-prueba="cfg-sin-carpeta"]')).toBeVisible();
    await elegirEnDialogo(p, null);                              // Francisco cancela el dialogo: no cambia nada
    await v.locator('[data-prueba="cfg-carpeta-elegir"]').click();
    await expect(v.locator('[data-prueba="cfg-respaldo-guardar"]')).toBeDisabled();
    await elegirEnDialogo(p, carpeta);
    await v.locator('[data-prueba="cfg-carpeta-elegir"]').click();
    await expect(v.locator('[data-prueba="cfg-carpeta"]')).toHaveText(carpeta);
    await v.locator('[data-prueba="cfg-respaldo-guardar"]').click();
    await expect(v.locator('[data-prueba="cfg-respaldo-guardado"]')).toBeVisible();
    expect((await consultar<Configuracion>(p, 'configuracion')).respaldo.carpeta).toBe(carpeta);

    const r = await ordenarCrudo(p, 'guardarConfiguracion', { clave: 'respaldo', valor: { carpeta: join(carpeta, 'no-existe') } });
    expect(r).toMatchObject({ ok: false, codigo: 'CARPETA_NO_DISPONIBLE' });
    expect((await consultar<Configuracion>(p, 'configuracion')).respaldo.carpeta).toBe(carpeta);
  } finally {
    await p.cerrar();
  }
});

test('H01.10 "Mostrar titulo" y el silencio configurado cambian lo que hace el programador', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const c = await ordenar<{ fichaId: string }>(p, 'capturar', { texto: 'Texto largo de la captura', origen: 'manual', recordar: { dia: '2027-01-04', hora: '09:00' } });
    await ordenar(p, 'editarFicha', { fichaId: c.fichaId, version: 1, campos: { titulo: 'Condiciones de crédito' } });
    await ordenar(p, 'guardarConfiguracion', { clave: 'avisos', valor: { mostrarTitulo: true, silencioDesde: '08:30', silencioHasta: '09:30', repasoManana: true } });
    await ponerReloj(p, '2027-01-04T09:00');                      // en silencio: se guarda, no se muestra
    expect(await avisosEnPC(p)).toHaveLength(0);
    await ponerReloj(p, '2027-01-04T09:30');
    await expect.poll(async () => (await avisosEnPC(p)).length).toBe(1);
    expect((await avisosEnPC(p))[0]).toMatchObject({ numero: 'P-001 · Condiciones de crédito' });
    await irAConfiguracion(p);
    await expect(p.ventana.locator('[data-prueba="cfg-ultimo-aviso"]')).toHaveText('hoy 09:30');
  } finally {
    await p.cerrar();
  }
});
