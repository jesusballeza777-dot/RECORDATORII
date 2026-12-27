// El pulso del día: tarjetas que resumen lo registrado sin inventar ni prometer. Datos ficticios.
import { test } from "node:test";
import assert from "node:assert/strict";
import { a, DIA, ZONA } from "./apoyo.mjs";
import { resumenDelDia } from "../nucleo/dia.ts";
import { pulsoDelDia, MAXIMO_DE_LATIDOS } from "../nucleo/pulso.ts";
import { sumarDias } from "../dominio/fechas.ts";

const AHORA = a("08:00");
const ficha = (id, titulo, extra = {}) => ({ id, titulo, dia: DIA, aviso: null, hecha: 0, cancelada: 0, ...extra });
const meta = (id, nombre, extra = {}) => ({ id, nombre, unidad: "páginas", fin: 240, base: 0, valor: 120, corte: sumarDias(DIA, 30), ...extra });
const pulso = (fichas, metas = [], fallidos = []) => pulsoDelDia({ resumen: resumenDelDia(fichas, DIA, AHORA), metas, hoy: DIA, ahora: AHORA, zona: ZONA, fallidos: new Set(fallidos) });

test("M120 sin tareas ni metas no hay pulso: no se inventan tarjetas", () => {
  assert.deepEqual(pulso([]), []);
  assert.deepEqual(pulso([ficha("a", "Llamar a mamá")]), [], "una tarea sin hora no genera tarjeta");
});

test("M121 la siguiente tarea con hora dice su hora y cuánto falta, sin afirmar que el teléfono sonará", () => {
  const p = pulso([ficha("a", "Ir al banco", { aviso: a("18:00") }), ficha("b", "Llamar a mamá", { aviso: a("10:15") })]);
  assert.equal(p.length, 1);
  assert.deepEqual(p[0], { clave: "hora:b", clase: "hora", rotulo: "HOY 10:15", texto: "Llamar a mamá", detalle: "Faltan 2 h 15 min", destino: { tipo: "ficha", id: "b" } });
  assert.ok(!/sonar|programad/i.test(JSON.stringify(p)));
});

test("M122 una hora que ya pasó o una tarea completada no aparecen como «lo siguiente»", () => {
  assert.deepEqual(pulso([ficha("a", "Ir al banco", { aviso: a("07:00") })]), []);
  assert.deepEqual(pulso([ficha("a", "Ir al banco", { aviso: a("18:00"), hecha: 1 })]), []);
  assert.deepEqual(pulso([ficha("a", "Ir al banco", { aviso: a("18:00"), cancelada: 1 })]), []);
});

test("M123 un aviso que no quedó programado va primero y no se presenta como la siguiente hora", () => {
  const p = pulso([ficha("a", "Ir al banco", { aviso: a("18:00") }), ficha("b", "Pagar la luz", { aviso: a("19:00") })], [], ["a"]);
  assert.equal(p[0].clase, "revisar");
  assert.equal(p[0].texto, "Un aviso no quedó programado");
  assert.equal(p[0].detalle, "Ir al banco");
  assert.deepEqual(p[0].destino, { tipo: "ficha", id: "a" });
  assert.equal(p[1].clave, "hora:b");
  const dos = pulso([ficha("a", "Ir al banco", { aviso: a("18:00") }), ficha("b", "Pagar la luz", { aviso: a("19:00") })], [], ["a", "b"]);
  assert.equal(dos.length, 1);
  assert.equal(dos[0].texto, "2 avisos no quedaron programados");
  assert.equal(dos[0].detalle, "Ir al banco y 1 más");
});

test("M124 metas: la de fecha más cercana con su avance en palabras; la que ya pasó su fecha se dice aparte; la lograda no aparece", () => {
  const p = pulso([], [meta("m1", "Leer Pedro Páramo"), meta("m2", "Correr", { unidad: "km", fin: 100, valor: 80, corte: sumarDias(DIA, 5) }), meta("m3", "Ahorrar", { valor: 240 }), meta("m4", "Curso", { valor: null, corte: sumarDias(DIA, -1) })]);
  assert.deepEqual(p.map((l) => [l.clase, l.texto, l.detalle]), [
    ["fecha", "Curso", "Sin datos. Registra cuánto llevas."],
    ["meta", "Correr", "80 % · Faltan 20 km"],
  ]);
  assert.deepEqual(p[1].destino, { tipo: "meta", id: "m2" });
});

test("M125 mañana: cuenta solo lo de mañana y nunca mueve nada", () => {
  const manana = sumarDias(DIA, 1);
  const fichas = [ficha("a", "Correr", { dia: manana }), ficha("b", "Comprar pan", { dia: manana }), ficha("c", "Dentista", { dia: sumarDias(DIA, 2) }), ficha("d", "Vieja", { dia: sumarDias(DIA, -1) })];
  const copia = JSON.stringify(fichas);
  const p = pulso(fichas);
  assert.deepEqual(p, [{ clave: "manana", clase: "manana", rotulo: "MAÑANA", texto: "2 pendientes", detalle: "Correr y 1 más", destino: { tipo: "agenda" } }]);
  assert.equal(JSON.stringify(fichas), copia);
});

test("M126 nunca hay más tarjetas que el máximo y el orden es: revisar, hora, fecha, meta", () => {
  const manana = sumarDias(DIA, 1);
  const p = pulso(
    [ficha("a", "Ir al banco", { aviso: a("18:00") }), ficha("b", "Pagar la luz", { aviso: a("19:00") }), ficha("c", "Correr", { dia: manana })],
    [meta("m1", "Leer"), meta("m4", "Curso", { corte: sumarDias(DIA, -1) })],
    ["a"],
  );
  assert.equal(p.length, MAXIMO_DE_LATIDOS);
  assert.deepEqual(p.map((l) => l.clase), ["revisar", "hora", "fecha", "meta"]);
  assert.equal(new Set(p.map((l) => l.clave)).size, p.length);
});
