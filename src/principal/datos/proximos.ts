import type { Proximo, Proximos, TipoDeBloque } from '../../compartido/tipos';
import { aHora } from '../../dominio/calculos';
import { hoyLocal, localAUTC, sumarDias, sumarMinutos, vencimientoDe, type Limite } from '../../dominio/fechas';
import { calendarioDe, esLaboral } from '../../dominio/calendario';
import { hayAgenda } from './agenda';
import { estadoDelCierre, hayAvanceDeCierre, hayCierres } from './cierre';
import { hechoHoy } from './bitacora';
import { leerConfiguracion } from './configuracion';
import type { Lector } from './consultas';
import { notasFijadas } from './notas';

// Lo que viene (burbuja flotante y pantalla Hoy): recordatorios, limites y avisos pospuestos de los proximos dias.
// Solo lee. No crea avisos: los avisos de Windows siguen saliendo por el programador, con sus reglas (10.1).

const DIAS_A_LA_VISTA = 7;
const ANTES_DEL_CIERRE_MIN = 15;
const MAXIMO = 12;
const ABIERTA = "f.estado NOT IN ('completada', 'cancelada')";

interface Fila { cuando: string; id: string; numero: number; version: number; titulo: string | null; texto_original: string }
interface FilaLimite extends Omit<Fila, 'cuando'> { limite_tipo: Limite['tipo']; limite_vigente: string }

/** El titulo, o el primer renglon de lo que se capturo. */
const textoDe = (f: { titulo: string | null; texto_original: string }): string =>
  (f.titulo ?? f.texto_original.split('\n').find((x) => x.trim() !== '') ?? '').trim().slice(0, 140);

export function consultarProximos(l: Lector, ahora: string): Proximos {
  const hasta = sumarMinutos(ahora, DIAS_A_LA_VISTA * 24 * 60);
  const hoy = hoyLocal(ahora, l.zona);
  const lista: Proximo[] = [];
  const agregar = (f: Omit<Fila, 'cuando'>, tipo: Proximo['tipo'], cuando: string, soloDia: boolean): void => {
    lista.push({ fichaId: f.id, numero: f.numero, version: f.version, texto: textoDe(f), tipo, cuando, soloDia });
  };

  const revisiones = l.db.prepare(`SELECT r.vence_en AS cuando, r.motivo, f.id, f.numero, f.version, f.titulo, f.texto_original
    FROM revision r JOIN ficha f ON f.id = r.ficha_id
    WHERE f.espacio_id = ? AND ${ABIERTA} AND r.estado = 'activa' AND r.vence_en > ? AND r.vence_en <= ?`).all(l.espacioId, ahora, hasta) as (Fila & { motivo: string })[];
  // El «volver a preguntar» de una solicitud y la revision de un bloqueo no son recordatorios propios: tienen su forma en la ficha.
  for (const r of revisiones) agregar(r, r.motivo === 'seguimiento' || r.motivo === 'bloqueo' ? 'seguimiento' : r.motivo === 'pronto_pago' ? 'pronto_pago' : 'recordatorio', r.cuando, false);

  const promesas = l.db.prepare(`SELECT p.vence_en AS cuando, f.id, f.numero, f.version, f.titulo, f.texto_original
    FROM promesa p JOIN solicitud s ON s.id = p.solicitud_id JOIN ficha f ON f.id = s.ficha_id
    WHERE f.espacio_id = ? AND ${ABIERTA} AND s.estado = 'abierta' AND p.resultado = 'vigente' AND p.vence_en > ? AND p.vence_en <= ?`).all(l.espacioId, ahora, hasta) as Fila[];
  for (const p of promesas) agregar(p, 'promesa', p.cuando, false);

  const conLimite = l.db.prepare(`SELECT f.id, f.numero, f.version, f.titulo, f.texto_original, f.limite_tipo, f.limite_vigente
    FROM ficha f WHERE f.espacio_id = ? AND ${ABIERTA} AND f.limite_vigente IS NOT NULL AND f.limite_tipo IS NOT NULL`).all(l.espacioId) as FilaLimite[];
  for (const f of conLimite) {
    // Un instante vence en ese momento; un dia, al terminar el dia (10.1).
    const vence = vencimientoDe({ tipo: f.limite_tipo, valor: f.limite_vigente }, l.zona);
    if (vence > ahora && vence <= hasta) agregar(f, 'limite', vence, f.limite_tipo === 'dia');
  }

  const pospuestos = l.db.prepare(`SELECT a.mostrar_desde AS cuando, f.id, f.numero, f.version, f.titulo, f.texto_original
    FROM aviso a JOIN ficha f ON f.id = a.ficha_id
    WHERE f.espacio_id = ? AND ${ABIERTA} AND a.estado = 'pospuesto' AND a.mostrar_desde > ? AND a.mostrar_desde <= ?`).all(l.espacioId, ahora, hasta) as Fila[];
  for (const a of pospuestos) agregar(a, 'pospuesto', a.cuando, false);

  // Los bloques de la agenda que estan por empezar (H03.6): «Junta con Finanzas en 1 h». Los de una ficha ya cerrada no se anuncian.
  if (hayAgenda(l.db)) {
    const bloques = l.db.prepare(`SELECT b.id AS bloque_id, b.fecha, b.inicio_min, b.fin_min, b.tipo, b.titulo AS titulo_bloque, f.id, f.numero, f.version, f.titulo, f.texto_original, f.estado
      FROM bloque b LEFT JOIN ficha f ON f.id = b.ficha_id WHERE b.espacio_id = ? AND b.fecha >= ? AND b.fecha <= ?`).all(l.espacioId, hoy, sumarDias(hoy, DIAS_A_LA_VISTA)) as
      { bloque_id: string; fecha: string; inicio_min: number; fin_min: number; tipo: TipoDeBloque; titulo_bloque: string | null;
        id: string | null; numero: number | null; version: number | null; titulo: string | null; texto_original: string | null; estado: string | null }[];
    for (const b of bloques) {
      if (b.estado === 'completada' || b.estado === 'cancelada') continue;
      let cuando: string;
      try { cuando = localAUTC(`${b.fecha}T${aHora(b.inicio_min)}`, l.zona); } catch { continue; }      // una hora que ese dia no existe (cambio de horario)
      if (cuando <= ahora || cuando > hasta) continue;
      const texto = b.titulo_bloque && b.titulo_bloque.trim() !== '' ? b.titulo_bloque.trim().slice(0, 140) : textoDe({ titulo: b.titulo, texto_original: b.texto_original ?? '' });
      lista.push({ fichaId: b.id, numero: b.numero, version: b.version ?? 0, texto, tipo: 'bloque', cuando, soloDia: false, bloque: { id: b.bloque_id, tipo: b.tipo, fin: aHora(b.fin_min) } });
    }
  }

  lista.sort((a, b) => a.cuando.localeCompare(b.cuando) || (a.numero ?? 0) - (b.numero ?? 0) || a.tipo.localeCompare(b.tipo) || (a.bloque?.id ?? '').localeCompare(b.bloque?.id ?? ''));
  const cuenta = (sql: string, ...p: unknown[]): number => l.db.prepare(sql).pluck().get(l.espacioId, ...p) as number;
  const hecho = hechoHoy(l, hoy);
  const config = leerConfiguracion(l.db, l.espacioId);
  // El cierre del dia (H03.7): se recuerda 15 minutos antes de terminar la jornada, mientras el dia siga sin cerrar.
  const avisoDeCierre = (): Proximos['cierre'] => {
    if (!hayCierres(l.db) || !hayAvanceDeCierre(l.db) || !esLaboral(hoy, calendarioDe(config.jornada))) return null;
    const estado = estadoDelCierre(l, hoy);
    if (estado.cerradoEn) return null;
    try { return { desde: sumarMinutos(localAUTC(`${hoy}T${config.jornada.fin}`, l.zona), -ANTES_DEL_CIERRE_MIN), porDecidir: estado.porDecidir }; } catch { return null; }
  };
  return {
    ahora, hoy, zona: l.zona,
    proximos: lista.slice(0, MAXIMO), total: lista.length,
    vencidos: cuenta(`SELECT COUNT(DISTINCT a.ficha_id) FROM aviso a JOIN ficha f ON f.id = a.ficha_id
      WHERE f.espacio_id = ? AND ${ABIERTA} AND a.estado = 'mostrado'`),
    paraHoy: cuenta("SELECT COUNT(*) FROM ficha f WHERE f.espacio_id = ? AND f.estado IN ('lista', 'en_curso') AND f.plan_fecha = ?", hoy),
    hechasHoy: hecho.completadas.length,
    enBandeja: cuenta("SELECT COUNT(*) FROM ficha f WHERE f.espacio_id = ? AND f.estado = 'bandeja'"),
    burbuja: config.burbuja,
    notas: notasFijadas(l, 3),
    cierre: avisoDeCierre(),
  };
}
