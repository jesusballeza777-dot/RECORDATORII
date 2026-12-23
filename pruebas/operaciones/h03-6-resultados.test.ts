import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Agenda, Bitacora, DetalleFicha, Proximos, ResultadoCapturar, ResultadoPrioridades, ResultadosDelDia } from '../../src/compartido/tipos';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H03.6 · Tres resultados del día (11.1, 14.2). Datos ficticios (18.3). El reloj empieza el lunes 4 de enero de 2027, 08:00 de Monterrey.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const LUNES = '2027-01-04', MARTES = '2027-01-05';
const ord = <T,>(nombre: string, entrada: unknown, id = uuid()) => b.datos.ordenar(nombre as never, id, entrada as never) as T;
const detalle = (fichaId: string) => b.datos.consultas.ficha({ fichaId }) as DetalleFicha;
const resultados = (fecha?: string) => b.datos.consultas.resultados(fecha ? { fecha } : undefined) as ResultadosDelDia;
const fijar = (fichas: string[], fecha = LUNES) => ord<ResultadoPrioridades>('fijarPrioridades', { fecha, fichas });
const eventos = () => (b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get() as number);
function ficha(texto: string, planFecha: string | null = LUNES, duracionMin?: number): string {
  const f = ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
  if (planFecha === null) return f;                                        // se queda en la Bandeja
  ord('moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: `Avanzar: ${texto}`, planFecha } });
  if (duracionMin) ord('editarFicha', { fichaId: f, version: 2, campos: { duracionMin } });
  return f;
}

describe('H03.6 tres resultados del día', () => {
  it('PR04 elegir, ordenar y cambiar con registro; las fichas no cambian', () => {
    const a = ficha('Dejar lista la solicitud para Finanzas', LUNES, 60), c = ficha('Revisar lista de precios de Frenos Prueba', LUNES, 45), d = ficha('Llamar a Laura', MARTES);
    const fichasAntes = b.db.prepare('SELECT * FROM ficha ORDER BY numero').all();
    expect(resultados()).toMatchObject({ fecha: LUNES, resultados: [] });
    expect(resultados().candidatas.map((x) => [x.numero, x.grupo])).toEqual([[1, 'del_dia'], [2, 'del_dia'], [3, 'otra']]);

    expect(fijar([a, c])).toEqual({ fecha: LUNES, fichas: [a, c] });
    expect(resultados().resultados.map((x) => [x.orden, x.numero, x.titulo, x.duracionMin, x.lograda])).toEqual([
      [1, 1, 'Dejar lista la solicitud para Finanzas', 60, false], [2, 2, 'Revisar lista de precios de Frenos Prueba', 45, false]]);
    expect(resultados().candidatas.map((x) => x.numero)).toEqual([3]);                  // lo elegido ya no se ofrece
    fijar([c, a]);                                                                      // ordenar
    fijar([c, d, a]);                                                                   // entra una
    fijar([c, d]);                                                                      // sale una
    expect(resultados().resultados.map((x) => x.numero)).toEqual([2, 3]);
    expect(detalle(c).resultadoDeHoy).toBe(1);
    expect(detalle(d).resultadoDeHoy).toBe(2);
    expect(detalle(a).resultadoDeHoy).toBeNull();
    // Las fichas no se tocaron: ni versión, ni día planeado, ni estado.
    expect(b.db.prepare('SELECT * FROM ficha ORDER BY numero').all()).toEqual(fichasAntes);
    // Cada cambio dejó su registro con el antes y el después.
    const ev = (b.db.prepare("SELECT antes, despues FROM evento WHERE tipo = 'prioridades' ORDER BY id").all() as { antes: string; despues: string }[])
      .map((e) => [JSON.parse(e.antes).resultados.map((x: { numero: number }) => x.numero), JSON.parse(e.despues).resultados.map((x: { numero: number }) => x.numero)]);
    expect(ev).toEqual([[[], [1, 2]], [[1, 2], [2, 1]], [[2, 1], [2, 3, 1]], [[2, 3, 1], [2, 3]]]);
    const bitacora = b.datos.consultas.bitacora({ grupo: 'cambios' }) as Bitacora;
    expect(bitacora.eventos.filter((e) => e.tipo === 'prioridades')).toHaveLength(4);
  });

  it('PR05 máximo tres, sin repetir y solo fichas abiertas y clasificadas; un rechazo no cambia nada', () => {
    const [a, c, d, e] = [ficha('Uno'), ficha('Dos'), ficha('Tres'), ficha('Cuatro')];
    fijar([a, c, d]);
    const n = eventos();
    expect(codigoDe(() => fijar([a, c, d, e!]))).toBe('MAXIMO_TRES_RESULTADOS');
    expect(codigoDe(() => fijar([a, a]))).toBe('RESULTADO_REPETIDO');
    expect(codigoDe(() => fijar([a, uuid()]))).toBe('NO_ENCONTRADA');
    expect(codigoDe(() => fijar([a], '2027-01-03'))).toBe('RESULTADOS_DE_DIA_PASADO');
    expect(codigoDe(() => fijar([a], '2027-02-30'))).toBe('FECHA_INVALIDA');
    expect(codigoDe(() => fijar(Array.from({ length: 13 }, () => uuid())))).toBe('ENTRADA_INVALIDA');
    const enBandeja = ficha('Sin clasificar', null);
    expect(codigoDe(() => fijar([a, enBandeja]))).toBe('FICHA_SIN_CLASIFICAR');
    const cerrada = ficha('Ya cancelada');
    ord('cancelar', { fichaId: cerrada, version: detalle(cerrada).ficha.version, motivo: 'Ya no hace falta' });
    expect(codigoDe(() => fijar([a, cerrada]))).toBe('FICHA_CERRADA');
    expect(resultados().resultados.map((x) => x.numero)).toEqual([1, 2, 3]);
    expect(b.db.prepare("SELECT COUNT(*) FROM evento WHERE tipo = 'prioridades'").pluck().get()).toBe(1);
    expect(eventos()).toBeGreaterThanOrEqual(n);
    // Guardar lo mismo no escribe; repetir la orden tampoco duplica.
    const m = eventos();
    fijar([a, c, d]);
    expect(eventos()).toBe(m);
    const orden = uuid();
    ord('fijarPrioridades', { fecha: LUNES, fichas: [a] }, orden);
    ord('fijarPrioridades', { fecha: LUNES, fichas: [a] }, orden);
    expect(eventos()).toBe(m + 1);
    expect(b.db.prepare('SELECT COUNT(*) FROM prioridad_dia WHERE fecha = ?').pluck().get(LUNES)).toBe(1);
  });

  it('PR06 un resultado logrado se queda en su lugar, marcado; se puede reordenar con él y quitarlo; uno cancelado se ve y se cambia', () => {
    const [a, c, d] = [ficha('Uno'), ficha('Dos'), ficha('Tres')];
    fijar([a, c]);
    ord('completar', { fichaId: a, version: detalle(a).ficha.version, resultado: 'Hecho' });
    ord('cancelar', { fichaId: c, version: detalle(c).ficha.version, motivo: 'Ya no aplica' });
    expect(resultados().resultados.map((x) => [x.numero, x.lograda, x.cancelada])).toEqual([[1, true, false], [2, false, true]]);
    fijar([c, a]);                                                                      // lo que ya estaba puede moverse aunque esté cerrado
    fijar([a, d]);                                                                      // y el cancelado se cambia por otro
    expect(resultados().resultados.map((x) => [x.orden, x.numero, x.lograda])).toEqual([[1, 1, true], [2, 3, false]]);
    expect(codigoDe(() => fijar([a, d, c]))).toBe('FICHA_CERRADA');                      // ya salió: no puede volver a entrar cerrada
    // Reabrir no cambia la lista.
    ord('reabrir', { fichaId: a, version: detalle(a).ficha.version, motivo: 'Faltó un dato', siguienteAccion: 'Completar el dato', planFecha: LUNES });
    expect(resultados().resultados.map((x) => [x.numero, x.lograda])).toEqual([[1, false], [3, false]]);
  });

  it('PR07 cada día tiene los suyos; los de un día que ya pasó quedan como estaban', () => {
    const [a, c] = [ficha('Uno'), ficha('Dos', MARTES)];
    fijar([a]);
    fijar([c, a], MARTES);
    expect(resultados(LUNES).resultados.map((x) => x.numero)).toEqual([1]);
    expect(resultados(MARTES).resultados.map((x) => x.numero)).toEqual([2, 1]);
    expect(resultados(MARTES).candidatas).toEqual([]);
    b.reloj.poner('2027-01-05T09:00');
    expect(resultados().fecha).toBe(MARTES);                                             // sin fecha: hoy
    expect(codigoDe(() => fijar([], LUNES))).toBe('RESULTADOS_DE_DIA_PASADO');
    expect(resultados(LUNES).resultados.map((x) => x.numero)).toEqual([1]);               // siguen ahí, para medir el arrastre (15.3)
    expect(detalle(a).resultadoDeHoy).toBe(2);
    // Lo atrasado se ofrece aparte.
    const d = ficha('Tres', MARTES);
    fijar([c], MARTES);
    expect(resultados().candidatas.map((x) => [x.numero, x.grupo])).toEqual([[3, 'del_dia'], [1, 'atrasada']]);
    expect(d).toBeTruthy();
  });

  it('PR08 «Después»: los bloques de hoy que todavía no terminan, en orden; la agenda no propone mover un resultado', () => {
    const [a, c] = [ficha('Lista de precios', LUNES, 240), ficha('Comparar cotizaciones', LUNES, 240)];
    ord('fijarLimite', { fichaId: c, version: detalle(c).ficha.version, limite: { tipo: 'dia', dia: MARTES } });
    ord('moverBloque', { tipo: 'reunion', titulo: 'Junta de Compras', fecha: LUNES, inicio: '09:00', fin: '10:00' });
    ord('moverBloque', { tipo: 'trabajo', titulo: 'Clasificar Bandeja', fecha: LUNES, inicio: '17:30', fin: '18:00' });
    ord('moverBloque', { tipo: 'trabajo', fichaId: a, fecha: LUNES, inicio: '10:00', fin: '11:00' });
    ord('moverBloque', { tipo: 'ocupado', titulo: 'Dentista', fecha: MARTES, inicio: '16:00', fin: '17:00' });
    expect(resultados().despues.map((x) => `${x.inicio} ${x.titulo}${x.enCurso ? ' (ahora)' : ''}`)).toEqual(['09:00 Junta de Compras', '10:00 Lista de precios', '17:30 Clasificar Bandeja']);
    b.reloj.poner('2027-01-04T10:30');
    expect(resultados().despues.map((x) => `${x.inicio} ${x.titulo}${x.enCurso ? ' (ahora)' : ''}`)).toEqual(['10:00 Lista de precios (ahora)', '17:30 Clasificar Bandeja']);
    expect(resultados().despues[0]).toMatchObject({ fichaId: a, numero: 1, tipo: 'trabajo', fin: '11:00' });
    expect(resultados(MARTES).despues.map((x) => x.titulo)).toEqual(['Dentista']);
    // El día se pasa (480 planeados contra 360 disponibles). Sin resultados, la agenda propone mover la que no tiene límite…
    const agenda = () => b.datos.consultas.agenda(undefined) as Agenda;
    expect(agenda().capacidad.exceso).toBeGreaterThan(0);
    expect(agenda().sugerencia?.numero).toBe(1);
    // …pero si esa es un resultado del día, propone la otra; y si las dos lo son, ninguna.
    fijar([a]);
    expect(agenda().sugerencia?.numero).toBe(2);
    fijar([a, c]);
    expect(agenda().sugerencia).toBeNull();
  });

  it('PR09 una base de F02 (sin la tabla) responde vacío y rechaza con su código', () => {
    b.cerrar();
    b = crearBaseDePrueba({ hasta: 4 });
    expect(resultados()).toMatchObject({ resultados: [], candidatas: [], despues: [] });
    const f = ord<ResultadoCapturar>('capturar', { texto: 'Algo', origen: 'manual' }).fichaId;
    expect(codigoDe(() => fijar([f]))).toBe('NO_ENCONTRADA');
    expect(detalle(f).resultadoDeHoy).toBeNull();
  });
});

describe('H03.6 los bloques de la agenda en «Lo que viene» (burbuja y Hoy)', () => {
  const viene = () => (b.datos.consultas.proximos(undefined) as Proximos).proximos.map((p) => `${p.tipo}:${p.numero ?? '-'}:${p.texto}:${p.cuando.slice(11, 16)}`);

  it('PR10 una junta y un bloque de trabajo se anuncian a su hora de inicio, mezclados con lo demás; lo cerrado y lo que ya empezó no', () => {
    const a = ficha('Lista de precios', LUNES, 60), c = ficha('Comparar cotizaciones', LUNES, 60);
    ord('programarRevision', { fichaId: a, motivo: 'manual', cuando: { dia: LUNES, hora: '12:00' } });
    ord('moverBloque', { tipo: 'reunion', titulo: 'Junta con Finanzas', fecha: LUNES, inicio: '10:00', fin: '11:00' });
    ord('moverBloque', { tipo: 'trabajo', fichaId: c, fecha: LUNES, inicio: '13:00', fin: '14:00' });
    ord('moverBloque', { tipo: 'ocupado', titulo: 'Dentista', fecha: MARTES, inicio: '16:00', fin: '17:00' });
    ord('moverBloque', { tipo: 'trabajo', titulo: 'Muy lejos', fecha: '2027-01-20', inicio: '09:00', fin: '10:00' });
    // 08:00 de Monterrey = 14:00 UTC. La junta de las 10:00 es a las 16:00 UTC.
    expect(viene()).toEqual(['bloque:-:Junta con Finanzas:16:00', 'recordatorio:1:Lista de precios:18:00', 'bloque:2:Comparar cotizaciones:19:00', 'bloque:-:Dentista:22:00']);
    const junta = (b.datos.consultas.proximos(undefined) as Proximos).proximos[0]!;
    expect(junta).toMatchObject({ fichaId: null, numero: null, soloDia: false, bloque: { tipo: 'reunion', fin: '11:00' } });
    // Ya empezó la junta: no se anuncia. Se cierra la ficha del bloque de trabajo: tampoco.
    b.reloj.poner('2027-01-04T10:00');
    expect(viene()[0]).toBe('recordatorio:1:Lista de precios:18:00');
    ord('completar', { fichaId: c, version: detalle(c).ficha.version, resultado: 'Hecho' });
    expect(viene()).toEqual(['recordatorio:1:Lista de precios:18:00', 'bloque:-:Dentista:22:00']);
    // Consultar no escribe.
    const n = eventos();
    viene();
    expect(eventos()).toBe(n);
  });
});
