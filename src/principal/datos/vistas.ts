import type Database from 'better-sqlite3';
import type { FiltrosDeLista } from '../../compartido/tipos';
import { filtroLimpio, type FichaFiltrable, type GrupoFiltrable, type VistaGuardada } from '../../dominio/filtros';
import { hoyLocal } from '../../dominio/fechas';
import type { FilaFicha } from './filas';

// Filtros y vistas guardadas (H03.9). Las vistas viven en la configuracion del espacio (clave «vistas»): no hacen falta tablas nuevas.
export const CLAVE_DE_VISTAS = 'vistas';
const hayTabla = (db: Database.Database, nombre: string): boolean =>
  db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(nombre) !== undefined;

/** Las vistas guardadas, en el orden en que se crearon. Lo ilegible se ignora. */
export function leerVistas(db: Database.Database, espacioId: string): VistaGuardada[] {
  const texto = db.prepare('SELECT valor FROM configuracion WHERE espacio_id = ? AND clave = ?').pluck().get(espacioId, CLAVE_DE_VISTAS) as string | undefined;
  if (texto === undefined) return [];
  try {
    const lista: unknown = JSON.parse(texto);
    if (!Array.isArray(lista)) return [];
    return lista.flatMap((v: unknown): VistaGuardada[] => {
      const x = v as { id?: unknown; nombre?: unknown; grupo?: unknown; filtro?: unknown };
      if (typeof x?.id !== 'string' || typeof x.nombre !== 'string' || (x.grupo !== 'abiertas' && x.grupo !== 'cerradas') || typeof x.filtro !== 'object' || x.filtro === null) return [];
      return [{ id: x.id, nombre: x.nombre, grupo: x.grupo, filtro: filtroLimpio(x.filtro as Record<string, unknown>) }];
    });
  } catch { return []; }
}

/**
 * Lo que la lista necesita para filtrar: de cada ficha, su proveedor, etapa, taller, personas a las que se les pidió algo
 * y su día; y las opciones que tiene sentido ofrecer (solo lo que aparece en esas fichas), con su nombre.
 */
export function filtrosDeLista(db: Database.Database, espacioId: string, filas: readonly FilaFicha[], grupo: GrupoFiltrable, zona: string): FiltrosDeLista {
  const conProveedores = hayTabla(db, 'proveedor') && hayTabla(db, 'solicitud');
  const personasDe = new Map<string, string[]>();
  const nombreDePersona = new Map<string, string>();
  if (conProveedores) {
    for (const s of db.prepare(`SELECT s.ficha_id, s.contacto_id, c.nombre FROM solicitud s JOIN contacto c ON c.id = s.contacto_id JOIN ficha f ON f.id = s.ficha_id
      WHERE f.espacio_id = ? AND s.estado <> 'descartada' ORDER BY s.creada_en`).all(espacioId) as { ficha_id: string; contacto_id: string; nombre: string }[]) {
      personasDe.set(s.ficha_id, [...(personasDe.get(s.ficha_id) ?? []), s.contacto_id]);
      nombreDePersona.set(s.contacto_id, s.nombre);
    }
  }
  const tipoDe = new Map<string, string | null>(!conProveedores ? []
    : (db.prepare('SELECT id, tipo FROM proveedor WHERE espacio_id = ?').all(espacioId) as { id: string; tipo: string | null }[]).map((p) => [p.id, p.tipo]));
  const porFicha: Record<string, FichaFiltrable> = {};
  for (const f of filas) {
    porFicha[f.id] = {
      estado: f.estado, proveedorId: f.proveedor_id ?? null, tipoDeProveedor: f.proveedor_id ? tipoDe.get(f.proveedor_id) ?? null : null,
      etapaClave: f.etapa_clave ?? null, tallerId: f.taller_id ?? null,
      personas: personasDe.get(f.id) ?? [],
      dia: grupo === 'abiertas' ? f.plan_fecha : f.cerrada_en ? hoyLocal(f.cerrada_en, zona) : null,
      tarea360: f.tarea360_tipo ? { tipo: f.tarea360_tipo, folio: f.tarea360_folio ?? null } : null,
    };
  }
  const usados = (campo: 'proveedorId' | 'tallerId'): Set<string> => new Set(Object.values(porFicha).flatMap((x) => (x[campo] ? [x[campo]!] : [])));
  const nombres = (tabla: 'proveedor' | 'taller', ids: Set<string>): { id: string; nombre: string }[] => (!conProveedores || ids.size === 0 ? []
    : (db.prepare(`SELECT id, nombre FROM ${tabla} WHERE espacio_id = ? ORDER BY nombre`).all(espacioId) as { id: string; nombre: string }[]).filter((x) => ids.has(x.id)));
  const personasUsadas = new Set(Object.values(porFicha).flatMap((x) => x.personas));
  return {
    porFicha,
    proveedores: nombres('proveedor', usados('proveedorId')),
    talleres: nombres('taller', usados('tallerId')),
    personas: [...personasUsadas].map((id) => ({ id, nombre: nombreDePersona.get(id) ?? '' })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
    vistas: leerVistas(db, espacioId).filter((v) => v.grupo === grupo),
  };
}
