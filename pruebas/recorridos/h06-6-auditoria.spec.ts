import { expect, test, type Locator, type Page } from '@playwright/test';
import type { Proyecciones, ResultadoObjetivo } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, ponerReloj, type Programa } from './ayuda';

// Auditoría de F06 · Lo que encontró la revisión independiente, visto en la pantalla. Casos de docs/CASOS-F06.md, sección 8. Datos ficticios (18.3).
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const tarjeta = (v: Page, nombre: string) => x(v, 'proyeccion').filter({ hasText: nombre });
const fila = (t: Locator, cual: string) => x(t, `escenario-fila-${cual}`).locator('td');
const PESO = 100;

async function irAProyecciones(p: Programa): Promise<void> {
  await x(p.ventana, 'nav-plan').click();
  await x(p.ventana, 'plan-pestana-objetivos').click();
  await x(p.ventana, 'plan-pestana-proyecciones').click();
  await expect(x(p.ventana, 'proyecciones')).toBeVisible();
}

test('T227 (programa) un objetivo del año que viene, creado en diciembre, cuenta sus meses desde enero: «Empieza» en el formulario y 4 de 12 en la proyección', async () => {
  const p = await abrirConReloj('2026-12-24T10:00');
  try {
    const v = p.ventana;
    await x(v, 'nav-plan').click();
    await x(v, 'objetivo-nuevo').first().click();
    await x(v, 'objetivo-nombre').fill('Visitas 2027');
    await x(v, 'objetivo-indicador').fill('Visitas hechas en el año');
    await x(v, 'objetivo-meta').fill('120');
    await x(v, 'objetivo-corte').fill('2027-12-31');
    // Sin fecha de inicio contaría desde hoy, 24 de diciembre: 13 meses. El programa lo dice antes de guardar y ofrece enero.
    await expect(x(v, 'objetivo-periodo')).toContainText('Se cuentan 13 meses: de diciembre de 2026 a diciembre de 2027. Sin fecha de inicio, se cuenta desde hoy.');
    await x(v, 'objetivo-desde-enero').click();
    await expect(x(v, 'objetivo-inicio')).toHaveValue('2027-01-01');
    await expect(x(v, 'objetivo-periodo')).toContainText('Se cuentan 12 meses: de enero de 2027 a diciembre de 2027.');
    await expect(x(v, 'objetivo-desde-enero')).toHaveCount(0);
    // Un inicio después del corte: se avisa al escribirlo y el programa no lo guarda.
    await x(v, 'objetivo-inicio').fill('2028-02-01');
    await expect(x(v, 'objetivo-periodo')).toContainText('El inicio queda después del corte');
    await x(v, 'objetivo-guardar').click();
    await expect(x(v, 'objetivo-fallas')).toHaveText('El objetivo no puede empezar después de su fecha de corte.');
    await x(v, 'objetivo-inicio').fill('2027-01-01');
    await x(v, 'objetivo-guardar').click();
    await expect(x(v, 'objetivo-forma')).toHaveCount(0);

    // 3 de mayo de 2027: 32 visitas al 30 de abril. Son 4 de 12 meses, como T19; no 5 de 13.
    const id = (await consultar<Proyecciones>(p, 'proyecciones')).objetivos.find((o) => o.nombre === 'Visitas 2027')!.objetivoId;
    await ponerReloj(p, '2027-05-03T09:00');
    await ordenar(p, 'registrarLectura', { objetivoId: id, fecha: '2027-04-30', valor: 32 });
    await irAProyecciones(p);
    const t = tarjeta(v, 'Visitas 2027');
    await expect(x(t, 'proyeccion-llevas')).toContainText('Llevas 32 en 4 de 12 meses.');
    await expect(x(t, 'proyeccion-ritmo')).toContainText('8');
    await expect(x(t, 'proyeccion-proyectado')).toContainText('96');
    await expect(x(t, 'proyeccion-necesario')).toContainText('11');
    await expect(x(t, 'grafica-mes-1').first()).toHaveAttribute('aria-label', /^Enero 2027:/);
    await expect(x(t, 'grafica-mes-13')).toHaveCount(0);
    // En el objetivo se lee cuándo empieza, y al editar se puede cambiar.
    await x(t, 'proyeccion-nombre').click();
    await expect(x(v, 'objetivo-empieza')).toContainText('Empieza: viernes 1 de enero de 2027');
    await x(v, 'objetivo-editar').click();
    await expect(x(v, 'objetivo-inicio')).toHaveValue('2027-01-01');
    await expect(x(v, 'objetivo-periodo')).toContainText('Se cuentan 12 meses');
  } finally { await p.cerrar(); }
});

test('T228 (programa) la gráfica no se rompe si el mes señalado deja de existir, se recorre con flechas y «Usar el ritmo necesario» sí alcanza', async () => {
  const p = await abrirConReloj('2027-01-11T09:00');
  try {
    const v = p.ventana;
    // Caso 8A: meta 100, 25 al 31 de marzo → hacen falta 75 ÷ 9 = 8.333… por mes: se pide 8.34.
    const id = (await ordenar<ResultadoObjetivo>(p, 'crearObjetivo', { nombre: 'Proveedores visitados', indicador: 'Visitas', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 100, corte: '2027-12-31' })).objetivoId;
    await ponerReloj(p, '2027-04-05T09:00');
    await ordenar(p, 'registrarLectura', { objetivoId: id, fecha: '2027-03-31', valor: 25 });
    await irAProyecciones(p);
    const t = tarjeta(v, 'Proveedores visitados');
    await expect(x(t, 'proyeccion-necesario')).toContainText('8.34');

    // La gráfica real: una sola parada de tabulador; con flechas, Inicio y Fin se va de mes en mes.
    const real = x(t, 'grafica-proyeccion').first();
    await expect(real.locator('svg')).toHaveAttribute('role', 'group');
    await expect(real.locator('rect[tabindex="0"]')).toHaveCount(1);
    await x(real, 'grafica-mes-1').focus();
    await expect(x(real, 'grafica-globo')).toContainText('Enero 2027');
    await v.keyboard.press('ArrowRight');
    await expect(x(real, 'grafica-mes-2')).toBeFocused();
    await expect(x(real, 'grafica-globo')).toContainText('Febrero 2027');
    await v.keyboard.press('End');
    await expect(x(real, 'grafica-mes-12')).toBeFocused();
    await expect(x(real, 'grafica-globo')).toContainText('Diciembre 2027');
    await v.keyboard.press('ArrowRight');                                   // ya no hay más: se queda
    await expect(x(real, 'grafica-mes-12')).toBeFocused();
    await v.keyboard.press('Home');
    await expect(x(real, 'grafica-mes-1')).toBeFocused();
    await expect(real.locator('rect[tabindex="0"]')).toHaveCount(1);

    // El escenario: «Usar el ritmo necesario» llena 8.34 y con eso se llega (antes llenaba 8.33 y decía «no llegas»).
    await x(t, 'escenario-probar').click();
    const panel = x(t, 'escenario-panel');
    await x(t, 'escenario-usar-necesario').click();
    await expect(x(t, 'escenario-ritmoFuturo')).toHaveValue('8.34');
    await expect(x(t, 'escenario-veredicto')).toHaveText('Con estos supuestos llegas');
    await expect(fila(t, 'proyectado')).toHaveText(['100', '100.06', '+0.06']);
    // Señalar diciembre y luego acortar el periodo a 6 meses: el mes señalado ya no existe y la pantalla sigue viva.
    await x(panel, 'grafica-mes-12').focus();
    await expect(x(panel, 'grafica-globo')).toContainText('Diciembre 2027');
    await x(panel, 'grafica-mes-12').hover();
    await x(t, 'escenario-totales').fill('6');
    await expect(x(panel, 'grafica-mes-6')).toBeVisible();
    await expect(x(panel, 'grafica-mes-12')).toHaveCount(0);
    await expect(x(v, 'pantalla-fallo')).toHaveCount(0);
    await expect(x(t, 'escenario-veredicto')).toBeVisible();
    await expect(x(v, 'nav-hoy')).toBeVisible();
    await x(t, 'escenario-totales').fill('12');
    await expect(x(panel, 'grafica-mes-12')).toBeVisible();
  } finally { await p.cerrar(); }
});

test('T229 (programa) crédito: el escenario compara pesos con pesos en las dos columnas y explica cómo va el porcentaje', async () => {
  const p = await abrirConReloj('2027-01-11T09:00');
  try {
    const v = p.ventana;
    // Objetivo 70 % de $1,200,000 estimados: la meta en pesos es $840,000. En cuatro meses se compró poco, pero casi todo a crédito (80 %).
    await ordenar(p, 'fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 1_200_000 * PESO });
    await ordenar(p, 'crearObjetivo', { nombre: 'Compras a crédito 2027', indicador: 'Porcentaje de compras a crédito', unidad: 'porcentaje', fuente: 'credito', corte: '2027-12-31' });
    for (const [mes, reloj] of [['2027-01', '2027-02-02T09:00'], ['2027-02', '2027-03-02T09:00'], ['2027-03', '2027-04-02T09:00'], ['2027-04', '2027-05-03T09:00']] as const) {
      await ponerReloj(p, reloj);
      await ordenar(p, 'registrarMedicion', { mes, totalCentavos: 50_000 * PESO, creditoCentavos: 40_000 * PESO, fuente: 'Reporte mensual (ficticio)' });
    }
    await irAProyecciones(p);
    const t = tarjeta(v, 'Compras a crédito 2027');
    // La tarjeta juzga el porcentaje del año: 80 % contra 70 % → llega.
    await expect(x(t, 'proyeccion-marca')).toHaveText('A este ritmo llegas');
    await x(t, 'escenario-probar').click();
    // Sin mover nada, las dos columnas dicen lo mismo (en pesos: $480,000 de $840,000) y no «cambia el resultado».
    await expect(x(t, 'escenario-cambia')).toHaveText('Sin cambios contra los datos reales');
    await expect(fila(t, 'proyectado')).toHaveText(['$480,000', '$480,000', 'igual']);
    await expect(fila(t, 'llega')).toHaveText(['No', 'No', '—']);
    await expect(x(t, 'escenario-nota-credito')).toContainText('Aquí se comparan pesos a crédito contra la meta en pesos');
    await expect(x(t, 'escenario-nota-credito')).toContainText('tu año va para cerrar en 80.0% y el objetivo es 70.0%');
    // Con el ritmo necesario (faltan $680,000 en 8 meses: $85,000 al mes) sí cambia, y lo dice.
    await x(t, 'escenario-usar-necesario').click();
    await expect(x(t, 'escenario-ritmoFuturo')).toHaveValue('85,000');
    await expect(fila(t, 'llega')).toHaveText(['No', 'Sí', 'cambia el resultado']);
  } finally { await p.cerrar(); }
});

test('T230 (programa) si una pantalla falla al dibujarse, la ventana no queda en blanco: se avisa, el menú sigue y se puede reintentar', async () => {
  const p = await abrirConReloj('2027-01-11T09:00');
  try {
    const v = p.ventana;
    await ordenar(p, 'crearObjetivo', { nombre: 'Visitas a proveedores', indicador: 'Visitas', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 120, corte: '2027-12-31' });
    // Se le pone una trampa al programa: mientras esté puesta, la consulta de proyecciones devuelve algo que la pantalla no sabe dibujar.
    const puesta = await p.app.evaluate(({ ipcMain }) => {
      const interno = ipcMain as unknown as { _invokeHandlers?: Map<string, (...a: unknown[]) => unknown> };
      const original = interno._invokeHandlers?.get('axiom:consultar');
      if (!original) return false;
      const g = globalThis as unknown as { trampaDePrueba: boolean };
      g.trampaDePrueba = true;
      ipcMain.removeHandler('axiom:consultar');
      ipcMain.handle('axiom:consultar', (e, nombre: string, entrada: unknown) => (g.trampaDePrueba && nombre === 'proyecciones'
        ? { ok: true, datos: { disponible: true, ahora: '2027-01-11T15:00:00Z', hoy: '2027-01-11', zona: 'America/Monterrey', objetivos: [{ objetivoId: 'x', nombre: 'Roto', meses: null }] } }
        : original(e, nombre, entrada)));
      return true;
    });
    expect(puesta).toBe(true);
    await x(v, 'nav-plan').click();
    await x(v, 'plan-pestana-proyecciones').click();
    await expect(x(v, 'pantalla-fallo')).toContainText('Esta pantalla no se pudo mostrar.');
    await expect(x(v, 'pantalla-fallo')).toContainText('Tus datos están guardados y no cambiaron.');
    // El menú sigue ahí y las demás secciones funcionan.
    await x(v, 'nav-hoy').click();
    await expect(x(v, 'pantalla-fallo')).toHaveCount(0);
    await expect(x(v, 'nav-abiertas')).toBeVisible();
    await x(v, 'nav-abiertas').click();
    await expect(x(v, 'pantalla-fallo')).toHaveCount(0);
    // De regreso sigue fallando; al quitar la trampa, «Intentar de nuevo» la muestra bien.
    await x(v, 'nav-plan').click();
    await expect(x(v, 'plan-pestana-proyecciones')).toBeVisible();
    await x(v, 'plan-pestana-proyecciones').click();
    await expect(x(v, 'pantalla-fallo')).toBeVisible();
    await expect(x(v, 'nav-plan')).toBeVisible();
    await p.app.evaluate(() => { (globalThis as unknown as { trampaDePrueba: boolean }).trampaDePrueba = false; });
    await x(v, 'pantalla-reintentar').click();
    await expect(x(v, 'pantalla-fallo')).toHaveCount(0);
    await expect(tarjeta(v, 'Visitas a proveedores')).toBeVisible();
  } finally { await p.cerrar(); }
});
