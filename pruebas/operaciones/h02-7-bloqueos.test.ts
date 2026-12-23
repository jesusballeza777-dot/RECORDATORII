import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  Bitacora, CentroDeAvisos, DetalleFicha, Hoy, ResultadoBloqueo, ResultadoCapturar, ResultadoCierre, ResultadoSolicitar,
} from '../../src/compartido/tipos';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H02.7 · Bloqueos y dependencias (R02, 6.2, 6.3, 14.2; 18.3: datos ficticios). El reloj empieza el lunes 4 de enero de 2027 a las 08:00.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const detalle = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const version = (fichaId: string) => detalle(fichaId).ficha.version;
const avisos = () => (b.datos.consultas.avisos({} as never) as CentroDeAvisos).avisos;
const reloj = () => b.datos.ordenar('revisarReloj', uuid(), {} as never) as { creados: number };
const eventos = () => b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get() as number;
const contar = (sql: string) => b.db.prepare(`SELECT COUNT(*) FROM ${sql}`).pluck().get() as number;
const capturar = (texto: string) => ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
const tipos = (f: string) => detalle(f).historial.map((e) => e.tipo);

const MARTES = { dia: '2027-01-05', hora: '10:00' };
const VIERNES = { dia: '2027-01-08', hora: '10:00' };
const bloquear = (f: string, extra: object = {}) =>
  ord<ResultadoBloqueo>('bloquear', { fichaId: f, version: version(f), causa: 'Falta presupuesto autorizado', responsable: 'Finanzas', revision: VIERNES, ...extra });
const ligar = (f: string, previa: string, condicion?: string) => ord('agregarDependencia', { fichaId: f, previaId: previa, ...(condicion ? { condicion } : {}) });
const aLista = (f: string) => ord('moverEstado', { fichaId: f, version: version(f), destino: 'lista', datos: { siguienteAccion: 'Llamar', planFecha: '2027-01-06' } });
const completar = (f: string) => ord<ResultadoCierre>('completar', { fichaId: f, version: version(f), resultado: 'Quedó' });

describe('H02.7 bloquear (14.2; R02 y 6.3)', () => {
  it('B01 bloquear exige causa, responsable y revisión: dice todo lo que falta y no guarda nada', () => {
    const f = capturar('Comprar rampa para el taller Norte');
    const n = eventos();
    let error: unknown;
    try { ord('bloquear', { fichaId: f, version: 1 }); } catch (e) { error = e; }
    expect(error).toMatchObject({ codigo: 'FALTA_CAUSA', detalle: { faltantes: ['FALTA_CAUSA', 'FALTA_RESPONSABLE', 'FALTA_REVISION'] } });
    expect(codigoDe(() => ord('bloquear', { fichaId: f, version: 1, causa: '   ', responsable: 'Finanzas', revision: VIERNES }))).toBe('FALTA_CAUSA');
    expect(codigoDe(() => ord('bloquear', { fichaId: f, version: 1, causa: 'Falta presupuesto', revision: VIERNES }))).toBe('FALTA_RESPONSABLE');
    expect(codigoDe(() => ord('bloquear', { fichaId: f, version: 1, causa: 'Falta presupuesto', responsable: 'Finanzas' }))).toBe('FALTA_REVISION');
    expect(codigoDe(() => ord('bloquear', { fichaId: f, version: 1, causa: 'Falta presupuesto', responsable: 'Finanzas', revision: { dia: '2027-01-04', hora: '07:00' } }))).toBe('FECHA_PASADA');
    expect(codigoDe(() => ord('bloquear', { fichaId: f, version: 1, causa: 'Falta presupuesto', responsable: 'Finanzas', revision: { dia: '2027-02-30', hora: '07:00' } }))).toBe('FECHA_INVALIDA');
    expect(eventos()).toBe(n);
    expect(detalle(f).ficha.estado).toBe('bandeja');
  });

  it('B02 con todo, la ficha queda Bloqueada con su revisión activa y el historial dice qué la detiene', () => {
    const f = capturar('Comprar rampa para el taller Norte');
    const r = bloquear(f);
    expect(r).toMatchObject({ fichaId: f, version: 2, venceEn: '2027-01-08T16:00:00Z' });
    const d = detalle(f);
    expect(d.ficha.estado).toBe('bloqueada');
    expect(d.bloqueo).toMatchObject({ causa: 'Falta presupuesto autorizado', responsable: 'Finanzas', revisarEn: '2027-01-08T16:00:00Z', exigible: false, reanudar: false });
    expect(d.revisiones).toMatchObject([{ motivo: 'bloqueo', venceEn: '2027-01-08T16:00:00Z' }]);
    const evento = d.historial.find((e) => e.tipo === 'bloqueada')!;
    expect(evento.antes).toMatchObject({ estado: 'bandeja', bloqueo_causa: null });
    expect(evento.despues).toMatchObject({ estado: 'bloqueada', bloqueo_causa: 'Falta presupuesto autorizado', bloqueo_responsable: 'Finanzas' });
    const bitacora = b.datos.consultas.bitacora({ grupo: 'seguimiento' } as never) as Bitacora;
    expect(bitacora.eventos.map((e) => e.tipo)).toContain('bloqueada');
  });

  it('B03 solo se bloquea desde donde la matriz 6.2 lo permite, y con la versión vigente', () => {
    const f = capturar('Revisar contrato');
    aLista(f);
    ord('agregarEvidencia', { fichaId: f, tipo: 'nota', contenido: 'Borrador' });
    ord('moverEstado', { fichaId: f, version: version(f), destino: 'por_validar', datos: {} });
    expect(codigoDe(() => bloquear(f))).toBe('TRANSICION_NO_PERMITIDA');
    ord('completar', { fichaId: f, version: version(f) });
    expect(codigoDe(() => bloquear(f))).toBe('FICHA_CERRADA');
    const g = capturar('Otra');
    expect(codigoDe(() => ord('bloquear', { fichaId: g, version: 7, causa: 'x', responsable: 'y', revision: VIERNES }))).toBe('CONFLICTO_VERSION');
    // «Mover» a Bloqueada sin decir qué la detiene no existe: se bloquea con «bloquear».
    expect(codigoDe(() => ord('moverEstado', { fichaId: g, version: 1, destino: 'bloqueada', datos: {} }))).toBe('FALTA_CAUSA');
  });

  it('B04 a la hora de revisar sale un aviso; reprogramarlo con motivo la deja Bloqueada con nueva revisión', () => {
    const f = capturar('Comprar rampa');
    bloquear(f, { revision: MARTES });
    b.reloj.poner('2027-01-05T09:59');
    expect(reloj().creados).toBe(0);
    b.reloj.poner('2027-01-05T10:00');
    expect(reloj().creados).toBe(1);
    expect(avisos()).toMatchObject([{ fichaId: f, motivo: 'revision_exigible' }]);
    expect(detalle(f).bloqueo).toMatchObject({ exigible: true });
    const hoy = b.datos.consultas.hoy({} as never) as Hoy;
    expect(hoy.intervenir.map((x) => x.ficha.estado)).toEqual(['bloqueada']);
    ord('atenderAviso', { avisoId: avisos()[0]!.id, resolucion: { tipo: 'reprogramar', cuando: VIERNES, motivo: 'Finanzas responde el viernes' } });
    expect(avisos()).toEqual([]);
    const d = detalle(f);
    expect(d.ficha.estado).toBe('bloqueada');
    expect(d.revisiones).toMatchObject([{ motivo: 'bloqueo', venceEn: '2027-01-08T16:00:00Z' }]);
    expect(contar("revision WHERE motivo = 'bloqueo' AND estado = 'activa'")).toBe(1);
  });

  it('B05 al desbloquear hacia Lista se pide qué sigue y cuándo; la revisión del bloqueo no cuenta como fecha', () => {
    const f = capturar('Comprar rampa');
    bloquear(f, { revision: MARTES });
    b.reloj.poner('2027-01-05T10:00');
    reloj();
    expect(codigoDe(() => ord('moverEstado', { fichaId: f, version: version(f), destino: 'lista', datos: { siguienteAccion: 'Pedir la rampa' } }))).toBe('FALTA_FECHA');
    expect(detalle(f).ficha.estado).toBe('bloqueada');
    ord('moverEstado', { fichaId: f, version: version(f), destino: 'lista', datos: { siguienteAccion: 'Pedir la rampa', planFecha: '2027-01-06' } });
    const d = detalle(f);
    expect(d.ficha).toMatchObject({ estado: 'lista', siguienteAccion: 'Pedir la rampa', planFecha: '2027-01-06' });
    expect(d.bloqueo).toBeNull();
    expect(d.revisiones).toEqual([]);
    expect(avisos()).toEqual([]);                                   // el aviso del bloqueo ya no suena
    expect(contar("revision WHERE motivo = 'bloqueo' AND estado = 'atendida'")).toBe(1);
    expect(contar("aviso WHERE estado = 'atendido'")).toBe(1);
    expect(b.db.prepare('SELECT bloqueo_causa FROM ficha WHERE id = ?').pluck().get(f)).toBeNull();
    // Lo que la detenía quedó en el historial.
    const salida = d.historial.filter((e) => e.tipo === 'estado').at(-1)!;
    expect(salida.antes).toMatchObject({ estado: 'bloqueada', bloqueo_causa: 'Falta presupuesto autorizado', bloqueo_responsable: 'Finanzas' });
  });

  it('B06 de Bloqueada también se sale a En curso, a En espera (pidiéndole a alguien) o cancelando', () => {
    const a = capturar('Uno'); bloquear(a);
    ord('moverEstado', { fichaId: a, version: version(a), destino: 'en_curso', datos: {} });
    expect(detalle(a)).toMatchObject({ ficha: { estado: 'en_curso' }, bloqueo: null, revisiones: [] });

    const c = capturar('Dos'); bloquear(c);
    const persona = ord<{ contactoId: string }>('guardarContacto', { proveedorId: null, nombre: 'Laura', zona: 'America/Monterrey' }).contactoId;
    ord<ResultadoSolicitar>('solicitar', { fichaId: c, version: version(c), personas: [{ contactoId: persona }], queSePide: 'Autorización', revision: MARTES });
    const dc = detalle(c);
    expect(dc.ficha.estado).toBe('en_espera');
    expect(dc.bloqueo).toBeNull();
    expect(dc.revisiones.map((r) => r.motivo)).toEqual(['seguimiento']);

    const e = capturar('Tres'); bloquear(e);
    ord('cancelar', { fichaId: e, version: version(e), motivo: 'Ya no se compra' });
    expect(detalle(e)).toMatchObject({ ficha: { estado: 'cancelada' }, bloqueo: null, revisiones: [] });
    expect(b.db.prepare('SELECT bloqueo_causa FROM ficha WHERE id = ?').pluck().get(e)).toBeNull();
    // Completar una ficha bloqueada no existe (6.2): primero se desbloquea.
    const g = capturar('Cuatro'); bloquear(g);
    expect(codigoDe(() => ord('completar', { fichaId: g, version: version(g) }))).toBe('TRANSICION_NO_PERMITIDA');
  });

  it('B07 bloquear una ficha ya bloqueada actualiza qué la detiene y deja una sola revisión', () => {
    const f = capturar('Comprar rampa');
    bloquear(f);
    expect(codigoDe(() => ord('bloquear', { fichaId: f, version: version(f), causa: 'Otra cosa', revision: MARTES }))).toBe('FALTA_RESPONSABLE');
    bloquear(f, { causa: 'Compras no ha dado de alta al proveedor', responsable: 'Compras', revision: MARTES });
    const d = detalle(f);
    expect(d.bloqueo).toMatchObject({ causa: 'Compras no ha dado de alta al proveedor', responsable: 'Compras', revisarEn: '2027-01-05T16:00:00Z' });
    expect(contar("revision WHERE motivo = 'bloqueo' AND estado = 'activa'")).toBe(1);
    expect(contar("revision WHERE motivo = 'bloqueo' AND estado = 'sustituida'")).toBe(1);
    expect(tipos(f).filter((t) => t === 'bloqueada')).toHaveLength(2);
  });

  it('B08 una ficha En espera que se bloquea conserva a quién le pidió; lo que llegue no la mueve sola', () => {
    const f = capturar('Cotizar balatas');
    const persona = ord<{ contactoId: string }>('guardarContacto', { proveedorId: null, nombre: 'Laura', zona: 'America/Monterrey' }).contactoId;
    const s = ord<ResultadoSolicitar>('solicitar', { fichaId: f, version: 1, personas: [{ contactoId: persona }], queSePide: 'Cotización', revision: MARTES }).solicitudes[0]!;
    bloquear(f);
    expect(detalle(f).solicitudes).toMatchObject([{ estado: 'abierta' }]);
    expect(detalle(f).revisiones.map((r) => r.motivo).sort()).toEqual(['bloqueo', 'seguimiento']);
    ord('registrarEntrega', { fichaId: f, version: version(f), solicitudId: s, descripcion: 'Cotización en PDF' });
    expect(detalle(f).ficha.estado).toBe('bloqueada');
    // Ya con la entrega, vuelve a Lista y de ahí a validar.
    aLista(f);
    ord('moverEstado', { fichaId: f, version: version(f), destino: 'por_validar', datos: {} });
    expect(detalle(f).ficha.estado).toBe('por_validar');
  });

  it('B10 «reabrir» solo sirve para fichas cerradas: una Bloqueada (o cualquier abierta) no se anota como reabierta', () => {
    const f = capturar('Comprar rampa');
    const reabrir = (id: string) => ord('reabrir', { fichaId: id, version: version(id), motivo: 'Probar', siguienteAccion: 'Llamar', planFecha: '2027-01-06' });
    expect(codigoDe(() => reabrir(f))).toBe('TRANSICION_NO_PERMITIDA');          // en Bandeja
    bloquear(f);
    const n = eventos();
    expect(codigoDe(() => reabrir(f))).toBe('TRANSICION_NO_PERMITIDA');          // Bloqueada
    expect(eventos()).toBe(n);
    expect(detalle(f)).toMatchObject({ ficha: { estado: 'bloqueada' }, bloqueo: { causa: 'Falta presupuesto autorizado' } });
    ord('cancelar', { fichaId: f, version: version(f), motivo: 'Ya no' });
    reabrir(f);
    expect(detalle(f)).toMatchObject({ ficha: { estado: 'lista' }, bloqueo: null });
    expect(tipos(f).filter((t) => t === 'reabierta')).toHaveLength(1);
  });

  it('B09 el mismo guardado enviado dos veces bloquea una sola vez', () => {
    const f = capturar('Comprar rampa');
    const id = uuid();
    const entrada = { fichaId: f, version: 1, causa: 'Falta presupuesto', responsable: 'Finanzas', revision: VIERNES };
    const uno = b.datos.ordenar('bloquear' as never, id, entrada as never);
    const dos = b.datos.ordenar('bloquear' as never, id, entrada as never);
    expect(dos).toEqual(uno);
    expect(tipos(f).filter((t) => t === 'bloqueada')).toHaveLength(1);
  });
});

describe('H02.7 dependencias (14.2)', () => {
  it('T13 A depende de B: hacer que B dependa de A se rechaza con DEPENDENCIA_CIRCULAR y conserva el primer vínculo', () => {
    const a = capturar('Instalar la rampa');
    const bb = capturar('Comprar la rampa');
    ligar(a, bb, 'Que llegue la rampa');
    const n = eventos();
    let error: unknown;
    try { ligar(bb, a); } catch (e) { error = e; }
    expect(error).toMatchObject({ codigo: 'DEPENDENCIA_CIRCULAR', detalle: { cadena: [{ numero: 1, texto: 'Instalar la rampa' }, { numero: 2, texto: 'Comprar la rampa' }] } });
    expect(eventos()).toBe(n);
    expect(b.db.prepare('SELECT ficha_id, depende_de, condicion, liberada_en FROM dependencia').all())
      .toEqual([{ ficha_id: a, depende_de: bb, condicion: 'Que llegue la rampa', liberada_en: null }]);
    expect(detalle(a).dependencias.previas).toMatchObject([{ fichaId: bb, numero: 2, condicion: 'Que llegue la rampa', liberadaEn: null }]);
    expect(detalle(bb).dependencias.siguientes).toMatchObject([{ fichaId: a, numero: 1 }]);
    expect(detalle(bb).dependencias.previas).toEqual([]);
  });

  it('D01 el círculo también se rechaza por una cadena, y una ficha no depende de sí misma', () => {
    const a = capturar('A'); const bb = capturar('B'); const c = capturar('C');
    ligar(a, bb); ligar(bb, c);
    let error: unknown;
    try { ligar(c, a); } catch (e) { error = e; }
    expect(error).toMatchObject({ codigo: 'DEPENDENCIA_CIRCULAR', detalle: { cadena: [{ numero: 1 }, { numero: 2 }, { numero: 3 }] } });
    expect(codigoDe(() => ligar(a, a))).toBe('DEPENDENCIA_CIRCULAR');
    expect(contar('dependencia')).toBe(2);
  });

  it('D02 ligar: queda en el historial; repetido, con una previa cerrada, inexistente o desde una ficha cerrada se rechaza', () => {
    const a = capturar('Instalar la rampa'); const bb = capturar('Comprar la rampa'); const c = capturar('Ya hecha');
    ligar(a, bb);
    const evento = detalle(a).historial.find((e) => e.tipo === 'dependencia')!;
    expect(evento.despues).toMatchObject({ previa: 2, previa_texto: 'Comprar la rampa' });
    expect(detalle(a).ficha.estado).toBe('bandeja');                // ligar no cambia el estado
    expect(codigoDe(() => ligar(a, bb))).toBe('DEPENDENCIA_REPETIDA');
    completar(c);
    expect(codigoDe(() => ligar(a, c))).toBe('PREVIA_CERRADA');
    expect(codigoDe(() => ligar(c, a))).toBe('FICHA_CERRADA');
    expect(codigoDe(() => ligar(a, uuid()))).toBe('NO_ENCONTRADA');
    expect(contar('dependencia')).toBe(1);
  });

  it('D03 al completar la previa, a la bloqueada que dependía de ella se le propone reanudar: historial, aviso en la PC y marca en pantalla', () => {
    const a = capturar('Instalar la rampa'); const bb = capturar('Comprar la rampa');
    ligar(a, bb, 'Que llegue la rampa');
    bloquear(a, { causa: 'Depende de la compra', responsable: 'Compras', revision: VIERNES });
    expect(detalle(a).bloqueo).toMatchObject({ reanudar: false });
    b.reloj.poner('2027-01-05T12:00');
    expect(reloj().creados).toBe(0);
    expect(completar(bb)).toMatchObject({ liberadas: [1] });
    const d = detalle(a);
    expect(d.ficha.estado).toBe('bloqueada');                       // proponer no es mover: decide Francisco
    expect(d.bloqueo).toMatchObject({ reanudar: true, revisarEn: '2027-01-05T18:00:00Z', exigible: true });
    expect(d.dependencias.previas).toMatchObject([{ numero: 2, estado: 'completada', liberadaEn: '2027-01-05T18:00:00Z' }]);
    expect(d.historial.find((e) => e.tipo === 'dependencia_liberada')!.despues).toMatchObject({ previa: 2, como: 'completada' });
    expect(detalle(bb).dependencias.siguientes).toMatchObject([{ numero: 1, liberadaEn: '2027-01-05T18:00:00Z' }]);
    expect(reloj().creados).toBe(1);
    expect(avisos()).toMatchObject([{ fichaId: a, motivo: 'revision_exigible' }]);
    expect(contar("revision WHERE motivo = 'bloqueo' AND estado = 'activa'")).toBe(1);
    // Reanudar: a En curso. El aviso deja de sonar.
    ord('moverEstado', { fichaId: a, version: version(a), destino: 'en_curso', datos: {} });
    expect(avisos()).toEqual([]);
    expect(detalle(a)).toMatchObject({ ficha: { estado: 'en_curso' }, bloqueo: null });
  });

  it('D04 si depende de dos fichas, la propuesta llega hasta que queda la segunda', () => {
    const a = capturar('Instalar la rampa'); const bb = capturar('Comprar la rampa'); const c = capturar('Preparar el piso');
    ligar(a, bb); ligar(a, c);
    bloquear(a);
    b.reloj.poner('2027-01-05T12:00');
    expect(completar(bb).liberadas).toEqual([1]);
    expect(detalle(a).bloqueo).toMatchObject({ reanudar: false, revisarEn: '2027-01-08T16:00:00Z' });
    expect(reloj().creados).toBe(0);
    b.reloj.poner('2027-01-06T09:00');
    ord('cancelar', { fichaId: c, version: version(c), motivo: 'El piso ya estaba listo' });
    expect(detalle(a).bloqueo).toMatchObject({ reanudar: true, revisarEn: '2027-01-06T15:00:00Z' });
    expect(detalle(a).historial.filter((e) => e.tipo === 'dependencia_liberada').map((e) => (e.despues as { como: string }).como)).toEqual(['cancelada', 'completada']);   // lo más nuevo primero
    expect(reloj().creados).toBe(1);
  });

  it('D05 una dependiente que no está bloqueada solo lo anota: nadie le pone ni le mueve recordatorios', () => {
    const a = capturar('Instalar la rampa'); const bb = capturar('Comprar la rampa');
    aLista(a);
    ligar(a, bb);
    const revisiones = contar('revision');
    completar(bb);
    expect(tipos(a)).toContain('dependencia_liberada');
    expect(contar('revision')).toBe(revisiones);
    expect(detalle(a)).toMatchObject({ ficha: { estado: 'lista' }, bloqueo: null });
  });

  it('D06 quitar un vínculo puesto por error: no se borra, queda liberado y en el historial, y ya permite ligar al revés', () => {
    const a = capturar('Instalar la rampa'); const bb = capturar('Comprar la rampa');
    ligar(a, bb);
    expect(codigoDe(() => ord('quitarDependencia', { fichaId: bb, previaId: a }))).toBe('DEPENDENCIA_NO_ENCONTRADA');
    ord('quitarDependencia', { fichaId: a, previaId: bb, motivo: 'Era al revés' });
    expect(detalle(a).dependencias.previas).toEqual([]);
    expect(detalle(a).historial.find((e) => e.tipo === 'dependencia_quitada')).toMatchObject({ motivo: 'Era al revés', despues: { previa: 2 } });
    expect(contar('dependencia')).toBe(1);                          // el renglón sigue: nada se borra
    expect(codigoDe(() => ord('quitarDependencia', { fichaId: a, previaId: bb }))).toBe('DEPENDENCIA_NO_ENCONTRADA');
    ligar(bb, a);
    expect(detalle(bb).dependencias.previas).toMatchObject([{ numero: 1 }]);
    expect(codigoDe(() => ligar(a, bb))).toBe('DEPENDENCIA_CIRCULAR');
  });

  it('D07 lo que quedó antes de un bloqueo nuevo no vuelve a proponer reanudar; y se puede volver a ligar con una previa reabierta', () => {
    const a = capturar('Instalar la rampa'); const bb = capturar('Comprar la rampa');
    ligar(a, bb);
    bloquear(a);
    b.reloj.poner('2027-01-05T12:00');
    completar(bb);
    ord('moverEstado', { fichaId: a, version: version(a), destino: 'en_curso', datos: {} });
    b.reloj.poner('2027-01-05T13:00');
    bloquear(a, { causa: 'Se descompuso el taladro', responsable: 'Mantenimiento' });
    expect(detalle(a).bloqueo).toMatchObject({ reanudar: false, revisarEn: '2027-01-08T16:00:00Z' });
    // La compra se reabre: el vínculo anterior sigue liberado hasta que Francisco lo vuelva a poner.
    ord('reabrir', { fichaId: bb, version: version(bb), motivo: 'Llegó incompleta', siguienteAccion: 'Reclamar', planFecha: '2027-01-06' });
    expect(detalle(a).dependencias.previas).toEqual([]);
    ligar(a, bb, 'Que llegue completa');
    expect(detalle(a).dependencias.previas).toMatchObject([{ numero: 2, condicion: 'Que llegue completa', liberadaEn: null }]);
    expect(contar('dependencia')).toBe(1);
    expect(tipos(a).filter((t) => t === 'dependencia')).toHaveLength(2);
  });

  it('D08 una dependiente ya cerrada no recibe nada cuando cierra la previa', () => {
    const a = capturar('Instalar la rampa'); const bb = capturar('Comprar la rampa');
    ligar(a, bb);
    ord('cancelar', { fichaId: a, version: version(a), motivo: 'Ya no' });
    const n = detalle(a).historial.length;
    expect(completar(bb).liberadas).toEqual([]);
    expect(detalle(a).historial).toHaveLength(n);
    expect(b.db.prepare('SELECT liberada_en FROM dependencia').pluck().get()).not.toBeNull();
  });
});
