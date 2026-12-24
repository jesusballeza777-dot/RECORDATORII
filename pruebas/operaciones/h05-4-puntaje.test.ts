import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DetalleFicha, ListaDeFichas, ResultadoCapturar, ResultadoValoracion, ResultadosDelDia, ValoracionDeFicha } from '../../src/compartido/tipos';
import { CONFIGURACION_INICIAL } from '../../src/dominio/configuracion';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H05.4 · Puntaje ponderado opcional, apagado al inicio. Aceptación (16.8): con datos faltantes usa el orden por fecha.
// Los casos son los de docs/CASOS-F05.md (9A, 9B y 9C), hechos con operaciones de verdad. Datos ficticios (18.3).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); b.reloj.poner('2027-03-08T08:00'); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const abiertas = () => b.datos.consultas.fichas({ grupo: 'abiertas' }) as ListaDeFichas;
const valoracion = (fichaId: string) => b.datos.consultas.valoracion({ fichaId } as never) as ValoracionDeFicha;
const encender = (activo = true) => ord('guardarConfiguracion', { clave: 'puntaje', valor: { activo } });
const de = (...n: (number | null)[]) => ({ impacto: n[0] ?? null, urgencia: n[1] ?? null, economico: n[2] ?? null, riesgo: n[3] ?? null, libera: n[4] ?? null, directivo: n[5] ?? null });
const valorar = (fichaId: string, version: number, ...n: (number | null)[]) => ord<ResultadoValoracion>('valorarFicha', { fichaId, version, valores: de(...n) });
function ficha(texto: string, planFecha: string): string {
  const f = ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
  ord('moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: `Avanzar: ${texto}`, planFecha } });
  return f;
}
const numeros = (l: ListaDeFichas, ids: string[]) => ids.map((id) => `P-00${l.fichas.find((f) => f.id === id)!.numero}`);
const eventos = () => (b.db.prepare("SELECT antes, despues, ficha_id FROM evento WHERE tipo = 'valoracion' ORDER BY id").all() as { antes: string | null; despues: string; ficha_id: string }[])
  .map((e) => ({ fichaId: e.ficha_id, antes: e.antes === null ? null : JSON.parse(e.antes) as { puntos: number | null }, despues: JSON.parse(e.despues) as { puntos: number | null; puestos: number } }));
/** Las seis fichas del caso 9B, con su día planeado. Devuelve sus ids por número. */
function seis(): string[] {
  return [ficha('Cotización de llantas Muestra', '2027-03-08'), ficha('Devolución de rines Ejemplo', '2027-03-09'), ficha('Contrato con Taller Ficticio', '2027-03-12'),
    ficha('Lista de precios de prueba', '2027-03-10'), ficha('Garantía de amortiguadores', '2027-03-08'), ficha('Inventario de muestra', '2027-03-11')];
}

describe('H05.4 puntaje ponderado opcional', () => {
  it('T135 viene apagado: no se califica, no se muestran puntos y la lista sale por fecha', () => {
    expect(CONFIGURACION_INICIAL.puntaje).toEqual({ activo: false });
    expect((b.datos.consultas.configuracion(undefined) as { puntaje: { activo: boolean } }).puntaje).toEqual({ activo: false });
    const [p1] = seis();
    expect(abiertas().puntaje).toBeNull();
    expect(numeros(abiertas(), abiertas().fichas.map((f) => f.id))).toEqual(['P-001', 'P-005', 'P-002', 'P-004', 'P-006', 'P-003']);
    expect(codigoDe(() => valorar(p1!, 0, 5, 4, 3, 5, 4, 5))).toBe('PUNTAJE_APAGADO');
    expect(valoracion(p1!)).toMatchObject({ activo: false, version: 0, puntos: null, puestos: 0, valoradaEn: null });
    expect((b.datos.consultas.resultados(undefined as never) as ResultadosDelDia).candidatas.every((c) => !('puntos' in c))).toBe(true);
    expect(b.db.prepare('SELECT COUNT(*) FROM valoracion').pluck().get()).toBe(0);
    expect(eventos()).toEqual([]);
  });

  it('T136 caso 9A con operaciones: 5, 4, 3, 5, 4 y 5 dan 88, con su cuenta renglón por renglón y su historial', () => {
    encender();
    const [p1] = seis();
    expect(valoracion(p1!)).toMatchObject({ activo: true, abierta: true, version: 0, puntos: null, puestos: 0 });
    const r = valorar(p1!, 0, 5, 4, 3, 5, 4, 5);
    expect(r).toEqual({ fichaId: p1, version: 1, puntos: 88, puestos: 6 });
    const v = valoracion(p1!);
    expect(v).toMatchObject({ version: 1, puntos: 88, puestos: 6, valores: de(5, 4, 3, 5, 4, 5) });
    expect(v.desglose.map((d) => [d.criterio, d.peso, d.valor, d.puntos])).toEqual([
      ['impacto', 30, 5, 30], ['urgencia', 20, 4, 16], ['economico', 15, 3, 9], ['riesgo', 15, 5, 15], ['libera', 10, 4, 8], ['directivo', 10, 5, 10]]);
    expect(v.desglose.reduce((s, d) => s + (d.puntos ?? 0), 0)).toBe(88);
    // Calificar no toca la ficha: misma versión, mismo día planeado.
    expect((b.datos.consultas.ficha({ fichaId: p1! }) as DetalleFicha).ficha).toMatchObject({ version: 2, planFecha: '2027-03-08' });
    // Cambiar un valor: versión 2, puntos nuevos y el historial dice de cuánto a cuánto.
    expect(valorar(p1!, 1, 5, 4, 3, 5, 4, 0)).toMatchObject({ version: 2, puntos: 78 });
    // Quitar un valor: queda «sin calificar», no en cero.
    expect(valorar(p1!, 2, 5, 4, 3, 5, 4, null)).toMatchObject({ version: 3, puntos: null, puestos: 5 });
    expect(eventos().map((e) => [e.antes?.puntos ?? null, e.despues.puntos, e.despues.puestos])).toEqual([[null, 88, 6], [88, 78, 6], [78, null, 5]]);
    expect(eventos().every((e) => e.fichaId === p1)).toBe(true);
    // Todo en cero es una calificación (0 puntos), distinta de «sin calificar».
    expect(valorar(p1!, 3, 0, 0, 0, 0, 0, 0)).toMatchObject({ puntos: 0, puestos: 6 });
  });

  it('T137 caso 9B con operaciones: por puntaje van 100, 88, 60, 60 y después los sin calificar por fecha; la lista de siempre no cambia', () => {
    encender();
    const [p1, p2, p3, p4, p5, p6] = seis() as [string, string, string, string, string, string];
    // Encendido y nadie calificado (caso 9C): todos «sin calificar» y el orden por puntaje es el orden por fecha.
    let l = abiertas();
    expect(numeros(l, l.puntaje!.orden)).toEqual(['P-001', 'P-005', 'P-002', 'P-004', 'P-006', 'P-003']);
    expect(Object.values(l.puntaje!.deFicha).every((x) => x.puntos === null && x.puestos === 0)).toBe(true);

    valorar(p1, 0, 5, 4, 3, 5, 4, 5); valorar(p2, 0, 3, 3, 3, 3, 3, 3); valorar(p3, 0, 5, 5, 5, 5, 5, 5);
    valorar(p5, 0, 5, 5, 5, 5, 5, null); valorar(p6, 0, 3, 3, 3, 3, 3, 3);
    l = abiertas();
    expect(numeros(l, l.fichas.map((f) => f.id))).toEqual(['P-001', 'P-005', 'P-002', 'P-004', 'P-006', 'P-003']);   // por fecha, como siempre
    expect(numeros(l, l.puntaje!.orden)).toEqual(['P-003', 'P-001', 'P-002', 'P-006', 'P-005', 'P-004']);
    expect([p1, p2, p3, p4, p5, p6].map((id) => l.puntaje!.deFicha[id])).toEqual([
      { puntos: 88, puestos: 6 }, { puntos: 60, puestos: 6 }, { puntos: 100, puestos: 6 }, { puntos: null, puestos: 0 }, { puntos: null, puestos: 5 }, { puntos: 60, puestos: 6 }]);
    expect([...l.puntaje!.orden].sort()).toEqual(l.fichas.map((f) => f.id).sort());                               // las mismas fichas, ni una más ni una menos

    // Al elegir los resultados del día: dentro de cada grupo, primero lo de más puntos.
    const c = (b.datos.consultas.resultados(undefined as never) as ResultadosDelDia).candidatas;
    expect(c.filter((x) => x.grupo === 'del_dia').map((x) => [x.numero, x.puntos])).toEqual([[1, 88], [5, null]]);
    expect(c.filter((x) => x.grupo === 'otra').map((x) => [x.numero, x.puntos])).toEqual([[3, 100], [2, 60], [6, 60], [4, null]]);

    // Apagarlo no borra nada: deja de mostrarse y, al encenderlo otra vez, todo sigue ahí.
    encender(false);
    expect(abiertas().puntaje).toBeNull();
    expect(valoracion(p3)).toMatchObject({ activo: false, puntos: null, version: 0 });
    encender();
    expect(valoracion(p3)).toMatchObject({ activo: true, puntos: 100, version: 1 });
    expect(numeros(abiertas(), abiertas().puntaje!.orden)).toEqual(['P-003', 'P-001', 'P-002', 'P-006', 'P-005', 'P-004']);
  });

  it('T138 lo que no se acepta: valores fuera de 0 a 5, ficha cerrada, versión vieja, sin cambio, doble clic; y la base no deja borrar', () => {
    encender();
    const [p1, p2] = seis() as [string, string];
    for (const malo of [6, -1, 2.5, '3', undefined]) {
      expect(codigoDe(() => ord('valorarFicha', { fichaId: p1, version: 0, valores: { ...de(1, 1, 1, 1, 1, 1), riesgo: malo } }))).toBe('ENTRADA_INVALIDA');
    }
    expect(codigoDe(() => ord('valorarFicha', { fichaId: p1, version: 0, valores: { impacto: 1 } }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => ord('valorarFicha', { fichaId: p1, version: 0, valores: { ...de(1, 1, 1, 1, 1, 1), extra: 5 } }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => valorar(uuid(), 0, 1, 1, 1, 1, 1, 1))).toBe('NO_ENCONTRADA');
    expect(codigoDe(() => valorar(p1, 0))).toBe('VALORACION_SIN_CAMBIO');                      // nada que guardar: todo vacío sobre nada
    expect(codigoDe(() => valorar(p1, 1, 1, 1, 1, 1, 1, 1))).toBe('CONFLICTO_VERSION');
    expect(b.db.prepare('SELECT COUNT(*) FROM valoracion').pluck().get()).toBe(0);

    valorar(p1, 0, 1, 2, 3, 4, 5, 0);
    expect(codigoDe(() => valorar(p1, 0, 5, 5, 5, 5, 5, 5))).toBe('CONFLICTO_VERSION');        // otra ventana con la versión vieja
    expect(codigoDe(() => valorar(p1, 1, 1, 2, 3, 4, 5, 0))).toBe('VALORACION_SIN_CAMBIO');
    expect(valoracion(p1)).toMatchObject({ version: 1, puntos: 6 + 8 + 9 + 12 + 10 + 0 });
    // Doble clic: la misma orden dos veces guarda una sola vez.
    const op = uuid();
    const una = b.datos.ordenar('valorarFicha' as never, op, { fichaId: p2, version: 0, valores: de(2, 2, 2, 2, 2, 2) } as never) as ResultadoValoracion;
    const otra = b.datos.ordenar('valorarFicha' as never, op, { fichaId: p2, version: 0, valores: de(2, 2, 2, 2, 2, 2) } as never) as ResultadoValoracion;
    expect(otra).toEqual(una);
    expect(eventos().filter((e) => e.fichaId === p2)).toHaveLength(1);

    // Una ficha cerrada ya no se califica; lo calificado se conserva.
    ord('completar', { fichaId: p1, version: 2 });
    expect(codigoDe(() => valorar(p1, 1, 5, 5, 5, 5, 5, 5))).toBe('FICHA_CERRADA');
    expect(valoracion(p1)).toMatchObject({ abierta: false, puntos: 45, version: 1 });
    expect(abiertas().puntaje!.orden).not.toContain(p1);

    // La base misma: no se borra, la versión solo sube de uno en uno y no admite un 6.
    expect(() => b.db.prepare('DELETE FROM valoracion WHERE ficha_id = ?').run(p2)).toThrow(/VALORACION_NO_SE_BORRA/);
    expect(() => b.db.prepare('UPDATE valoracion SET impacto = 4 WHERE ficha_id = ?').run(p2)).toThrow(/VERSION_INVALIDA/);
    expect(() => b.db.prepare('UPDATE valoracion SET impacto = 6, version = version + 1 WHERE ficha_id = ?').run(p2)).toThrow(/CHECK/);
    expect(codigoDe(() => b.datos.consultas.valoracion({ fichaId: uuid() } as never))).toBe('NO_ENCONTRADA');
  });
});
