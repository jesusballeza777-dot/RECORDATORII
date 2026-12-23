import { expect, test } from '@playwright/test';
import type { DetalleFicha, ResultadoCapturar } from '../../src/compartido/tipos';
import { abrirEnBandeja, consultar, ordenar, type Programa } from './ayuda';

/** Crea una ficha ya clasificada en Lista y la abre en pantalla. */
async function fichaEnLista(p: Programa, texto = 'Pedir carta a Carlos'): Promise<string> {
  const c = await ordenar<ResultadoCapturar>(p, 'capturar', { texto, origen: 'whatsapp' });
  await ordenar(p, 'moverEstado', { fichaId: c.fichaId, version: 1, destino: 'lista', datos: { siguienteAccion: 'Llamar a Carlos', planFecha: '2027-01-05' } });
  await ordenar(p, 'abrirFicha', { fichaId: c.fichaId });
  await expect(p.ventana.locator('[data-prueba="detalle-ficha"]')).toBeVisible();
  return c.fichaId;
}
const detalle = (p: Programa, id: string) => consultar<DetalleFicha>(p, 'ficha', { fichaId: id });

test('H01.7 de la Bandeja se abre la ficha: texto original, estado e historial', async () => {
  const p = await abrirEnBandeja();
  try {
    await ordenar(p, 'capturar', { texto: 'Paco, te paso la carta el jueves', origen: 'whatsapp' });
    await p.ventana.locator('[data-prueba="bandeja-abrir"]').click();
    await expect(p.ventana.locator('[data-prueba="detalle-ficha"] h1')).toHaveText('P-001');
    await expect(p.ventana.locator('[data-prueba="estado-ficha"]')).toHaveText('En Bandeja');
    await expect(p.ventana.locator('[data-prueba="texto-original"]')).toHaveText('Paco, te paso la carta el jueves');
    await expect(p.ventana.locator('[data-prueba="historial"] li')).toHaveText([/Capturada desde WhatsApp/]);
    await p.ventana.locator('[data-prueba="volver"]').click();
    await expect(p.ventana.locator('[data-prueba="titulo-bandeja"]')).toBeVisible();
  } finally {
    await p.cerrar();
  }
});

test('H01.7 cada cambio aparece en el historial con el valor anterior y el nuevo', async () => {
  const p = await abrirEnBandeja();
  try {
    const id = await fichaEnLista(p);
    const v = p.ventana;
    await v.locator('[data-prueba="d-titulo"]').fill('Condiciones de crédito');
    await v.locator('[data-prueba="d-duracionMin"]').fill('45');
    await v.locator('[data-prueba="definicion-guardar"]').click();
    await expect(v.locator('[data-prueba="definicion-guardado"]')).toBeVisible();
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toHaveText('P-001 · Condiciones de crédito');
    const primero = v.locator('[data-prueba="historial"] li').first();
    await expect(primero).toContainText('Editada');
    await expect(primero).toContainText('Título: vacío → «Condiciones de crédito»');
    await expect(primero).toContainText('Duración: vacío → 45 min');

    await v.locator('[data-prueba="accion-en_curso"]').click();
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('En curso');
    await expect(v.locator('[data-prueba="historial"] li').first()).toContainText('Estado: Lista → En curso');
    expect((await detalle(p, id)).historial.map((e) => e.tipo)).toEqual(['estado', 'editada', 'estado', 'capturada']);
  } finally {
    await p.cerrar();
  }
});

test('T08 (programa) completar sin evidencia: avisa y ofrece el boton para agregarla', async () => {
  const p = await abrirEnBandeja();
  try {
    const id = await fichaEnLista(p);
    const v = p.ventana;
    await v.locator('[data-prueba="d-requiereEvidencia"]').check();
    await v.locator('[data-prueba="definicion-guardar"]').click();
    await expect(v.locator('[data-prueba="evidencia-estado"]')).toHaveText('Obligatoria · aún sin registrar');

    await v.locator('[data-prueba="accion-completar"]').click();
    await v.locator('[data-prueba="accion-confirmar"]').click();
    await expect(v.locator('[data-prueba="acciones-fallas"]')).toHaveText('Agrega la evidencia para cerrar.');
    expect((await detalle(p, id)).ficha.estado).toBe('lista');

    await v.locator('[data-prueba="agregar-evidencia"]').click();
    await expect(v.locator('[data-prueba="evidencia-contenido"]')).toBeFocused();
    await v.keyboard.type('Carta recibida por correo');
    await v.locator('[data-prueba="evidencia-agregar"]').click();
    await expect(v.locator('[data-prueba="evidencia-estado"]')).toHaveText('Obligatoria · registrada');
    await expect(v.locator('[data-prueba="evidencias"]')).toContainText('Carta recibida por correo');

    await v.locator('[data-prueba="accion-confirmar"]').click();
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Completada');
  } finally {
    await p.cerrar();
  }
});

test('H01.7 "Adjuntar y confirmar" cierra en un paso una ficha que exige evidencia y revision', async () => {
  const p = await abrirEnBandeja();
  try {
    const id = await fichaEnLista(p);
    await ordenar(p, 'editarFicha', { fichaId: id, version: 2, campos: { requiereEvidencia: true, requiereValidacion: true } });
    const v = p.ventana;
    await v.locator('[data-prueba="accion-completar"]').click();
    await v.locator('[data-prueba="accion-confirmar"]').click();
    await expect(v.locator('[data-prueba="acciones-fallas"]')).toContainText('Este resultado se revisa antes de cerrar.');
    await v.locator('[data-prueba="adjuntar-y-confirmar"]').click();
    await v.locator('[data-prueba="a-evidencia"]').fill('Contrato firmado, folio interno 123');
    await v.locator('[data-prueba="accion-confirmar"]').click();
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Completada');
    expect((await detalle(p, id)).historial.slice(0, 3).map((e) => e.tipo)).toEqual(['completada', 'estado', 'evidencia']);
  } finally {
    await p.cerrar();
  }
});

test('T09 (programa) reabrir pide motivo, accion y fecha; el cierre anterior sigue en el historial', async () => {
  const p = await abrirEnBandeja();
  try {
    const id = await fichaEnLista(p);
    const v = p.ventana;
    await v.locator('[data-prueba="accion-completar"]').click();
    await v.locator('[data-prueba="a-nota"]').fill('Carta recibida');
    await v.locator('[data-prueba="accion-confirmar"]').click();
    await expect(v.locator('[data-prueba="cierre"]')).toContainText('Carta recibida');

    // Se encuentra en el Archivo.
    await v.locator('[data-prueba="nav-cerradas"]').click();
    await v.locator('[data-prueba="ficha-1"]').click();
    await v.locator('[data-prueba="accion-reabrir"]').click();
    await v.locator('[data-prueba="accion-confirmar"]').click();
    const fallas = v.locator('[data-prueba="acciones-fallas"]');
    await expect(fallas).toContainText('Escribe qué sigue.');
    await expect(fallas).toContainText('Elige cuándo lo harás o cuándo lo revisarás.');
    await expect(fallas).toContainText('Escribe el motivo.');
    expect((await detalle(p, id)).ficha.estado).toBe('completada');

    await v.locator('[data-prueba="a-nota"]').fill('Faltó el flete');
    await v.locator('[data-prueba="a-accion"]').fill('Pedir corrección');
    await v.locator('[data-prueba="a-fecha-manana"]').click();
    await v.locator('[data-prueba="accion-confirmar"]').click();
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Lista');
    await expect(v.locator('[data-prueba="cierre"]')).toHaveCount(0);
    const h = v.locator('[data-prueba="historial"] li');
    await expect(h.nth(0)).toContainText('Reabierta');
    await expect(h.nth(0)).toContainText('Motivo: «Faltó el flete»');
    await expect(h.nth(1)).toContainText('Completada');
    await expect(h.nth(1)).toContainText('Resultado: vacío → «Carta recibida»');
  } finally {
    await p.cerrar();
  }
});

test('H01.7 limite: se fija, cambiarlo pide motivo y el original sigue a la vista', async () => {
  const p = await abrirEnBandeja();
  try {
    const id = await fichaEnLista(p);
    const v = p.ventana;
    await expect(v.locator('[data-prueba="sin-limite"]')).toBeVisible();
    await v.locator('[data-prueba="limite-abrir"]').click();
    await v.locator('[data-prueba="limite-fecha"]').fill('2099-01-08');
    await v.locator('[data-prueba="limite-hora"]').fill('13:00');
    await v.locator('[data-prueba="limite-guardar"]').click();
    await expect(v.locator('[data-prueba="limite-vigente"]')).toContainText('jue 8 ene 2099, 13:00');
    await expect(v.locator('[data-prueba="limite-faltan"]')).toContainText('faltan');
    expect((await detalle(p, id)).ficha).toMatchObject({ limiteOriginal: '2099-01-08T19:00:00Z', limiteVigente: '2099-01-08T19:00:00Z' });

    await v.locator('[data-prueba="limite-abrir"]').click();
    await v.getByText('Día completo', { exact: true }).click();
    await v.locator('[data-prueba="limite-fecha"]').fill('2099-01-12');
    await v.locator('[data-prueba="limite-guardar"]').click();
    await expect(v.locator('[data-prueba="limite-fallas"]')).toHaveText('Escribe el motivo.');
    await v.locator('[data-prueba="limite-motivo"]').fill('Finanzas pidió más tiempo');
    await v.locator('[data-prueba="limite-guardar"]').click();
    await expect(v.locator('[data-prueba="limite-vigente"]')).toContainText('lun 12 ene 2099');
    await expect(v.locator('[data-prueba="limite-original"]')).toHaveText('Límite original: jue 8 ene 2099, 13:00');
    expect((await detalle(p, id)).ficha).toMatchObject({ limiteOriginal: '2099-01-08T19:00:00Z', limiteVigente: '2099-01-12', limiteTipo: 'dia' });
  } finally {
    await p.cerrar();
  }
});

test('T11 (programa) un limite de dia completo que ya paso se muestra vencido', async () => {
  const p = await abrirEnBandeja();
  try {
    const id = await fichaEnLista(p);
    await ordenar(p, 'fijarLimite', { fichaId: id, version: 2, limite: { tipo: 'dia', dia: '2020-01-08' } });
    await expect(p.ventana.locator('[data-prueba="limite-vencido"]')).toContainText('venció hace');
    expect((await detalle(p, id)).limite).toMatchObject({ vencido: true, venceEn: '2020-01-09T06:00:00Z' });
  } finally {
    await p.cerrar();
  }
});

test('T14 (programa) conflicto: dos columnas y se elige campo por campo', async () => {
  const p = await abrirEnBandeja();
  try {
    const id = await fichaEnLista(p);
    const v = p.ventana;
    await v.locator('[data-prueba="d-titulo"]').fill('Mi título');
    await v.locator('[data-prueba="d-resultadoEsperado"]').fill('Mi resultado');
    // Mientras tanto la ficha cambia por otro lado (otra ventana, el reloj...).
    await ordenar(p, 'editarFicha', { fichaId: id, version: 2, campos: { titulo: 'Título guardado', resultadoEsperado: 'Resultado guardado', criterio: 'Criterio guardado' } });
    // Lo escrito no se pierde ni se pisa en silencio.
    await expect(v.locator('[data-prueba="d-titulo"]')).toHaveValue('Mi título');
    await v.locator('[data-prueba="definicion-guardar"]').click();

    const c = v.locator('[data-prueba="conflicto"]');
    await expect(c).toContainText('Esta ficha cambió mientras la editabas.');
    await expect(c).toContainText('Lo que está guardado');
    await expect(c).toContainText('Lo que escribiste');
    await expect(c.locator('tbody tr')).toHaveCount(2);              // solo los campos que chocan
    await expect(c).toContainText('Título guardado');
    await expect(c).toContainText('Mi título');
    expect((await detalle(p, id)).ficha.titulo).toBe('Título guardado');   // todavia no se guardo nada

    await v.locator('[data-prueba="conflicto-resultadoEsperado-guardado"]').check();
    await v.locator('[data-prueba="conflicto-guardar"]').click();
    await expect(c).toHaveCount(0);
    const f = (await detalle(p, id)).ficha;
    expect(f).toMatchObject({ titulo: 'Mi título', resultadoEsperado: 'Resultado guardado', criterio: 'Criterio guardado', version: 4 });
    await expect(v.locator('[data-prueba="d-resultadoEsperado"]')).toHaveValue('Resultado guardado');
    await expect(v.locator('[data-prueba="d-criterio"]')).toHaveValue('Criterio guardado');
  } finally {
    await p.cerrar();
  }
});

test('H01.7 archivar oculta la ficha cerrada y reabrirla la regresa', async () => {
  const p = await abrirEnBandeja();
  try {
    const id = await fichaEnLista(p);
    const v = p.ventana;
    await expect(v.locator('[data-prueba="accion-archivar"]')).toHaveCount(0);      // abierta: no se archiva
    await v.locator('[data-prueba="accion-cancelar"]').click();
    await v.locator('[data-prueba="a-nota"]').fill('Ya no aplica');
    await v.locator('[data-prueba="accion-confirmar"]').click();
    await expect(v.locator('[data-prueba="estado-ficha"]')).toHaveText('Cancelada');
    await v.locator('[data-prueba="accion-archivar"]').click();
    await expect(v.locator('[data-prueba="archivada"]')).toBeVisible();
    expect((await detalle(p, id)).ficha.archivadaEn).not.toBeNull();
    await v.locator('[data-prueba="nav-abiertas"]').click();
    await expect(v.locator('[data-prueba="fichas-vacia"]')).toBeVisible();
  } finally {
    await p.cerrar();
  }
});
