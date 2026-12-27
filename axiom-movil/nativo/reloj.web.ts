// Reloj de la vista previa: se puede fijar para que las capturas de pantalla sean repetibles.
import { instanteDe } from "../dominio/fechas";
import { previa } from "./previa.web";

export const ahora = (): string => previa.ahora ?? instanteDe(new Date());

export const zonaDelTelefono = (): string => previa.zona;

export const nuevaClave = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
