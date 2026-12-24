import { describe, expect, it } from 'vitest';
import { alMinuto, localAUTC, minutosEntre } from '../../src/dominio/fechas';
import { diferenciaDeTiempo, minutosDeTramo, minutosEncimados, relojOlvidado, resumenDeTramos, type TramoReal } from '../../src/dominio/tiempo';

// H05.3 · Los casos de docs/CASOS-F05.md (8A, 8B y 8C), resueltos a mano antes de programar.
const ZONA = 'America/Monterrey';
const en = (local: string): string => localAUTC(local, ZONA);
const tramo = (id: string, dia: string, de: string, a: string | null, categoria: TramoReal['categoria'], fichaId: string | null = null): TramoReal =>
  ({ id, inicio: en(`${dia}T${de}`), fin: a === null ? null : en(`${dia}T${a}`), categoria, fichaId });

describe('H05.3 registro de tiempo', () => {
  it('T125 caso 8A: dos traslapes no se suman dos veces (225 de suma simple, 180 reales, 45 encimados)', () => {
    const d = '2027-03-15';
    const r = resumenDeTramos([
      tramo('T1', d, '09:00', '10:30', 'trabajo', 'P-001'), tramo('T2', d, '10:00', '11:00', 'reunion'),
      tramo('T3', d, '13:00', '13:45', 'trabajo', 'P-001'), tramo('T4', d, '13:30', '14:00', 'imprevisto', 'P-002'),
    ], en(`${d}T18:00`));
    expect(r.brutoMin).toBe(225);
    expect(r.realMin).toBe(180);
    expect(r.traslapeMin).toBe(45);
    expect(r.porCategoria).toEqual({ trabajo: 135, reunion: 60, imprevisto: 30, otro: 0 });
    expect([...r.porFicha]).toEqual([['P-001', 135], ['P-002', 30]]);
    expect([...r.encimados].sort()).toEqual(['T1', 'T2', 'T3', 'T4']);
    // Planeado contra real del caso.
    expect(diferenciaDeTiempo(150, r.realMin)).toBe(30);
    expect(diferenciaDeTiempo(120, r.porFicha.get('P-001')!)).toBe(15);
    expect(diferenciaDeTiempo(30, r.porCategoria.reunion)).toBe(30);
    expect(diferenciaDeTiempo(null, r.porFicha.get('P-002')!)).toBeNull();          // sin plan no hay diferencia
  });

  it('T125 caso 8B: el reloj corriendo cuenta hasta el momento de mirar; lo anulado no entra', () => {
    const d = '2027-03-16';
    // T6 está anulado: no se le pasa al resumen.
    const vivos = [tramo('T5', d, '09:00', '09:50', 'trabajo', 'P-003'), tramo('T7', d, '11:00', null, 'trabajo', 'P-003')];
    const r = resumenDeTramos(vivos, en(`${d}T11:20`));
    expect(r.realMin).toBe(70);
    expect(r.traslapeMin).toBe(0);
    expect(r.encimados.size).toBe(0);
    expect(r.porFicha.get('P-003')).toBe(70);
    expect(diferenciaDeTiempo(60, 70)).toBe(10);                                       // 10 min más de lo estimado
    expect(resumenDeTramos(vivos, en(`${d}T11:30`)).realMin).toBe(80);                 // diez minutos después
    expect(minutosDeTramo(vivos[1]!, en(`${d}T11:20`))).toBe(20);
  });

  it('T125 caso 8C: sin tramos es «sin registro» (null), nunca 0; sin real no hay diferencia', () => {
    const r = resumenDeTramos([], en('2027-03-17T12:00'));
    expect(r.realMin).toBeNull();
    expect(r.brutoMin).toBe(0);
    expect(r.porCategoria).toEqual({ trabajo: 0, reunion: 0, imprevisto: 0, otro: 0 });
    expect(diferenciaDeTiempo(120, null)).toBeNull();                                  // plan de 120 sin registro: no «120 menos»
    expect(diferenciaDeTiempo(null, null)).toBeNull();
  });

  it('T126 bordes: tramos pegados no se enciman, uno dentro de otro cuenta una vez, el reloj se guarda al minuto y se sabe cuándo quedó olvidado', () => {
    const d = '2027-03-15', ahora = en(`${d}T20:00`);
    // Pegados: 09:00–10:00 y 10:00–11:00 son 120, sin traslape.
    const pegados = resumenDeTramos([tramo('a', d, '09:00', '10:00', 'trabajo'), tramo('b', d, '10:00', '11:00', 'trabajo')], ahora);
    expect([pegados.realMin, pegados.traslapeMin, pegados.encimados.size]).toEqual([120, 0, 0]);
    // Uno dentro de otro, de la misma ficha: 09:00–12:00 con 10:00–10:30 dentro son 180 reales, 30 encimados, y la ficha suma 180.
    const dentro = resumenDeTramos([tramo('a', d, '09:00', '12:00', 'trabajo', 'F'), tramo('b', d, '10:00', '10:30', 'trabajo', 'F')], ahora);
    expect([dentro.realMin, dentro.brutoMin, dentro.traslapeMin, dentro.porFicha.get('F')]).toEqual([180, 210, 30, 180]);
    // Tres que se enciman en cadena: 09:00–10:00, 09:30–10:30, 10:15–11:00 → 120 reales de 165.
    const cadena = resumenDeTramos([tramo('a', d, '09:00', '10:00', 'trabajo'), tramo('b', d, '09:30', '10:30', 'reunion'), tramo('c', d, '10:15', '11:00', 'otro')], ahora);
    expect([cadena.realMin, cadena.brutoMin, cadena.traslapeMin]).toEqual([120, 165, 45]);
    expect(cadena.porCategoria).toEqual({ trabajo: 60, reunion: 60, imprevisto: 0, otro: 45 });
    // Cuánto se encima un tramo nuevo con los que ya hay (lo que se avisa al guardar).
    expect(minutosEncimados(tramo('n', d, '09:45', '10:20', 'trabajo'), [tramo('a', d, '09:00', '10:00', 'trabajo'), tramo('b', d, '09:30', '10:30', 'reunion')], ahora)).toBe(35);
    expect(minutosEncimados(tramo('n', d, '12:00', '12:30', 'trabajo'), [tramo('a', d, '09:00', '10:00', 'trabajo')], ahora)).toBe(0);
    // Al minuto: los segundos se descartan.
    expect(alMinuto('2027-03-15T15:00:42Z')).toBe('2027-03-15T15:00:00Z');
    expect(minutosEntre('2027-03-15T15:00:00Z', '2027-03-15T15:59:59Z')).toBe(59);
    // Un reloj que empezó en este mismo minuto lleva 0; uno de más de 16 horas quedó olvidado.
    const corriendo = tramo('r', d, '09:00', null, 'trabajo');
    expect(minutosDeTramo(corriendo, en(`${d}T09:00`))).toBe(0);
    expect(relojOlvidado(corriendo, en('2027-03-16T01:00'))).toBe(false);              // 16 horas exactas: todavía no
    expect(relojOlvidado(corriendo, en('2027-03-16T01:01'))).toBe(true);
    expect(relojOlvidado(tramo('x', d, '09:00', '10:00', 'trabajo'), en('2027-03-20T09:00'))).toBe(false);
    // Una ficha cuyo único tramo es un reloj recién iniciado ya tiene registro: 0 minutos, no «sin registro».
    const recien = resumenDeTramos([{ ...corriendo, fichaId: 'F' }], en(`${d}T09:00`));
    expect([recien.realMin, recien.porFicha.get('F')]).toEqual([0, 0]);
    // Un tramo que cruza la medianoche cuenta entero.
    expect(minutosDeTramo({ inicio: en('2027-03-15T23:30'), fin: en('2027-03-16T00:45') }, ahora)).toBe(75);
  });
});
