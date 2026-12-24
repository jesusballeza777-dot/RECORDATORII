import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoHitos, ResultadoLectura, ResultadoObjetivo } from '../../compartido/tipos';
import { ANIO_MAXIMO, ANIO_MINIMO } from '../../dominio/credito';
import { hoyLocal, mesDeUnDia, mesesDeUnMesAOtro } from '../../dominio/fechas';
import { diaDeInicio, faltaEnHitos, faltaEnLectura, faltaEnObjetivo, lecturaVigente, objetivoLimpio, sumaDePesos, type DatosDeObjetivo } from '../../dominio/plan';
import { curvaGuardada, faltaEnCurva } from '../../dominio/proyeccion';
import { nombreNormalizado } from '../../dominio/texto';
import { ErrorOperacion, nuevoId, type Tx } from '../datos/ejecutar';
import { metaDelAnio } from '../datos/credito';
import { avanceDeHitos, hayPlan, hitosVivos, objetivoDelEspacio, type FilaHito, type FilaObjetivo } from '../datos/plan';
import type { Ctx } from './comun';

// Plan maestro (F04, H04.2): objetivos con indicador, punto de partida, meta, corte y fuente.
// Nada se borra: un objetivo se archiva, y una lectura corregida queda debajo de la nueva.

const texto = (t: string | null | undefined): string | null => (t === null || t === undefined || t.trim() === '' ? null : t.trim());

function objetivoVigente(tx: Tx, id: string, version: number): FilaObjetivo {
  const f = objetivoDelEspacio(tx.db, tx.o.espacioId, id);
  if (f.version !== version) throw new ErrorOperacion('CONFLICTO_VERSION');
  return f;
}

/** Lo que valida la regla y, ademas, lo que solo sabe la base: nombre sin repetir y un solo objetivo de credito por año. */
function exigirObjetivo(tx: Tx, o: DatosDeObjetivo, propio: string | null): void {
  const faltas = faltaEnObjetivo(o);
  if (faltas.length > 0) throw new ErrorOperacion(faltas[0]!, { faltantes: faltas });
  if (o.fuente === 'credito' && (o.anio === null || o.anio < ANIO_MINIMO || o.anio > ANIO_MAXIMO)) throw new ErrorOperacion('ANIO_INVALIDO');
  const repetido = tx.db.prepare('SELECT id FROM objetivo WHERE espacio_id = ? AND nombre_norm = ? AND archivado_en IS NULL AND id <> ?')
    .get(tx.o.espacioId, nombreNormalizado(o.nombre), propio ?? '') as { id: string } | undefined;
  if (repetido) throw new ErrorOperacion('OBJETIVO_REPETIDO');
  if (o.fuente === 'credito') {
    const otro = tx.db.prepare("SELECT id FROM objetivo WHERE espacio_id = ? AND fuente = 'credito' AND anio = ? AND archivado_en IS NULL AND id <> ?")
      .get(tx.o.espacioId, o.anio, propio ?? '') as { id: string } | undefined;
    if (otro) throw new ErrorOperacion('YA_HAY_OBJETIVO_DE_CREDITO');
    // Su meta vive en «Credito»: una partida que no es menor no deja camino que medir.
    if (o.base !== null && o.anio !== null && o.base >= metaDelAnio(tx.db, tx.o.espacioId, o.anio).objetivoPb) throw new ErrorOperacion('PARTIDA_NO_MENOR_QUE_META');
  }
}

const paraElHistorial = (o: DatosDeObjetivo, razon: string | null, fuenteNota: string | null): Record<string, unknown> =>
  ({ nombre: o.nombre, razon, indicador: o.indicador, unidad: o.unidad, fuente: o.fuente, fuente_nota: fuenteNota, base: o.base, meta: o.meta, corte: o.corte, inicio: o.inicio ?? null });
/** La base de antes de la migracion 011 no tiene donde guardar el inicio. */
const hayInicio = (tx: Tx): boolean => (tx.db.prepare("SELECT COUNT(*) FROM pragma_table_info('objetivo') WHERE name = 'inicio'").pluck().get() as number) > 0;

/** crearObjetivo: una meta con su indicador. El de credito no pide numeros: los toma de «Credito». */
export function crearObjetivo(tx: Tx, e: Entrada<'crearObjetivo'>): ResultadoObjetivo {
  if (!hayPlan(tx.db)) throw new ErrorOperacion('NO_ENCONTRADA');
  const o = objetivoLimpio({ nombre: e.nombre, indicador: e.indicador, unidad: e.unidad, fuente: e.fuente, base: e.base ?? null, meta: e.meta ?? null, corte: e.corte, anio: null, inicio: e.inicio ?? null });
  exigirObjetivo(tx, o, null);
  const conInicio = hayInicio(tx);
  if (o.inicio !== null && o.inicio !== undefined && !conInicio) throw new ErrorOperacion('NO_ENCONTRADA');
  const id = nuevoId(), razon = texto(e.razon), fuenteNota = texto(e.fuenteNota);
  tx.db.prepare(`INSERT INTO objetivo (id, espacio_id, nombre, nombre_norm, razon, indicador, unidad, fuente, fuente_nota, base, meta, anio, corte, creado_en, actualizado_en${conInicio ? ', inicio' : ''})
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?${conInicio ? ',?' : ''})`)
    .run(id, tx.o.espacioId, o.nombre, nombreNormalizado(o.nombre), razon, o.indicador, o.unidad, o.fuente, fuenteNota, o.base, o.meta, o.anio, o.corte, tx.o.ahora, tx.o.ahora, ...(conInicio ? [o.inicio ?? null] : []));
  // El inicio es opcional: solo se anota en el historial cuando la persona lo dio.
  const { inicio, ...loDemas } = paraElHistorial(o, razon, fuenteNota);
  tx.evento({ tipo: 'objetivo', despues: { accion: 'creado', objetivo_id: id, ...loDemas, ...(typeof inicio === 'string' ? { inicio } : {}) } });
  return { objetivoId: id, version: 1, cambio: true };
}

/** editarObjetivo: cambia lo que llega. La fuente y la unidad no cambian: las lecturas ya anotadas dejarian de significar lo mismo. */
export function editarObjetivo(tx: Tx, e: Entrada<'editarObjetivo'>): ResultadoObjetivo {
  const f = objetivoVigente(tx, e.objetivoId, e.version);
  if (f.archivado_en !== null) throw new ErrorOperacion('OBJETIVO_ARCHIVADO');
  // La meta de credito vive en «Credito»: aqui no se escribe otra.
  if (f.fuente === 'credito' && e.meta !== undefined && e.meta !== null) throw new ErrorOperacion('META_SE_CAMBIA_EN_CREDITO');
  const o = objetivoLimpio({
    nombre: e.nombre ?? f.nombre, indicador: e.indicador ?? f.indicador, unidad: f.unidad, fuente: f.fuente,
    base: e.base === undefined ? f.base : e.base, meta: e.meta === undefined ? f.meta : e.meta, corte: e.corte ?? f.corte, anio: f.anio,
    inicio: e.inicio === undefined ? f.inicio ?? null : e.inicio,
  });
  exigirObjetivo(tx, o, f.id);
  const razon = e.razon === undefined ? f.razon : texto(e.razon), fuenteNota = e.fuenteNota === undefined ? f.fuente_nota : texto(e.fuenteNota);
  const antes = paraElHistorial({ nombre: f.nombre, indicador: f.indicador, unidad: f.unidad, fuente: f.fuente, base: f.base, meta: f.meta, corte: f.corte, anio: f.anio, inicio: f.inicio ?? null }, f.razon, f.fuente_nota);
  const despues = paraElHistorial(o, razon, fuenteNota);
  const cambiados = Object.keys(despues).filter((k) => despues[k] !== antes[k]);
  if (cambiados.length === 0) return { objetivoId: f.id, version: f.version, cambio: false };
  const conInicio = hayInicio(tx);
  if (cambiados.includes('inicio') && !conInicio) throw new ErrorOperacion('NO_ENCONTRADA');
  tx.db.prepare(`UPDATE objetivo SET nombre = ?, nombre_norm = ?, razon = ?, indicador = ?, fuente_nota = ?, base = ?, meta = ?, anio = ?, corte = ?, version = ?, actualizado_en = ?${conInicio ? ', inicio = ?' : ''} WHERE id = ?`)
    .run(o.nombre, nombreNormalizado(o.nombre), razon, o.indicador, fuenteNota, o.base, o.meta, o.anio, o.corte, f.version + 1, tx.o.ahora, ...(conInicio ? [o.inicio ?? null] : []), f.id);
  const solo = (m: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(cambiados.map((k) => [k, m[k]]));
  tx.evento({ tipo: 'objetivo', antes: solo(antes), despues: { accion: 'editado', objetivo_id: f.id, nombre: o.nombre, unidad: o.unidad, ...solo(despues) } });
  return { objetivoId: f.id, version: f.version + 1, cambio: true };
}

/**
 * registrarLectura: el valor del indicador en un dia, para un objetivo que se mide a mano.
 * Corregir un dia no borra lo anterior: agrega otra lectura y esa es la que vale. Anotar lo mismo no escribe nada.
 */
export function registrarLectura(tx: Tx, e: Entrada<'registrarLectura'>, ctx: Ctx): ResultadoLectura {
  const f = objetivoDelEspacio(tx.db, tx.o.espacioId, e.objetivoId);
  if (f.archivado_en !== null) throw new ErrorOperacion('OBJETIVO_ARCHIVADO');
  if (f.fuente !== 'manual') throw new ErrorOperacion(f.fuente === 'credito' ? 'LECTURA_EN_OBJETIVO_DE_CREDITO' : 'LECTURA_EN_OBJETIVO_DE_HITOS');
  const faltas = faltaEnLectura(e, f.unidad, hoyLocal(tx.o.ahora, ctx.zona));
  if (faltas.length > 0) throw new ErrorOperacion(faltas[0]!, { faltantes: faltas });
  const nota = texto(e.nota);
  const todas = tx.db.prepare('SELECT numero, fecha, valor, nota FROM lectura_objetivo WHERE objetivo_id = ?').all(f.id) as { numero: number; fecha: string; valor: number; nota: string | null }[];
  const delDia = lecturaVigente(todas.filter((x) => x.fecha === e.fecha));
  if (delDia && delDia.valor === e.valor && delDia.nota === nota) return { objetivoId: f.id, numero: delDia.numero, nueva: false, corrige: false };
  const antes = lecturaVigente(todas);
  const numero = todas.reduce((m, x) => Math.max(m, x.numero), 0) + 1;
  tx.db.prepare('INSERT INTO lectura_objetivo (objetivo_id, numero, fecha, valor, nota, registrada_en) VALUES (?,?,?,?,?,?)').run(f.id, numero, e.fecha, e.valor, nota, tx.o.ahora);
  tx.evento({
    tipo: 'lectura_objetivo',
    antes: antes ? { fecha: antes.fecha, valor: antes.valor } : undefined,
    despues: { objetivo_id: f.id, nombre: f.nombre, unidad: f.unidad, numero, fecha: e.fecha, valor: e.valor, nota, ...(delDia ? { corrige: delDia.valor } : {}) },
  });
  return { objetivoId: f.id, numero, nueva: true, corrige: delDia !== null };
}

/** archivarObjetivo: lo saca de la vista sin borrarlo; se puede regresar si su nombre sigue libre. */
export function archivarObjetivo(tx: Tx, e: Entrada<'archivarObjetivo'>): ResultadoObjetivo {
  const f = objetivoVigente(tx, e.objetivoId, e.version);
  if ((f.archivado_en !== null) === e.archivar) return { objetivoId: f.id, version: f.version, cambio: false };
  if (!e.archivar) {
    exigirObjetivo(tx, { nombre: f.nombre, indicador: f.indicador, unidad: f.unidad, fuente: f.fuente, base: f.base, meta: f.meta, corte: f.corte, anio: f.anio }, f.id);
  }
  tx.db.prepare('UPDATE objetivo SET archivado_en = ?, version = ?, actualizado_en = ? WHERE id = ?').run(e.archivar ? tx.o.ahora : null, f.version + 1, tx.o.ahora, f.id);
  tx.evento({ tipo: 'objetivo', despues: { accion: e.archivar ? 'archivado' : 'restaurado', objetivo_id: f.id, nombre: f.nombre } });
  return { objetivoId: f.id, version: f.version + 1, cambio: true };
}

/**
 * fijarCurva (H06.1): la curva planeada de un objetivo, un peso por cada mes de su periodo. `pesos: null` la quita.
 * El de hitos no la escribe: la toma de las fechas y pesos de sus hitos. No cambia ninguna lectura ni la meta.
 */
export function fijarCurva(tx: Tx, e: Entrada<'fijarCurva'>, ctx: Ctx): ResultadoObjetivo {
  const f = objetivoVigente(tx, e.objetivoId, e.version);
  if (f.archivado_en !== null) throw new ErrorOperacion('OBJETIVO_ARCHIVADO');
  if (f.fuente === 'hitos') throw new ErrorOperacion('CURVA_SALE_DE_LOS_HITOS');
  const desde = f.fuente === 'credito' && f.anio !== null ? `${f.anio}-01` : mesDeUnDia(diaDeInicio(f.inicio, hoyLocal(f.creado_en, ctx.zona)));
  const meses = f.fuente === 'credito' ? 12 : mesesDeUnMesAOtro(desde, mesDeUnDia(f.corte));
  if (e.pesos !== null) {
    const faltas = faltaEnCurva(e.pesos, meses);
    if (faltas.length > 0) throw new ErrorOperacion(faltas[0]!, { faltantes: faltas, meses });
  }
  const antes = curvaGuardada(f.curva ?? null, meses), guardada = f.curva ?? null, nueva = e.pesos === null ? null : JSON.stringify(e.pesos);
  if (guardada === nueva) return { objetivoId: f.id, version: f.version, cambio: false };
  tx.db.prepare('UPDATE objetivo SET curva = ?, version = ?, actualizado_en = ? WHERE id = ?').run(nueva, f.version + 1, tx.o.ahora, f.id);
  tx.evento({
    tipo: 'objetivo', antes: antes === null ? undefined : { curva: antes },
    despues: { accion: e.pesos === null ? 'curva_quitada' : 'curva_fijada', objetivo_id: f.id, nombre: f.nombre, desde_mes: desde, ...(e.pesos === null ? {} : { curva: e.pesos }) },
  });
  return { objetivoId: f.id, version: f.version + 1, cambio: true };
}

// --- Hitos (H04.3): los pasos de un objetivo, cada uno con su peso. Los pesos suman 100 %. ---

/** Cada cambio en los hitos sube la version del objetivo: asi dos ventanas no se pisan. */
const tocarObjetivo = (tx: Tx, f: FilaObjetivo): void => {
  tx.db.prepare('UPDATE objetivo SET version = ?, actualizado_en = ? WHERE id = ?').run(f.version + 1, tx.o.ahora, f.id);
};

/**
 * guardarHitos: el conjunto completo, de una vez. El que trae id se conserva (y sigue aceptado si lo estaba); el que no trae,
 * nace; el que ya no viene, se quita (queda en la base, marcado). Un hito aceptado no se quita: primero se le retira la aceptacion.
 * Las fichas de un hito que se quita no se pierden del objetivo: su vinculo con el hito se cierra (queda en el historial de la
 * ficha) y pasan a estar ligadas directo al objetivo.
 */
export function guardarHitos(tx: Tx, e: Entrada<'guardarHitos'>): ResultadoHitos {
  const f = objetivoVigente(tx, e.objetivoId, e.version);
  if (f.archivado_en !== null) throw new ErrorOperacion('OBJETIVO_ARCHIVADO');
  const dados = e.hitos.map((h) => ({ id: h.id ?? null, nombre: h.nombre.trim().replace(/\s+/g, ' '), fecha: h.fecha ?? null, pesoPb: h.pesoPb }));
  const faltas = faltaEnHitos(dados);
  if (faltas.length > 0) throw new ErrorOperacion(faltas[0]!, { faltantes: faltas, suma: sumaDePesos(dados) });
  const vivos = hitosVivos(tx.db, f.id), porId = new Map(vivos.map((h) => [h.id, h]));
  const ids = dados.flatMap((d) => (d.id === null ? [] : [d.id]));
  if (new Set(ids).size !== ids.length || ids.some((i) => !porId.has(i))) throw new ErrorOperacion('HITO_NO_ENCONTRADO');
  const quitados = vivos.filter((h) => !ids.includes(h.id));
  const aceptados = quitados.filter((h) => h.aceptado_en !== null);
  if (aceptados.length > 0) throw new ErrorOperacion('HITO_ACEPTADO_NO_SE_QUITA', { hitos: aceptados.map((h) => h.nombre) });
  const antes = vivos.map((h) => ({ nombre: h.nombre, peso: h.peso_pb, fecha: h.fecha }));
  const despues = dados.map((d) => ({ nombre: d.nombre, peso: d.pesoPb, fecha: d.fecha }));
  const mismos = quitados.length === 0 && dados.every((d, i) => d.id !== null && vivos[i]?.id === d.id);
  if (mismos && JSON.stringify(antes) === JSON.stringify(despues)) return { objetivoId: f.id, version: f.version, cambio: false, avancePb: avanceDeHitos(vivos), fichasPasadas: 0 };
  let fichasPasadas = 0;
  for (const h of quitados) {
    tx.db.prepare('UPDATE hito SET quitado_en = ? WHERE id = ?').run(tx.o.ahora, h.id);
    const ligadas = tx.db.prepare(`SELECT v.id, v.ficha_id, fi.numero FROM vinculo_plan v JOIN ficha fi ON fi.id = v.ficha_id
      WHERE v.hito_id = ? AND v.quitado_en IS NULL ORDER BY fi.numero`).all(h.id) as { id: string; ficha_id: string; numero: number }[];
    for (const v of ligadas) {
      tx.db.prepare('UPDATE vinculo_plan SET quitado_en = ? WHERE id = ?').run(tx.o.ahora, v.id);
      tx.evento({ fichaId: v.ficha_id, tipo: 'vinculo_plan', despues: { accion: 'desvinculada', destino: 'hito', nombre: h.nombre, de: f.nombre, numero: v.numero, objetivo_id: f.id, por: 'hito_quitado' } });
      const directo = tx.db.prepare('SELECT id FROM vinculo_plan WHERE ficha_id = ? AND objetivo_id = ? AND quitado_en IS NULL').get(v.ficha_id, f.id) as { id: string } | undefined;
      if (!directo) {
        tx.db.prepare('INSERT INTO vinculo_plan (id, espacio_id, ficha_id, objetivo_id, creado_en) VALUES (?,?,?,?,?)').run(nuevoId(), tx.o.espacioId, v.ficha_id, f.id, tx.o.ahora);
        tx.evento({ fichaId: v.ficha_id, tipo: 'vinculo_plan', despues: { accion: 'vinculada', destino: 'objetivo', nombre: f.nombre, de: null, numero: v.numero, objetivo_id: f.id, por: 'hito_quitado' } });
      }
      fichasPasadas += 1;
    }
  }
  dados.forEach((d, i) => {
    if (d.id !== null) tx.db.prepare('UPDATE hito SET nombre = ?, fecha = ?, peso_pb = ?, orden = ? WHERE id = ?').run(d.nombre, d.fecha, d.pesoPb, i + 1, d.id);
    else tx.db.prepare('INSERT INTO hito (id, objetivo_id, nombre, fecha, peso_pb, orden, creado_en) VALUES (?,?,?,?,?,?,?)').run(nuevoId(), f.id, d.nombre, d.fecha, d.pesoPb, i + 1, tx.o.ahora);
  });
  tocarObjetivo(tx, f);
  const avancePb = avanceDeHitos(hitosVivos(tx.db, f.id));
  tx.evento({
    tipo: 'hitos', antes: { hitos: antes, avance: avanceDeHitos(vivos) },
    despues: { accion: 'guardados', objetivo_id: f.id, nombre: f.nombre, hitos: despues, quitados: quitados.map((h) => h.nombre), avance: avancePb, ...(fichasPasadas > 0 ? { fichas_pasadas: fichasPasadas } : {}) },
  });
  return { objetivoId: f.id, version: f.version + 1, cambio: true, avancePb, fichasPasadas };
}

function hitoVigente(tx: Tx, hitoId: string, version: number): { h: FilaHito; f: FilaObjetivo } {
  const h = hayPlan(tx.db)
    ? tx.db.prepare('SELECT h.* FROM hito h JOIN objetivo o ON o.id = h.objetivo_id WHERE h.id = ? AND o.espacio_id = ? AND h.quitado_en IS NULL').get(hitoId, tx.o.espacioId) as FilaHito | undefined
    : undefined;
  if (!h) throw new ErrorOperacion('HITO_NO_ENCONTRADO');
  const f = objetivoVigente(tx, h.objetivo_id, version);
  if (f.archivado_en !== null) throw new ErrorOperacion('OBJETIVO_ARCHIVADO');
  return { h, f };
}

/** aceptarHito: el paso se da por cumplido y el objetivo avanza lo que pesa. Aceptar dos veces no escribe nada. */
export function aceptarHito(tx: Tx, e: Entrada<'aceptarHito'>): ResultadoHitos {
  const { h, f } = hitoVigente(tx, e.hitoId, e.version);
  const antes = avanceDeHitos(hitosVivos(tx.db, f.id));
  if (h.aceptado_en !== null) return { objetivoId: f.id, version: f.version, cambio: false, avancePb: antes };
  const nota = texto(e.nota);
  tx.db.prepare('UPDATE hito SET aceptado_en = ?, aceptado_nota = ? WHERE id = ?').run(tx.o.ahora, nota, h.id);
  tocarObjetivo(tx, f);
  const avancePb = avanceDeHitos(hitosVivos(tx.db, f.id));
  tx.evento({ tipo: 'hito', antes: { avance: antes }, despues: { accion: 'aceptado', objetivo_id: f.id, nombre: f.nombre, hito_id: h.id, hito: h.nombre, peso: h.peso_pb, nota, avance: avancePb } });
  return { objetivoId: f.id, version: f.version + 1, cambio: true, avancePb };
}

/** reabrirHito: se retira la aceptacion, con su motivo. La aceptacion anterior queda en el historial. */
export function reabrirHito(tx: Tx, e: Entrada<'reabrirHito'>): ResultadoHitos {
  const { h, f } = hitoVigente(tx, e.hitoId, e.version);
  const motivo = texto(e.motivo);
  if (motivo === null) throw new ErrorOperacion('FALTA_MOTIVO');
  const antes = avanceDeHitos(hitosVivos(tx.db, f.id));
  if (h.aceptado_en === null) return { objetivoId: f.id, version: f.version, cambio: false, avancePb: antes };
  tx.db.prepare('UPDATE hito SET aceptado_en = NULL, aceptado_nota = NULL WHERE id = ?').run(h.id);
  tocarObjetivo(tx, f);
  const avancePb = avanceDeHitos(hitosVivos(tx.db, f.id));
  tx.evento({
    tipo: 'hito', motivo, antes: { avance: antes, aceptado_en: h.aceptado_en, nota: h.aceptado_nota },
    despues: { accion: 'reabierto', objetivo_id: f.id, nombre: f.nombre, hito_id: h.id, hito: h.nombre, peso: h.peso_pb, avance: avancePb },
  });
  return { objetivoId: f.id, version: f.version + 1, cambio: true, avancePb };
}
