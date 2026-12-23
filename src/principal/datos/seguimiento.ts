import type { FilaDeSeguimiento, Seguimiento } from '../../compartido/tipos';
import { hechosExigibles } from '../../dominio/avisos';
import { respuestasDesde, sinRespuestaSeguidas, sugiereEscalar, type Respuesta } from '../../dominio/gestiones';
import { leerConfiguracion } from './configuracion';
import { estaVencido } from '../../dominio/fechas';
import { instanteMasProximo, pestanaDeSeguimiento, PESTANAS_DE_SEGUIMIENTO, type PestanaDeSeguimiento } from '../../dominio/seguimiento';
import { momento, type Lector } from './consultas';
import { nombreCorto, type FilaFicha } from './filas';
import { promesasVigiladas } from './vigilancia';

interface FilaEsperada extends FilaFicha {
  solicitud_id: string; solicitud_estado: 'abierta' | 'recibida'; que_se_pide: string;
  contacto_id: string; contacto: string; contacto_proveedor_id: string | null; proveedor: string | null;
}

const ORDEN_DE_MOTIVO = { limite_vencido: 0, promesa_incumplida: 1, revision_exigible: 2 } as const;
const cuentasVacias = (): Record<PestanaDeSeguimiento, number> => ({ vencido: 0, hoy: 0, proximo: 0, por_validar: 0 });

/**
 * Seguimiento (11.5): todo lo que se espera de otros, un renglon por persona y ficha, y un renglon por ficha bloqueada.
 * Una ficha con varios motivos (limite, promesa, revision) ocupa una sola fila (T23). Las cuentas por pestaña
 * salen de esta misma lista: Hoy las muestra iguales porque usa esta funcion.
 */
export function leerSeguimiento(l: Lector, ahora: string): { filas: FilaDeSeguimiento[]; cuentas: Record<PestanaDeSeguimiento, number> } {
  const hayProveedores = l.db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'solicitud'").get() !== undefined;
  if (!hayProveedores) return { filas: [], cuentas: cuentasVacias() };
  const umbral = leerConfiguracion(l.db, l.espacioId).reglas.gestionesParaEscalar;
  const esperadas = l.db.prepare(`SELECT f.*, s.id AS solicitud_id, s.estado AS solicitud_estado, s.que_se_pide, c.id AS contacto_id, c.nombre AS contacto,
      c.proveedor_id AS contacto_proveedor_id, p.nombre AS proveedor
    FROM solicitud s JOIN ficha f ON f.id = s.ficha_id JOIN contacto c ON c.id = s.contacto_id LEFT JOIN proveedor p ON p.id = c.proveedor_id
    WHERE f.espacio_id = ? AND f.estado NOT IN ('completada', 'cancelada') AND s.estado IN ('abierta', 'recibida')
    ORDER BY f.numero, s.creada_en, s.rowid`).all(l.espacioId) as FilaEsperada[];
  const bloqueadas = l.db.prepare("SELECT * FROM ficha WHERE espacio_id = ? AND estado = 'bloqueada' ORDER BY numero").all(l.espacioId) as FilaFicha[];

  // La ultima promesa de cada solicitud, si sigue diciendo algo: vigente o incumplida.
  const promesas = new Map((l.db.prepare(`SELECT pr.id, pr.solicitud_id, pr.vence_en, pr.resultado FROM promesa pr
    WHERE pr.version = (SELECT MAX(version) FROM promesa WHERE solicitud_id = pr.solicitud_id) AND pr.resultado IN ('vigente', 'incumplida')`).all() as
    { id: string; solicitud_id: string; vence_en: string; resultado: 'vigente' | 'incumplida' }[]).map((p) => [p.solicitud_id, p]));
  const vigiladas = new Set([...promesasVigiladas(l).values()].flat().map((p) => p.id));
  const revisiones = l.db.prepare(`SELECT r.id, r.ficha_id, r.solicitud_id, r.motivo, r.vence_en FROM revision r JOIN ficha f ON f.id = r.ficha_id
    WHERE f.espacio_id = ? AND r.estado = 'activa' AND (r.solicitud_id IS NOT NULL OR r.motivo = 'bloqueo')`).all(l.espacioId) as
    { id: string; ficha_id: string; solicitud_id: string | null; motivo: string; vence_en: string }[];
  const gestiones = l.db.prepare(`SELECT g.solicitud_id, g.respuesta, g.ocurrida_en FROM gestion g JOIN ficha f ON f.id = g.ficha_id
    WHERE f.espacio_id = ? AND g.solicitud_id IS NOT NULL ORDER BY g.ocurrida_en, g.rowid`).all(l.espacioId) as { solicitud_id: string; respuesta: Respuesta; ocurrida_en: string }[];
  // Lo ultimo que entrego cada persona: las gestiones anteriores ya no cuentan como «sin respuesta».
  const ultimaEntrega = new Map((l.db.prepare('SELECT solicitud_id, MAX(recibida_en) AS en FROM entrega GROUP BY solicitud_id').all() as { solicitud_id: string; en: string }[])
    .map((x) => [x.solicitud_id, x.en]));

  const filas: (FilaDeSeguimiento & { orden: string })[] = [];
  const motivosDe = (f: FilaFicha, promesa: { id: string; venceEn: string } | null, revision: { id: string; venceEn: string } | null) =>
    hechosExigibles({
      id: f.id, abierta: true, limite: f.limite_tipo && f.limite_vigente ? { tipo: f.limite_tipo, valor: f.limite_vigente } : null,
      promesas: promesa ? [promesa] : [], revisiones: revision ? [revision] : [],
    }, ahora, l.zona).map((h) => ({ motivo: h.motivo, desde: h.programadoEn })).sort((a, b) => ORDEN_DE_MOTIVO[a.motivo] - ORDEN_DE_MOTIVO[b.motivo]);
  const limiteVencido = (f: FilaFicha): boolean =>
    Boolean(f.limite_tipo && f.limite_vigente && estaVencido({ tipo: f.limite_tipo, valor: f.limite_vigente }, ahora, l.zona));
  const fichaDe = (f: FilaFicha): FilaDeSeguimiento['ficha'] => ({ id: f.id, numero: f.numero, texto: nombreCorto(f), estado: f.estado });

  for (const e of esperadas) {
    const porRevisar = e.solicitud_estado === 'recibida';
    const p = porRevisar ? undefined : promesas.get(e.solicitud_id);
    const r = porRevisar ? undefined : revisiones.find((x) => x.solicitud_id === e.solicitud_id);
    // La promesa cuenta para «vencido» mientras se vigila: vigente, o incumplida cuyo aviso sigue sin atender.
    const promesaEn = p && vigiladas.has(p.id) ? p.vence_en : null;
    const revisionEn = r?.vence_en ?? null;
    const suyas = respuestasDesde(gestiones.filter((g) => g.solicitud_id === e.solicitud_id).map((g) => ({ respuesta: g.respuesta, ocurridaEn: g.ocurrida_en })),
      ultimaEntrega.get(e.solicitud_id) ?? null);
    filas.push({
      clave: e.solicitud_id, tipo: 'solicitud', ficha: fichaDe(e),
      pestana: pestanaDeSeguimiento({ porRevisar, promesaEn, revisionEn, limiteVencido: limiteVencido(e) }, ahora, l.zona),
      quien: e.contacto, contactoId: e.contacto_id,
      proveedor: e.contacto_proveedor_id && e.proveedor ? { id: e.contacto_proveedor_id, nombre: e.proveedor } : null,
      meDebe: e.que_se_pide,
      promesa: p ? { venceEn: p.vence_en, incumplida: p.resultado === 'incumplida' || ahora > p.vence_en } : null,
      volverEn: revisionEn,
      sinRespuesta: sinRespuestaSeguidas(suyas), escalar: !porRevisar && sugiereEscalar(suyas, umbral),
      // Lo que ya llego no debe promesa ni seguimiento; el limite vencido de la ficha si se sigue diciendo.
      motivos: motivosDe(e, promesaEn && p ? { id: p.id, venceEn: p.vence_en } : null, r ? { id: r.id, venceEn: r.vence_en } : null),
      orden: instanteMasProximo({ promesaEn, revisionEn }) ?? '',
    });
  }
  for (const f of bloqueadas) {
    const r = revisiones.find((x) => x.ficha_id === f.id && x.motivo === 'bloqueo');
    const revisionEn = r?.vence_en ?? null;
    filas.push({
      clave: `bloqueo:${f.id}`, tipo: 'bloqueo', ficha: fichaDe(f),
      pestana: pestanaDeSeguimiento({ porRevisar: false, promesaEn: null, revisionEn, limiteVencido: limiteVencido(f) }, ahora, l.zona),
      quien: f.bloqueo_responsable ?? '', contactoId: null, proveedor: null, meDebe: f.bloqueo_causa ?? '',
      promesa: null, volverEn: revisionEn, sinRespuesta: 0, escalar: false,
      motivos: motivosDe(f, null, r ? { id: r.id, venceEn: r.vence_en } : null),
      orden: revisionEn ?? '',
    });
  }
  filas.sort((a, b) => a.orden.localeCompare(b.orden) || a.ficha.numero - b.ficha.numero || a.quien.localeCompare(b.quien));
  const cuentas = cuentasVacias();
  for (const f of filas) cuentas[f.pestana] += 1;
  return { filas: filas.map(({ orden: _orden, ...f }) => f), cuentas };
}

export function consultarSeguimiento(l: Lector, ahora: string): Seguimiento {
  return { ...momento(l, ahora), ...leerSeguimiento(l, ahora) };
}
export { PESTANAS_DE_SEGUIMIENTO };
