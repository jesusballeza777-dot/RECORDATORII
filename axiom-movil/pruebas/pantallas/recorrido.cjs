// Recorridos de pantalla sobre la vista previa en navegador (dist-web). Datos ficticios; micrófono, avisos y calendario simulados.
// Uso: npm run previa && npm run pantallas
// Prueba las pantallas y su unión con las reglas. NO prueba el micrófono real, las notificaciones reales ni el APK.
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const RAIZ = path.join(__dirname, "..", "..", "dist-web");
const FOTOS = path.join(__dirname, "..", "..", "evidencia", "pantallas");
const LUNES_8AM = "2027-01-04T14:00:00Z"; // 08:00 en Monterrey
const FRASE = "Agrega a mis pendientes de hoy llamar a mamá";
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".ttf": "font/ttf", ".png": "image/png" };

if (!fs.existsSync(path.join(RAIZ, "index.html"))) {
  console.error("Falta la vista previa. Ejecuta primero: npm run previa");
  process.exit(2);
}
fs.mkdirSync(FOTOS, { recursive: true });

const servidor = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split("?")[0]);
  if (p === "/") p = "/index.html";
  if (p === "/favicon.ico") {
    r.writeHead(204); // la vista previa no trae icono; no es un error de la app
    return r.end();
  }
  const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) {
    r.writeHead(404);
    return r.end();
  }
  r.writeHead(200, { "content-type": TIPOS[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
});

const casos = [];
const caso = (nombre, fn, opciones = {}) => casos.push({ nombre, fn, opciones });

/** Espera a que la pantalla diga (o deje de decir) un texto. */
async function dice(pg, texto, si = true) {
  try {
    await pg.waitForFunction(([t, s]) => document.body.innerText.includes(t) === s, [texto, si], { timeout: 6000 });
  } catch {
    const visto = (await pg.locator("body").innerText()).replace(/\n+/g, " | ").slice(0, 700);
    throw new Error(`${si ? "No apareció" : "Seguía en pantalla"} «${texto}». Pantalla: ${visto}`);
  }
}
const noDice = (pg, texto) => dice(pg, texto, false);
const igual = (a, b, que) => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${que}: esperaba ${JSON.stringify(b)} y hubo ${JSON.stringify(a)}`);
};
/** Toca una pieza por su identificador. Si no se puede, el error dice cuál era y qué había en pantalla. */
const toca = async (pg, id) => {
  try {
    await pg.getByTestId(id).first().click();
  } catch (e) {
    const visto = (await pg.locator("body").innerText().catch(() => "")).replace(/\n+/g, " | ").slice(0, 500);
    throw new Error(`No pude tocar «${id}»: ${String(e.message).split("\n")[0]} Pantalla: ${visto}`);
  }
};
const escribe = (pg, id, texto) => pg.getByTestId(id).first().fill(texto);
/** Espera a que termine la entrada de la pantalla (unos 320 ms) para que la foto no salga a medio aparecer. */
const foto = async (pg, nombre) => {
  await pg.waitForTimeout(500);
  await pg.screenshot({ path: path.join(FOTOS, nombre + ".png") });
};
/** Toca el micrófono y simula lo que entregaría el reconocimiento de voz. */
async function dicta(pg, frase, opciones = {}) {
  await toca(pg, "pestana-Voz");
  await toca(pg, "microfono");
  await dice(pg, "Escuchando");
  const entro = await pg.evaluate(([f, o]) => window.axiom.decir(f, o), [frase, opciones]);
  if (!entro) throw new Error("El micrófono simulado no tenía sesión abierta");
}
const telefono = (pg) => pg.evaluate(() => window.axiom.telefono());
const cuantas = (pg, titulo) => pg.getByTestId(`ficha-${titulo}`).count();
/** Espera a que la etiqueta (la que lee el lector de pantalla) de una pieza cumpla una condición. */
async function etiqueta(pg, id, texto, modo = "igual") {
  try {
    await pg.waitForFunction(([i, t, m]) => { const e = document.querySelector(`[data-testid="${i}"]`); const l = e?.getAttribute("aria-label") ?? ""; return m === "empieza" ? l.startsWith(t) : l === t; }, [id, texto, modo], { timeout: 6000 });
  } catch {
    const hay = await pg.evaluate((i) => document.querySelector(`[data-testid="${i}"]`)?.getAttribute("aria-label") ?? "(no está en pantalla)", id);
    throw new Error(`«${id}» debía decir «${texto}» y dice «${hay}»`);
  }
}
/** La cifra del día en el encabezado de Hoy («1 de 3»). Desde la 0.8.0 cuenta los pendientes de hoy y los hábitos que tocan hoy. */
const cuenta = (pg, texto) => etiqueta(pg, "plan-del-dia", `${texto} ${texto.endsWith(" de 1") ? "cumplida" : "cumplidas"} hoy.`, "empieza");
/** Los hábitos de hoy, en sus círculos: «0 de 6». */
const habitosDeHoy = (pg, texto) => etiqueta(pg, "habitos-de-hoy", "Hábitos de hoy: " + texto);
/** Hábitos, notas y reportes se abren desde Ajustes: Hoy ya no trae atajos (0.8.0). */
const abre = async (pg, cual) => {
  await toca(pg, "ajustes");
  await toca(pg, "abrir-" + cual);
};
/** Escribir un pendiente con el teclado: el botón + vive en Agenda, Metas y Logros; Hoy ya no lo trae (0.8.0). */
const nuevoConTeclado = async (pg) => {
  await toca(pg, "pestana-Agenda");
  await toca(pg, "nuevo");
};
/** Lo que dice una pieza de la pantalla. */
const textoDe = (pg, id) => pg.getByTestId(id).first().innerText();
/**
 * Lo que Nemi entendió, en sus fichas. Hasta la 0.10.0 era un renglón («Mañana · Aviso 18:00»); desde la 0.11.0 son
 * fichas que se corrigen con un toque, así que se lee cada una. Espera a que digan lo esperado.
 */
async function entendio(pg, dia, hora) {
  try {
    await pg.waitForFunction(([d, h]) => { const t = (i) => document.querySelector(`[data-testid="${i}"]`)?.innerText.trim(); return t("entendi-dia") === d && t("entendi-hora") === h; }, [dia, hora], { timeout: 6000 });
  } catch {
    throw new Error(`Las fichas de «Entendí» debían decir «${dia}» y «${hora}», y dicen «${await textoDe(pg, "entendi-dia").catch(() => "?")}» y «${await textoDe(pg, "entendi-hora").catch(() => "?")}»`);
  }
}

// ---------------------------------------------------------------------------------------------------------------------

caso("P01 dictar «Agrega a mis pendientes de hoy llamar a mamá» → «Guardado en Hoy · Llamar a mamá» con Deshacer", async (abrir) => {
  const pg = await abrir();
  await dice(pg, "Planea tu día");
  await foto(pg, "01-hoy-vacio");
  await toca(pg, "pestana-Voz");
  await foto(pg, "02-voz");
  await toca(pg, "microfono");
  await pg.evaluate(() => window.axiom.parcial("Agrega a mis pendientes de hoy llamar"));
  await dice(pg, "Agrega a mis pendientes de hoy llamar");
  await foto(pg, "03-voz-escuchando");
  igual(await cuantas(pg, "Llamar a mamá"), 0, "un parcial no guarda nada");
  await pg.evaluate((f) => window.axiom.decir(f), FRASE);
  await dice(pg, "Guardado en Hoy · Llamar a mamá");
  await dice(pg, "Deshacer");
  await cuenta(pg, "0 de 1");
  await dice(pg, "Te queda una para hoy");
  // Es «lo que sigue», y no se le inventó ninguna hora.
  if (/\d\d:\d\d/.test(await textoDe(pg, "lo-que-sigue"))) throw new Error("Se inventó una hora para un pendiente dictado sin hora");
  igual(await cuantas(pg, "Llamar a mamá"), 1, "una sola tarea");
  await foto(pg, "04-guardado-en-hoy");
});

caso("P02 Deshacer quita la tarea de Hoy, queda en Cancelados con su motivo y se puede recuperar", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, FRASE);
  await dice(pg, "Guardado en Hoy · Llamar a mamá");
  await toca(pg, "mensaje-accion");
  await dice(pg, "Planea tu día");
  igual(await cuantas(pg, "Llamar a mamá"), 0, "ya no está en Hoy");
  await toca(pg, "ajustes");
  await toca(pg, "abrir-canceladas");
  await dice(pg, "Motivo: Captura deshecha");
  await pg.getByText("Llamar a mamá").first().click();
  await dice(pg, "Se deshizo la captura");
  await dice(pg, "Se creó por voz");
  await foto(pg, "05-cancelada-con-historial");
  await toca(pg, "ficha-recuperar");
  await dice(pg, "Se recuperó");
  await toca(pg, "pestana-Hoy");
  igual(await cuantas(pg, "Llamar a mamá"), 1, "volvió a Hoy");
});

caso("P03 parciales + dos finales + un resultado tardío de la sesión anterior: una sola tarea", async (abrir) => {
  const pg = await abrir();
  await toca(pg, "pestana-Voz");
  await toca(pg, "microfono");
  const vieja = await pg.evaluate(() => window.axiom.previa.sesion);
  await pg.evaluate(([f]) => window.axiom.decir(f, { parciales: ["Agrega", "Agrega a mis pendientes"], finales: 2 }), [FRASE]);
  await dice(pg, "Guardado en Hoy · Llamar a mamá");
  igual(await cuantas(pg, "Llamar a mamá"), 1, "dos finales, una tarea");
  // Un resultado que llega tarde, con la identidad de la sesión que ya terminó, no puede crear nada.
  await toca(pg, "pestana-Voz");
  await pg.evaluate(([s]) => window.axiom.decir("Agrega a mis pendientes de hoy comprar pan", { sesion: s }), [vieja]);
  await toca(pg, "pestana-Hoy");
  await cuenta(pg, "0 de 1");
  igual(await cuantas(pg, "Comprar pan"), 0, "el resultado tardío se ignoró");
});

caso("P04 el mismo dictado en otra sesión avisa «Ya tienes…» y solo crea la segunda si se pide", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, FRASE);
  await dice(pg, "Guardado en Hoy · Llamar a mamá");
  await dicta(pg, FRASE);
  await dice(pg, "Ya tienes «Llamar a mamá» para hoy");
  await foto(pg, "06-coincidencia");
  await toca(pg, "pestana-Hoy");
  igual(await cuantas(pg, "Llamar a mamá"), 1, "no se guardó sola");
  await dicta(pg, FRASE);
  await dice(pg, "Crear otra igual");
  await toca(pg, "previa-guardar");
  await cuenta(pg, "0 de 2");
  igual(await cuantas(pg, "Llamar a mamá"), 2, "ahora sí hay dos");
  await toca(pg, "mensaje-accion"); // Deshacer afecta solo a la segunda
  await cuenta(pg, "0 de 1");
});

caso("P05 «Mañana a las seis correr» ofrece 06:00 y 18:00; el aviso queda «programado» solo cuando el teléfono lo confirma", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, "Mañana a las seis correr");
  await dice(pg, "¿A qué hora?");
  await dice(pg, "06:00");
  await dice(pg, "18:00");
  await foto(pg, "07-elegir-hora");
  await toca(pg, "hora-18:00");
  await entendio(pg, "Mañana", "Aviso 18:00");
  await toca(pg, "previa-guardar");
  await dice(pg, "Guardado en Mañana · Correr");
  await dice(pg, "Mañana · Aviso programado · 18:00");
  const t = await telefono(pg);
  igual(Object.values(t).map((x) => [x.instante, x.titulo]), [["2027-01-06T00:00:00Z", "Nemi"]], "un aviso, a las 18:00 de mañana y sin mostrar el título");
});

caso("P06 tocar el título abre la ficha; el círculo es lo único que completa", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, FRASE);
  await dice(pg, "Guardado en Hoy · Llamar a mamá");
  await toca(pg, "ficha-Llamar a mamá-abrir");
  await dice(pg, "Día planeado");
  await dice(pg, "Se creó por voz");
  await foto(pg, "08-ficha");
  await toca(pg, "regresar");
  await cuenta(pg, "0 de 1"); // abrirla no la completó
  await toca(pg, "ficha-Llamar a mamá-marcar");
  await dice(pg, "Completada · Llamar a mamá");
  await cuenta(pg, "1 de 1");
  await dice(pg, "Cumpliste todo lo de hoy");
  await dice(pg, "Nada pendiente por hoy");
  await foto(pg, "09-dia-completo");
  await toca(pg, "mensaje-accion");
  await cuenta(pg, "0 de 1");
});

caso("P07 en la ficha: editar, poner aviso, cambiar de día, cancelar con motivo; todo queda en el historial", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, FRASE);
  await dice(pg, "Guardado en Hoy");
  await toca(pg, "ficha-Llamar a mamá-abrir");
  await toca(pg, "ficha-editar");
  await escribe(pg, "editar-titulo", "Llamar a mamá y a papá");
  await escribe(pg, "editar-paso", "Preguntar por el viaje");
  await toca(pg, "editar-guardar");
  await dice(pg, "Título: «Llamar a mamá» → «Llamar a mamá y a papá»");
  await toca(pg, "ficha-poner-aviso");
  await escribe(pg, "campo-hora", "18:30");
  await toca(pg, "aviso-guardar");
  await dice(pg, "Aviso programado · 18:30");
  await toca(pg, "ficha-cambiar-dia");
  await dice(pg, "¿Qué hago con él?");
  await foto(pg, "10-mover-con-aviso");
  await toca(pg, "dia-guardar");
  await dice(pg, "Pasó de lun 4 ene a mar 5 ene · aviso: mañana 18:30");
  igual(Object.values(await telefono(pg)).map((x) => x.instante), ["2027-01-06T00:30:00Z"], "solo queda el aviso nuevo");
  await toca(pg, "ficha-cancelar");
  await toca(pg, "cancelar-guardar");
  await dice(pg, "Escribe por qué la cancelas");
  await escribe(pg, "cancelar-motivo", "Ya hablamos ayer");
  await toca(pg, "cancelar-guardar");
  await dice(pg, "Cancelada · Llamar a mamá y a papá");
  igual(await telefono(pg), {}, "cancelar retira el aviso");
});

caso("P08 micrófono sin permiso: lo dice, el teclado sigue sirviendo y nada se guarda sin revisar", async (abrir) => {
  const pg = await abrir("voz=sin_permiso");
  await toca(pg, "pestana-Voz");
  await toca(pg, "microfono");
  await dice(pg, "No hay permiso para usar el micrófono");
  await foto(pg, "11-sin-microfono");
  await escribe(pg, "voz-texto", FRASE);
  await toca(pg, "voz-analizar");
  await dice(pg, "Revisa antes de guardar");
  await toca(pg, "previa-guardar");
  await dice(pg, "Guardado en Hoy · Llamar a mamá");
  await toca(pg, "ficha-Llamar a mamá-abrir");
  await dice(pg, "Se creó con el teclado");
});

caso("P09 «Revisar siempre antes de guardar»: el dictado directo ya no se guarda solo", async (abrir) => {
  const pg = await abrir();
  await toca(pg, "pestana-Voz");
  await toca(pg, "revisar-siempre");
  await dice(pg, "Nada se guarda sin que lo confirmes");
  await toca(pg, "microfono");
  await pg.evaluate((f) => window.axiom.decir(f), FRASE);
  await dice(pg, "Revisa antes de guardar");
  await toca(pg, "pestana-Hoy");
  await dice(pg, "Planea tu día");
});

caso("P10 varias tareas en una frase: se revisan por separado", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, FRASE + " y comprar café");
  await dice(pg, "Entendí 2 tareas");
  await foto(pg, "12-varias");
  await toca(pg, "varias-guardar");
  await dice(pg, "Guardadas 2 tareas");
  igual([await cuantas(pg, "Llamar a mamá"), await cuantas(pg, "Comprar café")], [1, 1], "dos tareas separadas");
});

caso("P11 metas: 120 de 240 es 50 %; «Leí 10 páginas más» suma una sola vez; corregir a 110 da 45 % y apaga el logro de 50 %", async (abrir) => {
  const pg = await abrir();
  await toca(pg, "pestana-Metas");
  await toca(pg, "crear-meta");
  await escribe(pg, "meta-nombre", "Leer Pedro Páramo");
  await escribe(pg, "meta-unidad", "páginas");
  await escribe(pg, "meta-fin", "240");
  await escribe(pg, "meta-corte", "2027-03-15");
  await toca(pg, "meta-guardar");
  await dice(pg, "Sin datos · objetivo 240 páginas");
  await toca(pg, "total-Leer Pedro Páramo");
  await escribe(pg, "avance-cantidad", "120");
  await dice(pg, "sin datos → 120 páginas");
  await toca(pg, "avance-confirmar");
  await dice(pg, "120 de 240 páginas");
  await dice(pg, "50 % · Faltan 120 páginas");
  await foto(pg, "13-meta-50");
  // Una tarea vinculada y completada no mueve la meta.
  await toca(pg, "meta-abrir-Leer Pedro Páramo");
  await toca(pg, "crear-paso");
  await escribe(pg, "nueva-titulo", "Leer 10 páginas");
  await toca(pg, "nueva-guardar");
  await dice(pg, "Guardado en Hoy · Leer 10 páginas");
  await toca(pg, "pestana-Hoy");
  await toca(pg, "ficha-Leer 10 páginas-marcar");
  await dice(pg, "Completada · Leer 10 páginas");
  await toca(pg, "pestana-Metas");
  await dice(pg, "50 % · Faltan 120 páginas");
  // Por voz: incremento.
  await dicta(pg, "Leí 10 páginas más");
  await dice(pg, "Sumar avance");
  await dice(pg, "120 páginas → 130 páginas");
  await foto(pg, "14-sumar-por-voz");
  await pg.getByTestId("medicion-confirmar").dblclick(); // dos toques seguidos: se suma una sola vez
  await dice(pg, "Registrado · 130 de 240 páginas");
  await dice(pg, "54 % · Faltan 110 páginas");
  await toca(pg, "pestana-Logros");
  await dice(pg, "2 de 4 tramos logrados");
  await dice(pg, "Siguiente logro: 180 páginas · 75 % · Faltan 50 páginas");
  await foto(pg, "15-logros");
  // Corrección: fijar el total en 110.
  await toca(pg, "pestana-Metas");
  await toca(pg, "meta-abrir-Leer Pedro Páramo");
  await toca(pg, "detalle-total");
  await escribe(pg, "avance-cantidad", "110");
  await dice(pg, "130 → 110 páginas");
  await toca(pg, "avance-confirmar");
  await dice(pg, "45 % · Faltan 130 páginas");
  await dice(pg, "1 de 4 tramos logrados");
  await dice(pg, "Lecturas · 3"); // el historial se conserva
  await foto(pg, "16-meta-corregida");
});

caso("P12 notificaciones denegadas: la tarea se guarda y el aviso dice la verdad", async (abrir) => {
  const pg = await abrir("avisos=denegado");
  await nuevoConTeclado(pg);
  await escribe(pg, "nueva-titulo", "Ir al banco");
  await toca(pg, "nueva-con-aviso");
  await escribe(pg, "campo-hora", "18:00");
  await toca(pg, "nueva-guardar");
  await dice(pg, "Guardado en Hoy · Ir al banco");
  await dice(pg, "Hoy · Aviso sin programar · 18:00");
  // En Hoy es «lo que sigue»: la tarjeta lo dice claro y aparece el único aviso de la pantalla, con «Reintentar ahora».
  await toca(pg, "pestana-Hoy");
  igual((await textoDe(pg, "sigue-aviso")).trim(), "Aviso sin programar · 18:00. Ábrelo para revisarlo.", "la tarjeta dice la verdad del aviso");
  await dice(pg, "Hay 1 aviso sin programar.");
  await toca(pg, "ficha-Ir al banco-abrir");
  await dice(pg, "Sin permiso de notificaciones. La tarea sí quedó guardada.");
  await foto(pg, "17-aviso-sin-programar");
  igual(await telefono(pg), {}, "nada programado");
  // Se concede el permiso y se reintenta.
  await pg.evaluate(() => (window.axiom.previa.avisos = true));
  await toca(pg, "aviso-reintentar");
  await dice(pg, "Aviso programado · 18:00");
  igual(Object.keys(await telefono(pg)).length, 1, "un aviso tras reintentar");
});

caso("P13 cierre forzado entre guardar y programar: la tarea reaparece y queda exactamente un aviso", async (abrir, ir) => {
  const pg = await abrir("telefono=apagado");
  await nuevoConTeclado(pg);
  await escribe(pg, "nueva-titulo", "Ir al banco");
  await toca(pg, "nueva-con-aviso");
  await escribe(pg, "campo-hora", "18:00");
  await toca(pg, "nueva-guardar");
  await dice(pg, "Hoy · Aviso 18:00 · por programar");
  igual(await telefono(pg), {}, "la app «se cerró» antes de tocar el teléfono");
  await ir(pg, ""); // se vuelve a abrir
  await dice(pg, "Ir al banco");
  await dice(pg, "Aviso programado · 18:00");
  const uno = Object.keys(await telefono(pg));
  await ir(pg, "");
  await dice(pg, "Aviso programado · 18:00");
  igual((await textoDe(pg, "sigue-aviso")).trim(), "Aviso programado · 18:00", "la tarjeta de lo que sigue lo confirma");
  igual(Object.keys(await telefono(pg)), uno, "abrir otra vez no duplica");
  igual(uno.length, 1, "exactamente un aviso");
  // Tocar el aviso abre su ficha y no cambia nada.
  await pg.evaluate((k) => window.axiom.tocarAviso(k), uno[0]);
  await dice(pg, "Día planeado");
  await dice(pg, "Historial · 1");
  // También con la app cerrada (arranque en frío).
  await ir(pg, "aviso=" + encodeURIComponent(uno[0]));
  await dice(pg, "Día planeado");
  igual(await pg.getByTestId("ficha-titulo").innerText(), "Ir al banco", "abrió la ficha correcta");
  await dice(pg, "Historial · 1");
});

caso("P14 agenda: sin permiso no dice «tiempo libre»; con permiso une los eventos que se enciman", async (abrir, ir) => {
  // 18:05 del lunes en Monterrey
  const pg = await abrir("calendario=sin_permiso&datos=demo", "2027-01-05T00:05:00Z");
  await toca(pg, "pestana-Agenda");
  await dice(pg, "Sin permiso para leer tu calendario");
  await noDice(pg, "Tiempo libre");
  await foto(pg, "18-agenda-sin-permiso");
  await toca(pg, "calendario-permitir");
  await pg.getByText("Personal (ficticio)").click();
  await dice(pg, "1 h 30 min ocupados");
  await dice(pg, "18:00 – 19:30 · Ocupado");
  await dice(pg, "Siguiente hueco de 30 min: 19:30 – 20:00");
  await dice(pg, "Según el calendario «Personal (ficticio)»");
  await foto(pg, "19-agenda");
  await pg.getByText("Cambiar de calendario").click();
  await pg.getByText("Sin eventos (ficticio)").click();
  await dice(pg, "Tiempo libre");
});

caso("P15 actualizar desde la base del piloto: los datos siguen ahí", async (abrir) => {
  const pg = await abrir("datos=piloto");
  await dice(pg, "Llamar a mamá");
  await cuenta(pg, "0 de 1");
  await toca(pg, "pestana-Metas");
  await dice(pg, "120 de 240 páginas");
  await dice(pg, "50 % · Faltan 120 páginas");
  await toca(pg, "ajustes");
  await dice(pg, "Estructura de datos: versión 6"); // la 6 llegó con la 0.11.0 (el tipo de cada pendiente)
  await toca(pg, "abrir-buscar");
  await escribe(pg, "buscar-texto", "mama");
  await dice(pg, "Pendiente · Hoy");
});

caso("P16 Hoy con datos de ejemplo: lo de días anteriores conserva su fecha y se reprograma solo si se pide", async (abrir) => {
  const pg = await abrir("datos=demo");
  await cuenta(pg, "1 de 3");
  await dice(pg, "Te quedan dos para hoy");
  // Lo de otros días es UN renglón; no se cuenta en la cifra de hoy ni se pasa solo.
  await dice(pg, "Quedaron 2 de otros días");
  igual(await cuantas(pg, "Pagar la luz"), 0, "lo de otros días no se mezcla con lo de hoy");
  await foto(pg, "20-hoy-con-datos");
  await toca(pg, "otros-dias");
  await dice(pg, "Conservan su fecha.");
  await dice(pg, "Sáb 2 ene");
  await foto(pg, "20b-hoy-decidir");
  await pg.getByLabel("Pasar a hoy: Pagar la luz").click();
  await dice(pg, "Pagar la luz · pasó a hoy");
  await cuenta(pg, "1 de 4");
  await dice(pg, "Quedó 1 de otro día");
  await toca(pg, "mensaje-accion");
  await cuenta(pg, "1 de 3");
  await dice(pg, "Quedaron 2 de otros días");
});

caso("P18 «¿Qué tengo hoy?» y «¿Cómo voy con mis metas?» responden con los datos del momento, separando lo atrasado", async (abrir) => {
  const pg = await abrir("datos=demo");
  await dicta(pg, "¿Qué tengo hoy?");
  await dice(pg, "Quedan 2 de 3 para hoy y 2 anteriores.");
  igual(await pg.getByTestId("mensaje-texto").innerText(), "Quedan 2 de 3 para hoy y 2 anteriores.", "la respuesta");
  await dicta(pg, "¿Cómo voy con mis metas?");
  await dice(pg, "Tienes 2 metas y 0 logradas.");
  await dice(pg, "80 % · Faltan 20 km");
  igual(await cuantas(pg, "¿Qué tengo hoy?"), 0, "una pregunta no crea tareas");
});

caso("P19 si el día cambia mientras se dicta (23:59 → 00:01), muestra las dos fechas y no guarda sola", async (abrir) => {
  const pg = await abrir("", "2027-01-05T05:59:00Z"); // lunes 23:59 en Monterrey
  await toca(pg, "pestana-Voz");
  await toca(pg, "microfono");
  await dice(pg, "Escuchando");
  await pg.evaluate(() => (window.axiom.previa.ahora = "2027-01-05T06:01:00Z")); // martes 00:01
  await pg.evaluate((f) => window.axiom.decir(f), FRASE);
  await dice(pg, "Cambió el día mientras dictabas");
  await dice(pg, "lunes 4 de enero");
  await dice(pg, "martes 5 de enero");
  await foto(pg, "23-cambio-de-dia");
  await toca(pg, "dia-2027-01-04");
  await dice(pg, "Revisa antes de guardar");
  await toca(pg, "previa-guardar");
  await dice(pg, "Llamar a mamá");
  await toca(pg, "pestana-Hoy");
  await dice(pg, "Quedó 1 de otro día"); // se guardó en el lunes, que ya es ayer
});

caso(
  "P17 pantalla chica con letra grande: sigue siendo usable (revisión visual en las fotos)",
  async (abrir) => {
    const pg = await abrir("datos=demo");
    await cuenta(pg, "1 de 3");
    await foto(pg, "21-chica-hoy");
    await toca(pg, "pestana-Voz");
    await foto(pg, "22-chica-voz");
    // Ninguna pestaña se puede salir del ancho: ni el encabezado, ni la barra flotante, ni los pasos de la voz.
    for (const p of ["Voz", "Hoy", "Agenda", "Metas", "Logros"]) {
      await toca(pg, "pestana-" + p);
      const ancho = await pg.evaluate(() => document.documentElement.scrollWidth);
      if (ancho > 321) throw new Error(`La pantalla ${p} se desborda a lo ancho: ${ancho}`);
    }
    await foto(pg, "24-chica-logros");
  },
  { viewport: { width: 320, height: 568 } },
);

// Tamaños reales: teléfono muy chico, chico, mediano, grande, plegable abierto, tableta y teléfono acostado.
const TAMANOS = [
  { nombre: "muy-chico", width: 320, height: 568 },
  { nombre: "chico", width: 360, height: 740 },
  { nombre: "mediano", width: 390, height: 844 },
  { nombre: "honor", width: 412, height: 892 },
  { nombre: "grande", width: 430, height: 932 },
  { nombre: "plegable", width: 600, height: 960 },
  { nombre: "tableta", width: 820, height: 1180 },
  { nombre: "acostado", width: 844, height: 390 },
];

caso("P20 en ocho tamaños de pantalla nada se sale, la barra queda a la mano y el contenido no se estira", async (abrir) => {
  const pg = await abrir("datos=demo");
  await cuenta(pg, "1 de 3");
  for (const t of TAMANOS) {
    await pg.setViewportSize({ width: t.width, height: t.height });
    for (const p of ["Hoy", "Agenda", "Voz", "Metas", "Logros"]) {
      await toca(pg, "pestana-" + p);
      await pg.waitForTimeout(150);
      const m = await pg.evaluate(() => {
        const caja = (id) => {
          const e = document.querySelector(`[data-testid="${id}"]`);
          if (!e) return null;
          const r = e.getBoundingClientRect();
          return { x: r.left, y: r.top, d: r.right, b: r.bottom, w: r.width, h: r.height };
        };
        return { ancho: document.documentElement.scrollWidth, pestanas: ["Hoy", "Agenda", "Voz", "Metas", "Logros"].map((x) => caja("pestana-" + x)), nuevo: caja("nuevo"), ajustes: caja("ajustes"), buscar: caja("buscar") };
      });
      const donde = `${p} en ${t.nombre} (${t.width}×${t.height})`;
      if (m.ancho > t.width + 1) throw new Error(`${donde}: se desborda a lo ancho (${m.ancho})`);
      for (const c of m.pestanas) {
        if (!c) throw new Error(`${donde}: falta una pestaña`);
        if (c.x < -0.5 || c.d > t.width + 0.5 || c.b > t.height + 0.5) throw new Error(`${donde}: una pestaña queda fuera de la pantalla`);
        if (c.w < 48 || c.h < 48) throw new Error(`${donde}: una pestaña mide ${Math.round(c.w)}×${Math.round(c.h)} y debe medir al menos 48`);
      }
      // Las cinco pestañas van en orden y sin encimarse.
      for (let i = 1; i < m.pestanas.length; i++) if (m.pestanas[i].x < m.pestanas[i - 1].d - 0.5) throw new Error(`${donde}: dos pestañas se enciman`);
      // En pantallas anchas la barra no se estira de lado a lado: queda centrada y compacta.
      const barra = m.pestanas[4].d - m.pestanas[0].x;
      if (barra > 560) throw new Error(`${donde}: la barra mide ${Math.round(barra)} de ancho y no debe pasar de 560`);
      const centro = (m.pestanas[0].x + m.pestanas[4].d) / 2;
      if (Math.abs(centro - t.width / 2) > 2) throw new Error(`${donde}: la barra no está centrada`);
      // Arriba a la derecha: buscar y ajustes en todas; el + en todas menos Hoy (0.8.0: en Hoy se captura con el micrófono).
      for (const [que, b] of [["buscar", m.buscar], ["ajustes", m.ajustes], ...(p === "Hoy" ? [] : [["nuevo pendiente", m.nuevo]])]) {
        if (!b || b.d > t.width + 0.5 || b.x < 0) throw new Error(`${donde}: el botón de ${que} queda fuera`);
        if (b.w < 48 || b.h < 48) throw new Error(`${donde}: el botón de ${que} mide ${Math.round(b.w)}×${Math.round(b.h)} y debe medir al menos 48`);
      }
      if (p === "Hoy" && m.nuevo) throw new Error(`${donde}: Hoy ya no lleva el botón +`);
    }
    await toca(pg, "pestana-Hoy");
    await foto(pg, "25-tamano-" + t.nombre);
  }
  // El micrófono grande se puede tocar incluso con el teléfono acostado.
  await toca(pg, "pestana-Voz");
  await pg.getByTestId("microfono").scrollIntoViewIfNeeded();
  await toca(pg, "microfono");
  await dice(pg, "Escuchando");
});

// ---------------------------------------------------------------------------------------------------------------------

/** Toca «Corregir con voz» en la propuesta y simula lo que se dijo para corregirla. */
async function corrige(pg, frase) {
  await toca(pg, "corregir-voz");
  await dice(pg, "Escuchando tu corrección");
  const entro = await pg.evaluate((f) => window.axiom.decir(f), frase);
  if (!entro) throw new Error("El micrófono simulado no tenía sesión abierta para corregir");
}
const CLAVE = "caballo verde 2027";
async function creaRespaldo(pg) {
  await escribe(pg, "respaldo-clave", CLAVE);
  await escribe(pg, "respaldo-clave2", CLAVE);
  await toca(pg, "respaldo-crear");
}
async function abreRespaldo(pg, archivo, clave = CLAVE) {
  await pg.evaluate((a) => (window.axiom.archivos.aElegir = a), archivo);
  await toca(pg, "respaldo-elegir");
  await escribe(pg, "respaldo-clave-abrir", clave);
  await toca(pg, "respaldo-abrir");
}

caso("P21 «El viernes a las 5 de la tarde ir al dentista» se corrige hablando: el día, la hora, y «guárdalo»", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, "El viernes a las 5 de la tarde ir al dentista");
  await dice(pg, "Revisa antes de guardar");
  await entendio(pg, "Viernes 8 de enero de 2027", "Aviso 17:00");
  await dice(pg, "Corregir con voz");
  await foto(pg, "26-voz-el-viernes");
  await corrige(pg, "mejor el sábado");
  await dice(pg, "Cambié el día: sábado 9 de enero.");
  await entendio(pg, "Sábado 9 de enero de 2027", "Aviso 17:00");
  // Sin decir si es de mañana o de tarde, pregunta; y la pregunta también se contesta hablando.
  await corrige(pg, "no, mejor a las siete");
  await dice(pg, "¿A qué hora?");
  await dice(pg, "¿De mañana o de tarde?");
  await corrige(pg, "de la tarde");
  await dice(pg, "Quedó a las 19:00.");
  await entendio(pg, "Sábado 9 de enero de 2027", "Aviso 19:00");
  await foto(pg, "27-voz-corregida");
  // Lo que no se entiende como corrección no destruye la propuesta, y un «sí» suelto no guarda.
  await corrige(pg, "eh este mmm");
  await dice(pg, "Oí «eh este mmm» y no supe qué corregir.");
  await entendio(pg, "Sábado 9 de enero de 2027", "Aviso 19:00");
  await corrige(pg, "sí");
  await dice(pg, "Para guardar di «guárdalo» o toca el botón.");
  igual(await telefono(pg), {}, "antes de confirmar no hay ningún aviso en el teléfono");
  await corrige(pg, "guárdalo");
  await dice(pg, "· Ir al dentista");
  await noDice(pg, "Revisa antes de guardar");
  igual(Object.values(await telefono(pg)).map((x) => x.instante), ["2027-01-10T01:00:00Z"], "un solo aviso: sábado 19:00");
});

caso("P22 varias tareas se ajustan hablando («quita la segunda», «también…») y «en ocho días» pregunta qué día", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, "Mañana lavar el coche y comprar pan y pagar la luz");
  await dice(pg, "Entendí 3 tareas");
  await corrige(pg, "quita la segunda");
  await dice(pg, "Quité «Comprar pan».");
  await dice(pg, "Entendí 2 tareas");
  await corrige(pg, "mejor a las siete");
  await dice(pg, "Con varias tareas puedo quitar una");
  await dice(pg, "Entendí 2 tareas");
  await corrige(pg, "también llamar a Ana el viernes");
  await dice(pg, "Agregué «Llamar a Ana».");
  await dice(pg, "Entendí 3 tareas");
  await dice(pg, "Viernes 8 de enero de 2027 · Sin alarma"); // la lista de varias tareas sigue diciéndolo en un renglón
  await foto(pg, "28-voz-varias-corregidas");
  await corrige(pg, "guárdalas");
  await dice(pg, "Guardadas 3 tareas");
  await toca(pg, "pestana-Voz");
  await toca(pg, "microfono");
  await dice(pg, "Escuchando");
  await pg.evaluate(() => window.axiom.decir("En ocho días ir al doctor"));
  await dice(pg, "¿Qué día?");
  await dice(pg, "lunes 11 de enero");
  await dice(pg, "martes 12 de enero");
  await foto(pg, "29-voz-en-ocho-dias");
  await toca(pg, "dia-2027-01-11");
  await entendio(pg, "Lunes 11 de enero de 2027", "Sin alarma");
  await corrige(pg, "descarta");
  await dice(pg, "Descartado. No se guardó nada.");
  await noDice(pg, "Revisa antes de guardar");
});

caso("P23 respaldo: se crea el archivo cifrado, se empieza de cero en «otro teléfono» y al restaurar vuelve todo, avisos incluidos", async (abrir, ir) => {
  const pg = await abrir("datos=demo&reiniciar");
  await dice(pg, "Ir al banco");
  const avisoOriginal = Object.values(await telefono(pg)).map((x) => x.instante);
  igual(avisoOriginal.length, 1, "el ejemplo trae un aviso");
  await toca(pg, "ajustes");
  await toca(pg, "abrir-respaldo");
  await dice(pg, "Todavía no has creado ningún respaldo en este teléfono.");
  await escribe(pg, "respaldo-clave", "corta");
  await escribe(pg, "respaldo-clave2", "corta");
  await toca(pg, "respaldo-crear");
  await dice(pg, "La contraseña necesita al menos 8 letras o números.");
  await escribe(pg, "respaldo-clave", CLAVE);
  await escribe(pg, "respaldo-clave2", "caballo verde 2028");
  await toca(pg, "respaldo-crear");
  await dice(pg, "Las dos contraseñas no son iguales.");
  await escribe(pg, "respaldo-clave2", CLAVE);
  await foto(pg, "30-respaldo-crear");
  await toca(pg, "respaldo-crear");
  await dice(pg, "Guardado y comprobado");
  await dice(pg, "nemi-respaldo-2027-01-04-0800.nemi");
  await dice(pg, "Último respaldo creado aquí: lunes 4 de enero de 2027, 08:00.");
  await foto(pg, "31-respaldo-listo");
  const archivo = await pg.evaluate(() => window.axiom.archivos.guardado);
  igual(archivo.nombre, "nemi-respaldo-2027-01-04-0800.nemi", "nombre del archivo");
  const sobre = JSON.parse(archivo.texto);
  igual([sobre.formato, sobre.kdf.nombre, sobre.cifrado.nombre], ["axiom-respaldo", "scrypt", "AES-256-GCM"], "formato del archivo");
  for (const palabra of ["Pedro", "banco", "plantas", "caballo"]) if (archivo.texto.includes(palabra)) throw new Error(`El archivo deja leer «${palabra}»`);

  // «Otro teléfono»: la página empieza de cero, sin datos ni avisos.
  await ir(pg, "reiniciar");
  await noDice(pg, "Ir al banco");
  igual(await telefono(pg), {}, "el teléfono nuevo no tiene avisos");
  await toca(pg, "ajustes");
  await toca(pg, "abrir-respaldo");
  await abreRespaldo(pg, archivo, "otra contraseña");
  await dice(pg, "La contraseña no abre este respaldo, o el archivo está dañado.");
  await noDice(pg, "Antes de restaurar");
  await escribe(pg, "respaldo-clave-abrir", CLAVE);
  await toca(pg, "respaldo-abrir");
  await dice(pg, "Antes de restaurar");
  await dice(pg, "En el respaldo (lunes 4 de enero de 2027, 08:00):");
  await dice(pg, "nada todavía");
  await foto(pg, "32-respaldo-antes-de-restaurar");
  await toca(pg, "respaldo-restaurar");
  await dice(pg, "Respaldo restaurado");
  await dice(pg, "Ir al banco");
  await dice(pg, "Quedaron 2 de otros días");
  await foto(pg, "33-respaldo-restaurado");
  // El aviso de las 18:00 se le encargó a este teléfono, a la misma hora.
  await pg.waitForFunction(() => Object.keys(window.axiom.telefono()).length === 1, null, { timeout: 6000 });
  igual(Object.values(await telefono(pg)).map((x) => x.instante), avisoOriginal, "el mismo aviso, en el teléfono nuevo");
  await toca(pg, "pestana-Metas");
  await dice(pg, "Leer Pedro Páramo");
  await dice(pg, "Caminar 100 km");
  // Y sigue ahí al cerrar y volver a abrir.
  await ir(pg, "");
  await dice(pg, "Ir al banco");
});

caso("P24 respaldo: sin carpeta no se da por guardado, un archivo ajeno se rechaza y reemplazar se puede deshacer sin prisa", async (abrir) => {
  const pg = await abrir("datos=demo&reiniciar");
  await toca(pg, "ajustes");
  await dice(pg, "Aún no tienes ningún respaldo.");
  await toca(pg, "abrir-respaldo");
  await pg.evaluate(() => (window.axiom.archivos.alGuardar = "cancelar"));
  await creaRespaldo(pg);
  await dice(pg, "No elegiste dónde guardarlo. El respaldo todavía no existe fuera de la app.");
  await dice(pg, "El archivo ya está cifrado. Falta guardarlo.");
  await dice(pg, "Todavía no has creado ningún respaldo en este teléfono.");
  await pg.evaluate(() => (window.axiom.archivos.alGuardar = "ok"));
  await toca(pg, "respaldo-guardar");
  await dice(pg, "Guardado y comprobado");
  const archivo = await pg.evaluate(() => window.axiom.archivos.guardado);
  await pg.evaluate(() => (window.axiom.archivos.aElegir = { nombre: "notas.txt", texto: "esto no es un respaldo" }));
  await toca(pg, "respaldo-elegir");
  await dice(pg, "Ese archivo no es un respaldo de Nemi o está incompleto.");
  // Un respaldo con un solo carácter cambiado tampoco abre.
  const sobre = JSON.parse(archivo.texto);
  const danado = { nombre: archivo.nombre, texto: JSON.stringify({ ...sobre, datos: (sobre.datos[0] === "A" ? "B" : "A") + sobre.datos.slice(1) }) };
  await abreRespaldo(pg, danado);
  await dice(pg, "La contraseña no abre este respaldo, o el archivo está dañado.");
  await toca(pg, "regresar");
  await toca(pg, "regresar");
  // Después del respaldo se guarda algo más. Al restaurar, eso desaparece… y «Deshacer» lo trae de vuelta.
  await dicta(pg, FRASE);
  await dice(pg, "Guardado en Hoy · Llamar a mamá");
  await toca(pg, "ajustes");
  await noDice(pg, "Aún no tienes ningún respaldo.");
  await toca(pg, "abrir-respaldo");
  await abreRespaldo(pg, archivo);
  await dice(pg, "Restaurar cambia todo lo de este teléfono por lo del respaldo.");
  await toca(pg, "mensaje-cerrar"); // el «Guardado en Hoy» de hace un momento tapaba el botón en la foto
  await pg.getByTestId("respaldo-restaurar").hover();
  await pg.mouse.wheel(0, 900); // hasta abajo: el botón queda arriba de la barra flotante
  await foto(pg, "34-respaldo-reemplazar");
  await toca(pg, "respaldo-restaurar");
  await dice(pg, "Respaldo restaurado");
  await noDice(pg, "Llamar a mamá");
  await pg.waitForTimeout(9600); // un mensaje normal se retira a los 9 s; este se queda hasta que se cierra
  await dice(pg, "Respaldo restaurado");
  await toca(pg, "mensaje-accion");
  await dice(pg, "Volvió lo que tenías antes de restaurar.");
  await dice(pg, "Llamar a mamá");
});

// --- 0.6.0: hábitos, notas, reportes y «Nemi nota» ----------------------------------------------------------------------

/** Escribe una frase en la pestaña de Voz y la manda a analizar (el camino del teclado: nunca guarda sin revisar). */
async function teclea(pg, frase) {
  await toca(pg, "pestana-Voz");
  await escribe(pg, "voz-texto", frase);
  await toca(pg, "voz-analizar");
}
const avisosDeHabito = async (pg) => Object.entries(await telefono(pg)).filter(([id]) => id.startsWith("habito:") && !id.startsWith("habito:@repaso:"));

caso("P25 «Nuevo hábito ir al gym 4 o 5 veces por semana» abre su formulario con 4; «Ya fui al gym» lo marca y se puede deshacer", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, "Nuevo hábito ir al gym 4 o 5 veces por semana");
  await dice(pg, "Esto fue lo que entendí. Revísalo y guárdalo.");
  igual(await pg.getByTestId("habito-nombre").inputValue(), "Ir al gym", "el nombre, sin lo del ritmo");
  await dice(pg, "¿Con cuántos días la semana cuenta como cumplida?");
  await foto(pg, "35-habito-nuevo-por-voz");
  await toca(pg, "habito-guardar");
  await dice(pg, "Hábito creado · Ir al gym · 4 veces por semana");
  await toca(pg, "pestana-Hoy");
  await habitosDeHoy(pg, "0 de 1");
  igual((await textoDe(pg, "habito-Ir al gym")).replace(/\s+/g, " "), "Ir al gym 0 de 4", "el círculo dice su semana");
  // Un hábito de 4 veces por semana no cuenta en la cifra del lunes: todavía no es indispensable hoy.
  await dice(pg, "Planea tu día");
  await dicta(pg, "Ya fui al gym");
  await dice(pg, "Hecho hoy · Ir al gym · 1 de 4 esta semana");
  await habitosDeHoy(pg, "1 de 1");
  // Ya marcado hoy, sí cuenta en el día (y se pinta su penca).
  await cuenta(pg, "1 de 1");
  await foto(pg, "36-habito-marcado-por-voz");
  // Decirlo dos veces no lo cuenta dos veces.
  await dicta(pg, "Fui al gym");
  await dice(pg, "Ya estaba marcado hoy · Ir al gym");
  await dicta(pg, "Ya fui al gym");
  await dice(pg, "Ya estaba marcado hoy");
  await toca(pg, "pestana-Hoy");
  await toca(pg, "habito-Ir al gym-marcar");
  await dice(pg, "Se quitó la marca de hoy · Ir al gym");
  await dice(pg, "0 de 4");
  await dice(pg, "Planea tu día");
  await toca(pg, "mensaje-accion");
  await dice(pg, "1 de 4");
  await cuenta(pg, "1 de 1");
  // Completar un pendiente no marca el hábito ni al revés: marcar el hábito no creó ningún pendiente.
  igual(await cuantas(pg, "Ir al gym"), 0, "un hábito no es un pendiente");
  await dice(pg, "Nada pendiente por hoy");
});

caso("P26 el libro: «Estoy leyendo Pedro Páramo» queda en el hábito de lectura y «Leí 10 hojas» marca el día con ese libro", async (abrir) => {
  const pg = await abrir();
  await abre(pg, "habitos");
  await dice(pg, "Aún no tienes hábitos.");
  await toca(pg, "habito-nuevo");
  await escribe(pg, "habito-nombre", "Leer 30 minutos o 10 hojas");
  await dice(pg, "Libro que estás leyendo");
  await toca(pg, "habito-guardar");
  await dice(pg, "Hábito creado · Leer 30 minutos o 10 hojas · todos los días");
  await dicta(pg, "Estoy leyendo Pedro Páramo");
  await dice(pg, "Anotado en «Leer 30 minutos o 10 hojas» · Pedro Páramo");
  await dicta(pg, "Leí 10 hojas");
  await dice(pg, "Hecho hoy · Leer 30 minutos o 10 hojas · 1 de 7 esta semana");
  await toca(pg, "habito-Leer 30 minutos o 10 hojas-abrir");
  await dice(pg, "Leyendo: Pedro Páramo");
  await dice(pg, "10 hojas");
  await dice(pg, "Detalle: nada → «Pedro Páramo»");
  await foto(pg, "37-habito-detalle-con-libro");
  // Cambiar de libro no cambia lo ya marcado: la marca de hoy conserva el libro que se leía.
  await toca(pg, "regresar");
  await dicta(pg, "Empecé a leer El llano en llamas");
  await dice(pg, "Anotado en «Leer 30 minutos o 10 hojas» · El llano en llamas");
  await toca(pg, "mensaje-accion");
  await toca(pg, "pestana-Hoy");
  await abre(pg, "habitos");
  await dice(pg, "Pedro Páramo");
  await noDice(pg, "El llano en llamas");
});

caso("P27 «Meditar 30 minutos» con aviso a las 21:30: el teléfono lo recibe con su nombre y no suena el día que ya se marcó", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, "Nuevo hábito meditar 30 minutos todos los días a las 9:30 de la noche");
  igual(await pg.getByTestId("habito-nombre").inputValue(), "Meditar 30 minutos", "el nombre");
  igual(await pg.getByTestId("habito-hora").inputValue(), "21:30", "la hora");
  await dice(pg, "Ahora tus avisos ocultan su contenido");
  await toca(pg, "habito-mostrar-texto");
  await dice(pg, "El aviso dirá «Meditar 30 minutos».");
  await foto(pg, "38-habito-con-aviso");
  await toca(pg, "habito-guardar");
  await dice(pg, "Hábito creado · Meditar 30 minutos");
  await pg.waitForFunction(() => Object.keys(window.axiom.telefono()).filter((id) => id.startsWith("habito:") && !id.startsWith("habito:@repaso:")).length === 14);
  let avisos = await avisosDeHabito(pg);
  igual(avisos.map(([, x]) => x.titulo).every((t) => t === "Meditar 30 minutos"), true, "cada aviso lleva el nombre del hábito");
  igual(avisos.map(([, x]) => x.instante).sort()[0], "2027-01-05T03:30:00Z", "el primero suena hoy a las 21:30 de Monterrey");
  // Se marca hoy: el aviso de hoy se retira y los demás siguen.
  await dicta(pg, "Ya medité");
  await dice(pg, "Hecho hoy · Meditar 30 minutos · 1 de 7 esta semana");
  await pg.waitForFunction(() => Object.keys(window.axiom.telefono()).filter((id) => id.startsWith("habito:") && !id.startsWith("habito:@repaso:")).length === 13);
  avisos = await avisosDeHabito(pg);
  igual(avisos.map(([, x]) => x.instante).sort()[0], "2027-01-06T03:30:00Z", "hoy ya no suena; el siguiente es mañana");
  // Se deshace la marca: el aviso de hoy vuelve.
  await toca(pg, "mensaje-accion");
  await pg.waitForFunction(() => Object.keys(window.axiom.telefono()).filter((id) => id.startsWith("habito:") && !id.startsWith("habito:@repaso:")).length === 14);
  await toca(pg, "pestana-Hoy");
  await toca(pg, "habito-Meditar 30 minutos-abrir");
  await dice(pg, "Aviso a las 21:30. El teléfono confirmó los próximos 14");
  // Archivar el hábito retira todos sus avisos.
  await toca(pg, "habito-archivar");
  await dice(pg, "Archivado · Meditar 30 minutos. Sus marcas se conservan.");
  await pg.waitForFunction(() => Object.keys(window.axiom.telefono()).filter((id) => id.startsWith("habito:") && !id.startsWith("habito:@repaso:")).length === 0);
});

caso("P28 sin permiso de avisos, el hábito se guarda igual y dice con claridad que su aviso no está programado", async (abrir) => {
  const pg = await abrir("avisos=denegado");
  await dicta(pg, "Nuevo hábito meditar 30 minutos todos los días a las 9:30 de la noche");
  await toca(pg, "habito-guardar");
  await dice(pg, "Hábito creado · Meditar 30 minutos");
  await toca(pg, "pestana-Hoy");
  await toca(pg, "habito-Meditar 30 minutos-abrir");
  await dice(pg, "Aviso a las 21:30: sin programar. Sin permiso de notificaciones");
  igual((await avisosDeHabito(pg)).length, 0, "el teléfono no tiene nada");
});

caso("P29 «Nota: el plomero cobra 500 pesos» se guarda como nota (no como pendiente), se edita, se archiva y se recupera", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, "Nota: el plomero cobra 500 pesos");
  await dice(pg, "Nota guardada · El plomero cobra 500 pesos");
  await toca(pg, "pestana-Hoy");
  await dice(pg, "Planea tu día");
  igual(await cuantas(pg, "El plomero cobra 500 pesos"), 0, "una nota no es un pendiente");
  await abre(pg, "notas");
  await dice(pg, "Mis notas · 1");
  await dice(pg, "por voz");
  await escribe(pg, "nota-texto", "Idea: regalarle a Ana un libro de cocina");
  await toca(pg, "nota-guardar");
  await dice(pg, "Mis notas · 2");
  await foto(pg, "39-notas");
  await pg.getByTestId("nota-editar").last().click();
  await escribe(pg, "nota-editar-texto", "El plomero cobra 600 pesos");
  await toca(pg, "nota-editar-guardar");
  await dice(pg, "El plomero cobra 600 pesos");
  await pg.getByTestId("nota-archivar").last().click();
  await dice(pg, "Nota archivada. No se borra.");
  await dice(pg, "Mis notas · 1");
  await toca(pg, "mensaje-cerrar");
  await toca(pg, "notas-archivadas");
  await dice(pg, "El plomero cobra 600 pesos");
  await pg.getByText("Recuperar", { exact: true }).first().click();
  await dice(pg, "Mis notas · 2");
  // «Anota pagar la renta…» sigue siendo un pendiente: solo la palabra «nota» hace una nota.
  await dicta(pg, "Anota pagar la renta el 5 de abril");
  await dice(pg, "Revisa antes de guardar");
  igual(await pg.getByTestId("previa-titulo").inputValue(), "Pagar la renta", "es un pendiente");
  // Y escrita con el teclado, la nota se revisa antes de guardarse.
  await teclea(pg, "Nota: la clave está en el recibo azul");
  await dice(pg, "Nota · revisa antes de guardar");
  await toca(pg, "nota-confirmar");
  await dice(pg, "Nota guardada · La clave está en el recibo azul");
});

caso("P30 «Leí el contrato y falta firmarlo» no se marca solo: pregunta, y «No, es un pendiente» lo guarda como pendiente", async (abrir) => {
  const pg = await abrir();
  await abre(pg, "habitos");
  await toca(pg, "habito-nuevo");
  await escribe(pg, "habito-nombre", "Leer 30 minutos");
  await toca(pg, "habito-guardar");
  await dicta(pg, "Leí el contrato y falta firmarlo");
  await dice(pg, "¿Lo marco como hecho?");
  await foto(pg, "40-voz-marca-o-pendiente");
  await toca(pg, "marca-es-pendiente");
  await dice(pg, "Revisa antes de guardar");
  await toca(pg, "previa-guardar");
  await dice(pg, "Guardado en Hoy · Leí el contrato y falta firmarlo");
  await habitosDeHoy(pg, "0 de 1");
  // Con «revisar siempre», ni una marca clara se guarda sola.
  await toca(pg, "ajustes");
  await toca(pg, "ajuste-revisar");
  await toca(pg, "regresar");
  await dicta(pg, "Leí 30 minutos");
  await dice(pg, "¿Lo marco como hecho?");
  await toca(pg, "marcar-Leer 30 minutos");
  await dice(pg, "Hecho hoy · Leer 30 minutos · 1 de 7 esta semana");
});

caso("P31 con tres semanas de datos: hábitos del día, «Nemi nota» propone lo que se repite y solo lo anota si se toca", async (abrir) => {
  const pg = await abrir("datos=completo", "2027-01-07T14:00:00Z"); // jueves 08:00 en Monterrey
  await habitosDeHoy(pg, "0 de 6");
  await dice(pg, "3 de 5");
  // Un solo aviso a la vez: primero el respaldo pendiente; la sugerencia espera su turno.
  await dice(pg, "Aún no tienes ningún respaldo.");
  await noDice(pg, "suele volver cada semana");
  await toca(pg, "hoy-respaldo-cerrar");
  await noDice(pg, "Aún no tienes ningún respaldo.");
  await dice(pg, "Nemi nota");
  await dice(pg, "«Comprar despensa» suele volver cada semana");
  await dice(pg, "Lo has anotado 3 veces");
  igual(await cuantas(pg, "Comprar despensa"), 0, "no se anotó solo");
  await pg.getByTestId("habitos-de-hoy").scrollIntoViewIfNeeded();
  await foto(pg, "41-hoy-con-habitos");
  await pg.getByTestId("hallazgo-anotar").scrollIntoViewIfNeeded();
  await foto(pg, "42-axiom-nota");
  await toca(pg, "hallazgo-anotar");
  await dice(pg, "· Comprar despensa");
  await noDice(pg, "suele volver cada semana");
  await toca(pg, "mensaje-accion");
  await dice(pg, "«Comprar despensa» suele volver cada semana");
  // «Ahora no» la quita y no vuelve al recargar.
  await toca(pg, "hallazgo-cerrar");
  await noDice(pg, "suele volver cada semana");
  await pg.reload();
  await pg.waitForSelector('[data-testid="pestana-Hoy"]');
  await habitosDeHoy(pg, "0 de 6");
  await noDice(pg, "suele volver cada semana");
  await abre(pg, "habitos");
  await dice(pg, "de 6 con la semana cumplida");
  await foto(pg, "43-habitos");
  await dicta(pg, "¿Cómo voy con mis hábitos?");
  await dice(pg, "Hoy te faltan 6.");
});

caso("P32 «Reporte de la semana» abre el reporte; mes, trimestre y el periodo anterior salen de lo guardado", async (abrir) => {
  const pg = await abrir("datos=completo", "2027-01-07T14:00:00Z");
  await dicta(pg, "Reporte de la semana");
  await dice(pg, "Semana del 4 al 10 de enero de 2027");
  await dice(pg, "En curso");
  await foto(pg, "44-reporte-semana");
  await toca(pg, "reporte-anterior");
  await dice(pg, "Semana del 28 de diciembre al 3 de enero de 2027");
  await dice(pg, "Cerrado");
  await dice(pg, "Completados por día");
  await pg.getByTestId("reporte-por-dia").scrollIntoViewIfNeeded();
  await foto(pg, "45-reporte-semana-anterior");
  await toca(pg, "reporte-mes");
  await dice(pg, "Enero de 2027");
  await toca(pg, "reporte-anterior");
  await dice(pg, "Diciembre de 2026");
  await toca(pg, "reporte-trimestre");
  await dice(pg, "Enero a marzo de 2027");
  await toca(pg, "reporte-anterior");
  await dice(pg, "Octubre a diciembre de 2026");
  await pg.getByTestId("reporte-titulo").scrollIntoViewIfNeeded();
  await foto(pg, "46-reporte-trimestre");
  await toca(pg, "regresar");
  await dicta(pg, "Resumen del mes pasado");
  await dice(pg, "Diciembre de 2026");
  // Sin nada guardado, el reporte lo dice en vez de inventar.
  const limpio = await abrir("reiniciar");
  await abre(limpio, "reporte");
  await dice(limpio, "Todavía no hay nada que contar en este tramo.");
});

caso("P33 el respaldo lleva hábitos, marcas y notas: se restaura en un teléfono limpio y todo vuelve", async (abrir, ir) => {
  const pg = await abrir("datos=completo&reiniciar", "2027-01-07T14:00:00Z");
  await toca(pg, "ajustes");
  await toca(pg, "abrir-respaldo");
  await dice(pg, "6 hábitos y 3 notas");
  await creaRespaldo(pg);
  await dice(pg, "Guardado y comprobado");
  const archivo = await pg.evaluate(() => window.axiom.archivos.guardado);
  await ir(pg, "reiniciar");
  await dice(pg, "Planea tu día");
  await toca(pg, "ajustes");
  await toca(pg, "abrir-respaldo");
  await abreRespaldo(pg, archivo);
  await dice(pg, "6 hábitos y 3 notas");
  await toca(pg, "respaldo-restaurar");
  await dice(pg, "Respaldo restaurado");
  await toca(pg, "mensaje-cerrar");
  await toca(pg, "pestana-Hoy");
  await habitosDeHoy(pg, "0 de 6");
  await abre(pg, "notas");
  await dice(pg, "Mis notas · 3");
  await dice(pg, "El plomero cobra 500 pesos la visita");
});

// --- 0.7.0: cimientos (base cifrada, recuperación y diagnóstico) -----------------------------------------------------------
// La vista previa no cifra: aquí se prueban las PANTALLAS. La decisión de cada caso está en pruebas/cimientos.test.mjs.
caso("P34 la base está pero falta su llave: se explica, no se crea nada solo y, si se confirma, se pasa directo a restaurar", async (abrir) => {
  const pg = await abrir("datos=completo&reiniciar", "2027-01-07T14:00:00Z");
  await toca(pg, "ajustes");
  await toca(pg, "abrir-respaldo");
  await creaRespaldo(pg);
  const archivo = await pg.evaluate(() => window.axiom.archivos.guardado);
  const origen = new URL(pg.url()).origin;
  await pg.goto(`${origen}/?ahora=2027-01-07T14:00:00Z&base=falta_llave`);
  await dice(pg, "Tus datos están aquí, pero falta la llave que los abre");
  await dice(pg, "No se borró ni se cambió nada.");
  await foto(pg, "50-recuperar");
  await toca(pg, "recuperar-reintentar");
  await dice(pg, "Tus datos están aquí, pero falta la llave que los abre");
  await toca(pg, "recuperar-empezar");
  await dice(pg, "no se borra: se guarda aparte");
  await toca(pg, "recuperar-cancelar");
  await dice(pg, "no se borra: se guarda aparte", false);
  await toca(pg, "recuperar-empezar");
  await toca(pg, "recuperar-confirmar");
  // Llega directo a Respaldo, con Nemi vacío.
  await pg.waitForSelector('[data-testid="respaldo-elegir"]');
  await abreRespaldo(pg, archivo);
  await dice(pg, "6 hábitos y 3 notas");
  await toca(pg, "respaldo-restaurar");
  await dice(pg, "Respaldo restaurado");
});

caso("P35 las otras dos causas: la llave no abre, o la instalación no trae cifrado (ahí no se ofrece empezar de nuevo)", async (abrir) => {
  const pg = await abrir("reiniciar");
  const origen = new URL(pg.url()).origin;
  await pg.goto(`${origen}/?ahora=${LUNES_8AM}&base=no_abre`);
  await dice(pg, "La llave de este teléfono no abre tus datos");
  await pg.waitForSelector('[data-testid="recuperar-empezar"]');
  await pg.goto(`${origen}/?ahora=${LUNES_8AM}&base=sin_cifrado`);
  await dice(pg, "Esta instalación no trae el cifrado");
  await dice(pg, "Nemi no guardó nada");
  if (await pg.getByTestId("recuperar-empezar").count()) throw new Error("Sin cifrado no se debe ofrecer empezar de nuevo");
});

caso("P36 Diagnóstico: teléfono, versión, cifrado, permisos y voz, sin nada de lo guardado", async (abrir) => {
  const pg = await abrir("datos=completo&reiniciar&marca=HONOR");
  await toca(pg, "ajustes");
  await toca(pg, "abrir-diagnostico");
  await dice(pg, "HONOR 400");
  await dice(pg, "Android 15 (nivel 35)");
  await dice(pg, `${require("../../package.json").version} (vista previa)`);
  await dice(pg, "sin cifrado (vista previa)");
  await dice(pg, "instalada en el teléfono (es-MX)");
  await dice(pg, "ninguno todavía");
  await pg.waitForSelector('[data-testid="diagnostico-compartir"]');
  const texto = await pg.getByTestId("diagnostico-datos").innerText();
  for (const privado of ["plomero", "gym", "Leer", "Meditar"]) if (texto.includes(privado)) throw new Error("El diagnóstico enseña algo guardado: " + privado);
  await foto(pg, "51-diagnostico");
});

// ---------------------------------------------------------------------------------------------------------------------
// Fase 1 del plan 1.0 (0.8.0): lo visual. Tamaños, los dos temas, letra grande, zonas de toque y el mensaje de Deshacer.

/** La caja de una pieza en la pantalla (o null si no está). */
const caja = (pg, id) =>
  pg.evaluate((i) => {
    const e = document.querySelector(`[data-testid="${i}"]`);
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.left, y: r.top, d: r.right, b: r.bottom, w: r.width, h: r.height };
  }, id);
/** El color de fondo de una pieza, como lo pinta el navegador. */
const fondoDe = (pg, id) => pg.evaluate((i) => getComputedStyle(document.querySelector(`[data-testid="${i}"]`)).backgroundColor, id);
const DE_DIA = "rgb(255, 255, 255)"; // panel de día  (#FFFFFF)
const DE_NOCHE = "rgb(25, 40, 44)"; // panel de noche (#19282C, «Agave suave» desde la 0.11.0)
/**
 * Letra grande del sistema: agranda cada texto (y su interlínea) por un factor, como hace Android con la letra al 130 %.
 * Es más duro que el teléfono, porque aquí no se respeta ningún tope por texto.
 */
const letraGrande = (pg, factor) =>
  pg.evaluate((f) => {
    const agranda = () => {
      for (const e of document.querySelectorAll('[dir="auto"], input, textarea')) {
        if (e.dataset.letra) continue;
        const cs = getComputedStyle(e);
        const alto = parseFloat(cs.lineHeight);
        e.style.fontSize = parseFloat(cs.fontSize) * f + "px";
        if (!Number.isNaN(alto)) e.style.lineHeight = alto * f + "px";
        e.dataset.letra = "1";
      }
    };
    agranda();
    new MutationObserver(agranda).observe(document.body, { childList: true, subtree: true });
  }, factor);
/** Todo lo que se puede tocar y está a la vista, con su tamaño. */
const tocables = (pg) =>
  pg.evaluate(() =>
    [...document.querySelectorAll('[role="button"], [role="tab"], [role="checkbox"], [role="radio"], [role="switch"], [role="link"]')]
      .map((e) => ({ e, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0)
      .map(({ e, r }) => ({ que: e.getAttribute("data-testid") || e.getAttribute("aria-label") || e.innerText.slice(0, 30), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 })),
  );
/** Cuatro hábitos diarios, para tener «3 pendientes y 4 hábitos» como pide el plan. */
async function cuatroHabitos(pg) {
  await abre(pg, "habitos");
  for (const nombre of ["Leer", "Caminar", "Meditar", "Tomar agua"]) {
    await toca(pg, "habito-nuevo");
    await escribe(pg, "habito-nombre", nombre);
    await toca(pg, "habito-guardar");
    await dice(pg, `Hábito creado · ${nombre}`);
    await toca(pg, "mensaje-cerrar");
  }
  await toca(pg, "pestana-Hoy");
  await habitosDeHoy(pg, "0 de 4");
}
const PANTALLAS_F1 = [
  { nombre: "muy-chico", width: 320, height: 568 },
  { nombre: "chico", width: 360, height: 740 },
  { nombre: "honor", width: 412, height: 892 },
  { nombre: "plegable", width: 600, height: 960 },
  { nombre: "acostado", width: 892, height: 412 },
];

caso("P37 Hoy en 412×892 con 3 pendientes y 4 hábitos: encabezado, «Lo que sigue» con sus dos botones y «Quedaron 2 de otros días» se ven sin deslizar", async (abrir) => {
  const pg = await abrir("datos=demo");
  await cuatroHabitos(pg);
  await cuenta(pg, "1 de 7");
  await dice(pg, "Te quedan seis para hoy");
  igual(await pg.getByTestId("agave").getAttribute("aria-label"), "1 de 7 cumplidas hoy", "el agave dice la cifra al lector de pantalla");
  const [encabezado, tarjeta, hecho, mover, otros, barra, habitos] = await Promise.all(["encabezado-de-hoy", "lo-que-sigue", "ficha-Ir al banco-marcar", "sigue-mover", "otros-dias", "pestana-Hoy", "habitos-de-hoy"].map((id) => caja(pg, id)));
  igual(await pg.evaluate(() => document.querySelector('[data-testid="encabezado-de-hoy"]').closest("[class]").ownerDocument.scrollingElement.scrollTop), 0, "sin deslizar");
  if (encabezado.y !== 0) throw new Error(`El encabezado debe llegar al borde de arriba y empieza en ${encabezado.y}`);
  if (encabezado.h < 310 || encabezado.h > 380) throw new Error(`El encabezado mide ${Math.round(encabezado.h)} de alto y debe andar cerca de 350`);
  // La tarjeta se monta sobre el encabezado y se ve completa, con Hecho y Mover enteros y del mismo tamaño.
  if (!(tarjeta.y < encabezado.b && tarjeta.b > encabezado.b)) throw new Error("La tarjeta «Lo que sigue» no va montada sobre el encabezado");
  for (const [que, c] of [["la tarjeta «Lo que sigue»", tarjeta], ["el botón Hecho", hecho], ["el botón Mover", mover], ["los hábitos de hoy", habitos], ["«Quedaron 2 de otros días»", otros]]) {
    if (c.y < 0 || c.b > barra.y + 0.5 || c.x < 0 || c.d > 412.5) throw new Error(`En 412×892 ${que} no se ve completo sin deslizar (de ${Math.round(c.y)} a ${Math.round(c.b)}; la barra empieza en ${Math.round(barra.y)})`);
  }
  for (const [que, c] of [["Hecho", hecho], ["Mover", mover]]) {
    if (c.y < tarjeta.y || c.b > tarjeta.b) throw new Error(`El botón ${que} se sale de la tarjeta`);
    if (c.h < 48) throw new Error(`El botón ${que} mide ${c.h} de alto`);
  }
  if (Math.abs(hecho.w - mover.w) > 1) throw new Error("Hecho y Mover deben medir lo mismo");
  // Hoy ya no trae Pulso, atajos, Dictar/Escribir ni el botón +.
  for (const id of ["nuevo", "hoy-habitos", "hoy-notas", "hoy-reporte", "hoy-dictar", "hoy-escribir", "pulso"]) igual(await pg.getByTestId(id).count(), 0, `Hoy ya no lleva «${id}»`);
  await foto(pg, "52-hoy-honor-dia");
  // «Hecho» completa lo que sigue, pinta su penca y pasa al siguiente; Deshacer lo regresa.
  await toca(pg, "ficha-Ir al banco-marcar");
  await dice(pg, "Completada · Ir al banco");
  await cuenta(pg, "2 de 7");
  igual((await textoDe(pg, "sigue-titulo")).trim(), "Leer 10 páginas", "lo que sigue ahora");
  await toca(pg, "mensaje-accion");
  await cuenta(pg, "1 de 7");
  // «Mover» de un pendiente con aviso abre su ficha (día y hora se deciden juntos); nada se mueve solo.
  await toca(pg, "sigue-mover");
  await dice(pg, "Día planeado");
  await toca(pg, "regresar");
  // Un hábito se marca en su círculo; no completa ningún pendiente.
  await toca(pg, "habito-Leer-marcar");
  await dice(pg, "Hecho hoy · Leer");
  await habitosDeHoy(pg, "1 de 4");
  await cuenta(pg, "2 de 7");
  igual(await cuantas(pg, "Leer 10 páginas"), 1, "el pendiente «Leer 10 páginas» sigue sin completar");
  await foto(pg, "53-hoy-honor-habito-marcado");
}, { viewport: { width: 412, height: 892 } });

caso("P38 el tema sigue al teléfono (claro u oscuro) y en Ajustes se puede dejar fijo; la elección se conserva al volver a abrir", async (abrir, ir) => {
  const pg = await abrir("datos=completo", "2027-01-07T14:00:00Z");
  igual(await fondoDe(pg, "lo-que-sigue"), DE_DIA, "teléfono en claro → de día");
  await pg.emulateMedia({ colorScheme: "dark" });
  await pg.waitForFunction((c) => getComputedStyle(document.querySelector('[data-testid="lo-que-sigue"]')).backgroundColor === c, DE_NOCHE);
  await foto(pg, "54-hoy-honor-noche");
  for (const p of ["Agenda", "Voz", "Metas", "Logros"]) {
    await toca(pg, "pestana-" + p);
    await foto(pg, "55-noche-" + p.toLowerCase());
  }
  // Fijo en claro aunque el teléfono esté oscuro.
  await toca(pg, "ajustes");
  await foto(pg, "56-noche-ajustes");
  igual(await pg.getByTestId("ajuste-tema-automatico").getAttribute("aria-checked"), "true", "de fábrica: automático");
  await toca(pg, "ajuste-tema-claro");
  await dice(pg, "Siempre claro, aunque el teléfono esté en modo oscuro.");
  igual(await pg.getByTestId("ajuste-tema-claro").getAttribute("aria-checked"), "true", "queda elegido «Claro»");
  igual(await pg.getByTestId("ajuste-tema-automatico").getAttribute("aria-checked"), "false", "y ya no «Automático»");
  await toca(pg, "regresar");
  await toca(pg, "pestana-Hoy");
  igual(await fondoDe(pg, "lo-que-sigue"), DE_DIA, "fijo en claro");
  // Fijo en oscuro aunque el teléfono esté claro, y se conserva al volver a abrir.
  await pg.emulateMedia({ colorScheme: "light" });
  await toca(pg, "ajustes");
  await toca(pg, "ajuste-tema-oscuro");
  await toca(pg, "regresar");
  await toca(pg, "pestana-Hoy");
  igual(await fondoDe(pg, "lo-que-sigue"), DE_NOCHE, "fijo en oscuro");
  await ir(pg, "");
  await pg.waitForFunction((c) => getComputedStyle(document.querySelector('[data-testid="lo-que-sigue"]')).backgroundColor === c, DE_NOCHE);
  // De vuelta a automático: sigue al teléfono otra vez.
  await toca(pg, "ajustes");
  await toca(pg, "ajuste-tema-automatico");
  await toca(pg, "regresar");
  await toca(pg, "pestana-Hoy");
  igual(await fondoDe(pg, "lo-que-sigue"), DE_DIA, "automático con el teléfono en claro");
}, { viewport: { width: 412, height: 892 } });

caso("P39 cinco tamaños × dos temas × letra normal y al 130 %: nada se sale a lo ancho, la barra queda completa y «Lo que sigue» conserva sus dos botones", async (abrir) => {
  const pg = await abrir("datos=demo");
  await cuatroHabitos(pg);
  for (const tema of ["light", "dark"]) {
    await pg.emulateMedia({ colorScheme: tema });
    for (const letra of [1, 1.3]) {
      for (const t of PANTALLAS_F1) {
        await pg.setViewportSize({ width: t.width, height: t.height });
        // Se vuelve a cargar para que la letra agrandada empiece de cero en cada combinación.
        await pg.reload();
        await pg.waitForSelector('[data-testid="pestana-Hoy"]');
        if (letra !== 1) await letraGrande(pg, letra);
        const donde = (p) => `${p} en ${t.nombre} (${t.width}×${t.height}), ${tema === "dark" ? "de noche" : "de día"}, letra ${letra === 1 ? "normal" : "al 130 %"}`;
        for (const p of ["Hoy", "Agenda", "Voz", "Metas", "Logros"]) {
          await toca(pg, "pestana-" + p);
          await pg.waitForTimeout(120);
          const m = await pg.evaluate(() => {
            const c = (id) => {
              const r = document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect();
              return r ? { x: r.left, y: r.top, d: r.right, b: r.bottom, w: r.width, h: r.height } : null;
            };
            // Textos cortados a lo ancho: un renglón de una sola línea cuyo contenido no cabe en su caja y no lleva puntos suspensivos.
            const cortados = [...document.querySelectorAll('[dir="auto"]')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow !== "ellipsis").map((e) => e.innerText.slice(0, 40));
            return { ancho: document.documentElement.scrollWidth, pestanas: ["Hoy", "Agenda", "Voz", "Metas", "Logros"].map((x) => c("pestana-" + x)), tarjeta: c("lo-que-sigue"), hecho: c("ficha-Ir al banco-marcar"), mover: c("sigue-mover"), cortados };
          });
          if (m.ancho > t.width + 1) throw new Error(`${donde(p)}: se desborda a lo ancho (${m.ancho})`);
          if (m.cortados.length) throw new Error(`${donde(p)}: texto cortado sin puntos suspensivos: ${m.cortados.slice(0, 3).join(" · ")}`);
          for (const c of m.pestanas) {
            if (!c) throw new Error(`${donde(p)}: falta una pestaña`);
            if (c.x < -0.5 || c.d > t.width + 0.5 || c.b > t.height + 0.5) throw new Error(`${donde(p)}: una pestaña queda fuera de la pantalla`);
            if (c.w < 48 || c.h < 48) throw new Error(`${donde(p)}: una pestaña mide ${Math.round(c.w)}×${Math.round(c.h)}`);
          }
          if (p === "Hoy") {
            for (const [que, c] of [["Hecho", m.hecho], ["Mover", m.mover]]) {
              if (!c) throw new Error(`${donde(p)}: falta el botón ${que}`);
              if (c.x < m.tarjeta.x || c.d > m.tarjeta.d + 0.5 || c.y < m.tarjeta.y || c.b > m.tarjeta.b + 0.5) throw new Error(`${donde(p)}: el botón ${que} se sale de la tarjeta`);
              if (c.h < 48 || c.w < 96) throw new Error(`${donde(p)}: el botón ${que} mide ${Math.round(c.w)}×${Math.round(c.h)}`);
            }
            // Con letra normal, «Lo que sigue» se ve entero sin deslizar en todos los tamaños, también con el teléfono acostado.
            if (letra === 1 && (m.tarjeta.y < 0 || m.tarjeta.b > m.pestanas[0].y + 0.5)) throw new Error(`${donde(p)}: «Lo que sigue» no se ve entero sin deslizar (termina en ${Math.round(m.tarjeta.b)} y la barra empieza en ${Math.round(m.pestanas[0].y)})`);
          }
        }
        await toca(pg, "pestana-Hoy");
        await foto(pg, `57-${t.nombre}-${tema === "dark" ? "noche" : "dia"}${letra === 1 ? "" : "-letra130"}`);
      }
    }
  }
});

caso("P40 zonas de toque: todo lo que se toca mide 48 o más, en las pantallas principales y en las interiores", async (abrir) => {
  const pg = await abrir("datos=completo", "2027-01-07T14:00:00Z");
  const revisar = async (donde) => {
    await pg.waitForTimeout(350);
    const chicos = (await tocables(pg)).filter((x) => x.w < 48 || x.h < 48);
    if (chicos.length) throw new Error(`${donde}: zonas de toque de menos de 48: ${chicos.slice(0, 6).map((x) => `«${x.que}» ${x.w}×${x.h}`).join(" · ")}`);
  };
  await toca(pg, "otros-dias");
  await revisar("Hoy");
  for (const p of ["Agenda", "Voz", "Metas", "Logros"]) {
    await toca(pg, "pestana-" + p);
    await revisar(p);
  }
  await toca(pg, "pestana-Hoy");
  await toca(pg, "ficha-Ir al banco-abrir");
  await revisar("la ficha de un pendiente");
  await toca(pg, "regresar");
  await toca(pg, "ajustes");
  await revisar("Ajustes");
  for (const [boton, nombre] of [["abrir-habitos", "Hábitos"], ["abrir-notas", "Notas"], ["abrir-reporte", "Reporte"], ["abrir-respaldo", "Respaldo"], ["abrir-diagnostico", "Diagnóstico"], ["abrir-buscar", "Buscar"], ["abrir-avance", "Mi avance"], ["abrir-companero", "Compañero"]]) {
    await toca(pg, boton);
    await revisar(nombre);
    await toca(pg, "regresar");
  }
  await toca(pg, "pestana-Metas");
  await toca(pg, "meta-abrir-Caminar 100 km");
  await revisar("el detalle de una meta");
}, { viewport: { width: 412, height: 892 } });

caso("P41 el mensaje con Deshacer no tapa la barra ni la última fila, y con «reducir movimiento» la pantalla entra sin animación", async (abrir) => {
  const pg = await abrir("datos=completo", "2027-01-07T14:00:00Z");
  await toca(pg, "hoy-ver-hechas");
  await toca(pg, "ficha-Leer 10 páginas-marcar");
  await dice(pg, "Completada · Leer 10 páginas");
  // Hasta abajo: lo último de la lista queda por encima del mensaje, y el mensaje por encima de la barra.
  await pg.evaluate(() => { for (const e of document.querySelectorAll("*")) if (e.scrollHeight > e.clientHeight + 4 && getComputedStyle(e).overflowY !== "visible") e.scrollTop = e.scrollHeight; });
  await pg.waitForTimeout(250);
  const m = await pg.evaluate(() => {
    const c = (e) => { const r = e.getBoundingClientRect(); return { y: r.top, b: r.bottom }; };
    const filas = [...document.querySelectorAll('[data-testid^="ficha-"][data-testid$="-abrir"]')];
    return { mensaje: c(document.querySelector('[data-testid="mensaje"]')), deshacer: c(document.querySelector('[data-testid="mensaje-accion"]')), barra: c(document.querySelector('[data-testid="pestana-Hoy"]')), ultima: c(filas[filas.length - 1]), cuantas: filas.length };
  });
  if (m.cuantas < 2) throw new Error("No había filas para comprobar");
  if (m.ultima.b > m.mensaje.y + 0.5) throw new Error(`El mensaje tapa la última fila (la fila termina en ${Math.round(m.ultima.b)} y el mensaje empieza en ${Math.round(m.mensaje.y)})`);
  if (m.mensaje.b > m.barra.y + 0.5) throw new Error("El mensaje tapa la barra de abajo");
  if (m.deshacer.b - m.deshacer.y < 48) throw new Error("Deshacer mide menos de 48 de alto");
  await foto(pg, "58-mensaje-no-tapa");
  await toca(pg, "mensaje-accion");
  // Reducir movimiento: al cambiar de pantalla, el contenido ya está entero desde el primer instante.
  await pg.emulateMedia({ reducedMotion: "reduce" });
  await pg.reload();
  await pg.waitForSelector('[data-testid="pestana-Hoy"]');
  for (const p of ["Agenda", "Metas", "Hoy"]) {
    const opacidades = await pg.evaluate(async (id) => {
      document.querySelector(`[data-testid="${id}"]`).click();
      const vistas = [];
      for (let i = 0; i < 8; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        const e = document.querySelector('[data-testid="entrada"]');
        if (e) vistas.push(getComputedStyle(e).opacity + "|" + getComputedStyle(e).transform);
      }
      return [...new Set(vistas)];
    }, "pestana-" + p);
    if (opacidades.some((o) => !o.startsWith("1|") || !/none|matrix\(1, 0, 0, 1, 0, 0\)/.test(o))) throw new Error(`Con «reducir movimiento», ${p} entró animada: ${opacidades.join(" · ")}`);
  }
}, { viewport: { width: 412, height: 892 } });

// --- 0.9.0 «Nemi»: compañero, objetivos con días y hora, premios, sonidos y repaso del día ---------------------------------

/** Abre la misma app (misma base) en otro momento: sirve para pasar de un día a otro. */
const enFecha = async (pg, instante, extra = "") => {
  await pg.goto(`${new URL(pg.url()).origin}/?ahora=${instante}${extra ? "&" + extra : ""}`);
  await pg.waitForSelector('[data-testid="pestana-Hoy"]');
};
const sonidos = (pg) => pg.evaluate(() => [...(window.axiom.sonidos ?? [])]);
const repasos = (pg) => pg.evaluate(() => Object.keys(window.axiom.telefono()).filter((id) => id.startsWith("habito:@repaso:")).sort());
/**
 * Guarda al compañero flotante desde Ajustes. Desde la 0.10.0 el compañero flota en todas las pantallas y ya no se
 * repite en el encabezado de Hoy; los recorridos P42 a P47 siguen probando al del encabezado, que es el que se ve
 * cuando la persona guarda al flotante. El flotante tiene sus propios recorridos (P48 en adelante).
 */
async function guardaFlotante(pg) {
  await toca(pg, "ajustes");
  igual(await pg.getByTestId("ajuste-burbuja").getAttribute("aria-checked"), "true", "el compañero flotante viene encendido");
  await toca(pg, "ajuste-burbuja");
  await dice(pg, "Guardado. Lo sigues viendo en Hoy y en su pantalla.");
  igual(await pg.getByTestId("burbuja").count(), 0, "guardado, ya no flota");
  await toca(pg, "regresar");
}
/** Elige compañero desde el huevo del encabezado de Hoy. */
async function eligeCompanero(pg, especie, nombre = "") {
  await toca(pg, "companero-de-hoy");
  await dice(pg, "Elige a tu compañero");
  await toca(pg, "especie-" + especie);
  if (nombre) await escribe(pg, "companero-nombre-campo", nombre);
  await toca(pg, "companero-guardar");
  await dice(pg, "ya es tu compañero");
}
/** Crea un objetivo del catálogo con lo sugerido. */
async function eligeObjetivo(pg, clave) {
  await abre(pg, "objetivos");
  await toca(pg, "objetivo-" + clave);
  await dice(pg, "Nuevo objetivo");
  await toca(pg, "objetivo-guardar");
  await dice(pg, "Objetivo creado");
  await toca(pg, "regresar"); // al guardar se vuelve a donde se abrió el catálogo (Ajustes); de ahí, a Hoy
}

caso("P42 el compañero: de huevo a elegido entre diez, con nombre; se conserva al volver a abrir y se puede cambiar sin perder nada", async (abrir, ir) => {
  const pg = await abrir();
  // De fábrica (0.10.0) el huevo flota y saluda; en el encabezado de Hoy no se repite.
  await etiqueta(pg, "burbuja", "Tu compañero dice: ¡Hola! Todavía soy un huevo.", "empieza");
  igual(await pg.getByTestId("companero-de-hoy").count(), 0, "con el flotante a la vista, el del encabezado sobra");
  igual(await pg.getByTestId("criatura-huevo").count(), 1, "sin elegir, se ve el huevo (una sola vez)");
  await guardaFlotante(pg);
  await etiqueta(pg, "companero-de-hoy", "Elige a tu compañero");
  igual(await pg.getByTestId("criatura-huevo").count(), 1, "sin elegir, se ve el huevo");
  await toca(pg, "companero-de-hoy");
  await dice(pg, "Elige a tu compañero");
  igual(await pg.locator('[data-testid^="especie-"]').count(), 10, "hay diez compañeros");
  await foto(pg, "60-elegir-companero");
  await toca(pg, "especie-colibri");
  igual((await textoDe(pg, "companero-elegido")).trim(), "Colibrí", "el elegido");
  igual(await pg.getByTestId("especie-colibri").getAttribute("aria-checked"), "true", "queda marcado");
  await escribe(pg, "companero-nombre-campo", "Pipo");
  await toca(pg, "companero-guardar");
  await dice(pg, "Pipo ya es tu compañero");
  await etiqueta(pg, "companero-de-hoy", "Pipo, nivel 1. Pipo está tranquilo, listo para hoy. Abrir");
  igual(await pg.getByTestId("criatura-colibri").count(), 1, "ahora se ve el colibrí");
  // Se conserva al volver a abrir.
  await ir(pg);
  await etiqueta(pg, "companero-de-hoy", "Pipo, nivel 1.", "empieza");
  // Su pantalla: nombre, especie, etapa, nivel y que todavía no gana nada.
  await toca(pg, "companero-de-hoy");
  igual((await textoDe(pg, "companero-nombre")).trim(), "Pipo", "su nombre");
  igual((await textoDe(pg, "companero-ficha")).trim(), "Colibrí · Cría · Nivel 1", "su ficha");
  await dice(pg, "0 de energía · faltan 20 para el nivel 2");
  await dice(pg, "Nunca pierde nada");
  await foto(pg, "61-companero-cria");
  // Cambiar de compañero y quitarle el nombre.
  await toca(pg, "elegir-companero");
  await toca(pg, "especie-ajolote");
  await escribe(pg, "companero-nombre-campo", "");
  await toca(pg, "companero-guardar");
  await dice(pg, "Ajolote ya es tu compañero");
  igual((await textoDe(pg, "companero-ficha")).trim(), "Ajolote · Cría · Nivel 1", "la ficha nueva");
});

caso("P43 «¿Qué quieres lograr?»: gimnasio con sus días y su hora; queda en Hoy, el teléfono recibe sus avisos y el repaso de la noche", async (abrir) => {
  const pg = await abrir();
  await toca(pg, "hoy-objetivos");
  await dice(pg, "¿Qué quieres lograr?");
  igual(await pg.locator('[data-testid^="objetivo-"]').count(), 21, "veinte objetivos (eran catorce hasta la 0.9.1) y «Otro: lo escribo yo»");
  await foto(pg, "62-objetivos");
  await toca(pg, "objetivo-gimnasio");
  await dice(pg, "Nuevo objetivo");
  await dice(pg, "Cada vez que cumplas: +1 pesa");
  const dias = async () => Promise.all([1, 2, 3, 4, 5, 6, 7].map((d) => pg.getByTestId("dia-" + d).getAttribute("aria-checked")));
  igual(await dias(), ["true", "true", "false", "true", "true", "false", "false"], "días sugeridos: lunes, martes, jueves y viernes");
  await dice(pg, "Lun, mar, jue y vie · aviso a las 07:00");
  // Se agrega el sábado: cinco días elegidos y la semana sigue cumpliendo con los cinco… hasta que se dice «con 4».
  await toca(pg, "dia-6");
  await dice(pg, "Lun, mar, jue, vie y sáb · aviso a las 07:00");
  await toca(pg, "cumple-4");
  await dice(pg, "Lun, mar, jue, vie y sáb · cumple con 4 · aviso a las 07:00");
  await toca(pg, "objetivo-hora-18:00");
  await dice(pg, "cumple con 4 · aviso a las 18:00");
  await foto(pg, "63-objetivo-gimnasio");
  // Sin días no se guarda; se dice qué falta.
  for (const d of [1, 2, 4, 5, 6]) await toca(pg, "dia-" + d);
  await toca(pg, "objetivo-guardar");
  await dice(pg, "Elige al menos un día de la semana.");
  for (const d of [1, 2, 4, 5, 6]) await toca(pg, "dia-" + d);
  await toca(pg, "cumple-4");
  await toca(pg, "objetivo-guardar");
  await dice(pg, "Objetivo creado · Ir al gimnasio · lun, mar, jue, vie y sáb · cumple con 4");
  // Queda en Hoy (es lunes) y el catálogo ya se cerró.
  await habitosDeHoy(pg, "0 de 1");
  await cuenta(pg, "0 de 1");
  // El teléfono: diez avisos del gimnasio (cinco días por dos semanas) a las 18:00 y cinco repasos a las 22:00.
  await pg.waitForFunction(() => Object.keys(window.axiom.telefono()).filter((id) => id.startsWith("habito:") && !id.startsWith("habito:@repaso:")).length === 10);
  const avisos = await avisosDeHabito(pg);
  igual(avisos.map(([, x]) => x.instante).sort()[0], "2027-01-05T00:00:00Z", "el primero suena hoy a las 18:00 de Monterrey");
  igual((await repasos(pg)).map((id) => id.split(":")[2]), ["2027-01-04", "2027-01-05", "2027-01-07", "2027-01-08", "2027-01-09"], "repaso solo los días elegidos");
  igual((await telefono(pg))["habito:@repaso:2027-01-04:2200-0"].titulo, "¿Cumpliste hoy?", "el texto del repaso");
  // En su detalle se leen los días y el premio; el catálogo ya dice «Ya lo tienes».
  await toca(pg, "habito-Ir al gimnasio-abrir");
  await dice(pg, "Lun, mar, jue, vie y sáb · cumple con 4");
  await dice(pg, "Cada día que lo marcas: +1 pesa para tu compañero.");
  await toca(pg, "regresar");
  await abre(pg, "objetivos");
  await etiqueta(pg, "objetivo-gimnasio", "Ir al gimnasio. Pesas o máquinas. Ya lo tienes");
  // «Otro: lo escribo yo» lleva al formulario de siempre, que ahora también deja elegir días.
  await toca(pg, "objetivo-otro");
  await escribe(pg, "habito-nombre", "Llamar a la abuela");
  await toca(pg, "ritmo-semanal");
  await toca(pg, "veces-1");
  await toca(pg, "dia-7");
  await toca(pg, "habito-guardar");
  await dice(pg, "Hábito creado · Llamar a la abuela · dom");
});

caso("P44 cumplir da premio: «+1 pesa», el compañero se pone feliz y suena cortito; Deshacer quita el premio; sin sonidos no suena", async (abrir) => {
  const pg = await abrir();
  await guardaFlotante(pg);
  await eligeCompanero(pg, "jaguar", "Balam");
  await eligeObjetivo(pg, "gimnasio");
  await etiqueta(pg, "companero-de-hoy", "Balam, nivel 1. Balam está tranquilo, listo para hoy. Abrir");
  igual(await sonidos(pg), [], "todavía no suena nada");
  await toca(pg, "habito-Ir al gimnasio-marcar");
  await dice(pg, "Hecho hoy · Ir al gimnasio · 1 de 4 esta semana · +1 pesa");
  await etiqueta(pg, "companero-de-hoy", "Balam, nivel 1. Balam está feliz: hoy ya cumpliste algo. Abrir");
  igual(await sonidos(pg), ["premio"], "un sonido corto de premio");
  await foto(pg, "64-hoy-con-companero");
  // Deshacer quita la marca y con ella el premio: nada se guarda aparte.
  await toca(pg, "mensaje-accion");
  await etiqueta(pg, "companero-de-hoy", "Balam, nivel 1. Balam está tranquilo, listo para hoy. Abrir");
  await toca(pg, "companero-de-hoy");
  await dice(pg, "0 de energía · faltan 20 para el nivel 2");
  // Sin premios guardados (0.10.0: antes decía «Todavía nada.»), la pantalla explica de dónde salen.
  igual(await pg.getByTestId("guardados").count(), 0, "al deshacer la marca, la pesa ya no está guardada");
  await dice(pg, "Cada objetivo que marcas deja aquí un premio para dárselo");
  await toca(pg, "regresar");
  // Se vuelve a marcar y se completa un pendiente: pesa y chispa, fuerza y orden.
  await toca(pg, "habito-Ir al gimnasio-marcar");
  await dice(pg, "+1 pesa");
  await nuevoConTeclado(pg);
  await escribe(pg, "nueva-titulo", "Comprar pan");
  await toca(pg, "nueva-guardar");
  await toca(pg, "pestana-Hoy");
  await toca(pg, "ficha-Comprar pan-marcar");
  await dice(pg, "Completada · Comprar pan");
  igual(await sonidos(pg), ["premio", "premio", "premio"], "cada premio suena una vez");
  await toca(pg, "companero-de-hoy");
  await dice(pg, "3 de energía · faltan 17 para el nivel 2");
  // Desde la 0.10.0 los premios ganados quedan guardados para dárselos, y las cualidades son barras de cuidado
  // (antes eran un conteo). Sin haberle dado nada, las barras están sin estrenar. El total ganado vive en «Mi avance».
  igual([(await textoDe(pg, "guardado-pesa")).trim(), (await textoDe(pg, "guardado-chispa")).trim()], ["1", "1"], "una pesa y una chispa por el pendiente, guardadas");
  igual([(await textoDe(pg, "barra-fuerza")).trim(), (await textoDe(pg, "barra-orden")).trim()], ["Sin estrenar", "Sin estrenar"], "fuerza y orden");
  await toca(pg, "abrir-avance");
  igual(await pg.getByTestId("premio-pesa").count(), 1, "una pesa ganada");
  igual(await pg.getByTestId("premio-chispa").count(), 1, "una chispa ganada");
  await toca(pg, "regresar");
  await foto(pg, "65-companero-con-premios");
  await toca(pg, "regresar");
  // Con los sonidos apagados no suena, y la elección se conserva.
  await toca(pg, "ajustes");
  igual(await pg.getByTestId("ajuste-sonidos").getAttribute("aria-checked"), "true", "los sonidos vienen encendidos");
  await toca(pg, "ajuste-sonidos");
  igual(await pg.getByTestId("ajuste-sonidos").getAttribute("aria-checked"), "false", "apagados");
  await dice(pg, "Sin sonidos. Nemi nunca vibra.");
  await toca(pg, "regresar");
  await toca(pg, "habito-Ir al gimnasio-marcar"); // quita la marca
  await toca(pg, "habito-Ir al gimnasio-marcar"); // la vuelve a poner
  await dice(pg, "+1 pesa");
  igual((await sonidos(pg)).length, 3, "apagados: no suena más");
});

caso("P45 crece con los días: sube de nivel con festejo y su sonido; un día sin cumplir amanece triste, y tras varios, dormido, sin perder nada", async (abrir) => {
  const pg = await abrir();
  await guardaFlotante(pg);
  await eligeCompanero(pg, "ajolote");
  await eligeObjetivo(pg, "agua");
  await eligeObjetivo(pg, "leer");
  // Lunes a viernes: agua y lectura cada día (4 de energía diarios). El viernes, con la segunda marca, llega a 20: nivel 2.
  const DIAS = ["04", "05", "06", "07", "08"];
  for (const d of DIAS) {
    if (d !== "04") await enFecha(pg, `2027-01-${d}T14:00:00Z`);
    await toca(pg, "habito-Tomar agua-marcar");
    await dice(pg, "Hecho hoy · Tomar agua");
    if (d === "08") igual(await pg.getByTestId("festejo").count(), 0, "con 18 de energía todavía no sube");
    await toca(pg, "habito-Leer-marcar");
    await dice(pg, "Hecho hoy · Leer");
  }
  igual(await pg.getByTestId("festejo").count(), 1, "al llegar a 20 de energía aparece el festejo");
  igual((await sonidos(pg)).slice(-2), ["premio", "nivel"], "la marca que sube de nivel suena distinto");
  await etiqueta(pg, "companero-de-hoy", "Ajolote, nivel 2.", "empieza");
  await foto(pg, "66-hoy-sube-de-nivel");
  await toca(pg, "companero-de-hoy");
  await dice(pg, "¡Subió al nivel 2!");
  await dice(pg, "20 de energía · faltan 60 para el nivel 3");
  igual((await textoDe(pg, "companero-ficha")).trim(), "Ajolote · Cría · Nivel 2", "sigue siendo cría hasta el nivel 3");
  await toca(pg, "regresar");
  igual(await pg.getByTestId("festejo").count(), 0, "visto el festejo, se retira");
  // El sábado no se abre la app. El domingo amanece triste: se dice sin regaños y no pierde nada.
  await enFecha(pg, "2027-01-10T14:00:00Z");
  await etiqueta(pg, "companero-de-hoy", "Ajolote, nivel 2. Ajolote te extrañó ayer. Con una sola cosa de hoy se le pasa. Abrir");
  await toca(pg, "companero-de-hoy");
  await dice(pg, "20 de energía");
  await foto(pg, "67-companero-triste");
  await toca(pg, "regresar");
  await toca(pg, "habito-Tomar agua-marcar");
  await etiqueta(pg, "companero-de-hoy", "Ajolote, nivel 2. Ajolote está feliz: hoy ya cumpliste algo. Abrir");
  // Diez días sin abrir: duerme, con toda su energía. Una sola cosa lo despierta.
  await enFecha(pg, "2027-01-20T14:00:00Z");
  await etiqueta(pg, "companero-de-hoy", "Ajolote, nivel 2. Ajolote duerme tranquilo. Despierta en cuanto cumplas algo. Abrir");
  await toca(pg, "companero-de-hoy");
  await dice(pg, "22 de energía");
  await foto(pg, "68-companero-dormido");
  await toca(pg, "regresar");
  await toca(pg, "habito-Leer-marcar");
  await etiqueta(pg, "companero-de-hoy", "Ajolote, nivel 2. Ajolote está feliz: hoy ya cumpliste algo. Abrir");
});

caso("P46 repaso del día: tocar el aviso «¿Cumpliste hoy?» abre el repaso, ahí se marca con un toque y el aviso de hoy se retira; la hora se cambia o se apaga", async (abrir) => {
  const pg = await abrir();
  await guardaFlotante(pg);
  await eligeCompanero(pg, "tecolote");
  await eligeObjetivo(pg, "meditar");
  await eligeObjetivo(pg, "agua");
  await nuevoConTeclado(pg);
  await escribe(pg, "nueva-titulo", "Pagar la luz");
  await toca(pg, "nueva-guardar");
  await pg.waitForFunction(() => Object.keys(window.axiom.telefono()).filter((id) => id.startsWith("habito:@repaso:")).length === 7);
  igual((await repasos(pg))[0], "habito:@repaso:2027-01-04:2200-0", "el repaso de hoy a las 10:00 pm");
  // Tocar el aviso abre el repaso; no marca nada por sí solo.
  await pg.evaluate(() => window.axiom.tocarAviso("habito:@repaso:2027-01-04:2200-0"));
  await dice(pg, "¿Cumpliste hoy?");
  igual((await textoDe(pg, "repaso-cuenta")).trim(), "0 de 2 objetivos de hoy", "nada se marcó solo");
  await dice(pg, "Pendientes de hoy · 1");
  await foto(pg, "69-repaso");
  await toca(pg, "habito-Meditar-marcar");
  await dice(pg, "Hecho hoy · Meditar");
  igual((await textoDe(pg, "repaso-cuenta")).trim(), "1 de 2 objetivos de hoy", "uno marcado");
  igual((await repasos(pg))[0], "habito:@repaso:2027-01-04:2200-0", "todavía falta uno: el repaso de hoy sigue");
  await toca(pg, "habito-Tomar agua-marcar");
  igual((await textoDe(pg, "repaso-cuenta")).trim(), "Cumpliste todos tus objetivos de hoy", "todo marcado");
  await pg.waitForFunction(() => !Object.keys(window.axiom.telefono()).includes("habito:@repaso:2027-01-04:2200-0"));
  igual((await repasos(pg)).length, 6, "hoy ya no hace falta; los demás días siguen");
  // El pendiente también se puede completar desde aquí, y conserva su Deshacer.
  await toca(pg, "repaso-ficha-Pagar la luz-marcar");
  await dice(pg, "Completada · Pagar la luz");
  await toca(pg, "repaso-listo");
  await toca(pg, "pestana-Hoy"); // el repaso se abrió estando en Agenda; «Listo» regresa ahí
  await cuenta(pg, "3 de 3");
  // La hora se cambia en Ajustes y el teléfono se entera; apagado, no queda ninguno.
  await toca(pg, "ajustes");
  igual(await pg.getByTestId("ajuste-repaso-22:00").getAttribute("aria-checked"), "true", "10:00 pm de fábrica (0.9.1)");
  await toca(pg, "ajuste-repaso-21:00");
  await pg.waitForFunction(() => { const r = Object.keys(window.axiom.telefono()).filter((id) => id.startsWith("habito:@repaso:")); return r.length === 6 && r.every((id) => id.endsWith(":2100-0")); });
  await toca(pg, "ajuste-repaso-");
  await dice(pg, "Sin aviso de repaso.");
  await pg.waitForFunction(() => Object.keys(window.axiom.telefono()).filter((id) => id.startsWith("habito:@repaso:")).length === 0);
  // Los avisos propios de los hábitos no se tocaron.
  igual((await avisosDeHabito(pg)).length > 0, true, "los avisos de los objetivos siguen");
});

caso("P47 la app se llama Nemi en todo lo que se lee, el respaldo sale como .nemi y las pantallas nuevas caben y se tocan bien en claro y en oscuro", async (abrir) => {
  const pg = await abrir("datos=completo");
  await guardaFlotante(pg);
  await eligeCompanero(pg, "nopal");
  // Con tres semanas de datos ya tiene energía: lo cumplido antes de elegirlo también cuenta.
  await toca(pg, "companero-de-hoy");
  const avance = (await textoDe(pg, "companero-avance")).trim();
  if (!/^\d+ de energía · faltan? \d+ para el nivel \d+$/.test(avance)) throw new Error("El avance no se lee bien: " + avance);
  if (Number(avance.split(" ")[0]) < 20) throw new Error("Con tres semanas de datos debería pasar del nivel 1: " + avance);
  igual(await pg.getByTestId("guardados").count(), 1, "ya tiene premios guardados para darle");
  await foto(pg, "70-companero-con-historia");
  // Ninguna pantalla dice AXIOM.
  const revisar = async (donde) => {
    const texto = await pg.locator("body").innerText();
    if (/axiom/i.test(texto)) throw new Error(`${donde} todavía dice AXIOM: «${texto.match(/.{0,40}axiom.{0,40}/i)[0]}»`);
  };
  await revisar("Compañero");
  await toca(pg, "regresar");
  for (const p of ["Hoy", "Agenda", "Voz", "Metas", "Logros"]) {
    await toca(pg, "pestana-" + p);
    await revisar(p);
  }
  await toca(pg, "pestana-Hoy");
  await toca(pg, "ajustes");
  await revisar("Ajustes");
  await dice(pg, "«Nemi nota»");
  await toca(pg, "abrir-diagnostico");
  await dice(pg, "0.11.0 (vista previa)");
  await revisar("Diagnóstico");
  await toca(pg, "regresar");
  await toca(pg, "abrir-respaldo");
  await revisar("Respaldo");
  await toca(pg, "regresar");
  await toca(pg, "regresar");
  // Las pantallas nuevas: nada se sale a lo ancho y todo lo que se toca mide 48 o más, en claro y en oscuro.
  const medir = async (nombre) => {
    const m = await pg.evaluate(() => {
      const ancho = document.documentElement.clientWidth;
      const chicos = [];
      for (const e of document.querySelectorAll('[role="button"],[role="radio"],[role="checkbox"],[role="switch"],input')) {
        const r = e.getBoundingClientRect();
        if (r.width === 0 || r.bottom < 0) continue;
        if (r.width < 47.5 || r.height < 47.5) chicos.push(`${e.getAttribute("data-testid") ?? e.getAttribute("aria-label")} ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
      return { desborda: document.documentElement.scrollWidth > ancho + 0.5, chicos };
    });
    if (m.desborda) throw new Error(`${nombre} se sale a lo ancho`);
    if (m.chicos.length) throw new Error(`${nombre} tiene zonas de toque chicas: ${m.chicos.slice(0, 4).join(" · ")}`);
  };
  for (const tema of ["claro", "oscuro"]) {
    await toca(pg, "ajustes");
    await toca(pg, "ajuste-tema-" + tema);
    await medir("Ajustes");
    await toca(pg, "abrir-companero");
    await medir("Compañero");
    if (tema === "oscuro") await foto(pg, "71-companero-noche");
    await toca(pg, "elegir-companero");
    await medir("Elegir compañero");
    if (tema === "oscuro") await foto(pg, "72-elegir-companero-noche");
    await toca(pg, "regresar");
    await toca(pg, "abrir-repaso");
    await medir("Repaso");
    await toca(pg, "regresar");
    await toca(pg, "companero-objetivos");
    await medir("Objetivos");
    if (tema === "oscuro") await foto(pg, "73-objetivos-noche");
    await toca(pg, "objetivo-leer");
    await dice(pg, "Qué libro estás leyendo");
    await medir("Nuevo objetivo");
    await toca(pg, "regresar");
    await toca(pg, "regresar");
    await toca(pg, "regresar");
    await toca(pg, "regresar");
    if (tema === "oscuro") await foto(pg, "74-hoy-noche-con-companero");
  }
  // Hallazgo del mono 12 (0.9.0): un título de una sola palabra larguísima ensanchaba el mensaje con Deshacer y toda la
  // pantalla se salía a lo ancho. El mensaje parte la palabra y la pantalla conserva su ancho.
  await nuevoConTeclado(pg);
  await escribe(pg, "nueva-titulo", "a".repeat(200));
  await toca(pg, "nueva-guardar");
  await dice(pg, "Guardado en Hoy · aaaa");
  const ancho = await pg.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  if (ancho[0] > ancho[1] + 0.5) throw new Error(`Con un título larguísimo sin espacios la pantalla se sale a lo ancho (${ancho[0]} de ${ancho[1]})`);
  const boton = await pg.getByTestId("mensaje-accion").boundingBox();
  if (boton.x + boton.width > ancho[1]) throw new Error("Deshacer quedó fuera de la pantalla");
}, { viewport: { width: 412, height: 892 } });


// --- 0.10.0: el compañero flotante, lo que dice, cuidarlo, «Mi avance» y dictar un objetivo con sus días ---------------

/** La caja de una pieza en pantalla (o null si no está). */
const cajaDe = (pg, id) => pg.evaluate((i) => { const e = document.querySelector(`[data-testid="${i}"]`); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, d: r.right, b: r.bottom }; }, id);
const seTocan = (p, q) => !!p && !!q && p.x < q.d - 0.5 && q.x < p.d - 0.5 && p.y < q.b - 0.5 && q.y < p.b - 0.5;
/** Elige compañero desde el globo del huevo flotante. */
async function eligeDesdeElGlobo(pg, especie, nombre = "") {
  await toca(pg, "globo-accion");
  await dice(pg, "Elige a tu compañero");
  await toca(pg, "especie-" + especie);
  if (nombre) await escribe(pg, "companero-nombre-campo", nombre);
  await toca(pg, "companero-guardar");
  await dice(pg, "ya es tu compañero");
}
const globo = async (pg) => ((await pg.getByTestId("globo-texto").count()) ? (await textoDe(pg, "globo-texto")).trim() : null);

caso("P48 el compañero flota en todas las pantallas, nunca tapa el micrófono, la barra ni «Deshacer», se arrastra y recuerda su lugar", async (abrir, ir) => {
  const pg = await abrir("datos=completo");
  igual(await globo(pg), "¡Hola! Todavía soy un huevo. Elige quién quieres que salga de aquí.", "al abrir, el huevo saluda");
  await foto(pg, "75-huevo-flotante");
  await eligeDesdeElGlobo(pg, "ajolote", "Pipo");
  igual(await pg.getByTestId("criatura-ajolote").count(), 1, "en Hoy flota el ajolote, una sola vez");
  // Está en las cinco pestañas y en las pantallas interiores; en su propia pantalla y en la de elegirlo no se repite.
  const libre = async (donde) => {
    await pg.waitForTimeout(250);
    const b = await cajaDe(pg, "burbuja");
    if (!b) throw new Error(`${donde}: el compañero no flota`);
    for (const otra of ["pestana-Hoy", "pestana-Voz", "pestana-Logros", "mensaje", "regresar", "ajustes", "buscar", "nuevo"]) if (seTocan(b, await cajaDe(pg, otra))) throw new Error(`${donde}: el compañero tapa «${otra}»`);
    const g = await cajaDe(pg, "globo");
    for (const otra of ["pestana-Hoy", "pestana-Voz", "pestana-Logros", "mensaje"]) if (seTocan(g, await cajaDe(pg, otra))) throw new Error(`${donde}: el globo tapa «${otra}»`);
    const ancho = await pg.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    if (ancho[0] > ancho[1] + 0.5 || b.x < 0 || b.d > ancho[1] + 0.5 || (g && (g.x < 0 || g.d > ancho[1] + 0.5))) throw new Error(`${donde}: el compañero o su globo se salen a lo ancho`);
  };
  for (const [ancho, alto] of [[320, 568], [360, 740], [390, 844], [412, 892], [800, 1280]]) {
    await pg.setViewportSize({ width: ancho, height: alto });
    for (const p of ["Hoy", "Agenda", "Voz", "Metas", "Logros"]) {
      await toca(pg, "pestana-" + p);
      await libre(`${p} en ${ancho}×${alto}`);
      // Con el globo abierto tampoco tapa nada.
      await toca(pg, "burbuja");
      await pg.getByTestId("globo").waitFor();
      await libre(`${p} en ${ancho}×${alto} con el globo`);
      await toca(pg, "burbuja");
      igual(await pg.getByTestId("globo").count(), 0, "tocarlo otra vez cierra el globo");
    }
  }
  await pg.setViewportSize({ width: 390, height: 844 });
  await toca(pg, "pestana-Hoy");
  await toca(pg, "ajustes");
  await libre("Ajustes");
  await toca(pg, "abrir-habitos");
  await libre("Hábitos");
  await toca(pg, "regresar");
  await toca(pg, "abrir-companero");
  igual(await pg.getByTestId("burbuja").count(), 0, "en su pantalla ya se le ve en grande: no flota");
  await toca(pg, "elegir-companero");
  igual(await pg.getByTestId("burbuja").count(), 0, "en la de elegirlo tampoco");
  await toca(pg, "regresar");
  await toca(pg, "regresar");
  await toca(pg, "regresar");
  // Al cumplir algo aparece el mensaje con «Deshacer»: el compañero se sube y no lo tapa.
  await toca(pg, "hoy-ver-hechas");
  await toca(pg, "ficha-Leer 10 páginas-marcar");
  await dice(pg, "Completada · Leer 10 páginas");
  await libre("Hoy con «Deshacer» a la vista");
  const [b, m] = [await cajaDe(pg, "burbuja"), await cajaDe(pg, "mensaje")];
  if (b.b > m.y) throw new Error(`El compañero no quedó por encima del mensaje (termina en ${Math.round(b.b)} y el mensaje empieza en ${Math.round(m.y)})`);
  await foto(pg, "76-flotante-sobre-deshacer");
  await toca(pg, "mensaje-cerrar");
  await toca(pg, "globo-cerrar");
  // Se arrastra a la otra orilla, arriba; queda pegado a la orilla y no se abre nada por arrastrarlo.
  const antes = await cajaDe(pg, "burbuja");
  await pg.mouse.move((antes.x + antes.d) / 2, (antes.y + antes.b) / 2);
  await pg.mouse.down();
  await pg.mouse.move(200, 500, { steps: 6 });
  await pg.mouse.move(70, 260, { steps: 6 });
  await pg.mouse.up();
  await pg.waitForTimeout(400);
  const despues = await cajaDe(pg, "burbuja");
  if (despues.x > 20 || despues.y > 330 || despues.y < 180) throw new Error(`Arrastrado a la izquierda y arriba quedó en ${Math.round(despues.x)},${Math.round(despues.y)}`);
  igual(await pg.getByTestId("globo").count(), 0, "arrastrar no es tocar: el globo no se abre");
  igual(await pg.getByTestId("titulo-de-pantalla").count(), 0, "arrastrar no abre ninguna pantalla");
  await libre("Hoy, con el compañero a la izquierda");
  await foto(pg, "77-flotante-a-la-izquierda");
  // Nunca se puede dejar sobre la barra ni sobre el encabezado: soltarlo ahí lo deja en la orilla de su franja.
  for (const [x, y] of [[300, 840], [300, 5]]) {
    const c = await cajaDe(pg, "burbuja");
    await pg.mouse.move((c.x + c.d) / 2, (c.y + c.b) / 2);
    await pg.mouse.down();
    await pg.mouse.move(x, y, { steps: 8 });
    await pg.mouse.up();
    await pg.waitForTimeout(400);
    await libre(`Hoy, soltado en ${x},${y}`);
  }
  // Su lugar se conserva al volver a abrir.
  const lugar = await cajaDe(pg, "burbuja");
  await ir(pg, "datos=completo");
  await pg.getByTestId("burbuja").waitFor();
  const alVolver = await cajaDe(pg, "burbuja");
  igual([Math.round(alVolver.x), Math.round(alVolver.y)], [Math.round(lugar.x), Math.round(lugar.y)], "al volver a abrir sigue donde se dejó");
  // Con «reducir movimiento» sigue ahí y se puede tocar; no hace gestos ni parpadea (M284 revisa la regla).
  await pg.emulateMedia({ reducedMotion: "reduce" });
  await ir(pg, "datos=completo");
  await pg.getByTestId("burbuja").waitFor();
  await pg.waitForTimeout(600);
  const quieto = await pg.evaluate(() => { const e = document.querySelector('[data-testid="burbuja"] [data-testid^="criatura-"] > div'); return e ? getComputedStyle(e).transform : "no está"; });
  if (!/none|matrix\(1, 0, 0, 1, 0, 0\)/.test(quieto)) throw new Error("Con «reducir movimiento» el compañero se movió al abrir: " + quieto);
  // Se puede guardar en Ajustes y vuelve el del encabezado de Hoy.
  await pg.emulateMedia({ reducedMotion: "no-preference" });
  await guardaFlotante(pg);
  await etiqueta(pg, "companero-de-hoy", "Pipo, nivel", "empieza");
});

caso("P49 lo que dice: un mensaje distinto cada vez que se abre, con su botón; al cumplir algo festeja; nunca regaña", async (abrir, ir) => {
  const pg = await abrir("datos=completo");
  await eligeDesdeElGlobo(pg, "colibri", "Chispa");
  const dichos = [];
  for (let i = 0; i < 7; i++) {
    await ir(pg, "datos=completo");
    await pg.getByTestId("globo-texto").waitFor();
    dichos.push(await globo(pg));
  }
  for (let i = 1; i < dichos.length; i++) if (dichos[i] === dichos[i - 1]) throw new Error(`Dos aperturas seguidas dijeron lo mismo: «${dichos[i]}»`);
  if (new Set(dichos).size < 6) throw new Error("En siete aperturas casi no cambió lo que dice: " + dichos.join(" | "));
  if (!dichos.some((d) => d.startsWith("¿Sabías que…?"))) throw new Error("En siete aperturas no contó ningún dato curioso: " + dichos.join(" | "));
  if (!dichos.some((d) => /Ir al banco|Hoy faltan \d+ objetivos|para hoy/.test(d))) throw new Error("Nunca dijo lo que sigue hoy: " + dichos.join(" | "));
  if (!dichos.some((d) => /Reto de la semana|Ya llevas/.test(d))) throw new Error("Nunca felicitó ni habló del reto: " + dichos.join(" | "));
  for (const d of dichos) if (/fallaste|no cumpliste|deber[ií]as|tienes que|te aviso|te recuerdo|culpa/i.test(d) || d.length > 150) throw new Error("Mensaje fuera de tono o muy largo: " + d);
  await foto(pg, "78-globo-con-mensaje");
  // El botón del mensaje lleva a donde dice. Se busca el de darle premios.
  let vueltas = 0;
  while (!(await globo(pg)).includes("premios") && vueltas++ < 6) await ir(pg, "datos=completo").then(() => pg.getByTestId("globo-texto").waitFor());
  igual((await textoDe(pg, "globo-accion")).trim(), "Darle premios", "el mensaje de los premios trae su botón");
  await toca(pg, "globo-accion");
  await dice(pg, "Premios guardados · toca uno para dárselo");
  await toca(pg, "regresar");
  igual(await pg.getByTestId("globo").count(), 0, "después de usar su botón, el globo se cierra");
  // Al cumplir algo: festeja con una frase corta y el mensaje con «Deshacer» sigue en su lugar.
  await toca(pg, "habito-Meditar 30 minutos-marcar");
  await dice(pg, "Hecho hoy · Meditar 30 minutos");
  const festejo = await globo(pg);
  if (!/\+1 loto/.test(festejo ?? "")) throw new Error("Al cumplir no festejó con el premio: " + festejo);
  igual(await pg.getByTestId("mensaje-accion").count(), 1, "«Deshacer» sigue a la vista");
  await foto(pg, "79-festeja-al-cumplir");
  await toca(pg, "globo-cerrar");
  await toca(pg, "burbuja");
  // «Cómo está» abre su pantalla (si el mensaje ya trae un botón que lleva ahí, no se repite).
  await pg.getByTestId("globo").waitFor();
  await toca(pg, (await pg.getByTestId("globo-verlo").count()) ? "globo-verlo" : "globo-accion");
  await dice(pg, "Premios guardados");
});

caso("P50 cuidarlo: darle un premio sube su barra y se puede deshacer; si pasan los días baja poco a poco, sin perder nivel; «Darle lo que necesita»", async (abrir) => {
  const pg = await abrir();
  await eligeDesdeElGlobo(pg, "jaguar", "Balam");
  await eligeObjetivo(pg, "gimnasio");
  await toca(pg, "habito-Ir al gimnasio-marcar");
  await dice(pg, "Hecho hoy · Ir al gimnasio · 1 de 4 esta semana · +1 pesa");
  const aSuPantalla = async () => { await toca(pg, "ajustes"); await toca(pg, "abrir-companero"); await dice(pg, "Cómo está"); };
  await aSuPantalla();
  igual((await textoDe(pg, "cuidado-frase")).trim(), "Dale a Balam su primer premio y verás cómo se pone.", "sin darle nada, no está «mal»: está esperando");
  igual([(await textoDe(pg, "barra-fuerza")).trim(), (await textoDe(pg, "guardado-pesa")).trim()], ["Sin estrenar", "1"], "la pesa ganada está guardada");
  const energia = (await textoDe(pg, "companero-avance")).trim();
  await foto(pg, "80-companero-con-premio-guardado");
  await toca(pg, "dar-pesa");
  await dice(pg, "Le diste 1 pesa a Balam");
  igual((await textoDe(pg, "barra-fuerza")).trim(), "68 · Bien", "50 de arranque más 18 de una pesa (plan de 4 por semana)");
  igual(await pg.getByTestId("dar-pesa").count(), 0, "ya no queda ninguna guardada");
  await dice(pg, "Ya le diste todo lo que tenías.");
  igual((await textoDe(pg, "companero-avance")).trim(), energia, "darle premios no cambia la energía ni el nivel");
  await foto(pg, "81-companero-cuidado");
  // Deshacer: la pesa vuelve a estar guardada y la barra, sin estrenar.
  await toca(pg, "mensaje-accion");
  igual([(await textoDe(pg, "barra-fuerza")).trim(), (await textoDe(pg, "guardado-pesa")).trim()], ["Sin estrenar", "1"], "deshacer devuelve la pesa");
  await toca(pg, "dar-pesa");
  await dice(pg, "Le diste 1 pesa a Balam");
  // Pasan los días sin darle nada: baja 8 por día, hasta el piso de 10. Nunca pierde nivel ni energía.
  await enFecha(pg, "2027-01-07T14:00:00Z");
  await aSuPantalla();
  igual((await textoDe(pg, "barra-fuerza")).trim(), "44 · Bien", "tres días después: 68 − 24");
  await enFecha(pg, "2027-01-20T14:00:00Z");
  await etiqueta(pg, "burbuja", "Balam dice:", "empieza");
  igual(await pg.getByTestId("burbuja-pide").count(), 0, "sin premios guardados no hay nada que pedirle al dueño");
  await aSuPantalla();
  igual((await textoDe(pg, "barra-fuerza")).trim(), "10 · Baja", "no baja del piso");
  igual((await textoDe(pg, "cuidado-frase")).trim(), "A Balam le falta fuerza. Con un premio se repone.", "lo dice sin regaños");
  igual((await textoDe(pg, "companero-avance")).trim(), energia, "descuidarlo no le quita energía");
  igual((await textoDe(pg, "companero-ficha")).trim(), "Jaguar · Cría · Nivel 1", "ni nivel");
  await foto(pg, "82-companero-con-fuerza-baja");
  // Mi avance guarda el registro: lo que se le dio y lo que se deshizo.
  await toca(pg, "abrir-avance");
  const registro = (await textoDe(pg, "avance-cuidados")).replace(/\s+/g, " ");
  if ((registro.match(/1 pesa/g) ?? []).length !== 2 || (registro.match(/se deshizo/g) ?? []).length !== 1) throw new Error("El registro de cuidados no trae las dos veces (una deshecha): " + registro);
});

caso("P51 «Darle lo que necesita» llena sus barras de un toque y se deshace de un toque; «Mi avance» cuenta la misma historia que el compañero", async (abrir) => {
  const pg = await abrir("datos=completo");
  await eligeDesdeElGlobo(pg, "tortuga");
  igual(await pg.getByTestId("burbuja-pide").count(), 1, "con premios guardados y sin estrenar, lleva su puntito");
  await toca(pg, "ajustes");
  await toca(pg, "abrir-companero");
  const antes = Number((await textoDe(pg, "guardado-libro")).trim());
  await toca(pg, "dar-lo-que-necesita");
  await dice(pg, "premios a Tortuga");
  await dice(pg, "Tortuga está radiante: lo tienes muy bien cuidado.");
  for (const c of ["fuerza", "salud", "mente", "orden"]) igual((await textoDe(pg, "barra-" + c)).trim(), "100 · Alta", c);
  igual(await pg.getByTestId("radiante").count(), 1, "radiante, con su brillo");
  igual(await pg.getByTestId("dar-lo-que-necesita").count(), 0, "lleno, ya no pide nada");
  const quedan = Number((await textoDe(pg, "guardado-libro")).trim());
  if (!(quedan > 0 && quedan < antes)) throw new Error(`Debió gastar solo los libros necesarios: había ${antes} y quedan ${quedan}`);
  await foto(pg, "83-companero-radiante");
  await toca(pg, "mensaje-accion");
  igual((await textoDe(pg, "barra-mente")).trim(), "Sin estrenar", "deshacer lo devuelve todo");
  igual(Number((await textoDe(pg, "guardado-libro")).trim()), antes, "los libros vuelven");
  // El reto de la semana está a la vista, con su cuenta.
  if (!/^(Llevas \d+ de \d+ · Premio: una medalla|¡Cumplido! Ganaste una medalla\.)$/.test((await textoDe(pg, "reto-avance")).trim())) throw new Error("El reto no se lee bien: " + (await textoDe(pg, "reto-avance")));
  // Mi avance: la misma energía y el mismo nivel que se ven en el compañero.
  const [energia] = (await textoDe(pg, "companero-avance")).trim().split(" ");
  const nivel = (await textoDe(pg, "companero-ficha")).trim().split("Nivel ")[1];
  await toca(pg, "abrir-avance");
  igual((await textoDe(pg, "avance-energia")).trim(), `Todo eso suma ${energia} de energía: por eso Tortuga va en el nivel ${nivel}.`, "la historia y el compañero coinciden");
  for (const id of ["avance-dias", "avance-marcas", "avance-pendientes", "avance-semanas"]) if (!(Number((await textoDe(pg, id)).trim()) > 0)) throw new Error(id + " debería tener algo con tres semanas de datos");
  await foto(pg, "85-mi-avance");
  await dice(pg, "Tus últimas ocho semanas");
  await dice(pg, "Tu mejor día");
  await dice(pg, "Tortuga subió al nivel");
  await dice(pg, "Gaceta UNAM");
  // Lo deshecho no cuenta como dado, pero sí queda en el registro: el historial no se borra.
  const registro = (await textoDe(pg, "avance-cuidados")).replace(/\s+/g, " ");
  if (!/se deshizo/.test(registro)) throw new Error("El registro no conserva lo deshecho: " + registro);
});

caso("P52 «Nuevo objetivo gimnasio lunes, miércoles y viernes a las 7 de la mañana» abre su formulario con esos días; vacío, «Mi avance» invita a empezar", async (abrir) => {
  const pg = await abrir();
  igual(await pg.getByTestId("globo").count(), 1, "al abrir, el compañero saluda");
  await toca(pg, "pestana-Logros");
  igual(await pg.getByTestId("globo").count(), 0, "al pasar a otra pantalla, el globo se cierra solo");
  await toca(pg, "logros-avance");
  await dice(pg, "Aquí se va a escribir tu historia");
  await toca(pg, "regresar");
  await dicta(pg, "Nuevo objetivo gimnasio lunes, miércoles y viernes a las 7 de la mañana");
  await dice(pg, "Esto fue lo que entendí. Revísalo y guárdalo.");
  igual(await pg.getByTestId("habito-nombre").inputValue(), "Gimnasio", "el nombre, sin los días ni la hora");
  igual(await pg.getByTestId("globo").count(), 0, "el saludo del compañero se cerró al cambiar de pantalla: no tapa el formulario");
  igual(await pg.getByTestId("burbuja").count(), 1, "pero él sigue ahí");
  igual(await Promise.all([1, 2, 3, 4, 5, 6, 7].map((d) => pg.getByTestId("dia-" + d).getAttribute("aria-checked"))), ["true", "false", "true", "false", "true", "false", "false"], "lunes, miércoles y viernes");
  await foto(pg, "84-objetivo-dictado-con-dias");
  await toca(pg, "habito-guardar");
  await dice(pg, "Hábito creado · Gimnasio · lun, mié y vie");
});

// --- 0.11.0: la voz que entiende ---------------------------------------------------------------------------------------

caso("P53 «gym 6:30»: pregunta hoy en la tarde o mañana temprano, lo pone en Ejercicio y cada ficha de «Entendí» se corrige con un toque", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, "gym 6:30");
  await dice(pg, "¿A qué hora?");
  await dice(pg, "Hoy 18:30");
  await dice(pg, "Mañana 06:30");
  igual(await cuantas(pg, "Gym"), 0, "preguntar no guarda nada");
  await foto(pg, "87-gym-630-pregunta");
  await toca(pg, "hora-18:30");
  await dice(pg, "Entendí esto. Toca una ficha para cambiarla.");
  igual([await textoDe(pg, "entendi-dia"), await textoDe(pg, "entendi-hora"), await textoDe(pg, "entendi-tipo")], ["Hoy", "Aviso 18:30", "Ejercicio"], "lo que entendió, en tres fichas");
  await foto(pg, "88-entendi-fichas");
  // El tipo: dice por qué lo dedujo y se cambia con un toque.
  await toca(pg, "entendi-tipo");
  await dice(pg, "Lo puse en Ejercicio por «gym».");
  await foto(pg, "89-entendi-tipo");
  await toca(pg, "clase-salud");
  igual(await textoDe(pg, "entendi-tipo"), "Salud", "el tipo elegido a mano");
  // El día: mañana conserva la hora del aviso.
  await toca(pg, "entendi-dia");
  await toca(pg, "otro-dia-2027-01-05");
  igual([await textoDe(pg, "entendi-dia"), await textoDe(pg, "entendi-hora")], ["Mañana", "Aviso 18:30"], "cambió el día y la hora se quedó");
  // La hora: se escribe otra, o se quita.
  await toca(pg, "entendi-hora");
  await escribe(pg, "campo-hora", "19:15");
  await toca(pg, "otra-hora-poner");
  igual(await textoDe(pg, "entendi-hora"), "Aviso 19:15", "la hora corregida");
  igual(await textoDe(pg, "entendi-tipo"), "Salud", "corregir la hora no pierde el tipo elegido");
  await toca(pg, "previa-guardar");
  await dice(pg, "Guardado en Mañana · Gym");
  // En la Agenda se ve con su tipo; en su detalle se explica y se puede cambiar.
  igual(await textoDe(pg, "agenda-Gym-tipo"), "Salud", "el renglón lleva su tipo");
  await toca(pg, "agenda-Gym-abrir");
  await dice(pg, "Tú lo acomodaste aquí.");
  await foto(pg, "90-detalle-con-tipo");
  await toca(pg, "regresar");
  // Y de eso aprende: el siguiente «gym» ya llega como Salud, y lo dice.
  await dicta(pg, "gym a las 8 de la noche");
  await dice(pg, "Entendí esto.");
  igual(await textoDe(pg, "entendi-tipo"), "Salud", "aprendió de la corrección");
  await toca(pg, "entendi-tipo");
  await dice(pg, "como tú lo acomodaste antes");
});

caso("P54 «Salida con mis amigos a las 7pm» se entiende de una: hoy, aviso 19:00 y tipo Personas; en Hoy se ve con su tipo", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, "Salida con mis amigos a las 7pm");
  await dice(pg, "Entendí esto.");
  igual(await pg.getByTestId("previa-titulo").inputValue(), "Salida con mis amigos", "el título, sin la hora");
  igual([await textoDe(pg, "entendi-dia"), await textoDe(pg, "entendi-hora"), await textoDe(pg, "entendi-tipo")], ["Hoy", "Aviso 19:00", "Personas"], "día, hora y tipo");
  await toca(pg, "previa-guardar");
  await dice(pg, "Guardado en Hoy · Salida con mis amigos");
  igual(await textoDe(pg, "ficha-Salida con mis amigos-tipo"), "Personas", "en Hoy se ve su tipo");
  await foto(pg, "91-hoy-con-tipos");
  // Otras maneras de decir la hora de prisa.
  await dicta(pg, "dentista mañana 10 am");
  await dice(pg, "Entendí esto.");
  igual([await pg.getByTestId("previa-titulo").inputValue(), await textoDe(pg, "entendi-dia"), await textoDe(pg, "entendi-hora"), await textoDe(pg, "entendi-tipo")], ["Dentista", "Mañana", "Aviso 10:00", "Salud"], "«dentista mañana 10 am»");
  // Sin hora dicha no hay alarma: nunca se inventa.
  await dicta(pg, "tengo que llevar el carro al taller");
  await dice(pg, "Entendí esto.");
  igual([await pg.getByTestId("previa-titulo").inputValue(), await textoDe(pg, "entendi-hora"), await textoDe(pg, "entendi-tipo")], ["Llevar el carro al taller", "Sin alarma", "Casa"], "sin «tengo que» y sin hora inventada");
  // Y desde ahí mismo se puede volver nota.
  await toca(pg, "previa-como-nota");
  await dice(pg, "Nota · revisa antes de guardar");
});

caso("P55 lo que se repite va a Objetivos sin decir «nuevo objetivo»: «cada martes y jueves clase de inglés a las 7 de la tarde»", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, "cada martes y jueves clase de inglés a las 7 de la tarde");
  await dice(pg, "Esto fue lo que entendí. Revísalo y guárdalo.");
  igual(await pg.getByTestId("habito-nombre").inputValue(), "Clase de inglés", "el nombre, sin los días ni la hora");
  igual(await Promise.all([1, 2, 3, 4, 5, 6, 7].map((d) => pg.getByTestId("dia-" + d).getAttribute("aria-checked"))), ["false", "true", "false", "true", "false", "false", "false"], "martes y jueves");
  await foto(pg, "92-repetido-a-objetivos");
  await toca(pg, "habito-guardar");
  await dice(pg, "Hábito creado · Clase de inglés · mar y jue");
  igual(await cuantas(pg, "Clase de inglés"), 0, "no se creó ningún pendiente suelto");
  // Dos fechas sueltas no son un ritmo: eso sigue siendo una duda, no un objetivo.
  await dicta(pg, "el lunes y el martes junta");
  await dice(pg, "Di un solo día claro");
});

caso("P56 nunca se pierde lo dicho: «idea: …» es nota, un dato se propone como nota, y lo que no se entiende se puede guardar tal cual", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, "idea: regalo para mamá");
  await dice(pg, "Nota guardada · Regalo para mamá");
  await dicta(pg, "el wifi de la oficina es casa123");
  await dice(pg, "Nota · revisa antes de guardar");
  await dice(pg, "El wifi de la oficina es casa123");
  await dice(pg, "Mejor como pendiente");
  await toca(pg, "nota-confirmar");
  await dice(pg, "Nota guardada · El wifi de la oficina es casa123");
  // No se entendió: primero la pregunta corta y la salida de guardarlo como nota.
  await dicta(pg, "el viernes");
  await dice(pg, "Escribe la acción y una sola fecha clara.");
  await dice(pg, "Guardarlo como nota");
  await noDice(pg, "Así sí te entiendo");
  // A la segunda, ejemplos que sí funcionan.
  await dicta(pg, "el sábado");
  await dice(pg, "Así sí te entiendo. Toca una para probar:");
  await foto(pg, "93-no-entendi-con-salida");
  await toca(pg, "duda-como-nota");
  await dice(pg, "Nota guardada · el sábado");
  await abre(pg, "notas");
  await dice(pg, "Regalo para mamá");
  await dice(pg, "El wifi de la oficina es casa123");
  await dice(pg, "el sábado");
});

caso("P57 «gym 6:30» y ya existe el objetivo «Ir al gym»: ofrece poner el aviso en el objetivo en vez de crear un pendiente, con Deshacer", async (abrir) => {
  const pg = await abrir("datos=completo", "2027-01-07T14:00:00Z"); // jueves 08:00 en Monterrey
  await dicta(pg, "gym 6:30");
  await toca(pg, "hora-18:30");
  await dice(pg, "Se parece a tu objetivo «Ir al gym»");
  await foto(pg, "94-gym-es-tu-objetivo");
  await toca(pg, "aviso-al-objetivo");
  await dice(pg, "«Ir al gym» ahora avisa a las 18:30. No se creó ningún pendiente.");
  igual(await cuantas(pg, "Gym"), 0, "no quedó un pendiente suelto");
  await toca(pg, "mensaje-accion");
  await abre(pg, "habitos");
  await dice(pg, "Ir al gym");
});

caso("P58 «Prueba decir…» enseña tres frases que sí se entienden; de noche, «gym 6:30» pregunta si es para mañana", async (abrir) => {
  const pg = await abrir("", "2027-01-05T02:00:00Z"); // lunes 20:00 en Monterrey
  await toca(pg, "pestana-Voz");
  await dice(pg, "Prueba decir:");
  igual(await pg.getByTestId("prueba-decir").getByRole("button").count(), 3, "tres sugerencias");
  await foto(pg, "95-prueba-decir");
  // Tocar una sugerencia es lo mismo que decirla: llega a revisar, no se guarda sola.
  await pg.getByTestId("prueba-decir").getByRole("button").first().click();
  await dice(pg, "Tú confirmas");
  await toca(pg, "pestana-Hoy");
  await dice(pg, "Planea tu día"); // sigue vacío: una sugerencia tocada no guarda nada
  await dicta(pg, "gym 6:30");
  await dice(pg, "Hoy ya pasó esa hora");
  await dice(pg, "¿Lo dejo para mañana? No lo cambio sin que me digas.");
  await dice(pg, "Mañana 06:30");
  await dice(pg, "Mañana 18:30");
  await foto(pg, "96-ya-paso-manana");
  await toca(pg, "hora-06:30");
  igual([await textoDe(pg, "entendi-dia"), await textoDe(pg, "entendi-hora"), await textoDe(pg, "entendi-tipo")], ["Mañana", "Aviso 06:30", "Ejercicio"], "mañana a las 6:30, elegido por la persona");
  await toca(pg, "previa-guardar");
  await dice(pg, "Guardado en Mañana · Gym");
});


// ── 0.11.0 · Lo mejor de las apps de pendientes y de los asistentes, dentro del teléfono ─────────────────────────────

caso("P59 preguntas como a un asistente: «¿qué tengo mañana?», «¿cuándo es el dentista?» y «¿qué sigue?» se contestan con lo guardado y no guardan nada", async (abrir) => {
  const pg = await abrir();
  for (const frase of ["dentista mañana 10 am", "Salida con mis amigos a las 7pm"]) {
    await dicta(pg, frase);
    await dice(pg, "Entendí esto.");
    await toca(pg, "previa-guardar");
    await dice(pg, "Guardado en");
  }
  await dicta(pg, "¿Qué tengo mañana?");
  await dice(pg, "Esto es lo que tienes");
  igual((await textoDe(pg, "respuesta-texto")).trim(), "Para mañana martes 5 de enero tienes 1 pendiente. El primero con hora: Dentista, a las 10:00.", "la respuesta sale de lo guardado");
  igual(await pg.getByTestId("respuesta-Dentista").count(), 1, "trae el pendiente para abrirlo");
  igual(await pg.getByTestId("respuesta-Salida con mis amigos").count(), 0, "lo de hoy no es de mañana");
  await foto(pg, "97-pregunta-que-tengo-manana");
  await toca(pg, "respuesta-listo");
  await dicta(pg, "cuándo es el dentista");
  igual((await textoDe(pg, "respuesta-texto")).trim(), "Dentista es mañana martes 5 de enero a las 10:00.", "día y hora tal cual");
  await dicta(pg, "qué sigue");
  await dice(pg, "Sigue Salida con mis amigos, a las 19:00 (en 11 horas).");
  // Desde la respuesta se abre el pendiente.
  await toca(pg, "respuesta-Salida con mis amigos-abrir");
  await dice(pg, "Personas");
  await toca(pg, "regresar");
  // Lo que no existe se dice, y la frase no se pierde: se puede guardar como nota.
  await dicta(pg, "cuándo es el vuelo");
  await dice(pg, "No encontré ningún pendiente con «vuelo».");
  await toca(pg, "respuesta-como-nota");
  await dice(pg, "Nota guardada");
  // Preguntar no creó pendientes: siguen siendo dos.
  await toca(pg, "pestana-Agenda");
  await dice(pg, "Hoy · 1");
  await dice(pg, "Mañana · 1");
});

caso("P60 posponer con buenas opciones (mañana, el sábado o el lunes) y lo de hoy por mañana, tarde y noche, con lo que no tiene hora aparte", async (abrir) => {
  const pg = await abrir();
  await teclea(pg, "lavar el carro");
  await toca(pg, "previa-guardar");
  await dice(pg, "Guardado en Hoy");
  await toca(pg, "pestana-Hoy");
  // Con pocos pendientes no hay letreros de mañana, tarde o noche.
  await noDice(pg, "Sin hora ·");
  // Posponer: es lunes, así que se ofrecen mañana, el sábado y el lunes que viene.
  await toca(pg, "sigue-mover");
  igual(await Promise.all(["sigue-manana", "sigue-sabado", "sigue-lunes", "sigue-otro-dia"].map((id) => pg.getByTestId(id).count())), [1, 1, 1, 1], "las opciones para pasar de día");
  await foto(pg, "99-posponer-opciones");
  await toca(pg, "sigue-sabado");
  await dice(pg, "Lavar el carro · pasó al sábado");
  await dice(pg, "Planea tu día"); // hoy quedó libre
  // Y se puede deshacer: vuelve a hoy.
  await toca(pg, "mensaje-accion");
  igual((await textoDe(pg, "sigue-titulo")).trim(), "Lavar el carro", "Deshacer lo regresa a hoy");
  // Otra vez al sábado, ahora sí: en la Agenda aparece en su día.
  await toca(pg, "sigue-mover");
  await toca(pg, "sigue-sabado");
  await toca(pg, "pestana-Agenda");
  await dice(pg, "Sáb 9 ene · 1");
  await dice(pg, "Hoy · 0");
  await toca(pg, "agenda-Lavar el carro-abrir");
  await toca(pg, "regresar");
  for (const frase of ["junta a las 9 am", "comida con Ana a las 2 pm", "cine a las 8 pm", "comprar leche", "pagar la luz"]) {
    await teclea(pg, frase);
    await dice(pg, "Entendí esto.");
    await toca(pg, "previa-guardar");
    await dice(pg, "Guardado en Hoy");
  }
  await toca(pg, "pestana-Hoy");
  igual((await textoDe(pg, "sigue-titulo")).trim(), "Junta", "lo que sigue es lo de la hora más cercana");
  await dice(pg, "En la tarde · 1");
  await dice(pg, "En la noche · 1");
  await dice(pg, "Sin hora · 2");
  igual(await pg.getByTestId("parte-manana").count(), 0, "la de la mañana ya está arriba, en «Lo que sigue»");
  igual(await pg.getByTestId("parte-tarde").getByTestId("ficha-Comida con Ana").count(), 1, "cada una en su parte");
  igual(await pg.getByTestId("parte-noche").getByTestId("ficha-Cine").count(), 1, "cada una en su parte");
  igual(await pg.getByTestId("parte-sin_hora").locator('[data-testid^="ficha-"][data-testid$="-abrir"]').count(), 2, "las que no tienen hora van juntas, sin hora inventada");
  await foto(pg, "98-hoy-por-partes");
});

caso("P61 el cierre de la noche: en el repaso, cada pendiente que quedó se pasa a mañana o a otro día con un toque; lo que no se toca conserva su fecha", async (abrir) => {
  const pg = await abrir("", "2027-01-05T04:10:00Z"); // lunes 22:10 en Monterrey
  await guardaFlotante(pg);
  await eligeCompanero(pg, "colibri");
  for (const frase of ["lavar el carro", "comprar leche"]) {
    await teclea(pg, frase);
    await toca(pg, "previa-guardar");
    await dice(pg, "Guardado en Hoy");
  }
  await toca(pg, "pestana-Hoy");
  await abre(pg, "companero");
  await toca(pg, "abrir-repaso");
  await dice(pg, "¿Cumpliste hoy?");
  await dice(pg, "Pendientes de hoy · 2");
  await dice(pg, "Lo que no toques se queda con su fecha: nada se pasa solo a mañana.");
  await foto(pg, "100-cierre-de-la-noche");
  await toca(pg, "repaso-manana-Lavar el carro");
  await dice(pg, "Lavar el carro · pasó a mañana");
  await dice(pg, "Pendientes de hoy · 1");
  await toca(pg, "repaso-listo");
  await toca(pg, "pestana-Agenda");
  await dice(pg, "Hoy · 1"); // «Comprar leche» no se tocó: sigue en hoy
  await dice(pg, "Mañana · 1");
  igual(await pg.getByTestId("agenda-Comprar leche").count(), 1, "lo que no se tocó conserva su fecha");
});

caso("P62 listas por tipo: en la Agenda se ve solo un tipo con un toque, y quitar el filtro regresa todo", async (abrir) => {
  const pg = await abrir();
  for (const frase of ["gym", "comprar leche", "cena con mi mamá mañana"]) {
    await teclea(pg, frase);
    await toca(pg, "previa-guardar");
    await dice(pg, "Guardado");
  }
  await toca(pg, "pestana-Agenda");
  igual((await textoDe(pg, "filtro-todo")).includes("Todo · 3"), true, "cuenta todo lo pendiente");
  igual(await Promise.all(["filtro-ejercicio", "filtro-compras", "filtro-personas", "filtro-trabajo"].map((id) => pg.getByTestId(id).count())), [1, 1, 1, 0], "solo los tipos que sí hay");
  await toca(pg, "filtro-compras");
  igual(await Promise.all(["agenda-Comprar leche", "agenda-Gym", "agenda-Cena con mi mamá"].map((id) => pg.getByTestId(id).count())), [1, 0, 0], "solo compras");
  await dice(pg, "Sin pendientes de Compras para los próximos días.");
  await foto(pg, "101-agenda-por-tipo");
  await toca(pg, "filtro-personas");
  await dice(pg, "Nada de Personas para hoy.");
  igual(await pg.getByTestId("agenda-Cena con mi mamá").count(), 1, "la cena de mañana");
  await toca(pg, "filtro-todo");
  igual(await Promise.all(["agenda-Comprar leche", "agenda-Gym", "agenda-Cena con mi mamá"].map((id) => pg.getByTestId(id).count())), [1, 1, 1], "todo de vuelta");
});

caso("P63 «Lo que Nemi sabe de ti»: muestra lo que aprendió y de dónde, se puede olvidar con un toque y deshacer", async (abrir) => {
  const pg = await abrir();
  await abre(pg, "aprendido");
  await dice(pg, "Lo que Nemi sabe de ti");
  await dice(pg, "Todavía ninguna.");
  await dice(pg, "Nemi no guarda tu voz");
  await toca(pg, "aprendido-listo");
  await toca(pg, "regresar");
  await teclea(pg, "ensayo con la banda");
  await dice(pg, "Entendí esto.");
  await toca(pg, "entendi-tipo");
  await toca(pg, "clase-personas");
  await toca(pg, "previa-guardar");
  await dice(pg, "Guardado en Hoy");
  // Ya lo aprendió: otro pendiente con «banda» llega como Personas.
  await teclea(pg, "foto de la banda");
  igual(await textoDe(pg, "entendi-tipo"), "Personas", "aprendió de la corrección");
  await toca(pg, "pestana-Hoy");
  await abre(pg, "aprendido");
  await dice(pg, "«banda» va en Personas");
  await dice(pg, "Lo aprendí de 1 pendiente que acomodaste.");
  await foto(pg, "102-lo-que-nemi-sabe");
  await toca(pg, "olvidar-banda");
  await dice(pg, "Olvidé que «banda» va en Personas");
  await dice(pg, "Todavía ninguna.");
  await toca(pg, "mensaje-accion"); // Deshacer
  await dice(pg, "«banda» va en Personas");
});

caso("P64 lo que corrigió la auditoría, en pantalla: una duración no es alarma, «sin alarma» de noche se queda en hoy y un dato se vuelve pendiente leyendo su fecha", async (abrir) => {
  const pg = await abrir("", "2027-01-05T04:40:00Z"); // lunes 22:40 en Monterrey
  await teclea(pg, "ayuno de 16 horas");
  await dice(pg, "Entendí esto.");
  igual([await pg.getByTestId("previa-titulo").inputValue(), await textoDe(pg, "entendi-dia"), await textoDe(pg, "entendi-hora")], ["Ayuno de 16 horas", "Hoy", "Sin alarma"], "16 horas es lo que dura, no una hora");
  await dicta(pg, "gym 6:30");
  await dice(pg, "Hoy ya pasó esa hora");
  await toca(pg, "hora-sin-alarma");
  igual([await textoDe(pg, "entendi-dia"), await textoDe(pg, "entendi-hora")], ["Hoy", "Sin alarma"], "sin alarma no se pasa solo a mañana");
  // Un dato se propone como nota; «Mejor como pendiente» vuelve a leer la frase.
  await teclea(pg, "la clave del portón es 4521");
  await dice(pg, "Nota · revisa antes de guardar");
  await toca(pg, "apunte-como-pendiente");
  await dice(pg, "Entendí esto.");
  igual(await pg.getByTestId("previa-titulo").inputValue(), "La clave del portón es 4521", "como pendiente conserva lo dicho");
  // Un dato con fecha ya llega como pendiente, con su día.
  await teclea(pg, "el seguro vence el 30");
  await dice(pg, "Entendí esto.");
  igual([await pg.getByTestId("previa-titulo").inputValue(), (await textoDe(pg, "entendi-dia")).includes("30")], ["El seguro vence", true], "conserva el día 30");
  // Y una palabra rara en el título no rompe ninguna pantalla.
  await teclea(pg, "llamar al constructor");
  await toca(pg, "previa-guardar");
  await dice(pg, "Guardado en Hoy · Llamar al constructor");
  await toca(pg, "pestana-Hoy");
  await dice(pg, "Llamar al constructor");
  await toca(pg, "pestana-Agenda");
  await toca(pg, "agenda-Llamar al constructor-abrir");
  await dice(pg, "Tipo");
});

/** Nada se sale a lo ancho y todo lo que se toca mide 48 o más (la misma medida que usa P47). */
async function cabeYSeToca(pg, nombre) {
  const m = await pg.evaluate(() => {
    const ancho = document.documentElement.clientWidth;
    const chicos = [];
    for (const e of document.querySelectorAll('[role="button"],[role="radio"],[role="checkbox"],[role="switch"],input')) {
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.bottom < 0) continue;
      if (r.width < 47.5 || r.height < 47.5) chicos.push(`${e.getAttribute("data-testid") ?? e.getAttribute("aria-label")} ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    return { desborda: document.documentElement.scrollWidth > ancho + 0.5, chicos };
  });
  if (m.desborda) throw new Error(`${nombre} se sale a lo ancho`);
  if (m.chicos.length) throw new Error(`${nombre} tiene zonas de toque chicas: ${m.chicos.slice(0, 4).join(" · ")}`);
}

caso("P65 lo nuevo de la 0.11.0 cabe y se toca bien en claro y en oscuro: «Entendí» con sus paneles, la respuesta, Hoy por partes, la ficha con su tipo, el filtro y «Lo que Nemi sabe de ti»", async (abrir) => {
  const pg = await abrir();
  for (const frase of ["junta a las 9 am", "comida con Ana a las 2 pm", "cine a las 8 pm", "comprar leche", "pagar la luz"]) {
    await teclea(pg, frase);
    await toca(pg, "previa-guardar");
    await dice(pg, "Guardado en Hoy");
  }
  for (const tema of ["claro", "oscuro"]) {
    const noche = tema === "oscuro";
    await toca(pg, "pestana-Hoy");
    await toca(pg, "ajustes");
    await toca(pg, "ajuste-tema-" + tema);
    await toca(pg, "abrir-aprendido");
    await dice(pg, "Lo que Nemi sabe de ti");
    await cabeYSeToca(pg, `«Lo que Nemi sabe», ${tema}`);
    await toca(pg, "aprendido-listo");
    await toca(pg, "regresar");
    // Hoy con sus partes del día. «Mover» en un pendiente con aviso abre su ficha (ahí se decide qué pasa con el aviso).
    await dice(pg, "En la tarde · 1");
    await cabeYSeToca(pg, `Hoy por partes, ${tema}`);
    if (noche) await foto(pg, "103-hoy-por-partes-noche");
    await toca(pg, "sigue-mover");
    await dice(pg, "Nemi lo puso en Trabajo por «junta».");
    await cabeYSeToca(pg, `La ficha con su tipo, ${tema}`);
    await toca(pg, "regresar");
    // La Agenda con su filtro por tipo.
    await toca(pg, "pestana-Agenda");
    await toca(pg, "filtro-compras");
    await cabeYSeToca(pg, `Agenda con filtro, ${tema}`);
    await toca(pg, "filtro-todo");
    // La respuesta a una pregunta.
    await dicta(pg, "¿Qué sigue?");
    await dice(pg, "Esto es lo que tienes");
    await cabeYSeToca(pg, `La respuesta, ${tema}`);
    if (noche) await foto(pg, "104-respuesta-noche");
    await toca(pg, "respuesta-listo");
    // «Entendí» y cada uno de sus tres paneles.
    await teclea(pg, "dentista mañana 10 am");
    await dice(pg, "Entendí esto.");
    await cabeYSeToca(pg, `«Entendí», ${tema}`);
    for (const ficha of ["entendi-dia", "entendi-hora", "entendi-tipo"]) {
      await toca(pg, ficha);
      await cabeYSeToca(pg, `El panel de ${ficha}, ${tema}`);
      if (noche && ficha === "entendi-tipo") await foto(pg, "105-entendi-tipo-noche");
      await toca(pg, ficha);
    }
    // La pregunta de una sola vez: hoy o mañana.
    await teclea(pg, "gym 6:30");
    await dice(pg, "Gym");
    await cabeYSeToca(pg, `Elegir la hora, ${tema}`);
    if (noche) await foto(pg, "106-elegir-hora-noche");
  }
});

servidor.listen(0, async () => {
  const url = "http://localhost:" + servidor.address().port;
  // Si hay un Chromium ya instalado en la máquina (variable CHROMIUM o la ruta habitual de este entorno), se usa ese.
  const propio = process.env.CHROMIUM || (fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
  const navegador = await chromium.launch(propio ? { executablePath: propio } : {});
  let fallos = 0;
  // SOLO=P23 npm run pantallas → corre nada más los recorridos cuyo nombre empieza así (separa varios con coma).
  const solo = (process.env.SOLO || "").split(",").filter(Boolean);
  if (solo.length) casos.splice(0, casos.length, ...casos.filter((c) => solo.some((x) => c.nombre.startsWith(x))));
  for (const c of casos) {
    const contexto = await navegador.newContext({ viewport: c.opciones.viewport ?? { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "es-MX" });
    const errores = [];
    let reloj = LUNES_8AM;
    const ir = async (pg, extra) => {
      await pg.goto(`${url}/?ahora=${reloj}${extra ? "&" + extra : ""}`);
      await pg.waitForSelector('[data-testid="pestana-Hoy"]');
    };
    const abrir = async (extra = "", ahora = LUNES_8AM) => {
      reloj = ahora;
      const pg = await contexto.newPage();
      pg.on("pageerror", (e) => errores.push(e.message));
      pg.on("console", (m) => m.type() === "error" && errores.push(m.text()));
      await ir(pg, extra);
      return pg;
    };
    try {
      await c.fn(abrir, ir);
      if (errores.length) throw new Error("Errores en la consola: " + errores.slice(0, 3).join(" · "));
      console.log("✔ " + c.nombre);
    } catch (e) {
      fallos++;
      console.log("✖ " + c.nombre + "\n    " + String(e.message).split("\n")[0]);
      try {
        const pg = contexto.pages()[0];
        if (pg) await pg.screenshot({ path: path.join(FOTOS, "FALLO-" + c.nombre.slice(0, 3) + ".png") });
      } catch {
        /* sin foto */
      }
    }
    await contexto.close();
  }
  await navegador.close();
  servidor.close();
  console.log(`\nrecorridos ${casos.length} · pasan ${casos.length - fallos} · fallan ${fallos}`);
  process.exit(fallos ? 1 : 0);
});
