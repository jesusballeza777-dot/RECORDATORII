// Lo nuevo de la 0.11.0: la voz que entiende frases de todos los días («gym 6:30», «dentista mañana 10 am»), deduce el
// tipo de cada pendiente, reconoce lo que se repite sin decir «nuevo objetivo», distingue un dato de algo por hacer y
// nunca pierde lo dicho. Todo dentro del teléfono, con reglas a la vista. Solo datos ficticios.
import test from "node:test";
import assert from "node:assert/strict";
import { afinar } from "../nucleo/oido.ts";
import { CLASES, aprendidasDe, claseDe, claseDeFicha, esClase, nombreDeClase, palabrasDe } from "../nucleo/clases.ts";
import { abrirSesion, recibir, proponer } from "../nucleo/captura.ts";
import { corregir } from "../nucleo/correccion.ts";
import { leerApunte, leerHabitoNuevo, objetivoParecido, seRepite } from "../nucleo/dichos.ts";
import { leerOrden, planoAlineado } from "../nucleo/entender.ts";
import { FRASES_DE_EJEMPLO, sugerenciasDeVoz } from "../nucleo/sugerencias.ts";
import { exportar, leerContenido, restaurar } from "../datos/respaldo.ts";
import { VERSION_DEL_ESQUEMA, versionDe } from "../datos/migraciones.ts";
import { ZONA, DIA, a, base, cuenta, ejecutar, historial, leer, preparar, antesDeLa7, SIN_LA_7 } from "./apoyo.mjs";

// El lunes 4 de enero de 2027 a las 2 de la tarde, con tres objetivos vivos.
const HABITOS = [
  { id: "gym", nombre: "Ir al gym" },
  { id: "leer", nombre: "Leer 30 minutos o 10 hojas" },
  { id: "piano", nombre: "Practicar piano" },
];
const MANANA = "2027-01-05";
function dicha(frase, hora = "14:00", extra = {}) {
  let s = abrirSesion("s1", "voz", a(hora), ZONA);
  s = recibir(s, { sesion: "s1", tipo: "final", texto: frase });
  return proponer(s, frase, { ahora: a(hora), zona: ZONA, fichas: [], metas: [], revisarSiempre: false, habitos: HABITOS, ...extra });
}
const falla = (fn, codigo) => assert.throws(fn, (e) => e.codigo === codigo, codigo);

test("M286 el oído acomoda las horas dichas de prisa y no toca lo que no es una hora", () => {
  const casos = [
    ["gym 6:30", "gym a las 6:30"],
    ["6:30 gym", "a las 6:30 gym"],
    ["dentista mañana 10 am", "dentista mañana a las 10 am"],
    ["junta 7pm", "junta a las 7 pm"],
    ["cena 8 de la noche", "cena a las 8 de la noche"],
    ["comida dos y media de la tarde", "comida a las 2 y media de la tarde"],
    ["a las seis treinta junta", "a las 6:30 junta"],
    ["a las siete cuarenta y cinco clase", "a las 7:45 clase"],
    ["Salida con mis amigos a las 7 p. m.", "Salida con mis amigos a las 7 pm"],
    ["pagar 6.30 pm la luz", "pagar a las 6:30 pm la luz"],
    // «19 horas» a secas ya NO se vuelve hora (auditoría de la 0.11.0): «ayuno de 16 horas» o «curso de 20 horas» son
    // duraciones, y convertirlas era inventar una alarma. Para la hora se dice «a las 19 horas» o «19:00».
    ["vuelo 19 horas", "vuelo 19 horas"],
    ["reunión 19:00 hrs", "reunión a las 19:00 horas"],
  ];
  for (const [dicho, queda] of casos) assert.equal(afinar(dicho), queda, dicho);
  // Un número suelto nunca se vuelve hora: ni una cantidad, ni un día del mes, ni una duración, ni un teléfono.
  for (const igual of ["recoger los 15 reportes", "leer 20 páginas", "el 5 de la tarde", "estudiar 2 horas", "en 2 horas llamar", "llamar al 81 1234 5678", "comprar 2:1 de algo a las 5", "a las 6:30 gym", "pagar la luz el 15", "a las seis cinco minutos de estiramiento"])
    assert.equal(afinar(igual), igual, igual);
  // Lo que ya venía bien dicho no cambia: la gramática de siempre lo sigue leyendo igual.
  for (const f of ["El viernes a las 5 de la tarde ir al dentista", "Recuérdame en 20 minutos leer", "Mañana a las seis correr"]) assert.equal(afinar(f), f);
  // Afinar conserva los acentos y las mayúsculas de lo demás.
  assert.equal(afinar("Café con Ángel 5 pm"), "Café con Ángel a las 5 pm");
});

test("M287 cada pendiente sabe de qué tipo es: lo deduce del título y aprende de lo que la persona acomoda", () => {
  const casos = {
    Gym: "ejercicio", "Salir a correr": "ejercicio", "Salida con mis amigos": "personas", "Cena con mi mamá": "personas", "Cumpleaños de Ana": "personas", "Recoger a los niños": "personas",
    Dentista: "salud", "Tomar la pastilla": "salud", "Cita con el doctor": "salud", "Pagar la luz": "dinero", "Llamar al banco": "dinero", "Comprar leche": "compras", "Ir al super": "compras",
    "Junta con Pedro": "trabajo", "Enviar correo a proveedor": "trabajo", "Clase de inglés": "estudio", "Estudiar para el examen": "estudio", "Llevar el carro al taller": "casa", "Sacar la basura": "casa",
    Meditar: "otro", "El cargador": "otro", "": "otro",
  };
  for (const [titulo, clase] of Object.entries(casos)) assert.equal(claseDe(titulo).clase, clase, titulo);
  // Siempre dice por qué, y sin coincidencia no adivina: queda en «General».
  assert.deepEqual(claseDe("Gym"), { clase: "ejercicio", porque: "gym", aprendida: false });
  assert.deepEqual(claseDe("Pagar la luz"), { clase: "dinero", porque: "pagar la", aprendida: false });
  assert.deepEqual(claseDe("Ensayo con la banda"), { clase: "estudio", porque: "ensayo", aprendida: false });
  assert.deepEqual(claseDe("Zumbido"), { clase: "otro", porque: null, aprendida: false });
  // Los números y las palabras vacías no cuentan; las mayúsculas y los acentos tampoco.
  assert.deepEqual(palabrasDe("Ir al GYM a las 6:30 con José"), ["gym", "jose"]);
  assert.equal(claseDe("GIMNASIO").clase, "ejercicio");
  // Lo que la persona acomoda a mano gana, y enseña: la próxima «Banda» ya es de personas.
  const fichas = [{ titulo: "Ensayo con la banda", clase: "personas" }, { titulo: "Gym", clase: null }, { titulo: "Terapia de pareja", clase: "personas" }];
  const aprendidas = aprendidasDe(fichas);
  // (Auditoría de la 0.11.0) Se aprende la palabra que la lista NO conocía —«banda», «pareja»—, no la conocida —«ensayo»,
  // «terapia»—: antes, poner «Comprar foco» en Casa enseñaba que «comprar» es Casa y «Comprar leche» salía mal.
  assert.deepEqual(aprendidas, { banda: "personas", pareja: "personas" });
  assert.deepEqual(claseDe("Foto de la banda", aprendidas), { clase: "personas", porque: "banda", aprendida: true });
  assert.equal(claseDe("Ensayo general", aprendidas).clase, "estudio", "lo que la lista ya sabía no cambia");
  assert.deepEqual(aprendidasDe([{ titulo: "Comprar tornillos para la repisa", clase: "casa" }]), { tornillos: "casa" });
  assert.equal(claseDe("Comprar leche", { tornillos: "casa" }).clase, "compras");
  // Si dos pendientes enseñan lo mismo con tipos distintos, gana el más nuevo, vengan en el orden que vengan.
  const dos = [{ titulo: "Kendo", clase: "estudio", creada: "2027-01-02T10:00:00Z" }, { titulo: "Kendo", clase: "ejercicio", creada: "2027-01-03T10:00:00Z" }];
  assert.deepEqual(aprendidasDe(dos), { kendo: "ejercicio" });
  assert.deepEqual(aprendidasDe([...dos].reverse()), { kendo: "ejercicio" });
  // Palabras que también son nombres internos del lenguaje no rompen nada: son palabras como cualquier otra.
  for (const t of ["Llamar al constructor", "Revisar toString", "Valueof", "Hasownproperty del prototype"]) assert.ok(esClase(claseDe(t, aprendidas).clase), t);
  assert.equal(claseDe("Ver al constructor", aprendidas).clase, "otro");
  assert.deepEqual(aprendidasDe([{ titulo: "Constructor", clase: "casa" }]), { constructor: "casa" });
  assert.equal(claseDe("Pagar al constructor", { constructor: "casa" }).clase, "casa");
  // En un empate manda el verbo con que empieza; y la luz, el agua o el gas solo son Dinero cuando se pagan.
  for (const [t, c] of [["Comprar agua", "compras"], ["Comprar tenis", "compras"], ["Cambiar la luz del baño", "casa"], ["Pagar la luz", "dinero"], ["Pagar el agua", "dinero"], ["Llamar al banco", "dinero"], ["Pedir permiso al jefe", "trabajo"], ["Cita con el abogado", "otro"], ["Cita con la doctora", "salud"], ["Ir por tortillas", "compras"], ["Ir por los niños", "personas"], ["Pasar por la tintorería", "casa"]])
    assert.equal(claseDe(t).clase, c, t);
  // Un pendiente guardado: manda lo elegido; si no hay, lo deducido. Un valor desconocido no cuenta.
  assert.equal(claseDeFicha({ titulo: "Gym", clase: "trabajo" }), "trabajo");
  assert.equal(claseDeFicha({ titulo: "Gym", clase: null }), "ejercicio");
  assert.equal(claseDeFicha({ titulo: "Gym", clase: "inventada" }), "ejercicio");
  // De lo deducido no se aprende nada: solo de lo elegido a mano, y solo si la lista no lo sabía ya.
  assert.deepEqual(aprendidasDe([{ titulo: "Llevar el carro al taller", clase: null }, { titulo: "Gym", clase: "ejercicio" }]), {});
  assert.equal(CLASES.length, 9);
  assert.equal(CLASES.at(-1).clave, "otro");
  assert.ok(esClase("salud") && !esClase("x") && !esClase(null));
  assert.equal(nombreDeClase("otro"), "General");
});

test("M288 frases de todos los días: cada una llega a su lugar, y nunca con una hora o un día inventados", () => {
  const ver = (frase, esperado, hora) => {
    const p = dicha(frase, hora);
    const visto = { tipo: p.tipo, ...("titulo" in p ? { titulo: p.titulo } : {}), ...("dia" in p ? { dia: p.dia } : {}), ...("aviso" in p ? { aviso: p.aviso } : {}), ...("nombre" in p ? { nombre: p.nombre } : {}), ...("texto" in p ? { texto: p.texto } : {}) };
    assert.deepEqual(visto, esperado, frase);
    return p;
  };
  // Los dos ejemplos del dueño.
  const gym = ver("gym 6:30", { tipo: "elegir_hora", titulo: "Gym", dia: DIA });
  assert.deepEqual(gym.opciones.map((o) => o.hora), ["18:30"], "hoy solo queda la de la tarde");
  assert.deepEqual(gym.otroDia, [{ hora: "06:30", aviso: "2027-01-05T12:30:00Z", dia: MANANA }], "y la de la mañana se ofrece para mañana");
  ver("Salida con mis amigos a las 7pm", { tipo: "revisar", titulo: "Salida con mis amigos", dia: DIA, aviso: "2027-01-05T01:00:00Z" });
  // Pendientes con hora dicha de prisa.
  ver("dentista mañana 10 am", { tipo: "revisar", titulo: "Dentista", dia: MANANA, aviso: "2027-01-05T16:00:00Z" });
  ver("cena con mi mamá el viernes 8 de la noche", { tipo: "revisar", titulo: "Cena con mi mamá", dia: "2027-01-08", aviso: "2027-01-09T02:00:00Z" });
  assert.deepEqual(ver("cine con Laura mañana 8:30", { tipo: "elegir_hora", titulo: "Cine con Laura", dia: MANANA }).opciones.map((o) => o.hora), ["08:30", "20:30"]);
  assert.equal(ver("6:30 gym", { tipo: "elegir_hora", titulo: "Gym", dia: DIA }).opciones.length, 1);
  // La intención no es parte del título.
  ver("tengo que llevar el carro al taller el sábado", { tipo: "revisar", titulo: "Llevar el carro al taller", dia: "2027-01-09", aviso: null });
  ver("no olvidar el cargador", { tipo: "revisar", titulo: "El cargador", dia: DIA, aviso: null });
  ver("que no se me olvide comprar tortillas", { tipo: "revisar", titulo: "Comprar tortillas", dia: DIA, aviso: null });
  ver("hoy me toca piano", { tipo: "revisar", titulo: "Piano", dia: DIA, aviso: null });
  ver("necesito llamar al banco", { tipo: "revisar", titulo: "Llamar al banco", dia: DIA, aviso: null });
  ver("mañana en la mañana correr", { tipo: "revisar", titulo: "Correr en la mañana", dia: MANANA, aviso: null });
  // Lo que se repite va como objetivo (siempre pasa por su formulario).
  ver("todos los lunes pagar la renta", { tipo: "habito_nuevo", nombre: "Pagar la renta" });
  const ingles = ver("cada martes y jueves clase de inglés a las 7 de la tarde", { tipo: "habito_nuevo", nombre: "Clase de inglés" });
  assert.deepEqual([ingles.ritmo, ingles.veces, ingles.dias, ingles.hora], ["semanal", 2, [2, 4], "19:00"]);
  const gimnasio = ver("gimnasio lunes miércoles y viernes 7 am", { tipo: "habito_nuevo", nombre: "Gimnasio" });
  assert.deepEqual([gimnasio.dias, gimnasio.hora], [[1, 3, 5], "07:00"]);
  assert.deepEqual([ver("quiero leer 20 páginas diarias", { tipo: "habito_nuevo", nombre: "Leer 20 páginas" }).ritmo], ["diario"]);
  // Notas: con «idea» se guarda al dictarla; un dato suelto se propone como nota pero se revisa.
  assert.equal(ver("idea: hacer un pastel para el cumple de Ana", { tipo: "apunte", texto: "Hacer un pastel para el cumple de Ana" }).directa, true);
  assert.equal(ver("el wifi de la oficina es casa123", { tipo: "apunte", texto: "El wifi de la oficina es casa123" }).directa, false);
  // Lo de siempre sigue igual.
  ver("comprar leche", { tipo: "revisar", titulo: "Comprar leche", dia: DIA, aviso: null });
  ver("pagar la luz el 15", { tipo: "revisar", titulo: "Pagar la luz", dia: "2027-01-15", aviso: null });
  ver("recuérdame tomar la pastilla a las 9 de la noche", { tipo: "revisar", titulo: "Tomar la pastilla", dia: DIA, aviso: "2027-01-05T03:00:00Z" });
  assert.equal(dicha("ya fui al gym").tipo, "marca");
  assert.equal(dicha("ir al super y luego pasar por la tintorería").tipo, "varias");
  // Sin qué hacer no hay nada que guardar: se dice, no se inventa.
  assert.equal(dicha("el viernes").tipo, "duda");
  // Ninguna propuesta trae un aviso que no se haya dicho.
  for (const f of ["comprar leche", "llamar al banco", "meditar", "cumpleaños de Ana el 3 de marzo", "recoger los 15 reportes"]) assert.equal(dicha(f).aviso, null, f);
});

test("M289 lo que se repite se reconoce sin decir «nuevo objetivo»; dos fechas sueltas no son un ritmo", () => {
  const si = ["cada martes salir a correr", "leer todos los dias", "los viernes ir al gym", "practicar piano diario", "ir al gym 4 veces por semana", "trabajar de lunes a viernes", "lunes miercoles y viernes gimnasio", "los sabados lavar el carro", "todas las noches meditar", "cada semana llamar a mi abuela", "todos los domingos comida familiar"];
  for (const f of si) assert.equal(seRepite(f), true, f);
  const no = ["el lunes y el martes junta", "llamar a mama el lunes", "escribir en mi diario", "comprar el diario", "ir al gym", "el viernes a las 5 dentista", "llamar a domingo", "cada quien su cuenta"];
  for (const f of no) assert.equal(seRepite(f), false, f);
  const C = { ahora: a("14:00"), zona: ZONA };
  const h = (f) => leerHabitoNuevo(f, C);
  assert.deepEqual([h("Los sábados lavar el carro").nombre, h("Los sábados lavar el carro").dias], ["Lavar el carro", [6]]);
  assert.deepEqual([h("Cada semana llamar a mi abuela").ritmo, h("Cada semana llamar a mi abuela").veces, h("Cada semana llamar a mi abuela").nombre], ["semanal", 1, "Llamar a mi abuela"]);
  assert.deepEqual([h("Todas las noches meditar").ritmo, h("Todas las noches meditar").nombre], ["diario", "Meditar"]);
  assert.deepEqual([h("Tengo que ir al gym 4 veces por semana").nombre, h("Tengo que ir al gym 4 veces por semana").veces], ["Ir al gym", 4]);
  assert.equal(h("Escribir en mi diario"), null, "«mi diario» es un cuaderno");
  assert.equal(h("El lunes y el martes junta"), null);
  // Con «nuevo objetivo» todo sigue como antes.
  assert.deepEqual([h("Nuevo objetivo leer todos los días").ritmo, h("Nuevo objetivo leer todos los días").nombre], ["diario", "Leer"]);
  // Forzado como pendiente («no, es un pendiente»), la repetición se explica en vez de guardarse a medias.
  const forzado = proponer(abrirSesion("s", "teclado", a("14:00"), ZONA), "cada martes salir a correr", { ahora: a("14:00"), zona: ZONA, fichas: [], metas: [], revisarSiempre: false, habitos: [], soloPendiente: true });
  assert.equal(forzado.tipo, "duda");
  assert.match(forzado.mensaje, /objetivo/);
});

test("M290 la estructura 6 agrega el tipo del pendiente sin tocar nada; se guarda solo lo elegido a mano y un respaldo de la 5 se restaura", () => {
  const b = base();
  assert.equal(versionDe(b), VERSION_DEL_ESQUEMA);
  ejecutar(b, "f1", { tipo: "alta", titulo: "Gym", dia: DIA, aviso: null, meta: null, origen: "voz", zona: ZONA }, a("07:00"));
  ejecutar(b, "f2", { tipo: "alta", titulo: "Ensayo con la banda", dia: DIA, aviso: null, meta: null, origen: "voz", zona: ZONA, clase: "personas" }, a("07:01"));
  const de = (id) => leer(b).fichas.find((f) => f.id === id);
  assert.equal(de("f1").clase, null, "sin elegir, no se guarda nada: se deduce");
  assert.equal(de("f2").clase, "personas");
  assert.equal(JSON.parse(historial(b, "orden='f2'")[0].despues).clase, "personas", "queda en el historial");
  // Repetir la misma orden no duplica; con otro tipo es una orden distinta y se rechaza.
  assert.equal(ejecutar(b, "f2", { tipo: "alta", titulo: "Ensayo con la banda", dia: DIA, aviso: null, meta: null, origen: "voz", zona: ZONA, clase: "personas" }, a("07:02")).repetida, true);
  assert.equal(cuenta(b, "ficha"), 2);
  falla(() => ejecutar(b, "f3", { tipo: "alta", titulo: "Algo", dia: DIA, aviso: null, meta: null, clase: "inventada" }, a("07:03")), "invalida");
  assert.equal(cuenta(b, "ficha"), 2, "un tipo que no existe no guarda nada");
  // Cambiarlo a mano: pasa por la orden de editar, deja historial y se puede volver a «que se deduzca».
  const antes = cuenta(b, "historial");
  ejecutar(b, "e1", { tipo: "editar", id: "f1", visto: { clase: null }, cambios: { clase: "salud" } }, a("07:05"));
  assert.equal(de("f1").clase, "salud");
  assert.deepEqual([JSON.parse(historial(b, "orden='e1'")[0].antes), JSON.parse(historial(b, "orden='e1'")[0].despues)], [{ clase: null }, { clase: "salud" }]);
  ejecutar(b, "e2", { tipo: "editar", id: "f1", visto: { clase: "salud" }, cambios: { clase: null } }, a("07:06"));
  assert.equal(de("f1").clase, null);
  assert.equal(cuenta(b, "historial"), antes + 2);
  falla(() => ejecutar(b, "e3", { tipo: "editar", id: "f1", visto: { clase: null }, cambios: { clase: "x" } }, a("07:07")), "invalida");
  // Otra pantalla lo cambió mientras tanto: no se pisa.
  ejecutar(b, "e4", { tipo: "editar", id: "f1", visto: { clase: null }, cambios: { clase: "casa" } }, a("07:08"));
  falla(() => ejecutar(b, "e5", { tipo: "editar", id: "f1", visto: { clase: null }, cambios: { clase: "dinero" } }, a("07:09")), "conflicto");
  assert.equal(de("f1").clase, "casa");

  // De la 5 a la 6: la base como la escribía la 0.10.0 sube sin cambiar una sola fila y deja un renglón.
  const vieja = base();
  ejecutar(vieja, "v1", { tipo: "alta", titulo: "Llamar a mamá", dia: DIA, aviso: a("18:00"), meta: null, origen: "teclado", zona: ZONA }, a("07:00"));
  vieja.execSync(SIN_LA_7 + "ALTER TABLE ficha DROP COLUMN clase; PRAGMA user_version=5;");
  const foto = () => JSON.stringify(vieja.getAllSync("SELECT * FROM ficha ORDER BY rowid").map(({ clase, ...f }) => f));
  const previa = { ficha: foto(), historial: JSON.stringify(historial(vieja)) };
  // Desde la 0.12.0 la subida sigue de largo hasta la 7 (la biblioteca y el asistente), que solo agrega: por eso hay dos renglones y el historial gana dos columnas vacías.
  assert.deepEqual(preparar(vieja, a("08:00")), { de: 5, a: VERSION_DEL_ESQUEMA });
  assert.equal(foto(), previa.ficha);
  assert.equal(JSON.stringify(historial(vieja).slice(0, -2).map(({ papel, recuerdo, ...h }) => h)), previa.historial);
  assert.deepEqual(historial(vieja, "tipo='migracion'").map((m) => [m.orden, m.origen]), [["migracion:6", "sistema"], ["migracion:7", "sistema"]]);
  assert.deepEqual(preparar(vieja, a("08:05")), { de: VERSION_DEL_ESQUEMA, a: VERSION_DEL_ESQUEMA }, "repetirla no hace nada");
  assert.equal(leer(vieja).fichas[0].clase, null);
  // Una base nueva y vacía no anota ninguna actualización.
  assert.equal(cuenta(base(), "historial", "tipo='migracion'"), 0);

  // Un respaldo de la 0.10.0 (estructura 5, sin la columna) se restaura; el de ahora lleva el tipo elegido.
  const actual = exportar(b, a("09:00"), ZONA, "0.11.0");
  assert.equal(actual.esquema, VERSION_DEL_ESQUEMA);
  const viejo = antesDeLa7(JSON.parse(JSON.stringify({ ...actual, esquema: 5, app: "0.10.0" })));
  for (const f of viejo.tablas.ficha) delete f.clase;
  const leido = leerContenido(JSON.stringify(viejo));
  assert.equal(leido.esquema, VERSION_DEL_ESQUEMA);
  const destino = base();
  restaurar(destino, leido, a("09:10"));
  assert.deepEqual(leer(destino).fichas.map((f) => [f.titulo, f.clase]).sort(), [["Ensayo con la banda", null], ["Gym", null]]);
  const otro = base();
  restaurar(otro, leerContenido(JSON.stringify(actual)), a("09:20"));
  assert.deepEqual(leer(otro).fichas.map((f) => [f.titulo, f.clase]).sort(), [["Ensayo con la banda", "personas"], ["Gym", "casa"]]);
});

test("M291 una hora que hoy ya pasó no se rechaza ni se cambia sola: se pregunta si es para mañana", () => {
  // A las 2 de la tarde, «gym 6:30»: hoy en la tarde o mañana temprano.
  const tarde = dicha("gym 6:30", "14:00");
  assert.deepEqual([tarde.tipo, tarde.dia, tarde.opciones.map((o) => o.hora), tarde.otroDia.map((o) => [o.dia, o.hora]), tarde.yaPaso], ["elegir_hora", DIA, ["18:30"], [[MANANA, "06:30"]], undefined]);
  // A las 8 de la noche ya no queda ninguna hoy: solo se ofrece mañana, y se dice.
  const noche = dicha("gym 6:30", "20:00");
  assert.deepEqual([noche.tipo, noche.dia, noche.opciones.map((o) => o.hora), noche.yaPaso], ["elegir_hora", MANANA, ["06:30", "18:30"], true]);
  // Con la hora completa («a las 10 am») dicha a mediodía: una sola opción, mañana, y también se pregunta.
  const clara = dicha("dentista 10 am", "12:00");
  assert.deepEqual([clara.tipo, clara.dia, clara.opciones, clara.yaPaso], ["elegir_hora", MANANA, [{ hora: "10:00", aviso: "2027-01-05T16:00:00Z" }], true]);
  // Temprano caben las dos hoy: no hace falta ofrecer mañana.
  const temprano = dicha("gym 6:30", "05:00");
  assert.deepEqual([temprano.opciones.map((o) => o.hora), temprano.otroDia], [["06:30", "18:30"], undefined]);
  // Si la persona SÍ dijo el día, no se le ofrece otro: «hoy a las 10 am» a mediodía ya pasó, y se dice.
  assert.equal(dicha("hoy dentista a las 10 am", "12:00").tipo, "duda");
  assert.equal(dicha("mañana gym 6:30", "14:00").otroDia, undefined);
  // La corrección por voz también entiende la hora dicha de prisa.
  const base0 = { tipo: "revisar", titulo: "Gym", dia: DIA, aviso: null, coincide: null };
  const c = corregir(base0, "mejor 7 pm", a("14:00"), ZONA);
  assert.deepEqual([c.tipo, c.propuesta?.aviso], ["cambio", "2027-01-05T01:00:00Z"]);
});

test("M292 una nota no necesita la palabra «nota»; un dato se propone como nota, pero lo que tiene fecha es un pendiente", () => {
  for (const [f, texto] of [["Idea: regalo para mamá", "Regalo para mamá"], ["Dato: el plomero cobra 500", "El plomero cobra 500"], ["Ojo, la llave está bajo la maceta", "La llave está bajo la maceta"], ["Para recordar: talla 28", "Talla 28"], ["Nota: comprar foco", "Comprar foco"]])
    assert.deepEqual(leerApunte(f), { tipo: "apunte", texto }, f);
  for (const f of ["El wifi de la oficina es casa123", "La clave del portón es 4521", "Mi talla de zapato es 27", "El plomero cobra 500 pesos", "La farmacia queda en Juárez 12"])
    assert.deepEqual(leerApunte(f), { tipo: "apunte", texto: f, dudosa: true }, f);
  // Con día u hora es algo por hacer, no un dato. Y una acción tampoco es un dato.
  for (const f of ["La junta es a las 5", "La cena es el viernes", "El examen es mañana", "Comprar leche", "Ideas para el proyecto", "Llamar a mamá", "El viernes"]) assert.equal(leerApunte(f), null, f);
  // Un dato nunca se guarda sin revisar, ni dictado completo; «idea: …» sí (se puede deshacer).
  assert.equal(dicha("El wifi de la oficina es casa123").directa, false);
  assert.equal(dicha("Idea: regalo para mamá").directa, true);
  assert.equal(dicha("Idea: regalo para mamá", "14:00", { revisarSiempre: true }).directa, false);
});

test("M293 «Prueba decir…»: tres frases, primero lo que todavía no se usa, y rotan", () => {
  const nada = { pendientes: 0, conAviso: 0, notas: 0, objetivos: 0, marcas: 0, metas: 0 };
  const uno = sugerenciasDeVoz(nada, 0);
  assert.equal(uno.length, 3);
  assert.deepEqual(uno, ["Gym 6:30", "Cada martes y jueves clase de inglés a las 7 de la tarde", "Idea: regalo para mamá"]);
  assert.ok(!sugerenciasDeVoz(nada, 0, 50).includes("Ya fui al gym"), "sin objetivos no se propone marcar uno");
  assert.ok(sugerenciasDeVoz({ ...nada, objetivos: 1 }, 0, 50).includes("Ya fui al gym"));
  // Lo que ya se usa deja su lugar a lo que falta por conocer.
  const usa = sugerenciasDeVoz({ ...nada, conAviso: 3, pendientes: 4, notas: 1, objetivos: 2, marcas: 5 }, 0);
  assert.ok(!usa.includes("Gym 6:30") && !usa.includes("Idea: regalo para mamá"), usa.join());
  // Rota con el turno y nunca repite dentro de la misma tanda.
  assert.notDeepEqual(sugerenciasDeVoz(nada, 1), uno);
  for (let t = 0; t < 40; t++) assert.equal(new Set(sugerenciasDeVoz(nada, t)).size, 3);
  // Cada frase de ejemplo se entiende de verdad: ninguna termina en «no entendí».
  for (const f of FRASES_DE_EJEMPLO) assert.notEqual(dicha(f, "09:00").tipo, "duda", f);
});

test("M294 «gym 6:30» reconoce a tu objetivo «Ir al gym»; si dos se parecen, no adivina", () => {
  assert.equal(objetivoParecido("Gym", HABITOS), "gym");
  assert.equal(objetivoParecido("Ir al gimnasio", [{ id: "g", nombre: "Ir al gimnasio" }]), "g");
  assert.equal(objetivoParecido("Piano", HABITOS), "piano");
  assert.equal(objetivoParecido("Gym con Pedro", HABITOS), null, "dice algo más que el objetivo");
  assert.equal(objetivoParecido("Comprar leche", HABITOS), null);
  assert.equal(objetivoParecido("Leer", [...HABITOS, { id: "l2", nombre: "Leer el periódico" }]), null, "dos se parecen: no elige");
  assert.equal(objetivoParecido("", HABITOS), null);
  // Las intenciones se quitan del título sin llevarse lo demás.
  const t = (f) => leerOrden(f, a("14:00"), ZONA).titulo;
  assert.deepEqual([t("Tengo junta con el cliente"), t("Hay que regar las plantas"), t("Voy a correr"), t("Toca pagar el gas"), t("Acuérdame de llamar a Luis")], ["Junta con el cliente", "Regar las plantas", "Correr", "Pagar el gas", "Llamar a Luis"]);
  // …pero un título que solo es la intención no se vacía, y lo que empieza parecido no se corta.
  assert.equal(t("Tocar la guitarra"), "Tocar la guitarra");
  assert.equal(t("Necesitos varios"), "Necesitos varios");
  assert.equal(planoAlineado("Café").length, "Café".length);
});
