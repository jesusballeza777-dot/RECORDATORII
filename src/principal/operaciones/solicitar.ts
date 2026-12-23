import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoSolicitar } from '../../compartido/tipos';
import { minimoAlcanzable } from '../../dominio/entregas';
import { estaCerrada, TRANSICIONES } from '../../dominio/estados';
import { faltantesSolicitar, horaAcordada, minimoValido, type HoraAcordada } from '../../dominio/solicitudes';
import { cambiarFicha, ErrorOperacion, fichaVigente, nuevoId, type Tx } from '../datos/ejecutar';
import { terminarBloqueo } from './bloqueos';
import type { FilaFicha } from '../datos/filas';
import { conCodigo, type Ctx } from './comun';
import { aInstante, ponerRevision } from './revisiones';

interface FilaContacto { id: string; nombre: string; zona: string; activo: number; proveedor_id: string | null; proveedor: string | null }

/**
 * solicitar (14.2; R02, R14, R19): una solicitud por persona, con su revisión obligatoria y su
 * promesa opcional; la ficha pasa a En espera. Si ya esperaba, suma personas sin cambiar de estado.
 * Todo o nada: si una persona falla, no se guarda ninguna.
 */
export function solicitar(tx: Tx, e: Entrada<'solicitar'>, ctx: Ctx): ResultadoSolicitar {
  const f = fichaVigente(tx, e.fichaId, e.version);
  if (estaCerrada(f.estado)) throw new ErrorOperacion('FICHA_CERRADA');
  const yaEspera = f.estado === 'en_espera';
  if (!yaEspera && !TRANSICIONES[f.estado].includes('en_espera')) {
    throw new ErrorOperacion('TRANSICION_NO_PERMITIDA', { faltantes: ['TRANSICION_NO_PERMITIDA'] });
  }
  const faltan = faltantesSolicitar({ personas: e.personas.length, queSePide: e.queSePide, revision: !!e.revision });
  if (faltan.length > 0) throw new ErrorOperacion(faltan[0]!, { faltantes: faltan });
  const queSePide = e.queSePide!.trim();

  const ids = e.personas.map((p) => p.contactoId);
  if (new Set(ids).size !== ids.length) throw new ErrorOperacion('PERSONA_REPETIDA');
  const leer = tx.db.prepare(`SELECT c.id, c.nombre, c.zona, c.activo, c.proveedor_id, p.nombre AS proveedor
    FROM contacto c LEFT JOIN proveedor p ON p.id = c.proveedor_id WHERE c.id = ? AND c.espacio_id = ?`);
  const yaPedido = tx.db.prepare('SELECT id, estado FROM solicitud WHERE ficha_id = ? AND contacto_id = ?');

  const revisionEn = aInstante(e.revision!, ctx.zona);
  if (revisionEn <= tx.o.ahora) throw new ErrorOperacion('FECHA_PASADA');

  const personas = e.personas.map((p) => {
    const c = leer.get(p.contactoId, tx.o.espacioId) as FilaContacto | undefined;
    if (!c) throw new ErrorOperacion('CONTACTO_NO_ENCONTRADO');
    if (c.activo !== 1) throw new ErrorOperacion('CONTACTO_INACTIVO', { contacto: c.nombre });
    // Una solicitud por persona y ficha. Si la suya ya se cerro (aceptada o descartada), pedirle otra vez la reabre.
    const anterior = yaPedido.get(f.id, c.id) as { id: string; estado: string } | undefined;
    if (anterior && (anterior.estado === 'abierta' || anterior.estado === 'recibida')) throw new ErrorOperacion('SOLICITUD_REPETIDA', { contacto: c.nombre });
    let promesa: HoraAcordada | null = null;
    if (p.promesa) {
      // R19: la hora se convierte con la zona de quien la dijo.
      promesa = conCodigo(() => horaAcordada(p.promesa!.cuando, p.promesa!.de, ctx.zona, c.zona));
      if (promesa.instante <= tx.o.ahora) throw new ErrorOperacion('PROMESA_PASADA', { contacto: c.nombre });
    }
    return { c, promesa, anterior: anterior?.id ?? null };
  });

  // El minimo se compara con las personas que cuentan: las que siguen en pie mas las que se suman o se reabren.
  const enPie = tx.db.prepare("SELECT COUNT(*) FROM solicitud WHERE ficha_id = ? AND estado <> 'descartada'").pluck().get(f.id) as number;
  const reabiertasAceptadas = personas.filter((x) => x.anterior !== null
    && tx.db.prepare("SELECT 1 FROM solicitud WHERE id = ? AND estado = 'aceptada'").get(x.anterior) !== undefined).length;
  const abiertas = enPie + personas.length - reabiertasAceptadas;
  // Sin decirlo, vale el minimo que ya tenia la ficha, hasta donde alcancen las personas: al reabrir una ficha
  // que pedia dos respuestas se le puede volver a pedir a una sola.
  const minimo = e.minimo ?? minimoAlcanzable(f.minimo_respuestas ?? 1, abiertas);
  if (!minimoValido(minimo, abiertas)) throw new ErrorOperacion('MINIMO_INVALIDO', { abiertas });

  // La ficha: En espera, el mínimo y, si no tenía proveedor y todos son del mismo, ese proveedor.
  const cambios: Partial<FilaFicha> = {};
  let nombres: { antes: Record<string, unknown>; despues: Record<string, unknown> } | undefined;
  if (!yaEspera) Object.assign(cambios, { estado: 'en_espera' }, terminarBloqueo(tx, f));
  if (minimo !== (f.minimo_respuestas ?? 1)) cambios.minimo_respuestas = minimo;
  const deProveedor = [...new Set(personas.map((x) => x.c.proveedor_id).filter((x): x is string => x !== null))];
  if (!f.proveedor_id && deProveedor.length === 1) {
    cambios.proveedor_id = deProveedor[0]!;
    nombres = { antes: { proveedor: null }, despues: { proveedor: personas.find((x) => x.c.proveedor_id === deProveedor[0])!.c.proveedor } };
  }

  const solicitudes: string[] = [];
  const poner = tx.db.prepare('INSERT INTO solicitud (id, ficha_id, contacto_id, que_se_pide, creada_en) VALUES (?,?,?,?,?)');
  const sinRevisar = tx.db.prepare("UPDATE entrega SET resultado = 'devuelta', motivo = ?, revisada_en = ? WHERE solicitud_id = ? AND resultado = 'por_revisar'");
  const reabrir = tx.db.prepare("UPDATE solicitud SET estado = 'abierta', que_se_pide = ? WHERE id = ?");
  const prometer = tx.db.prepare(`INSERT INTO promesa (id, solicitud_id, version, vence_en, zona_acordada, creada_en)
    VALUES (?, ?, (SELECT COALESCE(MAX(version), 0) + 1 FROM promesa WHERE solicitud_id = ?), ?, ?, ?)`);
  for (const { c, promesa, anterior } of personas) {
    const solicitudId = anterior ?? nuevoId();
    if (anterior) {
      reabrir.run(queSePide, anterior);
      // Si se le habia dejado de esperar con una entrega sin revisar, esa entrega queda devuelta: lo que falta es lo que ahora se pide.
      sinRevisar.run(queSePide, tx.o.ahora, anterior);
    } else poner.run(solicitudId, f.id, c.id, queSePide, tx.o.ahora);
    if (promesa) prometer.run(nuevoId(), solicitudId, solicitudId, promesa.instante, promesa.zonaAcordada, tx.o.ahora);
    tx.evento({
      fichaId: f.id, tipo: 'solicitud',
      despues: {
        solicitud_id: solicitudId, contacto_id: c.id, contacto: c.nombre, ...(c.proveedor ? { proveedor: c.proveedor } : {}),
        que_se_pide: queSePide, zona_contacto: c.zona, ...(anterior ? { otra_vez: true } : {}),
        ...(promesa ? { promesa: promesa.instante, zona_acordada: promesa.zonaAcordada } : {}),
      },
    });
    ponerRevision(tx, f, 'seguimiento', revisionEn, { solicitudId, contacto: c.nombre });
    solicitudes.push(solicitudId);
  }

  const nueva = Object.keys(cambios).length > 0 ? cambiarFicha(tx, f, yaEspera ? 'editada' : 'estado', cambios, undefined, nombres) : f;
  return { fichaId: nueva.id, version: nueva.version, solicitudes };
}
