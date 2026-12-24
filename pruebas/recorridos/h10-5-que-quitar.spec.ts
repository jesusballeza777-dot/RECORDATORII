import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { LUNES_DE_SEMILLA, sembrar, type PuenteDeSemilla } from '../semilla';
import { abrirConReloj, consultar, irA, ordenar, ponerReloj, type Programa } from './ayuda';

/**
 * H10.5 · Decidir qué quitar (16.13): «lo que no se usó en 60 días se oculta o elimina».
 * El programa anota qué pantallas se abren y qué días; a los 60 días sugiere ocultar del menú las que no se abrieron.
 * Ocultar lo decide la persona, no borra nada y se deshace con una casilla.
 */
const FOTOS = process.env['AXIOM_FOTOS'];
const foto = async (pagina: Page, nombre: string): Promise<void> => {
  if (!FOTOS) return;
  await pagina.waitForTimeout(600);
  await pagina.locator('[data-prueba="uso"]').screenshot({ path: join(FOTOS, nombre) });
};
const dia = (n: number): string => {
  const d = new Date(`${LUNES_DE_SEMILLA}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** Lo consultado, sin la hora del reloj (que sigue corriendo entre una consulta y otra). */
const sinHora = (x: unknown): string => JSON.stringify(x, (clave, valor: unknown) => (clave === 'ahora' ? undefined : valor));
const fila = (p: Programa, parte: string) => p.ventana.locator(`[data-prueba="uso-fila-${parte}"]`);
const enMenu = (p: Programa, seccion: string) => p.ventana.locator(`[data-prueba="nav-${seccion}"]`);
const usoEnDisco = (p: Programa): { desde: string | null; partes: Record<string, { ultima: string; dias: string[] }> } =>
  JSON.parse(readFileSync(join(p.datos, 'uso.json'), 'utf8')) as never;
/** Abre Configuración desde otra pantalla, para que «Lo que usas» se lea de nuevo. */
const verUso = async (p: Programa): Promise<void> => {
  await irA(p, 'hoy');
  await irA(p, 'configuracion');
  await expect(p.ventana.locator('[data-prueba="uso-tabla"]')).toBeVisible();
};

test('T269 (programa) qué quitar: el día 1 solo anota; el día 60 sugiere ocultar lo que no se abrió, y ocultar no borra nada y se deshace', async () => {
  test.setTimeout(180_000);
  let p = await abrirConReloj(`${LUNES_DE_SEMILLA}T09:00`);
  try {
    const puente: PuenteDeSemilla = { ordenar: (nombre, entrada) => ordenar(p, nombre, entrada), consultar: (nombre, entrada) => consultar(p, nombre, entrada) };
    await sembrar(puente);
    await ordenar(p, 'guardarNota', { texto: 'Preguntar por el descuento de balatas en la visita' });

    // --- Día 1: se abren Hoy (sola), Plan (con su pestaña de Proyecciones) y Crédito. ---
    await irA(p, 'plan');
    await p.ventana.locator('[role="tab"]', { hasText: 'Proyecciones' }).click();
    await irA(p, 'credito');
    await verUso(p);
    const estado = (): Locator => p.ventana.locator('[data-prueba="uso-estado"]');
    await expect(estado()).toContainText('Llevas 1 día anotado. Faltan 59 para saber qué no usas (se necesitan 60).');
    await expect(p.ventana.locator('[data-prueba="uso-ocultar-sugeridas"]')).toHaveCount(0);
    await expect(p.ventana.locator('[data-prueba="uso-sin-abrir"]')).toHaveCount(0);
    await expect(fila(p, 'plan').locator('[data-prueba="uso-ultima"]')).toHaveText('Hoy');
    await expect(fila(p, 'plan').locator('[data-prueba="uso-dias"]')).toHaveText('1 día');
    await expect(fila(p, 'piloto').locator('[data-prueba="uso-ultima"]')).toHaveText('Sin abrir');
    await expect(fila(p, 'piloto')).toHaveAttribute('data-sugerencia', 'esperar');
    // Las que no se pueden ocultar no traen casilla.
    for (const fija of ['hoy', 'avisos', 'bandeja', 'abiertas', 'bitacora', 'configuracion', 'diagnostico']) {
      await expect(fila(p, fija)).toContainText('Siempre visible');
      await expect(p.ventana.locator(`[data-prueba="uso-ver-${fija}"]`)).toHaveCount(0);
    }
    await expect(p.ventana.locator('[data-prueba^="uso-ver-"]')).toHaveCount(9);
    // La tabla lista las pantallas en el mismo orden que el menú, de arriba abajo.
    const delMenu = await p.ventana.locator('.lateral-boton').evaluateAll((b) => b.map((x) => (x.getAttribute('data-prueba') ?? '').replace('nav-', '')));
    const deLaTabla = await p.ventana.locator('[data-prueba="uso-tabla"] tbody tr').evaluateAll((f) => f.map((x) => (x.getAttribute('data-prueba') ?? '').replace('uso-fila-', '')));
    expect(deLaTabla).toEqual(delMenu);
    expect(delMenu).toHaveLength(16);
    // Las pestañas también se anotan (solo informan).
    await p.ventana.locator('[data-prueba="uso-otras"] summary').click();
    await expect(fila(p, 'plan:proyecciones')).toContainText('Hoy');
    await expect(fila(p, 'plan:informes')).toContainText('Sin abrir');
    await foto(p.ventana, 'h10-5-dia-1.png');
    // En el disco: nombres de pantallas y días. Nada más.
    const disco = usoEnDisco(p);
    expect(disco.desde).toBe(LUNES_DE_SEMILLA);
    expect(Object.keys(disco.partes).sort()).toEqual(['configuracion', 'credito', 'hoy', 'plan', 'plan:objetivos', 'plan:proyecciones']);
    expect(Object.values(disco.partes).every((x) => x.ultima === LUNES_DE_SEMILLA && x.dias.length === 1)).toBe(true);
    expect(readFileSync(join(p.datos, 'uso.json'), 'utf8')).not.toMatch(/Balatas|proveedor|T\d\d:|P-0/i);

    // --- Día 59 del registro: todavía no se puede decir «no se usó en 60 días». ---
    await ponerReloj(p, `${dia(58)}T09:00`);
    await verUso(p);
    await expect(estado()).toContainText('Llevas 59 días anotados. Falta 1 para saber qué no usas (se necesitan 60).');
    await expect(p.ventana.locator('[data-prueba="uso-ocultar-sugeridas"]')).toHaveCount(0);

    // --- Día 60: Plan y Crédito se abrieron hace 59 días (se conservan); las otras siete nunca. ---
    await ponerReloj(p, `${dia(59)}T09:00`);
    await verUso(p);
    await expect(estado()).toContainText('En 60 días no abriste Seguimiento, Agenda, Rendimiento, Archivo, Notas, Proveedores ni Piloto.');
    await expect(p.ventana.locator('[data-prueba="uso-sin-abrir"]')).toHaveCount(7);
    await expect(fila(p, 'plan')).toHaveAttribute('data-sugerencia', 'conservar');
    await expect(fila(p, 'plan').locator('[data-prueba="uso-ultima"]')).toHaveText('Hace 59 días');
    await expect(fila(p, 'hoy').locator('[data-prueba="uso-dias"]')).toHaveText('3 días');
    await foto(p.ventana, 'h10-5-dia-60.png');
    // Sugerir no es quitar: el menú sigue completo hasta que la persona decide.
    await expect(p.ventana.locator('.lateral-boton')).toHaveCount(16);
    const notasAntes = sinHora(await consultar(p, 'notas', {}));
    const fichasAntes = sinHora(await consultar(p, 'fichas', { grupo: 'abiertas' }));
    expect(notasAntes).toContain('descuento de balatas');
    await p.ventana.locator('[data-prueba="uso-ocultar-sugeridas"]').click();
    await expect(p.ventana.locator('.lateral-boton')).toHaveCount(9);
    for (const s of ['cerradas', 'proveedores', 'notas', 'seguimiento', 'agenda', 'piloto', 'rendimiento']) {
      await expect(enMenu(p, s)).toHaveCount(0);
      await expect(p.ventana.locator(`[data-prueba="uso-ver-${s}"]`)).not.toBeChecked();
    }
    await expect(enMenu(p, 'plan')).toBeVisible();
    await expect(estado()).toContainText('Llevas 60 días anotados. No hay nada que sugerir');
    await foto(p.ventana, 'h10-5-ocultas.png');

    // --- Ocultar no borra: los datos son los mismos y la pantalla sigue a un atajo y en el buscador. ---
    expect(sinHora(await consultar(p, 'notas', {}))).toBe(notasAntes);
    expect(sinHora(await consultar(p, 'fichas', { grupo: 'abiertas' }))).toBe(fichasAntes);
    await p.ventana.keyboard.press('Alt+n');
    await expect(p.ventana.locator('[data-prueba="titulo-notas"]')).toBeVisible();
    await expect(enMenu(p, 'notas')).toHaveAttribute('aria-current', 'page');          // mientras está abierta, se ve en el menú
    await p.ventana.keyboard.press('Alt+1');
    await expect(enMenu(p, 'notas')).toHaveCount(0);
    await p.ventana.keyboard.press('Control+k');
    await p.ventana.locator('[data-prueba="buscador"]').fill('Seguimiento');
    await p.ventana.locator('[data-prueba="accion-seguimiento"]').click();
    await expect(enMenu(p, 'seguimiento')).toHaveAttribute('aria-current', 'page');

    // --- Se deshace con una casilla. Notas se abrió hoy: ya no se sugiere. ---
    await verUso(p);
    await expect(fila(p, 'notas').locator('[data-prueba="uso-ultima"]')).toHaveText('Hoy');
    await p.ventana.locator('[data-prueba="uso-ver-notas"]').check();
    await expect(enMenu(p, 'notas')).toBeVisible();
    await expect(p.ventana.locator('.lateral-boton')).toHaveCount(10);

    // --- La Bitácora lo cuenta con palabras: qué pantallas se ocultaron, con el nombre que tienen en el menú. ---
    await irA(p, 'bitacora');
    const bitacora = p.ventana.locator('main');
    await expect(bitacora).toContainText('Menú');
    await expect(bitacora).toContainText('Seguimiento, Agenda, Rendimiento, Archivo, Notas, Proveedores, Piloto');
    await expect(bitacora).toContainText('Pantallas ocultas: Seguimiento, Agenda, Rendimiento, Archivo, Notas, Proveedores, Piloto → Seguimiento, Agenda, Rendimiento, Archivo, Proveedores, Piloto');
    await expect(bitacora).not.toContainText(/\bmenu\b|ocultas:? ?\[/);

    // --- Al cerrar y abrir el programa, el menú y lo anotado siguen igual. Un día después, Plan cumple 60 días sin abrirse. ---
    const datos = p.datos;
    await p.cerrar({ conservarDatos: true });
    p = await abrirConReloj(`${dia(60)}T09:00`, [], datos);
    await expect(p.ventana.locator('.lateral-boton')).toHaveCount(10);
    await expect(enMenu(p, 'piloto')).toHaveCount(0);
    await verUso(p);
    await expect(estado()).toContainText('En 60 días no abriste Crédito ni Plan.');
    await expect(fila(p, 'plan').locator('[data-prueba="uso-ultima"]')).toHaveText('Hace 60 días');
    await expect(p.ventana.locator('[data-prueba="uso-ocultar-sugeridas"]')).toHaveText('Ocultar las 2 del menú');
    expect(usoEnDisco(p).desde).toBe(LUNES_DE_SEMILLA);
    // El primer día ya salió de la ventana de 60: el archivo no crece sin fin.
    expect(usoEnDisco(p).partes['hoy']?.dias).toEqual([dia(58), dia(59), dia(60)]);
  } finally { await p.cerrar(); }
});

test('T270 (programa) qué quitar: abrir pantallas no deja renglones en la Bitácora, y con el archivo de uso dañado el programa abre igual', async () => {
  let p = await abrirConReloj(`${LUNES_DE_SEMILLA}T09:00`);
  try {
    const antes = sinHora(await consultar(p, 'bitacora'));
    for (const s of ['plan', 'notas', 'credito', 'rendimiento', 'agenda']) await irA(p, s);
    await verUso(p);
    await expect(fila(p, 'plan').locator('[data-prueba="uso-ultima"]')).toHaveText('Hoy');
    // Seis pantallas abiertas y la Bitácora está idéntica: el historial es del trabajo, no de los clics.
    expect(sinHora(await consultar(p, 'bitacora'))).toBe(antes);
    expect(Object.keys(usoEnDisco(p).partes).sort()).toEqual(['agenda', 'configuracion', 'credito', 'hoy', 'notas', 'plan', 'plan:objetivos', 'rendimiento', 'rendimiento:indicadores']);
    const datos = p.datos;
    await p.cerrar({ conservarDatos: true });
    // El archivo se daña (o alguien lo borra): se empieza a contar de nuevo, sin avisos de error.
    writeFileSync(join(datos, 'uso.json'), '{ esto ya no es un registro', 'utf8');
    p = await abrirConReloj(`${dia(1)}T09:00`, [], datos);
    await verUso(p);
    await expect(p.ventana.locator('[data-prueba="uso-estado"]')).toContainText('Llevas 1 día anotado.');
    await expect(fila(p, 'plan').locator('[data-prueba="uso-ultima"]')).toHaveText('Sin abrir');
    await expect(p.ventana.locator('[role="alert"]')).toHaveCount(0);
    expect(usoEnDisco(p).desde).toBe(dia(1));
  } finally { await p.cerrar(); }
});
