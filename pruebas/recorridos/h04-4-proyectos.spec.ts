import { expect, test, type Locator, type Page } from '@playwright/test';
import type { DetalleFicha, ObjetivoDetalle, Proyectos, ResultadoCapturar, ResultadoObjetivo } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, reabrir } from './ayuda';

// H04.4 · Proyecto con lista y tablero de sus fichas (16.7): «Una ficha en varios vínculos cuenta una sola vez». Datos ficticios.
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const OBJETIVO = 'Compras a crédito al 70 %', PROYECTO = 'Crédito con Llantas Muestra';

test('T80 (programa) un proyecto de principio a fin: crearlo, ligar fichas desde «Pertenece a», verlas en lista y en tablero, y que cada ficha cuente una vez', async () => {
  let p = await abrirConReloj('2027-04-05T09:00');
  const datos = p.datos;
  try {
    let v = p.ventana;
    // Lo que ya existía: un objetivo con dos hitos y tres fichas en la Bandeja.
    const o = (await ordenar<ResultadoObjetivo>(p, 'crearObjetivo', { nombre: OBJETIVO, indicador: 'Pasos cumplidos', unidad: 'porcentaje', fuente: 'hitos', corte: '2027-12-31' })).objetivoId;
    await ordenar(p, 'guardarHitos', { objetivoId: o, version: 1, hitos: [{ nombre: 'Diagnóstico', pesoPb: 2000 }, { nombre: 'Negociación', pesoPb: 8000 }] });
    const hitos = (await consultar<ObjetivoDetalle>(p, 'objetivo', { objetivoId: o })).hitos;
    const fichas: string[] = [];
    for (const texto of ['Pedir estado de cuenta a Llantas Muestra', 'Comparar tres cotizaciones de llantas', 'Agendar visita con el gerente']) {
      fichas.push((await ordenar<ResultadoCapturar>(p, 'capturar', { texto, origen: 'manual' })).fichaId);
    }

    // 1. Crear el proyecto. Lo que falta se dice y no se guarda.
    await x(v, 'nav-plan').click();
    await x(v, 'plan-pestana-proyectos').click();
    await expect(x(v, 'plan-titulo')).toHaveText('Plan · Proyectos');
    await expect(x(v, 'proyectos-vacio')).toContainText('Todavía no hay proyectos.');
    await x(v, 'proyecto-nuevo').click();
    await x(v, 'proyecto-guardar').click();
    await expect(x(v, 'proyecto-fallas')).toHaveText('Escribe el nombre del proyecto.');
    await x(v, 'proyecto-nombre').fill(PROYECTO);
    await x(v, 'proyecto-resultado').fill('Contrato firmado con crédito a 45 días.');
    await x(v, 'proyecto-inicio').fill('2027-07-01');
    await x(v, 'proyecto-fin').fill('2027-06-30');
    await x(v, 'proyecto-guardar').click();
    await expect(x(v, 'proyecto-fallas')).toHaveText('El último día no puede ser antes del primero.');
    expect((await consultar<Proyectos>(p, 'proyectos')).proyectos).toEqual([]);
    await x(v, 'proyecto-inicio').fill('2027-04-01');
    await x(v, 'proyecto-objetivo').selectOption({ label: OBJETIVO });
    await x(v, 'proyecto-guardar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Proyecto guardado.');
    const tarjeta = x(v, `proyecto-${PROYECTO}`);
    await expect(tarjeta).toHaveAttribute('data-situacion', 'activo');
    await expect(x(tarjeta, 'proyecto-cuenta')).toHaveText('Sin fichas todavía');
    await tarjeta.click();
    await expect(x(v, 'proyecto-sin-fichas')).toHaveText('Este proyecto todavía no tiene fichas.');

    // 2. Desde la ficha, «Pertenece a»: la misma ficha se liga al proyecto, a un hito y al objetivo.
    await v.locator('body').click();
    await v.keyboard.press('Control+k');
    await v.keyboard.type('estado de cuenta');
    await expect(v.locator('[data-prueba="resultados"] button')).toHaveCount(1);
    await v.keyboard.press('Enter');
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toHaveText('P-001');
    await expect(x(v, 'pertenece-vacio')).toHaveText('Todavía no pertenece a nada del plan.');
    await expect(x(v, 'pertenece-vincular')).toBeDisabled();
    for (const [opcion, dicho] of [[PROYECTO, PROYECTO], [`Diagnóstico · ${OBJETIVO}`, 'Diagnóstico'], [OBJETIVO, OBJETIVO]] as const) {
      await x(v, 'pertenece-elegir').selectOption({ label: opcion });
      await x(v, 'pertenece-vincular').click();
      await expect(x(v, 'pertenece-dicho')).toHaveText(`Vinculada a «${dicho}».`);
    }
    await expect(x(v, 'pertenece-lista').locator('li')).toHaveCount(3);
    // Ya no se ofrece lo que ya tiene: solo queda el otro hito.
    await expect(x(v, 'pertenece-elegir').locator('option')).toHaveText(['Elige un proyecto, un objetivo o un hito', `Negociación · ${OBJETIVO}`]);
    // Vincular no cambió la ficha, pero su historial lo cuenta.
    await expect(x(v, 'estado-ficha')).toHaveText('En Bandeja');
    await expect(v.locator('[data-prueba="detalle-ficha"]')).toContainText(`Se vinculó al hito «Diagnóstico» de «${OBJETIVO}»`);
    expect((await consultar<DetalleFicha>(p, 'ficha', { fichaId: fichas[0]! })).ficha.version).toBe(1);
    // Las otras dos fichas: una al proyecto y al segundo hito; la otra solo al proyecto. Y una evidencia para la primera.
    await ordenar(p, 'vincularFicha', { fichaId: fichas[1]!, destino: { tipo: 'proyecto', id: (await consultar<Proyectos>(p, 'proyectos')).proyectos[0]!.id } });
    await ordenar(p, 'vincularFicha', { fichaId: fichas[1]!, destino: { tipo: 'hito', id: hitos[1]!.id } });
    await ordenar(p, 'vincularFicha', { fichaId: fichas[2]!, destino: { tipo: 'proyecto', id: (await consultar<Proyectos>(p, 'proyectos')).proyectos[0]!.id } });
    await ordenar(p, 'agregarEvidencia', { fichaId: fichas[0]!, tipo: 'nota', contenido: 'Estado de cuenta recibido por correo (ficticio).' });

    // 3. Del vínculo al proyecto: lista y tablero con las mismas tres fichas.
    await x(x(v, 'pertenece-proyecto'), 'pertenece-ir').click();
    await expect(x(v, 'proyecto-titulo')).toHaveText(PROYECTO);
    await expect(x(v, 'proyecto-abierto')).toHaveAttribute('data-fichas', '3');
    await expect(x(v, 'cifra-fichas')).toContainText('3 fichas · 0 completadas · 3 abiertas');
    await expect(x(v, 'plan-fichas').locator('li')).toHaveCount(3);
    await expect(x(x(v, 'plan-ficha-1'), 'plan-ficha-evidencias')).toHaveText('1 evidencia');
    await expect(x(x(v, 'plan-ficha-2'), 'plan-ficha-evidencias')).toHaveText('Sin evidencias');
    await x(v, 'proyecto-ver-tablero').click();
    await expect(x(v, 'columna-por_hacer')).toHaveAttribute('data-fichas', '3');
    await expect(x(v, 'columna-cerrada')).toHaveAttribute('data-fichas', '0');
    await expect(x(v, 'plan-tablero').locator('.plan-ficha')).toHaveCount(3);
    // Al completar una ficha y poner otra en curso, el tablero se acomoda solo.
    await ordenar(p, 'completar', { fichaId: fichas[0]!, version: 1, resultado: 'Recibido' });
    await ordenar(p, 'moverEstado', { fichaId: fichas[1]!, version: 1, destino: 'lista', datos: { siguienteAccion: 'Llamar a los tres proveedores', planFecha: '2027-04-06' } });
    await ordenar(p, 'moverEstado', { fichaId: fichas[1]!, version: 2, destino: 'en_curso', datos: {} });
    await expect(x(v, 'columna-cerrada')).toHaveAttribute('data-fichas', '1');
    await expect(x(v, 'columna-en_curso')).toHaveAttribute('data-fichas', '1');
    await expect(x(v, 'columna-por_hacer')).toHaveAttribute('data-fichas', '1');
    await expect(x(x(v, 'columna-cerrada'), 'plan-ficha-1')).toBeVisible();
    await expect(x(v, 'cifra-completado')).toContainText('33.3%');

    // 4. Del proyecto a su objetivo: seis vínculos, TRES fichas. Cada una dice por dónde llega.
    await x(v, 'proyecto-ir-a-objetivo').click();
    await expect(x(v, 'objetivo-titulo')).toHaveText(OBJETIVO);
    await expect(x(v, 'objetivo-fichas')).toHaveAttribute('data-fichas', '3');
    await expect(x(v, 'objetivo-fichas-cuenta')).toHaveText('3 fichas · 1 completada · 2 abiertas');
    await expect(x(x(v, 'objetivo-fichas'), 'plan-fichas').locator('li')).toHaveCount(3);
    await expect(x(x(v, 'plan-ficha-1'), 'plan-ficha-por')).toHaveText(`Llega por: Proyecto «${PROYECTO}» · Hito «Diagnóstico» · Objetivo «${OBJETIVO}»`);
    await expect(x(x(v, 'plan-ficha-3'), 'plan-ficha-por')).toHaveText(`Llega por: Proyecto «${PROYECTO}»`);
    await expect(x(x(v, 'hito-1'), 'hito-fichas')).toHaveText('1 ficha');
    await expect(x(x(v, 'objetivo-proyectos'), `proyecto-${PROYECTO}`)).toHaveAttribute('data-fichas', '3');
    // Las fichas no mueven el número del objetivo: ese sale de sus hitos aceptados.
    await expect(x(v, 'cifra-hoy')).toContainText('0.0%');
    // De la ficha se regresa al mismo lugar del plan.
    await x(v, 'plan-ficha-1').click();
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toHaveText('P-001');
    await expect(x(v, 'evidencias')).toContainText('Estado de cuenta recibido por correo (ficticio).');
    await x(v, 'volver').click();
    await expect(x(v, 'objetivo-titulo')).toHaveText(OBJETIVO);
    await x(v, 'objetivo-volver').click();
    await expect(x(x(v, `objetivo-${OBJETIVO}`), 'objetivo-fichas-marca')).toHaveText('3 fichas');

    // 5. Pausar pide motivo; terminar avisa de las fichas abiertas y no las cierra.
    await x(v, 'plan-pestana-proyectos').click();
    await expect(x(x(v, `proyecto-${PROYECTO}`), 'proyecto-cuenta')).toHaveText('3 fichas · 1 completada · 2 abiertas');
    await x(v, `proyecto-${PROYECTO}`).click();
    await x(v, 'proyecto-pausar').click();
    await x(v, 'proyecto-confirmar').click();
    await expect(x(v, 'proyecto-fallas')).toHaveText('Escribe el motivo.');
    await x(v, 'proyecto-motivo').fill('El proveedor pidió un mes');
    await x(v, 'proyecto-confirmar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Proyecto en pausa.');
    await expect(x(v, 'proyecto-motivo-dicho')).toHaveText('El proveedor pidió un mes');
    await x(v, 'proyecto-reanudar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('El proyecto está activo otra vez.');
    await x(v, 'proyecto-terminar').click();
    await expect(x(v, 'proyecto-quedan')).toHaveText('Quedan 2 fichas abiertas. Terminar el proyecto no las cierra.');
    await x(v, 'proyecto-confirmar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Proyecto terminado.');
    await expect(x(v, 'proyecto-abierto')).toHaveAttribute('data-situacion', 'terminado');
    await expect(x(v, 'proyecto-editar')).toHaveCount(0);
    await expect(x(v, 'proyecto-historial')).toContainText(`Terminaste el proyecto «${PROYECTO}»`);
    await expect(x(v, 'proyecto-historial')).toContainText('Quedaron 2 fichas abiertas');
    await expect(x(v, 'proyecto-historial')).toContainText(`Pausaste el proyecto «${PROYECTO}»`);
    await expect(x(v, 'proyecto-historial')).toContainText('Motivo: «El proveedor pidió un mes»');
    await expect(x(v, 'proyecto-historial')).toContainText(`Se vinculó al proyecto «${PROYECTO}»`);
    expect((await consultar<DetalleFicha>(p, 'ficha', { fichaId: fichas[2]! })).ficha.estado).toBe('bandeja');

    // 6. Al cerrar y abrir AXIOM todo sigue: el proyecto terminado, con sus tres fichas, aparte de los abiertos.
    await p.cerrar({ conservarDatos: true });
    p = await reabrir(datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-04-06T09:00', AXIOM_SIN_BURBUJA: '1' });
    v = p.ventana;
    await x(v, 'nav-plan').click();
    await x(v, 'plan-pestana-proyectos').click();
    await expect(x(v, 'proyectos-vacio')).toHaveText('No hay proyectos abiertos.');
    await x(v, 'proyectos-ver-cerrados').click();
    const cerrado = x(x(v, 'proyectos-cerrados'), `proyecto-${PROYECTO}`);
    await expect(cerrado).toHaveAttribute('data-situacion', 'terminado');
    await expect(cerrado).toHaveAttribute('data-fichas', '3');
    await cerrado.click();
    await x(v, 'proyecto-reabrir').click();
    await expect(x(v, 'plan-dicho')).toHaveText('El proyecto está activo otra vez.');
    await expect(x(v, 'proyecto-editar')).toBeVisible();
  } finally { await p.cerrar(); }
});
