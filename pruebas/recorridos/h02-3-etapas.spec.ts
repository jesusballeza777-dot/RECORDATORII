import { expect, test } from '@playwright/test';
import type { Bandeja, Bitacora, ExpedienteDeProveedor } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar } from './ayuda';

// H02.3 · Etapas: situaciones, evidencia, «no aplica», pendientes sugeridos y condiciones por version (R15, apartado 9).
// Aceptacion: el contrato no avanza con etapas sin resolver (T28). Datos ficticios (18.3).

test('T28 en pantalla: el contrato no se logra con el crédito sin resolver; con «no aplica» y motivo, sí', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    const alta = await ordenar<{ proveedorId: string }>(p, 'guardarProveedor', { nombre: 'Suspensiones Ejemplo' });
    for (const etapa of ['acercamiento', 'lista_precios', 'descuento_volumen', 'descuento_pronto_pago']) {
      await ordenar(p, 'resolverEtapa', { proveedorId: alta.proveedorId, etapa, situacion: 'lograda', evidencia: `Evidencia de ${etapa}` });
    }
    await ordenar(p, 'resolverEtapa', { proveedorId: alta.proveedorId, etapa: 'credito', situacion: 'en_negociacion' });

    // El tablero lo ubica en Crédito, en negociación.
    await v.locator('[data-prueba="nav-proveedores"]').click();
    const tarjeta = v.locator('[data-prueba="tablero-columna"][data-etapa="credito"] [data-prueba="tablero-tarjeta"]');
    await expect(tarjeta).toHaveAttribute('data-situacion', 'en_negociacion');
    await tarjeta.click();

    // Abrir Contrato y querer marcarlo logrado: avisa antes de guardar y, al guardar, no pasa.
    const tira = v.locator('[data-prueba="tira-etapas"]');
    await tira.locator('[data-etapa="contrato"]').click();
    const panel = v.locator('[data-prueba="panel-etapa"]');
    await expect(panel).toHaveAttribute('data-etapa', 'contrato');
    await panel.locator('[data-prueba="etapa-a-lograda"]').click();
    await expect(panel.locator('[data-prueba="etapa-faltan"]')).toHaveText('Para firmar el contrato falta resolver: Crédito.');
    await panel.locator('[data-prueba="etapa-guardar"]').click();
    await expect(panel.locator('[data-prueba="etapa-fallas"]')).toContainText('Escribe la evidencia');
    await panel.locator('[data-prueba="etapa-evidencia-texto"]').fill('Contrato CT-2027-01');
    await panel.locator('[data-prueba="etapa-guardar"]').click();
    await expect(panel.locator('[data-prueba="etapa-fallas"]')).toHaveText('Falta resolver: Crédito.');
    await expect(panel.locator('[data-prueba="etapa-fallas"]')).not.toContainText('ETAPA_PENDIENTE');
    await expect(tira.locator('[data-etapa="contrato"]')).toHaveAttribute('data-situacion', 'sin_iniciar');

    // Crédito «no aplica»: sin motivo no pasa; con motivo, sí.
    await tira.locator('[data-etapa="credito"]').click();
    await expect(panel).toHaveAttribute('data-etapa', 'credito');
    await panel.locator('[data-prueba="etapa-a-no_aplica"]').click();
    await panel.locator('[data-prueba="etapa-guardar"]').click();
    await expect(panel.locator('[data-prueba="etapa-fallas"]')).toHaveText('Escribe el motivo.');
    await panel.locator('[data-prueba="etapa-motivo-texto"]').fill('Solo vende de contado');
    await panel.locator('[data-prueba="etapa-guardar"]').click();
    await expect(panel.locator('[data-prueba="etapa-guardada"]')).toHaveText('Etapa guardada: No aplica.');
    await expect(panel.locator('[data-prueba="etapa-motivo"]')).toHaveText('Motivo: «Solo vende de contado»');
    await expect(tira.locator('[data-etapa="credito"]')).toHaveAttribute('data-situacion', 'no_aplica');
    // Propone lo que sigue: los pendientes del contrato. Nada se creó solo.
    await expect(panel.locator('[data-prueba="sugeridos"]')).toHaveAttribute('data-etapa', 'contrato');
    expect((await consultar<Bandeja>(p, 'bandeja')).fichas).toHaveLength(0);

    // Ahora el contrato sí se firma.
    await tira.locator('[data-etapa="contrato"]').click();
    await panel.locator('[data-prueba="etapa-a-lograda"]').click();
    await expect(panel.locator('[data-prueba="etapa-faltan"]')).toHaveCount(0);
    await panel.locator('[data-prueba="etapa-evidencia-texto"]').fill('Contrato CT-2027-01');
    await panel.locator('[data-prueba="etapa-guardar"]').click();
    await expect(panel.locator('[data-prueba="etapa-guardada"]')).toHaveText('Etapa guardada: Lograda.');
    await expect(panel.locator('[data-prueba="etapa-evidencia"]')).toContainText('Evidencia: «Contrato CT-2027-01»');
    await expect(panel.locator('[data-prueba="sugeridos"]')).toHaveCount(0);                  // ya no falta nada
    await expect(tira.locator('[data-situacion="lograda"]')).toHaveCount(5);

    // Queda en el historial del proveedor con palabras, y el tablero lo lleva a Contrato.
    const historial = v.locator('[data-prueba="exp-historial"] li');
    await expect(historial.nth(0)).toContainText('Etapa · Contrato: Lograda · Suspensiones Ejemplo');
    await expect(historial.nth(0)).toContainText('Situación: Sin iniciar → Lograda');
    await expect(historial.nth(0)).toContainText('Evidencia: «Contrato CT-2027-01»');
    await expect(historial.nth(1)).toContainText('Etapa · Crédito: No aplica');
    await expect(historial.nth(1)).toContainText('Motivo: «Solo vende de contado»');
    await v.locator('[data-prueba="expediente-volver"]').click();
    await expect(v.locator('[data-prueba="tablero-columna"][data-etapa="contrato"] [data-prueba="tablero-tarjeta"]')).toHaveAttribute('data-situacion', 'lograda');
    await expect(v.locator('[data-prueba="tablero-columna"][data-etapa="credito"] [data-prueba="tablero-tarjeta"]')).toHaveCount(0);
  } finally { await p.cerrar(); }
});

test('H02.3 una etapa de principio a fin: pendientes sugeridos que no se repiten, lograda con su condición y renegociación', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    const alta = await ordenar<{ proveedorId: string }>(p, 'guardarProveedor', { nombre: 'Suspensiones Ejemplo' });
    await ordenar(p, 'guardarProveedor', { nombre: 'Frenos Prueba' });
    const expediente = () => consultar<ExpedienteDeProveedor>(p, 'proveedor', { proveedorId: alta.proveedorId });
    await v.locator('[data-prueba="nav-proveedores"]').click();

    // Arrastrar la tarjeta a Crédito abre el formulario de esa etapa; todavía no cambia nada.
    const tarjeta = v.locator('[data-prueba="tablero-tarjeta"][data-nombre="Suspensiones Ejemplo"]');
    const origen = (await tarjeta.boundingBox())!, destino = (await v.locator('[data-prueba="tablero-columna"][data-etapa="credito"]').boundingBox())!;
    await v.mouse.move(origen.x + origen.width / 2, origen.y + 20);
    await v.mouse.down();
    await v.mouse.move(destino.x + destino.width / 2, origen.y + 20, { steps: 10 });
    await v.mouse.up();
    const panel = v.locator('[data-prueba="panel-etapa"]');
    await expect(panel).toHaveAttribute('data-etapa', 'credito');
    await expect(panel.locator('[data-prueba="etapa-situacion"]')).toHaveText('Sin iniciar');
    // El acercamiento no ofrece «No aplica»; el crédito sí.
    await expect(panel.locator('[data-prueba="etapa-a-no_aplica"]')).toBeVisible();
    await v.locator('[data-prueba="tira-etapas"] [data-etapa="acercamiento"]').click();
    await expect(panel.locator('[data-prueba="etapa-a-no_aplica"]')).toHaveCount(0);
    await v.locator('[data-prueba="tira-etapas"] [data-etapa="credito"]').click();

    // Entra en negociación y se ofrecen sus cuatro pendientes (9.3). Se eligen dos; nada más se crea.
    await panel.locator('[data-prueba="etapa-a-en_negociacion"]').click();
    await panel.locator('[data-prueba="etapa-guardar"]').click();
    await expect(panel.locator('[data-prueba="etapa-situacion"]')).toHaveText('En negociación');
    const sugeridos = panel.locator('[data-prueba="sugerido"]');
    await expect(sugeridos).toHaveText(['+ Pedir requisitos', '+ Entregar documentos', '+ Dar seguimiento a la autorización', '+ Recibir carta con plazo y límite']);
    await sugeridos.nth(0).dblclick();                                                        // un doble clic no crea dos
    await expect(sugeridos.nth(0)).toHaveAttribute('data-creado', 'si');
    await expect(sugeridos.nth(0)).toBeDisabled();
    await sugeridos.nth(3).click();
    await expect(panel.locator('[data-prueba="sugerido"][data-creado="si"]')).toHaveCount(2);
    const bandeja = (await consultar<Bandeja>(p, 'bandeja')).fichas;
    expect(bandeja.map((f) => f.texto).sort()).toEqual(['Pedir requisitos — Suspensiones Ejemplo', 'Recibir carta con plazo y límite — Suspensiones Ejemplo']);
    await expect(v.locator('[data-prueba="exp-abiertas"] [data-prueba="exp-ficha"]')).toHaveCount(2);
    await expect(v.locator('[data-prueba="exp-abiertas"] [data-prueba="exp-ficha"]').first()).toContainText('Crédito');

    // Lograda: pide evidencia y guarda lo acordado como condición vigente, en un solo paso.
    await panel.locator('[data-prueba="etapa-a-lograda"]').click();
    await panel.locator('[data-prueba="etapa-evidencia-texto"]').fill('Carta del 4 de enero');
    await panel.locator('[data-prueba="etapa-plazo"]').fill('treinta');
    await panel.locator('[data-prueba="etapa-guardar"]').click();
    await expect(panel.locator('[data-prueba="etapa-fallas"]')).toContainText('Escribe los días con número');
    await panel.locator('[data-prueba="etapa-plazo"]').fill('30');
    await panel.locator('[data-prueba="etapa-limite"]').fill('150,000');
    await panel.locator('[data-prueba="etapa-guardar"]').click();
    await expect(panel.locator('[data-prueba="etapa-guardada"]')).toHaveText('Etapa guardada: Lograda.');
    await expect(v.locator('[data-prueba="condicion"][data-tipo="plazo_credito"]')).toContainText('30 días · Carta del 4 de enero');
    await expect(v.locator('[data-prueba="condicion"][data-tipo="limite_credito"]')).toContainText('$150,000 · Carta del 4 de enero');
    await expect(panel.locator('[data-prueba="sugeridos"]')).toHaveAttribute('data-etapa', 'lista_precios');   // propone la que sigue

    // Renegociar conserva la condición; al lograrla de nuevo nace la versión 2 (Mapa 6).
    await panel.locator('[data-prueba="etapa-a-en_negociacion"]').click();
    await expect(panel.locator('[data-prueba="etapa-a-en_negociacion"]')).toHaveText('Volver a negociar');
    await panel.locator('[data-prueba="etapa-guardar"]').click();
    await expect(panel.locator('[data-prueba="etapa-situacion"]')).toHaveText('En negociación');
    await expect(v.locator('[data-prueba="condicion"][data-tipo="plazo_credito"]')).toContainText('30 días');
    await panel.locator('[data-prueba="etapa-a-lograda"]').click();
    await panel.locator('[data-prueba="etapa-evidencia-texto"]').fill('Carta nueva');
    await panel.locator('[data-prueba="etapa-plazo"]').fill('45');
    await panel.locator('[data-prueba="etapa-guardar"]').click();
    await expect(v.locator('[data-prueba="condicion"][data-tipo="plazo_credito"]')).toContainText('45 días · Carta nueva');
    await expect(v.locator('[data-prueba="condicion"][data-tipo="plazo_credito"]')).toContainText('versión 2');
    const e = await expediente();
    expect(e.condiciones.filter((c) => c.tipo === 'plazo_credito').map((c) => [c.version, c.valor, c.vigente])).toEqual([[2, 45, true], [1, 30, false]]);
    expect(e.etapas.find((x) => x.clave === 'credito')).toMatchObject({ situacion: 'lograda', evidencia: 'Carta nueva' });

    // Detenida con motivo: el tablero lo dice en la tarjeta sin abrir nada.
    await v.locator('[data-prueba="tira-etapas"] [data-etapa="lista_precios"]').click();
    await panel.locator('[data-prueba="etapa-a-detenida"]').click();
    await panel.locator('[data-prueba="etapa-motivo-texto"]').fill('No mandan la lista');
    await panel.locator('[data-prueba="etapa-guardar"]').click();
    await expect(panel.locator('[data-prueba="etapa-guardada"]')).toHaveText('Etapa guardada: Detenida.');
    await panel.locator('[data-prueba="etapa-cerrar"]').click();
    await expect(panel).toHaveCount(0);
    await v.locator('[data-prueba="expediente-volver"]').click();
    await expect(v.locator('[data-prueba="tablero-columna"][data-etapa="lista_precios"] [data-prueba="tarjeta-situacion"]')).toHaveText('Detenida: No mandan la lista');
    await expect(v.locator('[data-prueba="tablero-columna"][data-etapa="acercamiento"] [data-prueba="tablero-tarjeta"] strong')).toHaveText(['Frenos Prueba']);

    // Todo quedó en la Bitácora: 5 cambios de etapa, 3 condiciones y 2 capturas ligadas.
    const b = await consultar<Bitacora>(p, 'bitacora', {});
    expect(b.eventos.filter((x) => x.tipo === 'etapa')).toHaveLength(5);
    expect(b.eventos.filter((x) => x.tipo === 'condicion')).toHaveLength(3);
    expect(b.eventos.filter((x) => x.tipo === 'capturada').map((x) => (x.despues as { proveedor?: string }).proveedor)).toEqual(['Suspensiones Ejemplo', 'Suspensiones Ejemplo']);
  } finally { await p.cerrar(); }
});
