// Tiempo ocupado y libre de un día a partir de eventos de calendario de solo lectura. Reglas puras.
import { hoyLocal, horaLocal, localAUTC, sumarDias, sumarMinutos } from "../dominio/fechas.ts";
import { aHora, aMinutosDelDia, minutosOcupados, recortar, type Tramo } from "../dominio/calculos.ts";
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

/**
 * La hora que marca el reloj local en ese instante, en minutos (0–1440), recortada a ese día.
 * Se usa la hora del reloj y no los minutos transcurridos desde medianoche: así, el día que cambia el horario
 * (23 o 25 horas, o sin 00:00) un evento de las 18:00 sigue apareciendo a las 18:00.
 */
function minutosEnElDia(utc: string, dia: string, zona: string): number {
  const suDia = hoyLocal(utc, zona);
  if (suDia < dia) return 0;
  if (suDia > dia) return 1440;
  return aMinutosDelDia(horaLocal(utc, zona));
}

/**
 * Los días (primero y último) que ocupa un evento «de todo el día».
 * Android los guarda de medianoche a medianoche en UTC; iOS, en hora local. Si se leyera el de Android como hora local,
 * en México un evento del día 5 aparecería también el día 4 (empieza a las 18:00 del 4). Por eso, cuando el inicio es
 * exactamente medianoche UTC, el día se toma de la fecha UTC. El fin no cuenta: el evento termina al empezar ese día.
 */
export function diasDeTodoElDia(e: Pick<EventoDeCalendario, "inicio" | "fin">, zona: string): [string, string] {
  const enUTC = e.inicio.endsWith("T00:00:00Z");
  const diaDe = (utc: string): string => (enUTC ? utc.slice(0, 10) : hoyLocal(utc, zona));
  const desde = diaDe(e.inicio);
  const hasta = e.fin > e.inicio ? diaDe(sumarMinutos(e.fin, -1)) : desde;
  return [desde, hasta < desde ? desde : hasta];
}

/**
 * Entre qué instantes pedirle eventos al teléfono para cubrir un día local: de mediodía del día anterior a mediodía del
 * siguiente. El mediodía existe siempre (la medianoche no: hay zonas donde el reloj salta a esa hora) y el margen alcanza
 * a los eventos de todo el día guardados en UTC. Lo que sobra lo descarta `agendaDelDia`.
 */
export const rangoParaConsultar = (dia: string, zona: string): [string, string] => [localAUTC(`${sumarDias(dia, -1)}T12:00`, zona), localAUTC(`${sumarDias(dia, 1)}T12:00`, zona)];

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
    if (e.todoElDia) {
      // Un evento de todo el día marcado como ocupado (un viaje, por ejemplo) ocupa el día completo… si es de este día.
      const [desde, hasta] = diasDeTodoElDia(e, zona);
      if (dia < desde || dia > hasta) continue;
    }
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
