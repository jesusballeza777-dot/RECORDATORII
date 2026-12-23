import { describe, expect, it } from 'vitest';
import type { EventoHistorial, Momento } from '../../src/compartido/tipos';
import {
  aValorDeObjetivo, avanceDeObjetivo, faltaEnLectura, faltaEnObjetivo, faltaParaLaMeta, lecturaVigente, objetivoLimpio, situacionDeObjetivo,
  valorDeObjetivoEditable, valorDeObjetivoLegible, type DatosDeObjetivo,
} from '../../src/dominio/plan';
import { diasDeUnDiaAOtro } from '../../src/dominio/fechas';
import { renglonesDeEvento, tituloDeEvento } from '../../src/interfaz/ficha/Historial';

// H04.2 · Objetivo con indicador, base, meta, corte y fuente (16.7). Reglas puras. Datos ficticios.
const MANUAL: DatosDeObjetivo = { nombre: 'Buenas negociaciones', indicador: 'Contratos firmados', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 12, corte: '2027-12-31', anio: null };

describe('H04.2 reglas del objetivo', () => {
  it('T51 el avance es lo recorrido entre la partida y la meta, exacto y sin pasarse', () => {
    // Crédito: se partió de 30 %, la meta es 70 % y va en 42 % → 30 % del camino.
    expect(avanceDeObjetivo(3000, 7000, 4200)).toBe(3000);
    // Sin punto de partida se parte de cero: 42 de 70 → 60 %.
    expect(avanceDeObjetivo(null, 7000, 4200)).toBe(6000);
    expect(avanceDeObjetivo(0, 12, 3)).toBe(2500);
    // Una meta que es bajar (de 20 a 5): con 10 va a dos tercios, truncado.
    expect(avanceDeObjetivo(20, 5, 10)).toBe(6666);
    expect(avanceDeObjetivo(20, 5, 5)).toBe(10000);
    // Nunca menos de 0 ni más de 100 %: retroceder no da avance negativo.
    expect(avanceDeObjetivo(3000, 7000, 2500)).toBe(0);
    expect(avanceDeObjetivo(20, 5, 25)).toBe(0);
    expect(avanceDeObjetivo(0, 12, 15)).toBe(10000);
    // 99.99 % no se ve como logrado: se trunca, no se redondea.
    expect(avanceDeObjetivo(0, 100_000, 99_999)).toBe(9999);
    expect(situacionDeObjetivo(9999, '2027-12-31', '2027-06-01')).toBe('en_curso');
    // Sin con qué medir: «sin datos», no cero.
    expect(avanceDeObjetivo(0, 12, null)).toBeNull();
    expect(avanceDeObjetivo(0, null, 5)).toBeNull();
    expect(avanceDeObjetivo(7, 7, 7)).toBeNull();
    // Dinero grande, en centavos: sin perder exactitud.
    expect(avanceDeObjetivo(0, 100_000_000_000_00, 33_333_333_333_33)).toBe(3333);
    expect(faltaParaLaMeta(7000, 4200)).toBe(2800);
    expect(faltaParaLaMeta(5, 10)).toBe(5);
    expect(faltaParaLaMeta(null, 10)).toBeNull();
  });

  it('T52 cada fuente guarda lo suyo: crédito sin meta propia, hitos de 0 a 100 %, manual lo que diga Francisco', () => {
    const credito = objetivoLimpio({ ...MANUAL, nombre: '  70 %   de compras a crédito ', fuente: 'credito', unidad: 'cantidad', base: 3000, meta: 9999, corte: '2027-12-31' });
    expect(credito).toMatchObject({ nombre: '70 % de compras a crédito', unidad: 'porcentaje', meta: null, base: 3000, anio: 2027 });
    expect(faltaEnObjetivo(credito)).toEqual([]);
    const hitos = objetivoLimpio({ ...MANUAL, fuente: 'hitos', unidad: 'dinero', base: 55, meta: 3 });
    expect(hitos).toMatchObject({ unidad: 'porcentaje', base: 0, meta: 10000, anio: null });
    expect(faltaEnObjetivo(hitos)).toEqual([]);
    // Manual: sin punto de partida, parte de cero.
    expect(objetivoLimpio({ ...MANUAL, base: null })).toMatchObject({ base: 0, meta: 12, unidad: 'cantidad' });
    expect(faltaEnObjetivo(objetivoLimpio(MANUAL))).toEqual([]);
    // Lo que falta, dicho con su código.
    expect(faltaEnObjetivo(objetivoLimpio({ ...MANUAL, nombre: '   ' }))).toEqual(['FALTA_NOMBRE_DE_OBJETIVO']);
    expect(faltaEnObjetivo(objetivoLimpio({ ...MANUAL, indicador: '' }))).toEqual(['FALTA_INDICADOR']);
    expect(faltaEnObjetivo(objetivoLimpio({ ...MANUAL, meta: null }))).toEqual(['FALTA_META_DE_OBJETIVO']);
    expect(faltaEnObjetivo(objetivoLimpio({ ...MANUAL, base: 12 }))).toEqual(['META_IGUAL_A_PARTIDA']);
    expect(faltaEnObjetivo(objetivoLimpio({ ...MANUAL, base: null, meta: 0 }))).toEqual(['META_IGUAL_A_PARTIDA']);
    expect(faltaEnObjetivo(objetivoLimpio({ ...MANUAL, corte: '2027-02-30' }))).toEqual(['FECHA_INVALIDA']);
    expect(faltaEnObjetivo(objetivoLimpio({ ...MANUAL, unidad: 'porcentaje', meta: 10001 }))).toEqual(['VALOR_DE_OBJETIVO_INVALIDO']);
    expect(faltaEnObjetivo(objetivoLimpio({ ...MANUAL, meta: -1 }))).toEqual(['VALOR_DE_OBJETIVO_INVALIDO']);
    expect(faltaEnObjetivo(objetivoLimpio({ ...MANUAL, meta: 1.5 }))).toEqual(['VALOR_DE_OBJETIVO_INVALIDO']);
    expect(faltaEnObjetivo(objetivoLimpio({ ...MANUAL, fuente: 'credito', base: 10001 }))).toEqual(['VALOR_DE_OBJETIVO_INVALIDO']);
    expect(faltaEnObjetivo(objetivoLimpio({ ...MANUAL, nombre: '', indicador: '', meta: null }))).toEqual(['FALTA_NOMBRE_DE_OBJETIVO', 'FALTA_INDICADOR', 'FALTA_META_DE_OBJETIVO']);
  });

  it('T53 vale la lectura del día más reciente y, si ese día se corrigió, la última anotada; una lectura no es del futuro', () => {
    const l = (numero: number, fecha: string) => ({ numero, fecha });
    expect(lecturaVigente([])).toBeNull();
    expect(lecturaVigente([l(1, '2027-01-04'), l(2, '2027-02-01'), l(3, '2027-01-20')])).toEqual(l(2, '2027-02-01'));
    expect(lecturaVigente([l(1, '2027-02-01'), l(2, '2027-01-04'), l(3, '2027-02-01')])).toEqual(l(3, '2027-02-01'));
    expect(faltaEnLectura({ fecha: '2027-01-04', valor: 3 }, 'cantidad', '2027-01-04')).toEqual([]);
    expect(faltaEnLectura({ fecha: '2027-01-05', valor: 3 }, 'cantidad', '2027-01-04')).toEqual(['FECHA_FUTURA']);
    expect(faltaEnLectura({ fecha: '2027-13-01', valor: 3 }, 'cantidad', '2027-01-04')).toEqual(['FECHA_INVALIDA']);
    expect(faltaEnLectura({ fecha: '2027-01-04', valor: 10001 }, 'porcentaje', '2027-01-04')).toEqual(['VALOR_DE_OBJETIVO_INVALIDO']);
    expect(faltaEnLectura({ fecha: '2027-01-04', valor: -1 }, 'dinero', '2027-01-04')).toEqual(['VALOR_DE_OBJETIVO_INVALIDO']);
    // Cómo va: logrado gana aunque el corte ya haya pasado; sin llegar y con el corte pasado, vencido.
    expect(situacionDeObjetivo(null, '2027-12-31', '2027-01-04')).toBe('sin_datos');
    expect(situacionDeObjetivo(2500, '2027-12-31', '2027-12-31')).toBe('en_curso');
    expect(situacionDeObjetivo(2500, '2027-12-31', '2028-01-01')).toBe('vencido');
    expect(situacionDeObjetivo(null, '2027-12-31', '2028-01-01')).toBe('vencido');
    expect(situacionDeObjetivo(10000, '2027-12-31', '2028-01-01')).toBe('logrado');
    expect(diasDeUnDiaAOtro('2027-01-04', '2027-12-31')).toBe(361);
    expect(diasDeUnDiaAOtro('2027-03-14', '2027-03-15')).toBe(1);
    expect(diasDeUnDiaAOtro('2028-01-02', '2027-12-31')).toBe(-2);
  });

  it('T54 cada unidad se escribe y se lee a su manera, sin perder centavos ni décimas', () => {
    expect(aValorDeObjetivo('42.5', 'porcentaje')).toBe(4250);
    expect(aValorDeObjetivo('70 %', 'porcentaje')).toBe(7000);
    expect(aValorDeObjetivo('101', 'porcentaje')).toBeNull();
    expect(aValorDeObjetivo('12', 'cantidad')).toBe(12);
    expect(aValorDeObjetivo('1,200', 'cantidad')).toBe(1200);
    expect(aValorDeObjetivo('1.5', 'cantidad')).toBeNull();
    expect(aValorDeObjetivo('doce', 'cantidad')).toBeNull();
    expect(aValorDeObjetivo('-3', 'cantidad')).toBeNull();
    expect(aValorDeObjetivo('$150,000.50', 'dinero')).toBe(15_000_050);
    expect(aValorDeObjetivo('', 'dinero')).toBeNull();
    expect(valorDeObjetivoLegible(4250, 'porcentaje')).toBe('42.5%');
    expect(valorDeObjetivoLegible(7000, 'porcentaje')).toBe('70.0%');
    expect(valorDeObjetivoLegible(1200, 'cantidad')).toBe('1,200');
    expect(valorDeObjetivoLegible(15_000_050, 'dinero')).toBe('$150,000.50');
    for (const [v, u] of [[4250, 'porcentaje'], [7000, 'porcentaje'], [5, 'porcentaje'], [1200, 'cantidad'], [0, 'cantidad'], [15_000_050, 'dinero']] as const) {
      expect(aValorDeObjetivo(valorDeObjetivoEditable(v, u), u)).toBe(v);
    }
  });

  it('T55 el historial de un objetivo se dice en palabras, con cada valor en su unidad y sin códigos', () => {
    const M: Momento = { ahora: '2027-01-04T14:00:00Z', hoy: '2027-01-04', zona: 'America/Monterrey' };
    const evento = (tipo: string, antes: unknown, despues: unknown): EventoHistorial => ({ id: 1, tipo, actor: 'francisco', antes, despues, motivo: null, ocurridoEn: M.ahora });
    const creado = evento('objetivo', null, { accion: 'creado', objetivo_id: 'x', nombre: 'Buenas negociaciones', razon: null, indicador: 'Contratos firmados', unidad: 'cantidad', fuente: 'manual', fuente_nota: null, base: 0, meta: 12, corte: '2027-12-31' });
    expect(tituloDeEvento(creado)).toBe('Creaste el objetivo «Buenas negociaciones»');
    expect(renglonesDeEvento(creado, M)).toEqual(['Qué se mide: «Contratos firmados»', 'Cómo se mide: Se anota a mano', 'Partida: 0', 'Meta: 12', 'Corte: viernes 31 de diciembre de 2027']);
    const editado = evento('objetivo', { meta: 12, corte: '2027-12-31' }, { accion: 'editado', objetivo_id: 'x', nombre: 'Buenas negociaciones', unidad: 'cantidad', meta: 15, corte: '2027-11-30' });
    expect(tituloDeEvento(editado)).toBe('Cambiaste el objetivo «Buenas negociaciones»');
    expect(renglonesDeEvento(editado, M)).toEqual(['Meta: 12 → 15', 'Corte: viernes 31 de diciembre de 2027 → martes 30 de noviembre de 2027']);
    const enPorcentaje = evento('objetivo', { base: null }, { accion: 'editado', objetivo_id: 'y', nombre: 'Crédito', unidad: 'porcentaje', base: 3000 });
    expect(renglonesDeEvento(enPorcentaje, M)).toEqual(['Partida: sin dato → 30.0%']);
    expect(tituloDeEvento(evento('objetivo', null, { accion: 'archivado', objetivo_id: 'x', nombre: 'Buenas negociaciones' }))).toBe('Archivaste el objetivo «Buenas negociaciones»');
    expect(tituloDeEvento(evento('objetivo', null, { accion: 'restaurado', objetivo_id: 'x', nombre: 'Buenas negociaciones' }))).toBe('Regresaste el objetivo «Buenas negociaciones»');
    const lectura = evento('lectura_objetivo', { fecha: '2027-01-04', valor: 3 }, { objetivo_id: 'x', nombre: 'Buenas negociaciones', unidad: 'cantidad', numero: 2, fecha: '2027-02-01', valor: 5, nota: 'Firmó Llantas Muestra' });
    expect(tituloDeEvento(lectura)).toBe('«Buenas negociaciones»: 5 al lunes 1 de febrero de 2027');
    expect(renglonesDeEvento(lectura, M)).toEqual(['Antes: 3 (lunes 4 de enero de 2027)', '«Firmó Llantas Muestra»']);
    const correccion = evento('lectura_objetivo', { fecha: '2027-02-01', valor: 5 }, { objetivo_id: 'x', nombre: 'Ahorro', unidad: 'dinero', numero: 3, fecha: '2027-02-01', valor: 15_000_000, nota: null, corrige: 12_000_000 });
    expect(tituloDeEvento(correccion)).toBe('«Ahorro»: $150,000 al lunes 1 de febrero de 2027');
    expect(renglonesDeEvento(correccion, M)).toEqual(['Corrige el valor anotado para ese día: $120,000']);
    for (const e of [creado, editado, enPorcentaje, lectura, correccion]) for (const r of [tituloDeEvento(e), ...renglonesDeEvento(e, M)]) expect(r).not.toMatch(/_id|objetivo_|undefined|null/);
  });
});
