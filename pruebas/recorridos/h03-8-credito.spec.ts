import { expect, test, type Page } from '@playwright/test';
import type { Bitacora, CreditoDelAnio } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, ponerReloj, type Programa } from './ayuda';

// H03.8 · Crédito 70 % (11.10, 15.1). Datos ficticios (18.3): enero 300,000 y 90,000; febrero 300,000 y 120,000; marzo 400,000 y 210,000; año 4,000,000.
const P = 100;
const x = (pagina: Page, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const medir = (p: Programa, mes: string, total: number, credito: number, fuente = 'Reporte mensual de compras') =>
  ordenar(p, 'registrarMedicion', { mes, totalCentavos: total * P, creditoCentavos: credito * P, fuente });
const versiones = async (p: Programa, mes: string) => (await consultar<CreditoDelAnio>(p, 'credito')).meses.find((m) => m.mes === mes)?.versiones.length ?? 0;

test('T31 (programa) con el ejemplo del documento, Crédito muestra avance 42.0%, ritmo 79.3% y «alcanzable»; corregir un mes guarda otra versión', async () => {
  const p = await abrirConReloj('2027-04-05T09:00');
  try {
    const v = p.ventana;
    // Se llega con el menú o con Alt + C. Sin nada registrado: «Sin datos» y se pide el estimado.
    await expect(x(v, 'nav-credito')).toBeVisible();                 // el atajo vale cuando la pantalla ya está dibujada
    await v.keyboard.press('Alt+c');
    await expect(x(v, 'credito-titulo')).toHaveText('Compras a crédito 2027 · sin mediciones');
    await expect(x(v, 'nav-credito')).toHaveAttribute('aria-current', 'page');
    await expect(x(v, 'credito-avance')).toContainText('Sin datos');
    await expect(x(v, 'credito-meta')).toContainText('70.0%');
    await expect(x(v, 'credito-situacion')).toHaveText('Falta el estimado de compras del año. Anótalo en «Meta del año» para calcular el ritmo necesario.');
    await expect(x(v, 'credito-vacio')).toBeVisible();

    // La meta del año: 70 % y compras estimadas de 4,000,000.
    await x(v, 'credito-objetivo').fill('0');
    await x(v, 'credito-guardar-meta').click();
    await expect(x(v, 'credito-meta-fallas')).toHaveText('El objetivo va de 0.01% a 100%.');
    await x(v, 'credito-objetivo').fill('70');
    await x(v, 'credito-estimado').fill('4,000,000');
    await x(v, 'credito-guardar-meta').click();
    await expect(x(v, 'credito-dicho')).toHaveText('Meta de 2027 guardada.');
    await expect(x(v, 'credito-meta')).toContainText('Supone compras de $4,000,000');

    // Enero, a mano en la pantalla. Antes de guardar ya dice qué porcentaje fue a crédito.
    await expect(x(v, 'credito-mes')).toHaveValue('2027-01');
    await x(v, 'credito-total').fill('300,000');
    await x(v, 'credito-a-credito').fill('350,000');
    await x(v, 'credito-fuente').fill('Reporte mensual de compras');
    await x(v, 'credito-guardar').click();
    await expect(x(v, 'credito-fallas')).toHaveText('Lo comprado a crédito no puede ser mayor que el total.');
    await x(v, 'credito-a-credito').fill('90,000');
    await expect(x(v, 'credito-vista')).toHaveText('De ese mes, el 30.0% fue a crédito.');
    await x(v, 'credito-guardar').click();
    await expect(x(v, 'credito-dicho')).toHaveText('Enero quedó registrado.');
    await expect(x(v, 'credito-mes')).toHaveValue('2027-02');                          // la forma pasa sola al siguiente mes sin registrar

    // Febrero llega con un error de captura (100,000) y marzo bien.
    await medir(p, '2027-02', 300_000, 100_000);
    await medir(p, '2027-03', 400_000, 210_000);
    await expect(x(v, 'credito-titulo')).toHaveText('Compras a crédito 2027 · al cierre de marzo');
    await expect(x(v, 'credito-avance')).toContainText('40.0%');

    // Corregir febrero: la forma trae lo que hay y avisa que será la versión 2.
    await x(v, 'credito-corregir-2').click();
    await expect(x(v, 'credito-forma-mes').locator('h2')).toHaveText('Corregir febrero');
    await expect(x(v, 'credito-total')).toHaveValue('300,000');
    await expect(x(v, 'credito-a-credito')).toHaveValue('100,000');
    await expect(x(v, 'credito-vista')).toContainText('Se guardará como versión 2; la anterior se conserva.');
    await x(v, 'credito-a-credito').fill('120,000');
    await x(v, 'credito-fuente').fill('Reporte corregido por Finanzas');
    await x(v, 'credito-guardar').click();
    await expect(x(v, 'credito-dicho')).toHaveText('Febrero corregido. Es la versión 2; la anterior se conserva.');

    // T31: avance 42.0 %, meta 70.0 %, ritmo 79.3 %, alcanzable. La tabla es la del 11.10.
    await expect(x(v, 'credito')).toHaveAttribute('data-situacion', 'alcanzable');
    await expect(x(v, 'credito-avance')).toContainText('42.0%');
    await expect(x(v, 'credito-avance')).toContainText('$420,000 a crédito de $1,000,000');
    await expect(x(v, 'credito-meta')).toContainText('70.0%');
    await expect(x(v, 'credito-ritmo')).toContainText('79.3%');
    await expect(x(v, 'credito-situacion')).toHaveText('De lo que falta por comprar, el 79.3% debe ser a crédito. Supone compras de $4,000,000 en el año.');
    const celdas = (n: number) => x(v, `credito-mes-${n}`).locator('td.num');
    await expect(celdas(1)).toHaveText(['$300,000', '$90,000', '30.0%', '30.0%']);
    await expect(celdas(2)).toHaveText(['$300,000', '$120,000', '40.0%', '35.0%']);
    await expect(celdas(3)).toHaveText(['$400,000', '$210,000', '52.5%', '42.0%']);

    // La versión anterior de febrero se conserva y se puede ver.
    await expect(x(v, 'credito-corregido-2')).toHaveText('Versión 2');
    await x(v, 'credito-versiones-2').click();
    await expect(x(v, 'credito-version-2-2')).toContainText('Versión 2 · vigente');
    await expect(x(v, 'credito-version-2-1')).toContainText('Versión 1 · anterior');
    await expect(x(v, 'credito-version-2-1')).toContainText('$100,000');
    expect(await versiones(p, '2027-02')).toBe(2);

    // La gráfica: el acumulado al final de la línea, la meta como referencia y los datos de cada mes con ratón o teclado.
    await expect(x(v, 'grafica-acumulado')).toHaveText('42.0%');
    await expect(x(v, 'grafica-meta')).toHaveText('Meta 70.0%');
    await x(v, 'grafica-mes-3').hover();
    await expect(x(v, 'grafica-globo')).toContainText('Marzo 2027');
    await expect(x(v, 'grafica-globo')).toContainText('52.5%');
    await expect(x(v, 'grafica-globo')).toContainText('$400,000');
    await x(v, 'grafica-mes-1').focus();
    await expect(x(v, 'grafica-globo')).toContainText('Enero 2027');
    await x(v, 'grafica-mes-6').focus();
    await expect(x(v, 'grafica-globo')).toContainText('Sin medición');

    // Lo que no se guarda: cantidades que no son cantidades y sin fuente. Marzo sigue con una sola versión.
    await x(v, 'credito-corregir-3').click();
    await x(v, 'credito-total').fill('mucho');
    await x(v, 'credito-guardar').click();
    await expect(x(v, 'credito-fallas')).toHaveText('Escribe el total comprado como cantidad, por ejemplo 300,000.');
    await x(v, 'credito-total').fill('400,000');
    await x(v, 'credito-fuente').fill('  ');
    await x(v, 'credito-guardar').click();
    await expect(x(v, 'credito-fallas')).toHaveText('Escribe de dónde salen los números.');
    // Guardar lo mismo no crea otra versión.
    await x(v, 'credito-fuente').fill('Reporte mensual de compras');
    await x(v, 'credito-guardar').click();
    await expect(x(v, 'credito-dicho')).toHaveText('Marzo ya tenía esos números. No se guardó otra versión.');
    expect(await versiones(p, '2027-03')).toBe(1);

    // En la Bitácora queda cada mes y la corrección con el antes y el ahora.
    const eventos = (await consultar<Bitacora>(p, 'bitacora', { grupo: 'cambios' })).eventos;
    expect(eventos.filter((e) => e.tipo === 'medicion_credito')).toHaveLength(4);
    expect(eventos.filter((e) => e.tipo === 'meta_credito')).toHaveLength(1);
    await x(v, 'nav-bitacora').click();
    await expect(v.locator('main')).toContainText('Corrección de Febrero 2027 · versión 2');
    await expect(v.locator('main')).toContainText('Antes: Total $300,000 · A crédito $100,000');
    await expect(v.locator('main')).toContainText('Objetivo 70.0% · Compras estimadas $4,000,000');
  } finally { await p.cerrar(); }
});

test('CR11 (programa) las otras situaciones del 15.1 en pantalla: ya no alcanzable, meta asegurada, estimado rebasado, sin estimado, año cerrado y otros años', async () => {
  const p = await abrirConReloj('2027-04-05T09:00');
  try {
    const v = p.ventana;
    await ordenar(p, 'fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 4_000_000 * P });
    await medir(p, '2027-01', 3_000_000, 1_000_000);
    await x(v, 'nav-credito').click();
    await expect(x(v, 'credito')).toHaveAttribute('data-situacion', 'no_alcanzable');
    await expect(x(v, 'credito-situacion')).toHaveText('Ya no es alcanzable: aunque todo lo que falta se compre a crédito, no se llega al 70.0% con compras de $4,000,000 en el año.');
    await expect(x(v, 'credito-ritmo')).toContainText('180.0%');

    await medir(p, '2027-01', 3_500_000, 2_800_000);
    await expect(x(v, 'credito')).toHaveAttribute('data-situacion', 'meta_asegurada');
    await expect(x(v, 'credito-situacion')).toContainText('Meta asegurada: lo comprado a crédito ya cubre el 70.0% de las compras del año ($4,000,000).');
    await expect(x(v, 'credito-ritmo')).toContainText('Listo');

    // Se compró más de lo estimado: no se inventa un ritmo, se pide actualizar.
    await medir(p, '2027-02', 600_000, 0);
    await expect(x(v, 'credito-situacion')).toHaveText('Las compras reales ($4,100,000) ya superan lo estimado ($4,000,000). Actualiza el estimado del año.');
    await expect(x(v, 'credito-ritmo')).toContainText('—');
    await expect(x(v, 'credito-mes-2').locator('td.num')).toHaveText(['$600,000', '$0', '0.0%', '68.3%']);

    // Sin estimado: solo el avance.
    await x(v, 'credito-estimado').fill('');
    await x(v, 'credito-guardar-meta').click();
    await expect(x(v, 'credito-dicho')).toHaveText('Meta de 2027 guardada.');
    await expect(x(v, 'credito')).toHaveAttribute('data-situacion', 'sin_estimado');
    await expect(x(v, 'credito-avance')).toContainText('68.3%');

    // Otros años: el anterior se puede registrar completo; el siguiente todavía no empieza.
    await x(v, 'credito-anterior').click();
    await expect(x(v, 'credito-titulo')).toHaveText('Compras a crédito 2026 · sin mediciones');
    await expect(x(v, 'credito-mes').locator('option')).toHaveCount(12);
    await x(v, 'credito-siguiente').click();
    await x(v, 'credito-siguiente').click();
    await expect(x(v, 'credito-anio')).toHaveText('2028');
    await expect(x(v, 'credito-anio-futuro')).toHaveText('Ese año todavía no empieza: no hay meses que registrar.');
    await x(v, 'credito-anterior').click();

    // Diciembre cierra el año con el total real, no con el estimado.
    await ponerReloj(p, '2027-12-20T09:00');
    await medir(p, '2027-12', 0, 0);
    await expect(x(v, 'credito-titulo')).toHaveText('Compras a crédito 2027 · al cierre de diciembre');
    await expect(x(v, 'credito-situacion')).toHaveText('Año cerrado con el total real ($4,100,000). No se alcanzó la meta del 70.0%.');
    await expect(x(v, 'credito-mes-12').locator('td.num')).toHaveText(['$0', '$0', 'Sin compras', '68.3%']);
  } finally { await p.cerrar(); }
});
