import { expect, test, type Page } from '@playwright/test';
import type { Bitacora, CierreDelDia, DetalleFicha, Hoy, ResultadoCapturar } from '../../src/compartido/tipos';
import { abrirConReloj, avanzarReloj, consultar, ordenar, reabrir, type Programa } from './ayuda';

// H03.7 · Cierre del día (flujo 7, pantalla 11.9, regla R09). Datos ficticios (18.3). Jueves 7 de enero de 2027.
const JUEVES = '2027-01-07', VIERNES = '2027-01-08';
async function ficha(p: Programa, texto: string, planFecha: string | null): Promise<string> {
  const f = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto, origen: 'manual' })).fichaId;
  if (planFecha) await ordenar(p, 'moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: 'Avanzar', planFecha } });
  return f;
}
const x = (pagina: Page, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const deLaBase = async (p: Programa, fichaId: string) => (await consultar<DetalleFicha>(p, 'ficha', { fichaId })).ficha;

test('CD10 (programa) cerrar el día: una decisión por ficha, salir a la mitad conserva el avance, se aplica todo o nada y queda la foto; nada cambia de fecha sin decisión', async () => {
  let p = await abrirConReloj('2027-01-07T17:50');
  try {
    let v = p.ventana;
    const p1 = await ficha(p, 'Requisitos de crédito de Suspensiones Ejemplo', JUEVES);
    const p2 = await ficha(p, 'Comparar cotizaciones de Llantas Muestra', JUEVES);
    const p3 = await ficha(p, 'Condiciones de crédito de Frenos Prueba', JUEVES);
    const p4 = await ficha(p, 'Carta de crédito de Motor Ficticio', '2027-01-05');
    const p5 = await ficha(p, 'Folleto viejo de Baterías Demo', JUEVES);
    const p6 = await ficha(p, 'Nota de la junta: revisar garantías', null);
    const carlos = (await ordenar<{ contactoId: string }>(p, 'guardarContacto', { proveedorId: null, nombre: 'Carlos', zona: 'America/Monterrey' })).contactoId;
    await ordenar(p, 'fijarPrioridades', { fecha: JUEVES, fichas: [p1, p2, p3] });
    await ordenar(p, 'completar', { fichaId: p1, version: 2, resultado: 'Entregados' });

    // En Hoy: la hora del cierre al final de «Después» y el botón con lo que falta por decidir.
    await expect(x(v, 'despues-cierre')).toHaveText('18:00Cierre del día');
    await expect(x(v, 'cerrar-dia-cuenta')).toHaveText('5 pendientes por decidir');
    await x(v, 'cerrar-dia').click();
    await expect(x(v, 'cierre-titulo')).toHaveText('Cerrar jueves 7 de enero de 2027 · 0 de 5 decididas');
    await expect(x(v, 'cierre-hechas')).toHaveText('Hoy completaste 1 pendiente.');
    await expect(x(v, 'cierre-terminar')).toBeDisabled();
    await expect(x(v, 'cierre-estado')).toHaveText('Faltan 5 decisiones.');
    // Orden: los resultados de hoy que siguen abiertos, lo planeado para hoy, lo atrasado y lo sin clasificar.
    await expect(x(v, 'cierre-lista').locator('.cierre-fila strong')).toHaveText(['P-002', 'P-003', 'P-005', 'P-004', 'P-006']);
    await expect(x(v, 'cierre-contexto-2')).toHaveText('Resultado de hoy · Lista');
    await expect(x(v, 'cierre-contexto-4')).toHaveText('De días anteriores · plan: mar 5 ene · Lista');
    await expect(x(v, 'cierre-contexto-6')).toHaveText('En Bandeja, sin clasificar');
    await expect(x(v, 'cierre-reprogramar-6')).toHaveCount(0);                       // lo de la Bandeja primero se clasifica

    // Completar: una decisión de un toque. Todavía no cambia la ficha.
    await x(v, 'cierre-completar-2').click();
    await expect(x(v, 'cierre-dicho-2')).toHaveText('Completada');
    await expect(x(v, 'cierre-avance')).toHaveText('1 de 5 decididas');
    expect((await deLaBase(p, p2)).estado).toBe('lista');

    // Reprogramar: pide un día posterior al que se cierra.
    await x(v, 'cierre-reprogramar-3').click();
    await expect(x(v, 'cierre-fecha')).toHaveValue(VIERNES);
    await x(v, 'cierre-fecha').fill(JUEVES);
    await x(v, 'cierre-guardar').click();
    await expect(x(v, 'cierre-fallas-3')).toHaveText('Elige un día posterior al que estás cerrando.');
    await x(v, 'cierre-fecha').fill(VIERNES);
    await x(v, 'cierre-guardar').click();
    await expect(x(v, 'cierre-dicho-3')).toHaveText('Reprogramada: vie 8 ene');

    // Delegar: a quién, qué se le pide y cuándo se vuelve a preguntar.
    await x(v, 'cierre-delegar-4').click();
    await x(v, 'cierre-que').fill('Enviar la carta de crédito');
    await x(v, 'cierre-guardar').click();
    await expect(x(v, 'cierre-fallas-4')).toHaveText('Elige a quién se lo pides.');
    await x(v, 'cierre-persona').selectOption(carlos);
    await x(v, 'cierre-guardar').click();
    await expect(x(v, 'cierre-dicho-4')).toHaveText('Delegada a Carlos');
    await expect(x(v, 'cierre-avance')).toHaveText('3 de 5 decididas');

    // Salir a la mitad: se cierra el programa. Al volver, lo decidido sigue ahí y las fichas siguen igual.
    const datos = p.datos;
    await p.cerrar({ conservarDatos: true });
    p = await reabrir(datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-01-07T17:55', AXIOM_SIN_BURBUJA: '1' });
    v = p.ventana;
    await expect(x(v, 'cerrar-dia-cuenta')).toHaveText('Llevas 3 de 5 decisiones del cierre.');
    expect([(await deLaBase(p, p2)).estado, (await deLaBase(p, p3)).planFecha, (await deLaBase(p, p4)).estado]).toEqual(['lista', JUEVES, 'lista']);
    await x(v, 'cerrar-dia').click();
    await expect(x(v, 'cierre-avance')).toHaveText('3 de 5 decididas');
    await expect(x(v, 'cierre-dicho-3')).toHaveText('Reprogramada: vie 8 ene');

    // Cancelar pide el motivo. «Dejar visible lo que falta» decide lo demás de un toque.
    await x(v, 'cierre-cancelar-5').click();
    await x(v, 'cierre-guardar').click();
    await expect(x(v, 'cierre-fallas-5')).toHaveText('Escribe el motivo.');
    await x(v, 'cierre-motivo').fill('Ya no hace falta');
    await x(v, 'cierre-guardar').click();
    await expect(x(v, 'cierre-dicho-5')).toHaveText('Cancelada');
    await expect(x(v, 'cierre-dejar-todo')).toHaveText('Dejar visible lo que falta (1)');
    await x(v, 'cierre-dejar-todo').click();
    await expect(x(v, 'cierre-dicho-6')).toHaveText('Queda visible');
    await expect(x(v, 'cierre-avance')).toHaveText('5 de 5 decididas');
    await expect(x(v, 'cierre-estado')).toHaveText('Todo tiene decisión. Al terminar se aplican todas juntas.');
    await expect(x(v, 'cierre-terminar')).toBeEnabled();

    // Todo o nada: P-002 se ligó al 360 y no puede completarse sin folio. El cierre dice cuál ficha lo impide y no aplica ninguna.
    await ordenar(p, 'ligar360', { fichaId: p2, version: (await deLaBase(p, p2)).version, tipo: 'autorizar_compra' });
    await expect(x(v, 'cierre-dicho-2')).toHaveText('Completada');
    await x(v, 'cierre-terminar').click();
    await expect(x(v, 'cierre-fallas')).toContainText('P-002: Anota el folio o la referencia del 360.');
    await expect(x(v, 'cierre-fallas')).toContainText('No se aplicó ninguna decisión. Corrige esa y vuelve a terminar.');
    await expect(x(v, 'cierre-fallas-2')).toHaveText('Anota el folio o la referencia del 360.Anota cuándo se hizo en el 360.');
    expect([(await deLaBase(p, p3)).planFecha, (await deLaBase(p, p4)).estado, (await deLaBase(p, p5)).estado]).toEqual([JUEVES, 'lista', 'lista']);
    expect((await consultar<CierreDelDia>(p, 'cierre')).cerrado).toBeNull();

    // Se cambia esa decisión y ahora sí se termina.
    await x(v, 'cierre-cambiar-2').click();
    await expect(x(v, 'cierre-terminar')).toBeDisabled();
    await x(v, 'cierre-dejar-2').click();
    await x(v, 'cierre-terminar').click();

    // El resumen: hecho, movido, delegado, cancelado y lo que queda abierto.
    await expect(x(v, 'cierre-titulo')).toHaveText('Día cerrado · jueves 7 de enero de 2027');
    await expect(x(v, 'cierre-resumen-resultados')).toHaveText('Resultados del día: 1 de 3 logrados.');
    await expect(x(v, 'cierre-resumen-hecho')).toContainText('Hecho · 1');
    await expect(x(v, 'cierre-resumen-hecho')).toContainText('P-001 Requisitos de crédito de Suspensiones Ejemplo');
    await expect(x(v, 'cierre-resumen-movido')).toContainText('P-003 Condiciones de crédito de Frenos Prueba · pasa a vie 8 ene');
    await expect(x(v, 'cierre-resumen-delegado')).toContainText('P-004 Carta de crédito de Motor Ficticio · Carlos');
    await expect(x(v, 'cierre-resumen-cancelado')).toContainText('P-005 Folleto viejo de Baterías Demo');
    await expect(x(v, 'cierre-resumen-abierto')).toContainText('Queda abierto · 2');

    // En la base: cada decisión se aplicó y lo que se dejó visible no cambió de fecha (R09).
    const [f2, f3, f4, f5, f6] = await Promise.all([p2, p3, p4, p5, p6].map((id) => deLaBase(p, id)));
    expect([f2!.estado, f2!.planFecha]).toEqual(['lista', JUEVES]);
    expect([f3!.estado, f3!.planFecha]).toEqual(['lista', VIERNES]);
    expect(f4!.estado).toBe('en_espera');
    expect(f5!.estado).toBe('cancelada');
    expect(f6!.estado).toBe('bandeja');
    const cierres = (await consultar<Bitacora>(p, 'bitacora', { grupo: 'cambios' })).eventos.filter((e) => e.tipo === 'cierre');
    expect(cierres).toHaveLength(1);
    expect(cierres[0]!.despues).toMatchObject({ fecha: JUEVES, hecho: 1, movido: 1, delegado: 1, cancelado: 1, abierto: 2 });

    // De vuelta en Hoy: el día ya está cerrado y su resumen se puede volver a ver; no se cierra dos veces.
    await x(v, 'cierre-volver').click();
    await expect(x(v, 'dia-cerrado')).toContainText('Día cerrado hoy 17:5');
    await expect(x(v, 'cerrar-dia')).toHaveCount(0);
    await x(v, 'ver-cierre').click();
    await expect(x(v, 'cierre-resumen')).toBeVisible();

    // En la Bitácora queda dicho con palabras.
    await x(v, 'nav-bitacora').click();
    await expect(v.locator('main')).toContainText('Hecho 1 · Movido 1 · Delegado 1 · Cancelado 1 · Queda abierto 2');

    // Al día siguiente lo que quedó abierto sigue a la vista con su fecha de siempre, y el viernes tiene su propio cierre.
    await avanzarReloj(p, 15 * 60 + 10);                                              // viernes 8 de enero, 09:05
    const hoy = await consultar<Hoy>(p, 'hoy');
    expect(hoy.hoy).toBe(VIERNES);
    expect(hoy.anteriores.map((f) => [f.numero, f.planFecha])).toEqual([[4, '2027-01-05'], [2, JUEVES]]);   // la delegada espera a Carlos; la que se dejó visible conserva su día
    expect(hoy.planeadas.map((f) => f.numero)).toEqual([3]);
    const viernes = await consultar<CierreDelDia>(p, 'cierre');
    expect([viernes.fecha, viernes.cerrado, viernes.fichas.map((f) => f.numero)]).toEqual([VIERNES, null, [3, 2, 6]]);
  } finally { await p.cerrar(); }
});

test('CD11 (programa) un día sin nada abierto se cierra de un toque; la burbuja recuerda el cierre 15 minutos antes de terminar la jornada', async () => {
  const p = await abrirConReloj('2027-01-07T17:40', [], undefined, { AXIOM_SIN_BURBUJA: '0' });
  try {
    const v = p.ventana;
    let burbuja: Page | undefined;
    await expect.poll(() => { burbuja = p.app.windows().find((w) => w.url().endsWith('#burbuja')); return burbuja !== undefined; }).toBe(true);
    await burbuja!.waitForLoadState('domcontentloaded');
    const b = burbuja!;
    await ficha(p, 'Revisar lista de precios de Frenos Prueba', JUEVES);
    await expect(x(b, 'burbuja-hoy')).toBeVisible();
    await expect(x(b, 'burbuja-cierre')).toHaveCount(0);
    await avanzarReloj(p, 6);                                                        // 17:46
    await expect(x(b, 'burbuja-cierre')).toHaveText('Cerrar día · 1');
    await x(b, 'burbuja-cierre').click();
    await expect(x(v, 'cierre-titulo')).toHaveText('Cerrar jueves 7 de enero de 2027 · 0 de 1 decididas');
    // Se completa desde la ficha en vez de decidir: el cierre queda sin nada por decidir y se termina de un toque.
    const f = (await consultar<CierreDelDia>(p, 'cierre')).fichas[0]!;
    await ordenar(p, 'completar', { fichaId: f.fichaId, version: f.version, resultado: 'Revisada' });
    await expect(x(v, 'cierre-vacio')).toHaveText('No quedó nada abierto. Puedes terminar el cierre.');
    await expect(x(b, 'burbuja-cierre')).toHaveText('Cerrar día');
    await x(v, 'cierre-terminar').click();
    await expect(x(v, 'cierre-resumen-hecho')).toContainText('Hecho · 1');
    await expect(x(v, 'cierre-resumen-abierto')).toContainText('Queda abierto · 0');
    // Con el día cerrado la burbuja deja de recordarlo.
    await expect(x(b, 'burbuja-cierre')).toHaveCount(0);
    await expect(x(b, 'burbuja-hoy')).toBeVisible();
  } finally { await p.cerrar(); }
});

test('CD14 (programa) un cierre que quedó a medias se retoma al día siguiente desde la misma pantalla; no deja mandar nada a un día que ya pasó', async () => {
  let p = await abrirConReloj('2027-01-07T17:50');
  try {
    let v = p.ventana;
    const p1 = await ficha(p, 'Requisitos de crédito de Suspensiones Ejemplo', JUEVES);
    const p2 = await ficha(p, 'Comparar cotizaciones de Llantas Muestra', JUEVES);
    await ficha(p, 'Condiciones de crédito de Frenos Prueba', JUEVES);
    await x(v, 'cerrar-dia').click();
    await expect(x(v, 'cierre-a-medias')).toHaveCount(0);
    // Jueves: dos de tres decisiones y se cierra AXIOM sin terminar.
    await x(v, 'cierre-reprogramar-1').click();
    await expect(x(v, 'cierre-fecha')).toHaveValue(VIERNES);
    await x(v, 'cierre-guardar').click();
    await expect(x(v, 'cierre-dicho-1')).toHaveText('Reprogramada: vie 8 ene');
    await x(v, 'cierre-dejar-2').click();
    await expect(x(v, 'cierre-avance')).toHaveText('2 de 3 decididas');
    await p.cerrar({ conservarDatos: true });

    // Lunes 11: el viernes ya pasó. El cierre de hoy avisa del jueves a medias y lleva a terminarlo.
    p = await reabrir(p.datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-01-11T09:00', AXIOM_SIN_BURBUJA: '1' });
    v = p.ventana;
    await x(v, 'cerrar-dia').click();
    await expect(x(v, 'cierre-titulo')).toContainText('Cerrar lunes 11 de enero de 2027');
    await expect(x(v, 'cierre-a-medias')).toContainText('El cierre del jueves 7 de enero de 2027 quedó a medias: 2 decisiones guardadas.');
    await expect(x(v, 'cierre-otro-dia')).toHaveCount(0);
    await x(v, 'cierre-retomar').click();
    await expect(x(v, 'cierre-titulo')).toContainText('Cerrar jueves 7 de enero de 2027');
    await expect(x(v, 'cierre-otro-dia')).toContainText('Estás cerrando un día anterior: jueves 7 de enero de 2027.');
    await expect(x(v, 'cierre-a-medias')).toHaveCount(0);
    // «Reprogramada al viernes 8» ya no aplica (ese día pasó): se vuelve a pedir. «Queda visible» sigue guardada.
    await expect(x(v, 'cierre-avance')).toHaveText('1 de 3 decididas');
    await expect(x(v, 'cierre-dicho-2')).toHaveText('Queda visible');
    await expect(x(v, 'cierre-dicho-1')).toHaveCount(0);
    await expect(x(v, 'cierre-contexto-1')).toContainText('Planeado para ese día');
    // Al reprogramar se propone hoy, no «el día siguiente al jueves».
    await x(v, 'cierre-reprogramar-1').click();
    await expect(x(v, 'cierre-fecha')).toHaveValue('2027-01-11');
    await x(v, 'cierre-fecha').fill(VIERNES);
    await x(v, 'cierre-guardar').click();
    await expect(x(v, 'cierre-fallas-1')).toContainText('Ese día ya pasó. Elige hoy o un día posterior.');
    await x(v, 'cierre-fecha').fill('2027-01-12');
    await x(v, 'cierre-guardar').click();
    await expect(x(v, 'cierre-dicho-1')).toHaveText('Reprogramada: mar 12 ene');
    await x(v, 'cierre-dejar-3').click();
    await x(v, 'cierre-terminar').click();
    await expect(x(v, 'cierre-titulo')).toHaveText('Día cerrado · jueves 7 de enero de 2027');
    await expect(x(v, 'cierre-resumen-movido')).toHaveAttribute('data-cuenta', '1');
    expect((await deLaBase(p, p1)).planFecha).toBe('2027-01-12');
    expect((await deLaBase(p, p2)).planFecha).toBe(JUEVES);                          // «dejar visible» no le cambia la fecha (R09)
    // De regreso al cierre de hoy: ya no hay nada a medias.
    await x(v, 'cierre-ir-a-hoy').click();
    await expect(x(v, 'cierre-titulo')).toContainText('Cerrar lunes 11 de enero de 2027');
    await expect(x(v, 'cierre-a-medias')).toHaveCount(0);
    expect((await consultar<CierreDelDia>(p, 'cierre', { fecha: JUEVES })).cerrado).not.toBeNull();
  } finally { await p.cerrar(); }
});
