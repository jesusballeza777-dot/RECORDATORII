// Lo nuevo de la 0.14.0: pocos avisos (uno o dos al día), el plan «si-entonces» de un hábito, la pantalla de «Haz que
// tus avisos lleguen», los widgets y la respuesta de Claude que llega poco a poco. Solo datos ficticios.
import test from "node:test";
import assert from "node:assert/strict";
import { pulsosDe, textoDeTarde, esDePulso, HORA_DE_MANANA, HORA_DE_TARDE, RITMO_DE_FABRICA } from "../nucleo/pulsos.ts";
import { ANCLAS, LARGO_DE_PLAN, faltaEnPlan, frasesDePlan, leerPlanDicho, limpiarPlan, senalDePlan } from "../nucleo/plan.ts";
import { textoDeRecordatorio } from "../nucleo/recordatorios.ts";
import { guardarAjuste, leerAjustes, planesDeHabitos } from "../datos/consultas.ts";
import { exportar, restaurar } from "../datos/respaldo.ts";
import { proponer, abrirSesion } from "../nucleo/captura.ts";
import { ZONA, DIA, a, base, ejecutar, leer, historial, telefono, conciliarHabitos } from "./apoyo.mjs";

const dia = (n) => new Date(Date.UTC(2027, 0, 4 + n)).toISOString().slice(0, 10);
const falla = (fn, codigo) => assert.throws(fn, (e) => e.codigo === codigo, `debió fallar con «${codigo}»`);
const entrada = (extra = {}) => ({ ahora: a("07:00"), zona: ZONA, activos: true, ritmo: "pocos", ocultar: false, nombre: "Pipo", fichas: [], habitos: [], marcas: [], diasConRepaso: new Set(), horaDeRepaso: "22:00", ...extra });
const horasDe = (lista, d = DIA) => lista.filter((x) => x.dia === d).map((x) => x.id.split(":")[3].slice(0, 4));

// --- Pocos avisos -----------------------------------------------------------------------------------------------------

test("G01 de fábrica el compañero avisa una vez al día: a las 8:30; sin nada pendiente, en la tarde no suena", () => {
  assert.equal(RITMO_DE_FABRICA, "pocos");
  assert.deepEqual([HORA_DE_MANANA, HORA_DE_TARDE], ["08:30", "17:30"]);
  const p = pulsosDe(entrada());
  assert.equal(p.length, 3, "tres días, uno por día");
  assert.deepEqual(horasDe(p), ["0830"]);
  assert.ok(p.every((x) => esDePulso(x.id) && x.titulo && x.cuerpo));
  assert.equal(p[0].titulo, "Buenos días, de parte de Pipo");
  assert.equal(textoDeTarde(entrada(), DIA), null);
  assert.equal(pulsosDe(entrada({ activos: false })).length, 0, "apagados en Ajustes, no suena ninguno");
  assert.deepEqual(horasDe(pulsosDe(entrada({ ahora: a("09:00") }))), [], "el de la mañana ya pasó y en la tarde no hay nada que decir");
  // El otro ritmo sigue ahí para quien lo elija: seis al día, como en la 0.13.0.
  assert.deepEqual(horasDe(pulsosDe(entrada({ ritmo: "tres_horas" }))), ["0830", "1130", "1430", "1730", "2030", "2200"]);
});

test("G02 el de la tarde suena solo si ese día queda algo, y dice qué: un pendiente, lo que sigue o un hábito", () => {
  const sinHora = entrada({ fichas: [{ titulo: "Comprar tóner", dia: DIA, aviso: null }] });
  assert.deepEqual(horasDe(pulsosDe(sinHora)), ["0830", "1730"]);
  assert.deepEqual(textoDeTarde(sinHora, DIA), { titulo: "Te queda 1 pendiente por hoy", cuerpo: "Por ejemplo: Comprar tóner." });
  assert.deepEqual(horasDe(pulsosDe(sinHora), dia(1)), ["0830"], "mañana no tiene nada: solo el de la mañana");
  const conHora = entrada({ fichas: [{ titulo: "Cena con Ana", dia: DIA, aviso: a("20:00") }] });
  assert.deepEqual(textoDeTarde(conHora, DIA), { titulo: "Sigue: Cena con Ana", cuerpo: "A las 20:00. Pipo te avisa a su hora." });
  // Lo que tenía hora antes de las 5:30 ya sonó con su propio aviso: la tarde no lo repite.
  assert.equal(textoDeTarde(entrada({ fichas: [{ titulo: "Dentista", dia: DIA, aviso: a("10:00") }] }), DIA), null);
  const habito = { id: "h", nombre: "Leer", ritmo: "diario", veces: 7 };
  assert.deepEqual(textoDeTarde(entrada({ habitos: [habito] }), DIA), { titulo: "¿Ya hiciste «Leer»?", cuerpo: "Si ya, toca para marcarlo. Si no, todavía hay tiempo." });
  assert.equal(textoDeTarde(entrada({ habitos: [habito], marcas: [{ habito: "h", dia: DIA }] }), DIA), null, "ya marcado: nada que recordar");
  const los2 = entrada({ fichas: [{ titulo: "Comprar tóner", dia: DIA, aviso: null }, { titulo: "Llamar a Luis", dia: DIA, aviso: null }, { titulo: "Cena", dia: DIA, aviso: a("20:00") }] });
  assert.deepEqual(textoDeTarde(los2, DIA), { titulo: "Te quedan 2 pendientes por hoy", cuerpo: "Por ejemplo: Comprar tóner. Y a las 20:00, Cena." });
});

test("G03 con «ocultar contenido» el aviso de la tarde no nombra nada; y el ajuste se guarda, se lee y no acepta basura", async () => {
  const fichas = [{ titulo: "Comprar tóner", dia: DIA, aviso: null }, { titulo: "Cena con Ana", dia: DIA, aviso: a("20:00") }];
  const oculto = textoDeTarde(entrada({ fichas, ocultar: true }), DIA);
  assert.deepEqual(oculto, { titulo: "Pipo", cuerpo: "Te queda 1 pendiente por hoy. Toca para verlo." });
  assert.doesNotMatch(JSON.stringify(textoDeTarde(entrada({ fichas: [fichas[1]], ocultar: true }), DIA)), /Cena|Ana/);
  assert.doesNotMatch(JSON.stringify(textoDeTarde(entrada({ habitos: [{ id: "h", nombre: "Leer", ritmo: "diario", veces: 7 }], ocultar: true }), DIA)), /Leer/);
  const b = base();
  assert.equal(leerAjustes(b).ritmoDeAvisos, "pocos");
  guardarAjuste(b, "ritmoDeAvisos", "tres_horas", a("07:00"));
  assert.equal(leerAjustes(b).ritmoDeAvisos, "tres_horas");
  b.runSync("UPDATE ajuste SET valor='cada_minuto' WHERE clave='ritmo_de_avisos'");
  assert.equal(leerAjustes(b).ritmoDeAvisos, "pocos", "un valor desconocido vuelve al de fábrica");
  // En el teléfono: de seis al día se pasa a uno, y los que sobran se retiran.
  const t = telefono();
  guardarAjuste(b, "ritmoDeAvisos", "tres_horas", a("07:00"));
  await conciliarHabitos(b, t, a("07:00"));
  assert.equal(t.lista().filter(esDePulso).length, 18);
  guardarAjuste(b, "ritmoDeAvisos", "pocos", a("07:01"));
  const r = await conciliarHabitos(b, t, a("07:01"));
  assert.equal(r.error, null);
  assert.equal(t.lista().filter(esDePulso).length, 3, "quedan tres: uno por día");
  ejecutar(b, "f1", { tipo: "alta", titulo: "Comprar tóner", dia: DIA, aviso: null, meta: null, origen: "teclado", zona: ZONA }, a("07:02"));
  await conciliarHabitos(b, t, a("07:03"));
  assert.equal(t.lista().filter(esDePulso).length, 4, "con un pendiente de hoy, se suma el de la tarde");
  ejecutar(b, "c1", { tipo: "cerrar", id: "f1" }, a("07:04"));
  await conciliarHabitos(b, t, a("07:05"));
  assert.equal(t.lista().filter(esDePulso).length, 3, "hecho el pendiente, el de la tarde se retira solo");
});

// --- El plan «si-entonces» ---------------------------------------------------------------------------------------------

test("G04 el plan se deja parejo y se lee como una frase completa", () => {
  const p = limpiarPlan({ cuando: "  después de   desayunar. ", donde: "La sala", obstaculo: "Si llego cansado", salida: "entonces leo solo dos páginas." });
  assert.deepEqual(p, { cuando: "Después de desayunar", donde: "en la sala", obstaculo: "llego cansado", salida: "leo solo dos páginas" });
  assert.deepEqual(frasesDePlan("Leer", p), ["Después de desayunar, leer, en la sala.", "Si llego cansado, entonces leo solo dos páginas."]);
  assert.deepEqual(frasesDePlan("Ir al gym", limpiarPlan({ cuando: "Al llegar del trabajo" })), ["Al llegar del trabajo, ir al gym."]);
  assert.equal(limpiarPlan({ donde: "al parque" }).donde, "al parque", "un lugar que ya trae su «al» no se toca");
  assert.equal(limpiarPlan({ cuando: " ", donde: "" }), null);
  assert.equal(limpiarPlan(null), null);
  assert.equal(senalDePlan(p), "Después de desayunar");
  assert.equal(senalDePlan(null), null);
  assert.ok(ANCLAS.length >= 5 && ANCLAS.every((x) => faltaEnPlan(limpiarPlan({ cuando: x })) === null));
  assert.match(faltaEnPlan(limpiarPlan({ donde: "sala" })), /después de qué/i);
  assert.match(faltaEnPlan(limpiarPlan({ cuando: "Al despertar", obstaculo: "llueve" })), /qué harás/);
  assert.match(faltaEnPlan(limpiarPlan({ cuando: "Al despertar", salida: "camino adentro" })), /estorbar/);
  assert.match(faltaEnPlan(limpiarPlan({ cuando: "x".repeat(LARGO_DE_PLAN + 1) })), /hasta 80 letras/);
});

test("G05 la orden «habito_plan» guarda el plan en el historial, lo cambia, lo quita y no duplica si se repite", () => {
  const b = base();
  ejecutar(b, "h1", { tipo: "habito", nombre: "Leer", ritmo: "diario", veces: 7 }, a("08:00"));
  assert.deepEqual(leer(b).planes, {});
  const r = ejecutar(b, "p1", { tipo: "habito_plan", id: "h1", plan: { cuando: "después de desayunar", donde: "la sala" } }, a("08:01"));
  assert.equal(r.sinCambios, false);
  assert.deepEqual(leer(b).planes, { h1: { cuando: "Después de desayunar", donde: "en la sala", obstaculo: "", salida: "" } });
  // Repetir la misma orden no duplica; la misma clave con otro contenido se rechaza.
  assert.equal(ejecutar(b, "p1", { tipo: "habito_plan", id: "h1", plan: { cuando: "después de desayunar", donde: "la sala" } }, a("08:02")).repetida, true);
  falla(() => ejecutar(b, "p1", { tipo: "habito_plan", id: "h1", plan: { cuando: "Al despertar" } }, a("08:02")), "repetida");
  assert.equal(historial(b).filter((x) => x.tipo === "habito_plan").length, 1);
  // El mismo plan con otra clave no cambia nada ni deja renglón.
  assert.equal(ejecutar(b, "p2", { tipo: "habito_plan", id: "h1", plan: { cuando: "Después de desayunar", donde: "en la sala" } }, a("08:03")).sinCambios, true);
  ejecutar(b, "p3", { tipo: "habito_plan", id: "h1", plan: { cuando: "Antes de dormir", obstaculo: "llego cansado", salida: "leo solo dos páginas" } }, a("08:04"));
  assert.deepEqual(planesDeHabitos(b).h1, { cuando: "Antes de dormir", donde: "", obstaculo: "llego cansado", salida: "leo solo dos páginas" });
  ejecutar(b, "p4", { tipo: "habito_plan", id: "h1", plan: null }, a("08:05"));
  assert.deepEqual(leer(b).planes, {});
  const h = historial(b).filter((x) => x.tipo === "habito_plan");
  assert.equal(h.length, 3, "cada cambio queda en el historial; nada se borra");
  assert.ok(h.every((x) => x.habito === "h1"));
  // Lo que no se acepta.
  falla(() => ejecutar(b, "p5", { tipo: "habito_plan", id: "h1", plan: { cuando: "" } }, a("08:06")), "invalida");
  falla(() => ejecutar(b, "p6", { tipo: "habito_plan", id: "h1", plan: { cuando: "Al despertar", obstaculo: "llueve" } }, a("08:06")), "invalida");
  falla(() => ejecutar(b, "p7", { tipo: "habito_plan", id: "no-existe", plan: { cuando: "Al despertar" } }, a("08:06")), "no_existe");
  ejecutar(b, "ar", { tipo: "habito_archivar", id: "h1", archivado: true }, a("08:07"));
  falla(() => ejecutar(b, "p8", { tipo: "habito_plan", id: "h1", plan: { cuando: "Al despertar" } }, a("08:08")), "cambio");
  // El plan no marca el hábito ni crea pendientes.
  assert.deepEqual([leer(b).marcas.length, leer(b).fichas.length], [0, 0]);
});

test("G06 el plan viaja en el respaldo y el aviso del hábito lo recuerda; con «ocultar contenido» no dice nada", async () => {
  const b = base();
  ejecutar(b, "h1", { tipo: "habito", nombre: "Leer", ritmo: "diario", veces: 7, detalle: "El principito", hora: "21:00" }, a("08:00"));
  guardarAjuste(b, "ocultarContenido", false, a("08:00"));
  const t = telefono();
  await conciliarHabitos(b, t, a("08:00"));
  const antes = t.lista().find((id) => id.startsWith("habito:h1:"));
  assert.equal(t.guardados.get(antes).cuerpo, "El principito · Hábito de Nemi. Toca para marcarlo.");
  ejecutar(b, "p1", { tipo: "habito_plan", id: "h1", plan: { cuando: "Después de cenar", donde: "en la sala" } }, a("08:01"));
  await conciliarHabitos(b, t, a("08:02"));
  const despues = t.lista().find((id) => id.startsWith("habito:h1:"));
  assert.notEqual(despues, antes, "el aviso viejo se retiró y se encargó uno con el plan");
  assert.deepEqual([t.guardados.get(despues).titulo, t.guardados.get(despues).cuerpo], ["Leer", "El principito · Después de cenar, en la sala. Toca para marcarlo."]);
  assert.deepEqual(textoDeRecordatorio({ nombre: "Leer", detalle: null, plan: { cuando: "Después de cenar", donde: "" } }, false), { titulo: "Leer", cuerpo: "Después de cenar. Toca para marcarlo." });
  assert.deepEqual(textoDeRecordatorio({ nombre: "Leer", detalle: null, plan: { cuando: "Después de cenar", donde: "en la sala" } }, true), { titulo: "Nemi", cuerpo: "Tienes un hábito por hoy. Toca para verlo." });
  // Respaldo: el plan vive en el historial, así que llega al teléfono nuevo sin hacer nada más.
  const copia = await exportar(b, "clave-de-prueba-123", a("09:00"));
  const nuevo = base();
  await restaurar(nuevo, copia, "clave-de-prueba-123", a("09:05"));
  assert.deepEqual(leer(nuevo).planes, { h1: { cuando: "Después de cenar", donde: "en la sala", obstaculo: "", salida: "" } });
});

test("G07 el plan dicho de corrido se entiende completo, y lo que no es un plan se deja en paz", () => {
  assert.deepEqual(leerPlanDicho("Después de cenar voy a leer en la sala"), { cuando: "Después de cenar", accion: "leer", donde: "en la sala" });
  assert.deepEqual(leerPlanDicho("después de desayunar, voy a leer 10 páginas"), { cuando: "Después de desayunar", accion: "leer 10 páginas", donde: "" });
  assert.deepEqual(leerPlanDicho("Saliendo del trabajo voy al gym."), { cuando: "Saliendo del trabajo", accion: "ir al gym", donde: "" });
  assert.deepEqual(leerPlanDicho("Antes de dormir medito en mi cuarto"), { cuando: "Antes de dormir", accion: "meditar", donde: "en mi cuarto" });
  assert.deepEqual(leerPlanDicho("Al llegar del trabajo practico piano"), { cuando: "Al llegar del trabajo", accion: "practicar piano", donde: "" });
  for (const no of ["Dentista mañana a las 10", "Leer 10 páginas", "Comprar leche después de comer", "Después de comer", "voy a leer después de cenar", "Gym 6:30"]) assert.equal(leerPlanDicho(no), null, no);
});

test("G08 por voz, el plan solo se ofrece si ya existe ese hábito; nunca se guarda solo y «es un pendiente» lo devuelve a su camino", () => {
  const habitos = [{ id: "h1", nombre: "Leer", detalle: null }, { id: "h2", nombre: "Ir al gym", detalle: null }];
  const c = { ahora: a("09:00"), zona: ZONA, fichas: [], metas: [], revisarSiempre: false, habitos };
  const s = (frase) => ({ ...abrirSesion("s1", "voz", a("09:00"), ZONA), final: frase });
  const frase = "Después de cenar voy a leer en la sala";
  assert.deepEqual(proponer(s(frase), frase, c), { tipo: "plan", habito: "h1", cuando: "Después de cenar", donde: "en la sala" });
  assert.deepEqual(proponer(s("Saliendo del trabajo voy al gym"), "Saliendo del trabajo voy al gym", c), { tipo: "plan", habito: "h2", cuando: "Saliendo del trabajo", donde: "" });
  // Sin ese hábito no se adivina: sigue siendo lo que era antes de la 0.14.0.
  const sin = proponer(s(frase), frase, { ...c, habitos: [{ id: "h9", nombre: "Practicar piano", detalle: null }] });
  assert.notEqual(sin.tipo, "plan");
  assert.notEqual(proponer(s(frase), frase, { ...c, habitos: [] }).tipo, "plan");
  // «No, es un pendiente»: la misma frase, tratada como pendiente.
  const pendiente = proponer(s(frase), frase, { ...c, soloPendiente: true });
  assert.ok(["guardar", "revisar", "falta_hora"].includes(pendiente.tipo), pendiente.tipo);
  // Un pendiente de siempre no se confunde.
  assert.notEqual(proponer(s("Dentista mañana a las 10"), "Dentista mañana a las 10", c).tipo, "plan");
});
