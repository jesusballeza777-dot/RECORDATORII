import { estaVencido, type Limite } from './fechas';

export type Motivo = 'revision_exigible' | 'promesa_incumplida' | 'limite_vencido';
export interface Hecho { fichaId: string; motivo: Motivo; clave: string; programadoEn: string }

export interface FichaVigilada {
  id: string; abierta: boolean; limite: Limite | null;
  revisiones: { id: string; venceEn: string }[];                      // solo activas
  promesas: { id: string; venceEn: string }[];                        // solo vigentes
}

/** Hechos exigibles en este instante. La clave evita avisar dos veces por lo mismo. */
export function hechosExigibles(f: FichaVigilada, ahora: string, zona: string): Hecho[] {
  if (!f.abierta) return [];
  const h: Hecho[] = [];
  for (const r of f.revisiones) if (ahora >= r.venceEn)
    h.push({ fichaId: f.id, motivo: 'revision_exigible', clave: `rev:${r.id}`, programadoEn: r.venceEn });
  for (const p of f.promesas) if (ahora > p.venceEn)
    h.push({ fichaId: f.id, motivo: 'promesa_incumplida', clave: `pro:${p.id}`, programadoEn: p.venceEn });
  if (f.limite && estaVencido(f.limite, ahora, zona))
    h.push({ fichaId: f.id, motivo: 'limite_vencido',
             clave: `lim:${f.id}:${f.limite.valor}`, programadoEn: f.limite.valor });
  return h;
}

/** Hasta 3 fichas: un aviso de Windows por ficha. Mas de 3: un solo aviso resumen. */
export function agruparParaPC(hechos: Hecho[]): { fichas: string[]; resumen: boolean } {
  const fichas = [...new Set(hechos.map((h) => h.fichaId))];
  return { fichas, resumen: fichas.length > 3 };
}

/** ms hasta el proximo despertar del programador: nunca mas de 60 s. */
export const proximaEspera = (ahoraMs: number, siguienteMs: number | null): number =>
  Math.max(1000, Math.min(60_000, siguienteMs === null ? 60_000 : siguienteMs - ahoraMs));
