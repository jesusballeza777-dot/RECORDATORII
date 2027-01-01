// Lo que la 0.11.0 tomó de las mejores apps de pendientes y de los asistentes: preguntas sobre lo guardado, lo de hoy
// por partes del día, posponer con buenas opciones y una «memoria» a la vista que se puede olvidar. Todo dentro del
// teléfono y sin romper las reglas: nada se mueve solo, nunca se inventa una hora y nada se pierde. Solo datos ficticios.
import test from "node:test";
import assert from "node:assert/strict";
import { diaDeSemanaDe, sumarDias } from "../dominio/fechas.ts";
import { leerPreguntaDeAgenda, responder } from "../nucleo/preguntas.ts";
import { abrirSesion, recibir, proponer } from "../nucleo/captura.ts";
import { MINIMO_PARA_PARTES, NOMBRE_DE_PARTE, opcionesDePosponer, parteDe, porPartes } from "../nucleo/dia.ts";
import { aprendidasDe, claseDeFicha, loAprendido } from "../nucleo/clases.ts";
import { hallazgos, MINIMOS } from "../nucleo/patrones.ts";
import { sugerenciasDeVoz, FRASES_DE_EJEMPLO } from "../nucleo/sugerencias.ts";
import { ZONA, DIA, a, base, cuenta, ejecutar, historial, leer } from "./apoyo.mjs";

// Lunes 4 de enero de 2027, 2 de la tarde en Monterrey.
const AHORA = a("14:00");
const FICHAS = [
  { id: "a", titulo: "Dentista", dia: sumarDias(DIA, 1), hecha: 0, aviso: "2027-01-05T16:00:00Z" },
  { id: "b", titulo: "Junta con Pedro", dia: DIA, hecha: 0, aviso: "2027-01-04T23:00:00Z" },
  { id: "c", titulo: "Pagar la luz", dia: sumarDias(DIA, 4), hecha: 0, aviso: null },
  { id: "d", titulo: "Comprar leche", dia: DIA, hecha: 0, aviso: null },
  { id: "e", titulo: "Llamar a mamá", dia: sumarDias(DIA, -2), hecha: 0, aviso: null },
  { id: "f", titulo: "Pagar el gas", dia: sumarDias(DIA, -1), hecha: 1, aviso: null },
];
const pregunta = (f) => leerPreguntaDeAgenda(f, AHORA, ZONA);
const dicha = (frase, extra = {}) => {
  let s = abrirSesion("s", "voz", AHORA, ZONA);
  s = recibir(s, { sesion: "s", tipo: "final", texto: frase });
  return proponer(s, frase, { ahora: AHORA, zona: ZONA, fichas: FICHAS, metas: [], revisarSiempre: false, habitos: [], ...extra });
};

test("M295 preguntas como a un asistente: se reconocen con y sin signos, y lo que es un pendiente no se confunde con pregunta", () => {
  assert.equal(DIA, "2027-01-04");
  for (const [frase, esperado] of [
    ["¿Qué tengo mañana?", { cual: "dia", dia: "2027-01-05" }],
    ["que tengo mañana", { cual: "dia", dia: "2027-01-05" }],
    ["qué hay pasado mañana", { cual: "dia", dia: "2027-01-06" }],
    ["qué tengo el viernes", { cual: "dia", dia: "2027-01-08" }],
    ["que tengo el 8 de enero", { cual: "dia", dia: "2027-01-08" }],
    ["mis pendientes de mañana", { cual: "dia", dia: "2027-01-05" }],
    ["qué me toca el domingo", { cual: "dia", dia: "2027-01-10" }],
    ["qué tengo esta semana", { cual: "semana" }],
    ["mis pendientes de la semana", { cual: "semana" }],
    ["¿Qué sigue?", { cual: "sigue" }],
    ["qué hago ahora", { cual: "sigue" }],
    ["cuántos pendientes tengo", { cual: "cuantos" }],
    ["cuantas cosas me faltan hoy", { cual: "cuantos" }],
    ["¿Cuándo es el dentista?", { cual: "cuando", buscado: "dentista" }],
    ["a qué hora es la junta", { cual: "cuando", buscado: "junta" }],
    ["cuando tengo que pagar la luz", { cual: "cuando", buscado: "pagar luz" }],
    ["qué día toca llamar a mamá", { cual: "cuando", buscado: "llamar mama" }],
  ])
    assert.deepEqual(pregunta(frase), esperado, frase);
  // No son preguntas de estas: son pendientes, o van por el camino de siempre («¿qué tengo hoy?» lleva a Hoy).
  for (const frase of ["cuando llegue a casa llamar a mamá", "qué tengo que llevar el viernes", "que tengo hoy", "dentista mañana", "preguntar cuándo es la junta", "qué tengo el viernes a las 5", "cuando", "que tengo", "comprar lo que sigue de la lista", ""])
    assert.equal(pregunta(frase), null, frase);
});

test("M296 respuestas: salen solo de lo guardado, dicen día y hora tal cual, y cuando no hay con qué contestar lo dicen", () => {
  const r = (frase) => responder(pregunta(frase), FICHAS, AHORA, ZONA);
  assert.deepEqual(r("qué tengo mañana"), { texto: "Para mañana martes 5 de enero tienes 1 pendiente. El primero con hora: Dentista, a las 10:00.", fichas: ["a"], sinDatos: false });
  assert.deepEqual(r("qué tengo el viernes"), { texto: "Para el viernes 8 de enero tienes 1 pendiente.", fichas: ["c"], sinDatos: false });
  assert.deepEqual(r("qué hay pasado mañana"), { texto: "No tienes pendientes para el miércoles 6 de enero.", fichas: [], sinDatos: false });
  // La semana: de hoy al domingo, y lo atrasado se cuenta aparte (no se suma lo uno con lo otro).
  assert.deepEqual(r("qué tengo esta semana"), { texto: "De aquí al domingo tienes 4 pendientes. Además quedó 1 de días anteriores.", fichas: ["b", "d", "a", "c"], sinDatos: false });
  assert.deepEqual(r("qué sigue"), { texto: "Sigue Junta con Pedro, a las 17:00 (en 3 horas).", fichas: ["b"], sinDatos: false });
  assert.deepEqual(r("cuántos pendientes tengo"), { texto: "Tienes 5 pendientes por hacer: 2 para hoy, 1 de días anteriores, 2 para los próximos días.", fichas: ["b", "d"], sinDatos: false });
  assert.deepEqual(r("cuándo es el dentista"), { texto: "Dentista es mañana martes 5 de enero a las 10:00.", fichas: ["a"], sinDatos: false });
  assert.deepEqual(r("a qué hora es la junta"), { texto: "Junta con Pedro es hoy a las 17:00.", fichas: ["b"], sinDatos: false });
  // Sin aviso no se inventa una hora: se dice «sin hora».
  assert.deepEqual(r("cuando tengo que pagar la luz"), { texto: "Pagar la luz es el viernes 8 de enero, sin hora.", fichas: ["c"], sinDatos: false });
  assert.deepEqual(r("qué día toca llamar a mamá"), { texto: "Llamar a mamá quedó pendiente desde el sábado 2 de enero.", fichas: ["e"], sinDatos: false });
  // Lo que ya se hizo se dice como hecho; lo que no existe, como no encontrado (y ahí se ofrece guardarlo).
  assert.deepEqual(r("cuándo es lo del gas"), { texto: "No tienes pendiente nada con «gas». Lo último, Pagar el gas, ya está hecho (el domingo 3 de enero).", fichas: [], sinDatos: false });
  assert.deepEqual(r("cuándo es el vuelo"), { texto: "No encontré ningún pendiente con «vuelo».", fichas: [], sinDatos: true });
  // Sin nada guardado.
  for (const f of ["qué sigue", "cuántos pendientes tengo", "qué tengo esta semana", "qué tengo mañana"]) assert.deepEqual(responder(pregunta(f), [], AHORA, ZONA).fichas, [], f);
  assert.equal(responder(pregunta("qué sigue"), [], AHORA, ZONA).texto, "No te queda nada pendiente.");
  // Ya de noche, sin nada más para hoy: dice qué es lo siguiente y de qué día.
  const noche = a("23:30");
  assert.equal(responder({ cual: "sigue" }, FICHAS.filter((f) => f.id === "a"), noche, ZONA).texto, "Hoy ya no te queda nada. Lo siguiente es Dentista, mañana martes 5 de enero a las 10:00.");
  // La lista nunca pasa de ocho, aunque haya muchos.
  const muchos = Array.from({ length: 30 }, (_, i) => ({ id: "m" + i, titulo: "Cosa " + i, dia: sumarDias(DIA, 1), hecha: 0, aviso: null }));
  const larga = responder({ cual: "dia", dia: sumarDias(DIA, 1) }, muchos, AHORA, ZONA);
  assert.equal(larga.fichas.length, 8);
  assert.match(larga.texto, /tienes 30 pendientes/);
});

test("M297 una pregunta dictada se contesta y no guarda nada; sin datos se avisa para poder guardarla como nota, y «¿qué tengo hoy?» sigue llevando a Hoy", () => {
  const p = dicha("¿Qué tengo mañana?");
  assert.equal(p.tipo, "respuesta");
  assert.deepEqual(p.fichas, ["a"]);
  assert.equal(dicha("cuándo es el vuelo").sinDatos, true);
  // Cuando la persona ya dijo «es un pendiente», no se le contesta como pregunta: la frase sigue el camino de siempre.
  assert.notEqual(dicha("cuándo es el vuelo", { soloPendiente: true, revisarSiempre: true }).tipo, "respuesta");
  assert.equal(dicha("que tengo hoy").tipo, "consulta");
  assert.equal(dicha("que tengo hoy").cual, "hoy");
  // Un pendiente de verdad no se vuelve pregunta.
  assert.notEqual(dicha("cuando llegue a casa llamar a mamá").tipo, "respuesta");
  // Y las frases de ejemplo que se enseñan bajo el micrófono de verdad se entienden.
  for (const f of ["¿Qué tengo mañana?", "¿Qué sigue?"]) {
    assert.ok(FRASES_DE_EJEMPLO.includes(f), f);
    assert.equal(dicha(f).tipo, "respuesta", f);
  }
  assert.equal(sugerenciasDeVoz({ pendientes: 0, conAviso: 0, notas: 0, objetivos: 0, marcas: 0, metas: 0 }, 0).length, 3);
});

test("M298 lo de hoy por partes del día: mañana, tarde, noche y «sin hora»; con pocos pendientes la lista se queda corrida", () => {
  assert.deepEqual(["00:00", "11:59", "12:00", "18:59", "19:00", "23:59", null].map(parteDe), ["manana", "manana", "tarde", "tarde", "noche", "noche", "sin_hora"]);
  const f = (id, hora) => ({ id, hora });
  const hora = (x) => x.hora;
  // Menos del mínimo, o todo en la misma parte: una sola lista sin letreros.
  assert.equal(MINIMO_PARA_PARTES, 4);
  assert.deepEqual(porPartes([], hora), []);
  assert.deepEqual(porPartes([f("a", "08:00"), f("b", "20:00"), f("c", null)], hora), [{ parte: null, fichas: [f("a", "08:00"), f("b", "20:00"), f("c", null)] }]);
  assert.deepEqual(porPartes([f("a", null), f("b", null), f("c", null), f("d", null)], hora).map((g) => g.parte), [null]);
  // Con cuatro o más y al menos dos partes: en orden, sin partes vacías, y sin perder ni repetir ninguno.
  const lista = [f("a", "20:30"), f("b", null), f("c", "07:00"), f("d", "13:00"), f("e", "09:15"), f("g", null)];
  const partes = porPartes(lista, hora);
  assert.deepEqual(partes.map((g) => [g.parte, g.fichas.map((x) => x.id)]), [["manana", ["c", "e"]], ["tarde", ["d"]], ["noche", ["a"]], ["sin_hora", ["b", "g"]]]);
  assert.equal(partes.flatMap((g) => g.fichas).length, lista.length);
  assert.deepEqual(porPartes([f("a", "08:00"), f("b", "09:00"), f("c", null), f("d", null)], hora).map((g) => g.parte), ["manana", "sin_hora"]);
  for (const nombre of Object.values(NOMBRE_DE_PARTE)) assert.ok(nombre.length >= 8);
});

test("M299 posponer con buenas opciones: mañana, el sábado y el lunes, solo cuando son un día distinto y cercano; nunca hoy ni el pasado", () => {
  // Del lunes 4 al domingo 10 de enero de 2027.
  const esperado = { 1: ["manana", "sabado", "lunes"], 2: ["manana", "sabado", "lunes"], 3: ["manana", "sabado", "lunes"], 4: ["manana", "sabado", "lunes"], 5: ["manana", "lunes"], 6: ["manana", "lunes"], 7: ["manana"] };
  for (let n = 0; n < 7; n++) {
    const hoy = sumarDias(DIA, n);
    const ds = diaDeSemanaDe(hoy);
    const o = opcionesDePosponer(hoy, ds, sumarDias);
    assert.deepEqual(o.map((x) => x.clave), esperado[ds], hoy);
    assert.equal(new Set(o.map((x) => x.dia)).size, o.length, "ningún día repetido");
    for (const x of o) {
      assert.ok(x.dia > hoy && x.dia <= sumarDias(hoy, 7), `${hoy} → ${x.clave} ${x.dia}`);
      if (x.clave === "manana") assert.equal(x.dia, sumarDias(hoy, 1));
      if (x.clave === "sabado") assert.equal(diaDeSemanaDe(x.dia), 6);
      if (x.clave === "lunes") assert.equal(diaDeSemanaDe(x.dia), 1);
      assert.match(x.dicho, /^(a mañana|al sábado|al lunes)$/);
    }
  }
  // Mover con esas opciones es la misma orden de siempre: conserva historial, se puede deshacer y no duplica.
  const b = base();
  ejecutar(b, "p1", { tipo: "alta", titulo: "Lavar el carro", dia: DIA, aviso: null, meta: null, origen: "teclado", zona: ZONA }, a("09:00"));
  const sabado = opcionesDePosponer(DIA, 1, sumarDias).find((x) => x.clave === "sabado").dia;
  assert.equal(sabado, "2027-01-09");
  ejecutar(b, "p2", { tipo: "mover", id: "p1", version: 1, dia: sabado, aviso: "conservar" }, a("21:00"));
  assert.equal(leer(b).fichas[0].dia, sabado);
  ejecutar(b, "p3", { tipo: "mover", id: "p1", dia: DIA, aviso: "conservar" }, a("21:01"));
  assert.equal(leer(b).fichas[0].dia, DIA, "Deshacer lo regresa a su día");
  assert.equal(cuenta(b, "ficha"), 1);
  assert.equal(historial(b, "ficha='p1'").length >= 3, true, "el ir y venir queda en el historial");
});

test("M300 «lo que Nemi sabe de ti»: cada palabra aprendida dice de dónde salió, y olvidarla es una orden con historial que se puede deshacer", () => {
  const b = base();
  const alta = (id, titulo, clase) => ejecutar(b, id, { tipo: "alta", titulo, dia: DIA, aviso: null, meta: null, origen: "voz", zona: ZONA, ...(clase ? { clase } : {}) }, a("08:00"));
  alta("f1", "Ensayo con la banda", "personas");
  alta("f2", "Ir con la banda", "personas");
  alta("f3", "Kendo", "ejercicio");
  alta("f4", "Comprar leche");
  const sabe = () => loAprendido(leer(b).fichas);
  assert.deepEqual(sabe().map((x) => ({ ...x, fichas: [...x.fichas].sort() })), [
    // «Ensayo» ya lo conocía la lista (como Estudio): de una palabra conocida no se aprende. Se aprende la nueva: «banda».
    { palabra: "banda", clase: "personas", fichas: ["f1", "f2"] },
    { palabra: "kendo", clase: "ejercicio", fichas: ["f3"] },
  ]);
  // «Pilates» ya lo conocía de fábrica como ejercicio: de eso no hay nada que aprender ni que olvidar.
  assert.deepEqual(loAprendido([{ id: "x", titulo: "Pilates", clase: "ejercicio" }]), []);
  assert.deepEqual(aprendidasDe(leer(b).fichas), { banda: "personas", kendo: "ejercicio" }, "es lo mismo que se usa para deducir");
  assert.equal(claseDeFicha({ titulo: "Foto de la banda" }, aprendidasDe(leer(b).fichas)), "personas");
  // Olvidar «banda»: se quita el tipo puesto a mano a los dos pendientes de donde salió.
  const antes = historial(b).length;
  for (const id of ["f1", "f2"]) ejecutar(b, "olvida-" + id, { tipo: "editar", id, visto: { clase: "personas" }, cambios: { clase: null } }, a("09:00"));
  assert.deepEqual(sabe().map((x) => x.palabra), ["kendo"]);
  assert.equal(claseDeFicha({ titulo: "Foto de la banda" }, aprendidasDe(leer(b).fichas)), "otro", "ya no lo recuerda");
  assert.equal(historial(b).length, antes + 2, "olvidar queda en el historial; no se borra nada");
  assert.equal(cuenta(b, "ficha"), 4, "los pendientes siguen ahí");
  // Deshacer: vuelve a saberlo.
  for (const id of ["f1", "f2"]) ejecutar(b, "recuerda-" + id, { tipo: "editar", id, visto: { clase: null }, cambios: { clase: "personas" } }, a("09:01"));
  assert.deepEqual(sabe().map((x) => x.palabra), ["banda", "kendo"]);
  assert.deepEqual(loAprendido([]), []);
});

test("M301 día cargado: solo se avisa con datos suficientes, dice en qué se basa y no propone mover nada solo", () => {
  // 20 días con 2 completadas cada uno: el ritmo es 2 al día.
  const hechas = [];
  for (let d = 1; d <= 20; d++) for (let k = 0; k < 2; k++) hechas.push({ id: `h${d}-${k}`, titulo: `Cosa ${d}-${k}`, dia: sumarDias(DIA, -d), hecha: 1, cerrada: `${sumarDias(DIA, -d)}T18:0${k}:00Z`, aviso: null });
  const pendientes = (n) => Array.from({ length: n }, (_, i) => ({ id: "p" + i, titulo: "Pendiente " + i, dia: DIA, hecha: 0, cerrada: null, aviso: null }));
  const carga = (fichas) => hallazgos({ fichas, movidas: {}, habitos: [], marcas: [] }, DIA, ZONA).find((x) => x.tipo === "carga");
  assert.equal(carga([...hechas, ...pendientes(4)]), undefined, "cuatro no es un día cargado");
  const x = carga([...hechas, ...pendientes(7)]);
  assert.equal(x.titulo, "Hoy tienes 7 pendientes; sueles completar 2 al día");
  assert.match(x.detalle, /Nada se mueve solo/);
  // Con pocos días de historia no se saca ninguna conclusión.
  assert.ok(MINIMOS.diasConDatos >= 14);
  assert.equal(carga([...hechas.slice(0, 12), ...pendientes(9)]), undefined);
});
