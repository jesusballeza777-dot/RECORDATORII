import type { Entrada } from '../../compartido/esquemas';
import { leerConfiguracion } from '../datos/configuracion';
import type { Medio, ResultadoGestion } from '../../compartido/tipos';
import { estaCerrada } from '../../dominio/estados';
import { destinoDePromesa, faltantesGestion, sinRespuestaSeguidas, sugiereEscalar, type Respuesta } from '../../dominio/gestiones';
import { horaAcordada, type HoraAcordada } from '../../dominio/solicitudes';
import { cambiarFicha, ErrorOperacion, fichaVigente, nuevoId, type Tx } from '../datos/ejecutar';
import { conCodigo, type Ctx } from './comun';
import { aInstante, ponerRevision } from './revisiones';

interface FilaSolicitud { id: string; estado: string; contacto: string; zona: string }
interface FilaPromesa { id: string; version: number; vence_en: string; resultado: string }
const ACTIVOS = "('pendiente', 'mostrado', 'pospuesto')";

/** R05: la promesa deja de ser la vigente. Si ya pasó su hora queda incumplida y se anota; si no, renegociada. */
export function cerrarPromesa(tx: Tx, fichaId: string, p: { id: string; version: number; vence_en: string }, contacto: string, actor?: 'reloj'): 'incumplida' | 'renegociada' {
  const destino = destinoDePromesa(p.vence_en, tx.o.ahora);
  tx.db.prepare("UPDATE promesa SET resultado = ?, resuelta_en = ? WHERE id = ? AND resultado = 'vigente'").run(destino, tx.o.ahora, p.id);
  if (destino === 'incumplida') {
    tx.evento({ fichaId, tipo: 'promesa_incumplida', ...(actor ? { actor } : {}), despues: { promesa_id: p.id, contacto, version: p.version, vence_en: p.vence_en } });
  }
  return destino;
}

/**
 * registrarGestion (14.2; R03 a R06 y R12): Francisco contactó a la persona y anota qué pasó.
 * Siempre deja una revisión nueva. «Sin respuesta» y «acuse» no tocan la promesa ni el estado;
 * una promesa nueva no borra la anterior. Atiende los avisos de esa solicitud.
 */
export function registrarGestion(tx: Tx, e: Entrada<'registrarGestion'>, ctx: Ctx): ResultadoGestion {
  const f = fichaVigente(tx, e.fichaId, e.version);
  if (estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
  const s = tx.db.prepare(`SELECT s.id, s.estado, c.nombre AS contacto, c.zona FROM solicitud s JOIN contacto c ON c.id = s.contacto_id
    WHERE s.id = ? AND s.ficha_id = ?`).get(e.solicitudId, f.id) as FilaSolicitud | undefined;
  if (!s) throw new ErrorOperacion('SOLICITUD_NO_ENCONTRADA');
  if (s.estado !== 'abierta') throw new ErrorOperacion('SOLICITUD_CERRADA');

  const faltan = faltantesGestion({ medio: e.medio, respuesta: e.respuesta, revision: !!e.revision, promesa: !!e.promesa });
  if (faltan.length > 0) throw new ErrorOperacion(faltan[0]!, { faltantes: faltan });
  const medio = e.medio as Medio, respuesta = e.respuesta as Respuesta;
  if (respuesta !== 'promesa' && e.promesa) throw new ErrorOperacion('PROMESA_NO_CORRESPONDE');

  const revisionEn = aInstante(e.revision!, ctx.zona);
  if (revisionEn <= tx.o.ahora) throw new ErrorOperacion('FECHA_PASADA');
  let nueva: HoraAcordada | null = null;
  if (e.promesa) {
    nueva = conCodigo(() => horaAcordada(e.promesa!.cuando, e.promesa!.de, ctx.zona, s.zona));
    if (nueva.instante <= tx.o.ahora) throw new ErrorOperacion('PROMESA_PASADA', { contacto: s.contacto });
  }

  // Los avisos vivos de esta solicitud: su revisión y sus promesas. Registrar la gestión los atiende (R03).
  const revisionActiva = tx.db.prepare("SELECT id FROM revision WHERE solicitud_id = ? AND estado = 'activa'").pluck().get(s.id) as string | undefined;
  const promesas = tx.db.prepare('SELECT id, version, vence_en, resultado FROM promesa WHERE solicitud_id = ? ORDER BY version').all(s.id) as FilaPromesa[];
  const claves = [...(revisionActiva ? [`rev:${revisionActiva}`] : []), ...promesas.map((p) => `pro:${p.id}`)];
  const avisos = claves.length === 0 ? [] : tx.db.prepare(
    `SELECT id FROM aviso WHERE ficha_id = ? AND estado IN ${ACTIVOS} AND clave IN (${claves.map(() => '?').join(', ')})`).pluck().all(f.id, ...claves) as string[];

  // La promesa vigente: si ya pasó su hora es incumplida aunque el reloj aún no lo anotara; si llega otra, renegociada.
  const vigente = promesas.find((p) => p.resultado === 'vigente');
  if (vigente && (nueva || tx.o.ahora > vigente.vence_en)) cerrarPromesa(tx, f.id, vigente, s.contacto);
  let promesaVersion: number | null = null;
  if (nueva) {
    promesaVersion = (promesas.at(-1)?.version ?? 0) + 1;
    tx.db.prepare('INSERT INTO promesa (id, solicitud_id, version, vence_en, zona_acordada, creada_en) VALUES (?,?,?,?,?,?)')
      .run(nuevoId(), s.id, promesaVersion, nueva.instante, nueva.zonaAcordada, tx.o.ahora);
  }

  const gestionId = nuevoId();
  const resumen = e.resumen?.trim() ?? '';
  tx.db.prepare('INSERT INTO gestion (id, ficha_id, solicitud_id, medio, respuesta, resumen, ocurrida_en) VALUES (?,?,?,?,?,?,?)')
    .run(gestionId, f.id, s.id, medio, respuesta, resumen, tx.o.ahora);
  const numero = tx.db.prepare('SELECT COUNT(*) FROM gestion WHERE ficha_id = ?').pluck().get(f.id) as number;
  const respuestas = tx.db.prepare('SELECT respuesta FROM gestion WHERE solicitud_id = ? ORDER BY ocurrida_en, rowid').pluck().all(s.id) as Respuesta[];

  // La gestión sube la versión de la ficha (quien tenga la pantalla vieja se entera) y queda en su historial.
  const ficha = cambiarFicha(tx, f, 'gestion', {}, undefined, {
    despues: {
      gestion_id: gestionId, solicitud_id: s.id, numero, contacto: s.contacto, medio, respuesta,
      ...(resumen ? { resumen } : {}),
      ...(nueva ? { promesa: nueva.instante, promesa_version: promesaVersion, zona_acordada: nueva.zonaAcordada, zona_contacto: s.zona } : {}),
    },
  });
  ponerRevision(tx, ficha, 'seguimiento', revisionEn, { solicitudId: s.id, contacto: s.contacto, resuelve: 'atendida' });
  if (avisos.length > 0) {
    tx.db.prepare(`UPDATE aviso SET estado = 'atendido', resuelto_en = ? WHERE id IN (${avisos.map(() => '?').join(', ')})`).run(tx.o.ahora, ...avisos);
  }
  return {
    fichaId: ficha.id, version: ficha.version, gestionId, numero, avisosAtendidos: avisos.length,
    sinRespuesta: sinRespuestaSeguidas(respuestas), escalar: sugiereEscalar(respuestas, leerConfiguracion(tx.db, tx.o.espacioId).reglas.gestionesParaEscalar),
  };
}
