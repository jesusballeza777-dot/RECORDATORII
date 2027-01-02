// Respaldo cifrado: el cofre (contraseña → archivo) y la ida y vuelta de todos los datos. Solo datos ficticios.
import { configuracion } from "../app.config.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { readFileSync } from "node:fs";
import { abrir, cerrar, leerSobre, aBase64, deBase64, aUtf8, deUtf8, claveSuficiente, COSTO, FORMATO, ErrorDeCofre } from "../nucleo/cofre.ts";
import { exportar, restaurar, leerContenido, cuentaDe, estaVacia, TABLAS } from "../datos/respaldo.ts";
import { VERSION_DEL_ESQUEMA } from "../datos/migraciones.ts";
import { guardarAjuste, leerAjustes } from "../datos/consultas.ts";
import { VERSION_DE_AXIOM } from "../nucleo/textos.ts";
import { ZONA, DIA, a, base, telefono, conciliar, ejecutar, leer, historial, cuenta } from "./apoyo.mjs";

const CLAVE = "caballo verde 2027";
const CREADO = a("08:00");
const azar = (n) => new Uint8Array(randomBytes(n));
const falla = async (promesa, codigo) => {
  await assert.rejects(promesa, (e) => e instanceof ErrorDeCofre && e.codigo === codigo, `debió fallar con «${codigo}»`);
};
const TEXTO = "Llamar a mamá · café ☕ · 🦙 · «comillas» · línea\nnueva · " + "ñandú ".repeat(50);

/** Una base con de todo: pendientes de varios días, uno hecho, uno cancelado, una meta con avances y un aviso futuro. */
function conDatos() {
  const b = base();
  const antes = a("07:00");
  ejecutar(b, "m1", { tipo: "meta", nombre: "Leer Pedro Páramo", unidad: "páginas", fin: 240, corte: "2027-03-15" }, antes);
  ejecutar(b, "l1", { tipo: "medir", meta: "m1", modo: "total", cantidad: 100 }, antes);
  ejecutar(b, "l2", { tipo: "medir", meta: "m1", modo: "incremento", cantidad: 20 }, a("07:30"));
  ejecutar(b, "f1", { tipo: "alta", titulo: "Llamar a mamá", dia: DIA, aviso: null, meta: null, origen: "voz", zona: ZONA }, antes);
  ejecutar(b, "f2", { tipo: "alta", titulo: "Ir al dentista", dia: "2027-01-08", aviso: "2027-01-08T23:00:00Z", meta: null, origen: "voz", zona: ZONA }, antes);
  ejecutar(b, "f3", { tipo: "alta", titulo: "Leer 10 páginas", dia: DIA, aviso: null, meta: "m1", origen: "teclado", zona: ZONA }, antes);
  ejecutar(b, "f4", { tipo: "alta", titulo: "Pagar la luz", dia: "2027-01-02", aviso: null, meta: null, origen: "teclado", zona: ZONA }, antes);
  ejecutar(b, "c1", { tipo: "cerrar", id: "f3" }, a("07:40"));
  ejecutar(b, "x1", { tipo: "cancelar", id: "f4", motivo: "Ya no hace falta" }, a("07:45"));
  guardarAjuste(b, "revisarSiempre", true, antes);
  return b;
}
const foto = (b) => JSON.stringify(TABLAS.map((t) => b.getAllSync(`SELECT * FROM ${t} ORDER BY rowid`)));

test("M160 lo que se cierra con una contraseña se abre igual, letra por letra", async () => {
  const archivo = await cerrar(TEXTO, CLAVE, azar, CREADO);
  assert.deepEqual(await abrir(archivo, CLAVE), { texto: TEXTO, creado: CREADO });
  const sobre = JSON.parse(archivo);
  assert.deepEqual(Object.keys(sobre), ["formato", "version", "creado", "kdf", "cifrado", "datos"]);
  assert.deepEqual([sobre.formato, sobre.version, sobre.creado, sobre.kdf.nombre, sobre.kdf.N, sobre.kdf.r, sobre.kdf.p, sobre.cifrado.nombre], [FORMATO, 1, CREADO, "scrypt", COSTO.N, 8, 1, "AES-256-GCM"]);
  // Nada del contenido se lee en el archivo.
  assert.ok(!archivo.includes("mamá") && !archivo.includes(aBase64(aUtf8("Llamar a mamá")).slice(0, 12)));
  // La contraseña se toma sin espacios en las orillas (los agrega el teclado) y con los acentos en una sola forma.
  assert.equal((await abrir(archivo, "  " + CLAVE + " ")).texto, TEXTO);
  const conAcento = await cerrar("x", "contraseña", azar, CREADO);
  assert.equal((await abrir(conAcento, "contrasen\u0303a")).texto, "x");
  // Un texto grande (300 KB) también.
  const grande = JSON.stringify(Array.from({ length: 3000 }, (_, i) => ({ id: "f" + i, titulo: "Tarea número " + i + " con ñ y 🦙", dia: DIA })));
  assert.equal((await abrir(await cerrar(grande, CLAVE, azar, CREADO), CLAVE)).texto, grande);
});

test("M161 con otra contraseña, o con un solo cambio en el archivo, no abre", async () => {
  const archivo = await cerrar(TEXTO, CLAVE, azar, CREADO);
  await falla(abrir(archivo, "caballo verde 2028"), "clave");
  await falla(abrir(archivo, CLAVE.toUpperCase()), "clave");
  const sobre = JSON.parse(archivo);
  const con = (cambio) => JSON.stringify({ ...sobre, ...cambio });
  // Un byte del contenido, y el sello del final.
  const datos = deBase64(sobre.datos);
  for (const lugar of [0, Math.floor(datos.length / 2), datos.length - 1]) {
    const tocado = Uint8Array.from(datos);
    tocado[lugar] ^= 1;
    await falla(abrir(con({ datos: aBase64(tocado) }), CLAVE), "clave");
  }
  // La cabecera también está sellada: cambiar la fecha no pasa inadvertido.
  await falla(abrir(con({ creado: a("09:00") }), CLAVE), "clave");
  const nonce = deBase64(sobre.cifrado.nonce);
  nonce[0] ^= 1;
  await falla(abrir(con({ cifrado: { ...sobre.cifrado, nonce: aBase64(nonce) } }), CLAVE), "clave");
  await falla(abrir(con({ datos: aBase64(datos.slice(0, -1)) }), CLAVE), "clave");
});

test("M162 el respaldo no depende de Nemi: se abre con las herramientas estándar, y al revés", async () => {
  const archivo = await cerrar(TEXTO, CLAVE, azar, CREADO);
  const s = JSON.parse(archivo);
  const sello = [s.formato, s.version, s.creado, s.kdf.nombre, s.kdf.N, s.kdf.r, s.kdf.p, s.kdf.sal, s.cifrado.nombre, s.cifrado.nonce].join("|");
  // 1. Lo que cerró Nemi lo abre node:crypto (OpenSSL) con scrypt + AES-256-GCM.
  const llave = scryptSync(Buffer.from(CLAVE.normalize("NFC"), "utf8"), Buffer.from(s.kdf.sal, "base64"), 32, { N: s.kdf.N, r: s.kdf.r, p: s.kdf.p, maxmem: 128 * 1024 * 1024 });
  const datos = Buffer.from(s.datos, "base64");
  const d = createDecipheriv("aes-256-gcm", llave, Buffer.from(s.cifrado.nonce, "base64"));
  d.setAAD(Buffer.from(sello, "utf8"));
  d.setAuthTag(datos.subarray(datos.length - 16));
  assert.equal(Buffer.concat([d.update(datos.subarray(0, datos.length - 16)), d.final()]).toString("utf8"), TEXTO);
  // 2. Lo que cierra node:crypto con el mismo formato lo abre Nemi.
  const sal = randomBytes(16);
  const nonce = randomBytes(12);
  const otro = { formato: FORMATO, version: 1, creado: CREADO, kdf: { nombre: "scrypt", N: 16384, r: 8, p: 1, sal: sal.toString("base64") }, cifrado: { nombre: "AES-256-GCM", nonce: nonce.toString("base64") } };
  const c = createCipheriv("aes-256-gcm", scryptSync(Buffer.from(CLAVE, "utf8"), sal, 32, { N: 16384, r: 8, p: 1 }), nonce);
  c.setAAD(Buffer.from([otro.formato, otro.version, otro.creado, "scrypt", 16384, 8, 1, otro.kdf.sal, "AES-256-GCM", otro.cifrado.nonce].join("|"), "utf8"));
  const cifrado = Buffer.concat([c.update(Buffer.from(TEXTO, "utf8")), c.final(), c.getAuthTag()]);
  assert.equal((await abrir(JSON.stringify({ ...otro, datos: cifrado.toString("base64") }), CLAVE)).texto, TEXTO);
});

test("M163 cada respaldo usa sal y nonce nuevos; una contraseña corta no se acepta", async () => {
  const [uno, dos] = [JSON.parse(await cerrar("x", CLAVE, azar, CREADO)), JSON.parse(await cerrar("x", CLAVE, azar, CREADO))];
  assert.notEqual(uno.kdf.sal, dos.kdf.sal);
  assert.notEqual(uno.cifrado.nonce, dos.cifrado.nonce);
  assert.notEqual(uno.datos, dos.datos, "el mismo texto con la misma contraseña no produce el mismo archivo");
  assert.equal(deBase64(uno.kdf.sal).length, 16);
  assert.equal(deBase64(uno.cifrado.nonce).length, 12);
  for (const corta of ["", "1234567", "   abc   ", "ñandú12"]) {
    assert.equal(claveSuficiente(corta), false, corta);
    await falla(cerrar("x", corta, azar, CREADO), "clave_corta");
  }
  assert.equal(claveSuficiente("ñandúes1"), true);
  // Si el sistema no entrega bytes al azar del tamaño pedido, no se cifra con relleno.
  await assert.rejects(cerrar("x", CLAVE, () => new Uint8Array(4), CREADO), /azar/);
  let avisos = 0;
  await cerrar("x", CLAVE, azar, CREADO, () => avisos++);
  assert.ok(avisos >= 10 && avisos <= 25, `avisó del avance ${avisos} veces`);
});

test("M164 un archivo que no es un respaldo, o armado para hacer daño, se rechaza antes de pedir la contraseña", async () => {
  const bueno = JSON.parse(await cerrar("x", CLAVE, azar, CREADO));
  const con = (cambio) => JSON.stringify({ ...bueno, ...cambio });
  for (const malo of ["", "hola", "[]", "null", "{}", '{"formato":"otro"}', con({ formato: "axiom" }), con({ creado: "ayer" }), con({ datos: "###" }), con({ datos: "" }), con({ kdf: null }), con({ cifrado: { nombre: "AES-256-CBC", nonce: bueno.cifrado.nonce } })])
    assert.throws(() => leerSobre(malo), (e) => e.codigo === "formato", malo.slice(0, 40));
  // Costos fuera de rango: ni tan bajos que no protejan, ni tan altos que tumben el teléfono.
  for (const kdf of [{ N: 2 ** 30 }, { N: 512 }, { N: 30000 }, { N: 32768.5 }, { r: 0 }, { r: 64 }, { p: 99 }, { nombre: "pbkdf2" }, { sal: "AAAA" }])
    assert.throws(() => leerSobre(con({ kdf: { ...bueno.kdf, ...kdf } })), (e) => e.codigo === "formato", JSON.stringify(kdf));
  assert.throws(() => leerSobre(con({ version: 2 })), (e) => e.codigo === "version");
  await falla(abrir(con({ version: 2 }), CLAVE), "version");
  assert.equal(leerSobre(JSON.stringify(bueno)).creado, CREADO);
});

test("M165 el texto y el base64 propios dan lo mismo que los del sistema, con 2,000 cadenas al azar", () => {
  let semilla = 7;
  const n = (max) => ((semilla = (semilla * 1103515245 + 12345) % 2147483648), semilla % max);
  const LETRAS = ["a", "Z", "ñ", "é", "¿", "€", "中", "🦙", "👩‍👧", "\n", "\u0000", "\uFFFF", " ", '"', "\\"];
  for (let i = 0; i < 2000; i++) {
    const texto = Array.from({ length: n(40) }, () => LETRAS[n(LETRAS.length)]).join("");
    const bytes = aUtf8(texto);
    assert.deepEqual(Buffer.from(bytes), Buffer.from(texto, "utf8"), JSON.stringify(texto));
    assert.equal(deUtf8(bytes), texto);
    const crudo = new Uint8Array(randomBytes(n(70)));
    assert.equal(aBase64(crudo), Buffer.from(crudo).toString("base64"));
    assert.deepEqual(deBase64(aBase64(crudo)), crudo);
  }
  // Una media pareja suelta no existe como letra: se guarda como «�», igual que hace el sistema.
  assert.deepEqual(Buffer.from(aUtf8("a\uD83Db")), Buffer.from("a\uD83Db", "utf8"));
  for (const malo of ["abc", "ab=c", "a b=", "ñññ="]) assert.throws(() => deBase64(malo), (e) => e.codigo === "formato", malo);
});

test("M166 respaldar y restaurar en otro teléfono: todo vuelve igual, y queda anotado que se restauró", () => {
  const origen = conDatos();
  const contenido = exportar(origen, a("09:00"), ZONA, VERSION_DE_AXIOM);
  assert.deepEqual(cuentaDe(contenido), { pendientes: 2, hechos: 1, cancelados: 1, metas: 1, avances: 2, movimientos: historial(origen).length, habitos: 0, notas: 0, papeles: 0, recuerdos: 0 });
  const nuevo = base(a("10:00", "2027-01-05"));
  assert.equal(estaVacia(cuentaDe(exportar(nuevo, a("10:00"), ZONA, VERSION_DE_AXIOM))), true);
  // Pasa por texto, como en el archivo.
  restaurar(nuevo, leerContenido(JSON.stringify(contenido)), a("10:00", "2027-01-05"));
  assert.deepEqual(leer(nuevo), leer(origen), "las mismas fichas y metas, con el mismo avance");
  for (const t of ["meta", "ficha", "lectura"]) assert.deepEqual(nuevo.getAllSync(`SELECT * FROM ${t} ORDER BY rowid`), origen.getAllSync(`SELECT * FROM ${t} ORDER BY rowid`), t);
  assert.equal(leer(nuevo).metas[0].valor, 120);
  // El historial llega completo y sin tocar; solo se le agrega el renglón de la restauración.
  const h = historial(nuevo);
  assert.deepEqual(h.slice(0, -1), historial(origen));
  assert.equal(h.at(-1).tipo, "restauracion");
  assert.deepEqual(JSON.parse(h.at(-1).datos).hay, cuentaDe(contenido));
  assert.equal(leerAjustes(nuevo).revisarSiempre, true);
  assert.equal(nuevo.getAllSync("PRAGMA foreign_key_check").length, 0);
});

test("M167 restaurar es todo o nada: un respaldo que no cuadra no cambia ni un renglón", () => {
  const contenido = exportar(conDatos(), a("09:00"), ZONA, VERSION_DE_AXIOM);
  const copia = () => JSON.parse(JSON.stringify(contenido));
  const danos = {
    "meta que rompe una regla": (c) => (c.tablas.meta[0].fin = 0),
    "ficha de una meta que no existe": (c) => (c.tablas.ficha[2].meta = "fantasma"),
    "aviso de una ficha que no existe": (c) => (c.tablas.aviso[0].ficha = "fantasma"),
    "ficha repetida": (c) => c.tablas.ficha.push({ ...c.tablas.ficha[0] }),
    "columna de más": (c) => (c.tablas.ficha[0].extra = "x"),
    "columna de menos": (c) => delete c.tablas.ficha[0].titulo,
    "columna con otro nombre": (c) => {
      c.tablas.ficha[0]["titulo) VALUES('x'); DROP TABLE ficha; --"] = c.tablas.ficha[0].titulo;
      delete c.tablas.ficha[0].titulo;
    },
    "hecha y cancelada a la vez": (c) => Object.assign(c.tablas.ficha[0], { hecha: 1, cancelada: 1 }),
  };
  for (const [nombre, danar] of Object.entries(danos)) {
    const destino = base();
    ejecutar(destino, "propio", { tipo: "alta", titulo: "Lo que ya tenía", dia: DIA, aviso: null, meta: null, origen: "teclado", zona: ZONA }, a("08:00"));
    const antes = foto(destino);
    const c = copia();
    danar(c);
    assert.throws(() => restaurar(destino, c, a("10:00")), (e) => e.codigo === "esquema", nombre);
    assert.equal(foto(destino), antes, `${nombre}: la base cambió`);
  }
  // Lo que ni siquiera tiene forma de respaldo se rechaza al leerlo.
  const formas = ["", "[]", "{}", JSON.stringify({ ...contenido, esquema: VERSION_DEL_ESQUEMA + 1 }), JSON.stringify({ ...contenido, tablas: { ...contenido.tablas, otra: [] } }), JSON.stringify({ ...contenido, tablas: { ...contenido.tablas, ficha: [[1]] } }), JSON.stringify({ ...contenido, tablas: { ...contenido.tablas, ficha: [{ id: { x: 1 } }] } }), JSON.stringify({ ...contenido, tablas: { meta: [] } })];
  for (const f of formas) assert.throws(() => leerContenido(f), (e) => e.codigo === "esquema", f.slice(0, 50));
  assert.match((() => { try { leerContenido(formas[3]); } catch (e) { return e.message; } })(), /más nueva/);
});

test("M168 lo que es de este teléfono no viaja: el borrador, el calendario elegido, la fecha del último respaldo y el lugar del compañero flotante", () => {
  const origen = conDatos();
  guardarAjuste(origen, "borrador", "frase a medias del teléfono viejo", a("08:00"));
  guardarAjuste(origen, "calendario", "cal-del-viejo", a("08:00"));
  guardarAjuste(origen, "ultimoRespaldo", a("08:00"), a("08:00"));
  // (0.10.0) Dónde quedó el compañero flotante y cuántas veces se abrió la app también son de ese teléfono.
  guardarAjuste(origen, "lugarDeBurbuja", "izq:0.25", a("08:00"));
  guardarAjuste(origen, "turno", 41, a("08:00"));
  // El tema elegido (0.8.0) sí es una preferencia de la persona: viaja con el respaldo. Y esconder al compañero flotante (0.10.0), también.
  guardarAjuste(origen, "tema", "oscuro", a("08:00"));
  guardarAjuste(origen, "burbuja", false, a("08:00"));
  // (0.18.0) La paleta de colores elegida también es una preferencia de la persona: viaja con el respaldo.
  guardarAjuste(origen, "paleta", "nopal", a("08:00"));
  // (0.13.0) El respaldo automático es de ese teléfono: su carpeta no existe en otro. Tampoco viaja.
  guardarAjuste(origen, "respaldoAuto", true, a("08:00"));
  guardarAjuste(origen, "carpetaDeRespaldo", "content://viejo/tree/primary%3ADocuments", a("08:00"));
  guardarAjuste(origen, "intentoDeRespaldo", a("08:00"), a("08:00"));
  guardarAjuste(origen, "falloDeRespaldo", "carpeta", a("08:00"));
  // (0.14.0) Los pasos hechos y el aviso de prueba hablan de ESE teléfono: en otro hay que volver a comprobarlo.
  guardarAjuste(origen, "llegada", JSON.stringify({ hechos: ["permiso", "bateria"], prueba: { instante: a("08:02"), estado: "llego", error: null } }), a("08:00"));
  const contenido = exportar(origen, a("09:00"), ZONA, VERSION_DE_AXIOM);
  assert.deepEqual(contenido.tablas.ajuste.map((x) => x.clave).sort(), ["burbuja", "paleta", "revisar_siempre", "tema"]);
  const nuevo = base();
  guardarAjuste(nuevo, "calendario", "cal-del-nuevo", a("08:00"));
  guardarAjuste(nuevo, "borrador", "lo que escribía aquí", a("08:00"));
  guardarAjuste(nuevo, "lugarDeBurbuja", "der:0.5", a("08:00"));
  guardarAjuste(nuevo, "turno", 3, a("08:00"));
  restaurar(nuevo, contenido, a("10:00"));
  assert.deepEqual(leerAjustes(nuevo), { revisarSiempre: true, ocultarContenido: true, calendario: "cal-del-nuevo", borrador: "lo que escribía aquí", ultimoRespaldo: null, descartes: "{}", tema: "oscuro", paleta: "nopal", companero: "", nombreDelCompanero: "", sonidos: true, repaso: "22:00", burbuja: false, lugarDeBurbuja: "der:0.5", turno: 3,
    // Desde la 0.12.0: la ropa del compañero, los avisos cada tres horas y lo de Claude, todo de fábrica (nada de esto venía en el respaldo).
    // 0.15.0: los títulos en el widget, encendidos de fábrica.
    titulosEnWidget: true,
    lugar: "cuarto", // 0.16.0: dónde se quedó el compañero (su cuarto o el patio de juego)
    atuendo: "", companeroDesde: "", pulsos: true, claude: false, modeloDeClaude: "automatico", topeDeClaude: 300, permisoDeClaude: "",
    // Desde la 0.13.0: el respaldo automático, apagado de fábrica en el teléfono nuevo (lo del viejo no vino).
    respaldoAuto: false, carpetaDeRespaldo: "", intentoDeRespaldo: "", falloDeRespaldo: "",
    // Desde la 0.14.0: cuántos avisos da el compañero; de fábrica, uno o dos al día.
    ritmoDeAvisos: "pocos",
    // Los pasos de «Haz que tus avisos lleguen» y su prueba son de cada teléfono: en el nuevo se empieza de cero.
    llegada: "" });
  // Sin tema guardado (un respaldo de antes de la 0.8.0), la app sigue al teléfono.
  assert.equal(leerAjustes(base()).tema, "automatico");
  // De fábrica el compañero flota, abajo a la derecha, y un lugar mal escrito se ignora.
  const limpio = base();
  assert.deepEqual([leerAjustes(limpio).burbuja, leerAjustes(limpio).lugarDeBurbuja, leerAjustes(limpio).turno], [true, "", 0]);
  guardarAjuste(limpio, "lugarDeBurbuja", "centro:9", a("08:00"));
  assert.equal(leerAjustes(limpio).lugarDeBurbuja, "");
});

test("M169 después de restaurar, los avisos futuros se le encargan al teléfono nuevo y los pasados no", async () => {
  const origen = conDatos();
  ejecutar(origen, "f5", { tipo: "alta", titulo: "Tomar agua", dia: DIA, aviso: a("09:30"), meta: null, origen: "voz", zona: ZONA }, a("08:00"));
  const viejo = telefono();
  await conciliar(origen, viejo, a("08:00"));
  assert.deepEqual(viejo.lista().sort(), ["f2~1", "f5~1"]);
  const contenido = exportar(origen, a("09:00"), ZONA, VERSION_DE_AXIOM);
  const nuevo = base();
  const t = telefono();
  // Se restaura a las 10:00: el aviso de las 09:30 ya pasó.
  restaurar(nuevo, contenido, a("10:00"));
  assert.deepEqual(nuevo.getAllSync("SELECT ficha, estado FROM aviso WHERE vigente=1 ORDER BY ficha").map((x) => `${x.ficha}:${x.estado}`), ["f2:pendiente", "f5:pendiente"], "nada figura como programado antes de que este teléfono lo confirme");
  await conciliar(nuevo, t, a("10:00"));
  assert.deepEqual(t.lista(), ["f2~1"]);
  assert.equal(leer(nuevo).fichas.find((f) => f.id === "f2").canal, "programado");
  assert.equal(nuevo.getAllSync("SELECT estado FROM aviso WHERE ficha='f5'")[0].estado, "vencido");
  // Restaurar encima de un teléfono que ya tenía avisos propios: los que no están en el respaldo se retiran.
  const usado = base();
  ejecutar(usado, "z1", { tipo: "alta", titulo: "Del teléfono usado", dia: DIA, aviso: a("20:00"), meta: null, origen: "voz", zona: ZONA }, a("08:00"));
  const t2 = telefono();
  await conciliar(usado, t2, a("08:00"));
  assert.deepEqual(t2.lista(), ["z1~1"]);
  restaurar(usado, contenido, a("10:00"));
  await conciliar(usado, t2, a("10:00"));
  assert.deepEqual(t2.lista(), ["f2~1"]);
});

test("M170 de punta a punta: datos → archivo cifrado → otra base, y restaurar se puede deshacer con lo que había", async () => {
  const origen = conDatos();
  const archivo = await cerrar(JSON.stringify(exportar(origen, a("09:00"), ZONA, VERSION_DE_AXIOM)), CLAVE, azar, a("09:00"));
  assert.ok(!archivo.includes("Pedro") && !archivo.includes("dentista"));
  const destino = base();
  ejecutar(destino, "propio", { tipo: "alta", titulo: "Lo que ya tenía", dia: DIA, aviso: null, meta: null, origen: "teclado", zona: ZONA }, a("08:00"));
  const previo = exportar(destino, a("10:00"), ZONA, VERSION_DE_AXIOM);
  restaurar(destino, leerContenido((await abrir(archivo, CLAVE)).texto), a("10:00"));
  assert.deepEqual(leer(destino).fichas.map((f) => f.titulo).sort(), ["Ir al dentista", "Leer 10 páginas", "Llamar a mamá"]);
  // Deshacer: vuelve lo que había. Las dos restauraciones quedan en el historial.
  restaurar(destino, previo, a("10:01"));
  assert.deepEqual(leer(destino).fichas.map((f) => f.titulo), ["Lo que ya tenía"]);
  assert.equal(cuenta(destino, "historial", "tipo='restauracion'"), 1, "el historial que vuelve es el de antes, más el renglón de esta restauración");
  // Un respaldo que ya trae anotada una restauración de ese mismo segundo no choca con la nueva.
  restaurar(destino, exportar(destino, a("10:01"), ZONA, VERSION_DE_AXIOM), a("10:01"));
  assert.deepEqual(destino.getAllSync("SELECT orden FROM historial WHERE tipo='restauracion' ORDER BY id").map((x) => x.orden), [`restauracion:${a("10:01")}`, `restauracion:${a("10:01")}#2`]);
});

test("M171 la versión que se escribe en el respaldo es la de la app, y la estructura de datos es la 7", () => {
  const paquete = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  // Desde la 0.7.0 la configuración vive en app.config.ts (antes app.json); la versión se compara ahí.
  assert.equal(VERSION_DE_AXIOM, paquete.version);
  assert.equal(VERSION_DE_AXIOM, configuracion({}).version);
  // La 4 llegó en la 0.9.0, la 5 en la 0.10.0 (cuidados del compañero), la 6 en la 0.11.0 (el tipo del pendiente) y la 7 en la 0.12.0 (la biblioteca y el asistente).
  // datos/respaldo.ts ya sube los respaldos de la 2, la 3, la 4, la 5 y la 6 (M187, M229, M266, M283, M290 y K30).
  assert.equal(VERSION_DEL_ESQUEMA, 7, "Si la estructura cambia, datos/respaldo.ts debe aprender a restaurar respaldos de la estructura anterior antes de publicar (ver M187, M266, M283, M290 y K30).");
});
