import { expect, test, type Locator, type Page } from '@playwright/test';
import type { ResultadoGuardarProveedor } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, ponerReloj, type Programa } from './ayuda';

// H05.2 · Avance de proveedores por etapa y días detenidos, visto en el programa abierto. Datos ficticios (18.3).
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const ETAPAS = ['acercamiento', 'credito', 'lista_precios', 'descuento_volumen', 'descuento_pronto_pago', 'contrato'];
const tarjeta = (v: Page, etapa: string) => x(v, `avance-etapa-${etapa}`);
const fila = (v: Page, proveedor: string) => v.locator(`[data-prueba="avance-fila"][data-proveedor="${proveedor}"]`);

/** Los casos 7A, 7B y 7C de docs/CASOS-F05.md, más un tercer proveedor para que la tabla tenga qué ordenar. */
async function sembrar(p: Programa): Promise<void> {
  const alta = async (nombre: string) => (await ordenar<ResultadoGuardarProveedor>(p, 'guardarProveedor', { nombre })).proveedorId;
  const etapa = (proveedorId: string, clave: string, situacion: string, extra: object = {}) => ordenar(p, 'resolverEtapa', { proveedorId, etapa: clave, situacion, ...extra });
  await ponerReloj(p, '2027-03-01T09:00');
  const n = await alta('Neumáticos Ejemplo'), a = await alta('Autopartes Demo');
  await ponerReloj(p, '2027-03-01T10:00'); await etapa(n, 'acercamiento', 'en_negociacion'); await etapa(a, 'acercamiento', 'lograda', { evidencia: 'Visita del 1 de marzo' });
  await ponerReloj(p, '2027-03-02T10:00'); await etapa(n, 'descuento_volumen', 'no_aplica', { motivo: 'No compra por volumen' }); await etapa(a, 'credito', 'detenida', { motivo: 'Falta el acta' });
  await ponerReloj(p, '2027-03-03T12:00'); await etapa(n, 'acercamiento', 'detenida', { motivo: 'No contestan' });
  await ponerReloj(p, '2027-03-05T23:30'); await etapa(n, 'credito', 'detenida', { motivo: 'Piden aval' });
  await ponerReloj(p, '2027-03-08T09:00'); await etapa(n, 'acercamiento', 'en_negociacion');
  await ponerReloj(p, '2027-03-08T11:00');
  const r = await alta('Rines Muestra');
  await ponerReloj(p, '2027-03-09T10:00'); await etapa(r, 'descuento_volumen', 'no_aplica', { motivo: 'Vende por pieza' }); await etapa(a, 'descuento_volumen', 'no_aplica', { motivo: 'Compra poco' });
  await ponerReloj(p, '2027-03-10T16:00'); await etapa(n, 'acercamiento', 'lograda', { evidencia: 'Correo de bienvenida del 10 de marzo' });
  await ponerReloj(p, '2027-03-15T09:00');
}

test('T124 (programa) avance de proveedores: sin proveedores dice «Sin datos»; con historial, los días por etapa coinciden con la cuenta a mano y cada cifra abre lo que la forma', async () => {
  const p = await abrirConReloj('2027-03-01T08:00');
  try {
    const v = p.ventana;
    await x(v, 'nav-rendimiento').click();
    await x(v, 'rendimiento-pestana-proveedores').click();
    await expect(x(v, 'rendimiento-titulo')).toHaveText('Rendimiento · Proveedores');
    // Sin proveedores: las seis etapas «Sin datos», nunca 0 %.
    for (const e of ETAPAS) {
      await expect(x(tarjeta(v, e), 'avance-cifra')).toHaveText('Sin datos');
      await expect(x(tarjeta(v, e), 'avance-de')).toHaveText('No hay proveedores activos.');
    }
    await expect(x(v, 'avance-de-proveedores')).not.toContainText('0%');
    await expect(x(v, 'avance-vacio')).toContainText('Todavía no hay proveedores activos.');
    await expect(x(v, 'avance-tabla')).toHaveCount(0);

    await sembrar(p);
    const antes = (await consultar<{ total: number }>(p, 'bitacora', {})).total;
    await x(v, 'nav-hoy').click();
    await x(v, 'nav-rendimiento').click();
    await x(v, 'rendimiento-pestana-proveedores').click();
    await expect(x(v, 'avance-de-proveedores')).toHaveAttribute('data-proveedores', '3');
    // Resumen por etapa: logradas entre los proveedores a los que les aplica.
    await expect(x(tarjeta(v, 'acercamiento'), 'avance-cifra')).toHaveText('66.7%');
    await expect(x(tarjeta(v, 'acercamiento'), 'avance-de')).toHaveText('2 de 3 ya la lograron');
    await expect(x(tarjeta(v, 'credito'), 'avance-cifra')).toHaveText('0.0%');
    await expect(x(tarjeta(v, 'credito'), 'avance-de')).toHaveText('0 de 3 ya la lograron');
    await expect(x(tarjeta(v, 'credito'), 'avance-mas-vieja')).toHaveText('La que más lleva detenida: 13 días');
    await expect(x(v, 'avance-grupo-credito-detenida')).toHaveText('2Detenida');
    // A ninguno le aplica el descuento por volumen: «Sin datos», no 0 %.
    await expect(x(tarjeta(v, 'descuento_volumen'), 'avance-cifra')).toHaveText('Sin datos');
    await expect(x(tarjeta(v, 'descuento_volumen'), 'avance-de')).toHaveText('A ningún proveedor le aplica esta etapa.');
    await expect(x(v, 'avance-grupo-descuento_volumen-no_aplica')).toHaveText('3No aplica');

    // La tabla, en orden alfabético. Caso 7A: lograda hace 5 días, con 5 días detenida en total. Caso 7B: detenida hace 10 días.
    await expect(x(v, 'avance-fila')).toHaveCount(3);
    await expect(x(v, 'avance-proveedor')).toHaveText(['Autopartes DemoAlta: hace 14 días', 'Neumáticos EjemploAlta: hace 14 días', 'Rines MuestraAlta: hace 7 días']);
    const neumaticos = fila(v, 'Neumáticos Ejemplo');
    await expect(x(neumaticos, 'avance-celda-acercamiento')).toHaveText('Logradahace 5 díasDetenida 5 días en total');
    await expect(x(neumaticos, 'avance-celda-acercamiento')).toHaveAttribute('title', 'Lograda desde hace 5 días · Detenida 5 días en total · En negociación 4 días');
    await expect(x(neumaticos, 'avance-celda-credito')).toHaveText('Detenidahace 10 días');
    await expect(x(neumaticos, 'avance-celda-credito')).toHaveAttribute('title', 'Detenida desde hace 10 días · Detenida 10 días en total · Motivo: Piden aval');
    await expect(x(neumaticos, 'avance-celda-contrato')).toHaveText('Sin iniciarhace 14 días');
    await expect(x(fila(v, 'Rines Muestra'), 'avance-celda-credito')).toHaveText('Sin iniciarhace 7 días');

    // Una cifra abre los proveedores que la forman, primero el que más días lleva.
    await x(v, 'avance-grupo-credito-detenida').click();
    await expect(x(v, 'avance-filtro')).toContainText('2 proveedores con «Crédito» en «Detenida». Primero el que más días lleva.');
    await expect(x(v, 'avance-proveedor')).toHaveText(['Autopartes DemoAlta: hace 14 días', 'Neumáticos EjemploAlta: hace 14 días']);
    await expect(x(fila(v, 'Autopartes Demo'), 'avance-celda-credito')).toHaveAttribute('data-dias', '13');
    // La celda abre esa etapa en el expediente; «‹ Rendimiento» regresa con la misma cifra abierta.
    await x(neumaticos, 'avance-celda-credito').click();
    await expect(x(v, 'expediente-nombre')).toContainText('Neumáticos Ejemplo');
    await expect(x(x(v, 'panel-etapa'), 'etapa-situacion')).toHaveText('Detenida');
    await expect(x(x(v, 'panel-etapa'), 'etapa-motivo')).toContainText('Piden aval');
    await expect(x(v, 'nav-rendimiento')).toHaveAttribute('aria-current', 'page');
    await expect(x(v, 'expediente-volver')).toHaveText('‹ Rendimiento');
    await x(v, 'expediente-volver').click();
    await expect(x(v, 'rendimiento-titulo')).toHaveText('Rendimiento · Proveedores');
    await expect(x(v, 'avance-fila')).toHaveCount(2);
    await x(v, 'avance-ver-todos').click();
    await expect(x(v, 'avance-fila')).toHaveCount(3);
    // No se captura nada: destrabar la etapa en el expediente basta para que aquí cambie.
    await x(v, 'avance-como').click();
    await expect(x(v, 'avance-de-proveedores')).toContainText('Cada etapa empieza en «Sin iniciar» el día del alta del proveedor.');
    expect((await consultar<{ total: number }>(p, 'bitacora', {})).total).toBe(antes);            // mirar no escribió nada
    await x(neumaticos, 'avance-celda-credito').click();
    await x(v, 'etapa-a-en_negociacion').click();
    await x(v, 'etapa-guardar').click();
    await expect(x(v, 'etapa-guardada')).toBeVisible();
    await x(v, 'expediente-volver').click();
    await expect(x(fila(v, 'Neumáticos Ejemplo'), 'avance-celda-credito')).toHaveText('En negociaciónhoyDetenida 10 días en total');
    await expect(x(tarjeta(v, 'credito'), 'avance-mas-vieja')).toHaveText('La que más lleva detenida: 13 días');
    await expect(x(v, 'avance-grupo-credito-detenida')).toHaveText('1Detenida');
  } finally { await p.cerrar(); }
});
