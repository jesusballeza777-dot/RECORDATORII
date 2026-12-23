import type Database from 'better-sqlite3';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Bitacora, ResultadoCapturar, ResultadoGuardarProveedor, ResultadoSolicitar } from '../../src/compartido/tipos';
import { CONFIGURACION_INICIAL, type Configuracion } from '../../src/dominio/configuracion';
import type { AvisoPC } from '../../src/principal/escritorio/notificador';
import { abrirBase } from '../../src/principal/datos/conexion';
import { crearDatos } from '../../src/principal/datos/nucleo';
import { crearProgramador } from '../../src/principal/programador/programador';
import { codigoDe, contar, crearBaseDePrueba, DIR_SQL, uuid, VERSION_DE_LA_BASE, type BaseDePrueba } from './ayuda';

// H03.1 · Migración de F03 (la 005; en la especificación, 003_agenda_y_credito) y calendario laboral. Datos ficticios (18.3).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown, id = uuid()) => b.datos.ordenar(nombre as never, id, entrada as never) as T;
const leer = () => b.datos.consultas.configuracion(undefined) as Configuracion;
const JORNADA = CONFIGURACION_INICIAL.jornada;
const guardarJornada = (cambios: object, id = uuid()) => ord('guardarConfiguracion', { clave: 'jornada', valor: { ...JORNADA, ...cambios } }, id);
const enTabla = (db: Database.Database = b.db) => db.prepare('SELECT fecha, nombre FROM dia_inhabil ORDER BY fecha').all();
const volcar = (db: Database.Database, tabla: string) => db.prepare(`SELECT * FROM ${tabla} ORDER BY rowid`).all() as Record<string, unknown>[];

describe('H03.1 migración 005 sobre una base con datos de F02', () => {
  it('M05 no cambia ninguna ficha, guarda antes una copia verificada y pasa los días inhábiles a su tabla', () => {
    const f02 = crearBaseDePrueba({ hasta: 4 });
    try {
      const o = <T,>(n: string, e: unknown) => f02.datos.ordenar(n as never, uuid(), e as never) as T;
      const p = o<ResultadoGuardarProveedor>('guardarProveedor', { nombre: 'Suspensiones Ejemplo' }).proveedorId;
      const c = o<{ contactoId: string }>('guardarContacto', { proveedorId: p, nombre: 'Carlos', zona: 'America/Monterrey' }).contactoId;
      const uno = o<ResultadoCapturar>('capturar', { texto: 'Pedir carta de crédito', origen: 'llamada' }).fichaId;
      o<ResultadoSolicitar>('solicitar', {
        fichaId: uno, version: 1, queSePide: 'Carta de crédito', revision: { dia: '2027-01-06', hora: '10:00' },
        personas: [{ contactoId: c, promesa: { cuando: { dia: '2027-01-07', hora: '17:00' }, de: 'mia' } }],
      });
      const dos = o<ResultadoCapturar>('capturar', { texto: 'Ya resuelta', origen: 'manual' }).fichaId;
      o('completar', { fichaId: dos, version: 1, resultado: 'Hecho' });
      o('guardarConfiguracion', { clave: 'jornada', valor: { ...JORNADA, dias: [1, 2, 3, 4, 5, 6], inhabiles: ['2027-02-01', '2027-03-15'] } });
      const jornadaAntes = (f02.datos.consultas.configuracion(undefined) as Configuracion).jornada;
      const TABLAS = ['ficha', 'evento', 'operacion', 'revision', 'aviso', 'solicitud', 'promesa', 'proveedor', 'contacto', 'etapa', 'nota'];
      const antes = TABLAS.map((t) => volcar(f02.db, t));
      expect(f02.db.pragma('user_version', { simple: true })).toBe(4);
      f02.db.close();

      const abierta = abrirBase({ ruta: f02.ruta, dirSql: DIR_SQL, dirCopias: join(f02.carpeta, 'copias'), marca: 'antes-de-f03' });
      try {
        expect(abierta.db.pragma('user_version', { simple: true })).toBe(VERSION_DE_LA_BASE);
        expect(VERSION_DE_LA_BASE).toBeGreaterThanOrEqual(5);
        expect(abierta.copiaPrevia).toBe(join(f02.carpeta, 'copias', 'axiom-antes-de-migrar-v4-antes-de-f03.db'));
        expect(existsSync(abierta.copiaPrevia!)).toBe(true);
        // Cada tabla conserva sus filas valor por valor. A la ficha solo le llegan, vacías, las cuatro columnas nuevas.
        expect(TABLAS.map((t) => volcar(abierta.db, t))).toMatchObject(antes);
        for (const f of volcar(abierta.db, 'ficha')) expect(f).toMatchObject({ tarea360_tipo: null, tarea360_folio: null, tarea360_fecha: null, pronto_pago_vence: null });
        expect(volcar(abierta.db, 'ficha')).toHaveLength(2);
        expect(volcar(abierta.db, 'evento')).toEqual(antes[1]);
        // Los días inhábiles salen de la configuración y quedan en su tabla; la jornada se lee igual que antes.
        expect(enTabla(abierta.db)).toEqual([{ fecha: '2027-02-01', nombre: '' }, { fecha: '2027-03-15', nombre: '' }]);
        expect(JSON.parse(abierta.db.prepare("SELECT valor FROM configuracion WHERE clave = 'jornada'").pluck().get() as string)).toMatchObject({ dias: [1, 2, 3, 4, 5, 6], inhabiles: [] });
        const datos = crearDatos(abierta.db, f02.reloj.leer);
        expect((datos.consultas.configuracion(undefined) as Configuracion).jornada).toEqual(jornadaAntes);
        // Las tablas de F03 nacen vacías.
        for (const t of ['serie', 'serie_ocurrencia', 'bloque', 'prioridad_dia', 'cierre_diario', 'meta_credito', 'medicion_credito']) {
          expect(abierta.db.prepare(`SELECT COUNT(*) FROM ${t}`).pluck().get()).toBe(0);
        }
        expect(abierta.db.pragma('foreign_key_check')).toEqual([]);
        expect(abierta.db.pragma('integrity_check', { simple: true })).toBe('ok');
        // Y el programa sigue trabajando sobre esas fichas.
        expect((datos.ordenar('capturar', uuid(), { texto: 'Después de migrar', origen: 'manual' }) as ResultadoCapturar).numero).toBe(3);
      } finally { abierta.db.close(); }
    } finally { f02.cerrar(); }
  });

  it('M06 candados de la base: una ocurrencia por serie y fecha, tres resultados por día, mediciones que no se cambian', () => {
    const espacio = b.db.prepare('SELECT id FROM espacio').pluck().get() as string;
    const ficha = ord<ResultadoCapturar>('capturar', { texto: 'Revisar pagos', origen: 'manual' }).fichaId;
    const otra = ord<ResultadoCapturar>('capturar', { texto: 'Otra', origen: 'manual' }).fichaId;
    b.db.prepare("INSERT INTO serie (id, espacio_id, titulo, frecuencia, dia_mes, inicia) VALUES ('s1', ?, 'Pagos del mes', 'mensual', 31, '2027-01-01')").run(espacio);
    b.db.prepare("INSERT INTO serie_ocurrencia (serie_id, fecha, ficha_id) VALUES ('s1', '2027-02-28', ?)").run(ficha);
    expect(() => b.db.prepare("INSERT INTO serie_ocurrencia (serie_id, fecha, ficha_id) VALUES ('s1', '2027-02-28', ?)").run(otra)).toThrow(/UNIQUE|PRIMARY/);
    expect(() => b.db.prepare("INSERT INTO serie (id, espacio_id, titulo, frecuencia, inicia) VALUES ('s2', ?, 'Sin día', 'mensual', '2027-01-01')").run(espacio)).toThrow(/CHECK/);
    expect(() => b.db.prepare("INSERT INTO bloque (id, espacio_id, fecha, inicio_min, fin_min, tipo) VALUES ('b1', ?, '2027-01-08', 600, 600, 'reunion')").run(espacio)).toThrow(/CHECK/);
    expect(() => b.db.prepare('INSERT INTO prioridad_dia (espacio_id, fecha, orden, ficha_id) VALUES (?, ?, 4, ?)').run(espacio, '2027-01-08', ficha)).toThrow(/CHECK/);
    b.db.prepare('INSERT INTO prioridad_dia (espacio_id, fecha, orden, ficha_id) VALUES (?, ?, 1, ?)').run(espacio, '2027-01-08', ficha);
    expect(() => b.db.prepare('INSERT INTO prioridad_dia (espacio_id, fecha, orden, ficha_id) VALUES (?, ?, 2, ?)').run(espacio, '2027-01-08', ficha)).toThrow(/UNIQUE/);
    // Dinero en centavos; el crédito nunca pasa del total; una medición guardada no se cambia ni se borra.
    const medir = b.db.prepare("INSERT INTO medicion_credito (espacio_id, mes, version, total_centavos, credito_centavos, fuente, registrada_en) VALUES (?, '2027-01', ?, ?, ?, 'Reporte de ejemplo', '2027-02-01T15:00:00Z')");
    medir.run(espacio, 1, 30_000_000, 9_000_000);
    expect(() => medir.run(espacio, 2, 30_000_000, 30_000_001)).toThrow(/CHECK/);
    expect(() => b.db.prepare('UPDATE medicion_credito SET credito_centavos = 1').run()).toThrow('MEDICION_INMUTABLE');
    expect(() => b.db.prepare('DELETE FROM medicion_credito').run()).toThrow('MEDICION_INMUTABLE');
    expect(() => b.db.prepare("UPDATE ficha SET tarea360_tipo = 'inventada', version = version + 1 WHERE id = ?").run(ficha)).toThrow(/CHECK/);
  });
});

describe('H03.1 días inhábiles con nombre', () => {
  it('C01 se guardan en su tabla con su nombre y la jornada los devuelve; lo demás de la configuración no cambia', () => {
    guardarJornada({ inhabiles: ['2027-02-01', '2027-01-06'], nombres: { '2027-01-06': '  Día de Reyes ' } });
    expect(enTabla()).toEqual([{ fecha: '2027-01-06', nombre: 'Día de Reyes' }, { fecha: '2027-02-01', nombre: '' }]);
    expect(leer()).toEqual({ ...CONFIGURACION_INICIAL, jornada: { ...JORNADA, inhabiles: ['2027-01-06', '2027-02-01'], nombres: { '2027-01-06': 'Día de Reyes' } } });
    // Un nombre para un día que no está en la lista no se guarda.
    guardarJornada({ inhabiles: ['2027-01-06'], nombres: { '2027-01-06': 'Reyes', '2027-05-01': 'No está en la lista' } });
    expect(enTabla()).toEqual([{ fecha: '2027-01-06', nombre: 'Reyes' }]);
    expect(leer().jornada).toEqual({ ...JORNADA, inhabiles: ['2027-01-06'], nombres: { '2027-01-06': 'Reyes' } });
  });

  it('C02 quitar un día lo saca de la tabla y el cambio queda en el historial, con antes y después', () => {
    guardarJornada({ inhabiles: ['2027-01-06', '2027-02-01'], nombres: { '2027-01-06': 'Día de Reyes' } });
    guardarJornada({ inhabiles: ['2027-02-01'] });
    expect(enTabla()).toEqual([{ fecha: '2027-02-01', nombre: '' }]);
    expect(leer().jornada).toEqual({ ...JORNADA, inhabiles: ['2027-02-01'] });
    const eventos = b.db.prepare("SELECT antes, despues FROM evento WHERE tipo = 'configuracion' ORDER BY id").all() as { antes: string | null; despues: string }[];
    expect(eventos).toHaveLength(2);
    expect(JSON.parse(eventos[0]!.antes ?? 'null')).toBeNull();          // la primera vez no había nada guardado
    expect(JSON.parse(eventos[1]!.antes!)).toEqual({ jornada: { ...JORNADA, inhabiles: ['2027-01-06', '2027-02-01'], nombres: { '2027-01-06': 'Día de Reyes' } } });
    expect(JSON.parse(eventos[1]!.despues)).toEqual({ jornada: { ...JORNADA, inhabiles: ['2027-02-01'] } });
    expect((b.datos.consultas.bitacora({} as never) as Bitacora).eventos.filter((e) => e.tipo === 'configuracion')).toHaveLength(2);
  });

  it('C03 una fecha que no existe o un nombre demasiado largo se rechazan sin guardar nada; repetir la orden no escribe dos veces', () => {
    expect(codigoDe(() => guardarJornada({ inhabiles: ['2027-02-30'] }))).toBe('FECHA_INVALIDA');
    expect(codigoDe(() => guardarJornada({ inhabiles: ['2027-01-06'], nombres: { '2027-01-06': 'x'.repeat(81) } }))).toBe('ENTRADA_INVALIDA');
    expect(enTabla()).toEqual([]);
    expect(contar(b.db, "SELECT COUNT(*) AS n FROM evento WHERE tipo = 'configuracion'")).toBe(0);
    const id = uuid();
    guardarJornada({ inhabiles: ['2027-01-06', '2027-01-06'] }, id);
    guardarJornada({ inhabiles: ['2027-01-06', '2027-01-06'] }, id);
    expect(enTabla()).toEqual([{ fecha: '2027-01-06', nombre: '' }]);                    // repetido en la lista: una sola fila
    expect(contar(b.db, "SELECT COUNT(*) AS n FROM evento WHERE tipo = 'configuracion'")).toBe(1);
  });

  it('C04 el repaso de la mañana respeta el día inhábil guardado en la tabla y vuelve al quitarlo', () => {
    const enPC: AvisoPC[] = [];
    const prog = crearProgramador({
      datos: b.datos, mostrar: (a, s) => { enPC.push(a); s.resultado(a.avisoIds, 'enviado'); }, retirar: () => undefined,
      abrirFicha: () => undefined, abrirAvisos: () => undefined, alCambiar: () => undefined,
      textos: {
        numero: (n) => `P-${n}`, motivos: { revision_exigible: 'x', promesa_incumplida: 'x', limite_vencido: 'x' },
        varios: () => 'x', repasoTitulo: 'AXIOM: buenos días', repaso: (v, s) => `${v} vencidos, ${s} por dar seguimiento`,
      },
    });
    ord('capturar', { texto: 'Llamar a Carlos', origen: 'manual', recordar: { dia: '2027-01-04', hora: '10:00' } });
    b.reloj.poner('2027-01-04T10:00'); prog.revisar();
    expect(enPC).toHaveLength(1);                                       // el aviso del lunes
    guardarJornada({ inhabiles: ['2027-01-05'], nombres: { '2027-01-05': 'Inventario' } });
    b.reloj.poner('2027-01-05T09:30'); prog.revisar();
    expect(enPC).toHaveLength(1);                                       // martes inhábil: no hay repaso
    guardarJornada({ inhabiles: [] });
    b.reloj.poner('2027-01-05T09:31'); prog.revisar();
    expect(enPC).toHaveLength(2);                                       // al quitarlo, el repaso sale
    expect(enPC[1]!.titulo).toBe('AXIOM: buenos días');
  });

  it('C05 una base anterior a F03 sigue guardando los días dentro de la jornada, como antes', () => {
    const vieja = crearBaseDePrueba({ hasta: 4 });
    try {
      vieja.datos.ordenar('guardarConfiguracion', uuid(), { clave: 'jornada', valor: { ...JORNADA, inhabiles: ['2027-02-01'] } } as never);
      expect((vieja.datos.consultas.configuracion(undefined) as Configuracion).jornada).toEqual({ ...JORNADA, inhabiles: ['2027-02-01'] });
      expect(vieja.db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'dia_inhabil'").get()).toBeUndefined();
    } finally { vieja.cerrar(); }
  });
});
