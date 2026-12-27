// Tiempo ocupado y libre de un día a partir de eventos de calendario de solo lectura. Reglas puras.
import { inicioDelDia, minutosEntre } from "../dominio/fechas.ts";
import { aHora, minutosOcupados, recortar, type Tramo } from "../dominio/calculos.ts";
import { huecoLibre } from "../dominio/agenda.ts";

export interface EventoDeCalendario {
  titulo: string;
  /** Instantes en UTC. */
  inicio: string;
  fin: string;
  todoElDia: boolean;
  /** «Libre» en el calendario: no quita tiempo. */
  libre: boolean;
  cancelado: boolean;
}

export interface TramoConTitulo extends Tramo {
  titulo: string;
}

export interface AgendaDelDia {
  ventana: Tramo;
  /** Eventos que sí ocupan tiempo, recortados a la ventana y en orden. */
  ocupados: TramoConTitulo[];
  /** Los mismos, unidos cuando se enciman: 18:00–19:00 y 18:30–19:30 son un solo bloque de 90 minutos. */
  bloques: Tramo[];
  minutosOcupados: number;
  minutosLibres: number;
  /** Eventos que no cuentan (libres o cancelados) para poder explicarlo. */
  ignorados: number;
  /** Primer hueco de la duración pedida a partir de `desde`. null = no cabe. */
  hueco: Tramo | null;
}

/** Minutos del día local (0–1440) de un instante, recortado a ese día. */
function minutosEnElDia(utc: string, dia: string, zona: string): number {
  return Math.max(0, Math.min(1440, minutosEntre(inicioDelDia(dia, zona), utc)));
}

export function unir(tramos: readonly Tramo[]): Tramo[] {
  const orden = [...tramos].sort((a, b) => a.inicio - b.inicio);
  const bloques: Tramo[] = [];
  for (const t of orden) {
    const ultimo = bloques[bloques.length - 1];
    if (ultimo && t.inicio <= ultimo.fin) ultimo.fin = Math.max(ultimo.fin, t.fin);
    else bloques.push({ inicio: t.inicio, fin: t.fin });
  }
  return bloques;
}

/**
 * @param desde minutos del día desde los que se busca hueco (la hora actual si el día es hoy)
 * No reserva nada: solo informa.
 */
export function agendaDelDia(eventos: readonly EventoDeCalendario[], dia: string, zona: string, ventana: Tramo, minutos: number, desde = ventana.inicio): AgendaDelDia {
  const ocupados: TramoConTitulo[] = [];
  let ignorados = 0;
  for (const e of eventos) {
    if (e.cancelado || e.libre) {
      ignorados++;
      continue;
    }
    // Un evento de todo el día marcado como ocupado (un viaje, por ejemplo) ocupa el día completo.
    const t = recortar(e.todoElDia ? { inicio: 0, fin: 1440 } : { inicio: minutosEnElDia(e.inicio, dia, zona), fin: minutosEnElDia(e.fin, dia, zona) }, ventana);
    if (t) ocupados.push({ ...t, titulo: e.titulo });
  }
  ocupados.sort((a, b) => a.inicio - b.inicio || a.fin - b.fin);
  const bloques = unir(ocupados);
  const ocupado = minutosOcupados(bloques);
  return {
    ventana,
    ocupados,
    bloques,
    minutosOcupados: ocupado,
    minutosLibres: ventana.fin - ventana.inicio - ocupado,
    ignorados,
    hueco: huecoLibre(ventana, bloques, minutos, desde),
  };
}

export const textoDeMinutos = (m: number): string => {
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h && r ? `${h} h ${r} min` : h ? `${h} h` : `${r} min`;
};

export const textoDeHueco = (t: Tramo): string => `${aHora(t.inicio)} – ${aHora(t.fin)}`;
