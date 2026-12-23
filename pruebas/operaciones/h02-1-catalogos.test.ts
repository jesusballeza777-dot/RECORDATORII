import Database from 'better-sqlite3';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  Bitacora, CatalogoDeProveedores, ExpedienteDeProveedor, ResultadoCapturar, ResultadoGuardarContacto,
  ResultadoGuardarProveedor, ResultadoGuardarTaller,
} from '../../src/compartido/tipos';
import { abrirBase } from '../../src/principal/datos/conexion';
import { crearDatos } from '../../src/principal/datos/nucleo';
import { codigoDe, contar, crearBaseDePrueba, DIR_SQL, uuid, VERSION_DE_LA_BASE, type BaseDePrueba } from './ayuda';

let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const catalogo = () => b.datos.consultas.proveedores(undefined) as CatalogoDeProveedores;
const expediente = (id: string) => b.datos.consultas.proveedor({ proveedorId: id }) as ExpedienteDeProveedor;
const proveedor = (nombre: string, extra: object = {}) => ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre, ...extra }).proveedorId;
const detalleDe = (fn: () => unknown): unknown => { try { fn(); return null; } catch (e) { return (e as { detalle?: unknown }).detalle; } };

describe('H02.1 migracion 002 sobre una base con datos de F01', () => {
  it('no cambia ninguna ficha, guarda antes una copia verificada y deja la base en la version 2', () => {
    const f01 = crearBaseDePrueba({ hasta: 1 });
    try {
      const o = <T,>(n: string, e: unknown) => f01.datos.ordenar(n as never, uuid(), e as never) as T;
      const uno = o<ResultadoCapturar>('capturar', { texto: 'Pedir carta de crédito', origen: 'llamada', recordar: { dia: '2027-01-05', hora: '09:00' } });
      o('moverEstado', { fichaId: uno.fichaId, version: 1, destino: 'lista', datos: { siguienteAccion: 'Llamar', planFecha: '2027-01-05' } });
      o('fijarLimite', { fichaId: uno.fichaId, version: 2, limite: { tipo: 'dia', dia: '2027-01-08' } });
      const dos = o<ResultadoCapturar>('capturar', { texto: 'Ya resuelta', origen: 'manual' });
      o('completar', { fichaId: dos.fichaId, version: 1, resultado: 'Hecho' });
      o('capturar', { texto: 'Sigue en bandeja', origen: 'correo' });
      const volcar = (db: Database.Database, tabla: string) => db.prepare(`SELECT * FROM ${tabla} ORDER BY rowid`).all() as Record<string, unknown>[];
      const antes = { ficha: volcar(f01.db, 'ficha'), evento: volcar(f01.db, 'evento'), revision: volcar(f01.db, 'revision'), operacion: volcar(f01.db, 'operacion') };
      expect(f01.db.pragma('user_version', { simple: true })).toBe(1);
      f01.db.close();

      const abierta = abrirBase({ ruta: f01.ruta, dirSql: DIR_SQL, dirCopias: join(f01.carpeta, 'copias'), marca: 'antes-de-f02' });
      try {
        expect(abierta.db.pragma('user_version', { simple: true })).toBe(VERSION_DE_LA_BASE);
        expect(abierta.copiaPrevia).toBe(join(f01.carpeta, 'copias', 'axiom-antes-de-migrar-v1-antes-de-f02.db'));
        expect(existsSync(abierta.copiaPrevia!)).toBe(true);
        // Cada ficha conserva todas sus columnas de F01, valor por valor; lo nuevo llega vacio.
        const despues = volcar(abierta.db, 'ficha');
        expect(despues).toHaveLength(3);
        despues.forEach((f, i) => {
          expect(f).toMatchObject(antes.ficha[i]!);
          expect(f).toMatchObject({ proveedor_id: null, etapa_clave: null, taller_id: null, minimo_respuestas: 1, bloqueo_causa: null, bloqueo_responsable: null });
        });
        expect(volcar(abierta.db, 'evento')).toEqual(antes.evento);
        expect(volcar(abierta.db, 'operacion')).toEqual(antes.operacion);
        expect(volcar(abierta.db, 'revision').map(({ solicitud_id: _s, ...r }) => r)).toEqual(antes.revision);
        expect(abierta.db.pragma('foreign_key_check')).toEqual([]);
        expect(abierta.db.pragma('integrity_check', { simple: true })).toBe('ok');
        // Y el programa sigue trabajando sobre esas fichas.
        const datos = crearDatos(abierta.db, f01.reloj.leer);
        expect((datos.ordenar('capturar', uuid(), { texto: 'Despues de migrar', origen: 'manual' }) as ResultadoCapturar).numero).toBe(4);
        datos.ordenar('completar', uuid(), { fichaId: uno.fichaId, version: 3 });
      } finally { abierta.db.close(); }
    } finally { f01.cerrar(); }
  });

  it('la revision activa sigue siendo unica por ficha y motivo (indice recreado)', () => {
    const c = ord<ResultadoCapturar>('capturar', { texto: 'Con recordatorio', origen: 'manual', recordar: { dia: '2027-01-05', hora: '09:00' } });
    expect(() => b.db.prepare(`INSERT INTO revision (id, ficha_id, motivo, vence_en, estado, creada_en)
      VALUES (?, ?, 'manual', '2027-01-06T15:00:00Z', 'activa', '2027-01-04T14:00:00Z')`).run(uuid(), c.fichaId)).toThrow(/UNIQUE/);
  });
});

describe('H02.1 proveedores', () => {
  it('solo el nombre es obligatorio; nace con sus seis etapas sin iniciar y queda en el historial', () => {
    const id = proveedor('Suspensiones Ejemplo');
    const e = expediente(id);
    expect(e.proveedor).toMatchObject({ nombre: 'Suspensiones Ejemplo', version: 1, tipo: null, abasto: null, folio360: null, activo: true, creadoEn: '2027-01-04T14:00:00Z' });
    expect(e.etapas.map((x) => [x.clave, x.situacion])).toEqual([
      ['acercamiento', 'sin_iniciar'], ['credito', 'sin_iniciar'], ['lista_precios', 'sin_iniciar'],
      ['descuento_volumen', 'sin_iniciar'], ['descuento_pronto_pago', 'sin_iniciar'], ['contrato', 'sin_iniciar'],
    ]);
    expect(contar(b.db, "SELECT COUNT(*) n FROM evento WHERE tipo = 'proveedor'")).toBe(1);
    expect((b.datos.consultas.bitacora(undefined) as Bitacora).eventos.map((x) => x.tipo)).toEqual(['proveedor']);
  });

  it('nombre repetido: se compara sin acentos, mayusculas ni espacios dobles, y dice cual es el existente', () => {
    const id = proveedor('Baterías Demo');
    for (const igual of ['baterias demo', '  BATERÍAS   DEMO ', 'Baterias  Demo']) {
      expect(codigoDe(() => proveedor(igual))).toBe('PROVEEDOR_REPETIDO');
      expect(detalleDe(() => proveedor(igual))).toEqual({ proveedorId: id, nombre: 'Baterías Demo' });
    }
    expect(catalogo().proveedores).toHaveLength(1);
    proveedor('Baterías Demo Norte');                                       // parecido no es igual
    expect(catalogo().proveedores).toHaveLength(2);
  });

  it('editar: pide la version, detecta el conflicto, no deja repetir el nombre y anota solo lo que cambio', () => {
    const id = proveedor('Frenos Prueba');
    proveedor('Llantas Muestra');
    const r = ord<ResultadoGuardarProveedor>('guardarProveedor', { proveedorId: id, version: 1, nombre: 'Frenos Prueba', tipo: 'suspension', abasto: 'origen', folio360: 'PRV-0042' });
    expect(r).toEqual({ proveedorId: id, version: 2 });
    expect(expediente(id).proveedor).toMatchObject({ tipo: 'suspension', abasto: 'origen', folio360: 'PRV-0042', version: 2 });
    expect(codigoDe(() => ord('guardarProveedor', { proveedorId: id, version: 1, nombre: 'Frenos Prueba' }))).toBe('CONFLICTO_VERSION');
    expect(codigoDe(() => ord('guardarProveedor', { proveedorId: id, version: 2, nombre: 'llantas muestra' }))).toBe('PROVEEDOR_REPETIDO');
    expect(codigoDe(() => ord('guardarProveedor', { proveedorId: id, nombre: 'Sin version' }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => ord('guardarProveedor', { proveedorId: uuid(), version: 1, nombre: 'No existe' }))).toBe('PROVEEDOR_NO_ENCONTRADO');
    // Guardar sin cambios no sube la version ni llena el historial.
    expect(ord<ResultadoGuardarProveedor>('guardarProveedor', { proveedorId: id, version: 2, nombre: 'Frenos Prueba' }).version).toBe(2);
    const eventos = b.db.prepare("SELECT antes, despues FROM evento WHERE tipo = 'proveedor' ORDER BY id").all() as { antes: string | null; despues: string }[];
    expect(eventos).toHaveLength(3);
    expect(JSON.parse(eventos[2]!.antes!)).toEqual({ tipo: null, abasto: null, folio_360: null });
    // Cambiar solo mayusculas o acentos de su propio nombre si se permite.
    expect(ord<ResultadoGuardarProveedor>('guardarProveedor', { proveedorId: id, version: 2, nombre: 'FRENOS Prueba' }).version).toBe(3);
  });

  it('el catalogo lista por nombre, con los inactivos al final, y cuenta contactos y talleres', () => {
    const z = proveedor('Zeta Refacciones');
    const a = proveedor('Ácidos y Baterías');
    proveedor('Motor Ficticio');
    ord('guardarProveedor', { proveedorId: a, version: 1, nombre: 'Ácidos y Baterías', activo: false });
    ord('guardarContacto', { proveedorId: z, nombre: 'Carlos', zona: 'America/Monterrey' });
    ord('guardarContacto', { proveedorId: z, nombre: 'Ya no trabaja ahi', zona: 'America/Monterrey', activo: false });
    const t = ord<ResultadoGuardarTaller>('guardarTaller', { nombre: 'Taller Norte', estadoMx: 'Nuevo León' }).tallerId;
    ord('vincularTaller', { proveedorId: z, tallerId: t });
    const c = catalogo();
    expect(c.proveedores.map((p) => [p.nombre, p.activo, p.contactos, p.talleres.length])).toEqual([
      ['Motor Ficticio', true, 0, 0], ['Zeta Refacciones', true, 1, 1], ['Ácidos y Baterías', false, 0, 0],
    ]);
    expect(c.proveedores[0]!.etapas).toHaveLength(6);
  });
});

describe('H02.1 contactos con zona', () => {
  it('de un proveedor o interno, con su zona; una zona que no existe se rechaza', () => {
    const p = proveedor('Suspensiones Ejemplo');
    const carlos = ord<ResultadoGuardarContacto>('guardarContacto', { proveedorId: p, nombre: 'Carlos', puesto: 'Ventas', medio: 'whatsapp', zona: 'America/Monterrey' }).contactoId;
    ord('guardarContacto', { proveedorId: p, nombre: 'Laura', zona: 'America/Cancun' });
    ord('guardarContacto', { proveedorId: null, nombre: 'Finanzas', zona: 'America/Monterrey' });
    for (const zona of ['Cancun', 'America/Ciudad_Inventada', 'UTC+5', 'x']) {
      expect(codigoDe(() => ord('guardarContacto', { proveedorId: p, nombre: 'Raúl', zona }))).toBe('ZONA_INVALIDA');
    }
    expect(codigoDe(() => ord('guardarContacto', { proveedorId: uuid(), nombre: 'Sin proveedor', zona: 'America/Monterrey' }))).toBe('PROVEEDOR_NO_ENCONTRADO');
    expect(expediente(p).contactos.map((c) => [c.nombre, c.zona, c.medio])).toEqual([['Carlos', 'America/Monterrey', 'whatsapp'], ['Laura', 'America/Cancun', null]]);
    expect(catalogo().internos.map((c) => c.nombre)).toEqual(['Finanzas']);

    // Editar: cambia sus datos, no cambia de proveedor.
    ord('guardarContacto', { contactoId: carlos, proveedorId: p, nombre: 'Carlos Pérez', puesto: 'Gerente', medio: 'llamada', zona: 'America/Hermosillo' });
    expect(expediente(p).contactos[0]).toMatchObject({ id: carlos, nombre: 'Carlos Pérez', puesto: 'Gerente', medio: 'llamada', zona: 'America/Hermosillo' });
    const otro = proveedor('Frenos Prueba');
    expect(codigoDe(() => ord('guardarContacto', { contactoId: carlos, proveedorId: otro, nombre: 'Carlos', zona: 'America/Monterrey' }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => ord('guardarContacto', { contactoId: uuid(), proveedorId: p, nombre: 'Nadie', zona: 'America/Monterrey' }))).toBe('CONTACTO_NO_ENCONTRADO');
  });
});

describe('H02.1 talleres y cobertura', () => {
  it('el taller no se repite; la cobertura exige proveedor y taller activos y no se duplica', () => {
    const p = proveedor('Llantas Muestra');
    const norte = ord<ResultadoGuardarTaller>('guardarTaller', { nombre: 'Taller Norte', estadoMx: 'Nuevo León' }).tallerId;
    const caribe = ord<ResultadoGuardarTaller>('guardarTaller', { nombre: 'Taller Caribe', estadoMx: 'Quintana Roo' }).tallerId;
    expect(codigoDe(() => ord('guardarTaller', { nombre: 'taller NORTE', estadoMx: 'Sonora' }))).toBe('TALLER_REPETIDO');

    ord('vincularTaller', { proveedorId: p, tallerId: norte });
    ord('vincularTaller', { proveedorId: p, tallerId: norte });              // repetir no duplica
    ord('vincularTaller', { proveedorId: p, tallerId: caribe });
    expect(expediente(p).talleres.map((t) => t.nombre)).toEqual(['Taller Caribe', 'Taller Norte']);
    expect(contar(b.db, "SELECT COUNT(*) n FROM evento WHERE tipo = 'cobertura'")).toBe(2);

    ord('vincularTaller', { proveedorId: p, tallerId: caribe, vinculado: false });
    expect(expediente(p).talleres.map((t) => t.nombre)).toEqual(['Taller Norte']);

    ord('guardarTaller', { tallerId: caribe, nombre: 'Taller Caribe', estadoMx: 'Quintana Roo', activo: false });
    expect(codigoDe(() => ord('vincularTaller', { proveedorId: p, tallerId: caribe }))).toBe('TALLER_INACTIVO');
    ord('guardarProveedor', { proveedorId: p, version: 1, nombre: 'Llantas Muestra', activo: false });
    const sur = ord<ResultadoGuardarTaller>('guardarTaller', { nombre: 'Taller Sur', estadoMx: 'Chiapas' }).tallerId;
    expect(codigoDe(() => ord('vincularTaller', { proveedorId: p, tallerId: sur }))).toBe('PROVEEDOR_INACTIVO');
    expect(codigoDe(() => ord('vincularTaller', { proveedorId: p, tallerId: uuid() }))).toBe('TALLER_NO_ENCONTRADO');
  });

  it('T16 (F02) un proveedor de otro espacio no existe para este', () => {
    b.db.prepare("INSERT INTO espacio (id, nombre, zona, creado_en) VALUES ('otro', 'Otro', 'America/Monterrey', '2027-01-04T14:00:00Z')").run();
    const ajeno = uuid();
    b.db.prepare("INSERT INTO proveedor (id, espacio_id, nombre, nombre_norm, creado_en) VALUES (?, 'otro', 'Ajeno', 'ajeno', '2027-01-04T14:00:00Z')").run(ajeno);
    expect(codigoDe(() => expediente(ajeno))).toBe('PROVEEDOR_NO_ENCONTRADO');
    expect(codigoDe(() => ord('guardarProveedor', { proveedorId: ajeno, version: 1, nombre: 'Mio' }))).toBe('PROVEEDOR_NO_ENCONTRADO');
    expect(catalogo().proveedores).toEqual([]);
    proveedor('Ajeno');                                                     // el mismo nombre en otro espacio no estorba
  });
});
