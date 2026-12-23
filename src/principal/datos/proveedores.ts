import type {
  CatalogoDeProveedores, ClaveDeEtapa, Condicion, Contacto, EstadoFicha, EtapaDeProveedor, EventoDeBitacora, ExpedienteDeProveedor, FichaDeProveedor,
  Proveedor, ProveedorResumen, Retro, SituacionDeEtapa, Tablero, Taller, TarjetaDeTablero,
} from '../../compartido/tipos';
import { vigenteEn } from '../../dominio/condiciones';
import { ETAPAS } from '../../dominio/expediente';
import { hoyLocal } from '../../dominio/fechas';
import { columnasDe, senalDe, type FichaEnTablero } from '../../dominio/tablero';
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
    etapas: enOrden(l.db.prepare('SELECT * FROM etapa WHERE proveedor_id = ?').all(p.id) as FilaEtapa[]).map((e) => ({ ...e, evidencia: evidenciaDe(l, p.id, e) })),
    contactos: (l.db.prepare('SELECT * FROM contacto WHERE proveedor_id = ? ORDER BY activo DESC, nombre').all(p.id) as FilaContacto[]).map(aContacto),
    talleres: (l.db.prepare(`SELECT t.* FROM taller t JOIN proveedor_taller pt ON pt.taller_id = t.id
      WHERE pt.proveedor_id = ? ORDER BY t.nombre`).all(p.id) as FilaTaller[]).map(aTaller),
    fichas: fichasDe(l, p.id),
    condiciones: condicionesDe(l, p.id, hoyLocal(ahora, l.zona)),
    retro: (l.db.prepare('SELECT id, tema, nota, creada_en FROM retro_proveedor WHERE proveedor_id = ? ORDER BY creada_en DESC, rowid DESC')
      .all(p.id) as { id: string; tema: Retro['tema']; nota: string; creada_en: string }[]).map((r) => ({ id: r.id, tema: r.tema, nota: r.nota, creadaEn: r.creada_en })),
    historial: historialDe(l, p.id),
  };
}

// --- Expediente (11.7): fichas, condiciones por version e historial del proveedor ---

/** La evidencia con la que se logro la etapa: esta en el historial (la tabla etapa no la guarda). */
function evidenciaDe(l: Lector, proveedorId: string, e: EtapaDeProveedor): string | null {
  if (e.situacion !== 'lograda') return null;
  const x = l.db.prepare(`SELECT json_extract(despues, '$.evidencia') FROM evento WHERE espacio_id = ? AND tipo = 'etapa'
    AND json_extract(despues, '$.proveedor_id') = ? AND json_extract(despues, '$.etapa') = ? AND json_extract(despues, '$.situacion') = 'lograda'
    ORDER BY id DESC LIMIT 1`).pluck().get(l.espacioId, proveedorId, e.clave) as string | null | undefined;
  return x ?? null;
}

interface FilaFichaDeProveedor {
  id: string; numero: number; titulo: string | null; texto_original: string; estado: EstadoFicha; etapa_clave: ClaveDeEtapa | null;
  plan_fecha: string | null; limite_tipo: 'instante' | 'dia' | null; limite_vigente: string | null; cerrada_en: string | null;
}
const CERRADAS_A_LA_VISTA = 20;
const RECORTE = 160;
const aFichaDeProveedor = (f: FilaFichaDeProveedor): FichaDeProveedor => {
  const texto = f.titulo ?? f.texto_original;
  return {
    id: f.id, numero: f.numero, texto: texto.length > RECORTE ? `${texto.slice(0, RECORTE)}…` : texto, estado: f.estado, etapaClave: f.etapa_clave,
    planFecha: f.plan_fecha, limiteTipo: f.limite_tipo, limiteVigente: f.limite_vigente, cerradaEn: f.cerrada_en,
  };
};
const COLUMNAS_DE_FICHA = 'id, numero, titulo, texto_original, estado, etapa_clave, plan_fecha, limite_tipo, limite_vigente, cerrada_en';

function fichasDe(l: Lector, proveedorId: string): ExpedienteDeProveedor['fichas'] {
  const abiertas = l.db.prepare(`SELECT ${COLUMNAS_DE_FICHA} FROM ficha WHERE espacio_id = ? AND proveedor_id = ? AND cerrada_en IS NULL
    ORDER BY numero`).all(l.espacioId, proveedorId) as FilaFichaDeProveedor[];
  const cerradas = l.db.prepare(`SELECT ${COLUMNAS_DE_FICHA} FROM ficha WHERE espacio_id = ? AND proveedor_id = ? AND cerrada_en IS NOT NULL
    ORDER BY cerrada_en DESC, numero DESC LIMIT ?`).all(l.espacioId, proveedorId, CERRADAS_A_LA_VISTA) as FilaFichaDeProveedor[];
  const totalCerradas = l.db.prepare('SELECT COUNT(*) FROM ficha WHERE espacio_id = ? AND proveedor_id = ? AND cerrada_en IS NOT NULL')
    .pluck().get(l.espacioId, proveedorId) as number;
  const originales = l.db.prepare('SELECT texto_original FROM ficha WHERE espacio_id = ? AND proveedor_id = ? ORDER BY numero DESC LIMIT 500')
    .pluck().all(l.espacioId, proveedorId) as string[];
  return { abiertas: abiertas.map(aFichaDeProveedor), cerradas: cerradas.map(aFichaDeProveedor), totalCerradas, originales };
}

function condicionesDe(l: Lector, proveedorId: string, hoy: string): Condicion[] {
  const todas = (l.db.prepare(`SELECT id, tipo, version, valor, unidad, detalle, vigente_desde, vigente_hasta FROM condicion_comercial
    WHERE proveedor_id = ? ORDER BY tipo, version DESC`).all(proveedorId) as {
      id: string; tipo: Condicion['tipo']; version: number; valor: number | null; unidad: Condicion['unidad']; detalle: string; vigente_desde: string; vigente_hasta: string | null;
    }[]).map((c) => ({ id: c.id, tipo: c.tipo, version: c.version, valor: c.valor, unidad: c.unidad, detalle: c.detalle, vigenteDesde: c.vigente_desde, vigenteHasta: c.vigente_hasta }));
  const vigentes = new Set<string>();
  for (const tipo of new Set(todas.map((c) => c.tipo))) {
    const v = vigenteEn(todas.filter((c) => c.tipo === tipo), hoy);
    if (v) vigentes.add(v.id);
  }
  return todas.map((c) => ({ ...c, vigente: vigentes.has(c.id) }));
}

const HISTORIAL_A_LA_VISTA = 100;
const json = (t: string | null): unknown => (t === null ? null : JSON.parse(t) as unknown);
/** Todo movimiento que nombra al proveedor (antes o despues): sus datos, contactos, cobertura, condiciones, notas y fichas que se le ligaron. */
function historialDe(l: Lector, proveedorId: string): EventoDeBitacora[] {
  const filas = l.db.prepare(`SELECT e.id, e.tipo, e.actor, e.antes, e.despues, e.motivo, e.ocurrido_en, f.id AS ficha_id, f.numero, f.titulo, f.texto_original
    FROM evento e LEFT JOIN ficha f ON f.id = e.ficha_id
    WHERE e.espacio_id = ? AND (json_extract(e.despues, '$.proveedor_id') = ? OR json_extract(e.antes, '$.proveedor_id') = ?)
    ORDER BY e.id DESC LIMIT ?`).all(l.espacioId, proveedorId, proveedorId, HISTORIAL_A_LA_VISTA) as {
      id: number; tipo: string; actor: EventoDeBitacora['actor']; antes: string | null; despues: string | null; motivo: string | null; ocurrido_en: string;
      ficha_id: string | null; numero: number | null; titulo: string | null; texto_original: string | null;
    }[];
  return filas.map((x) => ({
    id: x.id, tipo: x.tipo, actor: x.actor, antes: json(x.antes), despues: json(x.despues), motivo: x.motivo, ocurridoEn: x.ocurrido_en,
    ficha: x.ficha_id !== null && x.numero !== null ? { id: x.ficha_id, numero: x.numero, texto: x.titulo ?? x.texto_original ?? '' } : null,
  }));
}

// --- Tablero por etapa (11.6) ---

/** Donde va cada proveedor, con lo que se alcanza a saber sin abrirlo. Los filtros los aplica la pantalla. */
export function consultarTablero(l: Lector, ahora: string): Tablero {
  const proveedores = l.db.prepare('SELECT * FROM proveedor WHERE espacio_id = ? ORDER BY nombre_norm').all(l.espacioId) as FilaProveedor[];
  const etapas = l.db.prepare('SELECT e.* FROM etapa e JOIN proveedor p ON p.id = e.proveedor_id WHERE p.espacio_id = ?').all(l.espacioId) as FilaEtapa[];
  const cobertura = l.db.prepare(`SELECT pt.proveedor_id, pt.taller_id FROM proveedor_taller pt
    JOIN proveedor p ON p.id = pt.proveedor_id WHERE p.espacio_id = ?`).all(l.espacioId) as { proveedor_id: string; taller_id: string }[];
  const talleres = l.db.prepare('SELECT * FROM taller WHERE espacio_id = ? ORDER BY activo DESC, nombre').all(l.espacioId) as FilaTaller[];
  const abiertas = l.db.prepare(`SELECT f.proveedor_id, f.etapa_clave, f.estado, f.limite_tipo, f.limite_vigente,
      (SELECT MIN(r.vence_en) FROM revision r WHERE r.ficha_id = f.id AND r.estado = 'activa') AS revision
    FROM ficha f WHERE f.espacio_id = ? AND f.proveedor_id IS NOT NULL AND f.cerrada_en IS NULL`).all(l.espacioId) as {
      proveedor_id: string; etapa_clave: ClaveDeEtapa | null; estado: EstadoFicha; limite_tipo: 'instante' | 'dia' | null; limite_vigente: string | null; revision: string | null;
    }[];

  const columnas: Tablero['columnas'] = ETAPAS.map((clave) => ({ clave, tarjetas: [] }));
  for (const p of proveedores) {
    const suyas = etapas.filter((e) => e.proveedor_id === p.id);
    const situaciones = Object.fromEntries(ETAPAS.map((c) => [c, suyas.find((e) => e.clave === c)?.situacion ?? 'sin_iniciar'])) as Record<ClaveDeEtapa, SituacionDeEtapa>;
    const donde = columnasDe(situaciones);
    for (const clave of donde) {
      // Las fichas de esa etapa; las que no dicen etapa, o dicen una que no es columna del proveedor, cuentan en la primera donde aparece.
      const fichas = abiertas.filter((f) => f.proveedor_id === p.id
        && (f.etapa_clave === clave || (clave === donde[0] && (f.etapa_clave === null || !donde.includes(f.etapa_clave)))));
      const paraSenal: FichaEnTablero[] = fichas.map((f) => ({
        estado: f.estado, revision: f.revision,
        limite: f.limite_tipo !== null && f.limite_vigente !== null ? { tipo: f.limite_tipo, valor: f.limite_vigente } : null,
      }));
      const tarjeta: TarjetaDeTablero = {
        proveedorId: p.id, nombre: p.nombre, tipo: p.tipo, activo: p.activo === 1,
        talleres: cobertura.filter((c) => c.proveedor_id === p.id).map((c) => c.taller_id),
        situacion: situaciones[clave], motivo: suyas.find((e) => e.clave === clave)?.motivo ?? null,
        abiertas: fichas.length, senal: senalDe(paraSenal, ahora, l.zona),
      };
      columnas.find((c) => c.clave === clave)!.tarjetas.push(tarjeta);
    }
  }
  return { ...momento(l, ahora), columnas, talleres: talleres.map(aTaller), proveedores: proveedores.length };
}
