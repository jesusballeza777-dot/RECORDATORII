import type { Entrada } from '../../compartido/esquemas';
import type { ReferenciaFicha, ResultadoCapturar } from '../../compartido/tipos';
import { ErrorOperacion, fichaDelEspacio, huellaTexto, nuevoId, type Tx } from '../datos/ejecutar';
import type { Ctx } from './comun';
import { proveedorDelEspacio } from './proveedores';
import { aInstante, ponerRevision } from './revisiones';

/** capturar (14.2): ficha en Bandeja con numero nuevo. Devuelve las fichas con el mismo texto (R13). */
export function capturar(tx: Tx, e: Entrada<'capturar'>, ctx: Ctx): ResultadoCapturar {
  const { espacioId, ahora } = tx.o;
  // Un recordatorio nace en el futuro: uno ya pasado avisaria al instante. Nada se guarda; la captura no se pierde (borrador).
  const recordarEn = e.recordar ? aInstante(e.recordar, ctx.zona) : null;
  if (recordarEn !== null && recordarEn <= ahora) throw new ErrorOperacion('FECHA_PASADA');
  // F02: un pendiente sugerido nace ligado a su proveedor y, si se dice, a la etapa.
  if (e.etapaClave !== undefined && e.proveedorId === undefined) throw new ErrorOperacion('FALTA_PROVEEDOR');
  const proveedor = e.proveedorId === undefined ? null : proveedorDelEspacio(tx, e.proveedorId);
  if (proveedor !== null && proveedor.activo !== 1) throw new ErrorOperacion('PROVEEDOR_INACTIVO');
  const huella = huellaTexto(e.texto);
  // «+numero»: se busca por la huella (su índice) y después se ordena. Sin el «+», la base recorría todas las fichas en orden
  // de número para no tener que ordenar, y capturar se hacía más lento con cada ficha guardada (H10.3).
  const repetidas = tx.db.prepare(
    'SELECT id, numero FROM ficha WHERE espacio_id = ? AND huella_texto = ? ORDER BY +numero DESC')
    .all(espacioId, huella) as ReferenciaFicha[];
  const { numero } = tx.db.prepare(
    'SELECT COALESCE(MAX(numero), 0) + 1 AS numero FROM ficha WHERE espacio_id = ?')
    .get(espacioId) as { numero: number };
  const fichaId = nuevoId();
  // La ficha ligada nace ligada (un UPDATE posterior exigiria otra version). Sin proveedor, el INSERT de siempre.
  const columnas = `id, espacio_id, numero, texto_original, huella_texto, origen, creada_en, actualizada_en${proveedor ? ', proveedor_id, etapa_clave' : ''}`;
  const valores = [fichaId, espacioId, numero, e.texto, huella, e.origen, ahora, ahora, ...(proveedor ? [proveedor.id, e.etapaClave ?? null] : [])];
  tx.db.prepare(`INSERT INTO ficha (${columnas}) VALUES (${valores.map(() => '?').join(',')})`).run(...valores);
  tx.evento({ fichaId, tipo: 'capturada', despues: {
    origen: e.origen, numero,
    ...(e.segundos === undefined ? {} : { captura_s: e.segundos }),          // H03.10: medida del piloto (16.6)
    ...(proveedor ? { proveedor_id: proveedor.id, proveedor: proveedor.nombre, ...(e.etapaClave ? { etapa_clave: e.etapaClave } : {}) } : {}),
  } });
  // "Recordarme" (11.2): la revision nace con la ficha, en la misma operacion.
  if (recordarEn !== null) ponerRevision(tx, fichaDelEspacio(tx, fichaId), 'manual', recordarEn);
  return { fichaId, numero, version: 1, repetidas };
}
