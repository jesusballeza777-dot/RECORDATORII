import { describe, expect, it } from 'vitest';
import { CONDICIONES_DE, etapaQueSigue } from '../../src/dominio/etapas';
import { ETAPAS, faltantesEtapa, pendientesParaContrato, type Etapa, type Situacion } from '../../src/dominio/expediente';

const con = (cambios: Partial<Record<Etapa, Situacion>>): Record<Etapa, Situacion> =>
  ({ ...Object.fromEntries(ETAPAS.map((e) => [e, 'sin_iniciar'])), ...cambios }) as Record<Etapa, Situacion>;
const LAS_CINCO: Partial<Record<Etapa, Situacion>> = {
  acercamiento: 'lograda', credito: 'lograda', lista_precios: 'lograda', descuento_volumen: 'no_aplica', descuento_pronto_pago: 'lograda',
};

describe('H02.3 reglas de las etapas (R15, apartado 9)', () => {
  it('T28 crédito sin resolver: marcar el contrato firmado responde ETAPA_PENDIENTE:credito; con «no aplica» y motivo, lo permite', () => {
    const s = con({ ...LAS_CINCO, credito: 'en_negociacion' });
    expect(faltantesEtapa('contrato', 'lograda', s, { evidencia: true })).toEqual(['ETAPA_PENDIENTE:credito']);
    expect(pendientesParaContrato(s)).toEqual(['credito']);
    // «No aplica» pide su motivo…
    expect(faltantesEtapa('credito', 'no_aplica', s, { evidencia: false, motivo: '' })).toEqual(['FALTA_MOTIVO']);
    expect(faltantesEtapa('credito', 'no_aplica', s, { evidencia: false, motivo: 'Solo vende de contado' })).toEqual([]);
    // …y con el crédito resuelto así, el contrato ya se puede firmar.
    expect(faltantesEtapa('contrato', 'lograda', con({ ...LAS_CINCO, credito: 'no_aplica' }), { evidencia: true })).toEqual([]);
  });
  it('ET01 el contrato nombra cada etapa que falta, en su orden; detenida y sin iniciar tambien cuentan como pendientes', () => {
    expect(faltantesEtapa('contrato', 'lograda', con({ acercamiento: 'lograda', lista_precios: 'detenida', descuento_volumen: 'no_aplica' }), { evidencia: true }))
      .toEqual(['ETAPA_PENDIENTE:credito', 'ETAPA_PENDIENTE:lista_precios', 'ETAPA_PENDIENTE:descuento_pronto_pago']);
    expect(faltantesEtapa('contrato', 'lograda', con({}), { evidencia: false })).toHaveLength(6);          // la evidencia y las cinco
    // Poner el contrato «en negociación» no exige nada: el orden guía, no obliga.
    expect(faltantesEtapa('contrato', 'en_negociacion', con({}), { evidencia: false })).toEqual([]);
  });
  it('ET02 lograda exige evidencia; detenida y no aplica exigen motivo; el acercamiento no puede «no aplicar»', () => {
    expect(faltantesEtapa('credito', 'lograda', con({}), { evidencia: false })).toEqual(['FALTA_EVIDENCIA']);
    expect(faltantesEtapa('credito', 'lograda', con({}), { evidencia: true })).toEqual([]);
    expect(faltantesEtapa('credito', 'detenida', con({}), { evidencia: true, motivo: null })).toEqual(['FALTA_MOTIVO']);
    expect(faltantesEtapa('acercamiento', 'no_aplica', con({}), { evidencia: false, motivo: 'No hay interés' })).toEqual(['ETAPA_OBLIGATORIA']);
    expect(faltantesEtapa('acercamiento', 'detenida', con({}), { evidencia: false, motivo: 'No contestan' })).toEqual([]);
  });
  it('ET03 de que etapa se proponen pendientes: la que entra en negociacion, o la siguiente que falte al resolver una', () => {
    expect(etapaQueSigue('credito', 'en_negociacion', con({}))).toBe('credito');
    expect(etapaQueSigue('acercamiento', 'lograda', con({}))).toBe('credito');
    expect(etapaQueSigue('credito', 'no_aplica', con({ acercamiento: 'lograda', lista_precios: 'lograda' }))).toBe('descuento_volumen');
    // Busca hacia adelante y, si adelante no falta nada, desde el principio. Las detenidas se saltan: toca destrabarlas, no abrir mas.
    expect(etapaQueSigue('descuento_pronto_pago', 'lograda', con({ acercamiento: 'lograda', credito: 'en_negociacion', lista_precios: 'detenida', descuento_volumen: 'lograda', contrato: 'no_aplica' }))).toBe('credito');
    expect(etapaQueSigue('lista_precios', 'detenida', con({}))).toBeNull();
    expect(etapaQueSigue('contrato', 'lograda', con(LAS_CINCO))).toBeNull();                              // ya no falta nada
  });
  it('ET04 la condicion que guarda cada etapa (9.1): credito guarda plazo y limite; acercamiento y contrato, ninguna', () => {
    expect(CONDICIONES_DE.credito).toEqual(['plazo_credito', 'limite_credito']);
    expect(CONDICIONES_DE.lista_precios).toEqual(['lista_precios']);
    expect(CONDICIONES_DE.descuento_volumen).toEqual(['descuento_volumen']);
    expect(CONDICIONES_DE.descuento_pronto_pago).toEqual(['descuento_pronto_pago']);
    expect([CONDICIONES_DE.acercamiento, CONDICIONES_DE.contrato]).toEqual([[], []]);
  });
});
