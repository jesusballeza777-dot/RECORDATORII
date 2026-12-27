// Calendario del teléfono, solo lectura. No se guardan títulos ni se escribe nada en él.
import { PermissionsAndroid, Platform } from "react-native";
import { EntityTypes } from "expo-calendar";
import * as Cal from "expo-calendar/next";
import { inicioDelDia, instanteDe, sumarDias } from "../dominio/fechas";
import type { EventoDeCalendario } from "../nucleo/libre";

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

/** Los eventos de ese calendario que tocan ese día local. Se leen al momento y no se guardan. */
export async function eventosDelDia(calendario: string, dia: string, zona: string): Promise<EventoDeCalendario[]> {
  const inicio = new Date(inicioDelDia(dia, zona));
  const fin = new Date(inicioDelDia(sumarDias(dia, 1), zona));
  const eventos = await Cal.listEvents([calendario], inicio, fin);
  return eventos.map((e) => ({
    titulo: "",
    inicio: instanteDe(new Date(e.startDate)),
    fin: instanteDe(new Date(e.endDate)),
    todoElDia: !!e.allDay,
    libre: e.availability === "free",
    cancelado: e.status === "canceled",
  }));
}
