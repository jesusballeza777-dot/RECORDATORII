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
