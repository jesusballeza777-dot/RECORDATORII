import { hechosExigibles, instanteDelHecho, type FichaVigilada, type Hecho } from '../../dominio/avisos';
import { vencimientoDe, type Limite } from '../../dominio/fechas';
import type { Lector } from './consultas';

// Lecturas del programador (10.1): que fichas se vigilan y que hechos ya son exigibles.

interface FilaVigilada { id: string; limite_tipo: Limite['tipo'] | null; limite_vigente: string | null; reaperturas: number; cambios_de_limite: number }

/** Fichas abiertas con revision activa o con limite. Las cerradas no se vigilan (T15). */
export function fichasVigiladas(l: Lector): FichaVigilada[] {
  const fichas = l.db.prepare(`SELECT id, limite_tipo, limite_vigente,
      (SELECT COUNT(*) FROM evento e WHERE e.ficha_id = f.id AND e.tipo = 'reabierta') AS reaperturas,
      (SELECT COUNT(*) FROM evento e WHERE e.ficha_id = f.id AND e.tipo = 'limite') AS cambios_de_limite FROM ficha f
    WHERE espacio_id = ? AND estado NOT IN ('completada', 'cancelada')
      AND (limite_vigente IS NOT NULL OR EXISTS (SELECT 1 FROM revision r WHERE r.ficha_id = f.id AND r.estado = 'activa'))`)
    .all(l.espacioId) as FilaVigilada[];
  const revisiones = l.db.prepare(`SELECT r.id, r.ficha_id, r.vence_en FROM revision r JOIN ficha f ON f.id = r.ficha_id
    WHERE f.espacio_id = ? AND r.estado = 'activa'`).all(l.espacioId) as { id: string; ficha_id: string; vence_en: string }[];
  const porFicha = new Map<string, { id: string; venceEn: string }[]>();
  for (const r of revisiones) porFicha.set(r.ficha_id, [...(porFicha.get(r.ficha_id) ?? []), { id: r.id, venceEn: r.vence_en }]);
  return fichas.map((f) => ({
    id: f.id, abierta: true,
    limite: f.limite_tipo && f.limite_vigente ? { tipo: f.limite_tipo, valor: f.limite_vigente } : null,
    revisiones: porFicha.get(f.id) ?? [],
    reaperturas: f.reaperturas,
    cambiosDeLimite: f.cambios_de_limite,
    promesas: [],                                             // llegan con los proveedores, en F02
  }));
}

export interface HechoNuevo extends Hecho { instante: string }

/** Hechos exigibles que todavia no tienen aviso. La clave unica impide repetirlos (10.2). */
export function hechosSinAviso(l: Lector, ahora: string): HechoNuevo[] {
  const existe = l.db.prepare('SELECT 1 FROM aviso WHERE clave = ?').pluck();
  const nuevos: HechoNuevo[] = [];
  for (const f of fichasVigiladas(l)) {
    for (const h of hechosExigibles(f, ahora, l.zona)) {
      if (existe.get(h.clave) === undefined) nuevos.push({ ...h, instante: instanteDelHecho(h, f.limite, l.zona) });
    }
  }
  return nuevos;
}

/** Proximo instante vigilado despues de "ahora": una revision, un limite o un aviso pospuesto. null = nada. */
export function proximoInstante(l: Lector, ahora: string): string | null {
  const candidatos: string[] = [];
  for (const f of fichasVigiladas(l)) {
    for (const r of f.revisiones) if (r.venceEn > ahora) candidatos.push(r.venceEn);
    if (f.limite) {
      // Un instante vence despues de ese segundo; un dia, al empezar el dia siguiente.
      const v = vencimientoDe(f.limite, l.zona);
      if (v >= ahora) candidatos.push(v);
    }
  }
  const aviso = l.db.prepare(`SELECT MIN(a.mostrar_desde) FROM aviso a JOIN ficha f ON f.id = a.ficha_id
    WHERE f.espacio_id = ? AND a.estado IN ('pendiente', 'pospuesto') AND a.mostrar_desde > ?`).pluck().get(l.espacioId, ahora) as string | null;
  if (aviso) candidatos.push(aviso);
  return candidatos.length === 0 ? null : candidatos.reduce((a, b) => (a < b ? a : b));
}
