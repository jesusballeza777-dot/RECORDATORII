import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CentroDeAvisos, CierreDelDia, DetalleFicha, Hoy, ListaDeFichas, ResultadoCapturar, ResultadoCierreDelDia, ResultadoDecidir, ResultadosDelDia } from '../../src/compartido/tipos';
import { ErrorOperacion } from '../../src/principal/datos/ejecutar';
import { crearProgramador } from '../../src/principal/programador/programador';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H03.7 · Cierre del día (5.7, 11.9, 14.2, R09). Datos ficticios (18.3). El reloj empieza el lunes 4 de enero de 2027, 08:00 de Monterrey.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const LUNES = '2027-01-04', MARTES = '2027-01-05', VIERNES = '2027-01-08';
const ord = <T,>(nombre: string, entrada: unknown, id = uuid()) => b.datos.ordenar(nombre as never, id, entrada as never) as T;
const detalle = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const version = (fichaId: string) => detalle(fichaId).ficha.version;
const cierre = (fecha?: string) => b.datos.consultas.cierre(fecha ? { fecha } : undefined) as CierreDelDia;
const tabla = (nombre: string) => JSON.stringify(b.db.prepare(`SELECT * FROM ${nombre} ORDER BY 1, 2, 3`).all());
const todo = () => ['ficha', 'evento', 'revision', 'solicitud', 'promesa', 'aviso', 'cierre_diario', 'cierre_avance', 'prioridad_dia'].map(tabla).join('|');
function ficha(texto: string, planFecha: string | null = LUNES): string {
  const f = ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
  if (planFecha !== null) ord('moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: `Avanzar: ${texto}`, planFecha } });
  return f;
}
const decidir = (fichaId: string, decision: unknown, fecha = LUNES) => ord<ResultadoDecidir>('decidirEnCierre', { fecha, fichaId, version: version(fichaId), decision });
/** Termina el cierre con lo guardado, como lo hace la pantalla. */
const terminar = (fecha = LUNES) => {
  const c = cierre(fecha);
  return ord<ResultadoCierreDelDia>('cerrarJornada', { fecha, decisiones: c.fichas.filter((f) => f.decision).map((f) => {
    const { contacto: _c, ...decision } = f.decision as Record<string, unknown>;
    return { fichaId: f.fichaId, version: f.version, decision };
  }) });
};
const detalleDe = (fn: () => unknown): Record<string, unknown> => { try { fn(); } catch (e) { if (e instanceof ErrorOperacion) return { codigo: e.codigo, ...(e.detalle as object) }; throw e; } return {}; };

describe('H03.7 cierre del día', () => {
  it('T24 pendiente abierto con límite 31 dic 2027; al abrir el 4 ene 2028 sigue visible, sin copia y con su límite original', () => {
    b.reloj.poner('2027-12-30T09:00');
    const f = ficha('Renovar el convenio de Llantas Muestra', '2027-12-31');
    ord('fijarLimite', { fichaId: f, version: version(f), limite: { tipo: 'dia', dia: '2027-12-31' } });
    const original = detalle(f).ficha;
    // El 31 se cierra el día dejándolo visible: no cambia nada de la ficha.
    b.reloj.poner('2027-12-31T17:50');
    decidir(f, { tipo: 'dejar' }, '2027-12-31');
    const r = terminar('2027-12-31');
    expect(r.resumen).toMatchObject({ abierto: 1, movido: 0, hecho: 0 });
    expect(detalle(f).ficha).toEqual(original);
    // Pasa el fin de año. El programa revisa como cada minuto y nadie decide nada.
    const prog = crearProgramador({
      datos: b.datos, mostrar: (a, s) => s.resultado(a.avisoIds, 'enviado'), retirar: () => undefined,
      abrirFicha: () => undefined, abrirAvisos: () => undefined, alCambiar: () => undefined,
      textos: { numero: (n) => `P-${n}`, motivos: { revision_exigible: 'x', promesa_incumplida: 'x', limite_vencido: 'x' }, varios: () => 'x', repasoTitulo: 'x', repaso: () => 'x' },
    });
    for (const dia of ['2028-01-01T09:00', '2028-01-02T09:00', '2028-01-03T09:00', '2028-01-04T09:00']) { b.reloj.poner(dia); prog.revisar(); }
    // Sigue visible: en Pendientes y en Hoy, una sola vez (en «Intervén ahora», por su límite vencido).
    const hoy = b.datos.consultas.hoy(undefined) as Hoy;
    expect(hoy.hoy).toBe('2028-01-04');
    expect([...hoy.intervenir.map((x) => x.ficha.id), ...hoy.planeadas.map((x) => x.id), ...hoy.anteriores.map((x) => x.id)]).toEqual([f]);
    expect(hoy.intervenir.map((x) => [x.ficha.id, x.motivos.map((m) => m.motivo)])).toEqual([[f, ['limite_vencido']]]);
    expect((b.datos.consultas.fichas({ grupo: 'abiertas' }) as ListaDeFichas).fichas.map((x) => x.id)).toEqual([f]);
    expect((b.datos.consultas.avisos(undefined) as CentroDeAvisos).avisos.map((a) => a.motivo)).toEqual(['limite_vencido']);
    // Sin copia: sigue habiendo una sola ficha, la misma.
    expect(b.db.prepare('SELECT COUNT(*) FROM ficha').pluck().get()).toBe(1);
    // Con su límite original y su día planeado de siempre: nada se trasladó solo (R09).
    const ahora = detalle(f).ficha;
    expect(ahora).toMatchObject({ estado: 'lista', planFecha: '2027-12-31', version: original.version });
    expect(ahora).toMatchObject({ limiteTipo: 'dia', limiteOriginal: '2027-12-31', limiteVigente: '2027-12-31' });
    expect([ahora.limiteOriginal, ahora.limiteVigente]).toEqual([original.limiteOriginal, original.limiteVigente]);
    expect(b.db.prepare('SELECT limite_tipo, limite_original, limite_vigente FROM ficha WHERE id = ?').get(f)).toEqual({ limite_tipo: 'dia', limite_original: '2027-12-31', limite_vigente: '2027-12-31' });
    // Y el cierre del 4 de enero la vuelve a pedir, como atrasada.
    expect(cierre().fichas.map((x) => [x.fichaId, x.motivo])).toEqual([[f, 'atrasada']]);
  });

  it('CD04 la lista del cierre: resultados abiertos, lo planeado hoy, lo atrasado y la Bandeja; cada ficha una vez', () => {
    const atrasada = ficha('Atrasada', '2026-12-30'), hoyA = ficha('De hoy A'), hoyB = ficha('De hoy B'), futura = ficha('De mañana', MARTES);
    const bandeja = ficha('Sin clasificar', null);
    const hecha = ficha('Ya hecha');
    ord('fijarPrioridades', { fecha: LUNES, fichas: [futura, hoyB, hecha] });
    ord('completar', { fichaId: hecha, version: version(hecha), resultado: 'Listo' });
    const c = cierre();
    expect(c).toMatchObject({ fecha: LUNES, disponible: true, cerrado: null, decididas: 0 });
    expect(c.fichas.map((f) => [f.titulo, f.motivo])).toEqual([
      ['De mañana', 'resultado'], ['De hoy B', 'resultado'], ['De hoy A', 'planeada'], ['Atrasada', 'atrasada'], ['Sin clasificar', 'bandeja']]);
    expect(c.fichas.find((f) => f.fichaId === bandeja)!.opciones).toEqual(['completar', 'delegar', 'cancelar', 'dejar']);
    expect(c.fichas.find((f) => f.fichaId === hoyA)!.opciones).toEqual(['completar', 'reprogramar', 'delegar', 'cancelar', 'dejar']);
    expect(c.hechas.map((h) => h.titulo)).toEqual(['Ya hecha']);
    expect(atrasada).toBeTruthy();
    // Hoy dice cuánto falta por decidir y a qué hora termina la jornada.
    expect((b.datos.consultas.resultados(undefined) as ResultadosDelDia).cierre).toEqual({ hora: '18:00', cerradoEn: null, porDecidir: 5, decididas: 0 });
    // Consultar no escribe.
    const antes = todo();
    cierre(); cierre(MARTES);
    expect(todo()).toBe(antes);
  });

  it('CD05 decidir guarda el avance sin tocar la ficha, dice de una vez si no se puede, y se puede cambiar o quitar', () => {
    const a = ficha('Uno'), c = ficha('Dos'), d = ficha('Tres'), e = ficha('Cuatro'), g = ficha('Cinco');
    const carlos = ord<{ contactoId: string }>('guardarContacto', { proveedorId: null, nombre: 'Carlos', zona: 'America/Monterrey' }).contactoId;
    const fichas = tabla('ficha'), eventos = tabla('evento'), otras = ['revision', 'solicitud', 'promesa', 'aviso'].map(tabla).join('|');
    expect(decidir(a, { tipo: 'completar', resultado: 'Quedó listo' })).toEqual({ fecha: LUNES, fichaId: a, decididas: 1, total: 5 });
    decidir(c, { tipo: 'reprogramar', planFecha: VIERNES });
    decidir(d, { tipo: 'delegar', contactoId: carlos, queSePide: 'Enviar la carta de crédito', revision: { dia: MARTES, hora: '10:00' } });
    decidir(e, { tipo: 'cancelar', motivo: 'Ya no hace falta' });
    expect(decidir(g, { tipo: 'dejar' })).toMatchObject({ decididas: 5, total: 5 });
    // Nada de lo decidido se aplicó todavía: fichas, historial, solicitudes y revisiones siguen idénticos.
    expect(tabla('ficha')).toBe(fichas);
    expect(tabla('evento')).toBe(eventos);
    expect(['revision', 'solicitud', 'promesa', 'aviso'].map(tabla).join('|')).toBe(otras);
    const v = cierre();
    expect(v.decididas).toBe(5);
    expect(v.fichas.map((f) => f.decision)).toEqual([
      { tipo: 'completar', resultado: 'Quedó listo' }, { tipo: 'reprogramar', planFecha: VIERNES },
      { tipo: 'delegar', contactoId: carlos, queSePide: 'Enviar la carta de crédito', revision: { dia: MARTES, hora: '10:00' }, contacto: 'Carlos' },
      { tipo: 'cancelar', motivo: 'Ya no hace falta' }, { tipo: 'dejar' }]);
    // Cambiar una decisión la reemplaza; quitarla la deja sin decidir.
    decidir(a, { tipo: 'dejar' });
    expect(cierre().fichas[0]!.decision).toEqual({ tipo: 'dejar' });
    expect(decidir(a, null)).toMatchObject({ decididas: 4, total: 5 });
    expect(cierre().fichas[0]!.decision).toBeNull();
    // Lo que no se puede se dice al decidir, con su propio código, y no se guarda.
    expect(codigoDe(() => decidir(a, { tipo: 'reprogramar' }))).toBe('FALTA_FECHA');
    expect(codigoDe(() => decidir(a, { tipo: 'reprogramar', planFecha: LUNES }))).toBe('REPROGRAMAR_A_OTRO_DIA');
    expect(codigoDe(() => decidir(a, { tipo: 'reprogramar', planFecha: '2027-02-30' }))).toBe('FECHA_INVALIDA');
    expect(codigoDe(() => decidir(a, { tipo: 'cancelar' }))).toBe('FALTA_MOTIVO');
    expect(codigoDe(() => decidir(a, { tipo: 'cancelar', motivo: '   ' }))).toBe('FALTA_MOTIVO');
    expect(codigoDe(() => decidir(a, { tipo: 'delegar', queSePide: 'Algo', revision: { dia: MARTES, hora: '10:00' } }))).toBe('FALTA_PERSONA');
    expect(codigoDe(() => decidir(a, { tipo: 'delegar', contactoId: carlos, queSePide: 'Algo' }))).toBe('FALTA_REVISION');
    expect(codigoDe(() => decidir(a, { tipo: 'delegar', contactoId: carlos, queSePide: 'Algo', revision: { dia: LUNES, hora: '07:00' } }))).toBe('FECHA_PASADA');
    expect(codigoDe(() => decidir(a, { tipo: 'posponer' }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => ord('decidirEnCierre', { fecha: LUNES, fichaId: a, version: 99, decision: { tipo: 'dejar' } }))).toBe('CONFLICTO_VERSION');
    expect(codigoDe(() => ord('decidirEnCierre', { fecha: LUNES, fichaId: uuid(), version: 1, decision: { tipo: 'dejar' } }))).toBe('NO_ENCONTRADA');
    expect(codigoDe(() => decidir(a, { tipo: 'dejar' }, MARTES))).toBe('CIERRE_DE_DIA_FUTURO');
    const deManana = ficha('De mañana', MARTES);
    expect(codigoDe(() => decidir(deManana, { tipo: 'dejar' }))).toBe('FICHA_FUERA_DEL_CIERRE');
    const sinClasificar = ficha('Sin clasificar', null);
    expect(codigoDe(() => decidir(sinClasificar, { tipo: 'reprogramar', planFecha: VIERNES }))).toBe('DECISION_NO_PERMITIDA');
    // Una tarea del 360 sin folio no se puede dar por completada en el cierre (R16, puerta de F03).
    const del360 = ficha('Alta en el 360 de Llantas Muestra');
    ord('ligar360', { fichaId: del360, version: version(del360), tipo: 'alta_proveedor' });
    expect(codigoDe(() => decidir(del360, { tipo: 'completar' }))).toBe('FALTA_FOLIO_360');
    expect(cierre().fichas.find((f) => f.fichaId === del360)).toMatchObject({ decision: null, es360: true });
    // Ningún intento fallido dejó rastro.
    expect(tabla('ficha').length).toBeGreaterThan(fichas.length);                      // solo crecieron las fichas nuevas de esta parte
    expect(b.db.prepare('SELECT COUNT(*) FROM cierre_avance').pluck().get()).toBe(4);
    expect(b.db.prepare("SELECT COUNT(*) FROM evento WHERE tipo IN ('completada', 'cancelada')").pluck().get()).toBe(0);
    expect(b.db.prepare('SELECT COUNT(*) FROM solicitud').pluck().get()).toBe(0);
  });

  it('CD06 terminar el cierre aplica todas las decisiones juntas, guarda la foto y borra el avance; un día cerrado no se vuelve a cerrar', () => {
    const hecha = ficha('Requisitos de crédito');
    const a = ficha('Comparar cotizaciones'), c = ficha('Condiciones de crédito'), d = ficha('Carta de crédito'), e = ficha('Folleto viejo'), g = ficha('Llamar a Laura');
    const bandeja = ficha('Sin clasificar', null);
    const carlos = ord<{ contactoId: string }>('guardarContacto', { proveedorId: null, nombre: 'Carlos', zona: 'America/Monterrey' }).contactoId;
    ord('fijarPrioridades', { fecha: LUNES, fichas: [hecha, a, c] });
    ord('completar', { fichaId: hecha, version: version(hecha), resultado: 'Entregados' });
    b.reloj.poner('2027-01-04T17:50');
    decidir(a, { tipo: 'completar', resultado: 'Elegida la de Frenos Prueba' });
    decidir(c, { tipo: 'reprogramar', planFecha: VIERNES });
    decidir(d, { tipo: 'delegar', contactoId: carlos, queSePide: 'Enviar la carta de crédito', revision: { dia: MARTES, hora: '10:00' } });
    decidir(e, { tipo: 'cancelar', motivo: 'Ya no hace falta' });
    decidir(g, { tipo: 'dejar' });
    // Falta una: no se puede terminar.
    expect(detalleDe(() => terminar())).toMatchObject({ codigo: 'FALTAN_DECISIONES', faltan: 1, fichas: [7] });
    decidir(bandeja, { tipo: 'dejar' });
    const antesDeG = detalle(g).ficha, antesDeBandeja = detalle(bandeja).ficha;
    const r = terminar();
    expect(r.resumen).toEqual({ hecho: 2, movido: 1, delegado: 1, cancelado: 1, abierto: 2, resultados: 3, logrados: 2 });
    expect(r.foto).toEqual({
      fecha: LUNES,
      resultados: [{ orden: 1, numero: 1, titulo: 'Requisitos de crédito', lograda: true }, { orden: 2, numero: 2, titulo: 'Comparar cotizaciones', lograda: true }, { orden: 3, numero: 3, titulo: 'Condiciones de crédito', lograda: false }],
      hechas: [{ numero: 1, titulo: 'Requisitos de crédito' }, { numero: 2, titulo: 'Comparar cotizaciones' }],
      movidas: [{ numero: 3, titulo: 'Condiciones de crédito', de: LUNES, a: VIERNES }],
      delegadas: [{ numero: 4, titulo: 'Carta de crédito', a: 'Carlos' }],
      canceladas: [{ numero: 5, titulo: 'Folleto viejo' }],
      abiertas: [{ numero: 6, titulo: 'Llamar a Laura', estado: 'lista' }, { numero: 7, titulo: 'Sin clasificar', estado: 'bandeja' }],
    });
    // Cada ficha quedó como se decidió, con su propio historial; lo que se dejó visible no cambió en nada.
    expect(detalle(a).ficha).toMatchObject({ estado: 'completada', resultadoReal: 'Elegida la de Frenos Prueba' });
    expect(detalle(c).ficha).toMatchObject({ estado: 'lista', planFecha: VIERNES });
    expect(detalle(d).ficha.estado).toBe('en_espera');
    expect(detalle(d).solicitudes.map((s) => [s.contacto, s.queSePide])).toEqual([['Carlos', 'Enviar la carta de crédito']]);
    expect(detalle(e).ficha).toMatchObject({ estado: 'cancelada', motivoCierre: 'Ya no hace falta' });
    expect(detalle(g).ficha).toEqual(antesDeG);
    expect(detalle(bandeja).ficha).toEqual(antesDeBandeja);
    // Todo en una sola operación, con un renglón de cierre en la bitácora.
    const operaciones = b.db.prepare("SELECT DISTINCT operacion_id FROM evento WHERE ocurrido_en = (SELECT cerrado_en FROM cierre_diario) AND tipo IN ('completada', 'cancelada', 'editada', 'cierre')").pluck().all();
    expect(operaciones).toHaveLength(1);
    expect(JSON.parse(b.db.prepare("SELECT despues FROM evento WHERE tipo = 'cierre'").pluck().get() as string)).toEqual({ fecha: LUNES, ...r.resumen });
    // La foto quedó guardada y el avance se borró.
    const v = cierre();
    expect(v.cerrado).toEqual({ cerradoEn: '2027-01-04T23:50:00Z', foto: r.foto });
    expect(v.fichas).toEqual([]);
    expect(b.db.prepare('SELECT COUNT(*) FROM cierre_avance').pluck().get()).toBe(0);
    expect((b.datos.consultas.resultados(undefined) as ResultadosDelDia).cierre).toMatchObject({ cerradoEn: '2027-01-04T23:50:00Z', porDecidir: 0 });
    // Un día cerrado no se vuelve a cerrar ni recibe decisiones; la foto no se reescribe.
    expect(codigoDe(() => ord('cerrarJornada', { fecha: LUNES, decisiones: [] }))).toBe('JORNADA_YA_CERRADA');
    expect(codigoDe(() => decidir(g, { tipo: 'dejar' }))).toBe('JORNADA_YA_CERRADA');
    expect(cierre().cerrado!.foto).toEqual(r.foto);
    // Al día siguiente, lo que se dejó visible vuelve a pedirse; lo reprogramado al viernes, no.
    b.reloj.poner('2027-01-05T17:50');
    expect(cierre().fichas.map((f) => [f.numero, f.motivo])).toEqual([[6, 'atrasada'], [7, 'bandeja']]);
    expect(cierre(LUNES).cerrado!.foto.fecha).toBe(LUNES);
  });

  it('CD07 todo o nada: si una decisión no se puede aplicar, no se aplica ninguna y el rechazo dice cuál ficha fue', () => {
    const a = ficha('Uno'), c = ficha('Dos'), d = ficha('Tres');
    ord('ligar360', { fichaId: d, version: version(d), tipo: 'programar_pago' });
    const antes = todo();
    const decisiones = (tercera: unknown) => [
      { fichaId: a, version: version(a), decision: { tipo: 'completar', resultado: 'Hecho' } },
      { fichaId: c, version: version(c), decision: { tipo: 'cancelar', motivo: 'Ya no' } },
      { fichaId: d, version: version(d), decision: tercera }];
    // La tercera es una tarea del 360 sin folio: no se puede completar. Las dos primeras tampoco se aplican.
    expect(detalleDe(() => ord('cerrarJornada', { fecha: LUNES, decisiones: decisiones({ tipo: 'completar' }) }))).toMatchObject({ codigo: 'FALTA_FOLIO_360', ficha: 3, decision: 'completar' });
    expect(todo()).toBe(antes);
    expect(detalleDe(() => ord('cerrarJornada', { fecha: LUNES, decisiones: decisiones({ tipo: 'reprogramar', planFecha: LUNES }) }))).toMatchObject({ codigo: 'REPROGRAMAR_A_OTRO_DIA', ficha: 3 });
    expect(detalleDe(() => ord('cerrarJornada', { fecha: LUNES, decisiones: decisiones({ tipo: 'cancelar' }) }))).toMatchObject({ codigo: 'FALTA_MOTIVO', ficha: 3 });
    expect(todo()).toBe(antes);
    // Decisiones de más, repetidas, con versión vieja o de un día que no ha llegado.
    const buena = decisiones({ tipo: 'dejar' });
    expect(codigoDe(() => ord('cerrarJornada', { fecha: LUNES, decisiones: [...buena, buena[0]] }))).toBe('DECISION_REPETIDA');
    const deManana = ficha('De mañana', MARTES);
    const conMas = todo();
    expect(detalleDe(() => ord('cerrarJornada', { fecha: LUNES, decisiones: [...buena, { fichaId: deManana, version: 2, decision: { tipo: 'dejar' } }] }))).toMatchObject({ codigo: 'FICHA_FUERA_DEL_CIERRE' });
    expect(detalleDe(() => ord('cerrarJornada', { fecha: LUNES, decisiones: buena.map((x, i) => (i === 1 ? { ...x, version: 1 } : x)) }))).toMatchObject({ codigo: 'CONFLICTO_VERSION', ficha: 2 });
    expect(codigoDe(() => ord('cerrarJornada', { fecha: MARTES, decisiones: [] }))).toBe('CIERRE_DE_DIA_FUTURO');
    expect(codigoDe(() => ord('cerrarJornada', { fecha: '2027-02-30', decisiones: [] }))).toBe('FECHA_INVALIDA');
    expect(todo()).toBe(conMas);
    // Con las tres bien, se aplica todo. Repetir la misma orden no aplica dos veces.
    const orden = uuid();
    const r1 = ord<ResultadoCierreDelDia>('cerrarJornada', { fecha: LUNES, decisiones: buena }, orden);
    const eventos = b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get();
    expect(ord<ResultadoCierreDelDia>('cerrarJornada', { fecha: LUNES, decisiones: buena }, orden)).toEqual(r1);
    expect(b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get()).toBe(eventos);
    expect(r1.resumen).toMatchObject({ hecho: 1, cancelado: 1, abierto: 1 });
  });

  it('CD08 un día sin nada abierto se cierra con cero decisiones; ayer también se puede cerrar; lo bloqueado no pide decisión', () => {
    // Día vacío.
    expect(cierre().fichas).toEqual([]);
    expect(ord<ResultadoCierreDelDia>('cerrarJornada', { fecha: LUNES, decisiones: [] }).resumen).toEqual({ hecho: 0, movido: 0, delegado: 0, cancelado: 0, abierto: 0, resultados: 0, logrados: 0 });
    // El martes se trabaja y no se cierra; el miércoles se cierra el martes pendiente.
    b.reloj.poner('2027-01-05T09:00');
    const previa = ficha('Previa', MARTES), detenida = ficha('Detenida por presupuesto', MARTES);
    ord('bloquear', { fichaId: detenida, version: version(detenida), causa: 'Falta presupuesto', responsable: 'Finanzas', revision: { dia: '2027-01-07', hora: '10:00' } });
    b.reloj.poner('2027-01-06T08:30');
    expect(cierre(MARTES).fichas.map((f) => f.numero)).toEqual([1]);                     // lo bloqueado tiene su propia revisión: no es trabajo propio del día
    decidir(previa, { tipo: 'completar', resultado: 'Hecha' }, MARTES);
    const r = terminar(MARTES);
    expect(r.resumen).toMatchObject({ hecho: 0, abierto: 0 });                           // se completó el miércoles: no cuenta como hecho del martes
    expect(detalle(previa).ficha.estado).toBe('completada');
    expect(cierre(MARTES).cerrado).not.toBeNull();
    // El miércoles sigue abierto y es otro cierre.
    expect(cierre().cerrado).toBeNull();
    expect(cierre().hechas.map((h) => h.numero)).toEqual([1]);
  });

  it('CD09 una decisión guardada que ya no aplica se vuelve a pedir; una base de F02 no tiene cierre', () => {
    const a = ficha('Uno');
    decidir(a, { tipo: 'reprogramar', planFecha: VIERNES });
    // La ficha se completa por fuera: ya no está en la lista y su avance guardado no estorba.
    ord('completar', { fichaId: a, version: version(a), resultado: 'Hecha antes' });
    expect(cierre().fichas).toEqual([]);
    expect(terminar().resumen).toMatchObject({ hecho: 1, movido: 0 });
    expect(b.db.prepare('SELECT COUNT(*) FROM cierre_avance').pluck().get()).toBe(0);
    b.cerrar();
    b = crearBaseDePrueba({ hasta: 4 });
    expect(cierre()).toMatchObject({ disponible: false, cerrado: null, fichas: [] });
    const f = ord<ResultadoCapturar>('capturar', { texto: 'Algo', origen: 'manual' }).fichaId;
    expect(codigoDe(() => ord('cerrarJornada', { fecha: LUNES, decisiones: [] }))).toBe('NO_ENCONTRADA');
    expect(codigoDe(() => ord('decidirEnCierre', { fecha: LUNES, fichaId: f, version: 1, decision: { tipo: 'dejar' } }))).toBe('NO_ENCONTRADA');
  });

  it('CD12 un cierre que quedó a medias se puede retomar al día siguiente: su avance sigue ahí y se avisa en el cierre de hoy', () => {
    const a = ficha('Uno'), c = ficha('Dos'), d = ficha('Tres');
    decidir(a, { tipo: 'reprogramar', planFecha: MARTES });
    decidir(c, { tipo: 'dejar' });
    expect(cierre().aMedias).toBeNull();                               // el de hoy no se anuncia a sí mismo
    // Martes: nadie terminó el cierre del lunes. El de hoy lo dice y el del lunes conserva sus dos decisiones.
    b.reloj.poner('2027-01-05T09:00');
    expect(cierre()).toMatchObject({ fecha: MARTES, aMedias: { fecha: LUNES, decididas: 2 }, decididas: 0 });
    expect(cierre(LUNES)).toMatchObject({ fecha: LUNES, decididas: 2, aMedias: null });
    expect(cierre(LUNES).fichas.map((f) => f.decision?.tipo ?? null)).toEqual(['reprogramar', 'dejar', null]);
    decidir(d, { tipo: 'completar', resultado: 'Hecha' }, LUNES);
    const r = terminar(LUNES);
    expect(r.resumen).toMatchObject({ movido: 1, abierto: 1 });
    expect(detalle(a).ficha.planFecha).toBe(MARTES);
    expect(cierre()).toMatchObject({ fecha: MARTES, aMedias: null });  // ya no hay nada a medias
    expect(cierre(LUNES).cerrado).not.toBeNull();
    // Pasada una semana ya no se recuerda (el avance sigue guardado, solo deja de anunciarse).
    const e = ficha('Cuatro', MARTES);
    decidir(e, { tipo: 'dejar' }, MARTES);
    b.reloj.poner('2027-01-12T09:00');
    expect(cierre().aMedias).toEqual({ fecha: MARTES, decididas: 1 });
    b.reloj.poner('2027-01-13T09:00');
    expect(cierre().aMedias).toBeNull();
    expect(cierre(MARTES).decididas).toBeGreaterThan(0);
  });

  it('CD13 al cerrar un día atrasado no se manda nada a un día que ya pasó; los resultados de un día cerrado no se cambian', () => {
    const a = ficha('Uno'), c = ficha('Dos');
    ord('fijarPrioridades', { fecha: LUNES, fichas: [a] });
    decidir(a, { tipo: 'reprogramar', planFecha: MARTES });            // el lunes, «para el martes» es válido
    // Miércoles: el martes ya pasó. La decisión guardada ya no aplica y se vuelve a pedir; decidirla igual se rechaza.
    b.reloj.poner('2027-01-06T09:00');
    expect(cierre(LUNES).fichas.map((f) => f.decision?.tipo ?? null)).toEqual([null, null]);
    expect(codigoDe(() => decidir(a, { tipo: 'reprogramar', planFecha: MARTES }, LUNES))).toBe('REPROGRAMAR_A_DIA_PASADO');
    expect(codigoDe(() => decidir(a, { tipo: 'reprogramar', planFecha: LUNES }, LUNES))).toBe('REPROGRAMAR_A_OTRO_DIA');
    // Y si alguien manda el cierre completo con esa fecha, no se aplica nada.
    const antes = todo();
    const rechazo = detalleDe(() => ord('cerrarJornada', { fecha: LUNES, decisiones: [
      { fichaId: a, version: version(a), decision: { tipo: 'reprogramar', planFecha: MARTES } }, { fichaId: c, version: version(c), decision: { tipo: 'dejar' } }] }));
    expect(rechazo).toMatchObject({ codigo: 'REPROGRAMAR_A_DIA_PASADO', ficha: 1 });
    expect(todo()).toBe(antes);
    decidir(a, { tipo: 'reprogramar', planFecha: '2027-01-06' }, LUNES);   // a hoy sí se puede
    decidir(c, { tipo: 'dejar' }, LUNES);
    terminar(LUNES);
    expect(detalle(a).ficha.planFecha).toBe('2027-01-06');
    // Hoy (miércoles) se eligen resultados, se cierra el día y ya no se pueden cambiar: la foto es lo que vale.
    ord('fijarPrioridades', { fecha: '2027-01-06', fichas: [a] });
    for (const f of cierre().fichas) decidir(f.fichaId, { tipo: 'dejar' }, '2027-01-06');
    const foto = terminar('2027-01-06').foto;
    const guardado = todo();
    expect(codigoDe(() => ord('fijarPrioridades', { fecha: '2027-01-06', fichas: [c] }))).toBe('RESULTADOS_DE_DIA_CERRADO');
    expect(codigoDe(() => ord('fijarPrioridades', { fecha: '2027-01-06', fichas: [] }))).toBe('RESULTADOS_DE_DIA_CERRADO');
    expect(todo()).toBe(guardado);
    expect(foto.resultados).toEqual([{ orden: 1, numero: 1, titulo: 'Uno', lograda: false }]);
    ord('fijarPrioridades', { fecha: '2027-01-07', fichas: [c] });       // los de mañana siguen abiertos
  });
});
