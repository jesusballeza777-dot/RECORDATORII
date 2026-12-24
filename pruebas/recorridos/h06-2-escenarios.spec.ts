import { expect, test, type Locator, type Page } from '@playwright/test';
import type { ObjetivoDetalle, Proyecciones, ResultadoObjetivo } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, ponerReloj, type Programa } from './ayuda';

// H06.2 · Escenarios: cambiar supuestos sin tocar datos, en la pantalla. Casos de docs/CASOS-F06.md, sección 4. Datos ficticios (18.3).
const x = (pagina: Page | Locator, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const tarjeta = (v: Page, nombre: string) => x(v, 'proyeccion').filter({ hasText: nombre });
const fila = (t: Locator, cual: string) => x(t, `escenario-fila-${cual}`).locator('td');

async function irAProyecciones(p: Programa): Promise<void> {
  await x(p.ventana, 'nav-plan').click();
  await x(p.ventana, 'plan-pestana-objetivos').click();
  await x(p.ventana, 'plan-pestana-proyecciones').click();
  await expect(x(p.ventana, 'proyecciones')).toBeVisible();
}
/** Visitas a proveedores: meta 120, 32 al 30 de abril (caso 1A). Devuelve el objetivo tal como quedó. */
async function visitasCon32(p: Programa): Promise<string> {
  const id = (await ordenar<ResultadoObjetivo>(p, 'crearObjetivo', { nombre: 'Visitas a proveedores', indicador: 'Visitas hechas en el año', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 120, corte: '2027-12-31' })).objetivoId;
  await ponerReloj(p, '2027-05-03T09:00');
  await ordenar(p, 'registrarLectura', { objetivoId: id, fecha: '2027-04-30', valor: 32 });
  return id;
}
/** El plan real, como lo devuelve el programa: objetivo, lecturas y su proyección (sin la lista de escenarios). */
async function planReal(p: Programa, id: string): Promise<string> {
  const detalle = await consultar<ObjetivoDetalle>(p, 'objetivo', { objetivoId: id });
  const proyeccion = (await consultar<Proyecciones>(p, 'proyecciones')).objetivos.find((o) => o.objetivoId === id)!;
  return JSON.stringify({ objetivo: detalle.objetivo, lecturas: detalle.lecturas, proyeccion: { ...proyeccion, escenarios: [], escenariosArchivados: [] } });
}

test('T181 (programa) abrir un escenario, mover los números y cerrarlo sin guardar deja el plan idéntico', async () => {
  const p = await abrirConReloj('2027-01-11T09:00');
  try {
    const v = p.ventana, id = await visitasCon32(p), antes = await planReal(p, id);
    await irAProyecciones(p);
    const t = tarjeta(v, 'Visitas a proveedores');
    await expect(x(t, 'escenarios-vacio')).toHaveText('Prueba un «¿qué pasaría si…?» sin mover tus datos.');
    await x(t, 'escenario-probar').click();
    await expect(x(t, 'escenario-aviso')).toContainText('Escenario. Aquí puedes mover los números: tus datos reales no cambian.');
    // Abre con los datos reales: nada cambia todavía.
    await expect(x(t, 'escenario-meta')).toHaveValue('120');
    await expect(x(t, 'escenario-actual')).toHaveValue('32');
    await expect(x(t, 'escenario-transcurridos')).toHaveValue('4');
    await expect(x(t, 'escenario-totales')).toHaveValue('12');
    await expect(x(t, 'escenario-ritmoFuturo')).toHaveValue('');
    await expect(x(t, 'escenario-real-ritmoFuturo')).toHaveText('Real: 8');
    await expect(x(t, 'escenario-cambia')).toHaveText('Sin cambios contra los datos reales');
    await expect(x(t, 'escenario-veredicto')).toHaveText('Con estos supuestos no llegas');
    await expect(fila(t, 'proyectado')).toHaveText(['96', '96', 'igual']);

    // 4A: 11 por mes de aquí en adelante → 120: llega justo.
    await x(t, 'escenario-ritmoFuturo').fill('11');
    await expect(x(t, 'escenario-cambia')).toHaveText('Cambia el ritmo');
    await expect(x(t, 'escenario-veredicto')).toHaveText('Con estos supuestos llegas');
    await expect(fila(t, 'proyectado')).toHaveText(['96', '120', '+24']);
    await expect(fila(t, 'faltan')).toHaveText(['88', '88', 'igual']);
    await expect(fila(t, 'necesario')).toHaveText(['11', '11', 'igual']);
    await expect(fila(t, 'llega')).toHaveText(['No', 'Sí', 'cambia el resultado']);
    await expect(x(x(t, 'escenario-panel'), 'grafica-proyectado')).toHaveText('120');
    // 4D: ya llevara 40, meta 150, a 12 por mes → 136; faltan 110; 13.75 por mes.
    await x(t, 'escenario-actual').fill('40');
    await x(t, 'escenario-meta').fill('150');
    await x(t, 'escenario-ritmoFuturo').fill('12');
    await expect(x(t, 'escenario-cambia')).toHaveText('Cambia la meta, dónde voy, el ritmo');
    await expect(fila(t, 'proyectado')).toHaveText(['96', '136', '+40']);
    await expect(fila(t, 'faltan')).toHaveText(['88', '110', '+22']);
    await expect(fila(t, 'necesario')).toHaveText(['11', '13.75', '+2.75']);
    await expect(fila(t, 'llega')).toHaveText(['No', 'No', '—']);
    // Lo que no se calcula se dice, sin cifras inventadas.
    await x(t, 'escenario-transcurridos').fill('13');
    await expect(x(t, 'escenario-invalido')).toHaveText('Los meses transcurridos no pueden pasar de los meses en total.');
    await expect(x(t, 'escenario-tabla')).toHaveCount(0);
    await x(t, 'escenario-transcurridos').fill('doce');
    await expect(x(t, 'escenario-invalido')).toHaveText('Escribe los meses transcurridos con un número entero.');
    await x(t, 'escenario-volver').click();
    await expect(x(t, 'escenario-cambia')).toHaveText('Sin cambios contra los datos reales');
    await x(t, 'escenario-usar-necesario').click();
    await expect(x(t, 'escenario-ritmoFuturo')).toHaveValue('11');

    // Mientras tanto, la tarjeta real sigue diciendo lo de siempre.
    await expect(x(t, 'proyeccion-proyectado').locator('.cifra-valor')).toHaveText('96');
    await expect(x(t, 'proyeccion-marca')).toHaveText('A este ritmo no llegas');
    // Cerrar sin guardar: no queda ningún escenario y el plan es exactamente el mismo.
    await x(t, 'escenario-cerrar').click();
    await expect(x(t, 'escenario-panel')).toHaveCount(0);
    await expect(x(t, 'escenario')).toHaveCount(0);
    expect(await planReal(p, id)).toBe(antes);
    expect((await consultar<Proyecciones>(p, 'proyecciones')).objetivos[0]!.escenarios).toEqual([]);
  } finally {
    await p.cerrar();
  }
});

test('T182 (programa) guardar, abrir, cambiar, archivar y regresar un escenario: el plan real queda idéntico y todo queda en el historial', async () => {
  const p = await abrirConReloj('2027-01-11T09:00');
  try {
    const v = p.ventana, id = await visitasCon32(p), antes = await planReal(p, id);
    await irAProyecciones(p);
    const t = tarjeta(v, 'Visitas a proveedores');
    await x(t, 'escenario-probar').click();
    await x(t, 'escenario-ritmoFuturo').fill('11');
    // Sin nombre no se guarda.
    await x(t, 'escenario-guardar').click();
    await expect(x(t, 'escenario-fallas')).toHaveText('Ponle un nombre al escenario.');
    await x(t, 'escenario-nombre').fill('Si hago 11 por mes');
    await x(t, 'escenario-guardar').click();
    await expect(x(t, 'proyeccion-dicho')).toHaveText('Escenario «Si hago 11 por mes» guardado. Tus datos reales siguen iguales.');
    const e = x(t, 'escenario');
    await expect(e).toHaveCount(1);
    await expect(x(e, 'escenario-titulo')).toHaveText('Si hago 11 por mes');
    await expect(x(e, 'escenario-llega')).toHaveText('llega');
    await expect(x(e, 'escenario-resumen')).toHaveText('Proyectado: 120 · Cambia el ritmo · Guardado hoy 09:00');
    await expect(x(e, 'escenario-base-cambio')).toHaveCount(0);
    expect(await planReal(p, id)).toBe(antes);
    await expect(x(t, 'proyeccion-proyectado').locator('.cifra-valor')).toHaveText('96');

    // Otro con el mismo nombre no entra.
    await x(t, 'escenario-probar').click();
    await x(t, 'escenario-meta').fill('100');
    await x(t, 'escenario-nombre').fill('si hago 11 POR mes');
    await x(t, 'escenario-guardar').click();
    await expect(x(t, 'escenario-fallas')).toHaveText('Ya hay un escenario con ese nombre en este objetivo.');
    await x(t, 'escenario-nombre').fill('Si la meta baja a 100');
    await x(t, 'escenario-guardar').click();
    await expect(x(t, 'escenario')).toHaveCount(2);
    await expect(x(t, 'escenario').filter({ hasText: 'Si la meta baja a 100' }).locator('[data-prueba="escenario-resumen"]')).toHaveText('Proyectado: 96 · Cambia la meta · Guardado hoy 09:00');
    await expect(x(t, 'escenario').filter({ hasText: 'Si la meta baja a 100' }).locator('[data-prueba="escenario-llega"]')).toHaveText('no llega');

    // Abrirlo trae sus supuestos; cambiarlo (4C) lo actualiza.
    await x(t, 'escenario').filter({ hasText: 'Si la meta baja a 100' }).locator('[data-prueba="escenario-abrir"]').click();
    await expect(x(t, 'escenario-meta')).toHaveValue('100');
    await expect(x(t, 'escenario-nombre')).toHaveValue('Si la meta baja a 100');
    await expect(fila(t, 'necesario')).toHaveText(['11', '8.5', '−2.5']);
    await x(t, 'escenario-meta').fill('120');
    await x(t, 'escenario-totales').fill('15');
    await x(t, 'escenario-nombre').fill('Si me dan hasta marzo');
    await expect(fila(t, 'proyectado')).toHaveText(['96', '120', '+24']);
    await expect(fila(t, 'necesario')).toHaveText(['11', '8', '−3']);
    await x(t, 'escenario-guardar').click();
    await expect(x(t, 'proyeccion-dicho')).toHaveText('Escenario «Si me dan hasta marzo» actualizado.');
    await expect(x(t, 'escenario').filter({ hasText: 'Si me dan hasta marzo' }).locator('[data-prueba="escenario-resumen"]')).toContainText('Proyectado: 120 · Cambia los meses en total');

    // Archivar y regresar.
    await x(t, 'escenario').filter({ hasText: 'Si hago 11 por mes' }).locator('[data-prueba="escenario-archivar"]').click();
    await expect(x(t, 'proyeccion-dicho')).toHaveText('Escenario «Si hago 11 por mes» archivado.');
    await expect(x(t, 'escenario')).toHaveCount(1);
    await x(t, 'escenarios-archivados').click();
    await expect(x(t, 'escenario')).toHaveCount(2);
    await x(t, 'escenario-restaurar').click();
    await expect(x(t, 'proyeccion-dicho')).toHaveText('Escenario «Si hago 11 por mes» de regreso.');
    await expect(x(t, 'escenarios-archivados')).toHaveCount(0);

    // El plan real no se movió, y el historial cuenta cada paso con sus supuestos.
    expect(await planReal(p, id)).toBe(antes);
    await x(v, 'nav-bitacora').click();
    await expect(x(v, 'titulo-bitacora')).toBeVisible();
    const bitacora = v.locator('main');
    await expect(bitacora).toContainText('Guardaste el escenario «Si hago 11 por mes» de «Visitas a proveedores»');
    await expect(bitacora).toContainText('Supone ritmo desde hoy (por mes): 11');
    await expect(bitacora).toContainText('Proyectado: 120 (llega)');
    await expect(bitacora).toContainText('No cambió ningún dato real.');
    await expect(bitacora).toContainText('Cambiaste el escenario «Si me dan hasta marzo» de «Visitas a proveedores»');
    await expect(bitacora).toContainText('Supone meses en total: 15');
    await expect(bitacora).toContainText('Antes proyectaba 96');
    await expect(bitacora).toContainText('Archivaste el escenario «Si hago 11 por mes» de «Visitas a proveedores»');
    await expect(bitacora).toContainText('Regresaste el escenario «Si hago 11 por mes» de «Visitas a proveedores»');
  } finally {
    await p.cerrar();
  }
});

test('T183 (programa) un escenario guardado conserva sus cifras cuando los datos cambian, lo avisa y se puede poner al día', async () => {
  const p = await abrirConReloj('2027-01-11T09:00');
  try {
    const v = p.ventana, id = await visitasCon32(p);
    await ordenar(p, 'guardarEscenario', { objetivoId: id, nombre: 'Si hago 11 por mes', supuestos: { meta: 120, actual: 32, transcurridos: 4, totales: 12, ritmoFuturo: 11 } });
    await ponerReloj(p, '2027-07-01T09:00');
    await ordenar(p, 'registrarLectura', { objetivoId: id, fecha: '2027-06-30', valor: 60 });
    await irAProyecciones(p);
    const t = tarjeta(v, 'Visitas a proveedores'), e = x(t, 'escenario');
    // Lo real ya es otro (60 en 6 meses: ritmo 10, proyectado 120); el escenario guarda lo de su día.
    await expect(x(t, 'proyeccion-proyectado').locator('.cifra-valor')).toHaveText('120');
    await expect(x(e, 'escenario-resumen')).toHaveText('Proyectado: 120 · Cambia el ritmo · Guardado lun 3 may, 09:00');
    await expect(x(e, 'escenario-base-cambio')).toHaveText('Tus datos reales cambiaron desde que lo guardaste. Estas cifras son las de ese día.');
    // Ponerlo al día: conserva «11 por mes» y toma el 60 en 6 meses de hoy → 60 + 11 × 6 = 126.
    await x(e, 'escenario-recalcular').click();
    await expect(x(t, 'escenario-actual')).toHaveValue('60');
    await expect(x(t, 'escenario-transcurridos')).toHaveValue('6');
    await expect(x(t, 'escenario-ritmoFuturo')).toHaveValue('11');
    await expect(x(t, 'escenario-cambia')).toHaveText('Cambia el ritmo');
    await expect(fila(t, 'proyectado')).toHaveText(['120', '126', '+6']);
    await x(t, 'escenario-guardar').click();
    await expect(x(t, 'proyeccion-dicho')).toHaveText('Escenario «Si hago 11 por mes» actualizado.');
    await expect(x(e, 'escenario-base-cambio')).toHaveCount(0);
    await expect(x(e, 'escenario-resumen')).toHaveText('Proyectado: 126 · Cambia el ritmo · Guardado hoy 09:00');
    await x(v, 'nav-bitacora').click();
    await expect(v.locator('main')).toContainText('Recalculaste el escenario «Si hago 11 por mes» de «Visitas a proveedores» con los datos de hoy');
    await expect(v.locator('main')).toContainText('Antes proyectaba 120');
  } finally {
    await p.cerrar();
  }
});
