import {
  diaDeSemana, estaVencido, horaLocal, hoyLocal, proximaHoraLocal, segundosEntre, vencimientoDe, type Limite,
} from './fechas';

export type Motivo = 'revision_exigible' | 'promesa_incumplida' | 'limite_vencido';
export interface Hecho { fichaId: string; motivo: Motivo; clave: string; programadoEn: string }

export interface FichaVigilada {
  id: string; abierta: boolean; limite: Limite | null;
  revisiones: { id: string; venceEn: string }[];                      // solo activas
  promesas: { id: string; venceEn: string }[];                        // solo vigentes
  /** Extension de AXIOM: veces que se reabrio. Tras reabrir, un limite ya vencido vuelve a avisar. */
  reaperturas?: number;
  /** Extension de AXIOM: veces que se fijo o cambio el limite. Si vuelve a un valor ya avisado, avisa otra vez. */
  cambiosDeLimite?: number;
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
             clave: `lim:${f.id}:${f.limite.valor}${f.reaperturas ? `:r${f.reaperturas}` : ''}${(f.cambiosDeLimite ?? 0) > 1 ? `:c${f.cambiosDeLimite}` : ''}`, programadoEn: f.limite.valor });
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

// --- Extensiones propias de AXIOM (no vienen en el apartado 21.6) ---

/** Instante real del hecho: la hora de la revision, o el momento en que vencio el limite. */
export function instanteDelHecho(h: Hecho, limite: Limite | null, zona: string): string {
  return h.motivo === 'limite_vencido' && limite ? vencimientoDe(limite, zona) : h.programadoEn;
}

/** R18: lleva la marca de atrasado si se descubre mas de 2 minutos despues de su hora. */
export const estaAtrasado = (instante: string, ahora: string): boolean => segundosEntre(instante, ahora) > 120;

/** Silencio (10.6): de "desde" a "hasta" en hora local. Puede cruzar la medianoche. Iguales = sin silencio. */
export function enSilencio(ahora: string, zona: string, desde: string, hasta: string): boolean {
  if (desde === hasta) return false;
  const h = horaLocal(ahora, zona);
  return desde < hasta ? h >= desde && h < hasta : h >= desde || h < hasta;
}

/** Instante en que termina el silencio en curso. */
export const finDelSilencio = (ahora: string, zona: string, hasta: string): string => proximaHoraLocal(ahora, zona, hasta);

export interface ReglasDeRepaso { activo: boolean; dias: number[]; inhabiles: string[]; inicio: string }

/**
 * Repaso de la mañana (10.6): una vez por dia laboral, desde el inicio de la jornada.
 * Si la PC se enciende despues, toca al iniciar, siempre que no se haya hecho ese dia.
 */
export function tocaRepaso(ahora: string, zona: string, r: ReglasDeRepaso, ultimoDia: string | null): boolean {
  if (!r.activo) return false;
  const hoy = hoyLocal(ahora, zona);
  if (ultimoDia === hoy) return false;
  if (!r.dias.includes(diaDeSemana(ahora, zona)) || r.inhabiles.includes(hoy)) return false;
  return horaLocal(ahora, zona) >= r.inicio;
}
