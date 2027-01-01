// Entiende una frase dicha o escrita. Gramática deliberadamente corta: produce una propuesta, nunca un efecto.
// Reglas puras: reciben la hora y la zona; no conocen el reloj, la base ni la pantalla.
import { diaDeSemanaDe, diaValido, hoyLocal, localAUTC, lunesDe, mesDeUnDia, sumarDias, sumarMeses, sumarMinutos } from "../dominio/fechas.ts";
import { textoPlano } from "../dominio/texto.ts";

/** Lo que se entendió de una tarea. `diaDicho` distingue «hoy» pronunciado de «hoy» supuesto. */
export interface Borrador {
  titulo: string;
  dia: string;
  aviso: string | null;
  diaDicho: boolean;
}

export interface OpcionDeHora {
  /** "06:00" */
  hora: string;
  aviso: string;
}

/** Un día posible cuando la frase se presta a dos lecturas («en ocho días»). */
export interface OpcionDeDiaDicho {
  dia: string;
  aviso: string | null;
}

export type CodigoDeDuda = "vacia" | "no_soportada" | "fecha" | "hora" | "titulo";

export type Entendido =
  | ({ tipo: "alta" } & Borrador)
  | { tipo: "elegir_hora"; titulo: string; dia: string; diaDicho: boolean; opciones: OpcionDeHora[] }
  | { tipo: "falta_hora"; titulo: string; dia: string; diaDicho: boolean }
  | { tipo: "elegir_dia"; titulo: string; opciones: [OpcionDeDiaDicho, OpcionDeDiaDicho] }
  | { tipo: "varias"; partes: Borrador[]; unida: Borrador | null }
  | { tipo: "hoy" | "metas" }
  | { tipo: "duda"; codigo: CodigoDeDuda; mensaje: string };

type Duda = Extract<Entendido, { tipo: "duda" }>;

export const TITULO_MAXIMO = 220;
export const TITULO_DIRECTO_MAXIMO = 110;

const duda = (codigo: CodigoDeDuda, mensaje: string): Duda => ({ tipo: "duda", codigo, mensaje });

const NUMEROS = ["cero", "una", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce"];
const SEMANA = ["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"];
const SEMANA_VISIBLE = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
const MESES_LISTA = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MESES = MESES_LISTA.join("|");
const DIA_DE_SEMANA = SEMANA.join("|");
const CANTIDAD: Record<string, number> = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30, cuarenta: 40, "cuarenta y cinco": 45, cincuenta: 50 };
const CUANTOS = "\\d{1,3}|cuarenta y cinco|una|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cuarenta|cincuenta";
const N_HORA = "\\d{1,2}|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce";
const MARCA = "am|pm|de la manana|de la tarde|de la noche|de la madrugada|por la manana|por la tarde|por la noche|en la manana|en la tarde|en la noche|del dia";

// Un mes solo cuenta como fecha cuando se dice como fecha: «5 de abril», «en mayo». «Escribir a Abril» es una persona.
const MES_COMO_FECHA = new RegExp(`(?:\\b\\d{1,2} de|\\bprimero de|\\ben|\\bpara|\\bhasta|\\beste|\\bel mes de|\\bfin de|\\bfinales de|\\bprincipios de) (?:${MESES})\\b`);
// Lo que se repite todavía no se maneja: se dice, no se guarda a medias.
const REPETICION = new RegExp(
  `\\b(?:cada|diario|diariamente|a diario|semanalmente|mensualmente|entre semana)\\b|\\btod[oa]s l[oa]s (?:dias|semanas|meses|mananas|tardes|noches|fines de semana|${DIA_DE_SEMANA}|sabados|domingos)\\b|\\blos (?:${DIA_DE_SEMANA}|sabados|domingos)\\b`,
);
// Días que no se pueden fijar en el calendario sin adivinar.
const FECHA_VAGA =
  /\b(?:ayer|antier|anteayer|anoche|medianoche|proxima semana|semana que viene|semana que entra|semana proxima|esta semana|fin de semana|fin de mes|fin de ano|proximo mes|mes que viene|mes que entra|este mes|proximo ano|ano que viene|algun dia|un dia de estos)\b|\by luego\b|\d[/-]\d/;

const HORA = new RegExp(`\\ba (?:las|la) (${N_HORA})(?::(\\d\\d)| y (media|cuarto))?(?: ?(?:horas|hrs|hr|h)\\b)? *(${MARCA})?\\b`, "g");
const CUARTO_PARA = new RegExp(`\\b(?:al? )?(?:un )?cuarto para (?:las|la) (${N_HORA}) *(${MARCA})?\\b`, "g");
const MEDIODIA = /\bal? mediodia\b/g;
const PLAZO = new RegExp(`\\b(?:en|dentro de) (?:(${CUANTOS}) (minutos?|horas?)( y media)?|(una hora y media|hora y media|media hora|un cuarto de hora))\\b`, "g");
const DIA_CERCANO = /\b(pasado manana|manana|hoy)\b/g;
const ESTA_PARTE = /\besta (manana|tarde|noche)\b/g;
const FECHA = new RegExp(`\\b(?:(el|este|del|al) )?(?:(${DIA_DE_SEMANA}) )?(?:dia )?(\\d{1,2}|primero) de (${MESES})(?: del? (\\d{4}))?\\b`, "g");
const DIA_SEMANAL = new RegExp(
  `\\b(?:(el|este|esta) )?(?:(proxim[oa]) )?(${DIA_DE_SEMANA})\\b(?: (proximo|que viene|que entra|de la proxima semana|de la semana que viene|de la semana que entra|de esta semana)\\b)?`,
  "g",
);
const DIA_DEL_MES = new RegExp(`\\bel (dia )?(\\d{1,2})\\b(?! de (?:${MESES})\\b)(?![:.]\\d)`, "g");
const EN_DIAS = new RegExp(`\\b(?:en|dentro de) (${CUANTOS}) (dias?|semanas?)\\b`, "g");
const VERBO = "(?:agrega(?:r)?|anade|anota|pon|apunta|recuerdame|avisame)(?:me)?";
const PREFIJO = new RegExp(`^(?:${VERBO}\\b\\s*)(?:(?:a |en )?(?:mis |los )?pendientes?\\b(?: de| para)?\\s*)?`);

/** Maneras de decir «esto lo tengo que hacer» que no forman parte del título. */
// «Debo», «necesito», «toca» y «voy a» solo cuentan ante un verbo («necesito comprar…»): «debo 500 a Luis», «toca
// madera» o «voy a Monterrey» dicen algo, y eso se queda en el título. «Tengo» sí se quita ante una cosa («tengo junta»,
// «tengo dentista»), pero no cuando dice cómo está la persona o cuánto tiene («tengo hambre», «tengo 500 pesos»).
const ANTE_VERBO = "(?= (?!lugar\\b|hogar\\b|mujer\\b|taller\\b|alquiler\\b|celular\\b|collar\\b|dolar\\b|bar\\b|mar\\b|ayer\\b|placer\\b)[a-zñ]*(?:ar|er|ir)(?:me|te|se|lo|la|le|los|las|les|nos)?\\b)";
const INTENCION = new RegExp(
  `^(?:(?:y |oye |ah |bueno |tambien )?(?:tengo que|hay que|debo de|tenemos que|me toca|me falta|no olvidar|no olvides|no olvidarme de|no se me olvide|que no se me olvide|no se me puede olvidar|acordarme de|acuerdame de|acuerdame|recuerda que|acuerdate que|acuerdate de|tengo(?= (?!que\\b|hambre\\b|sed\\b|sueno\\b|frio\\b|calor\\b|miedo\\b|prisa\\b|ganas\\b|razon\\b|tiempo\\b|dinero\\b|dudas?\\b|\\d)\\S)|(?:debo|necesito|toca|voy a)${ANTE_VERBO}) )(?=\\S)`,
);

export const MENSAJES = {
  noSoportada: "Puedo agregar pendientes o consultar Hoy y Metas. Reformula la instrucción.",
  fecha: "Di un solo día claro: hoy, mañana, «el viernes» o «el 5 de abril». Si quieres aviso, una hora como 18:30.",
  repeticion: "Lo que se repite va como objetivo: di «nuevo objetivo…» con sus días. Como pendiente, di un solo día.",
  vaga: "Dime el día exacto, por ejemplo «el viernes» o «el 5 de abril».",
  noExisteFecha: "Esa fecha no existe. Revísala.",
  fechaPasada: "Esa fecha ya pasó. Indica otra.",
  revisaHora: "Revisa la hora.",
  doce: "Las 12 de la noche se presta a confusión. Di «a las 23:59» o «mañana a las 00:00».",
  mananaOTarde: "¿Mañana o tarde? Indica la hora, por ejemplo 06:00 o 18:00.",
  noExiste: "Esa hora no existe en tu zona.",
  yaPaso: "La hora ya pasó. Indica otra o agrega “mañana”.",
  plazoCero: "Indica un plazo mayor a cero.",
  aQueHora: "¿A qué hora? Prueba “Recuérdame hoy a las 18:00 llamar a mamá”.",
  titulo: "Escribe la acción y una sola fecha clara.",
} as const;

const ABREVIATURAS = new Set(["dr", "dra", "sr", "sra", "srta", "lic", "ing", "arq", "mtro", "mtra", "prof", "profa", "profr", "av", "col", "tel", "ext", "depto", "dpto", "num", "esq", "cd", "c"]);

/**
 * Igual que textoPlano, pero letra por letra: conserva el largo exacto. Así lo que se encuentra en el texto sin acentos
 * se puede cortar del texto original en el mismo lugar, con cualquier alfabeto.
 */
export function planoAlineado(s: string): string {
  let r = "";
  for (const c of s) {
    const p = textoPlano(c);
    r += p.length === c.length ? p : c;
  }
  return r;
}

/** Quita signos sin romper lo que importa: «1.5 litros» conserva su punto, «19:30» sus dos puntos y «Dra.» su abreviatura. */
export function limpiar(frase: string): string {
  return frase
    .normalize("NFC")
    .replace(/([ap])\.\s*m\./gi, "$1m")
    .replace(/\b(a las? \d{1,2})\.(\d\d)\b/gi, "$1:$2")
    .replace(/[¿?¡!;]+/g, " ")
    .replace(/[.,]+/g, (m: string, i: number, s: string) => {
      if (m.length !== 1) return " ";
      if (/\d/.test(s[i - 1] ?? "") && /\d/.test(s[i + 1] ?? "")) return m;
      // «Dra. Núñez», «Av. Juárez»: el punto de una abreviatura es parte del nombre.
      const palabra = m === "." ? (s.slice(0, i).match(/(?:^|[\s(])([^\s.,()]{1,5})$/)?.[1] ?? "") : "";
      return palabra && /\S/.test(s[i + 1] ?? "") === false && i + 1 < s.length && ABREVIATURAS.has(textoPlano(palabra)) ? m : " ";
    })
    .replace(/\s+/g, " ")
    .trim();
}

const dosDigitos = (n: number): string => String(n).padStart(2, "0");
const cantidadDe = (texto: string): number => (/^\d/.test(texto) ? Number(texto) : (CANTIDAD[texto] ?? NaN));

type Tramo = readonly [number, number];
const seTocan = (a: Tramo, b: Tramo): boolean => a[0] < b[1] && b[0] < a[1];

/** La misma frase con esos tramos en blanco: conserva el largo, para seguir buscando sin lo que ya se entendió. */
function enBlanco(t: string, tramos: readonly Tramo[]): string {
  let r = t;
  for (const [ini, fin] of tramos) r = r.slice(0, ini) + " ".repeat(fin - ini) + r.slice(fin);
  return r;
}

/** La hora de 24 h que corresponde a «7 de la noche». null = esa combinación no existe; "doce" = se presta a confusión. */
function hora24(hora: number, marca: string | undefined): number | "doce" | null {
  if (!marca) return hora <= 23 ? hora : null;
  if (hora < 1 || hora > 12) return null;
  if (marca === "am") return hora % 12;
  if (marca === "pm") return (hora % 12) + 12;
  if (marca === "del dia") return hora === 12 ? 12 : null;
  if (marca.endsWith("manana")) return hora === 12 ? null : hora;
  if (marca.endsWith("tarde")) return hora === 12 ? 12 : hora + 12;
  if (marca.endsWith("madrugada")) return hora === 12 ? "doce" : hora <= 6 ? hora : null;
  return hora === 12 ? "doce" : hora >= 6 ? hora + 12 : null; // de la noche
}

/** Lo que una frase dice sobre cuándo: el día, la hora y en qué tramos del texto lo dijo. */
export type Cuando =
  | { ok: false; duda: Duda }
  | {
      ok: true;
      /** Tramos del texto que hablan de cuándo; el título es lo que queda fuera. */
      tramos: Tramo[];
      diaDicho: boolean;
      /** Se dijo una hora de reloj o un plazo («en 20 minutos»). */
      horaDicha: boolean;
      /** Un día, o dos cuando la frase se presta a dos lecturas. Cada uno con su aviso o sus horas posibles. */
      dias: { dia: string; aviso: string | null; opciones: OpcionDeHora[] | null }[];
    };

/**
 * Lee el día y la hora de un texto ya limpio y sin acentos. No adivina: lo que no está claro vuelve como duda.
 * `diaBase` es el día que vale cuando la frase no dice ninguno (hoy; o el del borrador que se está corrigiendo).
 */
export function leerCuando(t: string, ahora: string, zona: string, diaBase?: string): Cuando {
  const hoy = hoyLocal(ahora, zona);
  const falla = (codigo: CodigoDeDuda, mensaje: string): Cuando => ({ ok: false, duda: duda(codigo, mensaje) });
  // Lo que va entre comillas es un nombre («Mañana será otro día»): ahí no se buscan días ni horas.
  const citas: Tramo[] = Array.from(t.matchAll(/«[^»]*»|"[^"]*"|“[^”]*”/g)).map((x) => [x.index, x.index + x[0].length] as const);
  const todos = (r: RegExp): RegExpMatchArray[] => Array.from(t.matchAll(r)).filter((x) => !citas.some(([ini, fin]) => x.index >= ini && x.index < fin));
  const tramoDe = (m: RegExpMatchArray): Tramo => [m.index!, m.index! + m[0].length];
  const antesDe = (m: RegExpMatchArray): string => t.slice(0, m.index);
  if (todos(new RegExp(REPETICION.source, "g")).length) return falla("fecha", MENSAJES.repeticion);

  // --- Horas de reloj ---
  interface HoraLeida {
    tramo: Tramo;
    /** Minutos del día posibles: dos cuando no se sabe si es de mañana o de tarde. */
    minutos: number[];
    ambigua: boolean;
  }
  const horas: (HoraLeida | Duda)[] = [];
  const hora = (m: RegExpMatchArray, n: string, min: number, marcaDicha: string | undefined, resta: number): HoraLeida | Duda => {
    let marca = marcaDicha;
    let ini = m.index!;
    if (!marca) {
      // «mañana en la noche a las 8»: la parte del día dicha justo antes vale como marca.
      const previa = antesDe(m).match(/\b(?:(?:en|por) la|esta) (manana|tarde|noche|madrugada) $/);
      if (previa) {
        marca = "de la " + previa[1];
        ini -= previa[0].length;
      }
    }
    const h = /^\d/.test(n) ? Number(n) : NUMEROS.indexOf(n);
    if (h > 23 || min > 59 || (marca && (h > 12 || h < 1))) return duda("hora", MENSAJES.revisaHora);
    const ambigua = !marca && h >= 1 && h <= 12 && !n.startsWith("0");
    const fija = ambigua ? null : hora24(h, marca);
    if (!ambigua && fija === null) return duda("hora", MENSAJES.revisaHora);
    if (fija === "doce") return duda("hora", MENSAJES.doce);
    const bases = ambigua ? [h % 12, (h % 12) + 12] : [fija as number];
    return { tramo: [ini, m.index! + m[0].length], minutos: bases.map((b) => (b * 60 + min - resta + 1440) % 1440), ambigua };
  };
  for (const m of todos(HORA)) horas.push(hora(m, m[1]!, m[2] !== undefined ? Number(m[2]) : m[3] === "media" ? 30 : m[3] === "cuarto" ? 15 : 0, m[4], 0));
  for (const m of todos(CUARTO_PARA)) horas.push(hora(m, m[1]!, 0, m[2], 15));
  for (const m of todos(MEDIODIA)) horas.push({ tramo: tramoDe(m), minutos: [720], ambigua: false });
  const plazos = todos(PLAZO);

  // --- Días ---
  interface DiaLeido {
    tramo: Tramo;
    dias: string[];
    /** false = se queda en el título («esta noche»): solo dice que es hoy. */
    corta: boolean;
  }
  const dias: DiaLeido[] = [];
  const nombres: Tramo[] = [];
  for (const m of todos(DIA_CERCANO)) {
    if (/(?:de la|por la|en la|esta) $/.test(antesDe(m))) continue; // «a las 7 de la mañana», «esta mañana»
    dias.push({ tramo: tramoDe(m), dias: [sumarDias(hoy, m[1] === "hoy" ? 0 : m[1] === "manana" ? 1 : 2)], corta: true });
  }
  for (const m of todos(ESTA_PARTE)) dias.push({ tramo: tramoDe(m), dias: [hoy], corta: false });
  for (const m of todos(FECHA)) {
    // «la junta del 5 de abril» nombra algo; no dice que el pendiente sea ese día. Se queda en el título.
    // Y «calle 5 de Mayo» o «avenida 16 de Septiembre» son lugares, no el día del pendiente.
    if (m[1] === "del" || m[1] === "al" || /(?:^|\s)(?:calle|avenida|av|colonia|col|plaza|parque|mercado|estacion|metro|escuela|hospital|puente|unidad) $/.test(antesDe(m))) {
      nombres.push(tramoDe(m));
      continue;
    }
    const mes = dosDigitos(MESES_LISTA.indexOf(m[4]!) + 1);
    const numero = dosDigitos(m[3] === "primero" ? 1 : Number(m[3]));
    const existe = (anio: string): string | null => {
      try {
        return diaValido(`${anio}-${mes}-${numero}`);
      } catch {
        return null;
      }
    };
    let dia: string | null;
    if (m[5]) {
      dia = existe(m[5]);
      if (!dia) return falla("fecha", MENSAJES.noExisteFecha);
      if (dia < hoy) return falla("fecha", MENSAJES.fechaPasada);
    } else {
      // Sin año, es la próxima vez que ocurre esa fecha. Un 29 de febrero puede tardar hasta ocho años.
      const anio = Number(hoy.slice(0, 4));
      dia = null;
      for (let k = 0; k <= 8 && !dia; k++) {
        const candidato = existe(String(anio + k));
        if (candidato && candidato >= hoy) dia = candidato;
      }
      if (!dia) return falla("fecha", MENSAJES.noExisteFecha);
    }
    if (m[2] && diaDeSemanaDe(dia) !== SEMANA.indexOf(m[2]) + 1)
      return falla("fecha", `El ${Number(numero)} de ${m[4]} de ${dia.slice(0, 4)} cae en ${SEMANA_VISIBLE[diaDeSemanaDe(dia) - 1]}, no en ${SEMANA_VISIBLE[SEMANA.indexOf(m[2])]}. Revisa la fecha.`);
    dias.push({ tramo: tramoDe(m), dias: [dia], corta: true });
  }
  const fechas = [...dias.map((d) => d.tramo), ...nombres];
  for (const m of todos(DIA_SEMANAL)) {
    if (fechas.some((f) => seTocan(f, tramoDe(m)))) continue; // «viernes 8 de enero» ya se leyó como fecha
    // Sin artículo y después de «a», «con» o «de», es una persona o el nombre de algo: «llamar a Domingo», «la junta del viernes».
    if (!m[1] && !m[2] && /(?:^|\s)(?:a|al|con|de|del|don|dona) $/.test(antesDe(m))) continue;
    const numero = SEMANA.indexOf(m[3]!) + 1;
    const lunes = lunesDe(hoy);
    let dia: string;
    if (m[4] === "de esta semana") {
      dia = sumarDias(lunes, numero - 1);
      if (dia < hoy) return falla("fecha", MENSAJES.fechaPasada);
    } else if (m[4]?.startsWith("de la")) dia = sumarDias(lunes, 7 + numero - 1);
    else dia = sumarDias(hoy, (numero - diaDeSemanaDe(hoy) + 7) % 7 || 7); // el que viene; si hoy es ese día, el de la otra semana
    dias.push({ tramo: tramoDe(m), dias: [dia], corta: true });
  }
  for (const m of todos(DIA_DEL_MES)) {
    const numero = Number(m[2]);
    if (numero < 1 || numero > 31) continue;
    // «el día 15» siempre es fecha. «el 15» a secas solo al principio, al final o pegado a la hora: «tomar el 15» es un camión.
    const sigue = t.slice(m.index! + m[0].length);
    const alInicio = new RegExp(`^(?:${VERBO} )?(?:para )?$`).test(antesDe(m));
    if (!m[1] && !alInicio && !new RegExp(`^\\s*$|^ a (?:las|la) (?:${N_HORA})\\b|^ al? mediodia\\b`).test(sigue)) continue;
    let dia: string | null = null;
    for (let k = 0; k <= 12 && !dia; k++) {
      try {
        const candidato = diaValido(`${sumarMeses(mesDeUnDia(hoy), k)}-${dosDigitos(numero)}`);
        if (candidato >= hoy) dia = candidato;
      } catch {
        /* ese mes no tiene ese día */
      }
    }
    if (!dia) return falla("fecha", MENSAJES.noExisteFecha);
    dias.push({ tramo: tramoDe(m), dias: [dia], corta: true });
  }
  for (const m of todos(EN_DIAS)) {
    const n = cantidadDe(m[1]!);
    if (n === 0) return falla("fecha", MENSAJES.plazoCero);
    if (!(n <= 730)) return falla("fecha", MENSAJES.fecha);
    // En México «en ocho días» suele querer decir «dentro de una semana» y «en quince», dos: se pregunta.
    const semanal = m[2]!.startsWith("dia") && (n === 8 || n === 15);
    const total = m[2]!.startsWith("semana") ? n * 7 : n;
    dias.push({ tramo: tramoDe(m), dias: semanal ? [sumarDias(hoy, total - 1), sumarDias(hoy, total)] : [sumarDias(hoy, total)], corta: true });
  }

  // --- Lo que no se puede entender sin adivinar ---
  const distintos = new Set(dias.map((d) => d.dias.join()));
  if (distintos.size > 1 || horas.length > 1 || plazos.length > 1 || ((dias.length || horas.length) && plazos.length)) return falla("fecha", MENSAJES.fecha);
  const entendido = [...dias.filter((d) => d.corta).map((d) => d.tramo), ...horas.map((h) => ("tramo" in h ? h.tramo : ([0, 0] as const))), ...plazos.map(tramoDe)];
  const resto = enBlanco(t, [...entendido, ...citas, ...nombres]);
  if (FECHA_VAGA.test(resto)) return falla("fecha", /\by luego\b|\d[/-]\d/.test(resto) ? MENSAJES.fecha : MENSAJES.vaga);
  if (MES_COMO_FECHA.test(resto)) return falla("fecha", MENSAJES.vaga);
  const h = horas[0];
  if (h && !("tramo" in h)) return { ok: false, duda: h };

  const tramos = [...entendido].filter(([ini, fin]) => fin > ini).sort((a, b) => a[0] - b[0]);
  const plazo = plazos[0];
  if (plazo) {
    if (plazo[3] && !plazo[2]!.startsWith("hora")) return falla("hora", MENSAJES.revisaHora);
    const minutos = plazo[4]
      ? { "una hora y media": 90, "hora y media": 90, "media hora": 30, "un cuarto de hora": 15 }[plazo[4]]!
      : cantidadDe(plazo[1]!) * (plazo[2]!.startsWith("hora") ? 60 : 1) + (plazo[3] ? 30 : 0);
    if (minutos === 0) return falla("hora", MENSAJES.plazoCero);
    const aviso = sumarMinutos(ahora, minutos);
    return { ok: true, tramos, diaDicho: true, horaDicha: true, dias: [{ dia: hoyLocal(aviso, zona), aviso, opciones: null }] };
  }
  const posibles = dias[0]?.dias ?? [diaBase ?? hoy];
  if (!h) {
    if (/\ba las? \d|\d:\d|\d *(am|pm)\b/.test(resto)) return falla("hora", MENSAJES.aQueHora);
    return { ok: true, tramos, diaDicho: dias.length > 0, horaDicha: false, dias: posibles.map((dia) => ({ dia, aviso: null, opciones: null })) };
  }
  if (posibles.length > 1 && h.ambigua) return falla("fecha", MENSAJES.fecha);
  const resueltos: { dia: string; aviso: string | null; opciones: OpcionDeHora[] | null }[] = [];
  for (const dia of posibles) {
    const existen: OpcionDeHora[] = [];
    for (const minutos of h.minutos) {
      const hhmm = `${dosDigitos(Math.floor(minutos / 60))}:${dosDigitos(minutos % 60)}`;
      try {
        existen.push({ hora: hhmm, aviso: localAUTC(`${dia}T${hhmm}`, zona) });
      } catch {
        /* una hora que no existe ese día (cambio de horario) no se ofrece */
      }
    }
    if (!existen.length) return falla("hora", MENSAJES.noExiste);
    const futuras = existen.filter((p) => p.aviso > ahora);
    if (!futuras.length) return falla("hora", MENSAJES.yaPaso);
    resueltos.push(h.ambigua ? { dia, aviso: null, opciones: futuras } : { dia, aviso: futuras[0]!.aviso, opciones: null });
  }
  return { ok: true, tramos, diaDicho: dias.length > 0, horaDicha: true, dias: resueltos };
}

/** Una sola instrucción. Para frases con varias tareas usa `entender`. `diaBase` solo lo usan las correcciones. */
export function leerOrden(frase: string, ahora: string, zona: string, diaBase?: string): Entendido {
  const original = limpiar(frase);
  const t = planoAlineado(original);
  if (!t) return duda("vacia", MENSAJES.titulo);
  if (/^(que (tengo|me falta|pendientes tengo|hay)( para)? hoy|mis pendientes( de hoy)?|que sigue|que me falta)$/.test(t)) return { tipo: "hoy" };
  if (/^(como voy( con mis metas)?|como van mis metas|mis (metas|avances)|ver mis metas)$/.test(t)) return { tipo: "metas" };
  // Órdenes que Nemi no ejecuta («paga la luz», «borra todo»). El infinitivo es una tarea: «pagar la luz», «enviar fotos».
  if (!INTENCION.test(t) && /^(?:(?:borra|elimina|cancela|mueve|cambia|envia|paga|manda|quita)(?:me|le|lo|la|los|las|selo|sela)?\b|no |mejor |cuanto|que |cuando |como )/.test(t))
    return duda("no_soportada", MENSAJES.noSoportada);

  const c = leerCuando(t, ahora, zona, diaBase);
  if (!c.ok) return c.duda;
  const faltaHora = !c.horaDicha && (/^recuerdame\b/.test(t) || /\bavisame\b/.test(t));

  const prefijo = t.match(PREFIJO);
  // El título es la frase original menos el verbo, el día, la hora y el plazo (cada uno con su «para» o «el día de»).
  // Se marcan los tramos sobre la frase sin tocar y se quitan de una vez: ningún corte mueve a otro.
  const tramos = [...(prefijo ? [[0, prefijo[0].length] as const] : []), ...c.tramos]
    .map(([ini, fin]) => {
      const previo = t.slice(0, ini).match(/\b(?:para|el dia de) $/);
      return [ini - (previo ? previo[0].length : 0), fin] as const;
    })
    .sort((a, b) => a[0] - b[0]);
  let titulo = "";
  let desde = 0;
  for (const [inicio, fin] of tramos) {
    if (inicio > desde) titulo += original.slice(desde, inicio) + " ";
    desde = Math.max(desde, fin);
  }
  titulo = (titulo + original.slice(desde))
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(?:que (?:tengo que|hay que|debo) |que |de |para |: )/i, "")
    .trim();
  // «Tengo que llevar el carro», «no olvidar el cargador», «me toca piano»: la intención no es parte del título.
  // Hasta dos seguidas: «recuerda que tengo dentista» → «Dentista».
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    const intencion = planoAlineado(titulo).match(INTENCION);
    if (!intencion || titulo.length <= intencion[0].length) break;
    titulo = titulo.slice(intencion[0].length).trim().replace(/^(?:que |de )(?=\S)/i, "");
  }
  // «Mañana en la mañana correr»: la parte del día no es una hora, así que se queda en el título, pero al final.
  const parte = planoAlineado(titulo).match(/^((?:en|por) la (?:manana|tarde|noche)|temprano) (?=\S)/);
  // …salvo que el resto traiga otra parte del día o dos cosas («por la mañana junta y por la tarde dentista»): ahí no se reacomoda.
  if (parte && !/ y | (?:en|por) la (?:manana|tarde|noche)\b/.test(planoAlineado(titulo).slice(parte[0].length))) titulo = `${titulo.slice(parte[0].length).trim()} ${titulo.slice(0, parte[1]!.length).toLowerCase()}`;
  if (!titulo || titulo.length > TITULO_MAXIMO || /\b(?:a las|a la una|[ap] m|en \d+ (dias?|horas?|minutos?))\b/i.test(titulo))
    return duda(faltaHora && !titulo ? "hora" : "titulo", faltaHora && !titulo ? MENSAJES.aQueHora : MENSAJES.titulo);
  titulo = titulo.charAt(0).toUpperCase() + titulo.slice(1);
  const [uno, otro] = c.dias;
  if (otro) {
    if (faltaHora) return duda("fecha", MENSAJES.fecha);
    return { tipo: "elegir_dia", titulo, opciones: [{ dia: uno!.dia, aviso: uno!.aviso }, { dia: otro.dia, aviso: otro.aviso }] };
  }
  const { dia, aviso, opciones } = uno!;
  if (opciones) return { tipo: "elegir_hora", titulo, dia, diaDicho: c.diaDicho, opciones };
  if (faltaHora) return { tipo: "falta_hora", titulo, dia, diaDicho: c.diaDicho };
  return { tipo: "alta", titulo, dia, aviso, diaDicho: c.diaDicho };
}

const SEPARADOR =
  /\s+y (?:luego|despues|tambien|ademas)\s+|\s*;\s*|\s+y\s+(?=(?:hoy|manana|pasado manana)\b|(?:el |este )?(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b|el (?:dia )?\d{1,2}\b|[a-z]{2,}(?:ar|er|ir)(?:me|te|le|lo|la|los|las|nos|se)?\b)/g;

/** Corta una frase donde parece empezar otra tarea. Solo propone: quien decide si eran dos es la persona. */
export function partir(frase: string): string[] {
  const original = frase.normalize("NFC").replace(/\s+/g, " ").trim();
  const t = planoAlineado(original);
  const trozos: string[] = [];
  let desde = 0;
  for (const m of t.matchAll(SEPARADOR)) {
    trozos.push(original.slice(desde, m.index));
    desde = m.index! + m[0].length;
  }
  trozos.push(original.slice(desde));
  return trozos.map((x) => x.trim()).filter(Boolean);
}

/** Cuántas tareas caben en un solo dictado. Más que eso ya no se revisa bien de un vistazo. */
export const MAXIMO_DE_PARTES = 10;

/** Entiende una frase completa. Si trae varias tareas, las devuelve separadas para revisarlas; nunca guarda una mezcla. */
export function entender(frase: string, ahora: string, zona: string): Entendido {
  const trozos = partir(frase);
  if (trozos.length < 2 || trozos.length > MAXIMO_DE_PARTES) return leerOrden(frase, ahora, zona);
  const partes: Borrador[] = [];
  for (const trozo of trozos) {
    const p = leerOrden(trozo, ahora, zona);
    if (p.tipo !== "alta") return leerOrden(frase, ahora, zona);
    const previa = partes[partes.length - 1];
    partes.push({ titulo: p.titulo, dia: !p.diaDicho && previa ? previa.dia : p.dia, aviso: p.aviso, diaDicho: p.diaDicho });
  }
  const entera = leerOrden(frase, ahora, zona);
  const unida = entera.tipo === "alta" ? { titulo: entera.titulo, dia: entera.dia, aviso: entera.aviso, diaDicho: entera.diaDicho } : null;
  return { tipo: "varias", partes, unida };
}

/**
 * ¿La frase es una orden directa, completa y sin ambigüedad para guardar en Hoy sin revisar?
 * Solo «Agrega a mis pendientes de hoy …» (y sus variantes) sin hora, sin otra fecha y sin una segunda instrucción.
 */
export function esDirecta(frase: string, p: { titulo: string; dia: string; aviso: string | null }, hoy: string): boolean {
  if (p.aviso || p.dia !== hoy || p.titulo.length > TITULO_DIRECTO_MAXIMO) return false;
  const f = textoPlano(frase.normalize("NFC")).trim().replace(/[.!]$/, "");
  if (!/^(?:agrega|anade|anota|pon|apunta)(?:me)? (?:a|en) mis pendientes (?:de|para) hoy[, :]* +\S/.test(f)) return false;
  return !/\b(y|pero|no|mejor|despues|antes|luego|tarde|noche|hora|horas|avisa|avisame|recuerdame|programa|alarma|madrugada|medio|mediodia|domingo|lunes|manana|cancelar|borra|elimina|tambien)\b|\d[:/]|[?¿;]/.test(
    f,
  );
}

export const mismoTitulo = (a: string, b: string): boolean =>
  textoPlano(a).trim().replace(/\s+/g, " ") === textoPlano(b).trim().replace(/\s+/g, " ");
