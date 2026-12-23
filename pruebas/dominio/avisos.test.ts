import { describe, expect, it } from 'vitest';
import {
  agruparParaPC, hechosExigibles, proximaEspera, type FichaVigilada,
} from '../../src/dominio/avisos';
import { localAUTC } from '../../src/dominio/fechas';

const MTY = 'America/Monterrey';
const ficha = (cambios: Partial<FichaVigilada> = {}): FichaVigilada => ({
  id: 'f1', abierta: true, limite: null, revisiones: [], promesas: [], ...cambios,
});

// Estas pruebas comprueban la REGLA en el dominio. La prueba completa de cada T
// (programador, base de datos y aviso real) se cierra en la historia H01.8.
describe('avisos (dominio)', () => {
  it('T15 una ficha cerrada no genera hechos; la abierta si', () => {
    const lunes10 = localAUTC('2027-01-04T10:00', MTY);
    const miercoles = localAUTC('2027-01-06T10:00', MTY);
    const revisiones = [{ id: 'r1', venceEn: lunes10 }];
    expect(hechosExigibles(ficha({ abierta: false, revisiones }), miercoles, MTY)).toEqual([]);
    expect(hechosExigibles(ficha({ revisiones }), miercoles, MTY)).toHaveLength(1);
  });

  it('T30 revision del lunes 10:00 vista el miercoles: un hecho con la hora original y clave estable', () => {
    const lunes10 = localAUTC('2027-01-04T10:00', MTY);
    const f = ficha({ revisiones: [{ id: 'r1', venceEn: lunes10 }] });
    const miercoles = localAUTC('2027-01-06T09:00', MTY);
    const unMinutoDespues = localAUTC('2027-01-06T09:01', MTY);
    const primero = hechosExigibles(f, miercoles, MTY);
    const segundo = hechosExigibles(f, unMinutoDespues, MTY);
    expect(primero).toEqual([
      { fichaId: 'f1', motivo: 'revision_exigible', clave: 'rev:r1', programadoEn: lunes10 },
    ]);
    // La clave no cambia con el tiempo: la base (clave unica) impedira un segundo aviso.
    expect(segundo.map((h) => h.clave)).toEqual(['rev:r1']);
  });

  it('una revision es exigible desde su hora exacta; una promesa se incumple un segundo despues', () => {
    const f = ficha({
      revisiones: [{ id: 'r1', venceEn: '2027-01-07T23:00:00Z' }],
      promesas: [{ id: 'p1', venceEn: '2027-01-07T23:00:00Z' }],
    });
    expect(hechosExigibles(f, '2027-01-07T22:59:59Z', MTY)).toEqual([]);
    expect(hechosExigibles(f, '2027-01-07T23:00:00Z', MTY).map((h) => h.clave)).toEqual(['rev:r1']);
    expect(hechosExigibles(f, '2027-01-07T23:00:01Z', MTY).map((h) => h.clave))
      .toEqual(['rev:r1', 'pro:p1']);
  });

  it('el limite vencido usa una clave con el limite vigente', () => {
    const f = ficha({ limite: { tipo: 'instante', valor: '2027-01-08T19:00:00Z' } });
    expect(hechosExigibles(f, '2027-01-08T19:00:00Z', MTY)).toEqual([]);
    expect(hechosExigibles(f, '2027-01-08T19:00:01Z', MTY)).toEqual([{
      fichaId: 'f1', motivo: 'limite_vencido',
      clave: 'lim:f1:2027-01-08T19:00:00Z', programadoEn: '2027-01-08T19:00:00Z',
    }]);
  });

  it('T42 cinco fichas que vencen a la vez forman un solo aviso resumen; tres no', () => {
    const hechos = (n: number) => Array.from({ length: n }, (_, i) => ({
      fichaId: `f${i}`, motivo: 'revision_exigible' as const, clave: `rev:r${i}`,
      programadoEn: '2027-01-07T23:00:00Z',
    }));
    expect(agruparParaPC(hechos(5))).toEqual({ fichas: ['f0', 'f1', 'f2', 'f3', 'f4'], resumen: true });
    expect(agruparParaPC(hechos(3)).resumen).toBe(false);
  });

  it('una ficha con varios motivos cuenta como una sola', () => {
    const f = ficha({
      revisiones: [{ id: 'r1', venceEn: '2027-01-07T23:00:00Z' }],
      promesas: [{ id: 'p1', venceEn: '2027-01-07T23:00:00Z' }],
    });
    const hechos = hechosExigibles(f, '2027-01-07T23:01:00Z', MTY);
    expect(hechos).toHaveLength(2);
    expect(agruparParaPC(hechos)).toEqual({ fichas: ['f1'], resumen: false });
  });

  it('el programador nunca duerme mas de 60 segundos ni menos de 1', () => {
    expect(proximaEspera(0, null)).toBe(60_000);
    expect(proximaEspera(0, 5_000)).toBe(5_000);
    expect(proximaEspera(0, 600_000)).toBe(60_000);
    expect(proximaEspera(10_000, 9_000)).toBe(1_000);
  });
});
