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
const toca = (pg, id) => pg.getByTestId(id).first().click();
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

// ---------------------------------------------------------------------------------------------------------------------

caso("P01 dictar «Agrega a mis pendientes de hoy llamar a mamá» → «Guardado en Hoy · Llamar a mamá» con Deshacer", async (abrir) => {
  const pg = await abrir();
  await dice(pg, "Día por planear");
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
  await dice(pg, "0 de 1 completados");
  await dice(pg, "Hoy · Sin alarma");
  igual(await cuantas(pg, "Llamar a mamá"), 1, "una sola tarea");
  await foto(pg, "04-guardado-en-hoy");
});

caso("P02 Deshacer quita la tarea de Hoy, queda en Cancelados con su motivo y se puede recuperar", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, FRASE);
  await dice(pg, "Guardado en Hoy · Llamar a mamá");
  await toca(pg, "mensaje-accion");
  await dice(pg, "Día por planear");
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
  await dice(pg, "0 de 1 completados");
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
  await dice(pg, "0 de 2 completados");
  igual(await cuantas(pg, "Llamar a mamá"), 2, "ahora sí hay dos");
  await toca(pg, "mensaje-accion"); // Deshacer afecta solo a la segunda
  await dice(pg, "0 de 1 completados");
});

caso("P05 «Mañana a las seis correr» ofrece 06:00 y 18:00; el aviso queda «programado» solo cuando el teléfono lo confirma", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, "Mañana a las seis correr");
  await dice(pg, "¿A QUÉ HORA?");
  await dice(pg, "06:00");
  await dice(pg, "18:00");
  await foto(pg, "07-elegir-hora");
  await toca(pg, "hora-18:00");
  await dice(pg, "Mañana · Aviso 18:00");
  await toca(pg, "previa-guardar");
  await dice(pg, "Guardado en Mañana · Correr");
  await dice(pg, "Mañana · Aviso programado · 18:00");
  const t = await telefono(pg);
  igual(Object.values(t).map((x) => [x.instante, x.titulo]), [["2027-01-06T00:00:00Z", "AXIOM"]], "un aviso, a las 18:00 de mañana y sin mostrar el título");
});

caso("P06 tocar el título abre la ficha; el círculo es lo único que completa", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, FRASE);
  await dice(pg, "Guardado en Hoy · Llamar a mamá");
  await toca(pg, "ficha-Llamar a mamá-abrir");
  await dice(pg, "DÍA PLANEADO");
  await dice(pg, "Se creó por voz");
  await foto(pg, "08-ficha");
  await toca(pg, "regresar");
  await dice(pg, "0 de 1 completados"); // abrirla no la completó
  await toca(pg, "ficha-Llamar a mamá-marcar");
  await dice(pg, "Completada · Llamar a mamá");
  await dice(pg, "Plan del día completo · 1 de 1");
  await foto(pg, "09-dia-completo");
  await toca(pg, "mensaje-accion");
  await dice(pg, "0 de 1 completados");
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
  await dice(pg, "REVISA ANTES DE GUARDAR");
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
  await dice(pg, "REVISA ANTES DE GUARDAR");
  await toca(pg, "pestana-Hoy");
  await dice(pg, "Día por planear");
});

caso("P10 varias tareas en una frase: se revisan por separado", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, FRASE + " y comprar café");
  await dice(pg, "ENTENDÍ 2 TAREAS");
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
  await dice(pg, "SUMAR AVANCE");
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
  await dice(pg, "LECTURAS · 3"); // el historial se conserva
  await foto(pg, "16-meta-corregida");
});

caso("P12 notificaciones denegadas: la tarea se guarda y el aviso dice la verdad", async (abrir) => {
  const pg = await abrir("avisos=denegado");
  await toca(pg, "nuevo");
  await escribe(pg, "nueva-titulo", "Ir al banco");
  await toca(pg, "nueva-con-aviso");
  await escribe(pg, "campo-hora", "18:00");
  await toca(pg, "nueva-guardar");
  await dice(pg, "Guardado en Hoy · Ir al banco");
  await dice(pg, "Hoy · Aviso sin programar · 18:00");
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
  await toca(pg, "nuevo");
  await escribe(pg, "nueva-titulo", "Ir al banco");
  await toca(pg, "nueva-con-aviso");
  await escribe(pg, "campo-hora", "18:00");
  await toca(pg, "nueva-guardar");
  await dice(pg, "Hoy · Aviso 18:00 · por programar");
  igual(await telefono(pg), {}, "la app «se cerró» antes de tocar el teléfono");
  await ir(pg, ""); // se vuelve a abrir
  await dice(pg, "Ir al banco");
  await dice(pg, "Hoy · Aviso programado · 18:00");
  const uno = Object.keys(await telefono(pg));
  await ir(pg, "");
  await dice(pg, "Hoy · Aviso programado · 18:00");
  igual(Object.keys(await telefono(pg)), uno, "abrir otra vez no duplica");
  igual(uno.length, 1, "exactamente un aviso");
  // Tocar el aviso abre su ficha y no cambia nada.
  await pg.evaluate((k) => window.axiom.tocarAviso(k), uno[0]);
  await dice(pg, "DÍA PLANEADO");
  await dice(pg, "HISTORIAL · 1");
  // También con la app cerrada (arranque en frío).
  await ir(pg, "aviso=" + encodeURIComponent(uno[0]));
  await dice(pg, "DÍA PLANEADO");
  igual(await pg.getByTestId("ficha-titulo").innerText(), "Ir al banco", "abrió la ficha correcta");
  await dice(pg, "HISTORIAL · 1");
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
  await dice(pg, "0 de 1 completados");
  await toca(pg, "pestana-Metas");
  await dice(pg, "120 de 240 páginas");
  await dice(pg, "50 % · Faltan 120 páginas");
  await toca(pg, "ajustes");
  await dice(pg, "Estructura de datos: versión 3");
  await toca(pg, "abrir-buscar");
  await escribe(pg, "buscar-texto", "mama");
  await dice(pg, "Pendiente · Hoy");
});

caso("P16 Hoy con datos de ejemplo: lo de días anteriores conserva su fecha y se reprograma solo si se pide", async (abrir) => {
  const pg = await abrir("datos=demo");
  await dice(pg, "1 de 3 completados");
  await dice(pg, "Quedan 2 de 3 para hoy y 2 anteriores.");
  await dice(pg, "DE DÍAS ANTERIORES · 2");
  await dice(pg, "Sáb 2 ene · Sin alarma");
  await foto(pg, "20-hoy-con-datos");
  await pg.getByLabel("Pasar a hoy: Pagar la luz").click();
  await dice(pg, "Pagar la luz · pasó a hoy");
  await dice(pg, "1 de 4 completados");
  await dice(pg, "DE DÍAS ANTERIORES · 1");
  await toca(pg, "mensaje-accion");
  await dice(pg, "1 de 3 completados");
  await dice(pg, "DE DÍAS ANTERIORES · 2");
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
  await dice(pg, "CAMBIÓ EL DÍA MIENTRAS DICTABAS");
  await dice(pg, "lunes 4 de enero");
  await dice(pg, "martes 5 de enero");
  await foto(pg, "23-cambio-de-dia");
  await toca(pg, "dia-2027-01-04");
  await dice(pg, "REVISA ANTES DE GUARDAR");
  await toca(pg, "previa-guardar");
  await dice(pg, "Llamar a mamá");
  await toca(pg, "pestana-Hoy");
  await dice(pg, "DE DÍAS ANTERIORES · 1"); // se guardó en el lunes, que ya es ayer
});

caso(
  "P17 pantalla chica con letra grande: sigue siendo usable (revisión visual en las fotos)",
  async (abrir) => {
    const pg = await abrir("datos=demo");
    await dice(pg, "1 de 3 completados");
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
  { nombre: "grande", width: 430, height: 932 },
  { nombre: "plegable", width: 600, height: 960 },
  { nombre: "tableta", width: 820, height: 1180 },
  { nombre: "acostado", width: 844, height: 390 },
];

caso("P20 en siete tamaños de pantalla nada se sale, la barra queda a la mano y el contenido no se estira", async (abrir) => {
  const pg = await abrir("datos=demo");
  await dice(pg, "1 de 3 completados");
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
        return { ancho: document.documentElement.scrollWidth, pestanas: ["Hoy", "Agenda", "Voz", "Metas", "Logros"].map((x) => caja("pestana-" + x)), nuevo: caja("nuevo") };
      });
      const donde = `${p} en ${t.nombre} (${t.width}×${t.height})`;
      if (m.ancho > t.width + 1) throw new Error(`${donde}: se desborda a lo ancho (${m.ancho})`);
      for (const c of m.pestanas) {
        if (!c) throw new Error(`${donde}: falta una pestaña`);
        if (c.x < -0.5 || c.d > t.width + 0.5 || c.b > t.height + 0.5) throw new Error(`${donde}: una pestaña queda fuera de la pantalla`);
        if (c.w < 44 || c.h < 44) throw new Error(`${donde}: una pestaña mide ${Math.round(c.w)}×${Math.round(c.h)} y debe medir al menos 44`);
      }
      // Las cinco pestañas van en orden y sin encimarse.
      for (let i = 1; i < m.pestanas.length; i++) if (m.pestanas[i].x < m.pestanas[i - 1].d - 0.5) throw new Error(`${donde}: dos pestañas se enciman`);
      // En pantallas anchas la barra no se estira de lado a lado: queda centrada y compacta.
      const barra = m.pestanas[4].d - m.pestanas[0].x;
      if (barra > 560) throw new Error(`${donde}: la barra mide ${Math.round(barra)} de ancho y no debe pasar de 560`);
      const centro = (m.pestanas[0].x + m.pestanas[4].d) / 2;
      if (Math.abs(centro - t.width / 2) > 2) throw new Error(`${donde}: la barra no está centrada`);
      if (!m.nuevo || m.nuevo.d > t.width + 0.5 || m.nuevo.x < 0) throw new Error(`${donde}: el botón de nuevo pendiente queda fuera`);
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
  await dice(pg, "REVISA ANTES DE GUARDAR");
  await dice(pg, "Viernes 8 de enero de 2027 · Aviso 17:00");
  await dice(pg, "Corregir con voz");
  await foto(pg, "26-voz-el-viernes");
  await corrige(pg, "mejor el sábado");
  await dice(pg, "Cambié el día: sábado 9 de enero.");
  await dice(pg, "Sábado 9 de enero de 2027 · Aviso 17:00");
  // Sin decir si es de mañana o de tarde, pregunta; y la pregunta también se contesta hablando.
  await corrige(pg, "no, mejor a las siete");
  await dice(pg, "¿A QUÉ HORA?");
  await dice(pg, "¿De mañana o de tarde?");
  await corrige(pg, "de la tarde");
  await dice(pg, "Quedó a las 19:00.");
  await dice(pg, "Sábado 9 de enero de 2027 · Aviso 19:00");
  await foto(pg, "27-voz-corregida");
  // Lo que no se entiende como corrección no destruye la propuesta, y un «sí» suelto no guarda.
  await corrige(pg, "eh este mmm");
  await dice(pg, "Oí «eh este mmm» y no supe qué corregir.");
  await dice(pg, "Sábado 9 de enero de 2027 · Aviso 19:00");
  await corrige(pg, "sí");
  await dice(pg, "Para guardar di «guárdalo» o toca el botón.");
  igual(await telefono(pg), {}, "antes de confirmar no hay ningún aviso en el teléfono");
  await corrige(pg, "guárdalo");
  await dice(pg, "· Ir al dentista");
  await noDice(pg, "REVISA ANTES DE GUARDAR");
  igual(Object.values(await telefono(pg)).map((x) => x.instante), ["2027-01-10T01:00:00Z"], "un solo aviso: sábado 19:00");
});

caso("P22 varias tareas se ajustan hablando («quita la segunda», «también…») y «en ocho días» pregunta qué día", async (abrir) => {
  const pg = await abrir();
  await dicta(pg, "Mañana lavar el coche y comprar pan y pagar la luz");
  await dice(pg, "ENTENDÍ 3 TAREAS");
  await corrige(pg, "quita la segunda");
  await dice(pg, "Quité «Comprar pan».");
  await dice(pg, "ENTENDÍ 2 TAREAS");
  await corrige(pg, "mejor a las siete");
  await dice(pg, "Con varias tareas puedo quitar una");
  await dice(pg, "ENTENDÍ 2 TAREAS");
  await corrige(pg, "también llamar a Ana el viernes");
  await dice(pg, "Agregué «Llamar a Ana».");
  await dice(pg, "ENTENDÍ 3 TAREAS");
  await dice(pg, "Viernes 8 de enero de 2027 · Sin alarma");
  await foto(pg, "28-voz-varias-corregidas");
  await corrige(pg, "guárdalas");
  await dice(pg, "Guardadas 3 tareas");
  await toca(pg, "pestana-Voz");
  await toca(pg, "microfono");
  await dice(pg, "Escuchando");
  await pg.evaluate(() => window.axiom.decir("En ocho días ir al doctor"));
  await dice(pg, "¿QUÉ DÍA?");
  await dice(pg, "lunes 11 de enero");
  await dice(pg, "martes 12 de enero");
  await foto(pg, "29-voz-en-ocho-dias");
  await toca(pg, "dia-2027-01-11");
  await dice(pg, "Lunes 11 de enero de 2027 · Sin alarma");
  await corrige(pg, "descarta");
  await dice(pg, "Descartado. No se guardó nada.");
  await noDice(pg, "REVISA ANTES DE GUARDAR");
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
  await dice(pg, "GUARDADO Y COMPROBADO");
  await dice(pg, "axiom-respaldo-2027-01-04-0800.axiom");
  await dice(pg, "Último respaldo creado aquí: lunes 4 de enero de 2027, 08:00.");
  await foto(pg, "31-respaldo-listo");
  const archivo = await pg.evaluate(() => window.axiom.archivos.guardado);
  igual(archivo.nombre, "axiom-respaldo-2027-01-04-0800.axiom", "nombre del archivo");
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
  await noDice(pg, "ANTES DE RESTAURAR");
  await escribe(pg, "respaldo-clave-abrir", CLAVE);
  await toca(pg, "respaldo-abrir");
  await dice(pg, "ANTES DE RESTAURAR");
  await dice(pg, "En el respaldo (lunes 4 de enero de 2027, 08:00):");
  await dice(pg, "nada todavía");
  await foto(pg, "32-respaldo-antes-de-restaurar");
  await toca(pg, "respaldo-restaurar");
  await dice(pg, "Respaldo restaurado");
  await dice(pg, "Ir al banco");
  await dice(pg, "DE DÍAS ANTERIORES · 2");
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
  await dice(pg, "GUARDADO Y COMPROBADO");
  const archivo = await pg.evaluate(() => window.axiom.archivos.guardado);
  await pg.evaluate(() => (window.axiom.archivos.aElegir = { nombre: "notas.txt", texto: "esto no es un respaldo" }));
  await toca(pg, "respaldo-elegir");
  await dice(pg, "Ese archivo no es un respaldo de AXIOM o está incompleto.");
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

// --- 0.6.0: hábitos, notas, reportes y «AXIOM nota» ----------------------------------------------------------------------

/** Escribe una frase en la pestaña de Voz y la manda a analizar (el camino del teclado: nunca guarda sin revisar). */
async function teclea(pg, frase) {
  await toca(pg, "pestana-Voz");
  await escribe(pg, "voz-texto", frase);
  await toca(pg, "voz-analizar");
}
const avisosDeHabito = async (pg) => Object.entries(await telefono(pg)).filter(([id]) => id.startsWith("habito:"));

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
  await dice(pg, "HÁBITOS · 0 DE 1 HOY");
  await dice(pg, "0 de 4 esta semana");
  await dicta(pg, "Ya fui al gym");
  await dice(pg, "Hecho hoy · Ir al gym · 1 de 4 esta semana");
  await dice(pg, "HÁBITOS · 1 DE 1 HOY");
  await foto(pg, "36-habito-marcado-por-voz");
  // Decirlo dos veces no lo cuenta dos veces.
  await dicta(pg, "Fui al gym");
  await dice(pg, "Ya estaba marcado hoy · Ir al gym");
  await dicta(pg, "Ya fui al gym");
  await dice(pg, "Ya estaba marcado hoy");
  await toca(pg, "pestana-Hoy");
  await toca(pg, "habito-Ir al gym-marcar");
  await dice(pg, "Se quitó la marca de hoy · Ir al gym");
  await dice(pg, "0 de 4 esta semana");
  await toca(pg, "mensaje-accion");
  await dice(pg, "1 de 4 esta semana");
  // Completar un pendiente no marca el hábito ni al revés: son cosas distintas.
  await dice(pg, "Día por planear");
});

caso("P26 el libro: «Estoy leyendo Pedro Páramo» queda en el hábito de lectura y «Leí 10 hojas» marca el día con ese libro", async (abrir) => {
  const pg = await abrir();
  await toca(pg, "hoy-habitos");
  await dice(pg, "Aún no tienes hábitos.");
  await toca(pg, "habito-nuevo");
  await escribe(pg, "habito-nombre", "Leer 30 minutos o 10 hojas");
  await dice(pg, "LIBRO QUE ESTÁS LEYENDO");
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
  await toca(pg, "hoy-habitos");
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
  await pg.waitForFunction(() => Object.keys(window.axiom.telefono()).filter((id) => id.startsWith("habito:")).length === 14);
  let avisos = await avisosDeHabito(pg);
  igual(avisos.map(([, x]) => x.titulo).every((t) => t === "Meditar 30 minutos"), true, "cada aviso lleva el nombre del hábito");
  igual(avisos.map(([, x]) => x.instante).sort()[0], "2027-01-05T03:30:00Z", "el primero suena hoy a las 21:30 de Monterrey");
  // Se marca hoy: el aviso de hoy se retira y los demás siguen.
  await dicta(pg, "Ya medité");
  await dice(pg, "Hecho hoy · Meditar 30 minutos · 1 de 7 esta semana");
  await pg.waitForFunction(() => Object.keys(window.axiom.telefono()).filter((id) => id.startsWith("habito:")).length === 13);
  avisos = await avisosDeHabito(pg);
  igual(avisos.map(([, x]) => x.instante).sort()[0], "2027-01-06T03:30:00Z", "hoy ya no suena; el siguiente es mañana");
  // Se deshace la marca: el aviso de hoy vuelve.
  await toca(pg, "mensaje-accion");
  await pg.waitForFunction(() => Object.keys(window.axiom.telefono()).filter((id) => id.startsWith("habito:")).length === 14);
  await toca(pg, "pestana-Hoy");
  await toca(pg, "habito-Meditar 30 minutos-abrir");
  await dice(pg, "Aviso a las 21:30. El teléfono confirmó los próximos 14");
  // Archivar el hábito retira todos sus avisos.
  await toca(pg, "habito-archivar");
  await dice(pg, "Archivado · Meditar 30 minutos. Sus marcas se conservan.");
  await pg.waitForFunction(() => Object.keys(window.axiom.telefono()).filter((id) => id.startsWith("habito:")).length === 0);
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
  await dice(pg, "Día por planear");
  igual(await cuantas(pg, "El plomero cobra 500 pesos"), 0, "una nota no es un pendiente");
  await toca(pg, "hoy-notas");
  await dice(pg, "MIS NOTAS · 1");
  await dice(pg, "por voz");
  await escribe(pg, "nota-texto", "Idea: regalarle a Ana un libro de cocina");
  await toca(pg, "nota-guardar");
  await dice(pg, "MIS NOTAS · 2");
  await foto(pg, "39-notas");
  await pg.getByTestId("nota-editar").last().click();
  await escribe(pg, "nota-editar-texto", "El plomero cobra 600 pesos");
  await toca(pg, "nota-editar-guardar");
  await dice(pg, "El plomero cobra 600 pesos");
  await pg.getByTestId("nota-archivar").last().click();
  await dice(pg, "Nota archivada. No se borra.");
  await dice(pg, "MIS NOTAS · 1");
  await toca(pg, "mensaje-cerrar");
  await toca(pg, "notas-archivadas");
  await dice(pg, "El plomero cobra 600 pesos");
  await pg.getByText("Recuperar", { exact: true }).first().click();
  await dice(pg, "MIS NOTAS · 2");
  // «Anota pagar la renta…» sigue siendo un pendiente: solo la palabra «nota» hace una nota.
  await dicta(pg, "Anota pagar la renta el 5 de abril");
  await dice(pg, "REVISA ANTES DE GUARDAR");
  igual(await pg.getByTestId("previa-titulo").inputValue(), "Pagar la renta", "es un pendiente");
  // Y escrita con el teclado, la nota se revisa antes de guardarse.
  await teclea(pg, "Nota: la clave está en el recibo azul");
  await dice(pg, "NOTA · REVISA ANTES DE GUARDAR");
  await toca(pg, "nota-confirmar");
  await dice(pg, "Nota guardada · La clave está en el recibo azul");
});

caso("P30 «Leí el contrato y falta firmarlo» no se marca solo: pregunta, y «No, es un pendiente» lo guarda como pendiente", async (abrir) => {
  const pg = await abrir();
  await toca(pg, "hoy-habitos");
  await toca(pg, "habito-nuevo");
  await escribe(pg, "habito-nombre", "Leer 30 minutos");
  await toca(pg, "habito-guardar");
  await dicta(pg, "Leí el contrato y falta firmarlo");
  await dice(pg, "¿LO MARCO COMO HECHO?");
  await foto(pg, "40-voz-marca-o-pendiente");
  await toca(pg, "marca-es-pendiente");
  await dice(pg, "REVISA ANTES DE GUARDAR");
  await toca(pg, "previa-guardar");
  await dice(pg, "Guardado en Hoy · Leí el contrato y falta firmarlo");
  await dice(pg, "HÁBITOS · 0 DE 1 HOY");
  // Con «revisar siempre», ni una marca clara se guarda sola.
  await toca(pg, "ajustes");
  await toca(pg, "ajuste-revisar");
  await toca(pg, "regresar");
  await dicta(pg, "Leí 30 minutos");
  await dice(pg, "¿LO MARCO COMO HECHO?");
  await toca(pg, "marcar-Leer 30 minutos");
  await dice(pg, "Hecho hoy · Leer 30 minutos · 1 de 7 esta semana");
});

caso("P31 con tres semanas de datos: hábitos del día, «AXIOM nota» propone lo que se repite y solo lo anota si se toca", async (abrir) => {
  const pg = await abrir("datos=completo", "2027-01-07T14:00:00Z"); // jueves 08:00 en Monterrey
  await dice(pg, "HÁBITOS · 0 DE 6 HOY");
  await dice(pg, "3 de 5 esta semana");
  await dice(pg, "AXIOM NOTA");
  await dice(pg, "«Comprar despensa» suele volver cada semana");
  await dice(pg, "Lo has anotado 3 veces");
  igual(await cuantas(pg, "Comprar despensa"), 0, "no se anotó solo");
  await pg.getByTestId("hoy-habitos").scrollIntoViewIfNeeded();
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
  await dice(pg, "HÁBITOS · 0 DE 6 HOY");
  await noDice(pg, "suele volver cada semana");
  await toca(pg, "hoy-habitos");
  await dice(pg, "de 6 con la semana cumplida");
  await foto(pg, "43-habitos");
  await dicta(pg, "¿Cómo voy con mis hábitos?");
  await dice(pg, "Hoy te faltan 6.");
});

caso("P32 «Reporte de la semana» abre el reporte; mes, trimestre y el periodo anterior salen de lo guardado", async (abrir) => {
  const pg = await abrir("datos=completo", "2027-01-07T14:00:00Z");
  await dicta(pg, "Reporte de la semana");
  await dice(pg, "Semana del 4 al 10 de enero de 2027");
  await dice(pg, "EN CURSO");
  await foto(pg, "44-reporte-semana");
  await toca(pg, "reporte-anterior");
  await dice(pg, "Semana del 28 de diciembre al 3 de enero de 2027");
  await dice(pg, "CERRADO");
  await dice(pg, "COMPLETADOS POR DÍA");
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
  await toca(limpio, "hoy-reporte");
  await dice(limpio, "Todavía no hay nada que contar en este tramo.");
});

caso("P33 el respaldo lleva hábitos, marcas y notas: se restaura en un teléfono limpio y todo vuelve", async (abrir, ir) => {
  const pg = await abrir("datos=completo&reiniciar", "2027-01-07T14:00:00Z");
  await toca(pg, "ajustes");
  await toca(pg, "abrir-respaldo");
  await dice(pg, "6 hábitos y 3 notas");
  await creaRespaldo(pg);
  await dice(pg, "GUARDADO Y COMPROBADO");
  const archivo = await pg.evaluate(() => window.axiom.archivos.guardado);
  await ir(pg, "reiniciar");
  await dice(pg, "Día por planear");
  await toca(pg, "ajustes");
  await toca(pg, "abrir-respaldo");
  await abreRespaldo(pg, archivo);
  await dice(pg, "6 hábitos y 3 notas");
  await toca(pg, "respaldo-restaurar");
  await dice(pg, "Respaldo restaurado");
  await toca(pg, "mensaje-cerrar");
  await toca(pg, "pestana-Hoy");
  await dice(pg, "HÁBITOS · 0 DE 6 HOY");
  await toca(pg, "hoy-notas");
  await dice(pg, "MIS NOTAS · 3");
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
  // Llega directo a Respaldo, con AXIOM vacío.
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
  await dice(pg, "AXIOM no guardó nada");
  if (await pg.getByTestId("recuperar-empezar").count()) throw new Error("Sin cifrado no se debe ofrecer empezar de nuevo");
});

caso("P36 Diagnóstico: teléfono, versión, cifrado, permisos y voz, sin nada de lo guardado", async (abrir) => {
  const pg = await abrir("datos=completo&reiniciar&marca=HONOR");
  await toca(pg, "ajustes");
  await toca(pg, "abrir-diagnostico");
  await dice(pg, "HONOR 400");
  await dice(pg, "Android 15 (nivel 35)");
  await dice(pg, "0.7.0 (vista previa)");
  await dice(pg, "sin cifrado (vista previa)");
  await dice(pg, "instalada en el teléfono (es-MX)");
  await dice(pg, "ninguno todavía");
  await pg.waitForSelector('[data-testid="diagnostico-compartir"]');
  const texto = await pg.getByTestId("diagnostico-datos").innerText();
  for (const privado of ["plomero", "gym", "Leer", "Meditar"]) if (texto.includes(privado)) throw new Error("El diagnóstico enseña algo guardado: " + privado);
  await foto(pg, "51-diagnostico");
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
