import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Bitacora, Hoy, ResultadoCapturar } from '../../src/compartido/tipos';
import { PAGINA_DE_BITACORA } from '../../src/principal/datos/bitacora';
import { crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const bitacora = (e?: object) => b.datos.consultas.bitacora(e as never) as Bitacora;
const hoy = () => b.datos.consultas.hoy(undefined) as Hoy;
const capturar = (texto: string) => ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
const aLista = (id: string, version = 1) =>
  ord('moverEstado', { fichaId: id, version, destino: 'lista', datos: { siguienteAccion: 'Hacerlo', planFecha: '2027-01-04' } });

describe('Bitacora: todo el historial en una sola linea de tiempo', () => {
  it('junta los eventos de todas las fichas, lo mas reciente primero, con la ficha de cada uno', () => {
    const uno = capturar('Pedir carta a Carlos');
    b.reloj.avanzar({ minutes: 5 });
    const dos = capturar('Cotizar tarimas');
    b.reloj.avanzar({ minutes: 5 });
    aLista(uno);
    b.reloj.avanzar({ minutes: 5 });
    ord('completar', { fichaId: uno, version: 2, resultado: 'Carta recibida' });

    const v = bitacora();
    expect(v.eventos.map((e) => [e.tipo, e.ficha?.numero])).toEqual([['completada', 1], ['estado', 1], ['capturada', 2], ['capturada', 1]]);
    expect(v.eventos[2]!.ficha).toEqual({ id: dos, numero: 2, texto: 'Cotizar tarimas' });
    expect(v).toMatchObject({ total: 4, hayMas: false, hoy: '2027-01-04' });
    // Es el mismo historial de cada ficha: nada se inventa ni se pierde.
    const deLaFicha = (b.datos.consultas.ficha({ fichaId: uno }) as { historial: { id: number }[] }).historial.map((e) => e.id);
    expect(v.eventos.filter((e) => e.ficha?.id === uno).map((e) => e.id)).toEqual(deLaFicha);
  });

  it('los cambios del programa (configuracion) salen sin ficha; el arranque inicial no se muestra', () => {
    ord('guardarConfiguracion', { clave: 'avisos', valor: { mostrarTitulo: false, silencioDesde: '21:00', silencioHasta: '08:00', repasoManana: true } });
    const v = bitacora();
    expect(v.eventos.map((e) => [e.tipo, e.ficha])).toEqual([['configuracion', null]]);
  });

  it('filtra por grupo y por texto o numero de ficha', () => {
    const uno = capturar('Pedir carta a Carlos');
    capturar('Cotizar tarimas con Laura');
    aLista(uno);
    ord('programarRevision', { fichaId: uno, motivo: 'manual', cuando: { dia: '2027-01-05', hora: '09:00' } });
    ord('completar', { fichaId: uno, version: (b.datos.consultas.ficha({ fichaId: uno }) as { ficha: { version: number } }).ficha.version });

    expect(bitacora({ grupo: 'capturas' }).eventos.map((e) => e.ficha?.numero)).toEqual([2, 1]);
    expect(bitacora({ grupo: 'cierres' }).eventos.map((e) => e.tipo)).toEqual(['completada']);
    expect(bitacora({ grupo: 'cambios' }).eventos.map((e) => e.tipo)).toEqual(['estado']);
    expect(bitacora({ texto: 'laura' }).eventos.map((e) => e.ficha?.numero)).toEqual([2]);
    expect(bitacora({ texto: 'P-001', grupo: 'capturas' })).toMatchObject({ total: 1 });
    expect(bitacora({ texto: 'no existe esto' })).toMatchObject({ total: 0, eventos: [] });
    expect(bitacora({ texto: '100%' }).total).toBe(0);                      // los comodines se toman como texto
  });

  it('pagina sin repetir ni saltarse nada, por mas historial que haya', () => {
    const n = PAGINA_DE_BITACORA * 2 + 7;
    for (let i = 0; i < n; i += 1) capturar(`Ficha ${i}`);
    const vistos: number[] = [];
    let antesDe: number | undefined;
    for (let pagina = 0; pagina < 10; pagina += 1) {
      const v = bitacora(antesDe === undefined ? {} : { antesDe });
      expect(v.total).toBe(n);
      vistos.push(...v.eventos.map((e) => e.id));
      if (!v.hayMas) break;
      antesDe = v.eventos.at(-1)!.id;
    }
    expect(vistos).toHaveLength(n);
    expect(new Set(vistos).size).toBe(n);
    expect([...vistos].sort((x, y) => y - x)).toEqual(vistos);
  });

  it('consultar la bitacora no escribe nada', () => {
    capturar('Una');
    const antes = b.db.prepare('SELECT total_changes()').pluck().get();
    bitacora(); bitacora({ grupo: 'avisos', texto: 'una' });
    expect(b.db.prepare('SELECT total_changes()').pluck().get()).toBe(antes);
  });
});

describe('Hecho hoy', () => {
  it('cuenta lo capturado, lo completado y los movimientos del dia; mañana empieza en cero', () => {
    expect(hoy().hecho).toEqual({ completadas: [], capturadas: 0, movimientos: 0 });
    const uno = capturar('Pedir carta a Carlos');
    const dos = capturar('Cotizar tarimas');
    aLista(uno); aLista(dos);
    ord('completar', { fichaId: uno, version: 2 });
    const v = hoy().hecho;
    expect(v.completadas.map((f) => f.id)).toEqual([uno]);
    expect(v).toMatchObject({ capturadas: 2, movimientos: 5 });

    b.reloj.poner('2027-01-05T08:00');
    expect(hoy().hecho).toEqual({ completadas: [], capturadas: 0, movimientos: 0 });
  });

  it('una ficha completada y vuelta a abrir ya no cuenta como hecha', () => {
    const uno = capturar('Se reabre');
    aLista(uno);
    ord('completar', { fichaId: uno, version: 2 });
    expect(hoy().hecho.completadas).toHaveLength(1);
    ord('reabrir', { fichaId: uno, version: 3, motivo: 'Falto algo', siguienteAccion: 'Terminarlo', planFecha: '2027-01-04' });
    expect(hoy().hecho.completadas).toEqual([]);
  });

  it('lo que hace el reloj (avisos) no cuenta como trabajo de Francisco', () => {
    capturar('Solo una captura');
    b.db.prepare("INSERT INTO evento (espacio_id, ficha_id, tipo, actor, ocurrido_en) SELECT espacio_id, id, 'aviso', 'reloj', '2027-01-04T15:00:00Z' FROM ficha").run();
    expect(hoy().hecho.movimientos).toBe(1);
  });
});

describe('Buscar sin importar acentos ni mayusculas', () => {
  it('"bitacora" encuentra "Bitácora" y "CAMION" encuentra "camión", en el buscador y en la bitacora', () => {
    capturar('Revisar la Bitácora del camión');
    capturar('Otra cosa');
    const buscar = (texto: string) => (b.datos.consultas.buscar({ texto, exacto: false }) as { numero: number }[]).map((f) => f.numero);
    expect(buscar('bitacora')).toEqual([1]);
    expect(buscar('CAMION bitácora')).toEqual([1]);
    expect(buscar('camiones')).toEqual([]);
    expect(bitacora({ texto: 'camion' }).eventos.map((e) => e.ficha?.numero)).toEqual([1]);
  });
});
