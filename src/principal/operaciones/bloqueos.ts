import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoBloqueo, ResultadoFicha } from '../../compartido/tipos';
import { caminoDeCiclo, faltantesBloqueo, type Vinculo } from '../../dominio/bloqueos';
import { estaCerrada } from '../../dominio/estados';
import { cambiarFicha, ErrorOperacion, fichaDelEspacio, fichaVigente, type Tx } from '../datos/ejecutar';
import { nombreCorto as nombreDe, type FilaFicha } from '../datos/filas';
import { contextoDe, exigir, type Ctx } from './comun';
import { aInstante, ponerRevision } from './revisiones';

const comoPrevia = (p: FilaFicha): Record<string, unknown> => ({ previa_id: p.id, previa: p.numero, previa_texto: nombreDe(p) });

/**
 * bloquear (14.2, R02, 6.3): algo impide avanzar. Exige que la detiene, quien puede resolverlo y cuando
 * se vuelve a revisar. La ficha queda Bloqueada con esa revision activa. Si ya estaba bloqueada,
 * actualiza el bloqueo (la matriz 6.2 no cambia de estado: solo cambian sus datos).
 */
export function bloquear(tx: Tx, e: Entrada<'bloquear'>, ctx: Ctx): ResultadoBloqueo {
  const f = fichaVigente(tx, e.fichaId, e.version);
  if (estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
  const causa = e.causa?.trim() || null;
  const responsable = e.responsable?.trim() || null;
  if (f.estado === 'bloqueada') {
    const faltan = faltantesBloqueo({ causa, responsable, revision: e.revision });
    if (faltan.length > 0) throw new ErrorOperacion(faltan[0]!, { faltantes: faltan });
  } else {
    exigir(f.estado, 'bloqueada', contextoDe(tx, f, { bloqueoCausa: causa, bloqueoResponsable: responsable, tieneRevisionActiva: Boolean(e.revision) }));
  }
  const venceEn = aInstante(e.revision!, ctx.zona);
  if (venceEn <= tx.o.ahora) throw new ErrorOperacion('FECHA_PASADA');
  const nueva = cambiarFicha(tx, f, 'bloqueada', { estado: 'bloqueada', bloqueo_causa: causa, bloqueo_responsable: responsable });
  const r = ponerRevision(tx, nueva, 'bloqueo', venceEn);
  return { fichaId: nueva.id, version: nueva.version, revisionId: r.revisionId, venceEn };
}

/**
 * Al salir de Bloqueada (6.2) el bloqueo termino: su revision queda atendida y su aviso deja de sonar.
 * Devuelve los campos de la ficha que se limpian; lo que decian queda en el historial.
 */
export function terminarBloqueo(tx: Tx, f: FilaFicha): Partial<FilaFicha> {
  if (f.estado !== 'bloqueada') return {};
  const revisiones = tx.db.prepare("SELECT id FROM revision WHERE ficha_id = ? AND motivo = 'bloqueo' AND estado = 'activa'").pluck().all(f.id) as string[];
  for (const id of revisiones) {
    tx.db.prepare("UPDATE revision SET estado = 'atendida', resuelta_en = ? WHERE id = ?").run(tx.o.ahora, id);
    tx.db.prepare("UPDATE aviso SET estado = 'atendido', resuelto_en = ? WHERE clave = ? AND estado IN ('pendiente', 'mostrado', 'pospuesto')")
      .run(tx.o.ahora, `rev:${id}`);
  }
  return { bloqueo_causa: null, bloqueo_responsable: null };
}

const vinculosActivos = (tx: Tx): Vinculo[] => tx.db.prepare(`SELECT d.ficha_id AS ficha, d.depende_de AS previa FROM dependencia d
  JOIN ficha f ON f.id = d.ficha_id WHERE f.espacio_id = ? AND d.liberada_en IS NULL`).all(tx.o.espacioId) as Vinculo[];

/**
 * agregarDependencia (14.2): esta ficha no avanza hasta que quede la previa. Sin circulos (T13):
 * si la previa ya depende de esta, directa o por una cadena, se rechaza y el vinculo existente se conserva.
 */
export function agregarDependencia(tx: Tx, e: Entrada<'agregarDependencia'>): ResultadoFicha {
  const f = fichaDelEspacio(tx, e.fichaId);
  if (estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
  const p = e.previaId === f.id ? f : fichaDelEspacio(tx, e.previaId);
  const camino = caminoDeCiclo(vinculosActivos(tx), f.id, p.id);
  if (camino) {
    const cadena = camino.map((id) => { const x = fichaDelEspacio(tx, id); return { fichaId: x.id, numero: x.numero, texto: nombreDe(x) }; });
    throw new ErrorOperacion('DEPENDENCIA_CIRCULAR', { cadena });
  }
  if (estaCerrada(p.estado)) throw new ErrorOperacion('PREVIA_CERRADA');
  const existente = tx.db.prepare('SELECT liberada_en FROM dependencia WHERE ficha_id = ? AND depende_de = ?').get(f.id, p.id) as { liberada_en: string | null } | undefined;
  if (existente && existente.liberada_en === null) throw new ErrorOperacion('DEPENDENCIA_REPETIDA');
  const condicion = e.condicion?.trim() ?? '';
  // El vinculo de dos fichas es un solo renglon (21.2): si ya se habia liberado, vuelve a contar; el anterior queda en el historial.
  if (existente) tx.db.prepare('UPDATE dependencia SET condicion = ?, liberada_en = NULL WHERE ficha_id = ? AND depende_de = ?').run(condicion, f.id, p.id);
  else tx.db.prepare('INSERT INTO dependencia (ficha_id, depende_de, condicion) VALUES (?,?,?)').run(f.id, p.id, condicion);
  const nueva = cambiarFicha(tx, f, 'dependencia', {}, undefined, { despues: { ...comoPrevia(p), ...(condicion ? { condicion } : {}) } });
  return { fichaId: nueva.id, version: nueva.version };
}

/**
 * quitarDependencia (propia de AXIOM): deshace un vinculo puesto por error. El renglon no se borra:
 * queda liberado y el historial dice que se quito.
 */
export function quitarDependencia(tx: Tx, e: Entrada<'quitarDependencia'>): ResultadoFicha {
  const f = fichaDelEspacio(tx, e.fichaId);
  if (estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
  const p = fichaDelEspacio(tx, e.previaId);
  const hecho = tx.db.prepare('UPDATE dependencia SET liberada_en = ? WHERE ficha_id = ? AND depende_de = ? AND liberada_en IS NULL').run(tx.o.ahora, f.id, p.id).changes;
  if (hecho === 0) throw new ErrorOperacion('DEPENDENCIA_NO_ENCONTRADA');
  const nueva = cambiarFicha(tx, f, 'dependencia_quitada', {}, e.motivo?.trim() || undefined, { despues: comoPrevia(p) });
  return { fichaId: nueva.id, version: nueva.version };
}

/**
 * Al cerrar una ficha (14.2): quienes dependian de ella quedan libres y se les propone reanudar.
 * Cada una lo anota en su historial. Si estaba Bloqueada y ya no espera a ninguna otra, su revision
 * de bloqueo se adelanta a este momento: el aviso de la PC es la propuesta.
 */
export function liberarDependientes(tx: Tx, previa: FilaFicha, como: 'completada' | 'cancelada'): number[] {
  if (!('minimo_respuestas' in previa)) return [];                  // base anterior a la migracion 002
  const dependientes = tx.db.prepare(`SELECT f.* FROM dependencia d JOIN ficha f ON f.id = d.ficha_id
    WHERE d.depende_de = ? AND d.liberada_en IS NULL ORDER BY f.numero`).all(previa.id) as FilaFicha[];
  if (dependientes.length === 0) return [];
  tx.db.prepare('UPDATE dependencia SET liberada_en = ? WHERE depende_de = ? AND liberada_en IS NULL').run(tx.o.ahora, previa.id);
  const pendientes = tx.db.prepare('SELECT COUNT(*) FROM dependencia WHERE ficha_id = ? AND liberada_en IS NULL').pluck();
  const suRevision = tx.db.prepare("SELECT vence_en FROM revision WHERE ficha_id = ? AND motivo = 'bloqueo' AND estado = 'activa'").pluck();
  const libres: number[] = [];
  for (const d of dependientes) {
    if (estaCerrada(d.estado)) continue;
    const nueva = cambiarFicha(tx, d, 'dependencia_liberada', {}, undefined, { despues: { ...comoPrevia(previa), como } });
    libres.push(d.numero);
    if (d.estado !== 'bloqueada' || (pendientes.get(d.id) as number) > 0) continue;
    const venceEn = suRevision.get(d.id) as string | undefined;
    if (venceEn !== undefined && venceEn > tx.o.ahora) ponerRevision(tx, nueva, 'bloqueo', tx.o.ahora);
  }
  return libres;
}
