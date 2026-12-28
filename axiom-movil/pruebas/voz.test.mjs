// Voz → Hoy: identidad de la captura, propuesta, guardado idempotente y deshacer. Datos ficticios.
import { test } from "node:test";
import assert from "node:assert/strict";
import { a, base, dictar, DIA, ZONA, titulos, historial, cuenta, leer, ejecutar } from "./apoyo.mjs";
import { abrirSesion, recibir, cancelarSesion, proponer, textoRecuperable } from "../nucleo/captura.ts";
import { entender, leerOrden, esDirecta } from "../nucleo/entender.ts";
import { guardarCaptura, deshacerCaptura } from "../datos/capturar.ts";
import { canceladas, guardarAjuste } from "../datos/consultas.ts";
import { resumenDelDia, respuestaDeHoy } from "../nucleo/dia.ts";

const FRASE = "Agrega a mis pendientes de hoy llamar a mamá";

for (const hora of ["08:00", "17:00", "23:59"])
  test(`M01 dictado a las ${hora}: una tarea en el día correcto, sin alarma`, () => {
    const b = base(); // cada prueba tiene su propia base
    const { s, propuesta } = dictar(b, "ses-" + hora, FRASE, a(hora));
    assert.deepEqual(propuesta, { tipo: "guardar", titulo: "Llamar a mamá", dia: DIA, aviso: null });
    const r = guardarCaptura(b, s, propuesta, a(hora));
    assert.equal(r.repetida, false);
    const { fichas } = leer(b);
    assert.equal(fichas.length, 1);
    assert.equal(fichas[0].titulo, "Llamar a mamá");
    assert.equal(fichas[0].dia, DIA);
    assert.equal(fichas[0].aviso, null);
    assert.equal(fichas[0].canal, "sin aviso");
    assert.equal(fichas[0].origen, "voz");
    assert.equal(cuenta(b, "aviso"), 0);
  });

test("M02 dictado que empieza 23:59 y termina 00:01: pregunta la fecha sin perder el título", () => {
  const b = base();
  const { propuesta } = dictar(b, "ses", FRASE, a("23:59"), { fin: a("24:01") });
  assert.equal(propuesta.tipo, "elegir_dia");
  assert.equal(propuesta.titulo, "Llamar a mamá");
  assert.deepEqual(propuesta.opciones.map((o) => o.dia), [DIA, "2027-01-05"]);
  assert.equal(leer(b).fichas.length, 0, "no se guardó nada antes de elegir");
});

test("M03 parcial + dos finales + reintento después de guardar: una ficha y un solo efecto de alta", () => {
  const b = base();
  const { s, propuesta } = dictar(b, "ses", FRASE, a("08:00"), { parciales: ["Agrega a mis", "Agrega a mis pendientes de hoy llamar"], finales: 2 });
  assert.equal(propuesta.tipo, "guardar");
  const uno = guardarCaptura(b, s, propuesta, a("08:00"));
  const dos = guardarCaptura(b, s, propuesta, a("08:00")); // el segundo final
  const tres = guardarCaptura(b, s, propuesta, a("08:01")); // reintento técnico tras persistir
  assert.deepEqual([uno.repetida, dos.repetida, tres.repetida], [false, true, true]);
  assert.equal(cuenta(b, "ficha"), 1);
  assert.equal(historial(b, "tipo='alta'").length, 1);
  assert.equal(leer(b).fichas[0].version, 1);
});

test("M03 un parcial nunca se guarda solo", () => {
  const b = base();
  let s = abrirSesion("ses", "voz", a("08:00"), ZONA);
  s = recibir(s, { sesion: "ses", tipo: "parcial", texto: FRASE });
  s = recibir(s, { sesion: "ses", tipo: "fin" });
  const p = proponer(s, textoRecuperable(s), { ahora: a("08:00"), zona: ZONA, fichas: [], metas: [], revisarSiempre: false });
  assert.equal(p.tipo, "revisar");
  assert.equal(p.titulo, "Llamar a mamá");
  assert.equal(cuenta(b, "ficha"), 0);
});

test("M04 mismo título en otra sesión: avisa y deja crear una segunda; deshacer afecta solo la segunda", () => {
  const b = base();
  const primera = dictar(b, "ses-1", FRASE, a("08:00"));
  guardarCaptura(b, primera.s, primera.propuesta, a("08:00"));
  const segunda = dictar(b, "ses-2", FRASE, a("09:00"));
  assert.equal(segunda.propuesta.tipo, "revisar", "no se guarda sola");
  assert.equal(segunda.propuesta.coincide.id, "ses-1");
  assert.equal(cuenta(b, "ficha"), 1);
  // «Crear otra»
  guardarCaptura(b, segunda.s, segunda.propuesta, a("09:00"));
  assert.equal(cuenta(b, "ficha"), 2);
  deshacerCaptura(b, "ses-2", a("09:01"));
  assert.deepEqual(leer(b).fichas.map((f) => f.id), ["ses-1"]);
});

test("M05 «Recuérdame en 20 minutos leer» a las 23:50: vista previa para 00:10 del día siguiente", () => {
  const b = base();
  const { propuesta } = dictar(b, "ses", "Recuérdame en 20 minutos leer", a("23:50"));
  assert.deepEqual(propuesta, { tipo: "revisar", titulo: "Leer", dia: "2027-01-05", aviso: "2027-01-05T06:10:00Z", coincide: null });
  assert.equal(cuenta(b, "ficha"), 0);
});

test("M06 «Mañana a las seis correr»: botones 06:00 y 18:00, sin inventar la hora", () => {
  const { propuesta } = dictar(base(), "ses", "Mañana a las seis correr", a("08:00"));
  assert.equal(propuesta.tipo, "elegir_hora");
  assert.equal(propuesta.titulo, "Correr");
  assert.equal(propuesta.dia, "2027-01-05");
  assert.deepEqual(propuesta.opciones, [
    { hora: "06:00", aviso: "2027-01-05T12:00:00Z" },
    { hora: "18:00", aviso: "2027-01-06T00:00:00Z" },
  ]);
});

test("M06 «Hoy a las seis correr» a las 08:00 solo ofrece la hora que sigue siendo posible", () => {
  const p = leerOrden("Hoy a las seis correr", a("08:00"), ZONA);
  assert.deepEqual(p.opciones.map((o) => o.hora), ["18:00"]);
  assert.equal(leerOrden("Hoy a las siete correr", a("20:00"), ZONA).tipo, "duda");
});

test("M07 «Revisar siempre antes de guardar»: cero altas antes de confirmar", () => {
  const b = base();
  guardarAjuste(b, "revisarSiempre", true, a("08:00"));
  const { propuesta } = dictar(b, "ses", FRASE, a("08:00"));
  assert.equal(propuesta.tipo, "revisar");
  assert.equal(cuenta(b, "ficha"), 0);
  assert.equal(cuenta(b, "historial"), 0);
});

test("M08 varias instrucciones: se revisan por separado y no se guarda una tarea mezclada", () => {
  const b = base();
  const { propuesta } = dictar(b, "ses", FRASE + " y comprar café", a("08:00"));
  assert.equal(propuesta.tipo, "varias");
  assert.deepEqual(propuesta.partes.map((p) => [p.titulo, p.dia]), [["Llamar a mamá", DIA], ["Comprar café", DIA]]);
  assert.equal(propuesta.unida.titulo, "Llamar a mamá y comprar café");
  assert.equal(cuenta(b, "ficha"), 0);
  const otra = entender("Anota hoy estudiar y mañana correr", a("08:00"), ZONA);
  assert.deepEqual(otra.partes.map((p) => [p.titulo, p.dia]), [["Estudiar", DIA], ["Correr", "2027-01-05"]]);
  assert.equal(otra.unida, null);
});

test("M08 guardar las partes de una sesión: cada una con su clave, sin duplicar al reintentar", () => {
  const b = base();
  const { s, propuesta } = dictar(b, "ses", FRASE + " y comprar café", a("08:00"));
  for (let vuelta = 0; vuelta < 2; vuelta++) propuesta.partes.forEach((p, n) => guardarCaptura(b, s, p, a("08:00"), n));
  assert.deepEqual(leer(b).fichas.map((f) => f.id).sort(), ["ses", "ses.2"]);
});

test("M09 el título conserva decimales, acentos y nombres", () => {
  const t = (f) => leerOrden(f, a("08:00"), ZONA);
  assert.equal(t("Agrega a mis pendientes de hoy comprar 1.5 litros de leche.").titulo, "Comprar 1.5 litros de leche");
  assert.equal(t("Agrega tomar 2,5 litros de agua").titulo, "Tomar 2,5 litros de agua");
  assert.equal(t("Recuérdame hoy a las 7 pm llamar a José").titulo, "Llamar a José");
  assert.deepEqual(t("Anota escribir a Abril"), { tipo: "alta", titulo: "Escribir a Abril", dia: DIA, aviso: null, diaDicho: false });
  assert.deepEqual(t("Anota pagar el 5 de abril"), { tipo: "alta", titulo: "Pagar", dia: "2027-04-05", aviso: null, diaDicho: true }, "desde 0.5.0 una fecha con mes se entiende");
  assert.equal(t("Anota pagar en abril").tipo, "duda", "un mes sin día no se adivina");
  assert.equal(t("Agrega a mis pendientes de hoy llamar a la señora Núñez").titulo, "Llamar a la señora Núñez");
  assert.equal(t("Anota para mañana comprar pan, leche y huevos").titulo, "Comprar pan leche y huevos");
});

test("M09 una frase con decimales sí puede guardarse directo; con hora o segunda instrucción, no", () => {
  const directa = (f) => {
    const p = leerOrden(f, a("08:00"), ZONA);
    return p.tipo === "alta" && esDirecta(f, p, DIA);
  };
  assert.ok(directa("Agrega a mis pendientes de hoy comprar 1.5 litros de leche"));
  assert.ok(directa("Anota en mis pendientes para hoy regar las plantas"));
  assert.ok(!directa("Agrega comprar leche"), "sin «pendientes de hoy» se revisa");
  assert.ok(!directa("Agrega a mis pendientes de hoy no olvidar las llaves"));
  assert.ok(!directa("Anota para mañana comprar café"));
});

test("M10 si falla el micrófono el texto no se pierde y el teclado nunca guarda solo", () => {
  let s = abrirSesion("ses", "voz", a("08:00"), ZONA);
  s = recibir(s, { sesion: "ses", tipo: "parcial", texto: "Agrega a mis pendientes de hoy llamar" });
  s = recibir(s, { sesion: "ses", tipo: "fallo", fallo: "sin_servicio" });
  assert.equal(s.estado, "lista");
  assert.equal(s.fallo, "sin_servicio");
  assert.equal(textoRecuperable(s), "Agrega a mis pendientes de hoy llamar");
  const sinVoz = recibir(recibir(abrirSesion("x", "voz", a("08:00"), ZONA), { sesion: "x", tipo: "fallo", fallo: "sin_permiso" }), { sesion: "x", tipo: "final", texto: "tarde" });
  assert.equal(sinVoz.final, null, "después de un fallo ya no entra un final");
  const teclado = abrirSesion("t", "teclado", a("08:00"), ZONA);
  const p = proponer(teclado, FRASE, { ahora: a("08:00"), zona: ZONA, fichas: [], metas: [], revisarSiempre: false });
  assert.equal(p.tipo, "revisar");
});

test("M11 los resultados tardíos de una sesión cancelada o anterior se ignoran", () => {
  const vieja = cancelarSesion(abrirSesion("vieja", "voz", a("08:00"), ZONA));
  assert.equal(recibir(vieja, { sesion: "vieja", tipo: "final", texto: FRASE }).final, null);
  let nueva = abrirSesion("nueva", "voz", a("08:01"), ZONA);
  nueva = recibir(nueva, { sesion: "vieja", tipo: "final", texto: "Agrega a mis pendientes de hoy otra cosa" });
  assert.equal(nueva.final, null);
  assert.equal(nueva.estado, "escuchando");
  nueva = recibir(nueva, { sesion: "nueva", tipo: "final", texto: FRASE });
  nueva = recibir(nueva, { sesion: "nueva", tipo: "final", texto: "Agrega a mis pendientes de hoy algo distinto" });
  assert.equal(nueva.final, FRASE, "el primer final gana");
});

test("M12 «¿Qué tengo hoy?» responde con datos actuales y separa lo atrasado", () => {
  const b = base();
  const alta = (id, titulo, dia) => ejecutar(b, id, { tipo: "alta", titulo, dia, aviso: null, meta: null }, a("08:00", "2027-01-02"));
  alta("h1", "Llamar a mamá", DIA);
  alta("h2", "Caminar 30 minutos", DIA);
  alta("h3", "Leer 10 páginas", DIA);
  alta("a1", "Pagar la luz", "2027-01-02");
  alta("a2", "Regar las plantas", "2027-01-03");
  ejecutar(b, "c1", { tipo: "cerrar", id: "h1" }, a("08:00"));
  const { propuesta } = dictar(b, "ses", "¿Qué tengo hoy?", a("09:00"));
  assert.deepEqual(propuesta, { tipo: "consulta", cual: "hoy" });
  const r = resumenDelDia(leer(b).fichas, DIA, a("09:00"));
  assert.equal(respuestaDeHoy(r), "Quedan 2 de 3 para hoy y 2 anteriores.");
  assert.deepEqual(r.anteriores.map((f) => f.dia), ["2027-01-02", "2027-01-03"], "conservan su fecha");
  assert.deepEqual(dictar(b, "ses2", "¿Cómo voy con mis metas?", a("09:00")).propuesta, { tipo: "consulta", cual: "metas" });
});

test("M13 deshacer es una operación compensatoria con historial; la tarea se puede recuperar", () => {
  const b = base();
  const { s, propuesta } = dictar(b, "ses", FRASE, a("08:00"));
  guardarCaptura(b, s, propuesta, a("08:00"));
  assert.equal(deshacerCaptura(b, "ses", a("08:00")).repetida, false);
  assert.equal(deshacerCaptura(b, "ses", a("08:01")).repetida, true, "tocar dos veces no hace nada más");
  assert.equal(leer(b).fichas.length, 0);
  assert.deepEqual(historial(b).map((h) => h.tipo), ["alta", "deshacer"]);
  assert.equal(canceladas(b)[0].motivo, "Captura deshecha");
  ejecutar(b, "rec", { tipo: "recuperar", id: "ses" }, a("08:05"));
  assert.deepEqual(titulos(b), ["Llamar a mamá"]);
  assert.equal(historial(b).length, 3);
});

test("M13 deshacer una captura con aviso también retira su aviso", () => {
  const b = base();
  const { s, propuesta } = dictar(b, "ses", "Recuérdame hoy a las 18:00 llamar a mamá", a("08:00"));
  assert.equal(propuesta.tipo, "revisar");
  guardarCaptura(b, s, propuesta, a("08:00"));
  assert.equal(cuenta(b, "aviso", "vigente=1"), 1);
  deshacerCaptura(b, "ses", a("08:01"));
  assert.equal(cuenta(b, "aviso", "vigente=1"), 0);
});

test("M14 «Llevo 120 páginas» es un total y «Leí 10 páginas más» un incremento; nunca una tarea", () => {
  const b = base();
  ejecutar(b, "m1", { tipo: "meta", nombre: "Leer Cien años de soledad", unidad: "páginas", fin: 240, corte: "2027-03-15" }, a("08:00"));
  assert.deepEqual(dictar(b, "s1", "Llevo 120 páginas", a("08:00")).propuesta, { tipo: "medicion", modo: "total", cantidad: 120, unidad: "paginas", candidatas: ["m1"] });
  assert.deepEqual(dictar(b, "s2", "Leí 10 páginas más", a("08:00")).propuesta, { tipo: "medicion", modo: "incremento", cantidad: 10, unidad: "paginas", candidatas: ["m1"] });
  assert.equal(dictar(b, "s3", "Agrega a mis pendientes de hoy leer 10 páginas", a("08:00")).propuesta.tipo, "guardar", "una orden de alta sigue siendo una tarea");
  assert.equal(dictar(b, "s4", "Llevo 3 kilómetros", a("08:00")).propuesta.tipo, "sin_meta");
  assert.equal(cuenta(b, "lectura"), 0, "proponer no registra nada");
  ejecutar(b, "m2", { tipo: "meta", nombre: "Leer El llano en llamas", unidad: "Página", fin: 120, corte: "2027-03-15" }, a("08:00"));
  assert.deepEqual(dictar(b, "s5", "Leí 10 páginas más", a("08:00")).propuesta.candidatas.sort(), ["m1", "m2"], "dos metas con la misma unidad: hay que elegir");
  assert.deepEqual(dictar(b, "s6", "Leí 10 páginas más del llano", a("08:00")).propuesta.candidatas, ["m2"]);
});

test("M15 si la zona cambió durante el dictado y el día ya es otro, se enseñan las dos fechas", () => {
  const b = base();
  // Empieza a las 23:30 del lunes en Monterrey y termina en Madrid, donde ya es martes.
  const { propuesta } = dictar(b, "ses", FRASE, a("23:30"), { fin: a("23:31"), zonaFin: "Europe/Madrid" });
  assert.equal(propuesta.tipo, "elegir_dia");
  assert.deepEqual(propuesta.opciones.map((o) => o.dia), [DIA, "2027-01-05"]);
});

test("M16 «Recuérdame llamar» pide la hora y conserva lo entendido", () => {
  const { propuesta } = dictar(base(), "ses", "Recuérdame llamar", a("08:00"));
  assert.deepEqual(propuesta, { tipo: "falta_hora", titulo: "Llamar", dia: DIA });
});

test("M17 «Hoy llamar a mamá» a las 23:59 queda el día 4 y sin aviso", () => {
  assert.deepEqual(leerOrden("Hoy llamar a mamá", a("23:59"), ZONA), { tipo: "alta", titulo: "Llamar a mamá", dia: DIA, aviso: null, diaDicho: true });
});

test("M18 lo que no se entiende no se guarda y explica qué falta", () => {
  for (const f of ["borra todo", "el fin de semana llama a Ana", "cada martes salir", "", "hoy a las 25:00 leer"]) assert.equal(leerOrden(f, a("08:00"), ZONA).tipo, "duda", f);
});
