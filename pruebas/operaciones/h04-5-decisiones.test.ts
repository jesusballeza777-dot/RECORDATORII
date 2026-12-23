import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  Bitacora, CentroDeAvisos, DecisionDetalle, Decisiones, DecisionesDeFicha, DetalleFicha, ObjetivoDetalle, ProyectoDetalle, ResultadoCapturar, ResultadoDecision,
  ResultadoObjetivo, ResultadoProyecto,
} from '../../src/compartido/tipos';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H04.5 · Decisión con fecha de evaluación. Aceptación (16.7): «Crea una revisión que recuerda evaluarla». Datos ficticios.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown, id = uuid()) => b.datos.ordenar(nombre as never, id, entrada as never) as T;
const decisiones = () => b.datos.consultas.decisiones(undefined) as Decisiones;
const decision = (decisionId: string) => b.datos.consultas.decision({ decisionId }) as DecisionDetalle;
const deFicha = (fichaId: string) => b.datos.consultas.decisionesDeFicha({ fichaId }) as DecisionesDeFicha;
const ficha = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const avisos = () => (b.datos.consultas.avisos(undefined as never) as CentroDeAvisos).avisos;
const cuenta = (sql: string, ...p: unknown[]) => b.db.prepare(sql).pluck().get(...p) as number;
const BUENA = { problema: 'El proveedor solo vende de contado', decision: 'Comprar con otro que da 30 días', razon: 'Libera efectivo', evaluarEl: '2027-02-15' };
const registrar = (extra: Record<string, unknown> = {}) => ord<ResultadoDecision>('registrarDecision', { ...BUENA, ...extra });

describe('H04.5 decisiones', () => {
  it('T83 registrar una decisión crea su ficha-recordatorio, lista para el día de evaluar, con una revisión a la hora en que empieza la jornada', () => {
    expect(decisiones()).toMatchObject({ disponible: true, pendientes: [], evaluadas: [] });
    // Rechazos: nada se guarda (ni decisión, ni ficha, ni revisión).
    expect(codigoDe(() => registrar({ problema: '  ' }))).toBe('FALTA_PROBLEMA');
    expect(codigoDe(() => registrar({ decision: '' }))).toBe('FALTA_DECISION');
    expect(codigoDe(() => registrar({ razon: ' ' }))).toBe('FALTA_RAZON');
    expect(codigoDe(() => registrar({ evaluarEl: '2027-02-30' }))).toBe('FECHA_INVALIDA');
    expect(codigoDe(() => registrar({ evaluarEl: '2027-01-04' }))).toBe('EVALUAR_ANTES_DE_DECIDIR');
    expect(codigoDe(() => registrar({ tomadaEl: '2026-12-01', evaluarEl: '2027-01-04' }))).toBe('EVALUACION_PASADA');
    expect(codigoDe(() => registrar({ tomadaEl: '2027-01-05' }))).toBe('DECISION_EN_EL_FUTURO');
    expect(codigoDe(() => registrar({ objetivoId: uuid() }))).toBe('OBJETIVO_NO_ENCONTRADO');
    expect(codigoDe(() => registrar({ proyectoId: uuid() }))).toBe('PROYECTO_NO_ENCONTRADO');
    expect(codigoDe(() => registrar({ sobreFichaId: uuid() }))).toBe('NO_ENCONTRADA');
    expect([cuenta('SELECT COUNT(*) FROM decision'), cuenta('SELECT COUNT(*) FROM ficha'), cuenta('SELECT COUNT(*) FROM revision')]).toEqual([0, 0, 0]);

    const id = uuid();
    const r = registrar({ alternativas: 'Pagar de contado con descuento', resultadoEsperado: 'Subir el crédito al 70 %' });
    expect(r).toMatchObject({ numero: 1, version: 1, cambio: true, fichaCerrada: false });
    // La misma orden repetida no crea otra.
    const dos = ord<ResultadoDecision>('registrarDecision', { ...BUENA, decision: 'Negociar con el mismo proveedor' }, id);
    expect(ord<ResultadoDecision>('registrarDecision', { ...BUENA, decision: 'Negociar con el mismo proveedor' }, id)).toEqual(dos);
    expect(dos.numero).toBe(2);
    expect(cuenta('SELECT COUNT(*) FROM decision')).toBe(2);

    const d = decision(r.decisionId).decision;
    expect(d).toMatchObject({
      numero: 1, version: 1, problema: BUENA.problema, alternativas: 'Pagar de contado con descuento', decision: BUENA.decision, razon: BUENA.razon,
      resultadoEsperado: 'Subir el crédito al 70 %', tomadaEl: '2027-01-04', evaluarEl: '2027-02-15', valoracion: null, aprendizaje: null, evaluadaEn: null,
      momento: 'a_tiempo', dias: 42, sobreFicha: null, objetivo: null, proyecto: null,
    });
    // El recordatorio: una ficha de verdad, lista (no pasa por la Bandeja), planeada para ese día.
    expect(d.recordatorio).toMatchObject({ id: r.fichaId, numero: 1, estado: 'lista', abierta: true });
    const f = ficha(r.fichaId!);
    expect(f.ficha).toMatchObject({
      numero: 1, estado: 'lista', titulo: 'Evaluar la decisión D-001: Comprar con otro que da 30 días', siguienteAccion: 'Anotar cómo salió y qué se aprendió', planFecha: '2027-02-15',
    });
    // «Crea una revisión que recuerda evaluarla»: el 15 de febrero a las 09:00 de Monterrey (15:00 UTC).
    expect(f.revisiones).toMatchObject([{ motivo: 'manual', venceEn: '2027-02-15T15:00:00Z' }]);
    expect(f.historial.map((e) => e.tipo).sort()).toEqual(['capturada', 'revision']);
    expect(f.historial.find((e) => e.tipo === 'capturada')).toMatchObject({ actor: 'sistema', despues: { decision_id: r.decisionId, decision: 'D-001', plan_fecha: '2027-02-15' } });
    // La ficha sabe qué decisión recuerda.
    expect(deFicha(r.fichaId!)).toMatchObject({ disponible: true, recuerda: { id: r.decisionId, numero: 1 }, nacidas: [] });

    // Antes de su día no avisa; el día de evaluar, a las 09:00, sí.
    b.reloj.poner('2027-02-15T08:59');
    ord('revisarReloj', {});
    expect(avisos().filter((a) => a.fichaId === r.fichaId)).toEqual([]);
    b.reloj.poner('2027-02-15T09:00');
    ord('revisarReloj', {});
    expect(avisos().filter((a) => a.fichaId === r.fichaId)).toMatchObject([{ numero: 1, motivo: 'revision_exigible' }]);
    expect(decision(r.decisionId).decision).toMatchObject({ momento: 'toca', dias: 0 });
    // En la lista: sin evaluar, la que toca antes va arriba (las dos tocan el mismo día: por folio).
    expect(decisiones().pendientes.map((x) => x.numero)).toEqual([1, 2]);
    // El historial de la decisión y la Bitácora (grupo «Plan») lo cuentan.
    expect(decision(r.decisionId).historial.map((e) => `${e.tipo}:${String((e.despues as Record<string, unknown>).accion ?? '')}`)).toEqual(['decision:registrada', 'revision:', 'capturada:']);
    const bit = b.datos.consultas.bitacora({ grupo: 'plan' }) as Bitacora;
    expect(bit.eventos.filter((e) => e.tipo === 'decision')).toHaveLength(2);
  });

  it('T84 evaluar una decisión pide qué se aprendió, completa su recordatorio y la deja como registro: ya no cambia', () => {
    const r = registrar();
    expect(codigoDe(() => ord('evaluarDecision', { decisionId: r.decisionId, version: 1, valoracion: 'funciono', aprendizaje: '   ' }))).toBe('FALTA_APRENDIZAJE');
    expect(codigoDe(() => ord('evaluarDecision', { decisionId: r.decisionId, version: 2, valoracion: 'funciono', aprendizaje: 'Algo' }))).toBe('CONFLICTO_VERSION');
    expect(codigoDe(() => ord('evaluarDecision', { decisionId: uuid(), version: 1, valoracion: 'funciono', aprendizaje: 'Algo' }))).toBe('DECISION_NO_ENCONTRADA');
    expect(decision(r.decisionId).decision).toMatchObject({ version: 1, evaluadaEn: null });
    expect(ficha(r.fichaId!).ficha.estado).toBe('lista');

    // Se evalúa tres días después de su fecha.
    b.reloj.poner('2027-02-18T10:00');
    ord('revisarReloj', {});
    expect(avisos().filter((a) => a.fichaId === r.fichaId)).toHaveLength(1);
    const e = ord<ResultadoDecision>('evaluarDecision', { decisionId: r.decisionId, version: 1, valoracion: 'a_medias', aprendizaje: '  El crédito llegó, pero un mes tarde.  ' });
    expect(e).toMatchObject({ version: 2, cambio: true, fichaId: r.fichaId, fichaCerrada: true });
    const d = decision(r.decisionId);
    expect(d.decision).toMatchObject({ version: 2, valoracion: 'a_medias', aprendizaje: 'El crédito llegó, pero un mes tarde.', evaluadaEn: '2027-02-18T16:00:00Z', momento: 'evaluada',
      recordatorio: { estado: 'completada', abierta: false } });
    // El recordatorio quedó completado con el aprendizaje como resultado; su revisión y su aviso se apagaron.
    const f = ficha(r.fichaId!);
    expect(f.ficha).toMatchObject({ estado: 'completada', resultadoReal: 'Funcionó a medias. El crédito llegó, pero un mes tarde.' });
    expect(f.revisiones).toEqual([]);
    expect(avisos().filter((a) => a.fichaId === r.fichaId)).toEqual([]);
    expect(d.historial[0]).toMatchObject({ tipo: 'decision', despues: { accion: 'evaluada', valoracion: 'a_medias', dias: 3, recordatorio: 1, recordatorio_cerrado: true } });
    expect(decisiones()).toMatchObject({ pendientes: [], evaluadas: [{ id: r.decisionId }] });

    // Ya es registro: ni se evalúa otra vez ni se edita. La base tampoco lo permite, ni borrarla.
    expect(codigoDe(() => ord('evaluarDecision', { decisionId: r.decisionId, version: 2, valoracion: 'funciono', aprendizaje: 'Otra' }))).toBe('DECISION_EVALUADA');
    expect(codigoDe(() => ord('editarDecision', { decisionId: r.decisionId, version: 2, razon: 'Otra razón' }))).toBe('DECISION_EVALUADA');
    expect(() => b.db.prepare('UPDATE decision SET razon = ?, version = version + 1 WHERE id = ?').run('x', r.decisionId)).toThrow('DECISION_EVALUADA');
    expect(() => b.db.prepare('DELETE FROM decision WHERE id = ?').run(r.decisionId)).toThrow('DECISION_NO_SE_BORRA');
    expect(decision(r.decisionId).decision).toMatchObject({ version: 2, razon: BUENA.razon });

    // Se puede evaluar antes de su día: el recordatorio se completa igual.
    const pronto = registrar({ decision: 'Pedir carta de crédito', evaluarEl: '2027-06-30' });
    ord('evaluarDecision', { decisionId: pronto.decisionId, version: 1, valoracion: 'funciono', aprendizaje: 'Respondieron en una semana.' });
    expect(decision(pronto.decisionId).historial[0]).toMatchObject({ despues: { accion: 'evaluada', dias: -132 } });
    expect(ficha(pronto.fichaId!).ficha.estado).toBe('completada');
    // La más reciente, arriba.
    expect(decisiones().evaluadas.map((x) => x.numero)).toEqual([2, 1]);
  });

  it('T85 cambiar el día de evaluar mueve el recordatorio: la misma ficha si sigue abierta, una nueva si ya se había cerrado', () => {
    const r = registrar();
    // Sin cambios: no se guarda nada.
    expect(ord<ResultadoDecision>('editarDecision', { decisionId: r.decisionId, version: 1, razon: BUENA.razon })).toMatchObject({ version: 1, cambio: false });
    expect(codigoDe(() => ord('editarDecision', { decisionId: r.decisionId, version: 1, evaluarEl: '2027-01-04' }))).toBe('EVALUAR_ANTES_DE_DECIDIR');
    expect(codigoDe(() => ord('editarDecision', { decisionId: r.decisionId, version: 1, decision: ' ' }))).toBe('FALTA_DECISION');
    expect(codigoDe(() => ord('editarDecision', { decisionId: r.decisionId, version: 3, razon: 'Otra' }))).toBe('CONFLICTO_VERSION');

    // Cambia el día y el texto: la misma ficha se mueve de día, cambia de título y su revisión se sustituye.
    const e = ord<ResultadoDecision>('editarDecision', { decisionId: r.decisionId, version: 1, evaluarEl: '2027-03-01', decision: 'Comprar con otro que da 45 días', alternativas: 'Seguir de contado' });
    expect(e).toMatchObject({ version: 2, cambio: true, fichaId: r.fichaId });
    let f = ficha(r.fichaId!);
    expect(f.ficha).toMatchObject({ estado: 'lista', planFecha: '2027-03-01', titulo: 'Evaluar la decisión D-001: Comprar con otro que da 45 días', version: 2 });
    expect(f.revisiones).toMatchObject([{ motivo: 'manual', venceEn: '2027-03-01T15:00:00Z' }]);
    expect(cuenta("SELECT COUNT(*) FROM revision WHERE ficha_id = ? AND estado = 'sustituida'", r.fichaId)).toBe(1);
    expect(decision(r.decisionId).historial[0]).toMatchObject({
      tipo: 'decision', antes: { evaluar_el: '2027-02-15', decision: BUENA.decision, alternativas: null },
      despues: { accion: 'editada', evaluar_el: '2027-03-01', decision: 'Comprar con otro que da 45 días', alternativas: 'Seguir de contado' },
    });
    // Solo cambia un texto que no es la decisión: la ficha no se toca.
    ord('editarDecision', { decisionId: r.decisionId, version: 2, razon: 'Libera efectivo para nómina' });
    expect(ficha(r.fichaId!).ficha.version).toBe(2);

    // Francisco cancela la ficha-recordatorio: la decisión sigue sin evaluar, pero sin quien la recuerde.
    ord('cancelar', { fichaId: r.fichaId, version: 2, motivo: 'Se me fue el dedo' });
    expect(decision(r.decisionId).decision).toMatchObject({ evaluadaEn: null, recordatorio: { estado: 'cancelada', abierta: false } });
    // Al cambiar el día nace un recordatorio nuevo.
    const n = ord<ResultadoDecision>('editarDecision', { decisionId: r.decisionId, version: 3, evaluarEl: '2027-03-15' });
    expect(n.fichaId).not.toBe(r.fichaId);
    f = ficha(n.fichaId!);
    expect(f.ficha).toMatchObject({ numero: 2, estado: 'lista', planFecha: '2027-03-15' });
    expect(f.revisiones).toMatchObject([{ venceEn: '2027-03-15T15:00:00Z' }]);
    expect(decision(r.decisionId).decision.recordatorio).toMatchObject({ id: n.fichaId, numero: 2, abierta: true });
    expect(decision(r.decisionId).historial.find((x) => x.tipo === 'decision')).toMatchObject({ despues: { accion: 'editada', recordatorio: 2 } });
    // La ficha vieja ya no es el recordatorio; la nueva sí.
    expect(deFicha(r.fichaId!).recuerda).toBeNull();
    expect(deFicha(n.fichaId!).recuerda).toMatchObject({ id: r.decisionId });
    expect(ficha(r.fichaId!).ficha.estado).toBe('cancelada');
  });

  it('T86 una decisión puede nacer en una ficha y servir a un objetivo y a un proyecto: los tres la muestran y la ficha lo cuenta en su historial', () => {
    const o = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Compras a crédito al 70 %', indicador: 'Pasos cumplidos', unidad: 'porcentaje', fuente: 'hitos', corte: '2027-06-30' }).objetivoId;
    const p = ord<ResultadoProyecto>('crearProyecto', { nombre: 'Crédito con Llantas Muestra', objetivoId: o }).proyectoId;
    const origen = ord<ResultadoCapturar>('capturar', { texto: 'Llantas Muestra pide pago de contado', origen: 'manual' }).fichaId;
    const r = registrar({ sobreFichaId: origen, objetivoId: o, proyectoId: p });
    expect(decision(r.decisionId).decision).toMatchObject({
      sobreFicha: { id: origen, numero: 1, titulo: 'Llantas Muestra pide pago de contado' }, objetivo: { id: o, nombre: 'Compras a crédito al 70 %' }, proyecto: { id: p, nombre: 'Crédito con Llantas Muestra' },
      recordatorio: { numero: 2 },
    });
    // La ficha de origen no cambia (misma versión), pero su historial dice que ahí nació una decisión.
    const f = ficha(origen);
    expect(f.ficha).toMatchObject({ version: 1, estado: 'bandeja' });
    expect(f.historial.find((e) => e.tipo === 'decision')).toMatchObject({ despues: { accion: 'registrada', numero: 1, decision: BUENA.decision, recordatorio: 2 } });
    expect(deFicha(origen)).toMatchObject({ recuerda: null, nacidas: [{ id: r.decisionId }] });
    // El objetivo y el proyecto la listan, y sus historiales la cuentan.
    const od = b.datos.consultas.objetivo({ objetivoId: o }) as ObjetivoDetalle, pd = b.datos.consultas.proyecto({ proyectoId: p }) as ProyectoDetalle;
    expect(od.decisiones.map((d) => d.id)).toEqual([r.decisionId]);
    expect(pd.decisiones.map((d) => d.id)).toEqual([r.decisionId]);
    expect(od.historial.some((e) => e.tipo === 'decision')).toBe(true);
    expect(pd.historial.some((e) => e.tipo === 'decision')).toBe(true);
    // La ficha-recordatorio no se liga sola al plan: no infla la cuenta de fichas del proyecto.
    expect(pd.proyecto.fichas.total).toBe(0);

    // Evaluarla también queda en el historial de la ficha donde nació.
    ord('evaluarDecision', { decisionId: r.decisionId, version: 1, valoracion: 'no_funciono', aprendizaje: 'El otro proveedor no surtía a tiempo.' });
    expect(ficha(origen).historial.filter((e) => e.tipo === 'decision').map((e) => (e.despues as Record<string, unknown>).accion)).toEqual(['evaluada', 'registrada']);
    expect(ficha(origen).ficha.version).toBe(1);

    // Quitar el objetivo y el proyecto se puede mientras no esté evaluada; a uno archivado o cerrado no se liga una nueva.
    const otra = registrar({ decision: 'Pedir aval', objetivoId: o });
    expect(ord<ResultadoDecision>('editarDecision', { decisionId: otra.decisionId, version: 1, objetivoId: null, proyectoId: p })).toMatchObject({ cambio: true, version: 2 });
    expect(decision(otra.decisionId).decision).toMatchObject({ objetivo: null, proyecto: { id: p } });
    ord('cambiarSituacionDeProyecto', { proyectoId: p, version: 1, situacion: 'terminado' });
    expect(codigoDe(() => registrar({ decision: 'Otra más', proyectoId: p }))).toBe('PROYECTO_CERRADO');
    ord('archivarObjetivo', { objetivoId: o, version: (b.datos.consultas.objetivo({ objetivoId: o }) as ObjetivoDetalle).objetivo.version, archivar: true });
    expect(codigoDe(() => registrar({ decision: 'Otra más', objetivoId: o }))).toBe('OBJETIVO_ARCHIVADO');
    // La que ya servía al proyecto cerrado se puede seguir corrigiendo.
    expect(ord<ResultadoDecision>('editarDecision', { decisionId: otra.decisionId, version: 2, razon: 'Lo pide el banco' })).toMatchObject({ cambio: true });
  });

  it('T87 si el recordatorio no se puede cerrar (espera a alguien o está bloqueado), la evaluación se guarda y la ficha se queda como está; una base de antes de F04 contesta sin romperse', () => {
    const r = registrar();
    ord('bloquear', { fichaId: r.fichaId, version: 1, causa: 'Falta el estado de cuenta', responsable: 'Contabilidad (ficticio)', revision: { dia: '2027-02-10', hora: '10:00' } });
    const e = ord<ResultadoDecision>('evaluarDecision', { decisionId: r.decisionId, version: 1, valoracion: 'funciono', aprendizaje: 'Se logró.' });
    expect(e).toMatchObject({ cambio: true, fichaCerrada: false });
    expect(ficha(r.fichaId!).ficha.estado).toBe('bloqueada');
    expect(decision(r.decisionId).decision).toMatchObject({ momento: 'evaluada', recordatorio: { estado: 'bloqueada', abierta: true } });
    expect(decision(r.decisionId).historial[0]).toMatchObject({ despues: { accion: 'evaluada', recordatorio_cerrado: false } });
    // Completar el recordatorio a mano NO evalúa la decisión: sigue pendiente y lo dice.
    const otra = registrar({ decision: 'Cambiar de banco' });
    ord('completar', { fichaId: otra.fichaId, version: 1 });
    expect(decision(otra.decisionId).decision).toMatchObject({ evaluadaEn: null, momento: 'a_tiempo', recordatorio: { estado: 'completada', abierta: false } });
    expect(decisiones().pendientes.map((x) => x.id)).toEqual([otra.decisionId]);

    const vieja = crearBaseDePrueba({ hasta: 7 });
    try {
      expect(vieja.datos.consultas.decisiones(undefined)).toMatchObject({ disponible: false, pendientes: [], evaluadas: [] });
      expect(codigoDe(() => vieja.datos.ordenar('registrarDecision' as never, uuid(), BUENA as never))).toBe('NO_ENCONTRADA');
      const f = (vieja.datos.ordenar('capturar' as never, uuid(), { texto: 'Algo', origen: 'manual' } as never) as ResultadoCapturar).fichaId;
      expect(vieja.datos.consultas.decisionesDeFicha({ fichaId: f })).toEqual({ disponible: false, recuerda: null, nacidas: [] });
    } finally { vieja.cerrar(); }
  });
});
