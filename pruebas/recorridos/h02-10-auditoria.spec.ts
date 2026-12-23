import { expect, test, type Page } from '@playwright/test';
import { abrirConReloj, consultar, irA, ordenar, type Programa } from './ayuda';

// Lo que encontró la auditoría independiente de F02 y se ve en pantalla (AFnn = número del hallazgo). Datos ficticios (18.3).
const LUNES = '2027-01-04T08:00';
const en = (v: Page, nombre: string) => v.locator(`[data-prueba="${nombre}"]`);

async function burbujaDe(p: Programa): Promise<Page> {
  let b: Page | undefined;
  await expect.poll(() => { b = p.app.windows().find((w) => w.url().endsWith('#burbuja')); return b !== undefined; }).toBe(true);
  await b!.waitForLoadState('domcontentloaded');
  return b!;
}
const versionDe = async (p: Programa, fichaId: string): Promise<number> =>
  (await consultar<{ ficha: { version: number } }>(p, 'ficha', { fichaId })).ficha.version;

/** Una ficha En espera de Carlos, con «volver a preguntar» a la hora que se diga. */
async function pedirACarlos(p: Programa, hora: string): Promise<{ fichaId: string; solicitudId: string }> {
  const { proveedorId } = await ordenar<{ proveedorId: string }>(p, 'guardarProveedor', { nombre: 'Refacciones Ejemplo' });
  const { contactoId } = await ordenar<{ contactoId: string }>(p, 'guardarContacto', { proveedorId, nombre: 'Carlos', zona: 'America/Monterrey' });
  const { fichaId } = await ordenar<{ fichaId: string }>(p, 'capturar', { texto: 'Pedir carta a Carlos', origen: 'manual' });
  const r = await ordenar<{ solicitudes: string[] }>(p, 'solicitar', {
    fichaId, version: 1, personas: [{ contactoId }], queSePide: 'Carta de crédito', revision: { dia: '2027-01-04', hora },
  });
  return { fichaId, solicitudId: r.solicitudes[0]! };
}

test('AF02 la burbuja no ofrece «+1 h» ni «Hecho» para un «volver a preguntar»: abre la ficha', async () => {
  const p = await abrirConReloj(LUNES, [], undefined, { AXIOM_SIN_BURBUJA: '0' });
  try {
    const burbuja = await burbujaDe(p);
    await pedirACarlos(p, '09:00');
    await expect(en(burbuja, 'burbuja-siguiente')).toContainText('Dar seguimiento · P-001');
    await expect(en(burbuja, 'burbuja-falta')).toHaveText('en 1 h');
    await expect(en(burbuja, 'burbuja-mas-hora')).toHaveCount(0);
    await expect(en(burbuja, 'burbuja-hecho')).toHaveCount(0);
    // Un recordatorio propio, más cercano, sí trae sus dos botones.
    await ordenar(p, 'capturar', { texto: 'Llamar al taller', origen: 'manual', recordar: { dia: '2027-01-04', hora: '08:30' } });
    await expect(en(burbuja, 'burbuja-siguiente')).toContainText('Recordatorio · P-002');
    await expect(en(burbuja, 'burbuja-mas-hora')).toBeVisible();
    await expect(en(burbuja, 'burbuja-hecho')).toBeVisible();
  } finally { await p.cerrar(); }
});

test('AF01 «Lo hago yo» con alguien pendiente pide la fecha; AF05 al completar se propone la etapa lograda y lleva a ella', async () => {
  const p = await abrirConReloj(LUNES);
  try {
    const v = p.ventana;
    const { fichaId } = await pedirACarlos(p, '10:00');
    const proveedorId = (await consultar<{ proveedor: { id: string } }>(p, 'ficha', { fichaId })).proveedor.id;
    await ordenar(p, 'editarFicha', { fichaId, version: await versionDe(p, fichaId), campos: { proveedorId, etapaClave: 'credito' } });

    await irA(p, 'seguimiento');
    await en(v, 'seg-abrir').first().click();
    await expect(en(v, 'estado-ficha')).toHaveText('En espera');
    await expect(en(v, 'proponer-etapa')).toHaveCount(0);

    // AF01: sin fecha se rechaza y se dice qué falta; la ficha sigue En espera.
    await en(v, 'accion-lista').click();
    await en(v, 'a-accion').fill('Armar la carta yo');
    await en(v, 'accion-confirmar').click();
    await expect(en(v, 'acciones-fallas')).toHaveText('Elige cuándo lo harás o cuándo lo revisarás.');
    await expect(en(v, 'estado-ficha')).toHaveText('En espera');
    await en(v, 'a-fecha-hoy').click();
    await en(v, 'accion-confirmar').click();
    await expect(en(v, 'estado-ficha')).toHaveText('Lista');

    // AF05: al completar, la ficha propone marcar lograda su etapa y lleva al expediente con esa etapa abierta.
    await en(v, 'accion-completar').click();
    await en(v, 'accion-confirmar').click();
    await expect(en(v, 'estado-ficha')).toHaveText('Completada');
    await expect(en(v, 'proponer-etapa')).toContainText('¿Con esto se logró «Crédito» con Refacciones Ejemplo?');
    await en(v, 'proponer-etapa-ir').click();
    const panel = en(v, 'panel-etapa');
    await expect(panel).toHaveAttribute('data-etapa', 'credito');
    await expect(en(v, 'etapa-situacion')).toHaveText('Sin iniciar');
    // Nada se marcó solo.
    const etapas = (await consultar<{ etapas: { clave: string; situacion: string }[] }>(p, 'proveedor', { proveedorId })).etapas;
    expect(etapas.find((e) => e.clave === 'credito')!.situacion).toBe('sin_iniciar');
  } finally { await p.cerrar(); }
});
