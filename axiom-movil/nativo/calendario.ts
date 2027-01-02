// Calendario del teléfono, solo lectura. No se guardan títulos ni se escribe nada en él: para apuntar un pendiente se
// abre la app de calendario con el evento ya lleno y la persona lo guarda ahí (abrirCalendarioCon).
import { PermissionsAndroid, Platform } from "react-native";
import { createEventInCalendarAsync, EntityTypes } from "expo-calendar";
import * as Cal from "expo-calendar/next";
import { instanteDe } from "../dominio/fechas";
import { rangoParaConsultar, type EventoDeCalendario } from "../nucleo/libre";
import type { EventoParaCalendario } from "../nucleo/cita";

export interface CalendarioVisible {
  id: string;
  nombre: string;
}

export async function hayPermisoDeCalendario(): Promise<boolean> {
  try {
    return Platform.OS === "android" ? await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_CALENDAR) : (await Cal.getCalendarPermissions()).granted;
  } catch {
    return false;
  }
}

export async function pedirPermisoDeCalendario(): Promise<boolean> {
  return Platform.OS === "android"
    ? (await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CALENDAR)) === "granted"
    : (await Cal.requestCalendarPermissions()).granted;
}

export async function calendariosVisibles(): Promise<CalendarioVisible[]> {
  return (await Cal.getCalendars(EntityTypes.EVENT)).map((c) => ({ id: c.id, nombre: c.title }));
}

/**
 * Los eventos de ese calendario alrededor de ese día local (con margen; `agendaDelDia` descarta lo que no es del día).
 * Se leen al momento y no se guardan.
 */
export async function eventosDelDia(calendario: string, dia: string, zona: string): Promise<EventoDeCalendario[]> {
  const [desde, hasta] = rangoParaConsultar(dia, zona);
  const eventos = await Cal.listEvents([calendario], new Date(desde), new Date(hasta));
  return eventos.map((e) => ({
    titulo: "",
    inicio: instanteDe(new Date(e.startDate)),
    fin: instanteDe(new Date(e.endDate)),
    todoElDia: !!e.allDay,
    libre: e.availability === "free",
    cancelado: e.status === "canceled",
  }));
}

/**
 * Abre la app de calendario del teléfono con un evento ya lleno (0.15.0). Nemi no escribe nada: la persona lo guarda o
 * lo descarta ahí. No pide permiso. Android no avisa si al final se guardó, así que aquí solo se sabe si se pudo abrir.
 */
export async function abrirCalendarioCon(e: EventoParaCalendario): Promise<boolean> {
  try {
    await createEventInCalendarAsync({ title: e.titulo, startDate: new Date(e.inicio), endDate: new Date(e.fin), allDay: e.todoElDia, notes: e.nota });
    return true;
  } catch {
    return false;
  }
}
