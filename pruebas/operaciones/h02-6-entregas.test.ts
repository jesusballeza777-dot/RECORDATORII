import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  Bitacora, CentroDeAvisos, DetalleFicha, Hoy, ResultadoCapturar, ResultadoEntrega, ResultadoFicha, ResultadoGuardarProveedor, ResultadoSolicitar,
} from '../../src/compartido/tipos';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H02.6 · Entregas y validación: recibir, devolver, aceptar, descartar y mínimo de respuestas (18.3: datos ficticios).
let b: BaseDePrueba;
let proveedores = 0;
beforeEach(() => { b = crearBaseDePrueba(); proveedores = 0; });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const detalle = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const version = (fichaId: string) => detalle(fichaId).ficha.version;
const avisos = () => (b.datos.consultas.avisos({} as never) as CentroDeAvisos).avisos;
const reloj = () => b.datos.ordenar('revisarReloj', uuid(), {} as never) as { creados: number };
const eventos = () => b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get() as number;
const contar = (sql: string) => b.db.prepare(`SELECT COUNT(*) FROM ${sql}`).pluck().get() as number;
const contacto = (nombre: string, proveedorId: string | null) =>
  ord<{ contactoId: string }>('guardarContacto', { proveedorId, nombre, zona: 'America/Monterrey' }).contactoId;
const de = (f: string, nombre: string) => detalle(f).solicitudes.find((s) => s.contacto === nombre)!;

/** Lunes 08:25: se pide a una o varias personas, cada una con promesa para el jueves 17:00 y revisión el miércoles 10:00. */
function pedir(nombres: string[], minimo = 1, conPromesa = true) {
  const p = ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre: `Proveedor Ejemplo ${++proveedores}` }).proveedorId;
  const f = ord<ResultadoCapturar>('capturar', { texto: 'Cotizar balatas', origen: 'whatsapp' }).fichaId;
  b.reloj.poner('2027-01-04T08:25');
  const personas = nombres.map((n) => ({ contactoId: contacto(n, p), ...(conPromesa ? { promesa: { cuando: { dia: '2027-01-07', hora: '17:00' }, de: 'mia' } } : {}) }));
  const r = ord<ResultadoSolicitar>('solicitar', { fichaId: f, version: 1, personas, queSePide: 'Cotización de balatas', revision: { dia: '2027-01-06', hora: '10:00' }, minimo });
  return { f, s: r.solicitudes };
}
const entregar = (f: string, s: string, descripcion = 'Cotización en PDF') =>
  ord<ResultadoEntrega>('registrarEntrega', { fichaId: f, version: version(f), solicitudId: s, descripcion });
const porRevisar = (f: string, nombre: string) => de(f, nombre).entregas.find((e) => e.resultado === 'por_revisar')!.id;
const VIERNES = { dia: '2027-01-08', hora: '11:30' };

describe('H02.6 entregas (14.2; 5.3 y 5.4)', () => {
  it('T07 entrega por revisar: devolver sin motivo se rechaza; con motivo vuelve a En espera y conserva la entrega', () => {
    const { f, s } = pedir(['Carlos']);
    b.reloj.poner('2027-01-07T08:45');
    expect(entregar(f, s[0]!, 'Carta sin flete')).toMatchObject({ estado: 'por_validar', numero: 1 });
    const entrega = porRevisar(f, 'Carlos');
    const n = eventos();
    let error: unknown;
    try { ord('devolver', { fichaId: f, version: version(f), entregaId: entrega, promesa: { cuando: VIERNES, de: 'mia' } }); } catch (e) { error = e; }
    expect(error).toMatchObject({ codigo: 'FALTA_MOTIVO', detalle: { faltantes: ['FALTA_MOTIVO'] } });
    expect(codigoDe(() => ord('devolver', { fichaId: f, version: version(f), entregaId: entrega, motivo: '   ', promesa: { cuando: VIERNES, de: 'mia' } }))).toBe('FALTA_MOTIVO');
    expect(codigoDe(() => ord('devolver', { fichaId: f, version: version(f), entregaId: entrega, motivo: 'Falta flete' }))).toBe('FALTA_REVISION');
    expect(eventos()).toBe(n);
    expect(detalle(f).ficha.estado).toBe('por_validar');

    b.reloj.poner('2027-01-07T09:00');
    const r = ord<ResultadoEntrega>('devolver', { fichaId: f, version: version(f), entregaId: entrega, motivo: 'Falta flete', promesa: { cuando: VIERNES, de: 'mia' } });
    expect(r.estado).toBe('en_espera');
    const d = detalle(f);
    expect(d.ficha.estado).toBe('en_espera');
    // La entrega devuelta sigue consultable, con su motivo y su hora.
    expect(d.solicitudes[0]).toMatchObject({
      estado: 'abierta',
      entregas: [{ numero: 1, descripcion: 'Carta sin flete', resultado: 'devuelta', motivo: 'Falta flete', recibidaEn: '2027-01-07T14:45:00Z', revisadaEn: '2027-01-07T15:00:00Z' }],
      // Entregó a tiempo: la promesa 1 queda cumplida aunque después se devolvió (20.4). La 2 es la nueva.
      promesas: [{ version: 2, resultado: 'vigente', venceEn: '2027-01-08T17:30:00Z' }, { version: 1, resultado: 'cumplida' }],
      revision: { venceEn: '2027-01-08T17:30:00Z' },           // sin fecha propia, se vuelve a preguntar a la hora prometida
    });
    expect(d.historial.map((e) => e.tipo)).toEqual(expect.arrayContaining(['entrega', 'entrega_devuelta']));
    expect(contar('entrega')).toBe(1);
    // La segunda entrega lleva el número 2.
    b.reloj.poner('2027-01-08T11:15');
    expect(entregar(f, s[0]!, 'Carta corregida')).toMatchObject({ estado: 'por_validar', numero: 2 });
    expect(detalle(f).solicitudes[0]!.entregas.map((e) => [e.numero, e.resultado])).toEqual([[2, 'por_revisar'], [1, 'devuelta']]);
    expect(detalle(f).solicitudes[0]!.promesas.map((p) => p.resultado)).toEqual(['cumplida', 'cumplida']);
  });

  it('T26 tres proveedores y mínimo dos: tras la primera entrega, En espera; tras la segunda, Por validar; la tercera promesa sigue', () => {
    const { f, s } = pedir(['Ana', 'Beto', 'Caro'], 2);
    b.reloj.poner('2027-01-06T10:00');
    reloj();
    expect(avisos()).toHaveLength(3);
    expect(entregar(f, s[0]!).estado).toBe('en_espera');
    expect(detalle(f).ficha.estado).toBe('en_espera');
    expect(avisos()).toHaveLength(2);                              // al recibir se retira el aviso de Ana (20.4)
    expect(entregar(f, s[1]!).estado).toBe('por_validar');
    const d = detalle(f);
    expect(d.ficha.estado).toBe('por_validar');
    expect(d.solicitudes.map((x) => [x.contacto, x.estado])).toEqual([['Ana', 'recibida'], ['Beto', 'recibida'], ['Caro', 'abierta']]);
    // La promesa de Caro sigue vigente y su revisión activa, hasta elegir o descartar (5.4).
    expect(de(f, 'Caro')).toMatchObject({ promesas: [{ resultado: 'vigente' }], revision: { exigible: true } });
    expect(de(f, 'Ana')).toMatchObject({ promesas: [{ resultado: 'cumplida' }], revision: null });
    expect(avisos()).toHaveLength(1);
    // Y si no llega, su promesa se incumple y avisa aunque la ficha ya esté Por validar.
    b.reloj.poner('2027-01-07T17:01');
    expect(reloj().creados).toBe(1);
    expect(de(f, 'Caro').promesas[0]!.resultado).toBe('incumplida');
    const hoy = b.datos.consultas.hoy({} as never) as Hoy;
    expect(hoy.intervenir).toHaveLength(1);                        // una fila con sus dos motivos
    expect(hoy.intervenir[0]!.motivos.map((m) => m.motivo)).toEqual(['promesa_incumplida', 'revision_exigible']);
  });

  it('E01 entrega tarde: la promesa queda incumplida, una sola vez, y el aviso se retira', () => {
    const { f, s } = pedir(['Carlos']);
    b.reloj.poner('2027-01-07T17:01');
    reloj();
    expect(avisos()).toHaveLength(2);
    b.reloj.poner('2027-01-07T18:00');
    entregar(f, s[0]!);
    const d = detalle(f);
    expect(d.solicitudes[0]!.promesas).toMatchObject([{ version: 1, resultado: 'incumplida' }]);
    expect(d.historial.filter((e) => e.tipo === 'promesa_incumplida')).toHaveLength(1);
    expect(avisos()).toHaveLength(0);
    expect(d.revisiones).toHaveLength(0);
    expect(d.historial.find((e) => e.tipo === 'entrega')!.despues).toMatchObject({ contacto: 'Carlos', numero: 1, promesa_version: 1, promesa_resultado: 'incumplida' });
  });

  it('E02 si el reloj no alcanzó a marcarla, la entrega tarde la anota como incumplida; sin promesa, no inventa una', () => {
    const { f, s } = pedir(['Carlos', 'Laura'], 1, true);
    b.reloj.poner('2027-01-07T17:30');
    entregar(f, s[0]!);
    expect(de(f, 'Carlos').promesas[0]!.resultado).toBe('incumplida');
    expect(detalle(f).historial.filter((e) => e.tipo === 'promesa_incumplida')).toHaveLength(1);
    const otra = pedir(['Raúl'], 1, false);
    entregar(otra.f, otra.s[0]!);
    expect(detalle(otra.f).solicitudes[0]).toMatchObject({ estado: 'recibida', promesas: [] });
  });

  it('E03 lo que falta o no corresponde se rechaza sin guardar nada', () => {
    const { f, s } = pedir(['Carlos', 'Laura'], 2);
    const n = eventos();
    expect(codigoDe(() => ord('registrarEntrega', { fichaId: f, version: 2, solicitudId: s[0] }))).toBe('FALTA_DESCRIPCION');
    expect(codigoDe(() => ord('registrarEntrega', { fichaId: f, version: 2, solicitudId: s[0], descripcion: '   ' }))).toBe('FALTA_DESCRIPCION');
    expect(codigoDe(() => ord('registrarEntrega', { fichaId: f, version: 1, solicitudId: s[0], descripcion: 'x' }))).toBe('CONFLICTO_VERSION');
    expect(codigoDe(() => ord('registrarEntrega', { fichaId: f, version: 2, solicitudId: uuid(), descripcion: 'x' }))).toBe('SOLICITUD_NO_ENCONTRADA');
    expect(codigoDe(() => ord('aceptarEntrega', { fichaId: f, version: 2, entregaId: uuid() }))).toBe('ENTREGA_NO_ENCONTRADA');
    expect(eventos()).toBe(n);
    entregar(f, s[0]!);
    // Otra entrega de la misma persona mientras la primera no se revisa: primero se revisa.
    expect(codigoDe(() => entregar(f, s[0]!))).toBe('ENTREGA_POR_REVISAR');
    const entrega = porRevisar(f, 'Carlos');
    const base = { fichaId: f, version: version(f), entregaId: entrega, motivo: 'Incompleta' };
    expect(codigoDe(() => ord('devolver', { ...base, revision: { dia: '2027-01-04', hora: '08:00' } }))).toBe('FECHA_PASADA');
    expect(codigoDe(() => ord('devolver', { ...base, promesa: { cuando: { dia: '2027-01-03', hora: '08:00' }, de: 'mia' } }))).toBe('PROMESA_PASADA');
    expect(codigoDe(() => ord('devolver', { ...base, revision: { dia: '2027-02-30', hora: '08:00' } }))).toBe('FECHA_INVALIDA');
    ord('devolver', { ...base, revision: VIERNES });
    // Ya revisada: no se devuelve ni se acepta otra vez.
    expect(codigoDe(() => ord('devolver', { ...base, version: version(f), revision: VIERNES }))).toBe('ENTREGA_YA_REVISADA');
    expect(codigoDe(() => ord('aceptarEntrega', { fichaId: f, version: version(f), entregaId: entrega }))).toBe('ENTREGA_YA_REVISADA');
    expect(contar('entrega')).toBe(1);
  });

  it('E04 aceptar con trabajo propio (5.3): la ficha pasa a Lista con su siguiente acción y plan de hoy; se retiran revisión y avisos', () => {
    const { f, s } = pedir(['Carlos']);
    b.reloj.poner('2027-01-06T10:00');
    reloj();
    entregar(f, s[0]!, 'Carta completa');
    const r = ord<ResultadoEntrega>('aceptarEntrega', { fichaId: f, version: version(f), entregaId: porRevisar(f, 'Carlos'), siguienteAccion: 'Obtener autorización de Finanzas' });
    expect(r.estado).toBe('lista');
    const d = detalle(f);
    expect(d.ficha).toMatchObject({ estado: 'lista', siguienteAccion: 'Obtener autorización de Finanzas', planFecha: '2027-01-06' });
    expect(d.solicitudes[0]).toMatchObject({ estado: 'aceptada', entregas: [{ resultado: 'aceptada', revisadaEn: '2027-01-06T16:00:00Z' }], revision: null });
    expect(avisos()).toHaveLength(0);
    expect(d.revisiones).toHaveLength(0);
    // Y se cierra con evidencia, como cualquier trabajo propio (P-041, paso 13).
    ord('completar', { fichaId: f, version: d.ficha.version, resultado: 'Carta autorizada', evidencia: { tipo: 'nota', contenido: 'Autorización de Finanzas' } });
    expect(detalle(f).ficha.estado).toBe('completada');
  });

  it('E05 aceptar sin trabajo propio: queda Por validar para cerrarla; si aún falta alguien y nada por revisar, sigue En espera', () => {
    const { f, s } = pedir(['Ana', 'Beto'], 2);
    entregar(f, s[0]!);
    // Se acepta la de Ana antes de que llegue Beto: sigue En espera (falta una respuesta).
    expect(ord<ResultadoEntrega>('aceptarEntrega', { fichaId: f, version: version(f), entregaId: porRevisar(f, 'Ana') }).estado).toBe('en_espera');
    expect(entregar(f, s[1]!).estado).toBe('por_validar');          // la aceptada cuenta para el mínimo
    expect(ord<ResultadoEntrega>('aceptarEntrega', { fichaId: f, version: version(f), entregaId: porRevisar(f, 'Beto') }).estado).toBe('por_validar');
    const d = detalle(f);
    expect(d.solicitudes.map((x) => x.estado)).toEqual(['aceptada', 'aceptada']);
    ord('completar', { fichaId: f, version: d.ficha.version, resultado: 'Comparadas' });
    expect(detalle(f).ficha.estado).toBe('completada');
  });

  it('E06 descartar: pide motivo salvo que ya se aceptó a otra persona; retira su promesa, su revisión y sus avisos', () => {
    const { f, s } = pedir(['Ana', 'Beto', 'Caro'], 2);
    b.reloj.poner('2027-01-06T10:00');
    reloj();
    const n = eventos();
    expect(codigoDe(() => ord('descartarSolicitud', { solicitudId: s[2] }))).toBe('FALTA_MOTIVO');
    expect(eventos()).toBe(n);
    // Con motivo, aunque nadie haya entregado.
    const v = version(f);
    const r = ord<ResultadoFicha>('descartarSolicitud', { solicitudId: s[2], motivo: 'Ya no surte esa línea' });
    expect(r.version).toBeGreaterThan(v);
    expect(de(f, 'Caro')).toMatchObject({ estado: 'descartada', revision: null, promesas: [{ resultado: 'renegociada', retirada: true }] });
    expect(avisos()).toHaveLength(2);
    expect(detalle(f).historial.find((e) => e.tipo === 'solicitud_descartada')!.despues).toMatchObject({ contacto: 'Caro', motivo: 'Ya no surte esa línea' });
    expect(codigoDe(() => ord('descartarSolicitud', { solicitudId: s[2], motivo: 'Otra vez' }))).toBe('SOLICITUD_CERRADA');
    // Se acepta a Ana; a Beto se le descarta sin motivo: «elegir uno y descartar» (5.4).
    entregar(f, s[0]!);
    entregar(f, s[1]!);
    ord('aceptarEntrega', { fichaId: f, version: version(f), entregaId: porRevisar(f, 'Ana') });
    ord('descartarSolicitud', { solicitudId: s[1] });
    const d = detalle(f);
    expect(d.ficha.estado).toBe('por_validar');
    // La entrega de Beto se conserva, sin elegir.
    expect(de(f, 'Beto')).toMatchObject({ estado: 'descartada', entregas: [{ resultado: 'por_revisar' }] });
    expect(codigoDe(() => ord('aceptarEntrega', { fichaId: f, version: version(f), entregaId: de(f, 'Beto').entregas[0]!.id }))).toBe('SOLICITUD_CERRADA');
    expect(avisos()).toHaveLength(0);
    expect(d.revisiones).toHaveLength(0);
  });

  it('E07 al descartar, el mínimo baja con las personas que quedan y la ficha se acomoda', () => {
    const { f, s } = pedir(['Ana', 'Beto', 'Caro'], 3);
    entregar(f, s[0]!);
    entregar(f, s[1]!);
    expect(detalle(f).ficha.estado).toBe('en_espera');             // faltan 3 y van 2
    ord('descartarSolicitud', { solicitudId: s[2], motivo: 'No contesta' });
    const d = detalle(f);
    expect(d.minimoRespuestas).toBe(2);
    expect(d.ficha.estado).toBe('por_validar');
    expect(d.historial[0]).toMatchObject({ tipo: 'estado' });
  });

  it('E08 no se puede descartar a la única persona de la que se espera algo', () => {
    const { f, s } = pedir(['Carlos']);
    const n = eventos();
    expect(codigoDe(() => ord('descartarSolicitud', { solicitudId: s[0], motivo: 'Ya no' }))).toBe('ULTIMA_SOLICITUD');
    expect(eventos()).toBe(n);
    expect(detalle(f)).toMatchObject({ ficha: { estado: 'en_espera' }, solicitudes: [{ estado: 'abierta' }] });
  });

  it('E09 al cerrar la ficha ya no se espera a nadie: solicitudes descartadas, promesa retirada o incumplida, sin avisos', () => {
    const uno = pedir(['Ana', 'Beto'], 1);
    b.reloj.poner('2027-01-06T10:00');
    reloj();
    ord('cancelar', { fichaId: uno.f, version: version(uno.f), motivo: 'Ya no se necesita' });
    const d = detalle(uno.f);
    expect(d.solicitudes.map((x) => x.estado)).toEqual(['descartada', 'descartada']);
    expect(d.solicitudes.map((x) => x.promesas[0])).toMatchObject([{ resultado: 'renegociada', retirada: true }, { resultado: 'renegociada', retirada: true }]);
    expect(d.historial.filter((e) => e.tipo === 'solicitud_descartada').map((e) => e.despues)).toMatchObject([{ por_cierre: true }, { por_cierre: true }]);
    expect(avisos()).toHaveLength(0);
    expect(contar("revision WHERE estado = 'activa'")).toBe(0);
    // Completar con la promesa ya vencida de quien no entregó: queda incumplida, que es lo que pasó.
    const dos = pedir(['Caro', 'Dani'], 1);
    b.reloj.poner('2027-01-07T18:00');
    entregar(dos.f, dos.s[0]!);
    ord('completar', { fichaId: dos.f, version: version(dos.f), resultado: 'Con la de Caro bastó' });
    const e = detalle(dos.f);
    expect(e.ficha.estado).toBe('completada');
    // Lo que ya había llegado se da por aceptado: con eso se cerró (5.3). A quien no entregó ya no se le espera.
    expect(e.solicitudes.map((x) => [x.contacto, x.estado, x.promesas[0]!.resultado])).toEqual([['Caro', 'aceptada', 'incumplida'], ['Dani', 'descartada', 'incumplida']]);
    expect(e.solicitudes[0]!.entregas).toMatchObject([{ numero: 1, resultado: 'aceptada', revisadaEn: '2027-01-08T00:00:00Z' }]);
    expect(e.historial.find((x) => x.tipo === 'entrega_aceptada')!.despues).toMatchObject({ contacto: 'Caro', numero: 1, por_cierre: true });
    expect(contar("promesa WHERE resultado = 'vigente'")).toBe(0);
  });

  it('E10 a quien ya se le aceptó o se le descartó se le puede volver a pedir: la misma solicitud se reabre y nada se borra', () => {
    const { f, s } = pedir(['Carlos']);
    b.reloj.poner('2027-01-05T09:00');
    entregar(f, s[0]!);
    ord('aceptarEntrega', { fichaId: f, version: version(f), entregaId: porRevisar(f, 'Carlos'), siguienteAccion: 'Revisar con Finanzas' });
    const carlos = de(f, 'Carlos').contactoId;
    const r = ord<ResultadoSolicitar>('solicitar', {
      fichaId: f, version: version(f), personas: [{ contactoId: carlos, promesa: { cuando: VIERNES, de: 'mia' } }],
      queSePide: 'Carta con el flete corregido', revision: { dia: '2027-01-08', hora: '11:35' },
    });
    expect(r.solicitudes).toEqual(s);
    const d = detalle(f);
    expect(d.ficha.estado).toBe('en_espera');
    expect(d.solicitudes).toHaveLength(1);
    expect(d.solicitudes[0]).toMatchObject({
      estado: 'abierta', queSePide: 'Carta con el flete corregido',
      promesas: [{ version: 2, resultado: 'vigente' }, { version: 1, resultado: 'cumplida' }],
      entregas: [{ numero: 1, resultado: 'aceptada' }], revision: { venceEn: '2027-01-08T17:35:00Z' },
    });
    expect(d.historial.find((e) => e.tipo === 'solicitud')!.despues).toMatchObject({ otra_vez: true, que_se_pide: 'Carta con el flete corregido' });
    // Mientras sigue abierta, pedirle otra vez sí se rechaza.
    expect(codigoDe(() => ord('solicitar', { fichaId: f, version: version(f), personas: [{ contactoId: carlos }], queSePide: 'x', revision: VIERNES }))).toBe('SOLICITUD_REPETIDA');
    expect(entregar(f, s[0]!, 'Carta corregida')).toMatchObject({ numero: 2, estado: 'por_validar' });
  });

  it('E15 volver a pedirle a quien se descartó con una entrega sin revisar: esa entrega queda devuelta, no colgada', () => {
    const { f, s } = pedir(['Ana', 'Beto'], 1);
    entregar(f, s[0]!, 'Cotización A');
    entregar(f, s[1]!, 'Cotización B');
    ord('aceptarEntrega', { fichaId: f, version: version(f), entregaId: porRevisar(f, 'Beto') });
    ord('descartarSolicitud', { solicitudId: s[0] });
    expect(de(f, 'Ana')).toMatchObject({ estado: 'descartada', entregas: [{ resultado: 'por_revisar' }] });
    ord('solicitar', { fichaId: f, version: version(f), personas: [{ contactoId: de(f, 'Ana').contactoId }], queSePide: 'Cotización con IVA', revision: VIERNES });
    expect(de(f, 'Ana')).toMatchObject({ estado: 'abierta', entregas: [{ numero: 1, resultado: 'devuelta', motivo: 'Cotización con IVA' }] });
    expect(entregar(f, s[0]!, 'Cotización A con IVA').numero).toBe(2);
    expect(de(f, 'Ana').entregas.map((e) => e.resultado)).toEqual(['por_revisar', 'devuelta']);
  });

  it('E11 si Francisco ya la trabaja él (Lista), recibir o devolver no le mueve el estado', () => {
    const { f, s } = pedir(['Carlos']);
    ord('moverEstado', { fichaId: f, version: version(f), destino: 'lista', datos: { siguienteAccion: 'Armarla yo', planFecha: '2027-01-05' } });
    expect(entregar(f, s[0]!).estado).toBe('lista');
    expect(ord<ResultadoEntrega>('devolver', { fichaId: f, version: version(f), entregaId: porRevisar(f, 'Carlos'), motivo: 'Incompleta', revision: VIERNES }).estado).toBe('lista');
    expect(de(f, 'Carlos')).toMatchObject({ estado: 'abierta', revision: { venceEn: '2027-01-08T17:30:00Z' } });
  });

  it('E12 R06: una ficha En espera no pasa a Por validar a mano si nadie ha entregado, aunque tenga evidencia propia', () => {
    const { f, s } = pedir(['Carlos']);
    ord('agregarEvidencia', { fichaId: f, tipo: 'nota', contenido: 'Captura de la conversación' });
    expect(codigoDe(() => ord('moverEstado', { fichaId: f, version: version(f), destino: 'por_validar', datos: {} }))).toBe('FALTA_ENTREGA');
    entregar(f, s[0]!);
    expect(detalle(f).ficha.estado).toBe('por_validar');
  });

  it('E13 ficha cerrada: no se registra, devuelve, acepta ni descarta; el mismo guardado dos veces deja una sola entrega (T01)', () => {
    const { f, s } = pedir(['Carlos', 'Laura']);
    const id = uuid();
    const entrada = { fichaId: f, version: version(f), solicitudId: s[0], descripcion: 'PDF' };
    const uno = b.datos.ordenar('registrarEntrega' as never, id, entrada as never);
    expect(b.datos.ordenar('registrarEntrega' as never, id, entrada as never)).toEqual(uno);
    expect(contar('entrega')).toBe(1);
    const entrega = porRevisar(f, 'Carlos');
    ord('cancelar', { fichaId: f, version: version(f), motivo: 'Ya no' });
    const v = version(f);
    expect(codigoDe(() => ord('registrarEntrega', { fichaId: f, version: v, solicitudId: s[1], descripcion: 'x' }))).toBe('FICHA_CERRADA');
    expect(codigoDe(() => ord('devolver', { fichaId: f, version: v, entregaId: entrega, motivo: 'x', revision: VIERNES }))).toBe('FICHA_CERRADA');
    expect(codigoDe(() => ord('aceptarEntrega', { fichaId: f, version: v, entregaId: entrega }))).toBe('FICHA_CERRADA');
    expect(codigoDe(() => ord('descartarSolicitud', { solicitudId: s[1], motivo: 'x' }))).toBe('FICHA_CERRADA');
  });

  it('E14 todo queda en la Bitácora › Seguimiento, con el nombre de la persona', () => {
    const { f, s } = pedir(['Ana', 'Beto'], 1);
    entregar(f, s[0]!, 'Cotización A');
    ord('devolver', { fichaId: f, version: version(f), entregaId: porRevisar(f, 'Ana'), motivo: 'Sin IVA', revision: VIERNES });
    entregar(f, s[0]!, 'Cotización A con IVA');
    ord('aceptarEntrega', { fichaId: f, version: version(f), entregaId: porRevisar(f, 'Ana') });
    ord('descartarSolicitud', { solicitudId: s[1] });
    const bit = b.datos.consultas.bitacora({ grupo: 'seguimiento' } as never) as Bitacora;
    expect(bit.eventos.map((e) => e.tipo)).toEqual(['solicitud_descartada', 'entrega_aceptada', 'entrega', 'entrega_devuelta', 'entrega', 'solicitud', 'solicitud']);
    expect(bit.eventos.every((e) => typeof (e.despues as { contacto?: unknown }).contacto === 'string')).toBe(true);
  });
});
