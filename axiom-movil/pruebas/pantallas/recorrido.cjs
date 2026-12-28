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
  await dice(pg, "Estructura de datos: versión 2");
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

servidor.listen(0, async () => {
  const url = "http://localhost:" + servidor.address().port;
  // Si hay un Chromium ya instalado en la máquina (variable CHROMIUM o la ruta habitual de este entorno), se usa ese.
  const propio = process.env.CHROMIUM || (fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
  const navegador = await chromium.launch(propio ? { executablePath: propio } : {});
  let fallos = 0;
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
