import { expect, test } from '@playwright/test';
import type { CentroDeAvisos, DetalleFicha, ResultadoCapturar, ResultadoSolicitar } from '../../src/compartido/tipos';
import { abrirConReloj, avisosEnPC, consultar, ordenar, ponerReloj } from './ayuda';

// H02.5 · Gestiones y promesas: registrar sin respuesta, acuse o promesa; promesa incumplida y sugerencia de escalar
// (R03 a R06, R12). Aceptación: registrar una gestión toma tres campos. Pruebas T05, T06 y T47. Datos ficticios (18.3).

test('T06 y T05 en pantalla: un acuse mantiene En espera; la promesa incumplida y la nueva quedan las dos', async () => {
  const p = await abrirConReloj('2027-01-04T08:25');
  try {
    const v = p.ventana;
    const alta = await ordenar<{ proveedorId: string }>(p, 'guardarProveedor', { nombre: 'Suspensiones Ejemplo' });
    const carlos = await ordenar<{ contactoId: string }>(p, 'guardarContacto', { proveedorId: alta.proveedorId, nombre: 'Carlos', medio: 'llamada', zona: 'America/Monterrey' });
    const ficha = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Pedir carta a Carlos', origen: 'whatsapp' });
    await ordenar<ResultadoSolicitar>(p, 'solicitar', {
      fichaId: ficha.fichaId, version: 1, queSePide: 'Carta con plazo, límite y flete', revision: { dia: '2027-01-06', hora: '10:00' },
      personas: [{ contactoId: carlos.contactoId, promesa: { cuando: { dia: '2027-01-07', hora: '17:00' }, de: 'mia' } }],
    });
    const detalle = (): Promise<DetalleFicha> => consultar<DetalleFicha>(p, 'ficha', { fichaId: ficha.fichaId });
    const avisos = async (): Promise<number> => (await consultar<CentroDeAvisos>(p, 'avisos')).avisos.length;

    // Miércoles 10:00: toca dar seguimiento.
    await ponerReloj(p, '2027-01-06T10:00');
    await expect.poll(async () => (await avisosEnPC(p)).length).toBe(1);
    await v.locator('[data-prueba="nav-abiertas"]').click();
    await v.locator('[data-prueba="ficha-1"]').click();
    const s = v.locator('[data-prueba="solicitud"]');
    await expect(s.locator('[data-prueba="solicitud-revision"]')).toContainText('Ya toca');
    await s.locator('[data-prueba="solicitud-gestion"]').click();
    const forma = s.locator('[data-prueba="forma-gestion"]');
    // El medio preferido de Carlos ya viene elegido: quedan dos campos por llenar.
    await expect(forma.locator('[data-prueba="gestion-medio-llamada"]')).toHaveAttribute('aria-pressed', 'true');
    await forma.locator('[data-prueba="gestion-guardar"]').click();
    await expect(forma.locator('[data-prueba="gestion-fallas"] li')).toHaveText(['Elige qué respondió.', 'Elige cuándo volverás a preguntar.']);

    // T06: «recibido» no es entrega. Tres campos y guardar.
    await forma.locator('[data-prueba="gestion-acuse"]').click();
    await forma.locator('[data-prueba="gestion-revision-dia"]').fill('2027-01-07');
    await forma.locator('[data-prueba="gestion-revision-hora"]').fill('17:00');
    await forma.locator('[data-prueba="gestion-resumen"]').fill('Aún en preparación');
    await forma.locator('[data-prueba="gestion-guardar"]').click();
    await expect(forma).toHaveCount(0);
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('En espera');
    await expect(s.locator('[data-prueba="gestion"]')).toHaveCount(1);
    await expect(s.locator('[data-prueba="gestion"]')).toContainText('Llamada: recibido · «Aún en preparación»');
    await expect(s.locator('[data-prueba="solicitud-promesa"]')).toHaveAttribute('data-resultado', 'vigente');
    await expect(s.locator('[data-prueba="solicitud-revision"]')).not.toContainText('Ya toca');
    expect(await avisos()).toBe(0);                                    // la gestión atendió el aviso (R03)
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Gestión 1 con Carlos · Llamada: recibido');

    // Jueves 17:01: no llegó lo prometido. Un solo aviso de Windows con los dos motivos.
    await ponerReloj(p, '2027-01-07T17:01');
    await expect.poll(async () => (await avisosEnPC(p)).length).toBe(2);
    expect([...(await avisosEnPC(p)).at(-1)!.motivos].sort()).toEqual(['No llegó lo prometido', 'Toca dar seguimiento']);
    await expect(s.locator('[data-prueba="solicitud-promesa"]')).toHaveAttribute('data-resultado', 'incumplida');
    await expect(s.locator('[data-prueba="solicitud-promesa"]')).toContainText('Incumplida');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Promesa 1 de Carlos incumplida');
    await expect(v.locator('[data-prueba="historial"] [data-tipo="promesa_incumplida"]')).toHaveCount(1);

    // En el centro de avisos, la promesa incumplida no se «reprograma»: se atiende registrando qué contestaron.
    await v.locator('[data-prueba="nav-avisos"]').click();
    await expect(v.locator('[data-prueba="aviso-con-gestion"]')).toHaveText('Se atiende en la ficha, al registrar qué te contestaron.');
    await v.locator('[data-prueba="nav-abiertas"]').click();
    await v.locator('[data-prueba="ficha-1"]').click();

    // T05: gestión con promesa nueva. La anterior no se borra.
    await s.locator('[data-prueba="solicitud-gestion"]').click();
    await forma.locator('[data-prueba="gestion-medio-whatsapp"]').click();
    await forma.locator('[data-prueba="gestion-promesa"]').click();
    await forma.locator('[data-prueba="gestion-promesa-dia"]').fill('2027-01-08');
    await forma.locator('[data-prueba="gestion-promesa-hora"]').fill('09:00');
    await expect(forma.locator('[data-prueba="gestion-de-quien"]')).toHaveCount(0);       // misma zona: no hay nada que preguntar
    await forma.locator('[data-prueba="gestion-a-la-hora"]').click();
    await expect(forma.locator('[data-prueba="gestion-revision-dia"]')).toHaveValue('2027-01-08');
    await expect(forma.locator('[data-prueba="gestion-revision-hora"]')).toHaveValue('09:00');
    await forma.locator('[data-prueba="gestion-resumen"]').fill('Mañana a las 9');
    await forma.locator('[data-prueba="gestion-guardar"]').click();
    await expect(forma).toHaveCount(0);
    const promesas = s.locator('[data-prueba="solicitud-promesa"]');
    await expect(promesas).toHaveCount(2);
    await expect(promesas.nth(0)).toContainText('Promesa 2');
    await expect(promesas.nth(0)).toHaveAttribute('data-resultado', 'vigente');
    await expect(promesas.nth(1)).toContainText('Promesa 1');
    await expect(promesas.nth(1)).toHaveAttribute('data-resultado', 'incumplida');
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('En espera');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Gestión 2 con Carlos · WhatsApp: dio fecha');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Promesa 2:');
    expect(await avisos()).toBe(0);
    const d = await detalle();
    expect(d.solicitudes[0]!.promesas.map((x) => [x.version, x.resultado])).toEqual([[2, 'vigente'], [1, 'incumplida']]);
    expect(d.solicitudes[0]!.gestiones).toHaveLength(2);
    // Ninguna clave interna a la vista.
    for (const clave of ['sin_respuesta', 'promesa_version', 'gestion_id', 'zona_contacto']) {
      await expect(v.locator('[data-prueba="detalle-ficha"]')).not.toContainText(clave);
    }
  } finally { await p.cerrar(); }
});

test('T47 en pantalla: dos gestiones sin respuesta proponen escalar con el historial para copiar; con un acuse en medio, no', async () => {
  const p = await abrirConReloj('2027-01-04T09:00');
  try {
    const v = p.ventana;
    const alta = await ordenar<{ proveedorId: string }>(p, 'guardarProveedor', { nombre: 'Frenos Prueba' });
    const laura = await ordenar<{ contactoId: string }>(p, 'guardarContacto', { proveedorId: alta.proveedorId, nombre: 'Laura', zona: 'America/Monterrey' });
    const ficha = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Tramos por volumen', origen: 'manual' });
    await ordenar(p, 'solicitar', {
      fichaId: ficha.fichaId, version: 1, queSePide: 'Tramos de descuento por volumen', revision: { dia: '2027-01-05', hora: '12:00' },
      personas: [{ contactoId: laura.contactoId }],
    });
    await v.locator('[data-prueba="nav-abiertas"]').click();
    await v.locator('[data-prueba="ficha-1"]').click();
    const s = v.locator('[data-prueba="solicitud"]');
    const forma = s.locator('[data-prueba="forma-gestion"]');
    const escalar = s.locator('[data-prueba="escalar"]');

    async function gestion(respuesta: 'sin_respuesta' | 'acuse', dia: string, medio?: string): Promise<void> {
      await s.locator('[data-prueba="solicitud-gestion"]').click();
      if (medio) await forma.locator(`[data-prueba="gestion-medio-${medio}"]`).click();
      await forma.locator(`[data-prueba="gestion-${respuesta}"]`).click();
      await forma.locator('[data-prueba="gestion-revision-dia"]').fill(dia);
      await forma.locator('[data-prueba="gestion-revision-hora"]').fill('12:00');
      await forma.locator('[data-prueba="gestion-guardar"]').click();
      await expect(forma).toHaveCount(0);
    }

    // Primera sin respuesta: todavía no se propone nada.
    await gestion('sin_respuesta', '2027-01-06', 'whatsapp');
    await expect(s.locator('[data-prueba="gestion"]')).toHaveCount(1);
    await expect(escalar).toHaveCount(0);
    // Segunda seguida: propone escalar. El medio usado la vez anterior ya viene elegido.
    await s.locator('[data-prueba="solicitud-gestion"]').click();
    await expect(forma.locator('[data-prueba="gestion-medio-whatsapp"]')).toHaveAttribute('aria-pressed', 'true');
    await forma.locator('[data-prueba="gestion-sin_respuesta"]').click();
    await forma.locator('[data-prueba="gestion-revision-manana"]').click();
    await forma.locator('[data-prueba="gestion-revision-hora"]').fill('12:00');
    await forma.locator('[data-prueba="gestion-guardar"]').click();
    await expect(escalar).toBeVisible();
    await expect(escalar).toContainText('Van 2 gestiones seguidas sin respuesta de Laura.');
    await expect(escalar).toContainText('AXIOM no envía nada');

    // El historial listo para copiar: solo lo que ya se ve en la ficha.
    await escalar.locator('[data-prueba="escalar-ver"]').click();
    const texto = await escalar.locator('[data-prueba="escalar-texto"]').inputValue();
    expect(texto.split('\n')[0]).toBe('P-001');
    expect(texto).toContain('Pedido a Laura (Frenos Prueba) el');
    expect(texto).toContain('Tramos de descuento por volumen');
    expect(texto.match(/WhatsApp: sin respuesta/g)).toHaveLength(2);
    expect(texto).toContain('- Sin promesa confirmada');
    expect(texto).toContain('Van 2 gestiones seguidas sin respuesta.');
    expect(texto).not.toContain('sin_respuesta');
    await escalar.locator('[data-prueba="escalar-copiar"]').click();
    await expect(escalar.locator('[data-prueba="escalar-copiado"]')).toHaveText('Copiado. Pégalo donde lo vayas a mandar.');
    // Windows guarda los saltos de línea a su manera (\r\n); el texto es el mismo.
    expect((await p.app.evaluate(({ clipboard }) => clipboard.readText())).replace(/\r\n/g, '\n')).toBe(texto);
    // Copiar no envía ni guarda nada: el historial de la ficha no creció.
    const antes = (await consultar<DetalleFicha>(p, 'ficha', { fichaId: ficha.fichaId })).historial.length;

    // Contesta «recibido»: la sugerencia desaparece. Una sin respuesta después no basta.
    await gestion('acuse', '2027-01-07');
    await expect(escalar).toHaveCount(0);
    await gestion('sin_respuesta', '2027-01-08');
    await expect(escalar).toHaveCount(0);
    await expect(s.locator('[data-prueba="gestion"]')).toHaveCount(4);
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('En espera');
    const d = await consultar<DetalleFicha>(p, 'ficha', { fichaId: ficha.fichaId });
    expect(d.historial.length).toBe(antes + 4);                        // dos gestiones, cada una con su «volver a preguntar»
    expect(d.solicitudes[0]).toMatchObject({ sinRespuesta: 1, escalar: false });
  } finally { await p.cerrar(); }
});
