import { expect, test } from '@playwright/test';
import { abrirConReloj, consultar, irA, ordenar } from './ayuda';

// Lo que encontro la revision independiente y se ve en pantalla (RVnn = numero del hallazgo).
const v = (p: { ventana: import('@playwright/test').Page }, nombre: string) => p.ventana.locator(`[data-prueba="${nombre}"]`);

test('RV01 lo escrito a medias en una ficha no se guarda en otra al cambiar con el buscador', async () => {
  const p = await abrirConReloj();
  try {
    const uno = await ordenar<{ fichaId: string }>(p, 'capturar', { texto: 'Primera ficha', origen: 'manual' });
    const dos = await ordenar<{ fichaId: string }>(p, 'capturar', { texto: 'Segunda ficha', origen: 'manual' });
    await ordenar(p, 'abrirFicha', { fichaId: uno.fichaId });
    await expect(v(p, 'detalle-ficha')).toContainText('Primera ficha');
    await v(p, 'evidencia-contenido').fill('Esto es de la primera');
    await v(p, 'buscador').fill('Segunda');
    await expect(v(p, 'resultados')).toContainText('Segunda ficha');
    await v(p, 'buscador').press('Enter');
    await expect(v(p, 'detalle-ficha')).toContainText('Segunda ficha');
    await expect(v(p, 'evidencia-contenido')).toHaveValue('');
    const d = await consultar<{ evidencias: unknown[] }>(p, 'ficha', { fichaId: dos.fichaId });
    expect(d.evidencias).toHaveLength(0);
  } finally { await p.cerrar(); }
});

test('RV02 Alt + teclado numerico (asi se escribe ñ en algunos teclados) no cambia de pantalla; Alt + numero si', async () => {
  const p = await abrirConReloj();
  try {
    await irA(p, 'proveedores');
    await v(p, 'prov-nuevo').click();
    await v(p, 'prov-nombre').fill('Mu');
    await p.ventana.keyboard.down('Alt');
    for (const tecla of ['Numpad1', 'Numpad6', 'Numpad4']) await p.ventana.keyboard.press(tecla);
    await p.ventana.keyboard.up('Alt');
    await expect(v(p, 'titulo-proveedores')).toBeVisible();
    await expect(v(p, 'prov-nombre')).toHaveValue('Mu');
    await p.ventana.keyboard.press('Alt+1');
    await expect(v(p, 'titulo-hoy')).toBeVisible();
  } finally { await p.cerrar(); }
});

test('RV12 una ficha de la Bandeja que se revisa antes de cerrar dice que primero hay que tomarla', async () => {
  const p = await abrirConReloj();
  try {
    const { fichaId } = await ordenar<{ fichaId: string }>(p, 'capturar', { texto: 'Contrato por revisar', origen: 'manual' });
    await ordenar(p, 'editarFicha', { fichaId, version: 1, campos: { requiereValidacion: true } });
    await ordenar(p, 'abrirFicha', { fichaId });
    await v(p, 'accion-completar').click();
    await v(p, 'accion-confirmar').click();
    await expect(v(p, 'primero-lista')).toContainText('Lo hago yo');
    await expect(v(p, 'adjuntar-y-confirmar')).toHaveCount(0);
    await expect(v(p, 'estado-ficha')).toHaveText('En Bandeja');
  } finally { await p.cerrar(); }
});

test('RV13 el nombre de un taller se puede corregir sin cambiarle si esta activo; queda en la Bitacora', async () => {
  const p = await abrirConReloj();
  try {
    await ordenar(p, 'guardarTaller', { nombre: 'Taler Norte', estadoMx: 'Nuevo León', activo: false });
    await irA(p, 'proveedores');
    await v(p, 'taller-editar').click();
    await expect(v(p, 'taller-editando')).toHaveText('Editando Taler Norte');
    await expect(v(p, 'taller-nombre')).toHaveValue('Taler Norte');
    await v(p, 'taller-nombre').fill('Taller Norte');
    await v(p, 'taller-agregar').click();
    await expect(v(p, 'talleres').locator('li')).toHaveCount(1);
    await expect(v(p, 'talleres').locator('li')).toHaveAttribute('data-nombre', 'Taller Norte');
    await expect(v(p, 'talleres').locator('li')).toContainText('Inactivo');           // sigue inactivo
    await expect(v(p, 'taller-editando')).toHaveCount(0);
    await irA(p, 'bitacora');
    await expect(p.ventana.getByText('Nombre: «Taler Norte» → «Taller Norte»')).toBeVisible();
    // La Bitacora no encuentra nombres internos (RV08).
    await v(p, 'bitacora-texto').fill('estado_mx');
    await expect(v(p, 'bitacora-vacia')).toBeVisible();
    await v(p, 'bitacora-texto').fill('taler');
    await expect(p.ventana.getByText('Taller editado · Taller Norte')).toBeVisible();
  } finally { await p.cerrar(); }
});
