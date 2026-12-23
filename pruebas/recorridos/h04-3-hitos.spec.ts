import { expect, test, type Locator, type Page } from '@playwright/test';
import type { ObjetivoDetalle, Plan } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, reabrir } from './ayuda';

// H04.3 · Hitos con peso; la suma debe ser 100 % (16.7): «Diagnóstico 20%, negociación 30%, firma 30% e implementación 20%:
// con solo el diagnóstico aceptado muestra 20%». Datos ficticios.
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);

test('T72 (programa) hitos con el ejemplo del documento: definir, no guardar si no suman 100 %, aceptar el diagnóstico y ver 20 %', async () => {
  let p = await abrirConReloj('2027-01-04T09:00');
  const datos = p.datos;
  try {
    let v = p.ventana;
    await x(v, 'nav-plan').click();
    await x(v, 'objetivo-nuevo').click();
    await x(v, 'objetivo-nombre').fill('Contrato marco con Llantas Muestra');
    await x(v, 'objetivo-indicador').fill('Pasos cumplidos');
    await x(v, 'objetivo-fuente-hitos').check();
    // Por hitos no pide unidad, partida ni meta: va de 0 a 100 %.
    await expect(x(v, 'objetivo-unidad')).toHaveCount(0);
    await expect(x(v, 'objetivo-base')).toHaveCount(0);
    await expect(x(v, 'objetivo-meta')).toHaveCount(0);
    await x(v, 'objetivo-corte').fill('2027-06-30');
    await x(v, 'objetivo-guardar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Objetivo guardado.');
    const tarjeta = x(v, 'objetivo-Contrato marco con Llantas Muestra');
    await expect(tarjeta).toHaveAttribute('data-situacion', 'sin_datos');
    await tarjeta.click();
    await expect(x(v, 'cifra-hoy')).toContainText('Define sus hitos para ver el avance.');
    await expect(x(v, 'hitos-vacio')).toHaveText('Todavía no hay hitos.');

    // Definir: el ejemplo de cuatro pasos ya suma 100 %.
    await x(v, 'hitos-cambiar').click();
    await expect(x(v, 'hitos-suma')).toHaveText('');
    await x(v, 'hitos-ejemplo').click();
    await expect(x(v, 'hito-nombre-1')).toHaveValue('Diagnóstico');
    await expect(x(v, 'hito-peso-1')).toHaveValue('20');
    await expect(x(v, 'hito-nombre-4')).toHaveValue('Implementación');
    await expect(x(v, 'hitos-suma')).toHaveText('Suman 100 %. Listo para guardar.');
    // Si no suman 100 %, lo dice mientras se escribe y no se guarda.
    await x(v, 'hito-peso-4').fill('10');
    await expect(x(v, 'hitos-suma')).toHaveText('Suman 90.0% · faltan 10.0%');
    await x(v, 'hitos-guardar').click();
    await expect(x(v, 'hitos-fallas')).toHaveText('Los pesos de los hitos deben sumar 100 %.');
    await x(v, 'hito-peso-4').fill('35');
    await expect(x(v, 'hitos-suma')).toHaveText('Suman 115.0% · sobran 15.0%');
    await x(v, 'hito-peso-4').fill('cero');
    await x(v, 'hitos-guardar').click();
    await expect(x(v, 'hitos-fallas')).toHaveText('Cada peso es un porcentaje mayor que cero, por ejemplo 20.');
    expect((await consultar<Plan>(p, 'objetivos')).objetivos[0]!.hitos.total).toBe(0);
    // «Repartir parejo» da 25 % a cada uno; se regresa al ejemplo a mano.
    await x(v, 'hitos-repartir').click();
    await expect(x(v, 'hito-peso-4')).toHaveValue('25');
    await expect(x(v, 'hitos-suma')).toHaveText('Suman 100 %. Listo para guardar.');
    for (const [i, peso] of [[1, '20'], [2, '30'], [3, '30'], [4, '20']] as const) await x(v, `hito-peso-${i}`).fill(peso);
    await x(v, 'hito-fecha-1').fill('2027-01-29');
    await x(v, 'hitos-guardar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Hitos guardados.');
    await expect(x(v, 'hitos-resumen')).toHaveText('0 de 4 aceptados · 0.0%');
    await expect(x(v, 'hitos').locator('li')).toHaveCount(4);
    await expect(x(x(v, 'hito-1'), 'hito-peso')).toHaveText('20.0%');
    await expect(x(v, 'hito-1')).toContainText('para el vie 29 ene');
    await expect(x(v, 'cifra-hoy')).toContainText('0.0%');
    await expect(x(v, 'objetivo-abierto')).toHaveAttribute('data-situacion', 'en_curso');

    // Aceptar solo el diagnóstico: 20 %.
    await x(v, 'hito-aceptar-1').click();
    await x(v, 'hito-texto').fill('Informe entregado (ficticio)');
    await x(v, 'hito-confirmar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('«Diagnóstico» aceptado. El avance por hitos va en 20.0%.');
    await expect(x(v, 'hito-1')).toHaveAttribute('data-aceptado', 'si');
    await expect(x(v, 'hito-1')).toContainText('«Informe entregado (ficticio)»');
    await expect(x(v, 'hitos-resumen')).toHaveText('1 de 4 aceptados · 20.0%');
    await expect(x(v, 'cifra-hoy')).toContainText('20.0%');
    await expect(x(v, 'cifra-hoy')).toContainText('20.0% del camino · Dato de lun 4 ene');
    await expect(x(v, 'cifra-meta')).toContainText('Falta: 80.0 puntos');
    await expect(x(v, 'objetivo-abierto')).toHaveAttribute('data-avance', '2000');
    await expect(x(v, 'objetivo-historial')).toContainText('Aceptaste el hito «Diagnóstico» de «Contrato marco con Llantas Muestra»');
    await expect(x(v, 'objetivo-historial')).toContainText('Avance por hitos: 0.0% → 20.0%');
    await expect(x(v, 'objetivo-historial')).toContainText('Definiste los hitos de «Contrato marco con Llantas Muestra»');

    // Un hito aceptado no se quita desde el editor: su renglón no ofrece «Quitar».
    await x(v, 'hitos-cambiar').click();
    await expect(x(v, 'hito-fijo-1')).toHaveText('aceptado');
    await expect(x(v, 'hito-quitar-1')).toHaveCount(0);
    await expect(x(v, 'hito-quitar-2')).toBeVisible();
    await x(v, 'hitos-cancelar').click();

    // En la lista de objetivos la tarjeta ya dice 20 % y cuántos hitos lleva.
    await x(v, 'objetivo-volver').click();
    await expect(tarjeta).toHaveAttribute('data-avance', '2000');
    await expect(x(tarjeta, 'objetivo-cifras')).toHaveText('20.0% meta 100.0% · Dato de lun 4 ene');
    await expect(x(tarjeta, 'objetivo-hitos-cuenta')).toHaveText('Hitos: 1 de 4');

    // Al cerrar y abrir AXIOM sigue igual. Quitar la aceptación pide motivo y queda escrito.
    await p.cerrar({ conservarDatos: true });
    p = await reabrir(datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-02-08T09:00', AXIOM_SIN_BURBUJA: '1' });
    v = p.ventana;
    await x(v, 'nav-plan').click();
    await x(v, 'objetivo-Contrato marco con Llantas Muestra').click();
    await expect(x(v, 'hitos-resumen')).toHaveText('1 de 4 aceptados · 20.0%');
    await x(v, 'hito-reabrir-1').click();
    await x(v, 'hito-confirmar').click();
    await expect(x(v, 'hito-fallas')).toHaveText('Escribe el motivo.');
    await x(v, 'hito-texto').fill('El informe venía incompleto');
    await x(v, 'hito-confirmar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Se quitó la aceptación de «Diagnóstico». El avance por hitos va en 0.0%.');
    // Ya pasó su fecha (29 de enero) y no está aceptado: atrasado.
    await expect(x(x(v, 'hito-1'), 'hito-estado')).toHaveText('Atrasado');
    await expect(x(v, 'objetivo-historial')).toContainText('Quitaste la aceptación del hito «Diagnóstico» de «Contrato marco con Llantas Muestra»');
    await expect(x(v, 'objetivo-historial')).toContainText('Motivo: «El informe venía incompleto»');
    const d = await consultar<ObjetivoDetalle>(p, 'objetivo', { objetivoId: (await consultar<Plan>(p, 'objetivos')).objetivos[0]!.id });
    expect(d.objetivo).toMatchObject({ actual: 0, hitos: { total: 4, aceptados: 0, avancePb: 0 } });
    expect(d.hitos.map((h) => [h.nombre, h.pesoPb])).toEqual([['Diagnóstico', 2000], ['Negociación', 3000], ['Firma', 3000], ['Implementación', 2000]]);
  } finally { await p.cerrar(); }
});
