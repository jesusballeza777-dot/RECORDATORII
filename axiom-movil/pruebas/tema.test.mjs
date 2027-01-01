// Los colores también se prueban: que todo texto se lea y que la paleta conserve su identidad.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PALETAS, PREFERENCIAS_DE_TEMA, contraste, esPreferenciaDeTema, faseDe, paletaPara, parejasDe } from "../interfaz/paletas.ts";

const HEX = /^#[0-9A-F]{6}$/;

/** Tono (0 a 360) y saturación (0 a 1) de un color, para comprobar que una familia lo es de verdad. */
function tonoDe(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return { tono: 0, saturacion: 0 };
  const t = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { tono: (t * 60 + 360) % 360, saturacion: d / max };
}

test("M130 contraste: cada pareja de letra y fondo que usa la app se puede leer, de día y de noche", () => {
  assert.deepEqual(Object.keys(PALETAS), ["dia", "noche"]);
  for (const [nombre, p] of Object.entries(PALETAS)) {
    const parejas = parejasDe(p);
    assert.ok(parejas.length >= 35, `${nombre}: se esperaban al menos 35 parejas reales y hay ${parejas.length}`);
    for (const par of parejas) {
      const c = contraste(par.letra, par.fondo);
      assert.ok(par.minimo === 4.5 || par.minimo === 3, `${nombre}: ${par.que} pide ${par.minimo}; solo hay 4.5 (texto) y 3 (contornos y dibujos)`);
      assert.ok(c >= par.minimo, `${nombre}: ${par.que} (${par.letra} sobre ${par.fondo}) mide ${c.toFixed(2)} y necesita ${par.minimo}`);
    }
  }
});

test("M131 formato: todos los colores son #RRGGBB, sin transparencias escondidas, y las dos paletas tienen las mismas piezas", () => {
  const llaves = (p) => Object.keys(p).sort();
  assert.deepEqual(llaves(PALETAS.dia), llaves(PALETAS.noche));
  for (const [nombre, p] of Object.entries(PALETAS)) {
    const todos = Object.entries(p).filter(([, v]) => typeof v === "string");
    assert.ok(todos.length >= 28, `${nombre}: se esperaban al menos 28 colores y hay ${todos.length}`);
    for (const [k, v] of todos) assert.match(v, HEX, `${nombre}.${k} = ${v}`);
  }
});

test("M132 calma: de día es clara y de noche es honda; las dos en un solo matiz y sin colores chillones", () => {
  const { dia, noche } = PALETAS;
  assert.equal(dia.oscura, false);
  assert.equal(noche.oscura, true);
  // Superficies casi sin color de día; de noche oscuras pero dentro del mismo matiz (nunca negro puro ni neón).
  for (const k of ["fondo", "panel", "panelAlto", "riel", "linea"]) assert.ok(tonoDe(dia[k]).saturacion <= 0.08, `día: ${k} tiene demasiado color`);
  for (const k of ["fondo", "panel", "panelAlto"]) {
    assert.ok(contraste(noche[k], "#000000") < 1.5, `noche: ${k} no es un fondo oscuro`);
    assert.notEqual(noche[k], "#000000");
  }
  // Marca: toda en el mismo matiz azul agave (entre 185 y 205 grados), nunca saturada a tope.
  for (const [nombre, p] of Object.entries(PALETAS)) {
    for (const k of ["acento", "hondo", "acentoMedio", "acentoBorde", "acentoSuave", "tinta", "suave", "pencaCumplida", "pencaFalta"]) {
      const { tono } = tonoDe(p[k]);
      assert.ok(tono >= 185 && tono <= 205, `${nombre}: ${k} se salió del matiz de marca: ${tono.toFixed(0)}`);
    }
    assert.ok(tonoDe(p.acento).saturacion <= 0.8, `${nombre}: el acento es chillón`);
  }
});

test("M133 identidad: los colores de «Agave suave» están tal cual, más amables que los del plan, y el acento no se parece al de otros asistentes", () => {
  const { dia, noche } = PALETAS;
  assert.deepEqual(
    { fondo: dia.fondo, panel: dia.panel, tinta: dia.tinta, suave: dia.suave, agave: dia.acento, hondo: dia.hondo, claro: dia.acentoSuave, linea: dia.linea, contorno: dia.contorno, sobreHondo: dia.sobreHondo, suaveEnHondo: dia.suaveEnHondo, cempasuchil: dia.calido, cumplida: dia.pencaCumplida, falta: dia.pencaFalta },
    // «Agave suave» (0.11.0): el dueño pidió «colores más amables». Los del plan (0.7.0) eran #EFF4F6, #10252C, #1E6479, #0F4454 y #F0BE5A.
    { fondo: "#F2F6F6", panel: "#FFFFFF", tinta: "#1A2F34", suave: "#4F6468", agave: "#1F6C7E", hondo: "#1F6977", claro: "#DCEEF1", linea: "#D9E4E4", contorno: "#718689", sobreHondo: "#FFFFFF", suaveEnHondo: "#D3E8EC", cempasuchil: "#F4C56E", cumplida: "#9DD0D8", falta: "#2C7C8A" },
  );
  assert.deepEqual(
    { fondo: noche.fondo, panel: noche.panel, tinta: noche.tinta, suave: noche.suave, agave: noche.acento, sobre: noche.sobre, hondo: noche.hondo, claro: noche.acentoSuave, linea: noche.linea, contorno: noche.contorno, cumplida: noche.pencaCumplida, falta: noche.pencaFalta },
    { fondo: "#111C1F", panel: "#19282C", tinta: "#E8F0F1", suave: "#A1B5B9", agave: "#8FCAD8", sobre: "#111C1F", hondo: "#17393F", claro: "#203F46", linea: "#283C41", contorno: "#72898D", cumplida: "#78B7C2", falta: "#1F4750" },
  );
  // «Más amables», medido y no solo dicho: el encabezado pesa menos que el del plan, la tinta ya no es casi negra y nada perdió lectura.
  assert.ok(contraste(dia.hondo, dia.fondo) < contraste("#0F4454", "#EFF4F6") - 2, "el encabezado es más suave contra el fondo");
  assert.ok(contraste(dia.tinta, dia.panel) < contraste("#10252C", "#FFFFFF") && contraste(dia.tinta, dia.panel) >= 12, "tinta más suave y todavía muy legible");
  assert.ok(contraste(dia.sobreHondo, dia.hondo) >= 6, "la cifra del día se lee de sobra");
  for (const [nombre, p] of Object.entries(PALETAS)) {
    const { tono } = tonoDe(p.acento);
    const lejos = (otro) => Math.min(Math.abs(tono - otro), 360 - Math.abs(tono - otro));
    assert.ok(lejos(tonoDe("#D97757").tono) >= 90, `${nombre}: muy cerca del naranja terracota`);
    assert.ok(lejos(tonoDe("#10A37F").tono) >= 25, `${nombre}: muy cerca del verde esmeralda`);
    assert.ok(lejos(tonoDe("#8B5CF6").tono) >= 50, `${nombre}: muy cerca del morado`);
    assert.ok(lejos(tonoDe("#2563EB").tono) >= 25, `${nombre}: muy cerca del azul eléctrico`);
  }
});

test("M134 estados: atención y error se distinguen del acento y entre sí por matiz, no solo por claridad", () => {
  for (const [nombre, p] of Object.entries(PALETAS)) {
    const [acento, ambar, rojo] = [p.acento, p.ambar, p.rojo].map((c) => tonoDe(c).tono);
    const lejos = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
    assert.ok(lejos(acento, ambar) >= 60, `${nombre}: ámbar muy cerca del acento`);
    assert.ok(lejos(acento, rojo) >= 60, `${nombre}: rojo muy cerca del acento`);
    assert.ok(lejos(ambar, rojo) >= 20, `${nombre}: ámbar y rojo se confunden`);
  }
});

test("M135 tema: sigue al teléfono, o se queda en claro u oscuro si así se elige; las horas siguen cayendo en su fase", () => {
  assert.deepEqual([...PREFERENCIAS_DE_TEMA], ["automatico", "claro", "oscuro"]);
  assert.equal(paletaPara("automatico", "light"), "dia");
  assert.equal(paletaPara("automatico", "dark"), "noche");
  // Si el teléfono no dice nada, de día: nunca oscuro por sorpresa.
  assert.equal(paletaPara("automatico", null), "dia");
  assert.equal(paletaPara("automatico", undefined), "dia");
  assert.equal(paletaPara("claro", "dark"), "dia");
  assert.equal(paletaPara("oscuro", "light"), "noche");
  assert.equal(esPreferenciaDeTema("oscuro"), true);
  assert.equal(esPreferenciaDeTema("negro"), false);
  assert.equal(esPreferenciaDeTema(null), false);
  assert.equal(faseDe("04:59"), "noche");
  assert.equal(faseDe("05:00"), "amanecer");
  assert.equal(faseDe("09:00"), "dia");
  assert.equal(faseDe("17:00"), "tarde");
  assert.equal(faseDe("21:00"), "noche");
});

const AQUI = new URL("..", import.meta.url);
const leer = (ruta) => readFileSync(new URL(ruta, AQUI), "utf8");
const PANTALLAS = ["App.tsx", ...readdirSync(new URL("pantallas/", AQUI)).map((f) => "pantallas/" + f), ...readdirSync(new URL("interfaz/", AQUI)).filter((f) => f !== "paletas.ts").map((f) => "interfaz/" + f)].filter((f) => /\.tsx?$/.test(f));

test("M136 un solo lugar para el color: ninguna pantalla trae un color escrito a mano", () => {
  for (const ruta of PANTALLAS) {
    const sinComentarios = leer(ruta).replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    const sueltos = sinComentarios.match(/#[0-9A-Fa-f]{3,8}\b|rgba?\(/g) ?? [];
    assert.deepEqual(sueltos, [], `${ruta} trae colores fuera de interfaz/paletas.ts`);
  }
});

test("M137 letra: nada por debajo de 12.5 y ningún peso pedido a mano (el peso lo da el archivo de la letra)", () => {
  for (const ruta of PANTALLAS) {
    const texto = leer(ruta).replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of texto.matchAll(/fontSize:\s*([0-9.]+)/g)) assert.ok(Number(m[1]) >= 12.5, `${ruta}: letra de ${m[1]}`);
    assert.equal(/fontWeight/.test(texto), false, `${ruta} pide un peso con fontWeight; en Android no sale confiable`);
  }
  const tema = leer("interfaz/tema.tsx");
  for (const n of [76, 38, 29, 18, 16, 14.5, 12.5]) assert.match(tema, new RegExp(`\\b${String(n).replace(".", "\\.")}\\b`), `falta el tamaño ${n} en la escala`);
});

test("M138 sin mayúsculas sostenidas: ningún letrero de las pantallas va todo en mayúsculas", () => {
  for (const ruta of PANTALLAS.filter((f) => f.startsWith("pantallas/") || f === "App.tsx" || f === "interfaz/piezas.tsx")) {
    const texto = leer(ruta);
    assert.equal(/toUpperCase\(\)|textTransform/.test(texto), false, `${ruta} pasa un texto a mayúsculas`);
    const letreros = [...texto.matchAll(/(?:t|titulo|detalle|nombre)="([^"]+)"/g), ...texto.matchAll(/>\s*([^<>{}\n]+?)\s*<\/Text>/g)].map((m) => m[1]);
    for (const l of letreros) {
      const letras = l.replace(/Nemi/g, "").replace(/[^A-Za-zÁÉÍÓÚÑÜáéíóúñü]/g, "");
      assert.ok(letras.length < 4 || letras !== letras.toUpperCase(), `${ruta}: «${l}» va todo en mayúsculas`);
    }
  }
});

test("M139 letras dentro de la app: los cinco archivos estáticos, sus licencias y los mismos nombres en el tema y en la configuración", async () => {
  const { LETRAS, configuracion } = await import("../app.config.ts");
  const carpeta = readdirSync(new URL("assets/fuentes/", AQUI));
  const tema = leer("interfaz/tema.tsx");
  const web = leer("nativo/letras.web.ts");
  assert.equal(LETRAS.length, 5);
  for (const l of LETRAS) {
    assert.ok(carpeta.includes(l + ".ttf"), `falta assets/fuentes/${l}.ttf`);
    // Estática: una letra variable trae la tabla «fvar», y en Android sus pesos no salen confiables.
    assert.equal(readFileSync(new URL(`assets/fuentes/${l}.ttf`, AQUI)).includes(Buffer.from("fvar")), false, `${l} es variable`);
    assert.ok(tema.includes(`"${l}"`), `el tema no usa ${l}`);
    assert.ok(web.includes(`"${l}"`) && web.includes(`${l}.ttf`), `la vista previa no carga ${l}`);
  }
  for (const lic of ["LICENCIA-Figtree-OFL.txt", "LICENCIA-BricolageGrotesque-OFL.txt"]) assert.match(leer("assets/fuentes/" + lic), /SIL OPEN FONT LICENSE Version 1\.1/i);
  const complemento = configuracion({}).plugins.find((p) => Array.isArray(p) && p[0] === "expo-font");
  assert.deepEqual(complemento[1].fonts, LETRAS.map((l) => `./assets/fuentes/${l}.ttf`));
});

test("M140 icono y arranque: los archivos existen, la configuración los usa y sus colores son los de la paleta", async () => {
  const { COLORES_DE_ARRANQUE, configuracion } = await import("../app.config.ts");
  assert.deepEqual(COLORES_DE_ARRANQUE, { hondo: PALETAS.dia.hondo, hondoDeNoche: PALETAS.noche.hondo, fondoDeDia: PALETAS.dia.fondo, agave: PALETAS.dia.acento });
  const c = configuracion({});
  assert.equal(c.userInterfaceStyle, "automatic");
  assert.deepEqual(c.android.adaptiveIcon, { foregroundImage: "./assets/icono-frente.png", monochromeImage: "./assets/icono-un-color.png", backgroundColor: PALETAS.dia.hondo });
  assert.equal(c.android.splash.backgroundColor, PALETAS.dia.hondo);
  assert.equal(c.android.splash.dark.backgroundColor, PALETAS.noche.hondo);
  const aviso = c.plugins.find((p) => Array.isArray(p) && p[0] === "expo-notifications")[1];
  const archivos = [c.icon, c.android.adaptiveIcon.foregroundImage, c.android.adaptiveIcon.monochromeImage, c.android.splash.image, c.android.splash.dark.image, aviso.icon, c.web.favicon];
  for (const ruta of archivos) {
    const png = readFileSync(new URL(ruta, AQUI));
    assert.equal(png.subarray(1, 4).toString("latin1"), "PNG", `${ruta} no es un PNG`);
    // Ancho y alto van en la cabecera del PNG (bytes 16 a 23): todos son cuadrados.
    assert.equal(png.readUInt32BE(16), png.readUInt32BE(20), `${ruta} no es cuadrado`);
  }
  // El icono del aviso es de 96 puntos y los del icono, de 1024.
  assert.equal(readFileSync(new URL(aviso.icon, AQUI)).readUInt32BE(16), 96);
  assert.equal(readFileSync(new URL(c.android.adaptiveIcon.foregroundImage, AQUI)).readUInt32BE(16), 1024);
});

test("M141 movimiento: ninguna animación pasa de 300 ms y lo único que se repite es el micrófono mientras escucha y el compañero mientras respira", () => {
  const sinComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const vivo = sinComentarios(leer("interfaz/vivo.tsx"));
  assert.match(vivo, /export const MS = 300;/, "el tope del plan es 300 ms");
  // Todo el movimiento vive en interfaz/vivo.tsx y, desde la 0.10.0, en interfaz/gestos.tsx (los gestos del compañero,
  // que tienen sus propias reglas en M284): ninguna pantalla anima por su cuenta.
  for (const ruta of PANTALLAS.filter((r) => r !== "interfaz/vivo.tsx" && r !== "interfaz/gestos.tsx")) {
    assert.equal(/Animated\.(timing|spring|loop|decay)|LayoutAnimation/.test(sinComentarios(leer(ruta))), false, `${ruta} anima por su cuenta`);
  }
  assert.equal(/Animated\.(spring|decay)/.test(vivo), false, "un resorte no tiene duración fija");
  const duraciones = [...vivo.matchAll(/duration: ([A-Za-z0-9_.]+)/g)].map((m) => m[1]);
  assert.ok(duraciones.length >= 5);
  for (const d of duraciones) {
    if (d === "MS") continue;
    if (d === "ms") continue; // el latido del micrófono: se revisa abajo
    assert.ok(Number(d) > 0 && Number(d) <= 300, `una animación dura ${d} ms`);
  }
  for (const espera of [...vivo.matchAll(/delay: ([A-Za-z0-9_.]+)/g)].map((m) => m[1])) assert.ok(["desfase", "espera"].includes(espera), `espera desconocida: ${espera}`);
  // Un solo ciclo sin fin, dentro de useLatido, y cada uso exige «escuchando» (o, desde la 0.9.0, que el compañero esté
  // despierto: el dueño pidió una app más viva) y siempre que el teléfono permita movimiento.
  assert.equal((vivo.match(/Animated\.loop\(/g) ?? []).length, 1);
  const latido = vivo.slice(vivo.indexOf("function useLatido("), vivo.indexOf("\n}\n", vivo.indexOf("function useLatido(")));
  assert.ok(latido.includes("Animated.loop(") && latido.includes("duration: ms"), "el ciclo vive en useLatido");
  assert.equal(duraciones.filter((d) => d === "ms").length, 2, "«ms» solo se usa en el latido");
  const usos = [...vivo.matchAll(/useLatido\((\d+), ([^,)]+)[,)]/g)];
  assert.ok(usos.length >= 2);
  for (const [, ms, cuando] of usos) {
    assert.ok(/^(escucha|activa|respira) && mueve$/.test(cuando.trim()), `un latido corre sin que el micrófono escuche ni el compañero respire: ${cuando}`);
    assert.ok(Number(ms) <= 700, `un latido de ${ms} ms se siente lento`);
  }
  // La entrada de cada fila espera poco: nunca más de 300 ms entre escalonado y animación.
  assert.match(vivo, /const espera = Math\.min\(i, \d\) \* \d+;/);
  const [, tope, paso] = vivo.match(/const espera = Math\.min\(i, (\d)\) \* (\d+);/);
  assert.ok(Number(tope) * Number(paso) + 220 <= 300, `la última fila termina de entrar a los ${Number(tope) * Number(paso) + 220} ms`);
});

test("M284 gestos del compañero: ocurren una vez, duran menos de un segundo, ninguno se repite solo y todos respetan «reducir movimiento»", async () => {
  const sinComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const gestos = sinComentarios(leer("interfaz/gestos.tsx"));
  assert.ok(PANTALLAS.includes("interfaz/gestos.tsx") && PANTALLAS.includes("interfaz/burbuja.tsx"), "los archivos nuevos entran en la revisión de pantallas");
  // Nada sin fin y nada sin duración fija: ni ciclos, ni resortes, ni inercia.
  assert.equal(/Animated\.(loop|spring|decay)|LayoutAnimation|setInterval/.test(gestos), false);
  const duraciones = [...gestos.matchAll(/duration: ([A-Za-z0-9_.]+)/g)].map((m) => m[1]);
  assert.deepEqual(duraciones.sort(), ["200", "PASO"]);
  const [, paso] = gestos.match(/export const PASO_DE_GESTO = (\d+);/);
  const [, pasos] = gestos.match(/export const PASOS_DE_GESTO = (\d+);/);
  assert.ok(Number(paso) <= 300, "cada paso de un gesto respeta el tope de 300 ms");
  assert.ok(Number(paso) * Number(pasos) < 1000, `un gesto completo dura ${Number(paso) * Number(pasos)} ms`);
  assert.match(gestos, /const PASO = PASO_DE_GESTO;/);
  // Cada cosa que se mueve pregunta primero si el teléfono permite movimiento.
  for (const funcion of ["export function Gesto(", "export function useParpadeo(", "export function useDuranteGesto("]) {
    const desde = gestos.indexOf(funcion);
    assert.ok(desde >= 0, funcion);
    const cuerpo = gestos.slice(desde, gestos.indexOf("\n}\n", desde));
    assert.ok(cuerpo.includes("useMovimiento()") && /mueve/.test(cuerpo.replace("const mueve = useMovimiento();", "")), `${funcion} no respeta «reducir movimiento»`);
  }
  assert.match(gestos, /export function asentar\(v: Animated\.ValueXY, mueve: boolean\): void \{\n  if \(mueve\) Animated\.timing/);
  // El parpadeo es un instante y deja descansar: nunca más de un parpadeo cada dos segundos.
  const [, cerrado, minimo] = gestos.match(/export const PARPADEO = \{ cerrado: (\d+), minimo: (\d+), azar: \d+ \} as const;/);
  assert.ok(Number(cerrado) <= 200 && Number(minimo) >= 2000);
  // El lugar del compañero flotante: siempre dentro de su franja, en cualquier pantalla, con o sin mensaje a la vista.
  const { sitioDe, lugarDe, leerLugar, escribirLugar, anchoDelGlobo, DISCO_DE_BURBUJA, TECHO_DE_BURBUJA } = await import("../nucleo/burbuja.ts");
  {
    for (const [ancho, alto] of [[320, 568], [360, 740], [390, 844], [412, 892], [800, 1280]])
      for (const abajo of [64, 64 + 90, 0])
        for (const lado of ["izq", "der"])
          for (const altura of [0, 0.33, 1, 7, -2]) {
            const s = sitioDe({ lado, altura }, { ancho, alto, arriba: 24, abajo, columna: 560 });
            assert.ok(s.x >= 0 && s.x + DISCO_DE_BURBUJA <= ancho, `${ancho}×${alto} ${lado}: se sale a lo ancho`);
            assert.ok(s.y >= 24 + TECHO_DE_BURBUJA && s.y + DISCO_DE_BURBUJA <= alto - abajo, `${ancho}×${alto} ${lado} ${altura}: toca el encabezado o la barra (${s.y})`);
            const vuelta = lugarDe(s.x, s.y, { ancho, alto, arriba: 24, abajo, columna: 560 });
            assert.equal(vuelta.lado, lado);
            assert.ok(anchoDelGlobo({ ancho, alto, arriba: 24, abajo, columna: 560 }) >= 200, `${ancho}: el globo quedaría muy angosto`);
            assert.deepEqual(leerLugar(escribirLugar(vuelta)), { lado, altura: Math.round(vuelta.altura * 1000) / 1000 });
          }
    assert.deepEqual(leerLugar(""), { lado: "der", altura: 1 });
    assert.deepEqual(leerLugar("arriba:2"), { lado: "der", altura: 1 });
  }
});
