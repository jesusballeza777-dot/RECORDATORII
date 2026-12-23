import { expect, test, type Locator, type Page } from '@playwright/test';
import type { CentroDeAvisos, Decisiones, DetalleFicha, ResultadoCapturar, ResultadoObjetivo } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, reabrir } from './ayuda';

// H04.5 · Decisión con fecha de evaluación (16.7): «Crea una revisión que recuerda evaluarla». Datos ficticios.
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const OBJETIVO = 'Compras a crédito al 70 %', PROYECTO = 'Crédito con Llantas Muestra', DECISION = 'Comprar con otro proveedor que da 30 días';

test('T88 (programa) una decisión de principio a fin: nace en una ficha, crea su recordatorio, avisa el día de evaluar, se evalúa y queda como registro', async () => {
  let p = await abrirConReloj('2027-04-05T09:00');                    // lunes
  const datos = p.datos;
  try {
    let v = p.ventana;
    const o = (await ordenar<ResultadoObjetivo>(p, 'crearObjetivo', { nombre: OBJETIVO, indicador: 'Pasos cumplidos', unidad: 'porcentaje', fuente: 'hitos', corte: '2027-12-31' })).objetivoId;
    await ordenar(p, 'crearProyecto', { nombre: PROYECTO, objetivoId: o });
    const origen = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Llantas Muestra pide pago de contado', origen: 'manual' })).fichaId;

    // 1. Desde la ficha donde surgió el problema: «Registrar una decisión sobre esta ficha».
    await v.locator('body').click();
    await v.keyboard.press('Control+k');
    await v.keyboard.type('pago de contado');
    await expect(v.locator('[data-prueba="resultados"] button')).toHaveCount(1);
    await v.keyboard.press('Enter');
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toHaveText('P-001');
    await expect(x(v, 'ficha-recuerda')).toHaveCount(0);
    await x(v, 'ficha-registrar-decision').click();
    await expect(x(v, 'plan-titulo')).toHaveText('Plan · Decisiones');
    await expect(x(v, 'decision-nace-en')).toHaveText('Nace en la ficha P-001 · Llantas Muestra pide pago de contado');

    // 2. Lo que falta se dice y no se guarda.
    await x(v, 'decision-guardar').click();
    await expect(x(v, 'decision-fallas')).toHaveText('Elige el día para evaluar cómo salió.');
    await x(v, 'decision-evaluar-el').fill('2027-04-05');
    await x(v, 'decision-guardar').click();
    await expect(x(v, 'decision-fallas')).toContainText('Escribe qué problema había.');
    await expect(x(v, 'decision-fallas')).toContainText('Escribe qué decidiste.');
    await expect(x(v, 'decision-fallas')).toContainText('Escribe por qué lo decidiste.');
    await x(v, 'decision-problema').fill('Llantas Muestra solo vende de contado.');
    await x(v, 'decision-decision').fill(DECISION);
    await x(v, 'decision-razon').fill('Libera efectivo.');
    await x(v, 'decision-guardar').click();
    await expect(x(v, 'decision-fallas')).toHaveText('El día de evaluar debe ser después del día en que se decidió.');
    await x(v, 'decision-evaluar-el').fill('2027-04-12');
    await x(v, 'decision-objetivo').selectOption({ label: OBJETIVO });
    await x(v, 'decision-proyecto').selectOption({ label: PROYECTO });
    await x(v, 'decision-guardar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Decisión D-001 guardada. La ficha P-002 te recordará evaluarla.');
    const tarjeta = x(v, 'decision-1');
    await expect(tarjeta).toHaveAttribute('data-momento', 'pronto');
    await expect(x(tarjeta, 'decision-cuando')).toHaveText('Toca en 7 días · lun 12 abr');

    // 3. «Crea una revisión que recuerda evaluarla»: una ficha lista para ese día, con su aviso a las 09:00.
    await tarjeta.click();
    await expect(x(v, 'decision-titulo')).toHaveText(`D-001 · ${DECISION}`);
    await expect(x(v, 'decision-recordatorio-estado')).toHaveText('Lista');
    await x(v, 'decision-ir-a-recordatorio').click();
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toHaveText(`P-002 · Evaluar la decisión D-001: ${DECISION}`);
    await expect(x(v, 'estado-ficha')).toHaveText('Lista');
    await expect(x(v, 'ficha-recuerda')).toContainText('Esta ficha recuerda evaluar la decisión D-001.');
    // Su historial lo dice en palabras, sin identificadores internos.
    await expect(v.locator('[data-prueba="detalle-ficha"]')).toContainText('Se programó el aviso para evaluar la decisión D-001');
    await expect(v.locator('[data-prueba="detalle-ficha"]')).toContainText('Recordatorio creado por la decisión D-001');
    await expect(v.locator('[data-prueba="detalle-ficha"]')).not.toContainText('decision_id');
    const recordatorio = (await consultar<Decisiones>(p, 'decisiones')).pendientes[0]!.recordatorio!.id;
    expect((await consultar<DetalleFicha>(p, 'ficha', { fichaId: recordatorio })).ficha).toMatchObject({ estado: 'lista', planFecha: '2027-04-12', siguienteAccion: 'Anotar cómo salió y qué se aprendió' });
    expect((await consultar<DetalleFicha>(p, 'ficha', { fichaId: recordatorio })).revisiones).toMatchObject([{ motivo: 'manual', venceEn: '2027-04-12T15:00:00Z' }]);
    await x(v, 'volver').click();
    await expect(x(v, 'decision-titulo')).toHaveText(`D-001 · ${DECISION}`);

    // 4. Cambiar el día de evaluar mueve el recordatorio.
    await x(v, 'decision-editar').click();
    await x(v, 'decision-evaluar-el').fill('2027-04-09');
    await x(v, 'decision-guardar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Cambios guardados.');
    await expect(x(v, 'decision-cuando')).toHaveText('Toca en 4 días · viernes 9 de abril de 2027');
    await expect(x(v, 'decision-historial')).toContainText('Cambiaste la decisión D-001');
    await expect(x(v, 'decision-historial')).toContainText('Se evalúa el: lunes 12 de abril de 2027 → viernes 9 de abril de 2027');
    await x(v, 'decision-ir-a-recordatorio').click();
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toContainText('P-002');
    expect((await consultar<DetalleFicha>(p, 'ficha', { fichaId: recordatorio })).ficha).toMatchObject({ estado: 'lista', planFecha: '2027-04-09' });
    expect((await consultar<DetalleFicha>(p, 'ficha', { fichaId: recordatorio })).revisiones).toMatchObject([{ motivo: 'manual', venceEn: '2027-04-09T15:00:00Z' }]);

    // 5. Llega el día: AXIOM cerrado y abierto el viernes 9 a las 09:05. El aviso existe y la decisión «ya toca».
    await p.cerrar({ conservarDatos: true });
    p = await reabrir(datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-04-09T09:05', AXIOM_SIN_BURBUJA: '1' });
    v = p.ventana;
    await expect.poll(async () => (await consultar<CentroDeAvisos>(p, 'avisos')).avisos.filter((a) => a.numero === 2).length).toBe(1);
    await x(v, 'nav-plan').click();
    await x(v, 'plan-pestana-decisiones').click();
    await expect(x(v, 'decision-1')).toHaveAttribute('data-momento', 'toca');
    await expect(x(x(v, 'decision-1'), 'decision-cuando')).toHaveText('Toca evaluarla hoy · vie 9 abr');
    // Desde el recordatorio se llega a evaluar.
    await x(v, 'decision-1').click();
    await x(v, 'decision-ir-a-recordatorio').click();
    await x(v, 'ficha-ir-a-decision').click();
    await expect(x(v, 'decision-titulo')).toHaveText(`D-001 · ${DECISION}`);
    await x(v, 'decision-evaluar').click();
    await x(v, 'decision-guardar-evaluacion').click();
    await expect(x(v, 'decision-fallas')).toHaveText('Elige cómo salió.');
    await x(v, 'decision-valoracion-a_medias').click();
    await x(v, 'decision-guardar-evaluacion').click();
    await expect(x(v, 'decision-fallas')).toHaveText('Escribe qué aprendiste.');
    await x(v, 'decision-aprendizaje').fill('El crédito llegó, pero tardó un mes más.');
    await x(v, 'decision-guardar-evaluacion').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Evaluación guardada. Su recordatorio quedó completado.');

    // 6. Queda como registro: ya no se cambia; su recordatorio se completó y su aviso se apagó.
    await expect(x(v, 'decision-abierta')).toHaveAttribute('data-valoracion', 'a_medias');
    await expect(x(v, 'decision-aprendizaje-dicho')).toHaveText('El crédito llegó, pero tardó un mes más.');
    await expect(x(v, 'decision-editar')).toHaveCount(0);
    await expect(x(v, 'decision-evaluar')).toHaveCount(0);
    await expect(x(v, 'decision-recordatorio-estado')).toHaveText('Completada');
    await expect(x(v, 'decision-historial')).toContainText('Evaluaste la decisión D-001: Funcionó a medias');
    await expect(x(v, 'decision-historial')).toContainText('Evaluada en su día');
    await expect(x(v, 'decision-historial')).toContainText('Se completó la ficha P-002');
    await expect(x(v, 'decision-historial')).toContainText(`Registraste la decisión D-001: «${DECISION}»`);
    expect((await consultar<CentroDeAvisos>(p, 'avisos')).avisos.filter((a) => a.numero === 2)).toEqual([]);

    // 7. El objetivo y la ficha donde nació la muestran.
    await x(v, 'decision-ir-a-objetivo').click();
    await expect(x(v, 'objetivo-titulo')).toHaveText(OBJETIVO);
    await expect(x(v, 'plan-decisiones')).toHaveAttribute('data-decisiones', '1');
    await expect(x(x(x(v, 'plan-decisiones'), 'decision-1'), 'decision-valoracion')).toHaveText('Funcionó a medias');
    await x(x(v, 'plan-decisiones'), 'decision-1').click();
    await x(v, 'decision-ir-a-origen').click();
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toHaveText('P-001');
    await expect(x(v, 'ficha-decisiones').locator('li')).toHaveCount(1);
    await expect(x(v, 'ficha-decision-1')).toHaveText(`D-001 · ${DECISION}`);
    await expect(v.locator('[data-prueba="detalle-ficha"]')).toContainText('Evaluaste la decisión D-001: Funcionó a medias');
    // La ficha de origen no cambió: sigue en la Bandeja, en su primera versión.
    expect((await consultar<DetalleFicha>(p, 'ficha', { fichaId: origen })).ficha).toMatchObject({ estado: 'bandeja', version: 1 });

    // 8. En la lista ya no está por evaluar; aparece entre las evaluadas.
    await x(v, 'nav-plan').click();
    await x(v, 'plan-pestana-decisiones').click();
    await expect(x(v, 'decisiones-vacio')).toHaveText('No hay decisiones por evaluar.');
    await x(v, 'decisiones-ver-evaluadas').click();
    await expect(x(x(x(v, 'decisiones-evaluadas'), 'decision-1'), 'decision-valoracion')).toHaveText('Funcionó a medias');
  } finally { await p.cerrar(); }
});
