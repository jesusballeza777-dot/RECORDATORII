// Los colores también se prueban: que todo texto se lea y que la paleta conserve su identidad.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { CLAVES_DE_PALETA, PALETAS, PALETA_DE_FABRICA, PREFERENCIAS_DE_TEMA, contraste, esPreferenciaDeTema, faseDe, modoPara, parejasDe } from "../interfaz/paletas.ts";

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

// 0.18.0 · «Mercado vivo». El dueño pidió un giro visual completo con seis paletas para elegir (referencias/PROMPT_1_VISUAL.md).
// Las pruebas M130 a M135 describían «Agave suave» (dos paletas, un solo matiz). Lo que cambia y por qué:
// - M130 y M131 conservan su regla (todo texto se lee; todo color es #RRGGBB) y ahora la revisan en las 12 combinaciones.
// - M132 decía «un solo matiz de marca». Esa regla se reemplaza a propósito por «un color, un significado» (prueba MV06).
//   Aquí queda lo que sigue en pie: claro es claro, oscuro es oscuro y las superficies son calladas.
// - M133 fijaba los valores de «Agave suave»; ahora fija los de «Mercado», la paleta de fábrica (las otras cinco, en MV01).
// - M134 sigue pidiendo que los estados se distingan por matiz; con seis paletas el acento puede ser cálido, y ahí la
//   distancia se pide contra el color de la acción contraria (ver la prueba).
// - M135 conserva lo que prueba; la función se llama `modoPara` y devuelve «claro» u «oscuro».
const COMBINACIONES = CLAVES_DE_PALETA.flatMap((clave) => ["claro", "oscuro"].map((modo) => [`${clave} en ${modo}`, PALETAS[clave][modo], clave, modo]));

test("M130 contraste: cada pareja de letra y fondo que usa la app se puede leer, en las seis paletas, en claro y en oscuro", () => {
  assert.equal(COMBINACIONES.length, 12);
  for (const [nombre, p] of COMBINACIONES) {
    const parejas = parejasDe(p);
    assert.ok(parejas.length >= 90, `${nombre}: se esperaban al menos 90 parejas reales y hay ${parejas.length}`);
    for (const par of parejas) {
      const c = contraste(par.letra, par.fondo);
      assert.ok(par.minimo === 4.5 || par.minimo === 3, `${nombre}: ${par.que} pide ${par.minimo}; solo hay 4.5 (texto) y 3 (contornos y dibujos)`);
      assert.ok(c >= par.minimo, `${nombre}: ${par.que} (${par.letra} sobre ${par.fondo}) mide ${c.toFixed(2)} y necesita ${par.minimo}`);
    }
  }
});

test("M131 formato: todos los colores son #RRGGBB, sin transparencias escondidas, y las doce paletas tienen las mismas piezas", () => {
  const llaves = (p) => Object.keys(p).sort();
  for (const [nombre, p] of COMBINACIONES) {
    assert.deepEqual(llaves(p), llaves(PALETAS.mercado.claro), nombre);
    const todos = Object.entries(p).filter(([, v]) => typeof v === "string");
    assert.equal(todos.length, 23, `${nombre}: se esperaban 23 colores y hay ${todos.length}`);
    for (const [k, v] of todos) assert.match(v, HEX, `${nombre}.${k} = ${v}`);
    for (const [clase, k] of Object.entries(p.clase)) for (const v of Object.values(k)) assert.match(v, HEX, `${nombre}.clase.${clase} = ${v}`);
  }
});

test("M132 calma: en claro el fondo es claro y en oscuro es hondo; las superficies son calladas y nada es negro puro ni neón", () => {
  for (const [nombre, p, , modo] of COMBINACIONES) {
    assert.equal(p.oscura, modo === "oscuro", nombre);
    if (modo === "claro") {
      // Superficies claras y casi sin color: el color lo ponen las clases, el acento y el personaje.
      for (const k of ["fondo", "panel", "panelAlto"]) assert.ok(contraste(p[k], "#FFFFFF") < 1.35, `${nombre}: ${k} no es una superficie clara`);
      for (const k of ["fondo", "panel", "panelAlto", "riel", "linea"]) assert.ok(tonoDe(p[k]).saturacion <= 0.1, `${nombre}: ${k} tiene demasiado color`);
    } else {
      for (const k of ["fondo", "panel", "panelAlto"]) assert.ok(contraste(p[k], "#000000") < 1.9, `${nombre}: ${k} no es un fondo oscuro`);
      // Nunca negro puro, salvo en «Alto contraste», que existe justo para eso.
      if (!nombre.startsWith("contraste")) assert.notEqual(p.fondo, "#000000");
    }
  }
  assert.equal(PALETAS.contraste.claro.fondo, "#FFFFFF");
  assert.equal(PALETAS.contraste.oscuro.fondo, "#000000");
});

test("M133 identidad: los colores de «Mercado», la paleta de fábrica, están tal cual; y la recomendada no se parece a la de otros asistentes", () => {
  const { claro, oscuro } = PALETAS.mercado;
  assert.equal(PALETA_DE_FABRICA, "mercado");
  assert.deepEqual(
    { fondo: claro.fondo, panel: claro.panel, panelAlto: claro.panelAlto, tinta: claro.tinta, tintaSuave: claro.tintaSuave, tenue: claro.tenue, linea: claro.linea, riel: claro.riel, contorno: claro.contorno, acento: claro.acento, sobre: claro.sobre, acentoSuave: claro.acentoSuave, secundario: claro.secundario, secundarioSuave: claro.secundarioSuave },
    { fondo: "#FAF6F0", panel: "#FFFFFF", panelAlto: "#EDE8E4", tinta: "#1A1430", tintaSuave: "#5A5070", tenue: "#716C7B", linea: "#DDD9D7", riel: "#DDD9D7", contorno: "#86808C", acento: "#4A30C0", sobre: "#FFFFFF", acentoSuave: "#F1EEFA", secundario: "#C81E66", secundarioSuave: "#FBEDF3" },
  );
  assert.deepEqual(
    { exito: claro.exito, exitoSuave: claro.exitoSuave, atencion: claro.atencion, atencionSuave: claro.atencionSuave, error: claro.error, errorSuave: claro.errorSuave, inverso: claro.inverso, sobreInverso: claro.sobreInverso, accionEnInverso: claro.accionEnInverso },
    { exito: "#207840", exitoSuave: "#EDF4F0", atencion: "#B05000", atencionSuave: "#F9F1EB", error: "#C0202A", errorSuave: "#FAEDEE", inverso: "#1A1430", sobreInverso: "#FAF6F0", accionEnInverso: "#8876D5" },
  );
  assert.deepEqual(
    { fondo: oscuro.fondo, panel: oscuro.panel, panelAlto: oscuro.panelAlto, tinta: oscuro.tinta, tintaSuave: oscuro.tintaSuave, tenue: oscuro.tenue, linea: oscuro.linea, contorno: oscuro.contorno, acento: oscuro.acento, sobre: oscuro.sobre, acentoSuave: oscuro.acentoSuave, secundario: oscuro.secundario, secundarioSuave: oscuro.secundarioSuave },
    { fondo: "#141020", panel: "#201A30", panelAlto: "#2F2B3A", tinta: "#F6F0FA", tintaSuave: "#C0B8D8", tenue: "#8C8794", linea: "#3D3847", contorno: "#7C7784", acento: "#AAA0FF", sobre: "#141020", acentoSuave: "#332D4D", secundario: "#FF6CA8", secundarioSuave: "#3F2541" },
  );
  assert.deepEqual(
    { exito: oscuro.exito, exitoSuave: oscuro.exitoSuave, atencion: oscuro.atencion, atencionSuave: oscuro.atencionSuave, error: oscuro.error, errorSuave: oscuro.errorSuave, inverso: oscuro.inverso, sobreInverso: oscuro.sobreInverso, accionEnInverso: oscuro.accionEnInverso },
    { exito: "#58D088", exitoSuave: "#28333C", atencion: "#FFB040", atencionSuave: "#3F2F32", error: "#FF7077", errorSuave: "#3F263A", inverso: "#F6F0FA", sobreInverso: "#141020", accionEnInverso: "#6B64A1" },
  );
  // La franja de Deshacer va invertida: su fondo es la tinta y su letra es el fondo de la página.
  for (const [nombre, p] of COMBINACIONES) assert.equal(p.inverso, p.tinta, `${nombre}: la franja es del color de la tinta`);
  // La recomendada tiene identidad propia: su añil no es el naranja terracota, el verde esmeralda ni el azul eléctrico de
  // otros asistentes. (Antes también se pedía lejos del morado; el dueño eligió el añil para «Mercado» en el encargo.)
  for (const p of [claro, oscuro]) {
    const { tono } = tonoDe(p.acento);
    const lejos = (otro) => Math.min(Math.abs(tono - otro), 360 - Math.abs(tono - otro));
    assert.ok(lejos(tonoDe("#D97757").tono) >= 90, "muy cerca del naranja terracota");
    assert.ok(lejos(tonoDe("#10A37F").tono) >= 60, "muy cerca del verde esmeralda");
    assert.ok(lejos(tonoDe("#2563EB").tono) >= 20, "muy cerca del azul eléctrico");
  }
});

test("M134 estados: éxito, atención y error se distinguen entre sí por matiz, y del acento por matiz o llevan otra familia", () => {
  const lejos = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  for (const [nombre, p] of COMBINACIONES) {
    const [acento, exito, atencion, error] = [p.acento, p.exito, p.atencion, p.error].map((c) => tonoDe(c).tono);
    assert.ok(lejos(exito, atencion) >= 60, `${nombre}: éxito y atención se confunden`);
    assert.ok(lejos(exito, error) >= 100, `${nombre}: éxito y error se confunden`);
    assert.ok(lejos(atencion, error) >= 15, `${nombre}: atención y error se confunden`);
    // Contra el acento: en las paletas de acento frío (Mercado, Laguna, Jacaranda) y verde (Nopal, salvo el éxito) hay
    // distancia de matiz. Donde el acento es cálido (Cempasúchil, y Alto contraste en oscuro) la atención queda cerca:
    // ahí, y en todas, el estado nunca va solo: lleva su palabra o su icono (regla del encargo, sección 3 y 11).
    const calido = lejos(acento, atencion) < 40;
    if (!calido) assert.ok(lejos(acento, atencion) >= 40 && lejos(acento, error) >= 40, `${nombre}: atención o error muy cerca del acento`);
    else assert.ok(["cempasuchil", "contraste"].some((c) => nombre.startsWith(c)), `${nombre}: el acento es cálido y no es una de las dos paletas donde se aceptó`);
  }
  // Los estados son iguales de familia en todas: el éxito es verde, la atención ámbar o naranja y el error rojo.
  for (const [nombre, p] of COMBINACIONES) {
    const [exito, atencion, error] = [p.exito, p.atencion, p.error].map((c) => tonoDe(c).tono);
    assert.ok(exito >= 90 && exito <= 170, `${nombre}: el éxito es verde (${exito.toFixed(0)})`);
    assert.ok(atencion >= 15 && atencion <= 60, `${nombre}: la atención es ámbar o naranja (${atencion.toFixed(0)})`);
    assert.ok(error >= 340 || error <= 12, `${nombre}: el error es rojo (${error.toFixed(0)})`);
  }
});

test("M135 tema: sigue al teléfono, o se queda en claro u oscuro si así se elige; las horas siguen cayendo en su fase", () => {
  assert.deepEqual([...PREFERENCIAS_DE_TEMA], ["automatico", "claro", "oscuro"]);
  assert.equal(modoPara("automatico", "light"), "claro");
  assert.equal(modoPara("automatico", "dark"), "oscuro");
  // Si el teléfono no dice nada, claro: nunca oscuro por sorpresa.
  assert.equal(modoPara("automatico", null), "claro");
  assert.equal(modoPara("automatico", undefined), "claro");
  assert.equal(modoPara("claro", "dark"), "claro");
  assert.equal(modoPara("oscuro", "light"), "oscuro");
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
  // 0.18.0: la escala de «Mercado vivo» (antes 76, 38, 29…). El detalle, con sus altos de renglón, en la prueba MV11.
  for (const n of [48, 32, 24, 18, 16, 14.5, 12.5]) assert.match(tema, new RegExp(`\\b${String(n).replace(".", "\\.")}\\b`), `falta el tamaño ${n} en la escala`);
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

// 0.18.0: el icono y el arranque ya no siguen a la paleta elegida: siempre son el añil de «Mercado» (encargo, sección 12).
test("M140 icono y arranque: los archivos existen, la configuración los usa y sus colores son los de «Mercado»", async () => {
  const { COLORES_DE_ARRANQUE, configuracion } = await import("../app.config.ts");
  const { claro, oscuro } = PALETAS.mercado;
  assert.deepEqual(COLORES_DE_ARRANQUE, { marca: claro.acento, marcaDeNoche: oscuro.panel, fondoDeDia: claro.fondo, aviso: claro.acento });
  assert.equal(COLORES_DE_ARRANQUE.marca, "#4A30C0");
  const c = configuracion({});
  assert.equal(c.userInterfaceStyle, "automatic");
  assert.deepEqual(c.android.adaptiveIcon, { foregroundImage: "./assets/icono-frente.png", monochromeImage: "./assets/icono-un-color.png", backgroundColor: claro.acento });
  assert.equal(c.android.splash.backgroundColor, claro.acento);
  assert.equal(c.android.splash.dark.backgroundColor, oscuro.panel);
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

// 0.16.0 · El dueño pidió «quiero más movimientos llamativos» y un compañero «casi como una mascota virtual dinámica».
// Esta prueba decía «ninguna animación pasa de 300 ms y lo único que se repite es el micrófono y el compañero que
// respira». Las reglas nuevas, que son las que ahora revisa:
// - Lo que responde a un toque sigue en 300 ms como mucho (MS).
// - Los festejos (chispas, confeti, la barra que se llena) ocurren una vez y duran menos de un segundo (MS_DE_FIESTA).
// - Se repite lo de antes (micrófono y respiración, con useLatido) y el ambiente de la escena del compañero (useCiclo),
//   que solo se usa en interfaz/escena.tsx y siempre con «… && mueve».
// - Ninguna pantalla anima por su cuenta: el movimiento vive en vivo.tsx, gestos.tsx y escena.tsx.
// 0.17.0 · El dueño pidió «un juego dinámico con el personaje». Un juego se mueve cuadro por cuadro mientras se juega,
// y eso no cabe en «nada se repite»: se agrega UNA excepción y se revisa aquí mismo.
// - interfaz/juego.tsx es el único archivo que pide cuadros (requestAnimationFrame), con un solo motor (useBucle) que
//   solo corre mientras se juega. No usa Animated.timing ni ciclos: acomoda cada cuadro a mano.
// - Todo lo demás de esta prueba sigue igual. La prueba J13 (diecisiete.test.mjs) revisa el motor por dentro.
test("M141 movimiento: un toque responde en 300 ms, un festejo dura menos de un segundo y ocurre una vez, y lo único que se repite es el micrófono, la respiración, el ambiente de la escena del compañero y, mientras se juega, sus juegos", () => {
  const sinComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const vivo = sinComentarios(leer("interfaz/vivo.tsx"));
  const escena = sinComentarios(leer("interfaz/escena.tsx"));
  assert.match(vivo, /export const MS = 300;/, "el tope de lo que responde a un toque es 300 ms");
  assert.match(vivo, /export const MS_DE_FIESTA = 900;/, "un festejo dura menos de un segundo");
  const CON_MOVIMIENTO = ["interfaz/vivo.tsx", "interfaz/gestos.tsx", "interfaz/escena.tsx"];
  for (const ruta of PANTALLAS.filter((r) => !CON_MOVIMIENTO.includes(r))) {
    assert.equal(/Animated\.(timing|spring|loop|decay)|LayoutAnimation/.test(sinComentarios(leer(ruta))), false, `${ruta} anima por su cuenta`);
  }
  // Los juegos (0.17.0): el único lugar que pide cuadros, y sin animaciones sueltas ni intervalos.
  for (const ruta of PANTALLAS.filter((r) => r !== "interfaz/juego.tsx")) assert.equal(/requestAnimationFrame/.test(sinComentarios(leer(ruta))), false, `${ruta} pide cuadros por su cuenta`);
  const juego = sinComentarios(leer("interfaz/juego.tsx"));
  assert.ok(/export function useBucle\(activo: boolean,/.test(juego) && juego.includes("if (!activo) return;"), "el motor de los juegos se apaga");
  assert.equal(/Animated\.(timing|spring|loop|decay)|LayoutAnimation|setInterval/.test(juego), false, "los juegos no arman animaciones sueltas");
  for (const [nombre, texto] of [["vivo", vivo], ["escena", escena]]) assert.equal(/Animated\.(spring|decay)|LayoutAnimation|setInterval/.test(texto), false, `${nombre}: un resorte o un intervalo no tienen duración fija`);
  // Las duraciones de vivo.tsx: número de 300 o menos, MS, el ciclo («ms») o un festejo.
  const duraciones = [...vivo.matchAll(/duration: ([A-Za-z0-9_. -]+)[,}]/g)].map((m) => m[1].trim());
  assert.ok(duraciones.length >= 8);
  const festejos = [];
  for (const d of duraciones) {
    if (d === "MS" || d === "ms") continue;
    if (/^MS_DE_FIESTA( - \d+)?$/.test(d)) {
      festejos.push(d);
      continue;
    }
    assert.ok(Number(d) > 0 && Number(d) <= 900, `una animación dura ${d} ms`);
    if (Number(d) > 300) festejos.push(d);
  }
  // Festejos: el confeti, la barra que se llena y las chispas. Ni uno más sin pensarlo.
  assert.deepEqual(festejos.sort(), ["520", "MS_DE_FIESTA", "MS_DE_FIESTA - 300"]);
  // Las chispas salen al completar, nunca al desmarcar, y quien no puede moverse no las ve.
  const chispas = vivo.slice(vivo.indexOf("export function Chispas("), vivo.indexOf("\n}\n", vivo.indexOf("export function Chispas(")));
  assert.ok(/if \(!mueve\) return;/.test(chispas), "las chispas respetan «reducir movimiento»");
  // 0.18.0: el círculo de completar vive en interfaz/bloques.tsx (antes, dentro de la fila, en piezas.tsx).
  assert.match(sinComentarios(leer("interfaz/bloques.tsx")), /if \(!hecha\) chispear\(e\);/);
  assert.match(sinComentarios(leer("pantallas/Hoy.tsx")), /if \(hecho\) desmarcarHabito\(a, v\.h, a\.hoy\);\s+else \{\s+chispear\(e\);/);
  for (const espera of [...vivo.matchAll(/delay: ([A-Za-z0-9_.]+)/g)].map((m) => m[1])) assert.ok(["desfase", "espera"].includes(espera), `espera desconocida: ${espera}`);
  // Dos ciclos sin fin y nada más: el latido (micrófono y respiración) y el ambiente de la escena.
  assert.equal((vivo.match(/Animated\.loop\(/g) ?? []).length, 2);
  assert.equal((escena.match(/Animated\.loop\(/g) ?? []).length, 0, "la escena no arma ciclos por su cuenta: usa useCiclo");
  const latido = vivo.slice(vivo.indexOf("function useLatido("), vivo.indexOf("\n}\n", vivo.indexOf("function useLatido(")));
  const ciclo = vivo.slice(vivo.indexOf("export function useCiclo("), vivo.indexOf("\n}\n", vivo.indexOf("export function useCiclo(")));
  assert.ok(latido.includes("Animated.loop(") && latido.includes("duration: ms"), "un ciclo vive en useLatido");
  assert.ok(ciclo.includes("Animated.loop(") && ciclo.includes("duration: ms") && ciclo.includes("if (!activo)"), "el otro vive en useCiclo y se apaga");
  assert.equal(duraciones.filter((d) => d === "ms").length, 3, "«ms» solo se usa en los dos ciclos");
  const usos = [...vivo.matchAll(/useLatido\((\d+), ([^,)]+)[,)]/g)];
  assert.ok(usos.length >= 2);
  for (const [, ms, cuando] of usos) {
    assert.ok(/^(escucha|activa|respira) && mueve$/.test(cuando.trim()), `un latido corre sin que el micrófono escuche ni el compañero respire: ${cuando}`);
    assert.ok(Number(ms) <= 700, `un latido de ${ms} ms se siente lento`);
  }
  // El ambiente solo se usa en la escena del compañero, y cada uso pregunta si el teléfono permite movimiento.
  assert.equal(/useCiclo\(/.test(vivo.replace("export function useCiclo(", "")), false, "vivo.tsx no usa el ciclo de ambiente");
  for (const ruta of PANTALLAS.filter((r) => r !== "interfaz/vivo.tsx" && r !== "interfaz/escena.tsx")) assert.equal(/useCiclo\(/.test(sinComentarios(leer(ruta))), false, `${ruta} usa el ciclo de ambiente`);
  const ambientes = [...escena.matchAll(/useCiclo\((\d+), ([^;]+)\);/g)];
  assert.ok(ambientes.length >= 4, "nubes, mariposa, columpio y sueño");
  for (const [, , cuando] of ambientes) assert.ok(/ && mueve$/.test(cuando.trim()), `un ambiente corre con «reducir movimiento»: ${cuando}`);
  // En la escena: caminar, patear y los corazones terminan solos (nada pasa de un segundo, salvo caminar, que depende de la distancia).
  assert.match(escena, /const mueve = useMovimiento\(\);/);
  for (const d of [...escena.matchAll(/duration: ([A-Za-z0-9_.]+)/g)].map((m) => m[1])) assert.ok(d === "ms" || d === "PASITO" || (Number(d) > 0 && Number(d) <= 900), `en la escena algo dura ${d}`);
  for (const f of ["const acariciar = useCallback", "const jugar = useCallback", "const caminar = useCallback"]) {
    const desde = escena.indexOf(f);
    assert.ok(desde >= 0 && /if \(!mueve/.test(escena.slice(desde, escena.indexOf("\n  );", desde) > 0 ? escena.indexOf("\n  );", desde) : escena.indexOf("\n  }, [", desde))), `${f}: no respeta «reducir movimiento»`);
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
