import { describe, expect, it } from 'vitest';
import { aHora, aMinutosDelDia, capacidad, minutosOcupados, recortar, seEnciman } from '../../src/dominio/calculos';

// H03.5 · Capacidad del día (15.2). Los tramos van en minutos del día: 10:00 = 600.
const junta = (desde: string, hasta: string) => ({ inicio: aMinutosDelDia(desde), fin: aMinutosDelDia(hasta) });

describe('H03.5 capacidad del día, regla pura', () => {
  it('T17 480 min, juntas de 10:00 a 11:30 y de 11:00 a 12:00, reserva 60, planeado 360: 300 disponibles y exceso 60', () => {
    const juntas = [junta('10:00', '11:30'), junta('11:00', '12:00')];
    expect(minutosOcupados(juntas)).toBe(120);                                        // lo encimado no se cuenta dos veces
    expect(capacidad(480, juntas, 60, [120, 90, 90, 60])).toEqual({ disponibles: 300, planeados: 360, exceso: 60, sinDuracion: 0 });
    // «Sin mover nada»: el cálculo no cambia lo que recibe.
    expect(juntas).toEqual([junta('10:00', '11:30'), junta('11:00', '12:00')]);
  });

  it('CA01 una tarea sin duración se cuenta aparte y no suma minutos', () => {
    expect(capacidad(480, [], 60, [60, null, 30, null])).toEqual({ disponibles: 420, planeados: 90, exceso: 0, sinDuracion: 2 });
    expect(capacidad(480, [], 60, [])).toEqual({ disponibles: 420, planeados: 0, exceso: 0, sinDuracion: 0 });
  });

  it('CA02 lo ocupado: encimado, contenido, pegado, repetido y en desorden', () => {
    expect(minutosOcupados([])).toBe(0);
    expect(minutosOcupados([junta('15:00', '16:00'), junta('09:00', '10:00')])).toBe(120);
    expect(minutosOcupados([junta('09:00', '12:00'), junta('10:00', '11:00')])).toBe(180);             // una dentro de otra
    expect(minutosOcupados([junta('09:00', '10:00'), junta('10:00', '11:00')])).toBe(120);             // pegadas
    expect(minutosOcupados([junta('09:00', '10:00'), junta('09:00', '10:00')])).toBe(60);              // la misma dos veces
    expect(minutosOcupados([junta('09:00', '10:30'), junta('10:00', '11:00'), junta('10:45', '12:00')])).toBe(180);
  });

  it('CA03 nunca hay disponibles negativos; el exceso es lo que no cabe', () => {
    expect(capacidad(120, [junta('09:00', '12:00')], 60, [30])).toEqual({ disponibles: 0, planeados: 30, exceso: 30, sinDuracion: 0 });
    expect(capacidad(480, [], 0, [480])).toMatchObject({ disponibles: 480, exceso: 0 });
    expect(capacidad(480, [], 0, [481])).toMatchObject({ exceso: 1 });
  });

  it('CA04 recortar a la jornada, encimarse y escribir horas', () => {
    const jornada = junta('09:00', '18:00');
    expect(recortar(junta('08:00', '10:00'), jornada)).toEqual(junta('09:00', '10:00'));
    expect(recortar(junta('17:30', '19:00'), jornada)).toEqual(junta('17:30', '18:00'));
    expect(recortar(junta('07:00', '08:00'), jornada)).toBeNull();
    expect(recortar(junta('18:00', '19:00'), jornada)).toBeNull();
    expect(seEnciman(junta('10:00', '11:30'), junta('11:00', '12:00'))).toBe(true);
    expect(seEnciman(junta('10:00', '11:00'), junta('11:00', '12:00'))).toBe(false);
    expect(aHora(570)).toBe('09:30');
    expect(aHora(0)).toBe('00:00');
    expect(aHora(1440)).toBe('24:00');
    expect(aMinutosDelDia('23:59')).toBe(1439);
  });
});
