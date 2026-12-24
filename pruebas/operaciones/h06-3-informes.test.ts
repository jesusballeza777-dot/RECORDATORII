import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatosDeIndicadores, DetalleFicha, InformeDePeriodo, ResultadoCapturar, ResultadoInforme, ResultadoObjetivo } from '../../src/compartido/tipos';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H06.3 · Informe mensual y anual con corte. Condición de la historia: «Editar datos después no cambia un informe ya emitido».
// Puerta de salida de F06: «un informe mensual conciliado con las mediciones originales». Casos de docs/CASOS-F06.md, sección 5.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); b.reloj.poner('2027-01-04T09:00'); });
afterEach(() => { b.cerrar(); });

const P = 100;
const ord = <T,>(nombre: string, entrada: unknown): T => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const informe = (tipo: 'mensual' | 'anual', periodo?: string, version?: number): InformeDePeriodo => b.datos.consultas.informe({ tipo, periodo, version } as never) as InformeDePeriodo;
const version = (fichaId: string): number => (b.datos.consultas.ficha({ fichaId }) as DetalleFicha).ficha.version;
const medir = (mes: string, credito: number, total = 100_000): unknown => ord('registrarMedicion', { mes, totalCentavos: total * P, creditoCentavos: credito * P, fuente: 'Reporte mensual (ficticio)' });
const filas = (): string => JSON.stringify(b.db.prepare('SELECT * FROM informe ORDER BY tipo, periodo, version').all());
/** Todo menos los informes, el historial y el registro de órdenes: lo que emitir un informe no puede tocar. */
const datosReales = (): string => JSON.stringify((b.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string }[])
  .map((t) => t.name).filter((t) => !['informe', 'evento', 'operacion'].includes(t)).map((t) => [t, b.db.prepare(`SELECT * FROM ${t} ORDER BY 1, 2`).all()]));
/** Enero, febrero y marzo medidos (los datos de la sección 5), con el reloj en el 2 de abril. */
function tresMeses(): void {
  ord('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 1_200_000 * P });
  b.reloj.poner('2027-02-02T09:00'); medir('2027-01', 50_000);
  b.reloj.poner('2027-03-02T09:00'); medir('2027-02', 55_000);
  b.reloj.poner('2027-04-02T09:00'); medir('2027-03', 65_000);
}

describe('H06.3 informe mensual y anual con corte', () => {
  it('T189 informe de marzo (5A) y corrección posterior (5B): la versión emitida no cambia; la nueva versión trae lo corregido', () => {
    tresMeses();
    expect(informe('mensual', '2027-03')).toMatchObject({ disponible: true, informe: null, versiones: [], conciliacion: null, emitidos: [], periodo: '2027-03', desde: '2027-03-01', hasta: '2027-03-31', esActual: false, futuro: false, anterior: '2027-02', siguiente: '2027-04' });
    const antes = datosReales();
    const r = ord<ResultadoInforme>('emitirInforme', { tipo: 'mensual', periodo: '2027-03', nota: ' Cerramos el trimestre. ' });
    expect(r).toMatchObject({ tipo: 'mensual', periodo: '2027-03', version: 1, cambio: true });
    expect(datosReales()).toBe(antes);
    const v1 = informe('mensual', '2027-03');
    expect(v1.informe).toMatchObject({ id: r.informeId, version: 1, corte: '2027-04-02T15:00:00Z' });
    expect(v1.informe!.contenido).toMatchObject({ forma: 1, tipo: 'mensual', periodo: '2027-03', desde: '2027-03-01', hasta: '2027-03-31', enCurso: false, nota: 'Cerramos el trimestre.' });
    expect(v1.informe!.contenido.credito).toEqual({
      objetivoPb: 7000, mesesSinMedir: [],
      mediciones: [
        { mes: '2027-01', version: 1, totalCentavos: 100_000 * P, creditoCentavos: 50_000 * P },
        { mes: '2027-02', version: 1, totalCentavos: 100_000 * P, creditoCentavos: 55_000 * P },
        { mes: '2027-03', version: 1, totalCentavos: 100_000 * P, creditoCentavos: 65_000 * P },
      ],
      delMes: { totalCentavos: 100_000 * P, creditoCentavos: 65_000 * P, pb: 6500 },
      acumulado: { totalCentavos: 300_000 * P, creditoCentavos: 170_000 * P, pb: 5666 },
    });
    expect(v1.emitidos).toEqual([{ periodo: '2027-03', versiones: 1, corte: '2027-04-02T15:00:00Z' }]);
    const guardado = filas();

    // 5B: el 5 de abril se corrige marzo. El informe emitido sigue igual, byte por byte.
    b.reloj.poner('2027-04-05T10:00');
    medir('2027-03', 70_000);
    expect(filas()).toBe(guardado);
    expect(informe('mensual', '2027-03').informe!.contenido).toEqual(v1.informe!.contenido);
    // Emitir de nuevo agrega la versión 2 con lo corregido; la 1 se conserva.
    const r2 = ord<ResultadoInforme>('emitirInforme', { tipo: 'mensual', periodo: '2027-03', nota: 'Cerramos el trimestre.' });
    expect(r2).toMatchObject({ version: 2, cambio: true });
    const v2 = informe('mensual', '2027-03');
    expect(v2.versiones.map((x) => [x.version, x.corte])).toEqual([[2, '2027-04-05T16:00:00Z'], [1, '2027-04-02T15:00:00Z']]);
    expect(v2.informe!.contenido.credito).toMatchObject({ delMes: { creditoCentavos: 70_000 * P, pb: 7000 }, acumulado: { creditoCentavos: 175_000 * P, pb: 5833 } });
    expect(v2.informe!.contenido.credito.mediciones[2]).toMatchObject({ mes: '2027-03', version: 2 });
    expect(informe('mensual', '2027-03', 1).informe!.contenido).toEqual(v1.informe!.contenido);
    expect(filas().startsWith(guardado.slice(0, -1))).toBe(true);
    // En el historial: dos emisiones, con su versión.
    expect((b.db.prepare("SELECT despues FROM evento WHERE tipo = 'informe' ORDER BY rowid").all() as { despues: string }[]).map((e) => JSON.parse(e.despues) as Record<string, unknown>))
      .toMatchObject([{ accion: 'emitido', clase: 'mensual', periodo: '2027-03', version: 1, credito_pb: 5666, con_nota: true }, { accion: 'emitido', version: 2, credito_pb: 5833 }]);
  });

  it('T190 puerta de salida: el informe mensual concilia con las mediciones originales, aunque después se corrijan (5C)', () => {
    tresMeses();
    ord('emitirInforme', { tipo: 'mensual', periodo: '2027-03' });
    expect(informe('mensual', '2027-03').conciliacion).toMatchObject({ concilia: true, sumaCoincide: true, delMesCoincide: true, cambiaronDespues: [], medidosDespues: [] });
    // Conciliación a mano contra la tabla de mediciones: cada renglón del informe es su medición, y la suma es el acumulado.
    const c = informe('mensual', '2027-03').informe!.contenido.credito;
    const originales = b.db.prepare("SELECT mes, version, total_centavos AS t, credito_centavos AS c FROM medicion_credito WHERE mes <= '2027-03' ORDER BY mes").all() as { mes: string; version: number; t: number; c: number }[];
    expect(c.mediciones).toEqual(originales.map((o) => ({ mes: o.mes, version: o.version, totalCentavos: o.t, creditoCentavos: o.c })));
    expect(c.acumulado.totalCentavos).toBe(originales.reduce((s, o) => s + o.t, 0));
    expect(c.acumulado.creditoCentavos).toBe(originales.reduce((s, o) => s + o.c, 0));
    expect(c.acumulado.pb).toBe(Math.floor((170_000 * 10_000) / 300_000));
    // Se corrige marzo: la versión 1 del informe sigue conciliando con la medición que usó y avisa que marzo cambió.
    b.reloj.poner('2027-04-05T10:00');
    medir('2027-03', 70_000);
    const despues = informe('mensual', '2027-03').conciliacion!;
    expect(despues).toMatchObject({ concilia: true, cambiaronDespues: ['2027-03'], medidosDespues: [] });
    expect(despues.renglones[2]).toMatchObject({ mes: '2027-03', coincide: true, enInforme: { version: 1, creditoCentavos: 65_000 * P }, original: { creditoCentavos: 65_000 * P }, vigenteHoy: { version: 2, creditoCentavos: 70_000 * P } });
    expect(despues.suma).toEqual({ totalCentavos: 300_000 * P, creditoCentavos: 170_000 * P, pb: 5666 });
    // La versión 2 concilia con la medición corregida y ya no avisa nada.
    ord('emitirInforme', { tipo: 'mensual', periodo: '2027-03' });
    expect(informe('mensual', '2027-03').conciliacion).toMatchObject({ concilia: true, cambiaronDespues: [], suma: { creditoCentavos: 175_000 * P, pb: 5833 } });
    expect(informe('mensual', '2027-03', 1).conciliacion).toMatchObject({ concilia: true, cambiaronDespues: ['2027-03'] });
    // Un mes sin medición (5D): «sin medición»; si se mide después, se dice aparte.
    b.reloj.poner('2027-05-10T09:00');
    ord('emitirInforme', { tipo: 'mensual', periodo: '2027-04' });
    expect(informe('mensual', '2027-04').informe!.contenido.credito).toMatchObject({ delMes: null, mesesSinMedir: ['2027-04'], acumulado: { creditoCentavos: 175_000 * P } });
    medir('2027-04', 80_000);
    expect(informe('mensual', '2027-04').conciliacion).toMatchObject({ concilia: true, medidosDespues: ['2027-04'] });
    expect(informe('mensual', '2027-04').informe!.contenido.credito.delMes).toBeNull();
  });

  it('T191 un informe emitido no cambia aunque después se edite todo; emitir sin cambios no guarda otra versión; la base no deja tocarlo', () => {
    const obj = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Visitas a proveedores', indicador: 'Visitas hechas', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 120, corte: '2027-12-31' }).objetivoId;
    tresMeses();
    ord('registrarLectura', { objetivoId: obj, fecha: '2027-03-31', valor: 20 });
    const f = ord<ResultadoCapturar>('capturar', { texto: 'Llamar al taller', origen: 'manual' }).fichaId;
    ord('anotarTiempo', { dia: '2027-03-30', desde: '09:00', hasta: '10:30', categoria: 'trabajo' });
    const r = ord<ResultadoInforme>('emitirInforme', { tipo: 'mensual', periodo: '2027-03' });
    const guardado = filas(), contenido = informe('mensual', '2027-03').informe!.contenido;
    expect(contenido.objetivos).toEqual([{ nombre: 'Visitas a proveedores', fuente: 'manual', unidad: 'cantidad', meta: 120, actual: 20, proyectado: 80, alcanza: false, segunPlan: null, terminado: false, cierrePb: null, objetivoPb: null }]);
    expect(contenido.tiempo).toEqual({ realMin: 90, planeadoMin: null, diasConRegistro: 1 });
    // Emitir otra vez, sin que nada haya cambiado: no hay versión 2.
    expect(ord<ResultadoInforme>('emitirInforme', { tipo: 'mensual', periodo: '2027-03' })).toEqual({ informeId: r.informeId, tipo: 'mensual', periodo: '2027-03', version: 1, cambio: false });
    expect(filas()).toBe(guardado);

    // Después se edita de todo: mediciones, objetivo, fichas, tiempo, meta de crédito.
    b.reloj.poner('2027-04-20T09:00');
    medir('2027-01', 10_000); medir('2027-03', 99_000);
    ord('fijarMeta', { anio: 2027, objetivoPb: 8000, estimadoCentavos: 2_000_000 * P });
    ord('registrarLectura', { objetivoId: obj, fecha: '2027-04-19', valor: 70 });
    ord('completar', { fichaId: f, version: version(f), resultado: 'Listo' });
    ord('anotarTiempo', { dia: '2027-03-31', desde: '09:00', hasta: '12:00', categoria: 'trabajo' });
    expect(filas()).toBe(guardado);
    expect(informe('mensual', '2027-03').informe!.contenido).toEqual(contenido);
    // La base tampoco deja cambiarlo ni borrarlo.
    expect(() => b.db.prepare("UPDATE informe SET contenido = '{}' WHERE id = ?").run(r.informeId)).toThrow(/INFORME_INMUTABLE/);
    expect(() => b.db.prepare('DELETE FROM informe WHERE id = ?').run(r.informeId)).toThrow(/INFORME_INMUTABLE/);
    // La versión nueva trae lo de hoy; la 1 sigue ahí.
    expect(ord<ResultadoInforme>('emitirInforme', { tipo: 'mensual', periodo: '2027-03' })).toMatchObject({ version: 2, cambio: true });
    const nuevo = informe('mensual', '2027-03').informe!.contenido;
    expect(nuevo.credito).toMatchObject({ objetivoPb: 8000, delMes: { creditoCentavos: 99_000 * P }, acumulado: { creditoCentavos: 164_000 * P } });
    expect(nuevo.objetivos[0]).toMatchObject({ actual: 70 });
    expect(nuevo.tiempo).toEqual({ realMin: 270, planeadoMin: null, diasConRegistro: 2 });
    expect(informe('mensual', '2027-03', 1).informe!.contenido).toEqual(contenido);
    expect(JSON.parse(filas())).toHaveLength(2);
  });

  it('T192 pendientes del periodo (5F), indicadores iguales a los de «Rendimiento» y lo que no se emite (5G)', () => {
    // Febrero: uno creado, que se completa en marzo.
    b.reloj.poner('2027-02-10T09:00');
    const deFebrero = ord<ResultadoCapturar>('capturar', { texto: 'Pedir cotización', origen: 'manual' }).fichaId;
    // Marzo: cuatro creados; dos completados (uno de marzo y el de febrero), uno cancelado, uno abierto con el límite vencido.
    b.reloj.poner('2027-03-03T09:00');
    const [a, c, d, e] = ['Revisar contrato', 'Enviar lista', 'Llamar a compras', 'Confirmar visita'].map((texto) => ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId) as [string, string, string, string];
    ord('fijarLimite', { fichaId: e, version: version(e), limite: { tipo: 'dia', dia: '2027-03-20' } });
    b.reloj.poner('2027-03-15T09:00');
    ord('completar', { fichaId: a, version: version(a), resultado: 'Listo' });
    ord('completar', { fichaId: deFebrero, version: version(deFebrero), resultado: 'Listo' });
    ord('cancelar', { fichaId: c, version: version(c), motivo: 'Ya no hace falta' });
    b.reloj.poner('2027-04-02T09:00');
    ord('completar', { fichaId: d, version: version(d), resultado: 'Listo' });   // cerrado en abril: no cuenta en marzo
    ord('emitirInforme', { tipo: 'mensual', periodo: '2027-03' });
    const marzo = informe('mensual', '2027-03').informe!.contenido;
    expect(marzo.pendientes).toEqual({ creados: 4, completados: 2, cancelados: 1, abiertosAlCorte: 1, vencidosAlCorte: 1 });
    ord('emitirInforme', { tipo: 'mensual', periodo: '2027-02' });
    expect(informe('mensual', '2027-02').informe!.contenido.pendientes).toMatchObject({ creados: 1, completados: 0, cancelados: 0 });
    // Los seis indicadores del informe son los de «Rendimiento › Indicadores» de ese mes.
    const deRendimiento = (b.datos.consultas.indicadores({ tipo: 'mes', periodo: '2027-03' } as never) as DatosDeIndicadores).indicadores;
    expect(marzo.indicadores).toEqual([{ mes: '2027-03', valores: deRendimiento.map((i) => ({ clave: i.clave, numerador: i.numerador, denominador: i.denominador, pb: i.pb })) }]);
    expect(marzo.indicadores[0]!.valores).toHaveLength(6);
    // Sin compras medidas: «sin datos», no cero.
    expect(marzo.credito).toMatchObject({ delMes: null, acumulado: { totalCentavos: 0, creditoCentavos: 0, pb: null }, mesesSinMedir: ['2027-01', '2027-02', '2027-03'] });
    expect(marzo.tiempo).toEqual({ realMin: null, planeadoMin: null, diasConRegistro: 0 });

    // 5G: lo que no se emite no deja nada escrito.
    const guardado = filas();
    expect(codigoDe(() => ord('emitirInforme', { tipo: 'mensual', periodo: '2027-05' }))).toBe('PERIODO_FUTURO');
    expect(codigoDe(() => ord('emitirInforme', { tipo: 'anual', periodo: '2028' }))).toBe('PERIODO_FUTURO');
    expect(codigoDe(() => ord('emitirInforme', { tipo: 'mensual', periodo: '2027-13' }))).toBe('PERIODO_INVALIDO');
    expect(codigoDe(() => ord('emitirInforme', { tipo: 'mensual', periodo: '2027' }))).toBe('PERIODO_INVALIDO');
    expect(codigoDe(() => ord('emitirInforme', { tipo: 'anual', periodo: '2027-03' }))).toBe('PERIODO_INVALIDO');
    expect(codigoDe(() => ord('emitirInforme', { tipo: 'semanal', periodo: '2027-03-01' }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => ord('emitirInforme', { tipo: 'mensual', periodo: '2027-03', nota: 'x'.repeat(1001) }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => informe('mensual', '2027-13'))).toBe('PERIODO_INVALIDO');
    expect(codigoDe(() => informe('mensual', '2027-03', 9))).toBe('INFORME_NO_ENCONTRADO');
    expect(filas()).toBe(guardado);
    // El mes en curso sí se puede emitir: queda marcado como parcial.
    ord('emitirInforme', { tipo: 'mensual', periodo: '2027-04' });
    expect(informe('mensual').informe!.contenido).toMatchObject({ periodo: '2027-04', enCurso: true });
    expect(informe('mensual')).toMatchObject({ esActual: true, siguiente: null });
    expect(informe('mensual', '2027-06')).toMatchObject({ futuro: true, informe: null });
  });

  it('T193 informe anual (5E): doce meses, suma de lo medido, indicadores mes por mes; no se mezcla con el mensual ni con el semanal', () => {
    tresMeses();
    ord('generarResumen', {});
    ord('emitirInforme', { tipo: 'mensual', periodo: '2027-03' });
    const r = ord<ResultadoInforme>('emitirInforme', { tipo: 'anual', periodo: '2027' });
    expect(r).toMatchObject({ tipo: 'anual', periodo: '2027', version: 1, cambio: true });
    const anual = informe('anual', '2027');
    expect(anual).toMatchObject({ desde: '2027-01-01', hasta: '2027-12-31', esActual: true, anterior: '2026', siguiente: null, emitidos: [{ periodo: '2027', versiones: 1 }] });
    expect(anual.informe!.contenido).toMatchObject({ tipo: 'anual', periodo: '2027', enCurso: true });
    expect(anual.informe!.contenido.credito).toMatchObject({ delMes: null, mesesSinMedir: ['2027-04'], acumulado: { totalCentavos: 300_000 * P, creditoCentavos: 170_000 * P, pb: 5666 } });
    expect(anual.informe!.contenido.credito.mediciones.map((m) => m.mes)).toEqual(['2027-01', '2027-02', '2027-03']);
    expect(anual.informe!.contenido.indicadores.map((i) => i.mes)).toEqual(['2027-01', '2027-02', '2027-03', '2027-04']);
    expect(anual.conciliacion).toMatchObject({ concilia: true, delMesCoincide: true });
    // Cada tipo lleva su propia cuenta de versiones.
    expect(b.db.prepare('SELECT tipo, periodo, version FROM informe ORDER BY tipo, periodo').all()).toEqual([
      { tipo: 'anual', periodo: '2027', version: 1 }, { tipo: 'mensual', periodo: '2027-03', version: 1 }, { tipo: 'semanal', periodo: '2027-03-29', version: 1 }]);
    expect(informe('mensual', '2027-03').emitidos).toEqual([{ periodo: '2027-03', versiones: 1, corte: '2027-04-02T15:00:00Z' }]);
    // El año cerrado: emitido en enero de 2028 ya no está en curso y reclama los meses sin medir.
    b.reloj.poner('2028-01-05T09:00');
    ord('emitirInforme', { tipo: 'anual', periodo: '2027' });
    const cerrado = informe('anual', '2027');
    expect(cerrado.informe).toMatchObject({ version: 2 });
    expect(cerrado.informe!.contenido).toMatchObject({ enCurso: false });
    expect(cerrado.informe!.contenido.credito.mesesSinMedir).toHaveLength(9);
    expect(cerrado.informe!.contenido.indicadores).toHaveLength(12);
    expect(cerrado).toMatchObject({ esActual: false, siguiente: '2028' });
  });
});
