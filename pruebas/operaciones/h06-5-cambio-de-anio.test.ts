import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  Bandeja, Bitacora, CentroDeAvisos, CreditoDelAnio, DetalleFicha, Hoy, InformeDePeriodo, ListaDeFichas, ResultadoCapturar, ResultadoCerrarAnio, ResultadoInforme,
} from '../../src/compartido/tipos';
import { crearProgramador } from '../../src/principal/programador/programador';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H06.5 · Cambio de año: cerrar 2027 y abrir 2028. Condición de la historia: «Los abiertos siguen visibles, sin copia» (16.9).
// Casos de docs/CASOS-F06.md, sección 7. Datos ficticios (18.3). El reloj es el de Monterrey.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); b.reloj.poner('2027-01-04T09:00'); });
afterEach(() => { b.cerrar(); });

const P = 100;
const ord = <T,>(nombre: string, entrada: unknown, id = uuid()): T => b.datos.ordenar(nombre as never, id, entrada as never) as T;
const detalle = (fichaId: string): DetalleFicha => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const version = (fichaId: string): number => detalle(fichaId).ficha.version;
const anual = (periodo = '2027', v?: number): InformeDePeriodo => b.datos.consultas.informe({ tipo: 'anual', periodo, version: v } as never) as InformeDePeriodo;
const medir = (mes: string, credito: number, total = 100_000): unknown => ord('registrarMedicion', { mes, totalCentavos: total * P, creditoCentavos: credito * P, fuente: 'Reporte mensual (ficticio)' });
const tabla = (nombre: string): string => JSON.stringify(b.db.prepare(`SELECT * FROM ${nombre} ORDER BY 1, 2, 3`).all());
const cuenta = (sql: string): number => b.db.prepare(sql).pluck().get() as number;
/** Todas las tablas menos las únicas cuatro que un cierre de año puede tocar, más el historial y el registro de órdenes. */
const loDemas = (): string => JSON.stringify((b.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string }[])
  .map((t) => t.name).filter((t) => !['informe', 'cierre_anual', 'meta_credito', 'evento', 'operacion'].includes(t)).map((t) => [t, b.db.prepare(`SELECT * FROM ${t} ORDER BY 1, 2`).all()]));
const todo = (): string => JSON.stringify((b.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string }[])
  .map((t) => [t.name, b.db.prepare(`SELECT * FROM ${t.name} ORDER BY 1, 2`).all()]));
const lista = (planFecha: string, texto: string): string => {
  const f = ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
  ord('moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: `Avanzar: ${texto}`, planFecha } });
  return f;
};

interface Mundo { cerradas: string[]; vencida: string; planeada: string; enBandeja: string }
/** El caso 7A: meta 2027 de 70.00%, tres meses medidos, dos pendientes cerrados en 2027 y tres sin cerrar. El reloj queda en el 4 de enero de 2028. */
function mundo(): Mundo {
  ord('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 1_200_000 * P });
  b.reloj.poner('2027-02-02T09:00'); medir('2027-01', 50_000);
  b.reloj.poner('2027-03-02T09:00'); medir('2027-02', 55_000);
  b.reloj.poner('2027-04-02T09:00'); medir('2027-03', 65_000);
  const hecha = lista('2027-04-05', 'Pedir cotización de tarimas');
  ord('completar', { fichaId: hecha, version: version(hecha), resultado: 'Cotización recibida' });
  const cancelada = lista('2027-04-06', 'Visitar la bodega de Empaques Muestra');
  ord('cancelar', { fichaId: cancelada, version: version(cancelada), motivo: 'Ya no hace falta' });
  b.reloj.poner('2027-12-28T09:00');
  const vencida = lista('2027-12-29', 'Renovar el convenio de Llantas Muestra');
  ord('fijarLimite', { fichaId: vencida, version: version(vencida), limite: { tipo: 'dia', dia: '2027-12-31' } });
  const planeada = lista('2028-01-10', 'Negociar crédito con Aceros Ficticios');
  const enBandeja = ord<ResultadoCapturar>('capturar', { texto: 'Revisar el catálogo nuevo', origen: 'manual' }).fichaId;
  b.reloj.poner('2028-01-04T09:00');
  return { cerradas: [hecha, cancelada], vencida, planeada, enBandeja };
}

describe('H06.5 cambio de año', () => {
  it('T208 cerrar 2027 el 4 de enero de 2028 (caso 7A): los abiertos siguen siendo los mismos, sin copia; queda el informe, el cierre y la meta de 2028', () => {
    const m = mundo();
    const fichasAntes = tabla('ficha'), demasAntes = loDemas();
    const abiertasAntes = (b.datos.consultas.fichas({ grupo: 'abiertas' }) as ListaDeFichas).fichas;
    const bandejaAntes = (b.datos.consultas.bandeja(undefined) as Bandeja).fichas;
    const vencidaAntes = detalle(m.vencida).ficha;
    expect(cuenta('SELECT COUNT(*) FROM ficha')).toBe(5);

    // Antes de cerrar: la pantalla recuerda que 2027 ya terminó (también desde el informe del mes) y dice qué va a pasar.
    expect(anual().porCerrar).toBe(2027);
    expect((b.datos.consultas.informe({ tipo: 'mensual' } as never) as InformeDePeriodo).porCerrar).toBe(2027);
    expect(anual().cambioDeAnio).toEqual({
      anio: 2027, siguiente: 2028, terminado: true, desde: '2028-01-01', cierre: null, abiertos: 3, mesesMedidos: 3, meta: { objetivoPb: 7000 }, metaSiguiente: null,
    });

    const r = ord<ResultadoCerrarAnio>('cerrarAnio', { anio: 2027, nota: 'Cierre de 2027.' });
    expect(r).toMatchObject({ anio: 2027, siguiente: 2028, version: 1, informeNuevo: true, abiertos: 3, metaSiguiente: 'creada', objetivoPb: 7000 });

    // «Los abiertos siguen visibles, sin copia»: la tabla de pendientes es idéntica, byte por byte, y son cinco.
    expect(tabla('ficha')).toBe(fichasAntes);
    expect(cuenta('SELECT COUNT(*) FROM ficha')).toBe(5);
    expect(loDemas()).toBe(demasAntes);
    expect((b.datos.consultas.fichas({ grupo: 'abiertas' }) as ListaDeFichas).fichas).toEqual(abiertasAntes);
    expect((b.datos.consultas.fichas({ grupo: 'abiertas' }) as ListaDeFichas).fichas.map((f) => f.id).sort()).toEqual([m.vencida, m.planeada].sort());
    expect((b.datos.consultas.bandeja(undefined) as Bandeja).fichas).toEqual(bandejaAntes);
    expect((b.datos.consultas.bandeja(undefined) as Bandeja).fichas.map((f) => f.id)).toEqual([m.enBandeja]);
    // El límite original no cambia y el vencido sigue en «Intervén ahora», una sola vez.
    expect(detalle(m.vencida).ficha).toEqual(vencidaAntes);
    expect(detalle(m.vencida).ficha).toMatchObject({ limiteTipo: 'dia', limiteOriginal: '2027-12-31', limiteVigente: '2027-12-31' });
    const hoy = b.datos.consultas.hoy(undefined) as Hoy;
    expect(hoy.hoy).toBe('2028-01-04');
    expect(hoy.intervenir.map((x) => x.ficha.id)).toEqual([m.vencida]);
    // Ningún pendiente recibió un renglón en su historial por el cierre.
    expect(cuenta("SELECT COUNT(*) FROM evento WHERE ficha_id IS NOT NULL AND ocurrido_en >= '2028-01-01'")).toBe(0);

    // El informe anual: versión 1, del periodo cerrado, con el crédito del caso 5A y lo que faltó por medir.
    const i = anual();
    expect(i.informe).toMatchObject({ id: r.informeId, version: 1, corte: '2028-01-04T15:00:00Z' });
    expect(i.informe!.contenido).toMatchObject({ tipo: 'anual', periodo: '2027', enCurso: false, nota: 'Cierre de 2027.' });
    expect(i.informe!.contenido.credito.acumulado).toMatchObject({ totalCentavos: 300_000 * P, creditoCentavos: 170_000 * P, pb: 5666 });
    expect(i.informe!.contenido.credito.mesesSinMedir).toEqual(['2027-04', '2027-05', '2027-06', '2027-07', '2027-08', '2027-09', '2027-10', '2027-11', '2027-12']);
    expect(i.conciliacion).toMatchObject({ concilia: true });
    // El cierre y el año que se abre.
    expect(i.cambioDeAnio).toEqual({
      anio: 2027, siguiente: 2028, terminado: true, desde: '2028-01-01', cierre: { cerradoEn: '2028-01-04T15:00:00Z', informeId: r.informeId, version: 1 },
      abiertos: 3, mesesMedidos: 3, meta: { objetivoPb: 7000 }, metaSiguiente: { objetivoPb: 7000, estimadoCentavos: null },
    });
    expect(b.db.prepare('SELECT anio, cerrado_en, informe_id FROM cierre_anual').all()).toEqual([{ anio: 2027, cerrado_en: '2028-01-04T15:00:00Z', informe_id: r.informeId }]);
    expect(b.db.prepare('SELECT anio, objetivo_pb, estimado_centavos FROM meta_credito ORDER BY anio').all()).toEqual([
      { anio: 2027, objetivo_pb: 7000, estimado_centavos: 1_200_000 * P }, { anio: 2028, objetivo_pb: 7000, estimado_centavos: null },
    ]);
    expect((b.datos.consultas.credito({ anio: 2028 }) as CreditoDelAnio).meta).toMatchObject({ fijada: true, objetivoPb: 7000, estimadoCentavos: null });
    // Ya no hay nada que recordar; y 2028 todavía no se puede cerrar ni tiene cierre.
    expect(anual().porCerrar).toBeNull();
    expect((b.datos.consultas.informe({ tipo: 'mensual' } as never) as InformeDePeriodo).porCerrar).toBeNull();
    expect(anual('2028').cambioDeAnio).toMatchObject({ anio: 2028, terminado: false, desde: '2029-01-01', cierre: null, abiertos: 3 });
    // El informe mensual no trae cierre de año.
    expect((b.datos.consultas.informe({ tipo: 'mensual', periodo: '2027-12' } as never) as InformeDePeriodo).cambioDeAnio).toBeNull();

    // Historial: tres renglones del programa (informe, meta de 2028 y cierre), ninguno en un pendiente.
    const nuevos = b.db.prepare("SELECT tipo, ficha_id, despues FROM evento WHERE ocurrido_en >= '2028-01-01' ORDER BY id").all() as { tipo: string; ficha_id: string | null; despues: string }[];
    expect(nuevos.map((e) => [e.tipo, e.ficha_id])).toEqual([['informe', null], ['meta_credito', null], ['cierre_anual', null]]);
    expect(JSON.parse(nuevos[1]!.despues)).toEqual({ anio: 2028, objetivo_pb: 7000, estimado_centavos: null, por: 'cierre_anual' });
    expect(JSON.parse(nuevos[2]!.despues)).toEqual({
      accion: 'cerrado', anio: 2027, siguiente: 2028, informe_id: r.informeId, version: 1, informe_nuevo: true, abiertos: 3, meta_siguiente: 'creada', objetivo_pb: 7000,
    });
    const bit = b.datos.consultas.bitacora({ grupo: 'plan' } as never) as Bitacora;
    expect(bit.eventos.slice(0, 2).map((e) => e.tipo)).toEqual(['cierre_anual', 'informe']);
  });

  it('T209 lo que no se puede (caso 7B): año en curso, año futuro, cerrar dos veces y años fuera de rango; un rechazo no deja nada', () => {
    mundo();
    // El 31 de diciembre a las 23:30 de Monterrey ya es 1 de enero en UTC: cuenta el día local, todavía no termina.
    b.reloj.poner('2027-12-31T23:30');
    let antes = todo();
    expect(codigoDe(() => ord('cerrarAnio', { anio: 2027 }))).toBe('ANIO_EN_CURSO');
    expect(anual().cambioDeAnio).toMatchObject({ terminado: false, desde: '2028-01-01', cierre: null });
    // Un minuto después de la medianoche local ya se puede; el año en curso y el que viene, no.
    b.reloj.poner('2028-01-01T00:01');
    expect(anual().cambioDeAnio).toMatchObject({ terminado: true, cierre: null });
    expect(codigoDe(() => ord('cerrarAnio', { anio: 2028 }))).toBe('ANIO_EN_CURSO');
    expect(codigoDe(() => ord('cerrarAnio', { anio: 2029 }))).toBe('ANIO_EN_CURSO');
    for (const anio of [1999, 2101, 0, -1]) expect(codigoDe(() => ord('cerrarAnio', { anio }))).toBe('ANIO_INVALIDO');
    // Entradas mal formadas: no pasan de la puerta.
    for (const entrada of [{ anio: 2027.5 }, { anio: '2027' }, {}, { anio: 2027, otro: 1 }, { anio: 2027, nota: 'x'.repeat(2001) }]) expect(codigoDe(() => ord('cerrarAnio', entrada))).toBe('ENTRADA_INVALIDA');
    expect(todo()).toBe(antes);
    expect(cuenta('SELECT COUNT(*) FROM cierre_anual')).toBe(0);
    expect(cuenta("SELECT COUNT(*) FROM informe WHERE tipo = 'anual'")).toBe(0);

    // Se cierra una vez. La segunda se rechaza y no deja nada: ni informe, ni cierre, ni meta.
    const id = uuid();
    const r = ord<ResultadoCerrarAnio>('cerrarAnio', { anio: 2027 }, id);
    expect(r).toMatchObject({ version: 1, informeNuevo: true });
    // Repetir la MISMA orden (doble clic, reintento) devuelve lo mismo y no guarda dos veces.
    expect(ord<ResultadoCerrarAnio>('cerrarAnio', { anio: 2027 }, id)).toEqual(r);
    expect(cuenta('SELECT COUNT(*) FROM cierre_anual')).toBe(1);
    b.reloj.poner('2028-01-05T09:00');
    antes = todo();
    expect(codigoDe(() => ord('cerrarAnio', { anio: 2027 }))).toBe('ANIO_YA_CERRADO');
    expect(codigoDe(() => ord('cerrarAnio', { anio: 2027, nota: 'Otra vez' }))).toBe('ANIO_YA_CERRADO');
    expect(todo()).toBe(antes);
    // La base tampoco deja cambiar ni borrar un cierre.
    expect(() => b.db.prepare("UPDATE cierre_anual SET cerrado_en = '2030-01-01T00:00:00Z'").run()).toThrow(/CIERRE_ANUAL_INMUTABLE/);
    expect(() => b.db.prepare('DELETE FROM cierre_anual').run()).toThrow(/CIERRE_ANUAL_INMUTABLE/);
    expect(todo()).toBe(antes);
    // Un año atrasado se puede cerrar después: 2026, sin meta ni mediciones.
    const viejo = ord<ResultadoCerrarAnio>('cerrarAnio', { anio: 2026 });
    expect(viejo).toMatchObject({ anio: 2026, siguiente: 2027, version: 1, metaSiguiente: 'ya_estaba', objetivoPb: null });
    expect(b.db.prepare('SELECT anio FROM cierre_anual ORDER BY anio').pluck().all()).toEqual([2026, 2027]);
  });

  it('T210 la meta del año que se abre (caso 7C): se prepara igual, no se toca la que ya existe y no se inventa', () => {
    // 2028 ya tenía su propia meta: no se toca.
    ord('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 1_200_000 * P });
    ord('fijarMeta', { anio: 2028, objetivoPb: 8000, estimadoCentavos: 2_000_000 * P });
    b.reloj.poner('2028-01-04T09:00');
    const metas = tabla('meta_credito');
    expect(anual().cambioDeAnio).toMatchObject({ meta: { objetivoPb: 7000 }, metaSiguiente: { objetivoPb: 8000, estimadoCentavos: 2_000_000 * P } });
    expect(ord<ResultadoCerrarAnio>('cerrarAnio', { anio: 2027 })).toMatchObject({ metaSiguiente: 'ya_estaba', objetivoPb: null });
    expect(tabla('meta_credito')).toBe(metas);
    expect(cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'meta_credito' AND ocurrido_en >= '2028-01-01'")).toBe(0);

    // 2028 tiene meta y 2029 no: al cerrar 2028 se prepara 2029 con el 80.00% y sin estimado.
    b.reloj.poner('2029-01-03T09:00');
    expect(ord<ResultadoCerrarAnio>('cerrarAnio', { anio: 2028 })).toMatchObject({ siguiente: 2029, metaSiguiente: 'creada', objetivoPb: 8000 });
    expect(b.db.prepare('SELECT objetivo_pb, estimado_centavos FROM meta_credito WHERE anio = 2029').get()).toEqual({ objetivo_pb: 8000, estimado_centavos: null });
    // La meta preparada se completa después con la orden de siempre.
    ord('fijarMeta', { anio: 2029, objetivoPb: 8000, estimadoCentavos: 3_000_000 * P });
    expect((b.datos.consultas.credito({ anio: 2029 }) as CreditoDelAnio).meta).toMatchObject({ fijada: true, objetivoPb: 8000, estimadoCentavos: 3_000_000 * P });
  });

  it('T210 bis sin meta en el año que se cierra no se inventa ninguna para el siguiente', () => {
    // Programa recién instalado, sin nada del año pasado: no se recuerda ningún cierre. Tampoco durante el año en curso.
    expect(anual().porCerrar).toBeNull();
    b.reloj.poner('2028-01-04T09:00');
    expect(anual().porCerrar).toBeNull();
    ord('capturar', { texto: 'Pendiente capturado ya en 2028', origen: 'manual' });
    expect(anual().porCerrar).toBeNull();
    expect(anual().cambioDeAnio).toMatchObject({ meta: null, metaSiguiente: null, abiertos: 1, mesesMedidos: 0 });
    expect(ord<ResultadoCerrarAnio>('cerrarAnio', { anio: 2027 })).toMatchObject({ metaSiguiente: 'sin_meta', objetivoPb: null, abiertos: 1, version: 1 });
    expect(cuenta('SELECT COUNT(*) FROM meta_credito')).toBe(0);
    expect(anual().cambioDeAnio).toMatchObject({ cierre: { version: 1 }, meta: null, metaSiguiente: null });
  });

  it('T211 después de cerrar (caso 7D): se puede medir diciembre y emitir la versión 2; el cierre sigue con la versión 1 y ningún pendiente cambia', () => {
    const m = mundo();
    // Ya había un informe anual idéntico emitido unos minutos antes: el cierre se queda con ese, no guarda otro igual.
    const previo = ord<ResultadoInforme>('emitirInforme', { tipo: 'anual', periodo: '2027' });
    b.reloj.poner('2028-01-04T09:30');
    const r = ord<ResultadoCerrarAnio>('cerrarAnio', { anio: 2027 });
    expect(r).toMatchObject({ informeId: previo.informeId, version: 1, informeNuevo: false });
    expect(cuenta("SELECT COUNT(*) FROM informe WHERE tipo = 'anual'")).toBe(1);
    expect(anual().cambioDeAnio!.cierre).toEqual({ cerradoEn: '2028-01-04T15:30:00Z', informeId: previo.informeId, version: 1 });
    const v1 = JSON.stringify(anual('2027', 1).informe);

    // El 10 de enero se mide diciembre y se emite otra versión. El cierre no se mueve.
    b.reloj.poner('2028-01-10T09:00');
    const fichas = tabla('ficha');
    medir('2027-12', 90_000);
    const v2 = ord<ResultadoInforme>('emitirInforme', { tipo: 'anual', periodo: '2027' });
    expect(v2).toMatchObject({ version: 2, cambio: true });
    expect(anual().informe).toMatchObject({ version: 2 });
    expect(anual().informe!.contenido.credito.acumulado).toMatchObject({ totalCentavos: 400_000 * P, creditoCentavos: 260_000 * P, pb: 6500 });
    expect(anual().cambioDeAnio).toMatchObject({ cierre: { cerradoEn: '2028-01-04T15:30:00Z', informeId: previo.informeId, version: 1 }, mesesMedidos: 4 });
    // La versión del cierre es la misma foto y su conciliación avisa lo que se midió después.
    expect(JSON.stringify(anual('2027', 1).informe)).toBe(v1);
    expect(anual('2027', 1).conciliacion).toMatchObject({ concilia: true, medidosDespues: ['2027-12'] });
    expect(tabla('ficha')).toBe(fichas);

    // T24 otra vez, ahora con el año cerrado: el programa revisa cada día y el pendiente vencido sigue visible, uno solo, con su límite original.
    const prog = crearProgramador({
      datos: b.datos, mostrar: (a, s) => s.resultado(a.avisoIds, 'enviado'), retirar: () => undefined,
      abrirFicha: () => undefined, abrirAvisos: () => undefined, alCambiar: () => undefined,
      textos: { numero: (n) => `P-${n}`, motivos: { revision_exigible: 'x', promesa_incumplida: 'x', limite_vencido: 'x' }, varios: () => 'x', repasoTitulo: 'x', repaso: () => 'x' },
    });
    for (const dia of ['2028-01-11T09:00', '2028-01-12T09:00']) { b.reloj.poner(dia); prog.revisar(); }
    expect(cuenta('SELECT COUNT(*) FROM ficha')).toBe(5);
    expect((b.datos.consultas.fichas({ grupo: 'abiertas' }) as ListaDeFichas).fichas.map((f) => f.id).sort()).toEqual([m.vencida, m.planeada].sort());
    expect(detalle(m.vencida).ficha).toMatchObject({ limiteTipo: 'dia', limiteOriginal: '2027-12-31', limiteVigente: '2027-12-31' });
    expect((b.datos.consultas.hoy(undefined) as Hoy).intervenir.map((x) => [x.ficha.id, x.motivos.map((k) => k.motivo)])).toContainEqual([m.vencida, ['limite_vencido']]);
    expect((b.datos.consultas.avisos(undefined) as CentroDeAvisos).avisos.filter((a) => a.motivo === 'limite_vencido')).toHaveLength(1);
    // Y se sigue trabajando normal: el pendiente planeado se completa en 2028.
    ord('completar', { fichaId: m.planeada, version: version(m.planeada), resultado: 'Crédito a 30 días' });
    expect(detalle(m.planeada).ficha.estado).toBe('completada');
  });
});
