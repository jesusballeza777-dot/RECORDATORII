// El respaldo automático de cada semana (0.13.0). Regla pura: cuándo toca y cómo se llama el archivo.
// El dueño elige UNA vez la carpeta y la contraseña; después, al abrir la app, si ya pasaron siete días del último
// respaldo (hecho a mano o solo), Nemi deja ahí un archivo cifrado nuevo. Nunca borra los anteriores y nunca sube nada.
import { diasEntre, horasEntre, sumarMinutos } from "../dominio/fechas.ts";

export const DIAS_ENTRE_RESPALDOS = 7;
/** Si un intento falló (la carpeta ya no está, por ejemplo), no se insiste en cada apertura: se espera este rato. */
export const HORAS_ENTRE_INTENTOS = 20;

export type FalloDeRespaldo = "carpeta" | "clave" | "otro";

export interface EstadoDeRespaldoAuto {
  /** El interruptor de Ajustes. */
  activo: boolean;
  /** La carpeta elegida (su dirección en el teléfono). Vacío = no hay. */
  carpeta: string;
  /** Si la contraseña sigue en el almacén seguro de este teléfono. */
  hayClave: boolean;
  /** Cuándo se creó el último respaldo en este teléfono, a mano o solo. */
  ultimo: string | null;
  /** Cuándo falló el último intento automático. Vacío = no ha fallado desde el último que salió bien. */
  intento: string;
  ahora: string;
}

/** Si en este momento hay que crear el respaldo de la semana. */
export function tocaRespaldar(e: EstadoDeRespaldoAuto): boolean {
  if (!e.activo || !e.carpeta || !e.hayClave) return false;
  if (e.intento && horasEntre(e.intento, e.ahora) < HORAS_ENTRE_INTENTOS && e.intento <= e.ahora) return false;
  if (!e.ultimo) return true;
  // Un reloj atrasado (último respaldo «en el futuro») no dispara nada.
  return e.ultimo <= e.ahora && diasEntre(e.ultimo, e.ahora) >= DIAS_ENTRE_RESPALDOS;
}

/** Desde cuándo toca el siguiente. null = en la próxima apertura. */
export const proximoRespaldo = (ultimo: string | null): string | null => (ultimo ? sumarMinutos(ultimo, DIAS_ENTRE_RESPALDOS * 24 * 60) : null);

/** `marca` es la fecha y hora local ya en forma de nombre de archivo (dominio/fechas → marcaDeArchivo). */
export const nombreDeRespaldoAuto = (marca: string): string => `nemi-respaldo-semanal-${marca}.nemi`;

/**
 * El nombre de la carpeta para enseñarlo: de la dirección que entrega Android
 * («content://…/tree/primary%3ADocuments%2FNemi») queda «Documents/Nemi».
 */
export function nombreDeCarpeta(direccion: string): string {
  if (!direccion) return "";
  try {
    const cola = decodeURIComponent(direccion.split("/tree/").pop() ?? direccion).split("/document/")[0]!;
    const limpio = cola.replace(/^[^:/]*:\/\/[^/]*\//, "").replace(/^(?:primary|home|[0-9A-F]{4}-[0-9A-F]{4}):/i, "").replace(/^\/+|\/+$/g, "");
    return limpio || "la carpeta que elegiste";
  } catch {
    return "la carpeta que elegiste";
  }
}

export const TEXTO_DE_FALLO: Record<FalloDeRespaldo, string> = {
  carpeta: "No pude escribir en la carpeta del respaldo automático. Puede que la hayas movido o borrado. Elige la carpeta otra vez.",
  clave: "La contraseña del respaldo automático ya no está en este teléfono. Vuelve a encenderlo para escribirla.",
  otro: "No se pudo crear el respaldo de esta semana. Tus datos siguen intactos; lo intento de nuevo mañana.",
};
