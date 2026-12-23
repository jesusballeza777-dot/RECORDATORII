import { expect, test } from '@playwright/test';
import Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Bitacora, CatalogoDeProveedores, DetalleFicha, ExpedienteDeProveedor } from '../../src/compartido/tipos';
import { abrirBase } from '../../src/principal/datos/conexion';
import { crearDatos } from '../../src/principal/datos/nucleo';
import { abrirConReloj, consultar, ordenar, RAIZ } from './ayuda';

// H02.1 · Migracion 002 y catalogos: proveedor, contacto con zona, taller y cobertura. Datos ficticios (18.3).

test('H02.1 alta con solo el nombre, nombre repetido detectado y carga pegando una lista', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    await expect(v.locator('[data-prueba="nav-proveedores"]')).toBeVisible();   // el atajo vale cuando la pantalla ya esta dibujada
    await v.keyboard.press('Alt+6');
    await expect(v.locator('[data-prueba="titulo-proveedores"]')).toBeVisible();
    await expect(v.locator('[data-prueba="proveedores-vacio"]')).toBeVisible();

    // Alta: solo el nombre. Al guardar abre su expediente con las seis etapas sin iniciar.
    await v.locator('[data-prueba="prov-nuevo"]').click();
    await v.locator('[data-prueba="prov-crear"]').click();
    await expect(v.locator('[data-prueba="prov-fallas"]')).toContainText('Escribe el nombre.');
    await v.locator('[data-prueba="prov-nombre"]').fill('Baterías Demo');
    await v.locator('[data-prueba="prov-nombre"]').press('Enter');
    await expect(v.locator('[data-prueba="expediente-nombre"]')).toHaveText('Baterías Demo');
    await expect(v.locator('[data-prueba="nav-proveedores"]')).toHaveAttribute('aria-current', 'page');
    await expect(v.locator('[data-prueba="tira-etapas"] .etapa')).toHaveCount(6);
    await expect(v.locator('[data-prueba="tira-etapas"] [data-situacion="sin_iniciar"]')).toHaveCount(6);
    await expect(v.locator('[data-prueba="tira-etapas"]')).toContainText('Descuento por pronto pago');

    // Repetido: sin acentos, con mayusculas y espacios dobles. Ofrece abrir el existente.
    await v.locator('[data-prueba="expediente-volver"]').click();
    await v.locator('[data-prueba="prov-nuevo"]').click();
    await v.locator('[data-prueba="prov-nombre"]').fill('  BATERIAS   demo ');
    await v.locator('[data-prueba="prov-crear"]').click();
    await expect(v.locator('[data-prueba="prov-fallas"]')).toContainText('Ya existe un proveedor con ese nombre.');
    await v.locator('[data-prueba="prov-abrir-existente"]').click();
    await expect(v.locator('[data-prueba="expediente-nombre"]')).toHaveText('Baterías Demo');
    await v.locator('[data-prueba="expediente-volver"]').click();
    await expect(v.locator('[data-prueba="proveedores-cuenta"]')).toHaveText('1 proveedor');

    // Pegar una lista: antes de agregar se ve cual es nuevo, cual ya existe y cual viene repetido.
    await v.locator('[data-prueba="prov-pegar"]').click();
    await v.locator('[data-prueba="prov-lista"]').fill('Suspensiones Ejemplo\nFrenos Prueba\n\nbaterias demo\nLlantas Muestra\nfrenos  prueba\nMotor Ficticio\nServicios Modelo');
    const previa = v.locator('[data-prueba="prov-lista-previa"] li');
    await expect(previa).toHaveCount(7);
    await expect(v.locator('[data-prueba="prov-lista-previa"] [data-estado="nuevo"]')).toHaveCount(5);
    await expect(v.locator('[data-prueba="prov-lista-previa"] [data-estado="yaExiste"]')).toHaveText('ya existebaterias demo');
    await expect(v.locator('[data-prueba="prov-lista-previa"] [data-estado="repetido"]')).toContainText('frenos prueba');
    await expect(v.locator('[data-prueba="prov-lista-resumen"]')).toHaveText('Se agregarán 5 · 2 no se repiten');
    await v.locator('[data-prueba="prov-lista-agregar"]').click();
    await expect(v.locator('[data-prueba="prov-lista-resultado"]')).toContainText('Se agregaron 5 proveedores.');
    await expect(v.locator('[data-prueba="prov-lista-resultado"]')).toContainText('Ya existían y no se repitieron: baterias demo.');
    await expect(v.locator('[data-prueba="proveedores-cuenta"]')).toHaveText('6 proveedores');
    // La pantalla abre en el tablero (H02.2); la lista sigue a un clic.
    await v.locator('[data-prueba="vista-lista"]').click();
    // En orden alfabetico sin importar acentos, cada uno con su tira de seis etapas.
    await expect(v.locator('[data-prueba="proveedor"] strong')).toHaveText(
      ['Baterías Demo', 'Frenos Prueba', 'Llantas Muestra', 'Motor Ficticio', 'Servicios Modelo', 'Suspensiones Ejemplo']);
    await expect(v.locator('[data-prueba="proveedor"] .etapa')).toHaveCount(36);

    // Buscar ignora acentos y mayusculas.
    await v.locator('[data-prueba="prov-buscar"]').fill('BATERIAS');
    await expect(v.locator('[data-prueba="proveedor"]')).toHaveCount(1);
    await v.locator('[data-prueba="prov-buscar"]').fill('zzz');
    await expect(v.locator('[data-prueba="proveedores-nada"]')).toBeVisible();

    const c = await consultar<CatalogoDeProveedores>(p, 'proveedores');
    expect(c.proveedores).toHaveLength(6);
    expect(c.proveedores.every((x) => x.etapas.length === 6)).toBe(true);
  } finally { await p.cerrar(); }
});

test('H02.1 talleres, cobertura, contactos con su zona y personas internas; todo queda en la Bitacora', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    const alta = await ordenar<{ proveedorId: string }>(p, 'guardarProveedor', { nombre: 'Suspensiones Ejemplo' });
    await v.locator('[data-prueba="nav-proveedores"]').click();

    // Talleres (18.3): Norte en Nuevo Leon y Caribe en Quintana Roo. El nombre no se repite.
    await v.locator('[data-prueba="taller-agregar"]').click();
    await expect(v.locator('[data-prueba="taller-fallas"]')).toContainText('Escribe el nombre del taller y elige su estado.');
    for (const [nombre, estado] of [['Taller Norte', 'Nuevo León'], ['Taller Caribe', 'Quintana Roo']] as const) {
      await v.locator('[data-prueba="taller-nombre"]').fill(nombre);
      await v.locator('[data-prueba="taller-estado"]').selectOption(estado);
      await v.locator('[data-prueba="taller-agregar"]').click();
      await expect(v.locator(`[data-prueba="talleres"] [data-nombre="${nombre}"]`)).toContainText(estado);
    }
    await v.locator('[data-prueba="taller-nombre"]').fill('taller norte');
    await v.locator('[data-prueba="taller-agregar"]').click();
    await expect(v.locator('[data-prueba="taller-fallas"]')).toContainText('Ya existe un taller con ese nombre.');
    await v.locator('[data-prueba="taller-nombre"]').fill('');

    // Persona interna: Finanzas.
    await v.locator('[data-prueba="interno-agregar"]').click();
    await v.locator('[data-prueba="interno-nombre"]').fill('Finanzas');
    await v.locator('[data-prueba="interno-guardar"]').click();
    await expect(v.locator('[data-prueba="internos"] [data-nombre="Finanzas"]')).toBeVisible();

    // Expediente: datos opcionales.
    await v.locator('[data-prueba="vista-lista"]').click();
    await v.locator('[data-prueba="proveedor"][data-nombre="Suspensiones Ejemplo"]').click();
    await v.locator('[data-prueba="exp-tipo"]').selectOption('suspension');
    await v.locator('[data-prueba="exp-abasto"]').selectOption('origen');
    await v.locator('[data-prueba="exp-folio"]').fill('PRV-0042');
    await v.locator('[data-prueba="exp-guardar"]').click();
    await expect(v.locator('[data-prueba="exp-guardado"]')).toBeVisible();

    // Contactos: Carlos en Monterrey (la zona del programa viene elegida) y Laura en Cancun.
    await v.locator('[data-prueba="contacto-agregar"]').click();
    await expect(v.locator('[data-prueba="contacto-zona"]')).toHaveValue('America/Monterrey');
    await v.locator('[data-prueba="contacto-nombre"]').fill('Carlos');
    await v.locator('[data-prueba="contacto-puesto"]').fill('Ventas');
    await v.locator('[data-prueba="contacto-medio"]').selectOption('whatsapp');
    await v.locator('[data-prueba="contacto-guardar"]').click();
    await expect(v.locator('[data-prueba="contactos"] [data-nombre="Carlos"]')).toContainText('WhatsApp · Centro · Monterrey');
    await v.locator('[data-prueba="contacto-agregar"]').click();
    await v.locator('[data-prueba="contacto-nombre"]').fill('Laura');
    await v.locator('[data-prueba="contacto-zona"]').selectOption('America/Cancun');
    await v.locator('[data-prueba="contacto-guardar"]').click();
    await expect(v.locator('[data-prueba="contactos"] [data-nombre="Laura"]')).toContainText('Quintana Roo · Cancún');
    // Una zona escrita a mano que no existe se rechaza con palabras; una que si existe se guarda.
    await v.locator('[data-prueba="contactos"] [data-nombre="Laura"] [data-prueba="contacto-editar"]').click();
    await v.locator('[data-prueba="contacto-zona"]').selectOption('otra');
    await v.locator('[data-prueba="contacto-zona-libre"]').fill('America/Ciudad_Inventada');
    await v.locator('[data-prueba="contacto-guardar"]').click();
    await expect(v.locator('[data-prueba="contacto-fallas"]')).toContainText('Esa zona horaria no existe.');
    await v.locator('[data-prueba="contacto-zona-libre"]').fill('America/Bogota');
    await v.locator('[data-prueba="contacto-guardar"]').click();
    await expect(v.locator('[data-prueba="contactos"] [data-nombre="Laura"]')).toContainText('America/Bogota');

    // Cobertura: marcar guarda al momento.
    await v.locator('[data-prueba="cobertura"] [data-nombre="Taller Caribe"] input').check();
    await expect.poll(async () => (await consultar<ExpedienteDeProveedor>(p, 'proveedor', { proveedorId: alta.proveedorId })).talleres.map((x) => x.nombre))
      .toEqual(['Taller Caribe']);
    await v.locator('[data-prueba="cobertura"] [data-nombre="Taller Norte"] input').check();
    await v.locator('[data-prueba="cobertura"] [data-nombre="Taller Caribe"] input').uncheck();
    await expect.poll(async () => (await consultar<ExpedienteDeProveedor>(p, 'proveedor', { proveedorId: alta.proveedorId })).talleres.map((x) => x.nombre))
      .toEqual(['Taller Norte']);

    // De vuelta en el catalogo se ve el resumen sin abrirlo.
    await v.locator('[data-prueba="expediente-volver"]').click();
    const renglon = v.locator('[data-prueba="proveedor"][data-nombre="Suspensiones Ejemplo"]');
    await expect(renglon).toContainText('Suspensión');
    await expect(renglon).toContainText('2 contactos · 1 taller');

    const e = await consultar<ExpedienteDeProveedor>(p, 'proveedor', { proveedorId: alta.proveedorId });
    expect(e.proveedor).toMatchObject({ tipo: 'suspension', abasto: 'origen', folio360: 'PRV-0042', version: 2 });
    expect(e.contactos.map((x) => [x.nombre, x.zona])).toEqual([['Carlos', 'America/Monterrey'], ['Laura', 'America/Bogota']]);

    // Bitacora: cada movimiento del catalogo queda dicho en palabras y se puede filtrar.
    await v.locator('[data-prueba="nav-bitacora"]').click();
    await v.locator('[data-prueba="bitacora-grupo-proveedores"]').click();
    const eventos = v.locator('[data-prueba="bitacora-eventos"]');
    await expect(eventos).toContainText('Proveedor nuevo · Suspensiones Ejemplo');
    await expect(eventos).toContainText('Proveedor editado · Suspensiones Ejemplo');
    await expect(eventos).toContainText('Qué vende: vacío → Suspensión');
    await expect(eventos).toContainText('Contacto nuevo · Carlos (Suspensiones Ejemplo)');
    await expect(eventos).toContainText('Zona: Quintana Roo · Cancún → America/Bogota');
    await expect(eventos).toContainText('Taller nuevo · Taller Norte');
    await expect(eventos).toContainText('Ya no atiende a Taller Caribe');
    await expect(eventos).not.toContainText('proveedor_id');
    const b = await consultar<Bitacora>(p, 'bitacora', { grupo: 'proveedores' });
    expect(b.total).toBe(11);        // 1 proveedor + 1 edicion + 2 talleres + 1 interno + 2 contactos + 1 edicion de contacto + 3 de cobertura
  } finally { await p.cerrar(); }
});

test('H02.1 abrir esta version sobre los datos de la anterior: copia previa automatica y ninguna ficha cambia (20.4)', async () => {
  // La base se prepara como la dejo F01: solo la migracion 001, con fichas en varios estados.
  const datos = mkdtempSync(join(tmpdir(), 'axiom-de-f01-'));
  const ruta = join(datos, 'axiom.db');
  const abierta = abrirBase({ ruta, dirSql: join(RAIZ, 'sql'), dirCopias: join(datos, 'no-se-usa'), marca: 'f01', hasta: 1 });
  const f01 = crearDatos(abierta.db, () => new Date('2027-01-04T14:00:00Z'));
  const uno = f01.ordenar('capturar', randomUUID(), { texto: 'Pedir carta de crédito', origen: 'llamada', recordar: { dia: '2027-01-05', hora: '09:00' } }) as { fichaId: string };
  f01.ordenar('moverEstado', randomUUID(), { fichaId: uno.fichaId, version: 1, destino: 'lista', datos: { siguienteAccion: 'Llamar a Carlos', planFecha: '2027-01-05' } });
  f01.ordenar('capturar', randomUUID(), { texto: 'Sigue en bandeja', origen: 'correo' });
  const dos = f01.ordenar('capturar', randomUUID(), { texto: 'Ya resuelta', origen: 'manual' }) as { fichaId: string };
  f01.ordenar('completar', randomUUID(), { fichaId: dos.fichaId, version: 1 });
  const antes = abierta.db.prepare('SELECT * FROM ficha ORDER BY numero').all() as Record<string, unknown>[];
  const eventosAntes = abierta.db.prepare('SELECT COUNT(*) FROM evento').pluck().get() as number;
  expect(abierta.db.pragma('user_version', { simple: true })).toBe(1);
  abierta.db.close();

  const p = await abrirConReloj('2027-01-04T10:00', [], datos);
  try {
    const v = p.ventana;
    // Las fichas de antes siguen en su lugar.
    await expect(v.locator('[data-prueba="cuenta-bandeja"]')).toHaveText('1');
    const d = await consultar<DetalleFicha>(p, 'ficha', { fichaId: uno.fichaId });
    expect(d.ficha).toMatchObject({ numero: 1, estado: 'lista', siguienteAccion: 'Llamar a Carlos', planFecha: '2027-01-05', version: 2 });
    expect(d.revisiones.map((r) => r.venceEn)).toEqual(['2027-01-05T15:00:00Z']);
    // Antes de migrar se guardo sola una copia de la base anterior, y abre con su version 1 y sus tres fichas.
    const copias = readdirSync(join(datos, 'copias-antes-de-migrar'));
    expect(copias).toHaveLength(1);
    expect(copias[0]).toMatch(/^axiom-antes-de-migrar-v1-.+\.db$/);
    const copia = new Database(join(datos, 'copias-antes-de-migrar', copias[0]!), { readonly: true });
    try {
      expect(copia.pragma('user_version', { simple: true })).toBe(1);
      expect(copia.prepare('SELECT * FROM ficha ORDER BY numero').all()).toEqual(antes);
    } finally { copia.close(); }
    // Lo nuevo funciona sobre esos datos.
    await v.locator('[data-prueba="nav-proveedores"]').click();
    await v.locator('[data-prueba="prov-nuevo"]').click();
    await v.locator('[data-prueba="prov-nombre"]').fill('Frenos Prueba');
    await v.locator('[data-prueba="prov-crear"]').click();
    await expect(v.locator('[data-prueba="expediente-nombre"]')).toHaveText('Frenos Prueba');
    await p.cerrar({ conservarDatos: true });

    const base = new Database(ruta, { readonly: true });
    try {
      expect(base.pragma('user_version', { simple: true })).toBe(readdirSync(join(RAIZ, 'sql')).filter((a) => a.endsWith('.sql')).length);
      const despues = base.prepare('SELECT * FROM ficha ORDER BY numero').all() as Record<string, unknown>[];
      expect(despues).toHaveLength(3);
      despues.forEach((f, i) => expect(f).toMatchObject(antes[i]!));         // cada columna de F01, valor por valor
      expect(base.prepare('SELECT COUNT(*) FROM evento').pluck().get()).toBe(eventosAntes + 1);   // solo el alta del proveedor
    } finally { base.close(); }
  } finally { await p.cerrar().catch(() => undefined); rmSync(datos, { recursive: true, force: true }); }
});
