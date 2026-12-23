import type { Entrada } from '../../compartido/esquemas';
import type { ResultadoPiloto } from '../../compartido/tipos';
import { diaValido, hoyLocal } from '../../dominio/fechas';
import { faltaEnInicio, faltaEnJornada } from '../../dominio/piloto';
import { ErrorOperacion, type Tx } from '../datos/ejecutar';
import { CLAVE_DE_PILOTO, jornadasDe, leerPiloto, type PilotoGuardado } from '../datos/piloto';
import { conCodigo, type Ctx } from './comun';

function guardar(tx: Tx, p: PilotoGuardado): void {
  tx.db.prepare(`INSERT INTO configuracion (espacio_id, clave, valor) VALUES (?, ?, ?)
    ON CONFLICT (espacio_id, clave) DO UPDATE SET valor = excluded.valor`).run(tx.o.espacioId, CLAVE_DE_PILOTO, JSON.stringify(p));
}

/**
 * marcarRequisito (H03.10, 17.1): Francisco da por cumplido (o deja de dar por cumplido) un requisito para usar datos reales.
 * AXIOM no lo comprueba: solo guarda cuándo lo dijo. Marcar lo que ya está igual no escribe.
 */
export function marcarRequisito(tx: Tx, e: Entrada<'marcarRequisito'>): ResultadoPiloto {
  const p = leerPiloto(tx.db, tx.o.espacioId), estaba = p.requisitos[e.requisito] !== undefined;
  if (estaba === e.cumplido) return { cambio: false };
  if (e.cumplido) p.requisitos[e.requisito] = tx.o.ahora; else delete p.requisitos[e.requisito];
  guardar(tx, p);
  tx.evento({ tipo: 'piloto', antes: { requisito: e.requisito, cumplido: estaba }, despues: { accion: 'requisito', requisito: e.requisito, cumplido: e.cumplido } });
  return { cambio: true };
}

/**
 * empezarPiloto (H03.10, 16.6): el día en que empiezan las diez jornadas. Se puede corregir; lo anotado en cada día se conserva.
 * inicio null: todavía no empieza.
 */
export function empezarPiloto(tx: Tx, e: Entrada<'empezarPiloto'>, ctx: Ctx): ResultadoPiloto {
  const p = leerPiloto(tx.db, tx.o.espacioId);
  if (e.inicio !== null) {
    conCodigo(() => diaValido(e.inicio!));
    const falta = faltaEnInicio(e.inicio, hoyLocal(tx.o.ahora, ctx.zona));
    if (falta) throw new ErrorOperacion(falta);
    if (jornadasDe(tx.db, tx.o.espacioId, e.inicio).length === 0) throw new ErrorOperacion('SIN_DIAS_LABORALES');
  }
  if (p.inicio === e.inicio) return { cambio: false };
  const antes = p.inicio;
  p.inicio = e.inicio;
  guardar(tx, p);
  tx.evento({ tipo: 'piloto', antes: { inicio: antes }, despues: { accion: 'inicio', inicio: e.inicio, jornadas: jornadasDe(tx.db, tx.o.espacioId, e.inicio) } });
  return { cambio: true };
}

/**
 * anotarJornada (H03.10, 16.6): lo que solo Francisco sabe de una jornada del piloto: cuántos minutos le tomó la revisión de la
 * mañana y qué estorbó. Solo jornadas del piloto que ya llegaron. Anotar lo mismo no escribe.
 */
export function anotarJornada(tx: Tx, e: Entrada<'anotarJornada'>, ctx: Ctx): ResultadoPiloto {
  conCodigo(() => diaValido(e.fecha));
  const p = leerPiloto(tx.db, tx.o.espacioId);
  const revisionMin = e.revisionMin ?? null, nota = (e.nota ?? '').trim() || null;
  const falta = faltaEnJornada({ fecha: e.fecha, revisionMin }, jornadasDe(tx.db, tx.o.espacioId, p.inicio), hoyLocal(tx.o.ahora, ctx.zona));
  if (falta) throw new ErrorOperacion(falta);
  const antes = p.jornadas[e.fecha] ?? { revisionMin: null, nota: null };
  if (antes.revisionMin === revisionMin && antes.nota === nota) return { cambio: false };
  if (revisionMin === null && nota === null) delete p.jornadas[e.fecha]; else p.jornadas[e.fecha] = { revisionMin, nota };
  guardar(tx, p);
  tx.evento({ tipo: 'piloto', antes: { fecha: e.fecha, revision_min: antes.revisionMin, nota: antes.nota }, despues: { accion: 'jornada', fecha: e.fecha, revision_min: revisionMin, nota } });
  return { cambio: true };
}
