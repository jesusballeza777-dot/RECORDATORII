import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Bitacora, CreditoDelAnio, ObjetivoDetalle, Plan, ResultadoLectura, ResultadoObjetivo } from '../../src/compartido/tipos';
import { sembrarCredito, type PuenteDeSemilla } from '../semilla';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H04.2 · Objetivo con indicador, base, meta, corte y fuente. Aceptación (16.7): «El de crédito toma las mediciones de F03,
// sin volver a capturar». Datos ficticios (18.3): enero 300,000 y 90,000; febrero 300,000 y 120,000; marzo 400,000 y 210,000.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown, id = uuid()) => b.datos.ordenar(nombre as never, id, entrada as never) as T;
const plan = () => b.datos.consultas.objetivos(undefined) as Plan;
const detalle = (objetivoId: string) => b.datos.consultas.objetivo({ objetivoId }) as ObjetivoDetalle;
const cuenta = (tabla: string) => b.db.prepare(`SELECT COUNT(*) FROM ${tabla}`).pluck().get() as number;
const puente = (): PuenteDeSemilla => ({
  ordenar: (nombre, entrada) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as never,
  consultar: (nombre, entrada) => (b.datos.consultas as unknown as Record<string, (e: unknown) => unknown>)[nombre]!(entrada) as never,
});
const P = 100;
const CREDITO = { nombre: '70 % de compras a crédito en 2027', indicador: 'Monto a crédito entre monto total, acumulado', unidad: 'porcentaje', fuente: 'credito', corte: '2027-12-31' };
const MANUAL = { nombre: 'Buenas negociaciones', indicador: 'Contratos firmados', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 12, corte: '2027-12-31' };

describe('H04.2 objetivos', () => {
  it('T56 el objetivo de crédito toma las mediciones de F03 sin volver a capturar nada', async () => {
    b.reloj.poner('2027-04-05T09:00');
    await sembrarCredito(puente());
    const medidas = cuenta('medicion_credito');
    const id = ord<ResultadoObjetivo>('crearObjetivo', CREDITO).objetivoId;
    // Lo que muestra el objetivo es lo que dice «Crédito»: 42.0 % al cierre de marzo, meta de 70 %.
    const credito = b.datos.consultas.credito({ anio: 2027 }) as CreditoDelAnio;
    expect(credito.resumen.avancePb).toBe(4200);
    let o = plan().objetivos[0]!;
    expect(o).toMatchObject({ id, fuente: 'credito', unidad: 'porcentaje', anio: 2027, actual: 4200, actualDe: '2027-03', meta: 7000, metaFijada: true, base: null, avancePb: 6000, faltaParaLaMeta: 2800, situacion: 'en_curso' });
    // Sus meses son las mediciones originales, una por una.
    const d = detalle(id);
    expect(d.meses).toEqual(credito.meses.map((m) => ({ mes: m.mes, version: m.version, totalCentavos: m.totalCentavos, creditoCentavos: m.creditoCentavos, acumuladoPb: m.acumuladoPb })));
    expect(d.meses.map((m) => m.acumuladoPb)).toEqual([3000, 3500, 4200]);
    expect(d.lecturas).toEqual([]);
    // Crear el objetivo no capturó nada: ni mediciones nuevas ni lecturas.
    expect(cuenta('medicion_credito')).toBe(medidas);
    expect(cuenta('lectura_objetivo')).toBe(0);

    // Registrar abril en «Crédito» mueve el objetivo sin tocarlo (misma versión, ningún movimiento suyo).
    const eventos = cuenta('evento');
    ord('registrarMedicion', { mes: '2027-04', totalCentavos: 1_000_000 * P, creditoCentavos: 1_000_000 * P, fuente: 'Reporte mensual de compras (ficticio)' });
    o = plan().objetivos[0]!;
    // Abril deja el acumulado en 71 %: arriba de la meta, pero el año no la asegura todavía (15.1). No es «Logrado».
    expect(o).toMatchObject({ version: 1, actual: 7100, actualDe: '2027-04', avancePb: 10000, faltaParaLaMeta: 0, situacion: 'en_curso', aviso: 'arriba_sin_asegurar' });
    expect(cuenta('evento')).toBe(eventos + 1);
    // Corregir abril (otra versión en Crédito) también llega solo.
    ord('registrarMedicion', { mes: '2027-04', totalCentavos: 1_000_000 * P, creditoCentavos: 0, fuente: 'Reporte corregido (ficticio)' });
    expect(plan().objetivos[0]).toMatchObject({ actual: 2100, situacion: 'en_curso', aviso: null });
    expect(detalle(id).meses.at(-1)).toMatchObject({ mes: '2027-04', version: 2, creditoCentavos: 0 });

    // La meta vive en «Crédito»: cambiarla ahí cambia la del objetivo; aquí no se puede escribir otra.
    ord('fijarMeta', { anio: 2027, objetivoPb: 8000, estimadoCentavos: 4_000_000 * P });
    expect(plan().objetivos[0]).toMatchObject({ meta: 8000, version: 1 });
    expect(codigoDe(() => ord('editarObjetivo', { objetivoId: id, version: 1, meta: 9000 }))).toBe('META_SE_CAMBIA_EN_CREDITO');
    expect(b.db.prepare('SELECT meta FROM objetivo WHERE id = ?').pluck().get(id)).toBeNull();
    // Tampoco acepta lecturas a mano, y no puede haber dos objetivos de crédito del mismo año.
    expect(codigoDe(() => ord('registrarLectura', { objetivoId: id, fecha: '2027-04-05', valor: 5000 }))).toBe('LECTURA_EN_OBJETIVO_DE_CREDITO');
    expect(codigoDe(() => ord('crearObjetivo', { ...CREDITO, nombre: 'Otro de crédito' }))).toBe('YA_HAY_OBJETIVO_DE_CREDITO');
    expect(ord<ResultadoObjetivo>('crearObjetivo', { ...CREDITO, nombre: 'Crédito 2028', corte: '2028-12-31' }).version).toBe(1);
    // El punto de partida sí es suyo: con 30 % de partida, 21 % de avance queda en cero (retroceder no da negativo).
    const v = ord<ResultadoObjetivo>('editarObjetivo', { objetivoId: id, version: 1, base: 1000 });
    expect(v).toEqual({ objetivoId: id, version: 2, cambio: true });
    expect(plan().objetivos.find((x) => x.id === id)).toMatchObject({ base: 1000, actual: 2100, meta: 8000, avancePb: 1571 });
  });

  it('T57 sin mediciones ni meta fijada, el objetivo de crédito dice «sin datos» y usa el 70 % del documento', () => {
    const id = ord<ResultadoObjetivo>('crearObjetivo', CREDITO).objetivoId;
    expect(plan().objetivos[0]).toMatchObject({ id, actual: null, actualDe: null, meta: 7000, metaFijada: false, avancePb: null, faltaParaLaMeta: null, situacion: 'sin_datos', diasAlCorte: 361 });
    expect(detalle(id).meses).toEqual([]);
    // Un año fuera de lo que «Crédito» maneja no se acepta.
    expect(codigoDe(() => ord('crearObjetivo', { ...CREDITO, nombre: 'Muy viejo', corte: '2019-12-31' }))).toBe('ANIO_INVALIDO');
  });

  it('T58 un objetivo que se mide a mano: anotar valores, corregir sin borrar y ver el avance', () => {
    const id = ord<ResultadoObjetivo>('crearObjetivo', { ...MANUAL, razon: 'Mejores condiciones', fuenteNota: 'Carpeta de contratos' }).objetivoId;
    expect(plan().objetivos[0]).toMatchObject({ id, version: 1, razon: 'Mejores condiciones', fuenteNota: 'Carpeta de contratos', base: 0, meta: 12, actual: null, avancePb: null, situacion: 'sin_datos' });
    // Primera lectura: 3 de 12 → 25 %.
    expect(ord<ResultadoLectura>('registrarLectura', { objetivoId: id, fecha: '2027-01-04', valor: 3, nota: 'Firmó Suspensiones Ejemplo' })).toEqual({ objetivoId: id, numero: 1, nueva: true, corrige: false });
    expect(plan().objetivos[0]).toMatchObject({ actual: 3, actualDe: '2027-01-04', avancePb: 2500, faltaParaLaMeta: 9, situacion: 'en_curso', version: 1 });
    // Anotar lo mismo no escribe nada.
    const eventos = cuenta('evento');
    expect(ord<ResultadoLectura>('registrarLectura', { objetivoId: id, fecha: '2027-01-04', valor: 3, nota: 'Firmó Suspensiones Ejemplo' })).toEqual({ objetivoId: id, numero: 1, nueva: false, corrige: false });
    expect(cuenta('evento')).toBe(eventos);
    // Corregir ese día agrega otra lectura; la anterior se conserva y ya no vale.
    expect(ord<ResultadoLectura>('registrarLectura', { objetivoId: id, fecha: '2027-01-04', valor: 4 })).toEqual({ objetivoId: id, numero: 2, nueva: true, corrige: true });
    let d = detalle(id);
    expect(d.lecturas.map((l) => [l.numero, l.fecha, l.valor, l.vigente])).toEqual([[2, '2027-01-04', 4, true], [1, '2027-01-04', 3, false]]);
    expect(d.objetivo).toMatchObject({ actual: 4, avancePb: 3333 });
    // Una lectura de un día anterior, anotada después, no le quita el lugar a la más reciente.
    b.reloj.poner('2027-02-01T09:00');
    ord('registrarLectura', { objetivoId: id, fecha: '2027-02-01', valor: 7 });
    ord('registrarLectura', { objetivoId: id, fecha: '2027-01-20', valor: 5 });
    d = detalle(id);
    expect(d.lecturas.map((l) => [l.numero, l.fecha, l.valor, l.vigente])).toEqual([[3, '2027-02-01', 7, true], [4, '2027-01-20', 5, false], [2, '2027-01-04', 4, false], [1, '2027-01-04', 3, false]]);
    expect(d.objetivo).toMatchObject({ actual: 7, actualDe: '2027-02-01', avancePb: 5833 });
    // Rechazos: día futuro, valor negativo o fuera de la unidad. Nada se guarda.
    const lecturas = cuenta('lectura_objetivo');
    expect(codigoDe(() => ord('registrarLectura', { objetivoId: id, fecha: '2027-02-02', valor: 8 }))).toBe('FECHA_FUTURA');
    expect(codigoDe(() => ord('registrarLectura', { objetivoId: id, fecha: '2027-02-30', valor: 8 }))).toBe('FECHA_INVALIDA');
    expect(codigoDe(() => ord('registrarLectura', { objetivoId: id, fecha: '2027-02-01', valor: -1 }))).toBe('VALOR_DE_OBJETIVO_INVALIDO');
    expect(codigoDe(() => ord('registrarLectura', { objetivoId: id, fecha: '2027-02-01', valor: 1.5 }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => ord('registrarLectura', { objetivoId: uuid(), fecha: '2027-02-01', valor: 1 }))).toBe('OBJETIVO_NO_ENCONTRADO');
    expect(cuenta('lectura_objetivo')).toBe(lecturas);
    // Llegar a la meta: logrado. Y sigue logrado aunque el corte pase.
    ord('registrarLectura', { objetivoId: id, fecha: '2027-02-01', valor: 12 });
    expect(plan().objetivos[0]).toMatchObject({ actual: 12, avancePb: 10000, situacion: 'logrado' });
    b.reloj.poner('2028-01-04T09:00');
    expect(plan().objetivos[0]).toMatchObject({ situacion: 'logrado', diasAlCorte: -4 });
    // Otro que no llegó y cuyo corte pasó: vencido. El historial cuenta todo, del más nuevo al más viejo.
    const tarde = ord<ResultadoObjetivo>('crearObjetivo', { ...MANUAL, nombre: '360 casi automático', indicador: 'Tareas automatizadas', meta: 10, corte: '2027-12-31' }).objetivoId;
    expect(plan().objetivos.find((x) => x.id === tarde)).toMatchObject({ situacion: 'vencido' });
    expect(detalle(id).historial.map((e) => e.tipo)).toEqual(['lectura_objetivo', 'lectura_objetivo', 'lectura_objetivo', 'lectura_objetivo', 'lectura_objetivo', 'objetivo']);
    expect(detalle(tarde).historial).toHaveLength(1);
    // Una meta que es bajar: de 20 a 5, con 10 va a dos tercios.
    const bajar = ord<ResultadoObjetivo>('crearObjetivo', { ...MANUAL, nombre: 'Menos proveedores de contado', indicador: 'Proveedores que solo aceptan contado', base: 20, meta: 5, corte: '2028-12-31' }).objetivoId;
    ord('registrarLectura', { objetivoId: bajar, fecha: '2028-01-04', valor: 10 });
    expect(plan().objetivos.find((x) => x.id === bajar)).toMatchObject({ avancePb: 6666, faltaParaLaMeta: 5, situacion: 'en_curso' });
  });

  it('T59 rechazos al crear: nada se guarda y cada falta llega con su código', () => {
    ord('crearObjetivo', MANUAL);
    const antes = [cuenta('objetivo'), cuenta('evento'), cuenta('operacion')];
    const falla = (cambios: object) => codigoDe(() => ord('crearObjetivo', { ...MANUAL, nombre: 'Otro objetivo', ...cambios }));
    expect(falla({ nombre: '   ' })).toBe('FALTA_NOMBRE_DE_OBJETIVO');
    expect(falla({ indicador: ' ' })).toBe('FALTA_INDICADOR');
    expect(falla({ meta: null })).toBe('FALTA_META_DE_OBJETIVO');
    expect(falla({ meta: undefined })).toBe('FALTA_META_DE_OBJETIVO');
    expect(falla({ base: 12 })).toBe('META_IGUAL_A_PARTIDA');
    expect(falla({ unidad: 'porcentaje', meta: 10001 })).toBe('VALOR_DE_OBJETIVO_INVALIDO');
    expect(falla({ meta: -5 })).toBe('VALOR_DE_OBJETIVO_INVALIDO');
    expect(falla({ corte: '2027-02-30' })).toBe('FECHA_INVALIDA');
    expect(falla({ corte: '31/12/2027' })).toBe('ENTRADA_INVALIDA');
    expect(falla({ unidad: 'kilos' })).toBe('ENTRADA_INVALIDA');
    expect(falla({ fuente: 'adivinado' })).toBe('ENTRADA_INVALIDA');
    expect(falla({ meta: 1.5 })).toBe('ENTRADA_INVALIDA');
    expect(falla({ sorpresa: true })).toBe('ENTRADA_INVALIDA');
    // El mismo nombre, aunque cambien mayúsculas, acentos o espacios.
    expect(falla({ nombre: '  BUENAS   negociaciónes ' })).toBe('OBJETIVO_REPETIDO');
    expect([cuenta('objetivo'), cuenta('evento'), cuenta('operacion')]).toEqual(antes);
    // Por hitos no pide números: va de 0 a 100 %.
    const h = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Contrato marco', indicador: 'Pasos cumplidos', unidad: 'dinero', fuente: 'hitos', base: 55, meta: 3, corte: '2027-06-30' }).objetivoId;
    expect(plan().objetivos.find((x) => x.id === h)).toMatchObject({ unidad: 'porcentaje', base: 0, meta: 10000, actual: null, situacion: 'sin_datos' });
    expect(codigoDe(() => ord('registrarLectura', { objetivoId: h, fecha: '2027-01-04', valor: 100 }))).toBe('LECTURA_EN_OBJETIVO_DE_HITOS');
    // Los objetivos salen por fecha de corte.
    expect(plan().objetivos.map((x) => x.nombre)).toEqual(['Contrato marco', 'Buenas negociaciones']);
  });

  it('T60 editar guarda solo lo que cambió, con el antes y el después; repetir la orden no duplica; la versión protege', () => {
    const id = ord<ResultadoObjetivo>('crearObjetivo', MANUAL).objetivoId;
    const orden = uuid();
    const cambio = { objetivoId: id, version: 1, meta: 15, corte: '2027-11-30', razon: 'Mejores condiciones' };
    expect(ord<ResultadoObjetivo>('editarObjetivo', cambio, orden)).toEqual({ objetivoId: id, version: 2, cambio: true });
    const eventos = cuenta('evento');
    expect(ord<ResultadoObjetivo>('editarObjetivo', cambio, orden)).toEqual({ objetivoId: id, version: 2, cambio: true });      // reintento: misma respuesta
    expect(cuenta('evento')).toBe(eventos);
    expect(codigoDe(() => ord('editarObjetivo', { ...cambio, meta: 20 }, orden))).toBe('OPERACION_REUTILIZADA');
    const e = detalle(id).historial[0]!;
    expect(e.antes).toEqual({ razon: null, meta: 12, corte: '2027-12-31' });
    expect(e.despues).toEqual({ accion: 'editado', objetivo_id: id, nombre: 'Buenas negociaciones', unidad: 'cantidad', razon: 'Mejores condiciones', meta: 15, corte: '2027-11-30' });
    // Con la versión vieja no se pisa lo que ya cambió.
    expect(codigoDe(() => ord('editarObjetivo', { objetivoId: id, version: 1, meta: 30 }))).toBe('CONFLICTO_VERSION');
    // Guardar lo mismo no escribe ni sube la versión.
    expect(ord<ResultadoObjetivo>('editarObjetivo', { objetivoId: id, version: 2, meta: 15, nombre: 'Buenas negociaciones' })).toEqual({ objetivoId: id, version: 2, cambio: false });
    expect(cuenta('evento')).toBe(eventos);
    // null borra lo opcional; lo que no viene no se toca.
    ord('editarObjetivo', { objetivoId: id, version: 2, razon: null });
    expect(plan().objetivos[0]).toMatchObject({ version: 3, razon: null, meta: 15, corte: '2027-11-30', nombre: 'Buenas negociaciones' });
    // Las reglas valen igual al editar.
    expect(codigoDe(() => ord('editarObjetivo', { objetivoId: id, version: 3, nombre: ' ' }))).toBe('FALTA_NOMBRE_DE_OBJETIVO');
    expect(codigoDe(() => ord('editarObjetivo', { objetivoId: id, version: 3, base: 15 }))).toBe('META_IGUAL_A_PARTIDA');
    expect(codigoDe(() => ord('editarObjetivo', { objetivoId: id, version: 3, unidad: 'dinero' }))).toBe('ENTRADA_INVALIDA');   // la unidad no se cambia
    expect(plan().objetivos[0]!.version).toBe(3);
  });

  it('T61 archivar no borra: sale de la lista, no se edita ni recibe valores, libera su nombre y puede regresar', () => {
    const id = ord<ResultadoObjetivo>('crearObjetivo', MANUAL).objetivoId;
    ord('registrarLectura', { objetivoId: id, fecha: '2027-01-04', valor: 3 });
    expect(ord<ResultadoObjetivo>('archivarObjetivo', { objetivoId: id, version: 1, archivar: true })).toEqual({ objetivoId: id, version: 2, cambio: true });
    let p = plan();
    expect(p.objetivos).toEqual([]);
    expect(p.archivados.map((o) => [o.nombre, o.actual, o.archivadoEn !== null])).toEqual([['Buenas negociaciones', 3, true]]);
    expect(codigoDe(() => ord('editarObjetivo', { objetivoId: id, version: 2, meta: 20 }))).toBe('OBJETIVO_ARCHIVADO');
    expect(codigoDe(() => ord('registrarLectura', { objetivoId: id, fecha: '2027-01-04', valor: 5 }))).toBe('OBJETIVO_ARCHIVADO');
    expect(ord<ResultadoObjetivo>('archivarObjetivo', { objetivoId: id, version: 2, archivar: true })).toEqual({ objetivoId: id, version: 2, cambio: false });
    // Su nombre queda libre; si alguien lo toma, el archivado no puede regresar con el mismo.
    const otro = ord<ResultadoObjetivo>('crearObjetivo', MANUAL).objetivoId;
    expect(codigoDe(() => ord('archivarObjetivo', { objetivoId: id, version: 2, archivar: false }))).toBe('OBJETIVO_REPETIDO');
    ord('archivarObjetivo', { objetivoId: otro, version: 1, archivar: true });
    expect(ord<ResultadoObjetivo>('archivarObjetivo', { objetivoId: id, version: 2, archivar: false })).toEqual({ objetivoId: id, version: 3, cambio: true });
    p = plan();
    expect(p.objetivos.map((o) => o.id)).toEqual([id]);
    expect(p.archivados.map((o) => o.id)).toEqual([otro]);
    // Nada se borró: las dos filas, la lectura y todo el historial siguen ahí.
    expect(cuenta('objetivo')).toBe(2);
    expect(detalle(id).lecturas).toHaveLength(1);
    expect(detalle(id).historial.map((e) => (e.despues as { accion?: string }).accion ?? e.tipo)).toEqual(['restaurado', 'archivado', 'lectura_objetivo', 'creado']);
    // La Bitácora los muestra en su grupo «Plan» y entre «Todo».
    const delPlan = (b.datos.consultas.bitacora({ grupo: 'plan' }) as Bitacora).eventos;
    // Seis movimientos: se creó, una lectura, se archivó, se creó el segundo, se archivó el segundo y regresó el primero.
    expect(delPlan.map((e) => e.tipo)).toEqual(['objetivo', 'objetivo', 'objetivo', 'objetivo', 'lectura_objetivo', 'objetivo']);
    expect(delPlan.every((e) => e.ficha === null)).toBe(true);
    expect((b.datos.consultas.bitacora({ texto: 'negociaciones' }) as Bitacora).total).toBe(6);
  });

  it('T62 una base de F03, sin las tablas del plan, responde «no disponible» y rechaza con un código', () => {
    b.cerrar();
    b = crearBaseDePrueba({ hasta: 7 });
    expect(plan()).toMatchObject({ disponible: false, objetivos: [], archivados: [] });
    expect(codigoDe(() => ord('crearObjetivo', MANUAL))).toBe('NO_ENCONTRADA');
    expect(codigoDe(() => detalle(uuid()))).toBe('OBJETIVO_NO_ENCONTRADO');
    expect(codigoDe(() => ord('registrarLectura', { objetivoId: uuid(), fecha: '2027-01-04', valor: 1 }))).toBe('OBJETIVO_NO_ENCONTRADO');
    expect(codigoDe(() => ord('archivarObjetivo', { objetivoId: uuid(), version: 1, archivar: true }))).toBe('OBJETIVO_NO_ENCONTRADO');
  });
});
