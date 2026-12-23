import { expect, test } from '@playwright/test';
import type { Bandeja, Bitacora, DetalleFicha, ResultadoCapturar } from '../../src/compartido/tipos';
import { abrirConReloj, avisosEnPC, consultar, ordenar, ponerReloj } from './ayuda';

// H02.4 · Solicitar y esperar: una o varias personas, promesa opcional, zona del contacto y revisión obligatoria
// (R02, R14, R19). Aceptación: la hora se muestra en ambas zonas. Pruebas T02 y T27. Datos ficticios (18.3).

test('T02 en pantalla: no se pasa a En espera sin decir cuándo volver a preguntar, y el formulario conserva lo escrito', async () => {
  const p = await abrirConReloj('2027-01-04T08:15');
  try {
    const v = p.ventana;
    const alta = await ordenar<{ proveedorId: string }>(p, 'guardarProveedor', { nombre: 'Suspensiones Ejemplo' });
    await ordenar(p, 'guardarContacto', { proveedorId: alta.proveedorId, nombre: 'Carlos', zona: 'America/Monterrey' });
    const ficha = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Pedir carta a Carlos', origen: 'whatsapp' });

    // Bandeja › tecla 2: «Depende de alguien».
    await v.locator('[data-prueba="nav-bandeja"]').click();
    await expect(v.locator('[data-prueba="clasificar"]')).toBeVisible();
    await v.locator('[data-prueba="clasificar"]').focus();
    await v.keyboard.press('2');
    const forma = v.locator('[data-prueba="forma-pedir"]');
    await expect(forma).toBeVisible();
    await expect(v.locator('[data-prueba="destino-en_espera"]')).toHaveAttribute('aria-pressed', 'true');

    // Persona y solicitud, pero sin revisión: no pasa, dice qué falta y no borra nada.
    await forma.locator('[data-prueba="pedir-busca"]').fill('carl');
    await v.keyboard.press('Enter');
    const fila = forma.locator('[data-prueba="pedir-persona"]');
    await expect(fila).toHaveAttribute('data-nombre', 'Carlos');
    await expect(fila).toContainText('Suspensiones Ejemplo');
    await forma.locator('[data-prueba="pedir-que"]').fill('Carta con plazo, límite y flete');
    await forma.locator('[data-prueba="pedir-guardar"]').click();
    const fallas = forma.locator('[data-prueba="pedir-fallas"]');
    await expect(fallas).toHaveText('Elige cuándo volverás a preguntar.');
    await expect(fallas).not.toContainText('FALTA_REVISION');
    await expect(fila).toHaveAttribute('data-nombre', 'Carlos');
    await expect(forma.locator('[data-prueba="pedir-que"]')).toHaveValue('Carta con plazo, límite y flete');
    expect((await consultar<Bandeja>(p, 'bandeja')).fichas).toHaveLength(1);
    expect((await consultar<DetalleFicha>(p, 'ficha', { fichaId: ficha.fichaId })).solicitudes).toHaveLength(0);

    // Media revisión (solo el día): lo dice la pantalla, sin mandar nada.
    await forma.locator('[data-prueba="pedir-revision-dia"]').fill('2027-01-06');
    await forma.locator('[data-prueba="pedir-guardar"]').click();
    await expect(fallas).toHaveText('Completa el día y la hora para volver a preguntar.');
    await forma.locator('[data-prueba="pedir-revision-hora"]').fill('10:00');
    await forma.locator('[data-prueba="pedir-guardar"]').click();

    // Ahora sí: sale de la Bandeja y queda En espera, con su proveedor.
    await expect(v.locator('[data-prueba="bandeja-vacia"]')).toBeVisible();
    await v.locator('[data-prueba="nav-abiertas"]').click();
    await v.locator('[data-prueba="ficha-1"]').click();
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('En espera');
    const s = v.locator('[data-prueba="solicitud"]');
    await expect(s).toHaveCount(1);
    await expect(s).toHaveAttribute('data-contacto', 'Carlos');
    await expect(s).toContainText('Suspensiones Ejemplo');
    await expect(s).toContainText('Carta con plazo, límite y flete');
    await expect(s.locator('[data-prueba="solicitud-sin-promesa"]')).toHaveText('Sin promesa confirmada');
    await expect(s.locator('[data-prueba="solicitud-revision"]')).toContainText('mié 6 ene');
    await expect(s.locator('[data-prueba="solicitud-revision"]')).toContainText('10:00');
    await expect(v.locator('[data-prueba="solicitudes-minimo"]')).toHaveText('Necesitas su respuesta');
    await expect(v.locator('[data-prueba="vinculo-proveedor"]')).toContainText('Suspensiones Ejemplo');
    // En espera no se completa directo; sí se puede retomar o pedirle a alguien más.
    await expect(v.locator('[data-prueba="accion-completar"]')).toHaveCount(0);
    await expect(v.locator('[data-prueba="accion-pedir"]')).toHaveText('Pedir a otra persona');
    await expect(v.locator('[data-prueba="accion-lista"]')).toBeVisible();
    // El historial lo cuenta con nombres.
    const historial = v.locator('[data-prueba="historial"]');
    await expect(historial).toContainText('Solicitud a Carlos · Suspensiones Ejemplo');
    await expect(historial).toContainText('Sin promesa confirmada');
    await expect(historial).toContainText('Estado: En Bandeja → En espera');
    await expect(historial).toContainText('Volver a preguntar a Carlos');
    await expect(historial).toContainText('Proveedor: vacío → «Suspensiones Ejemplo»');
    await expect(historial).not.toContainText('solicitud_id');
    await expect(historial).not.toContainText('contacto_id');
    await expect(historial).not.toContainText('zona_contacto');

    // Llega la hora de volver a preguntar: aviso en la PC y «Ya toca» en la ficha.
    expect(await avisosEnPC(p)).toHaveLength(0);
    await ponerReloj(p, '2027-01-06T10:00');
    await expect.poll(async () => (await avisosEnPC(p)).length).toBe(1);
    expect((await avisosEnPC(p))[0]).toMatchObject({ fichaId: ficha.fichaId, motivos: ['Toca dar seguimiento'] });
    await expect(s.locator('[data-prueba="solicitud-revision"]')).toContainText('Ya toca');
  } finally { await p.cerrar(); }
});

test('T27 en pantalla: las 17:00 de Cancún y de Hermosillo se muestran también en hora de Monterrey', async () => {
  const p = await abrirConReloj('2027-01-04T09:00');
  try {
    const v = p.ventana;
    const alta = await ordenar<{ proveedorId: string }>(p, 'guardarProveedor', { nombre: 'Frenos Prueba' });
    await ordenar(p, 'guardarContacto', { proveedorId: alta.proveedorId, nombre: 'Ana', zona: 'America/Cancun' });
    await ordenar(p, 'guardarContacto', { proveedorId: alta.proveedorId, nombre: 'Hugo', zona: 'America/Hermosillo' });
    const ficha = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Pedir lista de precios 2027', origen: 'manual' });

    await v.locator('[data-prueba="nav-bandeja"]').click();
    await v.locator('[data-prueba="bandeja-abrir"]').click();
    await v.locator('[data-prueba="accion-pedir"]').click();
    const forma = v.locator('[data-prueba="forma-pedir"]');
    await forma.locator('[data-prueba="pedir-candidata"][data-nombre="Ana"]').click();
    await forma.locator('[data-prueba="pedir-candidata"][data-nombre="Hugo"]').click();
    const ana = forma.locator('[data-prueba="pedir-persona"][data-nombre="Ana"]');
    const hugo = forma.locator('[data-prueba="pedir-persona"][data-nombre="Hugo"]');
    await expect(ana).toContainText('Cancún');
    await expect(hugo).toContainText('Hermosillo');

    // Ana prometió a las 17:00. AXIOM pregunta de quién es la hora (R19) y no guarda sin saberlo.
    await ana.locator('[data-prueba="pedir-con-promesa"]').click();
    await ana.locator('input[type="date"]').fill('2027-01-07');
    await ana.locator('input[type="time"]').fill('17:00');
    await expect(ana.locator('[data-prueba="pedir-de-quien"]')).toBeVisible();
    await expect(ana.locator('[data-prueba="pedir-ambas"]')).toHaveCount(0);
    await forma.locator('[data-prueba="pedir-que"]').fill('Lista de precios vigente');
    await forma.locator('[data-prueba="pedir-revision-dia"]').fill('2027-01-06');
    await forma.locator('[data-prueba="pedir-revision-hora"]').fill('12:00');
    await forma.locator('[data-prueba="pedir-guardar"]').click();
    await expect(forma.locator('[data-prueba="pedir-fallas"]')).toHaveText('Di de quién es la hora de Ana: tuya o suya.');
    await ana.locator('[data-prueba="pedir-hora-suya"]').click();
    await expect(ana.locator('[data-prueba="pedir-ambas"]')).toHaveText('17:00 en Cancún = 16:00 en Monterrey');
    // Si la hora fuera mía, la cuenta va al revés.
    await ana.locator('[data-prueba="pedir-hora-mia"]').click();
    await expect(ana.locator('[data-prueba="pedir-ambas"]')).toHaveText('18:00 en Cancún = 17:00 en Monterrey');
    await ana.locator('[data-prueba="pedir-hora-suya"]').click();

    await hugo.locator('[data-prueba="pedir-con-promesa"]').click();
    await hugo.locator('input[type="date"]').fill('2027-01-07');
    await hugo.locator('input[type="time"]').fill('17:00');
    await hugo.locator('[data-prueba="pedir-hora-suya"]').click();
    await expect(hugo.locator('[data-prueba="pedir-ambas"]')).toHaveText('17:00 en Hermosillo = 18:00 en Monterrey');

    // Dos personas: se pregunta cuántas respuestas hacen falta.
    const minimo = forma.locator('[data-prueba="pedir-minimo"]');
    await expect(minimo.locator('option')).toHaveText(['1 de 2', 'Las 2']);
    await minimo.selectOption('2');
    await forma.locator('[data-prueba="pedir-guardar"]').click();

    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('En espera');
    await expect(forma).toHaveCount(0);
    const deAna = v.locator('[data-prueba="solicitud"][data-contacto="Ana"]');
    const deHugo = v.locator('[data-prueba="solicitud"][data-contacto="Hugo"]');
    await expect(deAna.locator('[data-prueba="solicitud-promesa"]')).toContainText('Promesa 1');
    await expect(deAna.locator('[data-prueba="solicitud-promesa"]')).toContainText('16:00');
    await expect(deAna.locator('[data-prueba="solicitud-promesa"]')).toContainText('Vigente');
    await expect(deAna.locator('[data-prueba="solicitud-ambas"]')).toHaveText('17:00 en Cancún = 16:00 en Monterrey');
    await expect(deHugo.locator('[data-prueba="solicitud-promesa"]')).toContainText('18:00');
    await expect(deHugo.locator('[data-prueba="solicitud-ambas"]')).toHaveText('17:00 en Hermosillo = 18:00 en Monterrey');
    await expect(v.locator('[data-prueba="solicitudes-minimo"]')).toHaveText('Necesitas 2 de 2 respuestas');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('(17:00 en Cancún = 16:00 en Monterrey)');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Solicitud a Hugo · Frenos Prueba');
    const d = await consultar<DetalleFicha>(p, 'ficha', { fichaId: ficha.fichaId });
    expect(d.solicitudes.map((s) => [s.contacto, s.promesas[0]?.venceEn, s.promesas[0]?.zonaAcordada])).toEqual([
      ['Ana', '2027-01-07T22:00:00Z', 'America/Cancun'], ['Hugo', '2027-01-08T00:00:00Z', 'America/Hermosillo'],
    ]);
    expect(d.revisiones).toHaveLength(2);

    // Sumar a una persona que todavía no existe, sin salir de la ficha. A quien ya se le pidió no se le pide otra vez.
    await v.locator('[data-prueba="accion-pedir"]').click();
    await expect(forma.locator('[data-prueba="pedir-candidata"][data-nombre="Ana"]')).toBeDisabled();
    await expect(forma.locator('[data-prueba="pedir-candidata"][data-nombre="Ana"]')).toContainText('ya se le pidió');
    await forma.locator('[data-prueba="pedir-nueva"]').click();
    await forma.locator('[data-prueba="pn-nombre"]').fill('Marta de Finanzas');
    await forma.locator('[data-prueba="pn-de"]').selectOption('');
    await forma.locator('[data-prueba="pn-agregar"]').click();
    const marta = forma.locator('[data-prueba="pedir-persona"][data-nombre="Marta de Finanzas"]');
    await expect(marta).toContainText('De la empresa');
    await expect(marta.locator('[data-prueba="pedir-de-quien"]')).toHaveCount(0);       // misma zona: no hay nada que preguntar
    await forma.locator('[data-prueba="pedir-que"]').fill('Autorizar la lista');
    await forma.locator('[data-prueba="pedir-revision-dia"]').fill('2027-01-05');
    await forma.locator('[data-prueba="pedir-revision-hora"]').fill('09:30');
    await expect(forma.locator('[data-prueba="pedir-guardar"]')).toHaveText('Sumar a la espera');
    await forma.locator('[data-prueba="pedir-guardar"]').click();
    await expect(v.locator('[data-prueba="solicitud"]')).toHaveCount(3);
    await expect(v.locator('[data-prueba="solicitudes-minimo"]')).toHaveText('Necesitas 2 de 3 respuestas');
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('En espera');

    // Bitácora › Seguimiento: las tres solicitudes, dichas en palabras.
    await v.locator('[data-prueba="nav-bitacora"]').click();
    await v.locator('[data-prueba="bitacora-grupo-seguimiento"]').click();
    await expect(v.locator('[data-prueba="bitacora-eventos"] > li')).toHaveCount(3);
    await expect(v.locator('[data-prueba="bitacora-eventos"]')).toContainText('Solicitud a Marta de Finanzas');
    expect((await consultar<Bitacora>(p, 'bitacora', { grupo: 'seguimiento' })).total).toBe(3);
  } finally { await p.cerrar(); }
});
