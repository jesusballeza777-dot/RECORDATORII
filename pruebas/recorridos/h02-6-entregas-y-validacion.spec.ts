import { expect, test } from '@playwright/test';
import type { CentroDeAvisos, DetalleFicha, ResultadoCapturar, ResultadoSolicitar } from '../../src/compartido/tipos';
import { abrirConReloj, avisosEnPC, consultar, ordenar, ponerReloj } from './ayuda';

// H02.6 · Entregas y validación: recibir, devolver, aceptar, descartar y mínimo de respuestas (5.3, 5.4; R14).
// Aceptación: la entrega devuelta sigue consultable. Pruebas T07 y T26. Datos ficticios (18.3).

test('T07 en pantalla: devolver sin motivo se rechaza; con motivo vuelve a En espera y la entrega devuelta sigue a la vista', async () => {
  const p = await abrirConReloj('2027-01-07T17:10');
  try {
    const v = p.ventana;
    const alta = await ordenar<{ proveedorId: string }>(p, 'guardarProveedor', { nombre: 'Suspensiones Ejemplo' });
    const carlos = await ordenar<{ contactoId: string }>(p, 'guardarContacto', { proveedorId: alta.proveedorId, nombre: 'Carlos', zona: 'America/Monterrey' });
    const ficha = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Pedir carta a Carlos', origen: 'whatsapp' });
    await ordenar<ResultadoSolicitar>(p, 'solicitar', {
      fichaId: ficha.fichaId, version: 1, queSePide: 'Carta con plazo, límite y flete', revision: { dia: '2027-01-08', hora: '09:05' },
      personas: [{ contactoId: carlos.contactoId, promesa: { cuando: { dia: '2027-01-08', hora: '09:00' }, de: 'mia' } }],
    });
    const detalle = (): Promise<DetalleFicha> => consultar<DetalleFicha>(p, 'ficha', { fichaId: ficha.fichaId });

    // Viernes 08:45: llega la carta, sin flete (P-041, paso 9).
    await ponerReloj(p, '2027-01-08T08:45');
    await v.locator('[data-prueba="nav-abiertas"]').click();
    await v.locator('[data-prueba="ficha-1"]').click();
    const s = v.locator('[data-prueba="solicitud"]');
    await s.locator('[data-prueba="solicitud-entrega"]').click();
    await s.locator('[data-prueba="entrega-guardar"]').click();
    await expect(s.locator('[data-prueba="entrega-fallas"]')).toHaveText('Escribe qué entregó.');
    await s.locator('[data-prueba="entrega-descripcion"]').fill('Carta en PDF, sin el flete');
    await s.locator('[data-prueba="entrega-guardar"]').click();
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Por validar');
    const entrega = s.locator('[data-prueba="entrega"]');
    await expect(entrega).toHaveAttribute('data-resultado', 'por_revisar');
    await expect(entrega).toContainText('Entrega 1');
    await expect(s.locator('[data-prueba="solicitud-promesa"]')).toHaveAttribute('data-resultado', 'cumplida');
    await expect(s).toHaveAttribute('data-estado', 'recibida');

    // 09:00: devolver sin motivo no guarda y conserva lo escrito.
    await ponerReloj(p, '2027-01-08T09:00');
    await entrega.locator('[data-prueba="entrega-devolver"]').click();
    const forma = s.locator('[data-prueba="forma-devolver"]');
    await forma.locator('[data-prueba="devolver-promesa-hoy"]').click();
    await forma.locator('[data-prueba="devolver-promesa-hora"]').fill('11:30');
    await forma.locator('[data-prueba="devolver-guardar"]').click();
    await expect(forma.locator('[data-prueba="devolver-fallas"]')).toHaveText('Escribe el motivo.');
    await expect(forma.locator('[data-prueba="devolver-promesa-hora"]')).toHaveValue('11:30');
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Por validar');
    expect((await detalle()).solicitudes[0]!.entregas[0]!.resultado).toBe('por_revisar');

    // Con motivo: vuelve a En espera. La entrega 1 sigue ahí, devuelta, con lo que faltó.
    await forma.locator('[data-prueba="devolver-motivo"]').fill('Falta flete');
    await forma.locator('[data-prueba="devolver-guardar"]').click();
    await expect(forma).toHaveCount(0);
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('En espera');
    await expect(entrega).toHaveAttribute('data-resultado', 'devuelta');
    await expect(entrega).toContainText('Carta en PDF, sin el flete');
    await expect(entrega.locator('[data-prueba="entrega-motivo"]')).toHaveText('Faltó: Falta flete');
    const promesas = s.locator('[data-prueba="solicitud-promesa"]');
    await expect(promesas).toHaveCount(2);
    await expect(promesas.nth(0)).toContainText('Promesa 2');
    await expect(promesas.nth(0)).toHaveAttribute('data-resultado', 'vigente');
    await expect(promesas.nth(1)).toHaveAttribute('data-resultado', 'cumplida');     // entregó a tiempo, aunque se devolvió (20.4)
    await expect(s.locator('[data-prueba="solicitud-revision"]')).toContainText('hoy 11:30');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Entrega 1 de Carlos devuelta');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Faltó: Falta flete');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Promesa 1 cumplida: llegó a tiempo');

    // 11:15: carta corregida. Se acepta con trabajo propio: Lista con su siguiente acción (P-041, pasos 11 y 12).
    await ponerReloj(p, '2027-01-08T11:15');
    await s.locator('[data-prueba="solicitud-entrega"]').click();
    await s.locator('[data-prueba="entrega-descripcion"]').fill('Carta corregida');
    await s.locator('[data-prueba="entrega-guardar"]').click();
    await expect(s.locator('[data-prueba="entrega"]')).toHaveCount(2);
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Por validar');
    await s.locator('[data-prueba="entrega-aceptar"]').click();
    await expect(s.locator('[data-prueba="aceptar-ayuda"]')).toContainText('Por validar');
    await s.locator('[data-prueba="aceptar-siguiente"]').fill('Obtener autorización de Finanzas');
    await expect(s.locator('[data-prueba="aceptar-ayuda"]')).toContainText('Lista');
    await s.locator('[data-prueba="aceptar-guardar"]').click();
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Lista');
    await expect(s).toHaveAttribute('data-estado', 'aceptada');
    await expect(s.locator('[data-prueba="entrega"]').nth(0)).toHaveAttribute('data-resultado', 'aceptada');
    await expect(s.locator('[data-prueba="entrega"]').nth(1)).toHaveAttribute('data-resultado', 'devuelta');
    await expect(s.locator('[data-prueba="solicitud-gestion"]')).toHaveCount(0);
    const d = await detalle();
    expect(d.ficha).toMatchObject({ estado: 'lista', siguienteAccion: 'Obtener autorización de Finanzas', planFecha: '2027-01-08' });
    expect(d.solicitudes[0]!.promesas.map((x) => x.resultado)).toEqual(['cumplida', 'cumplida']);
    expect(d.revisiones).toHaveLength(0);
    expect((await consultar<CentroDeAvisos>(p, 'avisos')).avisos).toHaveLength(0);
    // Ninguna clave interna a la vista.
    for (const clave of ['por_revisar', 'entrega_id', 'promesa_resultado', 'solicitud_id']) {
      await expect(v.locator('[data-prueba="detalle-ficha"]')).not.toContainText(clave);
    }
  } finally { await p.cerrar(); }
});

test('T26 en pantalla: tres proveedores y mínimo dos; la segunda entrega pasa a Por validar, la tercera promesa sigue y se descarta al elegir', async () => {
  const p = await abrirConReloj('2027-01-04T09:00');
  try {
    const v = p.ventana;
    const personas: { contactoId: string; promesa: object }[] = [];
    for (const [proveedor, nombre] of [['Balatas Uno', 'Ana'], ['Balatas Dos', 'Beto'], ['Balatas Tres', 'Caro']] as const) {
      const alta = await ordenar<{ proveedorId: string }>(p, 'guardarProveedor', { nombre: proveedor });
      const c = await ordenar<{ contactoId: string }>(p, 'guardarContacto', { proveedorId: alta.proveedorId, nombre, zona: 'America/Monterrey' });
      personas.push({ contactoId: c.contactoId, promesa: { cuando: { dia: '2027-01-05', hora: '12:00' }, de: 'mia' } });
    }
    const ficha = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Cotizar balatas', origen: 'manual' });
    await ordenar(p, 'solicitar', { fichaId: ficha.fichaId, version: 1, queSePide: 'Cotización de balatas', revision: { dia: '2027-01-05', hora: '12:05' }, personas, minimo: 2 });
    await v.locator('[data-prueba="nav-abiertas"]').click();
    await v.locator('[data-prueba="ficha-1"]').click();
    const de = (nombre: string) => v.locator(`[data-prueba="solicitud"][data-contacto="${nombre}"]`);
    const minimo = v.locator('[data-prueba="solicitudes-minimo"]');
    await expect(minimo).toHaveText('Necesitas 2 de 3 respuestas');

    async function entregar(nombre: string, que: string): Promise<void> {
      await de(nombre).locator('[data-prueba="solicitud-entrega"]').click();
      await de(nombre).locator('[data-prueba="entrega-descripcion"]').fill(que);
      await de(nombre).locator('[data-prueba="entrega-guardar"]').click();
      await expect(de(nombre)).toHaveAttribute('data-estado', 'recibida');
    }

    // Primera entrega: sigue En espera.
    await entregar('Ana', 'Cotización A: $1,200');
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('En espera');
    await expect(minimo).toHaveText('Necesitas 2 de 3 respuestas · llegó 1');
    // Segunda: Por validar. La promesa de Caro sigue vigente.
    await entregar('Beto', 'Cotización B: $1,150');
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Por validar');
    await expect(minimo).toHaveText('Necesitas 2 de 3 respuestas · llegaron 2');
    await expect(de('Caro')).toHaveAttribute('data-estado', 'abierta');
    await expect(de('Caro').locator('[data-prueba="solicitud-promesa"]')).toHaveAttribute('data-resultado', 'vigente');
    await expect(de('Caro').locator('[data-prueba="solicitud-gestion"]')).toBeVisible();

    // La tercera promesa sigue contando: al pasar su hora avisa, aunque la ficha ya esté Por validar.
    await ponerReloj(p, '2027-01-05T12:06');
    await expect.poll(async () => (await avisosEnPC(p)).length).toBe(1);
    expect([...(await avisosEnPC(p))[0]!.motivos].sort()).toEqual(['No llegó lo prometido', 'Toca dar seguimiento']);
    await expect(de('Caro').locator('[data-prueba="solicitud-promesa"]')).toHaveAttribute('data-resultado', 'incumplida');

    // Elegir uno y descartar (5.4): se acepta a Beto; a Caro se le deja de esperar sin tener que dar motivo.
    await de('Beto').locator('[data-prueba="entrega-aceptar"]').click();
    await de('Beto').locator('[data-prueba="aceptar-guardar"]').click();
    await expect(de('Beto')).toHaveAttribute('data-estado', 'aceptada');
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Por validar');
    await de('Caro').locator('[data-prueba="solicitud-descartar"]').click();
    await expect(de('Caro').locator('label')).toContainText('opcional');
    await de('Caro').locator('[data-prueba="descartar-guardar"]').click();
    await expect(de('Caro')).toHaveAttribute('data-estado', 'descartada');
    await expect.poll(async () => (await consultar<CentroDeAvisos>(p, 'avisos')).avisos.length).toBe(0);
    // A Ana también: su entrega se conserva, «No elegida».
    await de('Ana').locator('[data-prueba="solicitud-descartar"]').click();
    await de('Ana').locator('[data-prueba="descartar-guardar"]').click();
    await expect(de('Ana')).toHaveAttribute('data-estado', 'descartada');
    await expect(de('Ana').locator('[data-prueba="entrega"]')).toContainText('No elegida');
    await expect(de('Ana').locator('[data-prueba="entrega"]')).toContainText('Cotización A: $1,200');
    await expect(de('Ana').locator('[data-prueba="entrega-aceptar"]')).toHaveCount(0);

    // Se cierra como cualquier ficha Por validar.
    await v.locator('[data-prueba="accion-completar"]').click();
    await v.locator('#a-resultado').fill('Se eligió a Balatas Dos');
    await v.locator('[data-prueba="accion-confirmar"]').click();
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Completada');
    const d = await consultar<DetalleFicha>(p, 'ficha', { fichaId: ficha.fichaId });
    expect(d.solicitudes.map((x) => [x.contacto, x.estado])).toEqual([['Ana', 'descartada'], ['Beto', 'aceptada'], ['Caro', 'descartada']]);
    expect(d.revisiones).toHaveLength(0);
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Ya no se espera a Caro');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Entrega 1 de Beto aceptada');
    await expect(v.locator('[data-prueba="solicitud-descartar"]')).toHaveCount(0);
  } finally { await p.cerrar(); }
});
