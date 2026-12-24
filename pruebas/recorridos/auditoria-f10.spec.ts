import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { LUNES_DE_SEMILLA } from '../semilla';
import { abrirConReloj, irA, ponerReloj, type Programa } from './ayuda';

/** Auditoría de F10: lo que la revisión independiente encontró y solo se puede comprobar con el programa abierto. */
const usoEnDisco = (p: Programa): { desde: string | null; partes: Record<string, { ultima: string; dias: string[] }> } =>
  JSON.parse(readFileSync(join(p.datos, 'uso.json'), 'utf8')) as never;

test('T279 (programa) auditoría de F10: tras un clic en el texto de la lista de atajos, Tab no se sale de ella y Esc la cierra', async () => {
  const p = await abrirConReloj(`${LUNES_DE_SEMILLA}T09:00`);
  try {
    // La ventana ya cargó, pero el programa puede tardar un instante en estar listo para oír teclas (en Windows de GitHub, más).
    await expect(p.ventana.locator('[data-prueba="nav-hoy"]')).toBeVisible();
    await expect(p.ventana.locator('[data-prueba="titulo-hoy"], h1').first()).toBeVisible();
    await p.ventana.keyboard.press('F1');
    const lista = p.ventana.locator('[data-prueba="atajos"]');
    await expect(lista).toBeVisible();
    // Un clic en el texto de ayuda (no es un control): el foco sale del buscador.
    await lista.locator('.ayuda').click();
    await expect(p.ventana.locator('[data-prueba="atajos-buscar"]')).not.toBeFocused();
    const dentro = (): Promise<boolean> => p.ventana.evaluate(() => document.activeElement?.closest('[role="dialog"]') !== null);
    for (let i = 0; i < 4; i++) { await p.ventana.keyboard.press('Tab'); expect(await dentro()).toBe(true); }
    await lista.locator('.ayuda').click();
    for (let i = 0; i < 4; i++) { await p.ventana.keyboard.press('Shift+Tab'); expect(await dentro()).toBe(true); }
    await lista.locator('.ayuda').click();
    await p.ventana.keyboard.press('Escape');
    await expect(lista).toHaveCount(0);
  } finally { await p.cerrar(); }
});

test('T280 (programa) auditoría de F10: dos casillas de «Lo que usas» marcadas de corrido se guardan las dos', async () => {
  const p = await abrirConReloj(`${LUNES_DE_SEMILLA}T09:00`);
  try {
    await irA(p, 'configuracion');
    const casilla = (s: string) => p.ventana.locator(`[data-prueba="uso-ver-${s}"]`);
    await expect(casilla('piloto')).toBeChecked();
    // Tres clics en el mismo instante, antes de que la pantalla alcance a repintarse: cada uno debe partir del anterior.
    await p.ventana.evaluate(() => {
      for (const s of ['piloto', 'notas', 'agenda']) document.querySelector<HTMLInputElement>(`[data-prueba="uso-ver-${s}"]`)?.click();
    });
    for (const s of ['piloto', 'notas', 'agenda']) {
      await expect(casilla(s)).not.toBeChecked();
      await expect(p.ventana.locator(`[data-prueba="nav-${s}"]`)).toHaveCount(0);
    }
    await expect(p.ventana.locator('.lateral-boton')).toHaveCount(13);
    // Y con el ratón, uno tras otro sin esperar a que el primero termine de guardarse.
    await casilla('notas').click();
    await casilla('piloto').click();
    await expect(p.ventana.locator('.lateral-boton')).toHaveCount(15);
    await expect(casilla('agenda')).not.toBeChecked();
  } finally { await p.cerrar(); }
});

test('T281 (programa) auditoría de F10: una pantalla que se queda abierta varios días se anota cada día que se vuelve a la ventana', async () => {
  const p = await abrirConReloj(`${LUNES_DE_SEMILLA}T09:00`);
  try {
    await irA(p, 'seguimiento');
    await expect.poll(() => usoEnDisco(p).partes['seguimiento']?.dias).toEqual([LUNES_DE_SEMILLA]);
    // Pasan dos días con AXIOM abierto en Seguimiento, sin cambiar de pantalla. Cada mañana se vuelve a su ventana.
    for (const dia of ['2027-01-05', '2027-01-06']) {
      await ponerReloj(p, `${dia}T09:00`);
      await p.ventana.evaluate(() => { window.dispatchEvent(new Event('focus')); });
      await expect.poll(() => usoEnDisco(p).partes['seguimiento']?.ultima).toBe(dia);
    }
    expect(usoEnDisco(p).partes['seguimiento']?.dias).toEqual([LUNES_DE_SEMILLA, '2027-01-05', '2027-01-06']);
    expect(usoEnDisco(p).desde).toBe(LUNES_DE_SEMILLA);
  } finally { await p.cerrar(); }
});
