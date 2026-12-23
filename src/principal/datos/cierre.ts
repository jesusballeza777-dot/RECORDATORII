import type Database from 'better-sqlite3';
import type { CierreDelDia, DecisionGuardada, FichaEnCierre } from '../../compartido/tipos';
import { opcionesDeCierre, type FotoDelDia, type MotivoEnCierre } from '../../dominio/cierre';
import { diaValido, hoyLocal, inicioDelDia, sumarDias } from '../../dominio/fechas';
import type { Lector } from './consultas';
import { ErrorOperacion } from './ejecutar';
import type { FilaFicha } from './filas';
import { hayPrioridades } from './prioridades';

// Cierre del dia (H03.7). Aqui solo se lee; las decisiones se guardan y se aplican en operaciones/cierre.ts.

const hayTabla = (db: Database.Database, nombre: string): boolean =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(nombre) !== undefined;
export const hayCierres = (db: Database.Database): boolean => hayTabla(db, 'cierre_diario');
export const hayAvanceDeCierre = (db: Database.Database): boolean => hayTabla(db, 'cierre_avance');

export const tituloDeFicha = (f: { titulo: string | null; texto_original: string }): string =>
  (f.titulo && f.titulo.trim() !== '' ? f.titulo : (f.texto_original.split('\n').find((x) => x.trim() !== '') ?? '').trim().slice(0, 120));

export interface PendienteDeCierre { ficha: FilaFicha; motivo: MotivoEnCierre }

/**
 * Lo que pide decision al cerrar un dia (flujo 7: «lo que quedo abierto y lo sin clasificar»):
 * 1. los resultados de ese dia que siguen abiertos; 2. lo propio (Lista o En curso) planeado ese dia;
 * 3. lo propio planeado antes y todavia abierto; 4. lo que sigue en la Bandeja. Cada ficha sale una vez.
 */
export function pendientesDelCierre(db: Database.Database, espacioId: string, fecha: string): PendienteDeCierre[] {
  const lista: PendienteDeCierre[] = [];
  const vistas = new Set<string>();
  const agregar = (fichas: FilaFicha[], motivo: (f: FilaFicha) => MotivoEnCierre): void => {
    for (const f of fichas) if (!vistas.has(f.id)) { vistas.add(f.id); lista.push({ ficha: f, motivo: motivo(f) }); }
  };
  if (hayPrioridades(db)) {
    agregar(db.prepare(`SELECT f.* FROM prioridad_dia p JOIN ficha f ON f.id = p.ficha_id
      WHERE p.espacio_id = ? AND p.fecha = ? AND f.estado NOT IN ('completada', 'cancelada') ORDER BY p.orden`).all(espacioId, fecha) as FilaFicha[], () => 'resultado');
  }
  agregar(db.prepare(`SELECT * FROM ficha WHERE espacio_id = ? AND estado IN ('lista', 'en_curso') AND plan_fecha IS NOT NULL AND plan_fecha <= ?
    ORDER BY (plan_fecha < ?), plan_fecha, numero`).all(espacioId, fecha, fecha) as FilaFicha[], (f) => (f.plan_fecha === fecha ? 'planeada' : 'atrasada'));
  agregar(db.prepare("SELECT * FROM ficha WHERE espacio_id = ? AND estado = 'bandeja' ORDER BY numero").all(espacioId) as FilaFicha[], () => 'bandeja');
  return lista;
}

/** La foto guardada de un dia cerrado, o null. */
export function cierreGuardado(db: Database.Database, espacioId: string, fecha: string): { cerradoEn: string; foto: FotoDelDia } | null {
  if (!hayCierres(db)) return null;
  const fila = db.prepare('SELECT foto, cerrado_en FROM cierre_diario WHERE espacio_id = ? AND fecha = ?').get(espacioId, fecha) as { foto: string; cerrado_en: string } | undefined;
  return fila ? { cerradoEn: fila.cerrado_en, foto: JSON.parse(fila.foto) as FotoDelDia } : null;
}

/** Las fichas completadas dentro de un dia local. */
export function hechasElDia(db: Database.Database, espacioId: string, fecha: string, zona: string): FilaFicha[] {
  return db.prepare(`SELECT * FROM ficha WHERE espacio_id = ? AND estado = 'completada' AND cerrada_en >= ? AND cerrada_en < ? ORDER BY cerrada_en, numero`)
    .all(espacioId, inicioDelDia(fecha, zona), inicioDelDia(sumarDias(fecha, 1), zona)) as FilaFicha[];
}

/** Un cierre a medias se ofrece terminar durante una semana; despues ya no se recuerda. */
export const DIAS_PARA_RETOMAR_UN_CIERRE = 7;

export function consultarCierre(l: Lector, ahora: string, pedida?: string): CierreDelDia {
  const hoy = hoyLocal(ahora, l.zona);
  let fecha = hoy;
  if (pedida !== undefined) { try { fecha = diaValido(pedida); } catch { throw new ErrorOperacion('FECHA_INVALIDA'); } }
  const disponible = hayCierres(l.db) && hayAvanceDeCierre(l.db);
  // «Salir antes conserva el avance»: si el cierre de un dia de la ultima semana quedo a medias, se ofrece terminarlo.
  const pendiente = !disponible ? undefined : l.db.prepare(`SELECT a.fecha, COUNT(*) AS decididas FROM cierre_avance a
    WHERE a.espacio_id = ? AND a.fecha < ? AND a.fecha >= ? AND a.fecha <> ?
      AND NOT EXISTS (SELECT 1 FROM cierre_diario c WHERE c.espacio_id = a.espacio_id AND c.fecha = a.fecha)
    GROUP BY a.fecha ORDER BY a.fecha DESC LIMIT 1`).get(l.espacioId, hoy, sumarDias(hoy, -DIAS_PARA_RETOMAR_UN_CIERRE), fecha) as { fecha: string; decididas: number } | undefined;
  const base = { ahora, hoy, zona: l.zona, fecha, disponible, aMedias: pendiente ?? null };
  const cerrado = cierreGuardado(l.db, l.espacioId, fecha);
  const hechas = hechasElDia(l.db, l.espacioId, fecha, l.zona).map((f) => ({ fichaId: f.id, numero: f.numero, titulo: tituloDeFicha(f) }));
  if (cerrado || !base.disponible || fecha > hoy) return { ...base, cerrado, fichas: [], decididas: 0, hechas };
  const guardadas = new Map((l.db.prepare(`SELECT a.ficha_id, a.datos, c.nombre AS contacto FROM cierre_avance a
    LEFT JOIN contacto c ON c.id = json_extract(a.datos, '$.contactoId') WHERE a.espacio_id = ? AND a.fecha = ?`).all(l.espacioId, fecha) as
    { ficha_id: string; datos: string; contacto: string | null }[]).map((a) => [a.ficha_id, a]));
  const fichas = pendientesDelCierre(l.db, l.espacioId, fecha).map(({ ficha: f, motivo }): FichaEnCierre => {
    const opciones = opcionesDeCierre(f.estado);
    const a = guardadas.get(f.id);
    const datos = a ? JSON.parse(a.datos) as DecisionGuardada : null;
    return {
      fichaId: f.id, numero: f.numero, version: f.version, titulo: tituloDeFicha(f), estado: f.estado, motivo, planFecha: f.plan_fecha ?? null,
      siguienteAccion: f.siguiente_accion ?? null, es360: (f.tarea360_tipo ?? null) !== null, opciones,
      // Una decision guardada que ya no aplica (la ficha cambio de estado) se vuelve a pedir.
      // Tambien la que mandaba la ficha a un dia que ya paso (se guardo el lunes «para el martes» y hoy es miercoles).
      decision: datos && opciones.includes(datos.tipo) && !(datos.tipo === 'reprogramar' && datos.planFecha < hoy)
        ? { ...datos, ...(datos.tipo === 'delegar' ? { contacto: a!.contacto } : {}) } : null,
    };
  });
  return { ...base, cerrado: null, fichas, decididas: fichas.filter((f) => f.decision !== null).length, hechas };
}

/** Para «Hoy»: si el dia ya se cerro y cuanto falta por decidir. */
export function estadoDelCierre(l: Lector, hoy: string): { cerradoEn: string | null; porDecidir: number; decididas: number } {
  if (!hayCierres(l.db) || !hayAvanceDeCierre(l.db)) return { cerradoEn: null, porDecidir: 0, decididas: 0 };
  const cerrado = cierreGuardado(l.db, l.espacioId, hoy);
  if (cerrado) return { cerradoEn: cerrado.cerradoEn, porDecidir: 0, decididas: 0 };
  const pendientes = pendientesDelCierre(l.db, l.espacioId, hoy);
  const guardadas = new Map((l.db.prepare('SELECT ficha_id, decision FROM cierre_avance WHERE espacio_id = ? AND fecha = ?').all(l.espacioId, hoy) as { ficha_id: string; decision: string }[])
    .map((a) => [a.ficha_id, a.decision]));
  const decididas = pendientes.filter((p) => { const d = guardadas.get(p.ficha.id); return d !== undefined && (opcionesDeCierre(p.ficha.estado) as string[]).includes(d); }).length;
  return { cerradoEn: null, porDecidir: pendientes.length - decididas, decididas };
}
