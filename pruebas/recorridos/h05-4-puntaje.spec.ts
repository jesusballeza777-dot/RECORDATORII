import { expect, test, type Locator, type Page } from '@playwright/test';
import type { ResultadoCapturar } from '../../src/compartido/tipos';
import { abrirConReloj, ordenar, type Programa } from './ayuda';

// H05.4 · Puntaje ponderado opcional, apagado al inicio, visto en el programa abierto. Datos ficticios (18.3).
// Los números son los de los casos 9A, 9B y 9C de docs/CASOS-F05.md.
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const CRITERIOS = ['impacto', 'urgencia', 'economico', 'riesgo', 'libera', 'directivo'] as const;

async function ficha(p: Programa, texto: string, planFecha: string): Promise<string> {
  const f = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto, origen: 'manual' })).fichaId;
  await ordenar(p, 'moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: 'Avanzar', planFecha } });
  return f;
}
/** Los números de la lista de Pendientes, de arriba abajo. */
const enLista = (v: Page) => v.locator('[data-prueba="fichas-abiertas"] .renglon strong').allInnerTexts();
/** Califica en la pantalla: abre la ficha, elige los valores con el ratón y guarda. null = dejarlo sin valor. */
async function calificar(v: Page, numero: number, valores: (number | null)[]): Promise<void> {
  await x(v, 'nav-abiertas').click();
  await x(v, `ficha-${numero}`).click();
  await x(v, 'puntaje-abrir').click();
  for (const [i, k] of CRITERIOS.entries()) {
    const n = valores[i] ?? null;
    if (n !== null) await x(v, `puntaje-${k}-${n}`).check({ force: true });
  }
  await x(v, 'puntaje-guardar').click();
  await expect(x(v, 'puntaje-de-ficha')).toHaveAttribute('data-abierto', 'no');
}

test('T139 (programa) puntaje: viene apagado; encendido, 5, 4, 3, 5, 4 y 5 dan 88, la lista por puntaje pone primero lo de más puntos y lo sin calificar sigue por fecha', async () => {
  const p = await abrirConReloj('2027-03-08T08:00');
  try {
    const v = p.ventana;
    await ficha(p, 'Cotización de llantas con Llantas Muestra', '2027-03-08');      // P-001
    const p2 = await ficha(p, 'Devolución de rines de Rines Ejemplo', '2027-03-09'); // P-002
    await ficha(p, 'Contrato anual con Taller Ficticio', '2027-03-12');             // P-003
    await ficha(p, 'Lista de precios de prueba', '2027-03-10');                     // P-004
    await ficha(p, 'Garantía de amortiguadores de muestra', '2027-03-08');          // P-005
    await ficha(p, 'Inventario de refacciones de ejemplo', '2027-03-11');           // P-006
    const porFecha = ['P-001', 'P-005', 'P-002', 'P-004', 'P-006', 'P-003'];

    // --- Caso 9C: apagado (como viene). Ni orden, ni puntos, ni tarjeta en la ficha. ---
    await x(v, 'nav-abiertas').click();
    await expect.poll(() => enLista(v)).toEqual(porFecha);
    await expect(x(v, 'orden-de-fichas')).toHaveCount(0);
    await expect(x(v, 'puntos-1')).toHaveCount(0);
    await x(v, 'ficha-1').click();
    await expect(x(v, 'tiempo-de-ficha')).toBeVisible();
    await expect(x(v, 'puntaje-de-ficha')).toHaveCount(0);

    // --- Se enciende en Configuración. La tabla dice los pesos y suman 100. ---
    await x(v, 'nav-configuracion').click();
    await expect(x(v, 'cfg-puntaje-activo')).not.toBeChecked();
    await expect(x(v, 'cfg-puntaje-pesos').locator('tbody td')).toHaveText(['30', '20', '15', '15', '10', '10']);
    await expect(x(v, 'cfg-puntaje-pesos').locator('tfoot td')).toHaveText('100');
    await expect(x(v, 'cfg-puntaje-seccion')).toContainText('no se usa para evaluar personas');
    await x(v, 'cfg-puntaje-activo').check();
    await x(v, 'cfg-puntaje-guardar').click();
    await expect(x(v, 'cfg-puntaje-guardado')).toBeVisible();

    // --- Caso 9C: encendido y nadie calificado. «Por puntaje» es idéntico a «Por fecha». ---
    await x(v, 'nav-abiertas').click();
    await expect(x(v, 'orden-de-fichas')).toHaveAttribute('data-orden', 'fecha');
    await expect(x(v, 'puntos-1')).toHaveAttribute('data-puntos', 'sin-calificar');
    await x(v, 'orden-puntaje').click();
    await expect(x(v, 'orden-ayuda')).toContainText('Ningún pendiente tiene puntaje');
    expect(await enLista(v)).toEqual(porFecha);
    await x(v, 'orden-fecha').click();

    // --- Caso 9A: 5, 4, 3, 5, 4 y 5 dan 88; la cuenta se ve mientras se elige. ---
    await x(v, 'ficha-1').click();
    const tarjeta = x(v, 'puntaje-de-ficha');
    await expect(tarjeta).toHaveAttribute('data-puntos', 'sin-calificar');
    await expect(x(v, 'puntaje-faltan')).toHaveText('Todavía no tiene ningún valor.');
    await x(v, 'puntaje-abrir').click();
    await expect(x(v, 'puntaje-guardar')).toBeDisabled();
    const valores = [5, 4, 3, 5, 4];
    for (const [i, n] of valores.entries()) await x(v, `puntaje-${CRITERIOS[i]}-${n}`).check({ force: true });
    await expect(x(v, 'puntaje-total')).toHaveAttribute('data-puntos', 'sin-calificar');           // con cinco de seis sigue sin puntos
    await expect(x(v, 'puntaje-faltan')).toHaveText('Falta 1 valor para tener puntos.');
    await x(v, 'puntaje-directivo-5').check({ force: true });
    await expect(x(v, 'puntaje-total')).toHaveAttribute('data-puntos', '88');
    for (const [k, aporte, cuenta] of [['impacto', '30', '30 × 5 ÷ 5 = 30'], ['urgencia', '16', '20 × 4 ÷ 5 = 16'], ['economico', '9', '15 × 3 ÷ 5 = 9'],
      ['riesgo', '15', '15 × 5 ÷ 5 = 15'], ['libera', '8', '10 × 4 ÷ 5 = 8'], ['directivo', '10', '10 × 5 ÷ 5 = 10']] as const) {
      await expect(x(v, `puntaje-aporte-${k}`)).toHaveAttribute('data-puntos', aporte);
      await expect(x(v, `puntaje-aporte-${k}`)).toContainText(cuenta);
    }
    // Todavía no se guarda nada: es solo la vista previa.
    await expect(tarjeta).toHaveAttribute('data-version', '0');
    await x(v, 'puntaje-guardar').click();
    await expect(x(v, 'puntaje-dicho')).toHaveText('Guardado: 88 puntos.');
    await expect(tarjeta).toHaveAttribute('data-puntos', '88');
    await expect(tarjeta).toHaveAttribute('data-version', '1');
    await expect(x(v, 'puntaje-resumen').locator('strong')).toHaveText(['5', '4', '3', '5', '4', '5']);
    // El historial de la ficha lo dice, con cada valor.
    await expect(v.getByText('Puntaje puesto')).toBeVisible();
    await expect(v.getByText('Efecto económico: 3')).toBeVisible();

    // Cancelar no guarda: se eligen otros valores, se cancela y sigue en 88.
    await x(v, 'puntaje-abrir').click();
    await x(v, 'puntaje-impacto-0').check({ force: true });
    await expect(x(v, 'puntaje-total')).toHaveAttribute('data-puntos', '58');
    await x(v, 'puntaje-cancelar').click();
    await expect(x(v, 'puntaje-total')).toHaveAttribute('data-puntos', '88');
    await expect(tarjeta).toHaveAttribute('data-version', '1');

    // --- Caso 9B: se califican las demás (P-004 se queda sin nada; a P-005 le falta el último). ---
    await calificar(v, 2, [3, 3, 3, 3, 3, 3]);
    await calificar(v, 3, [5, 5, 5, 5, 5, 5]);
    await calificar(v, 5, [5, 5, 5, 5, 5, null]);
    await expect(x(v, 'puntaje-dicho')).toContainText('Sigue «Sin calificar»');
    await calificar(v, 6, [3, 3, 3, 3, 3, 3]);

    await x(v, 'nav-abiertas').click();
    await expect(x(v, 'orden-de-fichas')).toHaveAttribute('data-orden', 'fecha');
    expect(await enLista(v)).toEqual(porFecha);                                                    // la lista de siempre no cambia
    for (const [n, puntos] of [[1, '88'], [2, '60'], [3, '100'], [4, 'sin-calificar'], [5, 'sin-calificar'], [6, '60']] as const) {
      await expect(x(v, `puntos-${n}`)).toHaveAttribute('data-puntos', puntos);
    }
    await x(v, 'orden-puntaje').click();
    await expect.poll(() => enLista(v)).toEqual(['P-003', 'P-001', 'P-002', 'P-006', 'P-005', 'P-004']);
    await expect(x(v, 'orden-ayuda')).toContainText('Primero lo de más puntos');
    // El orden elegido sigue puesto al abrir una ficha y volver; y cada cifra abre su ficha.
    await x(v, 'ficha-3').click();
    await expect(x(v, 'puntaje-de-ficha')).toHaveAttribute('data-puntos', '100');
    await x(v, 'nav-abiertas').click();
    await expect(x(v, 'orden-de-fichas')).toHaveAttribute('data-orden', 'puntaje');
    expect(await enLista(v)).toEqual(['P-003', 'P-001', 'P-002', 'P-006', 'P-005', 'P-004']);

    // Al elegir los resultados del día, dentro de cada grupo va primero lo de más puntos.
    await x(v, 'nav-hoy').click();
    await v.getByText('Elegir resultado').first().click();
    await expect(x(v, 'candidata-puntos-1')).toHaveAttribute('data-puntos', '88');
    await expect(x(v, 'candidata-puntos-5')).toHaveAttribute('data-puntos', 'sin-calificar');
    expect(await x(v, 'candidatas-otra').locator('.candidata strong').allInnerTexts()).toEqual(['P-003', 'P-002', 'P-006', 'P-004']);

    // --- Quitar un valor deja la ficha «Sin calificar» (no en cero) y la manda con las que siguen por fecha. ---
    await x(v, 'nav-abiertas').click();
    await x(v, 'ficha-3').click();
    await x(v, 'puntaje-abrir').click();
    await x(v, 'puntaje-riesgo-sin').click();
    await expect(x(v, 'puntaje-total')).toHaveAttribute('data-puntos', 'sin-calificar');
    await x(v, 'puntaje-guardar').click();
    await expect(x(v, 'puntaje-de-ficha')).toHaveAttribute('data-puntos', 'sin-calificar');
    await expect(v.getByText('100 puntos → Sin calificar (5 de 6 valores)')).toBeVisible();
    await x(v, 'nav-abiertas').click();
    await expect.poll(() => enLista(v)).toEqual(['P-001', 'P-002', 'P-006', 'P-005', 'P-004', 'P-003']);

    // --- Una ficha cerrada conserva su puntaje, pero ya no se cambia. ---
    await ordenar(p, 'completar', { fichaId: p2, version: 2 });
    await x(v, 'nav-cerradas').click();
    await x(v, 'ficha-2').click();
    await expect(x(v, 'puntaje-de-ficha')).toHaveAttribute('data-puntos', '60');
    await expect(x(v, 'puntaje-cerrada')).toBeVisible();
    await x(v, 'puntaje-abrir').click();
    await expect(x(v, 'puntaje-impacto-3')).toBeDisabled();
    await expect(x(v, 'puntaje-guardar')).toHaveCount(0);
    await expect(x(v, 'puntaje-aporte-impacto')).toContainText('30 × 3 ÷ 5 = 18');
    // --- Apagarlo no borra nada: desaparece de la vista y, al encenderlo otra vez, todo sigue ahí. ---
    await x(v, 'nav-configuracion').click();
    await x(v, 'cfg-puntaje-activo').uncheck();
    await x(v, 'cfg-puntaje-guardar').click();
    await expect(x(v, 'cfg-puntaje-guardado')).toBeVisible();
    await x(v, 'nav-abiertas').click();
    await expect(x(v, 'orden-de-fichas')).toHaveCount(0);
    await expect(x(v, 'puntos-1')).toHaveCount(0);
    await expect.poll(() => enLista(v)).toEqual(porFecha.filter((n) => n !== 'P-002'));            // apagado, siempre por fecha (P-002 ya se completó)
    await x(v, 'ficha-1').click();
    await expect(x(v, 'tiempo-de-ficha')).toBeVisible();
    await expect(x(v, 'puntaje-de-ficha')).toHaveCount(0);
    await x(v, 'nav-configuracion').click();
    await x(v, 'cfg-puntaje-activo').check();
    await x(v, 'cfg-puntaje-guardar').click();
    await expect(x(v, 'cfg-puntaje-guardado')).toBeVisible();
    await x(v, 'nav-abiertas').click();
    await expect(x(v, 'puntos-1')).toHaveAttribute('data-puntos', '88');
    // La Bitácora guarda cada movimiento del puntaje.
    await x(v, 'nav-bitacora').click();
    await expect(v.getByText('Puntaje puesto').first()).toBeVisible();
    await expect(v.getByText('Puntaje cambiado').first()).toBeVisible();
  } finally { await p.cerrar(); }
});
