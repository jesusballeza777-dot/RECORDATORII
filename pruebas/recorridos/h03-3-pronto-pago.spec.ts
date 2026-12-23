import { expect, test } from '@playwright/test';
import type { DetalleFicha, ResultadoCapturar } from '../../src/compartido/tipos';
import { abrirConReloj, avisosEnPC, consultar, ordenar, ponerReloj, type Programa } from './ayuda';

// H03.3 · Pronto pago (5.6, R17). AXIOM solo avisa: el pago se programa en el 360. Datos ficticios (18.3).
async function sembrar(p: Programa): Promise<string> {
  const f = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Pagar factura de Frenos Prueba con descuento', origen: 'manual' })).fichaId;
  await ordenar(p, 'moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: 'Programar el pago en el 360', planFecha: '2027-01-12' } });
  return f;
}
const abrirFicha = async (p: Programa, numero: number) => {
  await p.ventana.locator('[data-prueba="nav-abiertas"]').click();
  await p.ventana.locator(`[data-prueba="ficha-${numero}"]`).click();
  await expect(p.ventana.locator('[data-prueba="detalle-ficha"]')).toBeVisible();
};

test('T32 (programa) pronto pago que vence el viernes 15: avisa el martes 12 a las 09:00; con el 13 inhábil, el lunes 11', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');                   // lunes 4 de enero de 2027
  try {
    const v = p.ventana;
    const f = await sembrar(p);
    await abrirFicha(p, 1);

    // Antes de guardar, la ficha ya dice qué día avisará.
    await expect(v.locator('[data-prueba="pp-sin"]')).toHaveText('Sin descuento por pronto pago.');
    await v.locator('[data-prueba="pp-abrir"]').click();
    await v.locator('[data-prueba="pp-guardar"]').click();
    await expect(v.locator('[data-prueba="pp-fallas"]')).toContainText('Elige el día en que se pierde el descuento.');
    await v.locator('[data-prueba="pp-fecha"]').fill('2027-01-15');
    await expect(v.locator('[data-prueba="pp-avisara"]')).toHaveText('Te avisaré el martes 12 de enero de 2027 a las 09:00: 3 días hábiles antes.');
    await v.locator('[data-prueba="pp-guardar"]').click();
    await expect(v.locator('[data-prueba="pp-vence"]')).toContainText('El descuento se pierde vie 15 ene');
    await expect(v.locator('[data-prueba="pp-revision"]')).toHaveText('Te aviso mar 12 ene, 09:00 (3 días hábiles antes).');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Aviso de pronto pago');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Se pierde el descuento: vacío → vie 15 ene');

    // La lista de pendientes lo marca.
    await v.locator('[data-prueba="nav-abiertas"]').click();
    await expect(v.locator('[data-prueba="marca-pp-1"]')).toHaveText('Pronto pago vie 15 ene');

    // Se marca el miércoles 13 como inhábil: el aviso se recalcula al lunes 11.
    await v.locator('[data-prueba="nav-configuracion"]').click();
    await v.locator('[data-prueba="cfg-inhabil-dia"]').fill('2027-01-13');
    await v.locator('[data-prueba="cfg-inhabil-nombre"]').fill('Inventario');
    await v.locator('[data-prueba="cfg-inhabil-agregar"]').click();
    await v.locator('[data-prueba="cfg-jornada-guardar"]').click();
    await expect(v.locator('[data-prueba="cfg-jornada-guardado"]')).toBeVisible();
    await abrirFicha(p, 1);
    await expect(v.locator('[data-prueba="pp-revision"]')).toHaveText('Te aviso lun 11 ene, 09:00 (3 días hábiles antes).');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Aviso de pronto pago recalculado');
    expect((await consultar<DetalleFicha>(p, 'ficha', { fichaId: f })).prontoPago).toEqual({ vence: '2027-01-15', revisionEn: '2027-01-11T15:00:00Z', diasHabiles: 3 });

    // Se quita el inhábil: vuelve al martes 12. Y ese día, a las 09:00, sale el aviso en la PC.
    await v.locator('[data-prueba="nav-configuracion"]').click();
    await v.locator('[data-prueba="cfg-inhabiles"] li[data-dia="2027-01-13"] button').click();
    await v.locator('[data-prueba="cfg-jornada-guardar"]').click();
    await expect(v.locator('[data-prueba="cfg-jornada-guardado"]')).toBeVisible();
    await ponerReloj(p, '2027-01-12T08:59');
    expect(await avisosEnPC(p)).toHaveLength(0);
    await ponerReloj(p, '2027-01-12T09:00');
    await expect.poll(async () => (await avisosEnPC(p)).length).toBe(1);
    // Hoy lo dice con sus palabras, no como un seguimiento cualquiera.
    await v.locator('[data-prueba="nav-hoy"]').click();
    await expect(v.locator('[data-prueba="hoy-intervenir"]')).toContainText('Pronto pago: el descuento se pierde vie 15 ene');
    await abrirFicha(p, 1);
    await expect(v.locator('[data-prueba="pp-revision"]')).toHaveText('Ya toca: programa el pago.');
  } finally { await p.cerrar(); }
});

test('H03.3 la anticipación se cambia en Configuración › Reglas; el pago se liga al 360 y se cierra con folio', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    const f = await sembrar(p);
    await ordenar(p, 'fijarProntoPago', { fichaId: f, version: 2, fecha: '2027-01-15' });

    // Reglas: de 3 a 5 días hábiles. El aviso que todavía no llega se recalcula: viernes 8.
    await v.locator('[data-prueba="nav-configuracion"]').click();
    await expect(v.locator('[data-prueba="cfg-dias-pronto-pago"]')).toHaveValue('3');
    await expect(v.locator('[data-prueba="cfg-gestiones-escalar"]')).toHaveValue('2');
    await v.locator('[data-prueba="cfg-dias-pronto-pago"]').fill('0');
    await v.locator('[data-prueba="cfg-reglas-guardar"]').click();
    await expect(v.locator('[data-prueba="cfg-reglas-fallas"]')).toBeVisible();
    await v.locator('[data-prueba="cfg-dias-pronto-pago"]').fill('5');
    await v.locator('[data-prueba="cfg-reglas-guardar"]').click();
    await expect(v.locator('[data-prueba="cfg-reglas-guardado"]')).toBeVisible();
    await abrirFicha(p, 1);
    await expect(v.locator('[data-prueba="pp-revision"]')).toHaveText('Te aviso vie 8 ene, 09:00 (5 días hábiles antes).');

    // El flujo termina en el 360 (5.6): se liga como «Programar pago» y no se cierra sin folio.
    await v.locator('[data-prueba="pp-ligar-360"]').click();
    await expect(v.locator('[data-prueba="t360-estado"]')).toContainText('Programar pago');
    await expect(v.locator('[data-prueba="pp-ligar-360"]')).toHaveCount(0);
    await v.locator('[data-prueba="t360-folio"]').fill('PAGO-2027-0007');
    await v.locator('[data-prueba="t360-guardar-completar"]').click();
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Completada');
    // Cerrada: la tarjeta queda de lectura, sin aviso pendiente ni botones.
    await expect(v.locator('[data-prueba="pp-vence"]')).toContainText('El descuento se pierde vie 15 ene');
    await expect(v.locator('[data-prueba="pp-abrir"]')).toHaveCount(0);
    await expect(v.locator('[data-prueba="pp-revision"]')).toHaveCount(0);
    await ponerReloj(p, '2027-01-08T09:00');
    await ponerReloj(p, '2027-01-12T09:00');
    expect(await avisosEnPC(p)).toHaveLength(0);

    // Quitar el pronto pago de otra ficha retira su aviso.
    const g = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Pagar a Llantas Muestra', origen: 'manual' })).fichaId;
    await ordenar(p, 'moverEstado', { fichaId: g, version: 1, destino: 'lista', datos: { siguienteAccion: 'Programar el pago', planFecha: '2027-01-20' } });
    await ordenar(p, 'fijarProntoPago', { fichaId: g, version: 2, fecha: '2027-01-29' });
    await abrirFicha(p, 2);
    await expect(v.locator('[data-prueba="pp-revision"]')).toHaveText('Te aviso vie 22 ene, 09:00 (5 días hábiles antes).');
    await v.locator('[data-prueba="pp-quitar"]').click();
    await expect(v.locator('[data-prueba="pp-sin"]')).toBeVisible();
    // Un descuento que ya se perdió no se anota, y lo dice con palabras.
    await v.locator('[data-prueba="pp-abrir"]').click();
    await v.locator('[data-prueba="pp-fecha"]').fill('2027-01-03');
    await v.locator('[data-prueba="pp-guardar"]').click();
    await expect(v.locator('[data-prueba="pp-fallas"]')).toContainText('Ese día ya pasó: el descuento ya se perdió.');
    expect((await consultar<DetalleFicha>(p, 'ficha', { fichaId: g })).revisiones).toEqual([]);
  } finally { await p.cerrar(); }
});
