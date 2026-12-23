// Filtros y vistas guardadas de las listas de fichas (H03.9). Sin Electron, sin base, sin reloj.
import { ETAPAS } from './expediente';
import { sumarDias } from './fechas';

export type GrupoFiltrable = 'abiertas' | 'cerradas';
/** Por tarea del 360: uno de sus tipos, «hecha sin folio» (R16) o «sin tarea del 360». */
export const TAREAS_DE_FILTRO = ['alta_proveedor', 'autorizar_compra', 'programar_pago', 'sin_folio', 'sin_tarea'] as const;
export type TareaDeFiltro = (typeof TAREAS_DE_FILTRO)[number];
/** Por fecha: en Pendientes es el día planeado; en Archivo, el día en que se cerró. */
export const FECHAS_DE_FILTRO = { abiertas: ['hoy', 'atrasadas', 'proximos7', 'sin_fecha'], cerradas: ['hoy', 'ultimos7', 'ultimos30'] } as const;
export type FechaDeFiltro = (typeof FECHAS_DE_FILTRO)[GrupoFiltrable][number];
export const ESTADOS_DE_FILTRO = { abiertas: ['lista', 'en_curso', 'en_espera', 'bloqueada', 'por_validar'], cerradas: ['completada', 'cancelada'] } as const;
/**
 * Los siete filtros del 16.5, en su orden: proveedor, tipo (qué vende el proveedor, como en el tablero), taller, estado, etapa,
 * persona y fecha. El octavo, la tarea del 360, absorbe el filtro «360 sin folio» de H03.2.
 */
export const CAMPOS_DE_FILTRO = ['proveedorId', 'tipo', 'tallerId', 'estado', 'etapa', 'personaId', 'fecha', 'tarea360'] as const;
export type CampoDeFiltro = (typeof CAMPOS_DE_FILTRO)[number];
export interface FiltroDeFichas {
  proveedorId?: string; tipo?: string; tallerId?: string; estado?: string; etapa?: string; personaId?: string; fecha?: FechaDeFiltro; tarea360?: TareaDeFiltro;
}

/** Lo que se necesita saber de una ficha para filtrarla. dia: el planeado (Pendientes) o el de cierre (Archivo). */
export interface FichaFiltrable {
  estado: string; proveedorId: string | null; tipoDeProveedor: string | null; etapaClave: string | null; tallerId: string | null;
  personas: readonly string[]; dia: string | null; tarea360: { tipo: string; folio: string | null } | null;
}

/** Solo los filtros puestos, en su orden. Un valor vacío es «sin filtro». */
export function filtroLimpio(x: Readonly<Record<string, unknown>> | null | undefined): FiltroDeFichas {
  const limpio: Record<string, string> = {};
  for (const campo of CAMPOS_DE_FILTRO) {
    const v = x?.[campo];
    if (typeof v === 'string' && v.trim() !== '') limpio[campo] = v;
  }
  return limpio as FiltroDeFichas;
}
export const cuantosFiltros = (x: FiltroDeFichas): number => Object.keys(filtroLimpio(x as Record<string, unknown>)).length;
export const mismoFiltro = (a: FiltroDeFichas, b: FiltroDeFichas): boolean =>
  JSON.stringify(filtroLimpio(a as Record<string, unknown>)) === JSON.stringify(filtroLimpio(b as Record<string, unknown>));

function cumpleFecha(dia: string | null, fecha: FechaDeFiltro, hoy: string): boolean {
  if (fecha === 'sin_fecha') return dia === null;
  if (dia === null) return false;
  if (fecha === 'hoy') return dia === hoy;
  if (fecha === 'atrasadas') return dia < hoy;
  if (fecha === 'proximos7') return dia >= hoy && dia <= sumarDias(hoy, 7);
  return dia <= hoy && dia >= sumarDias(hoy, fecha === 'ultimos7' ? -6 : -29);
}

/** true si la ficha pasa todos los filtros puestos. Sin filtros, pasan todas. */
export function cumpleFiltro(f: FichaFiltrable, x: FiltroDeFichas, hoy: string): boolean {
  if (x.proveedorId && f.proveedorId !== x.proveedorId) return false;
  if (x.tallerId && f.tallerId !== x.tallerId) return false;
  if (x.estado && f.estado !== x.estado) return false;
  if (x.etapa && f.etapaClave !== x.etapa) return false;
  if (x.personaId && !f.personas.includes(x.personaId)) return false;
  if (x.tipo && f.tipoDeProveedor !== x.tipo) return false;
  if (x.tarea360 === 'sin_tarea' && f.tarea360 !== null) return false;
  if (x.tarea360 === 'sin_folio' && (f.tarea360 === null || Boolean(f.tarea360.folio))) return false;
  if (x.tarea360 && x.tarea360 !== 'sin_tarea' && x.tarea360 !== 'sin_folio' && f.tarea360?.tipo !== x.tarea360) return false;
  if (x.fecha && !cumpleFecha(f.dia, x.fecha, hoy)) return false;
  return true;
}

/**
 * Un filtro que esa lista no puede tener: un estado o una fecha de la otra lista, una etapa, una tarea o un tipo que no existen.
 * tipos: lo que un proveedor puede vender (lo fija el catálogo, no esta regla).
 */
export function faltaEnFiltro(x: FiltroDeFichas, grupo: GrupoFiltrable, tipos: readonly string[]): string | null {
  if (x.estado !== undefined && !(ESTADOS_DE_FILTRO[grupo] as readonly string[]).includes(x.estado)) return 'FILTRO_INVALIDO';
  if (x.fecha !== undefined && !(FECHAS_DE_FILTRO[grupo] as readonly string[]).includes(x.fecha)) return 'FILTRO_INVALIDO';
  if (x.tarea360 !== undefined && !(TAREAS_DE_FILTRO as readonly string[]).includes(x.tarea360)) return 'FILTRO_INVALIDO';
  if (x.tarea360 === 'sin_folio' && grupo === 'cerradas') return 'FILTRO_INVALIDO';        // en el Archivo no queda nada sin folio (R16)
  if (x.tipo !== undefined && !tipos.includes(x.tipo)) return 'FILTRO_INVALIDO';
  if (x.etapa !== undefined && !(ETAPAS as readonly string[]).includes(x.etapa)) return 'FILTRO_INVALIDO';
  return null;
}

// --- Vistas guardadas: un filtro con nombre, para volver a él de un toque.
export const MAXIMO_DE_VISTAS = 12, LARGO_DE_NOMBRE_DE_VISTA = 40;
export interface VistaGuardada { id: string; nombre: string; grupo: GrupoFiltrable; filtro: FiltroDeFichas }
const igualSinMayusculas = (a: string, b: string): boolean => a.trim().toLocaleLowerCase('es') === b.trim().toLocaleLowerCase('es');

/** Lo que no deja guardar una vista. id presente = se está cambiando esa vista. */
export function faltaEnVista(v: { id?: string | null; nombre: string; grupo: GrupoFiltrable; filtro: FiltroDeFichas }, existentes: readonly VistaGuardada[], tipos: readonly string[]): string | null {
  const nombre = v.nombre.trim();
  if (nombre === '') return 'FALTA_NOMBRE_DE_VISTA';
  if (nombre.length > LARGO_DE_NOMBRE_DE_VISTA) return 'NOMBRE_DE_VISTA_LARGO';
  if (cuantosFiltros(v.filtro) === 0) return 'FILTRO_VACIO';
  const falta = faltaEnFiltro(v.filtro, v.grupo, tipos);
  if (falta) return falta;
  if (v.id && !existentes.some((x) => x.id === v.id)) return 'VISTA_NO_ENCONTRADA';
  if (existentes.some((x) => x.id !== v.id && x.grupo === v.grupo && igualSinMayusculas(x.nombre, nombre))) return 'VISTA_REPETIDA';
  if (!v.id && existentes.length >= MAXIMO_DE_VISTAS) return 'MAXIMO_DE_VISTAS';
  return null;
}
