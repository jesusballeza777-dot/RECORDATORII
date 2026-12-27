// Calculos (21.8). Sin Electron, sin base, sin reloj. Dinero en centavos enteros; porcentajes en puntos base.
// H03.5 trae la capacidad del dia (15.2). El credito (15.1) llega en H03.8.

export type Tramo = { inicio: number; fin: number };                   // minutos del dia

/** Une tramos para no contar dos veces reuniones que se enciman. */
export function minutosOcupados(tramos: Tramo[]): number {
  const t = [...tramos].sort((a, b) => a.inicio - b.inicio);
  let suma = 0, hasta = -1;
  for (const x of t) {
    const desde = Math.max(x.inicio, hasta);
    if (x.fin > desde) { suma += x.fin - desde; hasta = x.fin; }
  }
  return suma;
}

/**
 * Capacidad del dia (15.2): disponible = jornada util − ocupado sin contar dos veces lo encimado − reserva.
 * planes: los minutos de cada tarea planeada; null = tarea sin duracion, que se cuenta aparte.
 */
export function capacidad(utiles: number, ocupado: Tramo[], reserva: number, planes: (number | null)[]) {
  const disponibles = Math.max(0, utiles - minutosOcupados(ocupado) - reserva);
  const planeados = planes.reduce<number>((s, m) => s + (m ?? 0), 0);
  return { disponibles, planeados, exceso: Math.max(0, planeados - disponibles),
           sinDuracion: planes.filter((m) => m === null).length };
}

// --- Extensiones propias de AXIOM (no vienen en el apartado 21.8) ---

/** Recorta un tramo a una ventana (la jornada): lo que queda fuera no quita capacidad. null si no se tocan. */
export function recortar(t: Tramo, ventana: Tramo): Tramo | null {
  const inicio = Math.max(t.inicio, ventana.inicio), fin = Math.min(t.fin, ventana.fin);
  return fin > inicio ? { inicio, fin } : null;
}

/** ¿Se enciman dos tramos? Tocarse en el borde (uno termina cuando empieza el otro) no cuenta. */
export const seEnciman = (a: Tramo, b: Tramo): boolean => a.inicio < b.fin && b.inicio < a.fin;

/** "09:30" → 570. */
export const aMinutosDelDia = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
/** 570 → "09:30". 1440 se escribe "24:00" (el final del dia). */
export const aHora = (min: number): string => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/**
 * Avance de compras a credito (15.1, 21.8). Dinero en centavos enteros; el objetivo en puntos base (7000 = 70 %).
 * avance null = «sin datos». ritmo = de lo que falta por comprar, que parte debe ser a credito.
 */
export function avanceCredito(p: { total: number; credito: number; estimadoAnual: number | null; objetivoPb: number }) {
  const avance = p.total > 0 ? p.credito / p.total : null;
  if (p.estimadoAnual === null) return { avance, ritmo: null, situacion: 'sin_estimado' as const };
  const porComprar = p.estimadoAnual - p.total;
  const falta = (p.objetivoPb / 10000) * p.estimadoAnual - p.credito;
  if (falta <= 0) return { avance, ritmo: 0, situacion: 'meta_asegurada' as const };
  if (porComprar <= 0) return { avance, ritmo: null, situacion: 'no_alcanzable' as const };
  const ritmo = falta / porComprar;
  return { avance, ritmo, situacion: ritmo > 1 ? 'no_alcanzable' as const : 'alcanzable' as const };
}
