// «Mercado vivo» (0.18.0): las pruebas del giro visual. Cada una lleva su identificador MV.
// Fase 1 (cimientos): MV01 a MV12. Fase 2 (piezas): MV20 a MV29. Las siguientes fases agregan las suyas aquí mismo.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CLAVES_DE_PALETA,
  COLOR_DE_CLASE,
  PALETAS,
  PALETA_DE_FABRICA,
  PARTE_DE_CLASE,
  SOBRE_CLASE,
  contraste,
  esClaveDePaleta,
  leerClaveDePaleta,
  mezclar,
  modoPara,
  paletaDe,
  parejasDe,
} from "../interfaz/paletas.ts";
import { HUECO_ENTRE_SEGMENTOS, MAXIMO_DE_SEGMENTOS, arcosDe, trazoDeArco } from "../interfaz/geometria.ts";
import { CLASES } from "../nucleo/clases.ts";
import { PALETAS_GUARDABLES, guardarAjuste, leerAjustes } from "../datos/consultas.ts";
import { exportar, restaurar, leerContenido } from "../datos/respaldo.ts";
import { VERSION_DE_AXIOM } from "../nucleo/textos.ts";
import { ZONA, a, base } from "./apoyo.mjs";

const lee = (ruta) => readFileSync(new URL(ruta, import.meta.url), "utf8");
const MODOS = ["claro", "oscuro"];
const COMBINACIONES = CLAVES_DE_PALETA.flatMap((clave) => MODOS.map((modo) => ({ clave, modo, p: PALETAS[clave][modo], nombre: `${clave} en ${modo}` })));
const CLAVES_DE_CLASE = CLASES.map((c) => c.clave);

/** Matiz (0 a 360) y saturación (0 a 1) de un color «#RRGGBB». */
function matizDe(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d !== 0) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}
const distanciaDeMatiz = (x, y) => {
  const d = Math.abs(matizDe(x).h - matizDe(y).h);
  return Math.min(d, 360 - d);
};
/** Distancia entre dos colores en el cubo RGB (0 a 441). */
const distancia = (x, y) => Math.hypot(...[1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16) - parseInt(y.slice(i, i + 2), 16)));

/** Las tablas de color del encargo, leídas del documento tal como lo mandó el dueño. */
function delEncargo() {
  const renglones = lee("../referencias/PROMPT_1_VISUAL.md").split("\n");
  const paletas = {};
  const clases = {};
  let clave = null;
  for (const renglon of renglones) {
    const titulo = /— clave (\w+)$/.exec(renglon);
    if (titulo) {
      clave = titulo[1];
      paletas[clave] = { claro: {}, oscuro: {} };
      continue;
    }
    const celdas = renglon.split("\t").map((x) => x.trim());
    if (clave && celdas.length === 3 && /^#[0-9A-F]{6}$/.test(celdas[1])) {
      paletas[clave].claro[celdas[0]] = celdas[1];
      paletas[clave].oscuro[celdas[0]] = celdas[2];
    }
    const clase = celdas.length === 4 ? /^[\wá-ú]+ \((\w+)\)$/.exec(celdas[0]) : null;
    if (clase) clases[clase[1]] = { claro: celdas[1], oscuro: celdas[2], icono: celdas[3] };
  }
  return { paletas, clases };
}

test("MV01 las seis paletas llevan exactamente los valores del encargo, en claro y en oscuro", () => {
  const { paletas } = delEncargo();
  assert.deepEqual(Object.keys(paletas), [...CLAVES_DE_PALETA], "las seis, en el orden del documento");
  let comparados = 0;
  for (const { clave, modo, p, nombre } of COMBINACIONES) {
    const pedido = paletas[clave][modo];
    assert.equal(Object.keys(pedido).length, 23, `${nombre}: el documento trae 23 colores`);
    for (const [pieza, valor] of Object.entries(pedido)) {
      assert.equal(p[pieza], valor, `${nombre}: ${pieza}`);
      comparados++;
    }
    // Y la paleta no trae colores de más: solo esos 23, más `oscura` y `clase`.
    assert.deepEqual(Object.keys(p).sort(), [...Object.keys(pedido), "oscura", "clase"].sort(), nombre);
  }
  assert.equal(comparados, 6 * 2 * 23);
});

test("MV02 contraste: en las 12 combinaciones, todo texto llega a 4.5 y todo contorno que se toca a 3, con las 9 clases", () => {
  let medidas = 0;
  for (const { p, nombre } of COMBINACIONES) {
    const parejas = parejasDe(p);
    assert.ok(parejas.length >= 90, `${nombre}: se miden ${parejas.length} parejas`);
    for (const { que, letra, fondo, minimo } of parejas) {
      const c = contraste(letra, fondo);
      assert.ok(c >= minimo, `${nombre}: ${que} (${letra} sobre ${fondo}) da ${c.toFixed(2)} y necesita ${minimo}`);
      medidas++;
    }
    // Las nueve clases, cada una sobre fondo, sobre panel y sobre su tono suave, más la letra de encima.
    for (const clase of CLAVES_DE_CLASE) {
      const k = p.clase[clase];
      for (const fondo of [p.fondo, p.panel, k.suave]) assert.ok(contraste(k.color, fondo) >= 4.5, `${nombre}: ${clase} sobre ${fondo} da ${contraste(k.color, fondo).toFixed(2)}`);
      assert.ok(contraste(k.sobre, k.color) >= 4.5, `${nombre}: la letra sobre ${clase}`);
    }
  }
  assert.ok(medidas >= 12 * 90);
  // Las dos reglas que salen de medir: lo que NO se usa de verdad baja del mínimo en alguna paleta, y por eso no está en la lista.
  assert.ok(contraste(PALETAS.mercado.claro.clase.ejercicio.color, PALETAS.mercado.claro.panelAlto) < 4.5, "un color de clase sobre panelAlto no alcanza: ahí solo van tinta, tintaSuave y acento");
  assert.ok(contraste(PALETAS.nopal.oscuro.contorno, PALETAS.nopal.oscuro.acentoSuave) < 3, "contorno sobre acentoSuave no alcanza: lo elegido lleva borde de acento");
  for (const { p, nombre } of COMBINACIONES) {
    assert.ok(!parejasDe(p).some((x) => x.fondo === p.panelAlto && ![p.tinta, p.tintaSuave, p.acento, p.contorno].includes(x.letra)), `${nombre}: sobre panelAlto solo se piden tinta, tintaSuave, acento y el contorno`);
    assert.ok(contraste(p.acento, p.acentoSuave) >= 3, `${nombre}: el borde de lo elegido se ve`);
  }
});

test("MV03 cada clase tiene su color, igual en las seis paletas, con la letra de encima y el icono del encargo", () => {
  const { clases } = delEncargo();
  assert.deepEqual(Object.keys(clases), CLAVES_DE_CLASE, "las nueve clases de nucleo/clases.ts, en su orden");
  for (const clase of CLAVES_DE_CLASE) {
    assert.deepEqual(COLOR_DE_CLASE[clase], { claro: clases[clase].claro, oscuro: clases[clase].oscuro }, clase);
    for (const { p, modo, nombre } of COMBINACIONES) {
      assert.equal(p.clase[clase].color, clases[clase][modo], `${nombre}: ${clase}`);
      assert.equal(p.clase[clase].sobre, modo === "claro" ? "#FFFFFF" : "#141020", `${nombre}: letra sobre ${clase}`);
    }
  }
  assert.deepEqual(SOBRE_CLASE, { claro: "#FFFFFF", oscuro: "#141020" });
  // El icono de cada clase es el del encargo: el color nunca va solo.
  const codigo = lee("../interfaz/clases.tsx");
  const tabla = /export const DIBUJO: Record<Clase, LucideIcon> = \{([^}]+)\}/.exec(codigo)[1];
  for (const clase of CLAVES_DE_CLASE) assert.match(tabla, new RegExp(`\\b${clase}: ${clases[clase].icono},`), `${clase} se dibuja con ${clases[clase].icono}`);
  for (const icono of new Set(Object.values(clases).map((c) => c.icono))) assert.match(codigo, new RegExp(`\\b${icono}\\b[^\\n]*from "lucide-react-native"`), icono);
  assert.equal(new Set(Object.values(clases).map((c) => c.icono)).size, 9, "nueve iconos distintos");
});

test("MV04 mezclar: extremos, punto medio, redondeo, mayúsculas y partes fuera de rango", () => {
  assert.equal(mezclar("#000000", "#FFFFFF", 0), "#000000");
  assert.equal(mezclar("#000000", "#FFFFFF", 1), "#FFFFFF");
  assert.equal(mezclar("#000000", "#FFFFFF", 0.5), "#808080", "127.5 se redondea hacia arriba");
  assert.equal(mezclar("#ffffff", "#b84600", 0.08), "#F9F0EB", "acepta minúsculas y devuelve mayúsculas");
  assert.equal(mezclar("#FFFFFF", "#B84600", 0.08), "#F9F0EB");
  assert.equal(mezclar("#201A30", "#FFA060", 0.14), "#3F2D37");
  assert.equal(mezclar("#102030", "#405060", -3), "#102030", "menos de 0 cuenta como 0");
  assert.equal(mezclar("#102030", "#405060", 7), "#405060", "más de 1 cuenta como 1");
  assert.equal(mezclar("#102030", "#405060", Number.NaN), "#102030", "lo que no es número cuenta como 0");
  assert.equal(mezclar("#102030", "#405060", Infinity), "#102030");
  assert.equal(mezclar("#336699", "#336699", 0.37), "#336699", "mezclar un color consigo mismo no lo cambia");
  assert.throws(() => mezclar("#FFF", "#000000", 0.5), /#RRGGBB/);
  assert.throws(() => mezclar("rojo", "#000000", 0.5), /#RRGGBB/);
  // Es pura: las mismas entradas dan la misma salida, y nunca sale de entre los dos colores.
  for (let i = 0; i <= 20; i++) {
    const m = mezclar("#1A1430", "#FF6CA8", i / 20);
    assert.match(m, /^#[0-9A-F]{6}$/);
    assert.equal(m, mezclar("#1A1430", "#FF6CA8", i / 20));
    for (const c of [1, 3, 5]) {
      const v = parseInt(m.slice(c, c + 2), 16);
      assert.ok(v >= parseInt("#1A1430".slice(c, c + 2), 16) && v <= parseInt("#FF6CA8".slice(c, c + 2), 16));
    }
  }
});

test("MV05 el tono suave de una clase es el panel con 8 % de su color en claro y 14 % en oscuro; en «Alto contraste» es el panel", () => {
  assert.deepEqual(PARTE_DE_CLASE, { claro: 0.08, oscuro: 0.14 });
  for (const { clave, modo, p, nombre } of COMBINACIONES)
    for (const clase of CLAVES_DE_CLASE) {
      const k = p.clase[clase];
      if (clave === "contraste") assert.equal(k.suave, p.panel, `${nombre}: ${clase} sin tono suave`);
      else {
        assert.equal(k.suave, mezclar(p.panel, k.color, PARTE_DE_CLASE[modo]), `${nombre}: ${clase}`);
        assert.notEqual(k.suave, p.panel, `${nombre}: el suave de ${clase} se distingue del panel`);
      }
    }
  // Un ejemplo escrito a mano, para que la regla no dependa solo de la función.
  assert.equal(PALETAS.mercado.claro.clase.ejercicio.suave, "#F9F0EB");
  assert.equal(PALETAS.mercado.oscuro.clase.ejercicio.suave, "#3F2D37");
});

test("MV06 un color, un significado: acento, secundario y los estados no se confunden, y las nueve clases son nueve colores", () => {
  for (const { clave, modo, p, nombre } of COMBINACIONES) {
    // Lo que se puede tocar y la identidad son colores distintos.
    assert.ok(distancia(p.acento, p.secundario) >= 60, `${nombre}: acento ${p.acento} y secundario ${p.secundario} se distinguen`);
    assert.notEqual(p.acentoSuave, p.secundarioSuave, nombre);
    // Los tres estados son tres colores distintos entre sí.
    for (const [x, y] of [["exito", "atencion"], ["exito", "error"], ["atencion", "error"]]) assert.ok(distancia(p[x], p[y]) >= 50, `${nombre}: ${x} y ${y} se distinguen`);
    // Las nueve clases: nueve colores, ninguno repetido ni casi igual a otro.
    const colores = CLAVES_DE_CLASE.map((c) => p.clase[c].color);
    assert.equal(new Set(colores).size, 9, nombre);
    for (let i = 0; i < 9; i++) for (let j = i + 1; j < 9; j++) assert.ok(distancia(colores[i], colores[j]) >= 40, `${nombre}: ${CLAVES_DE_CLASE[i]} y ${CLAVES_DE_CLASE[j]} se distinguen`);
    // El fondo y los paneles no compiten con los colores: son casi neutros.
    for (const k of ["fondo", "panel", "panelAlto"]) assert.ok(matizDe(p[k]).s <= 0.45 || matizDe(p[k]).l >= 0.9 || matizDe(p[k]).l <= 0.16, `${nombre}: ${k} es una superficie callada`);
    void clave;
    void modo;
  }
  // En «Mercado», la recomendada: añil para actuar y rosa mexicano para la identidad.
  const m = PALETAS.mercado.claro;
  assert.ok(matizDe(m.acento).h > 235 && matizDe(m.acento).h < 265, "el acento de Mercado es añil");
  assert.ok(matizDe(m.secundario).h > 320 && matizDe(m.secundario).h < 345, "el secundario de Mercado es rosa mexicano");
  assert.ok(distanciaDeMatiz(m.acento, m.secundario) >= 60);
});

test("MV07 formato: todo color es #RRGGBB en mayúsculas, las 12 paletas tienen las mismas piezas, y claro es claro y oscuro es oscuro", () => {
  const piezas = Object.keys(PALETAS.mercado.claro).sort();
  assert.equal(piezas.length, 25, "23 colores, más `oscura` y `clase`");
  for (const { modo, p, nombre } of COMBINACIONES) {
    assert.deepEqual(Object.keys(p).sort(), piezas, nombre);
    assert.equal(p.oscura, modo === "oscuro", nombre);
    for (const [k, v] of Object.entries(p)) {
      if (k === "oscura" || k === "clase") continue;
      assert.match(v, /^#[0-9A-F]{6}$/, `${nombre}: ${k}`);
    }
    assert.deepEqual(Object.keys(p.clase), CLAVES_DE_CLASE, nombre);
    for (const k of Object.values(p.clase)) for (const v of [k.color, k.sobre, k.suave]) assert.match(v, /^#[0-9A-F]{6}$/, nombre);
    // Claro: fondo claro y tinta oscura. Oscuro: al revés.
    assert.ok(modo === "claro" ? matizDe(p.fondo).l > 0.85 && matizDe(p.tinta).l < 0.25 : matizDe(p.fondo).l < 0.15 && matizDe(p.tinta).l > 0.85, `${nombre}: el fondo y la tinta van con el modo`);
    // El riel y la línea son decorativos: no se usan como único aviso de nada.
    assert.ok(contraste(p.riel, p.panel) < 3 && contraste(p.linea, p.panel) < 3, `${nombre}: riel y línea son callados`);
  }
  for (const clave of CLAVES_DE_PALETA) {
    assert.equal(PALETAS[clave].clave, clave);
    assert.equal(paletaDe(clave, "claro"), PALETAS[clave].claro);
    assert.equal(paletaDe(clave, "oscuro"), PALETAS[clave].oscuro);
  }
});

test("MV08 el ajuste «paleta»: de fábrica Mercado; lo desconocido cae en Mercado sin error; se guarda y se lee", () => {
  // datos/ no importa interfaz/: las dos listas se escriben por separado y tienen que ser la misma.
  assert.deepEqual([...PALETAS_GUARDABLES], [...CLAVES_DE_PALETA]);
  assert.equal(PALETA_DE_FABRICA, "mercado");
  assert.equal(PALETAS_GUARDABLES[0], PALETA_DE_FABRICA, "la de fábrica va primero en datos/");

  const b = base();
  assert.equal(leerAjustes(b).paleta, "mercado", "una base nueva abre en Mercado");
  assert.equal(b.getAllSync("SELECT COUNT(*) n FROM ajuste WHERE clave='paleta'")[0].n, 0, "y no hace falta ninguna fila para eso");
  for (const clave of CLAVES_DE_PALETA) {
    guardarAjuste(b, "paleta", clave, a("09:00"));
    assert.equal(leerAjustes(b).paleta, clave);
    assert.equal(b.getAllSync("SELECT valor FROM ajuste WHERE clave='paleta'")[0].valor, clave);
  }
  // Un valor que no se reconoce (una clave vieja, mayúsculas, vacío, basura) es Mercado, y leer no lanza error.
  for (const raro of ["dia", "noche", "agave", "MERCADO", " nopal", "nopal ", "", "null", "0", "{}", "jacaranda2"]) {
    b.runSync("INSERT INTO ajuste(clave,valor) VALUES('paleta',?) ON CONFLICT(clave) DO UPDATE SET valor=excluded.valor", raro);
    assert.doesNotThrow(() => leerAjustes(b));
    assert.equal(leerAjustes(b).paleta, "mercado", `«${raro}» cae en Mercado`);
  }
  // Lo mismo en la interfaz: leer una clave nunca lanza error.
  for (const raro of [undefined, null, 7, {}, "", "dia", "Mercado"]) assert.equal(leerClaveDePaleta(raro), "mercado");
  for (const clave of CLAVES_DE_PALETA) {
    assert.equal(leerClaveDePaleta(clave), clave);
    assert.equal(esClaveDePaleta(clave), true);
  }
  assert.equal(esClaveDePaleta("dia"), false);
  // Guardar la paleta no toca el historial: es un ajuste, no un dato de negocio.
  assert.equal(b.getAllSync("SELECT COUNT(*) n FROM historial")[0].n, 0);
});

test("MV09 la paleta viaja en el respaldo; un respaldo viejo, sin paleta, abre en Mercado", () => {
  // Uno nuevo: la paleta elegida llega al otro teléfono.
  const origen = base();
  guardarAjuste(origen, "paleta", "nopal", a("09:00"));
  guardarAjuste(origen, "tema", "oscuro", a("09:00"));
  const contenido = exportar(origen, a("09:30"), ZONA, VERSION_DE_AXIOM);
  assert.ok(JSON.stringify(contenido).includes('"paleta"'), "la fila va en el archivo");
  const nuevo = base(a("10:00"));
  assert.equal(leerAjustes(nuevo).paleta, "mercado");
  restaurar(nuevo, leerContenido(JSON.stringify(contenido)), a("10:00"));
  assert.equal(leerAjustes(nuevo).paleta, "nopal");
  assert.equal(leerAjustes(nuevo).tema, "oscuro");

  // Uno viejo (de la 0.17.0): sin paleta y con los ajustes del compañero flotante, que ya no hacen nada.
  const viejo = base();
  guardarAjuste(viejo, "burbuja", false, a("09:00"));
  const sinPaleta = exportar(viejo, a("09:30"), ZONA, VERSION_DE_AXIOM);
  assert.ok(!JSON.stringify(sinPaleta).includes('"paleta"'));
  const destino = base(a("10:00"));
  guardarAjuste(destino, "paleta", "laguna", a("10:00"));
  assert.doesNotThrow(() => restaurar(destino, leerContenido(JSON.stringify(sinPaleta)), a("10:05")));
  assert.equal(leerAjustes(destino).paleta, "mercado", "restaurar trae los ajustes del respaldo: sin paleta, la de fábrica");
  assert.equal(leerAjustes(destino).burbuja, false, "los ajustes viejos se siguen leyendo");

  // Y no es «de este teléfono»: no está en la lista de lo que se queda.
  const lista = /const AJUSTES_DEL_TELEFONO: readonly string\[\] = \[([^\]]+)\]/.exec(lee("../datos/respaldo.ts"))[1];
  assert.ok(!/"paleta"/.test(lista));
  assert.ok(!/"tema"/.test(lista));
});

test("MV10 el tema se crea una sola vez por combinación de paleta y modo, no en cada pintado", () => {
  const codigo = lee("../interfaz/tema.tsx");
  assert.match(codigo, /const TEMAS = new Map<string, Tema>\(\);/, "los temas se guardan por «clave:modo»");
  assert.match(codigo, /export function temaDe\(clave: ClaveDePaleta, modo: Modo\): Tema \{\s*const llave = `\$\{clave\}:\$\{modo\}`;\s*let tema = TEMAS\.get\(llave\);\s*if \(!tema\) \{/);
  assert.equal(codigo.match(/StyleSheet\.create\(/g).length, 1, "los estilos se crean en un solo lugar");
  assert.equal(codigo.match(/\bcrear\(/g).length, 2, "`crear` se define una vez y se llama una vez: dentro de temaDe");
  // El proveedor no arma estilos: pide el tema ya hecho y lo memoriza.
  const proveedor = codigo.slice(codigo.indexOf("export function ProveedorDeTema"), codigo.indexOf("export const useTema"));
  assert.ok(!/StyleSheet|crear\(/.test(proveedor));
  assert.match(proveedor, /useMemo<Valor>\(/);
  assert.match(proveedor, /temaDe\(forzado\.paleta \?\? paleta, modoPara\(forzado\.tema \?\? preferencia, delTelefono\)\)/);
  // Ninguna pantalla crea hojas de estilo por su cuenta con colores: los piden al tema.
  assert.equal(modoPara("automatico", "dark"), "oscuro");
  assert.equal(modoPara("automatico", "light"), "claro");
  assert.equal(modoPara("automatico", null), "claro", "sin dato del teléfono, claro");
  assert.equal(modoPara("automatico", undefined), "claro");
  assert.equal(modoPara("claro", "dark"), "claro");
  assert.equal(modoPara("oscuro", "light"), "oscuro");
  // App.tsx le avisa al tema de la paleta guardada, igual que del modo.
  assert.match(lee("../App.tsx"), /useEffect\(\(\) => elegirPaleta\(a\.ajustes\.paleta\), \[a\.ajustes\.paleta, elegirPaleta\]\);/);
});

test("MV11 la escala de letra, de espacios y de radios es la del encargo; nada por debajo de 12.5", () => {
  const codigo = lee("../interfaz/tema.tsx");
  assert.match(codigo, /export const letra = \{ cifra: 48, titulo: 32, protagonista: 24, h: 18, cuerpo: 16, apoyo: 14\.5, minima: 12\.5 \} as const;/);
  assert.match(codigo, /export const renglon = \{ cifra: 52, titulo: 38, protagonista: 30, h: 24, cuerpo: 24, fuerte: 22, apoyo: 21, minima: 17 \} as const;/);
  assert.match(codigo, /export const espacio = \{ xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 \} as const;/);
  assert.match(codigo, /export const radio = \{ campo: 16, boton: 16, mediano: 20, grande: 24, /);
  assert.match(codigo, /export const ANCHO_MAXIMO = 560;/);
  assert.match(codigo, /export const MARGEN = 16;/);
  assert.match(codigo, /export const SEPARACION = 12;/);
  // Títulos y cifras en Bricolage Grotesque; el resto en Figtree.
  assert.match(codigo, /titulo: \{ color: color\.tinta, fontSize: letra\.titulo, lineHeight: renglon\.titulo, fontFamily: F\.titulo,/);
  assert.match(codigo, /h: \{ color: color\.tinta, fontSize: letra\.h, lineHeight: renglon\.h, fontFamily: F\.tituloSemi \}/);
  assert.match(codigo, /txt: \{ color: color\.tintaSuave, fontSize: letra\.apoyo, lineHeight: renglon\.apoyo, fontFamily: F\.regular \}/);
  // El botón mide 52 de alto como mínimo (nunca alto fijo) y el campo también.
  assert.match(codigo, /boton: \{ minHeight: 52, borderRadius: radio\.boton,/);
  for (const pieza of ["boton", "campo", "chip", "panel", "heroe", "renglon"]) {
    const linea = new RegExp(`^    ${pieza}: \\{.*$`, "m").exec(codigo)[0];
    assert.ok(!/[^a-zA-Z]height: \d/.test(linea), `${pieza} no fija su alto: crece con la letra grande`);
  }
});

test("MV12 los nombres de las paletas, en el orden del selector, con Mercado como recomendada", () => {
  assert.deepEqual([...CLAVES_DE_PALETA], ["mercado", "cempasuchil", "laguna", "nopal", "jacaranda", "contraste"]);
  assert.deepEqual(CLAVES_DE_PALETA.map((c) => PALETAS[c].nombre), ["Mercado", "Cempasúchil", "Laguna", "Nopal", "Jacaranda", "Alto contraste"]);
  assert.deepEqual(Object.keys(PALETAS), [...CLAVES_DE_PALETA]);
  for (const clave of CLAVES_DE_PALETA) {
    const d = PALETAS[clave];
    assert.ok(d.descripcion.length >= 12 && d.descripcion.length <= 48, `${clave}: una descripción corta`);
    assert.ok(!/[A-ZÁÉÍÓÚÑ]{4,}/.test(d.nombre + d.descripcion), "sin mayúsculas sostenidas");
  }
  // El Muestrario existe, ofrece las seis y es solo de la versión de prueba.
  const muestrario = lee("../pantallas/Muestrario.tsx");
  assert.match(muestrario, /CLAVES_DE_PALETA\.map\(/);
  assert.match(muestrario, /prueba=\{`muestra-paleta-\$\{c\}`\}/);
  assert.match(muestrario, /CLASES\.map\(/);
  const ajustes = lee("../pantallas/Ajustes.tsx");
  assert.match(ajustes, /const esDePrueba = \["desarrollo", "vista previa"\]\.includes\(variante\(\)\);/);
  assert.match(ajustes, /\{esDePrueba && <Boton tono="linea" t="Muestrario" prueba="abrir-muestrario"/);
});

// ------------------------------------------------------------------------------------------------------------------
// Fase 2 · Las piezas (referencias/visual/FASE_2.md)
// ------------------------------------------------------------------------------------------------------------------
import { readdirSync } from "node:fs";

const sinComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const PIEZAS = sinComentarios(lee("../interfaz/piezas.tsx"));
const BLOQUES = sinComentarios(lee("../interfaz/bloques.tsx"));
const MARCO = sinComentarios(lee("../interfaz/marco.tsx"));
const VIVO = sinComentarios(lee("../interfaz/vivo.tsx"));
const DE_PANTALLA = ["../App.tsx", ...readdirSync(new URL("../pantallas/", import.meta.url)).filter((f) => f.endsWith(".tsx")).map((f) => "../pantallas/" + f)];

/** El código de una función exportada, de su `export function` a la llave que la cierra. */
function funcion(codigo, nombre) {
  const desde = codigo.indexOf(`export function ${nombre}`);
  assert.ok(desde >= 0, `no existe la pieza ${nombre}`);
  const hasta = codigo.indexOf("\n}\n", desde);
  return codigo.slice(desde, hasta + 2);
}
/** Lo que una pieza recibe: el texto entre `export function X(` y el `) {` que abre su cuerpo. */
function firma(codigo, nombre) {
  const f = funcion(codigo, nombre);
  const fin = f.indexOf("}) {");
  assert.ok(fin > 0, `${nombre}: no se encontró su firma`);
  return f.slice(0, fin);
}
/** Cada uso de una pieza en un archivo: de `<Nombre` al `>` que cierra la etiqueta, sin contar lo que va entre llaves. */
function usos(codigo, nombre) {
  const salida = [];
  let i = -1;
  while ((i = codigo.indexOf(`<${nombre}`, i + 1)) >= 0) {
    if (/[A-Za-z]/.test(codigo[i + nombre.length + 1] ?? "")) continue;
    let hondo = 0;
    let j = i;
    for (; j < codigo.length; j++) {
      const c = codigo[j];
      if (c === "{") hondo++;
      else if (c === "}") hondo--;
      else if (c === ">" && hondo === 0) break;
    }
    salida.push(codigo.slice(i, j + 1));
  }
  return salida;
}

test("MV20 un botón de guardar nunca usa el color secundario ni el de una clase: solo conoce sus cuatro tonos", () => {
  assert.match(PIEZAS, /export type Tono = "principal" \| "secundario" \| "texto" \| "peligro";/);
  // De dónde salen sus colores: acento, acentoSuave y error. Nada más.
  const colores = PIEZAS.slice(PIEZAS.indexOf("const fondoDe ="), PIEZAS.indexOf("export function Boton("));
  assert.deepEqual([...new Set(colores.match(/\bc\.[A-Za-z]+/g))].sort(), ["c.acento", "c.acentoSuave", "c.error", "c.errorSuave", "c.sobre"]);
  const boton = funcion(PIEZAS, "Boton");
  assert.equal(/color\.secundario|color\.clase|color\.exito|color\.atencion/.test(boton), false, "el botón no toma colores de identidad, de clase ni de estado");
  assert.equal(/\bstyle\??:|\bclase\??:|\bintencion\??:/.test(firma(PIEZAS, "Boton")), false, "el botón no recibe estilo, clase ni intención");
  // Ninguna pantalla le pasa un estilo ni un color, y todas usan un tono que existe.
  let vistos = 0;
  for (const ruta of DE_PANTALLA) {
    for (const uso of usos(sinComentarios(lee(ruta)), "Boton")) {
      vistos++;
      assert.equal(/\s(style|color|fondo|estilo)=/.test(uso.replace(/\{[\s\S]*\}/g, "{}")), false, `${ruta}: un botón recibe estilo o color: ${uso.slice(0, 80)}`);
      for (const [, tono] of uso.matchAll(/tono="([a-z]+)"/g)) assert.ok(["principal", "secundario", "texto", "peligro", "linea"].includes(tono), `${ruta}: tono desconocido «${tono}»`);
    }
  }
  assert.ok(vistos > 150, `se revisaron ${vistos} botones`);
  // «claro» era el nombre de la 0.17.0 para el secundario: ninguna pantalla lo usa ya. («linea» se retira en la fase 9.)
  for (const ruta of DE_PANTALLA) assert.equal(/tono="claro"|\? "linea" : "claro"/.test(lee(ruta)), false, `${ruta} todavía pide el tono «claro»`);
});

test("MV21 ninguna pieza recibe un color a mano: reciben una clase o una intención", () => {
  const publicas = { piezas: [PIEZAS, ["Boton", "Chip", "BarraDeAvance", "Campo", "Nota", "Seccion", "Recorrido", "Interruptor", "Segmentado", "Cifra", "EstadoVacio"]], bloques: [BLOQUES, ["Bloque", "FichaDeClase", "CirculoDeCompletar", "FilaDePendiente", "AnilloSegmentado", "TarjetaDeAjuste", "EncabezadoDePantalla"]], marco: [MARCO, ["BarraInferior", "FranjaDeDeshacer", "HojaInferior"]] };
  for (const [archivo, [codigo, nombres]] of Object.entries(publicas)) {
    const exportadas = [...codigo.matchAll(/^export function ([A-Z][A-Za-z]+)/gm)].map((m) => m[1]).filter((n) => n !== "CapaDeHojas");
    assert.deepEqual(exportadas.sort(), [...nombres].sort(), `${archivo}.tsx: la lista de piezas`);
    for (const n of nombres) {
      const f = ["Campo", "Recorrido"].includes(n) ? funcion(codigo, n).split("\n")[0] : firma(codigo, n);
      assert.equal(/\b(color|colores|fondo|tinta|borde|relleno[A-Z]\w*|estiloDe\w+)\??: /.test(f.replace(/relleno\??: number|relleno = \d+/g, "")), false, `${n} recibe un color a mano`);
    }
    // Y dentro no hay ningún color escrito: todo sale del tema.
    assert.deepEqual(codigo.match(/#[0-9A-Fa-f]{3,8}\b|rgba?\(/g) ?? [], [], `${archivo}.tsx trae un color escrito`);
  }
  // Las que pintan algo con significado lo reciben como clase o como intención.
  assert.match(firma(BLOQUES, "Bloque"), /intencion\?: Intencion;[\s\S]*clase\?: Clase;/);
  assert.match(firma(PIEZAS, "BarraDeAvance"), /intencion\?: "accion" \| "identidad" \| "exito"; clase\?: Clase;/);
  assert.match(firma(BLOQUES, "FichaDeClase"), /clase: Clase;/);
  assert.match(firma(BLOQUES, "CirculoDeCompletar"), /clase\?: Clase;/);
  // Las intenciones: lo que se toca, la identidad, los tres estados y lo neutro.
  const intenciones = lee("../interfaz/intenciones.ts");
  assert.match(intenciones, /export type Intencion = "accion" \| "identidad" \| "exito" \| "atencion" \| "error" \| "neutro";/);
  assert.match(intenciones, /if \(i === "accion"\) return \{ fuerte: c\.acento, sobre: c\.sobre, suave: c\.acentoSuave \};/);
  assert.match(intenciones, /if \(i === "identidad"\) return \{ fuerte: c\.secundario, sobre: c\.sobre, suave: c\.secundarioSuave \};/);
});

/** Los archivos donde vive el personaje: los únicos que pueden pedir el marco de pixel. Las fases 4 y 6 agregan los suyos. */
const CON_MARCO_DE_PIXEL = ["../pantallas/MuestrarioDePiezas.tsx"];

test("MV22 el marco de pixel solo se usa donde vive el personaje", () => {
  for (const ruta of DE_PANTALLA) {
    const pide = /variante="pixel"/.test(sinComentarios(lee(ruta)));
    assert.equal(pide, CON_MARCO_DE_PIXEL.includes(ruta), pide ? `${ruta} usa el marco de pixel y no está en la lista` : `${ruta} está en la lista y ya no usa el marco de pixel`);
  }
  // El marco: 2 dp, del color de la tinta, cuatro lados que no llegan a la esquina y cuatro cuadritos corridos hacia adentro.
  assert.match(BLOQUES, /const PIXEL = 2;/);
  const marco = BLOQUES.slice(BLOQUES.indexOf("function MarcoDePixel()"), BLOQUES.indexOf("export function Bloque("));
  assert.match(marco, /const c = color\.tinta;/);
  assert.equal((marco.match(/<View style=\{\[lado,/g) ?? []).length, 8, "cuatro lados y cuatro esquinas");
  assert.equal(/borderRadius/.test(marco), false, "el marco de pixel no lleva esquinas redondas");
  assert.match(funcion(BLOQUES, "Bloque"), /borderRadius: pixel \? 0 :/);
});

test("MV23 presionado: lo que se toca baja 2 dp y se cubre con un velo de 8 %; no es una animación", () => {
  assert.match(VIVO, /export const HUNDIDO = 2;/);
  assert.match(lee("../interfaz/paletas.ts"), /export const PARTE_DE_PRESION = 0\.08;/);
  const toque = funcion(VIVO, "Toque");
  assert.match(toque, /pressed && mueve && !resto\.disabled \? \{ transform: \[\{ translateY: HUNDIDO \}\] \} : null/, "con «reducir movimiento» no se desplaza");
  assert.match(toque, /pressed && !resto\.disabled && <View pointerEvents="none" testID="velo-de-presion" style=\{\[capa, \{ backgroundColor: color\.tinta, opacity: PARTE_DE_PRESION \}\]\} \/>/);
  assert.match(toque, /foco && !resto\.disabled && <View pointerEvents="none" style=\{\[capa, \{ borderWidth: 2, borderColor: color\.tinta \}\]\} \/>/, "enfocado: contorno de 2 dp");
  assert.equal(/Animated|duration|scale/.test(toque), false, "el toque es un estado inmediato: ni anima ni cambia de tamaño");
  // Todas las piezas que se tocan usan Toque: ninguna arma su propio «presionado» con opacidad.
  for (const [nombre, codigo] of [["piezas", PIEZAS], ["bloques", BLOQUES]]) assert.equal(/<Pressable|pressed/.test(codigo), false, `${nombre}.tsx no usa Pressable directo`);
  // En el marco, solo el velo de la hoja es un Pressable suelto: cerrar tocando afuera no necesita hundirse.
  assert.equal((MARCO.match(/<Pressable/g) ?? []).length, 1);
  assert.match(MARCO, /<Pressable accessibilityRole="button" accessibilityLabel="Cerrar" testID=\{`\$\{prueba\}-velo`\}/);
});

test("MV24 deshabilitado: el botón cambia de color (no de transparencia) y dice qué falta", () => {
  const boton = funcion(PIEZAS, "Boton");
  assert.match(boton, /const quieto = apagado \|\| cargando;/);
  assert.match(boton, /const fondo = quieto \? color\.panelAlto : fondoDe\(color, real\);/);
  assert.match(boton, /const tinta = quieto \? color\.tintaSuave :/);
  assert.equal(/opacity/.test(boton), false, "apagado no es «más transparente»");
  assert.match(boton, /accessibilityHint=\{apagado \? motivo : undefined\}/);
  assert.match(boton, /accessibilityState=\{\{ disabled: quieto, busy: cargando \}\}/);
  assert.match(boton, /testID=\{prueba \? prueba \+ "-motivo" : undefined\}[\s\S]*\{motivo\}/, "el motivo se ve debajo");
  assert.match(boton, /\{cargando \? t \+ "…" : t\}/);
  // La pareja de apagado se lee en las doce combinaciones (por lo menos 4.5 a 1).
  for (const { p, nombre } of COMBINACIONES) assert.ok(contraste(p.tintaSuave, p.panelAlto) >= 4.5, `${nombre}: botón apagado ${contraste(p.tintaSuave, p.panelAlto).toFixed(2)}`);
  // El interruptor y el campo apagados siguen la misma regla.
  assert.match(funcion(PIEZAS, "Interruptor"), /apagado && \{ backgroundColor: color\.panelAlto \}/);
  assert.match(funcion(PIEZAS, "Interruptor"), /\{apagado && motivo \? motivo : detalle\}/);
  assert.match(funcion(PIEZAS, "Campo"), /apagado && \{ backgroundColor: color\.panelAlto, color: color\.tintaSuave \}/);
  assert.equal(/opacity/.test(funcion(PIEZAS, "Interruptor") + funcion(PIEZAS, "Campo")), false);
});

test("MV25 la geometría del anillo: 0, 1, 7, 12, 13 y 40 cosas", () => {
  assert.equal(MAXIMO_DE_SEGMENTOS, 12);
  assert.equal(HUECO_ENTRE_SEGMENTOS, 6);
  const cosas = (n, clases = CLAVES_DE_CLASE) => Array.from({ length: n }, (_, i) => ({ clase: clases[i % clases.length], hecho: i % 3 === 0 }));
  const cubre = (arcos) => arcos.reduce((s, x) => s + (x.hasta - x.desde), 0);
  // Sin cosas: un aro completo, vacío y sin clase.
  assert.deepEqual(arcosDe([]), [{ desde: 0, hasta: 360, clase: null, lleno: false, suelto: false }]);
  // Una cosa: todo el aro, sin hueco.
  assert.deepEqual(arcosDe([{ clase: "salud", hecho: true }]), [{ desde: 0, hasta: 360, clase: "salud", lleno: true, suelto: false }]);
  // De 2 a 12: un arco por cosa, iguales, en orden, con hueco.
  for (const n of [2, 7, 12]) {
    const entrada = cosas(n);
    const arcos = arcosDe(entrada);
    assert.equal(arcos.length, n);
    for (let i = 0; i < n; i++) {
      assert.equal(arcos[i].clase, entrada[i].clase);
      assert.equal(arcos[i].lleno, entrada[i].hecho);
      assert.ok(arcos[i].suelto);
      assert.ok(Math.abs(arcos[i].hasta - arcos[i].desde - (360 / n - HUECO_ENTRE_SEGMENTOS)) < 1e-9, "todos miden lo mismo");
      if (i > 0) assert.ok(Math.abs(arcos[i].desde - arcos[i - 1].hasta - HUECO_ENTRE_SEGMENTOS) < 1e-9, "el hueco entre uno y otro");
    }
    assert.ok(arcos[0].desde >= 0 && arcos[n - 1].hasta <= 360);
    assert.ok(Math.abs(cubre(arcos) - (360 - n * HUECO_ENTRE_SEGMENTOS)) < 1e-9, "cubren el aro menos los huecos");
    assert.ok(arcos[0].hasta - arcos[0].desde >= 24, `con ${n}, cada segmento se distingue`);
  }
  // Más de 12: proporcional por clase, en el orden de CLASES; dentro de cada clase, primero lo cumplido.
  for (const n of [13, 40]) {
    const entrada = cosas(n);
    const arcos = arcosDe(entrada);
    const orden = [...new Set(arcos.map((x) => x.clase))];
    assert.deepEqual(orden, CLAVES_DE_CLASE.filter((c) => entrada.some((x) => x.clase === c)), "las clases van en el orden de CLASES");
    for (let i = 1; i < arcos.length; i++) {
      assert.ok(arcos[i].desde >= arcos[i - 1].hasta - 1e-9, "no se enciman");
      if (arcos[i].clase === arcos[i - 1].clase) {
        assert.ok(arcos[i - 1].lleno && !arcos[i].lleno, "primero lo cumplido y luego lo que falta");
        assert.ok(Math.abs(arcos[i].desde - arcos[i - 1].hasta) < 1e-9, "pegados");
      } else assert.ok(Math.abs(arcos[i].desde - arcos[i - 1].hasta - HUECO_ENTRE_SEGMENTOS) < 1e-9);
    }
    const grupos = orden.length;
    assert.ok(Math.abs(cubre(arcos) - (360 - grupos * HUECO_ENTRE_SEGMENTOS)) < 1e-9);
    assert.ok(arcos.at(-1).hasta <= 360 + 1e-9);
    // La parte de cada clase es proporcional a cuántas cosas tiene, y lo cumplido dentro de ella también.
    for (const c of orden) {
      const suyos = entrada.filter((x) => x.clase === c);
      const ancho = cubre(arcos.filter((x) => x.clase === c));
      assert.ok(Math.abs(ancho - ((360 - grupos * HUECO_ENTRE_SEGMENTOS) * suyos.length) / n) < 1e-9);
      const lleno = cubre(arcos.filter((x) => x.clase === c && x.lleno));
      assert.ok(Math.abs(lleno - (ancho * suyos.filter((x) => x.hecho).length) / suyos.length) < 1e-9);
    }
    assert.ok(arcos.every((x) => !x.suelto));
  }
  // Más de 12 de una sola clase: un aro sin huecos, cumplido hasta donde va.
  const iguales = arcosDe(Array.from({ length: 20 }, (_, i) => ({ clase: "trabajo", hecho: i < 5 })));
  assert.deepEqual(iguales, [
    { desde: 0, hasta: 90, clase: "trabajo", lleno: true, suelto: false },
    { desde: 90, hasta: 360, clase: "trabajo", lleno: false, suelto: false },
  ]);
  assert.equal(arcosDe(Array.from({ length: 20 }, () => ({ clase: "trabajo", hecho: true }))).length, 1);
  // El trazo: un aro completo va en dos mitades; un arco de más de media vuelta pide el arco largo.
  assert.equal(trazoDeArco(46, 46, 40, 0, 360), "M 46.00 6.00 A 40 40 0 1 1 46.00 86.00 A 40 40 0 1 1 46.00 6.00");
  assert.equal(trazoDeArco(46, 46, 40, 0, 90), "M 46.00 6.00 A 40 40 0 0 1 86.00 46.00");
  assert.equal(trazoDeArco(46, 46, 40, 90, 300).split(" ")[7], "1");
  // El anillo pinta lo cumplido del color de su clase y lo que falta del color del riel; la cifra va adentro, en texto.
  const anillo = funcion(BLOQUES, "AnilloSegmentado");
  assert.match(anillo, /stroke=\{a\.lleno && a\.clase \? color\.clase\[a\.clase\]\.color : color\.riel\}/);
  assert.match(anillo, /tamano = 92, grosor = 12/);
  assert.match(anillo, /accessibilityRole="progressbar" accessibilityLabel=\{nombre\}/);
});

test("MV26 medidas mínimas de las piezas", () => {
  const tema = lee("../interfaz/tema.tsx");
  assert.match(funcion(PIEZAS, "Boton"), /minHeight: compacto \? 48 : 52/);
  assert.match(tema, /campo: \{[^}]*minHeight: 52/);
  assert.match(funcion(BLOQUES, "FilaDePendiente"), /minHeight: clase \? 64 : 56/);
  assert.match(funcion(BLOQUES, "CirculoDeCompletar"), /width: 48, minHeight: 56/);
  assert.match(funcion(BLOQUES, "CirculoDeCompletar"), /width: 28, height: 28, borderRadius: 14/);
  assert.match(funcion(MARCO, "FranjaDeDeshacer"), /minHeight: 56/);
  assert.match(MARCO, /export const ALTO_DE_LA_BARRA = 72;/);
  assert.match(MARCO, /export const BOTON_DE_CREAR = 60;/);
  assert.match(MARCO, /export const MS_PARA_DICTAR = 350;/);
  const barra = funcion(MARCO, "BarraInferior");
  assert.match(barra, /onPress=\{alCrear\} onLongPress=\{alDictar\} delayLongPress=\{MS_PARA_DICTAR\}/);
  assert.match(barra, /width: 56, height: 32, borderRadius: 16,[^}]*backgroundColor: elegido \? color\.acentoSuave : "transparent"/, "la pastilla del lugar activo");
  assert.match(barra, /<Icono size=\{24\}/);
  assert.match(barra, /minHeight: ALTO_DE_LA_BARRA/);
  assert.equal(/marginTop: -|position: "absolute"/.test(barra), false, "el botón central no sobresale ni flota: va dentro de la barra");
  assert.match(funcion(PIEZAS, "Interruptor"), /minHeight: 64/);
  assert.match(funcion(PIEZAS, "Segmentado"), /minHeight: 48/);
  assert.match(funcion(BLOQUES, "TarjetaDeAjuste"), /altoMinimo=\{72\}/);
  assert.match(funcion(BLOQUES, "FichaDeClase"), /minHeight: 48, justifyContent: "center"/, "como filtro, la ficha se toca en 48");
  assert.match(funcion(BLOQUES, "EncabezadoDePantalla"), /minHeight: 48/);
  // Ninguna pieza que se toca fija un alto menor de 48.
  for (const [nombre, codigo] of [["piezas", PIEZAS], ["bloques", BLOQUES], ["marco", MARCO]]) {
    for (const uso of usos(codigo, "Toque")) {
      const altos = [...uso.matchAll(/\b(?:minHeight|height): (\d+)/g)].map((m) => Number(m[1]));
      assert.ok(altos.every((n) => n >= 48), `${nombre}.tsx: algo que se toca mide ${Math.min(...altos)}: ${uso.slice(0, 90)}`);
    }
  }
});

test("MV27 accesibilidad de las piezas: su papel, su nombre y su estado", () => {
  assert.match(funcion(PIEZAS, "Boton"), /accessibilityRole="button"\s+accessibilityLabel=\{nombre \?\? t\}/);
  assert.match(funcion(BLOQUES, "CirculoDeCompletar"), /accessibilityRole="checkbox"\s+accessibilityState=\{\{ checked: hecha \}\}\s+aria-checked=\{hecha\}\s+accessibilityLabel=\{\(hecha \? "Marcar como pendiente: " : "Completar: "\) \+ titulo\}/);
  assert.match(funcion(BLOQUES, "FilaDePendiente"), /accessibilityRole="button" accessibilityLabel=\{`Abrir \$\{titulo\}/);
  assert.match(funcion(PIEZAS, "Interruptor"), /accessibilityRole="switch"\s+accessibilityState=\{\{ checked: valor, disabled: apagado \}\}/);
  assert.match(funcion(PIEZAS, "Segmentado"), /accessibilityRole="radiogroup" accessibilityLabel=\{nombre\}/);
  assert.match(funcion(PIEZAS, "Segmentado"), /accessibilityRole="radio"\s+accessibilityState=\{\{ checked: elegida \}\}/);
  assert.match(funcion(PIEZAS, "BarraDeAvance"), /accessibilityRole="progressbar" accessibilityLabel=\{nombre\} accessibilityValue=\{p === null \? \{ text: "Sin datos" \}/);
  assert.match(funcion(PIEZAS, "Nota"), /accessibilityRole=\{tono === "info" \? "text" : "alert"\}/);
  assert.match(funcion(PIEZAS, "Campo"), /accessibilityLabel=\{nombre\}\s+accessibilityHint=\{error \?\? ayuda\}/);
  assert.match(funcion(PIEZAS, "Campo"), /<View accessibilityRole="alert"/, "el error de un campo se anuncia");
  assert.match(funcion(MARCO, "BarraInferior"), /accessibilityRole="tab" accessibilityLabel=\{l\.nombre\} accessibilityState=\{\{ selected: elegido \}\}/);
  assert.match(funcion(MARCO, "BarraInferior"), /accessibilityRole="tablist"/);
  assert.match(funcion(MARCO, "BarraInferior"), /accessibilityLabel="Crear" accessibilityHint="Mantén presionado para dictar"/);
  assert.match(funcion(MARCO, "FranjaDeDeshacer"), /accessibilityLiveRegion="polite" accessibilityRole="alert"/);
  assert.match(funcion(MARCO, "FranjaDeDeshacer"), /accessibilityLabel="Cerrar el mensaje"/);
  assert.match(funcion(MARCO, "HojaInferior"), /accessibilityViewIsModal role="dialog" aria-modal aria-label=\{titulo\}/);
  assert.match(funcion(BLOQUES, "FichaDeClase"), /accessibilityLabel=\{`Clase: \$\{nombre\}`\}/);
  assert.match(funcion(BLOQUES, "TarjetaDeAjuste"), /nombre=\{`\$\{titulo\}\. \$\{estado\}`\}/);
  assert.match(funcion(BLOQUES, "EncabezadoDePantalla"), /accessibilityRole="header" testID="titulo-de-pantalla"/);
  assert.match(funcion(PIEZAS, "Cifra"), /accessibilityLabel=\{unidad \? `\$\{valor\} \$\{unidad\}` : valor\}/);
  // Un estado nunca se dice solo con color: la nota lleva icono, y la ficha de clase, icono y nombre.
  assert.match(PIEZAS, /const ICONO_DE_NOTA: Record<"info" \| "alerta" \| "error", LucideIcon> = \{ info: Info, alerta: TriangleAlert, error: CircleAlert \};/);
  assert.match(funcion(BLOQUES, "FichaDeClase"), /<Dibujo size=\{14\}[^\n]*\n\s*<Text[^\n]*>\{nombre\}<\/Text>/);
});

test("MV28 la franja de Deshacer no flota y la hoja se cierra de tres maneras", () => {
  const franja = funcion(MARCO, "FranjaDeDeshacer");
  assert.equal(/position: "absolute"/.test(franja), false, "la franja va en la columna: no tapa nada");
  assert.match(franja, /backgroundColor: color\.inverso/);
  assert.match(franja, /color: color\.sobreInverso/);
  assert.match(franja, /backgroundColor: color\.accionEnInverso/);
  for (const id of ["mensaje", "mensaje-texto", "mensaje-accion", "mensaje-cerrar"]) assert.ok(franja.includes(`testID="${id}"`), `la franja conserva el identificador ${id}`);
  // La pareja invertida se lee en las doce combinaciones.
  for (const { p, nombre } of COMBINACIONES) {
    assert.ok(contraste(p.sobreInverso, p.inverso) >= 4.5, `${nombre}: texto de la franja`);
    assert.ok(contraste(p.inverso, p.accionEnInverso) >= 4.5, `${nombre}: «Deshacer» en la franja ${contraste(p.inverso, p.accionEnInverso).toFixed(2)}`);
  }
  const hoja = funcion(MARCO, "HojaInferior");
  assert.match(hoja, /testID=\{`\$\{prueba\}-velo`\} onPress=\{alCerrar\}/, "se cierra tocando afuera");
  assert.match(hoja, /testID=\{`\$\{prueba\}-cerrar`\} onPress=\{alCerrar\}/, "se cierra con la ✕");
  assert.match(hoja, /BackHandler\.addEventListener\("hardwareBackPress", \(\) => \{\s+alCerrar\(\);\s+return true;/, "se cierra con «atrás»");
  assert.match(hoja, /opacity: PARTE_DE_VELO/);
  assert.match(lee("../interfaz/paletas.ts"), /export const PARTE_DE_VELO = 0\.4;/);
  assert.match(hoja, /maxHeight: "88%"/);
  assert.equal(/<Modal/.test(MARCO), false, "la hoja va en la misma ventana que la app: el teclado se comporta igual");
  // La capa donde se dibujan las hojas envuelve el marco de la app.
  assert.match(lee("../App.tsx"), /<CapaDeHojas>[\s\S]*<\/CapaDeHojas>/);
});

test("MV29 compatibilidad: las piezas de la 0.17.0 son las nuevas con otro nombre y conservan sus identificadores", () => {
  assert.match(PIEZAS, /export \{ EncabezadoDePantalla, EncabezadoDePantalla as Encabezado, FilaDePendiente, FilaDePendiente as Fila \} from "\.\/bloques";/);
  assert.match(PIEZAS, /export \{ BarraDeAvance as Barra \};/);
  assert.match(PIEZAS, /export \{ Segmentado as Opciones \};/);
  const fila = funcion(BLOQUES, "FilaDePendiente");
  for (const trozo of ['testID={prueba}', 'prueba + "-marcar"', 'prueba + "-abrir"', 'prueba + "-tipo"']) assert.ok(fila.includes(trozo), `la fila conserva ${trozo}`);
  assert.match(funcion(BLOQUES, "EncabezadoDePantalla"), /accessibilityLabel="Regresar" testID="regresar"/);
  assert.match(funcion(PIEZAS, "Segmentado"), /testID=\{`\$\{prueba\}-\$\{o\.v\}`\}/);
  // Los tonos de la 0.17.0 siguen entendiéndose hasta la fase 9.
  assert.match(funcion(PIEZAS, "Boton"), /const real: Tono = tono === "claro" \? "secundario" : tono === "linea" \? "texto" : tono;/);
  // El Muestrario enseña cada pieza nueva.
  const muestra = lee("../pantallas/MuestrarioDePiezas.tsx");
  for (const pieza of ["Boton", "Chip", "FichaDeClase", "CirculoDeCompletar", "FilaDePendiente", "AnilloSegmentado", "BarraDeAvance", "Segmentado", "Interruptor", "Campo", "Nota", "Bloque", "TarjetaDeAjuste", "EstadoVacio", "Cifra", "FranjaDeDeshacer", "BarraInferior", "HojaInferior"]) {
    assert.ok(usos(muestra, pieza).length >= 1, `el Muestrario no enseña ${pieza}`);
  }
  assert.match(lee("../pantallas/Muestrario.tsx"), /<MuestrarioDePiezas \/>/);
});
