// Lo que se puede decir además de un pendiente: notas, hábitos, «ya lo hice», el libro y preguntas. Y lo que NO debe confundirse.
import test from "node:test";
import assert from "node:assert/strict";
import { leerApunte, leerDicho, leerHabitoNuevo, leerHecho, leerLibro, leerPregunta } from "../nucleo/dichos.ts";
import { abrirSesion, recibir, proponer } from "../nucleo/captura.ts";
import { ZONA, DIA, a } from "./apoyo.mjs";

const HABITOS = [
  { id: "gym", nombre: "Ir al gym" },
  { id: "piano", nombre: "Practicar piano" },
  { id: "leer", nombre: "Leer 30 minutos o 10 hojas" },
  { id: "trabajo", nombre: "Ir al trabajo" },
  { id: "comer", nombre: "Comer saludable" },
  { id: "meditar", nombre: "Meditar 30 minutos" },
];
const C = { habitos: HABITOS, hoy: DIA, ahora: a("08:00"), zona: ZONA };
const AYER = "2027-01-03";

/** Una frase dictada completa, como la entrega el micrófono. */
function dictada(frase, extra = {}) {
  let s = abrirSesion("s1", "voz", a("08:00"), ZONA);
  s = recibir(s, { sesion: "s1", tipo: "final", texto: frase });
  return proponer(s, frase, { ahora: a("08:00"), zona: ZONA, fichas: [], metas: [], revisarSiempre: false, habitos: HABITOS, ...extra });
}
/** La misma frase escrita con el teclado: nunca se guarda sin revisar. */
function escrita(frase, extra = {}) {
  const s = abrirSesion("s2", "teclado", a("08:00"), ZONA);
  return proponer(s, frase, { ahora: a("08:00"), zona: ZONA, fichas: [], metas: [], revisarSiempre: false, habitos: HABITOS, ...extra });
}

test("M200 una nota se reconoce solo por la palabra «nota»; «anota pagar la renta» sigue siendo un pendiente", () => {
  assert.deepEqual(leerApunte("Nota: el plomero cobra 500 pesos"), { tipo: "apunte", texto: "El plomero cobra 500 pesos" });
  assert.equal(leerApunte("Toma nota de que Ana prefiere té").texto, "Ana prefiere té");
  assert.equal(leerApunte("Anota una nota comprar regalo").texto, "Comprar regalo");
  assert.equal(leerApunte("nota mental revisar el contrato").texto, "Revisar el contrato");
  assert.equal(leerApunte("Nota, la clave está en el recibo azul").texto, "La clave está en el recibo azul");
  assert.equal(leerApunte("NOTA: ÑANDÚ y café ☕").texto, "ÑANDÚ y café ☕", "conserva acentos, eñes y signos del original");
  for (const no of ["Anota pagar la renta el 5 de abril", "Notas del curso repasar", "Nota", "Notable mejora", "Agrega a mis pendientes de hoy llamar a mamá", "Comprar una nota de crédito"]) assert.equal(leerApunte(no), null, no);
  assert.equal(escrita("Anota pagar la renta el 5 de abril").tipo, "revisar");
});

test("M201 un hábito nuevo: el nombre queda limpio y el ritmo y la hora salen de la frase; «4 o 5 veces» cumple con 4", () => {
  const h = (f) => leerHabitoNuevo(f, C);
  assert.deepEqual(h("Nuevo hábito ir al gym 4 o 5 veces por semana"), { tipo: "habito_nuevo", nombre: "Ir al gym", ritmo: "semanal", veces: 4, hora: null, dosHoras: null, ritmoDicho: true, dias: null });
  assert.deepEqual([h("Hábito practicar piano tres veces a la semana").nombre, h("Hábito practicar piano tres veces a la semana").veces], ["Practicar piano", 3]);
  const leer = h("Nuevo hábito leer 30 minutos o 10 hojas todos los días");
  assert.deepEqual([leer.nombre, leer.ritmo, leer.veces], ["Leer 30 minutos o 10 hojas", "diario", 7], "«30 minutos o 10 hojas» es parte del nombre, no del ritmo");
  assert.deepEqual([h("Hábito ir al trabajo de lunes a viernes").nombre, h("Hábito ir al trabajo de lunes a viernes").ritmo], ["Ir al trabajo", "laborables"]);
  assert.equal(h("Crea un hábito de comer saludable entre semana").ritmo, "laborables");
  const meditar = h("Nuevo hábito meditar 30 minutos todos los días a las 9:30 de la noche");
  assert.deepEqual([meditar.nombre, meditar.hora, meditar.ritmo], ["Meditar 30 minutos", "21:30", "diario"]);
  // La hora de un hábito vale aunque hoy ya haya pasado, y si no se dice mañana o noche, no se adivina.
  assert.equal(h("Nuevo hábito ir al gym a las 7 de la mañana 4 veces por semana").hora, "07:00");
  const dudosa = h("Nuevo hábito meditar a las 9");
  assert.deepEqual([dudosa.nombre, dudosa.hora, dudosa.dosHoras], ["Meditar", null, ["09:00", "21:00"]]);
  assert.equal(h("Nuevo hábito correr 7 veces por semana").ritmo, "diario");
  assert.equal(h("Nuevo hábito correr").ritmoDicho, false, "sin ritmo dicho se propone diario y se revisa");
  assert.equal(h("Nuevo hábito correr 9 veces por semana").tipo, "duda");
  assert.equal(h("Nuevo hábito").tipo, "duda");
  // Hasta la 0.10.0 esto era un pendiente (y la gramática lo rechazaba por «repetición»). Desde la 0.11.0 lo que dice con
  // claridad que se repite se propone como objetivo aunque no se diga «nuevo objetivo»; igual pasa por su formulario.
  assert.deepEqual([h("Ir al gym 4 veces por semana").tipo, h("Ir al gym 4 veces por semana").nombre, h("Ir al gym 4 veces por semana").veces], ["habito_nuevo", "Ir al gym", 4]);
  assert.equal(h("Ir al gym"), null, "sin nada que diga que se repite, es un pendiente");
  // Un hábito nuevo nunca se guarda sin pasar por su formulario, ni dictado completo.
  assert.equal(dictada("Nuevo hábito ir al gym 4 veces por semana").tipo, "habito_nuevo");
});

test("M202 «ya lo hice»: pasado en primera persona + el nombre de un hábito; se marca hoy, o ayer si se dice", () => {
  const m = (f) => leerHecho(f, C);
  const marca = (habito, extra = {}) => ({ tipo: "marca", habito, dia: DIA, nota: null, limpia: true, ...extra });
  assert.deepEqual(m("Fui al gym"), marca("gym"));
  assert.deepEqual(m("Ya medité"), marca("meditar"));
  assert.deepEqual(m("Hoy sí fui al gym"), marca("gym"));
  assert.deepEqual(m("Ayer practiqué piano"), marca("piano", { dia: AYER }));
  assert.deepEqual(m("Leí 10 hojas"), marca("leer", { nota: "10 hojas" }));
  assert.deepEqual(m("Leí 30 minutos"), marca("leer", { nota: "30 minutos" }));
  assert.deepEqual(m("Comí saludable"), marca("comer"));
  assert.deepEqual(m("Fui al trabajo"), marca("trabajo"));
  assert.deepEqual(m("Marca piano"), marca("piano"));
  assert.deepEqual(m("Gym hecho"), marca("gym"));
  assert.deepEqual(m("Ya hice piano"), marca("piano"));
  assert.deepEqual(m("Toqué piano una hora"), marca("piano", { nota: "una hora", limpia: false }), "«toqué» no está en el nombre: se confirma");
  // Dos hábitos caben en la frase: se pregunta cuál.
  assert.deepEqual(m("Fui"), { tipo: "elegir_habito", candidatos: ["gym", "trabajo"], dia: DIA, nota: null });
});

test("M203 lo que NO es «ya lo hice»: planes, órdenes y cosas hechas que no son un hábito siguen siendo pendientes", () => {
  for (const no of ["Llamé a mamá", "Ir al gym mañana", "Medite sobre el plan", "Hice ejercicio", "Agrega a mis pendientes de hoy llamar a mamá", "Fui al gym mañana", "Practicar piano el viernes", "Comprar un piano", "Pagar el gym", "Así que ir al gym mañana", "Café con Ana", ""])
    assert.equal(leerHecho(no, C), null, no);
  assert.equal(leerHecho("Fui al gym", { ...C, habitos: [] }), null, "sin hábitos no hay nada que marcar");
  // Una frase que menciona un hábito pero dice más cosas no se marca sola: se pregunta.
  assert.equal(leerHecho("Leí el contrato y falta firmarlo", C).limpia, false);
  assert.equal(dictada("Leí el contrato y falta firmarlo").directa, false);
  assert.equal(dictada("Pagar el gym").tipo, "revisar");
  assert.equal(dictada("Ir al gym mañana").tipo, "revisar");
});

test("M204 el libro: «estoy leyendo…» va al hábito de lectura; sin uno, lo dice; con dos, no adivina", () => {
  assert.deepEqual(leerLibro("Estoy leyendo Pedro Páramo", HABITOS), { tipo: "detalle", habito: "leer", detalle: "Pedro Páramo" });
  assert.equal(leerLibro("Empecé a leer El llano en llamas", HABITOS).detalle, "El llano en llamas");
  assert.equal(leerLibro("El libro es Cien años de soledad", HABITOS).detalle, "Cien años de soledad");
  assert.equal(leerLibro("Estoy leyendo el libro Rayuela.", HABITOS).detalle, "Rayuela");
  assert.equal(leerLibro("Estoy leyendo Pedro Páramo", [{ id: "gym", nombre: "Ir al gym" }]).tipo, "duda");
  assert.equal(leerLibro("Estoy leyendo Pedro Páramo", [...HABITOS, { id: "l2", nombre: "Lectura técnica" }]).tipo, "duda");
  assert.equal(leerLibro("Leer Pedro Páramo mañana", HABITOS), null);
  assert.equal(leerLibro("Estoy leyendo", HABITOS), null);
});

test("M205 preguntas: hábitos, notas y reportes de la semana, el mes, el trimestre o el año, también «pasado»", () => {
  const r = (periodo, atras = 0) => ({ tipo: "consulta", cual: "reporte", periodo, atras });
  assert.deepEqual(leerPregunta("Reporte de la semana"), r("semana"));
  assert.deepEqual(leerPregunta("Reporte"), r("semana"));
  assert.deepEqual(leerPregunta("Resumen del mes pasado"), r("mes", 1));
  assert.deepEqual(leerPregunta("Reporte trimestral"), r("trimestre"));
  assert.deepEqual(leerPregunta("Dame el reporte del año"), r("anio"));
  assert.deepEqual(leerPregunta("¿Cómo me fue esta semana?"), r("semana"));
  assert.deepEqual(leerPregunta("Reporte de la semana anterior"), r("semana", 1));
  assert.deepEqual(leerPregunta("¿Cómo voy con mis hábitos?"), { tipo: "consulta", cual: "habitos" });
  assert.deepEqual(leerPregunta("Mis notas"), { tipo: "consulta", cual: "notas" });
  for (const no of ["¿Qué tengo hoy?", "¿Cómo voy con mis metas?", "Entregar el reporte de ventas del mes al jefe mañana a primera hora sin falta y con copia a todos los del equipo", "Enviar el reporte", "Comprar notas adhesivas"]) assert.equal(leerPregunta(no), null, no);
  // Las preguntas de antes siguen yendo a donde iban.
  assert.deepEqual(dictada("¿Qué tengo hoy?"), { tipo: "consulta", cual: "hoy" });
  assert.deepEqual(dictada("¿Cómo voy con mis metas?"), { tipo: "consulta", cual: "metas" });
  assert.deepEqual(dictada("Reporte de la semana"), r("semana"));
});

test("M206 qué se guarda sin revisar: solo lo dictado completo, claro y reversible; el teclado y «revisar siempre» siempre preguntan", () => {
  assert.deepEqual(dictada("Nota: el plomero cobra 500 pesos"), { tipo: "apunte", texto: "El plomero cobra 500 pesos", directa: true });
  assert.equal(escrita("Nota: el plomero cobra 500 pesos").directa, false);
  assert.equal(dictada("Nota: el plomero cobra 500 pesos", { revisarSiempre: true }).directa, false);
  assert.deepEqual(dictada("Ya fui al gym"), { tipo: "marca", habito: "gym", dia: DIA, nota: null, directa: true });
  assert.equal(escrita("Ya fui al gym").directa, false);
  assert.equal(dictada("Ya fui al gym", { revisarSiempre: true }).directa, false);
  assert.equal(dictada("Toqué piano una hora").directa, false, "no toda la frase es el hábito: se confirma");
  assert.equal(dictada("Estoy leyendo Pedro Páramo").directa, true);
  // Un parcial (todavía hablando) nunca se guarda.
  let s = abrirSesion("s3", "voz", a("08:00"), ZONA);
  s = recibir(s, { sesion: "s3", tipo: "parcial", texto: "Ya fui al" });
  assert.equal(proponer(s, "Ya fui al gym", { ahora: a("08:00"), zona: ZONA, fichas: [], metas: [], revisarSiempre: false, habitos: HABITOS }).directa, false);
  // Si el día cambió mientras se dictaba, tampoco: «hoy» ya no es claro.
  let t = abrirSesion("s4", "voz", a("23:59"), ZONA);
  t = recibir(t, { sesion: "s4", tipo: "final", texto: "Ya fui al gym" });
  assert.equal(proponer(t, "Ya fui al gym", { ahora: a("00:01", "2027-01-05"), zona: ZONA, fichas: [], metas: [], revisarSiempre: false, habitos: HABITOS }).directa, false);
  // «No, es un pendiente»: la misma frase se lee sin buscarle notas ni hábitos.
  assert.equal(escrita("Ya fui al gym", { soloPendiente: true }).tipo, "revisar");
  assert.equal(escrita("Nota: comprar pan", { soloPendiente: true }).tipo, "revisar");
  // Sin hábitos, «ya fui al gym» es un pendiente como cualquier otro.
  assert.equal(escrita("Ya fui al gym", { habitos: [] }).tipo, "revisar");
});

test("M207 el avance de una meta sigue teniendo prioridad: «leí 20 páginas» con una meta en páginas no toca el hábito", () => {
  const metas = [{ id: "m1", nombre: "Leer Pedro Páramo", unidad: "páginas", valor: 100, fin: 240 }];
  const p = dictada("Leí 20 páginas", { metas });
  assert.equal(p.tipo, "medicion");
  // Con otra unidad («hojas») la meta no aplica y sí es el hábito.
  assert.equal(dictada("Leí 10 hojas", { metas }).tipo, "marca");
  // Y la orden central del piloto no cambió.
  assert.deepEqual(dictada("Agrega a mis pendientes de hoy llamar a mamá"), { tipo: "guardar", titulo: "Llamar a mamá", dia: DIA, aviso: null });
  assert.equal(leerDicho("Agrega a mis pendientes de hoy llamar a mamá", C), null);
});
