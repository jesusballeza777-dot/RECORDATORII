// «Mercado vivo» (0.18.0): las pruebas del giro visual. Cada una lleva su identificador MV.
// Fase 1 (cimientos): MV01 a MV12. Las siguientes fases agregan las suyas aquí mismo.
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
