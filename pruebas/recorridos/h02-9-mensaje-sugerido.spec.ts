import { expect, test } from '@playwright/test';
import type { DetalleFicha, ResultadoCapturar, ResultadoGuardarProveedor, ResultadoSolicitar } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, ponerReloj, type Programa } from './ayuda';

// H02.9 · Mensaje sugerido: plantilla local editable con datos de la ficha y botón Copiar. No envía.
// Aceptación: el texto copiado no incluye datos que Francisco no vio. Datos ficticios (18.3).

const cuando = (x: string) => ({ dia: x.slice(0, 10), hora: x.slice(11) });
const portapapeles = async (p: Programa): Promise<string> => (await p.app.evaluate(({ clipboard }) => clipboard.readText())).replace(/\r\n/g, '\n');

/** P-001: a Carlos se le pide la carta, promete para el jueves 17:00 y hay límite el viernes 12:30. */
async function preparar(p: Programa, zona = 'America/Monterrey') {
  const prov = await ordenar<ResultadoGuardarProveedor>(p, 'guardarProveedor', { nombre: 'Suspensiones Ejemplo' });
  const c = await ordenar<{ contactoId: string }>(p, 'guardarContacto', { proveedorId: prov.proveedorId, nombre: 'Carlos', puesto: 'Crédito y cobranza', zona });
  const f = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Condiciones de crédito con Suspensiones Ejemplo. Nota mía: no ceder en el flete.', origen: 'junta' });
  const r = await ordenar<ResultadoSolicitar>(p, 'solicitar', {
    fichaId: f.fichaId, version: 1, queSePide: 'Carta de crédito con flete incluido', revision: cuando('2027-01-06 10:00'),
    personas: [{ contactoId: c.contactoId, promesa: { cuando: cuando('2027-01-07 17:00'), de: 'mia' } }],
  });
  const l = await ordenar<{ version: number }>(p, 'fijarLimite', { fichaId: f.fichaId, version: r.version, limite: { tipo: 'instante', dia: '2027-01-08', hora: '12:30' } });
  return { fichaId: f.fichaId, solicitudId: r.solicitudes[0]!, version: l.version };
}
const abrirFicha = async (p: Programa): Promise<void> => {
  await p.ventana.locator('[data-prueba="nav-abiertas"]').click();
  await p.ventana.locator('[data-prueba="ficha-1"]').click();
  await expect(p.ventana.locator('[data-prueba="detalle-ficha"] h1')).toContainText('P-001');
};

test('H02.9 en pantalla: el mensaje se arma con lo que se ve en la ficha, se edita y se copia tal cual; no envía ni guarda nada', async () => {
  const p = await abrirConReloj('2027-01-04T08:25');
  try {
    const v = p.ventana;
    const a = await preparar(p);
    // Una gestión con una nota privada: lo que Francisco anotó para sí no viaja en el mensaje.
    await ordenar(p, 'registrarGestion', { fichaId: a.fichaId, version: a.version, solicitudId: a.solicitudId, medio: 'llamada', respuesta: 'acuse', resumen: 'Dice que su jefe no autoriza el flete', revision: cuando('2027-01-06 10:00') });
    const antes = await consultar<DetalleFicha>(p, 'ficha', { fichaId: a.fichaId });
    await abrirFicha(p);

    await v.locator('[data-prueba="solicitud-mensaje"]').click();
    const panel = v.locator('[data-prueba="mensaje"]');
    const texto = panel.locator('[data-prueba="mensaje-texto"]');
    await expect(panel.locator('[data-prueba="mensaje-nota"]')).toHaveText('AXIOM no envía nada. Tú lo copias y tú lo mandas por donde quieras.');
    const cordial = [
      'Hola Carlos:', '',
      'Te recuerdo lo que quedó pendiente: «Carta de crédito con flete incluido». Quedamos en que llegaría el jueves 7 de enero a las 17:00.',
      'Lo necesito a más tardar el viernes 8 de enero a las 12:30.',
      '¿Me confirmas que sigue en pie?', '',
      'Gracias.',
    ].join('\n');
    await expect(texto).toHaveValue(cordial);
    await expect(panel.locator('[data-prueba="mensaje-tono-cordial"] input')).toBeChecked();
    // Nada que Francisco no vea en la ficha: ni el número, ni su nota, ni el texto original, ni el puesto.
    for (const privado of ['P-001', 'jefe', 'Nota mía', 'cobranza']) expect(cordial).not.toContain(privado);

    // Con tono firme solo cambia la petición final.
    await panel.locator('[data-prueba="mensaje-tono-firme"]').click();
    await expect(texto).toHaveValue(cordial.replace('¿Me confirmas que sigue en pie?', 'Cuento con ello en esa fecha. Si algo cambió, avísame hoy.'));
    await panel.locator('[data-prueba="mensaje-tono-cordial"]').click();

    // Copiar lleva exactamente lo que está a la vista.
    await p.app.evaluate(({ clipboard }) => clipboard.writeText('otra cosa'));
    await panel.locator('[data-prueba="mensaje-copiar"]').click();
    await expect(panel.locator('[data-prueba="mensaje-copiado"]')).toHaveText('Copiado. Pégalo donde se lo vayas a mandar.');
    expect(await portapapeles(p)).toBe(cordial);

    // Es editable: lo que Francisco cambia es lo que se copia, y puede volver al texto sugerido.
    const propio = 'Carlos, buen día.\n¿Me apoyas con la carta de crédito antes del jueves?\nSaludos, Francisco';
    await texto.fill(propio);
    await expect(panel.locator('[data-prueba="mensaje-editado"]')).toBeVisible();
    await expect(panel.locator('[data-prueba="mensaje-tono-firme"] input')).toBeDisabled();
    await expect(panel.locator('[data-prueba="mensaje-copiado"]')).toHaveCount(0);
    await panel.locator('[data-prueba="mensaje-copiar"]').click();
    expect(await portapapeles(p)).toBe(propio);
    await panel.locator('[data-prueba="mensaje-restablecer"]').click();
    await expect(texto).toHaveValue(cordial);
    await expect(panel.locator('[data-prueba="mensaje-editado"]')).toHaveCount(0);
    // Sin texto no hay nada que copiar.
    await texto.fill('   ');
    await expect(panel.locator('[data-prueba="mensaje-copiar"]')).toBeDisabled();
    await panel.locator('[data-prueba="mensaje-restablecer"]').click();

    // No envía ni guarda nada: la ficha quedó idéntica (misma versión, mismo historial, mismas gestiones).
    const despues = await consultar<DetalleFicha>(p, 'ficha', { fichaId: a.fichaId });
    expect(despues.ficha.version).toBe(antes.ficha.version);
    expect(despues.historial).toEqual(antes.historial);
    expect(despues.solicitudes[0]!.gestiones).toEqual(antes.solicitudes[0]!.gestiones);

    // Después de copiar ofrece registrar la gestión, que sí la hace Francisco.
    await panel.locator('[data-prueba="mensaje-copiar"]').click();
    await panel.locator('[data-prueba="mensaje-registrar"]').click();
    await expect(v.locator('[data-prueba="forma-gestion"]')).toBeVisible();
    await expect(v.locator('[data-prueba="mensaje"]')).toHaveCount(0);
  } finally { await p.cerrar(); }
});

test('H02.9 en pantalla: el mensaje cambia con lo que pasó (promesa incumplida, entrega devuelta), se abre desde Seguimiento y dice la hora de quien lo lee', async () => {
  const p = await abrirConReloj('2027-01-04T08:25', [], undefined, {});
  try {
    const v = p.ventana;
    const a = await preparar(p, 'America/Cancun');
    const texto = v.locator('[data-prueba="mensaje-texto"]');
    const detalle = (): Promise<DetalleFicha> => consultar<DetalleFicha>(p, 'ficha', { fichaId: a.fichaId });

    // Jueves 17:01: no llegó lo prometido. Desde Seguimiento, «Mensaje» abre la ficha con el texto listo y en tono firme.
    await ponerReloj(p, '2027-01-07T17:01');
    await ordenar(p, 'revisarReloj', {});
    await v.locator('[data-prueba="nav-seguimiento"]').click();
    await v.locator('[data-prueba="seguimiento-fila"] [data-prueba="seg-mensaje"]').click();
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toContainText('P-001');
    await expect(v.locator('[data-prueba="mensaje-tono-firme"] input')).toBeChecked();
    // Carlos está en Cancún: las horas se le dicen en su hora (17:00 de Monterrey son las 18:00 allá).
    await expect(texto).toHaveValue([
      'Hola Carlos:', '',
      'Quedamos en que «Carta de crédito con flete incluido» llegaría el jueves 7 de enero a las 18:00 (hora de Cancún) y todavía no lo recibo.',
      'Lo necesito a más tardar el viernes 8 de enero a las 13:30 (hora de Cancún).',
      'Necesito que me confirmes hoy una nueva fecha y hora.', '',
      'Gracias.',
    ].join('\n'));
    await v.locator('[data-prueba="mensaje-cerrar"]').click();
    await expect(v.locator('[data-prueba="mensaje"]')).toHaveCount(0);

    // Llega la carta sin el flete y se devuelve con promesa nueva: el mensaje dice qué faltó y para cuándo quedó.
    let d = await detalle();
    await ordenar(p, 'registrarGestion', { fichaId: a.fichaId, version: d.ficha.version, solicitudId: a.solicitudId, medio: 'llamada', respuesta: 'promesa', promesa: { cuando: cuando('2027-01-08 09:00'), de: 'mia' }, revision: cuando('2027-01-08 09:05') });
    await ponerReloj(p, '2027-01-08T08:45');
    d = await detalle();
    await ordenar(p, 'registrarEntrega', { fichaId: a.fichaId, version: d.ficha.version, solicitudId: a.solicitudId, descripcion: 'Carta de crédito sin flete' });
    d = await detalle();
    await ponerReloj(p, '2027-01-08T09:00');
    await ordenar(p, 'devolver', { fichaId: a.fichaId, version: d.ficha.version, entregaId: d.solicitudes[0]!.entregas[0]!.id, motivo: 'falta flete', promesa: { cuando: cuando('2027-01-08 11:30'), de: 'mia' }, revision: cuando('2027-01-08 11:35') });
    await v.locator('[data-prueba="solicitud-mensaje"]').click();
    await expect(v.locator('[data-prueba="mensaje-tono-cordial"] input')).toBeChecked();
    await expect(texto).toHaveValue([
      'Hola Carlos:', '',
      'Revisé lo que me enviaste de «Carta de crédito con flete incluido» y no está completo. Falta: falta flete.',
      'Quedamos en que lo corregido llegaría el viernes 8 de enero a las 12:30 (hora de Cancún).',
      'Lo necesito a más tardar el viernes 8 de enero a las 13:30 (hora de Cancún).',
      '¿Me lo mandas completo y me dices para cuándo?', '',
      'Gracias.',
    ].join('\n'));

    // Ya que llegó y se aceptó, no hay a quién escribirle: el botón desaparece.
    await ponerReloj(p, '2027-01-08T11:15');
    d = await detalle();
    await ordenar(p, 'registrarEntrega', { fichaId: a.fichaId, version: d.ficha.version, solicitudId: a.solicitudId, descripcion: 'Carta corregida' });
    await expect(v.locator('[data-prueba="mensaje"]')).toHaveCount(0);
    await expect(v.locator('[data-prueba="solicitud-mensaje"]')).toHaveCount(0);
  } finally { await p.cerrar(); }
});
