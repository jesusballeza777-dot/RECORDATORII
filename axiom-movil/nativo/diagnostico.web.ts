// Diagnóstico en la vista previa del navegador: un teléfono de mentira. Solo para ver la pantalla y probarla.
import type { Diagnostico, Permiso } from "../nucleo/diagnostico";
import { previa } from "./previa.web";

export const telefono = (): Pick<Diagnostico, "marca" | "modelo" | "sistema"> => ({
  marca: previa.marca ?? "Vista previa",
  modelo: previa.marca ? "400" : "navegador",
  sistema: previa.marca ? "Android 15 (nivel 35)" : "sin teléfono",
});

export const variante = (): string => "vista previa";

export const permisoDeMicrofono = async (): Promise<Permiso> => (previa.voz === "sin_permiso" ? "denegado" : "concedido");

export const vozEnEspanol = async (): Promise<Diagnostico["voz"]> =>
  previa.voz === "sin_idioma" ? { estado: "falta", idioma: null } : { estado: "instalada", idioma: "es-MX" };
