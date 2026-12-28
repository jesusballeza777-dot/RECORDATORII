// Reportes (semana, mes, trimestre, año) y la «inteligencia» local: patrones que salen de lo guardado, con sus números.
import test from "node:test";
import assert from "node:assert/strict";
import { armarReporte, tramoDe } from "../nucleo/reporte.ts";
import { hallazgos, horaHabitual, repetidos, MINIMOS } from "../nucleo/patrones.ts";
import { cambiosDeDia, movimientosEntre } from "../datos/consultas.ts";
import { inicioDelDia, sumarDias } from "../dominio/fechas.ts";
import { ZONA, a, base, ejecutar, leer } from "./apoyo.mjs";

const JUEVES = "2027-01-07";
const alta = (b, id, titulo, dia, cuando, aviso = null) => ejecutar(b, id, { tipo: "alta", titulo, dia, aviso, meta: null, origen: "teclado", zona: ZONA }, cuando);
const cerrar = (b, id, cuando) => ejecutar(b, "c-" + id, { tipo: "cerrar", id }, cuando);
/** El reporte de un tramo, armado igual que en la pantalla. */
function reporteDe(b, periodo, hoy, atras = 0) {
  const tramo = tramoDe(periodo, hoy, atras);
  const previo = tramoDe(periodo, hoy, atras + 1);
  const t = leer(b);
  return armarReporte({ fichas: t.fichas, movimientos: movimientosEntre(b, inicioDelDia(previo.desde, ZONA), inicioDelDia(sumarDias(tramo.hasta, 1), ZONA)), habitos: t.habitos, marcas: t.marcas, metas: t.metas, apuntes: t.apuntes }, tramo, hoy, ZONA, previo);
}

test("M210 los tramos: la semana va de lunes a domingo, y mes, trimestre y año son los del calendario", () => {
  assert.deepEqual(tramoDe("semana", JUEVES), { periodo: "semana", desde: "2027-01-04", hasta: "2027-01-10", titulo: "Semana del 4 al 10 de enero de 2027" });
  assert.equal(tramoDe("semana", JUEVES, 1).titulo, "Semana del 28 de diciembre al 3 de enero de 2027");
  assert.deepEqual([tramoDe("semana", "2027-01-10").desde, tramoDe("semana", "2027-01-11").desde], ["2027-01-04", "2027-01-11"], "el domingo cierra la semana");
  assert.deepEqual(tramoDe("mes", JUEVES), { periodo: "mes", desde: "2027-01-01", hasta: "2027-01-31", titulo: "Enero de 2027" });
  assert.deepEqual([tramoDe("mes", JUEVES, 1).desde, tramoDe("mes", JUEVES, 1).hasta, tramoDe("mes", JUEVES, 1).titulo], ["2026-12-01", "2026-12-31", "Diciembre de 2026"]);
  assert.equal(tramoDe("mes", "2028-03-15", 1).hasta, "2028-02-29", "febrero bisiesto");
  assert.deepEqual([tramoDe("trimestre", JUEVES).desde, tramoDe("trimestre", JUEVES).hasta, tramoDe("trimestre", JUEVES).titulo], ["2027-01-01", "2027-03-31", "Enero a marzo de 2027"]);
  assert.deepEqual([tramoDe("trimestre", JUEVES, 1).desde, tramoDe("trimestre", JUEVES, 1).hasta], ["2026-10-01", "2026-12-31"]);
  assert.equal(tramoDe("trimestre", "2027-08-20").titulo, "Julio a septiembre de 2027");
  assert.deepEqual([tramoDe("anio", JUEVES, 1).desde, tramoDe("anio", JUEVES, 1).hasta, tramoDe("anio", JUEVES, 1).titulo], ["2026-01-01", "2026-12-31", "Año 2026"]);
});

test("M211 el reporte de la semana cuenta lo que pasó: hechos, por hacer, anotados, cancelados, cambios de día y notas", () => {
  const b = base(a("08:00", "2026-12-20"));
  // Semana anterior (28 dic – 3 ene): 2 hechos.
  alta(b, "p1", "Pagar el agua", "2026-12-29", a("08:00", "2026-12-28"));
  cerrar(b, "p1", a("10:00", "2026-12-29"));
  alta(b, "p2", "Lavar el coche", "2026-12-30", a("08:00", "2026-12-28"));
  cerrar(b, "p2", a("11:00", "2026-12-30"));
  // Esta semana (4 – 10 ene), vista el jueves 7: 3 hechos, 1 por hacer (atrasado), 1 para el sábado (todavía no cuenta), 1 cancelado, 1 movido.
  alta(b, "f1", "Enviar el reporte", "2027-01-04", a("08:00", "2027-01-04"));
  cerrar(b, "f1", a("09:30", "2027-01-04"));
  alta(b, "f2", "Llamar a mamá", "2027-01-05", a("08:00", "2027-01-04"));
  cerrar(b, "f2", a("19:00", "2027-01-05"));
  alta(b, "f3", "Comprar despensa", "2027-01-05", a("08:10", "2027-01-04"));
  cerrar(b, "f3", a("09:45", "2027-01-06")); // se hizo un día después: cuenta el día en que se completó
  alta(b, "f4", "Ir al banco", "2027-01-05", a("08:20", "2027-01-04"));
  ejecutar(b, "mv", { tipo: "mover", id: "f4", dia: "2027-01-06", aviso: "conservar" }, a("20:00", "2027-01-05"));
  alta(b, "f5", "Cortar el pasto", "2027-01-09", a("08:30", "2027-01-04"));
  alta(b, "f6", "Renovar la credencial", "2027-01-06", a("08:40", "2027-01-04"));
  ejecutar(b, "x6", { tipo: "cancelar", id: "f6", motivo: "Ya no hace falta" }, a("12:00", "2027-01-06"));
  ejecutar(b, "n1", { tipo: "apunte", texto: "El plomero cobra 500", dia: "2027-01-06" }, a("13:00", "2027-01-06"));
  const r = reporteDe(b, "semana", JUEVES);
  assert.deepEqual([r.enCurso, r.vacio, r.hechas, r.pendientes, r.anotadas, r.canceladas, r.movidas, r.notas], [true, false, 3, 1, 6, 1, 1, 1]);
  assert.equal(r.cumplimiento, 75, "3 hechos de 4 que ya tocaban; el del sábado aún no cuenta y el cancelado tampoco");
  assert.deepEqual(r.porDia, [1, 1, 1, 0, 0, 0, 0]);
  assert.equal(r.mejorDia, null, "con empate no se nombra un mejor día");
  assert.deepEqual(r.previo, { hechas: 2, anotadas: 2 });
  assert.deepEqual(r.frases, ["Completaste 3 pendientes y queda 1 por hacer (75 %).", "Anotaste 6 pendientes nuevos y cancelaste 1.", "Cambiaste de día 1 vez.", "Guardaste 1 nota."]);
  // La misma semana vista ya cerrada (el lunes siguiente): el del sábado sí cuenta como pendiente, y se compara con la anterior.
  const cerrada = reporteDe(b, "semana", "2027-01-11", 1);
  assert.deepEqual([cerrada.enCurso, cerrada.hechas, cerrada.pendientes, cerrada.cumplimiento], [false, 3, 2, 60]);
  assert.ok(cerrada.frases.includes("1 pendiente más que la semana anterior (2)."));
  // El mes y el trimestre salen de los mismos datos.
  assert.deepEqual([reporteDe(b, "mes", JUEVES).hechas, reporteDe(b, "mes", JUEVES, 1).hechas, reporteDe(b, "trimestre", JUEVES, 1).hechas, reporteDe(b, "anio", JUEVES).hechas], [3, 2, 2, 3]);
  // Un tramo sin nada lo dice; no inventa.
  const vacio = reporteDe(base(), "mes", JUEVES, 3);
  assert.deepEqual([vacio.vacio, vacio.frases], [true, ["No hay nada guardado de ese tramo."]]);
});

test("M212 hábitos y metas en el reporte: semanas cumplidas (solo las que ya se pueden juzgar) y cuánto subió cada meta", () => {
  const b = base(a("08:00", "2026-12-01"));
  ejecutar(b, "gym", { tipo: "habito", nombre: "Ir al gym", ritmo: "semanal", veces: 2 }, a("08:00", "2026-12-01"));
  ejecutar(b, "leer", { tipo: "habito", nombre: "Leer", ritmo: "diario", veces: 7 }, a("08:00", "2026-12-01"));
  const marca = (h, dia) => ejecutar(b, `m-${h}-${dia}`, { tipo: "marcar", habito: h, dia }, a("20:00", dia));
  // Diciembre: lunes 7, 14, 21 y 28. Gym cumple (2) en tres de las cuatro semanas; leer no cumple ninguna (7).
  for (const d of ["2026-12-07", "2026-12-09", "2026-12-14", "2026-12-15", "2026-12-22", "2026-12-28", "2026-12-30"]) marca("gym", d);
  for (const d of ["2026-12-07", "2026-12-08"]) marca("leer", d);
  // Enero, semana del 4: gym ya cumplió (lunes y martes); leer lleva 3.
  for (const d of ["2027-01-04", "2027-01-05"]) marca("gym", d);
  for (const d of ["2027-01-04", "2027-01-05", "2027-01-06"]) marca("leer", d);
  const dic = reporteDe(b, "mes", JUEVES, 1);
  assert.deepEqual(dic.habitos.map((h) => [h.nombre, h.dias, h.semanas, h.cumplidas]), [["Ir al gym", 7, 4, 3], ["Leer", 2, 4, 0]]);
  assert.ok(dic.frases.includes("Hábitos: 3 de 8 semanas cumplidas, sumando todos."));
  const semana = reporteDe(b, "semana", JUEVES);
  // La semana en curso: la del gym ya se puede contar (cumplida); la de leer sigue abierta y no se juzga.
  assert.deepEqual(semana.habitos.map((h) => [h.nombre, h.dias, h.semanas, h.cumplidas]), [["Ir al gym", 2, 1, 1], ["Leer", 3, 0, 0]]);
  assert.ok(semana.frases.includes("Hábitos: 1 de 1 con la semana cumplida."));
  // Metas: el primer registro no se presenta como avance; lo que sube después, sí.
  ejecutar(b, "meta", { tipo: "meta", nombre: "Leer Pedro Páramo", unidad: "páginas", fin: 240, corte: "2027-03-15" }, a("08:00", "2026-12-10"));
  ejecutar(b, "l1", { tipo: "medir", meta: "meta", modo: "total", cantidad: 100 }, a("09:00", "2026-12-10"));
  ejecutar(b, "l2", { tipo: "medir", meta: "meta", modo: "incremento", cantidad: 20 }, a("09:00", "2027-01-05"));
  ejecutar(b, "l3", { tipo: "medir", meta: "meta", modo: "incremento", cantidad: 15 }, a("09:00", "2027-01-06"));
  assert.ok(reporteDe(b, "mes", JUEVES, 1).frases.includes("Leer Pedro Páramo: primer registro, 100 de 240 páginas."));
  assert.ok(reporteDe(b, "semana", JUEVES).frases.includes("Leer Pedro Páramo: +35 páginas (vas en 135 de 240)."));
});

test("M213 «AXIOM nota» lo que se repite: propone el siguiente solo si el ritmo es claro, ya toca y no está anotado", () => {
  const f = (titulo, dia) => ({ id: titulo + dia, titulo, dia, hecha: 1, cerrada: null, aviso: null });
  const despensa = [f("Comprar despensa", "2026-12-20"), f("comprar  despensa", "2026-12-27"), f("Comprar despensa", "2027-01-03")];
  const [h] = repetidos(despensa, JUEVES);
  assert.equal(h.titulo, "«Comprar despensa» suele volver cada semana");
  assert.equal(h.detalle, "Lo has anotado 3 veces; la última, el dom 3 ene. El siguiente tocaría el dom 10 ene.");
  assert.deepEqual(h.proponer, { titulo: "Comprar despensa", dia: "2027-01-10" });
  // Si ya pasó la fecha, se propone para hoy; si pasó hace mucho, el patrón ya no está vivo.
  assert.equal(repetidos(despensa, "2027-01-12")[0].proponer.dia, "2027-01-12");
  assert.deepEqual(repetidos(despensa, "2027-02-10"), []);
  // No propone nada si: hay menos de 3, ya hay uno anotado de hoy en adelante, falta mucho, o el ritmo es irregular.
  assert.equal(MINIMOS.repeticiones, 3);
  assert.deepEqual(repetidos(despensa.slice(1), JUEVES), []);
  assert.deepEqual(repetidos([...despensa, f("Comprar despensa", "2027-01-09")], JUEVES), []);
  assert.deepEqual(repetidos(despensa, "2027-01-04"), [], "faltan 6 días: todavía no");
  assert.deepEqual(repetidos([f("Ir al cine", "2026-11-01"), f("Ir al cine", "2026-11-05"), f("Ir al cine", "2027-01-02")], JUEVES), []);
  // Mensual: «Pagar la luz» cada ~30 días.
  const luz = [f("Pagar la luz", "2026-10-08"), f("Pagar la luz", "2026-11-09"), f("Pagar la luz", "2026-12-08")];
  assert.equal(repetidos(luz, JUEVES)[0].titulo, "«Pagar la luz» suele volver cada 31 días");
});

test("M214 la hora de costumbre se ofrece solo cuando de verdad es costumbre, y nunca se pone sola", () => {
  const f = (titulo, hora) => ({ id: titulo + hora, titulo, dia: "2027-01-04", hecha: 0, cerrada: null, aviso: hora ? a(hora) : null });
  const fichas = [f("Tomar la pastilla", "08:00"), f("tomar la pastilla", "08:00"), f("Tomar la pastilla", "21:00"), f("Tomar la pastilla", null), f("Ir al banco", "10:00")];
  assert.deepEqual(horaHabitual("Tomar la  pastilla", fichas, ZONA), { hora: "08:00", veces: 2 });
  assert.equal(horaHabitual("Ir al banco", fichas, ZONA), null, "una sola vez no es costumbre");
  assert.equal(horaHabitual("Algo nuevo", fichas, ZONA), null);
  assert.equal(horaHabitual("", fichas, ZONA), null);
  assert.equal(horaHabitual("Tomar la pastilla", [...fichas, f("Tomar la pastilla", "13:00"), f("Tomar la pastilla", "14:00")], ZONA), null, "2 de 5 ya no es mayoría");
});

test("M215 «AXIOM nota» con datos reales de la base: aplazados, hábito que hoy toca, rachas y cuándo se completa más", () => {
  const b = base(a("08:00", "2026-11-01"));
  // Un pendiente que se ha cambiado de día tres veces.
  alta(b, "f1", "Ordenar el clóset", "2027-01-04", a("08:00", "2027-01-03"));
  for (const [i, d] of ["2027-01-05", "2027-01-06", "2027-01-07"].entries()) ejecutar(b, "mv" + i, { tipo: "mover", id: "f1", dia: d, aviso: "conservar" }, a("21:00", sumarDias(d, -1)));
  assert.deepEqual(cambiosDeDia(b), { f1: 3 });
  // Gym 2 por semana: cumplido tres semanas seguidas; esta semana lleva 0 y es sábado: quedan 2 días, hoy toca.
  ejecutar(b, "gym", { tipo: "habito", nombre: "Ir al gym", ritmo: "semanal", veces: 2 }, a("08:00", "2026-11-01"));
  for (const d of ["2026-12-14", "2026-12-15", "2026-12-21", "2026-12-23", "2026-12-28", "2026-12-29"]) ejecutar(b, "m" + d, { tipo: "marcar", habito: "gym", dia: d }, a("20:00", d));
  // Piano 1 por semana, cumplido 4 semanas seguidas y también esta.
  ejecutar(b, "piano", { tipo: "habito", nombre: "Practicar piano", ritmo: "semanal", veces: 1 }, a("08:00", "2026-11-01"));
  for (const d of ["2026-12-14", "2026-12-21", "2026-12-28", "2027-01-04"]) ejecutar(b, "p" + d, { tipo: "marcar", habito: "piano", dia: d }, a("20:00", d));
  // 14 pendientes completados en las últimas semanas: 8 en lunes, todos entre 9 y 11.
  const dias = ["2026-12-14", "2026-12-14", "2026-12-21", "2026-12-21", "2026-12-28", "2026-12-28", "2027-01-04", "2027-01-04", "2026-12-15", "2026-12-16", "2026-12-22", "2026-12-24", "2026-12-29", "2026-12-30"];
  dias.forEach((d, i) => {
    alta(b, "h" + i, "Tarea " + i, d, a("08:00", d));
    cerrar(b, "h" + i, a(i % 2 ? "09:30" : "10:15", d));
  });
  const t = leer(b);
  const notado = hallazgos({ fichas: t.fichas, movidas: cambiosDeDia(b), habitos: t.habitos, marcas: t.marcas }, "2027-01-09", ZONA);
  assert.deepEqual(notado.map((x) => x.tipo), ["habito_hoy", "habito_firme", "aplazado", "mejor_dia", "mejor_hora"]);
  assert.deepEqual([notado[0].titulo, notado[0].detalle], ["Ir al gym: hoy toca para cumplir la semana", "Llevas 0 de 2 y quedan 2 días."]);
  assert.deepEqual([notado[1].titulo, notado[1].detalle], ["Practicar piano: 4 semanas seguidas", "Esta semana ya está cumplida."]);
  assert.equal(notado[2].titulo, "«Ordenar el clóset» lleva 3 cambios de día");
  assert.deepEqual([notado[3].titulo, notado[3].detalle], ["Los lunes es cuando más completas", "8 de 14 en las últimas ocho semanas."]);
  assert.deepEqual([notado[4].titulo, notado[4].detalle], ["Sueles completar entre las 9:00 y las 12:00", "14 de 14 en las últimas ocho semanas."]);
  // Con pocos datos no saca conclusiones: una base casi vacía no «nota» nada.
  const poca = base();
  alta(poca, "x", "Llamar a mamá", "2027-01-04", a("08:00"));
  cerrar(poca, "x", a("09:00"));
  const tp = leer(poca);
  assert.deepEqual(hallazgos({ fichas: tp.fichas, movidas: {}, habitos: [], marcas: [] }, "2027-01-04", ZONA), []);
  // Y notar no cambia nada: la base queda igual que antes de preguntar.
  const antes = JSON.stringify(b.getAllSync("SELECT * FROM historial ORDER BY id"));
  hallazgos({ fichas: t.fichas, movidas: cambiosDeDia(b), habitos: t.habitos, marcas: t.marcas }, "2027-01-09", ZONA);
  assert.equal(JSON.stringify(b.getAllSync("SELECT * FROM historial ORDER BY id")), antes);
});
