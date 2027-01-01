// La auditoría de la voz de la 0.11.0. Un revisor independiente pasó unas mil frases y encontró doce defectos reales;
// aquí queda cada uno con su frase exacta para que no vuelva. La idea común: ante la duda no se inventa una hora, no se
// guarda sola una nota, no se recorta un título con significado y un día concreto no se vuelve un objetivo.
import test from "node:test";
import assert from "node:assert/strict";
import { afinar } from "../nucleo/oido.ts";
import { aprendidasDe, claseDe, esClase, nombreDeClase } from "../nucleo/clases.ts";
import { abrirSesion, recibir, proponer } from "../nucleo/captura.ts";
import { corregir } from "../nucleo/correccion.ts";
import { leerApunte, seRepite } from "../nucleo/dichos.ts";
import { planoAlineado } from "../nucleo/entender.ts";
import { ZONA, DIA, a } from "./apoyo.mjs";

const AHORA = a("14:00"); // lunes 4 de enero de 2027, 2 de la tarde
const dicha = (frase, extra = {}) => {
  let s = abrirSesion("s", "voz", AHORA, ZONA);
  s = recibir(s, { sesion: "s", tipo: "final", texto: frase });
  return proponer(s, frase, { ahora: AHORA, zona: ZONA, fichas: [], metas: [], revisarSiempre: false, habitos: [], ...extra });
};
const hora = (p) => (p.aviso ? new Intl.DateTimeFormat("es-MX", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(p.aviso)) : null);

test("M302 auditoría 1 · una palabra como «constructor» es una palabra: ninguna pantalla se rompe al deducir el tipo", () => {
  for (const t of ["Llamar al constructor", "constructor", "toString", "hasOwnProperty", "__proto__", "valueOf del prototype"]) {
    for (const aprendidas of [{}, aprendidasDe([]), aprendidasDe([{ titulo: "Kendo", clase: "ejercicio" }])]) {
      const c = claseDe(t, aprendidas);
      assert.ok(esClase(c.clase), t);
      assert.equal(typeof nombreDeClase(c.clase), "string");
    }
  }
  assert.equal(dicha("Llamar al constructor").titulo, "Llamar al constructor");
});

test("M303 auditoría 2, 3 y 8 · una nota solo se guarda sola con su señal clara, con las palabras tal como se dijeron, y lo que trae fecha es un pendiente", () => {
  // Sin signo no se guarda sola: se propone y se revisa. «Ojo seco…» y «la idea es…» ni siquiera son notas.
  assert.deepEqual(leerApunte("Idea: regalo para mamá"), { tipo: "apunte", texto: "Regalo para mamá" });
  assert.deepEqual(leerApunte("idea regalo para mamá"), { tipo: "apunte", texto: "Regalo para mamá", dudosa: true });
  assert.equal(dicha("idea regalo para mamá").directa, false);
  assert.equal(dicha("Idea: regalo para mamá").directa, true);
  for (const f of ["ojo seco comprar gotas", "la idea es ir mañana", "recuerda que el viernes a las 5 tengo dentista", "anota que mañana a las 9 am llega el plomero", "apunta que el lunes hay junta", "idea ir mañana al cine"]) assert.equal(leerApunte(f), null, f);
  assert.equal(dicha("ojo seco comprar gotas").titulo, "Ojo seco comprar gotas");
  // Con día y hora es un pendiente con su aviso, como antes de la 0.11.0.
  const plomero = dicha("anota que mañana a las 9 am llega el plomero");
  assert.deepEqual([plomero.tipo, plomero.titulo, plomero.dia, hora(plomero)], ["revisar", "Llega el plomero", "2027-01-05", "09:00"]);
  const dentista = dicha("recuerda que el viernes a las 5 tengo dentista");
  assert.deepEqual([dentista.tipo, dentista.titulo, dentista.dia], ["elegir_hora", "Dentista", "2027-01-08"]);
  // Un dato con fecha no es un dato suelto: conserva su día.
  for (const [f, dia] of [["la cita es el 15 de enero a las 10", "2027-01-15"], ["el seguro vence el 30", "2027-01-30"], ["la presentación es en 20 minutos", DIA]]) {
    assert.equal(leerApunte(f), null, f);
    assert.equal(dicha(f).dia, dia, f);
  }
  assert.equal(hora(dicha("la presentación es en 20 minutos")), "14:20");
  // Un dato sin fecha sigue proponiéndose como nota, siempre con revisión.
  assert.equal(dicha("la clave del portón es 4521").directa, false);
  // El oído no toca el texto de una nota: las horas y los números se guardan como se dijeron, con su «ñ».
  for (const [f, texto] of [["nota: el curso dura 20 horas", "El curso dura 20 horas"], ["nota versículo Juan 3:16", "Versículo Juan 3:16"], ["nota el camión pasa 7 de la mañana", "El camión pasa 7 de la mañana"], ["nota junta 7pm con Pedro", "Junta 7pm con Pedro"]])
    assert.equal(dicha(f).texto, texto, f);
});

test("M304 auditoría 4, 7 y 12 · una duración, un rango o un número de algo no se vuelven hora; el oído da lo mismo a la primera y a la segunda", () => {
  // «N horas» es una duración: no hay aviso y el título conserva el número.
  for (const f of ["ayuno de 16 horas", "pagar 20 horas extra", "curso de 20 horas", "estudiar 14 horas", "son 15 horas de vuelo", "dormir 14 horas"]) {
    const p = dicha(f);
    assert.deepEqual([p.tipo, p.aviso], ["revisar", null], f);
    assert.match(p.titulo, /\d\d horas/, f);
  }
  const ayuno = dicha("ayuno intermitente 16 horas diario");
  assert.deepEqual([ayuno.tipo, ayuno.nombre, ayuno.hora], ["habito_nuevo", "Ayuno intermitente 16 horas", null]);
  // La hora con «a las» o con minutos sigue valiendo.
  assert.equal(hora(dicha("vuelo a las 19 horas")), "19:00");
  assert.equal(hora(dicha("reunión 19:00 hrs")), "19:00");
  // Rangos: no se toma el final como aviso; se pregunta, y la frase no se toca.
  for (const f of ["trabajo de 9 a 5 pm", "entre 6 y 7 pm pasar por el pan", "junta 10:00-11:00", "junta de 10:00 a 11:00"]) {
    assert.equal(afinar(f), f, f);
    assert.equal(dicha(f).tipo, "duda", f);
  }
  // «Capítulo 7 de la noche», «una de la mañana y otra de la noche», «ps5 pm», «$10 pm»: no son horas.
  for (const f of ["ver capítulo 7 de la noche", "talla 8 de la tarde", "tomar una de la mañana y otra de la noche", "ps5 pm", "2x1 pm cine", "pagar $10 pm", "salmo 23:4"]) assert.equal(afinar(f), f, f);
  for (const f of ["ver capítulo 7 de la noche", "tomar una de la mañana y otra de la noche"]) assert.deepEqual([dicha(f).tipo, dicha(f).aviso], ["revisar", null], f);
  // Lo que sí es una hora dicha de prisa sigue entendiéndose, con su «ñ».
  assert.equal(afinar("cena 8 de la noche"), "cena a las 8 de la noche");
  assert.equal(afinar("junta 9 de la mañana"), "junta a las 9 de la mañana");
  assert.equal(afinar("desayuno dos de la tarde"), "desayuno a las 2 de la tarde");
  // Espacios duros y tabuladores del dictado: el resultado es el mismo a la primera y no cambia a la segunda.
  for (const f of ["Cena 7\u00a0p.\u00a0m.", "gym\t6:30", "dentista  mañana   10\u00a0am", "Cena 7 p. m. con Ana"]) assert.equal(afinar(afinar(f)), afinar(f), JSON.stringify(f));
  assert.equal(afinar("Cena 7\u00a0p.\u00a0m."), "Cena a las 7 pm");
  assert.equal(hora(dicha("Cena 7\u00a0p.\u00a0m.")), "19:00");
});

test("M305 auditoría 5 · un día concreto o un adjetivo no hacen un objetivo; un nombre que parece día tampoco", () => {
  for (const [f, titulo, dia] of [
    ["junta semanal mañana a las 10 am", "Junta semanal", "2027-01-05"],
    ["cita semanal con el psicólogo el jueves a las 6 pm", "Cita semanal con el psicólogo", "2027-01-07"],
    ["entregar reporte semanal el viernes", "Entregar reporte semanal", "2027-01-08"],
    ["noticias diarias leer", "Noticias diarias leer", DIA],
    ["menú semanal planear", "Menú semanal planear", DIA],
  ]) {
    assert.equal(seRepite(planoAlineado(f)), false, f);
    const p = dicha(f);
    assert.deepEqual([p.tipo, p.titulo, p.dia], ["revisar", titulo, dia], f);
  }
  // «Este sábado y domingo» son fechas: no es un ritmo (y como son dos días, se pregunta cuál).
  assert.equal(seRepite(planoAlineado("este sábado y domingo vamos a la playa")), false);
  assert.notEqual(dicha("este sábado y domingo vamos a la playa").tipo, "habito_nuevo");
  // «Domingo» es una persona: el objetivo es los martes y conserva su nombre.
  const cenar = dicha("cenar con Domingo los martes");
  assert.deepEqual([cenar.tipo, cenar.nombre, cenar.dias], ["habito_nuevo", "Cenar con Domingo", [2]]);
  // Con su cantidad, «diarias» sí es un ritmo; y con «nuevo objetivo» por delante el adjetivo basta.
  assert.deepEqual([dicha("quiero leer 20 páginas diarias").tipo, dicha("quiero leer 20 páginas diarias").nombre], ["habito_nuevo", "Leer 20 páginas"]);
  assert.equal(dicha("nuevo objetivo caminata diaria").tipo, "habito_nuevo");
  assert.deepEqual([dicha("tengo junta todos los lunes").nombre, dicha("tengo junta todos los lunes").dias], ["Junta", [1]]);
});

test("M306 auditoría 6 y 11 · no se recorta un título con significado ni se reacomoda una frase con dos cosas", () => {
  for (const [f, titulo] of [
    ["debo 500 a Luis", "Debo 500 a Luis"],
    ["necesito 500 pesos", "Necesito 500 pesos"],
    ["tengo hambre", "Tengo hambre"],
    ["toca madera", "Toca madera"],
    ["voy a Monterrey el viernes", "Voy a Monterrey"],
    ["tengo que", "Tengo que"],
    ["por la mañana junta y por la tarde dentista", "Por la mañana junta y por la tarde dentista"],
    // Lo que sí es una intención se sigue quitando.
    ["tengo que llevar el carro al taller", "Llevar el carro al taller"],
    ["necesito comprar pan", "Comprar pan"],
    ["voy a lavar el carro", "Lavar el carro"],
    ["debo pagar la renta", "Pagar la renta"],
    ["tengo junta con el cliente", "Junta con el cliente"],
    ["no olvidar el cargador", "El cargador"],
    ["en la mañana correr", "Correr en la mañana"],
  ])
    assert.equal(dicha(f).titulo, titulo, f);
  const junta = dicha("no olvides que la junta es a las 5");
  assert.deepEqual([junta.tipo, junta.titulo], ["elegir_hora", "La junta es"]);
});

test("M307 auditoría 10 · corregir el día con la voz no arrastra «mañana» ni «ya pasó» del día anterior", () => {
  const p = dicha("gym 6:30");
  assert.deepEqual([p.tipo, p.dia, p.opciones.map((o) => o.hora), p.otroDia.map((o) => [o.dia, o.hora])], ["elegir_hora", DIA, ["18:30"], [["2027-01-05", "06:30"]]]);
  const r = corregir(p, "mejor el viernes", AHORA, ZONA);
  assert.equal(r.tipo, "cambio");
  // El viernes caben las dos horas que se dijeron, en orden, y ya no hay nada «para mañana».
  assert.deepEqual([r.propuesta.dia, r.propuesta.opciones.map((o) => o.hora)], ["2027-01-08", ["06:30", "18:30"]]);
  assert.equal("otroDia" in r.propuesta, false);
  assert.equal("yaPaso" in r.propuesta, false);
  for (const o of r.propuesta.opciones) assert.ok(o.aviso.startsWith("2027-01-08T") || o.aviso.startsWith("2027-01-09T0"), o.aviso);
  // De noche: «gym 6:30» pregunta por mañana; al corregir a otro día deja de decir que «ya pasó».
  let s = abrirSesion("n", "voz", a("22:40"), ZONA);
  s = recibir(s, { sesion: "n", tipo: "final", texto: "gym 6:30" });
  const noche = proponer(s, "gym 6:30", { ahora: a("22:40"), zona: ZONA, fichas: [], metas: [], revisarSiempre: false, habitos: [] });
  assert.equal(noche.yaPaso, true);
  const r2 = corregir(noche, "mejor el jueves", a("22:40"), ZONA);
  assert.deepEqual([r2.propuesta.dia, r2.propuesta.opciones.map((o) => o.hora), "yaPaso" in r2.propuesta], ["2027-01-07", ["06:30", "18:30"], false]);
});
