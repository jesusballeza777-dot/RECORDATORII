import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CentroDeAvisos, DetalleFicha, ResultadoCapturar, ResultadoPosponer } from '../../src/compartido/tipos';
import { enSilencio, tocaRepaso } from '../../src/dominio/avisos';
import type { AvisoPC, Salidas } from '../../src/principal/escritorio/notificador';
import { crearProgramador, type Programador } from '../../src/principal/programador/programador';
import { codigoDe, contar, crearBaseDePrueba, uuid, ZONA, type BaseDePrueba } from './ayuda';

let b: BaseDePrueba;
let prog: Programador;
let enPC: AvisoPC[];                 // lo que se le pidio a Windows
let retirados: string[];
let abiertos: string[];
let windowsFalla = false;
let alLlamarAWindows: ((a: AvisoPC) => void) | null = null;

const TEXTOS = {
  numero: (n: number) => `P-${String(n).padStart(3, '0')}`,
  motivos: { revision_exigible: 'Toca dar seguimiento', promesa_incumplida: 'No llegó lo prometido', limite_vencido: 'Venció el límite' },
  varios: (n: number) => `Tienes ${n} asuntos por atender`,
  repasoTitulo: 'AXIOM: buenos días',
  repaso: (v: number, s: number) => `${v} vencidos, ${s} por dar seguimiento`,
};

beforeEach(() => {
  b = crearBaseDePrueba();
  enPC = []; retirados = []; abiertos = []; windowsFalla = false; alLlamarAWindows = null;
  prog = crearProgramador({
    datos: b.datos, textos: TEXTOS,
    mostrar: (a: AvisoPC, s: Salidas) => {
      alLlamarAWindows?.(a);
      enPC.push(a);
      s.resultado(a.avisoIds, windowsFalla ? 'fallido' : 'enviado', windowsFalla ? 'NO_SOPORTADO' : undefined);
    },
    retirar: (id) => { retirados.push(id); },
    abrirFicha: (id) => { abiertos.push(`ficha:${id}`); },
    abrirAvisos: () => { abiertos.push('avisos'); },
    alCambiar: () => undefined,
  });
});
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const ficha = (id: string) => b.datos.consultas.ficha({ fichaId: id }) as DetalleFicha;
const centro = () => b.datos.consultas.avisos(undefined) as CentroDeAvisos;
const avisos = () => b.db.prepare('SELECT * FROM aviso ORDER BY rowid').all() as Record<string, unknown>[];
/** Ficha en Lista con un recordatorio a esa hora local. */
function conRecordatorio(dia: string, hora: string, texto = 'Pedir carta a Carlos'): string {
  const c = ord<ResultadoCapturar>('capturar', { texto, origen: 'manual', recordar: { dia, hora } });
  return c.fichaId;
}

describe('H01.8 programar revision', () => {
  it('"Recordarme" al capturar crea la revision en la misma operacion', () => {
    const id = conRecordatorio('2027-01-04', '16:00');
    expect(ficha(id).revisiones).toEqual([{ id: expect.any(String), motivo: 'manual', venceEn: '2027-01-04T22:00:00Z', exigible: false }]);
    expect(ficha(id).historial.map((e) => e.tipo)).toEqual(['revision', 'capturada']);
    expect(contar(b.db, 'SELECT COUNT(*) n FROM operacion WHERE nombre = ?', 'capturar')).toBe(1);
  });

  it('una hora que ya paso pide confirmar; una hora que no existe se rechaza', () => {
    const id = conRecordatorio('2027-01-04', '16:00');
    const programar = (cuando: object, confirmarPasada?: boolean) => () => ord('programarRevision', { fichaId: id, motivo: 'manual', cuando, confirmarPasada });
    expect(codigoDe(programar({ dia: '2027-01-04', hora: '07:00' }))).toBe('FECHA_PASADA');
    expect(codigoDe(programar({ dia: '2027-02-30', hora: '07:00' }))).toBe('FECHA_INVALIDA');
    programar({ dia: '2027-01-04', hora: '07:00' }, true)();
    expect(ficha(id).revisiones).toMatchObject([{ venceEn: '2027-01-04T13:00:00Z', exigible: true }]);
  });

  it('sustituye la revision activa del mismo motivo e invalida su aviso', () => {
    const id = conRecordatorio('2027-01-04', '09:00');
    b.reloj.poner('2027-01-04T09:00');
    prog.revisar();
    expect(avisos()).toHaveLength(1);
    ord('programarRevision', { fichaId: id, motivo: 'manual', cuando: { dia: '2027-01-05', hora: '10:00' } });
    expect(b.db.prepare('SELECT estado FROM revision ORDER BY rowid').all()).toEqual([{ estado: 'sustituida' }, { estado: 'activa' }]);
    expect(avisos()[0]).toMatchObject({ estado: 'invalidado' });
    prog.sincronizar();
    expect(retirados).toEqual([id]);                           // el aviso viejo se quita de Windows
  });

  it('una ficha cerrada no acepta recordatorios', () => {
    const id = conRecordatorio('2027-01-04', '16:00');
    ord('completar', { fichaId: id, version: 1 });
    expect(codigoDe(() => ord('programarRevision', { fichaId: id, motivo: 'manual', cuando: { dia: '2027-01-05', hora: '10:00' } }))).toBe('FICHA_CERRADA');
  });
});

describe('H01.8 del reloj al aviso', () => {
  it('un recordatorio a 3 minutos llega una sola vez, y primero se guarda', () => {
    const id = conRecordatorio('2027-01-04', '08:03');
    prog.revisar();
    expect(enPC).toHaveLength(0);
    b.reloj.poner('2027-01-04T08:02:59'); prog.revisar();
    expect(enPC).toHaveLength(0);

    let guardadoAntes: unknown = null;
    alLlamarAWindows = () => { guardadoAntes = b.db.prepare('SELECT estado, mostrado_en FROM aviso').get(); };
    b.reloj.poner('2027-01-04T08:03:00'); prog.revisar();
    expect(guardadoAntes).toEqual({ estado: 'mostrado', mostrado_en: '2027-01-04T14:03:00Z' });   // ya estaba en la base
    expect(enPC).toEqual([{ avisoIds: [expect.any(String)], fichaId: id, numero: 'P-001', motivos: ['Toca dar seguimiento'], atrasado: false }]);
    expect(avisos()[0]).toMatchObject({ motivo: 'revision_exigible', clave: expect.stringMatching(/^rev:/), programado_en: '2027-01-04T14:03:00Z', canal_pc: 'enviado', atrasado: 0 });

    for (const hora of ['08:03:01', '08:04:00', '08:05:00', '09:30:00']) { b.reloj.poner(`2027-01-04T${hora}`); prog.revisar(); }
    expect(enPC).toHaveLength(1);
    expect(avisos()).toHaveLength(1);
    expect(ficha(id).historial[0]).toMatchObject({ tipo: 'aviso', actor: 'reloj', despues: { motivo: 'revision_exigible' } });
  });

  it('no se escribe nada en la base mientras no hay hechos nuevos', () => {
    conRecordatorio('2027-01-04', '16:00');
    const antes = contar(b.db, 'SELECT COUNT(*) n FROM operacion');
    for (let i = 0; i < 30; i++) { b.reloj.avanzar({ minutes: 1 }); prog.revisar(); }
    expect(contar(b.db, 'SELECT COUNT(*) n FROM operacion')).toBe(antes);
  });

  it('T04 abrir y cerrar el aviso sin gestionar: la revision sigue activa', () => {
    const id = conRecordatorio('2027-01-04', '09:00');
    b.reloj.poner('2027-01-04T09:00'); prog.revisar();
    prog.salidas.abrir(`ficha-${id}`);                          // clic en el aviso o en "Abrir"
    expect(abiertos).toEqual([`ficha:${id}`]);
    ficha(id); centro();                                        // verlo tampoco lo atiende
    expect(ficha(id).revisiones).toMatchObject([{ exigible: true }]);
    expect(b.db.prepare('SELECT estado FROM revision').get()).toEqual({ estado: 'activa' });
    expect(centro().avisos).toMatchObject([{ fichaId: id, estado: 'mostrado', motivo: 'revision_exigible' }]);
    b.reloj.avanzar({ hours: 2 }); prog.revisar();
    expect(enPC).toHaveLength(1);                               // y no vuelve a sonar por lo mismo
  });

  it('T15 tras dos dias: un aviso de la ficha abierta y ninguno de la cerrada', () => {
    const abierta = conRecordatorio('2027-01-04', '10:00', 'Sigue abierta');
    const cerrada = conRecordatorio('2027-01-04', '10:00', 'Se cierra');
    ord('fijarLimite', { fichaId: cerrada, version: 1, limite: { tipo: 'dia', dia: '2027-01-04' } });
    ord('completar', { fichaId: cerrada, version: 2 });
    b.reloj.poner('2027-01-06T10:00'); prog.revisar();
    expect(avisos().map((a) => a.ficha_id)).toEqual([abierta]);
    expect(enPC.map((a) => a.fichaId)).toEqual([abierta]);
  });

  it('T30 revision lunes 10:00 con la PC apagada: el miercoles un aviso atrasado con la hora original, y ninguno mas', () => {
    const id = conRecordatorio('2027-01-04', '10:00');
    b.reloj.poner('2027-01-06T08:30'); prog.revisar();          // miercoles, al encender
    expect(enPC).toEqual([expect.objectContaining({ fichaId: id, numero: 'P-001', atrasado: true })]);
    expect(avisos()).toMatchObject([{ atrasado: 1, programado_en: '2027-01-04T16:00:00Z', mostrar_desde: '2027-01-06T14:30:00Z' }]);
    expect(centro().avisos[0]).toMatchObject({ atrasado: true, programadoEn: '2027-01-04T16:00:00Z' });
    b.reloj.avanzar({ minutes: 1 }); prog.revisar();
    b.reloj.avanzar({ minutes: 1 }); prog.revisar();
    expect(enPC).toHaveLength(1);
    expect(avisos()).toHaveLength(1);
  });

  it('T37 suspender, dejar pasar la hora y reanudar: un solo aviso al volver (tambien al desbloquear)', () => {
    conRecordatorio('2027-01-04', '11:00');
    prog.revisar();
    b.reloj.poner('2027-01-04T11:40');                          // la PC estuvo suspendida
    prog.revisar();                                             // evento "resume"
    prog.revisar();                                             // evento "unlock-screen" inmediato
    prog.revisar();                                             // y el ciclo normal
    expect(enPC).toHaveLength(1);
    expect(enPC[0]).toMatchObject({ atrasado: true });
    expect(avisos()).toHaveLength(1);
  });

  it('T41 adelantar 3 horas y regresar la hora: un aviso, sin duplicado, y el historial conserva lo ocurrido', () => {
    const id = conRecordatorio('2027-01-04', '10:00');          // revision en 2 horas
    b.reloj.poner('2027-01-04T11:00'); prog.revisar();          // Windows adelantado 3 horas
    expect(enPC).toHaveLength(1);
    b.reloj.poner('2027-01-04T08:01'); prog.revisar();          // la hora se corrige
    b.reloj.poner('2027-01-04T10:00'); prog.revisar();          // llega la hora verdadera
    b.reloj.poner('2027-01-04T10:01'); prog.revisar();
    expect(enPC).toHaveLength(1);
    expect(avisos()).toHaveLength(1);
    expect(ficha(id).historial.find((e) => e.tipo === 'aviso')).toMatchObject({ ocurridoEn: '2027-01-04T17:00:00Z', actor: 'reloj' });
    expect(ficha(id).revisiones).toHaveLength(1);               // la revision no se toco
  });

  it('T42 cinco fichas vencen a la vez: un solo aviso resumen', () => {
    for (let i = 1; i <= 5; i++) conRecordatorio('2027-01-04', '12:00', `Asunto ${i}`);
    b.reloj.poner('2027-01-04T12:00'); prog.revisar();
    expect(enPC).toHaveLength(1);
    expect(enPC[0]).toMatchObject({ fichaId: null, motivos: ['Tienes 5 asuntos por atender'] });
    expect(enPC[0]!.avisoIds).toHaveLength(5);
    expect(avisos().map((a) => [a.estado, a.canal_pc])).toEqual(Array(5).fill(['mostrado', 'agrupado']));
    prog.salidas.abrir('resumen');
    expect(abiertos).toEqual(['avisos']);
    b.reloj.avanzar({ minutes: 1 }); prog.revisar();
    expect(enPC).toHaveLength(1);
  });

  it('tres fichas a la vez: un aviso por ficha; revision y limite de la misma ficha van en un solo aviso', () => {
    const a = conRecordatorio('2027-01-04', '12:00', 'Uno');
    conRecordatorio('2027-01-04', '12:00', 'Dos');
    conRecordatorio('2027-01-04', '12:00', 'Tres');
    ord('fijarLimite', { fichaId: a, version: 1, limite: { tipo: 'instante', dia: '2027-01-04', hora: '11:59' } });
    b.reloj.poner('2027-01-04T12:00'); prog.revisar();
    expect(enPC).toHaveLength(3);
    expect(enPC.find((x) => x.fichaId === a)!.motivos).toEqual(['Venció el límite', 'Toca dar seguimiento']);   // en el orden en que ocurrieron
    expect(avisos()).toHaveLength(4);
    expect(avisos().find((x) => x.motivo === 'limite_vencido')).toMatchObject({ clave: `lim:${a}:2027-01-04T17:59:00Z` });
  });

  it('limite vencido: avisa una vez; si el limite cambia y vuelve a vencer, avisa otra vez (10.2)', () => {
    const c = ord<ResultadoCapturar>('capturar', { texto: 'Con limite', origen: 'manual' });
    ord('fijarLimite', { fichaId: c.fichaId, version: 1, limite: { tipo: 'dia', dia: '2027-01-05' } });
    b.reloj.poner('2027-01-05T23:59:59'); prog.revisar();
    expect(enPC).toHaveLength(0);
    b.reloj.poner('2027-01-06T08:00'); prog.revisar();
    expect(enPC).toHaveLength(1);
    expect(enPC[0]).toMatchObject({ motivos: ['Venció el límite'], atrasado: true });
    ord('fijarLimite', { fichaId: c.fichaId, version: 2, limite: { tipo: 'dia', dia: '2027-01-07' }, motivo: 'Prórroga' });
    b.reloj.poner('2027-01-07T12:00'); prog.revisar();
    expect(enPC).toHaveLength(1);
    b.reloj.poner('2027-01-08T08:00'); prog.revisar();
    expect(enPC).toHaveLength(2);
    expect(avisos().map((a) => a.estado)).toEqual(['invalidado', 'mostrado']);
  });

  it('si Windows no acepta el aviso queda guardado como fallido y se sabe', () => {
    conRecordatorio('2027-01-04', '09:00');
    windowsFalla = true;
    b.reloj.poner('2027-01-04T09:00'); prog.revisar();
    expect(avisos()).toMatchObject([{ estado: 'mostrado', canal_pc: 'fallido' }]);
    expect(centro()).toMatchObject({ fallidos: 1 });
    b.reloj.avanzar({ minutes: 1 }); prog.revisar();
    expect(enPC).toHaveLength(1);                               // no insiste cada minuto
  });
});

describe('H01.8 posponer y atender', () => {
  function avisado(): { id: string; avisoId: string } {
    const id = conRecordatorio('2027-01-04', '09:00');
    b.reloj.poner('2027-01-04T09:00'); prog.revisar();
    return { id, avisoId: avisos()[0]!.id as string };
  }

  it('T38 (reglas) posponer 15 min mueve solo el aviso, una vez, y vuelve a sonar a su hora', () => {
    const { id } = avisado();
    const antes = ficha(id);
    prog.salidas.posponer(`ficha-${id}`, 15);                   // boton del aviso de Windows
    prog.salidas.posponer(`ficha-${id}`, 15);                   // doble clic o clic repetido
    expect(avisos()).toMatchObject([{ estado: 'pospuesto', mostrar_desde: '2027-01-04T15:15:00Z', programado_en: '2027-01-04T15:00:00Z' }]);
    expect(contar(b.db, "SELECT COUNT(*) n FROM operacion WHERE nombre = 'posponerAviso'")).toBe(1);
    expect(retirados).toEqual([id]);
    const despues = ficha(id);
    expect(despues.ficha).toEqual(antes.ficha);                 // R07: la ficha no cambia
    expect(despues.revisiones).toEqual(antes.revisiones);       // ni la revision
    expect(despues.historial[0]).toMatchObject({ tipo: 'aviso_pospuesto', antes: { mostrar_desde: '2027-01-04T15:00:00Z' }, despues: { mostrar_desde: '2027-01-04T15:15:00Z' } });

    b.reloj.poner('2027-01-04T09:14:59'); prog.revisar();
    expect(enPC).toHaveLength(1);
    b.reloj.poner('2027-01-04T09:15:00'); prog.revisar();
    expect(enPC).toHaveLength(2);
    b.reloj.avanzar({ minutes: 5 }); prog.revisar();
    expect(enPC).toHaveLength(2);
    expect(avisos()).toHaveLength(1);
  });

  it('posponer a una hora que rebasa el limite lo advierte y no cambia el limite (R07)', () => {
    const { id, avisoId } = avisado();
    ord('fijarLimite', { fichaId: id, version: 1, limite: { tipo: 'instante', dia: '2027-01-04', hora: '13:00' } });
    const r = ord<ResultadoPosponer>('posponerAviso', { avisoId, hasta: { dia: '2027-01-05', hora: '09:00' } });
    expect(r).toMatchObject({ mostrarDesde: '2027-01-05T15:00:00Z', rebasaLimite: true });
    expect(ficha(id).ficha.limiteVigente).toBe('2027-01-04T19:00:00Z');
    expect(ord<ResultadoPosponer>('posponerAviso', { avisoId, hasta: { minutos: 30 } }).rebasaLimite).toBe(false);
    expect(codigoDe(() => ord('posponerAviso', { avisoId, hasta: { dia: '2027-01-04', hora: '08:00' } }))).toBe('FECHA_PASADA');
    expect(codigoDe(() => ord('posponerAviso', { avisoId: uuid(), hasta: { minutos: 15 } }))).toBe('NO_ENCONTRADA');
  });

  it('R03 reprogramar con motivo atiende el aviso y deja una revision nueva', () => {
    const { id, avisoId } = avisado();
    const atender = (resolucion: object) => () => ord('atenderAviso', { avisoId, resolucion });
    expect(codigoDe(atender({ tipo: 'reprogramar', cuando: { dia: '2027-01-05', hora: '10:00' } }))).toBe('FALTA_MOTIVO');
    expect(codigoDe(atender({ tipo: 'reprogramar', cuando: { dia: '2027-01-04', hora: '08:00' }, motivo: 'x' }))).toBe('FECHA_PASADA');
    expect(codigoDe(atender({ tipo: 'cambiarLimite', limite: { tipo: 'dia', dia: '2027-01-09' }, motivo: 'x' }))).toBe('ENTRADA_INVALIDA');
    atender({ tipo: 'reprogramar', cuando: { dia: '2027-01-05', hora: '10:00' }, motivo: 'No contestó, llamo mañana' })();
    expect(avisos()).toMatchObject([{ estado: 'atendido', resuelto_en: '2027-01-04T15:00:00Z' }]);
    expect(b.db.prepare('SELECT estado, vence_en FROM revision ORDER BY rowid').all()).toEqual([
      { estado: 'atendida', vence_en: '2027-01-04T15:00:00Z' }, { estado: 'activa', vence_en: '2027-01-05T16:00:00Z' }]);
    expect(ficha(id).historial.slice(0, 2).map((e) => [e.tipo, e.motivo])).toEqual([['aviso_atendido', null], ['revision', 'No contestó, llamo mañana']]);
    expect(codigoDe(atender({ tipo: 'cancelar', motivo: 'x' }))).toBe('AVISO_INACTIVO');
    prog.sincronizar();
    expect(retirados).toEqual([id]);
    b.reloj.poner('2027-01-05T10:00'); prog.revisar();
    expect(enPC).toHaveLength(2);                               // la nueva revision avisa a su hora
  });

  it('cerrar la ficha desde el aviso lo atiende; cerrarla por otro lado lo invalida y lo quita de Windows', () => {
    const { id, avisoId } = avisado();
    ord('atenderAviso', { avisoId, resolucion: { tipo: 'completar', resultado: 'Hecho' } });
    expect(avisos()).toMatchObject([{ estado: 'atendido' }]);
    expect(ficha(id).ficha).toMatchObject({ estado: 'completada', resultadoReal: 'Hecho' });
    expect(centro().avisos).toEqual([]);

    const otra = conRecordatorio('2027-01-04', '09:30', 'Otra');
    b.reloj.poner('2027-01-04T09:30'); prog.revisar();
    ord('cancelar', { fichaId: otra, version: 1, motivo: 'Ya no' });
    prog.sincronizar();
    expect(avisos()[1]).toMatchObject({ estado: 'invalidado' });
    expect(retirados).toEqual([id, otra]);
  });

  it('un aviso de limite vencido se atiende cambiando el limite con motivo', () => {
    const c = ord<ResultadoCapturar>('capturar', { texto: 'Con limite', origen: 'manual' });
    ord('fijarLimite', { fichaId: c.fichaId, version: 1, limite: { tipo: 'instante', dia: '2027-01-04', hora: '09:00' } });
    b.reloj.poner('2027-01-04T09:00:01'); prog.revisar();
    const avisoId = avisos()[0]!.id as string;
    expect(codigoDe(() => ord('atenderAviso', { avisoId, resolucion: { tipo: 'cambiarLimite', limite: { tipo: 'dia', dia: '2027-01-08' } } }))).toBe('FALTA_MOTIVO');
    ord('atenderAviso', { avisoId, resolucion: { tipo: 'cambiarLimite', limite: { tipo: 'dia', dia: '2027-01-08' }, motivo: 'Prórroga' } });
    expect(avisos()).toMatchObject([{ estado: 'atendido' }]);
    expect(ficha(c.fichaId).ficha).toMatchObject({ limiteVigente: '2027-01-08', limiteOriginal: '2027-01-04T15:00:00Z' });
  });
});

describe('H01.8 silencio y repaso de la mañana (10.6)', () => {
  it('enSilencio cruza la medianoche y respeta los extremos', () => {
    const a = (local: string) => { b.reloj.poner(local); return enSilencio(b.datos.ahora(), ZONA, '20:00', '07:30'); };
    expect(a('2027-01-04T19:59:59')).toBe(false);
    expect(a('2027-01-04T20:00:00')).toBe(true);
    expect(a('2027-01-05T03:00:00')).toBe(true);
    expect(a('2027-01-05T07:29:59')).toBe(true);
    expect(a('2027-01-05T07:30:00')).toBe(false);
    expect(enSilencio(b.datos.ahora(), ZONA, '08:00', '08:00')).toBe(false);
  });

  it('durante el silencio el aviso se crea y se guarda; se muestra al terminar, sin mover el vencimiento', () => {
    conRecordatorio('2027-01-04', '21:00');
    b.reloj.poner('2027-01-04T21:00'); prog.revisar();
    expect(enPC).toHaveLength(0);
    expect(avisos()).toMatchObject([{ estado: 'pendiente', programado_en: '2027-01-05T03:00:00Z' }]);
    expect(prog.siguienteHecho()).toBe(Date.parse('2027-01-05T13:30:00Z'));       // fin del silencio, 07:30
    b.reloj.poner('2027-01-05T07:29'); prog.revisar();
    expect(enPC).toHaveLength(0);
    b.reloj.poner('2027-01-05T07:30'); prog.revisar();
    expect(enPC).toHaveLength(1);
    expect(avisos()).toMatchObject([{ estado: 'mostrado', programado_en: '2027-01-05T03:00:00Z' }]);
    b.reloj.poner('2027-01-05T09:00'); prog.revisar();          // se mostro hoy: el repaso no lo repite
    expect(enPC).toHaveLength(1);
  });

  it('cinco avisos de la noche salen juntos en un resumen al terminar el silencio', () => {
    for (let i = 1; i <= 5; i++) conRecordatorio('2027-01-04', `2${i % 3}:1${i}`, `Nocturno ${i}`);
    b.reloj.poner('2027-01-05T02:00'); prog.revisar();
    expect(enPC).toHaveLength(0);
    b.reloj.poner('2027-01-05T07:30'); prog.revisar();
    expect(enPC).toEqual([expect.objectContaining({ fichaId: null, motivos: ['Tienes 5 asuntos por atender'] })]);
  });

  it('T46 avisos sin atender: un solo repaso por dia, aunque el programa se abra varias veces', () => {
    conRecordatorio('2027-01-04', '10:00', 'Seguimiento sin atender');
    const c = ord<ResultadoCapturar>('capturar', { texto: 'Limite sin atender', origen: 'manual' });
    ord('fijarLimite', { fichaId: c.fichaId, version: 1, limite: { tipo: 'instante', dia: '2027-01-04', hora: '11:00' } });
    b.reloj.poner('2027-01-04T10:00'); prog.revisar();
    b.reloj.poner('2027-01-04T11:00:01'); prog.revisar();
    expect(enPC).toHaveLength(2);                               // lunes: los dos avisos normales

    b.reloj.poner('2027-01-05T08:59'); prog.revisar();          // martes, antes de la jornada
    expect(enPC).toHaveLength(2);
    b.reloj.poner('2027-01-05T09:00'); prog.revisar();
    expect(enPC).toHaveLength(3);
    expect(enPC[2]).toMatchObject({ fichaId: null, titulo: 'AXIOM: buenos días', motivos: ['1 vencidos, 1 por dar seguimiento'] });

    // "Abrir varias veces": otro programador sobre la misma base, como al reiniciar AXIOM.
    for (const hora of ['09:01', '10:30', '15:00', '19:59']) {
      b.reloj.poner(`2027-01-05T${hora}`);
      crearProgramador({ datos: b.datos, textos: TEXTOS, mostrar: (a) => { enPC.push(a); }, retirar: () => undefined, abrirFicha: () => undefined, abrirAvisos: () => undefined, alCambiar: () => undefined }).revisar();
      prog.revisar();
    }
    expect(enPC).toHaveLength(3);
    b.reloj.poner('2027-01-06T09:00'); prog.revisar();          // miercoles: otra vez, una
    b.reloj.poner('2027-01-06T09:05'); prog.revisar();
    expect(enPC).toHaveLength(4);
    expect(avisos()).toHaveLength(2);                           // el repaso no crea avisos nuevos
  });

  it('el repaso no sale en dia no laboral, ni si esta apagado, ni si no hay nada pendiente', () => {
    const laboral = { activo: true, dias: [1, 2, 3, 4, 5], inhabiles: ['2027-01-06'], inicio: '09:00' };
    const toca = (local: string, ultimo: string | null, r = laboral) => { b.reloj.poner(local); return tocaRepaso(b.datos.ahora(), ZONA, r, ultimo); };
    expect(toca('2027-01-05T09:00', null)).toBe(true);
    expect(toca('2027-01-05T08:59', null)).toBe(false);
    expect(toca('2027-01-05T17:00', '2027-01-05')).toBe(false);
    expect(toca('2027-01-05T17:00', '2027-01-04')).toBe(true);  // la PC se encendio tarde
    expect(toca('2027-01-09T10:00', null)).toBe(false);         // sabado
    expect(toca('2027-01-06T10:00', null)).toBe(false);         // dia inhabil
    expect(toca('2027-01-05T10:00', null, { ...laboral, activo: false })).toBe(false);

    b.reloj.poner('2027-01-05T09:00'); prog.revisar();          // sin avisos: no hay repaso
    expect(enPC).toHaveLength(0);
  });

  it('guardar la configuracion cambia el silencio y deja historial', () => {
    ord('guardarConfiguracion', { clave: 'avisos', valor: { mostrarTitulo: true, silencioDesde: '22:00', silencioHasta: '06:00', repasoManana: false } });
    expect(b.datos.consultas.configuracion(undefined)).toMatchObject({ avisos: { silencioDesde: '22:00', mostrarTitulo: true }, jornada: { inicio: '09:00' } });
    expect(codigoDe(() => ord('guardarConfiguracion', { clave: 'avisos', valor: { silencioDesde: '25:00' } }))).toBe('ENTRADA_INVALIDA');
    const id = conRecordatorio('2027-01-04', '21:00');
    ord('editarFicha', { fichaId: id, version: 1, campos: { titulo: 'Carta de crédito' } });
    b.reloj.poner('2027-01-04T21:00'); prog.revisar();          // 21:00 ya no es silencio
    expect(enPC).toEqual([expect.objectContaining({ numero: 'P-001 · Carta de crédito' })]);
  });
});

describe('Auditoria de F01: avisos que no se pierden', () => {
  const otroProgramador = (mostrar: (a: AvisoPC, s: Salidas) => void) => crearProgramador({
    datos: b.datos, textos: TEXTOS, mostrar, retirar: (id) => { retirados.push(id); },
    abrirFicha: () => undefined, abrirAvisos: () => undefined, alCambiar: () => undefined,
  });
  const entregaNormal = (a: AvisoPC, s: Salidas): void => { enPC.push(a); s.resultado(a.avisoIds, 'enviado'); };

  it('si Windows lanza al mostrar, ese aviso queda como fallido y los de las otras fichas si salen', () => {
    conRecordatorio('2027-01-04', '09:00', 'Uno');
    conRecordatorio('2027-01-04', '09:00', 'Dos');
    let llamadas = 0;
    const p = otroProgramador((a, s) => { llamadas += 1; if (llamadas === 1) throw new Error('Windows no pudo'); entregaNormal(a, s); });
    b.reloj.poner('2027-01-04T09:00');
    expect(() => p.revisar()).not.toThrow();
    expect(enPC).toHaveLength(1);
    expect(avisos().map((a) => a.canal_pc).sort()).toEqual(['enviado', 'fallido']);
    expect(centro().fallidos).toBe(1);
  });

  it('si el programa se cerro entre guardar el aviso y entregarlo a Windows, al volver queda como fallido', () => {
    conRecordatorio('2027-01-04', '09:00');
    b.reloj.poner('2027-01-04T09:00');
    otroProgramador(() => undefined).revisar();                 // se guardo, pero Windows nunca contesto: corte de luz
    expect(avisos()).toMatchObject([{ estado: 'mostrado', canal_pc: 'sin_intentar' }]);
    expect(centro().fallidos).toBe(0);
    otroProgramador(entregaNormal);                             // AXIOM vuelve a abrir
    expect(avisos()).toMatchObject([{ estado: 'mostrado', canal_pc: 'fallido' }]);
    expect(centro().fallidos).toBe(1);
  });

  it('tras reiniciar AXIOM, cerrar la ficha si retira su aviso de Windows', () => {
    const id = conRecordatorio('2027-01-04', '09:00');
    b.reloj.poner('2027-01-04T09:00'); prog.revisar();
    expect(enPC).toHaveLength(1);
    const reiniciado = otroProgramador(entregaNormal);          // se cerro AXIOM y se volvio a abrir: el aviso sigue en Windows
    ord('completar', { fichaId: id, version: ficha(id).ficha.version });
    reiniciado.revisar();
    expect(retirados).toEqual([id]);
    reiniciado.revisar();
    expect(retirados).toEqual([id]);                            // una sola vez
  });

  it('reabrir una ficha con el limite ya vencido vuelve a avisar de ese limite', () => {
    const c = ord<ResultadoCapturar>('capturar', { texto: 'Con limite', origen: 'manual' });
    ord('fijarLimite', { fichaId: c.fichaId, version: 1, limite: { tipo: 'dia', dia: '2027-01-05' } });
    b.reloj.poner('2027-01-06T08:00'); prog.revisar();
    expect(enPC).toHaveLength(1);
    ord('completar', { fichaId: c.fichaId, version: ficha(c.fichaId).ficha.version });
    b.reloj.poner('2027-01-07T08:00'); prog.revisar();
    expect(enPC).toHaveLength(1);                               // cerrada: nada
    ord('reabrir', { fichaId: c.fichaId, version: ficha(c.fichaId).ficha.version, motivo: 'Falto un dato', siguienteAccion: 'Pedirlo', planFecha: '2027-01-07' });
    prog.revisar();
    expect(enPC).toHaveLength(2);
    expect(enPC[1]).toMatchObject({ fichaId: c.fichaId, motivos: ['Venció el límite'] });
    b.reloj.avanzar({ minutes: 5 }); prog.revisar();
    expect(enPC).toHaveLength(2);                               // y una sola vez
    expect(avisos().map((a) => a.estado)).toEqual(['invalidado', 'mostrado']);
  });

  it('el segundo aviso de una ficha conserva el motivo del primero, que sigue sin atender (10.3)', () => {
    const id = conRecordatorio('2027-01-04', '09:00');
    ord('fijarLimite', { fichaId: id, version: ficha(id).ficha.version, limite: { tipo: 'instante', dia: '2027-01-04', hora: '13:00' } });
    b.reloj.poner('2027-01-04T09:00'); prog.revisar();
    expect(enPC[0]).toMatchObject({ motivos: ['Toca dar seguimiento'] });
    b.reloj.poner('2027-01-04T13:00:01'); prog.revisar();
    expect(enPC).toHaveLength(2);
    expect(enPC[1]).toMatchObject({ fichaId: id, motivos: ['Toca dar seguimiento', 'Venció el límite'] });
    expect(enPC[1]!.avisoIds).toHaveLength(1);                  // solo el nuevo espera respuesta de Windows
  });

  it('un repaso de la mañana que Windows rechaza se reintenta, a lo mucho tres veces ese dia', () => {
    conRecordatorio('2027-01-04', '10:00');
    b.reloj.poner('2027-01-04T10:00'); prog.revisar();
    expect(enPC).toHaveLength(1);
    windowsFalla = true;
    b.reloj.poner('2027-01-05T09:00'); prog.revisar();
    b.reloj.avanzar({ minutes: 1 }); prog.revisar();
    b.reloj.avanzar({ minutes: 1 }); prog.revisar();
    b.reloj.avanzar({ minutes: 1 }); prog.revisar();
    b.reloj.avanzar({ minutes: 1 }); prog.revisar();
    expect(enPC.filter((a) => a.titulo === 'AXIOM: buenos días')).toHaveLength(3);
    windowsFalla = false;
    b.reloj.poner('2027-01-06T09:00'); prog.revisar();          // al dia siguiente, con Windows ya bien, sale normal
    b.reloj.avanzar({ minutes: 1 }); prog.revisar();
    expect(enPC.filter((a) => a.titulo === 'AXIOM: buenos días')).toHaveLength(4);
  });

  it('una ficha cerrada no acepta cambio de limite', () => {
    const c = ord<ResultadoCapturar>('capturar', { texto: 'Ya quedo', origen: 'manual' });
    ord('completar', { fichaId: c.fichaId, version: 1 });
    expect(codigoDe(() => ord('fijarLimite', { fichaId: c.fichaId, version: 2, limite: { tipo: 'dia', dia: '2027-01-08' } }))).toBe('FICHA_CERRADA');
  });
});
