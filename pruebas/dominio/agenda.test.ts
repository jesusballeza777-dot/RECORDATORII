import { describe, expect, it } from 'vitest';
import { acomodar, capacidadDelDia, encimados, huecoLibre, sugerirMovible, textoDeTramo, type BloqueDelDia } from '../../src/dominio/agenda';
import { aMinutosDelDia } from '../../src/dominio/calculos';
import { CONFIGURACION_INICIAL, minutosParaPlanear, minutosUtiles } from '../../src/dominio/configuracion';

// H03.5 · Agenda y capacidad (11.8 y 15.2). Jornada de 09:00 a 18:00 con una hora de comida: 480 minutos útiles; reserva 60.
const J = CONFIGURACION_INICIAL.jornada;
const m = aMinutosDelDia;
let n = 0;
const bloque = (tipo: BloqueDelDia['tipo'], desde: string, hasta: string, fichaId: string | null = null, cuenta = true): BloqueDelDia =>
  ({ id: `b${++n}`, tipo, inicio: m(desde), fin: m(hasta), fichaId, cuenta });

describe('H03.5 agenda, regla pura', () => {
  it('T17 480 útiles, reuniones encimadas que suman 120, reserva 60, planear 360: 300 disponibles, exceso 60, sin mover nada', () => {
    expect(minutosUtiles(J)).toBe(480);
    const bloques = [bloque('reunion', '10:00', '11:30'), bloque('reunion', '11:00', '12:00')];
    const planeadas = [{ fichaId: 'a', duracionMin: 120 }, { fichaId: 'b', duracionMin: 120 }, { fichaId: 'c', duracionMin: 120 }];
    const copia = structuredClone({ bloques, planeadas });
    const { capacidad } = capacidadDelDia(J, true, bloques, planeadas);
    expect(capacidad).toEqual({ utiles: 480, ocupado: 120, reserva: 60, disponibles: 300, planeados: 360, conHorario: 0, sinLugar: 360, exceso: 60, sinDuracion: 0 });
    expect({ bloques, planeadas }).toEqual(copia);                                      // nada se mueve
  });

  it('AG01 el ejemplo de la pantalla 11.8: 300 con horario y 60 sin lugar; una tarea sin duración aparte', () => {
    const bloques = [
      bloque('reunion', '09:00', '10:00'), bloque('trabajo', '10:00', '11:30', 'precios'), bloque('trabajo', '11:30', '13:00', 'p041'),
      bloque('reunion', '15:00', '16:00'), bloque('trabajo', '16:00', '18:00'),
    ];
    const planeadas = [{ fichaId: 'precios', duracionMin: 90 }, { fichaId: 'p041', duracionMin: 90 }, { fichaId: 'p039', duracionMin: 60 }, { fichaId: 'suelta', duracionMin: null }];
    const { capacidad, reparto } = capacidadDelDia(J, true, bloques, planeadas);
    expect(capacidad).toEqual({ utiles: 480, ocupado: 120, reserva: 60, disponibles: 300, planeados: 360, conHorario: 300, sinLugar: 60, exceso: 60, sinDuracion: 1 });
    expect(reparto).toEqual([
      { fichaId: 'precios', duracionMin: 90, enBloques: 90, falta: 0 }, { fichaId: 'p041', duracionMin: 90, enBloques: 90, falta: 0 },
      { fichaId: 'p039', duracionMin: 60, enBloques: 0, falta: 60 }, { fichaId: 'suelta', duracionMin: null, enBloques: 0, falta: null },
    ]);
  });

  it('AG02 un bloque parcial deja el resto sin lugar; un bloque más largo que la duración cuenta lo que aparta; sin duración pero con bloque ya no va aparte', () => {
    const { capacidad, reparto } = capacidadDelDia(J, true,
      [bloque('trabajo', '09:00', '10:00', 'a'), bloque('trabajo', '10:00', '12:00', 'b'), bloque('trabajo', '12:00', '12:30', 'c')],
      [{ fichaId: 'a', duracionMin: 180 }, { fichaId: 'b', duracionMin: 60 }, { fichaId: 'c', duracionMin: null }]);
    expect(reparto.map((x) => x.falta)).toEqual([120, 0, 0]);
    expect(capacidad).toMatchObject({ conHorario: 210, sinLugar: 120, planeados: 330, sinDuracion: 0, disponibles: 420, exceso: 0 });
  });

  it('AG03 una junta fuera de la jornada no quita capacidad; la que se sale cuenta solo lo de adentro; en día sin trabajo no hay nada disponible', () => {
    expect(capacidadDelDia(J, true, [bloque('reunion', '07:00', '08:30'), bloque('ocupado', '19:00', '20:00')], []).capacidad).toMatchObject({ ocupado: 0, disponibles: 420 });
    expect(capacidadDelDia(J, true, [bloque('reunion', '08:00', '10:00'), bloque('ocupado', '17:30', '19:00')], []).capacidad).toMatchObject({ ocupado: 90, disponibles: 330 });
    expect(capacidadDelDia(J, false, [bloque('reunion', '10:00', '11:00')], [{ fichaId: 'a', duracionMin: 30 }]).capacidad)
      .toEqual({ utiles: 0, ocupado: 0, reserva: 0, disponibles: 0, planeados: 30, conHorario: 0, sinLugar: 30, exceso: 30, sinDuracion: 0 });
  });

  it('AG04 el bloque de una ficha ya cerrada en un día que no ha llegado no aparta tiempo', () => {
    const { capacidad } = capacidadDelDia(J, true, [bloque('trabajo', '09:00', '11:00', 'cerrada', false), bloque('trabajo', '11:00', '12:00', 'viva')], []);
    expect(capacidad).toMatchObject({ conHorario: 60, planeados: 60 });
  });

  it('AG05 la comida y la reserva se restan por separado; nunca queda en negativo', () => {
    expect(minutosUtiles({ ...J, comidaMin: 30 })).toBe(510);
    expect(minutosUtiles({ ...J, comidaMin: 0 })).toBe(540);
    expect(minutosParaPlanear(J)).toBe(420);
    expect(minutosParaPlanear({ ...J, reservaMin: 600 })).toBe(0);
    expect(minutosUtiles({ inicio: '09:00', fin: '09:30', reservaMin: 0 })).toBe(0);
    expect(capacidadDelDia({ ...J, reservaMin: 600 }, true, [], [{ fichaId: 'a', duracionMin: 10 }]).capacidad).toMatchObject({ disponibles: 0, exceso: 10 });
  });

  it('AG06 quién puede moverse: la de límite más lejano o sin límite; nunca la que vence ese día o antes, ni la que está en curso', () => {
    const f = (fichaId: string, limiteDia: string | null, enCurso = false) => ({ fichaId, limiteDia, enCurso });
    expect(sugerirMovible('2027-01-08', [f('a', '2027-01-08'), f('b', '2027-01-12'), f('c', '2027-01-11')])?.fichaId).toBe('b');
    expect(sugerirMovible('2027-01-08', [f('a', '2027-01-12'), f('b', null)])?.fichaId).toBe('b');
    expect(sugerirMovible('2027-01-08', [f('a', '2027-01-08'), f('b', '2027-01-05'), f('c', null, true)])).toBeNull();
    expect(sugerirMovible('2027-01-08', [])).toBeNull();
  });

  it('AG07 los bloques encimados se acomodan lado a lado y los demás usan todo el ancho', () => {
    const x = [
      { id: 'a', inicio: m('10:00'), fin: m('11:30') }, { id: 'b', inicio: m('11:00'), fin: m('12:00') },
      { id: 'c', inicio: m('11:30'), fin: m('12:30') }, { id: 'd', inicio: m('15:00'), fin: m('16:00') },
    ];
    const r = acomodar(x);
    expect(r.get('a')).toEqual({ carril: 0, carriles: 2 });
    expect(r.get('b')).toEqual({ carril: 1, carriles: 2 });
    expect(r.get('c')).toEqual({ carril: 0, carriles: 2 });                             // cabe donde terminó «a»
    expect(r.get('d')).toEqual({ carril: 0, carriles: 1 });
    expect([...encimados(x)].sort()).toEqual(['a', 'b', 'c']);
    expect(acomodar([]).size).toBe(0);
  });

  it('AG08 el primer hueco libre dentro de la jornada, en cuartos de hora', () => {
    const ventana = { inicio: m('09:00'), fin: m('18:00') };
    const ocupados = [{ inicio: m('09:00'), fin: m('10:00') }, { inicio: m('10:30'), fin: m('12:00') }];
    expect(textoDeTramo(huecoLibre(ventana, ocupados, 30)!)).toBe('10:00 – 10:30');
    expect(textoDeTramo(huecoLibre(ventana, ocupados, 60)!)).toBe('12:00 – 13:00');
    expect(textoDeTramo(huecoLibre(ventana, ocupados, 60, m('13:07'))!)).toBe('13:15 – 14:15');
    expect(textoDeTramo(huecoLibre(ventana, [], 60, m('07:00'))!)).toBe('09:00 – 10:00');
    expect(huecoLibre(ventana, [{ inicio: m('09:00'), fin: m('17:30') }], 60)).toBeNull();
    expect(huecoLibre(ventana, [], 600)).toBeNull();
  });

  it('AG20 lo que una ficha ya tiene apartado en otros días no se vuelve a pedir en este', () => {
    const { capacidad, reparto } = capacidadDelDia(J, true, [bloque('trabajo', '10:00', '11:00', 'a')],
      [{ fichaId: 'a', duracionMin: 120, enOtrosDias: 60 }, { fichaId: 'b', duracionMin: 90, enOtrosDias: 200 }, { fichaId: 'c', duracionMin: 45 }, { fichaId: 'd', duracionMin: null, enOtrosDias: 30 }]);
    expect(reparto.map((x) => x.falta)).toEqual([0, 0, 45, null]);       // nunca negativo; sin duración y sin bloque hoy sigue aparte
    expect(capacidad).toMatchObject({ conHorario: 60, sinLugar: 45, planeados: 105, sinDuracion: 1 });
  });
});
