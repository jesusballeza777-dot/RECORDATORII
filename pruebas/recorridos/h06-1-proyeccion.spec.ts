import { expect, test, type Locator, type Page } from '@playwright/test';
import type { ObjetivoDetalle, Proyecciones, ResultadoHitos, ResultadoObjetivo } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, ponerReloj, type Programa } from './ayuda';

// H06.1 · Proyección lineal y por curva planeada, en la pantalla. Las cifras son las de docs/CASOS-F06.md. Datos ficticios (18.3).
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const tarjeta = (v: Page, nombre: string) => x(v, 'proyeccion').filter({ hasText: nombre });
const PESO = 100;

async function irAProyecciones(p: Programa): Promise<void> {
  await x(p.ventana, 'nav-plan').click();
  await x(p.ventana, 'plan-pestana-objetivos').click();
  await x(p.ventana, 'plan-pestana-proyecciones').click();
  await expect(x(p.ventana, 'proyecciones')).toBeVisible();
}

test('T19 (programa) meta 120, 32 logrados en 4 de 12 meses: en la pantalla se lee ritmo 8, proyectado 96, faltan 88 y 11 por mes, rotulado como supuesto', async () => {
  const p = await abrirConReloj('2027-01-11T09:00');
  try {
    const v = p.ventana;
    // Sin objetivos: la pantalla lo dice y ya enseña el rótulo de supuesto.
    await irAProyecciones(p);
    await expect(x(v, 'proyecciones-supuesto')).toContainText('Esto es un supuesto. Una proyección es un cálculo, no una probabilidad.');
    await expect(x(v, 'proyecciones-vacio')).toBeVisible();

    const id = (await ordenar<ResultadoObjetivo>(p, 'crearObjetivo', { nombre: 'Visitas a proveedores', indicador: 'Visitas hechas en el año', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 120, corte: '2027-12-31' })).objetivoId;
    await irAProyecciones(p);
    const t = tarjeta(v, 'Visitas a proveedores');
    // Sin lecturas: «Sin datos», con lo que hay que hacer. Nada de ceros.
    await expect(x(t, 'proyeccion-marca')).toHaveText('Sin datos');
    await expect(x(t, 'proyeccion-sin-datos')).toHaveText('Anota el primer valor en el objetivo para poder proyectar.');
    await expect(x(t, 'proyeccion-ritmo')).toHaveCount(0);
    await expect(x(t, 'grafica-proyeccion')).toHaveCount(0);

    await ponerReloj(p, '2027-05-03T09:00');
    await ordenar(p, 'registrarLectura', { objetivoId: id, fecha: '2027-04-30', valor: 32 });
    await irAProyecciones(p);
    await expect(x(t, 'proyeccion-llevas')).toHaveText('Llevas 32 en 4 de 12 meses.');
    await expect(x(t, 'proyeccion-ritmo').locator('.cifra-valor')).toHaveText('8 por mes');
    await expect(x(t, 'proyeccion-ritmo').locator('.cifra-detalle')).toHaveText('32 entre 4 meses');
    await expect(x(t, 'proyeccion-proyectado').locator('.cifra-valor')).toHaveText('96');
    await expect(x(t, 'proyeccion-proyectado').locator('.cifra-detalle')).toHaveText('Meta: 120');
    await expect(x(t, 'proyeccion-faltan').locator('.cifra-valor')).toHaveText('88');
    await expect(x(t, 'proyeccion-necesario').locator('.cifra-valor')).toHaveText('11 por mes');
    await expect(x(t, 'proyeccion-necesario').locator('.cifra-detalle')).toHaveText('En los 8 meses que quedan');
    await expect(x(t, 'proyeccion-marca')).toHaveText('A este ritmo no llegas');
    await expect(x(t, 'proyeccion-marca-plan')).toHaveCount(0);
    // La gráfica dice lo mismo: termina en 96 y la meta es 120. Por mes se lee con el ratón o el teclado.
    await expect(x(t, 'grafica-proyectado')).toHaveText('96');
    await expect(x(t, 'grafica-meta')).toHaveText('Meta 120');
    await expect(x(t, 'grafica-mes-4')).toHaveAttribute('aria-label', 'Abril 2027: Lo logrado 32, Plan parejo 40');
    await expect(x(t, 'grafica-mes-12')).toHaveAttribute('aria-label', 'Diciembre 2027: Si sigues igual 96, Plan parejo 120');
    await x(t, 'grafica-mes-8').focus();
    await expect(x(t, 'grafica-globo')).toContainText('Agosto 2027');
    await expect(x(t, 'grafica-globo')).toContainText('Si sigues igual64');
    // El nombre lleva al objetivo; sus datos siguen como estaban.
    await x(t, 'proyeccion-nombre').click();
    await expect(x(v, 'cifra-hoy').locator('.cifra-valor')).toHaveText('32');
    await expect(x(v, 'cifra-meta').locator('.cifra-valor')).toHaveText('120');

    // Sin meses restantes muestra el resultado final.
    await ponerReloj(p, '2028-01-04T09:00');
    await ordenar(p, 'registrarLectura', { objetivoId: id, fecha: '2027-12-31', valor: 110 });
    await irAProyecciones(p);
    await expect(x(t, 'proyeccion-marca')).toHaveText('Resultado final: no se logró');
    await expect(x(t, 'proyeccion-proyectado').locator('.cifra-nombre')).toHaveText('Resultado final');
    await expect(x(t, 'proyeccion-proyectado').locator('.cifra-valor')).toHaveText('110');
    await expect(x(t, 'proyeccion-faltan').locator('.cifra-valor')).toHaveText('10');
    await expect(x(t, 'proyeccion-necesario').locator('.cifra-valor')).toHaveText('—');
    await expect(x(t, 'proyeccion-necesario').locator('.cifra-detalle')).toHaveText('Ya no quedan meses');
    await expect(x(t, 'grafica-proyectado')).toHaveCount(0);
  } finally { await p.cerrar(); }
});

test('T166 (programa) escribir la curva planeada: la suma se revisa al escribir, se ven planeado 30, desvío +2 y 128, y los datos del objetivo no cambian', async () => {
  const p = await abrirConReloj('2027-01-11T09:00');
  try {
    const v = p.ventana;
    const id = (await ordenar<ResultadoObjetivo>(p, 'crearObjetivo', { nombre: 'Visitas a proveedores', indicador: 'Visitas hechas en el año', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 120, corte: '2027-12-31' })).objetivoId;
    await ponerReloj(p, '2027-05-03T09:00');
    await ordenar(p, 'registrarLectura', { objetivoId: id, fecha: '2027-04-30', valor: 32 });
    const antes = await consultar<ObjetivoDetalle>(p, 'objetivo', { objetivoId: id });
    await irAProyecciones(p);
    const t = tarjeta(v, 'Visitas a proveedores');
    await expect(x(t, 'proyeccion-curva')).toHaveCount(0);
    await x(t, 'curva-escribir').click();
    // Empieza repartida pareja: 8.34 × 4 + 8.33 × 8 = 100.
    await expect(x(t, 'curva-mes-1')).toHaveValue('8.34');
    await expect(x(t, 'curva-mes-12')).toHaveValue('8.33');
    await expect(x(t, 'curva-suma')).toHaveText('Suma: 100%');
    // Una suma que no da 100 se avisa mientras se escribe, y no se guarda.
    const pesos = ['5', '5', '5', '10', '10', '10', '10', '10', '10', '10', '10', '5'];
    for (let i = 0; i < 12; i++) await x(t, `curva-mes-${i + 1}`).fill(i === 11 ? '2' : pesos[i]!);
    await expect(x(t, 'curva-suma')).toHaveText('Suma: 97% · faltan 3');
    await x(t, 'curva-guardar').click();
    await expect(x(t, 'curva-fallas')).toHaveText('Los pesos de la curva deben sumar 100 %.');
    await x(t, 'curva-mes-12').fill('abc');
    await x(t, 'curva-guardar').click();
    await expect(x(t, 'curva-fallas')).toHaveText('Escribe un porcentaje de 0 a 100 en cada mes.');
    await x(t, 'curva-mes-12').fill('5');
    await expect(x(t, 'curva-suma')).toHaveText('Suma: 100%');
    await x(t, 'curva-guardar').click();
    await expect(x(t, 'proyeccion-dicho')).toHaveText('Curva guardada.');
    // Caso 2A: planeado 30 (25 % del camino), 2 arriba, 128 siguiendo la curva; lo de cada mes según su peso.
    const c = x(t, 'proyeccion-curva');
    await expect(c).toHaveAttribute('data-origen', 'escrita');
    await expect(x(c, 'curva-planeado').locator('.cifra-valor')).toHaveText('30');
    await expect(x(c, 'curva-planeado').locator('.cifra-detalle')).toHaveText('25.0% del camino');
    await expect(x(c, 'curva-desvio').locator('.cifra-valor')).toHaveText('2 arriba');
    await expect(x(c, 'curva-proyectado').locator('.cifra-valor')).toHaveText('128');
    await expect(x(c, 'curva-necesario-2027-05')).toHaveText('May 11.73');
    await expect(x(c, 'curva-necesario-2027-12')).toHaveText('Dic 5.87');
    await expect(x(c, 'curva-necesario').locator('li')).toHaveCount(8);
    // Dos veredictos, cada uno con su supuesto. La línea recta sigue diciendo 96.
    await expect(x(t, 'proyeccion-marca')).toHaveText('A este ritmo no llegas');
    await expect(x(t, 'proyeccion-marca-plan')).toHaveText('Según tu plan llegas');
    await expect(x(t, 'proyeccion-proyectado').locator('.cifra-valor')).toHaveText('96');
    await expect(x(t, 'grafica-mes-4')).toHaveAttribute('aria-label', 'Abril 2027: Lo logrado 32, Tu plan 30');
    // Los datos reales no cambiaron: mismas lecturas, misma meta y mismo avance. Queda en el historial del objetivo.
    const despues = await consultar<ObjetivoDetalle>(p, 'objetivo', { objetivoId: id });
    expect(despues.lecturas).toEqual(antes.lecturas);
    expect({ ...despues.objetivo, version: 0 }).toEqual({ ...antes.objetivo, version: 0 });
    await x(t, 'proyeccion-nombre').click();
    await expect(x(v, 'objetivo-historial').locator('li').first()).toContainText('Escribiste la curva planeada de «Visitas a proveedores»');
    await expect(x(v, 'objetivo-historial').locator('li').first()).toContainText('Peso de cada mes: 5% · 5% · 5% · 10%');
    // Quitarla: el plan vuelve a ser parejo.
    await irAProyecciones(p);
    await x(t, 'curva-escribir').click();
    await expect(x(t, 'curva-mes-4')).toHaveValue('10');
    await x(t, 'curva-quitar').click();
    await expect(x(t, 'proyeccion-dicho')).toHaveText('Curva quitada. El plan vuelve a ser parejo.');
    await expect(x(t, 'proyeccion-curva')).toHaveCount(0);
    await expect(x(t, 'proyeccion-marca-plan')).toHaveCount(0);
  } finally { await p.cerrar(); }
});

test('T167 (programa) crédito y objetivo por hitos: pesos a crédito con el porcentaje de cierre, y la curva que sale de los hitos', async () => {
  const p = await abrirConReloj('2027-01-11T09:00');
  try {
    const v = p.ventana;
    await ordenar(p, 'crearObjetivo', { nombre: 'Crédito 2027', indicador: 'Compras a crédito', unidad: 'porcentaje', fuente: 'credito', corte: '2027-12-31' });
    const hitos = (await ordenar<ResultadoObjetivo>(p, 'crearObjetivo', { nombre: 'Crédito con cinco proveedores', indicador: 'Avance por hitos', unidad: 'porcentaje', fuente: 'hitos', corte: '2027-12-31' })).objetivoId;
    const h = await ordenar<ResultadoHitos>(p, 'guardarHitos', { objetivoId: hitos, version: 1, hitos: [
      { nombre: 'Diagnóstico', fecha: '2027-02-28', pesoPb: 2000 }, { nombre: 'Negociación', fecha: '2027-06-30', pesoPb: 3000 },
      { nombre: 'Firma', fecha: '2027-09-30', pesoPb: 3000 }, { nombre: 'Arranque', fecha: '2027-12-15', pesoPb: 2000 }] });
    await ponerReloj(p, '2027-02-26T09:00');
    const detalle = await consultar<ObjetivoDetalle>(p, 'objetivo', { objetivoId: hitos });
    await ordenar(p, 'aceptarHito', { hitoId: detalle.hitos[0]!.id, version: h.version });
    await ponerReloj(p, '2027-05-03T09:00');
    for (const mes of ['2027-01', '2027-02', '2027-03', '2027-04']) await ordenar(p, 'registrarMedicion', { mes, totalCentavos: 100_000 * PESO, creditoCentavos: 60_000 * PESO, fuente: 'Reporte mensual (ficticio)' });
    await irAProyecciones(p);

    // Crédito sin estimado de compras: ritmo y proyectado sí; «faltan» y «necesario», sin datos, con lo que hay que hacer.
    const c = tarjeta(v, 'Crédito 2027');
    await expect(x(c, 'proyeccion-llevas')).toHaveText('Llevas $240,000 en 4 de 12 meses.');
    await expect(x(c, 'proyeccion-ritmo').locator('.cifra-valor')).toHaveText('$60,000 por mes');
    await expect(x(c, 'proyeccion-proyectado').locator('.cifra-valor')).toHaveText('$720,000');
    await expect(x(c, 'proyeccion-faltan').locator('.cifra-valor')).toHaveText('Sin datos');
    await expect(x(c, 'proyeccion-necesario').locator('.cifra-valor')).toHaveText('Sin datos');
    await expect(x(c, 'proyeccion-nota')).toHaveText('Falta el estimado de compras del año. Escríbelo en «Crédito» para saber cuánto falta en pesos.');
    await expect(x(c, 'proyeccion-cierre')).toHaveText('A este ritmo el año cerraría en 60.0% a crédito. La meta es 70.0%.');
    await expect(x(c, 'proyeccion-marca')).toHaveText('A este ritmo no llegas');
    // Caso 3A, con el estimado de $1,200,000: meta $840,000, faltan $600,000, $75,000 por mes.
    await ordenar(p, 'fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 1_200_000 * PESO });
    await irAProyecciones(p);
    await expect(x(c, 'proyeccion-proyectado').locator('.cifra-detalle')).toHaveText('Meta: $840,000');
    await expect(x(c, 'proyeccion-faltan').locator('.cifra-valor')).toHaveText('$600,000');
    await expect(x(c, 'proyeccion-necesario').locator('.cifra-valor')).toHaveText('$75,000 por mes');
    await expect(x(c, 'proyeccion-estimado')).toHaveText('Los pesos que faltan se calculan con tu estimado de compras del año: $1,200,000.');
    await expect(x(c, 'proyeccion-nota')).toHaveCount(0);
    await expect(x(c, 'grafica-proyectado')).toHaveText('$720,000');
    await expect(x(c, 'grafica-mes-2')).toHaveAttribute('aria-label', 'Febrero 2027: Lo logrado $120,000, Plan parejo $140,000');

    // Caso 2B, por hitos: va en el plan (20 % planeado, 20 % hecho) aunque en línea recta daría 60 %.
    const t = tarjeta(v, 'Crédito con cinco proveedores');
    await expect(x(t, 'proyeccion-llevas')).toHaveText('Llevas 20.0 puntos en 4 de 12 meses.');
    await expect(x(t, 'proyeccion-ritmo').locator('.cifra-valor')).toHaveText('5.0 puntos por mes');
    await expect(x(t, 'proyeccion-proyectado').locator('.cifra-valor')).toHaveText('60.0%');
    await expect(x(t, 'proyeccion-faltan').locator('.cifra-valor')).toHaveText('80.0 puntos');
    await expect(x(t, 'proyeccion-marca')).toHaveText('A este ritmo no llegas');
    await expect(x(t, 'proyeccion-marca-plan')).toHaveText('Según tu plan llegas');
    const curva = x(t, 'proyeccion-curva');
    await expect(curva).toHaveAttribute('data-origen', 'hitos');
    await expect(curva).toContainText('La curva sale de las fechas y los pesos de los hitos.');
    await expect(x(curva, 'curva-planeado').locator('.cifra-valor')).toHaveText('20.0%');
    await expect(x(curva, 'curva-desvio').locator('.cifra-valor')).toHaveText('En el plan');
    await expect(x(curva, 'curva-proyectado').locator('.cifra-valor')).toHaveText('100.0%');
    await expect(x(curva, 'curva-necesario-2027-06')).toHaveText('Jun 30.0 puntos');
    await expect(x(curva, 'curva-necesario-2027-05')).toHaveText('May 0.0 puntos');
    // A un objetivo por hitos no se le escribe curva: no hay botón.
    await expect(x(t, 'curva-escribir')).toHaveCount(0);
    await expect(x(c, 'curva-escribir')).toBeVisible();
    // Lo que se ve es lo que da la consulta.
    const datos = await consultar<Proyecciones>(p, 'proyecciones');
    expect(datos.objetivos.map((o) => [o.nombre, o.lineal?.proyectado ?? null, o.alcanza]).sort((a, b) => String(a[0]).localeCompare(String(b[0])))).toEqual([['Crédito 2027', 720_000 * PESO, false], ['Crédito con cinco proveedores', 6000, false]]);
  } finally { await p.cerrar(); }
});
