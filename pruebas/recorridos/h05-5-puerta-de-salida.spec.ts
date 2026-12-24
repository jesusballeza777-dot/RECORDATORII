import { expect, test, type Locator, type Page } from '@playwright/test';
import type { DetalleFicha, ResultadoCapturar, ResultadoGuardarProveedor, ResultadoSolicitar } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, ponerReloj, type Programa } from './ayuda';

// H05.5 y puerta de salida de F05 (16.8): «T18 aprobada y diez cifras reproducidas a mano», vistas en el programa abierto.
// La semana y la cuenta de cada cifra están en docs/CASOS-F05.md, sección 10 («Una semana de Compras»). Datos ficticios (18.3).
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const INDICADORES = ['puntualidad', 'promesas', 'aceptacion', 'seguimiento', 'arrastre', 'sin_control'];
const ETAPAS = ['acercamiento', 'credito', 'lista_precios', 'descuento_volumen', 'descuento_pronto_pago', 'contrato'];
const cifra = (v: Page, clave: string) => x(x(v, `indicador-${clave}`), 'indicador-cifra');

/** La semana del 1 al 7 de marzo y el lunes 8, día por día, con órdenes de verdad (la misma de la prueba T140). */
async function unaSemanaDeCompras(p: Programa): Promise<{ c: string; e: string; ana: string }> {
  const capturar = async (texto: string) => (await ordenar<ResultadoCapturar>(p, 'capturar', { texto, origen: 'manual' })).fichaId;
  const version = async (f: string) => (await consultar<DetalleFicha>(p, 'ficha', { fichaId: f })).ficha.version;
  const clasificar = async (f: string, accion: string) => ordenar(p, 'moverEstado', { fichaId: f, version: await version(f), destino: 'lista', datos: { siguienteAccion: accion, planFecha: '2027-03-01' } });
  const limite = async (f: string, dia: string, motivo?: string) => ordenar(p, 'fijarLimite', { fichaId: f, version: await version(f), limite: { tipo: 'dia', dia }, ...(motivo ? { motivo } : {}) });
  const a = await capturar('Renovar la póliza de la camioneta 3'), b = await capturar('Enviar comprobante de domicilio'), c = await capturar('Pedir estado de cuenta a Llantas Muestra');
  const d = await capturar('Cotizar rines nuevos'), e = await capturar('Contar las cajas de balatas');
  await clasificar(a, 'Llamar a la aseguradora'); await clasificar(b, 'Escanear el recibo'); await clasificar(c, 'Escribir al contacto'); await clasificar(e, 'Ir al almacén');
  await limite(a, '2027-03-02'); await limite(b, '2027-03-03'); await limite(c, '2027-03-04'); await limite(d, '2027-03-05');
  await ordenar(p, 'programarRevision', { fichaId: c, motivo: 'manual', cuando: { dia: '2027-03-03', hora: '10:00' } });
  await ordenar(p, 'fijarPrioridades', { fecha: '2027-03-01', fichas: [e, a, b] });
  const proveedor = (await ordenar<ResultadoGuardarProveedor>(p, 'guardarProveedor', { nombre: 'Neumáticos Ejemplo' })).proveedorId;
  const etapa = (situacion: string, extra: object = {}) => ordenar(p, 'resolverEtapa', { proveedorId: proveedor, etapa: 'acercamiento', situacion, ...extra });
  const pedir = async (texto: string, nombre: string, promesa: object, revision: object) => {
    const f = await capturar(texto);
    const contactoId = (await ordenar<{ contactoId: string }>(p, 'guardarContacto', { proveedorId: proveedor, nombre, zona: 'America/Monterrey' })).contactoId;
    const r = await ordenar<ResultadoSolicitar>(p, 'solicitar', { fichaId: f, version: 1, personas: [{ contactoId, promesa: { cuando: promesa, de: 'mia' } }], queSePide: texto, revision });
    return { f, s: r.solicitudes[0]! };
  };
  const porRevisar = async (f: string) => (await consultar<DetalleFicha>(p, 'ficha', { fichaId: f })).solicitudes[0]!.entregas.find((z) => z.resultado === 'por_revisar')!.id;
  // Lunes 1
  await ponerReloj(p, '2027-03-01T08:30');
  const ana = await pedir('Carta de crédito', 'Ana', { dia: '2027-03-02', hora: '10:00' }, { dia: '2027-03-01', hora: '16:00' });
  const beto = await pedir('Lista de precios', 'Beto', { dia: '2027-03-03', hora: '10:00' }, { dia: '2027-03-03', hora: '10:05' });
  await ponerReloj(p, '2027-03-01T10:00');
  await etapa('en_negociacion');
  await ponerReloj(p, '2027-03-01T15:00');
  await ordenar(p, 'completar', { fichaId: e, version: await version(e), resultado: 'Son 4 cajas' });
  await ponerReloj(p, '2027-03-01T16:30');
  await ordenar(p, 'registrarGestion', { fichaId: ana.f, version: await version(ana.f), solicitudId: ana.s, medio: 'whatsapp', respuesta: 'acuse', resumen: 'Dice que mañana la manda', revision: { dia: '2027-03-02', hora: '10:05' } });
  // Martes 2
  await ponerReloj(p, '2027-03-02T09:00');
  await ordenar(p, 'registrarEntrega', { fichaId: ana.f, version: await version(ana.f), solicitudId: ana.s, descripcion: 'Carta firmada' });
  await ponerReloj(p, '2027-03-02T09:30');
  await ordenar(p, 'aceptarEntrega', { fichaId: ana.f, version: await version(ana.f), entregaId: await porRevisar(ana.f) });
  await ordenar(p, 'cancelar', { fichaId: d, version: await version(d), motivo: 'El taller ya no los necesita' });
  await ordenar(p, 'reabrir', { fichaId: e, version: await version(e), motivo: 'Faltó contar una caja', siguienteAccion: 'Contar de nuevo', planFecha: '2027-03-03' });
  await ponerReloj(p, '2027-03-02T17:00');
  await ordenar(p, 'completar', { fichaId: a, version: await version(a), resultado: 'Póliza pagada' });
  // Miércoles 3
  await ponerReloj(p, '2027-03-03T10:30');
  await limite(c, '2027-03-05', 'El proveedor pidió dos días más');
  await ponerReloj(p, '2027-03-03T12:00');
  await etapa('detenida', { motivo: 'No contestan' });
  // Jueves 4
  await ponerReloj(p, '2027-03-04T10:00');
  await ordenar(p, 'completar', { fichaId: b, version: await version(b), resultado: 'Enviado' });
  await ponerReloj(p, '2027-03-04T11:00');
  await ordenar(p, 'registrarEntrega', { fichaId: beto.f, version: await version(beto.f), solicitudId: beto.s, descripcion: 'Lista sin fletes' });
  await ponerReloj(p, '2027-03-04T12:00');
  await ordenar(p, 'devolver', { fichaId: beto.f, version: await version(beto.f), entregaId: await porRevisar(beto.f), motivo: 'Falta el flete', promesa: { cuando: { dia: '2027-03-05', hora: '10:00' }, de: 'mia' } });
  // Viernes 5
  await ponerReloj(p, '2027-03-05T09:00');
  await etapa('en_negociacion');
  // Lunes 8
  await ponerReloj(p, '2027-03-08T08:30');
  await ordenar(p, 'moverBloque', { tipo: 'trabajo', fichaId: c, fecha: '2027-03-08', inicio: '09:00', fin: '11:00' });
  await ordenar(p, 'moverBloque', { tipo: 'reunion', titulo: 'Junta de Compras', fecha: '2027-03-08', inicio: '12:00', fin: '12:30' });
  await ponerReloj(p, '2027-03-08T14:10');
  await ordenar(p, 'anotarTiempo', { dia: '2027-03-08', desde: '09:00', hasta: '10:30', categoria: 'trabajo', fichaId: c });
  await ordenar(p, 'anotarTiempo', { dia: '2027-03-08', desde: '10:00', hasta: '11:00', categoria: 'reunion' });
  await ordenar(p, 'anotarTiempo', { dia: '2027-03-08', desde: '13:00', hasta: '13:45', categoria: 'trabajo', fichaId: c });
  await ordenar(p, 'anotarTiempo', { dia: '2027-03-08', desde: '13:30', hasta: '14:00', categoria: 'imprevisto', fichaId: e });
  await ordenar(p, 'guardarConfiguracion', { clave: 'puntaje', valor: { activo: true } });
  await ordenar(p, 'valorarFicha', { fichaId: c, version: 0, valores: { impacto: 5, urgencia: 4, economico: 3, riesgo: 5, libera: 4, directivo: 5 } });
  await ordenar(p, 'valorarFicha', { fichaId: e, version: 0, valores: { impacto: 3, urgencia: 3, economico: 3, riesgo: 3, libera: 3, directivo: null } });
  return { c, e, ana: ana.f };
}

test('T142 (programa) puerta de salida de F05 · sin datos: en un programa recién instalado las diez cifras dicen «Sin datos», «Sin registro» o «Sin calificar»; nunca 0 ni error', async () => {
  const p = await abrirConReloj('2027-03-08T09:00');
  try {
    const v = p.ventana;
    // 1 a 6 · Los seis indicadores, por semana y por mes (T18).
    await x(v, 'nav-rendimiento').click();
    for (const clave of INDICADORES) await expect(cifra(v, clave)).toHaveText('Sin datos');
    await x(v, 'indicadores-por-mes').click();
    for (const clave of INDICADORES) await expect(cifra(v, clave)).toHaveText('Sin datos');
    await expect(x(v, 'indicadores')).not.toContainText('0%');
    await expect(x(v, 'indicadores')).not.toContainText('0.0%');
    // 7 · Avance de proveedores.
    await x(v, 'rendimiento-pestana-proveedores').click();
    for (const e of ETAPAS) await expect(x(x(v, `avance-etapa-${e}`), 'avance-cifra')).toHaveText('Sin datos');
    await expect(x(v, 'avance-de-proveedores')).not.toContainText('0%');
    // 8 y 9 · Tiempo real y diferencia contra lo planeado.
    await x(v, 'rendimiento-pestana-tiempo').click();
    await expect(x(v, 'tiempo-real').locator('.indicador-cifra')).toHaveText('Sin registro');
    await expect(x(v, 'tiempo-planeado').locator('.indicador-cifra')).toHaveText('Sin plan');
    await expect(x(v, 'tiempo-diferencia').locator('.indicador-cifra')).toHaveText('Sin comparación');
    await expect(x(v, 'tiempo')).not.toContainText('0 min');
    // 10 · Puntaje: apagado no aparece; encendido y sin valores, «Sin calificar».
    const f = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Pendiente de muestra', origen: 'manual' })).fichaId;
    await ordenar(p, 'moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: 'Empezar', planFecha: '2027-03-09' } });
    await x(v, 'nav-abiertas').click();
    await expect(x(v, 'ficha-1')).toBeVisible();
    await expect(x(v, 'puntos-1')).toHaveCount(0);
    await ordenar(p, 'guardarConfiguracion', { clave: 'puntaje', valor: { activo: true } });
    await expect(x(v, 'puntos-1')).toHaveText('Sin calificar');
    await x(v, 'ficha-1').click();
    await expect(x(v, 'puntaje-de-ficha')).toHaveAttribute('data-puntos', 'sin-calificar');
    await expect(x(v, 'puntaje-faltan')).toHaveText('Todavía no tiene ningún valor.');
    await expect(x(v, 'ficha-tiempo-real')).toHaveAttribute('data-min', 'sin-registro');
  } finally { await p.cerrar(); }
});

test('T143 (programa) puerta de salida de F05: las diez cifras de «Una semana de Compras» se leen en pantalla como la cuenta hecha a mano, y cada una abre lo que la forma', async () => {
  const p = await abrirConReloj('2027-03-01T08:00');
  try {
    const v = p.ventana;
    const s = await unaSemanaDeCompras(p);
    const antes = (await consultar<{ total: number }>(p, 'bitacora', {})).total;

    // --- 1 a 6 · Los seis indicadores de la semana del 1 al 7 de marzo ---
    await x(v, 'nav-rendimiento').click();
    await x(v, 'indicadores-anterior').click();
    await expect(x(v, 'indicadores')).toHaveAttribute('data-periodo', '2027-03-01');
    const esperado: [string, string, string, string, string[]][] = [
      ['puntualidad', '33.3%', '1 de 3 fichas con límite', 'a_tiempo', ['P-001']],
      ['promesas', '50.0%', '1 de 2 primeras promesas', 'cumplida', ['P-006']],
      ['aceptacion', '50.0%', '1 de 2 primeras entregas revisadas', 'aceptada', ['P-006']],
      ['seguimiento', '33.3%', '1 de 3 revisiones que tocaban', 'mismo_dia', ['P-006']],
      ['arrastre', '66.7%', '2 de 3 resultados fijados', 'siguio_abierto', ['P-001', 'P-002']],
      ['sin_control', '1', '1 de 4 fichas abiertas', 'sin_control', ['P-006']],
    ];
    for (const [clave, valor, de, grupo, fichas] of esperado) {
      await expect(cifra(v, clave), clave).toHaveText(valor);
      await expect(x(x(v, `indicador-${clave}`), 'indicador-de'), clave).toHaveText(de);
      // Cada cifra abre las fichas que la forman.
      await x(v, `grupo-${clave}-${grupo}`).click();
      const renglones = x(x(v, 'indicador-lista'), 'indicador-renglon');
      await expect(renglones, clave).toHaveCount(fichas.length);
      expect(await renglones.locator('strong').allInnerTexts(), clave).toEqual(fichas);
    }
    // De la lista se llega a la ficha, y de la ficha se vuelve a la misma cifra.
    await x(x(v, 'indicador-lista'), 'indicador-renglon').first().click();
    await expect(x(v, 'detalle-ficha')).toContainText('Carta de crédito');
    await x(v, 'volver').click();
    await expect(x(v, 'indicadores')).toHaveAttribute('data-periodo', '2027-03-01');

    // --- 7 · Proveedores: Acercamiento estuvo detenida 2 días (del miércoles 3 al viernes 5) ---
    await x(v, 'rendimiento-pestana-proveedores').click();
    const celda = x(v.locator('[data-prueba="avance-fila"][data-proveedor="Neumáticos Ejemplo"]'), 'avance-celda-acercamiento');
    await expect(celda).toHaveAttribute('data-detenida', '2');
    await expect(celda).toHaveAttribute('data-dias', '3');
    await expect(celda).toHaveText('En negociaciónhace 3 díasDetenida 2 días en total');
    await expect(x(v, 'avance-proveedor')).toHaveText(['Neumáticos EjemploAlta: hace 7 días']);
    await celda.click();
    await expect(x(v, 'expediente-nombre')).toContainText('Neumáticos Ejemplo');
    await x(v, 'expediente-volver').click();

    // --- 8 y 9 · Tiempo del lunes 8: 225 de suma simple, 180 reales; 150 planeados → 30 min más ---
    await x(v, 'rendimiento-pestana-tiempo').click();
    await expect(x(v, 'tiempo')).toHaveAttribute('data-dia', '2027-03-08');
    await expect(x(v, 'tiempo-real')).toHaveAttribute('data-min', '180');
    await expect(x(v, 'tiempo-real').locator('.indicador-cifra')).toHaveText('3 h');
    await expect(x(v, 'tiempo-traslape')).toContainText('la suma simple daría 3 h 45 min, el tiempo real es 3 h');
    await expect(x(v, 'tiempo-planeado')).toHaveAttribute('data-min', '150');
    await expect(x(v, 'tiempo-diferencia')).toHaveAttribute('data-min', '30');
    await expect(x(v, 'tiempo-diferencia').locator('.indicador-cifra')).toHaveText('30 min más');
    expect(await x(v, 'comparacion-renglon').evaluateAll((f) => f.map((e) => [e.querySelector('th')?.textContent, e.getAttribute('data-planeado'), e.getAttribute('data-real'), e.getAttribute('data-diferencia')]))).toEqual([
      ['P-003 · Pedir estado de cuenta a Llantas Muestra', '120', '135', '15'],
      ['P-005 · Contar las cajas de balatas', 'sin-plan', '30', 'sin-comparacion'],
      ['Reunión sin pendiente', '30', '60', '30'],
    ]);
    // La cifra abre su ficha: ahí están su tiempo (135 min) y su puntaje.
    await x(v, 'comparacion-ficha').first().click();
    await expect(x(v, 'detalle-ficha')).toContainText('Pedir estado de cuenta a Llantas Muestra');
    await expect(x(v, 'ficha-tiempo-real')).toHaveAttribute('data-min', '135');

    // --- 10 · Puntaje de P-003: 30 + 16 + 9 + 15 + 8 + 10 = 88 ---
    await expect(x(v, 'puntaje-de-ficha')).toHaveAttribute('data-puntos', '88');
    await x(v, 'puntaje-abrir').click();
    for (const [k, cuenta] of [['impacto', '30 × 5 ÷ 5 = 30'], ['urgencia', '20 × 4 ÷ 5 = 16'], ['economico', '15 × 3 ÷ 5 = 9'], ['riesgo', '15 × 5 ÷ 5 = 15'], ['libera', '10 × 4 ÷ 5 = 8'], ['directivo', '10 × 5 ÷ 5 = 10']] as const) {
      await expect(x(v, `puntaje-aporte-${k}`)).toContainText(cuenta);
    }
    await x(v, 'puntaje-cancelar').click();
    // En Pendientes: P-003 dice 88 y va primero por puntaje; P-005 (le falta un valor) sigue por fecha con los demás.
    await x(v, 'nav-abiertas').click();
    await expect(x(v, 'puntos-3')).toHaveAttribute('data-puntos', '88');
    await expect(x(v, 'puntos-5')).toHaveAttribute('data-puntos', 'sin-calificar');
    const enLista = () => v.locator('[data-prueba="fichas-abiertas"] .renglon strong').allInnerTexts();
    const porFecha = await enLista();
    await x(v, 'orden-puntaje').click();
    await expect.poll(enLista).toEqual(['P-003', ...porFecha.filter((n) => n !== 'P-003')]);
    await x(v, 'ficha-3').click();
    await expect(x(v, 'puntaje-de-ficha')).toHaveAttribute('data-puntos', '88');

    // Mirar las diez cifras no escribió nada en el historial.
    expect((await consultar<{ total: number }>(p, 'bitacora', {})).total).toBe(antes);
    expect(s.c).not.toBe(s.e);
  } finally { await p.cerrar(); }
});
