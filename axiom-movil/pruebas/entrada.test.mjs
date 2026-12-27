// Lo que se escribe a mano en los formularios y los textos que arman las pantallas.
import test from "node:test";
import assert from "node:assert/strict";
import { leerHora, leerDia, instanteDeAviso, leerEntero } from "../nucleo/entrada.ts";
import { detalleDeFicha, textoDeMovimiento, estadoDeFicha, textoDeDiaCorto } from "../nucleo/textos.ts";
import { a, base, ejecutar, historial } from "./apoyo.mjs";
import { historialDeFicha } from "../datos/consultas.ts";

const ZONA = "America/Monterrey";
const HOY = "2027-01-04";
const marco = { hoy: HOY, zona: ZONA, ahora: a("08:00") };

test("M95 la hora escrita a mano se entiende en sus formas comunes y lo demás se rechaza", () => {
  assert.deepEqual(["7", "730", "0730", "18.30", "18:30", "6 pm", "6:15 p.m.", "12 am", "12 pm", "0:05"].map(leerHora), ["07:00", "07:30", "07:30", "18:30", "18:30", "18:00", "18:15", "00:00", "12:00", "00:05"]);
  assert.deepEqual(["", "24:00", "18:60", "13 pm", "0 am", "seis", "7:5", "18:30:00"].map(leerHora), [null, null, null, null, null, null, null, null]);
});

test("M96 el día escrito a mano debe ser una fecha real", () => {
  assert.equal(leerDia("2027-01-05"), "2027-01-05");
  assert.equal(leerDia("5/1/2027"), "2027-01-05");
  assert.deepEqual(["2027-02-30", "31/04/2027", "mañana", "2027-1-5", ""].map(leerDia), [null, null, null, null, null]);
});

test("M97 un aviso escrito a mano nunca queda en el pasado ni con una hora inválida", () => {
  assert.deepEqual(instanteDeAviso(HOY, "18:30", ZONA, a("08:00")), { ok: true, aviso: "2027-01-05T00:30:00Z" });
  assert.equal(instanteDeAviso(HOY, "07:00", ZONA, a("08:00")).ok, false, "las 07:00 ya pasaron");
  assert.equal(instanteDeAviso(HOY, "08:00", ZONA, a("08:00")).ok, false, "la hora exacta de ahora tampoco");
  assert.equal(instanteDeAviso(HOY, "25", ZONA, a("08:00")).ok, false);
  assert.equal(instanteDeAviso("2027-01-05", "07:00", ZONA, a("08:00")).ok, true, "mañana a las 07:00 sí");
});

test("M98 una cantidad escrita a mano es un entero no negativo", () => {
  assert.deepEqual(["120", " 1,200 ", "0"].map(leerEntero), [120, 1200, 0]);
  assert.deepEqual(["", "-5", "1.5", "diez", "12345678901"].map(leerEntero), [null, null, null, null, null]);
});

test("M99 el renglón de una tarea dice día, aviso y meta; el historial se lee en palabras", () => {
  const b = base();
  ejecutar(b, "m", { tipo: "meta", nombre: "Leer Pedro Páramo", unidad: "páginas", fin: 240, corte: "2027-03-15" }, a("07:00"));
  ejecutar(b, "f", { tipo: "alta", titulo: "Leer 10 páginas", dia: HOY, aviso: null, meta: "m", origen: "voz", zona: ZONA }, a("08:00"));
  assert.equal(detalleDeFicha({ dia: HOY, aviso: null, hecha: 0, paso: null }, null, marco, "Leer Pedro Páramo"), "Hoy · Sin alarma · Leer Pedro Páramo");
  assert.equal(detalleDeFicha({ dia: "2027-01-02", aviso: null, hecha: 0, paso: null }, null, marco), "Sáb 2 ene · Sin alarma");
  assert.equal(textoDeDiaCorto("2027-01-05", HOY), "Mañana");
  ejecutar(b, "e", { tipo: "editar", id: "f", visto: { titulo: "Leer 10 páginas" }, cambios: { titulo: "Leer 12 páginas" } }, a("08:10"));
  ejecutar(b, "c", { tipo: "cancelar", id: "f", motivo: "Ya lo leí ayer" }, a("08:20"));
  const textos = historialDeFicha(b, "f").map((h) => textoDeMovimiento(h, marco, { m: "Leer Pedro Páramo" }));
  assert.equal(textos.length, 3);
  assert.ok(textos.some((t) => t.includes("Se creó por voz")), textos.join(" | "));
  assert.ok(textos.some((t) => t.includes("«Leer 10 páginas» → «Leer 12 páginas»")), textos.join(" | "));
  assert.ok(textos.some((t) => t.includes("Ya lo leí ayer")), textos.join(" | "));
  assert.equal(estadoDeFicha({ hecha: 0, cancelada: 1 }), "Cancelada");
  assert.equal(historial(b).length, 4);
});
