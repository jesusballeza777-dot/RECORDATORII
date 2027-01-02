// Para qué es un color. Ninguna pieza recibe un color a mano: recibe una clase (de qué trata) o una intención.
import type { Paleta } from "./paletas";

/**
 * `accion` = lo que se puede tocar; `identidad` = celebración y detalles de Nemi (nunca un botón de guardar);
 * `exito`, `atencion` y `error` = estados, siempre con su palabra o su icono; `neutro` = sin significado propio.
 */
export type Intencion = "accion" | "identidad" | "exito" | "atencion" | "error" | "neutro";

/**
 * Los colores de una intención: el fuerte (letra, icono o relleno), la letra que va encima del fuerte y su fondo suave.
 * Solo `accion` e `identidad` se usan de relleno con letra encima; los estados van como letra sobre su fondo suave.
 */
export function coloresDe(c: Paleta, i: Intencion): { fuerte: string; sobre: string; suave: string } {
  if (i === "accion") return { fuerte: c.acento, sobre: c.sobre, suave: c.acentoSuave };
  if (i === "identidad") return { fuerte: c.secundario, sobre: c.sobre, suave: c.secundarioSuave };
  if (i === "exito") return { fuerte: c.exito, sobre: c.panel, suave: c.exitoSuave };
  if (i === "atencion") return { fuerte: c.atencion, sobre: c.panel, suave: c.atencionSuave };
  if (i === "error") return { fuerte: c.error, sobre: c.panel, suave: c.errorSuave };
  return { fuerte: c.tinta, sobre: c.panel, suave: c.panel };
}
