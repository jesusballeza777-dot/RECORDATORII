import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatosDeTiempo, DetalleFicha, ResultadoCapturar, ResultadoTiempo, TiempoDeFicha } from '../../src/compartido/tipos';
import { localAUTC } from '../../src/dominio/fechas';
import { codigoDe, crearBaseDePrueba, uuid, ZONA, type BaseDePrueba } from './ayuda';

// H05.3 · Registro de tiempo por bloque: iniciar, detener y corregir. Aceptación (16.8): los traslapes se detectan y no se suman dos veces.
// Los casos son los de docs/CASOS-F05.md (8A, 8B y 8C), hechos con operaciones de verdad. Datos ficticios (18.3).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const tiempo = (dia?: string) => b.datos.consultas.tiempo((dia ? { dia } : undefined) as never) as DatosDeTiempo;
const deFicha = (fichaId: string) => b.datos.consultas.tiempoDeFicha({ fichaId } as never) as TiempoDeFicha;
const version = (fichaId: string) => (b.datos.consultas.ficha({ fichaId }) as DetalleFicha).ficha.version;
const en = (local: string) => localAUTC(local, ZONA);
function ficha(texto: string, planFecha: string, duracionMin?: number): string {
  const f = ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
  ord('moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: `Avanzar: ${texto}`, planFecha } });
  if (duracionMin) ord('editarFicha', { fichaId: f, version: 2, campos: { duracionMin } });
  return f;
}
const anotar = (dia: string, desde: string, hasta: string, categoria: string, fichaId?: string, nota?: string) =>
  ord<ResultadoTiempo>('anotarTiempo', { dia, desde, hasta, categoria, ...(fichaId ? { fichaId } : {}), ...(nota ? { nota } : {}) });
const iniciar = (categoria: string, fichaId?: string) => ord<ResultadoTiempo>('iniciarTiempo', { categoria, ...(fichaId ? { fichaId } : {}) });
const detener = (r: { registroId: string; version: number }, fin?: { dia: string; hora: string }) =>
  ord<ResultadoTiempo>('detenerTiempo', { registroId: r.registroId, version: r.version, ...(fin ? { fin } : {}) });
const eventosDeTiempo = () => (b.db.prepare("SELECT despues, antes, motivo, ficha_id FROM evento WHERE tipo = 'tiempo' ORDER BY id").all() as { despues: string; antes: string | null; motivo: string | null; ficha_id: string | null }[])
  .map((e): Record<string, unknown> => ({ ...(JSON.parse(e.despues) as Record<string, unknown>), antes: e.antes === null ? null : JSON.parse(e.antes) as Record<string, unknown>, motivo: e.motivo, fichaId: e.ficha_id }));
const filas = () => b.db.prepare('SELECT COUNT(*) FROM registro_tiempo').pluck().get() as number;

describe('H05.3 registro de tiempo', () => {
  it('T127 caso 8A con operaciones reales: 225 de suma simple, 180 reales, 45 encimados; planeado contra real por ficha', () => {
    const D = '2027-03-15';
    b.reloj.poner(`${D}T08:00`);
    const p1 = ficha('Revisar cotización de Llantas Muestra', D), p2 = ficha('Atender devolución de Rines Ejemplo', D);
    ord('moverBloque', { tipo: 'trabajo', fichaId: p1, fecha: D, inicio: '09:00', fin: '11:00' });
    ord('moverBloque', { tipo: 'reunion', titulo: 'Junta de Compras', fecha: D, inicio: '12:00', fin: '12:30' });
    ord('moverBloque', { tipo: 'ocupado', titulo: 'Comida', fecha: D, inicio: '14:00', fin: '15:00' });   // «ocupado» no es trabajo planeado
    b.reloj.poner(`${D}T18:00`);

    const t1 = anotar(D, '09:00', '10:30', 'trabajo', p1);
    const t2 = anotar(D, '10:00', '11:00', 'reunion');
    const t3 = anotar(D, '13:00', '13:45', 'trabajo', p1);
    const t4 = anotar(D, '13:30', '14:00', 'imprevisto', p2);
    // Al guardar se avisa cuánto se encima con lo que ya había.
    expect([t1, t2, t3, t4].map((t) => [t.minutos, t.traslapeMin])).toEqual([[90, 0], [60, 30], [45, 0], [30, 15]]);

    const d = tiempo();
    expect(d).toMatchObject({ dia: D, esHoy: true, siguiente: null, anterior: '2027-03-14', enCurso: null });
    expect([d.brutoMin, d.realMin, d.traslapeMin]).toEqual([225, 180, 45]);
    expect(d.porCategoria).toEqual({ trabajo: 135, reunion: 60, imprevisto: 30, otro: 0 });
    expect([d.planeadoMin, d.diferenciaMin]).toEqual([150, 30]);
    expect(d.tramos.map((t) => [t.minutos, t.categoria, t.ficha?.id ?? null, t.seEncima, t.origen])).toEqual([
      [90, 'trabajo', p1, true, 'a_mano'], [60, 'reunion', null, true, 'a_mano'], [45, 'trabajo', p1, true, 'a_mano'], [30, 'imprevisto', p2, true, 'a_mano'],
    ]);
    expect(d.anulados).toEqual([]);
    expect(d.comparacion.map((r) => [r.ficha?.id ?? r.categoria, r.planeadoMin, r.realMin, r.diferenciaMin])).toEqual([
      [p1, 120, 135, 15], [p2, null, 30, null], ['reunion', 30, 60, 30],
    ]);
    // La semana: solo el lunes tiene plan y registro; los días que no han llegado no tienen real.
    expect(d.semana.map((x) => [x.dia, x.planeadoMin, x.realMin])).toEqual([
      [D, 150, 180], ['2027-03-16', null, null], ['2027-03-17', null, null], ['2027-03-18', null, null], ['2027-03-19', null, null], ['2027-03-20', null, null], ['2027-03-21', null, null],
    ]);
    // Cada tramo dejó su renglón en el historial, en su ficha.
    expect(eventosDeTiempo().map((e) => [e.accion, e.minutos, e.fichaId])).toEqual([['anotado', 90, p1], ['anotado', 60, null], ['anotado', 45, p1], ['anotado', 30, p2]]);
    // Mirar no escribe nada.
    const antes = b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get();
    tiempo(); deFicha(p1);
    expect(b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get()).toBe(antes);
  });

  it('T128 caso 8B: iniciar, detener, anular; el reloj que corre cuenta hasta el momento de mirar y lo anulado queda aparte', () => {
    const D = '2027-03-16';
    b.reloj.poner(`${D}T08:00`);
    const p3 = ficha('Conciliar facturas de Frenos Prueba', D, 60);
    b.reloj.poner(`${D}T09:00:42`);                                       // los segundos no se guardan
    const t5 = iniciar('trabajo', p3);
    expect(t5).toMatchObject({ version: 1, minutos: 0, detenidoId: null });
    expect(tiempo().enCurso).toMatchObject({ id: t5.registroId, inicio: en(`${D}T09:00`), fin: null, minutos: 0, origen: 'reloj' });
    b.reloj.poner(`${D}T09:50:10`);
    expect(detener(t5)).toMatchObject({ version: 2, minutos: 50, traslapeMin: 0 });
    expect(codigoDe(() => detener({ registroId: t5.registroId, version: 2 }))).toBe('TIEMPO_YA_DETENIDO');

    b.reloj.poner(`${D}T10:00`);
    const t6 = iniciar('otro');
    b.reloj.poner(`${D}T10:20`);
    const t6b = detener(t6);
    const anulado = ord<ResultadoTiempo>('anularTiempo', { registroId: t6.registroId, version: t6b.version, motivo: ' Era de ayer ' });
    expect(anulado).toMatchObject({ version: 3, minutos: 20 });
    expect(codigoDe(() => ord('anularTiempo', { registroId: t6.registroId, version: 3, motivo: 'Otra vez' }))).toBe('TIEMPO_ANULADO');
    expect(codigoDe(() => ord('corregirTiempo', { registroId: t6.registroId, version: 3, dia: D, desde: '10:00', hasta: '10:10', categoria: 'otro' }))).toBe('TIEMPO_ANULADO');

    b.reloj.poner(`${D}T11:00`);
    const t7 = iniciar('trabajo', p3);
    b.reloj.poner(`${D}T11:20`);
    const d = tiempo();
    expect([d.realMin, d.brutoMin, d.traslapeMin]).toEqual([70, 70, 0]);
    expect(d.tramos.map((t) => [t.id, t.minutos, t.fin === null])).toEqual([[t5.registroId, 50, false], [t7.registroId, 20, true]]);
    expect(d.anulados.map((t) => [t.id, t.minutos, t.anulado?.motivo])).toEqual([[t6.registroId, 20, 'Era de ayer']]);
    expect(d.enCurso).toMatchObject({ id: t7.registroId, minutos: 20, olvidado: false });
    expect(d.comparacion.map((r) => [r.ficha?.id, r.planeadoMin, r.realMin])).toEqual([[p3, null, 70]]);
    // La ficha: 60 estimados, 70 reales → 10 de más.
    expect(deFicha(p3)).toMatchObject({ disponible: true, estimadoMin: 60, realMin: 70, diferenciaMin: 10, tramos: 2, deEstaFicha: true });
    b.reloj.poner(`${D}T11:30`);
    expect(tiempo().realMin).toBe(80);
    expect(deFicha(p3).realMin).toBe(80);

    // Iniciar otro reloj detiene el que corría, en ese mismo minuto: nunca corren dos.
    const otra = ficha('Llamar a Balatas Demo', D);
    const t8 = iniciar('reunion', otra);
    expect(t8.detenidoId).toBe(t7.registroId);
    expect(b.db.prepare('SELECT COUNT(*) FROM registro_tiempo WHERE fin IS NULL').pluck().get()).toBe(1);
    expect(b.db.prepare('SELECT fin FROM registro_tiempo WHERE id = ?').pluck().get(t7.registroId)).toBe(en(`${D}T11:30`));
    expect(deFicha(p3)).toMatchObject({ realMin: 80, deEstaFicha: false });
    expect(deFicha(p3).enCurso?.id).toBe(t8.registroId);
    // Anular el reloj que corre lo detiene.
    b.reloj.poner(`${D}T11:40`);
    ord('anularTiempo', { registroId: t8.registroId, version: 1, motivo: 'Me equivoqué de botón' });
    expect(tiempo()).toMatchObject({ enCurso: null, realMin: 80 });
    expect(eventosDeTiempo().map((e) => e.accion)).toEqual(['iniciado', 'detenido', 'iniciado', 'detenido', 'anulado', 'iniciado', 'detenido', 'iniciado', 'anulado']);
    expect(eventosDeTiempo()[6]).toMatchObject({ accion: 'detenido', por: 'otro_reloj', minutos: 30, fichaId: p3 });
    expect(eventosDeTiempo()[8]).toMatchObject({ accion: 'anulado', corria: true, motivo: 'Me equivoqué de botón', fichaId: otra });
    // Nada se borró: los cuatro tramos siguen en la base.
    expect(filas()).toBe(4);
  });

  it('T129 caso 8C: sin tramos es «sin registro» (null) y no hay diferencia, aunque haya plan', () => {
    const D = '2027-03-17';
    b.reloj.poner(`${D}T08:00`);
    const vacio = tiempo();
    expect(vacio).toMatchObject({ dia: D, realMin: null, planeadoMin: null, diferenciaMin: null, brutoMin: 0, traslapeMin: 0, tramos: [], anulados: [], comparacion: [], enCurso: null });
    expect(vacio.porCategoria).toEqual({ trabajo: 0, reunion: 0, imprevisto: 0, otro: 0 });
    expect(vacio.semana.every((x) => x.realMin === null && x.planeadoMin === null)).toBe(true);

    const f = ficha('Preparar comparativo de aceites', D);
    ord('moverBloque', { tipo: 'trabajo', fichaId: f, fecha: D, inicio: '10:00', fin: '12:00' });
    b.reloj.poner(`${D}T19:00`);
    const conPlan = tiempo();
    expect([conPlan.planeadoMin, conPlan.realMin, conPlan.diferenciaMin]).toEqual([120, null, null]);       // ni «0 min» ni «120 menos»
    expect(conPlan.comparacion.map((r) => [r.ficha?.id, r.planeadoMin, r.realMin, r.diferenciaMin])).toEqual([[f, 120, null, null]]);
    expect(deFicha(f)).toMatchObject({ estimadoMin: null, realMin: null, diferenciaMin: null, tramos: 0, enCurso: null });   // el bloque es el plan del día; el estimado es de la ficha
    const sinNada = ord<ResultadoCapturar>('capturar', { texto: 'Pedir catálogo nuevo', origen: 'manual' }).fichaId;
    expect(deFicha(sinNada)).toMatchObject({ estimadoMin: null, realMin: null, diferenciaMin: null });

    // Un día anulado por completo también es «sin registro».
    const t = anotar(D, '10:00', '10:30', 'trabajo', f);
    ord('anularTiempo', { registroId: t.registroId, version: 1, motivo: 'No fue hoy' });
    expect(tiempo()).toMatchObject({ realMin: null, diferenciaMin: null });
    expect(tiempo().anulados).toHaveLength(1);

    // Los días: uno que no existe y uno que no ha llegado.
    expect(codigoDe(() => tiempo('2027-02-30'))).toBe('FECHA_INVALIDA');
    expect(codigoDe(() => tiempo('2027-03-18'))).toBe('FECHA_FUTURA');
    expect(tiempo('2027-03-16')).toMatchObject({ dia: '2027-03-16', esHoy: false, siguiente: D, realMin: null });
    expect(codigoDe(() => deFicha(uuid()))).toBe('NO_ENCONTRADA');
  });

  it('T130 corregir deja el antes y el después; las reglas de cada operación y sus rechazos', () => {
    const D = '2027-03-18';
    b.reloj.poner(`${D}T15:00`);
    const f = ficha('Negociar plazo con Amortiguadores Ejemplo', D), g = ficha('Archivar contratos', D);
    const t = anotar(D, '09:00', '10:00', 'trabajo', f, 'Primera llamada');

    // Corregir: nuevas horas, otra categoría, otra ficha y sin nota.
    const c = ord<ResultadoTiempo>('corregirTiempo', { registroId: t.registroId, version: 1, dia: D, desde: '09:15', hasta: '10:45', categoria: 'reunion', fichaId: g });
    expect(c).toMatchObject({ registroId: t.registroId, version: 2, minutos: 90 });
    const e = eventosDeTiempo().at(-1)!;
    expect(e).toMatchObject({ accion: 'corregido', minutos: 90, categoria: 'reunion', inicio: en(`${D}T09:15`), fin: en(`${D}T10:45`), fichaId: g });
    expect(e.antes).toMatchObject({ minutos: 60, categoria: 'trabajo', nota: 'Primera llamada', inicio: en(`${D}T09:00`), fin: en(`${D}T10:00`) });
    expect(deFicha(f).realMin).toBeNull();
    expect(deFicha(g).realMin).toBe(90);
    // Con la versión vieja, sin cambio, con horas al revés, en el futuro o de más de 16 horas: no se guarda.
    const igual = { registroId: t.registroId, version: 2, dia: D, desde: '09:15', hasta: '10:45', categoria: 'reunion', fichaId: g };
    expect(codigoDe(() => ord('corregirTiempo', { ...igual, version: 1 }))).toBe('CONFLICTO_VERSION');
    expect(codigoDe(() => ord('corregirTiempo', igual))).toBe('TIEMPO_SIN_CAMBIO');
    expect(codigoDe(() => ord('corregirTiempo', { ...igual, desde: '11:00', hasta: '11:00' }))).toBe('HORA_FIN_INVALIDA');
    expect(codigoDe(() => ord('corregirTiempo', { ...igual, hasta: '15:01' }))).toBe('TIEMPO_EN_EL_FUTURO');
    expect(codigoDe(() => ord('corregirTiempo', { ...igual, dia: '2027-03-17', desde: '00:00', hasta: '16:01' }))).toBe('TIEMPO_DEMASIADO_LARGO');
    expect(codigoDe(() => ord('corregirTiempo', { ...igual, dia: '2027-02-30' }))).toBe('FECHA_INVALIDA');
    expect(codigoDe(() => ord('corregirTiempo', { ...igual, fichaId: uuid() }))).toBe('NO_ENCONTRADA');
    expect(codigoDe(() => ord('corregirTiempo', { ...igual, registroId: uuid() }))).toBe('NO_ENCONTRADA');
    // Quitarle la ficha: el renglón del historial queda en la ficha que tenía.
    ord('corregirTiempo', { registroId: t.registroId, version: 2, dia: D, desde: '09:15', hasta: '10:45', categoria: 'reunion' });
    expect(eventosDeTiempo().at(-1)).toMatchObject({ accion: 'corregido', fichaId: g });
    expect(deFicha(g).realMin).toBeNull();
    // Moverlo a otro día: cuenta en el día nuevo.
    ord('corregirTiempo', { registroId: t.registroId, version: 3, dia: '2027-03-17', desde: '16:00', hasta: '16:30', categoria: 'otro' });
    expect(tiempo().realMin).toBeNull();
    expect(tiempo('2027-03-17')).toMatchObject({ realMin: 30, porCategoria: { trabajo: 0, reunion: 0, imprevisto: 0, otro: 30 } });

    // Anotar: mismas reglas de horas; en una ficha cerrada sí se puede (el trabajo ya pasó).
    expect(codigoDe(() => anotar(D, '12:00', '11:00', 'trabajo'))).toBe('HORA_FIN_INVALIDA');
    expect(codigoDe(() => anotar(D, '14:00', '15:30', 'trabajo'))).toBe('TIEMPO_EN_EL_FUTURO');
    expect(codigoDe(() => anotar('2027-03-19', '09:00', '10:00', 'trabajo'))).toBe('TIEMPO_EN_EL_FUTURO');
    expect(codigoDe(() => anotar(D, '09:00', '10:00', 'trabajo', uuid()))).toBe('NO_ENCONTRADA');
    ord('cancelar', { fichaId: g, version: version(g), motivo: 'Ya no hace falta' });
    expect(anotar(D, '11:00', '11:20', 'trabajo', g).minutos).toBe(20);
    // Iniciar el reloj en una ficha cerrada no: ahí ya no se trabaja.
    expect(codigoDe(() => iniciar('trabajo', g))).toBe('FICHA_CERRADA');
    expect(codigoDe(() => iniciar('trabajo', uuid()))).toBe('NO_ENCONTRADA');

    // El reloj: iniciar y detener en el mismo minuto deja un minuto; el que corre no se corrige.
    const r = iniciar('trabajo', f);
    expect(codigoDe(() => ord('corregirTiempo', { registroId: r.registroId, version: 1, dia: D, desde: '14:00', hasta: '14:30', categoria: 'trabajo' }))).toBe('TIEMPO_CORRIENDO');
    expect(codigoDe(() => detener({ registroId: r.registroId, version: 7 }))).toBe('CONFLICTO_VERSION');
    expect(detener(r).minutos).toBe(1);

    // La misma orden dos veces (doble clic) no crea dos tramos.
    const antes = filas(), id = uuid(), entrada = { dia: D, desde: '12:00', hasta: '12:10', categoria: 'otro' };
    const uno = b.datos.ordenar('anotarTiempo' as never, id, entrada as never), dos = b.datos.ordenar('anotarTiempo' as never, id, entrada as never);
    expect(dos).toEqual(uno);
    expect(filas()).toBe(antes + 1);

    // La base misma no deja borrar un tramo ni tocar uno anulado.
    expect(() => b.db.prepare('DELETE FROM registro_tiempo').run()).toThrow(/TIEMPO_NO_SE_BORRA/);
  });

  it('T131 el reloj olvidado: pasadas 16 horas no se detiene «ahora»; se dice a qué hora terminó de verdad', () => {
    b.reloj.poner('2027-03-18T17:00');
    const f = ficha('Revisar lista de precios de Filtros Muestra', '2027-03-18');
    const r = iniciar('trabajo', f);
    b.reloj.poner('2027-03-19T09:00');                                    // 16 horas exactas: todavía se detiene normal
    expect(tiempo('2027-03-18').enCurso).toMatchObject({ olvidado: false, minutos: 960 });
    b.reloj.poner('2027-03-19T09:01');
    expect(tiempo().enCurso).toMatchObject({ id: r.registroId, olvidado: true });
    expect(codigoDe(() => detener(r))).toBe('TIEMPO_OLVIDADO');
    expect(codigoDe(() => iniciar('reunion'))).toBe('TIEMPO_OLVIDADO');   // tampoco se tapa iniciando otro
    expect(b.db.prepare('SELECT COUNT(*) FROM registro_tiempo').pluck().get()).toBe(1);
    // La hora de verdad: después del inicio, no en el futuro y a no más de 16 horas.
    expect(codigoDe(() => detener(r, { dia: '2027-03-18', hora: '17:00' }))).toBe('HORA_FIN_INVALIDA');
    expect(codigoDe(() => detener(r, { dia: '2027-03-19', hora: '09:02' }))).toBe('TIEMPO_EN_EL_FUTURO');
    expect(codigoDe(() => detener(r, { dia: '2027-03-19', hora: '09:01' }))).toBe('TIEMPO_DEMASIADO_LARGO');
    expect(codigoDe(() => detener(r, { dia: '2027-02-30', hora: '18:00' }))).toBe('FECHA_INVALIDA');
    expect(detener(r, { dia: '2027-03-18', hora: '18:30' })).toMatchObject({ version: 2, minutos: 90 });
    expect(tiempo()).toMatchObject({ enCurso: null, realMin: null });
    expect(tiempo('2027-03-18')).toMatchObject({ realMin: 90 });
    expect(iniciar('reunion').detenidoId).toBeNull();                     // ya se puede seguir

    // Anular un reloj olvidado lo cierra en su tope de 16 horas: ningún tramo guardado dura más.
    b.reloj.poner('2027-03-19T10:00');
    const perdido = iniciar('otro', f);
    expect(deFicha(f)).toMatchObject({ realMin: 90, tramos: 2 });                    // el reloj recién iniciado ya es registro, con 0 minutos
    expect(tiempo().comparacion.map((x) => [x.ficha?.id ?? x.categoria, x.realMin])).toEqual([[f, 0], ['reunion', 59]]);   // la reunión de las 09:01 se detuvo al iniciar este
    b.reloj.poner('2027-03-25T10:00');
    expect(ord<ResultadoTiempo>('anularTiempo', { registroId: perdido.registroId, version: 1, motivo: 'Se quedó prendido' }).minutos).toBe(960);
    expect(b.db.prepare('SELECT fin FROM registro_tiempo WHERE id = ?').pluck().get(perdido.registroId)).toBe(en('2027-03-20T02:00'));
    b.reloj.poner('2027-03-19T23:00');
    // Un tramo que cruza la medianoche cuenta entero en el día en que empezó.
    b.reloj.poner('2027-03-19T23:30');
    const noche = iniciar('trabajo', f);
    b.reloj.poner('2027-03-20T00:45');
    expect(detener(noche).minutos).toBe(75);
    expect(tiempo('2027-03-19').tramos.map((t) => t.id)).toContain(noche.registroId);
    expect(tiempo().tramos).toEqual([]);
  });
});
