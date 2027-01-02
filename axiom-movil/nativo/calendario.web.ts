// Calendario de la vista previa: dos calendarios ficticios, uno con eventos que se enciman.
import { localAUTC } from "../dominio/fechas";
import type { EventoDeCalendario } from "../nucleo/libre";
import type { EventoParaCalendario } from "../nucleo/cita";
import { almacen, previa } from "./previa.web";

export interface CalendarioVisible {
  id: string;
  nombre: string;
}

export const hayPermisoDeCalendario = async (): Promise<boolean> => previa.calendario === "concedido";

export async function pedirPermisoDeCalendario(): Promise<boolean> {
  if (previa.calendario === "negado") return false;
  previa.calendario = "concedido";
  return true;
}

export const calendariosVisibles = async (): Promise<CalendarioVisible[]> => [
  { id: "personal", nombre: "Personal (ficticio)" },
  { id: "libre", nombre: "Sin eventos (ficticio)" },
];

export async function eventosDelDia(calendario: string, dia: string, zona: string): Promise<EventoDeCalendario[]> {
  if (calendario !== "personal") return [];
  const e = (inicio: string, fin: string, extra: Partial<EventoDeCalendario> = {}): EventoDeCalendario => ({
    titulo: "",
    inicio: localAUTC(`${dia}T${inicio}`, zona),
    fin: localAUTC(`${dia}T${fin}`, zona),
    todoElDia: false,
    libre: false,
    cancelado: false,
    ...extra,
  });
  return [e("18:00", "19:00"), e("18:30", "19:30"), e("12:00", "13:00", { libre: true }), e("20:00", "21:00", { cancelado: true })];
}

/** En la vista previa no hay app de calendario: se anota lo que se habría abierto (window.axiom.calendarioAbierto()). */
export async function abrirCalendarioCon(e: EventoParaCalendario): Promise<boolean> {
  if (previa.calendario === "roto") return false;
  almacen.guardar("axiom-calendario-abierto", JSON.stringify([...(JSON.parse(almacen.leer("axiom-calendario-abierto") ?? "[]") as unknown[]), e]));
  return true;
}
