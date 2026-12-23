import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  Bitacora, CentroDeAvisos, DetalleFicha, Personas, ResultadoCapturar, ResultadoFicha, ResultadoGuardarProveedor, ResultadoSolicitar,
} from '../../src/compartido/tipos';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H02.4 · Solicitar y esperar: una o varias personas, promesa opcional, zona del contacto y revisión obligatoria (18.3: datos ficticios).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const proveedor = (nombre = 'Suspensiones Ejemplo') => ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre }).proveedorId;
const contacto = (nombre: string, proveedorId: string | null, zona = 'America/Monterrey') =>
  ord<{ contactoId: string }>('guardarContacto', { proveedorId, nombre, zona }).contactoId;
const capturar = (texto = 'Pedir carta a Carlos') => ord<ResultadoCapturar>('capturar', { texto, origen: 'whatsapp' }).fichaId;
const detalle = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const eventos = () => b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get() as number;
const contar = (tabla: string) => b.db.prepare(`SELECT COUNT(*) FROM ${tabla}`).pluck().get() as number;
const REVISION = { dia: '2027-01-06', hora: '10:00' };
const pedir = (fichaId: string, extra: object) =>
  ord<ResultadoSolicitar>('solicitar', { fichaId, version: detalle(fichaId).ficha.version, queSePide: 'Carta con plazo, límite y flete', revision: REVISION, ...extra });

describe('H02.4 solicitar (14.2; R02, R14, R19)', () => {
  it('T02 pasar a En espera sin revisión responde FALTA_REVISION y no guarda nada', () => {
    const f = capturar();
    const carlos = contacto('Carlos', proveedor());
    const n = eventos();
    let error: unknown;
    try { ord('solicitar', { fichaId: f, version: 1, personas: [{ contactoId: carlos }], queSePide: 'Carta de crédito' }); } catch (e) { error = e; }
    expect(error).toMatchObject({ codigo: 'FALTA_REVISION', detalle: { faltantes: ['FALTA_REVISION'] } });
    expect(detalle(f).ficha).toMatchObject({ estado: 'bandeja', version: 1 });
    expect(contar('solicitud')).toBe(0);
    expect(contar('revision')).toBe(0);
    expect(eventos()).toBe(n);
    // Lo mismo por el camino viejo: mover el estado a mano tampoco deja esperar sin control.
    expect(codigoDe(() => ord('moverEstado', { fichaId: f, version: 1, destino: 'en_espera', datos: {} }))).toBe('FALTA_SOLICITUD');
    // Con la revisión, pasa.
    const r = pedir(f, { personas: [{ contactoId: carlos }] });
    expect(r).toMatchObject({ fichaId: f, version: 2 });
    expect(detalle(f).ficha.estado).toBe('en_espera');
  });

  it('S01 sin persona o sin decir qué se pide se rechaza con la lista completa de lo que falta', () => {
    const f = capturar();
    let error: unknown;
    try { ord('solicitar', { fichaId: f, version: 1, personas: [], queSePide: '   ' }); } catch (e) { error = e; }
    expect(error).toMatchObject({ codigo: 'FALTA_PERSONA', detalle: { faltantes: ['FALTA_PERSONA', 'FALTA_SOLICITUD', 'FALTA_REVISION'] } });
    expect(contar('solicitud')).toBe(0);
  });

  it('S02 una persona con promesa: solicitud, promesa vigente, revisión de seguimiento y ficha En espera con su proveedor', () => {
    const p = proveedor();
    const carlos = contacto('Carlos', p);
    const f = capturar();
    const r = pedir(f, { personas: [{ contactoId: carlos, promesa: { cuando: { dia: '2027-01-07', hora: '17:00' }, de: 'mia' } }] });
    const d = detalle(f);
    expect(d.ficha).toMatchObject({ estado: 'en_espera', version: 2, proveedorId: p });
    expect(d.proveedor?.nombre).toBe('Suspensiones Ejemplo');
    expect(d.minimoRespuestas).toBe(1);
    expect(d.solicitudes).toHaveLength(1);
    expect(d.solicitudes[0]).toMatchObject({
      id: r.solicitudes[0], contacto: 'Carlos', queSePide: 'Carta con plazo, límite y flete', estado: 'abierta',
      proveedor: { id: p, nombre: 'Suspensiones Ejemplo' },
      promesas: [{ version: 1, venceEn: '2027-01-07T23:00:00Z', zonaAcordada: 'America/Monterrey', resultado: 'vigente', distintas: false }],
      revision: { venceEn: '2027-01-06T16:00:00Z', exigible: false },
    });
    expect(d.revisiones).toMatchObject([{ motivo: 'seguimiento', venceEn: '2027-01-06T16:00:00Z', contacto: 'Carlos', solicitudId: r.solicitudes[0] }]);
    // Historial: solicitud, recordatorio y cambio de estado, con nombres y sin identificadores sueltos.
    const tipos = d.historial.map((e) => e.tipo);
    expect(tipos.slice(0, 3).sort()).toEqual(['estado', 'revision', 'solicitud']);
    const s = d.historial.find((e) => e.tipo === 'solicitud')!;
    expect(s.despues).toMatchObject({ contacto: 'Carlos', proveedor: 'Suspensiones Ejemplo', que_se_pide: 'Carta con plazo, límite y flete', promesa: '2027-01-07T23:00:00Z' });
    expect(d.historial.find((e) => e.tipo === 'estado')!.despues).toMatchObject({ estado: 'en_espera', proveedor: 'Suspensiones Ejemplo' });
  });

  it('S03 la promesa es opcional: «sin promesa confirmada» guarda la solicitud y su revisión', () => {
    const f = capturar();
    const laura = contacto('Laura', null);
    pedir(f, { personas: [{ contactoId: laura }] });
    const d = detalle(f);
    expect(d.solicitudes[0]).toMatchObject({ contacto: 'Laura', proveedor: null, promesas: [] });
    expect(d.solicitudes[0]!.revision).not.toBeNull();
    expect(d.ficha.proveedorId).toBeNull();                            // una persona interna no liga proveedor
    expect(contar('promesa')).toBe(0);
  });

  it('T27 contactos en Cancún y Hermosillo: las 17:00 de allá son las 16:00 y las 18:00 de Monterrey', () => {
    const p = proveedor();
    const cancun = contacto('Ana de Cancún', p, 'America/Cancun');
    const hermosillo = contacto('Hugo de Hermosillo', p, 'America/Hermosillo');
    const f = capturar('Pedir lista de precios');
    const alla = { cuando: { dia: '2027-01-07', hora: '17:00' }, de: 'contacto' };
    pedir(f, { personas: [{ contactoId: cancun, promesa: alla }, { contactoId: hermosillo, promesa: alla }], minimo: 2 });
    const [a, h] = detalle(f).solicitudes;
    expect(a!.promesas[0]).toMatchObject({
      venceEn: '2027-01-07T22:00:00Z', zonaAcordada: 'America/Cancun',
      aqui: { dia: '2027-01-07', hora: '16:00' }, alla: { dia: '2027-01-07', hora: '17:00' }, distintas: true,
    });
    expect(h!.promesas[0]).toMatchObject({
      venceEn: '2027-01-08T00:00:00Z', zonaAcordada: 'America/Hermosillo',
      aqui: { dia: '2027-01-07', hora: '18:00' }, alla: { dia: '2027-01-07', hora: '17:00' }, distintas: true,
    });
    expect(detalle(f).minimoRespuestas).toBe(2);
  });

  it('S04 varias personas (R14): una solicitud y una revisión por cada una; el mínimo no puede pasar del total', () => {
    const p = proveedor();
    const [uno, dos, tres] = ['Uno', 'Dos', 'Tres'].map((n) => contacto(n, p)) as [string, string, string];
    const f = capturar('Cotizar amortiguadores');
    expect(codigoDe(() => pedir(f, { personas: [{ contactoId: uno }, { contactoId: dos }], minimo: 3 }))).toBe('MINIMO_INVALIDO');
    expect(codigoDe(() => pedir(f, { personas: [{ contactoId: uno }, { contactoId: uno }] }))).toBe('PERSONA_REPETIDA');
    expect(contar('solicitud')).toBe(0);
    pedir(f, { personas: [{ contactoId: uno }, { contactoId: dos }, { contactoId: tres }], minimo: 2 });
    const d = detalle(f);
    expect(d.solicitudes.map((s) => s.contacto)).toEqual(['Uno', 'Dos', 'Tres']);
    expect(d.revisiones).toHaveLength(3);
    expect(new Set(d.revisiones.map((r) => r.solicitudId)).size).toBe(3);
    expect(d.minimoRespuestas).toBe(2);
    expect(d.historial.filter((e) => e.tipo === 'solicitud')).toHaveLength(3);
    expect(d.historial.filter((e) => e.tipo === 'estado')).toHaveLength(1);
  });

  it('S05 ya En espera se puede sumar a otra persona; a la misma persona no se le pide dos veces', () => {
    const p = proveedor();
    const carlos = contacto('Carlos', p), laura = contacto('Laura', null);
    const f = capturar();
    pedir(f, { personas: [{ contactoId: carlos }] });
    expect(codigoDe(() => pedir(f, { personas: [{ contactoId: carlos }] }))).toBe('SOLICITUD_REPETIDA');
    const antes = detalle(f).ficha.version;
    const r = pedir(f, { personas: [{ contactoId: laura }], queSePide: 'Autorizar la carta' });
    expect(r.version).toBe(antes);                                     // la ficha no cambió: solo se sumó una persona
    const d = detalle(f);
    expect(d.ficha.estado).toBe('en_espera');
    expect(d.solicitudes.map((s) => [s.contacto, s.queSePide])).toEqual([['Carlos', 'Carta con plazo, límite y flete'], ['Laura', 'Autorizar la carta']]);
    expect(d.revisiones).toHaveLength(2);
    // Subir el mínimo al sumar personas sí cambia la ficha y queda en el historial.
    const otra = contacto('Marta', null);
    const s = pedir(f, { personas: [{ contactoId: otra }], minimo: 2 });
    expect(s.version).toBe(antes + 1);
    expect(detalle(f).historial[0]).toMatchObject({ tipo: 'editada', antes: { minimo_respuestas: 1 }, despues: { minimo_respuestas: 2 } });
  });

  it('S06 fechas: la revisión y la promesa deben ser futuras y existir', () => {
    const f = capturar();
    const carlos = contacto('Carlos', null);
    const base = { fichaId: f, version: 1, personas: [{ contactoId: carlos }], queSePide: 'Carta' };
    expect(codigoDe(() => ord('solicitar', { ...base, revision: { dia: '2027-01-04', hora: '07:59' } }))).toBe('FECHA_PASADA');
    expect(codigoDe(() => ord('solicitar', { ...base, revision: { dia: '2027-02-30', hora: '10:00' } }))).toBe('FECHA_INVALIDA');
    expect(codigoDe(() => ord('solicitar', {
      ...base, revision: REVISION, personas: [{ contactoId: carlos, promesa: { cuando: { dia: '2027-01-03', hora: '17:00' }, de: 'mia' } }],
    }))).toBe('PROMESA_PASADA');
    expect(contar('solicitud')).toBe(0);
    expect(detalle(f).ficha.estado).toBe('bandeja');
  });

  it('S07 personas: una que no existe, una inactiva o una ficha cerrada se rechazan; versión vieja, conflicto', () => {
    const f = capturar();
    const p = proveedor();
    const carlos = contacto('Carlos', p);
    expect(codigoDe(() => pedir(f, { personas: [{ contactoId: uuid() }] }))).toBe('CONTACTO_NO_ENCONTRADO');
    ord('guardarContacto', { contactoId: carlos, proveedorId: p, nombre: 'Carlos', zona: 'America/Monterrey', activo: false });
    expect(codigoDe(() => pedir(f, { personas: [{ contactoId: carlos }] }))).toBe('CONTACTO_INACTIVO');
    const laura = contacto('Laura', null);
    expect(codigoDe(() => ord('solicitar', { fichaId: f, version: 9, personas: [{ contactoId: laura }], queSePide: 'x', revision: REVISION }))).toBe('CONFLICTO_VERSION');
    ord<ResultadoFicha>('cancelar', { fichaId: f, version: 1, motivo: 'Ya no hace falta' });
    expect(codigoDe(() => pedir(f, { personas: [{ contactoId: laura }] }))).toBe('FICHA_CERRADA');
    expect(codigoDe(() => pedir(uuid(), { personas: [{ contactoId: laura }] }))).toBe('NO_ENCONTRADA');
  });

  it('S08 llega la hora de volver a preguntar: un aviso; reprogramarlo conserva a la persona', () => {
    const carlos = contacto('Carlos', proveedor()), laura = contacto('Laura', null);
    const f = capturar();
    pedir(f, { personas: [{ contactoId: carlos }, { contactoId: laura }] });
    b.reloj.poner('2027-01-06T10:00');
    b.datos.ordenar('revisarReloj', uuid(), {} as never);
    const avisos = (b.datos.consultas.avisos({} as never) as CentroDeAvisos).avisos;
    expect(avisos).toHaveLength(2);
    expect(detalle(f).solicitudes.every((s) => s.revision?.exigible)).toBe(true);
    ord('atenderAviso', { avisoId: avisos[0]!.id, resolucion: { tipo: 'reprogramar', cuando: { dia: '2027-01-07', hora: '09:00' }, motivo: 'Dijo que mañana' } });
    const d = detalle(f);
    expect(d.revisiones).toHaveLength(2);
    expect(d.solicitudes.map((s) => s.revision?.venceEn).sort()).toEqual(['2027-01-06T16:00:00Z', '2027-01-07T15:00:00Z']);
    expect(d.revisiones.every((r) => r.solicitudId && r.contacto)).toBe(true);
    expect(d.ficha.estado).toBe('en_espera');
  });

  it('S09 cancelar una ficha En espera retira sus revisiones; la solicitud y su promesa quedan en el historial', () => {
    const carlos = contacto('Carlos', proveedor());
    const f = capturar();
    pedir(f, { personas: [{ contactoId: carlos, promesa: { cuando: { dia: '2027-01-07', hora: '17:00' }, de: 'mia' } }] });
    ord('cancelar', { fichaId: f, version: detalle(f).ficha.version, motivo: 'El proveedor cerró' });
    const d = detalle(f);
    expect(d.ficha.estado).toBe('cancelada');
    expect(d.revisiones).toHaveLength(0);
    expect(d.solicitudes).toHaveLength(1);
    b.reloj.poner('2027-01-09T10:00');
    b.datos.ordenar('revisarReloj', uuid(), {} as never);
    expect((b.datos.consultas.avisos({} as never) as CentroDeAvisos).avisos).toHaveLength(0);
  });

  it('S10 personas para pedir: activas, con su proveedor y su zona; las internas al final. Bitácora › Seguimiento', () => {
    const p = proveedor('Frenos Prueba');
    contacto('Zoe', p, 'America/Cancun');
    const inactivo = contacto('Beto', p);
    ord('guardarContacto', { contactoId: inactivo, proveedorId: p, nombre: 'Beto', zona: 'America/Monterrey', activo: false });
    const interna = contacto('Ana de Finanzas', null);
    const r = b.datos.consultas.personas({} as never) as Personas;
    expect(r.zona).toBe('America/Monterrey');
    expect(r.personas.map((x) => [x.nombre, x.proveedor?.nombre ?? null, x.zona])).toEqual([
      ['Zoe', 'Frenos Prueba', 'America/Cancun'], ['Ana de Finanzas', null, 'America/Monterrey'],
    ]);
    const f = capturar();
    pedir(f, { personas: [{ contactoId: interna }] });
    const bit = b.datos.consultas.bitacora({ grupo: 'seguimiento' } as never) as Bitacora;
    expect(bit.eventos.map((e) => e.tipo)).toEqual(['solicitud']);
  });

  it('S11 si el contacto cambia de zona después, la promesa no se mueve: conserva su instante y la zona en que se dijo', () => {
    const p = proveedor();
    const ana = contacto('Ana', p, 'America/Cancun');
    const f = capturar();
    pedir(f, { personas: [{ contactoId: ana, promesa: { cuando: { dia: '2027-01-07', hora: '17:00' }, de: 'contacto' } }] });
    ord('guardarContacto', { contactoId: ana, proveedorId: p, nombre: 'Ana', zona: 'America/Hermosillo' });
    const promesa = detalle(f).solicitudes[0]!.promesas[0]!;
    expect(promesa).toMatchObject({ venceEn: '2027-01-07T22:00:00Z', zonaAcordada: 'America/Cancun' });
    // Lo que se muestra es su hora de hoy: ahora vive en Hermosillo.
    expect(promesa).toMatchObject({ aqui: { hora: '16:00' }, alla: { hora: '15:00' }, distintas: true });
  });

  it('T16 una ficha o un contacto de otro espacio no existen', () => {
    const f = capturar();
    const carlos = contacto('Carlos', null);
    b.db.prepare("INSERT INTO espacio (id, nombre, zona, creado_en) VALUES ('otro', 'Otro', 'America/Monterrey', '2027-01-01T00:00:00Z')").run();
    b.db.prepare("INSERT INTO contacto (id, espacio_id, nombre) VALUES ('00000000-0000-4000-8000-000000000001', 'otro', 'Ajeno')").run();
    expect(codigoDe(() => pedir(f, { personas: [{ contactoId: '00000000-0000-4000-8000-000000000001' }] }))).toBe('CONTACTO_NO_ENCONTRADO');
    expect(codigoDe(() => pedir(f, { personas: [{ contactoId: carlos }] }))).toBe('');
  });
});
