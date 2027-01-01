// Lo que se puede decir además de un pendiente: una nota, un hábito nuevo, «ya lo hice», el libro que se lee y
// preguntas por hábitos, notas y reportes. Reglas puras: no guardan nada, solo dicen qué se entendió.
// Regla de la casa: si no está claro, no se adivina; se devuelve null y la frase sigue su camino normal (un pendiente).
import { sumarDias, horaLocal, hoyLocal, inicioDelDia } from "../dominio/fechas.ts";
import { textoPlano } from "../dominio/texto.ts";
import { leerCuando, planoAlineado } from "./entender.ts";
import type { Ritmo } from "./habitos.ts";
import type { Periodo } from "./reporte.ts";

export type { Periodo };

export interface HabitoNombrado {
  id: string;
  nombre: string;
}

export type Dicho =
  /** `dudosa`: no dijo «nota»; suena a un dato. Nunca se guarda sin revisar. */
  | { tipo: "apunte"; texto: string; dudosa?: boolean }
  /** `hora` null y `dosHoras` con dos opciones = dijo «a las 9» sin mañana ni noche: se pregunta en el formulario. */
  | { tipo: "habito_nuevo"; nombre: string; ritmo: Ritmo; veces: number; hora: string | null; dosHoras: string[] | null; ritmoDicho: boolean; /** Días de la semana que se dijeron (1 = lunes). */ dias: number[] | null }
  /** `limpia` = toda la frase habla de ese hábito; si no, se confirma antes de marcar. */
  | { tipo: "marca"; habito: string; dia: string; nota: string | null; limpia: boolean }
  | { tipo: "elegir_habito"; candidatos: string[]; dia: string; nota: string | null }
  | { tipo: "detalle"; habito: string; detalle: string }
  | { tipo: "consulta"; cual: "habitos" | "notas" }
  | { tipo: "consulta"; cual: "reporte"; periodo: Periodo; atras: number }
  | { tipo: "duda"; mensaje: string };

export interface ContextoDeDicho {
  habitos: readonly HabitoNombrado[];
  hoy: string;
  ahora: string;
  zona: string;
}

const mayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
/** El texto original que corresponde al tramo [desde, …) del texto plano alineado, sin signos en las orillas. */
const original = (frase: string, desde: number): string =>
  mayuscula(frase.slice(desde).replace(/^[\s:,.;\-–—¡¿]+/, "").replace(/[\s.;,]+$/, "").replace(/\s+/g, " "));

// --- Notas ---------------------------------------------------------------------------------------------------------

const NOTA = /^\s*(?:(?:toma|tomar|tomame|guarda|guardar|guardame|agrega|agregar|crea|crear|haz|hazme|escribe|escribir|anota|anotar|apunta|apuntar|pon|poner|nueva)\s+)?(?:(?:una|la|esta|otra|como)\s+)?nota(?:\s+nueva|\s+mental|\s+rapida)?(?=[\s:,.-])(?:\s+de\s+que|\s+que|\s+para\s+recordar\s+que)?[\s:,.-]*/;

// «Idea: …», «dato: …», «ojo: …», «para recordar …»: también son notas aunque no digan «nota».
// Con su signo («Idea: regalo para mamá») se guarda como cualquier nota. Sin signo («idea regalo para mamá») se propone
// y siempre se revisa. «Anota que…» y «apunta que…» son verbos de pendiente y no entran aquí.
const COMO_NOTA = /^\s*(?:(?:una|otra|la|mi)\s+)?(idea|dato|ojo|apunte|recordatorio mental|para recordar|para acordarme|recuerda que|acuerdate que)(?=[\s:,.-])(\s*[:,-])?(?:\s+de\s+que|\s+que)?[\s:,.-]*/;
// «El wifi de la oficina es casa123», «la clave del portón es 4521», «el plomero cobra 500»: un dato, no algo por hacer.
const DATO = /^(?:el|la|los|las|mi|mis|su|sus|nuestro|nuestra)\s+[a-zñ0-9 ]{2,60}?\s(?:es|son|esta en|estan en|cobra|cuesta|cuestan|vive en|queda en|se llama|mide|pesa|vence|cumple anos)\s+\S/;
// Con un día, una hora o un plazo ya no es un dato: es algo con fecha, y va como pendiente para no perderla.
const CON_FECHA =
  /\b(?:hoy|manana|pasado manana|a las? \d|a la una|lunes|martes|miercoles|jueves|viernes|sabado|domingo|el (?:dia )?\d{1,2}|\d{1,2} de (?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)|en \d+ (?:minutos?|horas?|dias?|semanas?)|en (?:un|una|media) (?:hora|rato|minuto|semana))\b/;

export function leerApunte(frase: string): Extract<Dicho, { tipo: "apunte" }> | null {
  const plano = planoAlineado(frase);
  const nota = NOTA.exec(plano);
  if (nota) {
    const texto = original(frase, nota[0].length);
    return texto ? { tipo: "apunte", texto } : null;
  }
  const como = COMO_NOTA.exec(plano);
  if (como) {
    const resto = plano.slice(como[0].length);
    const conSigno = !!como[2];
    if (!conSigno) {
      // «Ojo seco comprar gotas», «la idea es ir mañana», «recuerda que el viernes a las 5 tengo dentista»: no son notas.
      if (como[1] === "ojo" || /^(?:es|son|era|fue|seria|de)\s/.test(resto) || CON_FECHA.test(resto)) return null;
    }
    const texto = original(frase, como[0].length);
    return texto ? { tipo: "apunte", texto, ...(conSigno ? {} : { dudosa: true }) } : null;
  }
  // Un dato suelto se propone como nota, pero siempre se revisa: ahí mismo se puede volver pendiente.
  const limpio = plano.replace(/[¿?¡!.,;:]+/g, " ").replace(/\s+/g, " ").trim();
  if (limpio.length <= 200 && DATO.test(limpio) && !CON_FECHA.test(limpio)) return { tipo: "apunte", texto: mayuscula(frase.trim()), dudosa: true };
  return null;
}

// --- Parecido entre lo dicho y el nombre de un hábito ----------------------------------------------------------------

const VACIAS = new Set(
  "a al el la los las de del mi mis un una unos unas en con por para hoy ayer ya si y o u que lo le me se te es fue minuto minutos hora horas vez veces dia dias mas menos media medio como muy hasta desde sin sobre este esta esto ese esa eso tambien otra otro vez uno dos tres cuatro cinco seis siete ocho nueve diez quince veinte treinta cuarenta sesenta".split(" "),
);

/** Pasado en primera persona → infinitivo, para los verbos que cambian o son muy cortos. Lo demás se compara por su raíz. */
const VERBOS: Record<string, string> = {
  fui: "ir", hice: "hacer", lei: "leer", comi: "comer", corri: "correr", vi: "ver", dormi: "dormir", bebi: "beber", escribi: "escribir", sali: "salir",
  anduve: "andar", estuve: "estar", toque: "tocar", practique: "practicar", jugue: "jugar", pague: "pagar", empece: "empezar", comence: "comenzar",
  almorce: "almorzar", rece: "rezar", saque: "sacar", busque: "buscar", llegue: "llegar", entregue: "entregar", di: "dar", puse: "poner", tuve: "tener", vine: "venir",
};
const IRREGULARES = new Set(["fui", "hice", "vi", "di", "estuve", "anduve", "tuve", "puse", "vine"]);

/** La raíz con la que se comparan dos palabras: «medité» y «meditar» → «medit»; «hojas» y «hoja» → «hoj». */
function raiz(palabra: string): string {
  const p = VERBOS[palabra] ?? palabra;
  const sin = p.replace(/(?:ando|iendo|ar|er|ir|os|as|es|e|i|o|a|s)$/, "");
  return sin.length >= 2 ? sin : p;
}
const mismaRaiz = (a: string, b: string): boolean => {
  if (a === b) return true;
  let comun = 0;
  while (comun < a.length && comun < b.length && a[comun] === b[comun]) comun++;
  return comun >= 4;
};
const palabrasDe = (plano: string): string[] => (plano.match(/[a-zñ]+/g) ?? []).filter((p) => !VACIAS.has(p));
const raices = (plano: string): string[] => palabrasDe(plano).map(raiz);

/** Los hábitos que más se parecen a lo dicho, y si la frase no dice nada más que eso. */
function parecidos(plano: string, habitos: readonly HabitoNombrado[]): { ids: string[]; limpia: boolean } {
  const dichas = raices(plano);
  if (!dichas.length) return { ids: [], limpia: false };
  let mejor = 0;
  let ids: string[] = [];
  let limpia = false;
  for (const h of habitos) {
    const suyas = raices(textoPlano(h.nombre));
    const comunes = dichas.filter((d) => suyas.some((s) => mismaRaiz(d, s))).length;
    if (!comunes || comunes < mejor) continue;
    if (comunes > mejor) {
      mejor = comunes;
      ids = [];
    }
    ids.push(h.id);
    limpia = comunes === dichas.length;
  }
  return { ids, limpia: ids.length === 1 && limpia };
}

/** El objetivo vigente del que habla un título entero («Gym» ↔ «Ir al gym»). null = ninguno, o más de uno: no se adivina. */
export function objetivoParecido(titulo: string, habitos: readonly HabitoNombrado[]): string | null {
  const { ids, limpia } = parecidos(textoPlano(titulo), habitos);
  return limpia && ids.length === 1 ? ids[0]! : null;
}

// --- «Ya lo hice» ----------------------------------------------------------------------------------------------------

const RELLENO_INICIAL = /^(?:(?:oye|bueno|listo|por fin|si|ya|hoy si|hoy|ayer)[\s,]+)+/;
const MANDATO = /^(?:marca|marcar|marcame|registra|registrar|palomea|palomear|apunta|anota|cumpli(?:\s+con)?|complete|termine|ya\s+hice|hice)\s+(?:(?:el|la|mi|lo\s+de|que)\s+)?(?:habito\s+(?:de\s+)?)?/;
const CIERRE = /\s+(?:hecho|hecha|listo|lista|cumplido|cumplida|terminado|terminada|completado|completada|ya|ya quedo|quedo)\s*$/;
const CANTIDAD = /(\d+(?:[.,]\d+)?|media|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte|treinta|cuarenta|sesenta)\s+(minutos?|horas?|hojas?|paginas?|capitulos?|kilometros?|km|vueltas?|series?|repeticiones|vasos?|litros?|veces|canciones|piezas?|ejercicios?|lecciones|leccion)\b/;

const FUTURO = /(?:^|\s)(?:(?<!(?:de|en|por)\s+la\s+)manana|pasado\s+manana|el\s+(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)|(?:el|la)\s+(?:proximo|proxima|siguiente)|en\s+\d+\s+(?:dias|semanas|horas|minutos))(?:\s|$)/;

/** «Fui al gym», «ya medité», «leí 10 hojas», «marca piano», «gym hecho», «ayer practiqué piano». */
export function leerHecho(frase: string, c: ContextoDeDicho): Extract<Dicho, { tipo: "marca" | "elegir_habito" }> | null {
  if (!c.habitos.length) return null;
  const todo = planoAlineado(frase).replace(/[¿?¡!.,;:]+/g, " ").replace(/\s+/g, " ").trim();
  if (!todo || todo.length > 160) return null;
  const ayer = /(?:^|\s)ayer(?:\s|$)/.test(todo);
  let resto = todo.replace(RELLENO_INICIAL, "");
  // La primera palabra, con sus acentos: «medité» es pasado; «medite» no lo es.
  const primera = (frase.trim().replace(/^[¿¡\s]+/, "").toLowerCase().replace(/^(?:(?:oye|bueno|listo|por fin|sí|si|ya|hoy sí|hoy si|hoy|ayer)[\s,]+)+/, "").match(/^[a-záéíóúüñ]+/) ?? [""])[0];
  const pasado = /[éí]$/.test(primera) || IRREGULARES.has(primera);
  const mandato = MANDATO.exec(resto);
  const cierre = CIERRE.exec(resto);
  if (!pasado && !mandato && !cierre) return null;
  // Si la frase habla de un día que viene, es un plan, no algo ya hecho.
  if (FUTURO.test(todo)) return null;
  if (mandato) resto = resto.slice(mandato[0].length);
  if (cierre) resto = resto.slice(0, cierre.index);
  const cantidad = CANTIDAD.exec(resto);
  const nota = cantidad ? `${cantidad[1]} ${cantidad[2]}` : null;
  const sinCantidad = cantidad ? resto.replace(cantidad[0], " ") : resto;
  const { ids, limpia } = parecidos(sinCantidad, c.habitos);
  if (!ids.length) return null;
  const dia = ayer ? sumarDias(c.hoy, -1) : c.hoy;
  if (ids.length > 1) return { tipo: "elegir_habito", candidatos: ids, dia, nota };
  return { tipo: "marca", habito: ids[0]!, dia, nota, limpia };
}

// --- El libro que se está leyendo --------------------------------------------------------------------------------------

const LIBRO = /^\s*(?:(?:ya|hoy|ahora)\s+)?(?:estoy\s+leyendo|empece\s+a\s+leer|comence\s+a\s+leer|ahora\s+leo|voy\s+a\s+leer|empiezo\s+a\s+leer|el\s+libro\s+(?:que\s+(?:estoy\s+leyendo|leo)\s+)?(?:es|se\s+llama)|mi\s+libro\s+(?:ahora\s+)?es|libro\s+nuevo|nuevo\s+libro)(?=[\s:,])[\s:,]*/;
const DE_LECTURA = /\b(?:leer|lectura|libro|libros|leyendo)\b/;

export function leerLibro(frase: string, habitos: readonly HabitoNombrado[]): Extract<Dicho, { tipo: "detalle" | "duda" }> | null {
  const m = LIBRO.exec(planoAlineado(frase));
  if (!m) return null;
  const detalle = original(frase, m[0].length).replace(/^(?:el libro|la novela)\s+/i, "");
  if (!detalle || detalle.length > 120) return null;
  const lectura = habitos.filter((h) => DE_LECTURA.test(textoPlano(h.nombre)));
  if (lectura.length === 1) return { tipo: "detalle", habito: lectura[0]!.id, detalle: mayuscula(detalle) };
  if (!lectura.length) return { tipo: "duda", mensaje: "Para anotar el libro, primero crea tu hábito de lectura. Di «nuevo hábito leer todos los días»." };
  return { tipo: "duda", mensaje: "Tienes más de un hábito de lectura. Abre el hábito y escribe ahí el libro." };
}

// --- Hábito nuevo ------------------------------------------------------------------------------------------------------

const HABITO = /^\s*(?:(?:nuevo|crea|crear|creame|agrega|agregar|quiero|anota|registra|pon|ponme|empezar|empiezo)\s+)?(?:(?:un|el|mi|otro)\s+)?(?:nuevo\s+)?(?:habito|objetivo)(?:\s+nuevo)?(?:\s+de)?(?=[\s:,]|$)[\s:,]*/;
const NUMERO: Record<string, number> = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7 };
const N = "(\\d|un|una|uno|dos|tres|cuatro|cinco|seis|siete)";
const SEMANAL = new RegExp(`(?:^|\\s)${N}(?:\\s+(?:o|a|u)\\s+${N})?\\s+(?:veces|vez|dias|dia)\\s+(?:por|a\\s+la|a|cada|en\\s+la|de\\s+la)\\s+semana`);
// «Mi diario» es un cuaderno, no un ritmo.
const DIARIO = /(?:^|\s)(?:todos\s+los\s+dias|(?<!(?:^|\s)(?:mi|el|un|su|tu|del|al)\s)diario|diariamente|a\s+diario|cada\s+dia|diarias?|diarios|(?:todas\s+las|cada)\s+(?:mananas?|tardes?|noches?))(?=\s|$)/;
const CADA_SEMANA = /(?:^|\s)(?:cada\s+semana|semanalmente|semanal)(?=\s|$)/;
// Sin decir «nuevo objetivo», un adjetivo no basta: «junta semanal mañana» y «noticias diarias» son cosas, no ritmos.
// Con su cantidad sí es un ritmo: «20 páginas diarias», «2 litros diarios».
const DIARIO_CLARO = /(?:^|\s)(?:todos\s+los\s+dias|(?<!(?:^|\s)(?:mi|el|un|su|tu|del|al)\s)diario|diariamente|a\s+diario|cada\s+dia|(?<=\d\s+[a-zñ]+\s)diari[oa]s|(?:todas\s+las|cada)\s+(?:mananas?|tardes?|noches?))(?=\s|$)/;
const CADA_SEMANA_CLARA = /(?:^|\s)(?:cada\s+semana|semanalmente)(?=\s|$)/;
/** «Cenar con Domingo», «este sábado y domingo»: ahí el día es un nombre o una fecha, no un ritmo. Se tapa con «x» del mismo largo. */
const sinNombres = (plano: string): string =>
  plano
    .replace(/(?<=(?:^|\s)(?:con|don|dona|senor|senora)\s)(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)\b/g, (d) => "x".repeat(d.length))
    .replace(/(?<=(?:^|\s)(?:este|esta|proximo|proxima|el proximo|manana|hoy)\s)(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)(?:\s+[ye]\s+(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo))*\b/g, (d) => "x".repeat(d.length));
const LABORABLES = /(?:^|\s)(?:de\s+lunes\s+a\s+viernes|entre\s+semana|(?:los\s+)?dias\s+habiles|(?:los\s+)?dias\s+de\s+trabajo)(?=\s|$)/;

// «Lunes, miércoles y viernes», «los martes y jueves», «cada sábado». Desde la 0.10.0.
const NUMERO_DE_DIA: Record<string, number> = { lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6, sabados: 6, domingo: 7, domingos: 7 };
const UN_DIA = "(?:(?:todos\\s+los|los|el|cada)\\s+)?(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)";
const LISTA_DE_DIAS = new RegExp(`(?:^|\\s)${UN_DIA}(?:(?:\\s*,\\s*y\\s+|\\s*,\\s*|\\s+[ye]\\s+|\\s+)${UN_DIA})*(?=[\\s,.]|$)`);

const CADA_DIA_DICHO = /(?:^|\s)(?:cada|todos\s+los)\s+(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)(?=[\s,.]|$)|(?:^|\s)los\s+(?:lunes|martes|miercoles|jueves|viernes|sabados|domingos)(?=[\s,.]|$)/;
/** Con lo que a veces empieza la frase y no es parte del nombre. */
const QUIERO = /^\s*(?:(?:quiero|quisiera|tengo que|tengo|hay que|debo|necesito|voy a|me toca|no olvidar|no olvides|recuerdame|avisame|agrega|anota|pon|empezar a|empiezo a)\s+)+/;

/**
 * ¿La frase dice con claridad que algo se repite? «Cada martes y jueves», «todos los días», «4 veces por semana»,
 * «de lunes a viernes», «los sábados», o dos o más días seguidos sin «el» («lunes, miércoles y viernes»).
 * «El lunes y el martes» son dos fechas, no un ritmo: eso no cuenta.
 */
export function seRepite(dicho: string): boolean {
  const plano = sinNombres(dicho);
  if (SEMANAL.test(plano) || LABORABLES.test(plano) || DIARIO_CLARO.test(plano) || CADA_SEMANA_CLARA.test(plano) || CADA_DIA_DICHO.test(plano)) return true;
  for (const lista of plano.matchAll(new RegExp(LISTA_DE_DIAS.source, "g"))) {
    if (/(?:^|\s)el\s/.test(lista[0])) continue;
    const dichos = new Set(lista[0].match(/lunes|martes|miercoles|jueves|viernes|sabado|domingo/g) ?? []);
    if (dichos.size >= 2) return true;
  }
  return false;
}

/** «Nuevo hábito ir al gym 4 veces por semana», «cada martes y jueves clase de inglés a las 7 de la tarde». */
export function leerHabitoNuevo(frase: string, c: Pick<ContextoDeDicho, "ahora" | "zona">): Extract<Dicho, { tipo: "habito_nuevo" | "duda" }> | null {
  const plano = planoAlineado(frase);
  const m = HABITO.exec(plano);
  // Sin decir «nuevo objetivo» también vale, pero solo si la frase dice con claridad que se repite.
  if (!m && !seRepite(plano)) return null;
  // Se trabaja sobre el texto plano del resto, tachando con espacios lo que habla del ritmo y de la hora: lo que queda es el nombre.
  const inicio = m ? m[0].length : (QUIERO.exec(plano)?.[0].length ?? 0);
  let resto = plano.slice(inicio);
  const tachar = (desde: number, largo: number): void => {
    resto = resto.slice(0, desde) + " ".repeat(largo) + resto.slice(desde + largo);
  };
  let ritmo: Ritmo = "diario";
  let veces = 7;
  let ritmoDicho = false;
  const semanal = SEMANAL.exec(resto);
  const laborables = LABORABLES.exec(resto);
  // Con «nuevo objetivo» por delante vale también el adjetivo («caminata diaria»); sin él, solo lo que es claro.
  const diario = (m ? DIARIO : DIARIO_CLARO).exec(resto);
  const cadaSemana = (m ? CADA_SEMANA : CADA_SEMANA_CLARA).exec(resto);
  if (cadaSemana) tachar(cadaSemana.index, cadaSemana[0].length);
  if (semanal) {
    const a = NUMERO[semanal[1]!] ?? Number(semanal[1]);
    const b = semanal[2] ? (NUMERO[semanal[2]] ?? Number(semanal[2])) : a;
    // «4 o 5 veces por semana»: la semana cumple con el menor; lo demás es extra.
    veces = Math.min(a, b);
    if (!(veces >= 1 && veces <= 7)) return { tipo: "duda", mensaje: "Un hábito va de 1 a 7 días por semana. Dilo de nuevo." };
    ritmo = veces === 7 ? "diario" : "semanal";
    ritmoDicho = true;
    tachar(semanal.index, semanal[0].length);
  } else if (laborables) {
    ritmo = "laborables";
    veces = 5;
    ritmoDicho = true;
    tachar(laborables.index, laborables[0].length);
  } else if (diario) {
    ritmoDicho = true;
    tachar(diario.index, diario[0].length);
  } else if (cadaSemana) {
    ritmo = "semanal";
    veces = 1;
    ritmoDicho = true;
  }
  // Días de la semana dichos por su nombre. «De lunes a viernes» ya se tachó arriba, así que aquí no estorba.
  let dias: number[] | null = null;
  const lista = ritmo === "laborables" ? null : LISTA_DE_DIAS.exec(sinNombres(resto));
  if (lista) {
    const dichos = [...new Set((lista[0].match(/lunes|martes|miercoles|jueves|viernes|sabados?|domingos?/g) ?? []).map((n) => NUMERO_DE_DIA[n]!))].sort((x, y) => x - y);
    tachar(lista.index, lista[0].length);
    if (dichos.length === 7) {
      ritmo = "diario";
      veces = 7;
    } else {
      // «4 veces por semana, lunes a… » no puede pedir más días de los que se eligieron.
      veces = semanal ? Math.min(veces, dichos.length) : dichos.length;
      ritmo = "semanal";
      dias = dichos;
    }
    ritmoDicho = true;
  }
  // La hora del aviso, si se dijo, con la misma gramática de los pendientes. Solo cuenta una hora de reloj precedida de «a la(s)».
  let hora: string | null = null;
  let dosHoras: string[] | null = null;
  // Se lee como si fuera la medianoche de hoy: la hora de un hábito vale para todos los días, haya pasado ya hoy o no.
  const leido = leerCuando(resto, inicioDelDia(hoyLocal(c.ahora, c.zona), c.zona), c.zona);
  if (leido.ok && leido.horaDicha && !leido.diaDicho && leido.dias.length === 1) {
    const d = leido.dias[0]!;
    if (d.aviso) hora = horaLocal(d.aviso, c.zona);
    else if (d.opciones?.length) dosHoras = d.opciones.map((o) => o.hora);
    if (hora || dosHoras) for (const [desde, hasta] of leido.tramos) tachar(desde, hasta - desde);
  }
  // El nombre sale del texto original, en los mismos lugares que quedaron sin tachar.
  const completo = frase.slice(inicio);
  let nombre = "";
  for (let i = 0; i < completo.length; i++) nombre += i < resto.length && resto[i] === " " ? " " : completo[i];
  nombre = nombre.replace(/[\s,.;:]+/g, " ").replace(/\s+(?:y|a|de|con|por)\s*$/i, "").replace(/^(?:y|a|de|que)\s+/i, "").trim();
  if (!nombre) return { tipo: "duda", mensaje: "¿Qué objetivo? Di, por ejemplo, «nuevo objetivo gimnasio lunes, miércoles y viernes»." };
  if (nombre.length > 64) return { tipo: "duda", mensaje: "El nombre del hábito es muy largo. Dilo más corto." };
  return { tipo: "habito_nuevo", nombre: mayuscula(nombre), ritmo, veces, hora, dosHoras, ritmoDicho, dias };
}

// --- Preguntas -----------------------------------------------------------------------------------------------------------

const PERIODOS: [RegExp, Periodo][] = [
  [/\b(?:semana|semanal)\b/, "semana"],
  [/\b(?:mes|mensual)\b/, "mes"],
  [/\b(?:trimestre|trimestral)\b/, "trimestre"],
  [/\b(?:ano|anual)\b/, "anio"],
];

export function leerPregunta(frase: string): Extract<Dicho, { tipo: "consulta" }> | null {
  const t = textoPlano(frase).replace(/[¿?¡!.,;:]+/g, " ").replace(/\s+/g, " ").trim();
  if (!t || t.length > 90) return null;
  if (/^(?:(?:dame|quiero|ver|muestrame|ensename|abre|haz|hazme|genera)\s+)?(?:(?:el|un|mi)\s+)?(?:reporte|resumen|informe|balance)\b/.test(t) || /^como\s+(?:me\s+fue|voy|fui|estuvo)\s+(?:en\s+|con\s+)?(?:la|el|este|esta)\s+(?:semana|mes|trimestre|ano)/.test(t)) {
    const periodo = PERIODOS.find(([r]) => r.test(t))?.[1] ?? "semana";
    return { tipo: "consulta", cual: "reporte", periodo, atras: /\b(?:pasad[oa]|anterior)\b/.test(t) ? 1 : 0 };
  }
  if (/^(?:como\s+voy\s+(?:con|en)\s+(?:mis\s+)?habitos|(?:ver\s+|muestrame\s+|abre\s+)?mis\s+habitos|que\s+habitos\s+(?:tengo|me\s+faltan|faltan)(?:\s+hoy)?|habitos\s+de\s+hoy|como\s+van\s+mis\s+habitos)$/.test(t))
    return { tipo: "consulta", cual: "habitos" };
  if (/^(?:(?:ver|muestrame|ensename|abre|lee|leeme)\s+)?(?:mis|las)\s+notas$|^que\s+notas\s+tengo$/.test(t)) return { tipo: "consulta", cual: "notas" };
  return null;
}

/** Todo junto, en el orden en que una frase se debe probar. null = no es nada de esto. */
export function leerDicho(frase: string, c: ContextoDeDicho): Dicho | null {
  return leerPregunta(frase) ?? leerApunte(frase) ?? leerHabitoNuevo(frase, c) ?? leerLibro(frase, c.habitos) ?? leerHecho(frase, c);
}
