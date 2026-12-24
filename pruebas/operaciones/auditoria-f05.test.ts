import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatosDeIndicadores, DatosDeTiempo, DetalleFicha, ResultadoCapturar, ResultadoTiempo, TiempoDeFicha } from '../../src/compartido/tipos';
import { conUnDecimal } from '../../src/dominio/credito';
import { localAUTC } from '../../src/dominio/fechas';
import { codigoDe, crearBaseDePrueba, uuid, ZONA, type BaseDePrueba } from './ayuda';

// Auditoría de F05: lo que encontró el revisor independiente, cada cosa con su prueba (docs/AUDITORIA-F05.md). Datos ficticios (18.3).
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const tiempo = (dia?: string) => b.datos.consultas.tiempo((dia ? { dia } : undefined) as never) as DatosDeTiempo;
const deFicha = (fichaId: string) => b.datos.consultas.tiempoDeFicha({ fichaId } as never) as TiempoDeFicha;
const indicadores = (entrada?: { tipo?: 'semana' | 'mes'; periodo?: string | null }) => b.datos.consultas.indicadores(entrada as never) as DatosDeIndicadores;
const version = (fichaId: string) => (b.datos.consultas.ficha({ fichaId }) as DetalleFicha).ficha.version;
const en = (local: string) => localAUTC(local, ZONA);
function ficha(texto: string, planFecha: string): string {
  const f = ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' }).fichaId;
  ord('moverEstado', { fichaId: f, version: 1, destino: 'lista', datos: { siguienteAccion: `Avanzar: ${texto}`, planFecha } });
  return f;
}
const anotar = (dia: string, desde: string, hasta: string, categoria: string, fichaId?: string) =>
  ord<ResultadoTiempo>('anotarTiempo', { dia, desde, hasta, categoria, ...(fichaId ? { fichaId } : {}) });
const iniciar = (categoria: string, fichaId?: string) => ord<ResultadoTiempo>('iniciarTiempo', { categoria, ...(fichaId ? { fichaId } : {}) });
const detener = (r: { registroId: string; version: number }) => ord<ResultadoTiempo>('detenerTiempo', { registroId: r.registroId, version: r.version });
const tramo = (id: string) => b.db.prepare('SELECT inicio, fin, fecha, version, categoria FROM registro_tiempo WHERE id = ?').get(id) as { inicio: string; fin: string | null; fecha: string; version: number; categoria: string };
const eventosDeTiempo = (fichaId: string) => (b.db.prepare("SELECT despues FROM evento WHERE tipo = 'tiempo' AND ficha_id = ? ORDER BY id").all(fichaId) as { despues: string }[]).map((e) => JSON.parse(e.despues) as Record<string, unknown>);

describe('auditoría de F05', () => {
  it('T145 «Sin control» con muchos avisos viejos: cuenta lo mismo y no recorre todos los avisos por cada ficha abierta', () => {
    b.reloj.poner('2027-03-15T08:00');
    // Tres fichas de verdad: una con siguiente acción, una con aviso activo (y sin nada más) y una sin nada.
    const conAccion = ficha('Con siguiente acción', '2027-03-16');
    const conAviso = ficha('Solo tiene un aviso', '2027-03-16'), sinNada = ficha('Sin nada', '2027-03-16');
    // A estas dos se les quita la siguiente acción directo en la base: lo que importa aquí es cómo se cuentan.
    b.db.prepare('UPDATE ficha SET siguiente_accion = NULL, version = version + 1 WHERE id IN (?, ?)').run(conAviso, sinNada);
    const aviso = b.db.prepare(`INSERT INTO aviso (id, ficha_id, motivo, clave, programado_en, mostrar_desde, estado) VALUES (?, ?, 'limite_vencido', ?, ?, ?, ?)`);
    aviso.run(uuid(), conAviso, `prueba:${conAviso}`, en('2027-03-18T09:00'), en('2027-03-18T09:00'), 'mostrado');
    // Volumen: 3 000 fichas abiertas más y 60 000 avisos ya atendidos (los avisos nunca se borran). Filas puestas directo: es una prueba.
    const espacio = b.db.prepare('SELECT espacio_id FROM ficha LIMIT 1').pluck().get() as string;
    const nueva = b.db.prepare(`INSERT INTO ficha (id, espacio_id, numero, texto_original, huella_texto, origen, creada_en, actualizada_en, estado, siguiente_accion, plan_fecha)
      VALUES (?, ?, ?, ?, ?, 'manual', ?, ?, 'lista', 'Seguir', '2027-03-20')`);
    b.db.transaction(() => {
      for (let i = 0; i < 3000; i += 1) {
        const id = uuid();
        nueva.run(id, espacio, 1000 + i, `Ficha de volumen ${i}`, `huella-de-volumen-${i}`, en('2027-03-01T08:00'), en('2027-03-01T08:00'));
        for (let k = 0; k < 20; k += 1) aviso.run(uuid(), id, `volumen:${i}:${k}`, en('2027-03-02T09:00'), en('2027-03-02T09:00'), 'atendido');
      }
    })();
    const antes = performance.now();
    const sinControl = indicadores().indicadores.find((i) => i.clave === 'sin_control')!;
    const tardo = performance.now() - antes;
    expect([sinControl.numerador, sinControl.denominador]).toEqual([1, 3003]);
    expect(sinControl.grupos.find((g) => g.clave === 'sin_control')!.renglones.map((f) => f.fichaId)).toEqual([sinNada]);
    expect(conAccion).not.toBe(sinNada);
    // Antes de la corrección esta consulta tardaba unos 19 segundos con este volumen. Ahora, décimas.
    expect(tardo).toBeLessThan(4000);
  });

  it('T146 un traslape que cruza la medianoche se cuenta una sola vez en la semana y se marca en los dos días', () => {
    b.reloj.poner('2027-03-15T08:00');
    const p = ficha('Inventario de fin de mes', '2027-03-15');
    b.reloj.poner('2027-03-15T23:30');
    const r = iniciar('trabajo', p);
    b.reloj.poner('2027-03-16T00:45');
    detener(r);                                                     // lunes 23:30 → martes 00:45: 75 min, cuentan en el lunes
    b.reloj.poner('2027-03-16T09:00');
    expect(anotar('2027-03-16', '00:30', '01:00', 'trabajo', p).traslapeMin).toBe(15);

    const lunes = tiempo('2027-03-15'), martes = tiempo('2027-03-16');
    expect([lunes.realMin, lunes.brutoMin, lunes.traslapeMin]).toEqual([75, 75, 0]);
    expect([martes.realMin, martes.brutoMin, martes.traslapeMin]).toEqual([15, 30, 15]);     // los 15 min encimados ya se contaron el lunes
    expect(lunes.tramos.map((x) => x.seEncima)).toEqual([true]);
    expect(martes.tramos.map((x) => x.seEncima)).toEqual([true]);
    expect([lunes.encimaConElAnterior, lunes.encimaConElSiguiente]).toEqual([false, true]);
    expect([martes.encimaConElAnterior, martes.encimaConElSiguiente]).toEqual([true, false]);
    // La semana suma lo cubierto de verdad: 23:30 a 01:00 = 90 min, lo mismo que dice la ficha.
    const semana = martes.semana.filter((d) => d.realMin !== null);
    expect(semana.map((d) => [d.dia, d.realMin])).toEqual([['2027-03-15', 75], ['2027-03-16', 15]]);
    expect(deFicha(p).realMin).toBe(90);
    // Sin vecinos encimados, nada cambia: un tramo del miércoles no trae avisos de otro día.
    b.reloj.poner('2027-03-17T12:00');
    anotar('2027-03-17', '09:00', '10:00', 'reunion');
    const miercoles = tiempo('2027-03-17');
    expect([miercoles.realMin, miercoles.traslapeMin, miercoles.encimaConElAnterior, miercoles.encimaConElSiguiente]).toEqual([60, 0, false, false]);
  });

  it('T147 «6 de 11» se enseña 54.5 %, como la cuenta a mano (no 54.6 % por redondear dos veces)', () => {
    b.reloj.poner('2027-03-01T08:00');
    const fichas = Array.from({ length: 11 }, (_, i) => ficha(`Entrega ${i + 1}`, '2027-03-01'));
    for (const f of fichas) ord('fijarLimite', { fichaId: f, version: version(f), limite: { tipo: 'dia', dia: '2027-03-02' } });
    b.reloj.poner('2027-03-02T10:00');
    for (const f of fichas.slice(0, 6)) ord('completar', { fichaId: f, version: version(f), resultado: 'Listo' });
    b.reloj.poner('2027-03-08T09:00');
    const puntualidad = indicadores({ tipo: 'semana', periodo: '2027-03-01' }).indicadores.find((i) => i.clave === 'puntualidad')!;
    expect([puntualidad.numerador, puntualidad.denominador, puntualidad.pb]).toEqual([6, 11, 5454]);
    expect(conUnDecimal(puntualidad.pb!)).toBe('54.5');             // 6 ÷ 11 = 54.5454… %
    // Y las de siempre no cambian en pantalla.
    expect([3333, 6666, 5000, 10000, 0].map(conUnDecimal)).toEqual(['33.3', '66.7', '50.0', '100.0', '0.0']);
  });

  it('T148 dos relojes iniciados en el mismo minuto no se enciman: el segundo empieza donde termina el primero', () => {
    b.reloj.poner('2027-03-15T09:00:05');
    const p1 = ficha('Pendiente equivocado', '2027-03-15'), p2 = ficha('Pendiente correcto', '2027-03-15');
    const uno = iniciar('trabajo', p1);
    b.reloj.poner('2027-03-15T09:00:40');
    const dos = iniciar('trabajo', p2);                             // 35 segundos después, en otra ficha
    expect(dos.detenidoId).toBe(uno.registroId);
    expect([tramo(uno.registroId).inicio, tramo(uno.registroId).fin]).toEqual([en('2027-03-15T09:00'), en('2027-03-15T09:01')]);
    expect([tramo(dos.registroId).inicio, tramo(dos.registroId).fin]).toEqual([en('2027-03-15T09:01'), null]);
    expect(dos.traslapeMin).toBe(0);
    b.reloj.poner('2027-03-15T09:30');
    const d = tiempo('2027-03-15');
    expect([d.brutoMin, d.realMin, d.traslapeMin]).toEqual([30, 30, 0]);
    expect(d.tramos.some((x) => x.seEncima)).toBe(false);
    // Iniciar, detener e iniciar en el mismo minuto: tampoco.
    detener({ registroId: dos.registroId, version: 1 });
    b.reloj.poner('2027-03-15T10:00:10');
    const tres = iniciar('otro');
    b.reloj.poner('2027-03-15T10:00:20');
    detener({ registroId: tres.registroId, version: 1 });
    b.reloj.poner('2027-03-15T10:00:30');
    const cuatro = iniciar('otro');
    expect(tramo(cuatro.registroId).inicio).toBe(tramo(tres.registroId).fin);
    b.reloj.poner('2027-03-15T10:20');
    expect(tiempo('2027-03-15').traslapeMin).toBe(0);
    // Con minutos de por medio, el reloj nuevo empieza ahora, como siempre.
    b.reloj.poner('2027-03-15T11:00:30');
    const cinco = iniciar('reunion');
    expect(tramo(cinco.registroId).inicio).toBe(en('2027-03-15T11:00'));
  });

  it('T149 a un tramo que cruza la medianoche se le cambia la categoría sin recortarlo', () => {
    b.reloj.poner('2027-03-15T23:30');
    const r = iniciar('trabajo');
    b.reloj.poner('2027-03-16T00:45');
    detener(r);
    b.reloj.poner('2027-03-16T09:00');
    const visto = tiempo('2027-03-15').tramos[0]!;
    expect([visto.desde, visto.hasta, visto.minutos, visto.cruzaDia]).toEqual(['23:30', '00:45', 75, true]);
    // La forma llega con las horas tal cual (23:30 a 00:45): solo se cambia la categoría.
    const c = ord<ResultadoTiempo>('corregirTiempo', { registroId: visto.id, version: visto.version, dia: '2027-03-15', desde: visto.desde, hasta: visto.hasta, categoria: 'reunion' });
    expect(c.minutos).toBe(75);
    expect(tramo(visto.id)).toMatchObject({ inicio: en('2027-03-15T23:30'), fin: en('2027-03-16T00:45'), fecha: '2027-03-15', categoria: 'reunion' });
    // Un tramo que NO cruzaba sigue sin aceptar horas al revés: ahí es un error de dedo.
    const normal = anotar('2027-03-16', '08:00', '08:30', 'trabajo');
    expect(codigoDe(() => ord('corregirTiempo', { registroId: normal.registroId, version: 1, dia: '2027-03-16', desde: '08:30', hasta: '08:00', categoria: 'trabajo' }))).toBe('HORA_FIN_INVALIDA');
  });

  it('T150 el reloj olvidado no hace días de 50 horas, y al completar o cancelar un pendiente se detiene su reloj', () => {
    b.reloj.poner('2027-03-15T08:00');
    const p1 = ficha('Se completa con el reloj corriendo', '2027-03-15'), p2 = ficha('Se cancela con el reloj corriendo', '2027-03-15'), p3 = ficha('Con reloj olvidado', '2027-03-15');
    b.reloj.poner('2027-03-15T09:00');
    const r1 = iniciar('trabajo', p1);
    b.reloj.poner('2027-03-15T09:30');
    ord('completar', { fichaId: p1, version: version(p1), resultado: 'Listo' });
    expect(tramo(r1.registroId)).toMatchObject({ fin: en('2027-03-15T09:30'), version: 2 });
    expect(eventosDeTiempo(p1).at(-1)).toMatchObject({ accion: 'detenido', por: 'ficha_cerrada', minutos: 30 });
    b.reloj.poner('2027-03-15T10:30');
    expect(deFicha(p1).realMin).toBe(30);                           // ya no sigue sumando
    expect(b.datos.consultas.relojEnCurso(undefined as never)).toMatchObject({ enCurso: null });

    const r2 = iniciar('imprevisto', p2);
    b.reloj.poner('2027-03-15T10:50');
    ord('cancelar', { fichaId: p2, version: version(p2), motivo: 'Ya no hace falta' });
    expect(tramo(r2.registroId).fin).toBe(en('2027-03-15T10:50'));
    expect(eventosDeTiempo(p2).at(-1)).toMatchObject({ accion: 'detenido', por: 'ficha_cerrada', minutos: 20 });
    // Completar otro pendiente no toca un reloj que no es suyo.
    const r3 = iniciar('trabajo', p3);
    const otro = ficha('Otro pendiente', '2027-03-15');
    ord('completar', { fichaId: otro, version: version(otro), resultado: 'Listo' });
    expect(tramo(r3.registroId).fin).toBeNull();

    // El reloj de p3 se queda olvidado dos días. Cuenta hasta su tope (16 h) y sigue avisando; ni el día ni la ficha pasan de ahí.
    b.reloj.poner('2027-03-17T10:50');
    const lunes = tiempo('2027-03-15');
    expect(lunes.enCurso).toMatchObject({ id: r3.registroId, olvidado: true, minutos: 960 });
    expect(lunes.realMin).toBe(30 + 20 + 960);
    expect(deFicha(p3).realMin).toBe(960);
    // Al completarlo, el olvidado no se cierra solo: hay que decir a qué hora terminó de verdad.
    ord('completar', { fichaId: p3, version: version(p3), resultado: 'Listo' });
    expect(tramo(r3.registroId).fin).toBeNull();
    expect(tiempo('2027-03-15').enCurso?.olvidado).toBe(true);
  });

  it('T151 se puede anotar un tramo que termina a la medianoche (00:00 o 24:00 en «A»)', () => {
    b.reloj.poner('2027-03-17T09:00');
    const a = anotar('2027-03-15', '22:00', '00:00', 'trabajo');
    expect(a.minutos).toBe(120);
    expect(tramo(a.registroId)).toMatchObject({ inicio: en('2027-03-15T22:00'), fin: en('2027-03-16T00:00'), fecha: '2027-03-15' });
    const c = anotar('2027-03-16', '23:00', '24:00', 'reunion');
    expect(c.minutos).toBe(60);
    expect(tiempo('2027-03-15').realMin).toBe(120);
    expect(tiempo('2027-03-16').realMin).toBe(60);
    // Sigue sin poder pasar de 16 horas ni caer en el futuro.
    expect(codigoDe(() => anotar('2027-03-16', '00:00', '00:00', 'otro'))).toBe('TIEMPO_DEMASIADO_LARGO');
    expect(codigoDe(() => anotar('2027-03-17', '20:00', '00:00', 'otro'))).toBe('TIEMPO_EN_EL_FUTURO');
    expect(codigoDe(() => anotar('2027-03-16', '12:00', '11:00', 'otro'))).toBe('HORA_FIN_INVALIDA');
    // Al corregirlo, la forma llega con «A» 00:00 y se guarda igual.
    const visto = tiempo('2027-03-15').tramos[0]!;
    expect([visto.desde, visto.hasta]).toEqual(['22:00', '00:00']);
    expect(ord<ResultadoTiempo>('corregirTiempo', { registroId: visto.id, version: visto.version, dia: '2027-03-15', desde: '22:30', hasta: '00:00', categoria: 'trabajo' }).minutos).toBe(90);
  });
});
