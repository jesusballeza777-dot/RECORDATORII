import { expect, test } from '@playwright/test';
import type { Hoy, ResultadoCapturar, ResultadoGuardarProveedor, ResultadoSolicitar, Seguimiento } from '../../src/compartido/tipos';
import { abrirConReloj, consultar, ordenar, ponerReloj, type Programa } from './ayuda';

// H02.8 · Seguimiento (11.5). Aceptación: una ficha con tres motivos ocupa una fila. Prueba T23.
// Puerta de F02: Hoy y Seguimiento muestran el mismo total. Datos ficticios (18.3).

/** Pide algo a una persona de un proveedor. revision y promesa: «AAAA-MM-DD HH:mm». */
async function pedir(p: Programa, texto: string, proveedor: string, persona: string, revision: string, promesa?: string) {
  const prov = await ordenar<ResultadoGuardarProveedor>(p, 'guardarProveedor', { nombre: proveedor });
  const c = await ordenar<{ contactoId: string }>(p, 'guardarContacto', { proveedorId: prov.proveedorId, nombre: persona, zona: 'America/Monterrey' });
  const f = await ordenar<ResultadoCapturar>(p, 'capturar', { texto, origen: 'whatsapp' });
  const cuando = (x: string) => ({ dia: x.slice(0, 10), hora: x.slice(11) });
  const r = await ordenar<ResultadoSolicitar>(p, 'solicitar', {
    fichaId: f.fichaId, version: 1, queSePide: texto, revision: cuando(revision),
    personas: [{ contactoId: c.contactoId, ...(promesa ? { promesa: { cuando: cuando(promesa), de: 'mia' } } : {}) }],
  });
  return { fichaId: f.fichaId, solicitudId: r.solicitudes[0]!, version: r.version };
}

test('T23 en pantalla: revisión, promesa y límite vencidos son una sola fila con tres motivos; cada contador abre exactamente sus fichas', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    const carta = await pedir(p, 'Carta de crédito', 'Suspensiones Ejemplo', 'Carlos', '2027-01-04 10:00', '2027-01-04 11:00');
    await ordenar(p, 'fijarLimite', { fichaId: carta.fichaId, version: carta.version, limite: { tipo: 'instante', dia: '2027-01-04', hora: '12:00' } });
    await pedir(p, 'Tramos por volumen', 'Frenos Prueba', 'Laura', '2027-01-04 16:00');
    await pedir(p, 'Lista de precios', 'Baterías Demo', 'Mario', '2027-01-07 12:00', '2027-01-08 10:00');
    const llantas = await pedir(p, 'Cotización de llantas', 'Llantas Muestra', 'Nora', '2027-01-06 10:00');
    await ordenar(p, 'registrarEntrega', { fichaId: llantas.fichaId, version: llantas.version, solicitudId: llantas.solicitudId, descripcion: 'Cotización en PDF' });
    await ponerReloj(p, '2027-01-04T12:01');
    await ordenar(p, 'revisarReloj', {});

    // Hoy: P-001 aparece una sola vez en «Intervén ahora», con sus tres motivos.
    await v.locator('[data-prueba="nav-hoy"]').click();
    const urgentes = v.locator('[data-prueba="hoy-intervenir"] > li');
    await expect(urgentes.filter({ hasText: 'P-001' })).toHaveCount(1);
    await expect(urgentes.filter({ hasText: 'P-001' }).locator('.motivos span')).toHaveText([
      'Venció el límite (hoy 12:00)', 'No llegó lo prometido (hoy 11:00)', 'Toca dar seguimiento (hoy 10:00)',
    ]);

    // Los contadores de Hoy dicen lo mismo que las pestañas de Seguimiento…
    const cuentas = (await consultar<Seguimiento>(p, 'seguimiento')).cuentas;
    expect(cuentas).toEqual({ vencido: 1, hoy: 1, proximo: 1, por_validar: 1 });
    expect((await consultar<Hoy>(p, 'hoy')).seguimiento).toEqual(cuentas);
    const filas = v.locator('[data-prueba="seguimiento-fila"]');
    const esperado = { vencido: ['1'], hoy: ['2'], proximo: ['3'], por_validar: ['4'] } as const;
    for (const pestana of ['vencido', 'hoy', 'proximo', 'por_validar'] as const) {
      await v.locator('[data-prueba="nav-hoy"]').click();
      const contador = v.locator(`[data-prueba="contador-seguimiento-${pestana}"]`);
      await expect(contador).toHaveAttribute('data-cuenta', String(cuentas[pestana]));
      // …y cada contador abre exactamente sus fichas.
      await contador.click();
      await expect(v.locator('[data-prueba="titulo-seguimiento"]')).toBeVisible();
      await expect(v.locator(`[data-prueba="pestana-${pestana}"]`)).toHaveAttribute('aria-selected', 'true');
      await expect(v.locator(`[data-prueba="pestana-${pestana}"]`)).toHaveAttribute('data-cuenta', String(cuentas[pestana]));
      await expect(filas).toHaveCount(cuentas[pestana]);
      expect(await filas.evaluateAll((x) => x.map((e) => e.getAttribute('data-numero')))).toEqual([...esperado[pestana]]);
    }

    // Vencido: una fila para P-001, con quién, qué debe, qué prometió, cuándo volver a preguntar y los tres motivos.
    await v.locator('[data-prueba="pestana-vencido"]').click();
    await expect(filas).toHaveCount(1);
    const fila = filas.first();
    await expect(fila.locator('[data-prueba="seg-quien"]')).toContainText('Carlos');
    await expect(fila.locator('[data-prueba="seg-me-debe"]')).toContainText('P-001 · Carta de crédito');
    await expect(fila.locator('[data-prueba="seg-prometio"]')).toContainText('11:00');
    await expect(fila.locator('[data-prueba="seg-prometio"]')).toContainText('Incumplida');
    await expect(fila.locator('[data-prueba="seg-volver"]')).toContainText('10:00');
    await expect(fila.locator('[data-prueba="seg-sin-respuesta"]')).toHaveText('0');
    await expect(fila.locator('[data-prueba="seg-motivos"] span')).toHaveCount(3);
    await expect(v.locator('[data-prueba="seguimiento-grupo"]')).toHaveAttribute('data-grupo', 'Suspensiones Ejemplo');
    // El número de la barra lateral es lo vencido.
    await expect(v.locator('[data-prueba="cuenta-seguimiento"]')).toHaveText('1');

    // Desde la fila se abre la ficha, y «Volver» regresa a la misma pestaña y al mismo agrupado.
    await v.locator('[data-prueba="seguimiento-agrupar"]').selectOption('persona');
    await fila.locator('[data-prueba="seg-abrir"]').click();
    await expect(v.locator('[data-prueba="detalle-ficha"] h1')).toContainText('P-001');
    await v.locator('[data-prueba="volver"]').click();
    await expect(v.locator('[data-prueba="pestana-vencido"]')).toHaveAttribute('aria-selected', 'true');
    await expect(v.locator('[data-prueba="seguimiento-agrupar"]')).toHaveValue('persona');
    await expect(v.locator('[data-prueba="seguimiento-grupo"]')).toHaveAttribute('data-grupo', 'Carlos');
  } finally { await p.cerrar(); }
});

test('H02.8 en pantalla: agrupar por proveedor o por persona, «Sin promesa», «2 · Escalar», fichas bloqueadas y pantalla vacía', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    // Vacía: lo dice claro y el menú no muestra número.
    await expect(v.locator('[data-prueba="nav-seguimiento"]')).toBeVisible();   // el atajo vale cuando la pantalla ya esta dibujada
    await v.keyboard.press('Alt+s');
    await expect(v.locator('[data-prueba="titulo-seguimiento"]')).toBeVisible();
    await expect(v.locator('[data-prueba="seguimiento-vacio"]')).toContainText('No esperas nada de nadie');
    await expect(v.locator('[data-prueba="cuenta-seguimiento"]')).toHaveCount(0);

    // Dos personas del mismo proveedor en fichas distintas, y una ficha bloqueada.
    const prov = await ordenar<ResultadoGuardarProveedor>(p, 'guardarProveedor', { nombre: 'Suspensiones Ejemplo' });
    const persona = async (nombre: string) =>
      (await ordenar<{ contactoId: string }>(p, 'guardarContacto', { proveedorId: prov.proveedorId, nombre, zona: 'America/Monterrey' })).contactoId;
    const carlos = await persona('Carlos'), diana = await persona('Diana');
    const pedirA = async (texto: string, contactoId: string, hora: string) => {
      const f = await ordenar<ResultadoCapturar>(p, 'capturar', { texto, origen: 'whatsapp' });
      const r = await ordenar<ResultadoSolicitar>(p, 'solicitar', { fichaId: f.fichaId, version: 1, queSePide: texto, revision: { dia: '2027-01-05', hora }, personas: [{ contactoId }] });
      return { fichaId: f.fichaId, solicitudId: r.solicitudes[0]!, version: r.version };
    };
    const carta = await pedirA('Carta de crédito', carlos, '10:00');
    await pedirA('Lista de amortiguadores', carlos, '11:00');
    await pedirA('Garantía por escrito', diana, '12:00');
    const rampa = await ordenar<ResultadoCapturar>(p, 'capturar', { texto: 'Instalar la rampa en el taller Norte', origen: 'manual' });
    await ordenar(p, 'bloquear', { fichaId: rampa.fichaId, version: 1, causa: 'No ha llegado la rampa', responsable: 'Compras', revision: { dia: '2027-01-05', hora: '09:00' } });

    // Todo cae en Próximo (mañana) y la pantalla abre sola esa pestaña: es la primera que tiene algo.
    await expect(v.locator('[data-prueba="pestana-proximo"]')).toHaveAttribute('aria-selected', 'true');
    await expect(v.locator('[data-prueba="pestana-proximo"]')).toHaveAttribute('data-cuenta', '4');
    const grupos = v.locator('[data-prueba="seguimiento-grupo"]');
    const nombres = () => grupos.evaluateAll((x) => x.map((e) => e.getAttribute('data-grupo')));
    expect(await nombres()).toEqual(['Fichas bloqueadas', 'Suspensiones Ejemplo']);
    await expect(grupos.nth(1).locator('[data-prueba="seguimiento-fila"]')).toHaveCount(3);
    const bloqueada = v.locator('[data-prueba="seguimiento-fila"][data-tipo="bloqueo"]');
    await expect(bloqueada.locator('[data-prueba="seg-quien"]')).toContainText('Compras');
    await expect(bloqueada.locator('[data-prueba="seg-me-debe"]')).toContainText('P-004 · No ha llegado la rampa');
    await expect(bloqueada.locator('[data-prueba="seg-volver"]')).toContainText('09:00');

    // Por persona: Carlos junta sus dos fichas; Diana va aparte.
    await v.locator('[data-prueba="seguimiento-agrupar"]').selectOption('persona');
    expect(await nombres()).toEqual(['Compras', 'Carlos', 'Diana']);
    await expect(grupos.nth(1).locator('[data-prueba="seguimiento-fila"]')).toHaveCount(2);
    await expect(grupos.nth(1).locator('[data-prueba="seg-quien"]').first()).toContainText('Suspensiones Ejemplo');
    await expect(grupos.nth(1).locator('[data-prueba="seg-prometio"]').first()).toHaveText('Sin promesa');

    // Dos gestiones sin respuesta seguidas: la fila dice «2» y propone escalar.
    let version = carta.version;
    for (const hora of ['08:10', '08:20']) {
      await ponerReloj(p, `2027-01-04T${hora}`);
      version = (await ordenar<{ version: number }>(p, 'registrarGestion', {
        fichaId: carta.fichaId, version, solicitudId: carta.solicitudId, medio: 'whatsapp', respuesta: 'sin_respuesta', revision: { dia: '2027-01-05', hora: '10:00' },
      })).version;
    }
    const deCarta = v.locator('[data-prueba="seguimiento-fila"][data-numero="1"]');
    await expect(deCarta.locator('[data-prueba="seg-sin-respuesta"]')).toContainText('2');
    await expect(deCarta.locator('[data-prueba="seg-escalar"]')).toHaveText('Escalar');

    // Una pestaña sin nada lo dice, sin tabla.
    await v.locator('[data-prueba="pestana-por_validar"]').click();
    await expect(v.locator('[data-prueba="seguimiento-pestana-vacia"]')).toHaveText('No hay entregas por revisar.');
    await expect(v.locator('[data-prueba="seguimiento-tabla"]')).toHaveCount(0);

    // Al pasar la hora, la fila cambia sola de pestaña y el menú lo cuenta.
    await ponerReloj(p, '2027-01-05T09:00');
    await ordenar(p, 'revisarReloj', {});
    await expect(v.locator('[data-prueba="pestana-vencido"]')).toHaveAttribute('data-cuenta', '1');
    await expect(v.locator('[data-prueba="pestana-hoy"]')).toHaveAttribute('data-cuenta', '3');
    await expect(v.locator('[data-prueba="cuenta-seguimiento"]')).toHaveText('1');
  } finally { await p.cerrar(); }
});
