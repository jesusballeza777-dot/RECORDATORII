import { expect, test } from '@playwright/test';
import type { CentroDeAvisos, DetalleFicha, ResultadoCapturar } from '../../src/compartido/tipos';
import {
  abrirCaptura, abrirConReloj, avanzarReloj, avisosEnPC, consultar, ordenar, ponerReloj, pulsarAviso, retiradosDePC, windowsFalla,
} from './ayuda';

const visibles = (p: Parameters<typeof consultar>[0]) => p.app.evaluate(({ BrowserWindow }) =>
  BrowserWindow.getAllWindows().filter((v) => v.isVisible()).length);

test('H01.8 un recordatorio puesto a 3 minutos llega con la ventana cerrada, una sola vez, y el clic abre la ficha', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    // Captura con "Recordarme: otra fecha" a las 08:03.
    const c = await abrirCaptura(p);
    await c.locator('[data-prueba="captura-texto"]').fill('Pedir carta a Carlos');
    await c.locator('[data-prueba="recordarme"]').getByText('otra fecha').click();
    await c.locator('[data-prueba="cap-hoy"]').click();
    await c.locator('[data-prueba="cap-hora"]').fill('08:03');
    await c.locator('[data-prueba="captura-texto"]').press('Enter');
    await expect(c.locator('[data-prueba="captura-guardado"]')).toHaveText('Guardado P-001');

    // Se cierra la ventana con la X: el programa sigue junto al reloj.
    await p.app.evaluate(({ BrowserWindow }) => { for (const v of BrowserWindow.getAllWindows()) v.close(); });
    await expect.poll(() => visibles(p)).toBe(0);

    await avanzarReloj(p, 2);
    expect(await avisosEnPC(p)).toHaveLength(0);
    await avanzarReloj(p, 1);                                  // 08:03
    await expect.poll(async () => (await avisosEnPC(p)).length).toBe(1);
    const [aviso] = await avisosEnPC(p);
    expect(aviso).toMatchObject({ numero: 'P-001', motivos: ['Toca dar seguimiento'], atrasado: false });

    for (let i = 0; i < 4; i++) await avanzarReloj(p, 1);       // sigue pasando el tiempo
    expect(await avisosEnPC(p)).toHaveLength(1);                // una sola vez

    // Clic en el aviso (o en "Abrir"): aparece la ventana con la ficha.
    await pulsarAviso(p, `ficha-${aviso!.fichaId}`, 'abrir');
    await expect.poll(() => visibles(p)).toBe(1);
    await expect(p.ventana.locator('[data-prueba="detalle-ficha"] h1')).toHaveText('P-001');
    await expect(p.ventana.locator('[data-prueba="avisos-de-ficha"]')).toContainText('Toca dar seguimiento');
    // T04: abrirlo no lo atiende.
    await expect(p.ventana.locator('[data-prueba="cuenta-avisos"]')).toHaveText('1');
    expect((await consultar<DetalleFicha>(p, 'ficha', { fichaId: aviso!.fichaId })).revisiones).toMatchObject([{ exigible: true }]);
  } finally {
    await p.cerrar();
  }
});

test('T38 (programa, sin Windows) "Posponer 15 min" mueve solo el aviso, una vez, y vuelve a sonar', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const c = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Llamar al taller', origen: 'llamada', recordar: { dia: '2027-01-04', hora: '09:00' } });
    await ponerReloj(p, '2027-01-04T09:00');
    await expect.poll(async () => (await avisosEnPC(p)).length).toBe(1);
    await pulsarAviso(p, `ficha-${c.fichaId}`, 'posponer');
    await pulsarAviso(p, `ficha-${c.fichaId}`, 'posponer');     // clic repetido
    const centro = await consultar<CentroDeAvisos>(p, 'avisos');
    // El reloj de pruebas sigue corriendo: si la máquina tarda dos segundos en avisar, «15 minutos después» es 09:15:02. Los segundos no importan.
    expect(centro.avisos).toMatchObject([{ estado: 'pospuesto', mostrarDesde: expect.stringMatching(/^2027-01-04T15:15:\d\dZ$/), programadoEn: '2027-01-04T15:00:00Z' }]);
    expect(await retiradosDePC(p)).toEqual([c.fichaId]);
    await p.ventana.locator('[data-prueba="nav-avisos"]').click();
    await expect(p.ventana.locator('[data-prueba="pospuesto"]')).toContainText('Pospuesto hasta hoy 09:15');
    await expect(p.ventana.locator('[data-prueba="hora-original"]')).toHaveText('Hora original: hoy 09:00');

    await avanzarReloj(p, 14);
    expect(await avisosEnPC(p)).toHaveLength(1);
    await avanzarReloj(p, 1);
    await expect.poll(async () => (await avisosEnPC(p)).length).toBe(2);
    await avanzarReloj(p, 30);
    expect(await avisosEnPC(p)).toHaveLength(2);
  } finally {
    await p.cerrar();
  }
});

test('T30 (programa) apagada desde el lunes: al abrir el miercoles sale un aviso atrasado con la hora original', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  await ordenar(p, 'capturar', { texto: 'Revisión del lunes', origen: 'manual', recordar: { dia: '2027-01-04', hora: '10:00' } });
  await p.cerrar({ conservarDatos: true });                    // "Salir": no hay avisos hasta volver a abrir

  const q = await abrirConReloj('2027-01-06T08:30', ['--oculto'], p.datos);   // miercoles, arranca oculto
  try {
    await expect.poll(async () => (await avisosEnPC(q)).length).toBe(1);
    expect((await avisosEnPC(q))[0]).toMatchObject({ numero: 'P-001', atrasado: true });
    await avanzarReloj(q, 1);
    await avanzarReloj(q, 1);
    expect(await avisosEnPC(q)).toHaveLength(1);                // ninguno mas al minuto siguiente
    await pulsarAviso(q, 'resumen', 'abrir');                   // sin ficha: abre el centro de avisos
    await expect(q.ventana.locator('[data-prueba="titulo-avisos"]')).toHaveText('Avisos · 1 sin atender');
    await expect(q.ventana.locator('[data-prueba="aviso-1"]')).toContainText('atrasado');
    await expect(q.ventana.locator('[data-prueba="hora-original"]')).toHaveText('Hora original: lun 4 ene, 10:00');
  } finally {
    await q.cerrar();
  }
});

test('T42 (programa) cinco fichas vencen a la vez: un solo aviso resumen que abre el centro de avisos', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    for (let i = 1; i <= 5; i++) await ordenar(p, 'capturar', { texto: `Asunto ${i}`, origen: 'manual', recordar: { dia: '2027-01-04', hora: '12:00' } });
    await ponerReloj(p, '2027-01-04T12:00');
    await expect.poll(async () => (await avisosEnPC(p)).length).toBe(1);
    expect((await avisosEnPC(p))[0]).toMatchObject({ fichaId: null, motivos: ['Tienes 5 asuntos por atender'] });
    await pulsarAviso(p, 'resumen', 'abrir');
    await expect(p.ventana.locator('[data-prueba="titulo-avisos"]')).toHaveText('Avisos · 5 sin atender');
    await expect(p.ventana.locator('[data-prueba="avisos"] > li')).toHaveCount(5);
  } finally {
    await p.cerrar();
  }
});

test('R03 (programa) reprogramar con motivo atiende el aviso; sin motivo no', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const c = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Dar seguimiento', origen: 'manual', recordar: { dia: '2027-01-04', hora: '09:00' } });
    await ponerReloj(p, '2027-01-04T09:00');
    const v = p.ventana;
    await v.locator('[data-prueba="nav-avisos"]').click();
    await v.locator('[data-prueba="aviso-reprogramar"]').click();
    await v.locator('[data-prueba="av-1-manana"]').click();
    await v.locator('[data-prueba="av-1-hora"]').fill('10:00');
    await v.locator('[data-prueba="aviso-confirmar"]').click();
    await expect(v.locator('[data-prueba="aviso-fallas"]')).toHaveText('Escribe el motivo.');
    await v.locator('[data-prueba="aviso-motivo"]').fill('No contestó, llamo mañana');
    await v.locator('[data-prueba="aviso-confirmar"]').click();
    await expect(v.locator('[data-prueba="avisos-vacio"]')).toBeVisible();
    await expect(v.locator('[data-prueba="cuenta-avisos"]')).toHaveCount(0);
    expect(await retiradosDePC(p)).toEqual([c.fichaId]);
    const d = await consultar<DetalleFicha>(p, 'ficha', { fichaId: c.fichaId });
    expect(d.revisiones).toMatchObject([{ venceEn: '2027-01-05T16:00:00Z', exigible: false }]);
    expect(d.historial[0]).toMatchObject({ tipo: 'aviso_atendido' });
  } finally {
    await p.cerrar();
  }
});

test('H01.8 en la ficha: poner recordatorio, hora pasada pide confirmar, y completar quita el aviso', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const c = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Ficha con recordatorio', origen: 'manual' });
    await ordenar(p, 'abrirFicha', { fichaId: c.fichaId });
    const v = p.ventana;
    await expect(v.locator('[data-prueba="sin-recordatorio"]')).toBeVisible();
    await v.locator('[data-prueba="recordatorio-abrir"]').click();
    await v.locator('[data-prueba="rec-hoy"]').click();
    await v.locator('[data-prueba="rec-hora"]').fill('07:00');
    await v.locator('[data-prueba="recordatorio-guardar"]').click();
    await expect(v.locator('[data-prueba="recordatorio-fallas"]')).toContainText('Esa hora ya pasó');
    await v.locator('[data-prueba="rec-hora"]').fill('08:30');
    await v.locator('[data-prueba="recordatorio-guardar"]').click();
    await expect(v.locator('[data-prueba="recordatorio-activo"]')).toContainText('Te aviso hoy 08:30');
    await expect(v.locator('[data-prueba="historial"] li').first()).toContainText('Recordatorio');

    await avanzarReloj(p, 30);
    await expect.poll(async () => (await avisosEnPC(p)).length).toBe(1);
    await expect(v.locator('[data-prueba="avisos-de-ficha"]')).toContainText('Toca dar seguimiento');
    await v.locator('[data-prueba="accion-completar"]').click();
    await v.locator('[data-prueba="accion-confirmar"]').click();
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Completada');
    await expect(v.locator('[data-prueba="avisos-de-ficha"]')).toHaveCount(0);
    await expect.poll(() => retiradosDePC(p)).toEqual([c.fichaId]);
    expect((await consultar<CentroDeAvisos>(p, 'avisos')).avisos).toEqual([]);
  } finally {
    await p.cerrar();
  }
});

test('H01.8 si Windows no acepta el aviso, queda en el centro de avisos y se dice', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    await ordenar(p, 'capturar', { texto: 'Aviso que Windows rechaza', origen: 'manual', recordar: { dia: '2027-01-04', hora: '09:00' } });
    await windowsFalla(p, true);
    await ponerReloj(p, '2027-01-04T09:00');
    await p.ventana.locator('[data-prueba="nav-avisos"]').click();
    await expect(p.ventana.locator('[data-prueba="franja-fallidos"]')).toBeVisible();
    await expect(p.ventana.locator('[data-prueba="fallido"]')).toContainText('Windows no lo mostró');
  } finally {
    await p.cerrar();
  }
});

test('T46 (programa) repaso de la mañana: uno por dia aunque AXIOM se abra varias veces', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  await ordenar(p, 'capturar', { texto: 'Sin atender', origen: 'manual', recordar: { dia: '2027-01-04', hora: '10:00' } });
  await ponerReloj(p, '2027-01-04T10:00');
  await expect.poll(async () => (await avisosEnPC(p)).length).toBe(1);
  await p.cerrar({ conservarDatos: true });

  let total = 0;
  for (const hora of ['09:05', '11:00', '16:30']) {             // martes: tres arranques
    const q = await abrirConReloj(`2027-01-05T${hora}`, ['--oculto'], p.datos);
    await q.ventana.waitForTimeout(300);
    const vistos = await avisosEnPC(q);
    total += vistos.length;
    if (hora === '09:05') expect(vistos).toMatchObject([{ fichaId: null, titulo: 'AXIOM: buenos días', motivos: ['1 por dar seguimiento'] }]);
    await q.cerrar({ conservarDatos: hora !== '16:30' });
  }
  expect(total).toBe(1);
});
