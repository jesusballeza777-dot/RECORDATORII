import { expect, test, type Locator, type Page } from '@playwright/test';
import type { Bandeja, Hoy, InformeDePeriodo, ListaDeFichas } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, matar, ordenar, ponerReloj, reabrir, type Programa } from './ayuda';

// H06.5 · Cambio de año, en la pantalla: cerrar 2027 y abrir 2028. Condición: «Los abiertos siguen visibles, sin copia» (16.9).
// Casos de docs/CASOS-F06.md, sección 7. Datos ficticios (18.3).
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const P = 100;
const medir = (p: Programa, mes: string, credito: number) => ordenar(p, 'registrarMedicion', { mes, totalCentavos: 100_000 * P, creditoCentavos: credito * P, fuente: 'Reporte mensual (ficticio)' });
const anual = (p: Programa, periodo = '2027') => consultar<InformeDePeriodo>(p, 'informe', { tipo: 'anual', periodo });
async function lista(p: Programa, texto: string, planFecha: string): Promise<string> {
  const f = (await ordenar<{ fichaId: string }>(p, 'capturar', { texto, origen: 'manual' })).fichaId;
  await ordenar(p, 'moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: `Avanzar: ${texto}`, planFecha } });
  return f;
}
const VENCIDA = 'Renovar el convenio de Llantas Muestra', PLANEADA = 'Negociar crédito con Aceros Ficticios', EN_BANDEJA = 'Revisar el catálogo nuevo';

/** El caso 7A: meta de 70.00%, tres meses medidos, dos pendientes cerrados y tres sin cerrar. El reloj queda en el 30 de diciembre de 2027. */
async function mundo(p: Programa): Promise<void> {
  await ordenar(p, 'fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 1_200_000 * P });
  await ponerReloj(p, '2027-02-02T09:00'); await medir(p, '2027-01', 50_000);
  await ponerReloj(p, '2027-03-02T09:00'); await medir(p, '2027-02', 55_000);
  await ponerReloj(p, '2027-04-02T09:00'); await medir(p, '2027-03', 65_000);
  const hecha = await lista(p, 'Pedir cotización de tarimas', '2027-04-05');
  await ordenar(p, 'completar', { fichaId: hecha, version: 2, resultado: 'Cotización recibida' });
  const cancelada = await lista(p, 'Visitar la bodega de Empaques Muestra', '2027-04-06');
  await ordenar(p, 'cancelar', { fichaId: cancelada, version: 2, motivo: 'Ya no hace falta' });
  await ponerReloj(p, '2027-12-28T09:00');
  const vencida = await lista(p, VENCIDA, '2027-12-29');
  await ordenar(p, 'fijarLimite', { fichaId: vencida, version: 2, limite: { tipo: 'dia', dia: '2027-12-31' } });
  await lista(p, PLANEADA, '2028-01-10');
  await ordenar(p, 'capturar', { texto: EN_BANDEJA, origen: 'manual' });
  await ponerReloj(p, '2027-12-30T09:00');
}
async function irAlAnual(p: Programa): Promise<void> {
  const v = p.ventana;
  await x(v, 'nav-hoy').click();
  await x(v, 'nav-plan').click();
  await x(v, 'plan-pestana-objetivos').click();
  await x(v, 'plan-pestana-informes').click();
  await expect(x(v, 'informes')).toBeVisible();
  await x(v, 'informe-tipo-anual').click();
}
/** Lo que se ve de los pendientes sin cerrar, sin la hora de la consulta (el reloj de prueba sigue corriendo). */
async function loAbierto(p: Programa): Promise<string> {
  const abiertas = await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'abiertas' }), bandeja = await consultar<Bandeja>(p, 'bandeja');
  return JSON.stringify([abiertas.fichas.map((f) => ({ ...f, puntaje: undefined })), bandeja.fichas.map((f) => ({ ...f, antigua: undefined }))]);
}

test('T212 (programa) cerrar 2027 el 4 de enero de 2028: los tres pendientes sin cerrar siguen en Hoy, Pendientes y Bandeja, los mismos y sin copia', async () => {
  const p = await abrirConReloj('2027-01-11T09:00');
  try {
    const v = p.ventana;
    await mundo(p);

    // El 30 de diciembre el año no ha terminado: no hay botón, solo desde cuándo se podrá.
    await irAlAnual(p);
    await expect(x(v, 'informe-periodo')).toHaveText('Informe anual 2027');
    await expect(x(v, 'cierre-en-curso')).toHaveText('2027 se podrá cerrar a partir del sábado 1 de enero de 2028.');
    await expect(x(v, 'cierre-anual')).toHaveCount(0);
    await expect(x(v, 'cierre-hecho')).toHaveCount(0);
    await expect(x(v, 'cierre-aviso')).toHaveCount(0);

    // El 4 de enero de 2028. La pantalla abre en 2028 (en curso); se retrocede a 2027.
    await ponerReloj(p, '2028-01-04T09:00');
    const antes = await loAbierto(p);
    await irAlAnual(p);
    await expect(x(v, 'informe-periodo')).toHaveText('Informe anual 2028');
    await expect(x(v, 'cierre-en-curso')).toHaveText('2028 se podrá cerrar a partir del lunes 1 de enero de 2029.');
    // La pantalla recuerda que 2027 ya terminó y lleva a su cierre.
    await expect(x(v, 'cierre-aviso')).toContainText('2027 ya terminó. Cuando tengas sus números, puedes cerrarlo y abrir 2028. Tus pendientes siguen igual.');
    await x(v, 'cierre-ir').click();
    await expect(x(v, 'cierre-aviso')).toHaveCount(0);
    await expect(x(v, 'informe-periodo')).toHaveText('Informe anual 2027');
    const tarjeta = x(v, 'cierre-anual');
    await expect(tarjeta.locator('h2')).toHaveText('Cerrar 2027 y abrir 2028');
    await expect(x(v, 'cierre-informe')).toContainText('Se emite el informe anual de 2027 con los datos de hoy y queda como el oficial del cierre.');
    await expect(x(v, 'cierre-medidos')).toHaveText('Crédito: 3 de 12 meses medidos. Puedes cerrar así; el informe dirá cuáles faltan.');
    await expect(x(v, 'cierre-abiertos')).toHaveText('Tus 3 pendientes sin cerrar siguen igual en 2028: no se copian, no se mueven y no se cierran.');
    await expect(x(v, 'cierre-meta')).toHaveText('La meta de crédito de 2028 se prepara con 70.00%, la misma de 2027. El estimado de compras lo pones tú en «Crédito».');

    // Pide confirmar. «Todavía no» no guarda nada.
    await x(v, 'cierre-cerrar').click();
    await expect(x(v, 'cierre-confirmacion')).toContainText('Un cierre no se deshace. ¿Cerrar 2027?');
    await x(v, 'cierre-cancelar').click();
    await expect(x(v, 'cierre-confirmacion')).toHaveCount(0);
    expect((await anual(p)).cambioDeAnio).toMatchObject({ cierre: null, metaSiguiente: null });
    expect((await anual(p)).versiones).toEqual([]);

    // Ahora sí, con una nota.
    await x(v, 'informe-nota').fill('Diciembre todavía no está medido.');
    await x(v, 'cierre-cerrar').click();
    await x(v, 'cierre-confirmar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('2027 quedó cerrado y 2028 está abierto. Tus pendientes siguen igual.');
    await expect(x(v, 'cierre-anual')).toHaveCount(0);
    await expect(x(v, 'cierre-aviso')).toHaveCount(0);
    await x(v, 'informe-tipo-mensual').click();
    await expect(x(v, 'informe-periodo')).toHaveText('Informe de enero de 2028');
    await expect(x(v, 'cierre-aviso')).toHaveCount(0);
    await x(v, 'informe-tipo-anual').click();
    await x(v, 'informe-anterior').click();
    await expect(x(v, 'cierre-hecho')).toContainText(/2027 quedó cerrado el martes 4 de enero de 2028, 09:0\d, con la versión 1 de este informe\./);
    await expect(x(v, 'cierre-hecho')).toContainText('2028 está abierto y tus 3 pendientes sin cerrar siguen ahí, los mismos.');
    await expect(x(v, 'cierre-falta-estimado')).toHaveText('Meta de crédito de 2028: 70.00%. Falta el estimado de compras: ponlo en «Crédito».');
    // El informe del cierre está a la vista: versión 1, periodo cerrado, con las cifras del caso 5A y su nota.
    await expect(x(v, 'informe-sello')).toContainText('Versión 1.');
    await expect(x(v, 'informe-estado')).toHaveText('Periodo cerrado');
    await expect(x(v, 'informe-cifra-acumulado')).toContainText('56.66%');
    await expect(x(v, 'informe-cifra-abiertos')).toContainText('3');
    await expect(x(v, 'informe-nota-escrita')).toContainText('Diciembre todavía no está medido.');
    await expect(x(v, 'conciliacion-resultado')).toBeVisible();

    // Lo guardado: un cierre, un informe anual, la meta de 2028 y los MISMOS pendientes (cinco en total, tres sin cerrar).
    const i = await anual(p);
    expect(i.cambioDeAnio).toMatchObject({ anio: 2027, siguiente: 2028, abiertos: 3, cierre: { version: 1, informeId: i.informe!.id }, metaSiguiente: { objetivoPb: 7000, estimadoCentavos: null } });
    expect(i.versiones).toHaveLength(1);
    expect(await loAbierto(p)).toBe(antes);
    const todas = [...(await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'abiertas' })).fichas, ...(await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'cerradas' })).fichas, ...(await consultar<Bandeja>(p, 'bandeja')).fichas];
    expect(todas.map((f) => f.numero).sort()).toEqual([1, 2, 3, 4, 5]);

    // «Siguen visibles»: en Hoy (el vencido, en «Intervén ahora»), en Pendientes y en la Bandeja. Una vez cada uno.
    await x(v, 'nav-hoy').click();
    await expect(x(v, 'hoy-intervenir').locator('li')).toHaveCount(1);
    await expect(x(v, 'hoy-intervenir')).toContainText(VENCIDA);
    expect((await consultar<Hoy>(p, 'hoy')).intervenir.map((f) => f.motivos.map((m) => m.motivo))).toEqual([['limite_vencido']]);
    await x(v, 'nav-abiertas').click();
    const renglones = v.locator('[data-prueba="fichas-abiertas"] [data-prueba^="ficha-"]');
    await expect(renglones).toHaveCount(2);
    await expect(x(v, 'ficha-3')).toContainText(VENCIDA);
    await expect(x(v, 'ficha-4')).toContainText(PLANEADA);
    await x(v, 'nav-bandeja').click();
    await expect(x(v, 'titulo-bandeja')).toBeVisible();
    await expect(x(v, 'bandeja-5')).toContainText(EN_BANDEJA);
    await expect(v.locator('[data-prueba^="bandeja-"]').filter({ hasText: EN_BANDEJA })).toHaveCount(1);

    // La Bitácora lo cuenta con palabras, sin códigos.
    await x(v, 'nav-bitacora').click();
    const primero = x(v, 'bitacora-eventos').first().locator('li').first();
    await expect(primero).toContainText('Cerraste 2027 y abriste 2028');
    await expect(primero).toContainText('Informe anual 2027: se emitió la versión 1.');
    await expect(primero).toContainText('3 pendientes sin cerrar siguen igual: ninguno se copió, se movió ni se cerró.');
    await expect(primero).toContainText('Meta de crédito de 2028: 70.00%, igual que la anterior. Falta el estimado de compras.');
    await expect(primero).not.toContainText(/cierre_anual|informe_id|objetivo_pb|undefined|NaN/);

    // Crédito de 2028 abre con la meta preparada.
    await x(v, 'nav-credito').click();
    await expect(v.getByText('Compras a crédito 2028')).toBeVisible();
    await expect(v.getByText('70.0%').first()).toBeVisible();
    await expect(v.getByText('Falta el estimado del año').first()).toBeVisible();
  } finally { await p.cerrar(); }
});

test('T213 (programa) un año cerrado no se cierra dos veces; se puede emitir otra versión y el cierre sigue siendo el mismo, también al volver a abrir el programa', async () => {
  let p = await abrirConReloj('2027-01-11T09:00');
  try {
    let v = p.ventana;
    await mundo(p);
    // Antes de tiempo, la orden se rechaza aunque alguien la mande sin pasar por el botón.
    await expect(ordenar(p, 'cerrarAnio', { anio: 2027 })).rejects.toThrow(/ANIO_EN_CURSO/);
    await ponerReloj(p, '2028-01-04T09:00');
    await ordenar(p, 'cerrarAnio', { anio: 2027 });
    await expect(ordenar(p, 'cerrarAnio', { anio: 2027 })).rejects.toThrow(/ANIO_YA_CERRADO/);
    await expect(ordenar(p, 'cerrarAnio', { anio: 2028 })).rejects.toThrow(/ANIO_EN_CURSO/);
    const cierre = (await anual(p)).cambioDeAnio!.cierre;
    expect(cierre).toMatchObject({ version: 1 });

    // El 10 de enero se mide diciembre y se emite otra versión desde la pantalla.
    await ponerReloj(p, '2028-01-10T09:00');
    await medir(p, '2027-12', 90_000);
    await irAlAnual(p);
    await x(v, 'informe-anterior').click();
    await expect(x(v, 'cierre-hecho')).toContainText('con la versión 1 de este informe.');
    await expect(x(v, 'cierre-anual')).toHaveCount(0);
    await expect(x(v, 'cierre-cerrar')).toHaveCount(0);
    await expect(x(v, 'conciliacion-medidos')).toContainText('diciembre');
    await x(v, 'informe-emitir').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Versión 2 emitida. Es una foto de este momento.');
    await expect(x(v, 'informe-cifra-acumulado')).toContainText('65.00%');
    // El cierre no se movió: sigue con la versión 1, y el botón de esa versión lo dice.
    await expect(x(v, 'cierre-hecho')).toContainText('con la versión 1 de este informe.');
    await expect(x(v, 'informe-ver-version-1')).toContainText('la del cierre');
    await expect(x(v, 'informe-ver-version-2')).not.toContainText('la del cierre');
    await x(v, 'informe-ver-version-1').click();
    await expect(x(v, 'informe-cifra-acumulado')).toContainText('56.66%');
    expect((await anual(p)).cambioDeAnio!.cierre).toEqual(cierre);

    // Se apaga la PC sin avisar y se vuelve a abrir: el cierre y los pendientes siguen ahí.
    const abiertos = await loAbierto(p);
    await matar(p);
    p = await reabrir(p.datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2028-01-11T09:00' });
    v = p.ventana;
    await ponerReloj(p, '2028-01-11T09:00');
    expect((await anual(p)).cambioDeAnio).toMatchObject({ cierre, abiertos: 3, mesesMedidos: 4 });
    expect((await anual(p)).versiones.map((n) => n.version)).toEqual([2, 1]);
    expect(await loAbierto(p)).toBe(abiertos);
    await expect(ordenar(p, 'cerrarAnio', { anio: 2027 })).rejects.toThrow(/ANIO_YA_CERRADO/);
    await irAlAnual(p);
    await x(v, 'informe-anterior').click();
    await expect(x(v, 'cierre-hecho')).toContainText('con la versión 1 de este informe.');
  } finally { await p.cerrar(); }
});
