import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Bitacora, ObjetivoDetalle, Plan, ResultadoHitos, ResultadoObjetivo } from '../../src/compartido/tipos';
import { sembrarCredito, type PuenteDeSemilla } from '../semilla';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H04.3 · Hitos con peso; la suma debe ser 100 %. Aceptación (16.7): «Diagnóstico 20%, negociación 30%, firma 30% e
// implementación 20%: con solo el diagnóstico aceptado muestra 20%». Datos ficticios.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown, id = uuid()) => b.datos.ordenar(nombre as never, id, entrada as never) as T;
const plan = () => b.datos.consultas.objetivos(undefined) as Plan;
const detalle = (objetivoId: string) => b.datos.consultas.objetivo({ objetivoId }) as ObjetivoDetalle;
const cuenta = (tabla: string) => b.db.prepare(`SELECT COUNT(*) FROM ${tabla}`).pluck().get() as number;
const POR_HITOS = { nombre: 'Contrato marco con Llantas Muestra', indicador: 'Pasos cumplidos', unidad: 'porcentaje', fuente: 'hitos', corte: '2027-06-30' };
const EJEMPLO = [
  { nombre: 'Diagnóstico', pesoPb: 2000, fecha: '2027-01-29' }, { nombre: 'Negociación', pesoPb: 3000, fecha: '2027-03-31' },
  { nombre: 'Firma', pesoPb: 3000 }, { nombre: 'Implementación', pesoPb: 2000 },
];
/** Crea el objetivo por hitos con el ejemplo del documento. Devuelve su id. */
function conEjemplo(): string {
  const id = ord<ResultadoObjetivo>('crearObjetivo', POR_HITOS).objetivoId;
  ord('guardarHitos', { objetivoId: id, version: 1, hitos: EJEMPLO });
  return id;
}
const hitos = (id: string) => detalle(id).hitos;
const version = (id: string) => detalle(id).objetivo.version;

describe('H04.3 hitos con peso', () => {
  it('T67 con el ejemplo del documento, solo el diagnóstico aceptado muestra 20 %', () => {
    const id = ord<ResultadoObjetivo>('crearObjetivo', POR_HITOS).objetivoId;
    // Sin hitos todavía: sin datos.
    expect(plan().objetivos[0]).toMatchObject({ actual: null, avancePb: null, situacion: 'sin_datos', hitos: { total: 0, aceptados: 0, avancePb: null } });
    expect(ord<ResultadoHitos>('guardarHitos', { objetivoId: id, version: 1, hitos: EJEMPLO })).toEqual({ objetivoId: id, version: 2, cambio: true, avancePb: 0, fichasPasadas: 0 });
    // Definidos y ninguno aceptado: 0 %, en curso.
    expect(plan().objetivos[0]).toMatchObject({ version: 2, actual: 0, actualDe: null, base: 0, meta: 10000, avancePb: 0, faltaParaLaMeta: 10000, situacion: 'en_curso', hitos: { total: 4, aceptados: 0, avancePb: 0 } });
    expect(hitos(id).map((h) => [h.nombre, h.pesoPb, h.fecha, h.aceptadoEn, h.atrasado])).toEqual([
      ['Diagnóstico', 2000, '2027-01-29', null, false], ['Negociación', 3000, '2027-03-31', null, false], ['Firma', 3000, null, null, false], ['Implementación', 2000, null, null, false],
    ]);

    // Se acepta solo el diagnóstico: 20 %.
    b.reloj.poner('2027-01-20T10:00');
    const diagnostico = hitos(id)[0]!;
    expect(ord<ResultadoHitos>('aceptarHito', { hitoId: diagnostico.id, version: 2, nota: 'Informe entregado (ficticio)' })).toEqual({ objetivoId: id, version: 3, cambio: true, avancePb: 2000 });
    expect(plan().objetivos[0]).toMatchObject({ actual: 2000, actualDe: '2027-01-20', avancePb: 2000, faltaParaLaMeta: 8000, situacion: 'en_curso', hitos: { total: 4, aceptados: 1, avancePb: 2000 } });
    expect(hitos(id)[0]).toMatchObject({ aceptadoEn: '2027-01-20T16:00:00Z', aceptadoNota: 'Informe entregado (ficticio)', atrasado: false });

    // La negociación sin aceptar después de su fecha: atrasada. La firma se acepta antes: 50 %.
    b.reloj.poner('2027-04-05T09:00');
    expect(hitos(id).map((h) => h.atrasado)).toEqual([false, true, false, false]);
    ord('aceptarHito', { hitoId: hitos(id)[2]!.id, version: 3 });
    expect(plan().objetivos[0]).toMatchObject({ actual: 5000, actualDe: '2027-04-05', hitos: { aceptados: 2, avancePb: 5000 } });
    // Los cuatro aceptados: 100 %, logrado.
    ord('aceptarHito', { hitoId: hitos(id)[1]!.id, version: 4 });
    ord('aceptarHito', { hitoId: hitos(id)[3]!.id, version: 5 });
    expect(plan().objetivos[0]).toMatchObject({ version: 6, actual: 10000, avancePb: 10000, faltaParaLaMeta: 0, situacion: 'logrado', hitos: { total: 4, aceptados: 4, avancePb: 10000 } });
    // Todo quedó escrito: definir, y cada aceptación con el avance de antes y de después.
    const h = detalle(id).historial;
    expect(h.map((e) => e.tipo)).toEqual(['hito', 'hito', 'hito', 'hito', 'hitos', 'objetivo']);
    expect(h.at(-3)).toMatchObject({ antes: { avance: 0 }, despues: { accion: 'aceptado', hito: 'Diagnóstico', peso: 2000, nota: 'Informe entregado (ficticio)', avance: 2000 } });
    expect(h[0]).toMatchObject({ antes: { avance: 8000 }, despues: { accion: 'aceptado', hito: 'Implementación', avance: 10000 } });
  });

  it('T68 los pesos suman exactamente 100 % o no se guarda nada', () => {
    const id = ord<ResultadoObjetivo>('crearObjetivo', POR_HITOS).objetivoId;
    const antes = [cuenta('hito'), cuenta('evento'), cuenta('operacion')];
    const falla = (lista: unknown[], v = 1) => codigoDe(() => ord('guardarHitos', { objetivoId: id, version: v, hitos: lista }));
    const con = (i: number, cambio: object) => EJEMPLO.map((h, j) => (j === i ? { ...h, ...cambio } : h));
    expect(falla(con(3, { pesoPb: 1000 }))).toBe('PESOS_NO_SUMAN_100');                  // 90 %
    expect(falla(con(3, { pesoPb: 3000 }))).toBe('PESOS_NO_SUMAN_100');                  // 110 %
    expect(falla(con(3, { pesoPb: 2001 }))).toBe('PESOS_NO_SUMAN_100');                  // 100.01 %
    expect(falla(EJEMPLO.slice(0, 3))).toBe('PESOS_NO_SUMAN_100');
    expect(falla(con(0, { pesoPb: 0 }))).toBe('PESO_DE_HITO_INVALIDO');
    expect(falla(con(0, { pesoPb: -2000 }))).toBe('PESO_DE_HITO_INVALIDO');
    expect(falla(con(0, { pesoPb: 20.5 }))).toBe('ENTRADA_INVALIDA');
    expect(falla(con(1, { nombre: '   ' }))).toBe('FALTA_NOMBRE_DE_HITO');
    expect(falla(con(1, { nombre: 'DIAGNOSTICO' }))).toBe('HITO_REPETIDO');              // sin distinguir mayúsculas ni acentos
    expect(falla(con(1, { fecha: '2027-02-30' }))).toBe('FECHA_INVALIDA');
    expect(falla(con(1, { fecha: '31/03/2027' }))).toBe('ENTRADA_INVALIDA');
    expect(falla(con(1, { sorpresa: 1 }))).toBe('ENTRADA_INVALIDA');
    expect(falla(Array.from({ length: 21 }, (_, i) => ({ nombre: `Paso ${i + 1}`, pesoPb: i === 0 ? 8000 : 100 })))).toBe('DEMASIADOS_HITOS');
    expect(falla(con(1, { id: uuid() }))).toBe('HITO_NO_ENCONTRADO');                    // un id que no es de este objetivo
    expect(falla(EJEMPLO, 7)).toBe('CONFLICTO_VERSION');
    expect(codigoDe(() => ord('guardarHitos', { objetivoId: uuid(), version: 1, hitos: EJEMPLO }))).toBe('OBJETIVO_NO_ENCONTRADO');
    expect([cuenta('hito'), cuenta('evento'), cuenta('operacion')]).toEqual(antes);
    // Hasta 20 hitos sí; y uno solo de 100 % también.
    expect(ord<ResultadoHitos>('guardarHitos', { objetivoId: id, version: 1, hitos: Array.from({ length: 20 }, (_, i) => ({ nombre: `Paso ${i + 1}`, pesoPb: 500 })) }).cambio).toBe(true);
    const todo = ord<ResultadoObjetivo>('crearObjetivo', { ...POR_HITOS, nombre: 'Un solo paso' }).objetivoId;
    expect(ord<ResultadoHitos>('guardarHitos', { objetivoId: todo, version: 1, hitos: [{ nombre: 'Todo', pesoPb: 10000 }] }).avancePb).toBe(0);
    // Un hito de otro objetivo no entra en este.
    expect(codigoDe(() => ord('guardarHitos', { objetivoId: todo, version: 2, hitos: [{ id: hitos(id)[0]!.id, nombre: 'Ajeno', pesoPb: 10000 }] }))).toBe('HITO_NO_ENCONTRADO');
    // Archivado no se toca.
    ord('archivarObjetivo', { objetivoId: todo, version: 2, archivar: true });
    expect(codigoDe(() => ord('guardarHitos', { objetivoId: todo, version: 3, hitos: [] }))).toBe('OBJETIVO_ARCHIVADO');
    expect(codigoDe(() => ord('aceptarHito', { hitoId: hitos(todo)[0]!.id, version: 3 }))).toBe('OBJETIVO_ARCHIVADO');
  });

  it('T69 cambiar los hitos conserva lo aceptado; quitar no borra; un aceptado no se quita', () => {
    const id = conEjemplo();
    let hs = hitos(id);
    ord('aceptarHito', { hitoId: hs[0]!.id, version: 2 });
    // Guardar lo mismo no escribe ni sube la versión.
    const eventos = cuenta('evento');
    const iguales = hs.map((h) => ({ id: h.id, nombre: h.nombre, pesoPb: h.pesoPb, fecha: h.fecha }));
    expect(ord<ResultadoHitos>('guardarHitos', { objetivoId: id, version: 3, hitos: iguales })).toEqual({ objetivoId: id, version: 3, cambio: false, avancePb: 2000, fichasPasadas: 0 });
    expect(cuenta('evento')).toBe(eventos);
    // Se renombra uno, cambian pesos, se quita «Implementación», entra «Arranque» y cambia el orden.
    const nuevos = [
      { id: hs[1]!.id, nombre: 'Negociación de condiciones', pesoPb: 2500, fecha: '2027-03-31' },
      { id: hs[0]!.id, nombre: 'Diagnóstico', pesoPb: 2500, fecha: '2027-01-29' },
      { id: hs[2]!.id, nombre: 'Firma', pesoPb: 3000, fecha: '2027-05-14' },
      { nombre: 'Arranque', pesoPb: 2000 },
    ];
    expect(ord<ResultadoHitos>('guardarHitos', { objetivoId: id, version: 3, hitos: nuevos })).toEqual({ objetivoId: id, version: 4, cambio: true, avancePb: 2500, fichasPasadas: 0 });
    hs = hitos(id);
    expect(hs.map((h) => [h.nombre, h.pesoPb, h.fecha, h.aceptadoEn !== null])).toEqual([
      ['Negociación de condiciones', 2500, '2027-03-31', false], ['Diagnóstico', 2500, '2027-01-29', true], ['Firma', 3000, '2027-05-14', false], ['Arranque', 2000, null, false],
    ]);
    // El diagnóstico sigue aceptado y ahora pesa 25 %: el objetivo lo refleja.
    expect(plan().objetivos[0]).toMatchObject({ actual: 2500, hitos: { total: 4, aceptados: 1, avancePb: 2500 } });
    // «Implementación» no se borró: quedó en la base, marcada.
    expect(cuenta('hito')).toBe(5);
    expect(b.db.prepare("SELECT nombre FROM hito WHERE quitado_en IS NOT NULL").pluck().all()).toEqual(['Implementación']);
    const e = detalle(id).historial[0]!;
    expect(e).toMatchObject({ tipo: 'hitos', antes: { avance: 2000 }, despues: { accion: 'guardados', quitados: ['Implementación'], avance: 2500 } });
    expect((e.antes as { hitos: unknown[] }).hitos).toHaveLength(4);
    expect((e.despues as { hitos: { nombre: string }[] }).hitos.map((h) => h.nombre)).toEqual(['Negociación de condiciones', 'Diagnóstico', 'Firma', 'Arranque']);
    // Solo cambiar el orden también es un cambio.
    const alReves = [...hs].reverse().map((h) => ({ id: h.id, nombre: h.nombre, pesoPb: h.pesoPb, fecha: h.fecha }));
    expect(ord<ResultadoHitos>('guardarHitos', { objetivoId: id, version: 4, hitos: alReves }).cambio).toBe(true);
    expect(hitos(id).map((h) => h.nombre)).toEqual(['Arranque', 'Firma', 'Diagnóstico', 'Negociación de condiciones']);
    // Un aceptado no se quita: ni dejándolo fuera ni vaciando la lista. Nada cambia.
    const sinDiagnostico = hitos(id).filter((h) => h.nombre !== 'Diagnóstico').map((h, i) => ({ id: h.id, nombre: h.nombre, pesoPb: i === 0 ? 4500 : h.pesoPb, fecha: h.fecha }));
    expect(codigoDe(() => ord('guardarHitos', { objetivoId: id, version: 5, hitos: sinDiagnostico }))).toBe('HITO_ACEPTADO_NO_SE_QUITA');
    expect(codigoDe(() => ord('guardarHitos', { objetivoId: id, version: 5, hitos: [] }))).toBe('HITO_ACEPTADO_NO_SE_QUITA');
    expect(hitos(id)).toHaveLength(4);
    // Con la aceptación retirada, sí: la lista vacía deja al objetivo sin hitos y «sin datos».
    ord('reabrirHito', { hitoId: hitos(id)[2]!.id, version: 5, motivo: 'Se aceptó por error' });
    expect(ord<ResultadoHitos>('guardarHitos', { objetivoId: id, version: 6, hitos: [] })).toEqual({ objetivoId: id, version: 7, cambio: true, avancePb: null, fichasPasadas: 0 });
    expect(plan().objetivos[0]).toMatchObject({ actual: null, situacion: 'sin_datos', hitos: { total: 0, aceptados: 0, avancePb: null } });
    expect(cuenta('hito')).toBe(5);
    // La base no deja borrar un hito, ni regresar uno quitado, ni dejar quitado uno aceptado.
    const uno = b.db.prepare('SELECT id FROM hito LIMIT 1').pluck().get() as string;
    expect(() => b.db.prepare('DELETE FROM hito WHERE id = ?').run(uno)).toThrow(/HITO_NO_SE_BORRA/);
    expect(() => b.db.prepare('UPDATE hito SET quitado_en = NULL WHERE id = ?').run(uno)).toThrow(/HITO_FIJO/);
    expect(() => b.db.prepare("UPDATE hito SET aceptado_en = '2027-01-04T14:00:00Z' WHERE id = ?").run(uno)).toThrow(/CHECK/);
  });

  it('T70 aceptar dos veces no duplica; quitar la aceptación pide motivo y deja rastro; la versión protege', () => {
    const id = conEjemplo();
    const [d, n] = hitos(id);
    const orden = uuid();
    expect(ord<ResultadoHitos>('aceptarHito', { hitoId: d!.id, version: 2 }, orden)).toEqual({ objetivoId: id, version: 3, cambio: true, avancePb: 2000 });
    const eventos = cuenta('evento');
    // El mismo clic repetido (misma orden): misma respuesta, nada nuevo.
    expect(ord<ResultadoHitos>('aceptarHito', { hitoId: d!.id, version: 2 }, orden)).toEqual({ objetivoId: id, version: 3, cambio: true, avancePb: 2000 });
    // Otra ventana con la versión vieja: conflicto. Con la buena, ya estaba aceptado: no escribe.
    expect(codigoDe(() => ord('aceptarHito', { hitoId: n!.id, version: 2 }))).toBe('CONFLICTO_VERSION');
    expect(ord<ResultadoHitos>('aceptarHito', { hitoId: d!.id, version: 3 })).toEqual({ objetivoId: id, version: 3, cambio: false, avancePb: 2000 });
    expect(cuenta('evento')).toBe(eventos);
    // Quitar la aceptación: sin motivo no; con motivo baja el avance y queda escrito por qué.
    expect(codigoDe(() => ord('reabrirHito', { hitoId: d!.id, version: 3, motivo: '   ' }))).toBe('FALTA_MOTIVO');
    expect(codigoDe(() => ord('reabrirHito', { hitoId: d!.id, version: 3 }))).toBe('ENTRADA_INVALIDA');
    expect(hitos(id)[0]!.aceptadoEn).not.toBeNull();
    expect(ord<ResultadoHitos>('reabrirHito', { hitoId: d!.id, version: 3, motivo: 'El informe venía incompleto' })).toEqual({ objetivoId: id, version: 4, cambio: true, avancePb: 0 });
    expect(hitos(id)[0]).toMatchObject({ aceptadoEn: null, aceptadoNota: null });
    expect(plan().objetivos[0]).toMatchObject({ actual: 0, actualDe: null, hitos: { aceptados: 0, avancePb: 0 } });
    const e = detalle(id).historial[0]!;
    expect(e).toMatchObject({ tipo: 'hito', motivo: 'El informe venía incompleto', antes: { avance: 2000, aceptado_en: '2027-01-04T14:00:00Z' }, despues: { accion: 'reabierto', hito: 'Diagnóstico', avance: 0 } });
    // Quitarla donde no la hay no escribe. Un hito que no existe, o ya quitado, no se encuentra.
    expect(ord<ResultadoHitos>('reabrirHito', { hitoId: d!.id, version: 4, motivo: 'Otra vez' }).cambio).toBe(false);
    expect(codigoDe(() => ord('aceptarHito', { hitoId: uuid(), version: 4 }))).toBe('HITO_NO_ENCONTRADO');
    const sinUltimo = hitos(id).slice(0, 3).map((h, i) => ({ id: h.id, nombre: h.nombre, pesoPb: i === 0 ? 4000 : h.pesoPb }));
    const quitado = hitos(id)[3]!.id;
    ord('guardarHitos', { objetivoId: id, version: 4, hitos: sinUltimo });
    expect(codigoDe(() => ord('aceptarHito', { hitoId: quitado, version: 5 }))).toBe('HITO_NO_ENCONTRADO');
    // La Bitácora cuenta todo en el grupo «Plan».
    expect((b.datos.consultas.bitacora({ grupo: 'plan' }) as Bitacora).eventos.map((x) => x.tipo)).toEqual(['hitos', 'hito', 'hito', 'hitos', 'objetivo']);
  });

  it('T71 en un objetivo de crédito o a mano los hitos ordenan el trabajo, pero no cambian su número', async () => {
    b.reloj.poner('2027-04-05T09:00');
    const puente: PuenteDeSemilla = {
      ordenar: (nombre, entrada) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as never,
      consultar: (nombre, entrada) => (b.datos.consultas as unknown as Record<string, (e: unknown) => unknown>)[nombre]!(entrada) as never,
    };
    await sembrarCredito(puente);
    const credito = ord<ResultadoObjetivo>('crearObjetivo', { nombre: '70 % de compras a crédito en 2027', indicador: 'Monto a crédito entre monto total', unidad: 'porcentaje', fuente: 'credito', corte: '2027-12-31' }).objetivoId;
    ord('guardarHitos', { objetivoId: credito, version: 1, hitos: [{ nombre: 'Crédito con los cinco proveedores principales', pesoPb: 5000 }, { nombre: 'Crédito con el resto', pesoPb: 5000 }] });
    ord('aceptarHito', { hitoId: hitos(credito)[0]!.id, version: 2 });
    // Su número sigue siendo el de «Crédito» (42.0 % de una meta de 70 %); los hitos se cuentan aparte.
    expect(plan().objetivos.find((o) => o.id === credito)).toMatchObject({ actual: 4200, actualDe: '2027-03', meta: 7000, avancePb: 6000, hitos: { total: 2, aceptados: 1, avancePb: 5000 } });
    const manual = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Buenas negociaciones', indicador: 'Contratos firmados', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 12, corte: '2027-12-31' }).objetivoId;
    ord('guardarHitos', { objetivoId: manual, version: 1, hitos: [{ nombre: 'Lista de proveedores a negociar', pesoPb: 10000, fecha: '2027-03-01' }] });
    ord('registrarLectura', { objetivoId: manual, fecha: '2027-04-05', valor: 3 });
    expect(plan().objetivos.find((o) => o.id === manual)).toMatchObject({ actual: 3, avancePb: 2500, hitos: { total: 1, aceptados: 0, avancePb: 0 } });
    expect(hitos(manual)[0]!.atrasado).toBe(true);
    // Una base de F03, sin las tablas del plan: no hay hito que encontrar.
    b.cerrar();
    b = crearBaseDePrueba({ hasta: 7 });
    expect(codigoDe(() => ord('guardarHitos', { objetivoId: uuid(), version: 1, hitos: [] }))).toBe('OBJETIVO_NO_ENCONTRADO');
    expect(codigoDe(() => ord('aceptarHito', { hitoId: uuid(), version: 1 }))).toBe('HITO_NO_ENCONTRADO');
    expect(codigoDe(() => ord('reabrirHito', { hitoId: uuid(), version: 1, motivo: 'x' }))).toBe('HITO_NO_ENCONTRADO');
  });
});
