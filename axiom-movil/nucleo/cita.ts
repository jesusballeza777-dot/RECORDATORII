// Un pendiente dicho como evento para el calendario del teléfono (0.15.0). Regla pura: sin React, sin reloj y sin base.
// Nemi NO escribe en el calendario: abre la app de calendario del teléfono con el evento ya lleno, y la persona lo guarda
// (o no) ahí mismo. Por eso no hace falta el permiso de escribir en el calendario, que sigue prohibido en el APK.
import { hoyLocal, sumarDias, sumarMinutos } from "../dominio/fechas.ts";

/** Cuánto dura el evento que se propone cuando el pendiente tiene hora. Nemi no pregunta duraciones: se ajusta en el calendario. */
export const MINUTOS_DE_EVENTO = 60;
export const LARGO_DE_TITULO_DE_EVENTO = 120;

export interface EventoParaCalendario {
  titulo: string;
  /** Instantes en UTC. En un evento de todo el día, la medianoche UTC de ese día y la del siguiente (así lo pide Android). */
  inicio: string;
  fin: string;
  todoElDia: boolean;
  nota: string;
}

/**
 * El evento que se propone para un pendiente. Nunca inventa una hora: solo hay hora si el pendiente tiene un aviso
 * que cae en su mismo día; si no (sin aviso, o con el aviso en otro día, como el de un recibo que avisa antes), va de
 * todo el día en el día planeado.
 */
export function eventoDe(f: { titulo: string; dia: string; aviso: string | null; paso?: string | null; nota?: string | null }, zona: string): EventoParaCalendario {
  const titulo = f.titulo.replace(/\s+/g, " ").trim().slice(0, LARGO_DE_TITULO_DE_EVENTO);
  const nota = [f.paso ? `Siguiente paso: ${f.paso}` : "", f.nota ?? "", "Apuntado desde Nemi."].map((t) => t.trim()).filter(Boolean).join("\n");
  if (f.aviso && hoyLocal(f.aviso, zona) === f.dia) return { titulo, inicio: f.aviso, fin: sumarMinutos(f.aviso, MINUTOS_DE_EVENTO), todoElDia: false, nota };
  return { titulo, inicio: `${f.dia}T00:00:00Z`, fin: `${sumarDias(f.dia, 1)}T00:00:00Z`, todoElDia: true, nota };
}

/** Lo que se le dice a la persona antes de abrir el calendario. `hora` es la hora local del inicio, ya escrita («18:00»). */
export function textoDeEvento(e: EventoParaCalendario, hora: string): string {
  return e.todoElDia ? "Irá como evento de todo el día: este pendiente no tiene hora." : `Irá a las ${hora}, con una hora de duración. Lo puedes cambiar en tu calendario.`;
}
