import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ObjetivoDetalle, ProyeccionDeObjetivo, Proyecciones, ResultadoHitos, ResultadoObjetivo } from '../../src/compartido/tipos';
import { codigoDe, crearBaseDePrueba, uuid, type BaseDePrueba } from './ayuda';

// H06.1 · Proyección lineal y por curva planeada, con los números reales de la base. Casos de docs/CASOS-F06.md. Datos ficticios.
let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); b.reloj.poner('2027-01-11T09:00'); });
afterEach(() => { b.cerrar(); });

const PESO = 100;
const ord = <T,>(nombre: string, entrada: unknown): T => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const proyecciones = (): ProyeccionDeObjetivo[] => (b.datos.consultas.proyecciones(undefined) as Proyecciones).objetivos;
const laDe = (id: string): ProyeccionDeObjetivo => proyecciones().find((o) => o.objetivoId === id)!;
const visitas = (): string => ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Visitas a proveedores', indicador: 'Visitas hechas', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 120, corte: '2027-12-31' }).objetivoId;
const CURVA_2A = [500, 500, 500, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 500];

describe('H06.1 proyección de los objetivos', () => {
  it('T160 objetivo con lecturas (3B): creado en enero, 32 al 30 de abril, meta 120: ritmo 8, 96 proyectados, faltan 88 y 11 por mes', () => {
    const id = visitas();
    // Sin lecturas: «sin datos», no ceros.
    expect(laDe(id)).toMatchObject({ sinDatos: 'sin_lecturas', lineal: null, porCurva: null, alcanza: null, proyectadoComoValor: null, totales: 12, transcurridos: 0, desdeMes: '2027-01' });
    b.reloj.poner('2027-05-03T09:00');
    ord('registrarLectura', { objetivoId: id, fecha: '2027-04-30', valor: 32 });
    const p = laDe(id);
    expect(p).toMatchObject({ unidad: 'cantidad', sinDatos: null, partida: 0, sentido: 1, meta: 120, logrado: 32, transcurridos: 4, totales: 12, curva: null, credito: null, admiteCurva: true, alcanza: false, proyectadoComoValor: 96 });
    expect(p.meses).toHaveLength(12);
    expect(p.meses[0]).toBe('2027-01');
    expect(p.meses[11]).toBe('2027-12');
    expect(p.lineal).toEqual({ transcurridos: 4, totales: 12, restantes: 8, ritmo: 8, proyectado: 96, faltan: 88, necesario: 11, terminado: false, topado: false, alcanza: false });
    // Una lectura posterior mueve la cuenta: 90 al 30 de junio → 15 por mes, 180, faltan 30, 5 por mes (1B).
    b.reloj.poner('2027-07-01T09:00');
    ord('registrarLectura', { objetivoId: id, fecha: '2027-06-30', valor: 90 });
    expect(laDe(id).lineal).toMatchObject({ transcurridos: 6, ritmo: 15, proyectado: 180, faltan: 30, necesario: 5, alcanza: true });
    // Pasado el corte ya no se proyecta: resultado final.
    b.reloj.poner('2028-01-04T09:00');
    ord('registrarLectura', { objetivoId: id, fecha: '2027-12-31', valor: 110 });
    expect(laDe(id).lineal).toMatchObject({ transcurridos: 12, restantes: 0, proyectado: 110, faltan: 10, necesario: null, terminado: true, alcanza: false });
  });

  it('T161 una meta que es bajar (1F) y una que parte de 20: se cuenta lo avanzado desde la partida', () => {
    const espera = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Días de espera', indicador: 'Días para recibir respuesta', unidad: 'cantidad', fuente: 'manual', base: 20, meta: 8, corte: '2027-12-31' }).objetivoId;
    const sube = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Proveedores con crédito', indicador: 'Proveedores', unidad: 'cantidad', fuente: 'manual', base: 20, meta: 140, corte: '2027-12-31' }).objetivoId;
    b.reloj.poner('2027-04-01T09:00');
    ord('registrarLectura', { objetivoId: espera, fecha: '2027-03-31', valor: 17 });
    ord('registrarLectura', { objetivoId: sube, fecha: '2027-03-31', valor: 50 });
    expect(laDe(espera)).toMatchObject({ partida: 20, sentido: -1, meta: 12, logrado: 3, proyectadoComoValor: 8, alcanza: true });
    expect(laDe(espera).lineal).toMatchObject({ ritmo: 1, proyectado: 12, faltan: 9, necesario: 1 });
    expect(laDe(sube)).toMatchObject({ partida: 20, sentido: 1, meta: 120, logrado: 30, proyectadoComoValor: 140, alcanza: true });
    expect(laDe(sube).lineal).toMatchObject({ ritmo: 10, proyectado: 120, faltan: 90, necesario: 10 });
  });

  it('T162 crédito (3A): se proyectan los pesos a crédito; «alcanza» compara el porcentaje de cierre con el objetivo', () => {
    const id = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Crédito 2027', indicador: 'Compras a crédito', unidad: 'porcentaje', fuente: 'credito', corte: '2027-12-31' }).objetivoId;
    // Sin mediciones: sin datos.
    expect(laDe(id)).toMatchObject({ unidad: 'dinero', sinDatos: 'sin_mediciones', lineal: null, alcanza: null, totales: 12, transcurridos: 0 });
    b.reloj.poner('2027-05-03T09:00');
    for (const mes of ['2027-01', '2027-02', '2027-03', '2027-04']) ord('registrarMedicion', { mes, totalCentavos: 100_000 * PESO, creditoCentavos: 60_000 * PESO, fuente: 'Reporte mensual (ficticio)' });
    // Sin estimado de compras: hay ritmo y proyectado, pero no «faltan» ni «necesario».
    let p = laDe(id);
    expect(p).toMatchObject({ sinDatos: null, meta: null, logrado: 240_000 * PESO, transcurridos: 4 });
    expect(p.credito).toMatchObject({ anio: 2027, objetivoPb: 7000, cierrePb: 6000, estimadoCentavos: null, nota: 'sin_estimado', mesesSinMedir: [] });
    expect(p.lineal).toMatchObject({ ritmo: 60_000 * PESO, proyectado: 720_000 * PESO, faltan: null, necesario: null });
    expect(p.alcanza).toBe(false);
    // Con el estimado: meta $840,000; faltan $600,000; $75,000 por mes.
    ord('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 1_200_000 * PESO });
    p = laDe(id);
    expect(p.meta).toBe(840_000 * PESO);
    expect(p.lineal).toEqual({ transcurridos: 4, totales: 12, restantes: 8, ritmo: 60_000 * PESO, proyectado: 720_000 * PESO, faltan: 600_000 * PESO, necesario: 75_000 * PESO, terminado: false, topado: false, alcanza: false });
    expect(p.credito).toMatchObject({ cierrePb: 6000, nota: null, totalCentavos: 400_000 * PESO });
    // Comprar más de lo estimado no acerca la meta: con el estimado rebasado no hay meta en pesos y se sigue juzgando por el porcentaje.
    ord('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 300_000 * PESO });
    p = laDe(id);
    expect(p.credito!.nota).toBe('estimado_rebasado');
    expect(p).toMatchObject({ meta: null, alcanza: false });
    // Un mes sin medir antes del último medido se avisa.
    ord('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 1_200_000 * PESO });
    b.reloj.poner('2027-07-02T09:00');
    ord('registrarMedicion', { mes: '2027-06', totalCentavos: 100_000 * PESO, creditoCentavos: 90_000 * PESO, fuente: 'Reporte mensual (ficticio)' });
    p = laDe(id);
    expect(p.transcurridos).toBe(6);
    expect(p.credito!.mesesSinMedir).toEqual(['2027-05']);
    expect(p.lineal).toMatchObject({ ritmo: 55_000 * PESO, proyectado: 660_000 * PESO });
    // Con el 66 % acumulado todavía no alcanza el 70 %; al llegar, sí.
    expect(p.credito!.cierrePb).toBe(6600);
    expect(p.alcanza).toBe(false);
    ord('registrarMedicion', { mes: '2027-05', totalCentavos: 100_000 * PESO, creditoCentavos: 100_000 * PESO, fuente: 'Reporte mensual (ficticio)' });
    p = laDe(id);
    expect(p.credito).toMatchObject({ cierrePb: 7166, mesesSinMedir: [] });
    expect(p.alcanza).toBe(true);
  });

  it('T163 objetivo por hitos (2B): la curva sale de sus hitos; va en el plan aunque la línea recta diga 60 %', () => {
    const id = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Crédito con cinco proveedores', indicador: 'Avance por hitos', unidad: 'porcentaje', fuente: 'hitos', corte: '2027-12-31' }).objetivoId;
    expect(laDe(id)).toMatchObject({ sinDatos: 'sin_hitos', lineal: null, curva: null, admiteCurva: false });
    const h = ord<ResultadoHitos>('guardarHitos', { objetivoId: id, version: 1, hitos: [
      { nombre: 'Diagnóstico', fecha: '2027-02-28', pesoPb: 2000 }, { nombre: 'Negociación', fecha: '2027-06-30', pesoPb: 3000 },
      { nombre: 'Firma', fecha: '2027-09-30', pesoPb: 3000 }, { nombre: 'Arranque', fecha: '2027-12-15', pesoPb: 2000 }] });
    b.reloj.poner('2027-02-26T09:00');
    const detalle = b.datos.consultas.objetivo({ objetivoId: id }) as ObjetivoDetalle;
    ord('aceptarHito', { hitoId: detalle.hitos[0]!.id, version: h.version });
    b.reloj.poner('2027-05-03T09:00');
    const p = laDe(id);
    expect(p).toMatchObject({ unidad: 'porcentaje', sinDatos: null, meta: 10000, logrado: 2000, transcurridos: 4, totales: 12, admiteCurva: false });
    expect(p.curva).toEqual({ origen: 'hitos', pesos: [0, 2000, 0, 0, 0, 3000, 0, 0, 3000, 0, 0, 2000] });
    expect(p.porCurva).toMatchObject({ planeadoPb: 2000, planeado: 2000, desvio: 0, proyectado: 10000, alcanza: true });
    expect(p.lineal).toMatchObject({ ritmo: 500, proyectado: 6000, alcanza: false });
    // El mes que corre no cuenta: el 31 de mayo siguen siendo 4 meses; el 1 de junio, 5.
    b.reloj.poner('2027-05-31T18:00');
    expect(laDe(id).transcurridos).toBe(4);
    b.reloj.poner('2027-06-01T08:00');
    expect(laDe(id).transcurridos).toBe(5);
    // A un objetivo por hitos no se le escribe curva.
    expect(codigoDe(() => ord('fijarCurva', { objetivoId: id, version: laDe(id).version, pesos: CURVA_2A }))).toBe('CURVA_SALE_DE_LOS_HITOS');
  });

  it('T164 escribir la curva (2A): planeado 30, desvío +2 y 128 por curva; no cambia lecturas ni meta y queda en el historial', () => {
    const id = visitas();
    b.reloj.poner('2027-05-03T09:00');
    ord('registrarLectura', { objetivoId: id, fecha: '2027-04-30', valor: 32 });
    const antes = b.datos.consultas.objetivo({ objetivoId: id }) as ObjetivoDetalle;
    // Lo que no se guarda.
    expect(codigoDe(() => ord('fijarCurva', { objetivoId: id, version: 1, pesos: [5000, 4000] }))).toBe('CURVA_NO_CORRESPONDE');
    expect(codigoDe(() => ord('fijarCurva', { objetivoId: id, version: 1, pesos: CURVA_2A.map((x, i) => (i === 0 ? x + 100 : x)) }))).toBe('CURVA_NO_SUMA');
    expect(codigoDe(() => ord('fijarCurva', { objetivoId: id, version: 9, pesos: CURVA_2A }))).toBe('CONFLICTO_VERSION');
    expect(codigoDe(() => ord('fijarCurva', { objetivoId: id, version: 1, pesos: [10_001, ...CURVA_2A.slice(1)] }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => ord('fijarCurva', { objetivoId: uuid(), version: 1, pesos: CURVA_2A }))).toBe('OBJETIVO_NO_ENCONTRADO');
    expect(laDe(id).curva).toBeNull();
    // Se guarda.
    const r = ord<ResultadoObjetivo>('fijarCurva', { objetivoId: id, version: 1, pesos: CURVA_2A });
    expect(r).toEqual({ objetivoId: id, version: 2, cambio: true });
    let p = laDe(id);
    expect(p.curva).toEqual({ origen: 'escrita', pesos: CURVA_2A });
    expect(p.porCurva).toMatchObject({ planeadoPb: 2500, planeado: 30, desvio: 2, proyectado: 128, alcanza: true });
    expect(p.porCurva!.necesarioPorMes).toEqual([11.73, 11.73, 11.73, 11.73, 11.73, 11.73, 11.73, 5.87]);
    expect(p.lineal).toMatchObject({ proyectado: 96, alcanza: false });       // la línea recta no cambia
    // Lo mismo otra vez no escribe nada.
    expect(ord<ResultadoObjetivo>('fijarCurva', { objetivoId: id, version: 2, pesos: CURVA_2A })).toEqual({ objetivoId: id, version: 2, cambio: false });
    // Los datos reales del objetivo siguen iguales: lecturas, meta, partida y avance.
    const despues = b.datos.consultas.objetivo({ objetivoId: id }) as ObjetivoDetalle;
    expect(despues.lecturas).toEqual(antes.lecturas);
    expect({ ...despues.objetivo, version: 0 }).toEqual({ ...antes.objetivo, version: 0 });
    expect(despues.historial[0]).toMatchObject({ tipo: 'objetivo', despues: { accion: 'curva_fijada', nombre: 'Visitas a proveedores', curva: CURVA_2A, desde_mes: '2027-01' } });
    // Si el objetivo cambia de meses, la curva deja de corresponder y se avisa; no se inventa otra.
    const e = ord<ResultadoObjetivo>('editarObjetivo', { objetivoId: id, version: 2, corte: '2028-03-31' });
    p = laDe(id);
    expect(p).toMatchObject({ totales: 15, curva: null, curvaCaduca: true, porCurva: null });
    expect(p.lineal).toMatchObject({ ritmo: 8, proyectado: 120, alcanza: true });
    ord('editarObjetivo', { objetivoId: id, version: e.version, corte: '2027-12-31' });
    expect(laDe(id)).toMatchObject({ curvaCaduca: false, curva: { origen: 'escrita' } });
    // Quitarla: el plan vuelve a ser parejo. Queda en el historial lo que había.
    const q = ord<ResultadoObjetivo>('fijarCurva', { objetivoId: id, version: e.version + 1, pesos: null });
    expect(q.cambio).toBe(true);
    expect(laDe(id)).toMatchObject({ curva: null, curvaCaduca: false, porCurva: null });
    expect((b.datos.consultas.objetivo({ objetivoId: id }) as ObjetivoDetalle).historial[0]).toMatchObject({ antes: { curva: CURVA_2A }, despues: { accion: 'curva_quitada' } });
    // Archivado no se cambia, y deja de salir en las proyecciones.
    const a = ord<ResultadoObjetivo>('archivarObjetivo', { objetivoId: id, version: q.version, archivar: true });
    expect(codigoDe(() => ord('fijarCurva', { objetivoId: id, version: a.version, pesos: CURVA_2A }))).toBe('OBJETIVO_ARCHIVADO');
    expect(proyecciones().map((o) => o.objetivoId)).not.toContain(id);
  });

  it('T168 un objetivo de más de diez años, o cuyo corte ya pasó al crearlo, se proyecta pero no ofrece curva', () => {
    const largo = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Meta de muy largo plazo', indicador: 'Cosas', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 500, corte: '2150-01-01' }).objetivoId;
    const pasado = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Meta con corte pasado', indicador: 'Cosas', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 50, corte: '1999-12-31' }).objetivoId;
    ord('registrarLectura', { objetivoId: largo, fecha: '2027-01-11', valor: 5 });
    ord('registrarLectura', { objetivoId: pasado, fecha: '2027-01-11', valor: 20 });
    expect(laDe(largo)).toMatchObject({ totales: 1477, transcurridos: 1, admiteCurva: false });
    expect(laDe(largo).lineal).toMatchObject({ ritmo: 5, proyectado: 7385, alcanza: true });
    expect(codigoDe(() => ord('fijarCurva', { objetivoId: largo, version: 1, pesos: [5000, 5000] }))).toBe('CURVA_NO_CORRESPONDE');
    // Sin meses: ya no se proyecta; es el resultado final. Y no se divide entre cero.
    expect(laDe(pasado)).toMatchObject({ totales: 0, transcurridos: 0, meses: [], admiteCurva: false, alcanza: false });
    expect(laDe(pasado).lineal).toEqual({ transcurridos: 0, totales: 0, restantes: 0, ritmo: null, proyectado: 20, faltan: 30, necesario: null, terminado: true, topado: false, alcanza: false });
    expect(codigoDe(() => ord('fijarCurva', { objetivoId: pasado, version: 1, pesos: [10_000] }))).toBe('CURVA_NO_CORRESPONDE');
  });

  it('T165 la curva del crédito: doce meses del año, y la proyección por curva en pesos', () => {
    const id = ord<ResultadoObjetivo>('crearObjetivo', { nombre: 'Crédito 2027', indicador: 'Compras a crédito', unidad: 'porcentaje', fuente: 'credito', corte: '2027-12-31' }).objetivoId;
    ord('fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 1_200_000 * PESO });
    b.reloj.poner('2027-05-03T09:00');
    for (const mes of ['2027-01', '2027-02', '2027-03', '2027-04']) ord('registrarMedicion', { mes, totalCentavos: 100_000 * PESO, creditoCentavos: 60_000 * PESO, fuente: 'Reporte mensual (ficticio)' });
    expect(codigoDe(() => ord('fijarCurva', { objetivoId: id, version: laDe(id).version, pesos: [5000, 5000] }))).toBe('CURVA_NO_CORRESPONDE');
    ord('fijarCurva', { objetivoId: id, version: laDe(id).version, pesos: CURVA_2A });
    // Planeado a abril: 25 % de $840,000 = $210,000; lleva $240,000: $30,000 arriba; por curva llegaría a $960,000.
    expect(laDe(id).porCurva).toMatchObject({ planeadoPb: 2500, planeado: 210_000 * PESO, desvio: 30_000 * PESO, proyectado: 960_000 * PESO });
    // La medición original no cambió.
    expect(b.db.prepare('SELECT COUNT(*) FROM medicion_credito').pluck().get()).toBe(4);
  });
});
