import { filtrosDeLista } from './vistas';
import type Database from 'better-sqlite3';
import type {
  AvisoActivo, Bandeja, CentroDeAvisos, DetalleFicha, EstadoDelLimite, EventoHistorial, Evidencia, FichaResumen,
  EntregaDeSolicitud, EstadoDeSolicitud, FilaDeIntervenir, GestionDeSolicitud, GrupoDeFichas, Hoy, ListaDeFichas, Momento, PersonaParaPedir, Personas, ResultadoDePromesa,
  BloqueoDeFicha, RevisionActiva, SituacionDeEtapa, SolicitudDeFicha, VinculoDeFicha,
} from '../../compartido/tipos';
import { hechosExigibles } from '../../dominio/avisos';
import { horasEntre } from '../../dominio/fechas';
import { HORAS_SIN_RESPALDO } from '../../dominio/respaldos';
import { respuestasDesde, sinRespuestaSeguidas, sugiereEscalar } from '../../dominio/gestiones';
import { leerConfiguracion } from './configuracion';
import { porPuntaje, puntajesDelEspacio } from './puntaje';
import { bloquesDeFicha } from './agenda';
import { resultadoDeHoy } from './prioridades';
import { rutinaDeFicha } from './rutinas';
import { lecturasDe } from '../../dominio/solicitudes';
import { diasEntre, estaVencido, hoyLocal, vencimientoDe } from '../../dominio/fechas';
import { textoPlano } from '../../dominio/texto';
import { hechoHoy } from './bitacora';
import { ErrorOperacion, huellaTexto } from './ejecutar';
import { listaParaReanudar } from '../../dominio/bloqueos';
import { aFicha, aResumen, nombreCorto, type FilaFicha } from './filas';
import { notasDeFicha } from './notas';
import { leerSeguimiento } from './seguimiento';
import { promesasVigiladas } from './vigilancia';

// Lecturas. Todas reciben el espacio: una ficha de otro espacio no existe (T16).

export const momento = (l: Lector, ahora: string): Momento => ({ ahora, hoy: hoyLocal(ahora, l.zona), zona: l.zona });

export interface Lector { db: Database.Database; espacioId: string; zona: string }

export function leerFicha(l: Lector, fichaId: string): FilaFicha {
  const f = l.db.prepare('SELECT * FROM ficha WHERE id = ? AND espacio_id = ?')
    .get(fichaId, l.espacioId) as FilaFicha | undefined;
  if (!f) throw new ErrorOperacion('NO_ENCONTRADA');
  return f;
}

interface FilaEvento {
  id: number; tipo: string; actor: EventoHistorial['actor'];
  antes: string | null; despues: string | null; motivo: string | null; ocurrido_en: string;
}
const json = (t: string | null): unknown => (t === null ? null : JSON.parse(t) as unknown);

export function leerHistorial(l: Lector, fichaId: string): EventoHistorial[] {
  leerFicha(l, fichaId);
  const filas = l.db.prepare(`SELECT id, tipo, actor, antes, despues, motivo, ocurrido_en
    FROM evento WHERE espacio_id = ? AND ficha_id = ? ORDER BY id DESC`).all(l.espacioId, fichaId) as FilaEvento[];
  return filas.map((e) => ({
    id: e.id, tipo: e.tipo, actor: e.actor, antes: json(e.antes), despues: json(e.despues),
    motivo: e.motivo, ocurridoEn: e.ocurrido_en,
  }));
}

/** Estado del limite con la hora del programa (T11): un dia completo vence al empezar el dia siguiente. */
export function estadoDelLimite(f: FilaFicha, ahora: string, zona: string): EstadoDelLimite | null {
  if (f.limite_tipo === null || f.limite_vigente === null) return null;
  const l = { tipo: f.limite_tipo, valor: f.limite_vigente };
  return { venceEn: vencimientoDe(l, zona), vencido: estaVencido(l, ahora, zona), cambiado: f.limite_original !== f.limite_vigente };
}

export function leerEvidencias(l: Lector, fichaId: string): Evidencia[] {
  return (l.db.prepare('SELECT id, tipo, contenido, creada_en FROM evidencia WHERE ficha_id = ? ORDER BY creada_en, rowid')
    .all(fichaId) as { id: string; tipo: Evidencia['tipo']; contenido: string; creada_en: string }[])
    .map((e) => ({ id: e.id, tipo: e.tipo, contenido: e.contenido, creadaEn: e.creada_en }));
}

/** El nombre de lo que la ficha tiene ligado (proveedor o taller), para mostrarlo sin otra consulta. */
function nombreDe(l: Lector, tabla: 'proveedor' | 'taller', id: string): { id: string; nombre: string; activo: boolean } {
  const x = l.db.prepare(`SELECT id, nombre, activo FROM ${tabla} WHERE id = ? AND espacio_id = ?`).get(id, l.espacioId) as { id: string; nombre: string; activo: number };
  return { id: x.id, nombre: x.nombre, activo: x.activo === 1 };
}

export function consultarFicha(l: Lector, fichaId: string, ahora: string): DetalleFicha {
  const f = leerFicha(l, fichaId);
  return {
    ahora, hoy: hoyLocal(ahora, l.zona), zona: l.zona,
    ficha: aFicha(f), historial: leerHistorial(l, fichaId), evidencias: leerEvidencias(l, fichaId),
    limite: estadoDelLimite(f, ahora, l.zona),
    revisiones: leerRevisiones(l, fichaId, ahora),
    avisos: leerAvisos(l, fichaId),
    notas: notasDeFicha(l, fichaId),
    proveedor: f.proveedor_id ? nombreDe(l, 'proveedor', f.proveedor_id) : null,
    etapa: f.proveedor_id && f.etapa_clave ? {
      clave: f.etapa_clave,
      situacion: (l.db.prepare('SELECT situacion FROM etapa WHERE proveedor_id = ? AND clave = ?').pluck().get(f.proveedor_id, f.etapa_clave) as SituacionDeEtapa | undefined) ?? 'sin_iniciar',
    } : null,
    taller: f.taller_id ? (({ id, nombre }) => ({ id, nombre }))(nombreDe(l, 'taller', f.taller_id)) : null,
    solicitudes: leerSolicitudes(l, fichaId, ahora),
    minimoRespuestas: f.minimo_respuestas ?? 1,
    ...leerBloqueo(l, f, ahora),
    rutina: rutinaDeFicha(l, fichaId),
    resultadoDeHoy: resultadoDeHoy(l, fichaId, hoyLocal(ahora, l.zona)),
    bloques: bloquesDeFicha(l, fichaId, hoyLocal(ahora, l.zona)),
    prontoPago: f.pronto_pago_vence ? {
      vence: f.pronto_pago_vence,
      revisionEn: (l.db.prepare("SELECT vence_en FROM revision WHERE ficha_id = ? AND motivo = 'pronto_pago' AND estado = 'activa'").pluck().get(f.id) as string | undefined) ?? null,
      diasHabiles: leerConfiguracion(l.db, l.espacioId).reglas.diasProntoPago,
    } : null,
  };
}

interface FilaVinculo extends FilaFicha { condicion: string; liberada_en: string | null }
const aVinculo = (v: FilaVinculo): VinculoDeFicha => ({
  fichaId: v.id, numero: v.numero, texto: nombreCorto(v), estado: v.estado, condicion: v.condicion, liberadaEn: v.liberada_en,
});

/**
 * Que detiene a la ficha y con cuales esta ligada (R02). De las previas ya liberadas solo se muestran
 * las que quedaron cerradas: un vinculo quitado a mano queda en el historial, no en la lista.
 */
function leerBloqueo(l: Lector, f: FilaFicha, ahora: string): Pick<DetalleFicha, 'bloqueo' | 'dependencias'> {
  if (!('minimo_respuestas' in f)) return { bloqueo: null, dependencias: { previas: [], siguientes: [] } };   // base anterior a la migracion 002
  const previas = (l.db.prepare(`SELECT p.*, d.condicion, d.liberada_en FROM dependencia d JOIN ficha p ON p.id = d.depende_de
    WHERE d.ficha_id = ? ORDER BY p.numero`).all(f.id) as FilaVinculo[])
    .filter((p) => p.liberada_en === null || p.estado === 'completada' || p.estado === 'cancelada');
  // Las que dependen de esta: las que siguen esperando y, si esta ya cerro, las que ese cierre dejo libres.
  const siguientes = (l.db.prepare(`SELECT s.*, d.condicion, d.liberada_en FROM dependencia d JOIN ficha s ON s.id = d.ficha_id
    WHERE d.depende_de = ? ORDER BY s.numero`).all(f.id) as FilaVinculo[])
    .filter((s) => s.liberada_en === null || (f.cerrada_en !== null && s.liberada_en === f.cerrada_en));
  let bloqueo: BloqueoDeFicha | null = null;
  if (f.estado === 'bloqueada') {
    const desde = l.db.prepare("SELECT MAX(ocurrido_en) FROM evento WHERE ficha_id = ? AND tipo = 'bloqueada'").pluck().get(f.id) as string | null;
    const revisarEn = l.db.prepare("SELECT vence_en FROM revision WHERE ficha_id = ? AND motivo = 'bloqueo' AND estado = 'activa'").pluck().get(f.id) as string | undefined;
    bloqueo = {
      causa: f.bloqueo_causa ?? '', responsable: f.bloqueo_responsable ?? '', desde, revisarEn: revisarEn ?? null,
      exigible: revisarEn !== undefined && ahora >= revisarEn,
      reanudar: listaParaReanudar(previas.map((p) => ({ liberadaEn: p.liberada_en, cerrada: p.estado === 'completada' || p.estado === 'cancelada' })), desde),
    };
  }
  return { bloqueo, dependencias: { previas: previas.map(aVinculo), siguientes: siguientes.map(aVinculo) } };
}

interface FilaSolicitud {
  id: string; contacto_id: string; contacto: string; puesto: string | null; zona: string; medio: SolicitudDeFicha['medio'];
  proveedor_id: string | null; proveedor: string | null; que_se_pide: string; estado: EstadoDeSolicitud; creada_en: string;
}
interface FilaPromesa { id: string; solicitud_id: string; version: number; vence_en: string; zona_acordada: string; resultado: ResultadoDePromesa; motivo: string | null }
interface FilaEntrega { id: string; solicitud_id: string; numero: number; descripcion: string; resultado: EntregaDeSolicitud['resultado']; motivo: string | null; recibida_en: string; revisada_en: string | null }

/** A quién se le pidió (R14): cada persona con sus promesas (todas, R05) y su «volver a preguntar». */
export function leerSolicitudes(l: Lector, fichaId: string, ahora: string): SolicitudDeFicha[] {
  const filas = l.db.prepare(`SELECT s.id, s.contacto_id, c.nombre AS contacto, c.puesto, c.zona, c.medio, c.proveedor_id, p.nombre AS proveedor,
      s.que_se_pide, s.estado, s.creada_en
    FROM solicitud s JOIN contacto c ON c.id = s.contacto_id LEFT JOIN proveedor p ON p.id = c.proveedor_id
    WHERE s.ficha_id = ? ORDER BY s.creada_en, s.rowid`).all(fichaId) as FilaSolicitud[];
  if (filas.length === 0) return [];
  const umbral = leerConfiguracion(l.db, l.espacioId).reglas.gestionesParaEscalar;
  const promesas = l.db.prepare(`SELECT pr.id, pr.solicitud_id, pr.version, pr.vence_en, pr.zona_acordada, pr.resultado, pr.motivo
    FROM promesa pr JOIN solicitud s ON s.id = pr.solicitud_id WHERE s.ficha_id = ? ORDER BY pr.version DESC`).all(fichaId) as FilaPromesa[];
  const revisiones = l.db.prepare(`SELECT id, solicitud_id, vence_en FROM revision
    WHERE ficha_id = ? AND estado = 'activa' AND solicitud_id IS NOT NULL`).all(fichaId) as { id: string; solicitud_id: string; vence_en: string }[];
  const gestiones = l.db.prepare(`SELECT id, solicitud_id, medio, respuesta, resumen, ocurrida_en FROM gestion
    WHERE ficha_id = ? ORDER BY ocurrida_en, rowid`).all(fichaId) as
    { id: string; solicitud_id: string | null; medio: GestionDeSolicitud['medio']; respuesta: GestionDeSolicitud['respuesta']; resumen: string; ocurrida_en: string }[];
  const entregas = l.db.prepare(`SELECT e.id, e.solicitud_id, e.numero, e.descripcion, e.resultado, e.motivo, e.recibida_en, e.revisada_en
    FROM entrega e JOIN solicitud s ON s.id = e.solicitud_id WHERE s.ficha_id = ? ORDER BY e.numero DESC`).all(fichaId) as FilaEntrega[];
  return filas.map((s) => {
    const r = revisiones.find((x) => x.solicitud_id === s.id);
    const suyas = gestiones.filter((g) => g.solicitud_id === s.id);
    const ultimaEntrega = entregas.filter((x) => x.solicitud_id === s.id).reduce<string | null>((m, x) => (m === null || x.recibida_en > m ? x.recibida_en : m), null);
    const respuestas = respuestasDesde(suyas.map((g) => ({ respuesta: g.respuesta, ocurridaEn: g.ocurrida_en })), ultimaEntrega);
    return {
      id: s.id, contactoId: s.contacto_id, contacto: s.contacto, puesto: s.puesto, zona: s.zona, medio: s.medio,
      proveedor: s.proveedor_id && s.proveedor ? { id: s.proveedor_id, nombre: s.proveedor } : null,
      queSePide: s.que_se_pide, estado: s.estado, creadaEn: s.creada_en,
      promesas: promesas.filter((p) => p.solicitud_id === s.id).map((p) => ({
        id: p.id, version: p.version, venceEn: p.vence_en, zonaAcordada: p.zona_acordada, resultado: p.resultado,
        retirada: p.resultado === 'renegociada' && p.motivo !== null,
        ...lecturasDe(p.vence_en, l.zona, s.zona),
      })),
      revision: r ? { id: r.id, venceEn: r.vence_en, exigible: ahora >= r.vence_en } : null,
      entregas: entregas.filter((x) => x.solicitud_id === s.id).map((x) => ({
        id: x.id, numero: x.numero, descripcion: x.descripcion, resultado: x.resultado, motivo: x.motivo, recibidaEn: x.recibida_en, revisadaEn: x.revisada_en,
      })),
      gestiones: suyas.map((g) => ({ id: g.id, medio: g.medio, respuesta: g.respuesta, resumen: g.resumen, ocurridaEn: g.ocurrida_en })).reverse(),
      sinRespuesta: sinRespuestaSeguidas(respuestas), escalar: s.estado === 'abierta' && sugiereEscalar(respuestas, umbral),
    };
  });
}

/** Personas a las que se les puede pedir algo: contactos activos, los internos al final. */
export function consultarPersonas(l: Lector): Personas {
  const filas = l.db.prepare(`SELECT c.id, c.nombre, c.puesto, c.medio, c.zona, c.proveedor_id, p.nombre AS proveedor
    FROM contacto c LEFT JOIN proveedor p ON p.id = c.proveedor_id
    WHERE c.espacio_id = ? AND c.activo = 1 AND (p.id IS NULL OR p.activo = 1)
    ORDER BY (c.proveedor_id IS NULL), p.nombre_norm, c.nombre`).all(l.espacioId) as
    { id: string; nombre: string; puesto: string | null; medio: PersonaParaPedir['medio']; zona: string; proveedor_id: string | null; proveedor: string | null }[];
  return {
    zona: l.zona,
    personas: filas.map((c) => ({
      id: c.id, nombre: c.nombre, puesto: c.puesto, medio: c.medio, zona: c.zona,
      proveedor: c.proveedor_id && c.proveedor ? { id: c.proveedor_id, nombre: c.proveedor } : null,
    })),
    proveedores: l.db.prepare('SELECT id, nombre FROM proveedor WHERE espacio_id = ? AND activo = 1 ORDER BY nombre_norm').all(l.espacioId) as { id: string; nombre: string }[],
  };
}

export function leerRevisiones(l: Lector, fichaId: string, ahora: string): RevisionActiva[] {
  return (l.db.prepare(`SELECT r.id, r.motivo, r.vence_en, r.solicitud_id, c.nombre AS contacto FROM revision r
      LEFT JOIN solicitud s ON s.id = r.solicitud_id LEFT JOIN contacto c ON c.id = s.contacto_id
    WHERE r.ficha_id = ? AND r.estado = 'activa' ORDER BY r.vence_en`)
    .all(fichaId) as { id: string; motivo: RevisionActiva['motivo']; vence_en: string; solicitud_id: string | null; contacto: string | null }[])
    .map((r) => ({
      id: r.id, motivo: r.motivo, venceEn: r.vence_en, exigible: ahora >= r.vence_en,
      ...(r.solicitud_id ? { solicitudId: r.solicitud_id, contacto: r.contacto } : {}),
    }));
}

interface FilaAvisoActivo {
  id: string; ficha_id: string; numero: number; titulo: string | null; motivo: AvisoActivo['motivo'];
  programado_en: string; estado: AvisoActivo['estado']; mostrar_desde: string; atrasado: number; canal_pc: AvisoActivo['canalPc'];
}
/** Avisos sin atender (centro de avisos). Con fichaId, solo los de esa ficha. Lo mas antiguo primero. */
export function leerAvisos(l: Lector, fichaId?: string): AvisoActivo[] {
  const filas = l.db.prepare(`SELECT a.id, a.ficha_id, f.numero, f.titulo, a.motivo, a.programado_en, a.estado,
      a.mostrar_desde, a.atrasado, a.canal_pc
    FROM aviso a JOIN ficha f ON f.id = a.ficha_id
    WHERE f.espacio_id = ? AND a.estado IN ('pendiente', 'mostrado', 'pospuesto') ${fichaId ? 'AND a.ficha_id = ?' : ''}
    ORDER BY a.programado_en, a.rowid`).all(...(fichaId ? [l.espacioId, fichaId] : [l.espacioId])) as FilaAvisoActivo[];
  return filas.map((a) => ({
    id: a.id, fichaId: a.ficha_id, numero: a.numero, titulo: a.titulo, motivo: a.motivo, programadoEn: a.programado_en,
    estado: a.estado, mostrarDesde: a.mostrar_desde, atrasado: a.atrasado === 1, canalPc: a.canal_pc,
  }));
}

export function consultarAvisos(l: Lector, ahora: string): CentroDeAvisos {
  const avisos = leerAvisos(l);
  const ultimoEnviado = l.db.prepare(`SELECT MAX(a.mostrado_en) FROM aviso a JOIN ficha f ON f.id = a.ficha_id
    WHERE f.espacio_id = ? AND a.canal_pc IN ('enviado', 'agrupado')`).pluck().get(l.espacioId) as string | null;
  return { ...momento(l, ahora), avisos, fallidos: avisos.filter((a) => a.canalPc === 'fallido').length, ultimoEnviado };
}

const comodin = (t: string): string => `%${textoPlano(t).replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/**
 * buscar: con "exacto" devuelve las fichas con el mismo texto sin importar mayusculas ni espacios (R13).
 * Sin "exacto" busca cada palabra en el texto, el titulo, la siguiente accion o el numero (P-041).
 */
export function buscarFichas(l: Lector, texto: string, exacto: boolean): FichaResumen[] {
  if (exacto) {
    return (l.db.prepare('SELECT * FROM ficha WHERE espacio_id = ? AND huella_texto = ? ORDER BY +numero DESC')   // «+»: ver capturar
      .all(l.espacioId, huellaTexto(texto)) as FilaFicha[]).map(aResumen);
  }
  const palabras = texto.trim().split(/\s+/).filter(Boolean).slice(0, 8);
  if (palabras.length === 0) return [];
  const condiciones: string[] = [];
  const valores: unknown[] = [l.espacioId];
  for (const p of palabras) {
    const numero = /^p?-?(\d+)$/i.exec(p)?.[1];
    condiciones.push(`(plano(texto_original) LIKE ? ESCAPE '\\' OR plano(coalesce(titulo, '')) LIKE ? ESCAPE '\\'
      OR plano(coalesce(siguiente_accion, '')) LIKE ? ESCAPE '\\'${numero ? ' OR numero = ?' : ''})`);
    valores.push(comodin(p), comodin(p), comodin(p));
    if (numero) valores.push(Number(numero));
  }
  return (l.db.prepare(`SELECT * FROM ficha WHERE espacio_id = ? AND ${condiciones.join(' AND ')}
    ORDER BY (archivada_en IS NOT NULL), numero DESC LIMIT 50`).all(...valores) as FilaFicha[]).map(aResumen);
}



/** Bandeja (11.3): lo que falta clasificar, lo mas antiguo primero. Mas de dos dias: en ambar. */
export function consultarBandeja(l: Lector, ahora: string): Bandeja {
  const filas = l.db.prepare(
    "SELECT * FROM ficha WHERE espacio_id = ? AND estado = 'bandeja' ORDER BY creada_en, numero").all(l.espacioId) as FilaFicha[];
  return {
    ...momento(l, ahora),
    fichas: filas.map((f) => ({ ...aResumen(f), antigua: diasEntre(f.creada_en, ahora) >= 2 })),
  };
}

/** Listas simples: lo abierto ya clasificado, o lo cerrado (lo mas reciente primero; lo archivado al final). */
export function consultarFichas(l: Lector, grupo: GrupoDeFichas, ahora: string): ListaDeFichas {
  const sql = grupo === 'abiertas'
    ? `SELECT * FROM ficha WHERE espacio_id = ? AND estado NOT IN ('bandeja', 'completada', 'cancelada')
       ORDER BY coalesce(plan_fecha, '9999'), numero`
    : `SELECT * FROM ficha WHERE espacio_id = ? AND estado IN ('completada', 'cancelada')
       ORDER BY (archivada_en IS NOT NULL), cerrada_en DESC, numero DESC LIMIT 500`;
  const filas = l.db.prepare(sql).all(l.espacioId) as FilaFicha[];
  // H05.4: con el puntaje encendido, cada pendiente abierto dice sus puntos y la lista se puede ver por puntaje.
  const puntajes = grupo === 'abiertas' ? puntajesDelEspacio(l) : null;
  const puntaje = puntajes === null ? null : {
    deFicha: Object.fromEntries(filas.map((f) => [f.id, puntajes.get(f.id) ?? { puntos: null, puestos: 0 }])),
    orden: porPuntaje(filas, (f) => f.id, puntajes).map((f) => f.id),
  };
  return { ...momento(l, ahora), fichas: filas.map(aResumen), filtros: filtrosDeLista(l.db, l.espacioId, filas, grupo, l.zona), puntaje };
}

const ORDEN_DE_MOTIVO = { limite_vencido: 0, promesa_incumplida: 1, revision_exigible: 2, sin_folio_360: 3 } as const;

/**
 * Hoy (11.1). "Interven ahora": una fila por ficha con todos sus motivos, calculados con la hora
 * del programa (no dependen de que el aviso ya se haya mostrado). Orden: limite vencido, promesa
 * incumplida, revision exigible; a igualdad, el limite mas cercano y luego la mas antigua.
 * Despues, lo planeado para hoy y lo de dias anteriores que sigue abierto. Ninguna ficha se repite.
 */
export function consultarHoy(l: Lector, ahora: string): Hoy {
  const m = momento(l, ahora);
  const abiertas = l.db.prepare(
    "SELECT * FROM ficha WHERE espacio_id = ? AND estado NOT IN ('bandeja', 'completada', 'cancelada')").all(l.espacioId) as FilaFicha[];
  const enBandeja = l.db.prepare("SELECT * FROM ficha WHERE espacio_id = ? AND estado = 'bandeja'").all(l.espacioId) as FilaFicha[];
  const revisiones = l.db.prepare(`SELECT r.id, r.ficha_id, r.vence_en, r.motivo, f.numero FROM revision r JOIN ficha f ON f.id = r.ficha_id
    WHERE f.espacio_id = ? AND r.estado = 'activa' ORDER BY r.vence_en`).all(l.espacioId) as { id: string; ficha_id: string; vence_en: string; motivo: string; numero: number }[];
  const dePronto = new Set(revisiones.filter((r) => r.motivo === 'pronto_pago').map((r) => `rev:${r.id}`));

  const promesas = promesasVigiladas(l);
  const intervenir: (FilaDeIntervenir & { orden: [number, string, number] })[] = [];
  for (const f of [...abiertas, ...enBandeja]) {
    const limite = f.limite_tipo && f.limite_vigente ? { tipo: f.limite_tipo, valor: f.limite_vigente } : null;
    const hechos = hechosExigibles({
      id: f.id, abierta: true, limite, promesas: promesas.get(f.id) ?? [],
      revisiones: revisiones.filter((r) => r.ficha_id === f.id).map((r) => ({ id: r.id, venceEn: r.vence_en })),
    }, ahora, l.zona);
    const motivos: FilaDeIntervenir['motivos'] = hechos.map((h) => ({
      motivo: h.motivo, desde: h.programadoEn, ...(dePronto.has(h.clave) && f.pronto_pago_vence ? { prontoPago: f.pronto_pago_vence } : {}),
    }));
    // 11.1 «Hecha sin folio desde ayer»: ya se hizo en el 360 y falta anotar el folio. No es un aviso de Windows.
    if (f.tarea360_tipo && f.tarea360_fecha && !f.tarea360_folio) motivos.push({ motivo: 'sin_folio_360', desde: f.tarea360_fecha });
    if (motivos.length === 0) continue;
    motivos.sort((a, b) => ORDEN_DE_MOTIVO[a.motivo] - ORDEN_DE_MOTIVO[b.motivo]);
    const estado = estadoDelLimite(f, ahora, l.zona);
    intervenir.push({
      ficha: aResumen(f), motivos, limite: estado,
      orden: [ORDEN_DE_MOTIVO[motivos[0]!.motivo], estado?.venceEn ?? '9999', f.numero],
    });
  }
  intervenir.sort((a, b) => a.orden[0] - b.orden[0] || a.orden[1].localeCompare(b.orden[1]) || a.orden[2] - b.orden[2]);

  const urgentes = new Set(intervenir.map((x) => x.ficha.id));
  const conPlan = abiertas.filter((f) => f.plan_fecha !== null && !urgentes.has(f.id)).sort((a, b) => a.numero - b.numero);
  const proxima = revisiones.find((r) => r.vence_en > ahora && !urgentes.has(r.ficha_id));
  const avisos = leerAvisos(l);
  const ultimoRespaldo = l.db.prepare("SELECT MAX(creado_en) FROM respaldo WHERE resultado = 'verificado'").pluck().get() as string | null;
  const hayFichas = abiertas.length + enBandeja.length > 0
    || (l.db.prepare('SELECT COUNT(*) FROM ficha WHERE espacio_id = ?').pluck().get(l.espacioId) as number) > 0;
  return {
    ...m,
    respaldo: { ultimo: ultimoRespaldo, atrasado: hayFichas && (!ultimoRespaldo || horasEntre(ultimoRespaldo, ahora) >= HORAS_SIN_RESPALDO) },
    intervenir: intervenir.map(({ ficha, motivos, limite }) => ({ ficha, motivos, limite })),
    planeadas: conPlan.filter((f) => f.plan_fecha === m.hoy).map(aResumen),
    anteriores: conPlan.filter((f) => f.plan_fecha! < m.hoy).sort((a, b) => a.plan_fecha!.localeCompare(b.plan_fecha!) || a.numero - b.numero).map(aResumen),
    bandeja: enBandeja.length, avisos: avisos.length, avisosFallidos: avisos.filter((a) => a.canalPc === 'fallido').length,
    siguienteRevision: proxima ? { fichaId: proxima.ficha_id, numero: proxima.numero, venceEn: proxima.vence_en } : null,
    hecho: hechoHoy(l, m.hoy),
    seguimiento: leerSeguimiento(l, ahora).cuentas,
  };
}
