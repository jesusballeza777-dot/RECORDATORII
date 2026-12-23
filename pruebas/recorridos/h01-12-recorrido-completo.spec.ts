import { expect, test } from '@playwright/test';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Bandeja, CentroDeAvisos, DetalleFicha, FichaResumen, ListaDeFichas } from '../../src/compartido/tipos';
import {
  abrirCaptura, abrirConReloj, avanzarReloj, avisosEnPC, capturaCerrada, consultar, elegirArchivoEnDialogo, elegirEnDialogo, esperarSalida,
  pulsarAviso, reabrir, type Programa,
} from './ayuda';

const FRASE = 'recorrido-completo-2027';
const visibles = (p: Programa) => p.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((v) => v.isVisible()).length);

/**
 * Recorrido completo de F01 (H01.12), de principio a fin como lo haria Francisco, sobre el programa
 * compilado con reloj controlado y un "Windows" simulado. Sigue la puerta de salida del apartado 16.3:
 * el recordatorio llega con la ventana cerrada; tras reiniciar, lo atrasado sale una vez; una ficha se
 * captura, se reinicia, se localiza y se cierra sin duplicados; un respaldo se restaura y coincide.
 */
test('F01 recorrido completo: capturar, aviso con la ventana cerrada, reiniciar, localizar, cerrar, respaldar y restaurar', async () => {
  test.setTimeout(120_000);
  const carpeta = mkdtempSync(join(tmpdir(), 'axiom-respaldos-'));
  let p = await abrirConReloj('2027-01-04T08:00');
  try {
    // 1. Captura rapida con recordatorio a 3 minutos. Enter guarda y la ventana se cierra sola.
    let c = await abrirCaptura(p);
    await c.locator('[data-prueba="captura-texto"]').fill('Pedir carta de condiciones al proveedor ficticio');
    await c.locator('[data-prueba="recordarme"]').getByText('otra fecha').click();
    await c.locator('[data-prueba="cap-hoy"]').click();
    await c.locator('[data-prueba="cap-hora"]').fill('08:03');
    await c.locator('[data-prueba="captura-texto"]').press('Enter');
    await expect(c.locator('[data-prueba="captura-guardado"]')).toHaveText('Guardado P-001');
    await capturaCerrada(p);
    // Una segunda captura, con recordatorio para la tarde, que se quedara sin atender.
    c = await abrirCaptura(p);
    await c.locator('[data-prueba="captura-texto"]').fill('Confirmar horario del taller');
    await c.locator('[data-prueba="recordarme"]').getByText('hoy 16:00').click();
    await c.locator('[data-prueba="captura-texto"]').press('Enter');
    await expect(c.locator('[data-prueba="captura-guardado"]')).toHaveText('Guardado P-002');

    // 2. Se cierra la ventana con la X. A los 3 minutos llega UN aviso.
    await p.app.evaluate(({ BrowserWindow }) => { for (const v of BrowserWindow.getAllWindows()) v.close(); });
    await expect.poll(() => visibles(p)).toBe(0);
    await avanzarReloj(p, 3);
    await expect.poll(async () => (await avisosEnPC(p)).length).toBe(1);
    expect((await avisosEnPC(p))[0]).toMatchObject({ numero: 'P-001', motivos: ['Toca dar seguimiento'], atrasado: false });
    await avanzarReloj(p, 5);
    expect(await avisosEnPC(p)).toHaveLength(1);

    // 3. Se apaga la PC (Salir) y se enciende al dia siguiente: AXIOM arranca oculto con Windows.
    await p.cerrar({ conservarDatos: true });
    p = await abrirConReloj('2027-01-05T09:10', ['--oculto'], p.datos);
    expect(await visibles(p)).toBe(0);
    // Lo atrasado sale una vez: el recordatorio de las 16:00 de ayer, y el repaso con lo que sigue sin atender.
    await expect.poll(async () => (await avisosEnPC(p)).length).toBe(1);
    const repaso = (await avisosEnPC(p))[0]!;
    expect(repaso).toMatchObject({ fichaId: null, titulo: 'AXIOM: buenos días' });
    await avanzarReloj(p, 2);
    await avanzarReloj(p, 2);
    expect(await avisosEnPC(p)).toHaveLength(1);
    expect((await consultar<CentroDeAvisos>(p, 'avisos')).avisos.map((a) => [a.numero, a.atrasado])).toEqual([[1, false], [2, true]]);

    // 4. Clic en el aviso: se abre el centro de avisos. Se localiza la ficha con el buscador.
    await pulsarAviso(p, 'resumen', 'abrir');
    await expect.poll(() => visibles(p)).toBe(1);
    const v = p.ventana;
    await expect(v.locator('[data-prueba="titulo-avisos"]')).toHaveText('Avisos · 2 sin atender');
    await v.locator('body').click();
    await v.keyboard.press('Control+k');
    await v.keyboard.type('carta condiciones');
    await expect(v.locator('[data-prueba="resultados"] button')).toHaveCount(1);
    await v.keyboard.press('Enter');
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toHaveText('P-001');
    await expect(v.locator('[data-prueba="texto-original"]')).toContainText('Pedir carta de condiciones al proveedor ficticio');

    // 5. Se clasifica en la Bandeja (lo hago yo) y se cierra con una nota desde la ficha.
    await v.locator('[data-prueba="nav-bandeja"]').click();
    await expect(v.locator('#titulo-clasificar')).toHaveText('¿Qué es P-001?');
    await v.locator('[data-prueba="clasificar"]').focus();
    await v.keyboard.press('1');
    await v.keyboard.type('Llamar y pedir la carta firmada');
    await v.locator('[data-prueba="b-fecha-hoy"]').click();
    await v.locator('[data-prueba="b-accion"]').focus();
    await v.keyboard.press('Enter');
    await expect(v.locator('#titulo-clasificar')).toHaveText('¿Qué es P-002?');
    await v.locator('[data-prueba="nav-hoy"]').click();
    await expect(v.locator('[data-prueba="hoy-intervenir"] > li')).toHaveCount(2);
    await v.locator('[data-prueba="hoy-ficha-1"]').click();
    await v.locator('[data-prueba="accion-completar"]').click();
    await v.locator('[data-prueba="a-nota"]').fill('Carta recibida por correo');
    await v.locator('[data-prueba="accion-confirmar"]').click();
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Completada');

    // Sin duplicados: una sola P-001, cerrada una vez, y su aviso ya no cuenta.
    const cerradas = (await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'cerradas' })).fichas;
    expect(cerradas.map((f: FichaResumen) => [f.numero, f.estado])).toEqual([[1, 'completada']]);
    const d = await consultar<DetalleFicha>(p, 'ficha', { fichaId: cerradas[0]!.id });
    expect(d.historial.filter((e) => e.tipo === 'completada')).toHaveLength(1);
    expect(d.historial.filter((e) => e.tipo === 'capturada')).toHaveLength(1);
    await expect(v.locator('[data-prueba="cuenta-avisos"]')).toHaveText('1');

    // 6. Respaldo cifrado y restauracion: lo hecho despues del respaldo desaparece y queda en la copia.
    await v.locator('[data-prueba="nav-configuracion"]').click();
    await elegirEnDialogo(p, carpeta);
    await v.locator('[data-prueba="cfg-carpeta-elegir"]').click();
    await v.locator('[data-prueba="cfg-respaldo-guardar"]').click();
    await expect(v.locator('[data-prueba="cfg-respaldo-guardado"]')).toBeVisible();
    await v.locator('[data-prueba="resp-frase-abrir"]').click();
    await v.locator('[data-prueba="resp-frase-1"]').fill(FRASE);
    await v.locator('[data-prueba="resp-frase-2"]').fill(FRASE);
    await v.locator('[data-prueba="resp-frase-guardar"]').click();
    // El primer respaldo sale solo. Mientras se escribe se llama «.parcial»: se espera al archivo ya terminado.
    const terminados = (): string[] => readdirSync(carpeta).filter((n) => n.endsWith('.axbk'));
    await expect.poll(terminados).toHaveLength(1);
    const archivo = join(carpeta, terminados()[0]!);
    const alRespaldar = await consultar<DetalleFicha>(p, 'ficha', { fichaId: cerradas[0]!.id });

    c = await abrirCaptura(p);
    await c.locator('[data-prueba="captura-texto"]').fill('Captura posterior al respaldo');
    await c.locator('[data-prueba="captura-texto"]').press('Enter');
    await expect(c.locator('[data-prueba="captura-guardado"]')).toHaveText('Guardado P-003');

    await v.locator('[data-prueba="resp-restaurar-abrir"]').click();
    await elegirArchivoEnDialogo(p, archivo);
    await v.locator('[data-prueba="resp-archivo-elegir"]').click();
    await v.locator('[data-prueba="resp-frase-r"]').fill(FRASE);
    await v.locator('[data-prueba="resp-restaurar"]').click();
    await esperarSalida(p);

    p = await reabrir(p.datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-01-05T09:40' });
    const todas = [
      ...(await consultar<Bandeja>(p, 'bandeja')).fichas,
      ...(await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'abiertas' })).fichas,
      ...(await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'cerradas' })).fichas,
    ].map((f) => f.numero).sort();
    expect(todas).toEqual([1, 2]);                                                // P-003 no existia en el respaldo
    const restaurada = await consultar<DetalleFicha>(p, 'ficha', { fichaId: cerradas[0]!.id });
    expect(restaurada.ficha).toEqual(alRespaldar.ficha);                          // coincide
    expect(restaurada.historial).toEqual(alRespaldar.historial);
    expect(restaurada.evidencias).toEqual(alRespaldar.evidencias);
    expect(readdirSync(join(p.datos, 'copias-antes-de-restaurar')).filter((n) => n.endsWith('.db'))).toHaveLength(1);
  } finally {
    await p.cerrar();
    rmSync(carpeta, { recursive: true, force: true });
  }
});
