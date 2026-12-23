import { expect, test } from '@playwright/test';
import type { CentroDeAvisos, DetalleFicha, Hoy, ListaDeFichas, Seguimiento } from '../../src/compartido/tipos';
import { abrirConReloj, avisosEnPC, capturar, consultar, ordenar, ponerReloj } from './ayuda';

// H02.10 · T22: el caso P-041 de principio a fin (7.4) sobre el programa construido, con base vacía y reloj controlado.
// Todo lo que hace Francisco se hace en pantalla, con teclado y ratón; AXIOM pone los avisos. Datos ficticios (18.3).

test('T22 P-041 completo en pantalla: los quince pasos del mapa 4 y todos los conteos del apartado 7.4', async () => {
  test.setTimeout(120_000);
  const p = await abrirConReloj('2027-01-04T08:15');
  try {
    const v = p.ventana;
    // Catálogo: el proveedor y su contacto ya existen (H02.1).
    const alta = await ordenar<{ proveedorId: string }>(p, 'guardarProveedor', { nombre: 'Suspensiones Ejemplo' });
    await ordenar(p, 'guardarContacto', { proveedorId: alta.proveedorId, nombre: 'Carlos', puesto: 'Ventas', medio: 'whatsapp', zona: 'America/Monterrey' });
    const s = v.locator('[data-prueba="solicitud"]');
    const estado = v.locator('[data-prueba="estado-ficha"]');
    const promesas = s.locator('[data-prueba="solicitud-promesa"]');
    const enPC = async (): Promise<number> => (await avisosEnPC(p)).length;
    const activos = async (): Promise<number> => (await consultar<CentroDeAvisos>(p, 'avisos')).avisos.length;

    // 1 · Lun 4, 08:15 · pega «Pedir carta a Carlos» en la captura rápida.
    await capturar(p, 'Pedir carta a Carlos');

    // 2 · 08:25 · solicitud, promesa jue 7 17:00, revisión mié 6 10:00. Límite: vie 8, 13:00.
    await ponerReloj(p, '2027-01-04T08:25');
    await v.locator('[data-prueba="nav-bandeja"]').click();
    await v.locator('[data-prueba="clasificar"]').focus();
    await v.keyboard.press('2');
    const pedir = v.locator('[data-prueba="forma-pedir"]');
    await pedir.locator('[data-prueba="pedir-busca"]').fill('carl');
    await v.keyboard.press('Enter');
    const persona = pedir.locator('[data-prueba="pedir-persona"]');
    await persona.locator('[data-prueba="pedir-con-promesa"]').click();
    await persona.locator('input[type="date"]').fill('2027-01-07');
    await persona.locator('input[type="time"]').fill('17:00');
    await pedir.locator('[data-prueba="pedir-que"]').fill('Carta de crédito con plazo, límite y flete');
    await pedir.locator('[data-prueba="pedir-revision-dia"]').fill('2027-01-06');
    await pedir.locator('[data-prueba="pedir-revision-hora"]').fill('10:00');
    await pedir.locator('[data-prueba="pedir-guardar"]').click();
    await expect(v.locator('[data-prueba="bandeja-vacia"]')).toBeVisible();
    await v.locator('[data-prueba="nav-abiertas"]').click();
    await v.locator('[data-prueba="ficha-1"]').click();
    await expect(estado).toHaveText('En espera');
    await v.locator('[data-prueba="limite-abrir"]').click();
    await v.locator('[data-prueba="limite-fecha"]').fill('2027-01-08');
    await v.locator('[data-prueba="limite-hora"]').fill('13:00');
    await v.locator('[data-prueba="limite-guardar"]').click();
    await expect(v.locator('[data-prueba="limite-vigente"]')).toContainText('13:00');
    await expect(promesas).toHaveAttribute('data-resultado', 'vigente');

    // 3 · Mié 6, 10:00 · aviso: toca dar seguimiento. Antes de esa hora, ninguno.
    await ponerReloj(p, '2027-01-06T09:59');
    expect(await enPC()).toBe(0);
    await ponerReloj(p, '2027-01-06T10:00');
    await expect.poll(enPC).toBe(1);
    expect((await avisosEnPC(p))[0]).toMatchObject({ numero: 'P-001', motivos: ['Toca dar seguimiento'], atrasado: false });

    // 4 y 5 · «¿Cómo va?» · gestión 1: «aún en preparación», revisar jue 17:00.
    await ponerReloj(p, '2027-01-06T10:05');
    await s.locator('[data-prueba="solicitud-gestion"]').click();
    const gestion = s.locator('[data-prueba="forma-gestion"]');
    await gestion.locator('[data-prueba="gestion-acuse"]').click();
    await gestion.locator('[data-prueba="gestion-revision-dia"]').fill('2027-01-07');
    await gestion.locator('[data-prueba="gestion-revision-hora"]').fill('17:00');
    await gestion.locator('[data-prueba="gestion-resumen"]').fill('Aún en preparación');
    await gestion.locator('[data-prueba="gestion-guardar"]').click();
    await expect(gestion).toHaveCount(0);
    await expect(estado).toHaveText('En espera');
    await expect.poll(activos).toBe(0);

    // 6 · Jue 7, 17:01 · un solo aviso de Windows con dos renglones: promesa 1 incumplida y revisión.
    await ponerReloj(p, '2027-01-07T17:01');
    await expect.poll(enPC).toBe(2);
    const segundo = (await avisosEnPC(p))[1]!;
    expect(segundo.numero).toBe('P-001');
    expect([...segundo.motivos].sort()).toEqual(['No llegó lo prometido', 'Toca dar seguimiento']);
    await expect(promesas).toHaveAttribute('data-resultado', 'incumplida');

    // 7 y 8 · «¿Qué pasó?» · 17:10 · gestión 2, promesa 2: vie 09:00. La promesa 1 se conserva.
    await ponerReloj(p, '2027-01-07T17:10');
    await s.locator('[data-prueba="solicitud-gestion"]').click();
    await gestion.locator('[data-prueba="gestion-promesa"]').click();
    await gestion.locator('[data-prueba="gestion-promesa-dia"]').fill('2027-01-08');
    await gestion.locator('[data-prueba="gestion-promesa-hora"]').fill('09:00');
    await gestion.locator('[data-prueba="gestion-a-la-hora"]').click();
    await gestion.locator('[data-prueba="gestion-resumen"]').fill('Mañana a las 9 sin falta');
    await gestion.locator('[data-prueba="gestion-guardar"]').click();
    await expect(gestion).toHaveCount(0);
    await expect(promesas).toHaveCount(2);
    await expect(promesas.nth(0)).toHaveAttribute('data-resultado', 'vigente');
    await expect(promesas.nth(1)).toHaveAttribute('data-resultado', 'incumplida');
    await expect.poll(activos).toBe(0);

    // 9 y 10 · Vie 8, 08:45 · carta sin flete · entrega 1 · Por validar.
    await ponerReloj(p, '2027-01-08T08:45');
    await s.locator('[data-prueba="solicitud-entrega"]').click();
    await s.locator('[data-prueba="entrega-descripcion"]').fill('Carta de crédito sin flete');
    await s.locator('[data-prueba="entrega-guardar"]').click();
    await expect(estado).toHaveText('Por validar');
    await expect(promesas.nth(0)).toHaveAttribute('data-resultado', 'cumplida');

    // 11 · 09:00 · devuelve «falta flete», promesa 3: 11:30.
    await ponerReloj(p, '2027-01-08T09:00');
    await s.locator('[data-prueba="entrega-devolver"]').click();
    const devolver = s.locator('[data-prueba="forma-devolver"]');
    await devolver.locator('[data-prueba="devolver-promesa-hoy"]').click();
    await devolver.locator('[data-prueba="devolver-promesa-hora"]').fill('11:30');
    await devolver.locator('[data-prueba="devolver-motivo"]').fill('falta flete');
    await devolver.locator('[data-prueba="devolver-guardar"]').click();
    await expect(devolver).toHaveCount(0);
    await expect(estado).toHaveText('En espera');
    await expect(promesas).toHaveCount(3);
    await expect(s.locator('[data-prueba="entrega"]')).toHaveAttribute('data-resultado', 'devuelta');

    // 12 y 13 · 11:15 · carta corregida · entrega 2 aceptada · Lista: obtener autorización.
    await ponerReloj(p, '2027-01-08T11:15');
    await s.locator('[data-prueba="solicitud-entrega"]').click();
    await s.locator('[data-prueba="entrega-descripcion"]').fill('Carta corregida, con flete');
    await s.locator('[data-prueba="entrega-guardar"]').click();
    await expect(estado).toHaveText('Por validar');
    await s.locator('[data-prueba="entrega-aceptar"]').click();
    await s.locator('[data-prueba="aceptar-siguiente"]').fill('Obtener autorización de Finanzas');
    await s.locator('[data-prueba="aceptar-guardar"]').click();
    await expect(estado).toHaveText('Lista');
    await expect(s).toHaveAttribute('data-estado', 'aceptada');

    // 14 · 12:15 · adjunta autorización y confirma.
    await ponerReloj(p, '2027-01-08T12:15');
    await v.locator('[data-prueba="evidencia-contenido"]').fill('Autorización de Finanzas, oficio de ejemplo F-0001');
    await v.locator('[data-prueba="evidencia-agregar"]').click();
    await expect(v.locator('[data-prueba="evidencias"]')).toContainText('Autorización de Finanzas');
    await v.locator('[data-prueba="accion-completar"]').click();
    await v.locator('[data-prueba="a-nota"]').fill('Carta con plazo, límite y flete, autorizada por Finanzas');
    await v.locator('[data-prueba="accion-confirmar"]').click();

    // 15 · Completada a tiempo, sin avisos activos.
    await expect(estado).toHaveText('Completada');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('a tiempo');

    // Conteo obligatorio (7.4): 1 ficha; 1 cierre puntual; 2 gestiones; 3 promesas (incumplida, cumplida, cumplida);
    // 2 entregas (devuelta, aceptada); 0 avisos y 0 revisiones activas.
    const abiertas = await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'abiertas' });
    const cerradas = await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'cerradas' });
    expect(abiertas.fichas.length + cerradas.fichas.length).toBe(1);
    const d = await consultar<DetalleFicha>(p, 'ficha', { fichaId: cerradas.fichas[0]!.id });
    expect(d.ficha).toMatchObject({ numero: 1, estado: 'completada', cerradaEn: '2027-01-08T18:15:00Z', limiteVigente: '2027-01-08T19:00:00Z' });
    expect(d.historial.find((e) => e.tipo === 'completada')?.motivo).toBe('puntual');
    const solicitud = d.solicitudes[0]!;
    expect(solicitud.gestiones).toHaveLength(2);
    expect([...solicitud.promesas].reverse().map((x) => x.resultado)).toEqual(['incumplida', 'cumplida', 'cumplida']);
    expect([...solicitud.entregas].reverse().map((x) => x.resultado)).toEqual(['devuelta', 'aceptada']);
    expect(d.revisiones).toEqual([]);
    expect(d.avisos).toEqual([]);
    expect(await activos()).toBe(0);

    // Pase el tiempo que pase, P-041 ya no avisa: en todo el caso Windows mostró exactamente dos avisos.
    await ponerReloj(p, '2027-01-08T13:01');
    await ponerReloj(p, '2027-01-11T09:00');
    expect(await enPC()).toBe(2);
    expect((await consultar<Hoy>(p, 'hoy')).intervenir).toEqual([]);
    expect((await consultar<Seguimiento>(p, 'seguimiento')).filas).toEqual([]);
    await v.locator('[data-prueba="volver"]').click();
    await v.locator('[data-prueba="nav-seguimiento"]').click();
    await expect(v.locator('[data-prueba="seguimiento-vacio"]')).toBeVisible();
  } finally { await p.cerrar(); }
});
