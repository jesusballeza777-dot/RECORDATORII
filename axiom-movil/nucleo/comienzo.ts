// «Nuevo comienzo» (0.14.0). Hay días en que cuesta menos retomar algo: el lunes, el primero del mes, el primer día del
// año y, en México, el día después de Reyes, cuando se acaban las fiestas. Ese día el compañero lo dice en su aviso de
// la mañana y en su saludo. Es una frase de ánimo y nada más: no borra, no mueve y no cuenta nada (reglas 3 y 6:
// lo de ayer conserva su fecha, y no hay «fallaste»).
// Regla pura: recibe el día local (AAAA-MM-DD).
import { diaDeSemanaDe } from "../dominio/fechas.ts";

export type ClaseDeComienzo = "anio" | "regreso" | "mes" | "semana";
export interface Comienzo {
  clase: ClaseDeComienzo;
  /** Dos palabras, para pegarlas a un aviso: «Semana nueva». */
  corto: string;
  /** La frase completa, para el saludo. */
  frase: string;
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** El comienzo que toca ese día, o null. Si coinciden varios gana el más grande: año, regreso, mes, semana. */
export function nuevoComienzo(dia: string): Comienzo | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return null;
  const mes = Number(dia.slice(5, 7));
  const numero = Number(dia.slice(8, 10));
  if (mes < 1 || mes > 12) return null;
  if (mes === 1 && numero === 1) return { clase: "anio", corto: "Año nuevo", frase: "Año nuevo, hoja en blanco. Elige una sola cosa para empezar." };
  if (mes === 1 && numero === 7) return { clase: "regreso", corto: "Se acabaron las fiestas", frase: "Se acabaron las fiestas. Buen día para retomar tu rutina, de a poco." };
  if (numero === 1) return { clase: "mes", corto: "Mes nuevo", frase: `Empieza ${MESES[mes - 1]}. Lo del mes pasado ya quedó atrás: hoy cuenta de nuevo.` };
  if (diaDeSemanaDe(dia) === 1) return { clase: "semana", corto: "Semana nueva", frase: "Semana nueva. Tus hábitos empiezan de cero y lo de la semana pasada ya quedó atrás." };
  return null;
}
