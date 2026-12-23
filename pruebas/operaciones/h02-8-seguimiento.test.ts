import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DetalleFicha, Hoy, ResultadoCapturar, ResultadoGuardarProveedor, ResultadoSolicitar, Seguimiento } from '../../src/compartido/tipos';
import { crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H02.8 · Seguimiento (11.5): pestañas, una fila por persona y ficha, y los mismos totales que Hoy. Datos ficticios (18.3).
// El reloj empieza el lunes 4 de enero de 2027 a las 08:00 de Monterrey.
let b: BaseDePrueba;
let proveedores = 0;
beforeEach(() => { b = crearBaseDePrueba(); proveedores = 0; });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const detalle = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const version = (fichaId: string) => detalle(fichaId).ficha.version;
const seguimiento = () => b.datos.consultas.seguimiento({} as never) as Seguimiento;
const hoy = () => b.datos.consultas.hoy({} as never) as Hoy;
const reloj = () => b.datos.ordenar('revisarReloj', uuid(), {} as never) as { creados: number };

/** Pide algo a una persona de un proveedor nuevo. revision y promesa: «AAAA-MM-DD HH:mm». */
function pedir(texto: string, persona: string, revision: string, promesa?: string, proveedor = `Proveedor Ejemplo ${++proveedores}`) {
  const p = ord<ResultadoGuardarProveedor>('guardarProveedor', { nombre: proveedor }).proveedorId;
  const c = ord<{ contactoId: string }>('guardarContacto', { proveedorId: p, nombre: persona, zona: 'America/Monterrey' }).contactoId;
  const f = ord<ResultadoCapturar>('capturar', { texto, origen: 'whatsapp' }).fichaId;
  const cuando = (x: string) => ({ dia: x.slice(0, 10), hora: x.slice(11) });
  const r = ord<ResultadoSolicitar>('solicitar', {
    fichaId: f, version: 1, queSePide: `Que mande: ${texto}`, revision: cuando(revision),
    personas: [{ contactoId: c, ...(promesa ? { promesa: { cuando: cuando(promesa), de: 'mia' } } : {}) }],
  });
  return { f, s: r.solicitudes[0]!, c, p };
}

describe('H02.8 seguimiento (11.5)', () => {
  it('T23 ficha con revisión, promesa y límite vencidos: una sola fila con los tres motivos, en Hoy y en Seguimiento', () => {
    const { f } = pedir('Carta de crédito', 'Carlos', '2027-01-04 10:00', '2027-01-04 11:00');
    ord('fijarLimite', { fichaId: f, version: version(f), limite: { tipo: 'instante', dia: '2027-01-04', hora: '12:00' } });
    b.reloj.poner('2027-01-04T12:01');
    reloj();
    const h = hoy(), s = seguimiento();
    expect(h.intervenir).toHaveLength(1);
    expect(h.intervenir[0]!.motivos.map((m) => m.motivo)).toEqual(['limite_vencido', 'promesa_incumplida', 'revision_exigible']);
    expect(s.filas).toHaveLength(1);
    expect(s.filas[0]).toMatchObject({ pestana: 'vencido', quien: 'Carlos', ficha: { id: f, numero: 1 }, promesa: { incumplida: true } });
    expect(s.filas[0]!.motivos).toEqual(h.intervenir[0]!.motivos);
    expect(s.cuentas).toEqual({ vencido: 1, hoy: 0, proximo: 0, por_validar: 0 });
    expect(h.seguimiento).toEqual(s.cuentas);
  });

  it('S01 cada cosa en su pestaña: vencido, hoy, próximo y por validar, con quién, qué debe, qué prometió y cuándo volver a preguntar', () => {
    pedir('Carta de crédito', 'Carlos', '2027-01-04 09:00', '2027-01-07 17:00', 'Suspensiones Ejemplo');
    pedir('Tramos por volumen', 'Laura', '2027-01-04 16:00', undefined, 'Frenos Prueba');
    pedir('Lista de precios', 'Mario', '2027-01-07 12:00', '2027-01-08 10:00', 'Baterías Demo');
    const llego = pedir('Cotización de llantas', 'Nora', '2027-01-06 10:00', undefined, 'Llantas Muestra');
    ord('registrarEntrega', { fichaId: llego.f, version: version(llego.f), solicitudId: llego.s, descripcion: 'Cotización en PDF' });
    b.reloj.poner('2027-01-04T09:30');
    const s = seguimiento();
    expect(s.cuentas).toEqual({ vencido: 1, hoy: 1, proximo: 1, por_validar: 1 });
    const de = (quien: string) => s.filas.find((x) => x.quien === quien)!;
    expect(de('Carlos')).toMatchObject({
      pestana: 'vencido', tipo: 'solicitud', proveedor: { nombre: 'Suspensiones Ejemplo' }, meDebe: 'Que mande: Carta de crédito',
      promesa: { venceEn: '2027-01-07T23:00:00Z', incumplida: false }, volverEn: '2027-01-04T15:00:00Z', sinRespuesta: 0, escalar: false,
      motivos: [{ motivo: 'revision_exigible', desde: '2027-01-04T15:00:00Z' }],
    });
    expect(de('Laura')).toMatchObject({ pestana: 'hoy', promesa: null, volverEn: '2027-01-04T22:00:00Z', motivos: [] });
    expect(de('Mario')).toMatchObject({ pestana: 'proximo', promesa: { venceEn: '2027-01-08T16:00:00Z' }, volverEn: '2027-01-07T18:00:00Z' });
    expect(de('Nora')).toMatchObject({ pestana: 'por_validar', ficha: { estado: 'por_validar' }, volverEn: null, motivos: [] });
    expect(hoy().seguimiento).toEqual(s.cuentas);
  });

  it('S02 con el paso del tiempo la misma fila pasa de Próximo a Hoy y a Vencido', () => {
    pedir('Lista de precios', 'Mario', '2027-01-06 12:00');
    expect(seguimiento().filas[0]!.pestana).toBe('proximo');
    b.reloj.poner('2027-01-06T00:00');
    expect(seguimiento().filas[0]!.pestana).toBe('hoy');
    b.reloj.poner('2027-01-06T12:00');
    expect(seguimiento().filas[0]!.pestana).toBe('vencido');
    expect(seguimiento().filas).toHaveLength(1);
  });

  it('S03 dos personas en una ficha son dos filas; a quien ya se aceptó o se dejó de esperar, y las fichas cerradas, no aparecen', () => {
    const { f, p } = pedir('Cotizar balatas', 'Ana', '2027-01-05 10:00');
    const beto = ord<{ contactoId: string }>('guardarContacto', { proveedorId: p, nombre: 'Beto', zona: 'America/Monterrey' }).contactoId;
    const s2 = ord<ResultadoSolicitar>('solicitar', { fichaId: f, version: version(f), personas: [{ contactoId: beto }], queSePide: 'Cotización B', revision: { dia: '2027-01-05', hora: '11:00' } }).solicitudes[0]!;
    expect(seguimiento().filas.map((x) => x.quien)).toEqual(['Ana', 'Beto']);
    expect(seguimiento().cuentas.proximo).toBe(2);
    ord('registrarEntrega', { fichaId: f, version: version(f), solicitudId: s2, descripcion: 'Cotización B' });
    expect(seguimiento().filas.map((x) => [x.quien, x.pestana])).toEqual([['Beto', 'por_validar'], ['Ana', 'proximo']]);
    const entrega = detalle(f).solicitudes.find((x) => x.contacto === 'Beto')!.entregas[0]!.id;
    ord('aceptarEntrega', { fichaId: f, version: version(f), entregaId: entrega });
    expect(seguimiento().filas.map((x) => x.quien)).toEqual(['Ana']);
    ord('cancelar', { fichaId: f, version: version(f), motivo: 'Ya no se necesita' });
    expect(seguimiento()).toMatchObject({ filas: [], cuentas: { vencido: 0, hoy: 0, proximo: 0, por_validar: 0 } });
  });

  it('S04 las gestiones sin respuesta se cuentan en la fila y a la segunda propone escalar', () => {
    const { f, s } = pedir('Tramos por volumen', 'Laura', '2027-01-04 09:00');
    const gestion = (hora: string) => { b.reloj.poner(`2027-01-04T${hora}`); ord('registrarGestion', { fichaId: f, version: version(f), solicitudId: s, medio: 'whatsapp', respuesta: 'sin_respuesta', revision: { dia: '2027-01-07', hora: '12:00' } }); };
    gestion('09:10');
    expect(seguimiento().filas[0]).toMatchObject({ sinRespuesta: 1, escalar: false, pestana: 'proximo' });
    gestion('09:20');
    expect(seguimiento().filas[0]).toMatchObject({ sinRespuesta: 2, escalar: true, promesa: null, volverEn: '2027-01-07T18:00:00Z' });
  });

  it('S05 una promesa incumplida sale de Vencido cuando se registra la gestión con la promesa nueva', () => {
    const { f, s } = pedir('Carta de crédito', 'Carlos', '2027-01-06 10:00', '2027-01-04 11:00');
    b.reloj.poner('2027-01-04T11:01');
    reloj();
    expect(seguimiento().filas[0]).toMatchObject({ pestana: 'vencido', promesa: { incumplida: true }, motivos: [{ motivo: 'promesa_incumplida' }] });
    ord('registrarGestion', { fichaId: f, version: version(f), solicitudId: s, medio: 'llamada', respuesta: 'promesa', promesa: { cuando: { dia: '2027-01-05', hora: '09:00' }, de: 'mia' }, revision: { dia: '2027-01-05', hora: '09:05' } });
    expect(seguimiento().filas[0]).toMatchObject({ pestana: 'proximo', promesa: { venceEn: '2027-01-05T15:00:00Z', incumplida: false }, motivos: [] });
    expect(hoy().intervenir).toEqual([]);
  });

  it('S06 una ficha bloqueada también está en Seguimiento: quién puede resolverlo, qué la detiene y cuándo se revisa', () => {
    const f = ord<ResultadoCapturar>('capturar', { texto: 'Instalar la rampa', origen: 'manual' }).fichaId;
    ord('bloquear', { fichaId: f, version: 1, causa: 'No ha llegado la rampa', responsable: 'Compras', revision: { dia: '2027-01-04', hora: '15:00' } });
    expect(seguimiento().filas).toMatchObject([{ tipo: 'bloqueo', pestana: 'hoy', quien: 'Compras', meDebe: 'No ha llegado la rampa', proveedor: null, promesa: null, volverEn: '2027-01-04T21:00:00Z', ficha: { estado: 'bloqueada' } }]);
    b.reloj.poner('2027-01-04T15:00');
    expect(seguimiento().filas[0]).toMatchObject({ pestana: 'vencido', motivos: [{ motivo: 'revision_exigible' }] });
    ord('moverEstado', { fichaId: f, version: version(f), destino: 'en_curso', datos: {} });
    expect(seguimiento().filas).toEqual([]);
  });

  it('S08 si vence el límite de la ficha, sus filas pasan a Vencido con ese motivo; una entrega por revisar se queda en Por validar y lo dice', () => {
    const { f, p } = pedir('Cotizar balatas', 'Ana', '2027-01-07 10:00', '2027-01-08 10:00');
    const beto = ord<{ contactoId: string }>('guardarContacto', { proveedorId: p, nombre: 'Beto', zona: 'America/Monterrey' }).contactoId;
    const s2 = ord<ResultadoSolicitar>('solicitar', { fichaId: f, version: version(f), personas: [{ contactoId: beto }], queSePide: 'Cotización B', revision: { dia: '2027-01-07', hora: '11:00' } }).solicitudes[0]!;
    ord('fijarLimite', { fichaId: f, version: version(f), limite: { tipo: 'dia', dia: '2027-01-05' } });
    ord('registrarEntrega', { fichaId: f, version: version(f), solicitudId: s2, descripcion: 'Cotización B' });
    b.reloj.poner('2027-01-05T23:59');
    expect(seguimiento().cuentas).toEqual({ vencido: 0, hoy: 0, proximo: 1, por_validar: 1 });
    b.reloj.poner('2027-01-06T00:00');
    const s = seguimiento();
    expect(s.cuentas).toEqual({ vencido: 1, hoy: 0, proximo: 0, por_validar: 1 });
    expect(s.filas.map((x) => [x.quien, x.pestana, x.motivos.map((m) => m.motivo)])).toEqual([
      ['Beto', 'por_validar', ['limite_vencido']], ['Ana', 'vencido', ['limite_vencido']],
    ]);
    expect(hoy().intervenir.map((x) => x.ficha.id)).toEqual([f]);
    expect(hoy().seguimiento).toEqual(s.cuentas);
  });

  it('S07 puerta de F02: Hoy y Seguimiento dan los mismos totales en cada momento', () => {
    pedir('Carta de crédito', 'Carlos', '2027-01-04 09:00', '2027-01-04 10:00');
    pedir('Tramos por volumen', 'Laura', '2027-01-04 16:00');
    pedir('Lista de precios', 'Mario', '2027-01-07 12:00', '2027-01-08 10:00');
    for (const momento of ['2027-01-04T08:30', '2027-01-04T09:00', '2027-01-04T10:01', '2027-01-04T16:00', '2027-01-07T00:00', '2027-01-07T12:00', '2027-01-08T10:01']) {
      b.reloj.poner(momento);
      reloj();
      const s = seguimiento();
      expect(hoy().seguimiento, momento).toEqual(s.cuentas);
      expect(Object.values(s.cuentas).reduce((a, n) => a + n, 0), momento).toBe(s.filas.length);
      // Toda fila vencida de Seguimiento está en «Intervén ahora» de Hoy.
      const urgentes = new Set(hoy().intervenir.map((x) => x.ficha.id));
      for (const fila of s.filas.filter((x) => x.pestana === 'vencido')) expect(urgentes.has(fila.ficha.id), momento).toBe(true);
    }
    expect(seguimiento().cuentas).toEqual({ vencido: 3, hoy: 0, proximo: 0, por_validar: 0 });
  });
});
