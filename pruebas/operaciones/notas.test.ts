import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  Bitacora, DetalleFicha, Notas, Proximos, ResultadoCapturar, ResultadoConvertirNota, ResultadoNota,
} from '../../src/compartido/tipos';
import { abrirBase } from '../../src/principal/datos/conexion';
import { codigoDe, crearBaseDePrueba, DIR_SQL, uuid, VERSION_DE_LA_BASE, type BaseDePrueba } from './ayuda';

let b: BaseDePrueba;
beforeEach(() => { b = crearBaseDePrueba(); });                       // lunes 4 de enero de 2027, 08:00 de Monterrey
afterEach(() => { b.cerrar(); });

const ord = <T,>(nombre: string, entrada: unknown) => b.datos.ordenar(nombre as never, uuid(), entrada as never) as T;
const nota = (texto: string, extra: object = {}) => ord<ResultadoNota>('guardarNota', { texto, ...extra });
const notas = (archivadas = false) => b.datos.consultas.notas({ archivadas }) as Notas;
const bitacora = (e: object = {}) => b.datos.consultas.bitacora(e as never) as Bitacora;
const eventos = () => b.db.prepare('SELECT COUNT(*) FROM evento').pluck().get() as number;
const capturar = (texto: string) => ord<ResultadoCapturar>('capturar', { texto, origen: 'manual' });

describe('Notas rápidas', () => {
  it('N01 crear una nota la deja a la vista, amarilla, y en el historial', () => {
    const { notaId, version } = nota('  El contador llega el jueves  ');
    expect(version).toBe(1);
    expect(notas()).toMatchObject({
      activas: 1, archivadas: 0,
      notas: [{ id: notaId, texto: 'El contador llega el jueves', color: 'amarillo', fijada: false, ficha: null, creadaEn: '2027-01-04T14:00:00Z', archivadaEn: null }],
    });
    expect(bitacora({ grupo: 'notas' }).eventos).toMatchObject([{ tipo: 'nota', antes: null, despues: { nota_id: notaId, texto: 'El contador llega el jueves', color: 'amarillo' }, ficha: null }]);
    expect(bitacora({ texto: 'contador' }).total).toBe(1);
    for (const mala of [{ texto: '   ' }, { texto: 'x'.repeat(2001) }, { texto: 'a', color: 'rojo' }, { texto: 'a', extra: 1 }, {}]) {
      expect(codigoDe(() => ord('guardarNota', mala))).toBe('ENTRADA_INVALIDA');
    }
    expect(notas().notas).toHaveLength(1);
  });

  it('N02 editar anota solo lo que cambio, pide la version vigente y guardar sin cambios no deja movimiento', () => {
    const { notaId } = nota('Pedir muestras', { color: 'azul' });
    const r = ord<ResultadoNota>('guardarNota', { notaId, version: 1, texto: 'Pedir muestras de balatas', fijada: true });
    expect(r.version).toBe(2);
    expect(bitacora().eventos[0]).toMatchObject({ antes: { texto: 'Pedir muestras', fijada: false }, despues: { texto: 'Pedir muestras de balatas', fijada: true } });
    expect(Object.keys(bitacora().eventos[0]!.antes as object).sort()).toEqual(['fijada', 'texto']);
    expect(notas().notas[0]).toMatchObject({ color: 'azul', fijada: true, version: 2 });      // lo que no se manda se conserva
    const n = eventos();
    expect(ord<ResultadoNota>('guardarNota', { notaId, version: 2, texto: 'Pedir muestras de balatas' }).version).toBe(2);
    expect(eventos()).toBe(n);
    expect(codigoDe(() => ord('guardarNota', { notaId, version: 1, texto: 'Vieja' }))).toBe('CONFLICTO_VERSION');
    expect(codigoDe(() => ord('guardarNota', { notaId, texto: 'Sin version' }))).toBe('ENTRADA_INVALIDA');
    expect(codigoDe(() => ord('guardarNota', { notaId: uuid(), version: 1, texto: 'No existe' }))).toBe('NOTA_NO_ENCONTRADA');
  });

  it('N03 las fijadas van primero; despues, la tocada mas recientemente', () => {
    const a = nota('Primera').notaId;
    b.reloj.avanzar({ minutes: 1 }); const c = nota('Segunda').notaId;
    b.reloj.avanzar({ minutes: 1 }); const d = nota('Tercera').notaId;
    expect(notas().notas.map((x) => x.id)).toEqual([d, c, a]);
    b.reloj.avanzar({ minutes: 1 }); ord('guardarNota', { notaId: a, version: 1, texto: 'Primera', fijada: true });
    expect(notas().notas.map((x) => x.id)).toEqual([a, d, c]);
    expect((b.datos.consultas.proximos(undefined) as Proximos).notas).toEqual([{ id: a, texto: 'Primera', color: 'amarillo' }]);
  });

  it('N04 archivar no borra: la nota pasa a Archivadas, deja de estar fijada y se puede restaurar', () => {
    const { notaId } = nota('Teléfono de la aduana: 555 010 0199', { fijada: true });
    expect(ord<ResultadoNota>('archivarNota', { notaId, version: 1, archivada: true }).version).toBe(2);
    expect(notas()).toMatchObject({ notas: [], activas: 0, archivadas: 1 });
    expect(notas(true).notas[0]).toMatchObject({ id: notaId, fijada: false, archivadaEn: '2027-01-04T14:00:00Z' });
    expect(b.db.prepare('SELECT COUNT(*) FROM nota').pluck().get()).toBe(1);
    expect(codigoDe(() => ord('guardarNota', { notaId, version: 2, texto: 'Cambiar archivada' }))).toBe('NOTA_ARCHIVADA');
    const n = eventos();
    expect(ord<ResultadoNota>('archivarNota', { notaId, version: 2, archivada: true }).version).toBe(2);   // repetir no hace nada
    expect(eventos()).toBe(n);
    ord('archivarNota', { notaId, version: 2, archivada: false });
    expect(notas()).toMatchObject({ activas: 1, archivadas: 0 });
    expect(bitacora({ grupo: 'notas' }).eventos.map((e) => (e.despues as { archivada?: boolean }).archivada)).toEqual([false, true, undefined]);
  });

  it('N05 una nota puede acompañar a una ficha: sale en su detalle y en su historial', () => {
    const f = capturar('Negociar descuento');
    const { notaId } = nota('Ofrecen 8 % si pagamos a 15 días', { fichaId: f.fichaId, color: 'verde' });
    const d = b.datos.consultas.ficha({ fichaId: f.fichaId }) as DetalleFicha;
    expect(d.notas).toMatchObject([{ id: notaId, texto: 'Ofrecen 8 % si pagamos a 15 días', color: 'verde', ficha: { numero: 1, texto: 'Negociar descuento', cerrada: false } }]);
    expect(d.historial.map((e) => e.tipo)).toEqual(['nota', 'capturada']);
    expect(d.ficha.version).toBe(1);                                    // la ficha no cambia por tener una nota
    // Quitarle la ficha, y ligarla a una que no existe.
    ord('guardarNota', { notaId, version: 1, texto: 'Ofrecen 8 % si pagamos a 15 días', fichaId: null });
    expect((b.datos.consultas.ficha({ fichaId: f.fichaId }) as DetalleFicha).notas).toEqual([]);
    expect(bitacora().eventos[0]).toMatchObject({ antes: { ficha: 1 }, despues: { ficha: null } });
    expect(codigoDe(() => nota('Huérfana', { fichaId: uuid() }))).toBe('NO_ENCONTRADA');
  });

  it('N06 convertir una nota en pendiente crea la ficha en la Bandeja con el mismo texto y archiva la nota', () => {
    const { notaId } = nota('Llamar a Laura por la lista de precios', { fijada: true });
    const r = ord<ResultadoConvertirNota>('convertirNota', { notaId, version: 1, recordar: { dia: '2027-01-05', hora: '09:00' } });
    expect(r).toMatchObject({ notaId, version: 2, numero: 1 });
    const d = b.datos.consultas.ficha({ fichaId: r.fichaId }) as DetalleFicha;
    expect(d.ficha).toMatchObject({ estado: 'bandeja', textoOriginal: 'Llamar a Laura por la lista de precios', origen: 'manual' });
    expect(d.revisiones).toMatchObject([{ venceEn: '2027-01-05T15:00:00Z' }]);
    expect(d.historial.map((e) => e.tipo)).toEqual(['nota', 'revision', 'capturada']);
    expect(notas().notas).toEqual([]);
    expect(notas(true).notas[0]).toMatchObject({ id: notaId, fijada: false, ficha: { id: r.fichaId, numero: 1 } });
    expect(bitacora({ grupo: 'notas' }).eventos[0]).toMatchObject({ despues: { convertida_en: 1, archivada: true }, ficha: { numero: 1 } });
    expect(codigoDe(() => ord('convertirNota', { notaId, version: 2 }))).toBe('NOTA_ARCHIVADA');
    // Una nota que ya acompaña a una ficha no se convierte otra vez; un recordatorio pasado se rechaza sin crear nada.
    const ligada = nota('Ya ligada', { fichaId: r.fichaId }).notaId;
    expect(codigoDe(() => ord('convertirNota', { notaId: ligada, version: 1 }))).toBe('NOTA_YA_LIGADA');
    const otra = nota('Con fecha pasada').notaId;
    expect(codigoDe(() => ord('convertirNota', { notaId: otra, version: 1, recordar: { dia: '2027-01-03', hora: '09:00' } }))).toBe('FECHA_PASADA');
    expect(b.db.prepare('SELECT COUNT(*) FROM ficha').pluck().get()).toBe(1);
    expect(notas().notas.map((x) => x.id)).toContain(otra);
  });

  it('N07 repetir la misma operacion no duplica la nota (idempotencia) y T16: las notas de otro espacio no existen', () => {
    const id = uuid();
    const uno = b.datos.ordenar('guardarNota', id, { texto: 'Una sola vez' }) as ResultadoNota;
    const dos = b.datos.ordenar('guardarNota', id, { texto: 'Una sola vez' }) as ResultadoNota;
    expect(dos).toEqual(uno);
    expect(notas().notas).toHaveLength(1);
    expect(codigoDe(() => b.datos.ordenar('guardarNota', id, { texto: 'Otra cosa' }))).toBe('OPERACION_REUTILIZADA');
    b.db.prepare("INSERT INTO espacio (id, nombre, zona, creado_en) VALUES ('otro', 'Otro', 'America/Monterrey', '2027-01-04T14:00:00Z')").run();
    const ajena = uuid();
    b.db.prepare("INSERT INTO nota (id, espacio_id, texto, creada_en, actualizada_en, fijada) VALUES (?, 'otro', 'Ajena', '2027-01-04T14:00:00Z', '2027-01-04T14:00:00Z', 1)").run(ajena);
    expect(notas().notas.map((x) => x.texto)).toEqual(['Una sola vez']);
    expect((b.datos.consultas.proximos(undefined) as Proximos).notas).toEqual([]);
    expect(codigoDe(() => ord('guardarNota', { notaId: ajena, version: 1, texto: 'Mía' }))).toBe('NOTA_NO_ENCONTRADA');
    expect(codigoDe(() => ord('archivarNota', { notaId: ajena, version: 1, archivada: true }))).toBe('NOTA_NO_ENCONTRADA');
  });

  it('N08 migracion 003 sobre una base con datos de la version anterior: nada cambia, hay copia previa y las notas nacen vacias', () => {
    const vieja = crearBaseDePrueba({ hasta: 2 });
    try {
      const o = <T,>(n: string, e: unknown) => vieja.datos.ordenar(n as never, uuid(), e as never) as T;
      o('capturar', { texto: 'Ficha de antes', origen: 'manual', recordar: { dia: '2027-01-05', hora: '09:00' } });
      o('guardarProveedor', { nombre: 'Llantas Muestra' });
      const volcar = (db: typeof vieja.db, tabla: string) => db.prepare(`SELECT * FROM ${tabla} ORDER BY rowid`).all();
      const antes = ['ficha', 'evento', 'revision', 'proveedor', 'etapa', 'operacion'].map((t) => volcar(vieja.db, t));
      expect(vieja.db.pragma('user_version', { simple: true })).toBe(2);
      vieja.db.close();
      const abierta = abrirBase({ ruta: vieja.ruta, dirSql: DIR_SQL, dirCopias: join(vieja.carpeta, 'copias'), marca: 'antes-de-notas' });
      try {
        expect(abierta.db.pragma('user_version', { simple: true })).toBe(VERSION_DE_LA_BASE);
        expect(existsSync(join(vieja.carpeta, 'copias', 'axiom-antes-de-migrar-v2-antes-de-notas.db'))).toBe(true);
        // Cada tabla conserva sus filas valor por valor; las columnas que agregan las migraciones siguientes llegan vacias.
        expect(['ficha', 'evento', 'revision', 'proveedor', 'etapa', 'operacion'].map((t) => volcar(abierta.db, t))).toMatchObject(antes);
        expect(abierta.db.prepare('SELECT COUNT(*) FROM nota').pluck().get()).toBe(0);
        expect(abierta.db.pragma('foreign_key_check')).toEqual([]);
      } finally { abierta.db.close(); }
    } finally { vieja.cerrar(); }
  });
});

describe('Notas · segunda auditoría', () => {
  const historial = (fichaId: string) => (b.datos.consultas.ficha({ fichaId }) as DetalleFicha).historial;

  it('A06 mover una nota de una ficha a otra, o soltarla, queda en el historial de las dos fichas', () => {
    const uno = capturar('Negociar con Aceros Muestra'), dos = capturar('Cotizar con Llantas Ejemplo');
    const { notaId } = nota('Dato del descuento', { fichaId: uno.fichaId });
    ord('guardarNota', { notaId, version: 1, texto: 'Dato del descuento', fichaId: dos.fichaId });
    expect(historial(uno.fichaId)[0]).toMatchObject({ tipo: 'nota', antes: { ficha: uno.numero }, despues: { nota_id: notaId, ficha: dos.numero } });
    expect(historial(dos.fichaId)[0]).toMatchObject({ tipo: 'nota', antes: { ficha: uno.numero }, despues: { nota_id: notaId, ficha: dos.numero } });
    ord('guardarNota', { notaId, version: 2, texto: 'Dato del descuento', fichaId: null });
    expect(historial(dos.fichaId)[0]).toMatchObject({ tipo: 'nota', antes: { ficha: dos.numero }, despues: { nota_id: notaId, ficha: null } });
    expect(historial(uno.fichaId).filter((e) => e.tipo === 'nota')).toHaveLength(2);     // la de origen no recibe lo que ya no es suyo
    expect(notas().notas[0]).toMatchObject({ ficha: null, version: 3 });
  });

  it('A07 archivar o convertir una nota fijada anota tambien que dejo de estar fijada', () => {
    const a = nota('Fijada que se archiva', { fijada: true }).notaId;
    ord('archivarNota', { notaId: a, version: 1, archivada: true });
    expect(bitacora().eventos[0]).toMatchObject({ antes: { archivada: false, fijada: true }, despues: { archivada: true, fijada: false } });
    ord('archivarNota', { notaId: a, version: 2, archivada: false });
    expect(Object.keys(bitacora().eventos[0]!.antes as object)).toEqual(['archivada']);  // al restaurar no se inventa nada
    const c = nota('Fijada que se convierte', { fijada: true }).notaId;
    ord<ResultadoConvertirNota>('convertirNota', { notaId: c, version: 1 });
    expect(bitacora({ grupo: 'notas' }).eventos[0]).toMatchObject({ antes: { fijada: true }, despues: { fijada: false, archivada: true } });
    const suelta = nota('Sin fijar').notaId;
    ord('archivarNota', { notaId: suelta, version: 1, archivada: true });
    expect(Object.keys(bitacora().eventos[0]!.antes as object)).toEqual(['archivada']);
  });

  it('A08 la Bitacora encuentra una nota que empieza con una fecha y no confunde el color con el texto', () => {
    nota('2027-01-15 junta con el proveedor de balatas');
    nota('Otra nota', { color: 'amarillo' });
    nota('Pintar el estante de amarillo', { color: 'azul' });
    expect(bitacora({ texto: 'balatas' }).total).toBe(1);
    expect(bitacora({ texto: 'amarillo' }).total).toBe(1);                              // solo la que lo dice en su texto
    expect(bitacora({ texto: '2027-01-04' }).total).toBe(0);                            // una fecha sola sigue sin devolver todo
  });

  it('A14 una nota hecha solo de marcas invisibles no se guarda', () => {
    for (const texto of ['\u200B', ' \u200B\u200C\uFEFF ', '\u2060\n']) expect(codigoDe(() => nota(texto))).toBe('ENTRADA_INVALIDA');
    expect(nota('a\u200Bb').version).toBe(1);
    expect(notas().notas).toHaveLength(1);
  });

  it('A05 candados en la base: una nota no se borra, su version sube de uno en uno y no cambia de espacio', () => {
    const { notaId } = nota('Con candado');
    expect(() => b.db.prepare('DELETE FROM nota WHERE id = ?').run(notaId)).toThrow('NOTA_NO_SE_BORRA');
    expect(() => b.db.prepare('UPDATE nota SET version = version + 5 WHERE id = ?').run(notaId)).toThrow('VERSION_INVALIDA');
    expect(() => b.db.prepare("UPDATE nota SET texto = 'sin subir version' WHERE id = ?").run(notaId)).toThrow('VERSION_INVALIDA');
    expect(() => b.db.prepare("UPDATE nota SET espacio_id = 'otro', version = version + 1 WHERE id = ?").run(notaId)).toThrow();
    expect(notas().notas[0]).toMatchObject({ texto: 'Con candado', version: 1 });
  });
});

