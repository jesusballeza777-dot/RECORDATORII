// El compañero visto desde la pantalla: junta lo guardado y se lo pasa a la regla pura (nucleo/companero.ts).
import { entradaDelCompanero } from "../datos/companero";
import type { Ajustes, Todo } from "../datos/consultas";
import { diasContigo, leerAtuendo, prendasPuestas, type EntradaDeAtuendo } from "../nucleo/atuendo";
import { logrosDe } from "../nucleo/avance";
import { estadoDelCompanero, type EstadoDelCompanero } from "../nucleo/companero";
import { estadoDeCuidado, loQueNecesita, type EntradaDeCuidado, type EstadoDeCuidado } from "../nucleo/cuidado";
import { ESPECIES, type Especie } from "../nucleo/criaturas";

export { entradaDelCompanero };

export const companeroDe = (d: Todo, zona: string, hoy: string): EstadoDelCompanero => estadoDelCompanero(entradaDelCompanero(d, zona, hoy));

/** La especie elegida, o null si todavía no se elige (se ve el huevo). */
export const especieDe = (a: Pick<Ajustes, "companero">): Especie | null => ESPECIES.find((e) => e.clave === a.companero) ?? null;

/** Cómo se le llama: el nombre que le pusieron, el de su especie o «Tu compañero». */
export const nombreDelCompanero = (a: Pick<Ajustes, "companero" | "nombreDelCompanero">): string => a.nombreDelCompanero.trim() || especieDe(a)?.nombre || "Tu compañero";

/** El mismo nombre para ir a media frase: «… gana un premio tu compañero», «… para Pipo». */
export const companeroEnFrase = (a: Pick<Ajustes, "companero" | "nombreDelCompanero">): string => a.nombreDelCompanero.trim() || especieDe(a)?.nombre || "tu compañero";

/** Lo que las reglas de cuidado necesitan: los objetivos, lo que se le ha dado y lo que ha ganado. */
export function entradaDeCuidado(d: Todo, zona: string, hoy: string, c: Pick<EstadoDelCompanero, "premios">): EntradaDeCuidado {
  return { habitos: entradaDelCompanero(d, zona, hoy).habitos, cuidados: d.cuidados, ganados: c.premios, hoy };
}

export const cuidadoDe = (d: Todo, zona: string, hoy: string, c: Pick<EstadoDelCompanero, "premios">): EstadoDeCuidado => estadoDeCuidado(entradaDeCuidado(d, zona, hoy, c));

export const planDeCuidado = (d: Todo, zona: string, hoy: string, c: Pick<EstadoDelCompanero, "premios">): Record<string, number> => loQueNecesita(entradaDeCuidado(d, zona, hoy, c));

/**
 * Los cuatro números con los que se ganan la ropa y las cosas del cuarto (nucleo/atuendo.ts): el nivel, los retos
 * semanales cumplidos, los días contigo y los logros de las metas. Nada de esto se guarda aparte.
 */
export function entradaDeAtuendo(d: Pick<Todo, "metas">, a: Pick<Ajustes, "companeroDesde">, c: Pick<EstadoDelCompanero, "nivel" | "medallas">, hoy: string): EntradaDeAtuendo {
  return { nivel: c.nivel, retos: c.medallas, dias: diasContigo(a.companeroDesde, hoy), logros: d.metas.reduce((t, m) => t + logrosDe(m).filter((l) => l.logrado).length, 0) };
}

/** La ropa que lleva puesta, lista para `<Criatura prendas>`: solo prendas ganadas, una por ranura. Sin compañero elegido, nada. */
export const ropaDe = (d: Pick<Todo, "metas">, a: Pick<Ajustes, "companero" | "atuendo" | "companeroDesde">, c: Pick<EstadoDelCompanero, "nivel" | "medallas">, hoy: string): string[] =>
  a.companero && a.atuendo ? prendasPuestas(leerAtuendo(a.atuendo), entradaDeAtuendo(d, a, c, hoy)) : [];
