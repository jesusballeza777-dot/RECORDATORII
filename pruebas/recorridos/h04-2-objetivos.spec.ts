import { expect, test, type Locator, type Page } from '@playwright/test';
import type { Plan } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, reabrir, type Programa } from './ayuda';

// H04.2 · Objetivos (16.7). Datos ficticios (18.3): enero 300,000 y 90,000; febrero 300,000 y 120,000; marzo 400,000 y 210,000.
const P = 100;
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const medir = (p: Programa, mes: string, total: number, credito: number) =>
  ordenar(p, 'registrarMedicion', { mes, totalCentavos: total * P, creditoCentavos: credito * P, fuente: 'Reporte mensual de compras (ficticio)' });

test('T63 (programa) el objetivo de crédito se crea con un toque y toma solo lo que se anota en «Crédito»', async () => {
  const p = await abrirConReloj('2027-04-05T09:00');
  try {
    const v = p.ventana;
    // Se llega con el menú o con Alt + O. Sin objetivos, AXIOM propone las tres metas de 2027.
    await expect(x(v, 'nav-plan')).toBeVisible();
    await v.keyboard.press('Alt+o');
    await expect(x(v, 'plan-titulo')).toHaveText('Plan · Objetivos');
    await expect(x(v, 'nav-plan')).toHaveAttribute('aria-current', 'page');
    await expect(x(v, 'plan-vacio')).toContainText('Todavía no hay objetivos. Empieza con una de las tres metas de 2027:');
    await expect(x(v, 'plan-vacio').locator('article')).toHaveCount(3);

    // «Usar esta» abre la forma ya llena: el de crédito no pide meta ni valores.
    await x(v, 'sugerencia-usar-credito').click();
    await expect(x(v, 'objetivo-nombre')).toHaveValue('70 % de compras a crédito en 2027');
    await expect(x(v, 'objetivo-fuente-credito')).toBeChecked();
    await expect(x(v, 'objetivo-meta')).toHaveCount(0);
    await expect(x(v, 'objetivo-unidad')).toHaveCount(0);
    await expect(x(v, 'objetivo-corte')).toHaveValue('2027-12-31');
    await x(v, 'objetivo-guardar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Objetivo guardado.');
    const tarjeta = x(v, 'objetivo-70 % de compras a crédito en 2027');
    await expect(tarjeta).toHaveAttribute('data-situacion', 'sin_datos');
    await expect(tarjeta).toContainText('Sin datos');
    await expect(tarjeta).toContainText('Se toma de Crédito');
    await expect(tarjeta).toContainText('Corte: vie 31 dic · faltan 270 días');

    // Las compras se anotan donde siempre, en «Crédito». Al volver, el objetivo ya las tiene.
    await medir(p, '2027-01', 300_000, 90_000);
    await medir(p, '2027-02', 300_000, 120_000);
    await medir(p, '2027-03', 400_000, 210_000);
    await expect(tarjeta).toHaveAttribute('data-situacion', 'en_curso');
    await expect(tarjeta).toHaveAttribute('data-avance', '6000');
    await expect(x(tarjeta, 'objetivo-cifras')).toHaveText('42.0% meta 70.0% · Dato de marzo');

    // Abierto: partida, hoy y meta; y debajo, los meses de donde sale el número.
    await tarjeta.click();
    await expect(x(v, 'objetivo-titulo')).toHaveText('70 % de compras a crédito en 2027');
    await expect(x(v, 'cifra-hoy')).toContainText('42.0%');
    await expect(x(v, 'cifra-hoy')).toContainText('60.0% del camino · Dato de marzo');
    await expect(x(v, 'cifra-meta')).toContainText('70.0%');
    await expect(x(v, 'cifra-meta')).toContainText('Falta: 28.0 puntos');
    await expect(x(v, 'objetivo-meta-sin-fijar')).toBeVisible();                    // la meta todavía es la del documento
    await expect(x(v, 'objetivo-meses').locator('tbody tr')).toHaveCount(3);
    await expect(x(v, 'objetivo-mes-3')).toContainText('$400,000');
    await expect(x(v, 'objetivo-mes-3')).toContainText('$210,000');
    await expect(x(v, 'objetivo-mes-3')).toContainText('42.0%');
    await expect(x(v, 'objetivo-lecturas')).toHaveCount(0);                         // aquí no se captura nada

    // El punto de partida sí es del objetivo: con 30 % de partida, 42 % es el 30 % del camino.
    await x(v, 'objetivo-editar').click();
    await expect(x(v, 'objetivo-fijos')).toContainText('Se toma de Crédito · Porcentaje.');
    await x(v, 'objetivo-base').fill('treinta');
    await x(v, 'objetivo-guardar').click();
    await expect(x(v, 'objetivo-fallas')).toHaveText('Punto de partida (opcional): Escribe un porcentaje de 0 a 100, por ejemplo 42.5.');
    await x(v, 'objetivo-base').fill('30');
    await x(v, 'objetivo-guardar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Cambios guardados.');
    await expect(x(v, 'cifra-partida')).toContainText('30.0%');
    await expect(x(v, 'cifra-hoy')).toContainText('30.0% del camino');
    await expect(x(v, 'objetivo-historial')).toContainText('Partida: sin dato → 30.0%');

    // De aquí se salta a «Crédito»; fijar ahí la meta en 80 % cambia la del objetivo.
    await x(v, 'objetivo-ir-a-credito').click();
    await expect(x(v, 'credito-titulo')).toHaveText('Compras a crédito 2027 · al cierre de marzo');
    await x(v, 'credito-objetivo').fill('80');
    await x(v, 'credito-estimado').fill('4,000,000');
    await x(v, 'credito-guardar-meta').click();
    await expect(x(v, 'credito-dicho')).toHaveText('Meta de 2027 guardada.');
    await x(v, 'nav-plan').click();
    await expect(x(tarjeta, 'objetivo-cifras')).toHaveText('42.0% meta 80.0% · Dato de marzo');
    await expect(tarjeta).toHaveAttribute('data-avance', '2400');                    // (42 − 30) ÷ (80 − 30)
    // Ya hay uno de crédito para 2027: la forma no deja elegir esa fuente otra vez.
    await x(v, 'objetivo-nuevo').click();
    await expect(x(v, 'objetivo-fuente-credito')).toBeDisabled();
    await x(v, 'objetivo-cancelar').click();
    expect((await consultar<Plan>(p, 'objetivos')).objetivos).toHaveLength(1);
  } finally { await p.cerrar(); }
});

test('T64 (programa) un objetivo que se anota a mano: crear, anotar, corregir, cambiar, archivar y encontrar todo al reabrir', async () => {
  let p = await abrirConReloj('2027-01-04T09:00');
  const datos = p.datos;
  try {
    let v = p.ventana;
    await x(v, 'nav-plan').click();
    await x(v, 'sugerencia-usar-negociaciones').click();
    await expect(x(v, 'objetivo-nombre')).toHaveValue('Buenas negociaciones');
    await expect(x(v, 'objetivo-fuente-manual')).toBeChecked();
    // Sin meta no se guarda, y lo dice con palabras.
    await x(v, 'objetivo-guardar').click();
    await expect(x(v, 'objetivo-fallas')).toHaveText('Escribe la meta: a qué número hay que llegar.');
    await x(v, 'objetivo-meta').fill('doce');
    await x(v, 'objetivo-guardar').click();
    await expect(x(v, 'objetivo-fallas')).toHaveText('Meta: Escribe un número entero, por ejemplo 12.');
    await x(v, 'objetivo-meta').fill('12');
    await x(v, 'objetivo-fuente-nota').fill('Carpeta de contratos');
    await x(v, 'objetivo-guardar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Objetivo guardado.');
    await expect(x(v, 'plan-vacio')).toHaveCount(0);
    const tarjeta = x(v, 'objetivo-Buenas negociaciones');
    await expect(tarjeta).toHaveAttribute('data-situacion', 'sin_datos');

    // El mismo nombre no se repite.
    await x(v, 'objetivo-nuevo').click();
    await x(v, 'objetivo-nombre').fill('buenas NEGOCIACIONES');
    await x(v, 'objetivo-indicador').fill('Contratos');
    await x(v, 'objetivo-meta').fill('5');
    await x(v, 'objetivo-guardar').click();
    await expect(x(v, 'objetivo-fallas')).toHaveText('Ya tienes un objetivo con ese nombre.');
    await x(v, 'objetivo-cancelar').click();

    // Anotar cómo va: 3 de 12.
    await tarjeta.click();
    await expect(x(v, 'lecturas-vacias')).toBeVisible();
    await x(v, 'lectura-valor').fill('tres');
    await x(v, 'lectura-guardar').click();
    await expect(x(v, 'lectura-fallas')).toHaveText('Escribe un número entero, por ejemplo 12.');
    await x(v, 'lectura-valor').fill('3');
    await x(v, 'lectura-nota').fill('Firmó Suspensiones Ejemplo');
    await x(v, 'lectura-guardar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Valor anotado.');
    await expect(x(v, 'cifra-hoy')).toContainText('25.0% del camino · Dato de lun 4 ene');
    await expect(x(v, 'cifra-meta')).toContainText('Falta: 9');
    await expect(x(v, 'objetivo-abierto')).toHaveAttribute('data-avance', '2500');
    // Me equivoqué: eran 4. Corregir no borra: el 3 queda tachado en la lista.
    await x(v, 'lectura-valor').fill('4');
    await x(v, 'lectura-guardar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Corregido. El valor anterior quedó en la lista.');
    await expect(x(v, 'lecturas').locator('li')).toHaveCount(2);
    await expect(x(v, 'lectura-2')).toHaveAttribute('data-vigente', 'si');
    await expect(x(v, 'lectura-1')).toContainText('corregido');
    await expect(x(v, 'lectura-1')).toContainText('«Firmó Suspensiones Ejemplo»');
    await expect(x(v, 'cifra-hoy')).toContainText('33.3% del camino');
    await x(v, 'lectura-valor').fill('4');
    await x(v, 'lectura-guardar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Ese valor ya estaba anotado.');
    await expect(x(v, 'lecturas').locator('li')).toHaveCount(2);

    // Cambiar la meta a 8: mismo valor, más avance. El historial dice de cuánto a cuánto.
    await x(v, 'objetivo-editar').click();
    await expect(x(v, 'objetivo-meta')).toHaveValue('12');
    await x(v, 'objetivo-meta').fill('8');
    await x(v, 'objetivo-guardar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Cambios guardados.');
    await expect(x(v, 'cifra-hoy')).toContainText('50.0% del camino');
    await expect(x(v, 'objetivo-historial')).toContainText('Meta: 12 → 8');
    await expect(x(v, 'objetivo-historial')).toContainText('«Buenas negociaciones»: 4 al lunes 4 de enero de 2027');
    await expect(x(v, 'objetivo-historial')).toContainText('Corrige el valor anotado para ese día: 3');
    await expect(x(v, 'objetivo-historial')).toContainText('Creaste el objetivo «Buenas negociaciones»');

    // Archivar: sale de la lista pero no se borra; archivado no se edita ni recibe valores.
    await x(v, 'objetivo-archivar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('Objetivo archivado. Sigue en «Ver archivados».');
    await expect(x(v, 'objetivo-archivado')).toBeVisible();
    await expect(x(v, 'objetivo-editar')).toHaveCount(0);
    await expect(x(v, 'lectura-forma')).toHaveCount(0);
    await x(v, 'objetivo-volver').click();
    await expect(x(v, 'plan-objetivos').locator('button')).toHaveCount(0);
    await expect(x(v, 'plan-ver-archivados')).toHaveText('Ver archivados · 1 objetivo archivado');

    // Al cerrar y abrir AXIOM todo sigue: se regresa el objetivo y conserva sus valores.
    await p.cerrar({ conservarDatos: true });
    p = await reabrir(datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-01-05T09:00', AXIOM_SIN_BURBUJA: '1' });
    v = p.ventana;
    await x(v, 'nav-plan').click();
    await x(v, 'plan-ver-archivados').click();
    await x(v, 'plan-archivados').locator('button').click();
    await x(v, 'objetivo-archivar').click();
    await expect(x(v, 'plan-dicho')).toHaveText('El objetivo regresó a la lista.');
    await expect(x(v, 'lecturas').locator('li')).toHaveCount(2);
    await x(v, 'objetivo-volver').click();
    await expect(x(v, 'objetivo-Buenas negociaciones')).toHaveAttribute('data-avance', '5000');
    await expect(x(x(v, 'objetivo-Buenas negociaciones'), 'objetivo-cifras')).toHaveText('4 meta 8 · Dato de lun 4 ene');
    // Y la Bitácora lo cuenta en su grupo «Plan».
    await x(v, 'nav-bitacora').click();
    await x(v, 'bitacora-grupo-plan').click();
    await expect(x(v, 'bitacora-eventos').first()).toContainText('Regresaste el objetivo «Buenas negociaciones»');
  } finally { await p.cerrar(); }
});
