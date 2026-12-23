import type { Proximo, Proximos } from '../../compartido/tipos';
import { hoyLocal, sumarMinutos, vencimientoDe, type Limite } from '../../dominio/fechas';
import { hechoHoy } from './bitacora';
import { leerConfiguracion } from './configuracion';
import type { Lector } from './consultas';
import { notasFijadas } from './notas';

// Lo que viene (burbuja flotante y pantalla Hoy): recordatorios, limites y avisos pospuestos de los proximos dias.
// Solo lee. No crea avisos: los avisos de Windows siguen saliendo por el programador, con sus reglas (10.1).

const DIAS_A_LA_VISTA = 7;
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

  lista.sort((a, b) => a.cuando.localeCompare(b.cuando) || a.numero - b.numero || a.tipo.localeCompare(b.tipo));
  const cuenta = (sql: string, ...p: unknown[]): number => l.db.prepare(sql).pluck().get(l.espacioId, ...p) as number;
  const hecho = hechoHoy(l, hoy);
  return {
    ahora, hoy, zona: l.zona,
    proximos: lista.slice(0, MAXIMO), total: lista.length,
    vencidos: cuenta(`SELECT COUNT(DISTINCT a.ficha_id) FROM aviso a JOIN ficha f ON f.id = a.ficha_id
      WHERE f.espacio_id = ? AND ${ABIERTA} AND a.estado = 'mostrado'`),
    paraHoy: cuenta("SELECT COUNT(*) FROM ficha f WHERE f.espacio_id = ? AND f.estado IN ('lista', 'en_curso') AND f.plan_fecha = ?", hoy),
    hechasHoy: hecho.completadas.length,
    enBandeja: cuenta("SELECT COUNT(*) FROM ficha f WHERE f.espacio_id = ? AND f.estado = 'bandeja'"),
    burbuja: leerConfiguracion(l.db, l.espacioId).burbuja,
    notas: notasFijadas(l, 3),
  };
}
