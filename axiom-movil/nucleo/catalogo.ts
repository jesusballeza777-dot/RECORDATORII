// El catálogo de objetivos: lo que se puede elegir con un toque en «¿Qué quieres lograr?».
// Cada uno trae un ritmo sugerido (que la persona cambia a su gusto), el premio que da y la cualidad que hace crecer.
// Regla pura: no conoce React, reloj ni base.
import type { Ritmo } from "./habitos.ts";

export type Atributo = "fuerza" | "salud" | "mente" | "orden";

export const ATRIBUTOS: readonly { clave: Atributo; nombre: string }[] = [
  { clave: "fuerza", nombre: "Fuerza" },
  { clave: "salud", nombre: "Salud" },
  { clave: "mente", nombre: "Mente" },
  { clave: "orden", nombre: "Orden" },
];

export interface Objetivo {
  /** Minúsculas sin acentos. Es lo que se guarda en el hábito como «clase». */
  clave: string;
  /** El nombre con el que nace el hábito; se puede cambiar. */
  nombre: string;
  /** Una línea corta para la tarjeta. */
  detalle: string;
  atributo: Atributo;
  /** Clave del dibujo del premio (nucleo/criaturas.ts). */
  premio: string;
  /** Cómo se dice el premio: «una pesa», «3 pesas». */
  uno: string;
  varios: string;
  ritmo: Ritmo;
  /** Días por semana con los que la semana cuenta como cumplida. */
  veces: number;
  /** Días sugeridos (1 = lunes … 7 = domingo). Solo con ritmo «semanal». */
  dias: readonly number[];
  /** Hora sugerida del aviso. */
  hora: string;
  /** Si conviene preguntar un dato más al crearlo («¿Qué libro estás leyendo?»). */
  pregunta?: string;
  /** Palabras que delatan esta clase en el nombre de un hábito escrito a mano. */
  pistas: readonly string[];
}

export const OBJETIVOS: readonly Objetivo[] = [
  { clave: "gimnasio", nombre: "Ir al gimnasio", detalle: "Pesas o máquinas", atributo: "fuerza", premio: "pesa", uno: "una pesa", varios: "pesas", ritmo: "semanal", veces: 4, dias: [1, 2, 4, 5], hora: "07:00", pistas: ["gimnasio", "gym", "pesas", "entrenar"] },
  { clave: "correr", nombre: "Salir a correr", detalle: "O trotar un rato", atributo: "fuerza", premio: "tenis", uno: "un tenis", varios: "tenis", ritmo: "semanal", veces: 3, dias: [2, 4, 6], hora: "07:00", pistas: ["correr", "trotar", "bici", "nadar"] },
  { clave: "caminar", nombre: "Caminar 30 minutos", detalle: "A tu paso", atributo: "salud", premio: "huella", uno: "una huella", varios: "huellas", ritmo: "diario", veces: 7, dias: [], hora: "19:00", pistas: ["caminar", "caminata", "pasos"] },
  { clave: "estirar", nombre: "Estirar o hacer yoga", detalle: "Soltar el cuerpo", atributo: "salud", premio: "loto", uno: "un loto", varios: "lotos", ritmo: "semanal", veces: 3, dias: [1, 3, 5], hora: "08:00", pistas: ["estirar", "yoga", "estiramiento"] },
  { clave: "meditar", nombre: "Meditar", detalle: "Unos minutos en calma", atributo: "mente", premio: "loto", uno: "un loto", varios: "lotos", ritmo: "diario", veces: 7, dias: [], hora: "21:30", pistas: ["meditar", "meditacion", "respirar"] },
  { clave: "leer", nombre: "Leer", detalle: "30 minutos o 10 hojas", atributo: "mente", premio: "libro", uno: "un libro", varios: "libros", ritmo: "diario", veces: 7, dias: [], hora: "21:00", pregunta: "¿Qué libro estás leyendo?", pistas: ["leer", "lectura", "libro", "hojas"] },
  { clave: "musica", nombre: "Practicar música", detalle: "Piano, guitarra, voz…", atributo: "mente", premio: "nota", uno: "una nota", varios: "notas", ritmo: "semanal", veces: 3, dias: [1, 3, 5], hora: "18:00", pregunta: "¿Qué instrumento?", pistas: ["piano", "guitarra", "musica", "cantar", "violin", "instrumento"] },
  { clave: "estudiar", nombre: "Estudiar", detalle: "Un curso, un idioma", atributo: "mente", premio: "lapiz", uno: "un lápiz", varios: "lápices", ritmo: "laborables", veces: 5, dias: [], hora: "18:00", pregunta: "¿Qué estás estudiando?", pistas: ["estudiar", "curso", "ingles", "idioma", "tarea", "aprender"] },
  { clave: "agua", nombre: "Tomar agua", detalle: "Dos litros al día", atributo: "salud", premio: "gota", uno: "una gota", varios: "gotas", ritmo: "diario", veces: 7, dias: [], hora: "11:00", pistas: ["agua", "hidratar"] },
  { clave: "comer", nombre: "Comer saludable", detalle: "Cuidar lo que comes", atributo: "salud", premio: "manzana", uno: "una manzana", varios: "manzanas", ritmo: "laborables", veces: 5, dias: [], hora: "14:00", pistas: ["comer", "saludable", "dieta", "fruta", "verdura", "desayunar"] },
  { clave: "dormir", nombre: "Dormir temprano", detalle: "Apagar pantallas a tiempo", atributo: "salud", premio: "luna", uno: "una luna", varios: "lunas", ritmo: "diario", veces: 7, dias: [], hora: "22:00", pistas: ["dormir", "acostar", "descansar"] },
  { clave: "trabajo", nombre: "Ir al trabajo", detalle: "Llegar a tiempo", atributo: "orden", premio: "sol", uno: "un sol", varios: "soles", ritmo: "laborables", veces: 5, dias: [], hora: "08:30", pistas: ["trabajo", "trabajar", "oficina", "chamba"] },
  { clave: "casa", nombre: "Ordenar la casa", detalle: "Un rato, no todo", atributo: "orden", premio: "brillo", uno: "un brillo", varios: "brillos", ritmo: "semanal", veces: 2, dias: [3, 6], hora: "18:00", pistas: ["ordenar", "limpiar", "casa", "cuarto", "lavar", "tender"] },
  { clave: "gastos", nombre: "Revisar mis gastos", detalle: "Saber en qué se fue", atributo: "orden", premio: "moneda", uno: "una moneda", varios: "monedas", ritmo: "semanal", veces: 1, dias: [7], hora: "19:00", pistas: ["gastos", "dinero", "ahorro", "ahorrar", "presupuesto", "cuentas"] },
];

/** El objetivo «a tu manera»: lo que no está en el catálogo. Da una estrella y hace crecer el orden. */
export const OBJETIVO_LIBRE: Objetivo = { clave: "otro", nombre: "", detalle: "Lo escribes tú", atributo: "orden", premio: "estrella", uno: "una estrella", varios: "estrellas", ritmo: "diario", veces: 7, dias: [], hora: "09:00", pistas: [] };

const POR_CLAVE = new Map(OBJETIVOS.map((o) => [o.clave, o]));

const llano = (t: string): string =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/**
 * El objetivo al que pertenece un hábito: el que se eligió en el catálogo o, si se escribió a mano (o viene de antes),
 * el que su nombre delata. Si nada coincide, es un objetivo libre.
 */
export function objetivoDe(h: { clase?: string | null; nombre: string }): Objetivo {
  const dicho = h.clase ? POR_CLAVE.get(h.clase) : undefined;
  if (dicho) return dicho;
  const palabras = new Set(llano(h.nombre).split(/[^a-z0-9ñ]+/));
  for (const o of OBJETIVOS) if (o.pistas.some((p) => palabras.has(p))) return o;
  return OBJETIVO_LIBRE;
}

/** «+1 pesa» · «+3 pesas». */
export const textoDePremio = (o: Pick<Objetivo, "uno" | "varios">, cuantos = 1): string => (cuantos === 1 ? `+1 ${o.uno.replace(/^una? /, "")}` : `+${cuantos} ${o.varios}`);

/** Las claves de dibujo de premio que usa el catálogo (más la estrella libre y la chispa de los pendientes). */
export const PREMIOS_DEL_CATALOGO: readonly string[] = [...new Set([...OBJETIVOS.map((o) => o.premio), OBJETIVO_LIBRE.premio, "chispa"])];
