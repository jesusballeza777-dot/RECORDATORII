// Entender un papel recién leído: qué clase de papel es, cuándo hay que pagarlo, cuánto es y qué pendiente conviene
// proponer. Todo con reglas fijas y sin adivinar: una fecha solo cuenta si va junto a un rótulo claro («límite de
// pago», «pague antes del»), y si hay dos fechas distintas igual de claras, se pregunta cuál.
// El pendiente se propone unos días antes del límite, como lo pidió el dueño; nunca se guarda solo.
// Regla pura: sin React, sin reloj y sin base.
import { diasDeUnDiaAOtro, sumarDias, textoDeDia, textoDeDiaCompleto } from "../dominio/fechas.ts";
import { textoPlano } from "../dominio/texto.ts";
import { fechasDe, montosDe, textoDeDato } from "./extraer.ts";
import { traeOrdenes } from "./guardian.ts";

/** Cuántos días antes del límite se propone pagar. El dueño pidió «4 días antes». */
export const DIAS_ANTES_DE_PAGAR = 4;

export type ClaseDePapel = "luz" | "agua" | "gas" | "tarjeta" | "internet" | "telefono" | "predial" | "tenencia" | "seguro" | "colegiatura" | "renta" | "rutina" | "receta" | "cita" | "garantia" | "contrato" | "otro";

interface Molde {
  clase: ClaseDePapel;
  nombre: string;
  /** Cómo se llama el pendiente de pagarlo. null = este papel no se paga. */
  pagar: string | null;
  pistas: readonly RegExp[];
  /** Cuántas pistas distintas hacen falta para creerlo. */
  minimo?: number;
}

const MOLDES: readonly Molde[] = [
  { clase: "luz", nombre: "Recibo de luz", pagar: "Pagar la luz", pistas: [/\bcfe\b/, /comision federal de electricidad/, /suministrador de servicios basicos/, /\bkwh\b/, /energia electrica|consumo de energia/] },
  { clase: "agua", nombre: "Recibo de agua", pagar: "Pagar el agua", pistas: [/agua y drenaje/, /agua potable/, /servicios? de agua|consumo de agua/, /\b(sacmex|siapa|japay|jmas|sadm|caasim)\b/, /junta (municipal )?de aguas?/, /alcantarillado/] },
  { clase: "gas", nombre: "Recibo de gas", pagar: "Pagar el gas", pistas: [/gas natural/, /\b(naturgy|engie)\b/, /\bgas lp\b/, /consumo de gas/] },
  { clase: "tarjeta", nombre: "Estado de cuenta", pagar: "Pagar la tarjeta", pistas: [/tarjeta de credito/, /pago minimo/, /pago para no generar intereses/, /estado de cuenta/, /limite de credito/] },
  { clase: "internet", nombre: "Recibo de internet", pagar: "Pagar el internet", pistas: [/\binternet\b/, /\b(telmex|izzi|totalplay|megacable|infinitum)\b/, /banda ancha/, /\bmegas\b/] },
  { clase: "telefono", nombre: "Recibo de teléfono", pagar: "Pagar el teléfono", pistas: [/\b(telcel|movistar|unefon|bait)\b/, /at&t/, /plan tarifario/, /telefonia/, /linea celular|numero celular/] },
  { clase: "predial", nombre: "Recibo de predial", pagar: "Pagar el predial", pistas: [/\bpredial\b/] },
  { clase: "tenencia", nombre: "Recibo de tenencia", pagar: "Pagar la tenencia", pistas: [/\btenencia\b/, /\brefrendo\b/, /derechos vehiculares/] },
  { clase: "seguro", nombre: "Póliza de seguro", pagar: "Pagar el seguro", pistas: [/\bpoliza\b/, /\baseguradora\b|\bseguros\b/, /\bprima (total|neta)\b/, /\bsiniestros?\b/] },
  { clase: "colegiatura", nombre: "Recibo de colegiatura", pagar: "Pagar la colegiatura", pistas: [/\bcolegiaturas?\b/, /\breinscripcion\b/] },
  { clase: "renta", nombre: "Recibo de renta", pagar: "Pagar la renta", pistas: [/\brenta\b/, /arrendamiento|arrendador|arrendatario/] },
  {
    clase: "rutina",
    nombre: "Rutina de gym",
    pagar: null,
    minimo: 2,
    pistas: [/\brutina\b/, /\bseries\b/, /\brepeticiones\b|\breps\b/, /\bsentadillas?\b/, /\bpress\b/, /peso muerto/, /\bremo\b/, /\bcurl\b/, /\bcardio\b/, /\bbiceps\b|\btriceps\b/, /\bpecho\b|\bespalda\b|\bpierna\b|\bhombro\b/, /\b\d\s?x\s?\d{1,2}\b/, /\bgym\b|\bgimnasio\b/],
  },
  { clase: "receta", nombre: "Receta", pagar: null, minimo: 2, pistas: [/\breceta\b/, /cada \d+ (horas|hrs?)\b/, /\btabletas?\b|\bcapsulas?\b|\bgotas\b/, /\b\d+ ?mg\b/, /via oral/, /\bdr\b|\bdra\b|cedula profesional/] },
  { clase: "cita", nombre: "Cita", pagar: null, pistas: [/\bcita\b/, /\bconsulta\b/] },
  { clase: "garantia", nombre: "Garantía", pagar: null, pistas: [/\bgarantia\b/] },
  { clase: "contrato", nombre: "Contrato", pagar: null, pistas: [/\bcontrato\b/] },
];

/** Los papeles que hablan de salud: lo que salga de ahí se trata como delicado. */
export const CLASES_DELICADAS: readonly ClaseDePapel[] = ["receta"];

export const nombreDeClase = (c: ClaseDePapel): string => MOLDES.find((m) => m.clase === c)?.nombre ?? "Papel";

/** Qué clase de papel es, por las palabras que trae. Gana la clase con más pistas distintas; si empatan, la primera. */
export function claseDePapel(texto: string): ClaseDePapel {
  const plano = textoPlano(texto);
  let mejor: { clase: ClaseDePapel; n: number } = { clase: "otro", n: 0 };
  for (const m of MOLDES) {
    const n = m.pistas.filter((p) => p.test(plano)).length;
    if (n >= (m.minimo ?? 1) && n > mejor.n) mejor = { clase: m.clase, n };
  }
  return mejor.clase;
}

/** Rótulos que anuncian el día límite para pagar, del más claro al menos claro. */
const ROTULOS_DE_PAGO: readonly { fuerza: number; pista: RegExp }[] = [
  { fuerza: 3, pista: /limite (de|para) (el )?pago|pag(ar|ue|a|uese) antes de|pago antes de|fecha limite de pago/ },
  { fuerza: 2, pista: /fecha de vencimiento|\bvencimiento\b|\bvence\b|fecha limite|pago oportuno/ },
];
/** Rótulos que se parecen pero NO son el límite para pagar: el día de corte del servicio o de la tarjeta. */
const NO_ES_PAGO = /corte a partir|fecha de corte|suspension|periodo facturado|periodo de consumo/;

const ROTULOS_DE_TOTAL: readonly { fuerza: number; pista: RegExp }[] = [
  { fuerza: 3, pista: /total a pagar|importe a pagar|monto a pagar|cantidad a pagar|pago para no generar intereses/ },
  { fuerza: 2, pista: /pago total|total del periodo|saldo a pagar|importe total/ },
  { fuerza: 1, pista: /\btotal\b/ },
];

export interface FechaDePago {
  dia: string;
  /** El renglón donde se leyó, para enseñarlo. */
  frase: string;
  /** El papel no traía año y se tomó la próxima vez que cae ese día. */
  anioSupuesto: boolean;
}

export interface PendienteDePago {
  titulo: string;
  dia: string;
  /** Por qué ese día, dicho en una frase. */
  porque: string;
}

export interface Entendido {
  clase: ClaseDePapel;
  /** «Recibo de luz», «Rutina de gym»… «Papel» si no se reconoció. */
  nombre: string;
  /** Un nombre para guardarlo en la Biblioteca. */
  tituloSugerido: string;
  pago: FechaDePago | null;
  /** Dos o más días distintos igual de claros: hay que preguntar cuál. Vacío si no hay duda. */
  pagosEnDuda: FechaDePago[];
  total: { centavos: number; texto: string; frase: string } | null;
  pendiente: PendienteDePago | null;
  /** Lo que conviene decirle a la persona: que ya venció, que se supuso el año… */
  avisos: string[];
  delicado: boolean;
}

/** «20 ENE 27», como lo escribe el recibo de luz → «20/ene/27», que ya se sabe leer. No toca horas ni otras cifras. */
const conAnioCorto = (renglon: string): string =>
  renglon.replace(/\b(\d{1,2})\s+(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic)[a-záéíóú]{0,7}\.?\s+(\d{2})\b(?![:/.,]?\d)/gi, (_t, d: string, m: string, a: string) => `${d}/${m.toLowerCase()}/${a}`);

const fechasDelRenglon = (renglon: string, hoy: string): { dia: string; anioSupuesto: boolean; inicio: number }[] =>
  fechasDe(conAnioCorto(renglon), hoy).map((f) => ({ dia: f.valor, anioSupuesto: !!f.anioSupuesto, inicio: f.inicio }));

const fuerzaDe = (plano: string, rotulos: readonly { fuerza: number; pista: RegExp }[]): { fuerza: number; fin: number } | null => {
  for (const r of rotulos) {
    const m = r.pista.exec(plano);
    if (m) return { fuerza: r.fuerza, fin: m.index + m[0].length };
  }
  return null;
};

const limpio = (t: string): string => t.replace(/\s+/g, " ").trim();
/** «mié 20 ene 2027»: con el año siempre, para el nombre de un papel que se va a guardar mucho tiempo. */
const conAnio = (dia: string): string => textoDeDia(dia, "0000-01-01");

/** Los días límite de pago que trae un texto, con su fuerza. El dato puede venir en el mismo renglón o en el de abajo. */
function pagosDe(renglones: readonly string[], hoy: string): { fuerza: number; pago: FechaDePago }[] {
  const salida: { fuerza: number; pago: FechaDePago }[] = [];
  renglones.forEach((renglon, i) => {
    const plano = textoPlano(renglon);
    if (NO_ES_PAGO.test(plano) && !ROTULOS_DE_PAGO[0]!.pista.test(plano)) return;
    const r = fuerzaDe(plano, ROTULOS_DE_PAGO);
    if (!r) return;
    // Primero la fecha que viene después del rótulo; si el renglón no trae ninguna, la del renglón de abajo.
    const aqui = fechasDelRenglon(renglon, hoy);
    const despues = aqui.filter((f) => f.inicio >= r.fin - 2);
    let fechas = despues.length ? despues.slice(0, 1) : aqui.slice(0, 1);
    let frase = limpio(renglon);
    if (!fechas.length && i + 1 < renglones.length && !NO_ES_PAGO.test(textoPlano(renglones[i + 1]!))) {
      fechas = fechasDelRenglon(renglones[i + 1]!, hoy).slice(0, 1);
      frase = limpio(`${renglon} ${renglones[i + 1]}`);
    }
    for (const f of fechas) salida.push({ fuerza: r.fuerza, pago: { dia: f.dia, frase, anioSupuesto: f.anioSupuesto } });
  });
  return salida;
}

/** Una cifra suelta después del rótulo («TOTAL A PAGAR 842»): solo si el renglón no trae signo de pesos. */
function cifraSuelta(renglon: string, desde: number): number | null {
  const m = /(?:^|[\s:])(\d{1,3}(?:,\d{3})+|\d{1,7})(?:\.(\d{2}))?(?=\s|$)/.exec(renglon.slice(desde));
  if (!m) return null;
  const pesos = Number(m[1]!.replace(/,/g, ""));
  return Number.isSafeInteger(pesos) && pesos > 0 ? pesos * 100 + Number(m[2] ?? 0) : null;
}

function totalDe(renglones: readonly string[]): Entendido["total"] {
  const hallados: { fuerza: number; centavos: number; frase: string }[] = [];
  renglones.forEach((renglon, i) => {
    const plano = textoPlano(renglon);
    const r = fuerzaDe(plano, ROTULOS_DE_TOTAL);
    if (!r) return;
    const montos = montosDe(renglon);
    const despues = montos.filter((m) => m.inicio >= r.fin - 2);
    const uno = (despues[0] ?? montos[0])?.valor;
    if (uno) return void hallados.push({ fuerza: r.fuerza, centavos: Number(uno), frase: limpio(renglon) });
    const suelta = r.fuerza >= 2 ? cifraSuelta(renglon, r.fin) : null;
    if (suelta) return void hallados.push({ fuerza: r.fuerza, centavos: suelta, frase: limpio(renglon) });
    const abajo = i + 1 < renglones.length ? montosDe(renglones[i + 1]!)[0]?.valor : undefined;
    if (abajo && r.fuerza >= 2) hallados.push({ fuerza: r.fuerza, centavos: Number(abajo), frase: limpio(`${renglon} ${renglones[i + 1]}`) });
  });
  if (!hallados.length) return null;
  const tope = Math.max(...hallados.map((h) => h.fuerza));
  const fuertes = hallados.filter((h) => h.fuerza === tope);
  // Dos totales distintos igual de claros: mejor ninguno que uno equivocado.
  if (new Set(fuertes.map((h) => h.centavos)).size > 1) return null;
  const h = fuertes[0]!;
  return { centavos: h.centavos, texto: textoDeDato({ clase: "monto", valor: String(h.centavos), texto: "" }), frase: h.frase };
}

/** El pendiente de pagar, unos días antes del límite. null si el límite ya pasó: no se propone nada sobre un recibo vencido. */
export function pendienteDePago(pagar: string, pago: FechaDePago, total: Entendido["total"], hoy: string, diasAntes: number = DIAS_ANTES_DE_PAGAR): PendienteDePago | null {
  if (pago.dia < hoy) return null;
  const ideal = sumarDias(pago.dia, -diasAntes);
  const limite = textoDeDiaCompleto(pago.dia);
  const titulo = `${pagar}${total ? ` (${total.texto})` : ""} · vence ${textoDeDia(pago.dia, hoy)}`;
  if (ideal >= hoy) return { titulo, dia: ideal, porque: `Vence el ${limite}. Te lo propongo ${diasAntes} días antes.` };
  const faltan = diasDeUnDiaAOtro(hoy, pago.dia);
  return { titulo, dia: hoy, porque: faltan === 0 ? `Vence hoy, ${limite}. Te lo propongo para hoy.` : `Vence el ${limite}: ${faltan === 1 ? "falta 1 día" : `faltan ${faltan} días`}, así que te lo propongo para hoy.` };
}

/** Un renglón que sirva de nombre cuando no se reconoce el papel: el primero con letras, corto y sin ser pura cifra. */
function primerRenglonConLetras(renglones: readonly string[]): string | null {
  for (const r of renglones) {
    const t = limpio(r);
    if (t.length >= 4 && t.length <= 60 && (t.match(/\p{L}/gu) ?? []).length >= 4) return t;
  }
  return null;
}

/** Todo lo que se entiende de un papel recién leído. `hoy` es el día local AAAA-MM-DD. */
export function entenderPapel(texto: string, hoy: string): Entendido {
  // Un papel con órdenes escritas para un asistente es solo texto: se dice qué es, pero de él no sale ningún
  // pendiente, ni eligiendo fecha (misma regla que en la plática: lo que hay en un papel es dato, nunca orden).
  const conOrdenes = traeOrdenes(texto);
  const renglones = texto.split(/\n+/).map((r) => r.trim()).filter(Boolean);
  const clase = claseDePapel(texto);
  const molde = MOLDES.find((m) => m.clase === clase) ?? null;
  const avisos: string[] = [];

  const pagos = pagosDe(renglones, hoy);
  const tope = pagos.length ? Math.max(...pagos.map((p) => p.fuerza)) : 0;
  const fuertes = pagos.filter((p) => p.fuerza === tope).map((p) => p.pago);
  const distintos = fuertes.filter((p, i) => fuertes.findIndex((q) => q.dia === p.dia) === i);
  const pago = distintos.length === 1 ? distintos[0]! : null;
  const pagosEnDuda = distintos.length > 1 && !conOrdenes ? distintos : [];
  const total = totalDe(renglones);

  let pendiente: PendienteDePago | null = null;
  // Una póliza puede traer «vence» por su vigencia, y un papel que no se reconoció puede hablar de cualquier cosa:
  // en esos dos casos solo cuenta un rótulo de pago claro. Una rutina, una receta o un contrato nunca se «pagan».
  const pagar = molde ? molde.pagar : "Pagar el recibo";
  const exigeClaro = !molde || clase === "seguro";
  if (pago && pagar && !conOrdenes && (!exigeClaro || tope >= 3)) {
    pendiente = pendienteDePago(pagar, pago, total, hoy);
    if (!pendiente) avisos.push(`Este papel dice que venció el ${textoDeDiaCompleto(pago.dia)}. No te propongo pendiente.`);
    else if (pago.anioSupuesto) avisos.push(`El papel no trae el año. Tomé ${pago.dia.slice(0, 4)}: revisa que sea ese.`);
  }
  if (pagosEnDuda.length) avisos.push("Encontré más de una fecha de pago. Dime cuál es la buena.");

  const nombre = molde?.nombre ?? "Papel";
  const tituloSugerido = molde ? `${nombre}${pago ? ` · vence ${conAnio(pago.dia)}` : ""}` : (primerRenglonConLetras(renglones) ?? "");
  return { clase, nombre, tituloSugerido, pago, pagosEnDuda, total, pendiente, avisos, delicado: CLASES_DELICADAS.includes(clase) };
}

/** Cuando la persona elige cuál de las fechas en duda es la buena. */
export function elegirPago(e: Entendido, pago: FechaDePago, hoy: string): Entendido {
  const molde = MOLDES.find((m) => m.clase === e.clase) ?? null;
  const pendiente = molde?.pagar === null ? null : pendienteDePago(molde?.pagar ?? "Pagar el recibo", pago, e.total, hoy);
  const avisos = pendiente ? (pago.anioSupuesto ? [`El papel no trae el año. Tomé ${pago.dia.slice(0, 4)}: revisa que sea ese.`] : []) : [`Ese día ya pasó (${textoDeDiaCompleto(pago.dia)}). No te propongo pendiente.`];
  return { ...e, pago, pagosEnDuda: [], pendiente, avisos, tituloSugerido: molde ? `${e.nombre} · vence ${conAnio(pago.dia)}` : e.tituloSugerido };
}

/** ¿El texto de una foto es tan corto que se puede tratar como algo dictado? («Dentista viernes 5 pm».) */
export const esNotaCorta = (texto: string): boolean => {
  if (traeOrdenes(texto)) return false; // una orden escondida nunca se vuelve pendiente de un toque
  const renglones = texto.split(/\n+/).filter((r) => r.trim());
  return renglones.length > 0 && renglones.length <= 4 && texto.trim().length <= 160;
};
