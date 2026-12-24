import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  CentroDeAvisos, CreditoDelAnio, DecisionDetalle, DetalleFicha, ObjetivoDetalle, Plan, ProyectoDetalle, ResultadoCapturar, ResultadoDecision, ResultadoHitos, ResultadoObjetivo,
  ResultadoProyecto, ResultadoResumen, ResumenSemanal, VinculosDeFicha,
} from '../../src/compartido/tipos';
import { avanceDeObjetivoDeCredito, avisoDeObjetivoDeCredito, situacionDeObjetivoDeCredito } from '../../src/dominio/plan';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// Auditoría de F04: una prueba por cada observación del revisor independiente (docs/AUDITORIA-F04.md). Datos ficticios.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown, id = uuid()) => b.datos.ordenar(nombre as never, id, entrada as never) as T;
const plan = () => b.datos.consultas.objetivos(undefined) as Plan;
const credito = () => b.datos.consultas.credito({ anio: 2027 }) as CreditoDelAnio;
const P = 100;
const CREDITO = { nombre: '70 % de compras a crédito en 2027', indicador: 'Monto a crédito entre monto total, acumulado', unidad: 'porcentaje', fuente: 'credito', corte: '2027-12-31' };
const MANUAL = { nombre: 'Buenas negociaciones', indicador: 'Contratos firmados', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 12, corte: '2027-12-31' };
const objetivo = (objetivoId: string) => b.datos.consultas.objetivo({ objetivoId }) as ObjetivoDetalle;
const ficha = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const version = (fichaId: string) => ficha(fichaId).ficha.version;
const capturar = (texto: string) => ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
const resumen = (entrada: { semana?: string; version?: number } = {}) => b.datos.consultas.resumenSemanal(entrada as never) as ResumenSemanal;
const cuenta = (sql: string, ...p: unknown[]) => b.db.prepare(sql).pluck().get(...p) as number;
const medir = (mes: string, total: number, aCredito: number) =>
  ord('registrarMedicion', { mes, totalCentavos: total * P, creditoCentavos: aCredito * P, fuente: 'Reporte mensual de compras (ficticio)' });

describe('Auditoría de F04', () => {
  it('T97 el objetivo de crédito solo dice «Logrado» cuando el año asegura la meta; ir arriba en febrero no basta (15.1)', () => {
    // Tres casos resueltos a mano, con meta de 70 % y $4,000,000 estimados en el año (hacen falta $2,800,000 a crédito):
    //   a) enero: $100,000 comprados, $80,000 a crédito → 80 % hoy; faltan $2,720,000 de $3,900,000 por comprar: alcanzable. NO logrado.
    //   b) febrero: +$2,900,000, todo a crédito → $2,980,000 a crédito ≥ $2,800,000: meta asegurada. Logrado.
    //   c) sin compras → sin datos.
    ord('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 4_000_000 * P });
    ord<ResultadoObjetivo>('crearObjetivo', CREDITO);
    expect(plan().objetivos[0]).toMatchObject({ actual: null, avancePb: null, situacion: 'sin_datos', aviso: null });           // c
    b.reloj.poner('2027-02-03T09:00');
    medir('2027-01', 100_000, 80_000);
    expect(credito().resumen).toMatchObject({ avancePb: 8000, situacion: 'alcanzable' });
    expect(plan().objetivos[0]).toMatchObject({ actual: 8000, avancePb: 10000, faltaParaLaMeta: 0, situacion: 'en_curso', aviso: 'arriba_sin_asegurar' });   // a
    b.reloj.poner('2027-03-02T09:00');
    medir('2027-02', 2_900_000, 2_900_000);
    expect(credito().resumen.situacion).toBe('meta_asegurada');
    expect(plan().objetivos[0]).toMatchObject({ situacion: 'logrado', aviso: null });                                           // b
    // Y «Logrado» no se pierde: aunque lo que falte se compre de contado, el crédito ya cubre la meta del año.
    b.reloj.poner('2027-04-02T09:00');
    medir('2027-03', 1_000_000, 0);
    expect(credito().resumen).toMatchObject({ avancePb: 7450, situacion: 'meta_asegurada' });
    expect(plan().objetivos[0]).toMatchObject({ actual: 7450, situacion: 'logrado' });

    // Las reglas, solas: sin estimado no se puede asegurar; con diciembre medido manda el total real.
    const base = { corte: '2027-12-31', hoy: '2027-06-01' };
    expect(situacionDeObjetivoDeCredito({ ...base, hayDatos: false, asegurada: false, anioCerrado: false })).toBe('sin_datos');
    expect(situacionDeObjetivoDeCredito({ ...base, hayDatos: true, asegurada: false, anioCerrado: false })).toBe('en_curso');
    expect(situacionDeObjetivoDeCredito({ ...base, hayDatos: true, asegurada: true, anioCerrado: false })).toBe('logrado');
    expect(situacionDeObjetivoDeCredito({ ...base, hoy: '2028-01-04', hayDatos: true, asegurada: false, anioCerrado: false })).toBe('en_curso');
    expect(situacionDeObjetivoDeCredito({ ...base, hoy: '2028-01-04', hayDatos: true, asegurada: false, anioCerrado: true })).toBe('vencido');
    expect(situacionDeObjetivoDeCredito({ ...base, hoy: '2028-01-04', hayDatos: true, asegurada: true, anioCerrado: true })).toBe('logrado');
    expect(situacionDeObjetivoDeCredito({ ...base, hoy: '2028-01-04', hayDatos: false, asegurada: false, anioCerrado: false })).toBe('sin_datos');
  });

  it('T98 el objetivo de crédito no dice «No se logró a tiempo» antes de medir diciembre', () => {
    // Enero a noviembre: $1,100,000 comprados y $748,000 a crédito (68 %). Sin estimado del año.
    ord<ResultadoObjetivo>('crearObjetivo', CREDITO);
    b.reloj.poner('2027-12-01T09:00');
    for (let m = 1; m <= 11; m++) medir(`2027-${String(m).padStart(2, '0')}`, 100_000, 68_000);
    expect(plan().objetivos[0]).toMatchObject({ actual: 6800, situacion: 'en_curso', aviso: null, faltaParaLaMeta: 200 });
    // 4 de enero de 2028: el corte pasó, pero diciembre no está medido. Todavía no se sabe.
    b.reloj.poner('2028-01-04T09:00');
    expect(plan().objetivos[0]).toMatchObject({ situacion: 'en_curso', aviso: 'falta_el_cierre', diasAlCorte: -4 });
    // Diciembre con $100,000 y $95,000 a crédito: $843,000 de $1,200,000 = 70.25 %. Con el total real, se logró.
    medir('2027-12', 100_000, 95_000);
    expect(plan().objetivos[0]).toMatchObject({ actual: 7025, situacion: 'logrado', aviso: null });
    // Si diciembre se corrige a $50,000 a crédito: $798,000 de $1,200,000 = 66.5 %. Ahora sí: no se logró a tiempo.
    medir('2027-12', 100_000, 50_000);
    expect(plan().objetivos[0]).toMatchObject({ actual: 6650, situacion: 'vencido', aviso: null });
  });

  it('T99 el punto de partida de un objetivo de crédito debe ser menor que la meta de «Crédito»; si la meta cambia y lo cruza, se avisa', () => {
    // No se guarda con la partida igual o arriba de la meta (70 %).
    expect(codigoDe(() => ord('crearObjetivo', { ...CREDITO, base: 8000 }))).toBe('PARTIDA_NO_MENOR_QUE_META');
    expect(codigoDe(() => ord('crearObjetivo', { ...CREDITO, base: 7000 }))).toBe('PARTIDA_NO_MENOR_QUE_META');
    expect(plan().objetivos).toEqual([]);
    const id = ord<ResultadoObjetivo>('crearObjetivo', { ...CREDITO, base: 3000 }).objetivoId;
    expect(codigoDe(() => ord('editarObjetivo', { objetivoId: id, version: 1, base: 7000 }))).toBe('PARTIDA_NO_MENOR_QUE_META');
    b.reloj.poner('2027-02-03T09:00');
    medir('2027-01', 100_000, 60_000);
    // De 30 a 70 con 60: (60 − 30) ÷ (70 − 30) = 75 % del camino.
    expect(plan().objetivos[0]).toMatchObject({ base: 3000, actual: 6000, avancePb: 7500, situacion: 'en_curso', aviso: null, version: 1 });
    // La meta se baja en «Crédito» a 25 %: la partida (30 %) ya no es menor. No hay camino que medir y se dice; nada de «Logrado».
    ord('fijarMeta', { anio: 2027, objetivoPb: 2500, estimadoCentavos: null });
    expect(plan().objetivos[0]).toMatchObject({ meta: 2500, actual: 6000, avancePb: null, situacion: 'en_curso', aviso: 'partida_sin_camino' });
    // Las reglas, solas.
    expect(avanceDeObjetivoDeCredito(3000, 7000, 6000)).toBe(7500);
    expect(avanceDeObjetivoDeCredito(null, 7000, 3500)).toBe(5000);
    expect(avanceDeObjetivoDeCredito(8000, 7000, 6000)).toBeNull();
    expect(avanceDeObjetivoDeCredito(7000, 7000, 6000)).toBeNull();
    const d = { base: null, meta: 7000, actual: 7100, situacion: 'en_curso' as const, anioCerrado: false, corte: '2027-12-31', hoy: '2027-06-01' };
    expect(avisoDeObjetivoDeCredito(d)).toBe('arriba_sin_asegurar');
    expect(avisoDeObjetivoDeCredito({ ...d, actual: 6999 })).toBeNull();
    expect(avisoDeObjetivoDeCredito({ ...d, situacion: 'logrado' })).toBeNull();
    expect(avisoDeObjetivoDeCredito({ ...d, hoy: '2028-01-02' })).toBe('falta_el_cierre');
    expect(avisoDeObjetivoDeCredito({ ...d, base: 7000, situacion: 'logrado' })).toBe('partida_sin_camino');
  });

  it('T100 dejar vacía la meta de un objetivo que se anota a mano no se guarda en silencio', () => {
    const id = ord<ResultadoObjetivo>('crearObjetivo', MANUAL).objetivoId;
    expect(codigoDe(() => ord('editarObjetivo', { objetivoId: id, version: 1, meta: null }))).toBe('FALTA_META_DE_OBJETIVO');
    expect(codigoDe(() => ord('editarObjetivo', { objetivoId: id, version: 1, nombre: 'Otro nombre', meta: null }))).toBe('FALTA_META_DE_OBJETIVO');
    expect(plan().objetivos[0]).toMatchObject({ nombre: 'Buenas negociaciones', meta: 12, version: 1 });
    // Sin mandar la meta, se conserva; mandando otra, se cambia.
    expect(ord<ResultadoObjetivo>('editarObjetivo', { objetivoId: id, version: 1, nombre: 'Otro nombre' }).cambio).toBe(true);
    expect(plan().objetivos[0]).toMatchObject({ nombre: 'Otro nombre', meta: 12, version: 2 });
    expect(ord<ResultadoObjetivo>('editarObjetivo', { objetivoId: id, version: 2, meta: 30 }).cambio).toBe(true);
    expect(plan().objetivos[0]).toMatchObject({ meta: 30, version: 3 });
  });

  it('T101 una decisión ya evaluada deja de avisar aunque su ficha-recordatorio no se pueda cerrar', () => {
    const r = ord<ResultadoDecision>('registrarDecision', { problema: 'El proveedor solo vende de contado', decision: 'Comprar con otro que da 30 días', razon: 'Libera efectivo', evaluarEl: '2027-02-08' });
    const recordatorio = r.fichaId!;
    // La ficha que recuerda evaluar se detiene por otra razón, con su propia revisión para el día 20.
    ord('bloquear', { fichaId: recordatorio, version: 1, causa: 'Falta el estado de cuenta', responsable: 'Contabilidad (ficticio)', revision: { dia: '2027-02-20', hora: '10:00' } });
    const activas = (motivo: string) => cuenta("SELECT COUNT(*) FROM revision WHERE ficha_id = ? AND motivo = ? AND estado = 'activa'", recordatorio, motivo);
    expect([activas('manual'), activas('bloqueo')]).toEqual([1, 1]);
    const e = ord<ResultadoDecision>('evaluarDecision', { decisionId: r.decisionId, version: 1, valoracion: 'funciono', aprendizaje: 'Se logró.' });
    expect(e).toMatchObject({ cambio: true, fichaCerrada: false });
    // La ficha sigue detenida, con la revisión de su bloqueo; la que recordaba evaluar quedó atendida.
    expect(ficha(recordatorio).ficha.estado).toBe('bloqueada');
    expect([activas('manual'), activas('bloqueo')]).toEqual([0, 1]);
    expect(cuenta("SELECT COUNT(*) FROM revision WHERE ficha_id = ? AND motivo = 'manual' AND estado = 'atendida'", recordatorio)).toBe(1);
    expect(ficha(recordatorio).historial[0]).toMatchObject({ tipo: 'revision', despues: { por: 'decision_evaluada', decision: 'D-001' } });
    // Llega el día de evaluar: no hay nada que avisar de esa ficha.
    b.reloj.poner('2027-02-08T09:05');
    ord('revisarReloj', {});
    expect((b.datos.consultas.avisos(undefined as never) as CentroDeAvisos).avisos.filter((a) => a.fichaId === recordatorio)).toEqual([]);
    // El día 20 sí avisa, pero por su bloqueo.
    b.reloj.poner('2027-02-20T10:05');
    ord('revisarReloj', {});
    expect((b.datos.consultas.avisos(undefined as never) as CentroDeAvisos).avisos.filter((a) => a.fichaId === recordatorio)).toHaveLength(1);
    expect((b.datos.consultas.decision({ decisionId: r.decisionId }) as DecisionDetalle).decision).toMatchObject({ momento: 'evaluada' });
  });

  it('T102 quitar un hito no deja huérfanas a sus fichas: pasan directo al objetivo y su historial lo dice', () => {
    const o = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Crédito con Llantas Muestra', indicador: 'Pasos cumplidos', unidad: 'porcentaje', fuente: 'hitos', corte: '2027-12-31' }).objetivoId;
    ord('guardarHitos', { objetivoId: o, version: 1, hitos: [{ nombre: 'Diagnóstico', pesoPb: 5000 }, { nombre: 'Negociación', pesoPb: 5000 }] });
    const [a, n] = objetivo(o).hitos;
    const f1 = capturar('Pedir estado de cuenta'), f2 = capturar('Comparar cotizaciones'), f3 = capturar('Agendar visita');
    ord('vincularFicha', { fichaId: f1, destino: { tipo: 'hito', id: a!.id } });
    ord('vincularFicha', { fichaId: f2, destino: { tipo: 'hito', id: a!.id } });
    ord('vincularFicha', { fichaId: f2, destino: { tipo: 'objetivo', id: o } });          // esta ya estaba ligada directo
    ord('vincularFicha', { fichaId: f3, destino: { tipo: 'hito', id: n!.id } });
    expect(objetivo(o).objetivo.fichas.total).toBe(3);
    const eventosDe = (fichaId: string) => cuenta("SELECT COUNT(*) FROM evento WHERE ficha_id = ? AND tipo = 'vinculo_plan'", fichaId);
    expect([eventosDe(f1), eventosDe(f2), eventosDe(f3)]).toEqual([1, 2, 1]);

    // Se deja solo «Negociación» al 100 %: «Diagnóstico» se quita.
    const r = ord<ResultadoHitos>('guardarHitos', { objetivoId: o, version: objetivo(o).objetivo.version, hitos: [{ id: n!.id, nombre: 'Negociación', pesoPb: 10000 }] });
    expect(r).toMatchObject({ cambio: true, fichasPasadas: 2 });
    // Las tres siguen llegando al objetivo; ninguna quedó ligada a un hito que ya no existe.
    const d = objetivo(o);
    expect(d.objetivo.fichas.total).toBe(3);
    expect(d.hitos.map((h) => [h.nombre, h.fichas])).toEqual([['Negociación', 1]]);
    expect(cuenta('SELECT COUNT(*) FROM vinculo_plan v JOIN hito h ON h.id = v.hito_id WHERE v.quitado_en IS NULL AND h.quitado_en IS NOT NULL')).toBe(0);
    const vinculos = (fichaId: string) => (b.datos.consultas.vinculosDeFicha({ fichaId }) as VinculosDeFicha).vinculos.map((v) => `${v.tipo}:${v.nombre}`);
    expect(vinculos(f1)).toEqual(['objetivo:Crédito con Llantas Muestra']);
    expect(vinculos(f2)).toEqual(['objetivo:Crédito con Llantas Muestra']);                // no se ligó dos veces
    expect(vinculos(f3)).toEqual(['hito:Negociación']);
    expect(cuenta('SELECT COUNT(*) FROM vinculo_plan WHERE ficha_id = ? AND objetivo_id = ? AND quitado_en IS NULL', f2, o)).toBe(1);
    // El historial de cada ficha lo cuenta, y la ficha no cambió (misma versión).
    expect(ficha(f1).historial.slice(0, 2).map((x) => x.despues)).toMatchObject([
      { accion: 'vinculada', destino: 'objetivo', por: 'hito_quitado' }, { accion: 'desvinculada', destino: 'hito', nombre: 'Diagnóstico', por: 'hito_quitado' }]);
    expect([eventosDe(f1), eventosDe(f2), eventosDe(f3)]).toEqual([3, 3, 1]);
    expect([version(f1), version(f2), version(f3)]).toEqual([1, 1, 1]);
    // El vínculo viejo no se borró: quedó con la fecha en que se quitó. Y ya se puede desligar del objetivo sin tropezar.
    expect(cuenta('SELECT COUNT(*) FROM vinculo_plan WHERE hito_id = ? AND quitado_en IS NOT NULL', a!.id)).toBe(2);
    expect(ord<{ cambio: boolean }>('desvincularFicha', { fichaId: f1, destino: { tipo: 'objetivo', id: o } }).cambio).toBe(true);
    expect(objetivo(o).objetivo.fichas.total).toBe(2);
    expect(objetivo(o).historial[0]).toMatchObject({ tipo: 'vinculo_plan' });
    expect(objetivo(o).historial.find((x) => x.tipo === 'hitos')).toMatchObject({ despues: { quitados: ['Diagnóstico'], fichas_pasadas: 2 } });
  });

  it('T103 el resumen de una semana que ya terminó no cuenta como desvío lo que venció o se detuvo después', () => {
    // Lunes 4: seis fichas. Dos con límite (viernes 8 y martes 12), dos que se detienen (miércoles 6 y miércoles 13)
    // y dos que quedan esperando visto bueno (jueves 7 y miércoles 13).
    const v1 = capturar('Pedir estado de cuenta'), v2 = capturar('Revisar garantía de baterías');
    const d1 = capturar('Pagar la factura 123 (ficticia)'), d2 = capturar('Pagar la factura 456 (ficticia)');
    const p1 = capturar('Recibir las balatas'), p2 = capturar('Recibir los filtros');
    ord('fijarLimite', { fichaId: v1, version: 1, limite: { tipo: 'dia', dia: '2027-01-08' } });
    ord('fijarLimite', { fichaId: v2, version: 1, limite: { tipo: 'dia', dia: '2027-01-12' } });
    const detener = (fichaId: string) => ord('bloquear', { fichaId, version: version(fichaId), causa: 'Falta la firma', responsable: 'Dirección (ficticio)', revision: { dia: '2027-01-25', hora: '10:00' } });
    const aValidar = (fichaId: string) => {
      ord('moverEstado', { fichaId, version: version(fichaId), destino: 'lista', datos: { siguienteAccion: 'Contar las cajas', planFecha: '2027-01-15' } });
      ord('agregarEvidencia', { fichaId, tipo: 'nota', contenido: 'Llegaron 4 cajas' });
      ord('moverEstado', { fichaId, version: version(fichaId), destino: 'por_validar', datos: {} });
    };
    b.reloj.poner('2027-01-06T10:00'); detener(d1);
    b.reloj.poner('2027-01-07T10:00'); aValidar(p1);
    b.reloj.poner('2027-01-13T10:00'); detener(d2); aValidar(p2);

    // Jueves 14: se arma la semana del 4 al 10 (ya terminó) y la del 11 al 17 (en curso).
    b.reloj.poner('2027-01-14T09:00');
    ord<ResultadoResumen>('generarResumen', { semana: '2027-01-04' });
    ord<ResultadoResumen>('generarResumen', {});
    const numeros = (r: ResumenSemanal, parte: 'desvios' | 'bloqueos' | 'decisiones') => r.informe!.contenido.secciones[parte].map((x) => x.numero);
    const pasada = resumen({ semana: '2027-01-04' }), actual = resumen();
    // La pasada: solo lo que ya estaba así el domingo 10 (y sigue así hoy).
    expect(numeros(pasada, 'desvios')).toEqual([1]);
    expect(numeros(pasada, 'bloqueos')).toEqual([3]);
    expect(numeros(pasada, 'decisiones')).toEqual([5]);
    expect(pasada.informe!.contenido.cifras).toMatchObject({ vencidas: 1, bloqueadas: 1, porValidar: 1 });
    // La de esta semana: todo lo que está así ahora.
    expect(numeros(actual, 'desvios')).toEqual([1, 2]);
    expect(numeros(actual, 'bloqueos')).toEqual([3, 4]);
    expect(numeros(actual, 'decisiones')).toEqual([5, 6]);
    expect(actual.informe!.contenido.cifras).toMatchObject({ vencidas: 2, bloqueadas: 2, porValidar: 2 });
  });

  it('T104 volver a leer sin cambios no guarda otra versión; con la parte llena, lo escrito a mano no se pierde; un renglón de AXIOM no cambia de ficha', () => {
    const f1 = capturar('Comprar 8 llantas'), f2 = capturar('Cotizar rines');
    ord('completar', { fichaId: f1, version: 1, resultado: 'Llegaron' });
    b.reloj.poner('2027-01-06T10:00');
    const uno = ord<ResultadoResumen>('generarResumen', {});
    expect(uno).toMatchObject({ version: 1, cambio: true });
    // Tres veces más, sin que nada cambie: la misma versión 1, sin renglones nuevos en el historial.
    const eventos = cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'informe'");
    for (let i = 0; i < 3; i++) expect(ord<ResultadoResumen>('generarResumen', {})).toEqual({ informeId: uno.informeId, periodo: '2027-01-04', version: 1, cambio: false });
    expect(cuenta('SELECT COUNT(*) FROM informe')).toBe(1);
    expect(cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'informe'")).toBe(eventos);

    // Un renglón de AXIOM: se le corrige el texto, pero no se le puede cambiar la ficha por otra.
    const dos = ord<ResultadoResumen>('editarResumen', { informeId: uno.informeId, secciones: { logros: [{ id: `completada:${f1}`, texto: 'Llegaron las llantas', fichaId: f2 }, { id: 'mano:1', texto: 'Se firmó el contrato' }], desvios: [], bloqueos: [], decisiones: [] } });
    expect(dos).toMatchObject({ version: 2, cambio: true });
    expect(resumen().informe!.contenido.secciones.logros).toMatchObject([
      { id: `completada:${f1}`, texto: 'Llegaron las llantas', fichaId: f1, numero: 1, de: 'programa' }, { id: 'mano:1', fichaId: null, de: 'mano' }]);

    // La parte «Logros» se llena: 60 fichas completadas más. Al volver a leer, el renglón a mano sigue ahí.
    for (let i = 0; i < 60; i++) ord('completar', { fichaId: capturar(`Pendiente ${i + 1}`), version: 1 });
    const tres = ord<ResultadoResumen>('generarResumen', {});
    expect(tres).toMatchObject({ version: 3, cambio: true });
    const logros = resumen().informe!.contenido.secciones.logros;
    expect(logros).toHaveLength(60);
    expect(logros.at(-1)).toMatchObject({ id: 'mano:1', texto: 'Se firmó el contrato', de: 'mano' });
    expect(logros.filter((x) => x.de === 'programa')).toHaveLength(59);
    expect(resumen().informe!.contenido.cifras.completadas).toBe(61);                       // la cifra dice las 61 aunque solo quepan 59 renglones
  });

  it('T105 cuando un proyecto o una decisión cambian de objetivo, el objetivo que los pierde también lo ve en su historial', () => {
    const hitos = { indicador: 'Pasos cumplidos', unidad: 'porcentaje', fuente: 'hitos', corte: '2027-12-31' };
    const uno = ord<ResultadoObjetivo>('crearObjetivo', { ...hitos, nombre: 'Uno' }).objetivoId, dos = ord<ResultadoObjetivo>('crearObjetivo', { ...hitos, nombre: 'Dos' }).objetivoId;
    const p = ord<ResultadoProyecto>('crearProyecto', { nombre: 'Crédito con Llantas Muestra', objetivoId: uno }).proyectoId;
    const d = ord<ResultadoDecision>('registrarDecision', { problema: 'Solo venden de contado', decision: 'Pedir crédito a 45 días', razon: 'Sube el crédito', evaluarEl: '2027-02-15', objetivoId: uno, proyectoId: p });
    const tipos = (objetivoId: string) => objetivo(objetivoId).historial.map((x) => `${x.tipo}:${String((x.despues as { accion?: string }).accion)}`);
    expect(tipos(uno)).toEqual(['decision:registrada', 'proyecto:creado', 'objetivo:creado']);
    // El proyecto pasa de «Uno» a «Dos»; la decisión deja «Uno» y el proyecto.
    ord('editarProyecto', { proyectoId: p, version: 1, objetivoId: dos });
    ord('editarDecision', { decisionId: d.decisionId, version: 1, objetivoId: null, proyectoId: null });
    expect(tipos(uno)).toEqual(['decision:editada', 'proyecto:editado', 'decision:registrada', 'proyecto:creado', 'objetivo:creado']);
    expect(tipos(dos)).toEqual(['proyecto:editado', 'objetivo:creado']);
    const historialDelProyecto = (b.datos.consultas.proyecto({ proyectoId: p }) as ProyectoDetalle).historial.map((x) => `${x.tipo}:${String((x.despues as { accion?: string }).accion)}`);
    expect(historialDelProyecto).toEqual(['decision:editada', 'proyecto:editado', 'decision:registrada', 'proyecto:creado']);
  });
});
