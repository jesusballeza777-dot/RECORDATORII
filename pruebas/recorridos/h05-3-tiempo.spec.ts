import { expect, test, type Locator, type Page } from '@playwright/test';
import type { ResultadoCapturar } from '../../src/compartido/tipos';
import { abrirConReloj, ordenar, ponerReloj, type Programa } from './ayuda';

// H05.3 · Registro de tiempo por bloque: iniciar, detener y corregir, visto en el programa abierto. Datos ficticios (18.3).
// Los números son los del caso 8A de docs/CASOS-F05.md.
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const D = '2027-03-15';

async function ficha(p: Programa, texto: string): Promise<string> {
  const f = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto, origen: 'manual' })).fichaId;
  await ordenar(p, 'moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: 'Avanzar', planFecha: D } });
  return f;
}
/** Vuelve a pedir la pantalla (después de mover el reloj de la prueba). */
async function refrescar(v: Page): Promise<void> {
  await x(v, 'rendimiento-pestana-indicadores').click();
  await x(v, 'rendimiento-pestana-tiempo').click();
  await x(v, 'tiempo').waitFor();
}
async function anotar(v: Page, desde: string, hasta: string, categoria: string, fichaId = ''): Promise<void> {
  await x(v, 'tiempo-anotar').click();
  await x(v, 'forma-desde').fill(desde);
  await x(v, 'forma-hasta').fill(hasta);
  await x(v, 'forma-categoria').selectOption(categoria);
  await x(v, 'forma-ficha').selectOption(fichaId);
  await x(v, 'forma-guardar').click();
  await expect(x(v, 'tiempo-forma')).toHaveCount(0);
}
const tramo = (v: Page, n: number) => x(v, 'tramo').nth(n);

test('T132 (programa) registro de tiempo: sin tramos dice «Sin registro»; anotar, corregir, anular y el reloj dan las cifras hechas a mano, y lo encimado se cuenta una vez', async () => {
  const p = await abrirConReloj(`${D}T08:00`);
  try {
    const v = p.ventana;
    await x(v, 'nav-rendimiento').click();
    await x(v, 'rendimiento-pestana-tiempo').click();
    await expect(x(v, 'rendimiento-titulo')).toHaveText('Rendimiento · Tiempo');

    // Caso 8C · sin datos: «Sin registro», «Sin plan» y sin comparación. Nunca «0 min».
    await expect(x(v, 'tiempo')).toHaveAttribute('data-dia', D);
    await expect(x(v, 'tiempo-real')).toHaveAttribute('data-min', 'sin-registro');
    await expect(x(v, 'tiempo-real').locator('.indicador-cifra')).toHaveText('Sin registro');
    await expect(x(v, 'tiempo-planeado').locator('.indicador-cifra')).toHaveText('Sin plan');
    await expect(x(v, 'tiempo-diferencia').locator('.indicador-cifra')).toHaveText('Sin comparación');
    await expect(x(v, 'tiempo-sin-tramos')).toBeVisible();
    await expect(x(v, 'comparacion-vacia')).toBeVisible();
    await expect(x(v, 'tiempo-traslape')).toHaveCount(0);
    await expect(x(v, 'reloj')).toHaveAttribute('data-corriendo', 'no');
    await expect(x(v, 'reloj-en-marco')).toHaveCount(0);

    // La Agenda del día: 2 h de trabajo para P-001 y media hora de junta. Con plan y sin registro tampoco hay diferencia.
    const p1 = await ficha(p, 'Revisar cotización de Llantas Muestra'), p2 = await ficha(p, 'Atender devolución de Rines Ejemplo');
    await ordenar(p, 'moverBloque', { tipo: 'trabajo', fichaId: p1, fecha: D, inicio: '09:00', fin: '11:00' });
    await ordenar(p, 'moverBloque', { tipo: 'reunion', titulo: 'Junta de Compras', fecha: D, inicio: '12:00', fin: '12:30' });
    await ponerReloj(p, `${D}T14:10`);
    await refrescar(v);
    await expect(x(v, 'tiempo-planeado')).toHaveAttribute('data-min', '150');
    await expect(x(v, 'tiempo-planeado').locator('.indicador-cifra')).toHaveText('2 h 30 min');
    await expect(x(v, 'tiempo-real').locator('.indicador-cifra')).toHaveText('Sin registro');
    await expect(x(v, 'tiempo-diferencia')).toHaveAttribute('data-min', 'sin-comparacion');
    await expect(x(v, 'linea-bloque')).toHaveCount(2);

    // Caso 8A · los cuatro tramos, anotados en la pantalla. Al guardar el segundo y el cuarto se avisa que se enciman.
    await anotar(v, '09:00', '10:30', 'trabajo', p1);
    await expect(x(v, 'tiempo-dicho')).toHaveText('Tramo anotado: 1 h 30 min.');
    await anotar(v, '10:00', '11:00', 'reunion');
    await expect(x(v, 'tiempo-dicho')).toHaveText('Tramo anotado: 1 h. Se encima 30 min con otro tramo: ese rato se cuenta una sola vez.');
    await anotar(v, '13:00', '13:45', 'trabajo', p1);
    await anotar(v, '13:30', '14:00', 'imprevisto', p2);
    await expect(x(v, 'tiempo-dicho')).toContainText('Se encima 15 min');

    await expect(x(v, 'tramo')).toHaveCount(4);
    await expect(x(v, 'tiempo-real')).toHaveAttribute('data-min', '180');                // 225 de suma simple, 180 reales
    await expect(x(v, 'tiempo-real').locator('.indicador-cifra')).toHaveText('3 h');
    await expect(x(v, 'tiempo-traslape')).toHaveAttribute('data-min', '45');
    await expect(x(v, 'tiempo-traslape')).toContainText('la suma simple daría 3 h 45 min, el tiempo real es 3 h');
    await expect(x(v, 'tiempo-diferencia')).toHaveAttribute('data-min', '30');
    await expect(x(v, 'tiempo-diferencia').locator('.indicador-cifra')).toHaveText('30 min más');
    for (let i = 0; i < 4; i += 1) await expect(tramo(v, i)).toHaveAttribute('data-encima', 'si');
    expect(await x(v, 'tramo').evaluateAll((f) => f.map((e) => e.getAttribute('data-min')))).toEqual(['90', '60', '45', '30']);
    await expect(x(v, 'tiempo-categoria-trabajo')).toHaveAttribute('data-min', '135');
    await expect(x(v, 'tiempo-categoria-reunion')).toHaveAttribute('data-min', '60');
    await expect(x(v, 'tiempo-categoria-imprevisto')).toHaveAttribute('data-min', '30');
    await expect(x(v, 'tiempo-categoria-otro')).toHaveCount(0);
    // La línea del día: cuatro tramos en dos renglones, porque se enciman.
    await expect(x(v, 'linea-tramo')).toHaveCount(4);
    await expect(x(v, 'tiempo-linea')).toHaveAttribute('data-carriles', '2');
    // Planeado contra real, renglón por renglón.
    expect(await x(v, 'comparacion-renglon').evaluateAll((f) => f.map((e) => [e.querySelector('th')?.textContent, e.getAttribute('data-planeado'), e.getAttribute('data-real'), e.getAttribute('data-diferencia')]))).toEqual([
      ['P-001 · Revisar cotización de Llantas Muestra', '120', '135', '15'],
      ['P-002 · Atender devolución de Rines Ejemplo', 'sin-plan', '30', 'sin-comparacion'],
      ['Reunión sin pendiente', '30', '60', '30'],
    ]);
    await expect(v.locator(`[data-prueba="semana-dia"][data-dia="${D}"]`)).toHaveAttribute('data-real', '180');
    await expect(v.locator('[data-prueba="semana-dia"][data-dia="2027-03-16"]')).toBeDisabled();

    // Corregir: la reunión fue de 10:30 a 11:00. Ya no se encima con el primer tramo: quedan 15 min encimados y 180 reales.
    await x(tramo(v, 1), 'tramo-corregir').click();
    await expect(x(v, 'tiempo-forma')).toHaveAttribute('data-modo', 'corregir');
    await expect(x(v, 'forma-desde')).toHaveValue('10:00');
    await x(v, 'forma-desde').fill('10:30');
    await x(v, 'forma-guardar').click();
    await expect(x(v, 'tiempo-dicho')).toHaveText('Tramo corregido: ahora dura 30 min.');
    await expect(x(v, 'tiempo-real')).toHaveAttribute('data-min', '180');
    await expect(x(v, 'tiempo-traslape')).toHaveAttribute('data-min', '15');
    await expect(tramo(v, 0)).toHaveAttribute('data-encima', 'no');
    await expect(tramo(v, 1)).toHaveAttribute('data-encima', 'no');
    await expect(tramo(v, 2)).toHaveAttribute('data-encima', 'si');
    // Una corrección que no se puede (termina antes de empezar) no guarda nada y lo dice.
    await x(tramo(v, 1), 'tramo-corregir').click();
    await x(v, 'forma-hasta').fill('10:15');
    await x(v, 'forma-guardar').click();
    await expect(x(v, 'tiempo-fallas')).toHaveText('La hora de fin debe ser después de la de inicio.');
    await x(v, 'forma-cancelar').click();
    await expect(tramo(v, 1)).toHaveAttribute('data-min', '30');

    // Anular el imprevisto: pide motivo, deja de contar y queda guardado aparte.
    await x(tramo(v, 3), 'tramo-anular').click();
    await expect(x(v, 'anular-confirmar')).toBeDisabled();
    await x(v, 'anular-motivo').fill('Era de ayer');
    await x(v, 'anular-confirmar').click();
    await expect(x(v, 'tiempo-dicho')).toHaveText('Tramo anulado. Ya no cuenta.');
    await expect(x(v, 'tramo')).toHaveCount(3);
    await expect(x(v, 'tiempo-real')).toHaveAttribute('data-min', '165');                // 90 + 30 + 45
    await expect(x(v, 'tiempo-traslape')).toHaveCount(0);
    await x(v, 'tiempo-anulados').locator('summary').click();
    await expect(x(v, 'tramo-anulado')).toHaveCount(1);
    await expect(x(v, 'tramo-anulado')).toContainText('Motivo: Era de ayer');

    // El reloj: se inicia para P-002 y se ve desde cualquier pantalla.
    await x(v, 'reloj-ficha').selectOption(p2);
    await x(v, 'reloj-iniciar').click();
    await expect(x(v, 'reloj')).toHaveAttribute('data-corriendo', 'si');
    await expect(x(v, 'reloj-desde')).toContainText('Corriendo desde las 14:10');
    await expect(x(v, 'reloj-en-marco')).toHaveText('Reloj: 0 min · P-002');
    await ponerReloj(p, `${D}T14:40`);
    await refrescar(v);
    await expect(x(v, 'reloj-lleva')).toHaveAttribute('data-min', '30');
    await expect(x(v, 'tiempo-real')).toHaveAttribute('data-min', '195');                // lo que lleva el reloj ya cuenta
    await expect(tramo(v, 3)).toHaveAttribute('data-corriendo', 'si');
    await expect(x(tramo(v, 3), 'tramo-corregir')).toHaveCount(0);                       // el que corre no se corrige: primero se detiene

    // Desde la ficha: ahí también se ve corriendo y se detiene. Lo anulado no cuenta en su tiempo real.
    await x(tramo(v, 3), 'tramo-ficha').click();
    await expect(x(v, 'tiempo-de-ficha')).toHaveAttribute('data-corriendo', 'si');
    await expect(x(v, 'ficha-tiempo-real')).toHaveAttribute('data-min', '30');
    await expect(x(v, 'ficha-tiempo-estimado')).toHaveAttribute('data-min', 'sin-estimado');
    await x(v, 'ficha-reloj-detener').click();
    await expect(x(v, 'ficha-tiempo-dicho')).toHaveText('Reloj detenido: 30 min.');
    await expect(x(v, 'tiempo-de-ficha')).toHaveAttribute('data-corriendo', 'no');
    await expect(x(v, 'reloj-en-marco')).toHaveCount(0);
    // El historial de la ficha cuenta todo lo que pasó con su tiempo.
    for (const texto of ['Tiempo anotado', 'Tiempo anulado', 'Reloj iniciado', 'Reloj detenido', 'Motivo: «Era de ayer»']) await expect(x(v, 'detalle-ficha')).toContainText(texto);
    await x(v, 'ficha-tiempo-ver').click();
    await expect(x(v, 'tiempo-real')).toHaveAttribute('data-min', '195');
    await expect(x(v, 'reloj')).toHaveAttribute('data-corriendo', 'no');

    // El reloj olvidado: pasadas 16 horas ya no se detiene «ahora»; pide la hora en que de verdad se terminó.
    await x(v, 'reloj-categoria').selectOption('otro');
    await x(v, 'reloj-iniciar').click();
    await expect(x(v, 'reloj')).toHaveAttribute('data-corriendo', 'si');
    await ponerReloj(p, '2027-03-16T09:00');
    await refrescar(v);
    await expect(x(v, 'tiempo')).toHaveAttribute('data-dia', '2027-03-16');
    await expect(x(v, 'reloj-olvidado')).toBeVisible();
    await expect(x(v, 'reloj-detener')).toHaveCount(0);
    await expect(x(v, 'reloj-fin-dia')).toHaveValue(D);
    await x(v, 'reloj-fin-hora').fill('15:10');
    await x(v, 'reloj-detener-a').click();
    await expect(x(v, 'tiempo-dicho')).toHaveText('Reloj detenido: 30 min.');
    await expect(x(v, 'reloj')).toHaveAttribute('data-corriendo', 'no');
    // Hoy (martes) no tiene registro; el lunes quedó con 195 + 30.
    await expect(x(v, 'tiempo-real')).toHaveAttribute('data-min', 'sin-registro');
    await x(v, 'tiempo-anterior').click();
    await expect(x(v, 'tiempo')).toHaveAttribute('data-dia', D);
    await expect(x(v, 'tiempo-real')).toHaveAttribute('data-min', '225');
    await expect(x(v, 'tiempo-hoy')).toBeVisible();
    await x(v, 'tiempo-siguiente').click();
    await expect(x(v, 'tiempo')).toHaveAttribute('data-dia', '2027-03-16');
    await expect(x(v, 'tiempo-siguiente')).toBeDisabled();
    // La semana lleva al día: el lunes desde su barra.
    await v.locator(`[data-prueba="semana-dia"][data-dia="${D}"]`).click();
    await expect(x(v, 'tiempo')).toHaveAttribute('data-dia', D);
    // El buscador (Ctrl + K) también lleva a «Tiempo», desde cualquier pantalla.
    await x(v, 'nav-hoy').click();
    await v.keyboard.press('Control+k');
    await v.keyboard.type('tiempo');
    await expect(x(v, 'accion-tiempo')).toBeVisible();
    await x(v, 'accion-tiempo').click();
    await expect(x(v, 'rendimiento-titulo')).toHaveText('Rendimiento · Tiempo');
    await expect(x(v, 'tiempo')).toHaveAttribute('data-dia', '2027-03-16');
  } finally { await p.cerrar(); }
});
