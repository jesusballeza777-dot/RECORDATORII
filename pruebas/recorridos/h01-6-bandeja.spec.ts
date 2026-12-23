import { expect, test } from '@playwright/test';
import type { DetalleFicha, FichaResumen } from '../../src/compartido/tipos';
import { abrirEnBandeja, capturar, consultar, ordenar } from './ayuda';

const estadoDe = async (p: Parameters<typeof consultar>[0], texto: string) => {
  const [f] = await consultar<FichaResumen[]>(p, 'buscar', { texto, exacto: false });
  return f ? (await consultar<DetalleFicha>(p, 'ficha', { fichaId: f.id })).ficha : null;
};

test('H01.6 la Bandeja vacia lo dice y el contador no aparece', async () => {
  const p = await abrirEnBandeja();
  try {
    await expect(p.ventana.locator('[data-prueba="titulo-bandeja"]')).toHaveText('Bandeja');
    await expect(p.ventana.locator('[data-prueba="bandeja-vacia"]')).toBeVisible();
    await expect(p.ventana.locator('[data-prueba="cuenta-bandeja"]')).toHaveCount(0);
  } finally {
    await p.cerrar();
  }
});

test('H01.6 clasificar tres capturas solo con el teclado: lo hago yo, ya quedo y no procede', async () => {
  const p = await abrirEnBandeja();
  try {
    await capturar(p, 'Pedir carta a Carlos');
    await capturar(p, 'Confirmar horario del taller');
    await capturar(p, 'Folleto que ya no aplica');
    const v = p.ventana;
    await expect(v.locator('[data-prueba="titulo-bandeja"]')).toHaveText('Bandeja · 3 sin clasificar');
    await expect(v.locator('[data-prueba="cuenta-bandeja"]')).toHaveText('3');
    // Lo mas antiguo primero.
    await expect(v.locator('.lista-fichas strong')).toHaveText(['P-001', 'P-002', 'P-003']);
    await expect(v.locator('#titulo-clasificar')).toHaveText('¿Qué es P-001?');

    // 1 = Lo hago yo. Sin datos: dice lo que falta y no guarda.
    await v.locator('[data-prueba="clasificar"]').focus();
    await v.keyboard.press('1');
    await expect(v.locator('[data-prueba="b-accion"]')).toBeFocused();
    await v.keyboard.press('Enter');
    await expect(v.locator('[data-prueba="bandeja-fallas"]')).toContainText('Escribe qué sigue.');
    await expect(v.locator('[data-prueba="bandeja-fallas"]')).toContainText('Elige cuándo lo harás o cuándo lo revisarás.');
    expect((await estadoDe(p, 'carta'))?.estado).toBe('bandeja');

    await v.keyboard.type('Llamar a Carlos');
    await v.locator('[data-prueba="b-fecha-manana"]').focus();
    await v.keyboard.press('Space');
    await v.locator('[data-prueba="b-accion"]').focus();
    await v.keyboard.press('Enter');
    await expect(v.locator('#titulo-clasificar')).toHaveText('¿Qué es P-002?');     // "y seguir"
    const lista = await estadoDe(p, 'carta');
    expect(lista).toMatchObject({ estado: 'lista', siguienteAccion: 'Llamar a Carlos' });
    expect(lista?.planFecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    // 4 = Ya quedo (T25): una sola accion, el resultado es opcional.
    await v.keyboard.press('4');
    await v.keyboard.press('Enter');
    await expect(v.locator('#titulo-clasificar')).toHaveText('¿Qué es P-003?');
    expect((await estadoDe(p, 'horario'))?.estado).toBe('completada');

    // 5 = No procede: pide motivo.
    await v.keyboard.press('5');
    await v.keyboard.press('Enter');
    await expect(v.locator('[data-prueba="bandeja-fallas"]')).toHaveText('Escribe el motivo.');
    await v.keyboard.type('Ya no aplica');
    await v.keyboard.press('Enter');
    await expect(v.locator('[data-prueba="bandeja-vacia"]')).toBeVisible();
    expect(await estadoDe(p, 'Folleto')).toMatchObject({ estado: 'cancelada', motivoCierre: 'Ya no aplica' });
    await expect(v.locator('[data-prueba="cuenta-bandeja"]')).toHaveCount(0);
  } finally {
    await p.cerrar();
  }
});

test('T25 (programa) una ficha que exige validacion no se cierra desde la Bandeja', async () => {
  const p = await abrirEnBandeja();
  try {
    await capturar(p, 'Revisar contrato de servicio');
    const [f] = await consultar<FichaResumen[]>(p, 'buscar', { texto: 'contrato', exacto: false });
    await ordenar(p, 'editarFicha', { fichaId: f!.id, version: 1, campos: { requiereValidacion: true } });
    await p.ventana.locator('[data-prueba="destino-completada"]').click();
    await p.ventana.locator('[data-prueba="clasificar-y-seguir"]').click();
    await expect(p.ventana.locator('[data-prueba="bandeja-fallas"]')).toHaveText('Este resultado se revisa antes de cerrar.');
    expect((await estadoDe(p, 'contrato'))?.estado).toBe('bandeja');
  } finally {
    await p.cerrar();
  }
});

test('H01.6 las flechas cambian de ficha y los numeros no se disparan al escribir', async () => {
  const p = await abrirEnBandeja();
  try {
    await capturar(p, 'Primera captura');
    await capturar(p, 'Segunda captura');
    const v = p.ventana;
    await v.locator('[data-prueba="clasificar"]').focus();
    await v.keyboard.press('ArrowDown');
    await expect(v.locator('#titulo-clasificar')).toHaveText('¿Qué es P-002?');
    await v.keyboard.press('ArrowUp');
    await expect(v.locator('#titulo-clasificar')).toHaveText('¿Qué es P-001?');
    await v.keyboard.press('1');
    await v.keyboard.type('Pedir 45 piezas');                 // el 4 y el 5 son texto aqui
    await expect(v.locator('[data-prueba="b-accion"]')).toHaveValue('Pedir 45 piezas');
    await expect(v.locator('[data-prueba="destino-lista"]')).toHaveAttribute('aria-pressed', 'true');
  } finally {
    await p.cerrar();
  }
});
