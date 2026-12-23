import { expect, test } from '@playwright/test';
import type { ResultadoCapturar } from '../../src/compartido/tipos';
import { abrirConReloj, ordenar, ponerReloj, windowsFalla, type Programa } from './ayuda';

async function planeada(p: Programa, texto: string, dia: string): Promise<string> {
  const c = await ordenar<ResultadoCapturar>(p, 'capturar', { texto, origen: 'manual' });
  await ordenar(p, 'moverEstado', { fichaId: c.fichaId, version: 1, destino: 'lista', datos: { siguienteAccion: `Hacer: ${texto}`, planFecha: dia } });
  return c.fichaId;
}

test('H01.9 Hoy vacio dice que no hay nada urgente y cual es la siguiente revision', async () => {
  const p = await abrirConReloj('2027-01-07T15:00');
  try {
    const v = p.ventana;
    await expect(v.locator('[data-prueba="titulo-hoy"]')).toBeVisible();        // AXIOM abre en Hoy
    await expect(v.locator('[data-prueba="fecha-hoy"]')).toHaveText('Jueves 7 de enero de 2027 · 15:00');
    await expect(v.locator('[data-prueba="hoy-vacio"]')).toHaveText('Nada urgente. No hay revisiones programadas.');
    await ordenar(p, 'capturar', { texto: 'Con recordatorio', origen: 'manual', recordar: { dia: '2027-01-07', hora: '16:00' } });
    await expect(v.locator('[data-prueba="hoy-vacio"]')).toHaveText('Nada urgente. Tu siguiente revisión es P-001, hoy 16:00.');
  } finally {
    await p.cerrar();
  }
});

test('H01.9 las excepciones van arriba y los contadores coinciden con lo que abren', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const urgente = await planeada(p, 'Carta de crédito', '2027-01-04');
    await ordenar(p, 'fijarLimite', { fichaId: urgente, version: 2, limite: { tipo: 'instante', dia: '2027-01-04', hora: '09:00' } });
    await ordenar(p, 'programarRevision', { fichaId: urgente, motivo: 'manual', cuando: { dia: '2027-01-04', hora: '09:30' } });
    await ordenar(p, 'capturar', { texto: 'Llamar al taller', origen: 'manual', recordar: { dia: '2027-01-04', hora: '09:45' } });
    await planeada(p, 'Revisar precios', '2027-01-04');
    await planeada(p, 'Ordenar contratos', '2027-01-04');
    await planeada(p, 'Pendiente viejo', '2027-01-02');
    await ordenar(p, 'capturar', { texto: 'Sin clasificar', origen: 'manual' });
    await ponerReloj(p, '2027-01-04T10:00');

    const v = p.ventana;
    const numero = async (nombre: string) => Number(await v.locator(`[data-prueba="contador-${nombre}"] strong`).innerText());
    // Excepciones arriba: primero el limite vencido (con sus dos motivos en una sola fila), luego la revision.
    const filas = v.locator('[data-prueba="hoy-intervenir"] > li');
    await expect(filas).toHaveCount(2);
    await expect(filas.nth(0)).toContainText('P-001');
    await expect(filas.nth(0)).toContainText('Venció el límite (hoy 09:00)');
    await expect(filas.nth(0)).toContainText('Toca dar seguimiento (hoy 09:30)');
    await expect(filas.nth(1)).toContainText('P-002');

    // Cada contador es el largo de su lista.
    expect(await numero('intervenir')).toBe(await filas.count());
    expect(await numero('planeadas')).toBe(await v.locator('[data-prueba="hoy-planeadas"] > li').count());
    expect(await numero('anteriores')).toBe(await v.locator('[data-prueba="hoy-anteriores"] > li').count());
    expect([await numero('intervenir'), await numero('planeadas'), await numero('anteriores')]).toEqual([2, 2, 1]);

    // Bandeja y Avisos abren su pantalla, con el mismo numero.
    const enBandeja = await numero('bandeja');
    const enAvisos = await numero('avisos');
    await v.locator('[data-prueba="contador-bandeja"]').click();
    await expect(v.locator('[data-prueba="titulo-bandeja"]')).toHaveText(`Bandeja · ${enBandeja} sin clasificar`);
    await expect(v.locator('.lista-fichas > li')).toHaveCount(enBandeja);
    await v.locator('[data-prueba="nav-hoy"]').click();
    await v.locator('[data-prueba="contador-avisos"]').click();
    await expect(v.locator('[data-prueba="titulo-avisos"]')).toHaveText(`Avisos · ${enAvisos} sin atender`);
    await expect(v.locator('[data-prueba="avisos"] > li')).toHaveCount(enAvisos);
    // Y coinciden con los de la barra lateral.
    await expect(v.locator('[data-prueba="cuenta-bandeja"]')).toHaveText(String(enBandeja));
    await expect(v.locator('[data-prueba="cuenta-avisos"]')).toHaveText(String(enAvisos));

    // Desde Hoy se abre la ficha.
    await v.locator('[data-prueba="nav-hoy"]').click();
    await v.locator('[data-prueba="hoy-ficha-1"]').click();
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toContainText('P-001');
  } finally {
    await p.cerrar();
  }
});

test('H01.9 el buscador (Ctrl + K) encuentra por texto y por numero y abre la ficha', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    await ordenar(p, 'capturar', { texto: 'Pedir carta a Carlos', origen: 'manual' });
    await ordenar(p, 'capturar', { texto: 'Adjunto lista de precios vigente', origen: 'correo' });
    const v = p.ventana;
    await v.locator('body').click();
    await v.keyboard.press('Control+k');
    await expect(v.locator('[data-prueba="buscador"]')).toBeFocused();
    await v.keyboard.type('precios');
    await expect(v.locator('[data-prueba="resultados"] button')).toHaveCount(1);
    await expect(v.locator('[data-prueba="resultado-2"]')).toContainText('P-002');
    await v.keyboard.press('Enter');
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toHaveText('P-002');
    await expect(v.locator('[data-prueba="buscador"]')).toHaveValue('');

    await v.keyboard.press('Control+k');
    await v.keyboard.type('p-001');
    await expect(v.locator('[data-prueba="resultado-1"]')).toBeVisible();
    await v.keyboard.press('Escape');
    await expect(v.locator('[data-prueba="resultados"]')).toHaveCount(0);
    await v.locator('[data-prueba="buscador"]').fill('no existe esto');
    await expect(v.locator('[data-prueba="sin-resultados"]')).toHaveText('Ninguna ficha coincide.');
  } finally {
    await p.cerrar();
  }
});

test('T33 (programa, simulado) si Windows no muestra los avisos, Hoy lo dice con los pasos para activarlos', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    await expect(p.ventana.locator('[data-prueba="franja-avisos"]')).toHaveCount(0);
    await ordenar(p, 'capturar', { texto: 'Aviso rechazado', origen: 'manual', recordar: { dia: '2027-01-04', hora: '09:00' } });
    await windowsFalla(p, true);
    await ponerReloj(p, '2027-01-04T09:00');
    const franja = p.ventana.locator('[data-prueba="franja-avisos"]');
    await expect(franja).toContainText('Windows no está mostrando los avisos de AXIOM.');
    await expect(franja).toContainText('Notificaciones');
    await franja.getByRole('button').click();
    await expect(p.ventana.getByRole('heading', { name: 'Estado del programa' })).toBeVisible();
  } finally {
    await p.cerrar();
  }
});
