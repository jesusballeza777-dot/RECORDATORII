import type { AvanceDeProveedores, EtapaDeAvance, ProveedorConAvance } from '../../compartido/tipos';
import { avanceDeProveedor, resumenDeEtapa, type CambioDeEtapa } from '../../dominio/avanceDeEtapas';
import { ETAPAS, type Etapa, type Situacion } from '../../dominio/expediente';
import { diasDeUnDiaAOtro, hoyLocal } from '../../dominio/fechas';
import type { Lector } from './consultas';

// Avance de proveedores por etapa (F05, H05.2). «Usa el historial; no pide captura extra»: se lee de los renglones
// que resolverEtapa ya deja en el historial. Aqui solo se LEE: nada se guarda.

interface FilaProveedor { id: string; nombre: string; tipo: string | null; creado_en: string }
interface FilaCambio { proveedor_id: string; etapa: Etapa; situacion: Situacion; ocurrido_en: string }
interface FilaEtapa { proveedor_id: string; clave: Etapa; situacion: Situacion; motivo: string | null }

export function consultarAvanceDeProveedores(l: Lector, ahora: string): AvanceDeProveedores {
  const c = { ahora, zona: l.zona }, hoy = hoyLocal(ahora, l.zona);
  const filas = l.db.prepare('SELECT id, nombre, tipo, creado_en FROM proveedor WHERE espacio_id = ? AND activo = 1 ORDER BY nombre_norm')
    .all(l.espacioId) as FilaProveedor[];
  const inactivos = l.db.prepare('SELECT COUNT(*) FROM proveedor WHERE espacio_id = ? AND activo = 0').pluck().get(l.espacioId) as number;
  const cambios = l.db.prepare(`SELECT json_extract(despues, '$.proveedor_id') AS proveedor_id, json_extract(despues, '$.etapa') AS etapa,
      json_extract(despues, '$.situacion') AS situacion, ocurrido_en
    FROM evento WHERE espacio_id = ? AND tipo = 'etapa' AND json_valid(despues) AND json_extract(despues, '$.proveedor_id') IS NOT NULL ORDER BY id`)
    .all(l.espacioId) as FilaCambio[];
  const hoyEstan = l.db.prepare(`SELECT e.proveedor_id, e.clave, e.situacion, e.motivo FROM etapa e JOIN proveedor p ON p.id = e.proveedor_id
    WHERE p.espacio_id = ? AND p.activo = 1`).all(l.espacioId) as FilaEtapa[];

  const porProveedor = new Map<string, Partial<Record<Etapa, CambioDeEtapa[]>>>();
  for (const x of cambios) {
    if (!ETAPAS.includes(x.etapa)) continue;
    const suyo = porProveedor.get(x.proveedor_id) ?? {};
    (suyo[x.etapa] ??= []).push({ situacion: x.situacion, ocurridoEn: x.ocurrido_en });
    porProveedor.set(x.proveedor_id, suyo);
  }
  const actual = new Map(hoyEstan.map((x) => [`${x.proveedor_id}:${x.clave}`, x]));

  const proveedores: ProveedorConAvance[] = filas.map((p) => {
    const suyo = porProveedor.get(p.id) ?? {};
    // El expediente manda: si el historial no terminara en la situacion que hoy tiene la etapa, se agrega ese paso con la hora
    // de la lectura (0 dias). Por las operaciones del programa no puede pasar; es para no enseñar dos cosas distintas.
    for (const e of ETAPAS) {
      const hoyEsta = actual.get(`${p.id}:${e}`)?.situacion ?? 'sin_iniciar', ultimo = suyo[e]?.at(-1)?.situacion ?? 'sin_iniciar';
      if (hoyEsta !== ultimo) (suyo[e] ??= []).push({ situacion: hoyEsta, ocurridoEn: ahora });
    }
    const etapas: EtapaDeAvance[] = avanceDeProveedor(p.creado_en, suyo, c).map((a) => ({
      etapa: a.etapa, situacion: a.situacion, desde: a.desde, diasEnLaActual: a.diasEnLaActual, dias: a.dias, cambios: a.cambios,
      motivo: a.situacion === 'detenida' || a.situacion === 'no_aplica' ? actual.get(`${p.id}:${a.etapa}`)?.motivo ?? null : null,
    }));
    const alta = hoyLocal(p.creado_en, l.zona);
    return { proveedorId: p.id, nombre: p.nombre, tipo: p.tipo as ProveedorConAvance['tipo'], alta, diasDeAlta: Math.max(0, diasDeUnDiaAOtro(alta, hoy)), etapas };
  });

  const resumen = ETAPAS.map((e, i) => {
    const r = resumenDeEtapa(e, proveedores.map((p) => ({ ...p.etapas[i]!, tramos: [] })));
    return { etapa: r.etapa, cuentas: r.cuentas, logradas: r.logradas, aplican: r.aplican, pb: r.pb, detenidaMasVieja: r.detenidaMasVieja };
  });
  return { ahora, hoy, zona: l.zona, proveedores, resumen, inactivos };
}
