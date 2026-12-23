import { expect, test } from '@playwright/test';
import type { Configuracion } from '../../src/dominio/configuracion';
import { abrirConReloj, avisosEnPC, consultar, ordenar, ponerReloj, type Programa } from './ayuda';

// H03.1 · Calendario laboral: «Cambiar un día inhábil recalcula lo futuro». Datos ficticios (18.3).
const irAConfiguracion = async (p: Programa) => {
  await p.ventana.locator('[data-prueba="nav-configuracion"]').click();
  await expect(p.ventana.locator('[data-prueba="titulo-configuracion"]')).toBeVisible();
};

test('H03.1 agregar un día inhábil con nombre recalcula los próximos días de trabajo y queda guardado', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');                   // lunes 4 de enero de 2027
  const v = p.ventana;
  const proximos = v.locator('[data-prueba="cfg-proximos-laborales"]');
  await irAConfiguracion(p);
  await expect(proximos).toHaveText('Tus próximos días de trabajo: lun 4 ene, mar 5 ene, mié 6 ene, jue 7 ene, vie 8 ene.');

  // Miércoles 6 inhábil: lo futuro se recalcula antes de guardar.
  await v.locator('[data-prueba="cfg-inhabil-dia"]').fill('2027-01-06');
  await v.locator('[data-prueba="cfg-inhabil-nombre"]').fill('Día de Reyes');
  await v.locator('[data-prueba="cfg-inhabil-agregar"]').click();
  await expect(proximos).toHaveText('Tus próximos días de trabajo: lun 4 ene, mar 5 ene, jue 7 ene, vie 8 ene, lun 11 ene.');
  await expect(v.locator('[data-prueba="cfg-inhabiles"]')).toContainText('miércoles 6 de enero de 2027 · Día de Reyes');
  // Trabajar el sábado también cambia lo futuro.
  await v.locator('[data-prueba="cfg-dia-6"]').check();
  await expect(proximos).toHaveText('Tus próximos días de trabajo: lun 4 ene, mar 5 ene, jue 7 ene, vie 8 ene, sáb 9 ene.');
  await v.locator('[data-prueba="cfg-dia-6"]').uncheck();
  await v.locator('[data-prueba="cfg-jornada-guardar"]').click();
  await expect(v.locator('[data-prueba="cfg-jornada-guardado"]')).toBeVisible();
  expect((await consultar<Configuracion>(p, 'configuracion')).jornada).toMatchObject({ inhabiles: ['2027-01-06'], nombres: { '2027-01-06': 'Día de Reyes' } });

  // El cambio queda en la Bitácora, con el nombre del día.
  await v.locator('[data-prueba="nav-bitacora"]').click();
  await expect(v.locator('[data-prueba="bitacora-eventos"]').first()).toContainText('Días inhábiles: mié 6 ene (Día de Reyes)');
  await p.cerrar({ conservarDatos: true });

  // Al volver a abrir sigue ahí; quitarlo devuelve los días de antes.
  const q = await abrirConReloj('2027-01-04T08:10', [], p.datos);
  try {
    const w = q.ventana;
    await irAConfiguracion(q);
    await expect(w.locator('[data-prueba="cfg-inhabiles"]')).toContainText('miércoles 6 de enero de 2027 · Día de Reyes');
    await expect(w.locator('[data-prueba="cfg-proximos-laborales"]')).toHaveText('Tus próximos días de trabajo: lun 4 ene, mar 5 ene, jue 7 ene, vie 8 ene, lun 11 ene.');
    await w.locator('[data-prueba="cfg-inhabiles"] li[data-dia="2027-01-06"] button').click();
    await expect(w.locator('[data-prueba="cfg-proximos-laborales"]')).toHaveText('Tus próximos días de trabajo: lun 4 ene, mar 5 ene, mié 6 ene, jue 7 ene, vie 8 ene.');
    await w.locator('[data-prueba="cfg-jornada-guardar"]').click();
    await expect(w.locator('[data-prueba="cfg-jornada-guardado"]')).toBeVisible();
    expect((await consultar<Configuracion>(q, 'configuracion')).jornada.inhabiles).toEqual([]);
    await w.locator('[data-prueba="nav-bitacora"]').click();
    await expect(w.locator('[data-prueba="bitacora-eventos"]').first()).toContainText('Días inhábiles: mié 6 ene (Día de Reyes) → ninguno');
    await irAConfiguracion(q);
    // Sin ningún día laboral no hay qué calcular: lo dice en vez de quedarse en blanco.
    for (const d of [1, 2, 3, 4, 5]) await w.locator(`[data-prueba="cfg-dia-${d}"]`).uncheck();
    await expect(w.locator('[data-prueba="cfg-proximos-laborales"]')).toHaveText('Elige al menos un día laboral: sin días de trabajo no se pueden calcular fechas.');
  } finally { await q.cerrar(); }
});

test('H03.1 el repaso de la mañana no sale en un día inhábil recién agregado', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    await ordenar(p, 'capturar', { texto: 'Llamar a Carlos', origen: 'manual', recordar: { dia: '2027-01-04', hora: '10:00' } });
    await ponerReloj(p, '2027-01-04T10:00');
    await expect.poll(async () => (await avisosEnPC(p)).length).toBe(1);
    const c = await consultar<Configuracion>(p, 'configuracion');
    await ordenar(p, 'guardarConfiguracion', { clave: 'jornada', valor: { ...c.jornada, inhabiles: ['2027-01-05'], nombres: { '2027-01-05': 'Inventario' } } });
    await ponerReloj(p, '2027-01-05T09:30');
    await p.ventana.waitForTimeout(1500);
    expect(await avisosEnPC(p)).toHaveLength(1);                        // martes inhábil: sin repaso
    await ordenar(p, 'guardarConfiguracion', { clave: 'jornada', valor: { ...c.jornada, inhabiles: [] } });
    await expect.poll(async () => (await avisosEnPC(p)).length, { timeout: 15_000 }).toBe(2);   // al quitarlo, el repaso sale
    expect((await avisosEnPC(p))[1]!.titulo).toBe('AXIOM: buenos días');
  } finally { await p.cerrar(); }
});
