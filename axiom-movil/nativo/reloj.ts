// El reloj, la zona y las claves vienen del teléfono. Las reglas nunca los leen por su cuenta: los reciben.
import { randomUUID } from "expo-crypto";
import { instanteDe, zonaValida } from "../dominio/fechas";

export const ahora = (): string => instanteDe(new Date());

export function zonaDelTelefono(): string {
  const zona = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zona && zonaValida(zona) ? zona : "America/Monterrey";
}

export const nuevaClave = (): string => randomUUID();
