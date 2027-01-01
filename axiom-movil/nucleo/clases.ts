// El tipo de un pendiente («gym 6:30» es ejercicio; «salida con mis amigos» es de personas), deducido de su título.
// Reglas puras y a la vista: una lista de palabras por tipo, sin modelos ni red. Nunca decide nada por la persona:
// solo acomoda y pone un dibujo. Si se equivoca, la persona lo corrige con un toque y de ahí se aprende.
import { textoPlano } from "../dominio/texto.ts";

export type Clase = "ejercicio" | "salud" | "personas" | "trabajo" | "estudio" | "dinero" | "compras" | "casa" | "otro";

export interface ClaseVisible {
  clave: Clase;
  nombre: string;
}

/** En el orden en que se ofrecen. «otro» siempre al final. */
export const CLASES: readonly ClaseVisible[] = [
  { clave: "ejercicio", nombre: "Ejercicio" },
  { clave: "salud", nombre: "Salud" },
  { clave: "personas", nombre: "Personas" },
  { clave: "trabajo", nombre: "Trabajo" },
  { clave: "estudio", nombre: "Estudio" },
  { clave: "dinero", nombre: "Dinero" },
  { clave: "compras", nombre: "Compras" },
  { clave: "casa", nombre: "Casa" },
  { clave: "otro", nombre: "General" },
];

export const esClase = (v: unknown): v is Clase => typeof v === "string" && CLASES.some((c) => c.clave === v);
export const nombreDeClase = (c: Clase): string => CLASES.find((x) => x.clave === c)!.nombre;

// Palabras completas (sin acentos). Una expresión de varias palabras pesa más que una suelta.
// El orden de esta lista decide los empates: lo más concreto primero.
const LEXICO: readonly [Clase, string][] = [
  ["ejercicio", "gym gimnasio entrenar entrenamiento entreno correr corrida trotar caminar caminata nadar natacion alberca yoga pilates crossfit pesas rutina cardio bici bicicleta ciclismo spinning futbol fut basquet tenis padel box boxeo zumba estirar estiramientos abdominales sentadillas lagartijas maraton carrera senderismo|jugar futbol|salir a correr|hacer ejercicio|clase de baile"],
  ["salud", "doctor doctora dr dra medico medica dentista consulta pastilla pastillas medicina medicamento vitaminas analisis estudios laboratorio vacuna terapia psicologo psicologa nutriologo nutriologa oculista optometrista dermatologo ginecologo pediatra hospital clinica receta farmacia presion glucosa chequeo radiografia ultrasonido dieta|cita medica|tomar agua|sacar cita|checar la presion"],
  ["dinero", "pagar pago pagos renta recibo predial tenencia banco transferir transferencia transferencia deposito depositar cobrar cobro factura facturar sat impuestos declaracion tarjeta credito deuda prestamo ahorro ahorrar colegiatura mensualidad seguro quincena nomina cajero retirar presupuesto|pagar la|estado de cuenta"],
  ["compras", "comprar compra compras super supermercado mercado mandado despensa tienda oxxo costco walmart soriana heb amazon pedido encargar encargo regalo tortillas leche pan huevo huevos fruta verdura carne pollo ferreteria papeleria zapateria|ir al super|hacer el super|lista del super"],
  ["trabajo", "junta reunion cliente clienta proveedor proveedores cotizacion reporte informe presentacion correo correos email oficina jefe jefa entrega entregar proyecto propuesta contrato pedido orden inventario almacen auditoria capacitacion entrevista minuta licitacion|llamada con|enviar correo|orden de compra|mandar cotizacion"],
  ["estudio", "estudiar tarea tareas examen examenes clase clases curso cursos leer lectura libro capitulo ingles idioma piano guitarra practicar repasar ensayo tesis universidad escuela maestria diplomado taller apuntes investigar|hacer la tarea|clase de ingles|clase de piano|clase de guitarra"],
  ["personas", "amigos amigas amigo amiga salida salir fiesta cumple cumpleanos cena comida desayuno cafe cine boda bautizo reunion familia mama papa abuela abuelo abuelos hermano hermana hijo hija hijos ninos esposa esposo novia novio primo prima tio tia suegra suegro visitar visita felicitar llamar marcar carnita asada convivio posada|salida con|cena con|comida con|cafe con|ir por los ninos|ir por mi|ir por mis|recoger a|llamar a|marcar a|pasar por los ninos|pasar por mi|pasar por mis"],
  ["casa", "bano foco focos limpiar lavar barrer trapear aspirar planchar ropa trastes cocina cocinar basura jardin regar plantas plomero electricista cerrajero fuga reparar arreglar componer pintar mudanza tintoreria lavanderia carro coche camioneta taller verificacion afinacion llantas gasolina mascota perro gato veterinario cama cuarto closet ordenar acomodar tender|sacar la basura|lavar el carro|llevar el carro|tender la cama|pasear al perro"],
];

interface Entrada {
  clase: Clase;
  /** Palabras de la expresión, ya sin acentos. */
  palabras: string[];
}
const ENTRADAS: Entrada[] = LEXICO.flatMap(([clase, lista]) => {
  const [sueltas, ...frases] = lista.split("|");
  return [...sueltas!.split(" ").filter(Boolean).map((p) => ({ clase, palabras: [p] })), ...frases.map((f) => ({ clase, palabras: f.split(" ") }))];
});

const VACIAS = new Set("a al el la los las de del mi mis un una unos unas en con por para hoy manana y o u que lo le me se te es ir hacer tengo hay muy mas este esta ese esa su sus tu tus nos".split(" "));

/** Las palabras de un título que dicen de qué trata (sin artículos, números ni horas). */
export function palabrasDe(titulo: string): string[] {
  return textoPlano(titulo)
    .replace(/[^a-z0-9ñ ]+/g, " ")
    .split(/\s+/)
    .filter((p) => p.length > 1 && !/^\d/.test(p) && !VACIAS.has(p));
}

export interface ClaseDeducida {
  clase: Clase;
  /** La palabra o expresión que lo decidió. null = no se reconoció nada y quedó en «General». */
  porque: string | null;
  /** Salió de una corrección anterior de la persona, no de la lista de fábrica. */
  aprendida: boolean;
}

/**
 * El tipo de un pendiente por su título. `aprendidas` son las palabras que la persona ya acomodó a mano: ganan siempre.
 * Sin coincidencias devuelve «otro»: nunca adivina.
 */
export function claseDe(titulo: string, aprendidas: Readonly<Record<string, Clase>> = {}): ClaseDeducida {
  const palabras = palabrasDe(titulo);
  for (const p of palabras) {
    // Solo lo que de verdad está apuntado: «constructor» o «toString» son palabras como cualquier otra, no propiedades.
    const c = Object.hasOwn(aprendidas, p) ? aprendidas[p] : undefined;
    if (esClase(c)) return { clase: c, porque: p, aprendida: true };
  }
  const texto = " " + palabras.join(" ") + " ";
  const todas = " " + textoPlano(titulo).replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim() + " ";
  // En un empate manda la primera palabra del título, que casi siempre es el verbo: «Comprar tenis» es una compra.
  const primera = palabras[0] ?? "";
  const puntos = new Map<Clase, { total: number; porque: string; orden: number; abre: boolean }>();
  ENTRADAS.forEach((e, orden) => {
    const expresion = e.palabras.join(" ");
    const esta = e.palabras.length > 1 ? todas.includes(" " + expresion + " ") : texto.includes(" " + expresion + " ") || texto.includes(" " + expresion + "s ");
    if (!esta) return;
    const previo = puntos.get(e.clase);
    const vale = e.palabras.length > 1 ? 3 : 1;
    // (Los verbos de Personas —llamar, marcar, visitar— valen para todo: «Llamar al banco» sigue siendo Dinero.)
    // Solo cuenta si esa primera palabra es un verbo: en «Clase de yoga», «clase» no decide nada.
    const abre = e.clase !== "personas" && /(?:ar|er|ir)$/.test(primera) && e.palabras[0] === primera;
    if (!previo) puntos.set(e.clase, { total: vale, porque: expresion, orden, abre });
    else puntos.set(e.clase, { total: previo.total + vale, porque: vale > 1 && previo.total < 3 ? expresion : previo.porque, orden: previo.orden, abre: previo.abre || abre });
  });
  let mejor: { clase: Clase; total: number; porque: string; orden: number; abre: boolean } | null = null;
  for (const [clase, p] of puntos)
    if (!mejor || p.total > mejor.total || (p.total === mejor.total && (p.abre !== mejor.abre ? p.abre : p.orden < mejor.orden))) mejor = { clase, ...p };
  return mejor ? { clase: mejor.clase, porque: mejor.porque, aprendida: false } : { clase: "otro", porque: null, aprendida: false };
}

/**
 * Lo aprendido: de cada pendiente que la persona acomodó a mano, la palabra de su título que la lista de fábrica no
 * conocía (o conocía con otro tipo). Si dos enseñan la misma palabra, gana el pendiente más nuevo. Se calcula de lo guardado: no hay
 * una tabla aparte que se pueda desacomodar.
 */
export function aprendidasDe(fichas: readonly { titulo: string; clase?: string | null; creada?: string | null }[]): Record<string, Clase> {
  // Del más viejo al más nuevo: si dos pendientes enseñan la misma palabra con tipos distintos, gana el más reciente.
  const enOrden = [...fichas].sort((a, b) => (a.creada ?? "") < (b.creada ?? "") ? -1 : (a.creada ?? "") > (b.creada ?? "") ? 1 : 0);
  const salida = new Map<string, Clase>();
  for (const f of enOrden) {
    const x = ensenanza(f);
    if (x) salida.set(x.palabra, x.clase);
  }
  return Object.fromEntries(salida);
}

/**
 * Lo que enseña un pendiente acomodado a mano: la primera palabra de su título que la lista de fábrica NO conoce.
 * De una palabra conocida entre varias no se aprende: si «Comprar tornillos» se pone en Casa, se aprende «tornillos»,
 * no que comprar es Casa.
 */
function ensenanza(f: { titulo: string; clase?: string | null }): { palabra: string; clase: Clase } | null {
  if (!esClase(f.clase)) return null;
  const palabras = palabrasDe(f.titulo);
  // …y si el título es una sola palabra («Gym» puesto en Salud), esa es: no hay a qué más atribuirlo.
  const palabra = palabras.find((p) => claseDe(p).clase === "otro") ?? (palabras.length === 1 && claseDe(palabras[0]!).clase !== f.clase ? palabras[0] : undefined);
  return palabra ? { palabra, clase: f.clase } : null;
}

export interface Aprendida {
  palabra: string;
  clase: Clase;
  /** Los pendientes de donde salió: si a todos se les quita el tipo puesto a mano, la palabra se olvida. */
  fichas: string[];
}

/** «Lo que Nemi sabe de ti», a la vista: cada palabra aprendida, a qué tipo lleva y de qué pendientes lo aprendió. */
export function loAprendido(fichas: readonly { id: string; titulo: string; clase?: string | null; creada?: string | null }[]): Aprendida[] {
  const vigentes = aprendidasDe(fichas);
  const porPalabra = new Map<string, string[]>();
  for (const f of fichas) {
    const x = ensenanza(f);
    if (x) porPalabra.set(x.palabra, [...(porPalabra.get(x.palabra) ?? []), f.id]);
  }
  return [...porPalabra.entries()].map(([palabra, ids]) => ({ palabra, clase: vigentes[palabra]!, fichas: ids })).sort((a, b) => a.palabra.localeCompare(b.palabra, "es"));
}

/** El tipo de un pendiente guardado: el que la persona eligió, o el deducido. */
export const claseDeFicha = (f: { titulo: string; clase?: string | null }, aprendidas: Readonly<Record<string, Clase>> = {}): Clase =>
  esClase(f.clase) ? f.clase : claseDe(f.titulo, aprendidas).clase;
