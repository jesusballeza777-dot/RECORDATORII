import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  DetalleFicha, Hoy, Proximos, ResultadoCapturar, ResultadoEntrega, ResultadoFicha, ResultadoGuardarProveedor, ResultadoSolicitar, Seguimiento, Tablero,
} from '../../src/compartido/tipos';
import type { AvisoPC } from '../../src/principal/escritorio/notificador';
import { crearProgramador } from '../../src/principal/programador/programador';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// Lo que encontró la auditoría independiente de F02 (AFnn = número del hallazgo). Datos ficticios (18.3).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const detalle = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const version = (fichaId: string) => detalle(fichaId).ficha.version;
const de = (f: string, nombre: string) => detalle(f).solicitudes.find((s) => s.contacto === nombre)!;
const proveedor = (nombre = 'Proveedor Ejemplo') => ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre }).proveedorId;
const contacto = (nombre: string, proveedorId: string | null = null) =>
  ord<{ contactoId: string }>('guardarContacto', { proveedorId, nombre, zona: 'America/Monterrey' }).contactoId;
const JUEVES = { dia: '2027-01-07', hora: '17:00' };

/** Una ficha En espera: se le pide a cada persona, con promesa para el jueves 17:00 y «volver a preguntar» el miércoles 10:00. */
function pedir(nombres: string[], o: { minimo?: number; revision?: { dia: string; hora: string }; proveedorId?: string; sinPromesa?: boolean } = {}) {
  const f = ord<ResultadoCapturar>('capturar', { texto: 'Cotizar balatas', origen: 'whatsapp' }).fichaId;
  const personas = nombres.map((n) => ({ contactoId: contacto(n, o.proveedorId ?? null), ...(o.sinPromesa ? {} : { promesa: { cuando: JUEVES, de: 'mia' } }) }));
  const r = ord<ResultadoSolicitar>('solicitar', {
    fichaId: f, version: 1, personas, queSePide: 'Cotización de balatas', revision: o.revision ?? { dia: '2027-01-06', hora: '10:00' }, ...(o.minimo ? { minimo: o.minimo } : {}),
  });
  return { f, s: r.solicitudes };
}
const entregar = (f: string, s: string) => ord<ResultadoEntrega>('registrarEntrega', { fichaId: f, version: version(f), solicitudId: s, descripcion: 'Cotización en PDF' });
const gestion = (f: string, s: string, respuesta = 'sin_respuesta') =>
  ord('registrarGestion', { fichaId: f, version: version(f), solicitudId: s, medio: 'whatsapp', respuesta, revision: { dia: '2027-01-08', hora: '10:00' } });

describe('Auditoría de F02', () => {
  it('AF01 «Lo hago yo» con alguien pendiente exige fecha propia: al soltar a esa persona la ficha no se pierde de Hoy', () => {
    const { f, s } = pedir(['Carlos']);
    const mover = (planFecha: string | null) => ord<ResultadoFicha>('moverEstado', { fichaId: f, version: version(f), destino: 'lista', datos: { siguienteAccion: 'Armar la carta yo', planFecha } });
    // El «volver a preguntar» a Carlos no cuenta como fecha de la ficha: se va con él.
    expect(codigoDe(() => mover(null))).toBe('FALTA_FECHA');
    expect(detalle(f).ficha.estado).toBe('en_espera');
    mover('2027-01-04');
    // Tampoco se le puede quitar la fecha después mientras solo tenga el seguimiento de Carlos.
    expect(codigoDe(() => ord('editarFicha', { fichaId: f, version: version(f), campos: { planFecha: null } }))).toBe('FALTA_FECHA');
    ord('descartarSolicitud', { solicitudId: s[0]!, motivo: 'Lo resolví por mi cuenta' });
    const d = detalle(f);
    expect(d.ficha).toMatchObject({ estado: 'lista', planFecha: '2027-01-04' });
    expect(d.revisiones).toHaveLength(0);
    expect((b.datos.consultas.hoy(undefined) as Hoy).planeadas.map((x) => x.id)).toEqual([f]);
    // Con un recordatorio propio sí puede quedarse sin día de plan.
    ord('programarRevision', { fichaId: f, motivo: 'manual', cuando: { dia: '2027-01-05', hora: '10:00' } });
    expect(ord<ResultadoFicha>('editarFicha', { fichaId: f, version: version(f), campos: { planFecha: null } }).version).toBeGreaterThan(d.ficha.version);
  });

  it('AF02 la burbuja distingue el recordatorio propio del «volver a preguntar»: solo el propio se puede mover una hora', () => {
    const { f } = pedir(['Carlos'], { revision: { dia: '2027-01-04', hora: '10:00' } });
    ord('programarRevision', { fichaId: f, motivo: 'manual', cuando: { dia: '2027-01-04', hora: '15:00' } });
    const proximos = () => (b.datos.consultas.proximos(undefined) as Proximos).proximos.map((p) => [p.tipo, p.cuando]);
    expect(proximos()).toEqual([['seguimiento', '2027-01-04T16:00:00Z'], ['recordatorio', '2027-01-04T21:00:00Z'], ['promesa', '2027-01-07T23:00:00Z']]);
    // «+1 h» de la burbuja (programarRevision manual) mueve el recordatorio propio y deja intacto el seguimiento.
    ord('programarRevision', { fichaId: f, motivo: 'manual', cuando: { dia: '2027-01-04', hora: '16:00' } });
    expect(proximos()).toEqual([['seguimiento', '2027-01-04T16:00:00Z'], ['recordatorio', '2027-01-04T22:00:00Z'], ['promesa', '2027-01-07T23:00:00Z']]);
    expect(de(f, 'Carlos').revision).toMatchObject({ venceEn: '2027-01-04T16:00:00Z' });
  });

  it('AF03 una ficha reabierta que pedía dos respuestas acepta que se le vuelva a pedir a una sola persona', () => {
    const { f } = pedir(['Ana', 'Beto'], { minimo: 2 });
    ord('cancelar', { fichaId: f, version: version(f), motivo: 'Se pospuso la compra' });
    ord('reabrir', { fichaId: f, version: version(f), motivo: 'Sí se va a comprar', siguienteAccion: 'Volver a cotizar', planFecha: '2027-01-05' });
    expect(detalle(f).minimoRespuestas).toBe(2);
    const r = ord<ResultadoSolicitar>('solicitar', {
      fichaId: f, version: version(f), personas: [{ contactoId: contacto('Caro') }], queSePide: 'Cotización nueva', revision: { dia: '2027-01-06', hora: '10:00' },
    });
    expect(r.solicitudes).toHaveLength(1);
    expect(detalle(f)).toMatchObject({ ficha: { estado: 'en_espera' }, minimoRespuestas: 1 });
    // Pedir un mínimo imposible a propósito se sigue rechazando.
    const otra = pedir(['Dani']);
    expect(codigoDe(() => ord('solicitar', {
      fichaId: otra.f, version: version(otra.f), personas: [{ contactoId: contacto('Eva') }], queSePide: 'x', revision: { dia: '2027-01-06', hora: '10:00' }, minimo: 3,
    }))).toBe('MINIMO_INVALIDO');
  });

  it('AF04 quien ya entregó sí respondió: la cuenta de «sin respuesta» empieza de nuevo después de su entrega', () => {
    const { f, s } = pedir(['Carlos']);
    const fila = () => (b.datos.consultas.seguimiento({} as never) as Seguimiento).filas.find((x) => x.clave === s[0])!;
    b.reloj.poner('2027-01-05T09:00');
    gestion(f, s[0]!);
    b.reloj.poner('2027-01-05T12:00');
    gestion(f, s[0]!);
    expect(de(f, 'Carlos')).toMatchObject({ sinRespuesta: 2, escalar: true });
    expect(fila()).toMatchObject({ sinRespuesta: 2, escalar: true });
    b.reloj.poner('2027-01-06T09:00');
    const e = entregar(f, s[0]!);
    b.reloj.poner('2027-01-06T09:30');
    ord('devolver', { fichaId: f, version: version(f), entregaId: e.entregaId, motivo: 'Falta el flete', revision: { dia: '2027-01-08', hora: '10:00' } });
    expect(de(f, 'Carlos')).toMatchObject({ estado: 'abierta', sinRespuesta: 0, escalar: false });
    expect(fila()).toMatchObject({ sinRespuesta: 0, escalar: false });
    expect(de(f, 'Carlos').gestiones).toHaveLength(2);              // las gestiones siguen en su lugar: nada se borra
    b.reloj.poner('2027-01-07T09:00');
    gestion(f, s[0]!);
    expect(de(f, 'Carlos')).toMatchObject({ sinRespuesta: 1, escalar: false });
  });

  it('AF05 la ficha sabe a qué etapa pertenece y cómo va, para proponerla como lograda al completar (5.3)', () => {
    const p = proveedor();
    const f = ord<ResultadoCapturar>('capturar', { texto: 'Pedir carta de crédito', origen: 'manual' }).fichaId;
    expect(detalle(f).etapa).toBeNull();
    ord('editarFicha', { fichaId: f, version: 1, campos: { proveedorId: p, etapaClave: 'credito' } });
    expect(detalle(f).etapa).toEqual({ clave: 'credito', situacion: 'sin_iniciar' });
    ord('completar', { fichaId: f, version: version(f), resultado: 'Carta recibida' });
    expect(detalle(f)).toMatchObject({ ficha: { estado: 'completada' }, etapa: { clave: 'credito', situacion: 'sin_iniciar' } });
    // Nada se marca solo: la etapa cambia cuando Francisco la resuelve.
    ord('resolverEtapa', { proveedorId: p, etapa: 'credito', situacion: 'lograda', evidencia: 'Carta de crédito CC-01' });
    expect(detalle(f).etapa).toEqual({ clave: 'credito', situacion: 'lograda' });
  });

  it('AF06 completar da por aceptado lo que ya había llegado; cancelar no acepta nada', () => {
    const uno = pedir(['Carlos']);
    entregar(uno.f, uno.s[0]!);
    ord('completar', { fichaId: uno.f, version: version(uno.f), resultado: 'Con la carta bastó' });
    expect(de(uno.f, 'Carlos')).toMatchObject({ estado: 'aceptada', entregas: [{ numero: 1, resultado: 'aceptada' }], revision: null });
    expect(detalle(uno.f).historial.filter((x) => x.tipo === 'solicitud_descartada')).toHaveLength(0);
    const dos = pedir(['Laura']);
    entregar(dos.f, dos.s[0]!);
    ord('cancelar', { fichaId: dos.f, version: version(dos.f), motivo: 'Ya no se necesita' });
    expect(de(dos.f, 'Laura')).toMatchObject({ estado: 'descartada', entregas: [{ numero: 1, resultado: 'por_revisar' }] });
    expect(b.db.prepare("SELECT COUNT(*) FROM revision WHERE estado = 'activa'").pluck().get()).toBe(0);
  });

  it('AF07 tablero: una ficha ligada a una etapa que no es columna del proveedor cuenta en su primera columna', () => {
    const p = proveedor();
    const f = ord<ResultadoCapturar>('capturar', { texto: 'Pedir carta de crédito', origen: 'manual' }).fichaId;
    ord('editarFicha', { fichaId: f, version: 1, campos: { proveedorId: p, etapaClave: 'credito' } });
    const tarjetas = () => (b.datos.consultas.tablero(undefined) as Tablero).columnas.filter((c) => c.tarjetas.length > 0).map((c) => [c.clave, c.tarjetas[0]!.abiertas]);
    // Todo «sin iniciar»: el proveedor solo aparece en Acercamiento, y ahí se cuenta su pendiente de Crédito.
    expect(tarjetas()).toEqual([['acercamiento', 1]]);
    ord('resolverEtapa', { proveedorId: p, etapa: 'acercamiento', situacion: 'lograda', evidencia: 'Primera llamada' });
    ord('resolverEtapa', { proveedorId: p, etapa: 'credito', situacion: 'en_negociacion' });
    expect(tarjetas()).toEqual([['credito', 1]]);
  });

  it('AF08 revisión y promesa a la misma hora: Windows recibe un solo aviso, con los dos renglones (7.4)', () => {
    const { f } = pedir(['Carlos'], { revision: JUEVES });
    const enPC: AvisoPC[] = [];
    const prog = crearProgramador({
      datos: b.datos, mostrar: (a, s) => { enPC.push(a); s.resultado(a.avisoIds, 'enviado'); }, retirar: () => undefined,
      abrirFicha: () => undefined, abrirAvisos: () => undefined, alCambiar: () => undefined,
      textos: {
        numero: (n) => `P-${n}`, motivos: { revision_exigible: 'Toca dar seguimiento', promesa_incumplida: 'No llegó lo prometido', limite_vencido: 'Venció el límite' },
        varios: () => 'x', repasoTitulo: 'x', repaso: () => 'x',
      },
    });
    b.reloj.poner('2027-01-07T16:59:59');
    prog.revisar();
    expect(enPC).toHaveLength(0);
    // 17:00:00: ya toca dar seguimiento y queda guardado, pero la promesa se incumple un segundo después: el aviso espera.
    b.reloj.poner('2027-01-07T17:00:00');
    prog.revisar();
    expect(enPC).toHaveLength(0);
    expect(b.db.prepare("SELECT motivo, estado FROM aviso WHERE ficha_id = ?").all(f)).toEqual([{ motivo: 'revision_exigible', estado: 'pendiente' }]);
    expect(prog.siguienteHecho()).toBe(Date.parse('2027-01-07T23:00:00Z'));    // se despierta en el segundo siguiente (mínimo 1 s)
    b.reloj.poner('2027-01-07T17:00:01');
    prog.revisar();
    expect(enPC).toHaveLength(1);
    expect(enPC[0]!.motivos).toEqual(['Toca dar seguimiento', 'No llegó lo prometido']);
    prog.revisar();
    expect(enPC).toHaveLength(1);
    // Sin promesa a esa hora, la revisión avisa en su segundo exacto, como siempre.
    const otra = pedir(['Laura'], { revision: { dia: '2027-01-07', hora: '18:00' }, sinPromesa: true });
    b.reloj.poner('2027-01-07T18:00:00');
    prog.revisar();
    expect(enPC).toHaveLength(2);
    expect(enPC[1]).toMatchObject({ fichaId: otra.f, motivos: ['Toca dar seguimiento'] });
  });

  it('AF09 Por validar por trabajo propio: se puede soltar a la última persona y la ficha sigue Por validar', () => {
    const { f, s } = pedir(['Carlos']);
    ord('moverEstado', { fichaId: f, version: version(f), destino: 'lista', datos: { siguienteAccion: 'Armar la carta yo', planFecha: '2027-01-04' } });
    ord('agregarEvidencia', { fichaId: f, tipo: 'nota', contenido: 'Carta armada con datos del año pasado' });
    ord('moverEstado', { fichaId: f, version: version(f), destino: 'por_validar', datos: {} });
    ord('descartarSolicitud', { solicitudId: s[0]!, motivo: 'Lo resolví por mi cuenta' });
    expect(detalle(f)).toMatchObject({ ficha: { estado: 'por_validar' }, solicitudes: [{ estado: 'descartada' }] });
    // Sin evidencia propia, la última persona de una ficha En espera no se puede soltar (hay que decidir qué sigue).
    const otra = pedir(['Laura']);
    expect(codigoDe(() => ord('descartarSolicitud', { solicitudId: otra.s[0]!, motivo: 'Ya no' }))).toBe('ULTIMA_SOLICITUD');
  });
});
