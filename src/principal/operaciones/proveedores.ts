import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoGuardarContacto, ResultadoGuardarProveedor, ResultadoGuardarTaller } from '../../compartido/tipos';
import { ETAPAS } from '../../dominio/expediente';
import { zonaValida } from '../../dominio/fechas';
import { nombreNormalizado } from '../../dominio/texto';
import { ErrorOperacion, nuevoId, type Tx } from '../datos/ejecutar';

// Catalogos de F02 (H02.1): proveedor, contacto, taller y cobertura. Apartados 9.4 y 14.2.

interface FilaProveedor {
  id: string; version: number; nombre: string; nombre_norm: string; tipo: string | null; abasto: string | null;
  folio_360: string | null; activo: number;
}
export function proveedorDelEspacio(tx: Pick<Tx, 'db' | 'o'>, id: string): FilaProveedor {
  const p = tx.db.prepare('SELECT * FROM proveedor WHERE id = ? AND espacio_id = ?').get(id, tx.o.espacioId) as FilaProveedor | undefined;
  if (!p) throw new ErrorOperacion('PROVEEDOR_NO_ENCONTRADO');
  return p;
}
const vacioANulo = (t: string | null | undefined): string | null => (t === null || t === undefined || t === '' ? null : t);

/** guardarProveedor (14.2): nombre sin repetir; al crearlo nace con sus seis etapas sin iniciar. */
export function guardarProveedor(tx: Tx, e: Entrada<'guardarProveedor'>): ResultadoGuardarProveedor {
  const norma = nombreNormalizado(e.nombre);
  // 9.4: se compara sin acentos, mayusculas ni espacios dobles. Si coincide, la pantalla ofrece abrir el existente.
  const igual = tx.db.prepare('SELECT id, nombre FROM proveedor WHERE espacio_id = ? AND nombre_norm = ?')
    .get(tx.o.espacioId, norma) as { id: string; nombre: string } | undefined;
  if (igual && igual.id !== e.proveedorId) throw new ErrorOperacion('PROVEEDOR_REPETIDO', { proveedorId: igual.id, nombre: igual.nombre });

  if (e.proveedorId === undefined) {
    const id = nuevoId();
    tx.db.prepare(`INSERT INTO proveedor (id, espacio_id, nombre, nombre_norm, tipo, abasto, folio_360, activo, creado_en)
      VALUES (?,?,?,?,?,?,?,?,?)`).run(id, tx.o.espacioId, e.nombre, norma, e.tipo ?? null, e.abasto ?? null,
      vacioANulo(e.folio360), e.activo === false ? 0 : 1, tx.o.ahora);
    const etapa = tx.db.prepare('INSERT INTO etapa (id, proveedor_id, clave) VALUES (?,?,?)');
    for (const clave of ETAPAS) etapa.run(nuevoId(), id, clave);
    // El historial guarda tambien lo opcional que se haya escrito al darlo de alta.
    tx.evento({
      tipo: 'proveedor',
      despues: {
        proveedor_id: id, proveedor: e.nombre, nombre: e.nombre,
        ...(e.tipo ? { tipo: e.tipo } : {}), ...(e.abasto ? { abasto: e.abasto } : {}),
        ...(vacioANulo(e.folio360) ? { folio_360: vacioANulo(e.folio360) } : {}), ...(e.activo === false ? { activo: 0 } : {}),
      },
    });
    return { proveedorId: id, version: 1 };
  }

  const p = proveedorDelEspacio(tx, e.proveedorId);
  if (e.version === undefined) throw new ErrorOperacion('ENTRADA_INVALIDA');
  if (p.version !== e.version) throw new ErrorOperacion('CONFLICTO_VERSION', { versionActual: p.version });
  const nuevo = {
    nombre: e.nombre,
    tipo: e.tipo === undefined ? p.tipo : e.tipo,
    abasto: e.abasto === undefined ? p.abasto : e.abasto,
    folio_360: e.folio360 === undefined ? p.folio_360 : vacioANulo(e.folio360),
    activo: e.activo === undefined ? p.activo : (e.activo ? 1 : 0),
  };
  const claves = (Object.keys(nuevo) as (keyof typeof nuevo)[]).filter((k) => nuevo[k] !== p[k]);
  if (claves.length === 0) return { proveedorId: p.id, version: p.version };
  tx.db.prepare(`UPDATE proveedor SET nombre = ?, nombre_norm = ?, tipo = ?, abasto = ?, folio_360 = ?, activo = ?, version = version + 1
    WHERE id = ?`).run(nuevo.nombre, norma, nuevo.tipo, nuevo.abasto, nuevo.folio_360, nuevo.activo, p.id);
  tx.evento({
    tipo: 'proveedor',
    antes: Object.fromEntries(claves.map((k) => [k, p[k]])),
    despues: { proveedor_id: p.id, proveedor: nuevo.nombre, ...Object.fromEntries(claves.map((k) => [k, nuevo[k]])) },
  });
  return { proveedorId: p.id, version: p.version + 1 };
}

/** guardarContacto (14.2): de un proveedor o interno, con SU zona horaria (R19). Un contacto nunca recibe acceso. */
export function guardarContacto(tx: Tx, e: Entrada<'guardarContacto'>): ResultadoGuardarContacto {
  if (!zonaValida(e.zona)) throw new ErrorOperacion('ZONA_INVALIDA');
  const deQuien = e.proveedorId === null ? null : proveedorDelEspacio(tx, e.proveedorId).nombre;
  const datos = [e.proveedorId, e.nombre, vacioANulo(e.puesto), e.medio ?? null, e.zona, e.activo === false ? 0 : 1] as const;
  const despues = { proveedor_id: e.proveedorId, proveedor: deQuien, nombre: e.nombre, puesto: vacioANulo(e.puesto), medio: e.medio ?? null, zona: e.zona, activo: e.activo !== false };

  if (e.contactoId === undefined) {
    const id = nuevoId();
    tx.db.prepare('INSERT INTO contacto (id, espacio_id, proveedor_id, nombre, puesto, medio, zona, activo) VALUES (?,?,?,?,?,?,?,?)')
      .run(id, tx.o.espacioId, ...datos);
    tx.evento({ tipo: 'contacto', despues: { contacto_id: id, ...despues } });
    return { contactoId: id };
  }
  const c = tx.db.prepare('SELECT * FROM contacto WHERE id = ? AND espacio_id = ?').get(e.contactoId, tx.o.espacioId) as
    { id: string; proveedor_id: string | null; nombre: string; puesto: string | null; medio: string | null; zona: string; activo: number } | undefined;
  if (!c) throw new ErrorOperacion('CONTACTO_NO_ENCONTRADO');
  // Un contacto no cambia de proveedor: sus solicitudes quedarian en el expediente equivocado.
  if (c.proveedor_id !== e.proveedorId) throw new ErrorOperacion('ENTRADA_INVALIDA');
  // Lo que no llega se conserva (editar el nombre no reactiva a nadie) y guardar sin cambios no deja movimiento.
  const antes = { nombre: c.nombre, puesto: c.puesto, medio: c.medio, zona: c.zona, activo: c.activo === 1 };
  const nuevo = { nombre: e.nombre, puesto: vacioANulo(e.puesto), medio: e.medio ?? null, zona: e.zona, activo: e.activo === undefined ? antes.activo : e.activo };
  const claves = (Object.keys(nuevo) as (keyof typeof nuevo)[]).filter((k) => nuevo[k] !== antes[k]);
  if (claves.length === 0) return { contactoId: c.id };
  tx.db.prepare('UPDATE contacto SET nombre = ?, puesto = ?, medio = ?, zona = ?, activo = ? WHERE id = ?')
    .run(nuevo.nombre, nuevo.puesto, nuevo.medio, nuevo.zona, nuevo.activo ? 1 : 0, c.id);
  tx.evento({
    tipo: 'contacto',
    antes: Object.fromEntries(claves.map((k) => [k, antes[k]])),
    despues: { contacto_id: c.id, proveedor_id: e.proveedorId, proveedor: deQuien, nombre: nuevo.nombre, ...Object.fromEntries(claves.map((k) => [k, nuevo[k]])) },
  });
  return { contactoId: c.id };
}

/**
 * guardarTaller: el apartado 14.2 no trae operacion para dar de alta talleres y H02.1 pide el catalogo.
 * Se agrega esta, con la misma forma que las demas (decision anotada en ESTADO.md).
 */
export function guardarTaller(tx: Tx, e: Entrada<'guardarTaller'>): ResultadoGuardarTaller {
  const igual = tx.db.prepare('SELECT id FROM taller WHERE espacio_id = ? AND plano(nombre) = plano(?)').get(tx.o.espacioId, e.nombre) as { id: string } | undefined;
  if (igual && igual.id !== e.tallerId) throw new ErrorOperacion('TALLER_REPETIDO', { tallerId: igual.id });
  if (e.tallerId === undefined) {
    const id = nuevoId();
    tx.db.prepare('INSERT INTO taller (id, espacio_id, nombre, estado_mx, activo) VALUES (?,?,?,?,?)')
      .run(id, tx.o.espacioId, e.nombre, e.estadoMx, e.activo === false ? 0 : 1);
    tx.evento({ tipo: 'taller', despues: { taller_id: id, nombre: e.nombre, estado_mx: e.estadoMx, ...(e.activo === false ? { activo: false } : {}) } });
    return { tallerId: id };
  }
  const t = tx.db.prepare('SELECT * FROM taller WHERE id = ? AND espacio_id = ?').get(e.tallerId, tx.o.espacioId) as
    { id: string; nombre: string; estado_mx: string; activo: number } | undefined;
  if (!t) throw new ErrorOperacion('TALLER_NO_ENCONTRADO');
  const antes = { nombre: t.nombre, estado_mx: t.estado_mx, activo: t.activo === 1 };
  const nuevo = { nombre: e.nombre, estado_mx: e.estadoMx, activo: e.activo === undefined ? antes.activo : e.activo };
  const claves = (Object.keys(nuevo) as (keyof typeof nuevo)[]).filter((k) => nuevo[k] !== antes[k]);
  if (claves.length === 0) return { tallerId: t.id };
  tx.db.prepare('UPDATE taller SET nombre = ?, estado_mx = ?, activo = ? WHERE id = ?').run(nuevo.nombre, nuevo.estado_mx, nuevo.activo ? 1 : 0, t.id);
  tx.evento({
    tipo: 'taller', antes: Object.fromEntries(claves.map((k) => [k, antes[k]])),
    despues: { taller_id: t.id, nombre: nuevo.nombre, ...Object.fromEntries(claves.map((k) => [k, nuevo[k]])) },
  });
  return { tallerId: t.id };
}

/** vincularTaller (14.2): cobertura. Exige que el proveedor y el taller esten activos. Repetir el vinculo no hace nada. */
export function vincularTaller(tx: Tx, e: Entrada<'vincularTaller'>): { proveedorId: string; tallerId: string; vinculado: boolean } {
  const p = proveedorDelEspacio(tx, e.proveedorId);
  const t = tx.db.prepare('SELECT id, nombre, activo FROM taller WHERE id = ? AND espacio_id = ?').get(e.tallerId, tx.o.espacioId) as
    { id: string; nombre: string; activo: number } | undefined;
  if (!t) throw new ErrorOperacion('TALLER_NO_ENCONTRADO');
  const vinculado = e.vinculado !== false;
  const ya = tx.db.prepare('SELECT 1 FROM proveedor_taller WHERE proveedor_id = ? AND taller_id = ?').get(p.id, t.id) !== undefined;
  if (vinculado) {
    if (p.activo !== 1) throw new ErrorOperacion('PROVEEDOR_INACTIVO');
    if (t.activo !== 1) throw new ErrorOperacion('TALLER_INACTIVO');
    if (!ya) tx.db.prepare('INSERT INTO proveedor_taller (proveedor_id, taller_id) VALUES (?,?)').run(p.id, t.id);
  } else if (ya) {
    tx.db.prepare('DELETE FROM proveedor_taller WHERE proveedor_id = ? AND taller_id = ?').run(p.id, t.id);
  }
  if (ya !== vinculado) tx.evento({ tipo: 'cobertura', despues: { proveedor_id: p.id, proveedor: p.nombre, taller: t.nombre, vinculado } });
  return { proveedorId: p.id, tallerId: t.id, vinculado };
}
