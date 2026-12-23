import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DetalleFicha, Hoy, ListaDeFichas, ResultadoCapturar, ResultadoFicha } from '../../src/compartido/tipos';
import { codigoDe, contar, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H03.2 · Tareas del sistema 360 (5.5, R16). El 360 no está conectado: solo se anota el folio. Datos ficticios (18.3).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown, id = uuid()) => b.datos.ordenar(nombre as never, id, entrada as never) as T;
const detalle = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const version = (fichaId: string) => detalle(fichaId).ficha.version;
const hoy = () => b.datos.consultas.hoy(undefined) as Hoy;
const faltantes = (fn: () => unknown): string[] => { try { fn(); return []; } catch (e) { return ((e as { detalle?: { faltantes?: string[] } }).detalle?.faltantes) ?? []; } };
const eventos = (fichaId: string, tipo: string) => b.db.prepare('SELECT antes, despues FROM evento WHERE ficha_id = ? AND tipo = ? ORDER BY id').all(fichaId, tipo)
  .map((e) => { const x = e as { antes: string | null; despues: string }; return { antes: JSON.parse(x.antes ?? 'null') as unknown, despues: JSON.parse(x.despues) as unknown }; });

/** Una ficha en Lista para hoy, ligada al 360 como alta de proveedor. */
function alta(texto = 'Alta en el 360 · Llantas Muestra'): string {
  const f = ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
  ord('moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: 'Darlo de alta en el 360', planFecha: '2027-01-04' } });
  ord('ligar360', { fichaId: f, version: 2, tipo: 'alta_proveedor' });
  return f;
}
const completar = (f: string) => ord('completar', { fichaId: f, version: version(f), resultado: 'Hecho' });
const folio = (f: string, valor: string | null, fecha = '2027-01-04') => ord<ResultadoFicha>('registrarFolio360', { fichaId: f, version: version(f), folio: valor, fecha });

describe('H03.2 tareas del 360', () => {
  it('T29 ficha de alta en el 360, completar sin folio: FALTA_FOLIO_360 y FALTA_FECHA_360; la ficha sigue abierta', () => {
    const f = alta();
    expect(codigoDe(() => completar(f))).toBe('FALTA_FOLIO_360');
    expect(faltantes(() => completar(f))).toEqual(['FALTA_FOLIO_360', 'FALTA_FECHA_360']);
    expect(detalle(f).ficha).toMatchObject({ estado: 'lista', cerradaEn: null, tarea360: { tipo: 'alta_proveedor', folio: null, fecha: null } });
    expect(eventos(f, 'completada')).toHaveLength(0);

    // «La hice, me falta el folio»: ya tiene fecha, pero sin folio tampoco se cierra (R16).
    folio(f, null);
    expect(faltantes(() => completar(f))).toEqual(['FALTA_FOLIO_360']);
    expect(detalle(f).ficha.estado).toBe('lista');

    // Con folio y fecha, se completa.
    folio(f, 'F360-000123');
    completar(f);
    expect(detalle(f).ficha).toMatchObject({ estado: 'completada', tarea360: { tipo: 'alta_proveedor', folio: 'F360-000123', fecha: '2027-01-04' } });
  });

  it('T29 las otras puertas tampoco dejan pasar: adjuntar y confirmar, y completar desde un aviso', () => {
    const f = alta();
    // «Adjuntar y confirmar»: todo o nada. Sin folio no queda ni la evidencia.
    expect(codigoDe(() => ord('completar', { fichaId: f, version: version(f), resultado: 'Hecho', evidencia: { tipo: 'nota', contenido: 'Captura del 360' } }))).toBe('FALTA_FOLIO_360');
    expect(detalle(f)).toMatchObject({ ficha: { estado: 'lista' }, evidencias: [] });
    // Desde el aviso de su recordatorio.
    ord('programarRevision', { fichaId: f, motivo: 'manual', cuando: { dia: '2027-01-04', hora: '09:00' } });
    b.reloj.poner('2027-01-04T09:00');
    ord('revisarReloj', {});
    const aviso = b.db.prepare("SELECT id FROM aviso WHERE ficha_id = ? AND estado IN ('pendiente', 'mostrado')").pluck().get(f) as string;
    expect(aviso).toBeTruthy();
    expect(codigoDe(() => ord('atenderAviso', { avisoId: aviso, resolucion: { tipo: 'completar', resultado: 'Hecho' } }))).toBe('FALTA_FOLIO_360');
    expect(detalle(f).ficha.estado).toBe('lista');
    expect(b.db.prepare('SELECT estado FROM aviso WHERE id = ?').pluck().get(aviso)).not.toBe('resuelto');   // el aviso sigue pidiendo atención
  });

  it('F01 ligar: solo los tres tipos del 360; queda en el historial; repetir el mismo tipo no cambia nada', () => {
    const f = ord<ResultadoCapturar>('capturar', { texto: 'Autorizar compra de balatas', origen: 'manual' }).fichaId;
    expect(codigoDe(() => ord('ligar360', { fichaId: f, version: 1, tipo: 'transferir_dinero' }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => ord('ligar360', { fichaId: f, version: 7, tipo: 'autorizar_compra' }))).toBe('CONFLICTO_VERSION');
    expect(ord<ResultadoFicha>('ligar360', { fichaId: f, version: 1, tipo: 'autorizar_compra' }).version).toBe(2);
    expect(ord<ResultadoFicha>('ligar360', { fichaId: f, version: 2, tipo: 'autorizar_compra' }).version).toBe(2);       // igual: sin versión nueva
    expect(ord<ResultadoFicha>('ligar360', { fichaId: f, version: 2, tipo: 'programar_pago' }).version).toBe(3);
    expect(eventos(f, 'tarea360')).toEqual([
      { antes: { tarea360_tipo: null }, despues: { tarea360_tipo: 'autorizar_compra' } },
      { antes: { tarea360_tipo: 'autorizar_compra' }, despues: { tarea360_tipo: 'programar_pago' } },
    ]);
    expect(detalle(f).ficha.tarea360).toEqual({ tipo: 'programar_pago', folio: null, fecha: null });
    // Una ficha en Bandeja ligada al 360 tampoco se completa sin folio.
    expect(codigoDe(() => completar(f))).toBe('FALTA_FOLIO_360');
  });

  it('F02 anotar folio: exige ficha ligada y un día que exista y ya haya llegado; el folio se guarda sin espacios de más', () => {
    const suelta = ord<ResultadoCapturar>('capturar', { texto: 'No es del 360', origen: 'manual' }).fichaId;
    expect(codigoDe(() => ord('registrarFolio360', { fichaId: suelta, version: 1, folio: 'X-1', fecha: '2027-01-04' }))).toBe('NO_LIGADA_360');
    const f = alta();
    expect(codigoDe(() => folio(f, 'F-1', '2027-01-05'))).toBe('FECHA_FUTURA');          // hoy es 4
    expect(codigoDe(() => folio(f, 'F-1', '2027-02-30'))).toBe('FECHA_INVALIDA');
    expect(codigoDe(() => folio(f, 'x'.repeat(121)))).toBe('ENTRADA_INVALIDA');
    expect(detalle(f).ficha.tarea360).toEqual({ tipo: 'alta_proveedor', folio: null, fecha: null });
    folio(f, '  F360-000123  ', '2027-01-03');                                          // se hizo ayer
    expect(detalle(f).ficha.tarea360).toEqual({ tipo: 'alta_proveedor', folio: 'F360-000123', fecha: '2027-01-03' });
    expect(eventos(f, 'folio360')).toEqual([{ antes: { tarea360_fecha: null, tarea360_folio: null }, despues: { tarea360_fecha: '2027-01-03', tarea360_folio: 'F360-000123' } }]);
  });

  it('F03 corregir el folio deja el anterior en el historial; guardar solo la fecha no borra el folio; repetir no escribe dos veces', () => {
    const f = alta();
    folio(f, 'F360-000123');
    const v = version(f);
    folio(f, 'F360-000124');
    expect(version(f)).toBe(v + 1);
    expect(eventos(f, 'folio360')[1]).toEqual({ antes: { tarea360_fecha: '2027-01-04', tarea360_folio: 'F360-000123' }, despues: { tarea360_fecha: '2027-01-04', tarea360_folio: 'F360-000124' } });
    folio(f, null, '2027-01-02');
    expect(detalle(f).ficha.tarea360).toEqual({ tipo: 'alta_proveedor', folio: 'F360-000124', fecha: '2027-01-02' });
    const antes = version(f);
    folio(f, 'F360-000124', '2027-01-02');                                              // lo mismo: nada cambia
    expect(version(f)).toBe(antes);
    const id = uuid();
    const entrada = { fichaId: f, version: antes, folio: 'F360-000125', fecha: '2027-01-02' };
    ord('registrarFolio360', entrada, id);
    ord('registrarFolio360', entrada, id);                                              // R01: la misma orden, una sola vez
    expect(eventos(f, 'folio360')).toHaveLength(4);
    expect(version(f)).toBe(antes + 1);
  });

  it('F04 dejar de ser del 360 saca folio y fecha (quedan en el historial) y la ficha se completa como cualquiera', () => {
    const f = alta();
    folio(f, null);
    ord('ligar360', { fichaId: f, version: version(f), tipo: null });
    expect(detalle(f).ficha.tarea360).toBeNull();
    expect(eventos(f, 'tarea360').at(-1)).toEqual({
      antes: { tarea360_tipo: 'alta_proveedor', tarea360_folio: null, tarea360_fecha: '2027-01-04' },
      despues: { tarea360_tipo: null, tarea360_folio: null, tarea360_fecha: null },
    });
    completar(f);
    expect(detalle(f).ficha.estado).toBe('completada');
  });

  it('F05 una ficha cerrada no se liga ni recibe folio; al reabrirla conserva el que tenía', () => {
    const f = alta();
    folio(f, 'F360-000123');
    completar(f);
    expect(codigoDe(() => ord('ligar360', { fichaId: f, version: version(f), tipo: null }))).toBe('FICHA_CERRADA');
    expect(codigoDe(() => folio(f, 'F360-999999'))).toBe('FICHA_CERRADA');
    ord('reabrir', { fichaId: f, version: version(f), motivo: 'El folio estaba mal', siguienteAccion: 'Corregir', planFecha: '2027-01-05' });
    expect(detalle(f).ficha.tarea360).toEqual({ tipo: 'alta_proveedor', folio: 'F360-000123', fecha: '2027-01-04' });
    // Una cancelada no necesita folio: cancelar no es «hecha».
    const g = alta('Programar pago que ya no va');
    ord('cancelar', { fichaId: g, version: version(g), motivo: 'Ya no se va a pagar' });
    expect(detalle(g).ficha.estado).toBe('cancelada');
  });

  it('F06 Hoy: «hecha sin folio» aparece en Intervén ahora, después de los demás motivos, y se va al anotar el folio', () => {
    const pendiente = alta('Autorizar compra todavía sin hacer');                     // ligada, sin hacer: no es urgente
    const f = alta();
    expect(hoy().intervenir).toEqual([]);
    expect(hoy().planeadas.map((x) => x.id).sort()).toEqual([pendiente, f].sort());
    folio(f, null, '2027-01-03');
    expect(hoy().intervenir.map((x) => ({ id: x.ficha.id, motivos: x.motivos }))).toEqual([{ id: f, motivos: [{ motivo: 'sin_folio_360', desde: '2027-01-03' }] }]);
    expect(hoy().planeadas.map((x) => x.id)).toEqual([pendiente]);                    // no se repite abajo
    // Con un límite vencido, el 360 sin folio va al final de sus motivos; y una ficha con límite vencido va antes.
    const otra = ord<ResultadoCapturar>('capturar', { texto: 'Con límite vencido', origen: 'manual' }).fichaId;
    ord('fijarLimite', { fichaId: otra, version: 1, limite: { tipo: 'instante', dia: '2027-01-04', hora: '09:00' } });
    ord('fijarLimite', { fichaId: f, version: version(f), limite: { tipo: 'instante', dia: '2027-01-04', hora: '09:30' } });
    b.reloj.poner('2027-01-04T10:00');
    const filas = hoy().intervenir;
    expect(filas.map((x) => x.ficha.id)).toEqual([otra, f]);
    expect(filas[1]!.motivos.map((m) => m.motivo)).toEqual(['limite_vencido', 'sin_folio_360']);
    folio(f, 'F360-000123', '2027-01-03');
    expect(hoy().intervenir.find((x) => x.ficha.id === f)!.motivos.map((m) => m.motivo)).toEqual(['limite_vencido']);
    // El 360 sin folio no es un aviso de Windows.
    expect(contar(b.db, "SELECT COUNT(*) AS n FROM aviso WHERE motivo NOT IN ('revision_exigible', 'promesa_incumplida', 'limite_vencido')")).toBe(0);
  });

  it('F07 la lista de pendientes dice cuáles son del 360 y si ya tienen folio (para el filtro «360 sin folio»)', () => {
    const sinFolio = alta();
    const conFolio = alta('Programar pago · Frenos Prueba');
    folio(conFolio, 'F360-000200');
    const normal = ord<ResultadoCapturar>('capturar', { texto: 'Llamar a Carlos', origen: 'manual' }).fichaId;
    ord('moverEstado', { fichaId: normal, version: 1, destino: 'lista', datos: { siguienteAccion: 'Llamar', planFecha: '2027-01-04' } });
    const lista = (b.datos.consultas.fichas({ grupo: 'abiertas' }) as ListaDeFichas).fichas;
    const de = (id: string) => lista.find((x) => x.id === id)!.tarea360;
    expect(de(sinFolio)).toEqual({ tipo: 'alta_proveedor', folio: null, fecha: null });
    expect(de(conFolio)).toEqual({ tipo: 'alta_proveedor', folio: 'F360-000200', fecha: '2027-01-04' });
    expect(de(normal)).toBeNull();
    expect(lista.filter((x) => x.tarea360 && !x.tarea360.folio).map((x) => x.id)).toEqual([sinFolio]);
  });
});
