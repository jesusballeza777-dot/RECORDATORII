// Qué gesto hace el compañero y cuándo (0.13.0: de cuatro gestos pasó a diez). Regla pura: aquí solo se decide cuál;
// el movimiento vive en interfaz/gestos.tsx, con las mismas reglas de siempre (una vez, menos de un segundo, nunca
// con «reducir movimiento»). Ningún gesto suena ni vibra.
export type TipoDeGesto = "saluda" | "come" | "festeja" | "bosteza" | "asiente" | "duda" | "gira" | "estira" | "piensa" | "mira";

/** Los diez, con lo que hacen y cuándo salen: así se enseñan en la pantalla del compañero. */
export const GESTOS: readonly { tipo: TipoDeGesto; nombre: string; cuando: string }[] = [
  { tipo: "saluda", nombre: "Saluda", cuando: "Al abrir Nemi de día." },
  { tipo: "estira", nombre: "Se estira", cuando: "Al abrir Nemi temprano, antes de las 10." },
  { tipo: "bosteza", nombre: "Bosteza", cuando: "Al abrir Nemi de noche." },
  { tipo: "asiente", nombre: "Asiente", cuando: "Cuando guardas un pendiente, una nota, un papel, una meta o un hábito." },
  { tipo: "festeja", nombre: "Festeja", cuando: "Cuando cumples algo." },
  { tipo: "come", nombre: "Come", cuando: "Cuando le das un premio." },
  { tipo: "piensa", nombre: "Piensa", cuando: "Cuando le preguntas algo en Platicar." },
  { tipo: "mira", nombre: "Se acerca a ver", cuando: "Cuando lee la foto de un papel." },
  { tipo: "gira", nombre: "Da una vuelta", cuando: "Cuando eliges el reto de la semana." },
  { tipo: "duda", nombre: "Duda", cuando: "Cuando algo no se pudo guardar." },
];

/** El gesto de llegada según la hora local (0 a 23): de noche bosteza, temprano se estira, de día saluda. */
export const gestoAlLlegar = (hora: number): TipoDeGesto => (hora >= 21 || hora < 6 ? "bosteza" : hora < 10 ? "estira" : "saluda");

const AL_GUARDAR: readonly string[] = ["alta", "apunte", "papel", "meta", "habito", "recuerdo"];

/** El gesto que acompaña a una orden que sí cambió algo. Cumplir (marcar, cerrar) y cuidar tienen el suyo aparte. */
export const gestoDeOrden = (tipo: string): TipoDeGesto | null => (AL_GUARDAR.includes(tipo) ? "asiente" : tipo === "reto" ? "gira" : null);
