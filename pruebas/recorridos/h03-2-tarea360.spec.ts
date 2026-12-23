import { expect, test } from '@playwright/test';
import type { DetalleFicha, ResultadoCapturar } from '../../src/compartido/tipos';
import { abrirConReloj, avisosEnPC, consultar, ordenar, type Programa } from './ayuda';

// H03.2 · Tareas del sistema 360 (5.5, R16). El 360 no está conectado: solo se anota el folio. Datos ficticios (18.3).
async function sembrar(p: Programa): Promise<{ alta: string; normal: string }> {
  const alta = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Alta en el 360 · Llantas Muestra', origen: 'manual' })).fichaId;
  await ordenar(p, 'moverEstado', { fichaId: alta, version: 1, destino: 'lista', datos: { siguienteAccion: 'Darlo de alta en el 360', planFecha: '2027-01-04' } });
  const normal = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Llamar a Carlos por la lista de precios', origen: 'manual' })).fichaId;
  await ordenar(p, 'moverEstado', { fichaId: normal, version: 1, destino: 'lista', datos: { siguienteAccion: 'Llamar a Carlos', planFecha: '2027-01-04' } });
  return { alta, normal };
}
const abrirFicha = async (p: Programa, numero: number) => {
  await p.ventana.locator('[data-prueba="nav-abiertas"]').click();
  await p.ventana.locator(`[data-prueba="ficha-${numero}"]`).click();
  await expect(p.ventana.locator('[data-prueba="detalle-ficha"]')).toBeVisible();
};

test('T29 (programa) una ficha del 360 no se cierra sin folio; «Anotar folio» lleva al campo; con folio y fecha se completa', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');                   // lunes 4 de enero de 2027
  try {
    const v = p.ventana;
    const { alta } = await sembrar(p);
    await abrirFicha(p, 1);

    // Se liga al 360 desde la ficha.
    await expect(v.locator('[data-prueba="t360-no-es"]')).toHaveText('Esta ficha no es una tarea del 360.');
    await v.locator('[data-prueba="t360-ligar"]').click();
    await expect(v.locator('[data-prueba="t360-guardar-tipo"]')).toBeDisabled();
    await v.locator('[data-prueba="t360-tipo-alta_proveedor"]').click();
    await v.locator('[data-prueba="t360-guardar-tipo"]').click();
    await expect(v.locator('[data-prueba="t360-estado"]')).toContainText('Alta de proveedor');
    await expect(v.locator('[data-prueba="t360-estado"]')).toContainText('Falta hacerla en el 360 y anotar el folio.');

    // T29: completar sin folio dice las dos cosas que faltan y la ficha sigue abierta.
    await v.locator('[data-prueba="accion-completar"]').click();
    await v.locator('[data-prueba="accion-confirmar"]').click();
    await expect(v.locator('[data-prueba="acciones-fallas"]')).toContainText('Anota el folio o la referencia del 360.');
    await expect(v.locator('[data-prueba="acciones-fallas"]')).toContainText('Anota cuándo se hizo en el 360.');
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Lista');
    await v.locator('[data-prueba="anotar-folio"]').click();
    await expect(v.locator('[data-prueba="t360-folio"]')).toBeFocused();
    await expect(v.locator('[data-prueba="t360-fecha"]')).toHaveValue('2027-01-04');          // propone hoy

    // «La hice, me falta el folio»: queda a la vista en Hoy y en el filtro de Pendientes.
    await v.locator('[data-prueba="t360-sin-folio"]').click();
    await expect(v.locator('[data-prueba="t360-estado"]')).toContainText('Hecha hoy. Falta el folio.');
    await v.locator('[data-prueba="nav-hoy"]').click();
    await expect(v.locator('[data-prueba="hoy-intervenir"]')).toContainText('Hecha sin folio desde hoy');
    await expect(v.locator('[data-prueba="hoy-intervenir"] [data-prueba="hoy-ficha-1"]')).toBeVisible();
    await expect(v.locator('[data-prueba="hoy-planeadas"] [data-prueba="hoy-ficha-1"]')).toHaveCount(0);
    await v.locator('[data-prueba="nav-abiertas"]').click();
    await expect(v.locator('[data-prueba="filtro-360"]')).toHaveText('360 sin folio · 1');
    await expect(v.locator('[data-prueba="marca-360-1"]')).toHaveText('360 sin folio');
    await expect(v.locator('[data-prueba="ficha-2"]')).toBeVisible();
    await v.locator('[data-prueba="filtro-360"]').click();
    await expect(v.locator('[data-prueba="filtro-360"]')).toHaveAttribute('aria-pressed', 'true');   // el filtro activo se ve
    await expect(v.locator('[data-prueba="ficha-1"]')).toBeVisible();
    await expect(v.locator('[data-prueba="ficha-2"]')).toHaveCount(0);

    // Sin folio sigue sin cerrarse; con folio, «Guardar folio y completar» la cierra.
    await v.locator('[data-prueba="ficha-1"]').click();
    await v.locator('[data-prueba="t360-guardar-completar"]').click();
    await expect(v.locator('[data-prueba="t360-fallas"]')).toHaveText('Escribe el folio o la referencia.');
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Lista');
    await v.locator('[data-prueba="t360-folio"]').fill('F360-000123');
    await v.locator('[data-prueba="t360-guardar-completar"]').click();
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Completada');
    await expect(v.locator('[data-prueba="t360-estado"]')).toContainText('Folio F360-000123 · hecha hoy');
    await expect(v.locator('[data-prueba="t360-folio"]')).toHaveCount(0);                     // cerrada: ya no se edita
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Folio del 360');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Folio: vacío → «F360-000123»');
    expect((await consultar<DetalleFicha>(p, 'ficha', { fichaId: alta })).ficha).toMatchObject({
      estado: 'completada', tarea360: { tipo: 'alta_proveedor', folio: 'F360-000123', fecha: '2027-01-04' },
    });

    // Ya no pide intervenir. El filtro sigue puesto y a la vista aunque ya no quede ninguna (H03.9); al quitarlo vuelve todo
    // y, sin tareas esperando folio, el botón «360 sin folio» desaparece. Nada de esto salió como aviso de Windows.
    await v.locator('[data-prueba="nav-hoy"]').click();
    await expect(v.locator('[data-prueba="hoy-intervenir"]')).toHaveCount(0);
    await v.locator('[data-prueba="nav-abiertas"]').click();
    await expect(v.locator('[data-prueba="filtro-activo"]')).toContainText('Tarea del 360: Hecha, sin folio');
    await expect(v.locator('[data-prueba="filtro-cuenta"]')).toHaveText('0 de 1');
    await expect(v.locator('[data-prueba="filtro-vacio"]')).toHaveText('Ninguna ficha pasa este filtro.');
    await expect(v.locator('[data-prueba="ficha-2"]')).toHaveCount(0);
    await v.locator('[data-prueba="quitar-filtros"]').click();
    await expect(v.locator('[data-prueba="ficha-2"]')).toBeVisible();
    await expect(v.locator('[data-prueba="filtros-fichas"]')).toHaveCount(0);
    await expect(v.locator('[data-prueba="filtro-activo"]')).toHaveCount(0);
    expect(await avisosEnPC(p)).toHaveLength(0);
  } finally { await p.cerrar(); }
});

test('H03.2 un día que no ha llegado no se acepta; si deja de ser del 360 se completa como cualquiera', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    const { alta } = await sembrar(p);
    await ordenar(p, 'ligar360', { fichaId: alta, version: 2, tipo: 'autorizar_compra' });
    await abrirFicha(p, 1);
    await expect(v.locator('[data-prueba="t360-estado"]')).toContainText('Autorizar compra');
    await v.locator('[data-prueba="t360-fecha"]').fill('2027-01-06');
    await v.locator('[data-prueba="t360-sin-folio"]').click();
    await expect(v.locator('[data-prueba="t360-fallas"]')).toHaveText('Ese día todavía no llega. Anota el día en que se hizo.');
    // Cambiar el tipo conserva la ficha ligada.
    await v.locator('[data-prueba="t360-cambiar"]').click();
    await v.locator('[data-prueba="t360-tipo-programar_pago"]').click();
    await v.locator('[data-prueba="t360-guardar-tipo"]').click();
    await expect(v.locator('[data-prueba="t360-estado"]')).toContainText('Programar pago');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Tarea del 360: Autorizar compra → Programar pago');
    // Ya no es del 360: se completa sin folio.
    await v.locator('[data-prueba="t360-desligar"]').click();
    await expect(v.locator('[data-prueba="t360-no-es"]')).toBeVisible();
    await v.locator('[data-prueba="accion-completar"]').click();
    await v.locator('[data-prueba="accion-confirmar"]').click();
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Completada');
    await expect(v.locator('[data-prueba="t360"]')).toHaveCount(0);                           // cerrada y sin liga: la tarjeta no estorba
    await v.locator('[data-prueba="nav-bitacora"]').click();
    await v.locator('[data-prueba="bitacora-grupo-cambios"]').click();
    await expect(v.locator('[data-prueba="bitacora-eventos"]').first()).toContainText('Tarea del 360');
  } finally { await p.cerrar(); }
});
