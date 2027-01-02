// El plan «si-entonces» de un hábito (0.14.0): «Después de desayunar, leer, en la sala» y, si la persona quiere,
// «Si llego cansado, entonces leo solo dos páginas». Decidir de antemano cuándo y dónde es la técnica con más respaldo
// para que un hábito ocurra (intenciones de implementación); el obstáculo con su salida es opcional.
// Regla pura: sin React, sin reloj y sin base. El plan nunca marca nada ni cambia el hábito: solo se enseña.
import { textoPlano } from "../dominio/texto.ts";

export interface PlanDeHabito {
  /** El momento que dispara el hábito: «Después de desayunar», «Al llegar del trabajo». */
  cuando: string;
  /** Dónde. Vacío = no se dijo. */
  donde: string;
  /** Lo que podría estorbar. Vacío = no se dijo. Va junto con `salida`. */
  obstaculo: string;
  /** Lo que se hará si aparece el obstáculo. */
  salida: string;
}

export const LARGO_DE_PLAN = 80;
/** Momentos de todos los días para elegir de un toque. */
// «Al salir del trabajo» y «Después del gym» los pidió el dueño en la 0.15.0. Van en el orden del día.
export const ANCLAS: readonly string[] = ["Al despertar", "Después de desayunar", "Después de comer", "Al salir del trabajo", "Al llegar del trabajo", "Después del gym", "Después de cenar", "Antes de dormir"];

const limpio = (t: unknown): string => (typeof t === "string" ? t.replace(/\s+/g, " ").trim().replace(/[.,;:]+$/, "") : "");
const mayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const minuscula = (t: string): string => t.charAt(0).toLowerCase() + t.slice(1);

/** Deja el plan parejo: sin espacios de más, sin «si» ni «entonces» repetidos y con el lugar dicho como «en…». null = vacío. */
export function limpiarPlan(p: Partial<Record<keyof PlanDeHabito, unknown>> | null | undefined): PlanDeHabito | null {
  if (!p) return null;
  const cuando = mayuscula(limpio(p.cuando));
  let donde = minuscula(limpio(p.donde));
  if (donde && !/^(en|a|al|por|junto|frente|dentro|afuera|fuera|cerca|camino)\b/.test(textoPlano(donde))) donde = `en ${donde}`;
  const obstaculo = minuscula(limpio(p.obstaculo).replace(/^si\s+/i, ""));
  const salida = minuscula(limpio(p.salida).replace(/^entonces\s+/i, ""));
  return cuando || donde || obstaculo || salida ? { cuando, donde, obstaculo, salida } : null;
}

/** Qué le falta a un plan para poder guardarse, dicho en una frase. null = está completo. */
export function faltaEnPlan(p: PlanDeHabito): string | null {
  if (!p.cuando) return "Dime después de qué lo vas a hacer. Por ejemplo: «Después de desayunar».";
  if (p.obstaculo && !p.salida) return "Dime también qué harás si pasa eso.";
  if (p.salida && !p.obstaculo) return "Dime qué podría estorbar, o deja vacías las dos partes.";
  for (const v of Object.values(p)) if (v.length > LARGO_DE_PLAN) return `Cada parte del plan puede tener hasta ${LARGO_DE_PLAN} letras.`;
  return null;
}

/** El plan en una o dos frases completas, para la ficha del hábito. */
export function frasesDePlan(nombre: string, p: PlanDeHabito): string[] {
  const que = minuscula(nombre.trim());
  const frases = [`${p.cuando}, ${que}${p.donde ? `, ${p.donde}` : ""}.`];
  if (p.obstaculo && p.salida) frases.push(`Si ${p.obstaculo}, entonces ${p.salida}.`);
  return frases;
}

/** Lo mínimo del plan para un renglón de lista: «Después de desayunar». */
export const senalDePlan = (p: PlanDeHabito | null | undefined): string | null => p?.cuando || null;

// --- El plan dicho de corrido ---------------------------------------------------------------------------------------

const INICIO = /^(despues del|despues de|luego del|luego de|antes del|saliendo de|saliendo del|llegando de|llegando del|llegando a|terminando de|terminando|antes de|al|cuando|en cuanto)\s+/;
const HARE = /(?:,\s*|\s+)(voy a la|voy al|voy a|hare|hago|quiero|me toca|toca|practico|leo|medito|estudio|camino|corro)\s+/;
const LUGARES = /\s+(en|a)\s+((?:la|el|mi|su)\s+)?(casa|sala|cuarto|recamara|cocina|oficina|gym|gimnasio|parque|trabajo|escuela|cama|escritorio|comedor|patio|estudio|jardin|terraza|balcon|azotea|cochera)\s*$/;
const VERBO: Record<string, string> = { practico: "practicar", leo: "leer", medito: "meditar", estudio: "estudiar", camino: "caminar", corro: "correr" };

export interface PlanDicho {
  cuando: string;
  /** Lo que se hará, como nombre de hábito: «leer», «ir al gym». */
  accion: string;
  donde: string;
}

/**
 * «Después de cenar voy a leer en la sala» → { cuando: «Después de cenar», accion: «leer», donde: «en la sala» }.
 * Solo reconoce la forma completa (momento + lo que se hará). No decide si es un hábito: eso lo ve quien llama.
 */
export function leerPlanDicho(frase: string): PlanDicho | null {
  const dicha = frase.replace(/\s+/g, " ").trim().replace(/[.!]+$/, "");
  const plana = textoPlano(dicha);
  if (plana.length !== dicha.length || !INICIO.test(plana)) return null;
  const m = HARE.exec(plana);
  if (!m || m.index < 6) return null;
  const cuando = dicha.slice(0, m.index).trim();
  let resto = dicha.slice(m.index + m[0].length).trim();
  let restoPlano = plana.slice(m.index + m[0].length).trim();
  const enlace = m[1]!;
  let donde = "";
  const lugar = LUGARES.exec(` ${restoPlano}`);
  // «voy al gym» ya trae el lugar en lo que se hará: no se separa.
  if (lugar && enlace !== "voy al" && enlace !== "voy a la" && (lugar.index > 0 || !!VERBO[enlace])) {
    donde = resto.slice(lugar.index).trim();
    resto = resto.slice(0, lugar.index).trim();
    restoPlano = restoPlano.slice(0, lugar.index).trim();
  }
  const accion = enlace === "voy al" ? `ir al ${resto}` : enlace === "voy a la" ? `ir a la ${resto}` : VERBO[enlace] ? `${VERBO[enlace]}${resto ? ` ${resto}` : ""}` : resto;
  if (!cuando || accion.trim().length < 3) return null;
  const plan = limpiarPlan({ cuando, donde });
  return plan ? { cuando: plan.cuando, accion: accion.trim(), donde: plan.donde } : null;
}
