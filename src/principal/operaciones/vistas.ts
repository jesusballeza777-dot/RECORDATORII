import type { Entrada } from '../../compartido/esquemas';
import { TIPOS_DE_PROVEEDOR, type ResultadoVista } from '../../compartido/tipos';
import { faltaEnVista, filtroLimpio, type FiltroDeFichas, type VistaGuardada } from '../../dominio/filtros';
import { ErrorOperacion, nuevoId, type Tx } from '../datos/ejecutar';
import { CLAVE_DE_VISTAS, leerVistas } from '../datos/vistas';

function guardar(tx: Tx, vistas: VistaGuardada[]): void {
  tx.db.prepare(`INSERT INTO configuracion (espacio_id, clave, valor) VALUES (?, ?, ?)
    ON CONFLICT (espacio_id, clave) DO UPDATE SET valor = excluded.valor`).run(tx.o.espacioId, CLAVE_DE_VISTAS, JSON.stringify(vistas));
}

/** El filtro con nombres en vez de identificadores, para que el historial se lea aunque después cambien. */
function dicho(tx: Tx, f: FiltroDeFichas): Record<string, string> {
  const nombre = (tabla: 'proveedor' | 'taller' | 'contacto', id: string): string => {
    const hay = tx.db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(tabla) !== undefined;
    const n = hay ? tx.db.prepare(`SELECT nombre FROM ${tabla} WHERE id = ? AND espacio_id = ?`).pluck().get(id, tx.o.espacioId) as string | undefined : undefined;
    if (n === undefined) throw new ErrorOperacion('FILTRO_YA_NO_EXISTE');
    return n;
  };
  return {
    ...(f.proveedorId ? { proveedor: nombre('proveedor', f.proveedorId) } : {}),
    ...(f.tipo ? { tipo: f.tipo } : {}),
    ...(f.tallerId ? { taller: nombre('taller', f.tallerId) } : {}),
    ...(f.estado ? { estado: f.estado } : {}),
    ...(f.etapa ? { etapa: f.etapa } : {}),
    ...(f.personaId ? { persona: nombre('contacto', f.personaId) } : {}),
    ...(f.fecha ? { fecha: f.fecha } : {}),
    ...(f.tarea360 ? { tarea360: f.tarea360 } : {}),
  };
}

/**
 * guardarVista (H03.9): un filtro con nombre para una de las dos listas. Con vistaId cambia esa vista (nombre o filtro).
 * No toca ninguna ficha. Guardar lo mismo no escribe.
 */
export function guardarVista(tx: Tx, e: Entrada<'guardarVista'>): ResultadoVista {
  const vistas = leerVistas(tx.db, tx.o.espacioId);
  const filtro = filtroLimpio(e.filtro), nombre = e.nombre.trim();
  const falta = faltaEnVista({ id: e.vistaId ?? null, nombre, grupo: e.grupo, filtro }, vistas, TIPOS_DE_PROVEEDOR);
  if (falta) throw new ErrorOperacion(falta);
  const despues = dicho(tx, filtro);                                 // tambien comprueba que proveedor, taller y persona existan
  const previa = e.vistaId ? vistas.find((v) => v.id === e.vistaId)! : null;
  if (previa && previa.nombre === nombre && previa.grupo === e.grupo && JSON.stringify(previa.filtro) === JSON.stringify(filtro)) return { vistaId: previa.id, cambio: false };
  const vista: VistaGuardada = { id: previa?.id ?? nuevoId(), nombre, grupo: e.grupo, filtro };
  guardar(tx, previa ? vistas.map((v) => (v.id === previa.id ? vista : v)) : [...vistas, vista]);
  tx.evento({
    tipo: 'vista',
    antes: previa ? { nombre: previa.nombre, grupo: previa.grupo, filtro: dichoSinFallar(tx, previa.filtro) } : undefined,
    despues: { accion: previa ? 'cambiada' : 'guardada', nombre, grupo: e.grupo, filtro: despues },
  });
  return { vistaId: vista.id, cambio: true };
}

/** El filtro de una vista vieja puede nombrar algo que ya no está: se dice lo que se pueda. */
function dichoSinFallar(tx: Tx, f: FiltroDeFichas): Record<string, string> {
  try { return dicho(tx, f); } catch { return { ...(f.tipo ? { tipo: f.tipo } : {}), ...(f.estado ? { estado: f.estado } : {}), ...(f.etapa ? { etapa: f.etapa } : {}), ...(f.fecha ? { fecha: f.fecha } : {}), ...(f.tarea360 ? { tarea360: f.tarea360 } : {}) }; }
}

/** quitarVista (H03.9): quita una vista guardada. Las fichas no cambian. */
export function quitarVista(tx: Tx, e: Entrada<'quitarVista'>): ResultadoVista {
  const vistas = leerVistas(tx.db, tx.o.espacioId);
  const vista = vistas.find((v) => v.id === e.vistaId);
  if (!vista) throw new ErrorOperacion('VISTA_NO_ENCONTRADA');
  guardar(tx, vistas.filter((v) => v.id !== vista.id));
  tx.evento({ tipo: 'vista', antes: { nombre: vista.nombre, grupo: vista.grupo, filtro: dichoSinFallar(tx, vista.filtro) }, despues: { accion: 'quitada', nombre: vista.nombre, grupo: vista.grupo } });
  return { vistaId: vista.id, cambio: true };
}
