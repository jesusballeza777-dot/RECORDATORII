import { describe, expect, it } from 'vitest';
import { localAUTC } from '../../src/dominio/fechas';
import {
  armarIndicador, diasDelPeriodo, grupoDeArrastre, grupoDeControl, grupoDeEntrega, grupoDePromesa, grupoDePuntualidad, grupoDeSeguimiento,
  periodoQueContiene, periodoVecino, razonPb, type ClaveDeIndicador, type Corte, type Periodo,
} from '../../src/dominio/indicadores';

// H05.1 · Indicadores del 15.3. Cada caso está resuelto a mano en docs/CASOS-F05.md; aquí se compara el programa con esa cuenta.
const ZONA = 'America/Monterrey';
const L = (local: string): string => localAUTC(local, ZONA);
const SEMANA: Periodo = { desde: '2027-03-01', hasta: '2027-03-07' };
const TERMINADA: Corte = { ahora: L('2027-03-08T09:00'), zona: ZONA };     // lunes 8, 9:00
const A_MEDIAS: Corte = { ahora: L('2027-03-03T12:00'), zona: ZONA };      // miércoles 3, 12:00

/** Arma el indicador y lo deja como se lee en el documento: «2 de 5», 4000 puntos base y la cuenta de cada grupo. */
function leer<T>(clave: ClaveDeIndicador, filas: readonly T[], grupo: (f: T) => string | null) {
  const i = armarIndicador(clave, filas.map((f) => [grupo(f), f] as const));
  return { de: `${i.numerador} de ${i.denominador}`, pb: i.pb, grupos: Object.fromEntries(i.grupos.filter((g) => g.cuenta > 0).map((g) => [g.clave, g.cuenta])) };
}

describe('H05.1 indicadores: casos hechos a mano', () => {
  it('T109 puntualidad interna: 40.0 % con la semana terminada, 66.7 % a media semana y «sin datos»', () => {
    const f = (limiteOriginal: string, estado: string, cerradaEn: string | null = null) => ({ limiteOriginal, estado, cerradaEn });
    // Caso 1A
    const a = [
      f('2027-03-02', 'completada', L('2027-03-02T17:00')),                 // P-001 a tiempo
      f('2027-03-03', 'completada', L('2027-03-04T10:00')),                 // P-002 tarde
      f(L('2027-03-05T12:00'), 'completada', L('2027-03-05T11:30')),        // P-003 a tiempo (límite con hora)
      f('2027-03-04', 'en_curso'),                                          // P-004 vencida
      f('2027-03-05', 'cancelada', L('2027-03-04T10:00')),                  // P-005 aparte
      f('2027-03-02', 'completada', L('2027-03-04T10:00')),                 // P-006 tarde: cuenta el límite original
      f('2027-03-08', 'lista'),                                             // P-007 otra semana
    ];
    expect(leer('puntualidad', a, (x) => grupoDePuntualidad(x, SEMANA, TERMINADA))).toEqual({ de: '2 de 5', pb: 4000, grupos: { a_tiempo: 2, tarde: 2, vencida: 1, cancelada: 1 } });
    // Caso 1B
    const b = [
      f('2027-03-02', 'completada', L('2027-03-02T10:00')), f('2027-03-03', 'en_curso'),
      f('2027-03-05', 'completada', L('2027-03-02T10:00')), f('2027-03-01', 'lista'),
    ];
    expect(leer('puntualidad', b, (x) => grupoDePuntualidad(x, SEMANA, A_MEDIAS))).toEqual({ de: '2 de 3', pb: 6666, grupos: { a_tiempo: 2, vencida: 1, en_plazo: 1 } });
    // Caso 1C: sin datos, nunca 0 %
    const c = [f('2027-03-08', 'lista'), f('2027-03-02', 'cancelada', L('2027-03-01T10:00'))];
    expect(leer('puntualidad', c, (x) => grupoDePuntualidad(x, SEMANA, TERMINADA))).toEqual({ de: '0 de 0', pb: null, grupos: { cancelada: 1 } });
    // Límite exacto: cerrar en el mismo segundo del límite es a tiempo; un segundo después, tarde. El último minuto del día cuenta.
    expect(grupoDePuntualidad(f(L('2027-03-05T12:00'), 'completada', L('2027-03-05T12:00')), SEMANA, TERMINADA)).toBe('a_tiempo');
    expect(grupoDePuntualidad(f(L('2027-03-05T12:00'), 'completada', '2027-03-05T18:00:01Z'), SEMANA, TERMINADA)).toBe('tarde');
    expect(grupoDePuntualidad(f('2027-03-05', 'completada', L('2027-03-05T23:59')), SEMANA, TERMINADA)).toBe('a_tiempo');
    expect(grupoDePuntualidad(f('2027-03-05', 'completada', L('2027-03-06T00:00')), SEMANA, TERMINADA)).toBe('tarde');
    // Un límite con hora cae en la semana por su día LOCAL: el domingo 7 a las 23:00 de Monterrey ya es lunes 8 en UTC.
    expect(grupoDePuntualidad(f(L('2027-03-07T23:00'), 'lista'), SEMANA, TERMINADA)).toBe('vencida');
    expect(grupoDePuntualidad(f(L('2027-03-08T00:30'), 'lista'), SEMANA, TERMINADA)).toBeNull();
  });

  it('T110 promesas cumplidas: 33.3 % con la semana terminada, 100.0 % a media semana y «sin datos»', () => {
    const p = (venceEn: string, resultado: 'vigente' | 'cumplida' | 'incumplida' | 'renegociada') => ({ venceEn: L(venceEn), resultado });
    // Caso 2A (solo llegan las primeras promesas: la segunda de Carla no es fila)
    const a = [p('2027-03-02T10:00', 'cumplida'), p('2027-03-03T10:00', 'incumplida'), p('2027-03-04T10:00', 'renegociada'), p('2027-03-05T10:00', 'incumplida'), p('2027-03-08T10:00', 'vigente')];
    expect(leer('promesas', a, (x) => grupoDePromesa(x, SEMANA, TERMINADA))).toEqual({ de: '1 de 3', pb: 3333, grupos: { cumplida: 1, incumplida: 2, renegociada: 1 } });
    // Caso 2B
    const b = [p('2027-03-02T10:00', 'cumplida'), p('2027-03-05T10:00', 'vigente')];
    expect(leer('promesas', b, (x) => grupoDePromesa(x, SEMANA, A_MEDIAS))).toEqual({ de: '1 de 1', pb: 10000, grupos: { cumplida: 1, por_vencer: 1 } });
    // Caso 2C
    expect(leer('promesas', [p('2027-03-04T10:00', 'renegociada')], (x) => grupoDePromesa(x, SEMANA, TERMINADA))).toEqual({ de: '0 de 0', pb: null, grupos: { renegociada: 1 } });
    // Vigente con la hora ya pasada (el reloj aún no la marca): ya no se cumplió.
    expect(grupoDePromesa(p('2027-03-03T10:00', 'vigente'), SEMANA, A_MEDIAS)).toBe('incumplida');
    expect(grupoDePromesa(p('2027-03-03T12:00', 'vigente'), SEMANA, A_MEDIAS)).toBe('por_vencer');   // en el segundo exacto todavía no vence
  });

  it('T111 aceptación a la primera: 66.7 %, un 0.0 % que sí es resultado y «sin datos»', () => {
    const e = (resultado: 'por_revisar' | 'aceptada' | 'devuelta', recibidaEn: string, revisadaEn: string | null = null) =>
      ({ resultado, recibidaEn: L(recibidaEn), revisadaEn: revisadaEn === null ? null : L(revisadaEn) });
    // Caso 3A (solo llegan las primeras entregas)
    const a = [e('aceptada', '2027-03-01T10:00', '2027-03-02T10:00'), e('devuelta', '2027-03-02T10:00', '2027-03-03T10:00'),
      e('aceptada', '2027-03-04T09:00', '2027-03-04T10:00'), e('por_revisar', '2027-03-05T10:00')];
    expect(leer('aceptacion', a, (x) => grupoDeEntrega(x, SEMANA, TERMINADA))).toEqual({ de: '2 de 3', pb: 6666, grupos: { aceptada: 2, devuelta: 1, por_revisar: 1 } });
    // Caso 3B
    expect(leer('aceptacion', [e('devuelta', '2027-03-02T10:00', '2027-03-03T10:00')], (x) => grupoDeEntrega(x, SEMANA, TERMINADA))).toEqual({ de: '0 de 1', pb: 0, grupos: { devuelta: 1 } });
    // Caso 3C
    expect(leer('aceptacion', [] as ReturnType<typeof e>[], (x) => grupoDeEntrega(x, SEMANA, TERMINADA))).toEqual({ de: '0 de 0', pb: null, grupos: {} });
    // Cae en el periodo por el día en que se revisó, no por el día en que llegó.
    expect(grupoDeEntrega(e('aceptada', '2027-02-26T10:00', '2027-03-01T09:00'), SEMANA, TERMINADA)).toBe('aceptada');
    expect(grupoDeEntrega(e('aceptada', '2027-03-05T10:00', '2027-03-08T09:00'), SEMANA, TERMINADA)).toBeNull();
  });

  it('T112 seguimiento oportuno: 40.0 % con la semana terminada, 100.0 % a media semana y «sin datos»', () => {
    const r = (venceEn: string, estado: 'activa' | 'atendida' | 'sustituida' | 'invalidada', resueltaEn: string | null = null) =>
      ({ venceEn: L(venceEn), estado, resueltaEn: resueltaEn === null ? null : L(resueltaEn) });
    // Caso 4A
    const a = [
      r('2027-03-02T10:00', 'atendida', '2027-03-02T16:00'),     // R1 el mismo día
      r('2027-03-03T10:00', 'atendida', '2027-03-04T09:00'),     // R2 después
      r('2027-03-04T10:00', 'sustituida', '2027-03-04T11:00'),   // R3 reprogramada el mismo día
      r('2027-03-05T10:00', 'activa'),                           // R4 sin atender
      r('2027-03-05T15:00', 'invalidada', '2027-03-06T10:00'),   // R5 retirada
      r('2027-03-04T10:00', 'atendida', '2027-03-03T12:00'),     // R6 adelantada: nunca fue exigible
      r('2027-03-02T23:30', 'atendida', '2027-03-03T00:10'),     // R7 cambió el día local
    ];
    expect(leer('seguimiento', a, (x) => grupoDeSeguimiento(x, SEMANA, TERMINADA))).toEqual({ de: '2 de 5', pb: 4000, grupos: { mismo_dia: 2, despues: 2, sin_atender: 1, retirada: 1 } });
    // Caso 4B
    const b = [r('2027-03-02T10:00', 'atendida', '2027-03-02T11:00'), r('2027-03-03T10:00', 'activa'), r('2027-03-03T16:00', 'activa')];
    expect(leer('seguimiento', b, (x) => grupoDeSeguimiento(x, SEMANA, A_MEDIAS))).toEqual({ de: '1 de 1', pb: 10000, grupos: { mismo_dia: 1, toca_hoy: 1 } });
    // Caso 4C
    expect(leer('seguimiento', [r('2027-03-04T10:00', 'atendida', '2027-03-03T12:00')], (x) => grupoDeSeguimiento(x, SEMANA, TERMINADA))).toEqual({ de: '0 de 0', pb: null, grupos: {} });
    // Retirada antes de su hora (la ficha se cerró antes): nunca fue exigible, no aparece.
    expect(grupoDeSeguimiento(r('2027-03-05T15:00', 'invalidada', '2027-03-05T09:00'), SEMANA, TERMINADA)).toBeNull();
  });

  it('T113 arrastre: 33.3 % con la semana terminada, un 0.0 % que sí es resultado y «sin datos»', () => {
    const d = (fecha: string, cerradaAlTerminar: boolean) => ({ fecha, cerradaAlTerminar });
    // Caso 5A
    const a = [d('2027-03-01', true), d('2027-03-01', true), d('2027-03-01', false), d('2027-03-02', false), d('2027-03-02', true), d('2027-03-02', true)];
    expect(leer('arrastre', a, (x) => grupoDeArrastre(x, SEMANA, TERMINADA))).toEqual({ de: '2 de 6', pb: 3333, grupos: { siguio_abierto: 2, cerrado: 4 } });
    // Caso 5B
    const b = [d('2027-03-01', true), d('2027-03-03', false), d('2027-03-03', false)];
    expect(leer('arrastre', b, (x) => grupoDeArrastre(x, SEMANA, A_MEDIAS))).toEqual({ de: '0 de 1', pb: 0, grupos: { cerrado: 1, de_hoy: 2 } });
    // Caso 5C
    expect(leer('arrastre', [] as ReturnType<typeof d>[], (x) => grupoDeArrastre(x, SEMANA, TERMINADA))).toEqual({ de: '0 de 0', pb: null, grupos: {} });
    // Un resultado fijado para un día que todavía no llega no cuenta.
    expect(grupoDeArrastre(d('2027-03-05', false), SEMANA, A_MEDIAS)).toBeNull();
  });

  it('T114 sin control: 2 de 5 abiertas con la Bandeja aparte por antigüedad, un 0 que sí es resultado y «sin datos»', () => {
    const HOY: Corte = { ahora: L('2027-03-10T09:00'), zona: ZONA };
    const f = (estado: string, siguienteAccion: string | null, revisionesActivas = 0, avisosActivos = 0, creadaEn = '2027-03-01T09:00') =>
      ({ estado, siguienteAccion, revisionesActivas, avisosActivos, creadaEn: L(creadaEn) });
    // Caso 6A
    const a = [
      f('lista', 'Llamar a Ana'), f('lista', null), f('en_curso', null, 1), f('en_curso', '  ', 0, 1), f('en_curso', null), f('completada', null),
      f('bandeja', null, 0, 0, '2027-03-10T08:00'), f('bandeja', null, 0, 0, '2027-03-08T08:00'), f('bandeja', null, 0, 0, '2027-03-05T08:00'), f('bandeja', null, 0, 0, '2027-02-28T08:00'),
    ];
    expect(leer('sin_control', a, (x) => grupoDeControl(x, HOY))).toEqual({
      de: '2 de 5', pb: 4000, grupos: { sin_control: 2, con_control: 3, bandeja_hoy: 1, bandeja_1_a_3: 1, bandeja_4_a_7: 1, bandeja_mas_de_7: 1 },
    });
    // Caso 6B
    const b = [f('lista', 'Llamar'), f('en_espera', 'Esperar'), f('bloqueada', 'Pedir firma')];
    expect(leer('sin_control', b, (x) => grupoDeControl(x, HOY))).toEqual({ de: '0 de 3', pb: 0, grupos: { con_control: 3 } });
    // Caso 6C
    const c = [f('completada', null), f('cancelada', null), f('bandeja', null, 0, 0, '2027-03-10T08:00')];
    expect(leer('sin_control', c, (x) => grupoDeControl(x, HOY))).toEqual({ de: '0 de 0', pb: null, grupos: { bandeja_hoy: 1 } });
    // Los tramos de la Bandeja en sus orillas: 3 días todavía es «1 a 3»; 7 días todavía es «4 a 7».
    expect(grupoDeControl(f('bandeja', null, 0, 0, '2027-03-07T23:00'), HOY)).toBe('bandeja_1_a_3');
    expect(grupoDeControl(f('bandeja', null, 0, 0, '2027-03-06T23:00'), HOY)).toBe('bandeja_4_a_7');
    expect(grupoDeControl(f('bandeja', null, 0, 0, '2027-03-03T08:00'), HOY)).toBe('bandeja_4_a_7');
    expect(grupoDeControl(f('bandeja', null, 0, 0, '2027-03-02T08:00'), HOY)).toBe('bandeja_mas_de_7');
  });

  it('T115 periodos y razón: la semana va de lunes a domingo, el mes completo, y sin denominador no hay porcentaje', () => {
    expect(periodoQueContiene('semana', '2027-03-03')).toBe('2027-03-01');
    expect(periodoQueContiene('semana', '2027-03-07')).toBe('2027-03-01');
    expect(periodoQueContiene('mes', '2027-03-03')).toBe('2027-03');
    expect(diasDelPeriodo('semana', '2027-03-01')).toEqual({ desde: '2027-03-01', hasta: '2027-03-07' });
    expect(diasDelPeriodo('semana', '2027-03-03')).toBeNull();                 // no es lunes
    expect(diasDelPeriodo('semana', '2027-02-30')).toBeNull();
    expect(diasDelPeriodo('mes', '2027-02')).toEqual({ desde: '2027-02-01', hasta: '2027-02-28' });
    expect(diasDelPeriodo('mes', '2028-02')).toEqual({ desde: '2028-02-01', hasta: '2028-02-29' });
    expect(diasDelPeriodo('mes', '2027-13')).toBeNull();
    expect(diasDelPeriodo('mes', '2027-03-01')).toBeNull();
    expect(periodoVecino('semana', '2027-03-01', -1)).toBe('2027-02-22');
    expect(periodoVecino('semana', '2027-12-27', 1)).toBe('2028-01-03');
    expect(periodoVecino('mes', '2027-01', -1)).toBe('2026-12');
    expect(periodoVecino('mes', '2027-12', 1)).toBe('2028-01');
    expect(razonPb(0, 0)).toBeNull();
    expect(razonPb(0, 4)).toBe(0);
    expect(razonPb(1, 3)).toBe(3333);
    expect(razonPb(2, 3)).toBe(6666);                // se trunca: en pantalla 66.7 %
    expect(razonPb(6, 11)).toBe(5454);               // 54.545 % se ve 54.5 %, no 54.6 %
    expect(razonPb(4, 4)).toBe(10000);
    // El tope limita los renglones que viajan a la pantalla, nunca la cuenta.
    const i = armarIndicador('arrastre', Array.from({ length: 7 }, (_, n) => ['cerrado', n] as const), 3);
    expect(i.grupos.find((g) => g.clave === 'cerrado')).toMatchObject({ cuenta: 7, renglones: [0, 1, 2] });
    expect(i).toMatchObject({ numerador: 0, denominador: 7, pb: 0 });
  });
});
