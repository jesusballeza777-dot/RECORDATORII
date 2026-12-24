import { expect, test, type Locator, type Page } from '@playwright/test';
import type { DetalleFicha, ResultadoCapturar } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, ponerReloj, type Programa } from './ayuda';

// Auditoría de F05: lo corregido que se ve en la pantalla (docs/AUDITORIA-F05.md). Datos ficticios (18.3).
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const tramo = (v: Page, n: number) => x(v, 'tramo').nth(n);

async function ficha(p: Programa, texto: string): Promise<string> {
  const f = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto, origen: 'manual' })).fichaId;
  await ordenar(p, 'moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: 'Avanzar', planFecha: '2027-03-15' } });
  return f;
}
async function anotar(v: Page, desde: string, hasta: string, fichaId = ''): Promise<void> {
  await x(v, 'tiempo-anotar').click();
  await x(v, 'forma-desde').fill(desde);
  await x(v, 'forma-hasta').fill(hasta);
  await x(v, 'forma-ficha').selectOption(fichaId);
  await x(v, 'forma-guardar').click();
  await expect(x(v, 'tiempo-forma')).toHaveCount(0);
}

test('T152 (programa) un rato de madrugada no se cuenta dos veces; un tramo que pasa de la medianoche se corrige sin recortarlo; y al completar un pendiente se detiene su reloj', async () => {
  const p = await abrirConReloj('2027-03-15T23:30');
  try {
    const v = p.ventana;
    const f = await ficha(p, 'Inventario de fin de mes');
    // Lunes 23:30: el reloj empieza en la ficha. Martes 00:45: se detiene. Son 75 minutos, del lunes.
    await x(v, 'nav-abiertas').click();
    await x(v, 'ficha-1').click();
    await x(v, 'ficha-reloj-iniciar').click();
    await expect(x(v, 'reloj-en-marco')).toBeVisible();
    await ponerReloj(p, '2027-03-16T00:45');
    await x(v, 'ficha-reloj-detener').click();
    await expect(x(v, 'ficha-tiempo-dicho')).toHaveText('Reloj detenido: 1 h 15 min.');

    // Martes 9:00: se anota a mano 00:30–01:00. Se encima 15 minutos con el tramo que venía del lunes.
    await ponerReloj(p, '2027-03-16T09:00');
    await x(v, 'nav-rendimiento').click();
    await x(v, 'rendimiento-pestana-tiempo').click();
    await expect(x(v, 'tiempo')).toHaveAttribute('data-dia', '2027-03-16');
    await anotar(v, '00:30', '01:00', f);
    await expect(x(v, 'tiempo-real')).toHaveAttribute('data-min', '15');           // de los 30, 15 ya se contaron el lunes
    await expect(x(v, 'tiempo-traslape')).toHaveAttribute('data-min', '15');
    await expect(x(v, 'tiempo-encima-anterior')).toBeVisible();
    await expect(x(v, 'tiempo-encima-siguiente')).toHaveCount(0);
    await expect(tramo(v, 0)).toHaveAttribute('data-encima', 'si');
    // El lunes sigue con sus 75 minutos, y avisa que su tramo se encima con uno del martes.
    await x(v, 'tiempo-anterior').click();
    await expect(x(v, 'tiempo')).toHaveAttribute('data-dia', '2027-03-15');
    await expect(x(v, 'tiempo-real')).toHaveAttribute('data-min', '75');
    await expect(x(v, 'tiempo-traslape')).toHaveCount(0);
    await expect(x(v, 'tiempo-encima-siguiente')).toBeVisible();
    await expect(tramo(v, 0)).toHaveAttribute('data-encima', 'si');

    // Corregir ese tramo (23:30 a 00:45) cambiando solo la categoría: se guarda y conserva sus 75 minutos.
    await x(tramo(v, 0), 'tramo-corregir').click();
    await expect(x(v, 'forma-desde')).toHaveValue('23:30');
    await expect(x(v, 'forma-hasta')).toHaveValue('00:45');
    await x(v, 'forma-categoria').selectOption('reunion');
    await x(v, 'forma-guardar').click();
    await expect(x(v, 'tiempo-forma')).toHaveCount(0);
    await expect(tramo(v, 0)).toHaveAttribute('data-min', '75');
    await expect(x(v, 'tiempo-real')).toHaveAttribute('data-min', '75');

    // Un tramo que termina a la medianoche: de 22:00 a 00:00. Con el otro cubre de 22:00 a 00:45 = 165 minutos.
    await anotar(v, '22:00', '00:00');
    await expect(x(v, 'tramo')).toHaveCount(2);
    await expect(tramo(v, 0)).toHaveAttribute('data-min', '120');
    await expect(x(v, 'tiempo-real')).toHaveAttribute('data-min', '165');

    // Al completar un pendiente con el reloj corriendo, el reloj se detiene solo y el historial lo dice.
    await x(v, 'nav-abiertas').click();
    await x(v, 'ficha-1').click();
    await x(v, 'ficha-reloj-iniciar').click();
    await expect(x(v, 'reloj-en-marco')).toBeVisible();
    await ponerReloj(p, '2027-03-16T09:20');
    await ordenar(p, 'completar', { fichaId: f, version: (await consultar<DetalleFicha>(p, 'ficha', { fichaId: f })).ficha.version, resultado: 'Inventario cerrado' });
    await expect(x(v, 'reloj-en-marco')).toHaveCount(0);
    await x(v, 'nav-cerradas').click();
    await x(v, 'ficha-1').click();
    await expect(x(v, 'detalle-ficha')).toContainText('Se detuvo solo al cerrar el pendiente');
    await expect(x(v, 'tiempo-de-ficha')).toHaveAttribute('data-corriendo', 'no');
    await expect(x(v, 'ficha-tiempo-real')).toHaveAttribute('data-min', '110');     // 23:30 a 01:00 = 90, más 20 de hoy
  } finally { await p.cerrar(); }
});
