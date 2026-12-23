import type {
  CatalogoDeProveedores, Contacto, EtapaDeProveedor, ExpedienteDeProveedor, Proveedor, ProveedorResumen, Taller,
} from '../../compartido/tipos';
import { ETAPAS } from '../../dominio/expediente';
import { hoyLocal } from '../../dominio/fechas';
import type { Lector } from './consultas';
import { ErrorOperacion } from './ejecutar';

// Lecturas de F02: catalogo de proveedores y expediente (apartados 9 y 11.6, 11.7).

interface FilaProveedor {
  id: string; version: number; nombre: string; tipo: Proveedor['tipo']; abasto: Proveedor['abasto'];
  folio_360: string | null; activo: number; creado_en: string;
}
interface FilaContacto { id: string; proveedor_id: string | null; nombre: string; puesto: string | null; medio: Contacto['medio']; zona: string; activo: number }
interface FilaTaller { id: string; nombre: string; estado_mx: string; activo: number }
interface FilaEtapa { id: string; proveedor_id: string; clave: EtapaDeProveedor['clave']; situacion: EtapaDeProveedor['situacion']; motivo: string | null; resuelta_en: string | null }

const aProveedor = (p: FilaProveedor): Proveedor => ({
  id: p.id, version: p.version, nombre: p.nombre, tipo: p.tipo, abasto: p.abasto, folio360: p.folio_360,
  activo: p.activo === 1, creadoEn: p.creado_en,
});
const aContacto = (c: FilaContacto): Contacto => ({
  id: c.id, proveedorId: c.proveedor_id, nombre: c.nombre, puesto: c.puesto, medio: c.medio, zona: c.zona, activo: c.activo === 1,
});
const aTaller = (t: FilaTaller): Taller => ({ id: t.id, nombre: t.nombre, estadoMx: t.estado_mx, activo: t.activo === 1 });
const aEtapa = (e: FilaEtapa): EtapaDeProveedor => ({ id: e.id, clave: e.clave, situacion: e.situacion, motivo: e.motivo, resueltaEn: e.resuelta_en });
const enOrden = (etapas: FilaEtapa[]): EtapaDeProveedor[] =>
  [...etapas].sort((a, b) => ETAPAS.indexOf(a.clave) - ETAPAS.indexOf(b.clave)).map(aEtapa);
const momento = (l: Lector, ahora: string) => ({ ahora, hoy: hoyLocal(ahora, l.zona), zona: l.zona });

export function consultarProveedores(l: Lector, ahora: string): CatalogoDeProveedores {
  const proveedores = l.db.prepare('SELECT * FROM proveedor WHERE espacio_id = ? ORDER BY activo DESC, nombre_norm').all(l.espacioId) as FilaProveedor[];
  const etapas = l.db.prepare('SELECT e.* FROM etapa e JOIN proveedor p ON p.id = e.proveedor_id WHERE p.espacio_id = ?').all(l.espacioId) as FilaEtapa[];
  const contactos = l.db.prepare('SELECT * FROM contacto WHERE espacio_id = ? ORDER BY nombre').all(l.espacioId) as FilaContacto[];
  const cobertura = l.db.prepare(`SELECT pt.proveedor_id, pt.taller_id FROM proveedor_taller pt
    JOIN proveedor p ON p.id = pt.proveedor_id WHERE p.espacio_id = ?`).all(l.espacioId) as { proveedor_id: string; taller_id: string }[];
  const talleres = l.db.prepare('SELECT * FROM taller WHERE espacio_id = ? ORDER BY activo DESC, nombre').all(l.espacioId) as FilaTaller[];
  return {
    ...momento(l, ahora),
    proveedores: proveedores.map((p): ProveedorResumen => ({
      ...aProveedor(p),
      etapas: enOrden(etapas.filter((e) => e.proveedor_id === p.id)),
      contactos: contactos.filter((c) => c.proveedor_id === p.id && c.activo === 1).length,
      talleres: cobertura.filter((c) => c.proveedor_id === p.id).map((c) => c.taller_id),
    })),
    talleres: talleres.map(aTaller),
    internos: contactos.filter((c) => c.proveedor_id === null).map(aContacto),
  };
}

export function consultarProveedor(l: Lector, proveedorId: string, ahora: string): ExpedienteDeProveedor {
  const p = l.db.prepare('SELECT * FROM proveedor WHERE id = ? AND espacio_id = ?').get(proveedorId, l.espacioId) as FilaProveedor | undefined;
  if (!p) throw new ErrorOperacion('PROVEEDOR_NO_ENCONTRADO');
  return {
    ...momento(l, ahora),
    proveedor: aProveedor(p),
    etapas: enOrden(l.db.prepare('SELECT * FROM etapa WHERE proveedor_id = ?').all(p.id) as FilaEtapa[]),
    contactos: (l.db.prepare('SELECT * FROM contacto WHERE proveedor_id = ? ORDER BY activo DESC, nombre').all(p.id) as FilaContacto[]).map(aContacto),
    talleres: (l.db.prepare(`SELECT t.* FROM taller t JOIN proveedor_taller pt ON pt.taller_id = t.id
      WHERE pt.proveedor_id = ? ORDER BY t.nombre`).all(p.id) as FilaTaller[]).map(aTaller),
  };
}
