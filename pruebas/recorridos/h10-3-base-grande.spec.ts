import { expect, test } from '@playwright/test';
import { copyFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Bitacora, Diagnostico } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, irA } from './ayuda';

/**
 * H10.3 · «Hoy abre en menos de 1 segundo» con 10,000 pendientes, medido en la ventana (no solo en la base).
 * Necesita una base llena, que tarda minutos en crearse, así que solo corre cuando se le entrega:
 *
 *   AXIOM_GUARDAR_BASE=/ruta/grande.db npm run medir        (crea la base ficticia y la guarda)
 *   AXIOM_BASE_GRANDE=/ruta/grande.db npx playwright test pruebas/recorridos/h10-3-base-grande.spec.ts
 */
const BASE = process.env.AXIOM_BASE_GRANDE ?? '';
const mediana = (t: number[]): number => Math.round([...t].sort((a, b) => a - b)[Math.floor(t.length / 2)]!);

test('T243 (programa) con 10,000 pendientes ficticios, Hoy se dibuja en menos de un segundo', async () => {
  test.skip(!existsSync(BASE), 'Sin base grande: se crea con AXIOM_GUARDAR_BASE y npm run medir.');
  test.setTimeout(300_000);
  // Para comparar: lo que tarda en abrir el mismo programa con la base vacía. La diferencia es lo que cuesta el volumen.
  const tv = performance.now();
  const vacio = await abrirConReloj('2027-12-30T09:00');
  await expect(vacio.ventana.locator('.contadores').first()).toBeVisible({ timeout: 60_000 });
  const arranqueVacio = Math.round(performance.now() - tv);
  await vacio.cerrar();
  const datos = mkdtempSync(join(tmpdir(), 'axiom-recorrido-'));
  copyFileSync(BASE, join(datos, 'axiom.db'));
  // Los datos ficticios cubren de enero a diciembre de 2027: se abre al final, con todo ya pasado.
  const t0 = performance.now();
  const p = await abrirConReloj('2027-12-30T09:00', [], datos);
  try {
    const v = p.ventana;
    const hoy = v.locator('.contadores').first();
    await expect(hoy).toBeVisible({ timeout: 60_000 });
    const arranque = Math.round(performance.now() - t0);
    const propio = (await consultar<Diagnostico>(p, 'diagnostico')).arranque;
    const historial = (await consultar<Bitacora>(p, 'bitacora', {})).total;
    expect(historial).toBeGreaterThan(50_000);

    // Ir a otra pantalla y volver a Hoy, siete veces: del clic a los contadores ya dibujados.
    const tiempos: number[] = [];
    for (let i = 0; i < 7; i += 1) {
      await irA(p, 'bandeja');
      await expect(v.locator('[data-prueba="nav-bandeja"][aria-current="page"]')).toBeVisible();
      await expect(hoy).toHaveCount(0);
      const a = performance.now();
      await irA(p, 'hoy');
      await hoy.waitFor();
      tiempos.push(performance.now() - a);
    }
    // Y otras pantallas pesadas, del clic a su contenido.
    const otras: Record<string, number> = {};
    for (const [seccion, marca] of [['bitacora', '[data-prueba="bitacora-eventos"] li'], ['cerradas', '.lista-fichas li'], ['avisos', '[data-prueba="avisos"] li'],
      ['seguimiento', '[data-prueba="seguimiento-agrupar"]']] as const) {
      await irA(p, 'hoy');
      await hoy.waitFor();
      const a = performance.now();
      await irA(p, seccion);
      await v.locator(marca).first().waitFor();
      otras[seccion] = Math.round(performance.now() - a);
    }
    console.log(`H10.3 en la ventana · ${historial} renglones de historial · arranque completo: ${arranque} ms (con la base vacía: ${arranqueVacio} ms; lo que mide el propio programa: Hoy listo a los ${propio.hoyMs} ms, de ellos ${propio.baseMs} ms en revisar la base) · Hoy (7 veces): ${tiempos.map((t) => Math.round(t)).join(', ')} ms · mediana ${mediana(tiempos)} ms · otras: ${JSON.stringify(otras)}`);
    expect(mediana(tiempos)).toBeLessThan(1000);
    // Abrir el programa completo no debe costar un segundo más por tener la base llena.
    expect(arranque - arranqueVacio).toBeLessThan(1000);
    expect(Math.max(...tiempos)).toBeLessThan(1000);
    for (const [seccion, ms] of Object.entries(otras)) expect(ms, seccion).toBeLessThan(1000);
  } finally { await p.cerrar(); }
});
