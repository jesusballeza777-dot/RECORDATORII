// El día de hoy: qué sigue, qué quedó de días anteriores y cómo va el plan. Reglas puras.

export interface FichaDelDia {
  id: string;
  titulo: string;
  dia: string;
  aviso: string | null;
  hecha: number;
  cancelada?: number;
}

export interface ResumenDelDia<T extends FichaDelDia> {
  /** Tareas vigentes planeadas para hoy (hechas o no). Es el denominador de la barra. */
  plan: T[];
  /** De ese plan, las que faltan, en el orden en que conviene verlas. */
  porHacer: T[];
  hechas: T[];
  /** Pendientes de días anteriores. Conservan su fecha: nunca se mueven solas a hoy. */
  anteriores: T[];
  /** Pendientes de días futuros, los más cercanos primero. */
  proximas: T[];
  /** La que sigue: la del aviso más cercano que aún no pasa; si no hay, la primera del plan. */
  siguiente: T | null;
  total: number;
  completadas: number;
  /** null = día por planear. Nunca 100 % para una lista vacía. */
  porcentaje: number | null;
  estado: "por_planear" | "en_curso" | "completo";
}

const porAviso = <T extends FichaDelDia>(a: T, b: T): number =>
  a.aviso && b.aviso ? (a.aviso < b.aviso ? -1 : a.aviso > b.aviso ? 1 : 0) : a.aviso ? -1 : b.aviso ? 1 : 0;

/**
 * Barra diaria = tareas completadas del plan de hoy ÷ tareas vigentes planeadas para hoy.
 * Completar una tarea de ayer no cambia el denominador; cancelar una del plan la saca de él.
 */
export function resumenDelDia<T extends FichaDelDia>(fichas: readonly T[], hoy: string, ahora: string): ResumenDelDia<T> {
  const vigentes = fichas.filter((f) => !f.cancelada);
  const plan = vigentes.filter((f) => f.dia === hoy);
  const porHacer = plan.filter((f) => !f.hecha).sort(porAviso);
  const hechas = plan.filter((f) => f.hecha);
  const anteriores = vigentes.filter((f) => f.dia < hoy && !f.hecha).sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : porAviso(a, b)));
  const proximas = vigentes.filter((f) => f.dia > hoy && !f.hecha).sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : porAviso(a, b)));
  const siguiente = porHacer.find((f) => f.aviso !== null && f.aviso > ahora) ?? porHacer[0] ?? null;
  const total = plan.length;
  const completadas = hechas.length;
  return {
    plan,
    porHacer,
    hechas,
    anteriores,
    proximas,
    siguiente,
    total,
    completadas,
    porcentaje: total ? Math.floor((completadas * 100) / total) : null,
    estado: total === 0 ? "por_planear" : completadas === total ? "completo" : "en_curso",
  };
}

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

/** «1 de 3 completados», «Día por planear», «Plan del día completo». */
export function textoDelPlan(r: Pick<ResumenDelDia<FichaDelDia>, "total" | "completadas" | "estado">): string {
  if (r.estado === "por_planear") return "Día por planear";
  if (r.estado === "completo") return r.total === 1 ? "Plan del día completo · 1 de 1" : `Plan del día completo · ${r.total} de ${r.total}`;
  return `${r.completadas} de ${r.total} completados`;
}

/** La respuesta a «¿Qué tengo hoy?»: separa lo de hoy de lo atrasado y no suma lo uno con lo otro. */
export function respuestaDeHoy(r: Pick<ResumenDelDia<FichaDelDia>, "total" | "completadas" | "estado" | "anteriores">): string {
  const faltan = r.total - r.completadas;
  const atras = r.anteriores.length;
  const cola = atras ? ` y ${plural(atras, "anterior", "anteriores")}` : "";
  if (r.estado === "por_planear") return atras ? `No has planeado nada para hoy. Tienes ${plural(atras, "pendiente", "pendientes")} de días anteriores.` : "No tienes pendientes para hoy.";
  if (r.estado === "completo") return atras ? `Terminaste lo de hoy (${r.total} de ${r.total}). Te ${atras === 1 ? "queda" : "quedan"} ${plural(atras, "anterior", "anteriores")}.` : `Terminaste lo de hoy: ${r.total} de ${r.total}.`;
  return `${faltan === 1 ? "Queda" : "Quedan"} ${faltan} de ${r.total} para hoy${cola}.`;
}

/**
 * Cuánto falta para un aviso, dicho corto: «en 10 horas», «en 25 minutos», «ahora», «hace 2 horas».
 * Los dos instantes van en UTC. Sin aviso devuelve null: no se inventa una hora.
 */
export function cuantoFalta(aviso: string | null, ahora: string): string | null {
  if (!aviso) return null;
  const ms = Date.parse(aviso) - Date.parse(ahora);
  if (!Number.isFinite(ms)) return null;
  const minutos = Math.round(Math.abs(ms) / 60000);
  if (minutos < 1) return "ahora";
  const tramo = minutos < 60 ? (minutos === 1 ? "1 minuto" : `${minutos} minutos`) : minutos < 1440 ? (Math.round(minutos / 60) === 1 ? "1 hora" : `${Math.round(minutos / 60)} horas`) : Math.round(minutos / 1440) === 1 ? "1 día" : `${Math.round(minutos / 1440)} días`;
  return ms > 0 ? `en ${tramo}` : `hace ${tramo}`;
}

// ── Lo que se tomó de las mejores apps de pendientes (0.11.0) ──────────────────────────────────────────────────────

/** Las partes del día en que se acomoda lo de hoy. «sin_hora» es lo que no tiene aviso: no se le inventa una hora. */
export type ParteDelDia = "manana" | "tarde" | "noche" | "sin_hora";
export const NOMBRE_DE_PARTE: Record<ParteDelDia, string> = { manana: "En la mañana", tarde: "En la tarde", noche: "En la noche", sin_hora: "Sin hora" };
const ORDEN_DE_PARTES: readonly ParteDelDia[] = ["manana", "tarde", "noche", "sin_hora"];
/** Con menos pendientes que esto la lista se queda corrida: los letreros estorbarían más de lo que ayudan. */
export const MINIMO_PARA_PARTES = 4;

/** `hora` es la hora local del aviso («18:30») o null. Mañana: antes de las 12. Tarde: de 12 a 18:59. Noche: desde las 19. */
export const parteDe = (hora: string | null): ParteDelDia => (!hora ? "sin_hora" : hora < "12:00" ? "manana" : hora < "19:00" ? "tarde" : "noche");

/**
 * Lo de hoy por partes del día, en orden y sin partes vacías. Cada pendiente conserva su lugar dentro de su parte.
 * Devuelve una sola parte sin nombre (`parte: null`) cuando separar no ayuda: pocos pendientes o todos en la misma.
 */
export function porPartes<T>(fichas: readonly T[], horaDe: (f: T) => string | null): { parte: ParteDelDia | null; fichas: T[] }[] {
  const grupos = ORDEN_DE_PARTES.map((parte) => ({ parte, fichas: fichas.filter((f) => parteDe(horaDe(f)) === parte) })).filter((g) => g.fichas.length);
  if (fichas.length < MINIMO_PARA_PARTES || grupos.length < 2) return fichas.length ? [{ parte: null, fichas: [...fichas] }] : [];
  return grupos;
}

export interface OpcionDePosponer {
  clave: "manana" | "sabado" | "lunes";
  /** El letrero del botón. */
  t: string;
  dia: string;
  /** Cómo se dice en el mensaje: «pasó a mañana», «pasó al sábado». */
  dicho: string;
}

/**
 * A dónde pasar un pendiente con un toque: mañana, el fin de semana o el lunes. Solo se ofrecen los que son un día
 * distinto y cercano; la persona siempre puede elegir otro día. `diaDeSemana`: 1 = lunes … 7 = domingo.
 */
export function opcionesDePosponer(hoy: string, diaDeSemana: number, sumar: (dia: string, n: number) => string): OpcionDePosponer[] {
  const opciones: OpcionDePosponer[] = [{ clave: "manana", t: "Mañana", dia: sumar(hoy, 1), dicho: "a mañana" }];
  // El sábado, si hoy es de lunes a jueves (el viernes, «mañana» ya es el sábado).
  if (diaDeSemana >= 1 && diaDeSemana <= 4) opciones.push({ clave: "sabado", t: "El sábado", dia: sumar(hoy, 6 - diaDeSemana), dicho: "al sábado" });
  // El lunes que viene, si no es mañana mismo.
  if (diaDeSemana !== 7) opciones.push({ clave: "lunes", t: "El lunes", dia: sumar(hoy, 8 - diaDeSemana), dicho: "al lunes" });
  return opciones;
}
