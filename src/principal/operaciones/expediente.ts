import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoCondicion, ResultadoRetro } from '../../compartido/tipos';
import { faltantesCondicion, UNIDAD_DE } from '../../dominio/condiciones';
import { diaValido, hoyLocal, sumarDias } from '../../dominio/fechas';
import { ErrorOperacion, nuevoId, type Tx } from '../datos/ejecutar';
import { conCodigo, type Ctx } from './comun';
import { proveedorDelEspacio } from './proveedores';

// Expediente del proveedor (H02.2): condiciones por version y retroalimentacion con fecha. Apartados 9.4 y 14.2.

interface FilaCondicion { id: string; version: number; valor: number | null; detalle: string; vigente_desde: string; vigente_hasta: string | null }

/**
 * registrarCondicion (14.2): cada cambio es una version nueva; la anterior termina su vigencia y se conserva.
 * La unidad la decide el tipo: dias, centavos enteros o puntos base.
 */
export function registrarCondicion(tx: Tx, e: Entrada<'registrarCondicion'>, ctx: Ctx): ResultadoCondicion {
  return versionarCondicion(tx, proveedorDelEspacio(tx, e.proveedorId), e, ctx);
}

/** La regla de las versiones. La usan registrarCondicion y resolverEtapa (una etapa lograda guarda su condicion). */
export function versionarCondicion(tx: Tx, p: { id: string; nombre: string }, e: Omit<Entrada<'registrarCondicion'>, 'proveedorId'>, ctx: Ctx): ResultadoCondicion {
  const valor = e.valor ?? null;
  const detalle = e.detalle ?? '';
  const faltan = faltantesCondicion(e.tipo, valor, detalle);
  if (faltan.length > 0) throw new ErrorOperacion(faltan[0]!, { faltantes: faltan });
  const desde = e.vigenteDesde === undefined ? hoyLocal(tx.o.ahora, ctx.zona) : conCodigo(() => diaValido(e.vigenteDesde!));
  const hasta = e.vigenteHasta === undefined || e.vigenteHasta === null ? null : conCodigo(() => diaValido(e.vigenteHasta!));
  if (hasta !== null && hasta < desde) throw new ErrorOperacion('VIGENCIA_INVALIDA');

  const anterior = tx.db.prepare(`SELECT id, version, valor, detalle, vigente_desde, vigente_hasta FROM condicion_comercial
    WHERE proveedor_id = ? AND tipo = ? ORDER BY version DESC LIMIT 1`).get(p.id, e.tipo) as FilaCondicion | undefined;
  // La nueva no puede empezar antes que la que reemplaza: el pasado no se reescribe.
  if (anterior && desde < anterior.vigente_desde) throw new ErrorOperacion('VIGENCIA_INVALIDA');
  let cierre: string | null = null;
  if (anterior && (anterior.vigente_hasta === null || anterior.vigente_hasta >= desde)) {
    // Termina el dia anterior; si las dos empiezan el mismo dia, ese mismo dia (y manda la version mas nueva).
    const fin = sumarDias(desde, -1);
    cierre = fin < anterior.vigente_desde ? anterior.vigente_desde : fin;
    tx.db.prepare('UPDATE condicion_comercial SET vigente_hasta = ? WHERE id = ?').run(cierre, anterior.id);
  }
  const id = nuevoId();
  const version = (anterior?.version ?? 0) + 1;
  const unidad = valor === null ? null : UNIDAD_DE[e.tipo];
  tx.db.prepare(`INSERT INTO condicion_comercial (id, proveedor_id, tipo, version, valor, unidad, detalle, vigente_desde, vigente_hasta)
    VALUES (?,?,?,?,?,?,?,?,?)`).run(id, p.id, e.tipo, version, valor, unidad, detalle, desde, hasta);
  tx.evento({
    tipo: 'condicion',
    ...(anterior ? { antes: { version: anterior.version, valor: anterior.valor, detalle: anterior.detalle, vigente_hasta: anterior.vigente_hasta } } : {}),
    despues: {
      proveedor_id: p.id, proveedor: p.nombre, condicion: e.tipo, version, valor, unidad, detalle, vigente_desde: desde, vigente_hasta: hasta,
      ...(cierre !== null ? { anterior_termina: cierre } : {}),
    },
  });
  return { condicionId: id, version };
}

/** registrarRetro (14.2): una nota fechada sobre como se porto el proveedor. No se edita ni se borra. */
export function registrarRetro(tx: Tx, e: Entrada<'registrarRetro'>): ResultadoRetro {
  const p = proveedorDelEspacio(tx, e.proveedorId);
  const id = nuevoId();
  tx.db.prepare('INSERT INTO retro_proveedor (id, proveedor_id, tema, nota, creada_en) VALUES (?,?,?,?,?)').run(id, p.id, e.tema, e.nota, tx.o.ahora);
  tx.evento({ tipo: 'retro', despues: { proveedor_id: p.id, proveedor: p.nombre, tema: e.tema, nota: e.nota } });
  return { retroId: id };
}
