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
  ["salud", "doctor doctora dr dra medico medica dentista cita consulta pastilla pastillas medicina medicamento vitaminas analisis estudios laboratorio vacuna terapia psicologo psicologa nutriologo nutriologa oculista optometrista dermatologo ginecologo pediatra hospital clinica receta farmacia presion glucosa chequeo radiografia ultrasonido dieta|cita medica|tomar agua|sacar cita|checar la presion"],
  ["dinero", "pagar pago pagos renta luz agua gas telefono internet predial tenencia banco transferir transferencia transferencia deposito depositar cobrar cobro factura facturar sat impuestos declaracion tarjeta credito deuda prestamo ahorro ahorrar colegiatura mensualidad seguro quincena nomina cajero retirar presupuesto|pagar la|estado de cuenta"],
  ["compras", "comprar compra compras super supermercado mercado mandado despensa tienda oxxo costco walmart soriana heb amazon pedido pedir encargar encargo regalo tortillas leche pan huevo huevos fruta verdura carne pollo ferreteria papeleria zapateria|ir al super|hacer el super|lista del super"],
  ["trabajo", "junta reunion cliente clienta proveedor proveedores cotizacion reporte informe presentacion correo correos email oficina jefe jefa entrega entregar proyecto propuesta contrato pedido orden inventario almacen auditoria capacitacion entrevista minuta licitacion|llamada con|enviar correo|orden de compra|mandar cotizacion"],
  ["estudio", "estudiar tarea tareas examen examenes clase clases curso cursos leer lectura libro capitulo ingles idioma piano guitarra practicar repasar ensayo tesis universidad escuela maestria diplomado taller apuntes investigar|hacer la tarea|clase de ingles|clase de piano|clase de guitarra"],
  ["personas", "amigos amigas amigo amiga salida salir fiesta cumple cumpleanos cena comida desayuno cafe cine boda bautizo reunion familia mama papa abuela abuelo abuelos hermano hermana hijo hija hijos ninos esposa esposo novia novio primo prima tio tia suegra suegro visitar visita felicitar llamar marcar carnita asada convivio posada|salida con|cena con|comida con|cafe con|ir por|recoger a|llamar a|marcar a|pasar por"],
  ["casa", "limpiar lavar barrer trapear aspirar planchar ropa trastes cocina cocinar basura jardin regar plantas plomero electricista cerrajero fuga reparar arreglar componer pintar mudanza tintoreria lavanderia carro coche camioneta taller verificacion afinacion llantas gasolina mascota perro gato veterinario cama cuarto closet ordenar acomodar tender|sacar la basura|lavar el carro|llevar el carro|tender la cama|pasear al perro"],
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
    const c = aprendidas[p];
    if (c) return { clase: c, porque: p, aprendida: true };
  }
  const texto = " " + palabras.join(" ") + " ";
  const todas = " " + textoPlano(titulo).replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim() + " ";
  const puntos = new Map<Clase, { total: number; porque: string; orden: number }>();
  ENTRADAS.forEach((e, orden) => {
    const expresion = e.palabras.join(" ");
    const esta = e.palabras.length > 1 ? todas.includes(" " + expresion + " ") : texto.includes(" " + expresion + " ") || texto.includes(" " + expresion + "s ");
    if (!esta) return;
    const previo = puntos.get(e.clase);
    const vale = e.palabras.length > 1 ? 3 : 1;
    if (!previo) puntos.set(e.clase, { total: vale, porque: expresion, orden });
    else puntos.set(e.clase, { total: previo.total + vale, porque: vale > 1 && previo.total < 3 ? expresion : previo.porque, orden: previo.orden });
  });
  let mejor: { clase: Clase; total: number; porque: string; orden: number } | null = null;
  for (const [clase, p] of puntos) if (!mejor || p.total > mejor.total || (p.total === mejor.total && p.orden < mejor.orden)) mejor = { clase, ...p };
  return mejor ? { clase: mejor.clase, porque: mejor.porque, aprendida: false } : { clase: "otro", porque: null, aprendida: false };
}

/**
 * Lo aprendido: de cada pendiente que la persona acomodó a mano, la palabra de su título que la lista de fábrica no
 * conocía (o conocía con otro tipo). La corrección más reciente de una palabra gana. Se calcula de lo guardado: no hay
 * una tabla aparte que se pueda desacomodar.
 */
export function aprendidasDe(fichas: readonly { titulo: string; clase?: string | null }[]): Record<string, Clase> {
  const salida: Record<string, Clase> = {};
  for (const f of fichas) {
    if (!esClase(f.clase)) continue;
    const palabras = palabrasDe(f.titulo);
    // Solo se aprende de una palabra que por sí sola no llevaba ya a ese tipo; la primera del título es la que manda.
    const nueva = palabras.find((p) => claseDe(p).clase !== f.clase);
    if (nueva) salida[nueva] = f.clase;
  }
  return salida;
}

/** El tipo de un pendiente guardado: el que la persona eligió, o el deducido. */
export const claseDeFicha = (f: { titulo: string; clase?: string | null }, aprendidas: Readonly<Record<string, Clase>> = {}): Clase =>
  esClase(f.clase) ? f.clase : claseDe(f.titulo, aprendidas).clase;
