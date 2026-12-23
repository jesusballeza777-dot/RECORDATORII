import { describe, expect, it } from 'vitest';
import { minutosHasta } from '../../src/dominio/fechas';
import { faltaDe, HITOS_MIN, hitoCruzado, porcionDelAnillo, urgenciaDe } from '../../src/dominio/proximos';
import { textos } from '../../src/interfaz/textos';

describe('Lo que viene: cuanto falta', () => {
  it('B01 los minutos que faltan se dicen como una persona: a 59 s todavia falta 1 minuto', () => {
    const a = '2027-01-04T21:00:00Z';
    expect(minutosHasta(a, '2027-01-04T22:00:00Z')).toBe(60);
    expect(minutosHasta(a, '2027-01-04T21:00:59Z')).toBe(1);
    expect(minutosHasta(a, '2027-01-04T21:00:01Z')).toBe(1);
    expect(minutosHasta(a, a)).toBe(0);
    expect(minutosHasta(a, '2027-01-04T20:59:30Z')).toBe(0);              // paso hace medio minuto: "ahora"
    expect(minutosHasta(a, '2027-01-04T20:58:59Z')).toBe(-1);
    expect(minutosHasta(a, '2027-01-03T21:00:00Z')).toBe(-1440);
  });

  it('B02 el texto de lo que falta: minutos, horas, dias, ahora y ya paso', () => {
    const decir = (m: number) => textos.falta(faltaDe(m));
    expect(decir(5)).toBe('en 5 min');
    expect(decir(60)).toBe('en 1 h');
    expect(decir(80)).toBe('en 1 h 20 min');
    expect(decir(120)).toBe('en 2 h');
    expect(decir(1440)).toBe('en 1 día');
    expect(decir(1440 + 240 + 5)).toBe('en 1 día 4 h');
    expect(decir(3 * 1440 + 30)).toBe('en 3 días');
    expect(decir(0)).toBe('ahora');
    expect(decir(-10)).toBe('hace 10 min');
    expect(decir(-125)).toBe('hace 2 h 5 min');
    const corto = (m: number) => textos.faltaCorta(faltaDe(m));
    expect([corto(58), corto(60), corto(80), corto(2900), corto(0), corto(-3)]).toEqual(['58 min', '1 h', '1h 20', '2 d', 'ya', 'ya']);
  });

  it('B03 urgencia: vencido, ya (15 min o menos), pronto (2 h o menos), hoy (24 h o menos) y despues', () => {
    expect([-1, 0, 15, 16, 120, 121, 1440, 1441].map(urgenciaDe))
      .toEqual(['vencido', 'ya', 'ya', 'pronto', 'pronto', 'hoy', 'hoy', 'despues']);
  });

  it('B04 hitos: se avisa al cruzar 2 h, 1 h, 30, 15 y 5 minutos, y al llegar la hora; nunca dos veces', () => {
    expect(HITOS_MIN).toEqual([120, 60, 30, 15, 5, 0]);
    expect(hitoCruzado(61, 60)).toBe(60);
    expect(hitoCruzado(61, 59)).toBe(60);
    expect(hitoCruzado(60, 59)).toBeNull();                               // ya se aviso al llegar a 60
    expect(hitoCruzado(121, 120)).toBe(120);
    expect(hitoCruzado(200, 150)).toBeNull();
    expect(hitoCruzado(16, 15)).toBe(15);
    expect(hitoCruzado(6, 5)).toBe(5);
    expect(hitoCruzado(1, 0)).toBe(0);
    expect(hitoCruzado(3, 3)).toBeNull();
    expect(hitoCruzado(3, 10)).toBeNull();                                // se movio para despues: no es un hito
    // La computadora estuvo dormida y se cruzaron varios: vale el mas cercano.
    expect(hitoCruzado(130, 20)).toBe(30);
    expect(hitoCruzado(130, 4)).toBe(5);
    expect(hitoCruzado(50, -3)).toBeNull();                               // ya paso: eso lo dice el aviso, no un hito
    // Recorrer minuto a minuto de 3 horas a cero avisa exactamente una vez por hito.
    const avisos: number[] = [];
    for (let m = 180; m > 0; m--) { const h = hitoCruzado(m, m - 1); if (h !== null) avisos.push(h); }
    expect(avisos).toEqual([120, 60, 30, 15, 5, 0]);
  });

  it('B05 el anillo va de lleno (2 h o mas) a vacio (la hora)', () => {
    expect([300, 120, 60, 30, 0, -5].map(porcionDelAnillo)).toEqual([1, 1, 0.5, 0.25, 0, 0]);
  });
});
