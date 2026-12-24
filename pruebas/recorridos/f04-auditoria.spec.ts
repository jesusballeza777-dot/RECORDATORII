import { expect, test, type Locator, type Page } from '@playwright/test';
import type { ObjetivoDetalle, Plan, ResultadoCapturar, ResultadoDecision, ResultadoObjetivo } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar } from './ayuda';

// Auditoría de F04: lo que se corrigió, visto en el programa abierto (docs/AUDITORIA-F04.md). Datos ficticios.
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const CREDITO = '70 % de compras a crédito en 2027', PASOS = 'Contrato marco con Llantas Muestra';
const P = 100;

test('T106 (programa) auditoría de F04: el objetivo de crédito no dice «Logrado» antes de tiempo, un hito quitado no pierde sus fichas, una decisión evaluada deja de recordarse y volver a leer sin cambios no duplica el resumen', async () => {
  const p = await abrirConReloj('2027-02-03T09:00');
  try {
    const v = p.ventana;
    // 1. Crédito: $4,000,000 estimados en el año. En enero se compraron $100,000 y $80,000 fueron a crédito: 80 % hoy.
    await ordenar(p, 'fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 4_000_000 * P });
    await x(v, 'nav-plan').click();
    await x(v, 'sugerencia-usar-credito').click();
    await x(v, 'objetivo-guardar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Objetivo guardado.');
    await ordenar(p, 'registrarMedicion', { mes: '2027-01', totalCentavos: 100_000 * P, creditoCentavos: 80_000 * P, fuente: 'Reporte mensual de compras (ficticio)' });
    const tarjeta = x(v, `objetivo-${CREDITO}`);
    // Va arriba de la meta, pero el año no la asegura: «En curso», con su aviso. Nada de «Logrado».
    await expect(tarjeta).toHaveAttribute('data-situacion', 'en_curso');
    await expect(x(tarjeta, 'objetivo-situacion')).toHaveText('En curso');
    await expect(x(tarjeta, 'objetivo-aviso-corto')).toHaveText('Arriba de la meta, sin asegurar');
    await expect(x(tarjeta, 'objetivo-cifras')).toHaveText('80.0% meta 70.0% · Dato de enero');
    await tarjeta.click();
    await expect(x(v, 'objetivo-situacion')).toHaveText('En curso');
    await expect(x(v, 'objetivo-aviso')).toHaveText('Hoy vas en la meta o arriba. Se dará por lograda cuando el crédito del año ya la asegure: eso se ve en «Crédito».');
    await expect(x(v, 'cifra-meta')).not.toContainText('Falta');
    // El punto de partida no puede ser igual o mayor que la meta de «Crédito».
    await x(v, 'objetivo-editar').click();
    await x(v, 'objetivo-base').fill('80');
    await x(v, 'objetivo-guardar').click();
    await expect(x(v, 'objetivo-fallas')).toHaveText('El punto de partida debe ser menor que la meta que está en «Crédito».');
    await x(v, 'objetivo-cancelar').click();
    // Cuando el crédito del año ya cubre la meta (febrero: $2,900,000 más, todo a crédito), ahora sí: «Logrado».
    await p.app.evaluate((_e, l) => (globalThis as unknown as { axiomPruebas: { poner: (l: string) => void } }).axiomPruebas.poner(l), '2027-03-02T09:00');
    await ordenar(p, 'registrarMedicion', { mes: '2027-02', totalCentavos: 2_900_000 * P, creditoCentavos: 2_900_000 * P, fuente: 'Reporte mensual de compras (ficticio)' });
    await expect(x(v, 'objetivo-abierto')).toHaveAttribute('data-situacion', 'logrado');
    await expect(x(v, 'objetivo-situacion')).toHaveText('Logrado');
    await expect(x(v, 'objetivo-aviso')).toHaveCount(0);
    await x(v, 'objetivo-volver').click();

    // 2. Un objetivo que se anota a mano: dejar vacía la meta al editar se dice, no se guarda en silencio.
    await ordenar(p, 'crearObjetivo', { nombre: 'Buenas negociaciones', indicador: 'Contratos firmados', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 12, corte: '2027-12-31' });
    await x(v, 'objetivo-Buenas negociaciones').click();
    await x(v, 'objetivo-editar').click();
    await x(v, 'objetivo-meta').fill('');
    await x(v, 'objetivo-guardar').click();
    await expect(x(v, 'objetivo-fallas')).toHaveText('Escribe la meta: a qué número hay que llegar.');
    await x(v, 'objetivo-cancelar').click();
    await expect(x(v, 'cifra-meta')).toContainText('12');
    await x(v, 'objetivo-volver').click();

    // 3. Hitos: se quita un hito que tenía una ficha. La ficha no se pierde del objetivo y su historial lo cuenta.
    const o = (await ordenar<ResultadoObjetivo>(p, 'crearObjetivo', { nombre: PASOS, indicador: 'Pasos cumplidos', unidad: 'porcentaje', fuente: 'hitos', corte: '2027-12-31' })).objetivoId;
    await ordenar(p, 'guardarHitos', { objetivoId: o, version: 1, hitos: [{ nombre: 'Diagnóstico', pesoPb: 5000 }, { nombre: 'Negociación', pesoPb: 5000 }] });
    const hitos = (await consultar<ObjetivoDetalle>(p, 'objetivo', { objetivoId: o })).hitos;
    const ficha = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Pedir estado de cuenta a Llantas Muestra', origen: 'manual' })).fichaId;
    await ordenar(p, 'vincularFicha', { fichaId: ficha, destino: { tipo: 'hito', id: hitos[0]!.id } });
    await x(v, `objetivo-${PASOS}`).click();
    await expect(x(x(v, 'hito-1'), 'hito-fichas')).toHaveText('1 ficha');
    await x(v, 'hitos-cambiar').click();
    await x(v, 'hito-quitar-1').click();
    await x(v, 'hito-peso-1').fill('100');
    await x(v, 'hitos-guardar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Hitos guardados. La ficha del hito que quitaste quedó ligada directo al objetivo.');
    await expect(x(v, 'objetivo-fichas')).toHaveAttribute('data-fichas', '1');
    await expect(x(x(x(v, 'objetivo-fichas'), 'plan-ficha-1'), 'plan-ficha-por')).toHaveText(`Llega por: Objetivo «${PASOS}»`);
    await x(x(v, 'objetivo-fichas'), 'plan-ficha-1').click();
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toContainText('P-001');
    await expect(x(v, 'pertenece-lista').locator('li')).toHaveCount(1);
    await expect(v.locator('[data-prueba="detalle-ficha"]')).toContainText(`El hito «Diagnóstico» se quitó de «${PASOS}»: la ficha dejó de pertenecer a él`);
    await expect(v.locator('[data-prueba="detalle-ficha"]')).toContainText(`Quedó ligada directo al objetivo «${PASOS}»`);
    await x(v, 'volver').click();

    // 4. Una decisión evaluada cuya ficha-recordatorio estaba detenida: la ficha sigue abierta, pero ya no la recuerda.
    const d = await ordenar<ResultadoDecision>(p, 'registrarDecision', { problema: 'Llantas Muestra solo vendía de contado.', decision: 'Pedir crédito a 45 días', razon: 'Sube el porcentaje de compras a crédito.', evaluarEl: '2027-03-10' });
    await ordenar(p, 'bloquear', { fichaId: d.fichaId, version: 1, causa: 'Falta el estado de cuenta', responsable: 'Contabilidad (ficticio)', revision: { dia: '2027-03-20', hora: '10:00' } });
    await ordenar(p, 'evaluarDecision', { decisionId: d.decisionId, version: 1, valoracion: 'funciono', aprendizaje: 'Se logró el crédito.' });
    await x(v, 'nav-plan').click();
    await x(v, 'plan-pestana-decisiones').click();
    await x(v, 'decisiones-ver-evaluadas').click();
    await x(x(v, 'decisiones-evaluadas'), 'decision-1').click();
    await x(v, 'decision-ir-a-recordatorio').click();
    await expect(x(v, 'estado-ficha')).toHaveText('Bloqueada');
    await expect(v.locator('[data-prueba="detalle-ficha"]')).toContainText('La decisión D-001 ya se evaluó: esta ficha dejó de recordarla');
    await x(v, 'volver').click();

    // 5. Resumen semanal: volver a leer sin que nada cambie no guarda otra versión, y lo dice.
    await x(v, 'nav-plan').click();
    await x(v, 'plan-pestana-resumen').click();
    await x(v, 'resumen-armar').click();
    await expect(x(v, 'resumen')).toHaveAttribute('data-version', '1');
    await x(v, 'resumen-releer').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Tus datos siguen igual que en la versión 1. No hizo falta guardar otra.');
    await expect(x(v, 'resumen')).toHaveAttribute('data-version', '1');
    await x(v, 'resumen-releer').dblclick();
    await expect(x(v, 'resumen')).toHaveAttribute('data-version', '1');
    expect((await consultar<Plan>(p, 'objetivos')).objetivos.find((q) => q.nombre === CREDITO)).toMatchObject({ situacion: 'logrado', aviso: null });
  } finally { await p.cerrar(); }
});
