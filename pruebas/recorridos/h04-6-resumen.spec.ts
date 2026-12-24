import { expect, test, type Locator, type Page } from '@playwright/test';
import type { DetalleFicha, ResultadoCapturar, ResumenSemanal } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, reabrir } from './ayuda';

// H04.6 · Resumen semanal editable (16.7): «Cada renglón abre su ficha. Editarlo no cambia los datos». Datos ficticios.
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const renglones = (pagina: Page, seccion: string) => x(x(pagina, `resumen-seccion-${seccion}`), 'resumen-renglon');
const SEMANA = 'Semana del lun 5 abr al dom 11 abr';
const LOGRO = 'Comprar 8 llantas para el camión 12 · Resultado: Llegaron las 8 llantas';

test('T95 (programa) el resumen de la semana: se arma solo, cada renglón abre su ficha, editarlo guarda otra versión y no cambia ningún dato', async () => {
  let p = await abrirConReloj('2027-04-05T09:00');                    // lunes
  const datos = p.datos;
  try {
    // Una semana de trabajo ficticia, hecha el lunes.
    const capturar = async (texto: string) => (await ordenar<ResultadoCapturar>(p, 'capturar', { texto, origen: 'manual' })).fichaId;
    const lograda = await capturar('Comprar 8 llantas para el camión 12');                 // P-001
    await ordenar(p, 'completar', { fichaId: lograda, version: 1, resultado: 'Llegaron las 8 llantas' });
    const vencida = await capturar('Pedir estado de cuenta a Llantas Muestra');            // P-002
    await ordenar(p, 'fijarLimite', { fichaId: vencida, version: 1, limite: { tipo: 'dia', dia: '2027-04-06' } });
    const detenida = await capturar('Pagar la factura 123 (ficticia)');                    // P-003
    await ordenar(p, 'bloquear', { fichaId: detenida, version: 1, causa: 'Falta la firma de autorización', responsable: 'Dirección (ficticio)', revision: { dia: '2027-04-09', hora: '10:00' } });
    const noProcedio = await capturar('Cotizar rines nuevos');                             // P-004
    await ordenar(p, 'cancelar', { fichaId: noProcedio, version: 1, motivo: 'El taller ya no los necesita' });
    await ordenar(p, 'registrarDecision', { problema: 'El proveedor solo vende de contado', decision: 'Comprar con otro que da 30 días', razon: 'Libera efectivo', evaluarEl: '2027-04-09' });   // P-005
    await capturar('Revisar garantía de baterías');                                        // P-006

    // Jueves por la tarde: AXIOM se abre de nuevo.
    await p.cerrar({ conservarDatos: true });
    p = await reabrir(datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-04-08T16:00', AXIOM_SIN_BURBUJA: '1' });
    let v = p.ventana;

    // 1. Plan › Resumen semanal: la semana de hoy, todavía sin resumen. No se puede ir a una semana que no empieza.
    await x(v, 'nav-plan').click();
    await x(v, 'plan-pestana-resumen').click();
    await expect(x(v, 'plan-titulo')).toHaveText('Plan · Resumen semanal');
    await expect(x(v, 'resumen-de-la-semana')).toHaveText(SEMANA);
    await expect(x(v, 'resumen-vacio')).toContainText('Esta semana todavía no tiene resumen.');
    await expect(x(v, 'resumen-siguiente')).toBeDisabled();
    await x(v, 'resumen-anterior').click();
    await expect(x(v, 'resumen-de-la-semana')).toHaveText('Semana del lun 29 mar al dom 4 abr');
    await expect(x(v, 'resumen-siguiente')).toBeEnabled();
    await x(v, 'resumen-esta-semana').click();
    await expect(x(v, 'resumen-de-la-semana')).toHaveText(SEMANA);

    // 2. «Armar el resumen»: AXIOM lee los datos en este momento y lo reparte en sus cuatro partes.
    await x(v, 'resumen-armar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Resumen armado.');
    await expect(x(v, 'resumen-version')).toHaveText('Versión 1');
    await expect(x(v, 'resumen-origen')).toHaveText('Armada por AXIOM');
    await expect(x(v, 'resumen-corte')).toHaveText('Datos leídos: hoy 16:00');
    for (const [cifra, n] of [['completadas', '1'], ['vencidas', '1'], ['bloqueadas', '1'], ['porDecidir', '1'], ['canceladas', '1']] as const) {
      await expect(x(v, `resumen-cifra-${cifra}`).locator('.cifra-valor')).toHaveText(n);
    }
    await expect(renglones(v, 'logros')).toHaveText([`P-001${LOGRO}→`]);
    await expect(renglones(v, 'desvios')).toHaveText([
      'P-002Pedir estado de cuenta a Llantas Muestra · Sigue abierta y venció el mar 6 abr→',
      'P-004Cotizar rines nuevos · No procedió: El taller ya no los necesita→',
    ]);
    await expect(renglones(v, 'bloqueos')).toHaveText(['P-003Pagar la factura 123 (ficticia) · Lo impide: Falta la firma de autorización · Depende de Dirección (ficticio)→']);
    await expect(renglones(v, 'decisiones')).toContainText(['Evaluar la decisión D-001: «Comprar con otro que da 30 días» · Toca el vie 9 abr']);
    await expect(x(v, 'resumen-no-cambia')).toHaveText('Editar este resumen no cambia tus fichas: solo cambia lo que dice el resumen.');

    // 3. «Cada renglón abre su ficha», y al volver se regresa al mismo resumen.
    await x(renglones(v, 'logros').first(), 'resumen-abrir-ficha').click();
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toContainText('P-001');
    await expect(x(v, 'estado-ficha')).toHaveText('Completada');
    await x(v, 'volver').click();
    await expect(x(v, 'resumen-de-la-semana')).toHaveText(SEMANA);
    await x(renglones(v, 'bloqueos').first(), 'resumen-abrir-ficha').click();
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toContainText('P-003');
    await x(v, 'volver').click();
    // El renglón de una decisión abre la ficha que la recuerda y, además, lleva a la decisión.
    await x(renglones(v, 'decisiones').first(), 'resumen-abrir-ficha').click();
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toContainText('P-005');
    await x(v, 'volver').click();
    await x(renglones(v, 'decisiones').first(), 'resumen-abrir-decision').click();
    await expect(x(v, 'decision-titulo')).toHaveText('D-001 · Comprar con otro que da 30 días');
    await x(v, 'nav-plan').click();
    await x(v, 'plan-pestana-resumen').click();

    // 4. Editar: corregir un logro, quitar lo que no procedió y agregar un renglón a mano. Lo que falta se dice y no se guarda.
    // Las dos fichas tal como están (sin la hora de la consulta, que avanza sola).
    const foto = async (): Promise<string> => JSON.stringify((await Promise.all([lograda, noProcedio].map((fichaId) => consultar<DetalleFicha>(p, 'ficha', { fichaId })))).map((d) => ({ ...d, ahora: null })));
    const antes = await foto();
    await x(v, 'resumen-editar').click();
    const forma = x(v, 'resumen-forma');
    await expect(forma).toContainText('Editar este resumen no cambia tus fichas');
    await x(x(forma, 'resumen-editar-logros'), 'resumen-entrada').fill('Llegaron las 8 llantas del camión 12 y ya están montadas');
    await x(x(forma, 'resumen-editar-desvios'), 'resumen-quitar').nth(1).click();
    await expect(x(x(forma, 'resumen-editar-desvios'), 'resumen-fila')).toHaveCount(1);
    await x(forma, 'resumen-agregar-decisiones').click();
    await x(forma, 'resumen-guardar').click();
    await expect(x(forma, 'resumen-fallas')).toHaveText('Hay un renglón sin texto. Escríbelo o quítalo.');
    const nuevo = x(x(forma, 'resumen-editar-decisiones'), 'resumen-fila').last();
    await x(nuevo, 'resumen-entrada').fill('Definir quién firma los pagos en vacaciones');
    await x(nuevo, 'resumen-ficha-entrada').fill('999');
    await x(forma, 'resumen-guardar').click();
    await expect(x(forma, 'resumen-fallas')).toHaveText('El número de ficha de un renglón no existe.');
    await x(nuevo, 'resumen-ficha-entrada').fill('6');
    // El renglón nuevo sube un lugar: queda antes que la decisión.
    await x(nuevo, 'resumen-subir').click();
    await x(forma, 'resumen-nota-entrada').fill('Semana corta por inventario.');
    await x(forma, 'resumen-guardar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Cambios guardados como versión 2.');
    await expect(x(v, 'resumen-version')).toHaveText('Versión 2');
    await expect(x(v, 'resumen-origen')).toHaveText('Editada a mano');
    await expect(x(v, 'resumen-corte')).toHaveText('Datos leídos: hoy 16:00');            // los datos no se volvieron a leer
    await expect(x(v, 'resumen-nota')).toContainText('Semana corta por inventario.');
    await expect(renglones(v, 'logros')).toHaveText(['P-001Llegaron las 8 llantas del camión 12 y ya están montadas→']);
    await expect(renglones(v, 'desvios')).toHaveCount(1);
    await expect(renglones(v, 'decisiones').first()).toHaveText('P-006Definir quién firma los pagos en vacaciones' + 'a mano' + '→');
    await expect(renglones(v, 'decisiones').first()).toHaveAttribute('data-de', 'mano');
    await x(renglones(v, 'decisiones').first(), 'resumen-abrir-ficha').click();
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toContainText('P-006');
    await x(v, 'volver').click();
    // «Editarlo no cambia los datos»: las fichas (con su historial) dicen exactamente lo mismo que antes.
    expect(await foto()).toBe(antes);
    expect((await consultar<DetalleFicha>(p, 'ficha', { fichaId: lograda })).ficha).toMatchObject({ estado: 'completada', resultadoReal: 'Llegaron las 8 llantas' });
    expect((await consultar<DetalleFicha>(p, 'ficha', { fichaId: noProcedio })).ficha.estado).toBe('cancelada');

    // 5. La versión 1 se conserva tal como quedó, y no se puede editar.
    await x(v, 'resumen-ver-version-1').click();
    await expect(x(v, 'resumen-version')).toHaveText('Versión 1');
    await expect(x(v, 'resumen-version-vieja')).toContainText('Estás viendo una versión anterior.');
    await expect(x(v, 'resumen-editar')).toHaveCount(0);
    await expect(renglones(v, 'logros')).toHaveText([`P-001${LOGRO}→`]);
    await expect(renglones(v, 'desvios')).toHaveCount(2);
    await x(v, 'resumen-ver-la-nueva').click();
    await expect(x(v, 'resumen-version')).toHaveText('Versión 2');

    // 6. Como texto, para copiarlo. AXIOM no lo envía a nadie.
    await x(v, 'resumen-ver-texto').click();
    const texto = await x(v, 'resumen-texto').inputValue();
    expect(texto.split('\n').slice(0, 2)).toEqual(['Resumen de la semana del lun 5 abr al dom 11 abr', 'Datos leídos: jueves 8 de abril de 2027, 16:00']);
    expect(texto).toContain('Semana corta por inventario.');
    expect(texto).toContain('LOGROS\n- Llegaron las 8 llantas del camión 12 y ya están montadas (P-001)');
    expect(texto).toContain('DECISIONES QUE SE NECESITAN\n- Definir quién firma los pagos en vacaciones (P-006)');
    await expect(x(v, 'resumen-copiado')).toHaveText('Texto listo para copiar. AXIOM no lo envía a nadie.');
    await x(v, 'resumen-ver-texto').click();

    // 7. Cambian los datos (se paga lo detenido) y el resumen guardado sigue diciendo lo mismo, hasta que se vuelve a leer.
    await ordenar(p, 'moverEstado', { fichaId: detenida, version: 2, destino: 'lista', datos: { siguienteAccion: 'Pagar', planFecha: '2027-04-08' } });
    await ordenar(p, 'completar', { fichaId: detenida, version: 3, resultado: 'Pagada' });
    await expect(renglones(v, 'bloqueos')).toHaveCount(1);
    await expect(x(v, 'resumen-cifra-bloqueadas').locator('.cifra-valor')).toHaveText('1');
    await x(v, 'resumen-releer').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Resumen armado de nuevo: versión 3.');
    await expect(x(v, 'resumen-origen')).toHaveText('Armada por AXIOM');
    await expect(renglones(v, 'bloqueos')).toHaveCount(0);
    await expect(x(x(v, 'resumen-seccion-bloqueos'), 'resumen-renglon')).toHaveCount(0);
    await expect(x(v, 'resumen-seccion-bloqueos')).toContainText('Nada que anotar.');
    // Lo del programa se armó de nuevo (el logro corregido volvió a su texto, y hay otro); lo escrito a mano y la nota se conservan.
    await expect(renglones(v, 'logros')).toHaveText([`P-001${LOGRO}→`, 'P-003Pagar la factura 123 (ficticia) · Resultado: Pagada→']);
    await expect(renglones(v, 'desvios')).toHaveCount(2);
    await expect(renglones(v, 'decisiones').last()).toHaveText('P-006Definir quién firma los pagos en vacaciones' + 'a mano' + '→');
    await expect(x(v, 'resumen-nota')).toContainText('Semana corta por inventario.');
    await expect(x(v, 'resumen-versiones').locator('button')).toHaveText(['Versión 3 · la más nueva', 'Versión 2', 'Versión 1']);

    // 8. Todo quedó en la Bitácora, y sigue ahí al cerrar y abrir AXIOM.
    await x(v, 'nav-bitacora').click();
    const deHoy = x(v, 'bitacora-eventos').first();                                   // la Bitácora va por días: lo de hoy, arriba
    await expect(deHoy).toContainText('Armaste el resumen de la semana del lun 5 abr al dom 11 abr (versión 3)');
    await expect(deHoy).toContainText('Editaste el resumen de la semana del lun 5 abr al dom 11 abr (versión 2)');
    await expect(deHoy).toContainText('Logros: 1 · Desvíos: 2 · Bloqueos: 1 · Decisiones que se necesitan: 1');
    await expect(deHoy).toContainText('Desvíos: 2 → 1');
    await p.cerrar({ conservarDatos: true });
    p = await reabrir(datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-04-12T09:00', AXIOM_SIN_BURBUJA: '1' });   // el lunes siguiente
    v = p.ventana;
    await x(v, 'nav-plan').click();
    await x(v, 'plan-pestana-resumen').click();
    await expect(x(v, 'resumen-de-la-semana')).toHaveText('Semana del lun 12 abr al dom 18 abr');
    await expect(x(v, 'resumen-vacio')).toContainText('Esta semana todavía no tiene resumen.');
    // La semana pasada está en «Semanas con resumen», con sus tres versiones intactas.
    await x(v, 'resumen-ir-a-2027-04-05').click();
    await expect(x(v, 'resumen-de-la-semana')).toHaveText(SEMANA);
    await expect(x(v, 'resumen-version')).toHaveText('Versión 3');
    await expect(x(v, 'resumen-corte')).toHaveText('Datos leídos: jue 8 abr, 16:00');
    const guardado = await consultar<ResumenSemanal>(p, 'resumenSemanal', { semana: '2027-04-05' });
    expect(guardado.versiones.map((y) => [y.version, y.origen])).toEqual([[3, 'generado'], [2, 'editado'], [1, 'generado']]);
    expect(guardado.esActual).toBe(false);
  } finally { await p.cerrar(); }
});
