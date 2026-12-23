import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoEntrega, ResultadoFicha } from '../../compartido/tipos';
import { faltantesDevolver, minimoAlcanzable, promesaAlEntregar, situacionDeEspera } from '../../dominio/entregas';
import { estaCerrada, type Estado } from '../../dominio/estados';
import { diaValido, mostrarEn } from '../../dominio/fechas';
import { horaAcordada, type HoraAcordada } from '../../dominio/solicitudes';
import { cambiarFicha, ErrorOperacion, fichaDelEspacio, fichaVigente, nuevoId, type Tx } from '../datos/ejecutar';
import type { FilaFicha } from '../datos/filas';
import { conCodigo, contextoDe, exigir, type Ctx } from './comun';
import { cerrarPromesa } from './registrarGestion';
import { aInstante, ponerRevision } from './revisiones';

interface FilaSolicitud { id: string; ficha_id: string; estado: string; contacto: string; zona: string }
interface FilaEntrega { id: string; solicitud_id: string; numero: number; resultado: string; descripcion: string }
const ACTIVOS = "('pendiente', 'mostrado', 'pospuesto')";

function solicitudDe(tx: Tx, solicitudId: string, fichaId?: string): FilaSolicitud {
  const s = tx.db.prepare(`SELECT s.id, s.ficha_id, s.estado, c.nombre AS contacto, c.zona FROM solicitud s
    JOIN contacto c ON c.id = s.contacto_id JOIN ficha f ON f.id = s.ficha_id
    WHERE s.id = ? AND f.espacio_id = ?`).get(solicitudId, tx.o.espacioId) as FilaSolicitud | undefined;
  if (!s || (fichaId !== undefined && s.ficha_id !== fichaId)) throw new ErrorOperacion('SOLICITUD_NO_ENCONTRADA');
  return s;
}

function entregaDe(tx: Tx, entregaId: string, fichaId: string): { e: FilaEntrega; s: FilaSolicitud } {
  const e = tx.db.prepare(`SELECT e.id, e.solicitud_id, e.numero, e.resultado, e.descripcion FROM entrega e
    JOIN solicitud s ON s.id = e.solicitud_id WHERE e.id = ? AND s.ficha_id = ?`).get(entregaId, fichaId) as FilaEntrega | undefined;
  if (!e) throw new ErrorOperacion('ENTREGA_NO_ENCONTRADA');
  if (e.resultado !== 'por_revisar') throw new ErrorOperacion('ENTREGA_YA_REVISADA');
  const s = solicitudDe(tx, e.solicitud_id, fichaId);
  // Si a esa persona ya se le descartó, su entrega quedó sin elegir: ya no se acepta ni se devuelve.
  if (s.estado !== 'recibida') throw new ErrorOperacion('SOLICITUD_CERRADA');
  return { e, s };
}

/** Retira la revisión y los avisos de una solicitud: ya llegó, se aceptó o se descartó (R08, 20.4). */
function retirarSeguimiento(tx: Tx, fichaId: string, solicitudId: string, como: 'atendida' | 'invalidada'): void {
  const promesas = tx.db.prepare('SELECT id FROM promesa WHERE solicitud_id = ?').pluck().all(solicitudId) as string[];
  const revisiones = tx.db.prepare("SELECT id FROM revision WHERE solicitud_id = ? AND estado = 'activa'").pluck().all(solicitudId) as string[];
  const claves = [...revisiones.map((r) => `rev:${r}`), ...promesas.map((p) => `pro:${p}`)];
  if (revisiones.length > 0) {
    tx.db.prepare("UPDATE revision SET estado = ?, resuelta_en = ? WHERE solicitud_id = ? AND estado = 'activa'").run(como, tx.o.ahora, solicitudId);
  }
  if (claves.length > 0) {
    tx.db.prepare(`UPDATE aviso SET estado = ?, resuelto_en = ? WHERE ficha_id = ? AND estado IN ${ACTIVOS}
      AND clave IN (${claves.map(() => '?').join(', ')})`).run(como === 'atendida' ? 'atendido' : 'invalidado', tx.o.ahora, fichaId, ...claves);
  }
}

/** La promesa vigente de alguien a quien ya no se espera: incumplida si ya pasó su hora; si no, retirada (queda anotado por qué). */
function retirarPromesa(tx: Tx, fichaId: string, s: { id: string; contacto: string }, motivo: string): void {
  const p = tx.db.prepare("SELECT id, version, vence_en FROM promesa WHERE solicitud_id = ? AND resultado = 'vigente'").get(s.id) as
    { id: string; version: number; vence_en: string } | undefined;
  if (!p) return;
  if (cerrarPromesa(tx, fichaId, p, s.contacto) === 'renegociada') tx.db.prepare('UPDATE promesa SET motivo = ? WHERE id = ?').run(motivo, p.id);
}

function cuentaDe(tx: Tx, f: FilaFicha) {
  const n = (estado: string): number => tx.db.prepare('SELECT COUNT(*) FROM solicitud WHERE ficha_id = ? AND estado = ?').pluck().get(f.id, estado) as number;
  return { abiertas: n('abierta'), porRevisar: n('recibida'), aceptadas: n('aceptada'), minimo: f.minimo_respuestas ?? 1 };
}

/**
 * Después de recibir, devolver, aceptar o descartar: una ficha que depende de otros queda En espera o
 * Por validar según lo que falte (R14). Si Francisco ya la trabaja él (Lista, En curso…), no se mueve.
 */
function acomodar(tx: Tx, f: FilaFicha, cambios: Partial<FilaFicha> = {}): FilaFicha {
  let destino: Estado = f.estado;
  if (f.estado === 'en_espera' || f.estado === 'por_validar') {
    const s = situacionDeEspera(cuentaDe(tx, { ...f, ...cambios }));
    // Por validar por trabajo propio (su evidencia): ya no espera a nadie y puede soltar a la ultima persona.
    if (s !== 'sin_pendientes') destino = s;
    else if (f.estado !== 'por_validar' || !contextoDe(tx, f).tieneEvidencia) throw new ErrorOperacion('ULTIMA_SOLICITUD');
  }
  if (destino === f.estado) return Object.keys(cambios).length > 0 ? cambiarFicha(tx, f, 'editada', cambios) : f;
  // Volver a En espera exige lo de siempre: alguien pendiente y su fecha para volver a preguntar (R02).
  if (destino === 'en_espera') exigir(f.estado, destino, contextoDe(tx, f));
  return cambiarFicha(tx, f, 'estado', { ...cambios, estado: destino });
}

/** El hecho queda en el historial de la ficha y sube su versión: quien tenga la pantalla vieja se entera. */
const anotar = (tx: Tx, f: FilaFicha, tipo: string, despues: Record<string, unknown>): FilaFicha =>
  cambiarFicha(tx, f, tipo, {}, undefined, { despues });

/**
 * registrarEntrega (14.2; R05, R06, R14): llegó lo que se pidió. Resuelve la promesa —a tiempo o tarde—,
 * retira los avisos de esa persona y, si ya se llegó al mínimo, la ficha pasa a Por validar.
 */
export function registrarEntrega(tx: Tx, e: Entrada<'registrarEntrega'>): ResultadoEntrega {
  const f = fichaVigente(tx, e.fichaId, e.version);
  if (estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
  const s = solicitudDe(tx, e.solicitudId, f.id);
  if (s.estado === 'recibida') throw new ErrorOperacion('ENTREGA_POR_REVISAR', { contacto: s.contacto });
  if (s.estado !== 'abierta') throw new ErrorOperacion('SOLICITUD_CERRADA');
  const descripcion = e.descripcion?.trim() ?? '';
  if (!descripcion) throw new ErrorOperacion('FALTA_DESCRIPCION', { faltantes: ['FALTA_DESCRIPCION'] });

  const p = tx.db.prepare("SELECT id, version, vence_en FROM promesa WHERE solicitud_id = ? AND resultado = 'vigente'").get(s.id) as
    { id: string; version: number; vence_en: string } | undefined;
  let promesa: { version: number; resultado: 'cumplida' | 'incumplida' } | null = null;
  if (p) {
    const resultado = promesaAlEntregar(p.vence_en, tx.o.ahora);
    if (resultado === 'incumplida') cerrarPromesa(tx, f.id, p, s.contacto);
    else tx.db.prepare("UPDATE promesa SET resultado = 'cumplida', resuelta_en = ? WHERE id = ?").run(tx.o.ahora, p.id);
    promesa = { version: p.version, resultado };
  } else {
    // El reloj ya la habia marcado: esta entrega es la que llega tarde, si no hubo otra desde que se prometio.
    const tarde = tx.db.prepare(`SELECT version FROM promesa p WHERE solicitud_id = ? AND resultado = 'incumplida'
      AND version = (SELECT MAX(version) FROM promesa WHERE solicitud_id = p.solicitud_id)
      AND NOT EXISTS (SELECT 1 FROM entrega e WHERE e.solicitud_id = p.solicitud_id AND e.recibida_en >= p.creada_en)`).pluck().get(s.id) as number | undefined;
    if (tarde !== undefined) promesa = { version: tarde, resultado: 'incumplida' };
  }
  const numero = (tx.db.prepare('SELECT COALESCE(MAX(numero), 0) FROM entrega WHERE solicitud_id = ?').pluck().get(s.id) as number) + 1;
  const entregaId = nuevoId();
  tx.db.prepare('INSERT INTO entrega (id, solicitud_id, numero, descripcion, recibida_en) VALUES (?,?,?,?,?)').run(entregaId, s.id, numero, descripcion, tx.o.ahora);
  tx.db.prepare("UPDATE solicitud SET estado = 'recibida' WHERE id = ?").run(s.id);
  retirarSeguimiento(tx, f.id, s.id, 'atendida');
  const nueva = acomodar(tx, anotar(tx, f, 'entrega', {
    entrega_id: entregaId, solicitud_id: s.id, contacto: s.contacto, numero, descripcion,
    ...(promesa ? { promesa_version: promesa.version, promesa_resultado: promesa.resultado } : {}),
  }));
  return { fichaId: nueva.id, version: nueva.version, estado: nueva.estado, entregaId, numero };
}

/**
 * devolver (14.2; 5.3, T07): la entrega no está completa. Pide qué falta y una fecha nueva; la entrega
 * se conserva como devuelta y a esa persona se le vuelve a esperar.
 */
export function devolver(tx: Tx, e: Entrada<'devolver'>, ctx: Ctx): ResultadoEntrega {
  const f = fichaVigente(tx, e.fichaId, e.version);
  if (estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
  const { e: entrega, s } = entregaDe(tx, e.entregaId, f.id);
  const faltan = faltantesDevolver({ motivo: e.motivo, promesa: !!e.promesa, revision: !!e.revision });
  if (faltan.length > 0) throw new ErrorOperacion(faltan[0]!, { faltantes: faltan });
  const motivo = e.motivo!.trim();
  let nueva: HoraAcordada | null = null;
  if (e.promesa) {
    nueva = conCodigo(() => horaAcordada(e.promesa!.cuando, e.promesa!.de, ctx.zona, s.zona));
    if (nueva.instante <= tx.o.ahora) throw new ErrorOperacion('PROMESA_PASADA', { contacto: s.contacto });
  }
  // Sin fecha propia para volver a preguntar, se pregunta a la hora que prometió.
  const revisionEn = e.revision ? aInstante(e.revision, ctx.zona) : nueva!.instante;
  if (revisionEn <= tx.o.ahora) throw new ErrorOperacion('FECHA_PASADA');

  tx.db.prepare("UPDATE entrega SET resultado = 'devuelta', motivo = ?, revisada_en = ? WHERE id = ?").run(motivo, tx.o.ahora, entrega.id);
  tx.db.prepare("UPDATE solicitud SET estado = 'abierta' WHERE id = ?").run(s.id);
  let promesaVersion: number | null = null;
  if (nueva) {
    promesaVersion = (tx.db.prepare('SELECT COALESCE(MAX(version), 0) FROM promesa WHERE solicitud_id = ?').pluck().get(s.id) as number) + 1;
    tx.db.prepare('INSERT INTO promesa (id, solicitud_id, version, vence_en, zona_acordada, creada_en) VALUES (?,?,?,?,?,?)')
      .run(nuevoId(), s.id, promesaVersion, nueva.instante, nueva.zonaAcordada, tx.o.ahora);
  }
  const anotada = anotar(tx, f, 'entrega_devuelta', {
    entrega_id: entrega.id, solicitud_id: s.id, contacto: s.contacto, numero: entrega.numero, motivo,
    ...(nueva ? { promesa: nueva.instante, promesa_version: promesaVersion, zona_acordada: nueva.zonaAcordada, zona_contacto: s.zona } : {}),
  });
  ponerRevision(tx, anotada, 'seguimiento', revisionEn, { solicitudId: s.id, contacto: s.contacto });
  const despues = acomodar(tx, anotada);
  return { fichaId: despues.id, version: despues.version, estado: despues.estado, entregaId: entrega.id, numero: entrega.numero };
}

/**
 * aceptarEntrega (14.2; 5.3): la entrega sirve. Si queda trabajo propio, Francisco escribe la siguiente
 * acción y la ficha pasa a Lista. Si no, queda Por validar (o En espera si aún falta alguien) para cerrarla.
 */
export function aceptarEntrega(tx: Tx, e: Entrada<'aceptarEntrega'>, ctx: Ctx): ResultadoEntrega {
  const f = fichaVigente(tx, e.fichaId, e.version);
  if (estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
  const { e: entrega, s } = entregaDe(tx, e.entregaId, f.id);
  const siguiente = e.siguienteAccion?.trim() || null;
  const planFecha = e.planFecha ? conCodigo(() => diaValido(e.planFecha!)) : null;

  tx.db.prepare("UPDATE entrega SET resultado = 'aceptada', revisada_en = ? WHERE id = ?").run(tx.o.ahora, entrega.id);
  tx.db.prepare("UPDATE solicitud SET estado = 'aceptada' WHERE id = ?").run(s.id);
  retirarSeguimiento(tx, f.id, s.id, 'atendida');
  const anotada = anotar(tx, f, 'entrega_aceptada', { entrega_id: entrega.id, solicitud_id: s.id, contacto: s.contacto, numero: entrega.numero });

  let despues: FilaFicha;
  if (siguiente) {
    // Queda trabajo propio (5.3): Lista con su siguiente acción; si no tenía día de plan, hoy.
    const cambios: Partial<FilaFicha> = { siguiente_accion: siguiente, plan_fecha: planFecha ?? f.plan_fecha ?? mostrarEn(tx.o.ahora, ctx.zona).slice(0, 10) };
    if (f.estado === 'en_espera' || f.estado === 'por_validar') {
      exigir(f.estado, 'lista', contextoDe(tx, f, { siguienteAccion: cambios.siguiente_accion, planFecha: cambios.plan_fecha }));
      despues = cambiarFicha(tx, anotada, 'estado', { ...cambios, estado: 'lista' });
    } else despues = cambiarFicha(tx, anotada, 'editada', cambios);
  } else despues = acomodar(tx, anotada);
  return { fichaId: despues.id, version: despues.version, estado: despues.estado, entregaId: entrega.id, numero: entrega.numero };
}

/** Cierra una solicitud que ya no se espera: su promesa, su revisión y sus avisos dejan de contar. */
function descartar(tx: Tx, f: FilaFicha, s: { id: string; contacto: string }, motivo: string | null, porCierre: boolean): FilaFicha {
  tx.db.prepare("UPDATE solicitud SET estado = 'descartada' WHERE id = ?").run(s.id);
  retirarPromesa(tx, f.id, s, porCierre ? 'ficha_cerrada' : 'descartada');
  retirarSeguimiento(tx, f.id, s.id, 'invalidada');
  const despues = { solicitud_id: s.id, contacto: s.contacto, ...(motivo ? { motivo } : {}), ...(porCierre ? { por_cierre: true } : {}) };
  // Al cerrar, la version ya la subio el cierre: aqui solo queda anotado.
  if (porCierre) { tx.evento({ fichaId: f.id, tipo: 'solicitud_descartada', despues }); return f; }
  return anotar(tx, f, 'solicitud_descartada', despues);
}

/**
 * descartarSolicitud (14.2; 5.4): ya no se espera a esa persona. Pide motivo, salvo que ya se haya
 * aceptado la entrega de otra. Su entrega sin revisar, si la hay, se conserva.
 */
export function descartarSolicitud(tx: Tx, e: Entrada<'descartarSolicitud'>): ResultadoFicha {
  const s = solicitudDe(tx, e.solicitudId);
  const f = fichaDelEspacio(tx, s.ficha_id);
  if (estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
  if (s.estado !== 'abierta' && s.estado !== 'recibida') throw new ErrorOperacion('SOLICITUD_CERRADA');
  const motivo = e.motivo?.trim() || null;
  const otraAceptada = (tx.db.prepare("SELECT COUNT(*) FROM solicitud WHERE ficha_id = ? AND estado = 'aceptada'").pluck().get(f.id) as number) > 0;
  if (!motivo && !otraAceptada) throw new ErrorOperacion('FALTA_MOTIVO', { faltantes: ['FALTA_MOTIVO'] });

  const anotada = descartar(tx, f, s, motivo, false);
  const quedan = tx.db.prepare("SELECT COUNT(*) FROM solicitud WHERE ficha_id = ? AND estado <> 'descartada'").pluck().get(f.id) as number;
  const minimo = minimoAlcanzable(f.minimo_respuestas ?? 1, quedan);
  const nueva = acomodar(tx, anotada, minimo !== (f.minimo_respuestas ?? 1) ? { minimo_respuestas: minimo } : {});
  return { fichaId: nueva.id, version: nueva.version };
}

/**
 * Al cerrar la ficha (R08) ya no se espera a nadie: las solicitudes sin resolver quedan descartadas, con su promesa anotada.
 * Al completar (5.3), lo que ya habia llegado y estaba por revisar se da por aceptado: con eso se cerro. Al cancelar no.
 */
export function cerrarSolicitudes(tx: Tx, f: FilaFicha, como: 'completada' | 'cancelada'): void {
  if (!('minimo_respuestas' in f)) return;                      // base anterior a los proveedores
  const vivas = tx.db.prepare(`SELECT s.id, s.estado, c.nombre AS contacto FROM solicitud s JOIN contacto c ON c.id = s.contacto_id
    WHERE s.ficha_id = ? AND s.estado IN ('abierta', 'recibida') ORDER BY s.creada_en, s.rowid`).all(f.id) as { id: string; estado: 'abierta' | 'recibida'; contacto: string }[];
  const porRevisar = tx.db.prepare("SELECT id, numero FROM entrega WHERE solicitud_id = ? AND resultado = 'por_revisar' ORDER BY numero");
  for (const s of vivas) {
    const entregas = como === 'completada' && s.estado === 'recibida' ? porRevisar.all(s.id) as { id: string; numero: number }[] : [];
    if (entregas.length === 0) { descartar(tx, f, s, null, true); continue; }
    tx.db.prepare("UPDATE solicitud SET estado = 'aceptada' WHERE id = ?").run(s.id);
    retirarSeguimiento(tx, f.id, s.id, 'atendida');
    for (const e of entregas) {
      tx.db.prepare("UPDATE entrega SET resultado = 'aceptada', revisada_en = ? WHERE id = ?").run(tx.o.ahora, e.id);
      // La version ya la subio el cierre: aqui solo queda anotado.
      tx.evento({ fichaId: f.id, tipo: 'entrega_aceptada', despues: { entrega_id: e.id, solicitud_id: s.id, contacto: s.contacto, numero: e.numero, por_cierre: true } });
    }
  }
}
