// Hábitos, marcas y notas: las reglas puras, las órdenes, los avisos, la actualización de datos y el respaldo. Solo datos ficticios.
import test from "node:test";
import assert from "node:assert/strict";
import { estadoDeHabito, metaDeSemana, metaSemanal, textoDeFalta, textoDeRacha, textoDeRitmo, textoDeSemana, tocaEseDia } from "../nucleo/habitos.ts";
import { recordatoriosDe, habitoDeRecordatorio, textoDeRecordatorio, esDeHabito, TOPE_DE_RECORDATORIOS } from "../nucleo/recordatorios.ts";
import { exportar, restaurar, leerContenido, cuentaDe, TABLAS } from "../datos/respaldo.ts";
import { VERSION_DEL_ESQUEMA, versionDe } from "../datos/migraciones.ts";
import { apuntesArchivados, buscarApuntes, guardarAjuste, habitosArchivados, historialDeHabito } from "../datos/consultas.ts";
import { textoDeMovimiento, VERSION_DE_AXIOM } from "../nucleo/textos.ts";
import { ZONA, DIA, a, base, telefono, conciliar, conciliarHabitos, ejecutar, leer, historial, cuenta, adaptar, preparar, ESQUEMA_DEL_PILOTO, antesDeLa7 } from "./apoyo.mjs";
import { DatabaseSync } from "node:sqlite";

// DIA es el lunes 4 de enero de 2027.
const LUNES = DIA;
const dia = (n) => `2027-01-${String(4 + n).padStart(2, "0")}`; // dia(0) = lunes 4, dia(6) = domingo 10
const GYM = { ritmo: "semanal", veces: 4 };
const LEER = { ritmo: "diario", veces: 7 };
const TRABAJO = { ritmo: "laborables", veces: 5 };
const falla = (fn, codigo) => assert.throws(fn, (e) => e.codigo === codigo, `debió fallar con «${codigo}»`);
const habito = (b, id, nombre, extra = {}, cuando = a("07:00")) => ejecutar(b, id, { tipo: "habito", nombre, ritmo: "diario", veces: 7, ...extra }, cuando);
const marcar = (b, id, h, d, cuando = a("20:00", d), extra = {}) => ejecutar(b, id, { tipo: "marcar", habito: h, dia: d, ...extra }, cuando);

test("M180 la semana se mide contra su meta: «4 o 5 veces» cumple con 4, y lo demás se cuenta como extra", () => {
  assert.equal(metaSemanal(GYM), 4);
  assert.equal(metaSemanal(LEER), 7);
  assert.equal(metaSemanal(TRABAJO), 5);
  const e3 = estadoDeHabito(GYM, new Set([dia(0), dia(1), dia(3)]), dia(3), "2026-12-01");
  assert.deepEqual([e3.hechas, e3.meta, e3.cumplida, e3.faltan, e3.quedan, e3.alcanza, e3.hechoHoy], [3, 4, false, 1, 3, true, true]);
  assert.equal(textoDeSemana(e3), "3 de 4 esta semana");
  const e5 = estadoDeHabito(GYM, new Set([dia(0), dia(1), dia(2), dia(3), dia(4)]), dia(4), "2026-12-01");
  assert.deepEqual([e5.cumplida, e5.extra], [true, 1]);
  assert.equal(textoDeSemana(e5), "Semana cumplida · 5 de 4");
  assert.equal(textoDeFalta(e5), null, "cumplida: no hay nada que reclamar");
  assert.equal(textoDeRitmo(GYM), "4 veces por semana");
  assert.equal(textoDeRitmo(LEER), "Todos los días");
  assert.equal(textoDeRitmo(TRABAJO), "De lunes a viernes");
});

test("M181 un día sin marcar no rompe nada: se dice cuánto falta sin regaños, y la racha cuenta semanas, no días", () => {
  // Jueves, lleva 1 de 4 y quedan 4 días (jueves a domingo): alcanza justo.
  const justo = estadoDeHabito(GYM, new Set([dia(0)]), dia(3), "2026-12-01");
  assert.equal(textoDeFalta(justo), "Te faltan 3; quedan 4 días.");
  // Sábado, lleva 2 de 4 y quedan 2 días: hoy toca.
  const hoyToca = estadoDeHabito(GYM, new Set([dia(0), dia(1)]), dia(5), "2026-12-01");
  assert.equal(textoDeFalta(hoyToca), "Te faltan 2 y quedan 2 días: hoy toca.");
  // Domingo, lleva 1 de 4: ya no alcanza. No hay castigo, solo el hecho.
  const yaNo = estadoDeHabito(GYM, new Set([dia(0)]), dia(6), "2026-12-01");
  assert.equal(yaNo.alcanza, false);
  assert.equal(textoDeFalta(yaNo), "Esta semana ya no alcanza. El lunes empieza otra.");
  // Racha: tres semanas pasadas cumplidas (4 cada una) y la actual a medias. Una semana mala anterior la corta ahí, no borra nada.
  const pasadas = [-21, -20, -19, -18, -14, -13, -12, -11, -7, -6, -5, -4].map(fecha);
  const e = estadoDeHabito(GYM, new Set([...pasadas, dia(0)]), dia(2), "2026-11-01");
  assert.equal(e.racha, 3, "la semana en curso todavía no cuenta ni rompe");
  assert.equal(textoDeRacha(e.racha), "3 semanas seguidas");
  const conHueco = estadoDeHabito(GYM, new Set(pasadas.slice(4)), dia(2), "2026-11-01");
  assert.equal(conHueco.racha, 2);
  assert.equal(textoDeRacha(1), null, "una sola semana no se presume");
});
function fecha(n) {
  const d = new Date(Date.UTC(2027, 0, 4 + n));
  return d.toISOString().slice(0, 10);
}

test("M182 de lunes a viernes no se espera en fin de semana, y la semana en que nace un hábito pide solo lo que aún se podía", () => {
  assert.equal(tocaEseDia(TRABAJO, dia(4)), true);
  assert.equal(tocaEseDia(TRABAJO, dia(5)), false);
  assert.equal(tocaEseDia(GYM, dia(6)), true);
  const sabado = estadoDeHabito(TRABAJO, new Set([dia(0), dia(1), dia(2), dia(3)]), dia(5), "2026-12-01");
  assert.deepEqual([sabado.tocaHoy, sabado.quedan, sabado.alcanza], [false, 0, false]);
  // Creado el viernes: de «4 por semana» esa semana solo caben 3 (vie, sáb, dom). De lunes a viernes, 1. Diario, 3.
  assert.equal(metaDeSemana(GYM, LUNES, dia(4)), 3);
  assert.equal(metaDeSemana(TRABAJO, LUNES, dia(4)), 1);
  assert.equal(metaDeSemana(LEER, LUNES, dia(4)), 3);
  assert.equal(metaDeSemana(TRABAJO, LUNES, dia(5)), 1, "nunca pide cero");
  assert.equal(metaDeSemana(GYM, "2027-01-11", dia(4)), 4, "la semana siguiente ya pide lo normal");
});

test("M183 crear un hábito, cambiarlo y archivarlo: todo queda en el historial y nada se borra", () => {
  const b = base();
  falla(() => habito(b, "x", "   "), "invalida");
  falla(() => habito(b, "x", "Gym", { ritmo: "semanal", veces: 9 }), "invalida");
  falla(() => habito(b, "x", "Gym", { hora: "25:99" }), "invalida");
  const r = habito(b, "gym", "  Ir al   gym ", { ritmo: "semanal", veces: 4 });
  assert.equal(r.habito, "gym");
  assert.deepEqual(habito(b, "gym", "  Ir al   gym ", { ritmo: "semanal", veces: 4 }).repetida, true, "la misma orden dos veces no crea dos");
  habito(b, "trabajo", "Ir al trabajo", { ritmo: "laborables", veces: 2 });
  const [gym, trabajo] = leer(b).habitos;
  assert.deepEqual([gym.nombre, gym.ritmo, gym.veces, gym.version], ["Ir al gym", "semanal", 4, 1]);
  assert.equal(trabajo.veces, 5, "de lunes a viernes siempre son 5");
  // Cambios: solo lo que cambia deja renglón; la versión protege de pisar un cambio hecho en otra pantalla.
  assert.equal(ejecutar(b, "e0", { tipo: "habito_editar", id: "gym", cambios: { nombre: "Ir al gym" } }, a("08:00")).sinCambios, true);
  ejecutar(b, "e1", { tipo: "habito_editar", id: "gym", version: 1, cambios: { hora: "07:00", ritmo: "semanal", veces: 5 } }, a("08:00"));
  falla(() => ejecutar(b, "e2", { tipo: "habito_editar", id: "gym", version: 1, cambios: { nombre: "Otro" } }, a("08:01")), "cambio");
  falla(() => ejecutar(b, "e3", { tipo: "habito_editar", id: "no-existe", cambios: { nombre: "Otro" } }, a("08:01")), "no_existe");
  const ahora = leer(b).habitos[0];
  assert.deepEqual([ahora.hora, ahora.veces, ahora.version], ["07:00", 5, 2]);
  const marco = { hoy: DIA, zona: ZONA, ahora: a("09:00") };
  assert.deepEqual(historialDeHabito(b, "gym").map((m) => textoDeMovimiento(m, marco)), ["Días por semana: «4» → «5»\nAviso: nada → «07:00»", "Se creó el hábito"]);
  // Archivar lo saca de la lista sin borrar nada; no se puede marcar archivado; recuperar lo devuelve.
  marcar(b, "m1", "gym", DIA);
  ejecutar(b, "a1", { tipo: "habito_archivar", id: "gym", archivado: true }, a("21:00"));
  assert.deepEqual(leer(b).habitos.map((h) => h.id), ["trabajo"]);
  assert.deepEqual(habitosArchivados(b).map((h) => h.id), ["gym"]);
  assert.equal(leer(b).marcas.length, 1, "las marcas de un hábito archivado siguen guardadas");
  falla(() => marcar(b, "m2", "gym", dia(1), a("20:00", dia(1))), "cambio");
  ejecutar(b, "a2", { tipo: "habito_archivar", id: "gym", archivado: false }, a("21:05"));
  assert.equal(leer(b).habitos.length, 2);
  assert.equal(cuenta(b, "historial", "habito='gym'"), 5);
});

test("M184 marcar un día: una sola marca por día, se puede quitar y volver a poner, y nunca un día que no ha llegado", () => {
  const b = base();
  habito(b, "leer", "Leer 30 minutos o 10 hojas", { detalle: "Pedro Páramo" });
  const r1 = marcar(b, "m1", "leer", DIA, a("20:00"), { nota: "10 hojas", origen: "voz" });
  assert.equal(r1.sinCambios, false);
  assert.equal(marcar(b, "m1", "leer", DIA, a("20:00"), { nota: "10 hojas", origen: "voz" }).repetida, true, "repetir la misma orden no hace nada");
  assert.equal(marcar(b, "m2", "leer", DIA, a("20:05")).sinCambios, true, "decirlo dos veces no lo cuenta dos veces");
  assert.equal(leer(b).marcas.length, 1);
  assert.deepEqual([leer(b).marcas[0].detalle, leer(b).marcas[0].nota, leer(b).marcas[0].origen], ["Pedro Páramo", "10 hojas", "voz"], "la marca se lleva el libro de ese día");
  // Un día olvidado se puede marcar después; uno que no ha llegado, no.
  marcar(b, "m3", "leer", "2027-01-02", a("20:10"));
  falla(() => marcar(b, "m4", "leer", dia(3), a("20:10")), "invalida");
  falla(() => marcar(b, "m5", "leer", "2027-02-30", a("20:10")), "invalida");
  falla(() => marcar(b, "m6", "no-existe", DIA, a("20:10")), "no_existe");
  // Cambiar de libro no cambia lo ya marcado.
  ejecutar(b, "e1", { tipo: "habito_editar", id: "leer", cambios: { detalle: "El llano en llamas" } }, a("21:00"));
  assert.equal(leer(b).marcas.find((m) => m.dia === DIA).detalle, "Pedro Páramo");
  // Quitar la marca la anula (no la borra) y deja volver a marcar ese día.
  ejecutar(b, "d1", { tipo: "desmarcar", habito: "leer", dia: DIA }, a("21:10"));
  assert.equal(ejecutar(b, "d2", { tipo: "desmarcar", habito: "leer", dia: DIA }, a("21:11")).sinCambios, true);
  assert.deepEqual(leer(b).marcas.map((m) => m.dia), ["2027-01-02"]);
  assert.equal(cuenta(b, "marca"), 2, "la marca anulada sigue en la base");
  marcar(b, "m7", "leer", DIA, a("21:20"));
  assert.equal(leer(b).marcas.find((m) => m.dia === DIA).detalle, "El llano en llamas");
  const marco = { hoy: DIA, zona: ZONA, ahora: a("22:00") };
  const textos = historialDeHabito(b, "leer").map((m) => textoDeMovimiento(m, marco));
  assert.deepEqual(textos, ["Hecho el lun 4 ene", "Se quitó la marca del lun 4 ene", "Detalle: «Pedro Páramo» → «El llano en llamas»", "Hecho el sáb 2 ene", "Hecho el lun 4 ene por voz · 10 hojas", "Se creó el hábito"]);
  // Marcar un hábito no completa ningún pendiente ni mueve ninguna meta.
  assert.equal(leer(b).fichas.length, 0);
});

test("M185 notas: se guardan con sus renglones, se editan con control de versión, se archivan sin borrarse y se buscan sin acentos", () => {
  const b = base();
  falla(() => ejecutar(b, "n0", { tipo: "apunte", texto: "   \n ", dia: DIA }, a("09:00")), "invalida");
  falla(() => ejecutar(b, "n0", { tipo: "apunte", texto: "x".repeat(2001), dia: DIA }, a("09:00")), "invalida");
  ejecutar(b, "n1", { tipo: "apunte", texto: "  El plomero cobra 500 pesos  \n\n\n\nTeléfono en el recibo ", dia: DIA, origen: "voz" }, a("09:00"));
  ejecutar(b, "n2", { tipo: "apunte", texto: "Idea: regalarle a Ana un libro de cocina", dia: DIA }, a("09:05"));
  assert.equal(ejecutar(b, "n2", { tipo: "apunte", texto: "Idea: regalarle a Ana un libro de cocina", dia: DIA }, a("09:05")).repetida, true);
  const [nueva, vieja] = leer(b).apuntes;
  assert.equal(nueva.id, "n2", "la más nueva va primero");
  assert.equal(vieja.texto, "El plomero cobra 500 pesos\n\nTeléfono en el recibo");
  assert.deepEqual(buscarApuntes(b, "TELEFONO").map((p) => p.id), ["n1"]);
  assert.deepEqual(buscarApuntes(b, "  "), []);
  ejecutar(b, "e1", { tipo: "apunte_editar", id: "n1", version: 1, texto: "El plomero cobra 600 pesos" }, a("10:00"));
  falla(() => ejecutar(b, "e2", { tipo: "apunte_editar", id: "n1", version: 1, texto: "otra" }, a("10:01")), "cambio");
  assert.equal(ejecutar(b, "e3", { tipo: "apunte_editar", id: "n1", texto: "El plomero cobra 600 pesos" }, a("10:02")).sinCambios, true);
  ejecutar(b, "x1", { tipo: "apunte_archivar", id: "n1", archivado: true }, a("11:00"));
  assert.deepEqual(leer(b).apuntes.map((p) => p.id), ["n2"]);
  assert.deepEqual(apuntesArchivados(b).map((p) => p.texto), ["El plomero cobra 600 pesos"]);
  ejecutar(b, "x2", { tipo: "apunte_archivar", id: "n1", archivado: false }, a("11:05"));
  assert.equal(leer(b).apuntes.length, 2);
  assert.equal(cuenta(b, "historial", "apunte='n1'"), 4, "alta, edición, archivar y recuperar");
  assert.equal(leer(b).fichas.length, 0, "una nota no es un pendiente");
});

test("M186 actualizar una base de la versión anterior agrega hábitos y notas sin tocar lo que ya había", () => {
  // Una base del piloto 0.1.0 con datos sube hasta la 3 de una vez…
  const db = new DatabaseSync(":memory:");
  db.exec(ESQUEMA_DEL_PILOTO);
  db.exec(`INSERT INTO ficha VALUES('f1','Llamar a mamá','${DIA}',NULL,0,0,NULL,'sin_aviso')`);
  db.exec(`INSERT INTO historial(orden,datos,instante) VALUES('f1','{"tipo":"alta","titulo":"Llamar a mamá","dia":"${DIA}","aviso":null,"meta":null}','${a("07:00")}')`);
  const b = adaptar(db);
  assert.deepEqual(preparar(b, a("08:00")), { de: 1, a: VERSION_DEL_ESQUEMA });
  assert.equal(versionDe(b), VERSION_DEL_ESQUEMA);
  assert.deepEqual(leer(b).fichas.map((f) => f.titulo), ["Llamar a mamá"]);
  assert.deepEqual([leer(b).habitos, leer(b).marcas, leer(b).apuntes], [[], [], []]);
  // Desde la 0.9.0 hay un paso más (la estructura 4: días elegidos y clase del hábito) desde la 0.10.0 otro (la 5: cuidados), desde la 0.11.0 otro (la 6: el tipo del pendiente) y desde la 0.12.0 otro (la 7: la biblioteca y el asistente).
  assert.deepEqual(historial(b, "tipo='migracion'").map((m) => m.orden), ["migracion:2", "migracion:3", "migracion:4", "migracion:5", "migracion:6", "migracion:7"]);
  // …y lo nuevo funciona sobre esa base.
  habito(b, "gym", "Ir al gym", { ritmo: "semanal", veces: 4 }, a("08:10"));
  marcar(b, "m1", "gym", DIA, a("20:00"));
  assert.equal(leer(b).marcas.length, 1);
  assert.deepEqual(preparar(b, a("21:00")), { de: VERSION_DEL_ESQUEMA, a: VERSION_DEL_ESQUEMA }, "repetir la actualización no hace nada");
  // Una base nueva y vacía no anota ninguna actualización: no había nada que actualizar.
  assert.equal(cuenta(base(), "historial", "tipo='migracion'"), 0);
});

test("M187 un respaldo hecho con la versión 0.5.0 (estructura 2) se restaura: lo viejo vuelve y lo nuevo llega vacío", () => {
  const origen = base();
  ejecutar(origen, "m1", { tipo: "meta", nombre: "Leer Pedro Páramo", unidad: "páginas", fin: 240, corte: "2027-03-15" }, a("07:00"));
  ejecutar(origen, "f1", { tipo: "alta", titulo: "Llamar a mamá", dia: DIA, aviso: a("18:00"), meta: null, origen: "voz", zona: ZONA }, a("07:00"));
  ejecutar(origen, "c1", { tipo: "cerrar", id: "f1" }, a("07:30"));
  // Se arma el respaldo como lo escribía la 0.5.0: seis tablas y un historial sin las columnas de hábito y apunte.
  const actual = exportar(origen, a("08:00"), ZONA, "0.5.0");
  const viejo = antesDeLa7(JSON.parse(JSON.stringify({ ...actual, esquema: 2 })));
  for (const t of ["habito", "marca", "apunte", "cuidado"]) delete viejo.tablas[t];
  viejo.tablas.historial = viejo.tablas.historial.map(({ habito, apunte, ...resto }) => resto);
  const leido = leerContenido(JSON.stringify(viejo));
  assert.equal(leido.esquema, VERSION_DEL_ESQUEMA);
  assert.deepEqual([leido.tablas.habito, leido.tablas.marca, leido.tablas.apunte], [[], [], []]);
  const destino = base();
  habito(destino, "previo", "Algo que ya tenía");
  restaurar(destino, leido, a("09:00"));
  assert.deepEqual(leer(destino).fichas.map((f) => `${f.titulo}:${f.hecha}`), ["Llamar a mamá:1"]);
  assert.deepEqual(leer(destino).metas.map((m) => m.nombre), ["Leer Pedro Páramo"]);
  assert.deepEqual(leer(destino).habitos, [], "restaurar reemplaza todo, también los hábitos que había");
  assert.equal(cuenta(destino, "historial", "tipo='restauracion'"), 1);
  // Un respaldo de la 2 que trae tablas de la 3, o uno de la 3 al que le falta una, no se acepta.
  assert.throws(() => leerContenido(JSON.stringify({ ...viejo, tablas: { ...viejo.tablas, habito: [] } })), /no se reconoce/);
  const cojo = JSON.parse(JSON.stringify(actual));
  delete cojo.tablas.marca;
  assert.throws(() => leerContenido(JSON.stringify(cojo)), /no se reconoce/);
  assert.throws(() => leerContenido(JSON.stringify({ ...actual, esquema: 1 })), /no se reconoce/);
  assert.throws(() => leerContenido(JSON.stringify({ ...actual, esquema: VERSION_DEL_ESQUEMA + 1 })), /más nueva/);
});

test("M188 el respaldo de ahora lleva hábitos, marcas (también las anuladas) y notas, y vuelven idénticos", () => {
  const origen = base();
  habito(origen, "gym", "Ir al gym", { ritmo: "semanal", veces: 4, hora: "07:00" });
  habito(origen, "leer", "Leer", { detalle: "Pedro Páramo" });
  marcar(origen, "m1", "gym", DIA);
  marcar(origen, "m2", "leer", DIA, a("20:00"), { nota: "10 hojas", origen: "voz" });
  ejecutar(origen, "d1", { tipo: "desmarcar", habito: "gym", dia: DIA }, a("21:00"));
  marcar(origen, "m3", "gym", DIA, a("21:30"));
  ejecutar(origen, "n1", { tipo: "apunte", texto: "El plomero cobra 500 pesos", dia: DIA, origen: "voz" }, a("09:00"));
  ejecutar(origen, "n2", { tipo: "apunte", texto: "Archivada", dia: DIA }, a("09:05"));
  ejecutar(origen, "x1", { tipo: "apunte_archivar", id: "n2", archivado: true }, a("09:10"));
  ejecutar(origen, "ar", { tipo: "habito_archivar", id: "leer", archivado: true }, a("22:00"));
  const contenido = leerContenido(JSON.stringify(exportar(origen, a("23:00"), ZONA, VERSION_DE_AXIOM)));
  // Desde la 0.10.0 hay una tabla más: los cuidados del compañero. Desde la 0.12.0, seis más: la biblioteca y el asistente.
  assert.deepEqual(TABLAS.slice(6), ["habito", "marca", "apunte", "cuidado", "papel", "trozo", "recuerdo", "olvido", "charla", "actividad"]);
  const c = cuentaDe(contenido);
  assert.deepEqual([c.habitos, c.notas], [1, 1], "se cuentan los vigentes");
  const destino = base();
  restaurar(destino, contenido, a("23:30"));
  const foto = (b, t) => JSON.stringify(b.getAllSync(`SELECT * FROM ${t} ORDER BY rowid`));
  for (const t of ["habito", "marca", "apunte"]) assert.equal(foto(destino, t), foto(origen, t), t);
  assert.equal(cuenta(destino, "marca", "anulada=1"), 1);
  // Y sigue funcionando: la marca vigente de hoy impide otra; el hábito archivado se puede recuperar.
  assert.equal(marcar(destino, "m9", "gym", DIA, a("23:40")).sinCambios, true);
  ejecutar(destino, "ar2", { tipo: "habito_archivar", id: "leer", archivado: false }, a("23:45"));
  assert.equal(leer(destino).habitos.length, 2);
  // Un respaldo con una marca que señala a un hábito que no existe no se acepta, y no cambia nada.
  const roto = JSON.parse(JSON.stringify(contenido));
  roto.tablas.marca[0].habito = "fantasma";
  const antes = foto(destino, "marca");
  assert.throws(() => restaurar(destino, roto, a("23:50")));
  assert.equal(foto(destino, "marca"), antes);
});

const H = (id, extra = {}) => ({ id, nombre: "Meditar 30 minutos", ritmo: "diario", veces: 7, detalle: null, hora: "21:30", creado: a("07:00", "2026-12-01"), version: 1, ...extra });

test("M189 los avisos de hábito son «inteligentes»: no suenan el día ya marcado, ni en fin de semana si es de lunes a viernes, ni con la semana cumplida", () => {
  const ahora = a("08:00"); // lunes 4, 08:00 de Monterrey
  const todos = recordatoriosDe([H("med")], [], ahora, ZONA);
  assert.equal(todos.length, 14);
  assert.equal(todos[0].id, `habito:med:${DIA}:2130-1`);
  assert.equal(todos[0].instante, "2027-01-05T03:30:00Z", "21:30 de Monterrey");
  assert.equal(habitoDeRecordatorio(todos[0].id), "med");
  assert.equal(habitoDeRecordatorio("habito:a:b:c:2027-01-04:2130-1"), "a:b:c", "un identificador con dos puntos también se entiende");
  assert.equal(habitoDeRecordatorio("f2~1"), null);
  assert.ok(esDeHabito(todos[0].id) && !esDeHabito("f2~1"));
  // Marcado hoy: hoy ya no suena. A las 22:00 el de hoy ya pasó.
  assert.equal(recordatoriosDe([H("med")], [{ habito: "med", dia: DIA }], ahora, ZONA)[0].dia, dia(1));
  assert.equal(recordatoriosDe([H("med")], [], a("22:00"), ZONA)[0].dia, dia(1));
  // De lunes a viernes: en 14 días hay 10 avisos y ninguno en sábado o domingo.
  const laborables = recordatoriosDe([H("tra", { ritmo: "laborables", veces: 5, hora: "08:30" })], [], ahora, ZONA);
  assert.equal(laborables.length, 10);
  assert.ok(laborables.every((r) => ![dia(5), dia(6), "2027-01-16", "2027-01-17"].includes(r.dia)));
  // 2 veces por semana y ya van 2: esta semana no insiste; la que viene, sí.
  const cumplida = recordatoriosDe([H("gym", { ritmo: "semanal", veces: 2, hora: "07:00" })], [{ habito: "gym", dia: dia(0) }, { habito: "gym", dia: dia(1) }], a("08:00", dia(2)), ZONA);
  assert.equal(cumplida[0].dia, "2027-01-11");
  // Sin hora no hay avisos; el tope reparte primero los más próximos; cambiar el hábito o el ajuste de ocultar cambia la clave.
  assert.deepEqual(recordatoriosDe([H("x", { hora: null })], [], ahora, ZONA), []);
  const muchos = recordatoriosDe([H("a"), H("b", { hora: "07:00" }), H("c", { hora: "13:00" })], [], ahora, ZONA);
  assert.equal(muchos.length, TOPE_DE_RECORDATORIOS);
  assert.deepEqual(muchos.slice(0, 3).map((r) => r.habito), ["c", "a", "b"], "13:00 y 21:30 de hoy, y 07:00 de mañana (el de hoy ya pasó)");
  assert.equal(recordatoriosDe([H("med", { version: 3 })], [], ahora, ZONA, true)[0].id, `habito:med:${DIA}:2130-3o`);
  assert.deepEqual(textoDeRecordatorio({ nombre: "Meditar 30 minutos", detalle: null }, false), { titulo: "Meditar 30 minutos", cuerpo: "Hábito de Nemi. Toca para marcarlo." });
  assert.equal(textoDeRecordatorio({ nombre: "Leer", detalle: "Pedro Páramo" }, false).cuerpo, "Pedro Páramo · Hábito de Nemi. Toca para marcarlo.");
  assert.deepEqual(textoDeRecordatorio({ nombre: "Meditar 30 minutos", detalle: null }, true), { titulo: "Nemi", cuerpo: "Tienes un hábito por hoy. Toca para verlo." });
});

test("M190 la vuelta de avisos de hábito deja el teléfono como debe y no se mete con los avisos de los pendientes", async () => {
  const b = base();
  const t = telefono();
  guardarAjuste(b, "ocultarContenido", false, a("07:00"));
  // Desde la 0.9.0 la misma vuelta encarga el repaso del día («¿Cumpliste hoy?»). Aquí se apaga para contar solo los
  // avisos del hábito, que es lo que esta prueba mide; el repaso tiene sus propias pruebas (M262 y M263).
  guardarAjuste(b, "repaso", "", a("07:00"));
  // Desde la 0.12.0 también viaja aquí el aviso de cada tres horas. Se apaga por lo mismo; sus pruebas son K40 a K45.
  guardarAjuste(b, "pulsos", false, a("07:00"));
  ejecutar(b, "f1", { tipo: "alta", titulo: "Ir al dentista", dia: DIA, aviso: a("18:00"), meta: null, origen: "voz", zona: ZONA }, a("07:00"));
  habito(b, "med", "Meditar 30 minutos", { hora: "21:30" });
  await conciliar(b, t, a("08:00"));
  const r1 = await conciliarHabitos(b, t, a("08:00"));
  assert.deepEqual([r1.pedidos.length, r1.confirmados.length, r1.error], [14, 14, null]);
  assert.equal(t.lista().filter((id) => id.startsWith("habito:")).length, 14);
  assert.equal(t.guardados.get(`habito:med:${DIA}:2130-1`).titulo, "Meditar 30 minutos");
  assert.ok(t.lista().includes("f1~1"), "el aviso del pendiente sigue ahí");
  // Repetir las dos vueltas no hace nada: ni la de pendientes retira los de hábitos ni al revés.
  const antes = { ...t.llamadas };
  await conciliar(b, t, a("08:01"));
  await conciliarHabitos(b, t, a("08:01"));
  assert.deepEqual(t.llamadas, antes);
  assert.equal(leer(b).fichas[0].canal, "programado");
  // Se marca hoy: el de hoy se retira. Se quita la marca: vuelve.
  marcar(b, "m1", "med", DIA, a("09:00"));
  await conciliarHabitos(b, t, a("09:00"));
  assert.ok(!t.lista().includes(`habito:med:${DIA}:2130-1`));
  assert.equal(t.lista().filter((id) => id.startsWith("habito:")).length, 13);
  ejecutar(b, "d1", { tipo: "desmarcar", habito: "med", dia: DIA }, a("09:05"));
  await conciliarHabitos(b, t, a("09:05"));
  assert.ok(t.lista().includes(`habito:med:${DIA}:2130-1`));
  // Cambiar la hora reemplaza todos; ocultar el contenido los vuelve a pedir sin el nombre.
  ejecutar(b, "e1", { tipo: "habito_editar", id: "med", cambios: { hora: "22:00" } }, a("09:10"));
  await conciliarHabitos(b, t, a("09:10"));
  assert.ok(t.lista().filter((id) => id.startsWith("habito:")).every((id) => id.endsWith(":2200-2")));
  guardarAjuste(b, "ocultarContenido", true, a("09:20"));
  await conciliarHabitos(b, t, a("09:20"));
  const ocultos = [...t.guardados].filter(([id]) => id.startsWith("habito:"));
  assert.equal(ocultos.length, 14);
  assert.ok(ocultos.every(([id, x]) => id.endsWith("o") && x.titulo === "Nemi" && !x.cuerpo.includes("Meditar")));
  // Sin permiso: no queda ninguno y se dice por qué. Nunca figura como confirmado lo que el teléfono no tiene.
  for (const id of t.lista()) t.guardados.delete(id);
  t.permiso = false;
  const r2 = await conciliarHabitos(b, t, a("09:30"));
  assert.deepEqual([r2.confirmados.length, r2.error], [0, "Sin permiso de notificaciones"]);
  assert.equal(t.llamadas.programar - antes.programar > 0, true);
  // Archivar retira todo.
  t.permiso = true;
  await conciliarHabitos(b, t, a("09:40"));
  ejecutar(b, "ar", { tipo: "habito_archivar", id: "med", archivado: true }, a("09:50"));
  const r3 = await conciliarHabitos(b, t, a("09:50"));
  assert.deepEqual([r3.pedidos.length, t.lista().filter((id) => id.startsWith("habito:")).length], [0, 0]);
});
