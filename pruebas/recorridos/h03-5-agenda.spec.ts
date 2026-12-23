import { expect, test } from '@playwright/test';
import type { DetalleFicha, ResultadoBloque, ResultadoCapturar } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, type Programa } from './ayuda';

// H03.5 · Agenda y capacidad (11.8, 15.2, R07). Datos ficticios (18.3). Lunes 4 de enero de 2027.
const LUNES = '2027-01-04', MARTES = '2027-01-05', MIERCOLES = '2027-01-06', SABADO = '2027-01-09';
const irAAgenda = async (p: Programa) => {
  await p.ventana.locator('[data-prueba="nav-agenda"]').click();
  await expect(p.ventana.locator('[data-prueba="agenda-fecha"]')).toBeVisible();
};
async function ficha(p: Programa, texto: string, planFecha: string, duracionMin?: number): Promise<string> {
  const f = (await ordenar<ResultadoCapturar>(p, 'capturar', { texto, origen: 'manual' })).fichaId;
  await ordenar(p, 'moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: 'Avanzar', planFecha } });
  if (duracionMin) await ordenar(p, 'editarFicha', { fichaId: f, version: 2, campos: { duracionMin } });
  return f;
}
const detalle = (p: Programa, fichaId: string) => consultar<DetalleFicha>(p, 'ficha', { fichaId });
const cap = (p: Programa, cual: string) => p.ventana.locator(`[data-prueba="cap-${cual}"]`);

async function nuevoBloque(p: Programa, titulo: string, inicio: string, fin: string): Promise<void> {
  const v = p.ventana;
  await v.locator('[data-prueba="bloque-nuevo"]').click();
  await v.locator('[data-prueba="bloque-campo-titulo"]').fill(titulo);
  await v.locator('[data-prueba="bloque-inicio"]').fill(inicio);
  await v.locator('[data-prueba="bloque-fin"]').fill(fin);
  await v.locator('[data-prueba="bloque-guardar"]').click();
}

test('T17 (programa) 480 útiles, juntas encimadas que suman 120, reserva 60 y 360 planeados: 300 disponibles, exceso 60 y nada se mueve', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    const fichas = [await ficha(p, 'Lista de precios de Frenos Prueba', LUNES, 120), await ficha(p, 'Comparar cotizaciones', LUNES, 120), await ficha(p, 'Convenio de Llantas Muestra', LUNES, 120)];
    await irAAgenda(p);
    await expect(v.locator('[data-prueba="agenda-fecha"]')).toHaveText('Agenda · lunes 4 de enero');
    await expect(v.locator('[data-prueba="agenda-vacia"]')).toBeVisible();
    await expect(cap(p, 'util')).toHaveText('Jornada útil 480 min');
    await expect(cap(p, 'ocupado')).toHaveText('Ocupado 0 · Reserva 60');
    await expect(cap(p, 'disponible')).toHaveText('Disponible 420 min');
    await expect(cap(p, 'planeado')).toHaveText('Planeado 360 min, todavía sin horario.');
    await expect(cap(p, 'libres')).toHaveText('Te quedan 60 min libres.');

    // Lo que no se guarda lo dice el formulario, sin perder lo escrito.
    await v.locator('[data-prueba="bloque-nuevo"]').click();
    await expect(v.locator('[data-prueba="bloque-tipo-reunion"]')).toHaveAttribute('aria-pressed', 'true');
    await v.locator('[data-prueba="bloque-guardar"]').click();
    await expect(v.locator('[data-prueba="bloque-forma-fallas"]')).toContainText('Escribe de qué es el bloque.');
    await v.locator('[data-prueba="bloque-campo-titulo"]').fill('Junta de Compras');
    await v.locator('[data-prueba="bloque-inicio"]').fill('11:30');
    await v.locator('[data-prueba="bloque-fin"]').fill('10:00');
    await v.locator('[data-prueba="bloque-guardar"]').click();
    await expect(v.locator('[data-prueba="bloque-forma-fallas"]')).toContainText('La hora de fin debe ser después de la de inicio.');
    await expect(v.locator('[data-prueba="bloque-campo-titulo"]')).toHaveValue('Junta de Compras');
    await v.locator('[data-prueba="bloque-inicio"]').fill('10:00');
    await v.locator('[data-prueba="bloque-fin"]').fill('11:30');
    await expect(v.locator('[data-prueba="bloque-dura"]')).toHaveText('Dura 90 min.');
    await v.locator('[data-prueba="bloque-guardar"]').click();
    await expect(v.locator('[data-prueba="agenda-aviso"]')).toHaveText('Bloque guardado.');
    await expect(v.locator('[data-prueba="bloque"]')).toHaveCount(1);
    await expect(cap(p, 'ocupado')).toHaveText('Ocupado 90 · Reserva 60');

    // La segunda junta se encima media hora: lo ocupado suma 120, no 150.
    await nuevoBloque(p, 'Junta con Finanzas', '11:00', '12:00');
    await expect(v.locator('[data-prueba="bloque"]')).toHaveCount(2);
    await expect(v.locator('[data-prueba="bloque-encimado"]')).toHaveCount(2);
    await expect(v.locator('[data-prueba="bloque"][data-titulo="Junta con Finanzas"] [data-prueba="bloque-hora"]')).toHaveText('11:00 – 12:00');
    await expect(cap(p, 'ocupado')).toHaveText('Ocupado 120 · Reserva 60');
    await expect(cap(p, 'disponible')).toHaveText('Disponible 300 min');
    await expect(cap(p, 'planeado')).toHaveText('Planeado 360 min, todavía sin horario.');
    await expect(cap(p, 'exceso')).toHaveText('Te pasas por 60 min. AXIOM no mueve nada: tú decides.');
    await expect(cap(p, 'sugerencia')).toHaveText('P-001 puede moverse: no tiene fecha límite.');
    await expect(v.locator(`[data-prueba="agenda-dia-${LUNES}"]`)).toContainText('+60');
    // «Sin mover nada»: las tres siguen planeadas hoy y sin cambios.
    for (const f of fichas) expect((await detalle(p, f)).ficha).toMatchObject({ planFecha: LUNES, version: 3, estado: 'lista' });

    // Darle horario a un pendiente: propone el primer hueco donde cabe (después de las juntas) y su duración.
    await v.locator('[data-prueba="sin-horario-1"] [data-prueba="dar-horario"]').click();
    await expect(v.locator('[data-prueba="bloque-tipo-trabajo"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(v.locator('[data-prueba="bloque-ficha"]')).toHaveValue(fichas[0]!);
    await expect(v.locator('[data-prueba="bloque-inicio"]')).toHaveValue('12:00');
    await expect(v.locator('[data-prueba="bloque-fin"]')).toHaveValue('14:00');
    await expect(v.locator('[data-prueba="bloque-dura"]')).toHaveText('Dura 120 min.');
    await v.locator('[data-prueba="bloque-guardar"]').click();
    await expect(v.locator('[data-prueba="agenda-aviso"]')).toHaveText('Bloque guardado.');
    await expect(v.locator('[data-prueba="sin-horario-1"]')).toHaveCount(0);
    await expect(v.locator('[data-prueba="bloque"][data-tipo="trabajo"] [data-prueba="bloque-ficha-1"]')).toBeVisible();
    await expect(cap(p, 'planeado')).toHaveText('Planeado 360 min: 120 con horario y 240 sin lugar.');
    await expect(cap(p, 'exceso')).toHaveText('Te pasas por 60 min. AXIOM no mueve nada: tú decides.');
    await expect(cap(p, 'sugerencia')).toHaveText('P-002 puede moverse: no tiene fecha límite.');

    // Pasar un pendiente a otro día es decisión de Francisco: con eso el día ya cabe.
    await v.locator('[data-prueba="sin-horario-3"] [data-prueba="otro-dia"]').click();
    await expect(v.locator('[data-prueba="sin-horario-3"] [data-prueba="otro-dia-fecha"]')).toHaveValue(MARTES);
    await v.locator('[data-prueba="sin-horario-3"] [data-prueba="otro-dia-guardar"]').click();
    await expect(v.locator('[data-prueba="agenda-aviso"]')).toHaveText('P-003 pasó a martes 5 de enero. Su promesa y su límite no cambiaron.');
    await expect(cap(p, 'planeado')).toHaveText('Planeado 240 min: 120 con horario y 120 sin lugar.');
    await expect(cap(p, 'libres')).toHaveText('Te quedan 60 min libres.');
    await expect(cap(p, 'exceso')).toHaveCount(0);
    expect((await detalle(p, fichas[2]!)).ficha.planFecha).toBe(MARTES);
    // La semana de un vistazo y moverse entre días.
    await v.locator('[data-prueba="agenda-siguiente"]').click();
    await expect(v.locator('[data-prueba="agenda-fecha"]')).toHaveText('Agenda · martes 5 de enero');
    await expect(v.locator('[data-prueba="sin-horario-3"]')).toBeVisible();
    await expect(cap(p, 'planeado')).toHaveText('Planeado 120 min, todavía sin horario.');
    await v.locator('[data-prueba="agenda-hoy"]').click();
    await expect(v.locator('[data-prueba="agenda-fecha"]')).toHaveText('Agenda · lunes 4 de enero');
    await expect(v.locator('[data-prueba="bloque"]')).toHaveCount(3);
  } finally { await p.cerrar(); }
});

test('T03 (programa) mover al miércoles el bloque de una ficha con promesa, límite y revisión solo cambia su día planeado; aviso de límite, quitar y bitácora', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    const f = await ficha(p, 'Autorización de crédito de Frenos Prueba', LUNES, 90);
    await ordenar(p, 'fijarLimite', { fichaId: f, version: 3, limite: { tipo: 'instante', dia: '2027-01-08', hora: '13:00' } });
    const carlos = (await ordenar<{ contactoId: string }>(p, 'guardarContacto', { proveedorId: null, nombre: 'Carlos', zona: 'America/Monterrey' })).contactoId;
    await ordenar(p, 'solicitar', {
      fichaId: f, version: 4, queSePide: 'Carta con plazo y límite',
      personas: [{ contactoId: carlos, promesa: { cuando: { dia: MARTES, hora: '12:00' }, de: 'contacto' } }], revision: { dia: MARTES, hora: '13:00' },
    });
    await ordenar(p, 'programarRevision', { fichaId: f, motivo: 'manual', cuando: { dia: MIERCOLES, hora: '10:00' } });
    await ordenar<ResultadoBloque>(p, 'moverBloque', { tipo: 'trabajo', fichaId: f, fecha: LUNES, inicio: '10:00', fin: '11:30' });
    const foto = async () => {
      const d = await detalle(p, f);
      // La ficha cambia de versión y de «actualizada en» al cambiar su día planeado; todo lo demás debe quedar idéntico.
      const { planFecha, version, actualizadaEn: _cuando, ...ficha } = d.ficha;
      return { planFecha, version, resto: JSON.stringify({ ficha, limite: d.limite, revisiones: d.revisiones, avisos: d.avisos, solicitudes: d.solicitudes }) };
    };
    const antes = await foto();
    expect(antes.planFecha).toBe(LUNES);
    expect((await detalle(p, f)).solicitudes[0]!.promesas).toHaveLength(1);

    await irAAgenda(p);
    const bloque = v.locator('[data-prueba="bloque"]');
    await expect(bloque).toHaveCount(1);
    await expect(bloque.locator('[data-prueba="bloque-hora"]')).toHaveText('10:00 – 11:30');
    await bloque.locator('[data-prueba="bloque-mover"]').click();
    await expect(v.locator('[data-prueba="bloque-forma"]')).toContainText('Mover bloque');
    await v.locator('[data-prueba="bloque-fecha"]').fill(MIERCOLES);
    await v.locator('[data-prueba="bloque-guardar"]').click();
    await expect(v.locator('[data-prueba="agenda-aviso"]')).toHaveText('Bloque movido. P-001 ahora está planeada para miércoles 6 de enero.');
    await expect(v.locator('[data-prueba="agenda-rebasa"]')).toHaveCount(0);
    await expect(bloque).toHaveCount(0);                                 // el lunes quedó libre

    // Solo cambió el día planeado: límite, promesa, revisiones y avisos, idénticos.
    const despues = await foto();
    expect(despues.planFecha).toBe(MIERCOLES);
    expect(despues.version).toBe(antes.version + 1);
    expect(despues.resto).toBe(antes.resto);

    // El miércoles tiene el bloque; la ficha lo dice y su historial también.
    await v.locator(`[data-prueba="agenda-dia-${MIERCOLES}"]`).click();
    await expect(v.locator('[data-prueba="agenda-fecha"]')).toHaveText('Agenda · miércoles 6 de enero');
    await expect(bloque.locator('[data-prueba="bloque-hora"]')).toHaveText('10:00 – 11:30');
    await bloque.locator('[data-prueba="bloque-ficha-1"]').click();
    await expect(v.locator('[data-prueba="en-agenda"]')).toHaveText('En la agenda: mié 6 ene, 10:00 – 11:30');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('Bloque movido');
    await expect(v.locator('[data-prueba="historial"]')).toContainText('hoy, 10:00 – 11:30 → mié 6 ene, 10:00 – 11:30');

    // R07: llevarlo más allá del límite se advierte, se guarda y el límite no cambia.
    await irAAgenda(p);
    await v.locator('[data-prueba="agenda-ir"]').fill(MIERCOLES);
    await bloque.locator('[data-prueba="bloque-mover"]').click();
    await v.locator('[data-prueba="bloque-fecha"]').fill(SABADO);
    await v.locator('[data-prueba="bloque-guardar"]').click();
    await expect(v.locator('[data-prueba="agenda-aviso"]')).toContainText('Bloque movido. P-001 ahora está planeada para sábado 9 de enero.');
    await expect(v.locator('[data-prueba="agenda-rebasa"]')).toHaveText('Ojo: ese horario ya pasa del límite de la ficha. El límite no cambió.');
    const conAviso = await foto();
    expect(conAviso.planFecha).toBe(SABADO);
    expect(conAviso.resto).toBe(antes.resto);

    // Sábado: día sin jornada. Quitar el bloque pide confirmar y no toca la ficha.
    await v.locator(`[data-prueba="agenda-dia-${SABADO}"]`).click();
    await expect(v.locator('[data-prueba="agenda-sin-jornada"]')).toHaveText('Este día no trabajas: no hay jornada.');
    await expect(cap(p, 'disponible')).toHaveText('Disponible 0 min');
    await bloque.locator('[data-prueba="bloque-quitar"]').click();
    await bloque.locator('[data-prueba="bloque-quitar-si"]').click();
    await expect(v.locator('[data-prueba="agenda-aviso"]')).toHaveText('Bloque quitado. Lo demás quedó igual.');
    await expect(bloque).toHaveCount(0);
    const alFinal = await foto();
    expect([alFinal.planFecha, alFinal.version, alFinal.resto]).toEqual([SABADO, conAviso.version, antes.resto]);
    expect((await detalle(p, f)).bloques).toEqual([]);

    // Todo quedó escrito en la Bitácora.
    await v.locator('[data-prueba="nav-bitacora"]').click();
    const bitacora = v.locator('[data-prueba="bitacora-eventos"]');
    await expect(bitacora).toContainText('Bloque quitado de la agenda');
    await expect(bitacora).toContainText('Bloque movido');
    await expect(bitacora).toContainText('Bloque en la agenda');
  } finally { await p.cerrar(); }
});

test('AG18 la comida y la reserva de Configuración mandan en la capacidad de la Agenda', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    await v.locator('[data-prueba="nav-configuracion"]').click();
    await expect(v.locator('[data-prueba="cfg-jornada-comida"]')).toHaveValue('60');
    await expect(v.locator('[data-prueba="cfg-jornada-util"]')).toHaveText('Jornada útil: 480 minutos');
    await expect(v.locator('[data-prueba="cfg-jornada-planear"]')).toHaveText('En un día sin juntas te quedan 420 minutos para planear (se apartan 60 de reserva).');
    await v.locator('[data-prueba="cfg-jornada-comida"]').fill('30');
    await v.locator('[data-prueba="cfg-jornada-reserva"]').fill('45');
    await expect(v.locator('[data-prueba="cfg-jornada-util"]')).toHaveText('Jornada útil: 510 minutos');
    await expect(v.locator('[data-prueba="cfg-jornada-planear"]')).toHaveText('En un día sin juntas te quedan 465 minutos para planear (se apartan 45 de reserva).');
    await v.locator('[data-prueba="cfg-jornada-guardar"]').click();
    await expect(v.locator('[data-prueba="cfg-jornada-guardado"]')).toBeVisible();
    await irAAgenda(p);
    await expect(cap(p, 'util')).toHaveText('Jornada útil 510 min');
    await expect(cap(p, 'ocupado')).toHaveText('Ocupado 0 · Reserva 45');
    await expect(cap(p, 'disponible')).toHaveText('Disponible 465 min');
    await expect(cap(p, 'planeado')).toHaveText('Nada planeado todavía.');
    // Tocar una hora libre de la línea del día abre el bloque en esa hora.
    await v.locator('[data-prueba="agenda-linea"]').click({ position: { x: 300, y: 185 } });       // 09:00 + 185 min → 12:00
    await expect(v.locator('[data-prueba="bloque-inicio"]')).toHaveValue('12:00');
    await expect(v.locator('[data-prueba="bloque-fin"]')).toHaveValue('13:00');
    await v.locator('[data-prueba="bloque-tipo-ocupado"]').click();
    await v.locator('[data-prueba="bloque-campo-titulo"]').fill('Dentista');
    await v.locator('[data-prueba="bloque-guardar"]').click();
    await expect(v.locator('[data-prueba="bloque"][data-tipo="ocupado"]')).toHaveAttribute('data-hora', '12:00-13:00');
    await expect(cap(p, 'disponible')).toHaveText('Disponible 405 min');
  } finally { await p.cerrar(); }
});
