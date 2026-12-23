import { expect, test } from '@playwright/test';
import type { CentroDeAvisos, DetalleFicha, ResultadoCapturar } from '../../src/compartido/tipos';
import { abrirConReloj, avisosEnPC, consultar, ordenar, ponerReloj } from './ayuda';

// H02.7 · Bloqueos y dependencias (R02, 6.3, 14.2). Aceptación: los ciclos se rechazan. Prueba T13. Datos ficticios (18.3).

test('T13 en pantalla: A depende de B; ligar B con A se rechaza, dice qué vínculo ya existe y lo conserva', async () => {
  const p = await abrirConReloj('2027-01-04T10:00');
  try {
    const v = p.ventana;
    const a = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Instalar la rampa en el taller Norte', origen: 'manual' });
    const b = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Comprar la rampa hidráulica', origen: 'manual' });
    const detalle = (id: string): Promise<DetalleFicha> => consultar<DetalleFicha>(p, 'ficha', { fichaId: id });
    const ligadas = v.locator('[data-prueba="dependencias"]');

    // P-001 depende de P-002: se busca por texto, se elige y se dice qué se necesita de ella.
    await v.locator('[data-prueba="nav-bandeja"]').click();
    await v.locator('[data-prueba="bandeja-abrir"]').click();
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toContainText('P-001');
    await ligadas.locator('[data-prueba="dependencia-agregar"]').click();
    await expect(ligadas.locator('[data-prueba="dependencia-ligar"]')).toBeDisabled();
    // Ella misma no se ofrece: una ficha no depende de sí misma.
    await ligadas.locator('[data-prueba="dependencia-buscar"]').fill('instalar');
    await expect(ligadas.locator('[data-prueba="dependencia-nada"]')).toBeVisible();
    await ligadas.locator('[data-prueba="dependencia-buscar"]').fill('comprar');
    await ligadas.locator('[data-prueba="dependencia-elegir-2"]').click();
    await expect(ligadas.locator('[data-prueba="dependencia-elegida"]')).toContainText('Depende de P-002');
    await ligadas.locator('[data-prueba="dependencia-condicion"]').fill('Que llegue la rampa');
    await ligadas.locator('[data-prueba="dependencia-ligar"]').click();
    const previa = ligadas.locator('[data-prueba="dependencias-previas"] [data-prueba="vinculo-ficha"]');
    await expect(previa).toContainText('P-002');
    await expect(previa).toContainText('Necesita: Que llegue la rampa');
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('En Bandeja');      // ligar no cambia el estado
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Depende de P-002');

    // Desde P-002 se ve quién la espera. Ligarla al revés se rechaza y dice por qué.
    await previa.locator('[data-prueba="vinculo-abrir"]').click();
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toContainText('P-002');
    await expect(ligadas.locator('[data-prueba="dependencias-siguientes"]')).toContainText('P-001');
    await ligadas.locator('[data-prueba="dependencia-agregar"]').click();
    await ligadas.locator('[data-prueba="dependencia-buscar"]').fill('P-1');
    await ligadas.locator('[data-prueba="dependencia-elegir-1"]').click();
    await ligadas.locator('[data-prueba="dependencia-ligar"]').click();
    const fallas = ligadas.locator('[data-prueba="dependencia-fallas"] li');
    await expect(fallas).toHaveText(['Esas fichas se bloquearían entre sí.', 'P-001 ya depende de P-002.']);
    // T13: el primer vínculo sigue igual y el segundo no existe.
    expect((await detalle(a.fichaId)).dependencias.previas).toMatchObject([{ numero: 2, condicion: 'Que llegue la rampa', liberadaEn: null }]);
    expect((await detalle(b.fichaId)).dependencias.previas).toEqual([]);
    expect((await detalle(b.fichaId)).historial.map((e) => e.tipo)).not.toContain('dependencia');
  } finally { await p.cerrar(); }
});

test('H02.7 en pantalla: tecla 3 de la Bandeja exige causa, responsable y revisión; al cerrar la previa propone reanudar y el aviso se retira al hacerlo', async () => {
  const p = await abrirConReloj('2027-01-04T10:00');
  try {
    const v = p.ventana;
    const a = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Instalar la rampa en el taller Norte', origen: 'manual' });
    const b = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Comprar la rampa hidráulica', origen: 'manual' });
    await ordenar(p, 'agregarDependencia', { fichaId: a.fichaId, previaId: b.fichaId });
    const detalle = (id: string): Promise<DetalleFicha> => consultar<DetalleFicha>(p, 'ficha', { fichaId: id });

    // Bandeja, tecla 3: «Algo lo impide». Sin datos no guarda y dice las tres cosas que faltan.
    await v.locator('[data-prueba="nav-bandeja"]').click();
    await expect(v.locator('[data-prueba="titulo-bandeja"]')).toHaveText('Bandeja · 2 sin clasificar');
    await v.locator('[data-prueba="bandeja-1"]').click();
    await v.keyboard.press('3');
    await expect(v.locator('[data-prueba="destino-bloqueada"]')).toHaveAttribute('aria-pressed', 'true');
    const forma = v.locator('[data-prueba="forma-bloqueo"]');
    await expect(forma.locator('[data-prueba="bloqueo-causa"]')).toBeFocused();
    await forma.locator('[data-prueba="bloqueo-guardar"]').click();
    await expect(forma.locator('[data-prueba="bloqueo-fallas"] li')).toHaveText(['Escribe qué la detiene.', 'Escribe quién puede resolverlo.', 'Elige cuándo volverás a revisar.']);
    await forma.locator('[data-prueba="bloqueo-causa"]').fill('No se puede instalar sin la rampa');
    await forma.locator('[data-prueba="bloqueo-responsable"]').fill('Compras');
    await forma.locator('[data-prueba="bloqueo-guardar"]').click();
    await expect(forma.locator('[data-prueba="bloqueo-fallas"]')).toHaveText('Elige cuándo volverás a revisar.');
    await expect(forma.locator('[data-prueba="bloqueo-causa"]')).toHaveValue('No se puede instalar sin la rampa');   // lo escrito sigue ahí
    await forma.locator('[data-prueba="bloqueo-revision-dia"]').fill('2027-01-08');
    await forma.locator('[data-prueba="bloqueo-revision-hora"]').fill('10:00');
    await forma.locator('[data-prueba="bloqueo-guardar"]').click();
    await expect(v.locator('[data-prueba="titulo-bandeja"]')).toHaveText('Bandeja · 1 sin clasificar');

    // La ficha quedó Bloqueada: dice qué la detiene, quién lo resuelve y cuándo se revisa. No se puede completar así.
    await v.locator('[data-prueba="nav-abiertas"]').click();
    await v.locator('[data-prueba="ficha-1"]').click();
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Bloqueada');
    const bloqueo = v.locator('[data-prueba="bloqueo"]');
    await expect(bloqueo.locator('[data-prueba="bloqueo-causa-vista"]')).toHaveText('No se puede instalar sin la rampa');
    await expect(bloqueo.locator('[data-prueba="bloqueo-responsable-vista"]')).toHaveText('Compras');
    await expect(bloqueo.locator('[data-prueba="bloqueo-revisar"]')).toContainText('10:00');
    await expect(bloqueo.locator('[data-prueba="bloqueo-reanudar"]')).toHaveCount(0);
    await expect(v.locator('[data-prueba="accion-completar"]')).toHaveCount(0);
    await expect(v.locator('[data-prueba="accion-bloquear"]')).toHaveCount(0);
    await expect(v.locator('[data-prueba="accion-en_curso"]')).toHaveText('Reanudar');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('La detiene: «No se puede instalar sin la rampa»');

    // Cambiar lo que la detiene: mismo formulario, con lo anterior ya escrito.
    await bloqueo.locator('[data-prueba="bloqueo-cambiar"]').click();
    await expect(bloqueo.locator('[data-prueba="bloqueo-causa"]')).toHaveValue('No se puede instalar sin la rampa');
    await bloqueo.locator('[data-prueba="bloqueo-responsable"]').fill('Compras y Mantenimiento');
    await bloqueo.locator('[data-prueba="bloqueo-revision-dia"]').fill('2027-01-08');
    await bloqueo.locator('[data-prueba="bloqueo-revision-hora"]').fill('12:00');
    await bloqueo.locator('[data-prueba="bloqueo-guardar"]').click();
    await expect(bloqueo.locator('[data-prueba="bloqueo-responsable-vista"]')).toHaveText('Compras y Mantenimiento');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Puede resolverlo: «Compras» → «Compras y Mantenimiento»');

    // Martes 12:00: se completa la compra. A la ficha bloqueada se le propone reanudar: en pantalla y con aviso en la PC.
    await ponerReloj(p, '2027-01-05T12:00');
    expect(await avisosEnPC(p)).toEqual([]);
    const compra = await detalle(b.fichaId);
    await ordenar(p, 'completar', { fichaId: b.fichaId, version: compra.ficha.version, resultado: 'Llegó la rampa' });
    await expect(bloqueo.locator('[data-prueba="bloqueo-reanudar"]')).toHaveText('Ya no espera a P-002. Puedes reanudar esta ficha.');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('P-002 quedó completada: ya puede reanudarse');
    await expect(v.locator('[data-prueba="dependencias-previas"] [data-prueba="vinculo-ficha"]')).toContainText('Ya quedó');
    await ponerReloj(p, '2027-01-05T12:01');
    await expect.poll(async () => (await avisosEnPC(p)).map((x) => [x.numero, x.motivos])).toEqual([['P-001', ['Toca dar seguimiento']]]);
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Bloqueada');          // proponer no es mover

    // Reanudar: En curso, sin bloqueo y sin avisos pendientes.
    await v.locator('[data-prueba="accion-en_curso"]').click();
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('En curso');
    await expect(v.locator('[data-prueba="bloqueo"]')).toHaveCount(0);
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Ya no la detiene: «No se puede instalar sin la rampa»');
    expect((await consultar<CentroDeAvisos>(p, 'avisos')).avisos).toEqual([]);
    const final = await detalle(a.fichaId);
    expect(final).toMatchObject({ ficha: { estado: 'en_curso' }, bloqueo: null, revisiones: [] });

    // Desde En curso se puede volver a bloquear con el botón «Algo lo impide».
    await v.locator('[data-prueba="accion-bloquear"]').click();
    await expect(v.locator('[data-prueba="panel-bloquear"] [data-prueba="bloqueo-causa"]')).toBeFocused();
  } finally { await p.cerrar(); }
});
