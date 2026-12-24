import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoTiempo } from '../../compartido/tipos';
import { alMinuto, diaValido, hoyLocal, localAUTC, minutosEntre, sumarDias, sumarMinutos } from '../../dominio/fechas';
import { TOPE_DE_UN_TRAMO_MIN, minutosEncimados, type CategoriaDeTiempo } from '../../dominio/tiempo';
import { ErrorOperacion, fichaDelEspacio, nuevoId, type Tx } from '../datos/ejecutar';
import { conCodigo, type Ctx } from './comun';

// F05 · H05.3 Registro de tiempo por bloque: iniciar, detener y corregir (16.8).
// Los tramos se guardan al minuto. Un tramo no se borra: se anula, con su motivo. Un solo reloj corre a la vez.
// Que dos tramos se encimen NO se impide (un tramo anotado a mano puede caer sobre otro): se avisa, y al sumar el dia
// lo encimado cuenta una sola vez (src/dominio/tiempo.ts).

interface Fila {
  id: string; version: number; fecha: string; inicio: string; fin: string | null; categoria: CategoriaDeTiempo;
  ficha_id: string | null; nota: string | null; origen: 'reloj' | 'a_mano'; anulado_en: string | null;
}
const CAMPOS = 'id, version, fecha, inicio, fin, categoria, ficha_id, nota, origen, anulado_en';
const hayTiempo = (tx: Pick<Tx, 'db'>): boolean => tx.db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'registro_tiempo'").get() !== undefined;

function registroVigente(tx: Tx, id: string, version: number): Fila {
  if (!hayTiempo(tx)) throw new ErrorOperacion('NO_ENCONTRADA');
  const r = tx.db.prepare(`SELECT ${CAMPOS} FROM registro_tiempo WHERE id = ? AND espacio_id = ?`).get(id, tx.o.espacioId) as Fila | undefined;
  if (!r) throw new ErrorOperacion('NO_ENCONTRADA');
  if (r.version !== version) throw new ErrorOperacion('CONFLICTO_VERSION');
  if (r.anulado_en !== null) throw new ErrorOperacion('TIEMPO_ANULADO');
  return r;
}
const limpia = (nota: string | null | undefined): string | null => (nota === null || nota === undefined || nota.trim() === '' ? null : nota.trim());
/** La ficha del tramo, dicha para el historial. Sin ficha: nada. */
const deFicha = (tx: Tx, fichaId: string | null): { ficha_numero?: number } =>
  (fichaId === null ? {} : { ficha_numero: fichaDelEspacio(tx, fichaId).numero });

/** Los minutos de este tramo que caen sobre otros tramos vivos. Solo avisa: no impide guardar. */
function encimado(tx: Tx, r: { id: string; inicio: string; fin: string | null }): number {
  // Solo pueden encimarse los que empiezan antes de que este termine y a menos de un tramo de distancia.
  const otros = tx.db.prepare(`SELECT inicio, fin FROM registro_tiempo WHERE espacio_id = ? AND id <> ? AND anulado_en IS NULL AND inicio < ? AND (fin IS NULL OR inicio > ?)`)
    .all(tx.o.espacioId, r.id, r.fin ?? alMinuto(tx.o.ahora), sumarMinutos(r.inicio, -TOPE_DE_UN_TRAMO_MIN - 1)) as { inicio: string; fin: string | null }[];
  return minutosEncimados(r, otros, tx.o.ahora);
}

/** Cierra el reloj que corre. Si lleva menos de un minuto, queda de un minuto: un tramo siempre termina después de empezar. */
function cerrar(tx: Tx, r: Fila, fin: string, por: 'detenido' | 'otro_reloj' | 'ficha_cerrada'): { fin: string; minutos: number } {
  const real = fin > r.inicio ? fin : sumarMinutos(r.inicio, 1);
  const minutos = minutosEntre(r.inicio, real);
  tx.db.prepare('UPDATE registro_tiempo SET fin = ?, version = version + 1, actualizado_en = ? WHERE id = ?').run(real, tx.o.ahora, r.id);
  tx.evento({
    ...(r.ficha_id ? { fichaId: r.ficha_id } : {}), tipo: 'tiempo',
    despues: { accion: 'detenido', registro_id: r.id, categoria: r.categoria, inicio: r.inicio, fin: real, minutos, ...(por === 'detenido' ? {} : { por }), ...deFicha(tx, r.ficha_id) },
  });
  return { fin: real, minutos };
}

/**
 * Al completar o cancelar una ficha, el reloj que corría en ella se detiene en ese momento: una ficha cerrada no sigue
 * sumando tiempo. El reloj olvidado (más de 16 horas) no se toca: sigue avisando hasta que se diga a qué hora terminó de verdad.
 */
export function detenerRelojDeLaFicha(tx: Tx, fichaId: string): void {
  if (!hayTiempo(tx)) return;
  const corre = tx.db.prepare(`SELECT ${CAMPOS} FROM registro_tiempo WHERE espacio_id = ? AND fin IS NULL AND ficha_id = ?`).get(tx.o.espacioId, fichaId) as Fila | undefined;
  const ahora = alMinuto(tx.o.ahora);
  if (!corre || minutosEntre(corre.inicio, ahora) > TOPE_DE_UN_TRAMO_MIN) return;
  cerrar(tx, corre, ahora, 'ficha_cerrada');
}

/**
 * De «día + desde + hasta» (hora local) a dos instantes, con todas sus reglas.
 * «hasta» 00:00 o 24:00 es la medianoche en que termina ese día. Al corregir un tramo que ya pasaba de la medianoche
 * (`cruzaba`), un «hasta» que no es posterior a «desde» es del día siguiente: así se le puede cambiar la categoría sin recortarlo.
 */
function tramoEscrito(tx: Tx, ctx: Ctx, e: { dia: string; desde: string; hasta: string }, cruzaba = false): { inicio: string; fin: string } {
  conCodigo(() => diaValido(e.dia));
  const medianoche = e.hasta === '24:00' || e.hasta === '00:00';
  const diaDelFin = medianoche || (cruzaba && e.hasta <= e.desde) ? sumarDias(e.dia, 1) : e.dia;
  const inicio = conCodigo(() => localAUTC(`${e.dia}T${e.desde}`, ctx.zona)), fin = conCodigo(() => localAUTC(`${diaDelFin}T${medianoche ? '00:00' : e.hasta}`, ctx.zona));
  if (fin <= inicio) throw new ErrorOperacion('HORA_FIN_INVALIDA');
  if (fin > alMinuto(tx.o.ahora)) throw new ErrorOperacion('TIEMPO_EN_EL_FUTURO');
  if (minutosEntre(inicio, fin) > TOPE_DE_UN_TRAMO_MIN) throw new ErrorOperacion('TIEMPO_DEMASIADO_LARGO');
  return { inicio, fin };
}

/**
 * iniciarTiempo: echa a andar el reloj, ahora. Si ya corría otro, lo detiene en este mismo minuto (uno solo corre a la vez).
 * Un reloj que lleva más de 16 horas quedó olvidado: antes hay que detenerlo diciendo a qué hora terminó de verdad.
 */
export function iniciarTiempo(tx: Tx, e: Entrada<'iniciarTiempo'>, ctx: Ctx): ResultadoTiempo {
  if (!hayTiempo(tx)) throw new ErrorOperacion('NO_ENCONTRADA');
  const ahora = alMinuto(tx.o.ahora);
  if (e.fichaId) {
    const f = fichaDelEspacio(tx, e.fichaId);
    if (f.estado === 'completada' || f.estado === 'cancelada') throw new ErrorOperacion('FICHA_CERRADA');
  }
  const corre = tx.db.prepare(`SELECT ${CAMPOS} FROM registro_tiempo WHERE espacio_id = ? AND fin IS NULL`).get(tx.o.espacioId) as Fila | undefined;
  if (corre) {
    if (minutosEntre(corre.inicio, ahora) > TOPE_DE_UN_TRAMO_MIN) throw new ErrorOperacion('TIEMPO_OLVIDADO', { registroId: corre.id });
    cerrar(tx, corre, ahora, 'otro_reloj');
  }
  // Un reloj detenido en el mismo minuto en que empezó queda de un minuto y termina un minuto adelante. El nuevo empieza
  // donde ese termina: dos relojes seguidos nunca se enciman entre sí.
  const recien = tx.db.prepare('SELECT MAX(fin) FROM registro_tiempo WHERE espacio_id = ? AND anulado_en IS NULL AND fin > ? AND fin <= ?')
    .pluck().get(tx.o.espacioId, ahora, sumarMinutos(ahora, 2)) as string | null;
  const inicio = recien ?? ahora;
  const id = nuevoId(), nota = limpia(e.nota);
  tx.db.prepare(`INSERT INTO registro_tiempo (id, espacio_id, fecha, inicio, categoria, ficha_id, nota, origen, creado_en, actualizado_en) VALUES (?,?,?,?,?,?,?,'reloj',?,?)`)
    .run(id, tx.o.espacioId, hoyLocal(inicio, ctx.zona), inicio, e.categoria, e.fichaId ?? null, nota, tx.o.ahora, tx.o.ahora);
  tx.evento({
    ...(e.fichaId ? { fichaId: e.fichaId } : {}), tipo: 'tiempo',
    despues: { accion: 'iniciado', registro_id: id, categoria: e.categoria, inicio, ...(nota ? { nota } : {}), ...deFicha(tx, e.fichaId ?? null) },
  });
  return { registroId: id, version: 1, minutos: 0, traslapeMin: encimado(tx, { id, inicio, fin: null }), detenidoId: corre?.id ?? null };
}

/**
 * detenerTiempo: detiene el reloj. Sin «fin» es ahora. Con «fin» (día y hora local) es la hora en que de verdad terminó:
 * sirve para el reloj que se quedó olvidado, que no se puede detener «ahora».
 */
export function detenerTiempo(tx: Tx, e: Entrada<'detenerTiempo'>, ctx: Ctx): ResultadoTiempo {
  const r = registroVigente(tx, e.registroId, e.version);
  if (r.fin !== null) throw new ErrorOperacion('TIEMPO_YA_DETENIDO');
  const ahora = alMinuto(tx.o.ahora);
  let fin = ahora;
  if (e.fin) {
    const dicho = e.fin;
    fin = conCodigo(() => localAUTC(`${diaValido(dicho.dia)}T${dicho.hora}`, ctx.zona));
    if (fin <= r.inicio) throw new ErrorOperacion('HORA_FIN_INVALIDA');
    if (fin > ahora) throw new ErrorOperacion('TIEMPO_EN_EL_FUTURO');
    if (minutosEntre(r.inicio, fin) > TOPE_DE_UN_TRAMO_MIN) throw new ErrorOperacion('TIEMPO_DEMASIADO_LARGO');
  } else if (minutosEntre(r.inicio, ahora) > TOPE_DE_UN_TRAMO_MIN) throw new ErrorOperacion('TIEMPO_OLVIDADO', { registroId: r.id });
  const c = cerrar(tx, r, fin, 'detenido');
  return { registroId: r.id, version: r.version + 1, minutos: c.minutos, traslapeMin: encimado(tx, { id: r.id, inicio: r.inicio, fin: c.fin }), detenidoId: null };
}

/** anotarTiempo: un tramo que ya pasó, escrito a mano con su día y sus horas. Puede ser de una ficha ya cerrada. */
export function anotarTiempo(tx: Tx, e: Entrada<'anotarTiempo'>, ctx: Ctx): ResultadoTiempo {
  if (!hayTiempo(tx)) throw new ErrorOperacion('NO_ENCONTRADA');
  const { inicio, fin } = tramoEscrito(tx, ctx, e);
  if (e.fichaId) fichaDelEspacio(tx, e.fichaId);
  const id = nuevoId(), nota = limpia(e.nota), minutos = minutosEntre(inicio, fin);
  tx.db.prepare(`INSERT INTO registro_tiempo (id, espacio_id, fecha, inicio, fin, categoria, ficha_id, nota, origen, creado_en, actualizado_en) VALUES (?,?,?,?,?,?,?,?,'a_mano',?,?)`)
    .run(id, tx.o.espacioId, e.dia, inicio, fin, e.categoria, e.fichaId ?? null, nota, tx.o.ahora, tx.o.ahora);
  tx.evento({
    ...(e.fichaId ? { fichaId: e.fichaId } : {}), tipo: 'tiempo',
    despues: { accion: 'anotado', registro_id: id, categoria: e.categoria, inicio, fin, minutos, ...(nota ? { nota } : {}), ...deFicha(tx, e.fichaId ?? null) },
  });
  return { registroId: id, version: 1, minutos, traslapeMin: encimado(tx, { id, inicio, fin }), detenidoId: null };
}

/**
 * corregirTiempo: cambia las horas, la categoría, la ficha o la nota de un tramo ya terminado. Deja en el historial cómo estaba.
 * El que sigue corriendo no se corrige: primero se detiene. Lo anulado ya no cambia.
 */
export function corregirTiempo(tx: Tx, e: Entrada<'corregirTiempo'>, ctx: Ctx): ResultadoTiempo {
  const r = registroVigente(tx, e.registroId, e.version);
  if (r.fin === null) throw new ErrorOperacion('TIEMPO_CORRIENDO');
  const { inicio, fin } = tramoEscrito(tx, ctx, e, hoyLocal(r.fin, ctx.zona) > hoyLocal(r.inicio, ctx.zona));
  const fichaId = e.fichaId ?? null, nota = limpia(e.nota), minutos = minutosEntre(inicio, fin);
  if (fichaId !== null && fichaId !== r.ficha_id) fichaDelEspacio(tx, fichaId);
  if (inicio === r.inicio && fin === r.fin && e.categoria === r.categoria && fichaId === r.ficha_id && nota === r.nota) throw new ErrorOperacion('TIEMPO_SIN_CAMBIO');
  tx.db.prepare('UPDATE registro_tiempo SET fecha = ?, inicio = ?, fin = ?, categoria = ?, ficha_id = ?, nota = ?, version = version + 1, actualizado_en = ? WHERE id = ?')
    .run(e.dia, inicio, fin, e.categoria, fichaId, nota, tx.o.ahora, r.id);
  const dicho = (x: { inicio: string; fin: string; categoria: string; ficha_id: string | null; nota: string | null }) =>
    ({ inicio: x.inicio, fin: x.fin, minutos: minutosEntre(x.inicio, x.fin), categoria: x.categoria, ...(x.nota ? { nota: x.nota } : {}), ...deFicha(tx, x.ficha_id) });
  // El renglón queda en la ficha del tramo; si se le quitó o cambió la ficha, en la que tenía y se dice a cuál pasó.
  const ancla = fichaId ?? r.ficha_id;
  tx.evento({
    ...(ancla ? { fichaId: ancla } : {}), tipo: 'tiempo',
    antes: dicho({ inicio: r.inicio, fin: r.fin, categoria: r.categoria, ficha_id: r.ficha_id, nota: r.nota }),
    despues: { accion: 'corregido', registro_id: r.id, ...dicho({ inicio, fin, categoria: e.categoria, ficha_id: fichaId, nota }) },
  });
  return { registroId: r.id, version: r.version + 1, minutos, traslapeMin: encimado(tx, { id: r.id, inicio, fin }), detenidoId: null };
}

/** anularTiempo: el tramo deja de contar, con su motivo. No se borra y ya no se puede cambiar. Si era el reloj, se detiene ahora. */
export function anularTiempo(tx: Tx, e: Entrada<'anularTiempo'>): ResultadoTiempo {
  const r = registroVigente(tx, e.registroId, e.version);
  const motivo = e.motivo.trim();
  if (motivo === '') throw new ErrorOperacion('FALTA_MOTIVO');
  const ahora = alMinuto(tx.o.ahora);
  // El reloj que corria se detiene ahora; si llevaba mas de 16 horas (olvidado), en su tope: ningun tramo guardado dura mas.
  const tope = sumarMinutos(r.inicio, TOPE_DE_UN_TRAMO_MIN);
  const fin = r.fin ?? (ahora <= r.inicio ? sumarMinutos(r.inicio, 1) : ahora > tope ? tope : ahora);
  tx.db.prepare('UPDATE registro_tiempo SET fin = ?, anulado_en = ?, motivo_anulado = ?, version = version + 1, actualizado_en = ? WHERE id = ?')
    .run(fin, tx.o.ahora, motivo, tx.o.ahora, r.id);
  const minutos = minutosEntre(r.inicio, fin);
  tx.evento({
    ...(r.ficha_id ? { fichaId: r.ficha_id } : {}), tipo: 'tiempo', motivo,
    despues: { accion: 'anulado', registro_id: r.id, categoria: r.categoria, inicio: r.inicio, fin, minutos, ...(r.fin === null ? { corria: true } : {}), ...deFicha(tx, r.ficha_id) },
  });
  return { registroId: r.id, version: r.version + 1, minutos, traslapeMin: 0, detenidoId: null };
}
