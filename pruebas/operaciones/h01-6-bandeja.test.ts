import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Bandeja, DetalleFicha, ResultadoCapturar, ResultadoCierre, ResultadoFicha } from '../../src/compartido/tipos';
import { ErrorOperacion } from '../../src/principal/datos/ejecutar';
import { codigoDe, contar, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const capturar = (texto: string) => b.datos.ordenar('capturar', uuid(), { texto, origen: 'manual' }) as ResultadoCapturar;
const ficha = (id: string) => (b.datos.consultas.ficha({ fichaId: id }) as DetalleFicha);
const bandeja = () => b.datos.consultas.bandeja(undefined) as Bandeja;
const tipos = (id: string) => ficha(id).historial.map((e) => e.tipo);

describe('H01.6 Bandeja', () => {
  it('lista solo lo que falta clasificar, lo mas antiguo primero, y marca lo de mas de dos dias', () => {
    const a = capturar('Primera');                        // lunes 4 ene 08:00
    b.reloj.poner('2027-01-05T09:00');
    const c = capturar('Segunda');
    b.reloj.poner('2027-01-06T07:59');
    capturar('Tercera');
    let v = bandeja();
    expect(v.fichas.map((f) => f.numero)).toEqual([1, 2, 3]);
    expect(v.fichas.map((f) => f.antigua)).toEqual([false, false, false]);
    expect(v).toMatchObject({ hoy: '2027-01-06', zona: 'America/Monterrey' });

    b.reloj.poner('2027-01-06T08:00');                    // la primera cumple dos dias exactos
    v = bandeja();
    expect(v.fichas.map((f) => f.antigua)).toEqual([true, false, false]);

    b.datos.ordenar('completar', uuid(), { fichaId: a.fichaId, version: 1 });
    b.datos.ordenar('cancelar', uuid(), { fichaId: c.fichaId, version: 1, motivo: 'Ya no aplica' });
    expect(bandeja().fichas.map((f) => f.numero)).toEqual([3]);
  });

  it('T25 una ficha simple se completa desde la Bandeja en una sola accion', () => {
    const c = capturar('Confirmar horario del taller');
    const r = b.datos.ordenar('completar', uuid(), { fichaId: c.fichaId, version: 1 }) as ResultadoCierre;
    // liberadas (H02.7): las fichas que dependían de esta; aquí ninguna.
    expect(r).toEqual({ fichaId: c.fichaId, version: 2, puntual: null, liberadas: [] });
    const d = ficha(c.fichaId);
    expect(d.ficha).toMatchObject({ estado: 'completada', cerradaEn: '2027-01-04T14:00:00Z', version: 2 });
    expect(tipos(c.fichaId)).toEqual(['completada', 'capturada']);
    expect(contar(b.db, 'SELECT COUNT(*) n FROM operacion WHERE nombre = ?', 'completar')).toBe(1);
  });

  it('T25 si la ficha exige validacion responde DEBE_VALIDARSE y no cambia nada', () => {
    const c = capturar('Revisar contrato');
    const e = b.datos.ordenar('editarFicha', uuid(), { fichaId: c.fichaId, version: 1, campos: { requiereValidacion: true } }) as ResultadoFicha;
    expect(codigoDe(() => b.datos.ordenar('completar', uuid(), { fichaId: c.fichaId, version: e.version }))).toBe('DEBE_VALIDARSE');
    expect(ficha(c.fichaId).ficha).toMatchObject({ estado: 'bandeja', version: 2, cerradaEn: null });
    expect(contar(b.db, 'SELECT COUNT(*) n FROM operacion WHERE nombre = ?', 'completar')).toBe(0);
  });

  it('"Lo hago yo" exige siguiente accion y fecha, y las guarda junto con el estado', () => {
    const c = capturar('Pedir carta a Carlos');
    const mover = (datos: object) => () => b.datos.ordenar('moverEstado', uuid(), { fichaId: c.fichaId, version: 1, destino: 'lista', datos });
    expect(codigoDe(mover({}))).toBe('FALTA_SIGUIENTE_ACCION');
    expect(codigoDe(mover({ siguienteAccion: 'Llamar a Carlos' }))).toBe('FALTA_FECHA');
    expect(codigoDe(mover({ planFecha: '2027-01-05' }))).toBe('FALTA_SIGUIENTE_ACCION');
    try { mover({})(); } catch (e) {
      expect((e as ErrorOperacion).detalle).toEqual({ faltantes: ['FALTA_SIGUIENTE_ACCION', 'FALTA_FECHA'] });
    }
    expect(codigoDe(mover({ siguienteAccion: 'Llamar', planFecha: '2027-02-30' }))).toBe('FECHA_INVALIDA');

    const r = mover({ siguienteAccion: 'Llamar a Carlos', planFecha: '2027-01-05' })() as ResultadoFicha;
    expect(r.version).toBe(2);
    const d = ficha(c.fichaId);
    expect(d.ficha).toMatchObject({ estado: 'lista', siguienteAccion: 'Llamar a Carlos', planFecha: '2027-01-05' });
    expect(d.historial[0]).toMatchObject({
      tipo: 'estado',
      antes: { estado: 'bandeja', siguiente_accion: null, plan_fecha: null },
      despues: { estado: 'lista', siguiente_accion: 'Llamar a Carlos', plan_fecha: '2027-01-05' },
    });
  });

  it('"No procede" exige motivo y lo deja en el historial', () => {
    const c = capturar('Duplicado de otra cosa');
    const cancelar = (motivo?: string | null) => () => b.datos.ordenar('cancelar', uuid(), { fichaId: c.fichaId, version: 1, motivo });
    expect(codigoDe(cancelar())).toBe('FALTA_MOTIVO');
    expect(codigoDe(cancelar('   '))).toBe('FALTA_MOTIVO');
    cancelar('Era un duplicado')();
    const d = ficha(c.fichaId);
    expect(d.ficha).toMatchObject({ estado: 'cancelada', motivoCierre: 'Era un duplicado', cerradaEn: '2027-01-04T14:00:00Z' });
    expect(d.historial[0]).toMatchObject({ tipo: 'cancelada', motivo: 'Era un duplicado' });
  });

  it('la matriz 6.2 se respeta: de Bandeja no se pasa a En curso ni a Por validar', () => {
    const c = capturar('Algo');
    const a = (destino: string) => codigoDe(() => b.datos.ordenar('moverEstado', uuid(), { fichaId: c.fichaId, version: 1, destino: destino as never, datos: {} }));
    expect(a('en_curso')).toBe('TRANSICION_NO_PERMITIDA');
    expect(a('por_validar')).toBe('TRANSICION_NO_PERMITIDA');
    expect(a('completada')).toBe('ENTRADA_INVALIDA');       // completar tiene su propia operacion
  });

  it('una ficha cerrada no se mueve, no se completa y no se cancela otra vez', () => {
    const c = capturar('Algo');
    b.datos.ordenar('completar', uuid(), { fichaId: c.fichaId, version: 1 });
    expect(codigoDe(() => b.datos.ordenar('moverEstado', uuid(), { fichaId: c.fichaId, version: 2, destino: 'lista', datos: { siguienteAccion: 'x', planFecha: '2027-01-05' } }))).toBe('TRANSICION_NO_PERMITIDA');
    expect(codigoDe(() => b.datos.ordenar('completar', uuid(), { fichaId: c.fichaId, version: 2 }))).toBe('TRANSICION_NO_PERMITIDA');
    expect(codigoDe(() => b.datos.ordenar('cancelar', uuid(), { fichaId: c.fichaId, version: 2, motivo: 'x' }))).toBe('TRANSICION_NO_PERMITIDA');
    expect(ficha(c.fichaId).ficha.version).toBe(2);
  });

  it('T01 completar dos veces con el mismo identificador cierra una sola vez', () => {
    const c = capturar('Algo');
    const id = uuid();
    const r1 = b.datos.ordenar('completar', id, { fichaId: c.fichaId, version: 1 });
    const r2 = b.datos.ordenar('completar', id, { fichaId: c.fichaId, version: 1 });
    expect(r2).toEqual(r1);
    expect(tipos(c.fichaId).filter((t) => t === 'completada')).toHaveLength(1);
  });
});
