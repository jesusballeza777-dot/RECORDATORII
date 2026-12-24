import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ObjetivoDetalle, ProyeccionDeObjetivo, Proyecciones, ResultadoEscenario, ResultadoObjetivo } from '../../src/compartido/tipos';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H06.2 · Escenarios: cambiar supuestos sin tocar datos. Condición de la historia: «El plan real queda idéntico al cerrar el escenario».
// Casos de docs/CASOS-F06.md, sección 4. Datos ficticios.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); b.reloj.poner('2027-01-11T09:00'); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown): T => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const laDe = (id: string): ProyeccionDeObjetivo => (b.datos.consultas.proyecciones(undefined) as Proyecciones).objetivos.find((o) => o.objetivoId === id)!;
const REAL = { meta: 120, actual: 32, transcurridos: 4, totales: 12, ritmoFuturo: null };

/** Todo lo que hay en la base menos los escenarios, el historial y el registro de órdenes: lo que un escenario no puede tocar. */
function datosReales(): string {
  const tablas = (b.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string }[])
    .map((t) => t.name).filter((t) => !['escenario', 'evento', 'operacion'].includes(t));
  expect(tablas).toContain('objetivo');
  expect(tablas).toContain('lectura_objetivo');
  expect(tablas).toContain('medicion_credito');
  return JSON.stringify(tablas.map((t) => [t, b.db.prepare(`SELECT * FROM ${t} ORDER BY 1, 2`).all()]));
}
/** Visitas a proveedores: meta 120, 32 al 30 de abril (caso 1A). */
function visitasCon32(): string {
  const id = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Visitas a proveedores', indicador: 'Visitas hechas', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 120, corte: '2027-12-31' }).objetivoId;
  b.reloj.poner('2027-05-03T09:00');
  ord('registrarLectura', { objetivoId: id, fecha: '2027-04-30', valor: 32 });
  return id;
}

describe('H06.2 escenarios', () => {
  it('T174 guardar un escenario (4A) no cambia ningún dato real: el plan queda idéntico', () => {
    const id = visitasCon32();
    const antes = datosReales(), real = laDe(id), eventos = b.db.prepare('SELECT COUNT(*) AS n FROM evento').get() as { n: number };
    const r = ord<ResultadoEscenario>('guardarEscenario', { objetivoId: id, nombre: '  Si hago   11 por mes ', supuestos: { ...REAL, ritmoFuturo: 11 } });
    expect(r).toMatchObject({ version: 1, cambio: true });
    expect(datosReales()).toBe(antes);
    // La proyección real sigue igual; el escenario va aparte, con su foto de los datos y sus cifras.
    const p = laDe(id);
    expect({ ...p, escenarios: [] }).toEqual({ ...real, escenarios: [] });
    expect(p.lineal).toMatchObject({ ritmo: 8, proyectado: 96, alcanza: false });
    expect(p.escenarios).toHaveLength(1);
    expect(p.escenarios[0]).toMatchObject({
      id: r.escenarioId, version: 1, objetivoId: id, nombre: 'Si hago 11 por mes', supuestos: { ...REAL, ritmoFuturo: 11 },
      baseUsada: { unidad: 'cantidad', partida: 0, meta: 120, actual: 32, transcurridos: 4, totales: 12, curva: null },
      corte: '2027-05-03T15:00:00Z', baseCambio: false, archivadoEn: null,
    });
    expect(p.escenarios[0]!.resultado).toMatchObject({ meta: 120, logrado: 32, proyectadoComoValor: 120, alcanza: true });
    expect(p.escenarios[0]!.resultado.lineal).toMatchObject({ ritmo: 8, proyectado: 120, faltan: 88, necesario: 11 });
    // Queda en el historial, diciendo qué supuso; el objetivo conserva su versión.
    expect((b.db.prepare('SELECT COUNT(*) AS n FROM evento').get() as { n: number }).n).toBe(eventos.n + 1);
    const e = b.db.prepare("SELECT despues FROM evento WHERE tipo = 'escenario'").get() as { despues: string };
    expect(JSON.parse(e.despues)).toMatchObject({ accion: 'creado', nombre: 'Si hago 11 por mes', objetivo: 'Visitas a proveedores', cambiados: ['ritmoFuturo'], proyectado: 120, alcanza: true });
    expect((b.datos.consultas.objetivo({ objetivoId: id }) as ObjetivoDetalle).objetivo).toMatchObject({ meta: 120, actual: 32, version: real.version });
  });

  it('T175 cambiar, guardar igual, archivar y regresar un escenario: nada de eso toca el plan', () => {
    const id = visitasCon32();
    const antes = datosReales();
    const a = ord<ResultadoEscenario>('guardarEscenario', { objetivoId: id, nombre: 'Meta de 100', supuestos: { ...REAL, meta: 100 } });
    expect(laDe(id).escenarios[0]!.resultado.lineal).toMatchObject({ proyectado: 96, faltan: 68, necesario: 8.5, alcanza: false });
    // Guardar lo mismo no escribe.
    expect(ord<ResultadoEscenario>('guardarEscenario', { objetivoId: id, escenarioId: a.escenarioId, version: 1, nombre: 'Meta de 100', supuestos: { ...REAL, meta: 100 } })).toEqual({ escenarioId: a.escenarioId, version: 1, cambio: false });
    // Cambiarlo (4C: 15 meses) sube su versión; con una versión vieja se rechaza.
    const c = ord<ResultadoEscenario>('guardarEscenario', { objetivoId: id, escenarioId: a.escenarioId, version: 1, nombre: 'Hasta marzo', supuestos: { ...REAL, totales: 15 } });
    expect(c).toEqual({ escenarioId: a.escenarioId, version: 2, cambio: true });
    expect(codigoDe(() => ord('guardarEscenario', { objetivoId: id, escenarioId: a.escenarioId, version: 1, nombre: 'Otro', supuestos: REAL }))).toBe('CONFLICTO_VERSION');
    expect(laDe(id).escenarios[0]).toMatchObject({ nombre: 'Hasta marzo', version: 2 });
    expect(laDe(id).escenarios[0]!.resultado.lineal).toMatchObject({ restantes: 11, proyectado: 120, necesario: 8, alcanza: true });
    // Archivar: sale de la lista viva, no se borra. Archivado no se cambia.
    expect(ord<ResultadoEscenario>('archivarEscenario', { escenarioId: a.escenarioId, version: 2, archivar: true })).toMatchObject({ version: 3, cambio: true });
    expect(ord<ResultadoEscenario>('archivarEscenario', { escenarioId: a.escenarioId, version: 3, archivar: true })).toMatchObject({ version: 3, cambio: false });
    expect(laDe(id)).toMatchObject({ escenarios: [], escenariosArchivados: [{ nombre: 'Hasta marzo', archivadoEn: '2027-05-03T15:00:00Z' }] });
    expect(codigoDe(() => ord('guardarEscenario', { objetivoId: id, escenarioId: a.escenarioId, version: 3, nombre: 'Hasta marzo', supuestos: REAL }))).toBe('ESCENARIO_ARCHIVADO');
    // Con el nombre libre se puede usar otra vez; entonces el archivado no regresa hasta que el nombre se desocupe.
    const otro = ord<ResultadoEscenario>('guardarEscenario', { objetivoId: id, nombre: 'hasta MARZO', supuestos: { ...REAL, totales: 15 } });
    expect(codigoDe(() => ord('archivarEscenario', { escenarioId: a.escenarioId, version: 3, archivar: false }))).toBe('ESCENARIO_REPETIDO');
    ord('archivarEscenario', { escenarioId: otro.escenarioId, version: 1, archivar: true });
    expect(ord<ResultadoEscenario>('archivarEscenario', { escenarioId: a.escenarioId, version: 3, archivar: false })).toMatchObject({ version: 4, cambio: true });
    expect(laDe(id).escenarios.map((x) => x.nombre)).toEqual(['Hasta marzo']);
    expect(laDe(id).escenariosArchivados.map((x) => x.nombre)).toEqual(['hasta MARZO']);
    // Después de todo eso, los datos reales son exactamente los mismos.
    expect(datosReales()).toBe(antes);
    expect(b.db.prepare("SELECT json_extract(despues, '$.accion') AS a FROM evento WHERE tipo = 'escenario' ORDER BY rowid").all().map((x) => (x as { a: string }).a))
      .toEqual(['creado', 'cambiado', 'archivado', 'creado', 'archivado', 'restaurado']);
    // Un escenario no se borra, ni se le cambia el objetivo.
    expect(() => b.db.prepare('DELETE FROM escenario').run()).toThrow(/ESCENARIO_NO_SE_BORRA/);
  });

  it('T176 lo que no se guarda (4F) no deja nada escrito', () => {
    const id = visitasCon32();
    ord('guardarEscenario', { objetivoId: id, nombre: 'Meta de 100', supuestos: { ...REAL, meta: 100 } });
    const antes = datosReales(), escenarios = JSON.stringify(b.db.prepare('SELECT * FROM escenario').all());
    const con = (nombre: string, s: Record<string, unknown>): string => codigoDe(() => ord('guardarEscenario', { objetivoId: id, nombre, supuestos: { ...REAL, ...s } }));
    expect(con('   ', {})).toBe('FALTA_NOMBRE_DE_ESCENARIO');
    expect(con(' meta DE 100 ', {})).toBe('ESCENARIO_REPETIDO');
    expect(con('A', { transcurridos: 13 })).toBe('MESES_TRANSCURRIDOS_INVALIDOS');
    expect(con('A', { totales: 0 })).toBe('MESES_TOTALES_INVALIDOS');
    expect(con('A', { totales: 601 })).toBe('MESES_TOTALES_INVALIDOS');
    expect(con('A', { meta: 0 })).toBe('META_IGUAL_A_PARTIDA');
    expect(con('A', { ritmoFuturo: -1 })).toBe('SUPUESTO_INVALIDO');
    expect(con('A', { actual: 1.5 })).toBe('SUPUESTO_INVALIDO');
    expect(con('A', { actual: '32' })).toBe('ENTRADA_INVALIDA');
    expect(con('A'.repeat(81), {})).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => ord('guardarEscenario', { objetivoId: uuid(), nombre: 'A', supuestos: REAL }))).toBe('OBJETIVO_NO_ENCONTRADO');
    expect(codigoDe(() => ord('guardarEscenario', { objetivoId: id, escenarioId: uuid(), version: 1, nombre: 'A', supuestos: REAL }))).toBe('ESCENARIO_NO_ENCONTRADO');
    expect(codigoDe(() => ord('archivarEscenario', { escenarioId: uuid(), version: 1, archivar: true }))).toBe('ESCENARIO_NO_ENCONTRADO');
    // Ningún rechazo dejó algo escrito: ni en los datos reales ni en los escenarios.
    expect(datosReales()).toBe(antes);
    expect(JSON.stringify(b.db.prepare('SELECT * FROM escenario').all())).toBe(escenarios);
    // Un escenario de otro objetivo no se cambia desde este.
    const otro = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Otro objetivo', indicador: 'Cosas', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 10, corte: '2027-12-31' }).objetivoId;
    const ajeno = ord<ResultadoEscenario>('guardarEscenario', { objetivoId: otro, nombre: 'Ajeno', supuestos: { meta: 10, actual: 2, transcurridos: 1, totales: 8, ritmoFuturo: null } });
    expect(codigoDe(() => ord('guardarEscenario', { objetivoId: id, escenarioId: ajeno.escenarioId, version: 1, nombre: 'A', supuestos: REAL }))).toBe('ESCENARIO_NO_ENCONTRADO');
    // Hasta 20 escenarios vivos por objetivo.
    for (let i = 0; i < 19; i += 1) ord('guardarEscenario', { objetivoId: id, nombre: `Prueba ${i}`, supuestos: { ...REAL, ritmoFuturo: i } });
    expect(con('El 21', {})).toBe('DEMASIADOS_ESCENARIOS');
    // Sobre un objetivo archivado no se guardan ni se regresan escenarios; archivarlos sí se puede.
    const v = (b.datos.consultas.objetivo({ objetivoId: otro }) as ObjetivoDetalle).objetivo.version;
    ord('archivarObjetivo', { objetivoId: otro, version: v, archivar: true });
    expect(codigoDe(() => ord('guardarEscenario', { objetivoId: otro, nombre: 'B', supuestos: { meta: 10, actual: 2, transcurridos: 1, totales: 8, ritmoFuturo: null } }))).toBe('OBJETIVO_ARCHIVADO');
    expect(ord<ResultadoEscenario>('archivarEscenario', { escenarioId: ajeno.escenarioId, version: 1, archivar: true })).toMatchObject({ cambio: true });
    expect(codigoDe(() => ord('archivarEscenario', { escenarioId: ajeno.escenarioId, version: 2, archivar: false }))).toBe('OBJETIVO_ARCHIVADO');
  });

  it('T177 un escenario guardado no se mueve solo: si los datos cambian, conserva sus cifras y avisa', () => {
    const id = visitasCon32();
    const r = ord<ResultadoEscenario>('guardarEscenario', { objetivoId: id, nombre: 'Si hago 11 por mes', supuestos: { ...REAL, ritmoFuturo: 11 } });
    const guardado = JSON.stringify(laDe(id).escenarios[0]!.resultado);
    b.reloj.poner('2027-07-01T09:00');
    ord('registrarLectura', { objetivoId: id, fecha: '2027-06-30', valor: 90 });
    const e = laDe(id).escenarios[0]!;
    expect(laDe(id).lineal).toMatchObject({ transcurridos: 6, ritmo: 15, proyectado: 180 });
    expect(JSON.stringify(e.resultado)).toBe(guardado);
    expect(e).toMatchObject({ baseCambio: true, corte: '2027-05-03T15:00:00Z', baseUsada: { actual: 32, transcurridos: 4 } });
    // Recalcularlo es guardarlo otra vez: toma la foto de hoy y lo dice en el historial.
    const lecturas = JSON.stringify(b.db.prepare('SELECT * FROM lectura_objetivo ORDER BY 1, 2').all());
    const n = ord<ResultadoEscenario>('guardarEscenario', { objetivoId: id, escenarioId: r.escenarioId, version: 1, nombre: 'Si hago 11 por mes', supuestos: { meta: 120, actual: 90, transcurridos: 6, totales: 12, ritmoFuturo: 11 } });
    expect(n).toMatchObject({ version: 2, cambio: true });
    expect(laDe(id).escenarios[0]).toMatchObject({ baseCambio: false, corte: '2027-07-01T15:00:00Z', baseUsada: { actual: 90, transcurridos: 6 } });
    expect(laDe(id).escenarios[0]!.resultado.lineal).toMatchObject({ proyectado: 156, faltan: 30, necesario: 5, alcanza: true });
    expect(JSON.stringify(b.db.prepare('SELECT * FROM lectura_objetivo ORDER BY 1, 2').all())).toBe(lecturas);
    // Con lo puesto a propósito igual (11 por mes) y datos nuevos fue «recalculado»; fijar además «voy en 90» con el real en 100 ya es «cambiado».
    b.reloj.poner('2027-08-02T09:00');
    ord('registrarLectura', { objetivoId: id, fecha: '2027-07-31', valor: 100 });
    ord('guardarEscenario', { objetivoId: id, escenarioId: r.escenarioId, version: 2, nombre: 'Si hago 11 por mes', supuestos: { meta: 120, actual: 90, transcurridos: 6, totales: 12, ritmoFuturo: 11 } });
    expect(b.db.prepare("SELECT json_extract(despues, '$.accion') AS a FROM evento WHERE tipo = 'escenario' ORDER BY rowid").all().map((x) => (x as { a: string }).a)).toEqual(['creado', 'recalculado', 'cambiado']);
  });

  it('T178 escenarios sobre crédito, sobre un objetivo sin datos (4E) y con curva planeada', () => {
    // Crédito: la foto son pesos a crédito; el escenario no toca mediciones ni la meta de crédito.
    const cr = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Crédito 2027', indicador: 'Compras a crédito', unidad: 'porcentaje', fuente: 'credito', corte: '2027-12-31' }).objetivoId;
    const sinDatos = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Talleres visitados', indicador: 'Talleres', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 120, corte: '2027-12-31' }).objetivoId;
    const id = visitasCon32();
    ord('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 120_000_000 });
    for (const mes of ['2027-01', '2027-02', '2027-03', '2027-04']) ord('registrarMedicion', { mes, totalCentavos: 10_000_000, creditoCentavos: 6_000_000, fuente: 'Reporte mensual (ficticio)' });
    const antes = datosReales();
    const real = laDe(cr);
    expect(real).toMatchObject({ unidad: 'dinero', meta: 84_000_000, logrado: 24_000_000, transcurridos: 4, totales: 12 });
    ord('guardarEscenario', { objetivoId: cr, nombre: 'Si compro 7.5 millones a crédito por mes', supuestos: { meta: 84_000_000, actual: 24_000_000, transcurridos: 4, totales: 12, ritmoFuturo: 7_500_000 } });
    expect(laDe(cr).escenarios[0]!.resultado).toMatchObject({ proyectadoComoValor: 84_000_000, alcanza: true });
    expect(laDe(cr).escenarios[0]!.baseUsada).toMatchObject({ unidad: 'dinero', meta: 84_000_000, actual: 24_000_000 });
    // 4E: sin lecturas, se supone «voy en 10, en 2 de 12». La proyección real sigue diciendo «sin datos».
    ord('guardarEscenario', { objetivoId: sinDatos, nombre: 'Si ya llevara 10', supuestos: { meta: 120, actual: 10, transcurridos: 2, totales: 12, ritmoFuturo: null } });
    const p = laDe(sinDatos);
    expect(p).toMatchObject({ sinDatos: 'sin_lecturas', lineal: null });
    expect(p.escenarios[0]!.baseUsada).toMatchObject({ actual: null, transcurridos: 0 });
    expect(p.escenarios[0]!.resultado.lineal).toMatchObject({ ritmo: 5, proyectado: 60, faltan: 110, necesario: 11, alcanza: false });
    expect(datosReales()).toBe(antes);
    // Con curva planeada: la foto la incluye; cambiar la curva real después marca el escenario como «tus datos cambiaron».
    const v = laDe(id).version;
    ord('fijarCurva', { objetivoId: id, version: v, pesos: [500, 500, 500, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 500] });
    ord('guardarEscenario', { objetivoId: id, nombre: 'Meta de 100', supuestos: { ...REAL, meta: 100 } });
    expect(laDe(id).escenarios[0]!.resultado.porCurva).toMatchObject({ planeado: 25, desvio: 7, proyectado: 128 });
    expect(laDe(id).escenarios[0]!.baseCambio).toBe(false);
    ord('fijarCurva', { objetivoId: id, version: laDe(id).version, pesos: null });
    expect(laDe(id).escenarios[0]!.baseCambio).toBe(true);
    expect(laDe(id).escenarios[0]!.resultado.porCurva).toMatchObject({ planeado: 25 });
  });
});
