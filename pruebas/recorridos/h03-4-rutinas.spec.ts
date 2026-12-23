import { expect, test } from '@playwright/test';
import type { Rutinas } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, ponerReloj, reabrir, type Programa } from './ayuda';

// H03.4 · Rutinas (R10): lo que se repite. Una ficha por fecha, sin duplicar. Datos ficticios (18.3).
const irAAgenda = async (p: Programa) => {
  await p.ventana.locator('[data-prueba="nav-agenda"]').click();
  await expect(p.ventana.locator('[data-prueba="titulo-agenda"]')).toBeVisible();
};
const pendientes = async (p: Programa): Promise<number> => {
  await p.ventana.locator('[data-prueba="nav-abiertas"]').click();
  return p.ventana.locator('[data-prueba^="ficha-"]').count();
};

test('T12 (programa) rutina mensual del día 31: una el 28 de febrero y una el 31 de marzo, aunque se abra el programa varias veces', async () => {
  let p = await abrirConReloj('2027-01-04T08:00');                    // lunes 4 de enero de 2027
  try {
    const v = p.ventana;
    await irAAgenda(p);
    await expect(v.locator('[data-prueba="rutinas-vacio"]')).toBeVisible();

    // Alta desde la pantalla: la vista previa dice las fechas antes de guardar.
    await v.locator('[data-prueba="rutina-nueva"]').click();
    await v.locator('[data-prueba="rutina-guardar"]').click();
    await expect(v.locator('[data-prueba="rutina-forma-fallas"]')).toContainText('Escribe qué se repite.');
    await v.locator('[data-prueba="rutina-campo-titulo"]').fill('Enviar reporte mensual de compras');
    await v.locator('[data-prueba="rutina-guardar"]').click();
    await expect(v.locator('[data-prueba="rutina-forma-fallas"]')).toContainText('Elige al menos un día de la semana.');
    await v.locator('[data-prueba="rutina-frecuencia-mensual"]').click();
    await v.locator('[data-prueba="rutina-guardar"]').click();
    await expect(v.locator('[data-prueba="rutina-forma-fallas"]')).toContainText('Escribe qué día del mes toca (del 1 al 31).');
    await v.locator('[data-prueba="rutina-dia-mes"]').fill('31');
    await expect(v.locator('[data-prueba="rutina-ultimo-dia"]')).toHaveText('En los meses que no tienen día 31 toca el último día del mes.');
    await expect(v.locator('[data-prueba="rutina-vista-previa"]')).toHaveText('Próximas: dom 31 ene · dom 28 feb · mié 31 mar · vie 30 abr');
    await v.locator('[data-prueba="rutina-guardar"]').click();
    await expect(v.locator('[data-prueba="rutina-aviso"]')).toHaveText('Rutina creada.');
    await expect(v.locator('[data-prueba="rutina-regla"]')).toHaveText('Cada mes, el día 31 (o el último del mes)');
    await expect(v.locator('[data-prueba="rutina-proximas"]')).toHaveText('Próximas: dom 31 ene · dom 28 feb · mié 31 mar');
    expect(await pendientes(p)).toBe(0);                               // el 31 de enero queda a más de 7 días

    // Lunes 22 de febrero: nace la del 28 de febrero. Una sola.
    await ponerReloj(p, '2027-02-22T09:00');
    await expect.poll(() => pendientes(p)).toBe(1);
    await ponerReloj(p, '2027-02-22T09:05');
    await ponerReloj(p, '2027-02-23T09:00');
    await p.ventana.waitForTimeout(400);
    expect(await pendientes(p)).toBe(1);

    // Se cierra y se abre el programa tres veces: no se duplica.
    for (let i = 0; i < 3; i++) {
      const datos = p.datos;
      await p.cerrar({ conservarDatos: true });
      p = await reabrir(datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-02-24T08:00' });
      await ponerReloj(p, '2027-02-24T08:00');
      await expect(p.ventana.locator('[data-prueba="nav-agenda"]')).toBeVisible();
      await expect.poll(() => pendientes(p)).toBe(1);
      // Con la lista ya cargada, sigue habiendo una sola.
      await p.ventana.waitForTimeout(400);
      expect(await pendientes(p)).toBe(1);
    }

    // Jueves 25 de marzo: nace la del 31 de marzo. Dos fichas en total: 28 de febrero y 31 de marzo.
    await ponerReloj(p, '2027-03-25T09:00');
    await expect.poll(() => pendientes(p)).toBe(2);
    const r = (await consultar<Rutinas>(p, 'rutinas', undefined)).activas[0]!;
    expect(r.creadas).toBe(2);
    expect(r.abiertas.map((f) => f.plan)).toEqual(['2027-02-28', '2027-03-31']);
    // La ficha dice de qué rutina viene.
    await irAAgenda(p);
    await p.ventana.locator('[data-prueba="rutina-ficha-2"]').click();
    await expect(p.ventana.locator('[data-prueba="de-rutina"]')).toContainText('De la rutina «Enviar reporte mensual de compras» · toca mié 31 mar');
    await expect(p.ventana.locator('[data-prueba="historial"]')).toContainText('Creada por la rutina «Enviar reporte mensual de compras»');
  } finally { await p.cerrar(); }
});

test('H03.4 editar una, editar las futuras y terminar: lo que ya tocaste se queda', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    await irAAgenda(p);
    // Rutina semanal de lunes y viernes: nacen el lunes 4, el viernes 8 y el lunes 11.
    await v.locator('[data-prueba="rutina-nueva"]').click();
    await v.locator('[data-prueba="rutina-campo-titulo"]').fill('Revisar pagos de la semana');
    await v.locator('[data-prueba="rutina-dia-1"]').click();
    await v.locator('[data-prueba="rutina-dia-5"]').click();
    await expect(v.locator('[data-prueba="rutina-vista-previa"]')).toHaveText('Próximas: hoy · vie 8 ene · lun 11 ene · vie 15 ene');
    await v.locator('[data-prueba="rutina-guardar"]').click();
    await expect(v.locator('[data-prueba="rutina-aviso"]')).toHaveText('Rutina creada. Se crearon 3 pendientes.');
    await expect(v.locator('[data-prueba="rutina-regla"]')).toHaveText('Cada semana: lunes y viernes');
    await expect(v.locator('[data-prueba="rutina-abiertas"]')).toContainText('3 pendientes abiertos:');

    // Editar una: se abre ese pendiente y se le cambia el día. La rutina no cambia.
    await v.locator('[data-prueba="rutina-ficha-2"]').click();
    await expect(v.locator('[data-prueba="de-rutina"]')).toContainText('toca vie 8 ene');
    const viernes = (await consultar<Rutinas>(p, 'rutinas', undefined)).activas[0]!.abiertas[1]!;
    await ordenar(p, 'editarFicha', { fichaId: viernes.fichaId, version: 1, campos: { planFecha: '2027-01-07' } });
    await irAAgenda(p);
    await expect(v.locator('[data-prueba="rutina-ficha-2"]')).toHaveText('P-002 · jue 7 ene');
    await expect(v.locator('[data-prueba="rutina-regla"]')).toHaveText('Cada semana: lunes y viernes');

    // Editar las futuras: ahora solo los viernes y con otro nombre. El lunes 11 (intacto) se cancela;
    // hoy y el que ya se movió se quedan como están.
    await v.locator('[data-prueba="rutina-editar"]').click();
    await v.locator('[data-prueba="rutina-campo-titulo"]').fill('Revisar pagos y anticipos');
    await v.locator('[data-prueba="rutina-dia-1"]').click();
    await v.locator('[data-prueba="rutina-guardar"]').click();
    await expect(v.locator('[data-prueba="rutina-aviso"]')).toHaveText('Rutina actualizada. Se canceló 1 pendiente futuro que ya no toca.');
    await expect(v.locator('[data-prueba="rutina-titulo"]')).toHaveText('Revisar pagos y anticipos');
    await expect(v.locator('[data-prueba="rutina-regla"]')).toHaveText('Cada semana: viernes');
    await expect(v.locator('[data-prueba="rutina-abiertas"]')).toContainText('2 pendientes abiertos:');
    await expect(v.locator('[data-prueba="rutina-ficha-3"]')).toHaveCount(0);
    // La cancelada quedó en el Archivo con su motivo.
    await v.locator('[data-prueba="nav-cerradas"]').click();
    await v.locator('[data-prueba="ficha-3"]').click();
    await expect(v.locator('[data-prueba="cierre"]')).toContainText('La rutina cambió');
    // La bitácora guarda el cambio de la rutina.
    await v.locator('[data-prueba="nav-bitacora"]').click();
    await expect(v.locator('[data-prueba="bitacora-eventos"]')).toContainText('Rutina editada');
    await expect(v.locator('[data-prueba="bitacora-eventos"]')).toContainText('Nombre: «Revisar pagos de la semana» → «Revisar pagos y anticipos»');
    await expect(v.locator('[data-prueba="bitacora-eventos"]')).toContainText('Rutina nueva');

    // Terminar: pide confirmar; ya no crea nada, y lo abierto de hoy se queda.
    await irAAgenda(p);
    await v.locator('[data-prueba="rutina-terminar"]').click();
    await v.locator('[data-prueba="rutina-terminar-si"]').click();
    await expect(v.locator('[data-prueba="rutina-aviso"]')).toHaveText('Rutina terminada.');
    await expect(v.locator('[data-prueba="rutinas-vacio"]')).toBeVisible();
    await v.locator('[data-prueba="rutinas-terminadas"] summary').click();
    await expect(v.locator('[data-prueba="rutina-terminada"]')).toContainText('Revisar pagos y anticipos');
    await expect(v.locator('[data-prueba="rutina-terminada"]')).toContainText('Terminó hoy · creó 3 pendientes');
    await ponerReloj(p, '2027-01-12T09:00');
    await ponerReloj(p, '2027-01-20T09:00');
    expect((await consultar<Rutinas>(p, 'rutinas', undefined)).terminadas[0]!.creadas).toBe(3);
    // Alt + A lleva a la Agenda.
    await v.locator('[data-prueba="nav-hoy"]').click();
    await v.keyboard.press('Alt+a');
    await expect(v.locator('[data-prueba="titulo-agenda"]')).toBeVisible();
  } finally { await p.cerrar(); }
});
