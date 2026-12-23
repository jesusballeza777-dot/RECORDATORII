import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Agenda, DetalleFicha, ResultadoBloque, ResultadoCapturar } from '../../src/compartido/tipos';
import { CONFIGURACION_INICIAL } from '../../src/dominio/configuracion';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H03.5 · Agenda y capacidad (11.8, 15.2, R07). Datos ficticios (18.3). El reloj empieza el lunes 4 de enero de 2027, 08:00 de Monterrey.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const LUNES = '2027-01-04', MARTES = '2027-01-05', MIERCOLES = '2027-01-06', VIERNES = '2027-01-08', SABADO = '2027-01-09';
const ord = <T,>(nombre: string, entrada: unknown, id = uuid()) => b.datos.ordenar(nombre as never, id, entrada as never) as T;
const detalle = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const agenda = (fecha?: string) => b.datos.consultas.agenda(fecha ? { fecha } : undefined) as Agenda;
const filas = (sql: string, ...p: unknown[]) => b.db.prepare(sql).all(...p);
const eventos = () => (b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get() as number);

function ficha(texto: string, planFecha: string, duracionMin?: number | null): string {
  const f = ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
  ord('moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: `Avanzar: ${texto}`, planFecha } });
  if (duracionMin) ord('editarFicha', { fichaId: f, version: 2, campos: { duracionMin } });
  return f;
}
const bloque = (entrada: object) => ord<ResultadoBloque>('moverBloque', entrada);
const junta = (titulo: string, fecha: string, inicio: string, fin: string) => bloque({ tipo: 'reunion', titulo, fecha, inicio, fin }).bloqueId;

describe('H03.5 agenda y capacidad', () => {
  it('T03 ficha planeada el lunes con promesa, límite y revisión: mover su bloque al miércoles solo cambia el día planeado', () => {
    const f = ficha('Autorización de crédito de Frenos Prueba', LUNES, 90);
    ord('fijarLimite', { fichaId: f, version: detalle(f).ficha.version, limite: { tipo: 'instante', dia: VIERNES, hora: '13:00' } });
    const carlos = ord<{ contactoId: string }>('guardarContacto', { proveedorId: null, nombre: 'Carlos', zona: 'America/Monterrey' }).contactoId;
    ord('solicitar', {
      fichaId: f, version: detalle(f).ficha.version, queSePide: 'Carta con plazo y límite',
      personas: [{ contactoId: carlos, promesa: { cuando: { dia: MARTES, hora: '12:00' }, de: 'contacto' } }], revision: { dia: MARTES, hora: '13:00' },
    });
    ord('programarRevision', { fichaId: f, motivo: 'manual', cuando: { dia: MIERCOLES, hora: '10:00' } });
    const id = bloque({ tipo: 'trabajo', fichaId: f, fecha: LUNES, inicio: '10:00', fin: '11:30' }).bloqueId;
    expect(detalle(f).ficha.planFecha).toBe(LUNES);                                      // darle horario el mismo día no cambió nada

    const foto = () => ({
      ficha: b.db.prepare('SELECT * FROM ficha WHERE id = ?').get(f) as Record<string, unknown>,
      promesas: filas('SELECT * FROM promesa ORDER BY id'), revisiones: filas('SELECT * FROM revision ORDER BY id'),
      solicitudes: filas('SELECT * FROM solicitud ORDER BY id'), avisos: filas('SELECT * FROM aviso ORDER BY id'),
    });
    const antes = foto();
    expect(antes.promesas).toHaveLength(1);
    expect(antes.revisiones.length).toBeGreaterThanOrEqual(2);
    expect(antes.ficha.limite_vigente).not.toBeNull();

    const r = bloque({ bloqueId: id, fecha: MIERCOLES, inicio: '10:00', fin: '11:30' });
    expect(r).toEqual({ bloqueId: id, fichaId: f, planFecha: MIERCOLES, rebasaLimite: false });
    const despues = foto();
    const { plan_fecha: planAntes, version: vAntes, actualizada_en: _a, ...restoAntes } = antes.ficha;
    const { plan_fecha: planDespues, version: vDespues, actualizada_en: _d, ...restoDespues } = despues.ficha;
    expect([planAntes, planDespues]).toEqual([LUNES, MIERCOLES]);                         // solo cambia el día planeado…
    expect(vDespues).toBe((vAntes as number) + 1);
    expect(restoDespues).toEqual(restoAntes);                                             // …el límite (original y vigente) y lo demás, igual
    expect(despues.promesas).toEqual(antes.promesas);
    expect(despues.revisiones).toEqual(antes.revisiones);
    expect(despues.solicitudes).toEqual(antes.solicitudes);
    expect(despues.avisos).toEqual(antes.avisos);
    // Queda escrito: el bloque movido y el día planeado.
    const h = detalle(f).historial;
    expect(h[0]).toMatchObject({ tipo: 'editada', antes: { plan_fecha: LUNES }, despues: { plan_fecha: MIERCOLES } });
    expect(h[1]).toMatchObject({ tipo: 'bloque', antes: { fecha: LUNES, inicio: '10:00', fin: '11:30' }, despues: { accion: 'movido', fecha: MIERCOLES, inicio: '10:00', fin: '11:30' } });
    expect(agenda(LUNES).bloques).toHaveLength(0);
    expect(agenda(MIERCOLES).bloques.map((x) => [x.inicio, x.fin, x.ficha?.numero])).toEqual([['10:00', '11:30', 1]]);
  });

  it('T17 jornada de 480, reuniones encimadas que suman 120, reserva 60, planear 360: 300 disponibles, exceso 60, sin mover nada', () => {
    junta('Junta de Compras', LUNES, '10:00', '11:30');
    junta('Junta con Finanzas', LUNES, '11:00', '12:00');
    const fichas = [ficha('Lista de precios de Frenos Prueba', LUNES, 120), ficha('Comparar cotizaciones', LUNES, 120), ficha('Revisar convenio de Llantas Muestra', LUNES, 120)];
    const antes = { fichas: filas('SELECT id, plan_fecha, version, estado FROM ficha ORDER BY numero'), bloques: filas('SELECT * FROM bloque ORDER BY id'), n: eventos() };
    const a = agenda(LUNES);
    expect(a.capacidad).toEqual({ utiles: 480, ocupado: 120, reserva: 60, disponibles: 300, planeados: 360, conHorario: 0, sinLugar: 360, exceso: 60, sinDuracion: 0 });
    expect(a.bloques.map((x) => [x.titulo, x.encimado, x.carril, x.carriles])).toEqual([['Junta de Compras', true, 0, 2], ['Junta con Finanzas', true, 1, 2]]);
    expect(a.sinHorario.map((x) => [x.numero, x.faltaMin])).toEqual([[1, 120], [2, 120], [3, 120]]);
    expect(a.sugerencia).toEqual({ fichaId: fichas[0], numero: 1, limiteDia: null });      // una sugerencia: nadie la mueve
    // Consultar no escribe y nada cambió de día.
    expect({ fichas: filas('SELECT id, plan_fecha, version, estado FROM ficha ORDER BY numero'), bloques: filas('SELECT * FROM bloque ORDER BY id'), n: eventos() }).toEqual(antes);
    expect(a.semana.map((d) => [d.fecha, d.laboral, d.exceso])).toEqual([
      [LUNES, true, 60], [MARTES, true, 0], [MIERCOLES, true, 0], ['2027-01-07', true, 0], [VIERNES, true, 0], [SABADO, false, 0], ['2027-01-10', false, 0]]);
  });

  it('AG09 darle horario a una ficha: lo que ya tiene bloque sale de «sin lugar»; una sin duración se cuenta aparte', () => {
    const a1 = ficha('Lista de precios', LUNES, 90), a2 = ficha('Autorización P-041', LUNES, 90);
    ficha('Llamar a Laura', LUNES, 60); ficha('Tarea suelta', LUNES);
    junta('Junta de Compras', LUNES, '09:00', '10:00'); junta('Junta con Finanzas', LUNES, '15:00', '16:00');
    bloque({ tipo: 'trabajo', fichaId: a1, fecha: LUNES, inicio: '10:00', fin: '11:30' });
    bloque({ tipo: 'trabajo', fichaId: a2, fecha: LUNES, inicio: '11:30', fin: '13:00' });
    bloque({ tipo: 'trabajo', titulo: 'Comparar cotizaciones', fecha: LUNES, inicio: '16:00', fin: '18:00' });
    const a = agenda();                                                                    // sin fecha: hoy
    expect(a.fecha).toBe(LUNES);
    expect(a.capacidad).toEqual({ utiles: 480, ocupado: 120, reserva: 60, disponibles: 300, planeados: 360, conHorario: 300, sinLugar: 60, exceso: 60, sinDuracion: 1 });
    expect(a.sinHorario.map((x) => [x.numero, x.faltaMin])).toEqual([[3, 60], [4, null]]);
    expect(a.bloques.map((x) => `${x.inicio} ${x.titulo}`)).toEqual([
      '09:00 Junta de Compras', '10:00 Lista de precios', '11:30 Autorización P-041', '15:00 Junta con Finanzas', '16:00 Comparar cotizaciones']);
    expect(a.bloques.every((x) => !x.encimado && x.carriles === 1)).toBe(true);
    expect(detalle(a1).bloques).toEqual([{ id: a.bloques[1]!.id, fecha: LUNES, inicio: '10:00', fin: '11:30' }]);
  });

  it('AG10 el día planeado sigue al bloque solo cuando hace falta', () => {
    const sinDia = ficha('Pendiente para el martes', MARTES);
    // Un bloque después del día planeado no lo cambia (hoy empiezo, el viernes termino)…
    expect(bloque({ tipo: 'trabajo', fichaId: sinDia, fecha: VIERNES, inicio: '10:00', fin: '11:00' }).planFecha).toBeNull();
    expect(detalle(sinDia).ficha.planFecha).toBe(MARTES);
    // …uno antes sí: el plan no puede ir después del primer rato apartado.
    const temprano = bloque({ tipo: 'trabajo', fichaId: sinDia, fecha: LUNES, inicio: '16:00', fin: '17:00' });
    expect(temprano.planFecha).toBe(LUNES);
    // Mover el bloque del día planeado lleva el plan al primer bloque que le queda.
    expect(bloque({ bloqueId: temprano.bloqueId, fecha: SABADO, inicio: '10:00', fin: '11:00' }).planFecha).toBe(VIERNES);
    expect(detalle(sinDia).ficha.planFecha).toBe(VIERNES);
    // Cambiar solo la hora, o mover un bloque que no era el del plan hacia más tarde, no toca la ficha.
    const v = detalle(sinDia).ficha.version;
    bloque({ bloqueId: temprano.bloqueId, fecha: SABADO, inicio: '12:00', fin: '13:00' });
    expect(detalle(sinDia).ficha.version).toBe(v);
    // Una ficha con el plan vencido toma el día del bloque.
    const vieja = ficha('Pendiente atrasado', LUNES);
    b.reloj.poner('2027-01-06T09:00');
    expect(bloque({ tipo: 'trabajo', fichaId: vieja, fecha: VIERNES, inicio: '09:00', fin: '10:00' }).planFecha).toBe(VIERNES);
  });

  it('AG11 R07: si el bloque queda después del límite se advierte, se guarda y el límite no cambia', () => {
    const f = ficha('Cotización con límite', LUNES, 60);
    ord('fijarLimite', { fichaId: f, version: detalle(f).ficha.version, limite: { tipo: 'dia', dia: MARTES } });
    const limite = () => b.db.prepare('SELECT limite_original, limite_vigente, limite_tipo FROM ficha WHERE id = ?').get(f);
    const antes = limite();
    const enElDia = bloque({ tipo: 'trabajo', fichaId: f, fecha: MARTES, inicio: '16:00', fin: '18:00' });
    expect(enElDia.rebasaLimite).toBe(false);                                              // el mismo día del límite todavía alcanza
    const r = bloque({ bloqueId: enElDia.bloqueId, fecha: MIERCOLES, inicio: '09:00', fin: '10:00' });
    expect(r).toMatchObject({ planFecha: null, rebasaLimite: true });                      // sigue planeada el lunes: ese bloque no era el del plan
    expect(limite()).toEqual(antes);
    // Límite con hora: un bloque que termina después de esa hora también avisa.
    const g = ficha('Entrega con hora', LUNES, 60);
    ord('fijarLimite', { fichaId: g, version: detalle(g).ficha.version, limite: { tipo: 'instante', dia: MARTES, hora: '12:00' } });
    expect(bloque({ tipo: 'trabajo', fichaId: g, fecha: MARTES, inicio: '10:00', fin: '12:00' }).rebasaLimite).toBe(false);
    expect(bloque({ tipo: 'trabajo', fichaId: g, fecha: MARTES, inicio: '11:30', fin: '12:30' }).rebasaLimite).toBe(true);
  });

  it('AG12 lo que no se guarda: fin que no es después del inicio, día pasado, sin título, ficha cerrada, en Bandeja o de otro lado', () => {
    const base = { tipo: 'reunion', titulo: 'Junta', fecha: LUNES };
    const n = eventos();
    expect(codigoDe(() => bloque({ ...base, inicio: '10:00', fin: '10:00' }))).toBe('HORA_FIN_INVALIDA');
    expect(codigoDe(() => bloque({ ...base, inicio: '11:00', fin: '10:00' }))).toBe('HORA_FIN_INVALIDA');
    expect(codigoDe(() => bloque({ ...base, fecha: '2027-01-03', inicio: '10:00', fin: '11:00' }))).toBe('BLOQUE_EN_DIA_PASADO');
    expect(codigoDe(() => bloque({ ...base, fecha: '2027-02-30', inicio: '10:00', fin: '11:00' }))).toBe('FECHA_INVALIDA');
    expect(codigoDe(() => bloque({ tipo: 'reunion', fecha: LUNES, inicio: '10:00', fin: '11:00' }))).toBe('FALTA_TITULO_DE_BLOQUE');
    expect(codigoDe(() => bloque({ tipo: 'trabajo', titulo: '   ', fecha: LUNES, inicio: '10:00', fin: '11:00' }))).toBe('FALTA_TITULO_DE_BLOQUE');
    expect(codigoDe(() => bloque({ ...base, inicio: '10:00', fin: '25:00' }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => bloque({ ...base, fichaId: uuid(), inicio: '10:00', fin: '11:00' }))).toBe('ENTRADA_INVALIDA');   // una junta no se liga a una ficha
    expect(codigoDe(() => bloque({ tipo: 'trabajo', fichaId: uuid(), fecha: LUNES, inicio: '10:00', fin: '11:00' }))).toBe('NO_ENCONTRADA');
    expect(codigoDe(() => bloque({ bloqueId: uuid(), fecha: LUNES, inicio: '10:00', fin: '11:00' }))).toBe('BLOQUE_NO_ENCONTRADO');
    expect(codigoDe(() => ord('quitarBloque', { bloqueId: uuid() }))).toBe('BLOQUE_NO_ENCONTRADO');
    const enBandeja = ord<ResultadoCapturar>('capturar', { texto: 'Sin clasificar', origen: 'manual' }).fichaId;
    expect(codigoDe(() => bloque({ tipo: 'trabajo', fichaId: enBandeja, fecha: LUNES, inicio: '10:00', fin: '11:00' }))).toBe('FICHA_SIN_CLASIFICAR');
    const cerrada = ficha('Ya terminada', LUNES);
    const id = bloque({ tipo: 'trabajo', fichaId: cerrada, fecha: MARTES, inicio: '10:00', fin: '11:00' }).bloqueId;
    ord('completar', { fichaId: cerrada, version: detalle(cerrada).ficha.version, resultado: 'Hecho' });
    expect(codigoDe(() => bloque({ tipo: 'trabajo', fichaId: cerrada, fecha: MARTES, inicio: '12:00', fin: '13:00' }))).toBe('FICHA_CERRADA');
    expect(codigoDe(() => bloque({ bloqueId: id, fecha: MIERCOLES, inicio: '10:00', fin: '11:00' }))).toBe('FICHA_CERRADA');
    // Ningún rechazo dejó bloques ni movimientos de más: solo los de la ficha «cerrada».
    expect(b.db.prepare('SELECT COUNT(*) FROM bloque').pluck().get()).toBe(1);
    expect(b.db.prepare("SELECT COUNT(*) FROM evento WHERE tipo = 'bloque'").pluck().get()).toBe(1);
    expect(eventos()).toBeGreaterThan(n);
    // El bloque de una ficha ya cerrada, en un día que no ha llegado, se ve pero ya no aparta tiempo; se puede quitar.
    const martes = agenda(MARTES);
    expect(martes.bloques.map((x) => [x.cuenta, x.ficha?.cerrada])).toEqual([[false, true]]);
    expect(martes.capacidad).toMatchObject({ conHorario: 0, planeados: 0 });
    ord('quitarBloque', { bloqueId: id });
    expect(agenda(MARTES).bloques).toHaveLength(0);
  });

  it('AG13 guardar lo mismo no escribe nada; cambiar el nombre y quitar quedan en el historial; repetir la orden no duplica', () => {
    const orden = uuid();
    const id = ord<ResultadoBloque>('moverBloque', { tipo: 'ocupado', titulo: 'Dentista', fecha: MARTES, inicio: '17:00', fin: '18:00' }, orden).bloqueId;
    expect(ord<ResultadoBloque>('moverBloque', { tipo: 'ocupado', titulo: 'Dentista', fecha: MARTES, inicio: '17:00', fin: '18:00' }, orden).bloqueId).toBe(id);
    expect(b.db.prepare('SELECT COUNT(*) FROM bloque').pluck().get()).toBe(1);
    const n = eventos();
    bloque({ bloqueId: id, fecha: MARTES, inicio: '17:00', fin: '18:00' });
    bloque({ bloqueId: id, fecha: MARTES, inicio: '17:00', fin: '18:00', titulo: 'Dentista' });
    expect(eventos()).toBe(n);
    bloque({ bloqueId: id, fecha: MARTES, inicio: '17:00', fin: '18:00', titulo: 'Dentista (revisión)' });
    expect(codigoDe(() => bloque({ bloqueId: id, fecha: MARTES, inicio: '17:00', fin: '18:00', titulo: '' }))).toBe('FALTA_TITULO_DE_BLOQUE');
    bloque({ bloqueId: id, fecha: MARTES, inicio: '16:30', fin: '18:00' });
    ord('quitarBloque', { bloqueId: id });
    const ev = b.db.prepare("SELECT antes, despues FROM evento WHERE tipo = 'bloque' ORDER BY id").all() as { antes: string | null; despues: string }[];
    expect(ev.map((e) => JSON.parse(e.despues).accion)).toEqual(['creado', 'renombrado', 'movido', 'quitado']);
    expect(JSON.parse(ev[2]!.antes!)).toEqual({ fecha: MARTES, inicio: '17:00', fin: '18:00' });
    expect(JSON.parse(ev[3]!.antes!)).toEqual({ fecha: MARTES, inicio: '16:30', fin: '18:00', titulo: 'Dentista (revisión)' });
    expect(agenda(MARTES).capacidad).toMatchObject({ ocupado: 0, disponibles: 420 });
  });

  it('AG14 quitar el bloque de una ficha la deja planeada, sin horario; cerrar la ficha no borra lo de hoy', () => {
    const f = ficha('Revisar convenio', LUNES, 60);
    const id = bloque({ tipo: 'trabajo', fichaId: f, fecha: LUNES, inicio: '09:00', fin: '10:00' }).bloqueId;
    expect(agenda().sinHorario).toHaveLength(0);
    const v = detalle(f).ficha.version;
    ord('quitarBloque', { bloqueId: id });
    expect(detalle(f).ficha).toMatchObject({ planFecha: LUNES, version: v });
    expect(agenda().sinHorario.map((x) => x.numero)).toEqual([1]);
    expect(detalle(f).historial[0]).toMatchObject({ tipo: 'bloque', despues: { accion: 'quitado' } });
    // El tiempo ya trabajado hoy sigue contando aunque la ficha se complete.
    bloque({ tipo: 'trabajo', fichaId: f, fecha: LUNES, inicio: '09:00', fin: '10:00' });
    ord('completar', { fichaId: f, version: detalle(f).ficha.version, resultado: 'Convenio revisado' });
    expect(agenda().capacidad).toMatchObject({ conHorario: 60, planeados: 60 });
    expect(agenda().bloques[0]).toMatchObject({ cuenta: true, ficha: { cerrada: true } });
  });

  it('AG15 la jornada manda: comida, reserva, día sin trabajo y día inhábil con su nombre; lo atrasado se dice aparte', () => {
    const J = CONFIGURACION_INICIAL.jornada;
    ficha('Pendiente del lunes', LUNES, 45);
    b.reloj.poner('2027-01-05T09:00');
    ficha('Pendiente del martes', MARTES, 30);
    expect(agenda().atrasadas).toEqual({ cuantas: 1, minutos: 45 });
    expect(agenda(MIERCOLES).atrasadas).toEqual({ cuantas: 0, minutos: 0 });               // solo se dice al ver hoy
    expect(agenda().capacidad).toMatchObject({ utiles: 480, reserva: 60, disponibles: 420, planeados: 30 });
    ord('guardarConfiguracion', { clave: 'jornada', valor: { ...J, comidaMin: 30, reservaMin: 30, inhabiles: [MIERCOLES], nombres: { [MIERCOLES]: 'Día de Reyes' } } });
    expect(agenda().capacidad).toMatchObject({ utiles: 510, reserva: 30, disponibles: 480 });
    expect(agenda().jornada).toEqual({ inicio: '09:00', fin: '18:00', comidaMin: 30 });
    expect(agenda(MIERCOLES)).toMatchObject({ laboral: false, inhabil: 'Día de Reyes', capacidad: { utiles: 0, disponibles: 0 } });
    expect(agenda(SABADO)).toMatchObject({ laboral: false, inhabil: null });
    // Una junta en día sin trabajo se guarda (la agenda es libre) y no «ocupa» una jornada que no existe.
    junta('Comida con proveedor', SABADO, '14:00', '16:00');
    expect(agenda(SABADO).capacidad).toMatchObject({ ocupado: 0, disponibles: 0 });
    expect(codigoDe(() => b.datos.consultas.agenda({ fecha: '2027-02-30' }))).toBe('FECHA_INVALIDA');
  });

  it('AG16 una base de F02 (sin la tabla de bloques) responde vacío y rechaza con su código', () => {
    b.cerrar();
    b = crearBaseDePrueba({ hasta: 4 });
    expect(agenda()).toMatchObject({ bloques: [], sinHorario: [], capacidad: { utiles: 480, disponibles: 420, planeados: 0 } });
    expect(codigoDe(() => bloque({ tipo: 'reunion', titulo: 'Junta', fecha: LUNES, inicio: '10:00', fin: '11:00' }))).toBe('BLOQUE_NO_ENCONTRADO');
    const f = ord<ResultadoCapturar>('capturar', { texto: 'Algo', origen: 'manual' }).fichaId;
    expect(detalle(f).bloques).toEqual([]);
  });

  it('AG19 «hoy empiezo y el viernes termino»: una tarea con bloques en dos días no cuenta su tiempo dos veces', () => {
    const f = ficha('Armar el comparativo de llantas', LUNES, 120);
    bloque({ tipo: 'trabajo', fichaId: f, fecha: LUNES, inicio: '10:00', fin: '11:00' });
    expect(agenda(LUNES).capacidad).toMatchObject({ conHorario: 60, sinLugar: 60, planeados: 120 });   // todavía falta apartar una hora
    bloque({ tipo: 'trabajo', fichaId: f, fecha: VIERNES, inicio: '09:00', fin: '10:00' });
    expect(detalle(f).ficha.planFecha).toBe(LUNES);                                                     // el bloque posterior no mueve el día planeado (AG10)
    // Las dos horas ya tienen lugar: una el lunes y otra el viernes. Antes el lunes seguía diciendo «60 sin lugar» (180 en total).
    expect(agenda(LUNES).capacidad).toMatchObject({ conHorario: 60, sinLugar: 0, planeados: 60 });
    expect(agenda(LUNES).sinHorario).toEqual([]);
    expect(agenda(VIERNES).capacidad).toMatchObject({ conHorario: 60, sinLugar: 0, planeados: 60 });
    const semana = agenda(LUNES).semana;
    expect(semana.reduce((s, d) => s + d.planeados, 0)).toBe(120);
    // Si el bloque del viernes se queda corto, el lunes vuelve a decir lo que falta.
    const g = ficha('Revisar garantías', LUNES, 90);
    bloque({ tipo: 'trabajo', fichaId: g, fecha: MARTES, inicio: '09:00', fin: '09:30' });
    expect(agenda(LUNES).capacidad).toMatchObject({ conHorario: 60, sinLugar: 60, planeados: 120 });
    expect(agenda(LUNES).sinHorario.map((x) => x.faltaMin)).toEqual([60]);
  });
});
