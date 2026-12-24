import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoProyecto, ResultadoVinculo, TipoDeDestino } from '../../compartido/tipos';
import { faltaEnProyecto, proyectoCerrado, proyectoLimpio, situacionPideMotivo, type DatosDeProyecto } from '../../dominio/proyectos';
import { nombreNormalizado } from '../../dominio/texto';
import { ErrorOperacion, nuevoId, type Tx } from '../datos/ejecutar';
import { hayPlan, objetivoDelEspacio } from '../datos/plan';
import { proyectoDelEspacio, type FilaProyecto } from '../datos/proyectos';

// Proyectos (F04, H04.4): trabajo agrupado con un fin, y los vinculos de las fichas con el plan.
// Nada se borra: un proyecto se termina o se cancela; un vinculo que se quita conserva su fecha.

const texto = (t: string | null | undefined): string | null => (t === null || t === undefined || t.trim() === '' ? null : t.trim());

function proyectoVigente(tx: Tx, id: string, version: number): FilaProyecto {
  const f = proyectoDelEspacio(tx.db, tx.o.espacioId, id);
  if (f.version !== version) throw new ErrorOperacion('CONFLICTO_VERSION');
  return f;
}

/** Lo que valida la regla y lo que solo sabe la base: nombre sin repetir entre los que siguen, y un objetivo que exista y no este archivado. */
function exigirProyecto(tx: Tx, p: DatosDeProyecto, objetivoId: string | null, propio: string | null, revisarObjetivo: boolean): string | null {
  const faltas = faltaEnProyecto(p);
  if (faltas.length > 0) throw new ErrorOperacion(faltas[0]!, { faltantes: faltas });
  const repetido = tx.db.prepare("SELECT id FROM proyecto WHERE espacio_id = ? AND nombre_norm = ? AND situacion IN ('activo','en_pausa') AND id <> ?")
    .get(tx.o.espacioId, nombreNormalizado(p.nombre), propio ?? '') as { id: string } | undefined;
  if (repetido) throw new ErrorOperacion('PROYECTO_REPETIDO');
  if (objetivoId === null) return null;
  const o = objetivoDelEspacio(tx.db, tx.o.espacioId, objetivoId);
  if (revisarObjetivo && o.archivado_en !== null) throw new ErrorOperacion('OBJETIVO_ARCHIVADO');
  return o.nombre;
}

const paraElHistorial = (p: DatosDeProyecto, objetivo: string | null): Record<string, unknown> =>
  ({ nombre: p.nombre, alcance: p.alcance, resultado: p.resultado, inicio: p.inicio, fin: p.fin, objetivo });

/** crearProyecto: nace activo. Puede decir a que objetivo sirve. */
export function crearProyecto(tx: Tx, e: Entrada<'crearProyecto'>): ResultadoProyecto {
  if (!hayPlan(tx.db)) throw new ErrorOperacion('NO_ENCONTRADA');
  const p = proyectoLimpio(e), objetivoId = e.objetivoId ?? null;
  const objetivo = exigirProyecto(tx, p, objetivoId, null, true);
  const id = nuevoId();
  tx.db.prepare(`INSERT INTO proyecto (id, espacio_id, nombre, nombre_norm, alcance, resultado, inicio, fin, objetivo_id, creado_en, actualizado_en) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, tx.o.espacioId, p.nombre, nombreNormalizado(p.nombre), p.alcance, p.resultado, p.inicio, p.fin, objetivoId, tx.o.ahora, tx.o.ahora);
  tx.evento({ tipo: 'proyecto', despues: { accion: 'creado', proyecto_id: id, ...(objetivoId ? { objetivo_id: objetivoId } : {}), ...paraElHistorial(p, objetivo) } });
  return { proyectoId: id, version: 1, cambio: true };
}

/** editarProyecto: cambia lo que llega. Un proyecto terminado o cancelado no se edita: primero se reabre. */
export function editarProyecto(tx: Tx, e: Entrada<'editarProyecto'>): ResultadoProyecto {
  const f = proyectoVigente(tx, e.proyectoId, e.version);
  if (proyectoCerrado(f.situacion)) throw new ErrorOperacion('PROYECTO_CERRADO');
  const p = proyectoLimpio({
    nombre: e.nombre ?? f.nombre, alcance: e.alcance === undefined ? f.alcance : e.alcance, resultado: e.resultado === undefined ? f.resultado : e.resultado,
    inicio: e.inicio === undefined ? f.inicio : e.inicio, fin: e.fin === undefined ? f.fin : e.fin,
  });
  const objetivoId = e.objetivoId === undefined ? f.objetivo_id : e.objetivoId;
  // El objetivo de siempre puede estar archivado; uno nuevo, no.
  const objetivo = exigirProyecto(tx, p, objetivoId, f.id, objetivoId !== f.objetivo_id);
  const objetivoAntes = f.objetivo_id === null ? null : objetivoDelEspacio(tx.db, tx.o.espacioId, f.objetivo_id).nombre;
  const antes = paraElHistorial({ nombre: f.nombre, alcance: f.alcance, resultado: f.resultado, inicio: f.inicio, fin: f.fin }, objetivoAntes);
  const despues = paraElHistorial(p, objetivo);
  const cambiados = Object.keys(despues).filter((k) => despues[k] !== antes[k]);
  if (cambiados.length === 0 && objetivoId === f.objetivo_id) return { proyectoId: f.id, version: f.version, cambio: false };
  tx.db.prepare('UPDATE proyecto SET nombre = ?, nombre_norm = ?, alcance = ?, resultado = ?, inicio = ?, fin = ?, objetivo_id = ?, version = ?, actualizado_en = ? WHERE id = ?')
    .run(p.nombre, nombreNormalizado(p.nombre), p.alcance, p.resultado, p.inicio, p.fin, objetivoId, f.version + 1, tx.o.ahora, f.id);
  const solo = (m: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(cambiados.map((k) => [k, m[k]]));
  // Si cambio de objetivo, el movimiento nombra tambien al que deja: asi sale en el historial de los dos.
  const deja = f.objetivo_id !== null && f.objetivo_id !== objetivoId ? { objetivo_id: f.objetivo_id } : {};
  tx.evento({ tipo: 'proyecto', antes: { ...solo(antes), ...deja }, despues: { accion: 'editado', proyecto_id: f.id, ...(objetivoId ? { objetivo_id: objetivoId } : {}), nombre: p.nombre, ...solo(despues) } });
  return { proyectoId: f.id, version: f.version + 1, cambio: true };
}

/**
 * cambiarSituacionDeProyecto: activo, en pausa, terminado o cancelado. Pausar y cancelar piden motivo. Sus fichas no se tocan:
 * cada una sigue en el estado que tenia. Reabrir exige que su nombre siga libre.
 */
export function cambiarSituacionDeProyecto(tx: Tx, e: Entrada<'cambiarSituacionDeProyecto'>): ResultadoProyecto {
  const f = proyectoVigente(tx, e.proyectoId, e.version);
  if (f.situacion === e.situacion) return { proyectoId: f.id, version: f.version, cambio: false };
  const motivo = texto(e.motivo);
  if (situacionPideMotivo(e.situacion) && motivo === null) throw new ErrorOperacion('FALTA_MOTIVO');
  if (proyectoCerrado(f.situacion) && !proyectoCerrado(e.situacion)) {
    exigirProyecto(tx, { nombre: f.nombre, alcance: f.alcance, resultado: f.resultado, inicio: f.inicio, fin: f.fin }, null, f.id, false);
  }
  const guardado = situacionPideMotivo(e.situacion) ? motivo : null;
  tx.db.prepare('UPDATE proyecto SET situacion = ?, motivo = ?, cerrado_en = ?, version = ?, actualizado_en = ? WHERE id = ?')
    .run(e.situacion, guardado, proyectoCerrado(e.situacion) ? tx.o.ahora : null, f.version + 1, tx.o.ahora, f.id);
  const abiertas = tx.db.prepare(`SELECT COUNT(DISTINCT v.ficha_id) FROM vinculo_plan v JOIN ficha x ON x.id = v.ficha_id
    WHERE v.proyecto_id = ? AND v.quitado_en IS NULL AND x.estado NOT IN ('completada','cancelada')`).pluck().get(f.id) as number;
  tx.evento({
    tipo: 'proyecto', ...(motivo ? { motivo } : {}), antes: { situacion: f.situacion },
    despues: { accion: 'situacion', proyecto_id: f.id, ...(f.objetivo_id ? { objetivo_id: f.objetivo_id } : {}), nombre: f.nombre, situacion: e.situacion, fichas_abiertas: abiertas },
  });
  return { proyectoId: f.id, version: f.version + 1, cambio: true };
}

// --- Vinculos: una ficha puede servir a un objetivo, a un hito o a un proyecto (a varios a la vez) ---

interface Destino { columna: 'objetivo_id' | 'hito_id' | 'proyecto_id'; nombre: string; de: string | null; abierto: boolean; objetivoId: string | null; proyectoId: string | null }

function leerDestino(tx: Tx, tipo: TipoDeDestino, id: string): Destino {
  if (!hayPlan(tx.db)) throw new ErrorOperacion('NO_ENCONTRADA');
  if (tipo === 'objetivo') {
    const o = objetivoDelEspacio(tx.db, tx.o.espacioId, id);
    return { columna: 'objetivo_id', nombre: o.nombre, de: null, abierto: o.archivado_en === null, objetivoId: o.id, proyectoId: null };
  }
  if (tipo === 'hito') {
    const h = tx.db.prepare(`SELECT h.nombre, o.id AS objetivo_id, o.nombre AS objetivo, o.archivado_en FROM hito h JOIN objetivo o ON o.id = h.objetivo_id
      WHERE h.id = ? AND o.espacio_id = ? AND h.quitado_en IS NULL`).get(id, tx.o.espacioId) as { nombre: string; objetivo_id: string; objetivo: string; archivado_en: string | null } | undefined;
    if (!h) throw new ErrorOperacion('HITO_NO_ENCONTRADO');
    return { columna: 'hito_id', nombre: h.nombre, de: h.objetivo, abierto: h.archivado_en === null, objetivoId: h.objetivo_id, proyectoId: null };
  }
  const p = proyectoDelEspacio(tx.db, tx.o.espacioId, id);
  return { columna: 'proyecto_id', nombre: p.nombre, de: null, abierto: !proyectoCerrado(p.situacion), objetivoId: p.objetivo_id, proyectoId: p.id };
}

function fichaDelEspacio(tx: Tx, fichaId: string): { id: string; numero: number } {
  const f = tx.db.prepare('SELECT id, numero FROM ficha WHERE id = ? AND espacio_id = ?').get(fichaId, tx.o.espacioId) as { id: string; numero: number } | undefined;
  if (!f) throw new ErrorOperacion('NO_ENCONTRADA');
  return f;
}

const eventoDeVinculo = (tx: Tx, accion: 'vinculada' | 'desvinculada', f: { id: string; numero: number }, tipo: TipoDeDestino, d: Destino): void => {
  tx.evento({
    fichaId: f.id, tipo: 'vinculo_plan',
    despues: { accion, destino: tipo, nombre: d.nombre, de: d.de, numero: f.numero, ...(d.objetivoId && tipo !== 'proyecto' ? { objetivo_id: d.objetivoId } : {}), ...(d.proyectoId ? { proyecto_id: d.proyectoId } : {}) },
  });
};

/** vincularFicha: la ficha pasa a contar para ese objetivo, hito o proyecto. Vincular dos veces no escribe nada. La ficha no cambia. */
export function vincularFicha(tx: Tx, e: Entrada<'vincularFicha'>): ResultadoVinculo {
  const f = fichaDelEspacio(tx, e.fichaId), d = leerDestino(tx, e.destino.tipo, e.destino.id);
  const ya = tx.db.prepare(`SELECT id FROM vinculo_plan WHERE ficha_id = ? AND ${d.columna} = ? AND quitado_en IS NULL`).get(f.id, e.destino.id) as { id: string } | undefined;
  if (ya) return { fichaId: f.id, cambio: false };
  if (!d.abierto) throw new ErrorOperacion(e.destino.tipo === 'proyecto' ? 'PROYECTO_CERRADO' : 'OBJETIVO_ARCHIVADO');
  tx.db.prepare(`INSERT INTO vinculo_plan (id, espacio_id, ficha_id, ${d.columna}, creado_en) VALUES (?,?,?,?,?)`).run(nuevoId(), tx.o.espacioId, f.id, e.destino.id, tx.o.ahora);
  eventoDeVinculo(tx, 'vinculada', f, e.destino.tipo, d);
  return { fichaId: f.id, cambio: true };
}

/** desvincularFicha: deja de contar ahi. El vinculo no se borra: queda con la fecha en que se quito. */
export function desvincularFicha(tx: Tx, e: Entrada<'desvincularFicha'>): ResultadoVinculo {
  const f = fichaDelEspacio(tx, e.fichaId), d = leerDestino(tx, e.destino.tipo, e.destino.id);
  const ya = tx.db.prepare(`SELECT id FROM vinculo_plan WHERE ficha_id = ? AND ${d.columna} = ? AND quitado_en IS NULL`).get(f.id, e.destino.id) as { id: string } | undefined;
  if (!ya) return { fichaId: f.id, cambio: false };
  tx.db.prepare('UPDATE vinculo_plan SET quitado_en = ? WHERE id = ?').run(tx.o.ahora, ya.id);
  eventoDeVinculo(tx, 'desvinculada', f, e.destino.tipo, d);
  return { fichaId: f.id, cambio: true };
}
