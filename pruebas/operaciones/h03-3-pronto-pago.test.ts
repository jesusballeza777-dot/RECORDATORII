import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DetalleFicha, ResultadoCapturar, ResultadoProntoPago } from '../../src/compartido/tipos';
import { CONFIGURACION_INICIAL, type Configuracion } from '../../src/dominio/configuracion';
import type { AvisoPC } from '../../src/principal/escritorio/notificador';
import { crearProgramador } from '../../src/principal/programador/programador';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H03.3 · Pronto pago (5.6, R17). Datos ficticios (18.3). El reloj empieza el lunes 4 de enero de 2027, 08:00 de Monterrey.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown, id = uuid()) => b.datos.ordenar(nombre as never, id, entrada as never) as T;
const detalle = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const version = (fichaId: string) => detalle(fichaId).ficha.version;
const JORNADA = CONFIGURACION_INICIAL.jornada;
const jornada = (cambios: object) => ord('guardarConfiguracion', { clave: 'jornada', valor: { ...JORNADA, ...cambios } });
const activas = (f: string) => b.db.prepare("SELECT vence_en FROM revision WHERE ficha_id = ? AND motivo = 'pronto_pago' AND estado = 'activa'").pluck().all(f) as string[];
const todas = (f: string) => b.db.prepare("SELECT vence_en, estado FROM revision WHERE ficha_id = ? AND motivo = 'pronto_pago' ORDER BY rowid").all(f) as { vence_en: string; estado: string }[];

function pago(texto = 'Pagar factura de Frenos Prueba con descuento'): string {
  const f = ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
  ord('moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: 'Programar el pago en el 360', planFecha: '2027-01-12' } });
  return f;
}
const fijar = (f: string, fecha: string | null) => ord<ResultadoProntoPago>('fijarProntoPago', { fichaId: f, version: version(f), fecha });

function programador() {
  const enPC: AvisoPC[] = [];
  const prog = crearProgramador({
    datos: b.datos, mostrar: (a, s) => { enPC.push(a); s.resultado(a.avisoIds, 'enviado'); }, retirar: () => undefined,
    abrirFicha: () => undefined, abrirAvisos: () => undefined, alCambiar: () => undefined,
    textos: {
      numero: (n) => `P-${String(n).padStart(3, '0')}`, motivos: { revision_exigible: 'Toca dar seguimiento', promesa_incumplida: 'No llegó lo prometido', limite_vencido: 'Venció el límite' },
      varios: (n) => `Tienes ${n} asuntos por atender`, repasoTitulo: 'AXIOM: buenos días', repaso: (v, s) => `${v} vencidos, ${s} por dar seguimiento`,
    },
  });
  return { prog, enPC };
}

describe('H03.3 pronto pago', () => {
  it('T32 pronto pago que vence el viernes 15 de enero: revisión el martes 12 a la hora de entrada, y avisa ese día', () => {
    const f = pago();
    const r = fijar(f, '2027-01-15');
    expect(r).toMatchObject({ revisionEn: '2027-01-12T15:00:00Z', alMomento: false });           // martes 12, 09:00 de Monterrey
    expect(detalle(f)).toMatchObject({ ficha: { prontoPagoVence: '2027-01-15' }, prontoPago: { vence: '2027-01-15', revisionEn: '2027-01-12T15:00:00Z', diasHabiles: 3 } });
    expect(activas(f)).toEqual(['2027-01-12T15:00:00Z']);
    // El aviso sale el martes 12 a las 09:00, ni un minuto antes.
    const { prog, enPC } = programador();
    b.reloj.poner('2027-01-12T08:59'); prog.revisar();
    expect(enPC).toHaveLength(0);
    b.reloj.poner('2027-01-12T09:00'); prog.revisar();
    expect(enPC).toHaveLength(1);
    expect(enPC[0]).toMatchObject({ numero: 'P-001', motivos: ['Toca dar seguimiento'], atrasado: false });
  });

  it('T32 si el miércoles 13 es inhábil, la revisión es el lunes 11', () => {
    jornada({ inhabiles: ['2027-01-13'] });
    const f = pago();
    expect(fijar(f, '2027-01-15').revisionEn).toBe('2027-01-11T15:00:00Z');
    expect(activas(f)).toEqual(['2027-01-11T15:00:00Z']);
  });

  it('PP04 cambiar un día inhábil recalcula lo futuro: la revisión se mueve, y vuelve al quitarlo', () => {
    const f = pago();
    fijar(f, '2027-01-15');
    jornada({ inhabiles: ['2027-01-13'], nombres: { '2027-01-13': 'Inventario' } });
    expect(activas(f)).toEqual(['2027-01-11T15:00:00Z']);
    expect(todas(f)).toEqual([{ vence_en: '2027-01-12T15:00:00Z', estado: 'sustituida' }, { vence_en: '2027-01-11T15:00:00Z', estado: 'activa' }]);
    jornada({ inhabiles: [] });
    expect(activas(f)).toEqual(['2027-01-12T15:00:00Z']);
    // También al cambiar la hora de entrada, los días de trabajo o la anticipación.
    jornada({ inicio: '08:00' });
    expect(activas(f)).toEqual(['2027-01-12T14:00:00Z']);
    jornada({ inicio: '08:00', dias: [1, 2, 3, 4, 5, 6] });
    expect(activas(f)).toEqual(['2027-01-12T14:00:00Z']);                                          // el sábado 9 no cae en la cuenta
    ord('guardarConfiguracion', { clave: 'reglas', valor: { diasProntoPago: 5, gestionesParaEscalar: 2 } });
    expect(activas(f)).toEqual(['2027-01-09T14:00:00Z']);                                          // con sábados: 14, 13, 12, 11 y sábado 9
    expect(detalle(f).prontoPago).toEqual({ vence: '2027-01-15', revisionEn: '2027-01-09T14:00:00Z', diasHabiles: 5 });
    // El historial cuenta cada movimiento con su causa.
    const porCalendario = b.db.prepare("SELECT COUNT(*) FROM evento WHERE ficha_id = ? AND tipo = 'revision' AND json_extract(despues, '$.por') = 'calendario'").pluck().get(f);
    expect(porCalendario).toBe(4);
    // Un cambio que no mueve la fecha no escribe nada.
    const antes = todas(f).length;
    jornada({ inicio: '08:00', dias: [1, 2, 3, 4, 5, 6], reservaMin: 30 });
    expect(todas(f)).toHaveLength(antes);
  });

  it('PP05 el recálculo no toca la revisión que Francisco reprogramó a mano ni la que ya está avisando', () => {
    const f = pago();
    fijar(f, '2027-01-15');
    const { prog, enPC } = programador();
    b.reloj.poner('2027-01-12T09:00'); prog.revisar();
    expect(enPC).toHaveLength(1);
    // Ya está avisando: cambiar el calendario no la mueve ni duplica el aviso.
    jornada({ inhabiles: ['2027-01-13'] });
    expect(activas(f)).toEqual(['2027-01-12T15:00:00Z']);
    // Francisco la reprograma para el jueves 14 a las 10:00: esa hora es suya.
    const aviso = b.db.prepare("SELECT id FROM aviso WHERE ficha_id = ? AND estado IN ('pendiente', 'mostrado')").pluck().get(f) as string;
    ord('atenderAviso', { avisoId: aviso, resolucion: { tipo: 'reprogramar', cuando: { dia: '2027-01-14', hora: '10:00' }, motivo: 'Tesorería paga los jueves' } });
    expect(activas(f)).toEqual(['2027-01-14T16:00:00Z']);
    jornada({ inhabiles: [] });
    jornada({ inicio: '07:00' });
    expect(activas(f)).toEqual(['2027-01-14T16:00:00Z']);
    prog.revisar();
    expect(enPC).toHaveLength(1);
  });

  it('PP06 si la fecha de revisión ya pasó, avisa al momento (R17)', () => {
    b.reloj.poner('2027-01-13T10:00');                                                            // miércoles 13: el martes 12 ya pasó
    const f = pago();
    const { prog, enPC } = programador();
    const r = fijar(f, '2027-01-15');
    expect(r).toMatchObject({ revisionEn: '2027-01-13T16:00:00Z', alMomento: true });
    prog.revisar();
    expect(enPC).toHaveLength(1);
    expect(enPC[0]).toMatchObject({ numero: 'P-001', atrasado: false });
    // El descuento que se pierde hoy también avisa al momento.
    const g = pago('Otro pago con descuento');
    expect(fijar(g, '2027-01-13').alMomento).toBe(true);
  });

  it('PP07 exige días laborales configurados, un día que exista y que no haya pasado; la ficha cerrada no se toca', () => {
    const f = pago();
    expect(codigoDe(() => fijar(f, '2027-02-30'))).toBe('FECHA_INVALIDA');
    expect(codigoDe(() => fijar(f, '2027-01-03'))).toBe('PRONTO_PAGO_PASADO');                    // hoy es 4
    expect(codigoDe(() => ord('fijarProntoPago', { fichaId: f, version: 9, fecha: '2027-01-15' }))).toBe('CONFLICTO_VERSION');
    jornada({ dias: [] });
    expect(codigoDe(() => fijar(f, '2027-01-15'))).toBe('SIN_DIAS_LABORALES');
    expect(detalle(f).prontoPago).toBeNull();
    expect(activas(f)).toEqual([]);
    jornada({ dias: [1, 2, 3, 4, 5] });
    fijar(f, '2027-01-15');
    // Quedarse sin días laborales no borra ni mueve lo ya puesto.
    jornada({ dias: [] });
    expect(activas(f)).toEqual(['2027-01-12T15:00:00Z']);
    jornada({ dias: [1, 2, 3, 4, 5] });
    ord('completar', { fichaId: f, version: version(f), resultado: 'Pagado' });
    expect(codigoDe(() => fijar(f, '2027-01-20'))).toBe('FICHA_CERRADA');
  });

  it('PP08 cambiar la fecha mueve la revisión; guardar la misma no escribe; quitarla retira la revisión y su aviso', () => {
    const f = pago();
    fijar(f, '2027-01-15');
    const v = version(f);
    expect(fijar(f, '2027-01-15')).toMatchObject({ version: v, revisionEn: '2027-01-12T15:00:00Z' });   // igual: nada cambia
    expect(todas(f)).toHaveLength(1);
    fijar(f, '2027-01-22');
    expect(activas(f)).toEqual(['2027-01-19T15:00:00Z']);
    expect(version(f)).toBe(v + 1);
    const eventos = b.db.prepare("SELECT antes, despues FROM evento WHERE ficha_id = ? AND tipo = 'pronto_pago' ORDER BY id").all(f) as { antes: string; despues: string }[];
    expect(eventos.map((e) => [JSON.parse(e.antes), JSON.parse(e.despues)])).toEqual([
      [{ pronto_pago_vence: null }, { pronto_pago_vence: '2027-01-15' }], [{ pronto_pago_vence: '2027-01-15' }, { pronto_pago_vence: '2027-01-22' }],
    ]);
    // Ya avisando, se quita el pronto pago: la revisión y el aviso dejan de pedir atención.
    const { prog, enPC } = programador();
    b.reloj.poner('2027-01-19T09:00'); prog.revisar();
    expect(enPC).toHaveLength(1);
    expect(fijar(f, null)).toMatchObject({ revisionEn: null });
    expect(detalle(f)).toMatchObject({ ficha: { prontoPagoVence: null }, prontoPago: null, avisos: [] });
    expect(activas(f)).toEqual([]);
    expect(fijar(f, null).version).toBe(version(f));                                             // quitar lo que no hay: nada
  });

  it('PP09 al completar se invalida la revisión; al reabrir vuelve si el descuento aún no se pierde', () => {
    const f = pago();
    fijar(f, '2027-01-15');
    ord('completar', { fichaId: f, version: version(f), resultado: 'Pagado' });
    expect(activas(f)).toEqual([]);
    ord('reabrir', { fichaId: f, version: version(f), motivo: 'El pago rebotó', siguienteAccion: 'Volver a programarlo', planFecha: '2027-01-11' });
    expect(activas(f)).toEqual(['2027-01-12T15:00:00Z']);
    expect(detalle(f).prontoPago).toMatchObject({ vence: '2027-01-15', revisionEn: '2027-01-12T15:00:00Z' });
    // Si el descuento ya se perdió, reabrir no inventa una revisión.
    ord('completar', { fichaId: f, version: version(f), resultado: 'Pagado' });
    b.reloj.poner('2027-01-18T09:00');
    ord('reabrir', { fichaId: f, version: version(f), motivo: 'Faltó el comprobante', siguienteAccion: 'Pedirlo', planFecha: '2027-01-18' });
    expect(activas(f)).toEqual([]);
    expect(detalle(f).prontoPago).toEqual({ vence: '2027-01-15', revisionEn: null, diasHabiles: 3 });
  });

  it('PP10 las reglas se guardan con su esquema; la de escalar cambia cuándo se propone escalar', () => {
    expect((b.datos.consultas.configuracion(undefined) as Configuracion).reglas).toEqual({ diasProntoPago: 3, gestionesParaEscalar: 2 });
    expect(codigoDe(() => ord('guardarConfiguracion', { clave: 'reglas', valor: { diasProntoPago: 0, gestionesParaEscalar: 2 } }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => ord('guardarConfiguracion', { clave: 'reglas', valor: { diasProntoPago: 3, gestionesParaEscalar: 1 } }))).toBe('ENTRADA_INVALIDA');
    const c = ord<{ contactoId: string }>('guardarContacto', { proveedorId: null, nombre: 'Carlos', zona: 'America/Monterrey' }).contactoId;
    const f = ord<ResultadoCapturar>('capturar', { texto: 'Pedir lista de precios', origen: 'manual' }).fichaId;
    ord('solicitar', { fichaId: f, version: 1, queSePide: 'Lista de precios', revision: { dia: '2027-01-05', hora: '10:00' }, personas: [{ contactoId: c }] });
    const gestion = () => ord<{ escalar: boolean }>('registrarGestion', {
      fichaId: f, version: version(f), solicitudId: detalle(f).solicitudes[0]!.id, medio: 'llamada', respuesta: 'sin_respuesta', revision: { dia: '2027-01-06', hora: '10:00' },
    });
    ord('guardarConfiguracion', { clave: 'reglas', valor: { diasProntoPago: 3, gestionesParaEscalar: 3 } });
    expect(gestion().escalar).toBe(false);
    expect(gestion().escalar).toBe(false);                                                        // con la regla en 3, dos no bastan
    expect(detalle(f).solicitudes[0]!.escalar).toBe(false);
    expect(gestion().escalar).toBe(true);
    expect(detalle(f).solicitudes[0]!.escalar).toBe(true);
  });
});
