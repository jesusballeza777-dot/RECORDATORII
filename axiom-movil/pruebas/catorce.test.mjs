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
import { VERSION_DE_AXIOM } from "../nucleo/textos.ts";
import { PASOS_DE_LLEGADA, MINUTOS_DE_PRUEBA, ID_DE_PRUEBA, esDePrueba, leerLlegada, escribirLlegada, conPaso, pedirPrueba, conPrueba, estadoDePrueba, resumenDeLlegada } from "../nucleo/llegada.ts";
import { esDeHabito } from "../nucleo/recordatorios.ts";
import { DIAS_DE_FOTO, LARGO_DE_TITULO, PENDIENTES_POR_DIA, TEXTO_SIN_FOTO, WIDGETS, atenderEnlaceInicial, enlaceDeDictar, esEnlaceDeDictar, fotoDeWidget, leerFoto, svgDeAgave, svgDeCompanero, vistaDeCompanero, vistaDeHoy } from "../nucleo/widget.ts";
import { ESPECIES } from "../nucleo/criaturas.ts";
import { textoDeMovimiento } from "../nucleo/textos.ts";
import { nuevoComienzo } from "../nucleo/comienzo.ts";
import { saludoDelDia } from "../nucleo/habilidades.ts";
import { saberDe } from "../datos/saber.ts";
import { LINEA_DE_LA_VIDA } from "../nucleo/asistente.ts";
import { armadorDeFlujo, textoDeAvance } from "../nucleo/flujo.ts";
import { bloquesParaRegresar, cuerpoDe, leerContestacion, usoDeLaRespuesta } from "../nucleo/peticion.ts";
import { HERRAMIENTAS, instruccionesDe, instruccionesFijas, momentoDe } from "../nucleo/instrucciones.ts";
import { ZONA, DIA, a, base, conciliar, ejecutar, leer, historial, telefono, conciliarHabitos } from "./apoyo.mjs";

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
  const copia = exportar(b, a("09:00"), ZONA, VERSION_DE_AXIOM);
  const nuevo = base();
  restaurar(nuevo, copia, a("09:05"));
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

// --- «Haz que tus avisos lleguen» --------------------------------------------------------------------------------------

test("G09 los pasos para el Honor: cuatro, con su ruta escrita, y se marcan y desmarcan sin perder la cuenta", () => {
  assert.deepEqual(PASOS_DE_LLEGADA.map((p) => p.clave), ["permiso", "inicio", "bateria", "candado"]);
  for (const p of PASOS_DE_LLEGADA) assert.ok(p.titulo && p.detalle.length > 40 && (p.destino === "ninguno") === !p.boton, p.clave);
  assert.match(PASOS_DE_LLEGADA[1].detalle, /Inicio de apps/);
  assert.match(PASOS_DE_LLEGADA[1].detalle, /Inicio automático.*Inicio secundario.*Ejecutar en segundo plano/);
  let l = leerLlegada("");
  assert.deepEqual(l, { hechos: [], prueba: null });
  assert.equal(resumenDeLlegada(l), "Faltan 4 pasos y el aviso de prueba.");
  l = conPaso(conPaso(conPaso(l, "permiso", true), "bateria", true), "permiso", true);
  assert.deepEqual(l.hechos, ["bateria", "permiso"]);
  l = conPaso(l, "bateria", false);
  assert.deepEqual(leerLlegada(escribirLlegada(l)), { hechos: ["permiso"], prueba: null });
  assert.equal(resumenDeLlegada(conPaso(conPaso(conPaso(l, "inicio", true), "bateria", true), "candado", true)), "Pasos hechos. Falta mandar el aviso de prueba.");
  assert.equal(resumenDeLlegada(conPaso(conPaso(l, "inicio", true), "bateria", true)), "Falta 1 paso y el aviso de prueba.");
  // Lo que no se entiende se toma como «nada hecho»: nunca truena.
  for (const raro of ["{", "null", "7", '{"hechos":"permiso"}', '{"hechos":["inventado",3],"prueba":{"instante":"ayer","estado":"llego"}}', '{"prueba":{"instante":"2027-01-04T14:02:00Z","estado":"otra"}}']) assert.deepEqual(leerLlegada(raro), { hechos: [], prueba: null }, raro);
});

test("G10 el aviso de prueba: se guarda «pedida», solo se dice «programada» si el teléfono confirma, y al final alguien dice si llegó", () => {
  assert.equal(MINUTOS_DE_PRUEBA, 2);
  const vacia = leerLlegada("");
  assert.equal(estadoDePrueba(vacia, a("08:00")), "ninguna");
  const pedida = pedirPrueba(vacia, a("08:00"));
  assert.deepEqual(pedida.prueba, { instante: a("08:02"), estado: "pedida", error: null });
  assert.equal(estadoDePrueba(pedida, a("08:00")), "sin_confirmar", "guardada, pero el teléfono todavía no contesta");
  const programada = conPrueba(pedida, "programada");
  assert.equal(estadoDePrueba(programada, a("08:01")), "esperando");
  assert.equal(estadoDePrueba(programada, a("08:02")), "preguntar", "a su hora ya se puede preguntar");
  assert.equal(estadoDePrueba(programada, a("09:30")), "preguntar");
  assert.equal(estadoDePrueba(conPrueba(programada, "llego"), a("08:03")), "llego");
  assert.equal(resumenDeLlegada(conPrueba(programada, "llego")), "Tu aviso de prueba sí llegó.");
  assert.equal(resumenDeLlegada(conPrueba(programada, "no_llego")), "Tu aviso de prueba no llegó. Revisa los pasos.");
  const fallo = conPrueba(pedida, "fallo", "Sin permiso de notificaciones");
  assert.equal(estadoDePrueba(fallo, a("08:05")), "fallo");
  assert.deepEqual(leerLlegada(escribirLlegada(fallo)).prueba, { instante: a("08:02"), estado: "fallo", error: "Sin permiso de notificaciones" });
  assert.deepEqual(conPrueba(vacia, "llego"), vacia, "sin prueba pedida no hay nada que marcar");
  // Mandar otra empieza de nuevo y conserva los pasos hechos.
  const otra = pedirPrueba(conPaso(conPrueba(programada, "no_llego"), "inicio", true), a("10:00"));
  assert.deepEqual([otra.hechos, otra.prueba], [["inicio"], { instante: a("10:02"), estado: "pedida", error: null }]);
});

test("G11 ninguna de las dos vueltas de avisos retira el aviso de prueba, y él no estorba a los demás", async () => {
  assert.ok(esDePrueba(ID_DE_PRUEBA) && !esDeHabito(ID_DE_PRUEBA));
  const b = base();
  const t = telefono();
  ejecutar(b, "f1", { tipo: "alta", titulo: "Dentista", dia: DIA, aviso: a("17:00"), meta: null, origen: "teclado", zona: ZONA }, a("08:00"));
  ejecutar(b, "h1", { tipo: "habito", nombre: "Leer", ritmo: "diario", veces: 7, hora: "21:00" }, a("08:00"));
  t.guardados.set(ID_DE_PRUEBA, { instante: a("08:02"), ficha: null, titulo: "Aviso de prueba de Nemi", cuerpo: "…" });
  await conciliar(b, t, a("08:00"));
  await conciliarHabitos(b, t, a("08:00"));
  assert.ok(t.lista().includes(ID_DE_PRUEBA), "sigue en el teléfono");
  assert.equal(t.lista().filter((id) => !esDeHabito(id) && !esDePrueba(id)).length, 1, "el aviso del dentista también");
  await conciliar(b, t, a("08:01"));
  await conciliarHabitos(b, t, a("08:01"));
  assert.ok(t.lista().includes(ID_DE_PRUEBA));
  assert.equal(t.llamadas.retirar, 0, "nadie retiró nada");
});

// --- Los widgets ---------------------------------------------------------------------------------------------------------

const fichasDeWidget = [
  { titulo: "Dentista", dia: DIA, hecha: 0, cancelada: 0, aviso: a("17:00") },
  { titulo: "Comprar tóner", dia: DIA, hecha: 0, cancelada: 0, aviso: null },
  { titulo: "Junta de las 9", dia: DIA, hecha: 0, cancelada: 0, aviso: a("09:00") },
  { titulo: "Pagar la luz", dia: DIA, hecha: 1, cancelada: 0, aviso: null },
  { titulo: "Cancelado", dia: DIA, hecha: 0, cancelada: 1, aviso: null },
  { titulo: "Llevar el coche al taller para la revisión de los diez mil kilómetros", dia: dia(1), hecha: 0, cancelada: 0, aviso: null },
];
const habitosDeWidget = [{ id: "h1", ritmo: "diario", veces: 7, dias: null, creado: "2027-01-01T15:00:00Z" }];
const entradaDeFoto = (extra = {}) => ({ ahora: a("08:00"), zona: ZONA, ocultar: false, fichas: fichasDeWidget, habitos: habitosDeWidget, marcas: [], companero: { especie: "ajolote", etapa: 1, animo: "feliz", nombre: "Pipo", nivel: 4 }, ...extra });

test("G12 la foto para los widgets trae hoy y los dos días que siguen, pesa poco y recorta los títulos largos", () => {
  const f = fotoDeWidget(entradaDeFoto());
  assert.deepEqual(Object.keys(f.dias), [DIA, dia(1), dia(2)]);
  assert.equal(DIAS_DE_FOTO, 3);
  const hoy = f.dias[DIA];
  assert.deepEqual([hoy.total, hoy.hechas, hoy.quedan, hoy.habitos], [5, 1, 3, 1], "cuatro pendientes de hoy (uno hecho; el cancelado no cuenta) y un hábito");
  assert.deepEqual(hoy.p.map((x) => x.t), ["Junta de las 9", "Dentista", "Comprar tóner"], "primero los que tienen hora, en su orden");
  const manana = f.dias[dia(1)].p[0].t;
  assert.ok(manana.length <= LARGO_DE_TITULO && manana.endsWith("…"), manana);
  assert.ok(JSON.stringify(f).length < 1500, `la foto pesa ${JSON.stringify(f).length} letras`);
  assert.deepEqual(leerFoto(JSON.stringify(f)), f);
  for (const raro of ["", "null", "{", "7", '{"v":2}', '{"v":1,"hecha":"x","zona":"y","dias":{"2027-01-04":{"total":"muchos"}}}']) assert.equal(leerFoto(raro), null, raro);
  // Muchos pendientes: la foto guarda solo los que caben y dice cuántos son de verdad.
  const muchos = fotoDeWidget(entradaDeFoto({ fichas: Array.from({ length: 30 }, (_, i) => ({ titulo: `Pendiente ${i}`, dia: DIA, hecha: 0, aviso: null })) }));
  assert.deepEqual([muchos.dias[DIA].p.length, muchos.dias[DIA].quedan], [PENDIENTES_POR_DIA, 30]);
});

test("G13 el widget de Hoy dice cuánto falta y lo que sigue con la hora del momento; lo que ya pasó deja de ser «lo que sigue»", () => {
  const f = fotoDeWidget(entradaDeFoto());
  const temprano = vistaDeHoy(f, a("08:05"));
  assert.deepEqual([temprano.vigente, temprano.fecha, temprano.cifra, temprano.frase], [true, "lun 4 ene", "4", "Te quedan cuatro para hoy"]);
  assert.deepEqual(temprano.renglones, ["09:00 · Junta de las 9", "17:00 · Dentista", "y 1 más"]);
  // A las 10, la junta de las 9 ya no es lo que sigue: sube el dentista. La foto es la misma; nadie abrió Nemi.
  assert.deepEqual(vistaDeHoy(f, a("10:00")).renglones, ["17:00 · Dentista", "09:00 · Junta de las 9", "y 1 más"]);
  assert.match(temprano.voz, /^Nemi, lun 4 ene\. Te quedan cuatro para hoy\./);
  // Día vacío y día cumplido.
  const vacio = vistaDeHoy(fotoDeWidget(entradaDeFoto({ fichas: [], habitos: [] })), a("08:05"));
  assert.deepEqual([vacio.cifra, vacio.frase, vacio.renglones], ["", "Planea tu día", []]);
  const cumplido = vistaDeHoy(fotoDeWidget(entradaDeFoto({ fichas: [{ titulo: "Pagar la luz", dia: DIA, hecha: 1, aviso: null }], habitos: [] })), a("08:05"));
  assert.deepEqual([cumplido.cifra, cumplido.frase, cumplido.renglones], ["0", "Cumpliste todo lo de hoy", []]);
  // Solo un hábito pendiente.
  assert.deepEqual(vistaDeHoy(fotoDeWidget(entradaDeFoto({ fichas: [] })), a("08:05")).renglones, ["Falta 1 hábito"]);
});

test("G14 con la foto vieja el widget no inventa: pide abrir Nemi; mañana y pasado sí los conoce", () => {
  const f = fotoDeWidget(entradaDeFoto());
  const manana = vistaDeHoy(f, "2027-01-05T15:00:00Z");
  assert.equal(manana.vigente, true);
  assert.equal(manana.fecha, "mar 5 ene");
  assert.equal(manana.renglones[0].endsWith("…"), true);
  const viejo = vistaDeHoy(f, "2027-01-07T15:00:00Z");
  assert.deepEqual([viejo.vigente, viejo.frase, viejo.cifra, viejo.renglones], [false, TEXTO_SIN_FOTO, "", []]);
  assert.deepEqual([vistaDeHoy(null, a("08:00")).vigente, vistaDeHoy(null, a("08:00")).frase], [false, "Abre Nemi para ponerlo al día"]);
  // El compañero: con foto del día dice cómo está; con foto vieja no afirma su ánimo.
  assert.deepEqual(vistaDeCompanero(f, a("09:00")), { vigente: true, nombre: "Pipo", frase: "Nivel 4 · Feliz: hoy ya cumpliste algo", especie: "ajolote", etapa: 1, animo: "feliz", voz: "Pipo. Nivel 4 · Feliz: hoy ya cumpliste algo." });
  const despues = vistaDeCompanero(f, "2027-01-09T15:00:00Z");
  assert.deepEqual([despues.vigente, despues.frase, despues.animo], [false, "Abre Nemi para saludarlo", "tranquilo"]);
  assert.equal(vistaDeCompanero(fotoDeWidget(entradaDeFoto({ companero: null })), a("09:00")).frase, "Abre Nemi y elige a tu compañero");
  assert.equal(vistaDeCompanero(null, a("09:00")).frase, TEXTO_SIN_FOTO);
});

test("G15 con «ocultar contenido» la foto no guarda ningún título ni el nombre del compañero, y el widget solo dice cuántos", () => {
  const f = fotoDeWidget(entradaDeFoto({ ocultar: true }));
  const texto = JSON.stringify(f);
  for (const palabra of ["Dentista", "tóner", "Junta", "coche", "Pipo", "Pagar"]) assert.ok(!texto.includes(palabra), palabra);
  const v = vistaDeHoy(f, a("08:05"));
  assert.deepEqual([v.cifra, v.frase, v.renglones], ["4", "Te quedan cuatro para hoy", ["3 pendientes", "Falta 1 hábito"]]);
  assert.equal(vistaDeCompanero(f, a("08:05")).nombre, "Tu compañero");
});

test("G16 los dibujos del widget son SVG completos y el enlace de «Dictar» solo abre el dictado", () => {
  assert.deepEqual([...WIDGETS], ["Dictar", "Hoy", "Companero"]);
  const ajolote = svgDeCompanero("ajolote", 1, "feliz", 64);
  assert.match(ajolote, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="64" height="64" viewBox="0 0 64 64"/); // 0.16.0: el compañero mide 64 × 64
  // 0.16.0: un trazo por color (antes un rectángulo por tramo): el dibujo de 64 pesa menos que el de 32 de antes.
  const trazos = (ajolote.match(/<path /g) ?? []).length;
  assert.ok(trazos >= 5 && trazos <= 20 && !ajolote.includes("<rect") && ajolote.endsWith("</svg>"), `${trazos} trazos`);
  assert.ok(ajolote.length < 12_000, `el dibujo del widget pesa ${ajolote.length} letras`);
  assert.notEqual(svgDeCompanero("ajolote", 1, "dormido", 64), ajolote, "dormido se dibuja distinto");
  assert.match(svgDeCompanero(null, 0, "tranquilo", 64), /viewBox="0 0 64 64"/, "sin compañero, el huevo");
  for (const e of ESPECIES) for (const etapa of [0, 1, 2]) assert.ok(svgDeCompanero(e.clave, etapa, "triste", 48).includes("<path"), e.clave);
  const colores = { cumplida: "#9DD0D8", falta: "#2C7C8A", sigue: "#F4C56E", borde: "#1F6977" };
  const agave = svgDeAgave(5, 2, 34, colores);
  assert.equal((agave.match(/<path /g) ?? []).length, 5);
  assert.deepEqual([(agave.match(/#9DD0D8/g) ?? []).length, (agave.match(/#F4C56E/g) ?? []).length, (agave.match(/fill="#2C7C8A"/g) ?? []).length], [2, 1, 2]);
  assert.equal((svgDeAgave(0, 0, 34, colores).match(/fill-opacity/g) ?? []).length, 5, "día vacío: cinco pencas tenues");
  assert.equal((svgDeAgave(40, 40, 34, colores).match(/<path /g) ?? []).length, 12, "nunca más de doce");
  assert.ok(!/NaN|undefined/.test(agave + ajolote));
  assert.equal(enlaceDeDictar("nemi"), "nemi://dictar");
  // Cada dibujo del widget lleva su marca, y la dirección sigue siendo la de dictar.
  assert.equal(enlaceDeDictar("nemi", "2027-01-04T14:00:00Z"), "nemi://dictar?t=2027-01-04T14%3A00%3A00Z");
  assert.ok(esEnlaceDeDictar(enlaceDeDictar("nemiprueba", a("08:00"))));
  // La dirección de arranque se atiende una sola vez: si Android la vuelve a entregar al restaurar la app, se ignora.
  const toque = enlaceDeDictar("nemi", a("08:00"));
  assert.equal(atenderEnlaceInicial(toque, null), true, "la primera vez");
  assert.equal(atenderEnlaceInicial(toque, toque), false, "la misma, otra vez: no se abre el micrófono solo");
  assert.equal(atenderEnlaceInicial(enlaceDeDictar("nemi", a("09:00")), toque), true, "un toque nuevo sí");
  for (const nada of [null, undefined, "", "  "]) assert.equal(atenderEnlaceInicial(nada, null), false);
  for (const si of ["nemi://dictar", "nemiprueba://dictar", "NEMI://dictar/", " nemi://dictar "]) assert.ok(esEnlaceDeDictar(si), si);
  for (const no of ["nemi://borrar", "nemi://dictar/otra", "https://dictar", "otra://dictar", "", null, undefined, "nemi://"]) assert.ok(!esEnlaceDeDictar(no), String(no));
});

// --- Claude: memoria de la API y respuesta por partes ----------------------------------------------------------------------

const evento = (x) => `event: ${x.type}\ndata: ${JSON.stringify(x)}\n\n`;
/** Una respuesta de ejemplo tal como la manda la API por partes: razonamiento con firma, texto y una herramienta. */
const FLUJO_DE_EJEMPLO = [
  { type: "message_start", message: { id: "msg_1", model: "claude-haiku-5-5", usage: { input_tokens: 40, cache_creation_input_tokens: 0, cache_read_input_tokens: 900, output_tokens: 1 } } },
  { type: "content_block_start", index: 0, content_block: { type: "thinking", thinking: "", signature: "" } },
  { type: "content_block_delta", index: 0, delta: { type: "thinking_delta", thinking: "Veo la póliza. " } },
  { type: "ping" },
  { type: "content_block_delta", index: 0, delta: { type: "signature_delta", signature: "FIRMA" } },
  { type: "content_block_delta", index: 0, delta: { type: "signature_delta", signature: "-123" } },
  { type: "content_block_stop", index: 0 },
  { type: "content_block_start", index: 1, content_block: { type: "text", text: "" } },
  { type: "content_block_delta", index: 1, delta: { type: "text_delta", text: "Tu póliza vence el 12 de " } },
  { type: "content_block_delta", index: 1, delta: { type: "text_delta", text: "marzo [c1]. ¿Te lo dejo de pendiente? 🙂" } },
  { type: "content_block_stop", index: 1 },
  { type: "content_block_start", index: 2, content_block: { type: "tool_use", id: "toolu_1", name: "proponer_pendiente", input: {} } },
  { type: "content_block_delta", index: 2, delta: { type: "input_json_delta", partial_json: '{"titulo": "Renovar la pó' } },
  { type: "content_block_delta", index: 2, delta: { type: "input_json_delta", partial_json: 'liza", "dia": "2027-03-08", "hora": null}' } },
  { type: "content_block_stop", index: 2 },
  { type: "message_delta", delta: { stop_reason: "tool_use" }, usage: { output_tokens: 57 } },
  { type: "message_stop" },
];
const LLAMADA = { modelo: "claude-haiku-5-5", sistema: "S", momento: "Hoy es lunes.", mensajes: [{ role: "user", content: "hola" }], herramientas: HERRAMIENTAS, salidaMaxima: 2000, esfuerzo: "low", plazo: 45000 };

test("G17 lo fijo de las instrucciones va marcado para la memoria de la API y la hora va aparte; el cuerpo mínimo no lleva marca", () => {
  const fijo = instruccionesFijas({ nombre: "Pipo", lineaDeLaVida: LINEA_DE_LA_VIDA });
  // Nada que cambie de una pregunta a otra puede estar en lo fijo: ni el día ni la hora.
  assert.equal(fijo, instruccionesFijas({ nombre: "Pipo", lineaDeLaVida: LINEA_DE_LA_VIDA }));
  assert.doesNotMatch(fijo, /Hoy es|son las|\d{4}-\d{2}-\d{2}|\d{1,2}:\d{2} (?:h|de la)/);
  assert.equal(momentoDe({ hoy: DIA, hora: "12:00" }), "Hoy es lunes 4 de enero (2027-01-04) y son las 12:00.");
  assert.equal(instruccionesDe({ nombre: "Pipo", hoy: DIA, hora: "12:00", lineaDeLaVida: LINEA_DE_LA_VIDA }), `${fijo}\n\nHoy es lunes 4 de enero (2027-01-04) y son las 12:00.`);
  // Lo fijo más las herramientas pasa holgado el mínimo de 512 fichas de los modelos que usa Nemi (a ~3.5 letras por ficha).
  assert.ok((fijo.length + JSON.stringify(HERRAMIENTAS).length) / 3.5 > 800, `lo fijo mide ${fijo.length} letras`);
  const cuerpo = cuerpoDe({ ...LLAMADA, sistema: fijo });
  assert.deepEqual(cuerpo.system, [{ type: "text", text: fijo, cache_control: { type: "ephemeral" } }, { type: "text", text: "Hoy es lunes." }]);
  assert.equal("stream" in cuerpo, false, "de un jalón no se pide por partes");
  assert.equal(cuerpoDe(LLAMADA, false, true).stream, true);
  assert.deepEqual(Object.keys(cuerpoDe(LLAMADA, false, true)), ["model", "max_tokens", "system", "messages", "tools", "output_config", "stream"]);
  // El reintento con lo mínimo manda las instrucciones como un solo texto, sin marca.
  assert.equal(cuerpoDe(LLAMADA, true).system, "S\n\nHoy es lunes.");
  // Sin «momento» (la prueba de la llave) tampoco hay nada que marcar.
  assert.equal(cuerpoDe({ ...LLAMADA, momento: undefined }).system, "S");
  // Las herramientas van siempre en el mismo orden: si cambiara, la memoria de la API no serviría.
  assert.equal(JSON.stringify(cuerpoDe(LLAMADA).tools), JSON.stringify(cuerpoDe({ ...LLAMADA, mensajes: [] }).tools));
});

test("G18 la cuenta de lo que cuesta: guardar en la memoria de la API lleva su recargo, y con modelo de respaldo se suman todos los intentos", () => {
  assert.deepEqual(usoDeLaRespuesta({ input_tokens: 10, cache_read_input_tokens: 5, output_tokens: 3 }), { entrada: 15, salida: 3 });
  assert.deepEqual(usoDeLaRespuesta({ input_tokens: 40, cache_creation_input_tokens: 1000, output_tokens: 20 }), { entrada: 1290, salida: 20 }, "lo escrito cuenta un cuarto más");
  assert.deepEqual(usoDeLaRespuesta({ input_tokens: 40, cache_creation_input_tokens: 3, output_tokens: 20 }), { entrada: 44, salida: 20 }, "se redondea hacia arriba");
  const conRespaldo = { input_tokens: 100, output_tokens: 50, iterations: [{ type: "message", input_tokens: 100, output_tokens: 30 }, { type: "fallback_message", input_tokens: 120, output_tokens: 50 }] };
  assert.deepEqual(usoDeLaRespuesta(conRespaldo), { entrada: 220, salida: 80 });
  assert.deepEqual(usoDeLaRespuesta({ input_tokens: 100, output_tokens: 50, iterations: [{ input_tokens: 100, output_tokens: 50 }] }), { entrada: 100, salida: 50 }, "un solo intento no se cuenta dos veces");
  for (const raro of [null, undefined, 7, "x", [], { input_tokens: -5, output_tokens: "muchas", iterations: "no" }]) assert.deepEqual(usoDeLaRespuesta(raro), { entrada: 0, salida: 0 });
  assert.deepEqual(leerContestacion(200, { content: [{ type: "text", text: "Hola" }], stop_reason: "end_turn", usage: { input_tokens: 10, cache_creation_input_tokens: 100, output_tokens: 3 } }).uso, { entrada: 135, salida: 3 });
});

test("G19 la respuesta por partes se arma igual que de un jalón: razonamiento con su firma, texto, lo que pide guardar y la cuenta", () => {
  const todo = FLUJO_DE_EJEMPLO.map(evento).join("");
  const esperado = {
    ok: true,
    bloques: [
      { type: "thinking", thinking: "Veo la póliza. ", signature: "FIRMA-123" },
      { type: "text", text: "Tu póliza vence el 12 de marzo [c1]. ¿Te lo dejo de pendiente? 🙂" },
      { type: "tool_use", id: "toolu_1", name: "proponer_pendiente", input: { titulo: "Renovar la póliza", dia: "2027-03-08", hora: null } },
    ],
    paro: "tool_use",
    uso: { entrada: 940, salida: 57 },
  };
  // De un solo trozo, letra por letra, en trozos de cualquier tamaño y con saltos de línea de Windows: siempre lo mismo.
  for (const paso of [todo.length, 1, 7, 64, 333]) {
    for (const texto of [todo, todo.replace(/\n/g, "\r\n")]) {
      const vistos = [];
      const armador = armadorDeFlujo((t) => vistos.push(t));
      for (let i = 0; i < texto.length; i += paso) armador.recibir(texto.slice(i, i + paso));
      assert.deepEqual(armador.terminar(), esperado, `en trozos de ${paso}`);
      // Lo que se fue enseñando: solo el texto, siempre creciendo, sin el razonamiento ni lo de la herramienta.
      assert.equal(vistos.at(-1), "Tu póliza vence el 12 de marzo [c1]. ¿Te lo dejo de pendiente? 🙂");
      for (let i = 1; i < vistos.length; i++) assert.ok(vistos[i].startsWith(vistos[i - 1]) && vistos[i] !== vistos[i - 1], "cada aviso agrega algo");
      assert.ok(!vistos.some((t) => /Veo la póliza|titulo|FIRMA/.test(t)));
    }
  }
  // Sin nadie mirando también se arma.
  const callado = armadorDeFlujo();
  callado.recibir(todo);
  assert.equal(callado.texto(), "Tu póliza vence el 12 de marzo [c1]. ¿Te lo dejo de pendiente? 🙂");
  assert.deepEqual(callado.terminar(), esperado);
  // Lo que se enseña a medias no lleva las marcas de fuente, ni una marca a medio llegar.
  assert.equal(textoDeAvance("Tu póliza vence el 12 de marzo [c1]. Cuesta $1,284 [c2]"), "Tu póliza vence el 12 de marzo. Cuesta $1,284");
  for (const medio of ["Vence el 12 de marzo [", "Vence el 12 de marzo [c", "Vence el 12 de marzo [c1"]) assert.equal(textoDeAvance(medio), "Vence el 12 de marzo", medio);
  assert.equal(textoDeAvance("Son [3] cosas"), "Son [3] cosas", "lo que no es una marca se queda");
});

test("G20 una transmisión cortada no se da por buena, un error a media respuesta se traduce, y una propuesta a medias jamás se usa", () => {
  const hasta = (n) => FLUJO_DE_EJEMPLO.slice(0, n).map(evento).join("");
  // Se cortó a media frase: no hay respuesta, aunque ya se hubiera enseñado texto.
  const cortado = armadorDeFlujo();
  cortado.recibir(hasta(10));
  assert.equal(cortado.texto(), "Tu póliza vence el 12 de marzo [c1]. ¿Te lo dejo de pendiente? 🙂");
  assert.deepEqual(cortado.terminar(), { ok: false, motivo: "sin_red", detalle: "flujo_cortado" });
  assert.deepEqual(armadorDeFlujo().terminar(), { ok: false, motivo: "sin_red", detalle: "flujo_cortado" }, "ni un solo evento");
  // La API avisa de un error a media respuesta: se conserva solo su clase.
  const saturado = armadorDeFlujo();
  saturado.recibir(hasta(9) + evento({ type: "error", error: { type: "overloaded_error", message: "texto que podría repetir lo enviado: sk-ant-secreto" } }));
  assert.deepEqual(saturado.terminar(), { ok: false, motivo: "saturado", detalle: "overloaded_error" });
  // Se acabó el espacio a media propuesta (JSON incompleto): el texto queda, la propuesta no.
  const sinEspacio = armadorDeFlujo();
  sinEspacio.recibir(hasta(13) + evento({ type: "content_block_stop", index: 2 }) + evento({ type: "message_delta", delta: { stop_reason: "max_tokens" }, usage: { output_tokens: 2000 } }) + evento({ type: "message_stop" }));
  const r = sinEspacio.terminar();
  assert.deepEqual([r.ok, r.paro, r.bloques.map((b) => b.type)], [true, "max_tokens", ["thinking", "text"]]);
  // Igual si el bloque de la propuesta nunca cerró, o si lo que llegó no es un objeto.
  const sinCerrar = armadorDeFlujo();
  sinCerrar.recibir(hasta(14) + evento({ type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 9 } }) + evento({ type: "message_stop" }));
  assert.deepEqual(sinCerrar.terminar().bloques.map((b) => b.type), ["thinking", "text"]);
  const lista = armadorDeFlujo();
  lista.recibir(evento({ type: "content_block_start", index: 0, content_block: { type: "tool_use", id: "t", name: "proponer_nota", input: {} } }) + evento({ type: "content_block_delta", index: 0, delta: { type: "input_json_delta", partial_json: "[1,2]" } }) + evento({ type: "content_block_stop", index: 0 }) + evento({ type: "message_stop" }));
  assert.deepEqual(lista.terminar().bloques, []);
  // Eventos ilegibles, desconocidos o con índices absurdos no tumban nada; después del final ya no se escucha.
  const ruidoso = armadorDeFlujo();
  ruidoso.recibir(": comentario\n\n" + "data: {esto no es json\n\n" + evento({ type: "algo_nuevo", index: 0 }) + evento({ type: "content_block_delta", index: 999999, delta: { type: "text_delta", text: "x" } }) + evento({ type: "content_block_delta", index: 5, delta: { type: "text_delta", text: "sin bloque" } }));
  ruidoso.recibir(FLUJO_DE_EJEMPLO.map(evento).join("") + evento({ type: "content_block_start", index: 1, content_block: { type: "text", text: "tarde" } }));
  assert.equal(ruidoso.texto(), "Tu póliza vence el 12 de marzo [c1]. ¿Te lo dejo de pendiente? 🙂");
  assert.equal(ruidoso.terminar().ok, true);
  // Un rechazo a media respuesta llega como motivo de paro: el director lo trata como siempre.
  const rechazo = armadorDeFlujo();
  rechazo.recibir(hasta(9) + evento({ type: "message_delta", delta: { stop_reason: "refusal" }, usage: { output_tokens: 12 } }) + evento({ type: "message_stop" }));
  assert.equal(rechazo.terminar().paro, "refusal");
});

test("G21 si a media respuesta contestó un modelo de respaldo, de lo anterior a la frontera solo se regresa el texto", () => {
  const sinFrontera = [{ type: "thinking", thinking: "a", signature: "s" }, { type: "text", text: "Hola" }, { type: "tool_use", id: "t1", name: "buscar", input: {} }];
  assert.deepEqual(bloquesParaRegresar(sinFrontera), sinFrontera, "lo normal: todo tal cual, con el razonamiento y su firma");
  const frontera = { type: "fallback", from: { model: "claude-sonnet-5-6" }, to: { model: "claude-sonnet-5" } };
  const mezclado = [{ type: "thinking", thinking: "a", signature: "s" }, { type: "text", text: "Empecé" }, { type: "tool_use", id: "t0", name: "buscar", input: {} }, frontera, { type: "thinking", thinking: "b", signature: "z" }, { type: "text", text: "Sigo" }, { type: "tool_use", id: "t1", name: "buscar", input: {} }];
  assert.deepEqual(bloquesParaRegresar(mezclado), [{ type: "text", text: "Empecé" }, frontera, { type: "thinking", thinking: "b", signature: "z" }, { type: "text", text: "Sigo" }, { type: "tool_use", id: "t1", name: "buscar", input: {} }]);
  assert.deepEqual(bloquesParaRegresar([frontera, { type: "text", text: "Hola" }]), [frontera, { type: "text", text: "Hola" }], "la frontera al principio se queda en su lugar");
  assert.deepEqual(bloquesParaRegresar([]), []);
});

// --- Nuevo comienzo --------------------------------------------------------------------------------------------------------

test("G22 «nuevo comienzo»: lunes, primero de mes, año nuevo y el día después de Reyes; cualquier otro día, nada", () => {
  assert.deepEqual(nuevoComienzo("2027-01-04"), { clase: "semana", corto: "Semana nueva", frase: "Semana nueva. Tus hábitos empiezan de cero y lo de la semana pasada ya quedó atrás." });
  assert.equal(nuevoComienzo("2027-01-01").clase, "anio");
  assert.equal(nuevoComienzo("2027-01-07").clase, "regreso");
  assert.deepEqual([nuevoComienzo("2027-03-01").clase, nuevoComienzo("2027-03-01").frase], ["mes", "Empieza marzo. Lo del mes pasado ya quedó atrás: hoy cuenta de nuevo."], "lunes y primero de mes: gana el mes");
  assert.equal(nuevoComienzo("2027-02-01").clase, "mes");
  for (const d of ["2027-01-05", "2027-01-06", "2027-01-08", "2027-01-09", "2027-01-10", "2027-12-31", "", "ayer", "2027-13-01"]) assert.equal(nuevoComienzo(d), null, d);
  // Nunca habla de fallar ni de lo que no se hizo.
  for (const d of ["2027-01-01", "2027-01-04", "2027-01-07", "2027-02-01"]) assert.doesNotMatch(nuevoComienzo(d).frase, /fall|no cumpl|perdiste|racha/i);
});

test("G23 el aviso de la mañana dice el nuevo comienzo el día que toca, sin nombrar nada, y los demás avisos no cambian", () => {
  const oculta = (extra = {}) => entrada({ ahora: a("06:00"), ocultar: true, ...extra });
  const deLaManana = (x) => pulsosDe(x).filter((p) => p.id.includes(":0830-")).map((p) => p.cuerpo);
  // Lunes 4, martes 5 y miércoles 6 de enero: solo el lunes lleva «Semana nueva».
  assert.deepEqual(deLaManana(oculta()), ["Semana nueva. Hoy no tienes pendientes. Buen día para adelantar algo.", "Hoy no tienes pendientes. Buen día para adelantar algo.", "Hoy no tienes pendientes. Buen día para adelantar algo."]);
  // Con pendientes, igual: primero el comienzo y luego lo del día.
  const conUno = oculta({ ocultar: false, fichas: [{ titulo: "Ir al banco", dia: DIA, hecha: 0, aviso: null }] });
  assert.equal(deLaManana(conUno)[0], "Semana nueva. Empieza por: Ir al banco.");
  assert.equal(deLaManana({ ...conUno, ocultar: true })[0], "Semana nueva. Hoy tienes 1 pendiente. Toca para verlo.");
  // El de la tarde no lo repite.
  assert.ok(!pulsosDe(conUno).filter((p) => p.id.includes(":1730-")).some((p) => /nueva/.test(p.titulo + p.cuerpo)));
  // El saludo de «Platicar» lo dice aparte del resumen.
  const b = base();
  assert.equal(saludoDelDia(saberDe(b, a("08:00"), ZONA, "Pipo")).comienzo, "Semana nueva. Tus hábitos empiezan de cero y lo de la semana pasada ya quedó atrás.");
  assert.equal(saludoDelDia(saberDe(b, "2027-01-05T14:00:00Z", ZONA, "Pipo")).comienzo, null);
});

test("G24 el historial cuenta el plan de un hábito con palabras: se puso, se cambió o se quitó", () => {
  const marco = { zona: ZONA, hoy: DIA, ahora: a("09:00") };
  const mov = (antes, despues) => ({ id: 1, tipo: "habito_plan", habito: "h1", instante: a("09:00"), origen: "teclado", antes: JSON.stringify(antes), despues: JSON.stringify(despues) });
  const plan = { cuando: "Después de desayunar", donde: "en la sala", obstaculo: "", salida: "" };
  assert.equal(textoDeMovimiento(mov({ plan: null }, { plan }), marco), "Se puso un plan: Después de desayunar, en la sala");
  assert.equal(textoDeMovimiento(mov({ plan }, { plan: { ...plan, donde: "" } }), marco), "Se cambió el plan: Después de desayunar");
  assert.equal(textoDeMovimiento(mov({ plan }, { plan: null }), marco), "Se quitó el plan");
  // Y sale así de una orden de verdad.
  const b = base();
  ejecutar(b, "h1", { tipo: "habito", nombre: "Leer", ritmo: "diario", veces: 7 }, a("08:00"));
  ejecutar(b, "p", { tipo: "habito_plan", id: "h1", plan: { cuando: "después de cenar" } }, a("08:05"));
  const ultimo = historial(b).filter((m) => m.tipo === "habito_plan").at(-1);
  assert.equal(textoDeMovimiento(ultimo, marco), "Se puso un plan: Después de cenar");
});
