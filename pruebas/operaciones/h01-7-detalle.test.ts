import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DetalleFicha, ListaDeFichas, ResultadoCapturar, ResultadoCierre, ResultadoFicha } from '../../src/compartido/tipos';
import { codigoDe, contar, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const capturar = (texto = 'Pedir carta a Carlos') => ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' });
const ficha = (id: string) => b.datos.consultas.ficha({ fichaId: id }) as DetalleFicha;
const version = (id: string) => ficha(id).ficha.version;
/** Deja la ficha en Lista, como despues de clasificarla. */
function enLista(): string {
  const c = capturar();
  ord('moverEstado', { fichaId: c.fichaId, version: 1, destino: 'lista', datos: { siguienteAccion: 'Llamar', planFecha: '2027-01-05' } });
  return c.fichaId;
}

describe('H01.7 limite', () => {
  it('la primera vez llena original y vigente; despues solo el vigente y exige motivo', () => {
    const id = enLista();
    ord('fijarLimite', { fichaId: id, version: 2, limite: { tipo: 'instante', dia: '2027-01-08', hora: '13:00' } });
    expect(ficha(id).ficha).toMatchObject({ limiteTipo: 'instante', limiteOriginal: '2027-01-08T19:00:00Z', limiteVigente: '2027-01-08T19:00:00Z' });
    expect(ficha(id).limite).toEqual({ venceEn: '2027-01-08T19:00:00Z', vencido: false, cambiado: false });

    const cambio = (motivo?: string) => () => ord('fijarLimite', { fichaId: id, version: 3, limite: { tipo: 'dia', dia: '2027-01-11' }, motivo });
    expect(codigoDe(cambio())).toBe('FALTA_MOTIVO');
    expect(codigoDe(cambio('  '))).toBe('FALTA_MOTIVO');
    cambio('Finanzas pidió más tiempo')();
    const d = ficha(id);
    expect(d.ficha).toMatchObject({ limiteTipo: 'dia', limiteOriginal: '2027-01-08T19:00:00Z', limiteVigente: '2027-01-11', version: 4 });
    expect(d.limite).toEqual({ venceEn: '2027-01-12T06:00:00Z', vencido: false, cambiado: true });
    expect(d.historial[0]).toMatchObject({
      tipo: 'limite', motivo: 'Finanzas pidió más tiempo',
      antes: { limite_tipo: 'instante', limite_vigente: '2027-01-08T19:00:00Z' },
      despues: { limite_tipo: 'dia', limite_vigente: '2027-01-11' },
    });
  });

  it('rechaza un dia o una hora que no existen', () => {
    const id = enLista();
    expect(codigoDe(() => ord('fijarLimite', { fichaId: id, version: 2, limite: { tipo: 'dia', dia: '2027-02-30' } }))).toBe('FECHA_INVALIDA');
    expect(codigoDe(() => ord('fijarLimite', { fichaId: id, version: 2, limite: { tipo: 'instante', dia: '2027-01-08', hora: '25:00' } }))).toBe('ENTRADA_INVALIDA');
    expect(version(id)).toBe(2);
  });

  it('cambiar el limite invalida el aviso del limite anterior', () => {
    const id = enLista();
    ord('fijarLimite', { fichaId: id, version: 2, limite: { tipo: 'dia', dia: '2027-01-08' } });
    b.db.prepare(`INSERT INTO aviso (id, ficha_id, motivo, clave, programado_en, mostrar_desde)
      VALUES ('a1', ?, 'limite_vencido', 'lim:x', '2027-01-09T06:00:00Z', '2027-01-09T06:00:00Z')`).run(id);
    ord('fijarLimite', { fichaId: id, version: 3, limite: { tipo: 'dia', dia: '2027-01-15' }, motivo: 'Se movió' });
    expect(b.db.prepare("SELECT estado, resuelto_en FROM aviso WHERE id = 'a1'").get()).toEqual({ estado: 'invalidado', resuelto_en: '2027-01-04T14:00:00Z' });
  });

  it('T10 limite 8 ene 2027 13:00:00: cerrar a las 13:00:00 es puntual', () => {
    const id = enLista();
    ord('fijarLimite', { fichaId: id, version: 2, limite: { tipo: 'instante', dia: '2027-01-08', hora: '13:00' } });
    b.reloj.poner('2027-01-08T13:00:00');
    expect(ord<ResultadoCierre>('completar', { fichaId: id, version: 3 }).puntual).toBe(true);
    expect(ficha(id).historial[0]).toMatchObject({ tipo: 'completada', motivo: 'puntual' });
  });

  it('T10 limite 8 ene 2027 13:00:00: cerrar a las 13:00:01 es tarde', () => {
    const id = enLista();
    ord('fijarLimite', { fichaId: id, version: 2, limite: { tipo: 'instante', dia: '2027-01-08', hora: '13:00' } });
    b.reloj.poner('2027-01-08T13:00:01');
    expect(ord<ResultadoCierre>('completar', { fichaId: id, version: 3 }).puntual).toBe(false);
    expect(ficha(id).historial[0]).toMatchObject({ tipo: 'completada', motivo: 'tarde' });
  });

  it('T11 limite de dia completo 8 ene: vigente a las 23:59 y vencido a las 00:00 del 9', () => {
    const id = enLista();
    ord('fijarLimite', { fichaId: id, version: 2, limite: { tipo: 'dia', dia: '2027-01-08' } });
    b.reloj.poner('2027-01-08T23:59:59');
    expect(ficha(id).limite).toMatchObject({ vencido: false, venceEn: '2027-01-09T06:00:00Z' });
    b.reloj.poner('2027-01-09T00:00:00');
    expect(ficha(id).limite).toMatchObject({ vencido: true });
    // Y el cierre: todo el dia 8 es puntual; el 9 ya es tarde.
    b.reloj.poner('2027-01-08T23:59:59');
    expect(ord<ResultadoCierre>('completar', { fichaId: id, version: 3 }).puntual).toBe(true);
  });
});

describe('H01.7 evidencia y cierre', () => {
  it('T08 una ficha que exige evidencia no se completa sin ella: FALTA_EVIDENCIA', () => {
    const id = enLista();
    ord('editarFicha', { fichaId: id, version: 2, campos: { requiereEvidencia: true } });
    expect(codigoDe(() => ord('completar', { fichaId: id, version: 3 }))).toBe('FALTA_EVIDENCIA');
    expect(ficha(id).ficha.estado).toBe('lista');

    // Con el boton "Agregar evidencia" y despues completar.
    ord('agregarEvidencia', { fichaId: id, tipo: 'nota', contenido: 'Carta recibida por correo el 5 de enero' });
    expect(version(id)).toBe(3);                               // la evidencia no cambia la version
    ord('completar', { fichaId: id, version: 3 });
    const d = ficha(id);
    expect(d.ficha.estado).toBe('completada');
    expect(d.evidencias).toMatchObject([{ tipo: 'nota', contenido: 'Carta recibida por correo el 5 de enero' }]);
    expect(d.historial.map((e) => e.tipo).slice(0, 2)).toEqual(['completada', 'evidencia']);
  });

  it('la evidencia vacia se rechaza', () => {
    const id = enLista();
    expect(codigoDe(() => ord('agregarEvidencia', { fichaId: id, tipo: 'nota', contenido: '   ' }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => ord('agregarEvidencia', { fichaId: uuid(), tipo: 'nota', contenido: 'x' }))).toBe('NO_ENCONTRADA');
  });

  it('"Adjuntar y confirmar" registra evidencia, pasa por Por validar y completa: tres eventos, una operacion', () => {
    const id = enLista();
    ord('editarFicha', { fichaId: id, version: 2, campos: { requiereValidacion: true, requiereEvidencia: true } });
    expect(codigoDe(() => ord('completar', { fichaId: id, version: 3 }))).toBe('DEBE_VALIDARSE');
    const r = ord<ResultadoCierre>('completar', { fichaId: id, version: 3, resultado: 'Quedó firmada', evidencia: { tipo: 'referencia', contenido: 'Folio interno 123' } });
    expect(r.version).toBe(5);
    const d = ficha(id);
    expect(d.ficha).toMatchObject({ estado: 'completada', resultadoReal: 'Quedó firmada' });
    expect(d.historial.slice(0, 3).map((e) => e.tipo)).toEqual(['completada', 'estado', 'evidencia']);
    expect(d.historial[1]).toMatchObject({ antes: { estado: 'lista' }, despues: { estado: 'por_validar' } });
    expect(contar(b.db, "SELECT COUNT(*) n FROM operacion WHERE nombre = 'completar'")).toBe(1);
  });

  it('pasar a Por validar exige evidencia propia (FALTA_ENTREGA)', () => {
    const id = enLista();
    const mover = () => ord('moverEstado', { fichaId: id, version: 2, destino: 'por_validar', datos: {} });
    expect(codigoDe(mover)).toBe('FALTA_ENTREGA');
    ord('agregarEvidencia', { fichaId: id, tipo: 'nota', contenido: 'Listo' });
    mover();
    expect(ficha(id).ficha.estado).toBe('por_validar');
  });

  it('R08 cerrar invalida las revisiones y los avisos activos de la ficha', () => {
    const id = enLista();
    b.db.prepare(`INSERT INTO revision (id, ficha_id, motivo, vence_en, creada_en) VALUES ('r1', ?, 'manual', '2027-01-06T16:00:00Z', '2027-01-04T14:00:00Z')`).run(id);
    b.db.prepare(`INSERT INTO aviso (id, ficha_id, motivo, clave, programado_en, mostrar_desde, estado)
      VALUES ('a1', ?, 'revision_exigible', 'rev:r1', '2027-01-06T16:00:00Z', '2027-01-06T16:00:00Z', 'mostrado')`).run(id);
    ord('cancelar', { fichaId: id, version: 2, motivo: 'Ya no hace falta' });
    expect(b.db.prepare("SELECT estado FROM revision WHERE id = 'r1'").get()).toEqual({ estado: 'invalidada' });
    expect(b.db.prepare("SELECT estado FROM aviso WHERE id = 'a1'").get()).toEqual({ estado: 'invalidado' });
  });
});

describe('H01.7 reabrir y archivar', () => {
  it('T09 reabrir pide motivo, accion y fecha, y el cierre anterior sigue en el historial', () => {
    const id = enLista();
    b.reloj.poner('2027-01-05T10:00');
    ord('completar', { fichaId: id, version: 2, resultado: 'Carta recibida' });

    const reabrir = (e: object) => () => ord<ResultadoFicha>('reabrir', { fichaId: id, version: 3, ...e });
    expect(codigoDe(reabrir({}))).toBe('FALTA_SIGUIENTE_ACCION');
    try { reabrir({})(); } catch (e) {
      expect((e as { detalle: unknown }).detalle).toEqual({ faltantes: ['FALTA_SIGUIENTE_ACCION', 'FALTA_FECHA', 'FALTA_MOTIVO'] });
    }
    expect(codigoDe(reabrir({ siguienteAccion: 'Pedir corrección', planFecha: '2027-01-07' }))).toBe('FALTA_MOTIVO');
    expect(codigoDe(reabrir({ motivo: 'Faltó el flete', planFecha: '2027-01-07' }))).toBe('FALTA_SIGUIENTE_ACCION');
    expect(codigoDe(reabrir({ motivo: 'Faltó el flete', siguienteAccion: 'Pedir corrección' }))).toBe('FALTA_FECHA');
    expect(ficha(id).ficha.estado).toBe('completada');

    b.reloj.poner('2027-01-06T09:00');
    reabrir({ motivo: 'Faltó el flete', siguienteAccion: 'Pedir corrección', planFecha: '2027-01-07' })();
    const d = ficha(id);
    expect(d.ficha).toMatchObject({
      estado: 'lista', siguienteAccion: 'Pedir corrección', planFecha: '2027-01-07',
      cerradaEn: null, resultadoReal: null, motivoCierre: null, version: 4,
    });
    expect(d.historial[0]).toMatchObject({
      tipo: 'reabierta', motivo: 'Faltó el flete',
      antes: { estado: 'completada', cerrada_en: '2027-01-05T16:00:00Z', resultado_real: 'Carta recibida' },
    });
    // El cierre anterior no se borro ni se edito.
    expect(d.historial[1]).toMatchObject({ tipo: 'completada', ocurridoEn: '2027-01-05T16:00:00Z', despues: { resultado_real: 'Carta recibida' } });
  });

  it('T09 una ficha cancelada tambien se reabre, y una abierta no', () => {
    const id = enLista();
    const datos = { motivo: 'Sí procede', siguienteAccion: 'Retomar', planFecha: '2027-01-07' };
    expect(codigoDe(() => ord('reabrir', { fichaId: id, version: 2, ...datos }))).toBe('TRANSICION_NO_PERMITIDA');
    ord('cancelar', { fichaId: id, version: 2, motivo: 'No procede' });
    ord('reabrir', { fichaId: id, version: 3, ...datos });
    expect(ficha(id).ficha).toMatchObject({ estado: 'lista', motivoCierre: null });
  });

  it('archivar solo acepta fichas cerradas; reabrir la saca del archivo', () => {
    const id = enLista();
    expect(codigoDe(() => ord('archivar', { fichaId: id, version: 2 }))).toBe('TRANSICION_NO_PERMITIDA');
    ord('completar', { fichaId: id, version: 2 });
    ord('archivar', { fichaId: id, version: 3 });
    expect(ficha(id).ficha.archivadaEn).toBe('2027-01-04T14:00:00Z');
    expect(codigoDe(() => ord('archivar', { fichaId: id, version: 4 }))).toBe('TRANSICION_NO_PERMITIDA');
    ord('reabrir', { fichaId: id, version: 4, motivo: 'Regresó', siguienteAccion: 'Ver', planFecha: '2027-01-07' });
    expect(ficha(id).ficha).toMatchObject({ archivadaEn: null, estado: 'lista' });
  });

  it('las listas separan lo abierto de lo cerrado', () => {
    const a = enLista();
    const c = enLista();
    capturar('Sigue en bandeja');
    ord('completar', { fichaId: c, version: 2 });
    const lista = (grupo: string) => (b.datos.consultas.fichas({ grupo } as never) as ListaDeFichas).fichas.map((f) => f.id);
    expect(lista('abiertas')).toEqual([a]);
    expect(lista('cerradas')).toEqual([c]);
  });
});

describe('H01.7 historial', () => {
  it('cada cambio queda con hora, valor anterior y valor nuevo', () => {
    const id = enLista();
    b.reloj.poner('2027-01-05T09:30');
    ord('editarFicha', { fichaId: id, version: 2, campos: { titulo: 'Condiciones de crédito', duracionMin: 45 } });
    b.reloj.poner('2027-01-05T09:45');
    ord('editarFicha', { fichaId: id, version: 3, campos: { titulo: 'Carta de crédito' } });
    const h = ficha(id).historial;
    expect(h[0]).toMatchObject({ tipo: 'editada', ocurridoEn: '2027-01-05T15:45:00Z', antes: { titulo: 'Condiciones de crédito' }, despues: { titulo: 'Carta de crédito' } });
    expect(h[1]).toMatchObject({ tipo: 'editada', ocurridoEn: '2027-01-05T15:30:00Z', antes: { titulo: null, duracion_min: null }, despues: { titulo: 'Condiciones de crédito', duracion_min: 45 } });
    expect(h.map((e) => e.tipo)).toEqual(['editada', 'editada', 'estado', 'capturada']);
  });
});
