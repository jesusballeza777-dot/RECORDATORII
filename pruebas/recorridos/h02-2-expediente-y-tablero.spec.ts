import { expect, test } from '@playwright/test';
import type { Bitacora, DetalleFicha, ExpedienteDeProveedor, ResultadoCapturar } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, ponerReloj } from './ayuda';

// H02.2 · Expediente y tablero (11.6 y 11.7). Aceptacion: se ubica donde va cada proveedor sin abrirlo.
// Datos ficticios (18.3). Lunes 4 de enero de 2027, 08:00 de Monterrey.

const NOMBRES = ['Baterías Demo', 'Frenos Prueba', 'Llantas Muestra', 'Motor Ficticio', 'Servicios Modelo', 'Suspensiones Ejemplo'];

test('H02.2 el tablero ubica a cada proveedor por etapa, con su señal, sus filtros y sin cambiar nada al arrastrar', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    const ids: Record<string, string> = {};
    for (const nombre of NOMBRES) ids[nombre] = (await ordenar<{ proveedorId: string }>(p, 'guardarProveedor', { nombre })).proveedorId;
    await ordenar(p, 'guardarProveedor', { proveedorId: ids['Llantas Muestra'], version: 1, nombre: 'Llantas Muestra', tipo: 'llantas' });
    await ordenar(p, 'guardarProveedor', { proveedorId: ids['Motor Ficticio'], version: 1, nombre: 'Motor Ficticio', tipo: 'refacciones_motor', activo: false });
    const taller = (await ordenar<{ tallerId: string }>(p, 'guardarTaller', { nombre: 'Taller Norte', estadoMx: 'Nuevo León' })).tallerId;
    await ordenar(p, 'vincularTaller', { proveedorId: ids['Suspensiones Ejemplo'], tallerId: taller });
    // Un pendiente ligado con recordatorio para mañana, y otro con limite que vencera.
    const carta = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Pedir carta con plazo y límite', origen: 'manual', recordar: { dia: '2027-01-05', hora: '09:00' } });
    await ordenar(p, 'editarFicha', { fichaId: carta.fichaId, version: 1, campos: { proveedorId: ids['Suspensiones Ejemplo'], etapaClave: 'acercamiento' } });
    const lista = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Pedir lista vigente', origen: 'manual' });
    await ordenar(p, 'editarFicha', { fichaId: lista.fichaId, version: 1, campos: { proveedorId: ids['Frenos Prueba'] } });
    await ordenar(p, 'fijarLimite', { fichaId: lista.fichaId, version: 2, limite: { tipo: 'dia', dia: '2027-01-05' } });

    await v.locator('[data-prueba="nav-proveedores"]').click();
    // Abre en el tablero: seis columnas en su orden; todos empiezan en Acercamiento. Los inactivos no estorban.
    await expect(v.locator('[data-prueba="tablero"]')).toBeVisible();
    await expect(v.locator('[data-prueba="tablero-columna"]')).toHaveCount(6);
    await expect(v.locator('[data-prueba="tablero-columna"] h2')).toHaveText(['1Acercamiento5', '2Crédito0', '3Lista0', '4Volumen0', '5Pronto pago0', '6Contrato0']);
    const primera = v.locator('[data-prueba="tablero-columna"][data-etapa="acercamiento"]');
    await expect(primera.locator('[data-prueba="tablero-tarjeta"] strong')).toHaveText(NOMBRES.filter((n) => n !== 'Motor Ficticio'));
    const suspensiones = primera.locator('[data-prueba="tablero-tarjeta"][data-nombre="Suspensiones Ejemplo"]');
    await expect(suspensiones.locator('[data-prueba="tarjeta-situacion"]')).toHaveText('Sin iniciar');
    await expect(suspensiones.locator('[data-prueba="tarjeta-senal"]')).toHaveText('Revisar mañana 09:00');
    await expect(suspensiones.locator('[data-prueba="tarjeta-abiertas"]')).toHaveText('1 pendiente');
    await expect(primera.locator('[data-prueba="tablero-tarjeta"][data-nombre="Baterías Demo"] [data-prueba="tarjeta-senal"]')).toHaveCount(0);

    // Filtros: por lo que vende, por taller, por estado y por nombre.
    await v.locator('[data-prueba="tablero-tipo"]').selectOption('llantas');
    await expect(v.locator('[data-prueba="tablero-tarjeta"] strong')).toHaveText(['Llantas Muestra']);
    await v.locator('[data-prueba="tablero-tipo"]').selectOption('');
    await v.locator('[data-prueba="tablero-taller"]').selectOption(taller);
    await expect(v.locator('[data-prueba="tablero-tarjeta"] strong')).toHaveText(['Suspensiones Ejemplo']);
    await v.locator('[data-prueba="tablero-taller"]').selectOption('');
    await v.locator('[data-prueba="tablero-estado"]').selectOption('inactivos');
    await expect(v.locator('[data-prueba="tablero-tarjeta"] strong')).toHaveText(['Motor Ficticio']);
    await v.locator('[data-prueba="tablero-estado"]').selectOption('todos');
    await expect(v.locator('[data-prueba="tablero-tarjeta"]')).toHaveCount(6);
    await v.locator('[data-prueba="prov-buscar"]').fill('BATERIAS');
    await expect(v.locator('[data-prueba="tablero-tarjeta"] strong')).toHaveText(['Baterías Demo']);
    await v.locator('[data-prueba="prov-buscar"]').fill('zzz');
    await expect(v.locator('[data-prueba="tablero-nada"]')).toBeVisible();
    await v.locator('[data-prueba="prov-buscar"]').fill('');
    await v.locator('[data-prueba="tablero-estado"]').selectOption('activos');

    // Al dia siguiente por la tarde el limite ya vencio: la tarjeta lo dice sin abrir nada.
    await ponerReloj(p, '2027-01-06T09:00');
    await expect(primera.locator('[data-prueba="tablero-tarjeta"][data-nombre="Frenos Prueba"] [data-prueba="tarjeta-senal"]')).toHaveText('Límite vencido');

    // Arrastrar a otra columna NO cambia la etapa: abre el formulario que pide evidencia (11.6).
    const antes = (await consultar<Bitacora>(p, 'bitacora', {})).total;
    // Con el raton de verdad: se toma la tarjeta y se suelta en la columna Credito, a la misma altura (sin desplazar la pantalla a medio camino).
    await suspensiones.scrollIntoViewIfNeeded();
    const origen = (await suspensiones.boundingBox())!, destino = (await v.locator('[data-prueba="tablero-columna"][data-etapa="credito"]').boundingBox())!;
    const y = origen.y + 20;
    expect(destino.y + destino.height).toBeGreaterThan(y);            // las columnas miden lo mismo: se puede soltar a cualquier altura
    await v.mouse.move(origen.x + origen.width / 2, y);
    await v.mouse.down();
    await v.mouse.move(destino.x + destino.width / 2, y, { steps: 10 });
    await expect(v.locator('[data-prueba="tablero-columna"][data-etapa="credito"]')).toHaveClass(/tablero-sobre/);
    await v.mouse.up();
    await expect(v.locator('[data-prueba="expediente-nombre"]')).toHaveText('Suspensiones Ejemplo');
    await expect(v.locator('[data-prueba="panel-etapa"]')).toHaveAttribute('data-etapa', 'credito');
    await expect(v.locator('[data-prueba="etapa-guardar"]')).toBeDisabled();                  // nada cambia hasta elegir y guardar
    await expect(v.locator('[data-prueba="tira-etapas"] [data-etapa="credito"]')).toHaveClass(/etapa-resaltada/);
    await expect(v.locator('[data-prueba="tira-etapas"] [data-etapa="credito"]')).toHaveAttribute('data-situacion', 'sin_iniciar');
    expect((await consultar<Bitacora>(p, 'bitacora', {})).total).toBe(antes);

    // Volver regresa al tablero; un clic en la tarjeta abre el expediente; la lista sigue disponible y se recuerda.
    await v.locator('[data-prueba="expediente-volver"]').click();
    await expect(v.locator('[data-prueba="tablero"]')).toBeVisible();
    await primera.locator('[data-prueba="tablero-tarjeta"][data-nombre="Baterías Demo"]').click();
    await expect(v.locator('[data-prueba="expediente-nombre"]')).toHaveText('Baterías Demo');
    await expect(v.locator('[data-prueba="panel-etapa"]')).toHaveCount(0);
    await v.locator('[data-prueba="expediente-volver"]').click();
    await v.locator('[data-prueba="vista-lista"]').click();
    await expect(v.locator('[data-prueba="proveedor"]')).toHaveCount(6);
    await v.locator('[data-prueba="proveedor"][data-nombre="Frenos Prueba"]').click();
    await v.locator('[data-prueba="expediente-volver"]').click();
    await expect(v.locator('[data-prueba="proveedores-lista"]')).toBeVisible();
    await expect(v.locator('[data-prueba="tablero"]')).toHaveCount(0);
  } finally { await p.cerrar(); }
});

test('H02.2 expediente: pendientes ligados desde la ficha, condiciones por version, retroalimentacion e historial', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    const alta = await ordenar<{ proveedorId: string }>(p, 'guardarProveedor', { nombre: 'Suspensiones Ejemplo', tipo: 'suspension', abasto: 'origen' });
    await ordenar(p, 'guardarTaller', { nombre: 'Taller Norte', estadoMx: 'Nuevo León' });
    const f = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Condiciones de crédito con Suspensiones Ejemplo', origen: 'manual' });
    const expediente = () => consultar<ExpedienteDeProveedor>(p, 'proveedor', { proveedorId: alta.proveedorId });

    // Desde la ficha: elegir proveedor, etapa y taller.
    await v.locator('[data-prueba="nav-bandeja"]').click();
    await v.locator('[data-prueba="bandeja-abrir"]').first().click();
    const vinculo = v.locator('[data-prueba="vinculo"]');
    await expect(vinculo.locator('[data-prueba="vinculo-etapa"]')).toBeDisabled();          // sin proveedor no hay etapa
    await expect(vinculo.locator('[data-prueba="vinculo-guardar"]')).toBeDisabled();
    await vinculo.locator('[data-prueba="vinculo-proveedor"]').selectOption({ label: 'Suspensiones Ejemplo' });
    await vinculo.locator('[data-prueba="vinculo-etapa"]').selectOption('credito');
    await vinculo.locator('[data-prueba="vinculo-taller"]').selectOption({ label: 'Taller Norte' });
    await vinculo.locator('[data-prueba="vinculo-guardar"]').click();
    await expect(vinculo.locator('[data-prueba="vinculo-guardado"]')).toBeVisible();
    const primero = v.locator('[data-prueba="historial"] li').first();
    await expect(primero).toContainText('Proveedor: vacío → «Suspensiones Ejemplo»');
    await expect(primero).toContainText('Etapa: vacío → Crédito');
    await expect(primero).toContainText('Taller: vacío → «Taller Norte»');
    await expect(primero).not.toContainText(alta.proveedorId);
    expect((await consultar<DetalleFicha>(p, 'ficha', { fichaId: f.fichaId })).ficha).toMatchObject({ proveedorId: alta.proveedorId, etapaClave: 'credito' });

    // De la ficha a su expediente (11.7): encabezado, pendientes abiertos y condiciones «sin acordar».
    await vinculo.locator('[data-prueba="vinculo-abrir"]').click();
    await expect(v.locator('[data-prueba="expediente-nombre"]')).toHaveText('Suspensiones Ejemplo');
    await expect(v.locator('[data-prueba="expediente-resumen"]')).toHaveText('Suspensión · Origen · folio 360 pendiente');
    await expect(v.locator('[data-prueba="exp-abiertas"] [data-prueba="exp-ficha"]')).toHaveText(['P-001Condiciones de crédito con Suspensiones EjemploCréditoEn Bandeja']);
    await expect(v.locator('[data-prueba="condicion"]')).toHaveCount(5);
    await expect(v.locator('[data-prueba="condicion"][data-vigente="no"]')).toHaveCount(5);
    await expect(v.locator('[data-prueba="condicion"][data-tipo="plazo_credito"]')).toContainText('Sin acordar');

    // Registrar condiciones: la cantidad se valida y se guarda con su unidad.
    await v.locator('[data-prueba="condicion-registrar"]').click();
    await v.locator('[data-prueba="cond-guardar"]').click();
    await expect(v.locator('[data-prueba="cond-fallas"]')).toContainText('Falta la cantidad.');
    await v.locator('[data-prueba="cond-valor"]').fill('treinta');
    await v.locator('[data-prueba="cond-guardar"]').click();
    await expect(v.locator('[data-prueba="cond-fallas"]')).toContainText('Escribe los días con número');
    await v.locator('[data-prueba="cond-valor"]').fill('30');
    await v.locator('[data-prueba="cond-guardar"]').click();
    await expect(v.locator('[data-prueba="condicion"][data-tipo="plazo_credito"]')).toContainText('30 días');
    await expect(v.locator('[data-prueba="forma-condicion"]')).toHaveCount(0);

    await v.locator('[data-prueba="condicion-registrar"]').click();
    await v.locator('[data-prueba="cond-tipo"]').selectOption('limite_credito');
    await v.locator('[data-prueba="cond-valor"]').fill('150,000.50');
    await v.locator('[data-prueba="cond-detalle"]').fill('Carta del 4 de enero');
    await v.locator('[data-prueba="cond-guardar"]').click();
    await expect(v.locator('[data-prueba="condicion"][data-tipo="limite_credito"]')).toContainText('$150,000.50 · Carta del 4 de enero');
    expect((await expediente()).condiciones.find((c) => c.tipo === 'limite_credito')).toMatchObject({ valor: 15_000_050, unidad: 'centavos' });

    await v.locator('[data-prueba="condicion-registrar"]').click();
    await v.locator('[data-prueba="cond-tipo"]').selectOption('lista_precios');
    await expect(v.locator('[data-prueba="cond-valor"]')).toHaveCount(0);                   // la lista no lleva cantidad
    await v.locator('[data-prueba="cond-guardar"]').click();
    await expect(v.locator('[data-prueba="cond-fallas"]')).toContainText('Falta el detalle o la referencia.');
    await v.locator('[data-prueba="cond-detalle"]').fill('Lista enero 2027');
    await v.locator('[data-prueba="cond-guardar"]').click();
    await v.locator('[data-prueba="condicion-registrar"]').click();
    await v.locator('[data-prueba="cond-tipo"]').selectOption('descuento_pronto_pago');
    await v.locator('[data-prueba="cond-valor"]').fill('2.5');
    await v.locator('[data-prueba="cond-detalle"]').fill('Pagando a 10 días');
    await v.locator('[data-prueba="cond-guardar"]').click();
    await expect(v.locator('[data-prueba="condicion"][data-tipo="descuento_pronto_pago"]')).toContainText('2.5 % · Pagando a 10 días');
    await expect(v.locator('[data-prueba="condicion"][data-vigente="si"]')).toHaveCount(4);

    // Un mes despues cambia el plazo: es una version nueva y la anterior se conserva con su vigencia.
    await ponerReloj(p, '2027-02-01T09:00');
    await v.locator('[data-prueba="condicion-registrar"]').click();
    await expect(v.locator('[data-prueba="cond-desde"]')).toHaveValue('2027-02-01');
    await v.locator('[data-prueba="cond-valor"]').fill('45');
    await v.locator('[data-prueba="cond-guardar"]').click();
    const plazo = v.locator('[data-prueba="condicion"][data-tipo="plazo_credito"]');
    await expect(plazo).toContainText('45 días');
    await expect(plazo).toContainText('versión 2');
    await v.locator('[data-prueba="condiciones-otras"] summary').click();
    await expect(v.locator('[data-prueba="condicion-otra"]')).toHaveText(['Plazo de crédito · versión 130 díasdel lun 4 ene al dom 31 ene']);

    // Retroalimentacion: nota fechada por tema.
    await v.locator('[data-prueba="retro-agregar"]').click();
    await expect(v.locator('[data-prueba="retro-fallas"]')).toContainText('Escribe qué pasó.');
    await v.locator('[data-prueba="retro-tema"]').selectOption('servicio');
    await v.locator('[data-prueba="retro-texto"]').fill('Contestan el mismo día');
    await v.locator('[data-prueba="retro-texto"]').press('Enter');
    await expect(v.locator('[data-prueba="retro-nota"]')).toHaveCount(1);
    await expect(v.locator('[data-prueba="retro-nota"]')).toContainText('ServicioContestan el mismo día');
    await expect(v.locator('[data-prueba="retro-texto"]')).toHaveValue('');

    // Historial del proveedor: todo lo suyo, lo mas reciente arriba, con palabras y sin codigos.
    const historial = v.locator('[data-prueba="exp-historial"] li');
    await expect(historial).toHaveCount(8);
    await expect(historial.nth(0)).toContainText('Retroalimentación · Servicio · Suspensiones Ejemplo');
    await expect(historial.nth(0)).toContainText('«Contestan el mismo día»');
    await expect(historial.nth(1)).toContainText('Condición nueva · Plazo de crédito (versión 2)');
    await expect(historial.nth(1)).toContainText('Cantidad: 30 días → 45 días');
    await expect(historial.nth(1)).toContainText('La anterior termina: ayer');
    await expect(historial.nth(4)).toContainText('Cantidad: $150,000.50');
    await expect(historial.nth(6)).toContainText('Editada · P-001Proveedor: vacío → «Suspensiones Ejemplo»Etapa: vacío → CréditoTaller: vacío → «Taller Norte»');
    await expect(historial.nth(7)).toContainText('Proveedor nuevo · Suspensiones Ejemplo');
    await expect(v.locator('[data-prueba="exp-historial"]')).not.toContainText(/plazo_credito|puntos_base|centavos|proveedor_id/);
    // Y lo mismo en la Bitacora, filtrando por Proveedores.
    const b = await consultar<Bitacora>(p, 'bitacora', { grupo: 'proveedores' });
    expect(b.eventos.filter((e) => e.tipo === 'condicion')).toHaveLength(5);
    expect(b.eventos.filter((e) => e.tipo === 'retro')).toHaveLength(1);

    // Del historial a la ficha y de regreso al expediente. Al cerrarse, la ficha pasa a «Cerrados».
    await historial.nth(6).locator('[data-prueba="exp-historial-ficha"]').click();
    await expect(v.locator('[data-prueba="detalle-ficha"]')).toBeVisible();
    await v.locator('[data-prueba="volver"]').click();
    await expect(v.locator('[data-prueba="expediente-nombre"]')).toHaveText('Suspensiones Ejemplo');
    const d = await consultar<DetalleFicha>(p, 'ficha', { fichaId: f.fichaId });
    await ordenar(p, 'cancelar', { fichaId: f.fichaId, version: d.ficha.version, motivo: 'Ya no se necesita' });
    await expect(v.locator('[data-prueba="exp-fichas-vacio"]')).toBeVisible();
    await expect(v.locator('[data-prueba="exp-cerradas"] summary')).toHaveText('Cerrados (1)');
  } finally { await p.cerrar(); }
});
