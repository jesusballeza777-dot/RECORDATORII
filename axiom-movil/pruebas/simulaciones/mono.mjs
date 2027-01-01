// El «mono»: toca botones, escribe, dicta, cierra y vuelve a abrir la app al azar sobre las pantallas reales
// (vista previa en navegador, datos ficticios). No sabe qué debería pasar; solo exige lo que SIEMPRE debe cumplirse:
//   · ninguna pantalla truena ni se queda sin salida,
//   · nunca aparece texto roto (undefined, NaN, [object Object], Invalid),
//   · nada se desborda a lo ancho,
//   · la base guardada sigue sana (las mismas reglas de las demás simulaciones),
//   · el historial solo crece: lo ya escrito no cambia ni desaparece,
//   · el teléfono simulado no tiene avisos que la app no conozca.
// Uso: npm run previa && npm run mono            (MONOS=6 PASOS=250 por omisión; SEMILLA=n para repetir una historia)
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { azar, iso, invariantes } from "./apoyo-sim.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, "..", "..", "dist-web");
const FOTOS = path.join(AQUI, "..", "..", "evidencia", "simulaciones");
const MONOS = Number(process.env.MONOS ?? 6);
const PASOS = Number(process.env.PASOS ?? 250);
const PRIMERA = Number(process.env.SEMILLA ?? 1);
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".ttf": "font/ttf", ".png": "image/png" };

if (!fs.existsSync(path.join(RAIZ, "index.html"))) {
  console.error("Falta la vista previa. Ejecuta primero: npm run previa");
  process.exit(2);
}
fs.mkdirSync(FOTOS, { recursive: true });

const servidor = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split("?")[0]);
  if (p === "/") p = "/index.html";
  if (p === "/favicon.ico") return r.writeHead(204).end();
  const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f)) return r.writeHead(404).end();
  r.writeHead(200, { "content-type": TIPOS[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
});

const FRASES = [
  "Agrega a mis pendientes de hoy llamar a mamá", "Anota para mañana comprar café", "Recuérdame hoy a las 9 de la noche sacar la basura", "Recuérdame mañana a las 7 revisar el horno",
  "Recuérdame en 20 minutos apagar la estufa", "Recuérdame llamar al banco", "Agrega pagar la luz y comprar pan", "Llevo 120 páginas", "Leí 10 páginas más", "Llevo 3 kilómetros",
  "¿Qué tengo hoy?", "¿Cómo voy con mis metas?", "Borra todo", "eh este mmm", "Agrega a mis pendientes de hoy", "El viernes ir al dentista", "Pon en mis pendientes para hoy ver «Mañana será otro día»",
  "Agrega a mis pendientes de hoy escribirle a la Dra. Núñez", "Agrega a mis pendientes de hoy " + "muy ".repeat(80) + "largo", "Agrega a mis pendientes de hoy llamar a mamá a las 25", "pagar $1,500.50 de renta mañana a las 10 am",
];
const TEXTOS = [
  "Llamar a mamá", "Pagar la luz", "", "   ", "x", "Cita con el Dr. O'Brien-Núñez", "Enviar fotos 📷 a Sofía", "<b>negritas</b> & \"comillas\"", "'; DROP TABLE ficha;--", "línea uno\nlínea dos",
  "0", "7", "120", "-5", "1.5", "99999999999", "1e3", "2027-01-05", "2027-02-30", "ayer", "18:30", "25:00", "7", "0:00", "mama", "páginas", "Leer Pedro Páramo", "a".repeat(300),
];
const ZONAS = ["America/Monterrey", "America/Tijuana", "Europe/Madrid", "Asia/Tokyo"];
const ROTO = /\bundefined\b|\bNaN\b|\[object |Invalid (Date|DateTime)|\bnull\b/;

const navegador = await new Promise((listo) => servidor.listen(0, listo)).then(() => {
  const propio = process.env.CHROMIUM || (fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
  return chromium.launch(propio ? { executablePath: propio } : {});
});
const url = "http://localhost:" + servidor.address().port;
const temporal = fs.mkdtempSync(path.join(os.tmpdir(), "axiom-mono-"));

/** Saca la base que la página guardó y la abre aquí, fuera del navegador, para revisarla con ojos independientes. */
async function baseGuardada(pg, nombre) {
  const texto = await pg.evaluate(() => localStorage.getItem("axiom-base"));
  if (!texto) return null;
  const archivo = path.join(temporal, nombre + ".db");
  fs.writeFileSync(archivo, Buffer.from(texto, "base64"));
  const db = new DatabaseSync(archivo, { readOnly: true });
  return { db, b: { getAllSync: (s, ...p) => db.prepare(s).all(...p) } };
}

let fallos = 0;
const totales = { pasos: 0, toques: 0, textos: 0, dictados: 0, reaperturas: 0, revisiones: 0, sinEfecto: 0, fichas: 0, historial: 0 };

for (let semilla = PRIMERA; semilla < PRIMERA + MONOS; semilla++) {
  const r = azar(5000 + semilla);
  const chica = r.si(0.3);
  const contexto = await navegador.newContext({ viewport: chica ? { width: 320, height: 568 } : { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "es-MX" });
  const pg = await contexto.newPage();
  const errores = [];
  pg.on("pageerror", (e) => errores.push("error de página: " + e.message));
  pg.on("console", (m) => m.type() === "error" && errores.push("consola: " + m.text()));
  pg.on("dialog", (d) => d.dismiss().catch(() => {}));

  let reloj = Date.parse("2027-01-04T14:00:00Z") + r.entero(0, 300) * 86400000;
  let zona = "America/Monterrey";
  let extra = "";
  const bitacora = [];
  const apunta = (t) => (bitacora.push(t), bitacora.length > 14 && bitacora.shift());
  const abrir = async (primera = false) => {
    await pg.goto(`${url}/?ahora=${iso(reloj)}&zona=${zona}${primera && r.si(0.6) ? "&datos=" + r.uno(["demo", "piloto"]) : ""}${extra}`);
    await pg.waitForSelector('[data-testid="pestana-Hoy"]', { timeout: 15000 });
  };
  let historialPrevio = new Map();

  async function revisar(cuando) {
    if (errores.length) throw new Error(errores[0]);
    const estado = await pg.evaluate(() => ({ texto: document.body.innerText, ancho: document.documentElement.scrollWidth, botones: document.querySelectorAll("[data-testid]").length }));
    const roto = estado.texto.match(ROTO);
    if (roto) throw new Error(`texto roto en pantalla: «${estado.texto.slice(Math.max(0, roto.index - 60), roto.index + 40).replace(/\n/g, " | ")}»`);
    if (estado.ancho > (chica ? 321 : 391)) {
      // Para encontrarlo rápido: la pieza que más se sale, con su identificador (o el de quien la contiene) y su texto.
      const culpable = await pg.evaluate(() => {
        let peor = null;
        for (const e of document.querySelectorAll("body *")) {
          const r = e.getBoundingClientRect();
          if (r.width > 0 && (!peor || r.right > peor.derecha)) peor = { derecha: Math.round(r.right), ancho: Math.round(r.width), id: e.closest("[data-testid]")?.getAttribute("data-testid") ?? "", texto: (e.textContent ?? "").slice(0, 50) };
        }
        return peor;
      });
      throw new Error(`la pantalla se desborda a lo ancho (${estado.ancho} px) · la pieza que más se sale: ${JSON.stringify(culpable)}`);
    }
    if (!estado.botones) throw new Error("pantalla sin nada que tocar");
    if (cuando !== "a fondo") return;
    // Espera a que termine de guardar y abre la base por fuera.
    await pg.waitForTimeout(150);
    const guardada = await baseGuardada(pg, `mono-${semilla}`);
    if (!guardada) return;
    const { db, b } = guardada;
    try {
      const heredada = b.getAllSync("SELECT COUNT(*) n FROM historial WHERE origen='piloto'")[0].n > 0;
      invariantes(b, iso(reloj), { heredada });
      const ahora = new Map(b.getAllSync("SELECT id, orden, datos, instante, tipo, ficha, meta, antes, despues, motivo FROM historial").map((h) => [h.id, JSON.stringify(h)]));
      for (const [id, renglon] of historialPrevio) if (ahora.get(id) !== renglon) throw new Error(`el historial cambió: el renglón ${id} ${ahora.has(id) ? "es distinto" : "desapareció"}`);
      historialPrevio = ahora;
      const conocidos = new Set(b.getAllSync("SELECT id FROM aviso").map((a) => a.id));
      const telefono = await pg.evaluate(() => window.axiom.telefono());
      // Los avisos de hábito no viven en la tabla de avisos: salen del hábito mismo. «Conocido» quiere decir que su hábito
      // existe, sigue vivo y tiene hora; y el repaso del día («¿Cumpliste hoy?») solo si hay hábitos vivos y no se apagó.
      // (Hasta la 0.8.0 los monos casi nunca creaban un hábito con hora; el catálogo de objetivos de la 0.9.0 sí.)
      const conHora = new Set(b.getAllSync("SELECT id FROM habito WHERE archivado=0 AND hora IS NOT NULL").map((h) => h.id));
      const existentes = new Set(b.getAllSync("SELECT id FROM habito").map((h) => h.id));
      const vivos = b.getAllSync("SELECT COUNT(*) n FROM habito WHERE archivado=0")[0].n;
      const repasoApagado = b.getAllSync("SELECT valor FROM ajuste WHERE clave='repaso'")[0]?.valor === "no";
      const pulsosApagados = b.getAllSync("SELECT valor FROM ajuste WHERE clave='pulsos'")[0]?.valor === "0";
      for (const clave of Object.keys(telefono)) {
        if (clave.startsWith("habito:@pulso:")) {
          // Desde la 0.12.0: el aviso de cada tres horas. No depende de ningún hábito; solo sobra si se apagó en Ajustes
          // (y, como arriba, en una sesión «apagada» se queda hasta la siguiente apertura normal, que lo retira).
          if (pulsosApagados && !extra.includes("telefono=apagado")) throw new Error(`el teléfono tiene un aviso de cada tres horas y están apagados: ${clave}`);
        } else if (clave.startsWith("habito:@repaso:")) {
          // Igual que abajo: en una sesión «apagada» el repaso sobra hasta la siguiente apertura normal, que lo retira.
          if ((!vivos || repasoApagado) && !extra.includes("telefono=apagado")) throw new Error(`el teléfono tiene un repaso que no debería existir: ${clave}`);
        } else if (clave.startsWith("habito:")) {
          // Con «?telefono=apagado» la app se cerró antes de tocar el teléfono: si en esa sesión se archivó un hábito o se le
          // quitó la hora, su aviso sigue en el teléfono hasta la siguiente apertura normal, que lo retira (M190). Ahí no es
          // un error; sí lo es en cualquier otra sesión, y siempre si el hábito ni siquiera existe. (Lo encontró el mono 7
          // de la 0.11.0: archivar un objetivo con hora justo en una sesión «apagada».)
          const id = clave.split(":")[1];
          if (!conHora.has(id) && !(extra.includes("telefono=apagado") && existentes.has(id))) throw new Error(`el teléfono tiene un aviso de un hábito que no avisa: ${clave}`);
        } else if (!conocidos.has(clave)) throw new Error(`el teléfono tiene un aviso que la app no conoce: ${clave}`);
      }
      // Lo que la app dice «programado» y aún no suena está de verdad en el teléfono.
      for (const a of b.getAllSync("SELECT id FROM aviso WHERE vigente=1 AND estado='programado' AND instante>?", iso(reloj + 60000)))
        if (!(a.id in telefono)) throw new Error(`${a.id} dice «programado» y el teléfono no lo tiene`);
      totales.fichas = Math.max(totales.fichas, b.getAllSync("SELECT COUNT(*) n FROM ficha")[0].n);
      totales.historial = Math.max(totales.historial, ahora.size);
      totales.revisiones++;
    } finally {
      db.close();
    }
  }

  /** Vuelve a una pantalla con pestañas. Si no hay forma, la app dejó a la persona atrapada. */
  async function aCasa() {
    for (let i = 0; i < 6; i++) {
      if (await pg.getByTestId("pestana-Hoy").count()) return;
      const atras = pg.getByTestId("regresar").first();
      if (await atras.count()) await atras.click({ timeout: 1500 }).catch(() => {});
      else await pg.keyboard.press("Escape");
      await pg.waitForTimeout(40);
    }
    if (!(await pg.getByTestId("pestana-Hoy").count())) throw new Error("no hay forma de regresar a las pestañas");
  }

  try {
    await abrir(true);
    for (let paso = 0; paso < PASOS; paso++) {
      totales.pasos++;
      const dado = r();
      if (dado < 0.6) {
        // Tocar algo de lo que se ve.
        const ids = await pg.evaluate(() => [...document.querySelectorAll("[data-testid]")].filter((e) => e.getClientRects().length && !["INPUT", "TEXTAREA"].includes(e.tagName)).map((e) => e.getAttribute("data-testid")));
        if (!ids.length) continue;
        const id = r.uno(ids);
        apunta(`toca ${id}`);
        const blanco = pg.getByTestId(id);
        const cual = blanco.nth(r.entero(0, Math.max(0, (await blanco.count()) - 1)));
        const dobles = r.si(0.08);
        await (dobles ? cual.dblclick({ timeout: 1200, delay: 5 }) : cual.click({ timeout: 1200 })).then(() => totales.toques++, () => totales.sinEfecto++);
      } else if (dado < 0.78) {
        // Escribir en un campo.
        const campos = pg.locator("input:visible, textarea:visible");
        const n = await campos.count();
        if (!n) continue;
        const texto = r.uno(TEXTOS);
        apunta(`escribe ${JSON.stringify(texto.slice(0, 30))}`);
        await campos.nth(r.entero(0, n - 1)).fill(texto, { timeout: 1200 }).then(() => totales.textos++, () => totales.sinEfecto++);
        if (r.si(0.3)) await pg.keyboard.press("Enter");
      } else if (dado < 0.9) {
        // Dictar.
        await aCasa();
        const frase = r.uno(FRASES);
        apunta(`dicta «${frase.slice(0, 50)}»`);
        await pg.getByTestId("pestana-Voz").click({ timeout: 1500 }).catch(() => {});
        const micro = pg.getByTestId("microfono").first();
        if (await micro.count()) {
          await micro.click({ timeout: 1500 }).catch(() => {});
          await pg.waitForTimeout(30);
          const opciones = { finales: r.si(0.15) ? 2 : 1, parciales: r.si(0.5) ? [frase.slice(0, Math.floor(frase.length / 2))] : [], sinFin: r.si(0.05) };
          const entro = await pg.evaluate(([f, o]) => window.axiom.decir(f, o), [frase, opciones]);
          if (entro) totales.dictados++;
          if (r.si(0.1)) await pg.evaluate(() => window.axiom.fallar("interrumpida"));
        }
      } else if (dado < 0.97) {
        // Cerrar la app y volver a abrirla más tarde (minutos, horas o días), a veces en otra zona o sin permisos.
        reloj += r.uno([60, 600, 3600, 6 * 3600, 86400, 3 * 86400]) * 1000 + r.entero(0, 59) * 1000;
        if (r.si(0.15)) zona = r.uno(ZONAS);
        extra = (r.si(0.15) ? "&avisos=denegado" : "") + (r.si(0.1) ? "&voz=sin_permiso" : "") + (r.si(0.08) ? "&telefono=apagado" : "") + (r.si(0.1) ? "&calendario=" + r.uno(["sin_permiso", "negado"]) : "");
        apunta(`reabre ${iso(reloj)} ${zona} ${extra}`);
        await abrir();
        totales.reaperturas++;
      } else {
        apunta("regresa a las pestañas");
        await aCasa();
        await pg.getByTestId("pestana-" + r.uno(["Hoy", "Plan", "Voz", "Biblioteca", "Progreso"])).click({ timeout: 1500 }).catch(() => {});
        // Cada lugar tiene secciones (0.12.0): a veces se cambia a otra, para que el mono llegue a todas las pantallas.
        if (r.si(0.6)) await pg.getByTestId("seccion-" + r.uno(["Agenda", "Metas", "Hábitos", "Guardar", "Platicar", "Papeles", "Notas", "Recuerdos", "Tablero", "Logros", "Avance"])).click({ timeout: 300 }).catch(() => {});
      }
      await pg.waitForTimeout(25);
      await revisar(paso % 20 === 19 ? "a fondo" : "rápido");
      if (paso % 35 === 34) await aCasa();
    }
    await aCasa();
    await revisar("a fondo");
    console.log(`✔ mono ${semilla} · ${PASOS} pasos${chica ? " · pantalla chica" : ""}`);
  } catch (e) {
    fallos++;
    console.log(`✖ mono ${semilla}: ${String(e.message).split("\n")[0]}\n    últimos pasos: ${bitacora.join(" → ")}`);
    await pg.screenshot({ path: path.join(FOTOS, `FALLO-mono-${semilla}.png`) }).catch(() => {});
  }
  await contexto.close();
}

await navegador.close();
servidor.close();
fs.rmSync(temporal, { recursive: true, force: true });
console.log(`\nS50 · monos ${MONOS} · fallan ${fallos} · ${JSON.stringify(totales)}`);
process.exit(fallos ? 1 : 0);
