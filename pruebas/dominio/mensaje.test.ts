import { describe, expect, it } from 'vitest';
import { textoDeDiaHablado, textoDeInstanteHablado } from '../../src/dominio/fechas';
import { casoDeMensaje, promesaQueCuenta, tonoSugerido, type DatosParaMensaje } from '../../src/dominio/mensaje';

// H02.9 · Mensaje sugerido: qué caso describe el mensaje y con qué tono se propone. AXIOM no envía nada.
const AHORA = '2027-01-07T23:01:00Z';                       // jueves 7 de enero, 17:01 en Monterrey
const d = (x: Partial<DatosParaMensaje>): DatosParaMensaje => ({ promesa: null, ultimaEntrega: null, sinRespuesta: 0, ...x });
const promesa = (venceEn: string, resultado: NonNullable<DatosParaMensaje['promesa']>['resultado'] = 'vigente', retirada = false) => ({ venceEn, resultado, retirada });

describe('dominio/mensaje', () => {
  it('MS01 sin promesa: la primera vez es cordial; si no ha contestado, lo dice; a la segunda sin respuesta el tono es firme (R12)', () => {
    expect(casoDeMensaje(d({}), AHORA)).toBe('primera_vez');
    expect(tonoSugerido(d({}), AHORA)).toBe('cordial');
    expect(casoDeMensaje(d({ sinRespuesta: 1 }), AHORA)).toBe('sin_respuesta');
    expect(tonoSugerido(d({ sinRespuesta: 1 }), AHORA)).toBe('cordial');
    expect(tonoSugerido(d({ sinRespuesta: 2 }), AHORA)).toBe('firme');
  });

  it('MS02 promesa en pie: se recuerda con tono cordial; un segundo después de su hora ya es incumplida y el tono es firme', () => {
    const p = promesa('2027-01-07T23:01:00Z');
    expect(casoDeMensaje(d({ promesa: p }), AHORA)).toBe('recordar_promesa');
    expect(tonoSugerido(d({ promesa: p }), AHORA)).toBe('cordial');
    expect(casoDeMensaje(d({ promesa: p }), '2027-01-07T23:01:01Z')).toBe('promesa_incumplida');
    expect(tonoSugerido(d({ promesa: p }), '2027-01-07T23:01:01Z')).toBe('firme');
    expect(casoDeMensaje(d({ promesa: promesa('2027-01-07T23:00:00Z', 'incumplida') }), AHORA)).toBe('promesa_incumplida');
  });

  it('MS03 lo que se devolvió manda sobre la promesa nueva; una promesa incumplida manda sobre lo devuelto', () => {
    const devuelta = { resultado: 'devuelta' as const };
    expect(casoDeMensaje(d({ ultimaEntrega: devuelta }), AHORA)).toBe('falta_algo');
    expect(casoDeMensaje(d({ ultimaEntrega: devuelta, promesa: promesa('2027-01-08T17:30:00Z') }), AHORA)).toBe('falta_algo');
    expect(casoDeMensaje(d({ ultimaEntrega: devuelta, promesa: promesa('2027-01-07T20:00:00Z') }), AHORA)).toBe('promesa_incumplida');
    // Una entrega sin revisar o aceptada no cambia el caso.
    expect(casoDeMensaje(d({ ultimaEntrega: { resultado: 'por_revisar' } }), AHORA)).toBe('primera_vez');
  });

  it('MS04 las promesas cumplidas, renegociadas o retiradas no cuentan', () => {
    for (const p of [promesa('2027-01-06T17:00:00Z', 'cumplida'), promesa('2027-01-06T17:00:00Z', 'renegociada'), promesa('2027-01-06T17:00:00Z', 'vigente', true)]) {
      expect(promesaQueCuenta(p)).toBeNull();
      expect(casoDeMensaje(d({ promesa: p }), AHORA)).toBe('primera_vez');
    }
  });

  it('MS05 las fechas del mensaje se dicen completas y en la zona que se pida, sin «hoy» ni «mañana»', () => {
    expect(textoDeInstanteHablado('2027-01-07T23:00:00Z', 'America/Monterrey')).toBe('jueves 7 de enero a las 17:00');
    expect(textoDeInstanteHablado('2027-01-07T23:00:00Z', 'America/Cancun')).toBe('jueves 7 de enero a las 18:00');
    expect(textoDeInstanteHablado('2027-01-08T05:30:00Z', 'America/Monterrey')).toBe('jueves 7 de enero a las 23:30');
    expect(textoDeDiaHablado('2027-01-08')).toBe('viernes 8 de enero');
  });
});
