import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Bandeja, CentroDeAvisos, Hoy, ResultadoCapturar } from '../../src/compartido/tipos';
import { crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const hoy = () => b.datos.consultas.hoy(undefined) as Hoy;
/** Ficha en Lista con plan para ese dia. Devuelve su id. */
function planeada(texto: string, dia: string): string {
  const c = ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' });
  ord('moverEstado', { fichaId: c.fichaId, version: 1, destino: 'lista', datos: { siguienteAccion: 'Hacerlo', planFecha: dia } });
  return c.fichaId;
}

describe('H01.9 Hoy', () => {
  it('vacio: nada urgente y dice cual es la siguiente revision', () => {
    expect(hoy()).toMatchObject({ hoy: '2027-01-04', intervenir: [], planeadas: [], anteriores: [], bandeja: 0, avisos: 0, siguienteRevision: null });
    const c = ord<ResultadoCapturar>('capturar', { texto: 'Con recordatorio', origen: 'manual', recordar: { dia: '2027-01-04', hora: '16:00' } });
    expect(hoy().siguienteRevision).toEqual({ fichaId: c.fichaId, numero: 1, venceEn: '2027-01-04T22:00:00Z' });
  });

  it('separa lo planeado para hoy, lo de dias anteriores y lo futuro; lo cerrado no aparece', () => {
    const deHoy = planeada('Para hoy', '2027-01-04');
    const futura = planeada('Para mañana', '2027-01-05');
    const cerrada = planeada('Hecha', '2027-01-04');
    ord('completar', { fichaId: cerrada, version: 2 });
    let v = hoy();
    expect(v.planeadas.map((f) => f.id)).toEqual([deHoy]);
    expect(v.anteriores).toEqual([]);
    b.reloj.poner('2027-01-06T08:00');
    v = hoy();
    expect(v.planeadas).toEqual([]);
    expect(v.anteriores.map((f) => f.id)).toEqual([deHoy, futura]);            // lo mas antiguo primero
  });

  it('Interven ahora: una fila por ficha con todos sus motivos, en el orden del apartado 11.1', () => {
    const soloRevision = ord<ResultadoCapturar>('capturar', { texto: 'Solo revisión', origen: 'manual', recordar: { dia: '2027-01-04', hora: '09:00' } }).fichaId;
    const limiteLejano = planeada('Límite vencido después', '2027-01-04');
    ord('fijarLimite', { fichaId: limiteLejano, version: 2, limite: { tipo: 'instante', dia: '2027-01-04', hora: '09:30' } });
    const dosMotivos = planeada('Límite vencido antes y revisión', '2027-01-04');
    ord('fijarLimite', { fichaId: dosMotivos, version: 2, limite: { tipo: 'instante', dia: '2027-01-04', hora: '09:10' } });
    ord('programarRevision', { fichaId: dosMotivos, motivo: 'manual', cuando: { dia: '2027-01-04', hora: '09:20' } });
    const tranquila = planeada('Sin urgencia', '2027-01-04');

    b.reloj.poner('2027-01-04T10:00');
    const v = hoy();
    expect(v.intervenir.map((x) => x.ficha.id)).toEqual([dosMotivos, limiteLejano, soloRevision]);
    expect(v.intervenir[0]!.motivos).toEqual([
      { motivo: 'limite_vencido', desde: '2027-01-04T15:10:00Z' }, { motivo: 'revision_exigible', desde: '2027-01-04T15:20:00Z' }]);
    expect(v.intervenir[0]!.limite).toMatchObject({ vencido: true });
    // Ninguna ficha se repite: lo urgente no vuelve a salir en lo planeado.
    expect(v.planeadas.map((f) => f.id)).toEqual([tranquila]);
  });

  it('una ficha en Bandeja con recordatorio vencido tambien pide intervenir', () => {
    const c = ord<ResultadoCapturar>('capturar', { texto: 'En bandeja', origen: 'manual', recordar: { dia: '2027-01-04', hora: '09:00' } });
    b.reloj.poner('2027-01-04T09:00');
    expect(hoy().intervenir.map((x) => x.ficha.id)).toEqual([c.fichaId]);
  });

  it('los contadores coinciden con las listas que abren', () => {
    ord('capturar', { texto: 'Uno', origen: 'manual' });
    ord('capturar', { texto: 'Dos', origen: 'manual', recordar: { dia: '2027-01-04', hora: '09:00' } });
    planeada('Tres', '2027-01-04');
    b.reloj.poner('2027-01-04T09:00');
    ord('revisarReloj', {});
    const v = hoy();
    expect(v.bandeja).toBe((b.datos.consultas.bandeja(undefined) as Bandeja).fichas.length);
    expect(v.avisos).toBe((b.datos.consultas.avisos(undefined) as CentroDeAvisos).avisos.length);
    expect([v.bandeja, v.avisos, v.intervenir.length, v.planeadas.length]).toEqual([2, 1, 1, 1]);
  });
});
