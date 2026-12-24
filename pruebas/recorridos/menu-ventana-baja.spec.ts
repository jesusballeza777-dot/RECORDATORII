import { expect, test } from '@playwright/test';
import { abrirConReloj } from './ayuda';

// El menú lateral ya tiene 16 pantallas. En una laptop de 1366 × 768, o con la ventana en su tamaño mínimo, las de abajo
// quedaban fuera de la ventana y no se podían pulsar (lo detectó la corrida de Windows al agregar «Rendimiento»).
const PANTALLAS = ['hoy', 'avisos', 'bandeja', 'seguimiento', 'abiertas', 'agenda', 'credito', 'plan', 'rendimiento', 'cerradas', 'notas', 'proveedores', 'bitacora', 'configuracion', 'diagnostico', 'piloto'];

test('MN01 con la ventana en su tamaño mínimo se alcanzan todas las pantallas del menú, «+ Capturar» y los atajos', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    for (const [ancho, alto] of [[1280, 720], [960, 640]] as const) {
      await p.app.evaluate(({ BrowserWindow }, t) => {
        const principal = BrowserWindow.getAllWindows().filter((w) => !w.isDestroyed()).sort((a, b) => b.getBounds().width - a.getBounds().width)[0]!;
        principal.setSize(t[0], t[1]);
      }, [ancho, alto] as const);
      await expect.poll(() => v.evaluate(() => window.innerHeight)).toBeLessThanOrEqual(alto);
      await expect(v.locator('.lateral-boton')).toHaveCount(PANTALLAS.length);
      for (const nombre of PANTALLAS) {
        const boton = v.locator(`[data-prueba="nav-${nombre}"]`);
        await boton.click({ timeout: 5000 });
        await expect(boton).toHaveAttribute('aria-current', 'page');
        await expect(boton).toBeInViewport({ ratio: 1 });
      }
      // Lo de abajo del menú no se va: capturar y la ayuda de atajos siguen a la vista.
      await expect(v.locator('[data-prueba="nav-capturar"]')).toBeInViewport({ ratio: 1 });
      await expect(v.locator('[data-prueba="nav-atajos"]')).toBeInViewport({ ratio: 1 });
      // Y el menú no empuja la página: nada se desborda a lo alto fuera de su propia lista.
      expect(await v.evaluate(() => { const l = document.querySelector('.lateral')!; return l.scrollHeight <= l.clientHeight + 1; })).toBe(true);
    }
  } finally { await p.cerrar(); }
});
