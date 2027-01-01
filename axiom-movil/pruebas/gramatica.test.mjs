// Gramática 0.5.0: días de la semana, fechas habladas, horas dichas con naturalidad y correcciones con la voz.
// Regla de siempre: lo que no está claro se pregunta; nunca se inventa un día ni una hora. Solo datos ficticios.
import test from "node:test";
import assert from "node:assert/strict";
import { entender, leerOrden, MENSAJES, MAXIMO_DE_PARTES } from "../nucleo/entender.ts";
import { corregir, MENSAJES_DE_CORRECCION } from "../nucleo/correccion.ts";
import { abrirSesion, recibir, proponer } from "../nucleo/captura.ts";
import { ZONA, DIA, a } from "./apoyo.mjs";

// DIA es lunes 4 de enero de 2027 en Monterrey (UTC−6).
const AHORA = a("08:00");
const t = (frase, ahora = AHORA) => leerOrden(frase, ahora, ZONA);
const alta = (titulo, dia, aviso = null, diaDicho = true) => ({ tipo: "alta", titulo, dia, aviso, diaDicho });
const duda = (frase, mensaje, ahora = AHORA) => {
  const e = entender(frase, ahora, ZONA);
  assert.equal(e.tipo, "duda", `«${frase}» debió quedar en duda y salió ${JSON.stringify(e)}`);
  if (mensaje) assert.equal(e.mensaje, mensaje, frase);
};

test("M140 «el viernes» es el viernes que viene, y se dice con su fecha", () => {
  assert.deepEqual(t("El viernes ir al dentista"), alta("Ir al dentista", "2027-01-08"));
  assert.deepEqual(t("Comprar boletos para el viernes"), alta("Comprar boletos", "2027-01-08"));
  assert.deepEqual(t("Este sábado lavar el coche"), alta("Lavar el coche", "2027-01-09"));
  assert.deepEqual(t("El próximo lunes entregar reporte"), alta("Entregar reporte", "2027-01-11"));
  assert.deepEqual(t("El viernes de la próxima semana cenar con Ana"), alta("Cenar con Ana", "2027-01-15"));
  assert.deepEqual(t("El miércoles de la semana que viene ir al banco"), alta("Ir al banco", "2027-01-13"));
  // Dicho en viernes, «el viernes» es el de la otra semana: para hoy se dice «hoy».
  assert.deepEqual(t("El viernes ir al dentista", a("08:00", "2027-01-08")), alta("Ir al dentista", "2027-01-15"));
  // Un día de esta semana que ya pasó no se mueve solo a la siguiente.
  duda("El lunes de esta semana ir al banco", MENSAJES.fechaPasada, a("08:00", "2027-01-06"));
  assert.deepEqual(t("Recuérdame el viernes a las 5 pm ir al dentista"), alta("Ir al dentista", "2027-01-08", "2027-01-08T23:00:00Z"));
});

test("M141 un nombre no es una fecha: Domingo, Abril, «la junta del viernes» y lo que va entre comillas", () => {
  assert.deepEqual(t("Llamar a Domingo"), alta("Llamar a Domingo", DIA, null, false));
  assert.deepEqual(t("Llamar a Domingo el martes"), alta("Llamar a Domingo", "2027-01-05"));
  assert.deepEqual(t("Escribir a Abril"), alta("Escribir a Abril", DIA, null, false));
  assert.deepEqual(t("Preparar la junta del viernes"), alta("Preparar la junta del viernes", DIA, null, false));
  assert.deepEqual(t("Preparar la junta del 5 de abril"), alta("Preparar la junta del 5 de abril", DIA, null, false));
  assert.deepEqual(t("Ver «El viernes» en el cine"), alta("Ver «El viernes» en el cine", DIA, null, false));
  assert.deepEqual(t("Tomar el 15 a la central"), alta("Tomar el 15 a la central", DIA, null, false));
  assert.deepEqual(t("Revisar todas las facturas"), alta("Revisar todas las facturas", DIA, null, false));
  assert.deepEqual(t("Buscar el mejor precio"), alta("Buscar el mejor precio", DIA, null, false));
  assert.deepEqual(t("Entregar reporte de la semana"), alta("Entregar reporte de la semana", DIA, null, false));
});

test("M142 fechas habladas: «el 5 de abril», el año que toca y las fechas que no existen", () => {
  assert.deepEqual(t("Anota pagar el 5 de abril"), alta("Pagar", "2027-04-05"));
  assert.deepEqual(t("Primero de mayo descansar"), alta("Descansar", "2027-05-01"));
  assert.deepEqual(t("El 5 de abril de 2028 renovar pasaporte"), alta("Renovar pasaporte", "2028-04-05"));
  // Sin año es la próxima vez que ocurre: el 3 de enero ya pasó este año.
  assert.deepEqual(t("El 3 de enero pagar"), alta("Pagar", "2028-01-03"));
  assert.deepEqual(t("El 29 de febrero celebrar"), alta("Celebrar", "2028-02-29"));
  assert.deepEqual(t("Viernes 8 de enero ir al banco"), alta("Ir al banco", "2027-01-08"));
  duda("Jueves 8 de enero ir al banco", "El 8 de enero de 2027 cae en viernes, no en jueves. Revisa la fecha.");
  duda("El 31 de febrero pagar", MENSAJES.noExisteFecha);
  duda("El 3 de enero de 2026 pagar", MENSAJES.fechaPasada);
  assert.deepEqual(t("El día 2 pagar la luz"), alta("Pagar la luz", "2027-02-02"));
  assert.deepEqual(t("Pagar la renta el 15"), alta("Pagar la renta", "2027-01-15"));
  assert.deepEqual(t("El día 31 cerrar el mes", a("08:00", "2027-02-01")), alta("Cerrar el mes", "2027-03-31"));
  assert.deepEqual(t("El 5 de abril a las 9 de la mañana ir al SAT"), alta("Ir al SAT", "2027-04-05", "2027-04-05T15:00:00Z"));
  // Dos días que dicen lo mismo se aceptan; dos que se contradicen, no.
  assert.deepEqual(t("Mañana martes ir al banco"), alta("Ir al banco", "2027-01-05"));
  duda("Mañana viernes ir al banco", MENSAJES.fecha);
  duda("Pagar el 5/4", MENSAJES.fecha);
});

test("M143 horas dichas con naturalidad: y media, cuarto para, mediodía, de la noche", () => {
  assert.deepEqual(t("Mañana a las 7 y media de la mañana correr"), alta("Correr", "2027-01-05", "2027-01-05T13:30:00Z"));
  assert.deepEqual(t("Hoy a las 8 y cuarto de la noche cenar"), alta("Cenar", DIA, "2027-01-05T02:15:00Z"));
  assert.deepEqual(t("Hoy cuarto para las 8 de la noche salir"), alta("Salir", DIA, "2027-01-05T01:45:00Z"));
  assert.deepEqual(t("Mañana al mediodía comer con Luis"), alta("Comer con Luis", "2027-01-05", "2027-01-05T18:00:00Z"));
  assert.deepEqual(t("Hoy a las 19 horas junta"), alta("Junta", DIA, "2027-01-05T01:00:00Z"));
  // La parte del día dicha justo antes de la hora vale: «en la noche a las 8» son las 20:00.
  assert.deepEqual(t("Mañana en la noche a las 8 llamar a Ana"), alta("Llamar a Ana", "2027-01-05", "2027-01-06T02:00:00Z"));
  assert.deepEqual(t("Esta noche a las 9 leer"), alta("Leer", DIA, "2027-01-05T03:00:00Z"));
  // Sin decir si es de mañana o de tarde, se pregunta con las dos horas.
  const media = t("Mañana a las 7 y media correr");
  assert.equal(media.tipo, "elegir_hora");
  assert.deepEqual(media.opciones.map((o) => o.hora), ["07:30", "19:30"]);
  duda("Hoy a las 12 de la noche dormir", MENSAJES.doce);
  duda("Hoy a las 3 de la noche salir", MENSAJES.revisaHora);
  duda("Hoy a las 15 de la tarde salir", MENSAJES.revisaHora);
  duda("Hoy a las 7 de la mañana correr", MENSAJES.yaPaso);
});

test("M144 plazos: «en dos horas», «en tres días» y la pregunta de «en ocho días»", () => {
  assert.deepEqual(t("Recuérdame en dos horas tomar agua"), alta("Tomar agua", DIA, "2027-01-04T16:00:00Z"));
  assert.deepEqual(t("Recuérdame en una hora y media salir"), alta("Salir", DIA, "2027-01-04T15:30:00Z"));
  assert.deepEqual(t("Recuérdame dentro de 45 minutos sacar la ropa"), alta("Sacar la ropa", DIA, "2027-01-04T14:45:00Z"));
  assert.deepEqual(t("En 3 días llamar al banco"), alta("Llamar al banco", "2027-01-07"));
  assert.deepEqual(t("En dos semanas renovar la licencia"), alta("Renovar la licencia", "2027-01-18"));
  // En México «en ocho días» suele ser «dentro de una semana»: no se adivina, se enseñan los dos días.
  assert.deepEqual(t("En ocho días ir al doctor"), { tipo: "elegir_dia", titulo: "Ir al doctor", opciones: [{ dia: "2027-01-11", aviso: null }, { dia: "2027-01-12", aviso: null }] });
  assert.deepEqual(t("En 15 días a las 5 pm cita").opciones, [{ dia: "2027-01-18", aviso: "2027-01-18T23:00:00Z" }, { dia: "2027-01-19", aviso: "2027-01-19T23:00:00Z" }]);
  duda("En 0 días ir", MENSAJES.plazoCero);
  duda("En ocho días a las 7 ir al doctor", MENSAJES.fecha);
});

test("M145 no inventa: sin hora dicha no hay alarma, y lo que se repite o es vago se dice", () => {
  // «en la tarde» sin hora se queda escrito en el título: no se pierde y no se convierte en una hora inventada.
  // (Desde la 0.11.0 la parte del día va al final del título, que se lee mejor: «Ir al banco en la tarde».)
  assert.deepEqual(t("Mañana en la tarde ir al banco"), alta("Ir al banco en la tarde", "2027-01-05"));
  assert.deepEqual(t("Esta noche llamar a Ana"), alta("Esta noche llamar a Ana", DIA));
  assert.deepEqual(t("Recuérdame el viernes ir al dentista"), { tipo: "falta_hora", titulo: "Ir al dentista", dia: "2027-01-08", diaDicho: true });
  for (const f of ["Cada martes salir a correr", "Leer todos los días", "Los viernes ir al gym", "Practicar piano diario"]) duda(f, MENSAJES.repeticion);
  for (const f of ["Limpiar el fin de semana", "La próxima semana llamar a Ana", "Ayer pagar la luz", "Pagar a fin de mes", "En mayo viajar"]) duda(f, MENSAJES.vaga);
  duda("El viernes", MENSAJES.titulo);
});

test("M146 varios pendientes en un dictado: cada uno con su día, hasta diez", () => {
  const dos = entender("El viernes ir al dentista y el sábado comprar pan", AHORA, ZONA);
  assert.deepEqual(dos.partes, [
    { titulo: "Ir al dentista", dia: "2027-01-08", aviso: null, diaDicho: true },
    { titulo: "Comprar pan", dia: "2027-01-09", aviso: null, diaDicho: true },
  ]);
  // La que no dice día hereda el de la anterior.
  assert.deepEqual(entender("Mañana lavar el coche y comprar pan y pagar la luz", AHORA, ZONA).partes.map((p) => p.dia), ["2027-01-05", "2027-01-05", "2027-01-05"]);
  const verbos = ["lavar", "barrer", "planchar", "cocinar", "leer", "correr", "nadar", "pintar", "coser", "podar", "regar"];
  assert.equal(MAXIMO_DE_PARTES, 10);
  assert.equal(entender(verbos.slice(0, 10).join(" y "), AHORA, ZONA).partes.length, 10);
  // Once ya no se parten: se propone como una sola para que la persona decida.
  assert.notEqual(entender(verbos.join(" y "), AHORA, ZONA).tipo, "varias");
});

test("M147 la propuesta enseña las dos lecturas y nunca guarda sola una frase con día o fecha", () => {
  const dictar = (frase, inicio = AHORA, fin = inicio) => {
    const s = recibir(abrirSesion("s", "voz", inicio, ZONA), { sesion: "s", tipo: "final", texto: frase });
    return proponer(s, frase, { ahora: fin, zona: ZONA, fichas: [], metas: [], revisarSiempre: false });
  };
  assert.deepEqual(dictar("En ocho días ir al doctor"), { tipo: "elegir_dia", titulo: "Ir al doctor", opciones: [{ dia: "2027-01-11", aviso: null }, { dia: "2027-01-12", aviso: null }], motivo: "dos_lecturas" });
  assert.equal(dictar("El viernes ir al dentista").tipo, "revisar");
  assert.equal(dictar("Agrega a mis pendientes de hoy pagar el 5 de abril").tipo, "duda", "hoy y el 5 de abril se contradicen");
  // Empezó a dictar el jueves a las 23:59 y terminó el viernes: «el viernes» ya no es el mismo día. Se pregunta.
  const cruce = dictar("El viernes ir al dentista", a("23:59", "2027-01-07"), a("24:01", "2027-01-07"));
  assert.equal(cruce.tipo, "elegir_dia");
  assert.equal(cruce.motivo, "cambio");
  assert.deepEqual(cruce.opciones.map((o) => o.dia), ["2027-01-08", "2027-01-15"]);
});

// --- Correcciones con la voz ---
const REVISAR = { tipo: "revisar", titulo: "Ir al dentista", dia: "2027-01-05", aviso: "2027-01-05T23:00:00Z", coincide: null }; // martes 17:00
const SIN_HORA = { tipo: "revisar", titulo: "Comprar pan", dia: DIA, aviso: null, coincide: null };
const ELEGIR = { tipo: "elegir_hora", titulo: "Correr", dia: "2027-01-05", opciones: [{ hora: "06:00", aviso: "2027-01-05T12:00:00Z" }, { hora: "18:00", aviso: "2027-01-06T00:00:00Z" }] };
const FALTA = { tipo: "falta_hora", titulo: "Llamar a mamá", dia: DIA };
const parte = (titulo, dia = DIA) => ({ titulo, dia, aviso: null, diaDicho: true });
const VARIAS = { tipo: "varias", partes: [parte("Lavar"), parte("Barrer"), parte("Planchar", "2027-01-05")], unida: null };
const c = (p, frase, fichas = []) => corregir(p, frase, AHORA, ZONA, fichas);
const cambio = (p, frase, esperada, dice) => {
  const r = c(p, frase);
  assert.equal(r.tipo, "cambio", `«${frase}»: ${JSON.stringify(r)}`);
  assert.deepEqual(r.propuesta, esperada, frase);
  if (dice) assert.equal(r.dice, dice, frase);
};

test("M150 «no, mejor a las siete»: cambia la hora y conserva el título y el día", () => {
  cambio(REVISAR, "mejor a las 7 de la noche", { ...REVISAR, aviso: "2027-01-06T01:00:00Z" }, "Cambié la hora: 19:00.");
  cambio(REVISAR, "a las 6 pm", { ...REVISAR, aviso: "2027-01-06T00:00:00Z" });
  cambio(REVISAR, "no, ponlo a las 18:30", { ...REVISAR, aviso: "2027-01-06T00:30:00Z" });
  // Sin decir si es de mañana o de tarde, pregunta: no escoge por su cuenta.
  const siete = c(REVISAR, "no, mejor a las siete");
  assert.equal(siete.propuesta.tipo, "elegir_hora");
  assert.deepEqual([siete.propuesta.titulo, siete.propuesta.dia, siete.propuesta.opciones.map((o) => o.hora)], ["Ir al dentista", "2027-01-05", ["07:00", "19:00"]]);
  cambio(SIN_HORA, "a las 5 pm", { ...SIN_HORA, aviso: "2027-01-04T23:00:00Z" });
  cambio(SIN_HORA, "mejor en 20 minutos", { ...SIN_HORA, aviso: "2027-01-04T14:20:00Z" });
  cambio(FALTA, "a las 6 de la tarde", { tipo: "revisar", titulo: "Llamar a mamá", dia: DIA, aviso: "2027-01-05T00:00:00Z", coincide: null });
});

test("M151 «mejor el viernes»: cambia el día y la hora que ya había se queda igual", () => {
  cambio(REVISAR, "mejor el viernes", { ...REVISAR, dia: "2027-01-08", aviso: "2027-01-08T23:00:00Z" }, "Cambié el día: viernes 8 de enero.");
  cambio(REVISAR, "el sábado", { ...REVISAR, dia: "2027-01-09", aviso: "2027-01-09T23:00:00Z" });
  cambio(REVISAR, "cámbialo para el 5 de abril", { ...REVISAR, dia: "2027-04-05", aviso: "2027-04-05T23:00:00Z" });
  cambio(REVISAR, "cámbialo a mañana a las 8 pm", { ...REVISAR, dia: "2027-01-05", aviso: "2027-01-06T02:00:00Z" }, "Cambié a martes 5 de enero, 20:00.");
  cambio(SIN_HORA, "mejor mañana", { ...SIN_HORA, dia: "2027-01-05" });
  cambio(ELEGIR, "mejor el viernes", { ...ELEGIR, dia: "2027-01-08", opciones: [{ hora: "06:00", aviso: "2027-01-08T12:00:00Z" }, { hora: "18:00", aviso: "2027-01-09T00:00:00Z" }] });
  cambio(FALTA, "mejor mañana", { ...FALTA, dia: "2027-01-05" });
  const ocho = c(REVISAR, "mejor en ocho días");
  assert.deepEqual(ocho.propuesta, { tipo: "elegir_dia", titulo: "Ir al dentista", opciones: [{ dia: "2027-01-11", aviso: "2027-01-11T23:00:00Z" }, { dia: "2027-01-12", aviso: "2027-01-12T23:00:00Z" }], motivo: "dos_lecturas" });
});

test("M152 una corrección que no se puede aplicar deja la propuesta como estaba y dice por qué", () => {
  const tarde = { ...REVISAR, dia: "2027-01-05", aviso: "2027-01-05T13:00:00Z" }; // martes 07:00
  // «Mejor hoy» a las 08:00: hoy a las 07:00 ya pasó. No se guarda sin alarma por su cuenta.
  assert.deepEqual(c(tarde, "mejor hoy"), { tipo: "duda", mensaje: "Lunes 4 de enero a las 07:00 ya pasó o no existe. Di también la hora." });
  assert.deepEqual(c(REVISAR, "mejor a las 25"), { tipo: "duda", mensaje: MENSAJES.revisaHora });
  assert.deepEqual(c(SIN_HORA, "mejor a las 7 de la mañana"), { tipo: "duda", mensaje: MENSAJES.yaPaso });
  assert.deepEqual(c(REVISAR, "mejor"), { tipo: "duda", mensaje: MENSAJES_DE_CORRECCION.queCambio });
  assert.deepEqual(c(REVISAR, "mejor cada martes"), { tipo: "duda", mensaje: MENSAJES.repeticion });
  assert.deepEqual(c(REVISAR, "mejor la próxima semana"), { tipo: "duda", mensaje: MENSAJES.vaga });
});

test("M153 descartar, quitar la alarma y guardar con la voz; un «sí» suelto no guarda", () => {
  for (const f of ["descarta", "Descártalo.", "no", "cancela", "mejor no", "olvídalo"]) assert.deepEqual(c(REVISAR, f), { tipo: "descartar" }, f);
  cambio(REVISAR, "sin alarma", { ...REVISAR, aviso: null }, "Quedó sin alarma.");
  cambio(REVISAR, "quítale la alarma", { ...REVISAR, aviso: null });
  cambio(ELEGIR, "sin alarma", { tipo: "revisar", titulo: "Correr", dia: "2027-01-05", aviso: null, coincide: null });
  for (const f of ["guárdalo", "Sí, guárdalo", "guarda", "así está bien"]) assert.deepEqual(c(REVISAR, f), { tipo: "confirmar" }, f);
  assert.deepEqual(c(VARIAS, "guárdalas"), { tipo: "confirmar" });
  for (const f of ["sí", "ok", "va", "listo"]) assert.deepEqual(c(REVISAR, f), { tipo: "duda", mensaje: MENSAJES_DE_CORRECCION.paraGuardar }, f);
  // Sin hora decidida no hay nada que guardar; y un duplicado se confirma con la mano.
  assert.deepEqual(c(ELEGIR, "guárdalo"), { tipo: "duda", mensaje: MENSAJES_DE_CORRECCION.faltaLaHora });
  assert.deepEqual(c(FALTA, "guárdalo"), { tipo: "duda", mensaje: MENSAJES_DE_CORRECCION.faltaLaHora });
  assert.deepEqual(c({ ...REVISAR, coincide: { id: "x", titulo: "Ir al dentista", dia: "2027-01-05", hecha: 0 } }, "guárdalo"), { tipo: "duda", mensaje: MENSAJES_DE_CORRECCION.yaExiste });
});

test("M154 «no, es llamar a Ana»: cambia el título y respeta el día y la hora", () => {
  cambio(REVISAR, "no, es ir al oculista", { ...REVISAR, titulo: "Ir al oculista" }, "Ahora dice «Ir al oculista».");
  cambio(REVISAR, "mejor ir al oculista el jueves", { ...REVISAR, titulo: "Ir al oculista", dia: "2027-01-07", aviso: "2027-01-07T23:00:00Z" });
  cambio(REVISAR, "no, es ir al oculista a las 10 de la mañana", { ...REVISAR, titulo: "Ir al oculista", aviso: "2027-01-05T16:00:00Z" });
  cambio(ELEGIR, "no, es nadar", { ...ELEGIR, titulo: "Nadar" });
  // Sin «no» ni «mejor» por delante es otra frase: la corrección no se la apropia.
  assert.deepEqual(c(REVISAR, "comprar leche"), { tipo: "no_es" });
  assert.deepEqual(c(REVISAR, "el viernes comprar leche"), { tipo: "no_es" });
  assert.deepEqual(c(REVISAR, ""), { tipo: "no_es" });
});

test("M155 varias tareas: quitar una, agregar otra y el tope de diez", () => {
  cambio(VARIAS, "quita la segunda", { tipo: "varias", partes: [parte("Lavar"), parte("Planchar", "2027-01-05")], unida: null }, "Quité «Barrer».");
  cambio(VARIAS, "quita la última", { tipo: "varias", partes: [parte("Lavar"), parte("Barrer")], unida: null });
  cambio(VARIAS, "quita la 1", { tipo: "varias", partes: [parte("Barrer"), parte("Planchar", "2027-01-05")], unida: null });
  assert.deepEqual(c(VARIAS, "quita la séptima"), { tipo: "duda", mensaje: "Solo hay 3 tareas." });
  // Con dos, quitar una deja una sola tarea para revisar.
  cambio({ tipo: "varias", partes: [parte("Lavar"), parte("Barrer")], unida: null }, "quita la primera", { tipo: "revisar", titulo: "Barrer", dia: DIA, aviso: null, coincide: null });
  const mas = c(VARIAS, "y también pagar la luz");
  assert.deepEqual(mas.propuesta.partes.at(-1), { titulo: "Pagar la luz", dia: "2027-01-05", aviso: null, diaDicho: false }, "hereda el día de la anterior");
  assert.equal(mas.dice, "Agregué «Pagar la luz».");
  const deUna = c(SIN_HORA, "también comprar leche el viernes");
  assert.deepEqual(deUna.propuesta.partes, [parte("Comprar pan"), parte("Comprar leche", "2027-01-08")]);
  const diez = { tipo: "varias", partes: Array.from({ length: 10 }, (_, i) => parte("Tarea " + i)), unida: null };
  assert.equal(c(diez, "también una más").tipo, "duda");
  assert.deepEqual(c(VARIAS, "mejor a las siete"), { tipo: "duda", mensaje: MENSAJES_DE_CORRECCION.varias });
  assert.deepEqual(c(REVISAR, "quita la segunda"), { tipo: "duda", mensaje: MENSAJES_DE_CORRECCION.unaSola });
  assert.deepEqual(c(VARIAS, "descarta"), { tipo: "descartar" });
});

test("M156 «¿de mañana o de tarde?» se puede contestar hablando", () => {
  cambio(ELEGIR, "de la tarde", { tipo: "revisar", titulo: "Correr", dia: "2027-01-05", aviso: "2027-01-06T00:00:00Z", coincide: null }, "Quedó a las 18:00.");
  cambio(ELEGIR, "en la mañana", { tipo: "revisar", titulo: "Correr", dia: "2027-01-05", aviso: "2027-01-05T12:00:00Z", coincide: null });
  cambio(ELEGIR, "pm", { tipo: "revisar", titulo: "Correr", dia: "2027-01-05", aviso: "2027-01-06T00:00:00Z", coincide: null });
  // Si la de la mañana ya pasó, solo queda la de la tarde; pedir la otra no la inventa.
  const soloTarde = { ...ELEGIR, opciones: [ELEGIR.opciones[1]] };
  assert.deepEqual(c(soloTarde, "de la mañana"), { tipo: "duda", mensaje: MENSAJES_DE_CORRECCION.esaYaPaso });
});

test("M157 al corregir el día vuelve a avisar si ese pendiente ya existe ahí", () => {
  const yaEsta = { id: "f1", titulo: "ir al dentista", dia: "2027-01-08", hecha: 0 };
  const r = c(REVISAR, "mejor el viernes", [yaEsta]);
  assert.deepEqual(r.propuesta.coincide, yaEsta);
  assert.equal(c(REVISAR, "mejor el sábado", [yaEsta]).propuesta.coincide, null);
});

test("M158 mil correcciones al azar: nunca truena, nunca deja un aviso en el pasado y nunca cambia el título sin «no» o «mejor»", () => {
  let semilla = 20270104;
  const azar = (n) => ((semilla = (semilla * 1103515245 + 12345) % 2147483648), semilla % n);
  const BOLSA = ["no", "mejor", "a las", "siete", "7", "19:30", "pm", "de la noche", "el viernes", "mañana", "hoy", "sin alarma", "quita", "la segunda", "también", "comprar pan", "guárdalo", "descarta", "en ocho días", "el 5 de abril", "25", "cada", "y", "es", "cámbialo a", "en 20 minutos", "la última", "sí", "«hoy»", "🦙"];
  const cuenta = {};
  for (let i = 0; i < 1000; i++) {
    const frase = Array.from({ length: 1 + azar(6) }, () => BOLSA[azar(BOLSA.length)]).join(" ");
    for (const p of [REVISAR, SIN_HORA, ELEGIR, FALTA, VARIAS]) {
      const r = c(p, frase);
      cuenta[r.tipo] = (cuenta[r.tipo] ?? 0) + 1;
      if (r.tipo !== "cambio") continue;
      const n = r.propuesta;
      const avisos = n.tipo === "revisar" ? [n.aviso] : n.tipo === "elegir_hora" ? n.opciones.map((o) => o.aviso) : n.tipo === "elegir_dia" ? n.opciones.map((o) => o.aviso) : n.tipo === "varias" ? n.partes.map((x) => x.aviso) : [];
      for (const aviso of avisos) assert.ok(aviso === null || aviso > AHORA, `«${frase}» dejó un aviso que ya pasó: ${aviso}`);
      if ("titulo" in n && "titulo" in p && n.titulo !== p.titulo) assert.match(frase, /^(no|mejor|es|cámbialo a)\b/, `«${frase}» cambió el título a «${n.titulo}»`);
    }
  }
  assert.ok(cuenta.cambio > 100 && cuenta.duda > 100 && cuenta.no_es > 100, JSON.stringify(cuenta));
});
