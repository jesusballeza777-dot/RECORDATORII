import { expect, test } from '@playwright/test';
import { abrirEnDiagnostico } from './ayuda';

// Lo que se puede comprobar sin Windows. El aviso visible, el clic y los botones (T33, T38, T39)
// se prueban a mano en la PC: pruebas/manual-windows.md. Aqui NO se da por bueno el aviso.

test('H01.3 "Probar aviso ahora" recorre el camino completo y anota la respuesta del sistema', async () => {
  const p = await abrirEnDiagnostico();
  try {
    await expect(p.ventana.locator('[data-prueba="registro-vacio"]')).toBeVisible();
    await p.ventana.locator('[data-prueba="probar-ahora"]').click();
    await expect(p.ventana.locator('[data-prueba="pedido"]')).toContainText('El aviso debe aparecer');

    const registro = p.ventana.locator('[data-prueba="registro"]');
    await expect(registro.locator('[data-tipo="solicitado"]')).toHaveCount(1);
    // En Linux sin escritorio el sistema puede aceptar o rechazar el aviso: ambas respuestas
    // deben quedar anotadas. Lo que no puede pasar es que no se anote nada.
    await expect(registro.locator('[data-tipo="enviado"], [data-tipo="fallido"]')).toHaveCount(1);
    await expect(p.ventana.locator('[data-prueba="texto-para-copiar"]')).toHaveValue(/solicitado/);
  } finally {
    await p.cerrar();
  }
});

test('H01.3 un doble clic en el boton no pide dos avisos', async () => {
  const p = await abrirEnDiagnostico();
  try {
    await p.ventana.locator('[data-prueba="probar-ahora"]').dblclick();
    await expect(p.ventana.locator('[data-prueba="registro"] [data-tipo="solicitado"]')).toHaveCount(1);
  } finally {
    await p.cerrar();
  }
});

test('H01.3 el mismo identificador de operacion repetido se atiende una sola vez', async () => {
  const p = await abrirEnDiagnostico();
  try {
    const id = '3f2b8c1e-5d4a-4b6f-9a7e-1c2d3e4f5a6b';
    const respuestas = await p.ventana.evaluate(async (operacionId) => [
      await window.axiom.ordenar('probarAviso', operacionId, { esperaSegundos: 0 }),
      await window.axiom.ordenar('probarAviso', operacionId, { esperaSegundos: 0 }),
    ], id);
    expect(respuestas).toEqual([
      { ok: true, datos: { esperaSegundos: 0 } }, { ok: true, datos: { esperaSegundos: 0 } },
    ]);
    await expect(p.ventana.locator('[data-prueba="registro"] [data-tipo="solicitado"]')).toHaveCount(1);
  } finally {
    await p.cerrar();
  }
});

test('T35 (L) con la ventana cerrada con la X el programa sigue pidiendo avisos', async () => {
  const p = await abrirEnDiagnostico();
  try {
    await p.app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0]!.close(); });
    await expect.poll(() => p.app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]!.isVisible())).toBe(false);

    const r = await p.ventana.evaluate(() =>
      window.axiom.ordenar('probarAviso', crypto.randomUUID(), { esperaSegundos: 0 }));
    expect(r.ok).toBe(true);
    await expect.poll(async () => {
      const d = await p.ventana.evaluate(() =>
        window.axiom.consultar<{ registro: { tipo: string }[] }>('diagnostico', undefined));
      return d.ok ? d.datos.registro.map((e) => e.tipo) : [];
    }).toContain('solicitado');
  } finally {
    await p.cerrar();
  }
});

test('H01.3 el puente rechaza una espera que no sea 0 o 10 segundos', async () => {
  const p = await abrirEnDiagnostico();
  try {
    const r = await p.ventana.evaluate(() =>
      window.axiom.ordenar('probarAviso', crypto.randomUUID(), { esperaSegundos: 3600 }));
    expect(r).toEqual({ ok: false, codigo: 'ENTRADA_INVALIDA' });
  } finally {
    await p.cerrar();
  }
});
