import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { Bitacora, DetalleFicha, ListaDeFichas, ResultadoCapturar, ResultadoGuardarProveedor, ResultadoGuardarTaller } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, ponerReloj, reabrir, type Programa } from './ayuda';

// H03.9 · Filtros y vistas guardadas (16.5): proveedor, tipo, taller, estado, etapa, persona y fecha; el filtro activo siempre se ve.
// Datos ficticios (18.3).
const x = (v: Page, nombre: string) => v.locator(`[data-prueba="${nombre}"]`);
const version = async (p: Programa, fichaId: string) => (await consultar<DetalleFicha>(p, 'ficha', { fichaId })).ficha.version;

/** Cuatro pendientes con distinto proveedor, taller, etapa, persona, fecha y tarea del 360; una en Bandeja y una completada. Queda en martes 5 de enero. */
async function sembrar(p: Programa): Promise<void> {
  const prov = async (nombre: string, tipo: string) => (await ordenar<ResultadoGuardarProveedor>(p, 'guardarProveedor', { nombre, tipo })).proveedorId;
  const frenos = await prov('Frenos Prueba', 'suspension'), llantas = await prov('Llantas Muestra', 'llantas');
  await prov('Motor Ficticio', 'refacciones_motor');
  const norte = (await ordenar<ResultadoGuardarTaller>(p, 'guardarTaller', { nombre: 'Norte', estadoMx: 'Nuevo León' })).tallerId;
  const caribe = (await ordenar<ResultadoGuardarTaller>(p, 'guardarTaller', { nombre: 'Caribe', estadoMx: 'Quintana Roo' })).tallerId;
  const carlos = (await ordenar<{ contactoId: string }>(p, 'guardarContacto', { proveedorId: frenos, nombre: 'Carlos', zona: 'America/Monterrey' })).contactoId;
  const laura = (await ordenar<{ contactoId: string }>(p, 'guardarContacto', { proveedorId: llantas, nombre: 'Laura', zona: 'America/Cancun' })).contactoId;
  const enLista = async (texto: string, planFecha: string, campos: object | null = null): Promise<string> => {
    const f = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto, origen: 'manual' })).fichaId;
    await ordenar(p, 'moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: 'Dar el siguiente paso', planFecha } });
    if (campos) await ordenar(p, 'editarFicha', { fichaId: f, version: 2, campos });
    return f;
  };
  await enLista('Cotizar balatas', '2027-01-06', { proveedorId: frenos, etapaClave: 'credito', tallerId: norte });                       // 1
  await enLista('Lista de precios de llantas', '2027-01-04', { proveedorId: llantas, etapaClave: 'lista_precios', tallerId: caribe });   // 2
  const f3 = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Pedir cotización de amortiguadores', origen: 'whatsapp' })).fichaId;
  await ordenar(p, 'solicitar', {
    fichaId: f3, version: 1, queSePide: 'Cotización', revision: { dia: '2027-01-06', hora: '10:00' },
    personas: [{ contactoId: carlos, promesa: { cuando: { dia: '2027-01-07', hora: '17:00' }, de: 'mia' } }, { contactoId: laura }],
  });
  await ordenar(p, 'editarFicha', { fichaId: f3, version: await version(p, f3), campos: { proveedorId: frenos, etapaClave: 'credito' } });   // 3
  const f4 = await enLista('Alta en el 360 · Motor Ficticio', '2027-01-04');                                                              // 4
  await ordenar(p, 'ligar360', { fichaId: f4, version: 2, tipo: 'alta_proveedor' });
  await ordenar(p, 'capturar', { texto: 'Sin clasificar', origen: 'manual' });                                                           // 5: Bandeja
  const f6 = await enLista('Confirmar descuento', '2027-01-04', { proveedorId: llantas });                                               // 6
  await ordenar(p, 'completar', { fichaId: f6, version: await version(p, f6), resultado: 'Confirmado' });
  await ponerReloj(p, '2027-01-05T09:00');
}
/** Los números de ficha que la lista muestra, en orden. */
const enPantalla = (v: Page, grupo: 'abiertas' | 'cerradas' = 'abiertas') => async (): Promise<number[]> =>
  (await v.locator(`[data-prueba="fichas-${grupo}"] [data-prueba^="ficha-"]`).evaluateAll((els) => els.map((e) => Number((e.getAttribute('data-prueba') ?? '').slice(6))))).sort((a, b) => a - b);
const versiones = async (p: Programa): Promise<string> => JSON.stringify([
  ...(await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'abiertas' })).fichas, ...(await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'cerradas' })).fichas,
].map((f) => [f.numero, f.version, f.estado]).sort());

test('FV13 (programa) Pendientes se filtra por los siete criterios, el filtro activo siempre se ve y sigue puesto al abrir una ficha y volver; se guarda como vista', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    await sembrar(p);
    const antes = await versiones(p);
    await x(v, 'nav-abiertas').click();
    await expect.poll(enPantalla(v)).toEqual([1, 2, 3, 4]);
    await expect(x(v, 'filtro-activo')).toHaveCount(0);
    await expect(x(v, 'filtro-todas')).toHaveAttribute('aria-pressed', 'true');
    // Solo se ofrece lo que aparece en la lista: Motor Ficticio no tiene pendientes.
    await expect(x(v, 'filtro-proveedorId').locator('option')).toHaveText(['Todos', 'Frenos Prueba', 'Llantas Muestra']);
    await expect(x(v, 'filtro-tipo').locator('option')).toHaveText(['Todo', 'Llantas', 'Suspensión']);
    await expect(x(v, 'filtro-estado').locator('option')).toHaveText(['Todos', 'Lista', 'En espera']);
    await expect(x(v, 'filtro-personaId').locator('option')).toHaveText(['Todas', 'Carlos', 'Laura']);
    await expect(x(v, 'filtro-fecha').locator('option')).toHaveText(['Cualquiera', 'Hoy', 'Atrasadas', 'Próximos 7 días', 'Sin fecha']);

    // Uno por uno: cada criterio deja solo lo suyo y se dice arriba qué se está viendo.
    const solo = async (campo: string, opcion: string, dicho: string, numeros: number[]): Promise<void> => {
      await x(v, `filtro-${campo}`).selectOption({ label: opcion });
      await expect(x(v, 'filtro-activo')).toContainText(dicho);
      await expect(x(v, 'filtro-cuenta')).toHaveText(`${numeros.length} de 4`);
      await expect.poll(enPantalla(v)).toEqual(numeros);
      await x(v, `quitar-${campo}`).click();
      await expect(x(v, 'filtro-activo')).toHaveCount(0);
      await expect.poll(enPantalla(v)).toEqual([1, 2, 3, 4]);
    };
    await solo('proveedorId', 'Llantas Muestra', 'Proveedor: Llantas Muestra', [2]);
    await solo('tipo', 'Suspensión', 'Qué vende: Suspensión', [1, 3]);
    await solo('tallerId', 'Norte', 'Taller: Norte', [1]);
    await solo('estado', 'Lista', 'Estado: Lista', [1, 2, 4]);
    await solo('etapa', 'Lista de precios', 'Etapa: Lista de precios', [2]);
    await solo('personaId', 'Laura', 'Persona: Laura', [3]);
    await solo('fecha', 'Atrasadas', 'Fecha planeada: Atrasadas', [2, 4]);
    await solo('tarea360', 'Alta de proveedor', 'Tarea del 360: Alta de proveedor', [4]);

    // Dos a la vez; al abrir una ficha y volver, y al pasar por Hoy, el filtro sigue puesto y a la vista.
    await x(v, 'filtro-proveedorId').selectOption({ label: 'Frenos Prueba' });
    await expect(x(v, 'filtro-cuenta')).toHaveText('2 de 4');
    await x(v, 'filtro-estado').selectOption({ label: 'En espera' });
    await expect(x(v, 'activo-proveedorId')).toContainText('Proveedor: Frenos Prueba');
    await expect(x(v, 'activo-estado')).toContainText('Estado: En espera');
    await expect(x(v, 'filtro-cuenta')).toHaveText('1 de 4');
    await expect.poll(enPantalla(v)).toEqual([3]);
    await x(v, 'ficha-3').click();
    await expect(x(v, 'detalle-ficha')).toBeVisible();
    await x(v, 'volver').click();
    await expect(x(v, 'filtro-cuenta')).toHaveText('1 de 4');
    await x(v, 'nav-hoy').click();
    await x(v, 'nav-abiertas').click();
    await expect(x(v, 'filtro-activo')).toContainText('Estás viendo solo:');
    await expect.poll(enPantalla(v)).toEqual([3]);

    // Guardarlo como vista: sin nombre no se puede; con nombre queda como botón, marcado mientras el filtro sea ese.
    await x(v, 'guardar-vista').click();
    await x(v, 'vista-guardar').click();
    await expect(x(v, 'filtros-falla')).toHaveText('Ponle un nombre a la vista.');
    await x(v, 'vista-nombre').fill('Frenos en espera');
    await x(v, 'vista-nombre').press('Enter');
    await expect(x(v, 'vista-1')).toHaveText('Frenos en espera');
    await expect(x(v, 'vista-1')).toHaveAttribute('aria-pressed', 'true');
    await expect(x(v, 'vista-activa')).toHaveText('Vista «Frenos en espera»');
    await expect(x(v, 'filtros-falla')).toHaveCount(0);
    await expect(x(v, 'guardar-vista')).toHaveCount(0);
    await x(v, 'quitar-estado').click();                                                       // ya no es esa vista
    await expect(x(v, 'vista-1')).toHaveAttribute('aria-pressed', 'false');
    await expect(x(v, 'filtro-cuenta')).toHaveText('2 de 4');
    await x(v, 'quitar-filtros').click();
    await expect.poll(enPantalla(v)).toEqual([1, 2, 3, 4]);
    await x(v, 'vista-1').click();                                                             // de un toque
    await expect.poll(enPantalla(v)).toEqual([3]);
    await expect(x(v, 'filtro-estado')).toHaveValue('en_espera');

    // «360 sin folio» (H03.2) es un filtro más.
    await x(v, 'filtro-360').click();
    await expect(x(v, 'filtro-360')).toHaveAttribute('aria-pressed', 'true');
    await expect(x(v, 'filtro-activo')).toContainText('Tarea del 360: Hecha, sin folio');
    await expect.poll(enPantalla(v)).toEqual([4]);
    await x(v, 'filtro-todas').click();
    await expect(x(v, 'filtro-activo')).toHaveCount(0);

    // Un filtro que no deja nada lo dice, y sigue a la vista para quitarlo.
    await x(v, 'filtro-proveedorId').selectOption({ label: 'Llantas Muestra' });
    await x(v, 'filtro-personaId').selectOption({ label: 'Carlos' });
    await expect(x(v, 'filtro-vacio')).toHaveText('Ninguna ficha pasa este filtro.');
    await expect(x(v, 'filtro-cuenta')).toHaveText('0 de 4');
    await x(v, 'quitar-filtros').click();

    // Filtrar y guardar vistas no cambia ninguna ficha.
    expect(await versiones(p)).toBe(antes);
    expect((await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'abiertas' })).filtros.vistas.map((w) => w.nombre)).toEqual(['Frenos en espera']);
  } finally { await p.cerrar(); }
});

test('FV14 (programa) el Archivo tiene sus propios filtros y vistas; las vistas siguen ahí al reabrir, no se repiten, se quitan y todo queda en la Bitácora', async () => {
  let p = await abrirConReloj('2027-01-04T08:00');
  try {
    let v = p.ventana;
    await sembrar(p);
    await x(v, 'nav-abiertas').click();
    await x(v, 'filtro-proveedorId').selectOption({ label: 'Frenos Prueba' });
    await x(v, 'filtro-estado').selectOption({ label: 'En espera' });
    await x(v, 'guardar-vista').click();
    await x(v, 'vista-nombre').fill('Frenos en espera');
    await x(v, 'vista-guardar').click();
    await expect(x(v, 'vista-1')).toHaveText('Frenos en espera');

    // Archivo: otra lista, otro filtro. Aquí la fecha es la de cierre y no existe «360 sin folio».
    await x(v, 'nav-cerradas').click();
    await expect.poll(enPantalla(v, 'cerradas')).toEqual([6]);
    await expect(x(v, 'filtro-activo')).toHaveCount(0);
    await expect(x(v, 'vista-1')).toHaveCount(0);
    await expect(x(v, 'filtro-360')).toHaveCount(0);
    await expect(x(v, 'filtro-estado').locator('option')).toHaveText(['Todos', 'Completada']);
    await expect(x(v, 'filtro-fecha').locator('option')).toHaveText(['Cualquiera', 'Hoy', 'Últimos 7 días', 'Últimos 30 días']);
    await x(v, 'filtro-fecha').selectOption({ label: 'Hoy' });                                 // se cerró el lunes; hoy es martes
    await expect(x(v, 'filtro-activo')).toContainText('Se cerró: Hoy');
    await expect(x(v, 'filtro-cuenta')).toHaveText('0 de 1');
    await x(v, 'filtro-fecha').selectOption({ label: 'Últimos 7 días' });
    await expect(x(v, 'filtro-cuenta')).toHaveText('1 de 1');
    await x(v, 'guardar-vista').click();
    await x(v, 'vista-nombre').fill('Cerradas esta semana');
    await x(v, 'vista-guardar').click();
    await expect(x(v, 'vista-activa')).toHaveText('Vista «Cerradas esta semana»');
    await x(v, 'nav-abiertas').click();                                                        // cada lista conserva el suyo
    await expect(x(v, 'filtro-cuenta')).toHaveText('1 de 4');

    // Al cerrar y abrir el programa las vistas siguen; el filtro empieza limpio.
    const datos = p.datos;
    await p.cerrar({ conservarDatos: true });
    p = await reabrir(datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-01-05T09:10', AXIOM_SIN_BURBUJA: '1' });
    v = p.ventana;
    await x(v, 'nav-abiertas').click();
    await expect(x(v, 'filtro-activo')).toHaveCount(0);
    await expect.poll(enPantalla(v)).toEqual([1, 2, 3, 4]);
    await expect(x(v, 'vista-1')).toHaveText('Frenos en espera');
    await x(v, 'vista-1').click();
    await expect.poll(enPantalla(v)).toEqual([3]);

    // El mismo nombre no se repite (ni con otras mayúsculas); con otro nombre sí.
    await x(v, 'quitar-proveedorId').click();
    await x(v, 'guardar-vista').click();
    await x(v, 'vista-nombre').fill('frenos EN ESPERA');
    await x(v, 'vista-guardar').click();
    await expect(x(v, 'filtros-falla')).toHaveText('Ya tienes una vista con ese nombre en esta lista.');
    await x(v, 'vista-nombre').fill('Todo lo que espero');
    await x(v, 'vista-guardar').click();
    await expect(x(v, 'vista-2')).toHaveText('Todo lo que espero');
    await expect(x(v, 'filtros-falla')).toHaveCount(0);

    // Quitar una vista pide confirmar; las fichas siguen igual.
    await x(v, 'vista-quitar-1').click();
    await expect(x(v, 'vista-1')).toHaveText('Frenos en espera');                              // todavía no
    await x(v, 'vista-si-quitar-1').click();
    await expect(x(v, 'vista-1')).toHaveText('Todo lo que espero');
    await expect(x(v, 'vista-2')).toHaveCount(0);
    await expect.poll(enPantalla(v)).toEqual([3]);

    // La Bitácora lo cuenta con nombres.
    const eventos = (await consultar<Bitacora>(p, 'bitacora', { grupo: 'cambios' })).eventos.filter((e) => e.tipo === 'vista');
    expect(eventos).toHaveLength(4);
    await x(v, 'nav-bitacora').click();
    await expect(v.locator('main')).toContainText('Guardaste la vista «Frenos en espera» en Pendientes');
    await expect(v.locator('main')).toContainText('Proveedor: «Frenos Prueba» · Estado: En espera');
    await expect(v.locator('main')).toContainText('Guardaste la vista «Cerradas esta semana» en Archivo');
    await expect(v.locator('main')).toContainText('Fecha: Últimos 7 días');
    await expect(v.locator('main')).toContainText('Quitaste la vista «Frenos en espera» de Pendientes');
  } finally { await p.cerrar(); }
});
