import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  Bitacora, CentroDeAvisos, DetalleFicha, Hoy, Proximos, ResultadoCapturar, ResultadoGestion, ResultadoGuardarProveedor, ResultadoSolicitar,
} from '../../src/compartido/tipos';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H02.5 · Gestiones y promesas: sin respuesta, acuse o promesa; promesa incumplida y sugerencia de escalar (18.3: datos ficticios).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const detalle = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const avisos = () => (b.datos.consultas.avisos({} as never) as CentroDeAvisos).avisos;
const reloj = () => b.datos.ordenar('revisarReloj', uuid(), {} as never) as { creados: number };
const eventos = () => b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get() as number;
const contar = (tabla: string) => b.db.prepare(`SELECT COUNT(*) FROM ${tabla}`).pluck().get() as number;
const contacto = (nombre: string, proveedorId: string | null, zona = 'America/Monterrey') =>
  ord<{ contactoId: string }>('guardarContacto', { proveedorId, nombre, zona }).contactoId;

/** P-041 hasta el paso 2: lunes 08:25, solicitud a Carlos con promesa jue 7 17:00 y revisión mié 6 10:00. */
function pedirACarlos(promesa: object | null = { cuando: { dia: '2027-01-07', hora: '17:00' }, de: 'mia' }) {
  const p = ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre: 'Suspensiones Ejemplo' }).proveedorId;
  const carlos = contacto('Carlos', p);
  const f = ord<ResultadoCapturar>('capturar', { texto: 'Pedir carta a Carlos', origen: 'whatsapp' }).fichaId;
  b.reloj.poner('2027-01-04T08:25');
  const r = ord<ResultadoSolicitar>('solicitar', {
    fichaId: f, version: 1, personas: [{ contactoId: carlos, ...(promesa ? { promesa } : {}) }],
    queSePide: 'Carta con plazo, límite y flete', revision: { dia: '2027-01-06', hora: '10:00' },
  });
  return { f, s: r.solicitudes[0]!, carlos, p };
}
const gestion = (f: string, s: string, extra: object) =>
  ord<ResultadoGestion>('registrarGestion', { fichaId: f, version: detalle(f).ficha.version, solicitudId: s, medio: 'whatsapp', ...extra });
const MANANA = { dia: '2027-01-08', hora: '09:00' };

describe('H02.5 registrarGestion (14.2; R03 a R06, R12)', () => {
  it('T05 promesa incumplida, registrar promesa nueva: quedan ambas; la primera, incumplida', () => {
    const { f, s } = pedirACarlos();
    // Jueves 17:00 en punto: todavía no se incumple. Un segundo después, sí (7.2).
    b.reloj.poner('2027-01-07T17:00');
    expect(reloj().creados).toBe(1);                                   // solo la revisión del miércoles, que nadie atendió
    expect(detalle(f).solicitudes[0]!.promesas[0]!.resultado).toBe('vigente');
    b.reloj.poner('2027-01-07T17:00:01');
    expect(reloj().creados).toBe(1);
    expect(avisos().map((a) => a.motivo).sort()).toEqual(['promesa_incumplida', 'revision_exigible']);
    expect(detalle(f).solicitudes[0]!.promesas[0]).toMatchObject({ version: 1, resultado: 'incumplida' });
    expect(reloj().creados).toBe(0);                                   // una sola vez (R05)
    // 17:10 · gestión 2 del caso: «mañana a las 9».
    b.reloj.poner('2027-01-07T17:10');
    const r = gestion(f, s, { respuesta: 'promesa', resumen: 'Mañana a las 9', promesa: { cuando: MANANA, de: 'mia' }, revision: { dia: '2027-01-08', hora: '09:05' } });
    expect(r).toMatchObject({ numero: 1, avisosAtendidos: 2, escalar: false });
    const d = detalle(f);
    expect(d.solicitudes[0]!.promesas.map((p) => [p.version, p.resultado, p.venceEn])).toEqual([
      [2, 'vigente', '2027-01-08T15:00:00Z'], [1, 'incumplida', '2027-01-07T23:00:00Z'],
    ]);
    expect(contar('promesa')).toBe(2);
    expect(d.ficha.estado).toBe('en_espera');
    expect(avisos()).toHaveLength(0);                                  // la gestión atendió los dos avisos (R03)
    expect(d.historial.filter((e) => e.tipo === 'promesa_incumplida')).toHaveLength(1);
    expect(d.historial.find((e) => e.tipo === 'promesa_incumplida')).toMatchObject({ actor: 'reloj', despues: { contacto: 'Carlos', version: 1 } });
    // La promesa nueva también vence y avisa por su cuenta (10.2).
    b.reloj.poner('2027-01-08T09:00:01');
    expect(reloj().creados).toBe(1);
    expect(avisos().map((a) => a.motivo)).toEqual(['promesa_incumplida']);
    expect(detalle(f).solicitudes[0]!.promesas.map((p) => p.resultado)).toEqual(['incumplida', 'incumplida']);
  });

  it('T06 ficha En espera, registrar acuse: sigue En espera y la promesa no se toca', () => {
    const { f, s } = pedirACarlos();
    b.reloj.poner('2027-01-06T10:00');
    reloj();
    const r = gestion(f, s, { medio: 'llamada', respuesta: 'acuse', resumen: 'Recibido, lo está revisando', revision: { dia: '2027-01-07', hora: '17:00' } });
    const d = detalle(f);
    expect(d.ficha.estado).toBe('en_espera');
    expect(d.ficha.version).toBe(r.version);
    expect(d.solicitudes[0]).toMatchObject({
      estado: 'abierta', promesas: [{ version: 1, resultado: 'vigente', venceEn: '2027-01-07T23:00:00Z' }],
      revision: { venceEn: '2027-01-07T23:00:00Z', exigible: false },
      gestiones: [{ medio: 'llamada', respuesta: 'acuse', resumen: 'Recibido, lo está revisando', ocurridaEn: '2027-01-06T16:00:00Z' }],
    });
    expect(r.avisosAtendidos).toBe(1);
    expect(avisos()).toHaveLength(0);
    expect(contar('entrega')).toBe(0);
    // En el historial queda la gestión y el nuevo «volver a preguntar».
    expect(d.historial.slice(0, 2).map((e) => e.tipo).sort()).toEqual(['gestion', 'revision']);
    expect(d.historial.find((e) => e.tipo === 'gestion')!.despues).toMatchObject({ numero: 1, contacto: 'Carlos', medio: 'llamada', respuesta: 'acuse' });
  });

  it('T47 dos gestiones sin respuesta proponen escalar; con un acuse en medio, no', () => {
    const { f, s } = pedirACarlos(null);
    const sin = (dia: string) => gestion(f, s, { respuesta: 'sin_respuesta', revision: { dia, hora: '12:00' } });
    expect(sin('2027-01-05')).toMatchObject({ sinRespuesta: 1, escalar: false });
    expect(detalle(f).solicitudes[0]).toMatchObject({ sinRespuesta: 1, escalar: false });
    expect(sin('2027-01-06')).toMatchObject({ numero: 2, sinRespuesta: 2, escalar: true });
    expect(detalle(f).solicitudes[0]).toMatchObject({ sinRespuesta: 2, escalar: true });
    // Contesta «recibido»: la cuenta vuelve a cero.
    expect(gestion(f, s, { respuesta: 'acuse', revision: { dia: '2027-01-07', hora: '12:00' } })).toMatchObject({ sinRespuesta: 0, escalar: false });
    expect(sin('2027-01-08')).toMatchObject({ sinRespuesta: 1, escalar: false });
    expect(detalle(f).solicitudes[0]).toMatchObject({ sinRespuesta: 1, escalar: false });
    expect(sin('2027-01-09')).toMatchObject({ numero: 5, sinRespuesta: 2, escalar: true });
    expect(detalle(f).solicitudes[0]!.gestiones.map((g) => g.respuesta)).toEqual(['sin_respuesta', 'sin_respuesta', 'acuse', 'sin_respuesta', 'sin_respuesta']);
  });

  it('G01 lo que falta se dice completo y no se guarda nada', () => {
    const { f, s } = pedirACarlos();
    const n = eventos();
    let error: unknown;
    try { ord('registrarGestion', { fichaId: f, version: 2, solicitudId: s }); } catch (e) { error = e; }
    expect(error).toMatchObject({ codigo: 'FALTA_MEDIO', detalle: { faltantes: ['FALTA_MEDIO', 'FALTA_RESPUESTA', 'FALTA_REVISION'] } });
    expect(codigoDe(() => gestion(f, s, { respuesta: 'promesa', revision: MANANA }))).toBe('FALTA_PROMESA');
    expect(codigoDe(() => gestion(f, s, { respuesta: 'acuse', revision: MANANA, promesa: { cuando: MANANA, de: 'mia' } }))).toBe('PROMESA_NO_CORRESPONDE');
    expect(codigoDe(() => gestion(f, s, { respuesta: 'acuse', revision: { dia: '2027-01-04', hora: '08:00' } }))).toBe('FECHA_PASADA');
    expect(codigoDe(() => gestion(f, s, { respuesta: 'promesa', revision: MANANA, promesa: { cuando: { dia: '2027-01-03', hora: '09:00' }, de: 'mia' } }))).toBe('PROMESA_PASADA');
    expect(codigoDe(() => gestion(f, s, { respuesta: 'acuse', revision: { dia: '2027-02-30', hora: '08:00' } }))).toBe('FECHA_INVALIDA');
    expect(contar('gestion')).toBe(0);
    expect(eventos()).toBe(n);
    expect(detalle(f).ficha.version).toBe(2);
  });

  it('G02 gestión sin respuesta (R04): guarda medio, hora y próxima revisión; no toca la promesa ni el límite', () => {
    const { f, s } = pedirACarlos();
    ord('fijarLimite', { fichaId: f, version: 2, limite: { tipo: 'instante', dia: '2027-01-08', hora: '13:00' } });
    const antes = detalle(f);
    expect(antes.ficha.limiteVigente).toBe('2027-01-08T19:00:00Z');
    b.reloj.poner('2027-01-06T10:05');
    gestion(f, s, { medio: 'correo', respuesta: 'sin_respuesta', revision: { dia: '2027-01-07', hora: '10:00' } });
    const d = detalle(f);
    expect(d.solicitudes[0]!.gestiones).toMatchObject([{ medio: 'correo', respuesta: 'sin_respuesta', resumen: '', ocurridaEn: '2027-01-06T16:05:00Z' }]);
    expect(d.solicitudes[0]!.promesas).toEqual(antes.solicitudes[0]!.promesas);
    expect(d.ficha.limiteVigente).toBe(antes.ficha.limiteVigente);
    expect(d.ficha.limiteOriginal).toBe(antes.ficha.limiteOriginal);
    expect(d.solicitudes[0]!.revision?.venceEn).toBe('2027-01-07T16:00:00Z');
    expect(d.revisiones).toHaveLength(1);                              // la revisión anterior quedó atendida, no duplicada
    expect(b.db.prepare("SELECT estado FROM revision ORDER BY creada_en, rowid").pluck().all()).toEqual(['atendida', 'activa']);
  });

  it('G03 una promesa nueva antes de que venza la anterior la deja renegociada, sin aviso', () => {
    const { f, s } = pedirACarlos();
    b.reloj.poner('2027-01-05T09:00');
    gestion(f, s, { respuesta: 'promesa', promesa: { cuando: { dia: '2027-01-06', hora: '12:00' }, de: 'mia' }, revision: { dia: '2027-01-06', hora: '12:05' } });
    const d = detalle(f);
    expect(d.solicitudes[0]!.promesas.map((p) => [p.version, p.resultado])).toEqual([[2, 'vigente'], [1, 'renegociada']]);
    expect(d.historial.filter((e) => e.tipo === 'promesa_incumplida')).toHaveLength(0);
    // La renegociada ya no avisa aunque pase su hora.
    b.reloj.poner('2027-01-07T18:00');
    reloj();
    expect(avisos().filter((a) => a.motivo === 'promesa_incumplida')).toHaveLength(1);   // solo la versión 2
    expect(detalle(f).solicitudes[0]!.promesas.map((p) => p.resultado)).toEqual(['incumplida', 'renegociada']);
  });

  it('G04 si el reloj aún no la marcó, la gestión anota la promesa vencida como incumplida y no deja aviso suelto', () => {
    const { f, s } = pedirACarlos();
    b.reloj.poner('2027-01-07T17:30');                                 // nadie llamó a revisarReloj
    gestion(f, s, { respuesta: 'sin_respuesta', revision: MANANA });
    const d = detalle(f);
    expect(d.solicitudes[0]!.promesas[0]!.resultado).toBe('incumplida');
    expect(d.historial.filter((e) => e.tipo === 'promesa_incumplida')).toHaveLength(1);
    expect(reloj().creados).toBe(0);
    expect(avisos()).toHaveLength(0);
  });

  it('G05 Hoy: revisión y promesa de la misma ficha ocupan una fila; al atender, sale de «Intervén»', () => {
    const { f, s } = pedirACarlos();
    b.reloj.poner('2027-01-07T17:01');
    reloj();
    const hoy = b.datos.consultas.hoy({} as never) as Hoy;
    expect(hoy.intervenir).toHaveLength(1);
    expect(hoy.intervenir[0]!.motivos.map((m) => m.motivo)).toEqual(['promesa_incumplida', 'revision_exigible']);
    gestion(f, s, { respuesta: 'acuse', revision: MANANA });
    expect((b.datos.consultas.hoy({} as never) as Hoy).intervenir).toHaveLength(0);
  });

  it('G06 solicitud de otra ficha, ficha cerrada o versión vieja se rechazan', () => {
    const { f, s } = pedirACarlos();
    const otra = ord<ResultadoCapturar>('capturar', { texto: 'Otra cosa', origen: 'manual' }).fichaId;
    const base = { medio: 'whatsapp', respuesta: 'acuse', revision: MANANA };
    expect(codigoDe(() => ord('registrarGestion', { ...base, fichaId: otra, version: 1, solicitudId: s }))).toBe('SOLICITUD_NO_ENCONTRADA');
    expect(codigoDe(() => ord('registrarGestion', { ...base, fichaId: f, version: 1, solicitudId: s }))).toBe('CONFLICTO_VERSION');
    expect(codigoDe(() => ord('registrarGestion', { ...base, fichaId: uuid(), version: 1, solicitudId: s }))).toBe('NO_ENCONTRADA');
    ord('cancelar', { fichaId: f, version: 2, motivo: 'Ya no' });
    expect(codigoDe(() => gestion(f, s, { respuesta: 'acuse', revision: MANANA }))).toBe('FICHA_CERRADA');
    expect(contar('gestion')).toBe(0);
  });

  it('G07 dos personas (R14): la gestión con una no toca la revisión ni la promesa de la otra', () => {
    const { f, s } = pedirACarlos();
    const laura = contacto('Laura', null);
    const r = ord<ResultadoSolicitar>('solicitar', {
      fichaId: f, version: 2, personas: [{ contactoId: laura, promesa: { cuando: { dia: '2027-01-07', hora: '12:00' }, de: 'mia' } }],
      queSePide: 'Autorizar la carta', revision: { dia: '2027-01-06', hora: '11:00' },
    });
    b.reloj.poner('2027-01-06T11:00');
    reloj();
    expect(avisos()).toHaveLength(2);
    gestion(f, s, { respuesta: 'sin_respuesta', revision: MANANA });
    const d = detalle(f);
    const deLaura = d.solicitudes.find((x) => x.id === r.solicitudes[0])!;
    expect(deLaura).toMatchObject({ gestiones: [], sinRespuesta: 0, revision: { venceEn: '2027-01-06T17:00:00Z', exigible: true }, promesas: [{ resultado: 'vigente' }] });
    expect(avisos()).toHaveLength(1);                                  // el de Laura sigue vivo
    expect(d.solicitudes.find((x) => x.id === s)!.gestiones).toHaveLength(1);
  });

  it('G08 la hora prometida de un contacto en otra zona se convierte con su zona (R19) y queda en la Bitácora › Seguimiento', () => {
    const p = ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre: 'Frenos Prueba' }).proveedorId;
    const ana = contacto('Ana', p, 'America/Cancun');
    const f = ord<ResultadoCapturar>('capturar', { texto: 'Pedir lista', origen: 'manual' }).fichaId;
    const s = ord<ResultadoSolicitar>('solicitar', { fichaId: f, version: 1, personas: [{ contactoId: ana }], queSePide: 'Lista', revision: { dia: '2027-01-05', hora: '10:00' } }).solicitudes[0]!;
    gestion(f, s, { respuesta: 'promesa', promesa: { cuando: { dia: '2027-01-07', hora: '17:00' }, de: 'contacto' }, revision: { dia: '2027-01-07', hora: '16:05' } });
    expect(detalle(f).solicitudes[0]!.promesas[0]).toMatchObject({
      version: 1, venceEn: '2027-01-07T22:00:00Z', zonaAcordada: 'America/Cancun', aqui: { hora: '16:00' }, alla: { hora: '17:00' },
    });
    const bit = b.datos.consultas.bitacora({ grupo: 'seguimiento' } as never) as Bitacora;
    expect(bit.eventos.map((e) => e.tipo)).toEqual(['gestion', 'solicitud']);
    expect(bit.eventos[0]!.despues).toMatchObject({ promesa: '2027-01-07T22:00:00Z', promesa_version: 1, zona_contacto: 'America/Cancun' });
  });

  it('G10 En espera no se cierra de un salto, ni con evidencia ni desde el aviso: nada queda a medias', () => {
    const { f } = pedirACarlos();
    b.reloj.poner('2027-01-07T17:01');
    reloj();
    const n = eventos();
    const evidencia = { tipo: 'nota', contenido: 'Me la mandó por WhatsApp' };
    expect(codigoDe(() => ord('completar', { fichaId: f, version: detalle(f).ficha.version, resultado: 'Listo', evidencia }))).toBe('TRANSICION_NO_PERMITIDA');
    for (const a of avisos()) {
      expect(codigoDe(() => ord('atenderAviso', { avisoId: a.id, resolucion: { tipo: 'completar', resultado: 'Listo', evidencia } }))).toBe('TRANSICION_NO_PERMITIDA');
    }
    const d = detalle(f);
    expect(d.ficha.estado).toBe('en_espera');
    expect(d.evidencias).toHaveLength(0);
    expect(eventos()).toBe(n);
    expect(avisos()).toHaveLength(2);
  });

  it('G11 la hora prometida se ve venir en «lo que viene» (burbuja y Hoy); incumplida o renegociada, ya no', () => {
    const { f, s } = pedirACarlos();
    const proximos = () => (b.datos.consultas.proximos({} as never) as Proximos).proximos.filter((x) => x.tipo === 'promesa');
    b.reloj.poner('2027-01-06T09:00');
    expect(proximos()).toMatchObject([{ fichaId: f, cuando: '2027-01-07T23:00:00Z', soloDia: false }]);
    gestion(f, s, { respuesta: 'promesa', promesa: { cuando: { dia: '2027-01-08', hora: '09:00' }, de: 'mia' }, revision: MANANA });
    expect(proximos().map((x) => x.cuando)).toEqual(['2027-01-08T15:00:00Z']);
    b.reloj.poner('2027-01-08T09:01');
    reloj();
    expect(proximos()).toHaveLength(0);
  });

  it('G09 el mismo guardado dos veces deja una sola gestión (T01)', () => {
    const { f, s } = pedirACarlos();
    const id = uuid();
    const entrada = { fichaId: f, version: 2, solicitudId: s, medio: 'whatsapp', respuesta: 'acuse', revision: MANANA };
    const uno = b.datos.ordenar('registrarGestion' as never, id, entrada as never);
    const dos = b.datos.ordenar('registrarGestion' as never, id, entrada as never);
    expect(dos).toEqual(uno);
    expect(contar('gestion')).toBe(1);
    expect(codigoDe(() => b.datos.ordenar('registrarGestion' as never, id, { ...entrada, respuesta: 'sin_respuesta' } as never))).toBe('OPERACION_REUTILIZADA');
  });
});
