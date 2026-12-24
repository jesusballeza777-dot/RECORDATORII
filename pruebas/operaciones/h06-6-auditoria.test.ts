import type Database from 'better-sqlite3';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { InformeDePeriodo, ObjetivoDetalle, ProyeccionDeObjetivo, Proyecciones, ResultadoCerrarAnio, ResultadoInforme, ResultadoObjetivo } from '../../src/compartido/tipos';
import { guardarExportacion, piezasDeInforme } from '../../src/principal/informes/exportar';
import { paginaDeInforme } from '../../src/principal/informes/pagina';
import { abrirBase } from '../../src/principal/datos/conexion';
import { crearDatos } from '../../src/principal/datos/nucleo';
import { revisarBase } from '../../src/principal/datos/respaldo';
import { codigoDe, crearBaseDePrueba, DIR_SQL, uuid, VERSION_DE_LA_BASE, type BaseDePrueba } from './ayuda';

// Auditoría de F06 · Lo que encontró la revisión independiente, con la base de verdad. Casos de docs/CASOS-F06.md, sección 8.
// Datos ficticios (18.3). El reloj es el de Monterrey.
let b: BaseDePrueba;
let carpeta: string;
beforeEach(() => { b = crearBaseDePrueba(); b.reloj.poner('2027-01-11T09:00'); carpeta = mkdtempSync(join(tmpdir(), 'axiom-auditoria-')); });
afterEach(() => { b.cerrar(); rmSync(carpeta, { recursive: true, force: true }); });

const P = 100;
const ord = <T,>(nombre: string, entrada: unknown, en: BaseDePrueba = b): T => en.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const laDe = (id: string, en: BaseDePrueba = b): ProyeccionDeObjetivo => (en.datos.consultas.proyecciones(undefined) as Proyecciones).objetivos.find((o) => o.objetivoId === id)!;
const objetivo = (id: string): ObjetivoDetalle['objetivo'] => (b.datos.consultas.objetivo({ objetivoId: id }) as ObjetivoDetalle).objetivo;
const informe = (tipo: 'mensual' | 'anual', periodo?: string, version?: number): InformeDePeriodo => b.datos.consultas.informe({ tipo, periodo, version } as never) as InformeDePeriodo;
const medir = (mes: string, credito: number): unknown => ord('registrarMedicion', { mes, totalCentavos: 100_000 * P, creditoCentavos: credito * P, fuente: 'Reporte mensual (ficticio)' });
const VISITAS = { nombre: 'Visitas 2027', indicador: 'Visitas hechas', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 120, corte: '2027-12-31' };
const eventosDeObjetivo = (): { antes: unknown; despues: Record<string, unknown> }[] => (b.db.prepare("SELECT antes, despues FROM evento WHERE tipo = 'objetivo' ORDER BY rowid").all() as { antes: string | null; despues: string }[])
  .map((e) => ({ antes: e.antes === null ? null : JSON.parse(e.antes) as unknown, despues: JSON.parse(e.despues) as Record<string, unknown> }));

describe('auditoría de F06: con la base', () => {
  it('T219 un objetivo creado antes de que empiece su periodo cuenta desde su fecha de inicio (caso 8F)', () => {
    // 24 de diciembre de 2026: se preparan los objetivos de 2027.
    b.reloj.poner('2026-12-24T10:00');
    const con = ord<ResultadoObjetivo>('crearObjetivo', { ...VISITAS, inicio: '2027-01-01' }).objetivoId;
    const sin = ord<ResultadoObjetivo>('crearObjetivo', { ...VISITAS, nombre: 'Visitas sin fecha de inicio' }).objetivoId;
    expect(objetivo(con)).toMatchObject({ inicio: '2027-01-01', empieza: '2027-01-01' });
    expect(objetivo(sin)).toMatchObject({ inicio: null, empieza: '2026-12-24' });
    expect(laDe(con)).toMatchObject({ desdeMes: '2027-01', totales: 12 });
    expect(laDe(sin)).toMatchObject({ desdeMes: '2026-12', totales: 13 });
    // 3 de mayo de 2027: 32 visitas al 30 de abril. Con inicio: 4 de 12 meses, como la prueba T19. Sin inicio: 5 de 13.
    b.reloj.poner('2027-05-03T09:00');
    for (const id of [con, sin]) ord('registrarLectura', { objetivoId: id, fecha: '2027-04-30', valor: 32 });
    expect(laDe(con).lineal).toMatchObject({ transcurridos: 4, totales: 12, ritmo: 8, proyectado: 96, faltan: 88, necesario: 11, alcanza: false });
    expect(laDe(sin).lineal).toMatchObject({ transcurridos: 5, totales: 13, ritmo: 6.4, proyectado: 83.2 });
    // Se corrige el que no tenía: ahora cuenta igual. Queda en el historial qué cambió.
    expect(ord<ResultadoObjetivo>('editarObjetivo', { objetivoId: sin, version: 1, inicio: '2027-01-01' })).toMatchObject({ version: 2, cambio: true });
    expect(laDe(sin).lineal).toMatchObject({ transcurridos: 4, totales: 12, ritmo: 8, proyectado: 96, necesario: 11 });
    expect(eventosDeObjetivo().at(-1)).toMatchObject({ antes: { inicio: null }, despues: { accion: 'editado', inicio: '2027-01-01' } });
    // El que nació con inicio lo dice en su historial; el que nació sin él, no lleva ese renglón.
    expect(eventosDeObjetivo()[0]!.despues).toMatchObject({ accion: 'creado', inicio: '2027-01-01' });
    expect(eventosDeObjetivo()[1]!.despues).not.toHaveProperty('inicio');
    // Lo mismo otra vez no escribe nada; lo que no viene no se toca; null lo quita y vuelve a contar desde que se creó.
    expect(ord<ResultadoObjetivo>('editarObjetivo', { objetivoId: sin, version: 2, inicio: '2027-01-01' })).toMatchObject({ version: 2, cambio: false });
    expect(ord<ResultadoObjetivo>('editarObjetivo', { objetivoId: sin, version: 2, razon: 'Conocer a cada proveedor' })).toMatchObject({ version: 3, cambio: true });
    expect(objetivo(sin).inicio).toBe('2027-01-01');
    expect(ord<ResultadoObjetivo>('editarObjetivo', { objetivoId: sin, version: 3, inicio: null })).toMatchObject({ version: 4, cambio: true });
    expect(laDe(sin)).toMatchObject({ desdeMes: '2026-12', totales: 13 });
    // No puede empezar después de su corte, ni en una fecha que no existe. Un rechazo no deja nada.
    const antes = JSON.stringify(b.db.prepare('SELECT * FROM objetivo ORDER BY id').all()), eventos = eventosDeObjetivo().length;
    expect(codigoDe(() => ord('editarObjetivo', { objetivoId: con, version: 1, inicio: '2028-01-01' }))).toBe('INICIO_DESPUES_DEL_CORTE');
    expect(codigoDe(() => ord('editarObjetivo', { objetivoId: con, version: 1, corte: '2026-12-31' }))).toBe('INICIO_DESPUES_DEL_CORTE');
    expect(codigoDe(() => ord('crearObjetivo', { ...VISITAS, nombre: 'Otro', inicio: '2028-02-01' }))).toBe('INICIO_DESPUES_DEL_CORTE');
    expect(codigoDe(() => ord('crearObjetivo', { ...VISITAS, nombre: 'Otro', inicio: '2027-02-30' }))).toBe('FECHA_INVALIDA');
    expect(JSON.stringify(b.db.prepare('SELECT * FROM objetivo ORDER BY id').all())).toBe(antes);
    expect(eventosDeObjetivo()).toHaveLength(eventos);
    // La curva planeada es de los meses del periodo: se escribe con 12 y, si el inicio cambia de mes, ya no corresponde (no se pierde ni se aplica mal).
    const pesos = [500, 500, 500, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 500];
    expect(codigoDe(() => ord('fijarCurva', { objetivoId: con, version: 1, pesos: [...pesos, 0] }))).toBe('CURVA_NO_CORRESPONDE');
    ord('fijarCurva', { objetivoId: con, version: 1, pesos });
    expect(laDe(con)).toMatchObject({ curva: { origen: 'escrita', pesos }, curvaCaduca: false });
    ord('editarObjetivo', { objetivoId: con, version: 2, inicio: '2027-02-01' });
    expect(laDe(con)).toMatchObject({ desdeMes: '2027-02', totales: 11, curva: null, curvaCaduca: true });
    ord('editarObjetivo', { objetivoId: con, version: 3, inicio: '2027-01-15' });
    expect(laDe(con)).toMatchObject({ desdeMes: '2027-01', totales: 12, curva: { pesos }, curvaCaduca: false });
    // El de crédito no usa inicio: su periodo es su año, de enero a diciembre.
    const credito = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Crédito 2027', indicador: 'Compras a crédito', unidad: 'porcentaje', fuente: 'credito', corte: '2027-12-31', inicio: '2027-06-01' }).objetivoId;
    expect(objetivo(credito)).toMatchObject({ inicio: null, empieza: '2027-01-01' });
    expect(b.db.prepare('SELECT inicio FROM objetivo WHERE id = ?').pluck().get(credito)).toBeNull();
    expect(laDe(credito)).toMatchObject({ desdeMes: '2027-01', totales: 12 });
  });

  it('T220 una base que todavía no tiene la migración 011 sigue creando y proyectando objetivos, sin fecha de inicio', () => {
    const vieja = crearBaseDePrueba({ hasta: 10 });
    try {
      vieja.reloj.poner('2027-01-11T09:00');
      const id = ord<ResultadoObjetivo>('crearObjetivo', VISITAS, vieja).objetivoId;
      expect(laDe(id, vieja)).toMatchObject({ desdeMes: '2027-01', totales: 12 });
      expect(ord<ResultadoObjetivo>('editarObjetivo', { objetivoId: id, version: 1, razon: 'Conocerlos' }, vieja)).toMatchObject({ version: 2, cambio: true });
      expect(codigoDe(() => ord('crearObjetivo', { ...VISITAS, nombre: 'Con inicio', inicio: '2027-01-01' }, vieja))).toBe('NO_ENCONTRADA');
      expect(codigoDe(() => ord('editarObjetivo', { objetivoId: id, version: 2, inicio: '2027-01-01' }, vieja))).toBe('NO_ENCONTRADA');
      expect(vieja.db.prepare('SELECT COUNT(*) FROM objetivo').pluck().get()).toBe(1);
    } finally { vieja.cerrar(); }
  });

  it('T231 migración 011 sobre una base de la 010 con objetivos: copia previa sana, ningún dato cambia y los objetivos de antes cuentan igual', () => {
    const vieja = crearBaseDePrueba({ hasta: 10 });
    try {
      vieja.reloj.poner('2027-01-11T09:00');
      const id = ord<ResultadoObjetivo>('crearObjetivo', VISITAS, vieja).objetivoId;
      ord('fijarCurva', { objetivoId: id, version: 1, pesos: [500, 500, 500, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 500] }, vieja);
      vieja.reloj.poner('2027-05-03T09:00');
      ord('registrarLectura', { objetivoId: id, fecha: '2027-04-30', valor: 32 }, vieja);
      ord('guardarEscenario', { objetivoId: id, nombre: 'Si hago 11 por mes', supuestos: { meta: 120, actual: 32, transcurridos: 4, totales: 12, ritmoFuturo: 11 } }, vieja);
      const tablas = vieja.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").pluck().all() as string[];
      const volcar = (db: Database.Database, t: string): Record<string, unknown>[] => db.prepare(`SELECT * FROM ${t} ORDER BY rowid`).all() as Record<string, unknown>[];
      const antes = tablas.map((t) => volcar(vieja.db, t));
      const { escenarios: _e, escenariosArchivados: _a, ...proyeccionAntes } = laDe(id, vieja);
      expect(vieja.db.pragma('user_version', { simple: true })).toBe(10);
      vieja.db.close();

      const abierta = abrirBase({ ruta: vieja.ruta, dirSql: DIR_SQL, dirCopias: join(vieja.carpeta, 'copias'), marca: 'antes-de-la-011' });
      try {
        expect(abierta.db.pragma('user_version', { simple: true })).toBe(VERSION_DE_LA_BASE);
        expect(VERSION_DE_LA_BASE).toBeGreaterThanOrEqual(11);
        // La copia de antes de migrar existe, está sana y es la base de la versión 10.
        expect(abierta.copiaPrevia).toBe(join(vieja.carpeta, 'copias', 'axiom-antes-de-migrar-v10-antes-de-la-011.db'));
        expect(() => revisarBase(abierta.copiaPrevia!)).not.toThrow();
        // Las mismas tablas y las mismas filas. La única diferencia: `objetivo` tiene una columna más, vacía.
        expect(abierta.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").pluck().all()).toEqual(tablas);
        tablas.forEach((t, i) => {
          const ahora = volcar(abierta.db, t);
          if (t !== 'objetivo') { expect(ahora, t).toEqual(antes[i]); return; }
          expect(ahora.map((f) => f.inicio)).toEqual([null]);
          expect(ahora.map(({ inicio: _inicio, ...resto }) => resto)).toEqual(antes[i]);
        });
        expect(abierta.db.pragma('foreign_key_check')).toEqual([]);
        // El objetivo de antes se proyecta exactamente igual (lo nuevo solo agrega dos datos: si sigue en curso y si se topó).
        const datos = crearDatos(abierta.db, vieja.reloj.leer);
        const { escenarios, escenariosArchivados: _b, ...despues } = (datos.consultas.proyecciones(undefined) as Proyecciones).objetivos.find((o) => o.objetivoId === id)!;
        expect(despues).toEqual({ ...proyeccionAntes, enCurso: true, lineal: { ...proyeccionAntes.lineal!, topado: false } });
        expect(despues).toMatchObject({ desdeMes: '2027-01', totales: 12, transcurridos: 4, curva: { origen: 'escrita' } });
        // El escenario guardado sigue ahí, con sus cifras, y no avisa que los datos cambiaron.
        expect(escenarios).toHaveLength(1);
        expect(escenarios[0]).toMatchObject({ nombre: 'Si hago 11 por mes', baseCambio: false });
        // Y ya se le puede escribir un inicio.
        expect(datos.ordenar('editarObjetivo', uuid(), { objetivoId: id, version: 2, inicio: '2027-01-01' } as never)).toMatchObject({ version: 3, cambio: true });
      } finally { abierta.db.close(); }
    } finally { vieja.cerrar(); }
  });

  it('T221 en el último mes no se dice «resultado final»; se dice cuando ya pasó el corte, y el informe emitido antes no cambia (caso 8C)', () => {
    const id = ord<ResultadoObjetivo>('crearObjetivo', VISITAS).objetivoId;
    b.reloj.poner('2027-12-15T09:00');
    ord('registrarLectura', { objetivoId: id, fecha: '2027-12-10', valor: 110 });
    expect(laDe(id)).toMatchObject({ enCurso: true, alcanza: false });
    expect(laDe(id).lineal).toMatchObject({ transcurridos: 12, restantes: 0, terminado: false, proyectado: 110, faltan: 10, necesario: null });
    // El informe parcial de diciembre no lo da por terminado.
    const v1 = ord<ResultadoInforme>('emitirInforme', { tipo: 'mensual', periodo: '2027-12' });
    expect(informe('mensual', '2027-12').informe!.contenido.objetivos[0]).toMatchObject({ nombre: 'Visitas 2027', terminado: false, alcanza: false });
    // El día del corte todavía se puede anotar: sigue en curso. Al día siguiente ya no.
    b.reloj.poner('2027-12-31T23:00');
    expect(laDe(id)).toMatchObject({ enCurso: true });
    expect(laDe(id).lineal!.terminado).toBe(false);
    b.reloj.poner('2028-01-01T00:30');
    expect(laDe(id)).toMatchObject({ enCurso: false });
    expect(laDe(id).lineal).toMatchObject({ terminado: true, proyectado: 110, alcanza: false });
    // La versión emitida el 15 de diciembre sigue diciendo lo que valía entonces; la nueva dice el final.
    b.reloj.poner('2028-01-04T09:00');
    const v2 = ord<ResultadoInforme>('emitirInforme', { tipo: 'mensual', periodo: '2027-12' });
    expect([v1.version, v2.version]).toEqual([1, 2]);
    expect(informe('mensual', '2027-12', 1).informe!.contenido.objetivos[0]).toMatchObject({ terminado: false });
    expect(informe('mensual', '2027-12', 2).informe!.contenido.objetivos[0]).toMatchObject({ terminado: true, alcanza: false });
    // Si en el último mes ya se llegó, tampoco es «final» hasta que pase el corte, pero sí dice que alcanza.
    const otro = ord<ResultadoObjetivo>('crearObjetivo', { ...VISITAS, nombre: 'Visitas 2028', corte: '2028-01-31' }).objetivoId;
    ord('registrarLectura', { objetivoId: otro, fecha: '2028-01-04', valor: 120 });
    expect(laDe(otro)).toMatchObject({ enCurso: true, alcanza: true });
    expect(laDe(otro).lineal).toMatchObject({ restantes: 0, terminado: false, faltan: 0 });
  });

  it('T222 el año pasado se ofrece para cerrar aunque lo único que tenga sea un pendiente capturado la noche del 31 de diciembre', () => {
    // 31 de diciembre, 20:30 de Monterrey: en UTC ya es 1 de enero. Sigue siendo un pendiente de 2027.
    b.reloj.poner('2027-12-31T20:30');
    ord('capturar', { texto: 'Pedir la lista de precios de enero', origen: 'manual' });
    expect(b.db.prepare('SELECT creada_en FROM ficha').pluck().get()).toBe('2028-01-01T02:30:00Z');
    b.reloj.poner('2028-01-04T09:00');
    expect(informe('anual').porCerrar).toBe(2027);
    expect(informe('anual', '2027').cambioDeAnio).toMatchObject({ anio: 2027, terminado: true, cierre: null, abiertos: 1 });
    // Al revés: capturado el 1 de enero a las 00:30 de Monterrey, no es de 2027.
    const otra = crearBaseDePrueba();
    try {
      otra.reloj.poner('2028-01-01T00:30');
      ord('capturar', { texto: 'Primer pendiente del año', origen: 'manual' }, otra);
      otra.reloj.poner('2028-01-04T09:00');
      expect((otra.datos.consultas.informe({ tipo: 'anual' } as never) as InformeDePeriodo).porCerrar).toBeNull();
    } finally { otra.cerrar(); }
  });

  it('T223 cerrar el año sin mandar nota conserva la de la versión más nueva; mandarla vacía sí la quita', () => {
    ord('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 1_200_000 * P });
    b.reloj.poner('2027-12-02T09:00'); medir('2027-11', 60_000);
    b.reloj.poner('2028-01-04T09:00');
    ord('emitirInforme', { tipo: 'anual', periodo: '2027', nota: 'Primera lectura del año.' });
    medir('2027-12', 70_000);
    ord('emitirInforme', { tipo: 'anual', periodo: '2027', nota: 'Con diciembre: cerramos en 65 %.' });
    // Desde la pantalla, viendo la versión 1 no hay campo de nota: la orden llega sin nota.
    const r = ord<ResultadoCerrarAnio>('cerrarAnio', { anio: 2027 });
    expect(r).toMatchObject({ anio: 2027, version: 2, informeNuevo: false });
    expect(informe('anual', '2027').versiones.map((v) => v.version)).toEqual([2, 1]);
    expect(informe('anual', '2027').informe!.contenido.nota).toBe('Con diciembre: cerramos en 65 %.');
    // En otro año, con la nota vacía a propósito: se emite una versión sin nota y esa es la del cierre.
    const otra = crearBaseDePrueba();
    try {
      otra.reloj.poner('2027-12-02T09:00');
      ord('registrarMedicion', { mes: '2027-11', totalCentavos: 100_000 * P, creditoCentavos: 60_000 * P, fuente: 'Reporte (ficticio)' }, otra);
      otra.reloj.poner('2028-01-04T09:00');
      ord('emitirInforme', { tipo: 'anual', periodo: '2027', nota: 'Una nota.' }, otra);
      expect(ord<ResultadoCerrarAnio>('cerrarAnio', { anio: 2027, nota: '' }, otra)).toMatchObject({ version: 2, informeNuevo: true });
      expect((otra.datos.consultas.informe({ tipo: 'anual', periodo: '2027' } as never) as InformeDePeriodo).informe!.contenido.nota).toBeNull();
    } finally { otra.cerrar(); }
  });

  it('T224 los informes no salen de 2000 a 2200 y «Anterior» se acaba en el primer periodo', () => {
    for (const periodo of ['0001-01', '1999-12', '2201-01']) {
      expect(codigoDe(() => informe('mensual', periodo)), periodo).toBe('PERIODO_INVALIDO');
      expect(codigoDe(() => ord('emitirInforme', { tipo: 'mensual', periodo })), periodo).toBe('PERIODO_INVALIDO');
    }
    expect(codigoDe(() => informe('anual', '1999'))).toBe('PERIODO_INVALIDO');
    expect(informe('mensual', '2000-01')).toMatchObject({ periodo: '2000-01', anterior: null, siguiente: '2000-02' });
    expect(informe('mensual', '2000-02')).toMatchObject({ anterior: '2000-01' });
    expect(informe('anual', '2000')).toMatchObject({ periodo: '2000', anterior: null, siguiente: '2001' });
    expect(informe('anual', '2027')).toMatchObject({ anterior: '2026' });
    expect(b.db.prepare('SELECT COUNT(*) FROM informe').pluck().get()).toBe(0);
  });

  it('T225 exportar: un archivo a medias que quedó de antes no estorba ni se borra; la nota conserva sus renglones; la conciliación dice a qué día se leyó', () => {
    ord('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 1_200_000 * P });
    b.reloj.poner('2027-04-02T09:00'); medir('2027-03', 65_000);
    ord('emitirInforme', { tipo: 'mensual', periodo: '2027-03', nota: 'Primer renglón de la nota.\nSegundo renglón.' });
    const p = informe('mensual', '2027-03'), nombre = 'AXIOM informe 2027-03 v1.xlsx';
    // Quedó un «.parcial» de un apagón (con el nombre que usaba la versión anterior del programa).
    writeFileSync(join(carpeta, `${nombre}.parcial`), 'a medias');
    const r = guardarExportacion(p, 'xlsx', carpeta, Buffer.from('contenido de prueba'));
    expect(r.nombre).toBe(nombre);
    expect(readFileSync(r.archivo, 'utf8')).toBe('contenido de prueba');
    expect(readdirSync(carpeta).sort()).toEqual([nombre, `${nombre}.parcial`]);
    expect(readFileSync(join(carpeta, `${nombre}.parcial`), 'utf8')).toBe('a medias');
    // Si la carpeta deja de existir, se dice; y no aparece nada.
    expect(codigoDe(() => guardarExportacion(p, 'xlsx', join(carpeta, 'no-existe'), Buffer.from('x')))).toBe('CARPETA_NO_DISPONIBLE');
    expect(existsSync(join(carpeta, 'no-existe'))).toBe(false);
    // El PDF: la nota va con sus saltos de renglón (la hoja los respeta) y nada de lo escrito se vuelve etiqueta.
    const x = piezasDeInforme(p), pagina = paginaDeInforme(x.titulo, x.sello, x.hojas, x.pie);
    expect(pagina).toContain('white-space: pre-wrap');
    expect(pagina).toContain('Primer renglón de la nota.\nSegundo renglón.');
    // La conciliación: la última columna es la única que se lee al exportar, y lleva su fecha.
    expect(x.hojas.at(-1)!.columnas.at(-1)).toBe('Vigente al vie 2 abr 2027');
    b.reloj.poner('2028-01-04T09:00');
    expect(piezasDeInforme(informe('mensual', '2027-03')).hojas.at(-1)!.columnas.at(-1)).toBe('Vigente al mar 4 ene 2028');
  });

  it('T226 la meta de crédito en pesos sale exacta aunque el objetivo por el estimado pase de lo que un número común guarda sin error', () => {
    // 70.01 % de $99,999,999,920.04: 7001 × 9,999,999,992,004 = 70,009,999,944,020,004 → entre 10,000, hacia arriba: 7,000,999,994,403 centavos.
    ord('fijarMeta', { anio: 2027, objetivoPb: 7001, estimadoCentavos: 9_999_999_992_004 });
    const id = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Crédito 2027', indicador: 'Compras a crédito', unidad: 'porcentaje', fuente: 'credito', corte: '2027-12-31' }).objetivoId;
    b.reloj.poner('2027-02-02T09:00'); medir('2027-01', 50_000);
    const exacta = Number((7001n * 9_999_999_992_004n + 9_999n) / 10_000n);
    expect(exacta).toBe(7_000_999_994_403);
    expect(Math.ceil((7001 * 9_999_999_992_004) / 10_000)).not.toBe(exacta);               // la cuenta de antes se equivocaba por un centavo
    expect(laDe(id).meta).toBe(exacta);
    // El caso de siempre no cambia: 70 % de $1,200,000 son $840,000.
    ord('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 1_200_000 * P });
    expect(laDe(id).meta).toBe(840_000 * P);
  });
});
