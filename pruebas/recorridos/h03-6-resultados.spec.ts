import { expect, test, type Page } from '@playwright/test';
import type { Bitacora, DetalleFicha, ResultadoCapturar, ResultadosDelDia } from '../../src/compartido/tipos';
import { abrirConReloj, avanzarReloj, consultar, ordenar, type Programa } from './ayuda';

// H03.6 · Tres resultados del día (11.1). Datos ficticios (18.3). Lunes 4 de enero de 2027.
const LUNES = '2027-01-04', MARTES = '2027-01-05';
async function ficha(p: Programa, texto: string, planFecha: string, duracionMin?: number): Promise<string> {
  const f = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto, origen: 'manual' })).fichaId;
  await ordenar(p, 'moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: 'Avanzar', planFecha } });
  if (duracionMin) await ordenar(p, 'editarFicha', { fichaId: f, version: 2, campos: { duracionMin } });
  return f;
}
const x = (pagina: Page, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const numeros = async (p: Programa) => (await consultar<ResultadosDelDia>(p, 'resultados')).resultados.map((r) => r.numero);

test('PR11 (programa) elegir, ordenar, cambiar y quitar los tres resultados; máximo tres; cada cambio queda en la Bitácora y la ficha no cambia', async () => {
  const p = await abrirConReloj('2027-01-04T09:00');
  try {
    const v = p.ventana;
    const a = await ficha(p, 'Dejar lista la solicitud para Finanzas', LUNES, 60);
    await ficha(p, 'Revisar lista de precios de Frenos Prueba', LUNES, 45);
    await ficha(p, 'Llamar a Laura por el convenio', MARTES);
    await ficha(p, 'Comparar cotizaciones de Llantas Muestra', LUNES, 30);
    await ordenar(p, 'capturar', { texto: 'Algo sin clasificar', origen: 'manual' });
    const antes = (await consultar<DetalleFicha>(p, 'ficha', { fichaId: a })).ficha;

    // Al abrir: tres lugares; solo el primero se puede elegir.
    await expect(x(v, 'tres-resultados')).toBeVisible();
    await expect(x(v, 'metas-avance')).toHaveText('Lo que hoy sí debe quedar hecho. Máximo tres.');
    await expect(x(v, 'meta-elegir-1')).toBeEnabled();
    await expect(x(v, 'meta-elegir-2')).toBeDisabled();
    await expect(x(v, 'meta-elegir-3')).toBeDisabled();

    // Elegir: primero lo planeado para hoy; lo de otro día, aparte; lo de la Bandeja no se ofrece.
    await x(v, 'meta-elegir-1').click();
    await expect(x(v, 'metas-elegir')).toContainText('Elige tu resultado 1');
    await expect(x(v, 'candidatas-del_dia').locator('.candidata')).toHaveCount(3);
    await expect(x(v, 'candidatas-otra').locator('.candidata')).toHaveCount(1);
    await expect(x(v, 'candidata-5')).toHaveCount(0);
    await x(v, 'candidata-1').click();
    await expect(x(v, 'metas-dicho')).toHaveText('P-001 es resultado de hoy.');
    await expect(x(v, 'meta-1')).toContainText('P-001 Dejar lista la solicitud para Finanzas');
    await expect(x(v, 'meta-min-1')).toHaveText('60 min');
    await x(v, 'meta-elegir-2').click();
    await expect(x(v, 'candidata-1')).toHaveCount(0);                      // lo ya elegido no se ofrece otra vez
    await x(v, 'candidata-2').click();
    await x(v, 'meta-elegir-3').click();
    await x(v, 'candidata-3').click();
    await expect(x(v, 'meta-3')).toContainText('P-003 Llamar a Laura por el convenio');
    await expect(x(v, 'meta-min-3')).toHaveText('Sin duración');
    await expect(x(v, 'metas-avance')).toHaveText('0 de 3 logrados');
    expect(await numeros(p)).toEqual([1, 2, 3]);
    // Máximo tres: ya no hay lugar para elegir otro, y el programa rechaza un cuarto.
    await expect(v.locator('[data-prueba^="meta-elegir-"]')).toHaveCount(0);
    const cuatro = await p.ventana.evaluate(async (ids) => (window as unknown as { axiom: { ordenar(n: string, id: string, e: unknown): Promise<{ ok: boolean; codigo?: string }> } }).axiom
      .ordenar('fijarPrioridades', crypto.randomUUID(), { fecha: '2027-01-04', fichas: ids }), [...(await consultar<ResultadosDelDia>(p, 'resultados')).resultados.map((r) => r.fichaId), (await consultar<ResultadosDelDia>(p, 'resultados')).candidatas[0]!.fichaId]);
    expect(cuatro).toMatchObject({ ok: false, codigo: 'MAXIMO_TRES_RESULTADOS' });

    // Ordenar: subir el tercero dos veces lo deja primero.
    await expect(x(v, 'meta-subir-1')).toBeDisabled();
    await expect(x(v, 'meta-bajar-3')).toBeDisabled();
    await x(v, 'meta-subir-3').click();
    await expect(x(v, 'metas-dicho')).toHaveText('Orden guardado.');
    await expect(x(v, 'meta-2')).toHaveAttribute('data-numero', '3');
    await x(v, 'meta-subir-2').click();
    await expect(x(v, 'meta-1')).toHaveAttribute('data-numero', '3');
    expect(await numeros(p)).toEqual([3, 1, 2]);

    // Cambiar: el segundo por otro pendiente.
    await x(v, 'meta-cambiar-2').click();
    await expect(x(v, 'metas-elegir')).toContainText('Cambia tu resultado 2 por otro');
    await x(v, 'candidata-4').click();
    await expect(x(v, 'meta-2')).toContainText('P-004 Comparar cotizaciones de Llantas Muestra');
    expect(await numeros(p)).toEqual([3, 4, 2]);

    // Quitar: el lugar queda libre y la ficha sigue igual.
    await x(v, 'meta-quitar-1').click();
    await expect(x(v, 'metas-dicho')).toHaveText('P-003 ya no es resultado de hoy. La ficha quedó igual.');
    await expect(x(v, 'meta-elegir-3')).toBeEnabled();
    expect(await numeros(p)).toEqual([4, 2]);

    // Lograr uno: se marca y cuenta. La ficha lo dice mientras sigue abierta.
    await x(v, 'meta-abrir-2').click();
    await expect(x(v, 'es-resultado')).toHaveText('Es tu resultado 2 de hoy.');
    const f2 = (await consultar<ResultadosDelDia>(p, 'resultados')).resultados[1]!;
    await ordenar(p, 'completar', { fichaId: f2.fichaId, version: f2.version, resultado: 'Lista revisada' });
    await x(v, 'nav-hoy').click();
    await expect(x(v, 'meta-2')).toHaveAttribute('data-logrado', 'si');
    await expect(x(v, 'meta-2')).toContainText('Logrado');
    await expect(x(v, 'metas-avance')).toHaveText('1 de 2 logrados');

    // Nada de esto tocó la ficha que entró y salió de la lista.
    expect((await consultar<DetalleFicha>(p, 'ficha', { fichaId: a })).ficha).toMatchObject({ version: antes.version, planFecha: antes.planFecha, estado: antes.estado });
    // Cada cambio quedó en la Bitácora, dicho en palabras.
    const cambios = (await consultar<Bitacora>(p, 'bitacora', { grupo: 'cambios' })).eventos.filter((e) => e.tipo === 'prioridades');
    expect(cambios).toHaveLength(7);
    await x(v, 'nav-bitacora').click();
    await expect(v.locator('main')).toContainText('Resultados del día');
    await expect(v.locator('main')).toContainText('Ahora: 1. P-004 Comparar cotizaciones de Llantas Muestra · 2. P-002 Revisar lista de precios de Frenos Prueba');
  } finally { await p.cerrar(); }
});

test('PR12 (programa) «Después» muestra los bloques que faltan hoy y lleva a la Agenda; al día siguiente los resultados empiezan vacíos y los de ayer siguen guardados', async () => {
  const p = await abrirConReloj('2027-01-04T09:00');
  try {
    const v = p.ventana;
    const a = await ficha(p, 'Lista de precios de Frenos Prueba', LUNES, 60);
    await expect(x(v, 'despues-bloque')).toHaveCount(0);
    await expect(x(v, 'despues-cierre')).toHaveText('18:00Cierre del día');          // H03.7: la hora del cierre siempre está al final
    await ordenar(p, 'moverBloque', { tipo: 'reunion', titulo: 'Junta con Finanzas', fecha: LUNES, inicio: '08:00', fin: '08:45' });      // ya terminó: no sale
    await ordenar(p, 'moverBloque', { tipo: 'trabajo', fichaId: a, fecha: LUNES, inicio: '08:30', fin: '09:30' });                       // está en curso
    await ordenar(p, 'moverBloque', { tipo: 'trabajo', titulo: 'Clasificar Bandeja', fecha: LUNES, inicio: '17:30', fin: '18:00' });
    await ordenar(p, 'moverBloque', { tipo: 'ocupado', titulo: 'Dentista', fecha: MARTES, inicio: '16:00', fin: '17:00' });
    await expect(x(v, 'despues-bloque')).toHaveCount(2);
    await expect(x(v, 'despues-bloque').nth(0)).toHaveText('Ahora, hasta 09:30P-001 · Lista de precios de Frenos Prueba');
    await expect(x(v, 'despues-bloque').nth(0)).toHaveAttribute('data-ahora', 'si');
    await expect(x(v, 'despues-bloque').nth(1)).toHaveText('17:30Trabajo: Clasificar Bandeja');
    // En «Lo que viene» el bloque de las 17:30 aparece como parte del día.
    await expect(x(v, 'proximo-bloque').first()).toContainText('Clasificar Bandeja');
    await x(v, 'despues-agenda').click();
    await expect(x(v, 'agenda-fecha')).toHaveText('Agenda · lunes 4 de enero');
    await expect(x(v, 'bloque')).toHaveCount(3);

    // Resultado de hoy, y amanece el martes.
    await ordenar(p, 'fijarPrioridades', { fecha: LUNES, fichas: [a] });
    await x(v, 'nav-hoy').click();
    await expect(x(v, 'meta-1')).toHaveAttribute('data-numero', '1');
    await avanzarReloj(p, 24 * 60);
    await expect(x(v, 'fecha-hoy')).toContainText('Martes 5 de enero');
    await expect(x(v, 'meta-elegir-1')).toBeEnabled();
    await expect(v.locator('[data-prueba^="meta-abrir-"]')).toHaveCount(0);
    await expect(x(v, 'despues-bloque')).toHaveText('16:00Ocupado: Dentista');
    // El pendiente de ayer se ofrece aparte, como atrasado.
    await x(v, 'meta-elegir-1').click();
    await expect(x(v, 'candidatas-atrasada')).toContainText('P-001');
    await x(v, 'metas-cancelar').click();
    await expect(x(v, 'metas-elegir')).toHaveCount(0);
    // Lo de ayer quedó como estaba.
    expect((await consultar<ResultadosDelDia>(p, 'resultados', { fecha: LUNES })).resultados.map((r) => r.numero)).toEqual([1]);
  } finally { await p.cerrar(); }
});
