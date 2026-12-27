// Agenda: tiempo ocupado y libre a partir de un calendario de solo lectura. Datos ficticios.
import { test } from "node:test";
import assert from "node:assert/strict";
import { a, DIA, ZONA } from "./apoyo.mjs";
import { agendaDelDia, unir, textoDeMinutos, textoDeHueco } from "../nucleo/libre.ts";

const evento = (titulo, inicio, fin, extra = {}) => ({ titulo, inicio: a(inicio), fin: a(fin), todoElDia: false, libre: false, cancelado: false, ...extra });
const VENTANA = { inicio: 18 * 60, fin: 21 * 60 };

test("M90 eventos 18:00–19:00 y 18:30–19:30: 90 minutos ocupados y el hueco empieza a las 19:30 o después", () => {
  const r = agendaDelDia([evento("Junta", "18:00", "19:00"), evento("Llamada", "18:30", "19:30")], DIA, ZONA, VENTANA, 30);
  assert.equal(r.minutosOcupados, 90);
  assert.equal(r.minutosLibres, 90);
  assert.deepEqual(r.bloques, [{ inicio: 1080, fin: 1170 }]);
  assert.deepEqual(r.hueco, { inicio: 1170, fin: 1200 });
  assert.ok(r.hueco.inicio >= 19 * 60 + 30);
  assert.equal(textoDeHueco(r.hueco), "19:30 – 20:00");
  assert.equal(textoDeMinutos(r.minutosOcupados), "1 h 30 min");
});

test("M91 los eventos libres o cancelados no quitan tiempo, y se dice cuántos fueron", () => {
  const r = agendaDelDia(
    [evento("Recordatorio", "18:00", "19:00", { libre: true }), evento("Cena cancelada", "19:00", "20:00", { cancelado: true }), evento("Cumpleaños", "00:00", "24:00", { todoElDia: true, libre: true })],
    DIA,
    ZONA,
    VENTANA,
    30,
  );
  assert.equal(r.minutosOcupados, 0);
  assert.equal(r.ignorados, 3);
  assert.deepEqual(r.hueco, { inicio: 1080, fin: 1110 });
});

test("M91 un evento de todo el día marcado como ocupado ocupa toda la ventana", () => {
  const r = agendaDelDia([evento("Viaje a Saltillo", "00:00", "24:00", { todoElDia: true })], DIA, ZONA, VENTANA, 30);
  assert.equal(r.minutosLibres, 0);
  assert.equal(r.hueco, null);
});

test("M92 un evento que empezó ayer o termina mañana solo cuenta lo que cae en la ventana", () => {
  const r = agendaDelDia([{ titulo: "Viaje", inicio: a("22:00", "2027-01-03"), fin: a("18:45"), todoElDia: false, libre: false, cancelado: false }], DIA, ZONA, VENTANA, 30);
  assert.equal(r.minutosOcupados, 45);
  assert.deepEqual(r.hueco, { inicio: 1125, fin: 1155 });
});

test("M93 si no cabe el tiempo pedido, no se inventa un hueco; y nunca se propone antes de la hora actual", () => {
  const lleno = agendaDelDia([evento("Curso", "18:00", "20:45")], DIA, ZONA, VENTANA, 30);
  assert.equal(lleno.hueco, null);
  const tarde = agendaDelDia([], DIA, ZONA, VENTANA, 30, 19 * 60 + 5);
  assert.deepEqual(tarde.hueco, { inicio: 19 * 60 + 15, fin: 19 * 60 + 45 });
});

test("M94 unir tramos que se tocan o se enciman", () => {
  assert.deepEqual(unir([{ inicio: 60, fin: 90 }, { inicio: 0, fin: 30 }, { inicio: 90, fin: 120 }, { inicio: 100, fin: 110 }]), [{ inicio: 0, fin: 30 }, { inicio: 60, fin: 120 }]);
});
