// Fase 0 del plan 1.0: variantes de configuración, firma propia, apertura de la base cifrada, respaldo de la 0.6.0 y diagnóstico.
// Aquí NO hay SQLCipher (es de teléfono): la llave y el cifrado se simulan con un «teléfono» de archivos temporales.
// Lo que estas pruebas afirman es la DECISIÓN de cada caso; que el archivo quede cifrado de verdad solo se ve en el teléfono.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { configuracion, leerVariante, leerVersionCode, VERSION } from "../app.config.ts";
import { abrirCifrada, desbloquear, nombreDeCopia, versionDelCifrado, ARCHIVO_DE_LA_BASE } from "../datos/apertura.ts";
import { versionDe, VERSION_DEL_ESQUEMA } from "../datos/migraciones.ts";
import { abrir } from "../nucleo/cofre.ts";
import { leerContenido, restaurar, cuentaDe, TABLAS } from "../datos/respaldo.ts";
import { leer } from "../datos/consultas.ts";
import { VERSION_DE_AXIOM } from "../nucleo/textos.ts";
import { renglonesDeDiagnostico, resumenDeDiagnostico, textoDeCifrado } from "../nucleo/diagnostico.ts";
import { ZONA, DIA, a, adaptar, base, ejecutar, ESQUEMA_DEL_PILOTO } from "./apoyo.mjs";

const require = createRequire(import.meta.url);
const { conFirmaPropia } = require("../herramientas/firma.plugin.cjs");
const AHORA = a("08:00");
const LLAVE = "ab".repeat(32);
const OTRA = "cd".repeat(32);

/**
 * Un teléfono de mentira: archivos de base en una carpeta temporal y un almacén seguro en memoria.
 * `cifra` dice si el binario trae SQLCipher. Con cifrado, cada archivo recuerda con qué llave se creó y
 * cualquier consulta con otra llave falla como falla SQLCipher («file is not a database»).
 */
function telefono({ cifra = true, llave = null } = {}) {
  const carpeta = mkdtempSync(join(tmpdir(), "axiom-cimientos-"));
  const llaves = new Map(); // archivo → llave con que se cifró
  const t = { carpeta, guardada: llave, creadas: 0, abiertas: 0, copias: [], quitadas: [], llaves };
  const ruta = (nombre) => join(carpeta, nombre);
  const abrirArchivo = (nombre) => {
    const db = new DatabaseSync(ruta(nombre));
    const real = adaptar(db);
    let puesta = null;
    t.abiertas++;
    const pasa = () => {
      if (!cifra) return;
      if (!llaves.has(nombre) && puesta) llaves.set(nombre, puesta);
      if (llaves.get(nombre) !== puesta) throw new Error("file is not a database");
    };
    return {
      nombre,
      execSync(s) {
        const m = /^PRAGMA key = "x'([0-9a-f]{64})'";$/.exec(s);
        if (m) return void (puesta = m[1]);
        pasa();
        real.execSync(s);
      },
      runSync: (s, ...p) => (pasa(), real.runSync(s, ...p)),
      getAllSync(s, ...p) {
        if (/^PRAGMA cipher_version;$/.test(s)) return cifra ? [{ cipher_version: "4.6.1 community" }] : real.getAllSync(s);
        pasa();
        return real.getAllSync(s, ...p);
      },
      withTransactionSync: (f) => (pasa(), real.withTransactionSync(f)),
      closeSync: () => (t.abiertas--, db.close()),
    };
  };
  t.puertos = {
    existe: (nombre) => existsSync(ruta(nombre)),
    abrir: abrirArchivo,
    quitarVacia: (nombre) => (t.quitadas.push(nombre), rmSync(ruta(nombre), { force: true })),
    copiar(origen, nombre, conLlave) {
      rmSync(ruta(nombre), { force: true });
      origen.execSync(`VACUUM INTO '${ruta(nombre)}';`);
      llaves.set(nombre, conLlave);
      t.copias.push(nombre);
    },
    llave: {
      leer: () => t.guardada,
      crear: () => (t.creadas++, (t.guardada = LLAVE)),
    },
  };
  t.cerrar = () => rmSync(carpeta, { recursive: true, force: true });
  return t;
}

test("M220 la versión es una sola: package.json, la configuración y la que enseña la app", () => {
  const paquete = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal(VERSION, paquete.version);
  assert.equal(VERSION_DE_AXIOM, paquete.version);
  assert.equal(configuracion({}).version, paquete.version);
  assert.ok(!existsSync(new URL("../app.json", import.meta.url)), "app.json ya no existe: manda app.config.ts");
});

test("M221 tres variantes: «local» sin internet y con su identificador definitivo; «desarrollo» aparte; todas cifran y piden alarma exacta", () => {
  const de = (variante, extra = {}) => configuracion({ AXIOM_VARIANTE: variante, ...extra });
  const local = de("local");
  const nube = de("nube");
  const dev = de("desarrollo");
  assert.deepEqual([local.android.package, nube.android.package, dev.android.package], ["mx.nemi.personal", "mx.nemi.personal", "mx.nemi.personal.dev"]);
  assert.deepEqual([local.ios.bundleIdentifier, dev.ios.bundleIdentifier], ["mx.nemi.personal", "mx.nemi.personal.dev"]);
  assert.deepEqual([local.name, dev.name], ["Nemi", "Nemi prueba"]);
  assert.notEqual(local.scheme, dev.scheme, "las dos apps pueden convivir sin pelear por los enlaces");
  // Internet: solo «local» lo bloquea.
  const bloqueaInternet = (c) => c.android.blockedPermissions.includes("android.permission.INTERNET");
  assert.deepEqual([bloqueaInternet(local), bloqueaInternet(nube), bloqueaInternet(dev)], [true, false, false]);
  for (const c of [local, nube, dev]) {
    assert.ok(c.android.permissions.includes("android.permission.USE_EXACT_ALARM"));
    assert.equal(c.android.allowBackup, false);
    for (const p of ["WRITE_CALENDAR", "READ_CONTACTS", "WRITE_CONTACTS", "SYSTEM_ALERT_WINDOW", "READ_EXTERNAL_STORAGE", "WRITE_EXTERNAL_STORAGE"]) assert.ok(c.android.blockedPermissions.includes("android.permission." + p), p);
    assert.deepEqual(c.plugins.find((x) => Array.isArray(x) && x[0] === "expo-sqlite"), ["expo-sqlite", { useSQLCipher: true }]);
    assert.ok(c.plugins.includes("expo-secure-store"));
    assert.equal(c.extra.variante, c === local ? "local" : c === nube ? "nube" : "desarrollo");
  }
  // La firma propia va en lo que se instala de verdad; desarrollo conserva la llave de pruebas.
  const firma = (c) => c.plugins.includes("./herramientas/firma.plugin.cjs");
  assert.deepEqual([firma(local), firma(nube), firma(dev)], [true, true, false]);
  // Sin variable: desarrollo. Con una que no existe: error, no una variante por omisión.
  assert.equal(leerVariante(undefined), "desarrollo");
  assert.equal(leerVariante(""), "desarrollo");
  for (const mala of ["Local", "produccion", "local ", "nube;rm"]) assert.throws(() => leerVariante(mala), /AXIOM_VARIANTE/);
  // El número de versión sale de VERSION_CODE y tiene que ser un entero que Android acepte.
  assert.equal(de("local", { VERSION_CODE: "1042" }).android.versionCode, 1042);
  assert.equal(leerVersionCode(undefined), 1);
  for (const malo of ["0", "-3", "1.5", "abc", "2100000001", "1e3", " 7"]) assert.throws(() => leerVersionCode(malo), /VERSION_CODE/, malo);
});

const PLANTILLA = `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution! In production, you need to generate your own keystore file.
            signingConfig signingConfigs.debug
            minifyEnabled enableMinifyInReleaseBuilds
        }
    }
}
`;

test("M222 la firma: release deja de usar la llave pública de pruebas de Android; GitHub firma con la llave abierta del proyecto o con la del dueño", () => {
  const nuevo = conFirmaPropia(PLANTILLA);
  const release = nuevo.slice(nuevo.indexOf("release {"));
  const debug = nuevo.slice(nuevo.indexOf("buildTypes"), nuevo.indexOf("release {"));
  assert.ok(release.includes('signingConfig System.getenv("AXIOM_KEYSTORE_FILE") ? signingConfigs.axiom : null'));
  assert.ok(!release.includes("signingConfigs.debug"), "release ya no puede caer en la llave de pruebas");
  assert.ok(debug.includes("signingConfig signingConfigs.debug"), "la variante de depuración no cambia");
  // La llave llega por el entorno: en el archivo no queda ninguna contraseña propia.
  for (const v of ["AXIOM_KEYSTORE_FILE", "AXIOM_KEYSTORE_PASSWORD", "AXIOM_KEY_ALIAS", "AXIOM_KEY_PASSWORD"]) assert.ok(nuevo.includes(`System.getenv("${v}")`), v);
  assert.equal((nuevo.match(/storePassword '/g) ?? []).length, 1, "la única contraseña escrita es la pública de la llave de pruebas");
  assert.equal(conFirmaPropia(nuevo), nuevo, "aplicarlo dos veces no cambia nada");
  // Si la plantilla de Android cambia, el complemento falla en vez de dejar pasar la llave de pruebas.
  assert.throws(() => conFirmaPropia("android { }"), /signingConfigs/);
  assert.throws(() => conFirmaPropia(PLANTILLA.replace("signingConfig signingConfigs.debug\n            minifyEnabled", "minifyEnabled")), /release/);
  // Desde la 0.9.0 el dueño pidió no tener que crear llaves ni secretos: el flujo firma con la llave abierta del proyecto
  // (guardada en el repositorio a propósito) y usa la del dueño solo si cargó sus cuatro secretos. Sigue fallando si
  // aparece «Android Debug», y borra la llave del dueño pase lo que pase.
  const flujo = readFileSync(new URL("../../.github/workflows/apk-android.yml", import.meta.url), "utf8");
  for (const s of ["ANDROID_KEYSTORE_BASE64", "ANDROID_KEYSTORE_PASSWORD", "ANDROID_KEY_ALIAS", "ANDROID_KEY_PASSWORD"]) assert.ok(flujo.includes("secrets." + s), s);
  assert.match(flujo, /Android Debug/);
  assert.match(flujo, /apksigner" verify --print-certs/);
  assert.match(flujo, /aapt2" dump permissions/);
  assert.match(flujo, /Borrar la llave del dueno de la maquina \(si se uso\)\n\s+if: always\(\)/);
  const ignorados = readFileSync(new URL("../.gitignore", import.meta.url), "utf8");
  assert.ok(ignorados.includes("*.jks") && ignorados.includes("*.keystore"), "ninguna otra llave entra a Git");
  assert.ok(ignorados.includes("!firma/nemi-abierta.jks"), "la llave abierta es la única excepción");
  // La llave abierta existe, el flujo la usa con su alias y comprueba su huella en el APK final.
  const abierta = readFileSync(new URL("../firma/nemi-abierta.jks", import.meta.url));
  assert.ok(abierta.length > 1000);
  const leeme = readFileSync(new URL("../firma/LEEME.md", import.meta.url), "utf8");
  const huella = leeme.match(/`((?:[0-9A-F]{2}:){31}[0-9A-F]{2})`/)[1];
  assert.ok(flujo.includes(huella.replaceAll(":", "").toLowerCase()), "el flujo revisa la huella de la llave abierta");
  assert.match(flujo, /firma\/nemi-abierta\.jks/);
  assert.match(flujo, /AXIOM_KEY_ALIAS=nemi\b/);
});

test("M223 primera vez: se crea UNA llave, se aplica antes que nada y la base queda lista en la estructura vigente", () => {
  const t = telefono();
  try {
    const r = abrirCifrada(t.puertos, AHORA);
    assert.equal(r.tipo, "lista");
    assert.deepEqual([r.nueva, r.cifrado, r.a, r.copia, t.creadas], [true, "4.6.1 community", VERSION_DEL_ESQUEMA, null, 1]);
    assert.equal(t.llaves.get(ARCHIVO_DE_LA_BASE), LLAVE, "el archivo nació cifrado con la llave guardada");
    ejecutar(r.base, "f1", { tipo: "alta", titulo: "Llamar a mamá", dia: DIA, aviso: null, meta: null, origen: "voz", zona: ZONA }, AHORA);
    r.base.closeSync();
    // Segunda apertura: misma llave, mismos datos, ninguna llave nueva.
    const otra = abrirCifrada(t.puertos, AHORA);
    assert.deepEqual([otra.tipo, otra.nueva, t.creadas], ["lista", false, 1]);
    assert.deepEqual(leer(otra.base).fichas.map((f) => f.titulo), ["Llamar a mamá"]);
    assert.equal(otra.base.getAllSync("PRAGMA foreign_keys")[0].foreign_keys, 1);
    otra.base.closeSync();
    assert.equal(t.abiertas, 0);
  } finally {
    t.cerrar();
  }
});

test("M224 hay base y falta la llave: no se crea otra llave ni otra base; se pide recuperar y el archivo queda igual", () => {
  const t = telefono();
  try {
    const r = abrirCifrada(t.puertos, AHORA);
    ejecutar(r.base, "f1", { tipo: "alta", titulo: "Llamar a mamá", dia: DIA, aviso: null, meta: null, origen: "voz", zona: ZONA }, AHORA);
    r.base.closeSync();
    const antes = readFileSync(join(t.carpeta, ARCHIVO_DE_LA_BASE));
    t.guardada = null; // el almacén seguro perdió la llave
    assert.deepEqual(abrirCifrada(t.puertos, AHORA), { tipo: "recuperar", motivo: "falta_llave" });
    assert.equal(t.creadas, 1, "no se creó una llave nueva");
    assert.deepEqual(readFileSync(join(t.carpeta, ARCHIVO_DE_LA_BASE)), antes, "ni un byte cambió");
    assert.equal(t.abiertas, 0, "ni siquiera se abrió el archivo");
    // Una llave guardada con forma rara vale lo mismo que no tener llave.
    t.guardada = "no-es-una-llave";
    assert.deepEqual(abrirCifrada(t.puertos, AHORA), { tipo: "recuperar", motivo: "falta_llave" });
    // Cuando la llave vuelve, todo vuelve.
    t.guardada = LLAVE;
    const otra = abrirCifrada(t.puertos, AHORA);
    assert.equal(leer(otra.base).fichas.length, 1);
    otra.base.closeSync();
  } finally {
    t.cerrar();
  }
});

test("M225 la llave guardada no abre la base: se pide recuperar, se cierra el archivo y nada cambia", () => {
  const t = telefono();
  try {
    abrirCifrada(t.puertos, AHORA).base.closeSync();
    const antes = readFileSync(join(t.carpeta, ARCHIVO_DE_LA_BASE));
    t.guardada = OTRA;
    assert.deepEqual(abrirCifrada(t.puertos, AHORA), { tipo: "recuperar", motivo: "no_abre" });
    assert.deepEqual(readFileSync(join(t.carpeta, ARCHIVO_DE_LA_BASE)), antes);
    assert.deepEqual([t.abiertas, t.quitadas.length], [0, 0]);
  } finally {
    t.cerrar();
  }
});

test("M226 sin SQLCipher en el binario no se guarda nada en claro: «PRAGMA key» no falla, así que se pregunta por la versión del cifrado", () => {
  // node:sqlite ES un SQLite sin cifrado: acepta «PRAGMA key» en silencio y no contesta «PRAGMA cipher_version».
  const real = adaptar(new DatabaseSync(":memory:"));
  desbloquear(real, LLAVE);
  assert.equal(versionDelCifrado(real), "", "así se ve un binario sin SQLCipher");
  const t = telefono({ cifra: false });
  try {
    assert.deepEqual(abrirCifrada(t.puertos, AHORA), { tipo: "recuperar", motivo: "sin_cifrado" });
    assert.deepEqual(t.quitadas, [ARCHIVO_DE_LA_BASE], "el archivo vacío que se alcanzó a crear se quita");
    assert.ok(!existsSync(join(t.carpeta, ARCHIVO_DE_LA_BASE)));
    assert.equal(t.abiertas, 0);
    // Si ya había una base (por ejemplo, se instaló encima un binario sin cifrado), NO se toca.
    const con = telefono();
    try {
      abrirCifrada(con.puertos, AHORA).base.closeSync();
      const sin = telefono({ cifra: false, llave: LLAVE });
      sin.puertos.existe = con.puertos.existe;
      sin.puertos.abrir = (n) => ({ ...con.puertos.abrir(n), getAllSync: (s) => (/cipher_version/.test(s) ? [] : []) });
      assert.deepEqual(abrirCifrada(sin.puertos, AHORA), { tipo: "recuperar", motivo: "sin_cifrado" });
      assert.deepEqual(sin.quitadas, [], "una base que ya existía no se quita");
      sin.cerrar();
    } finally {
      con.cerrar();
    }
  } finally {
    t.cerrar();
  }
});

test("M227 antes de actualizar la estructura se guarda una copia cifrada con la misma llave y se comprueba que abre", () => {
  const t = telefono({ llave: LLAVE });
  try {
    // Una base «vieja» con datos (el esquema del piloto), ya cifrada con la llave de este teléfono.
    const vieja = t.puertos.abrir(ARCHIVO_DE_LA_BASE);
    desbloquear(vieja, LLAVE);
    vieja.execSync(ESQUEMA_DEL_PILOTO);
    vieja.runSync("INSERT INTO ficha(id,titulo,dia,aviso,hecha,cancelada,meta,canal) VALUES('p1','Llamar a mamá',?,NULL,0,0,NULL,'sin aviso')", DIA);
    vieja.runSync("INSERT INTO historial(orden,datos,instante) VALUES('p1',?,?)", JSON.stringify({ tipo: "alta", titulo: "Llamar a mamá", dia: DIA, aviso: null, meta: null }), AHORA);
    vieja.closeSync();

    // Si la copia no trae lo mismo, no se actualiza nada.
    const buena = t.puertos.copiar;
    t.puertos.copiar = (origen, nombre, llave) => {
      buena(origen, nombre, llave);
      const c = t.puertos.abrir(nombre);
      desbloquear(c, llave);
      c.execSync("DELETE FROM historial;");
      c.closeSync();
    };
    assert.throws(() => abrirCifrada(t.puertos, AHORA), /copia de seguridad no se pudo comprobar/);
    assert.equal(t.abiertas, 0, "todo quedó cerrado");
    const intacta = t.puertos.abrir(ARCHIVO_DE_LA_BASE);
    desbloquear(intacta, LLAVE);
    assert.equal(versionDe(intacta), 0, "sigue en su estructura vieja");
    assert.equal(intacta.getAllSync("SELECT COUNT(*) n FROM ficha")[0].n, 1);
    intacta.closeSync();

    // Con la copia buena: actualiza, y la copia queda cifrada con la misma llave y con los datos de antes.
    t.puertos.copiar = buena;
    t.copias.length = 0;
    const r = abrirCifrada(t.puertos, AHORA);
    const copia = nombreDeCopia(0, VERSION_DEL_ESQUEMA);
    assert.deepEqual([r.tipo, r.de, r.a, r.copia, t.copias], ["lista", 1, VERSION_DEL_ESQUEMA, copia, [copia]]);
    assert.equal(t.llaves.get(copia), LLAVE);
    assert.deepEqual(leer(r.base).fichas.map((f) => f.titulo), ["Llamar a mamá"]);
    r.base.closeSync();
    const c = t.puertos.abrir(copia);
    assert.throws(() => c.getAllSync("SELECT 1"), /not a database/, "sin la llave, la copia no se lee");
    desbloquear(c, LLAVE);
    assert.equal(versionDe(c), 0, "la copia conserva la estructura de antes");
    c.closeSync();
    // Abrir otra vez ya no copia: no hay nada que actualizar.
    t.copias.length = 0;
    abrirCifrada(t.puertos, AHORA).base.closeSync();
    assert.deepEqual(t.copias, []);
  } finally {
    t.cerrar();
  }
});

test("M228 la llave solo entra con su forma exacta: 64 hexadecimales en minúsculas", () => {
  const b = adaptar(new DatabaseSync(":memory:"));
  for (const mala of ["", "abc", "AB".repeat(32), "ab".repeat(31), "ab".repeat(33), `${"ab".repeat(31)}'"`, `x'; DROP TABLE ficha; --`]) assert.throws(() => desbloquear(b, mala), /forma esperada/, mala);
  assert.doesNotThrow(() => desbloquear(b, LLAVE));
});

test("M229 un respaldo hecho con la 0.6.0 se restaura completo en esta versión", async () => {
  const archivo = readFileSync(new URL("./fijos/respaldo-0.6.0.axiom", import.meta.url), "utf8");
  const esperado = JSON.parse(readFileSync(new URL("./fijos/respaldo-0.6.0.esperado.json", import.meta.url), "utf8"));
  assert.equal(esperado.app, "0.6.0");
  const { texto } = await abrir(archivo, "caballo verde 2027");
  const contenido = leerContenido(texto);
  // La 0.6.0 no tenía biblioteca ni recuerdos: desde la 0.12.0 la cuenta los trae en cero.
  assert.deepEqual(cuentaDe(contenido), { ...esperado.cuenta, papeles: 0, recuerdos: 0 });
  const nuevo = base(a("10:00", "2027-01-05"));
  restaurar(nuevo, contenido, a("10:00", "2027-01-05"));
  for (const tabla of TABLAS) {
    const filas = nuevo.getAllSync(`SELECT * FROM ${tabla} ORDER BY rowid`).map((f) => ({ ...f }));
    if (tabla === "historial") {
      // Llega completo y sin tocar; solo se le agrega el renglón de la restauración.
      // La estructura 7 le agregó dos columnas al historial (papel y recuerdo): en un respaldo viejo llegan vacías.
      assert.deepEqual(filas.slice(0, esperado.filas.historial.length), esperado.filas.historial.map((f) => ({ ...f, papel: null, recuerdo: null })));
      assert.deepEqual(filas.slice(esperado.filas.historial.length).map((f) => f.tipo), ["restauracion"]);
    } else if (tabla === "aviso") {
      // Los avisos vuelven como pendientes de encargar al teléfono nuevo: mismo aviso, otro estado.
      assert.deepEqual(filas.map((f) => [f.id, f.ficha, f.instante]), esperado.filas.aviso.map((f) => [f.id, f.ficha, f.instante]));
    } else if (tabla === "ajuste") {
      const de = (lista) => Object.fromEntries(lista.map((f) => [f.clave, f.valor]));
      assert.equal(de(filas).revisarSiempre, de(esperado.filas.ajuste).revisarSiempre);
    } else {
      // La estructura 4 agregó dos columnas al hábito (días elegidos y clase): en un respaldo viejo llegan vacías.
      // Y la estructura 5 (0.10.0) agregó la tabla de cuidados del compañero: un respaldo viejo no la trae y llega vacía.
      // La estructura 6 (0.11.0) agregó el tipo del pendiente: en un respaldo viejo llega vacío.
      const esperadas = tabla === "habito" ? esperado.filas[tabla].map((f) => ({ ...f, dias: null, clase: null })) : tabla === "ficha" ? esperado.filas[tabla].map((f) => ({ ...f, clase: null })) : tabla === "cuidado" ? [] : (esperado.filas[tabla] ?? []); // las seis tablas de la 7 (0.12.0) tampoco venían: llegan vacías
      assert.deepEqual(filas, esperadas, tabla);
    }
  }
  const t = leer(nuevo);
  assert.deepEqual(t.habitos.map((h) => [h.nombre, h.detalle, h.hora]), [["Ir al gym", null, null], ["Leer 30 minutos o 10 hojas", "Pedro Páramo", null], ["Meditar 30 minutos", null, "21:30"]]);
  assert.deepEqual(t.marcas.map((m) => [m.habito, m.dia]).sort(), [["gym", DIA], ["leer", DIA]]);
  assert.deepEqual(t.apuntes.map((n) => n.texto), ["El plomero cobra 500 pesos"]);
  assert.equal(nuevo.getAllSync("PRAGMA foreign_key_check").length, 0);
});

test("M230 el diagnóstico dice lo que hay y no lleva nada de lo que la persona guardó", () => {
  const d = {
    marca: "HONOR", modelo: "400", sistema: "Android 15 (nivel 35)", axiom: "0.7.0", variante: "local", estructura: 4, zona: ZONA,
    cifrado: "4.6.1 community", baseEnClaro: false, avisos: "concedido", microfono: "sin_preguntar", voz: { estado: "disponible", idioma: "es-MX" },
    ultimoRespaldo: null, ultimaTareaDeFondo: null,
  };
  assert.deepEqual(renglonesDeDiagnostico(d), [
    ["Teléfono", "HONOR 400"],
    ["Sistema", "Android 15 (nivel 35)"],
    ["Nemi", "0.7.0 (local)"],
    ["Estructura de datos", "versión 4"],
    ["Zona horaria", ZONA],
    ["Cifrado de la base", "activo (SQLCipher 4.6.1 community); el archivo no se lee por fuera"],
    ["Permiso de avisos", "permitido"],
    ["Permiso de micrófono", "aún no se ha pedido"],
    ["Voz en español", "disponible, pero no descargada (es-MX)"],
    ["Último respaldo", "ninguno todavía"],
    ["Última tarea en segundo plano", "ninguna todavía"],
  ]);
  assert.equal(resumenDeDiagnostico(d).split("\n").length, 12);
  // Si el cifrado «responde» pero el archivo se lee por fuera, se dice como error, no como «activo».
  assert.match(textoDeCifrado({ cifrado: "4.6.1", baseEnClaro: true }), /^ERROR/);
  assert.equal(textoDeCifrado({ cifrado: null, baseEnClaro: null }), "sin cifrado (vista previa)");
  assert.match(textoDeCifrado({ cifrado: "4.6.1", baseEnClaro: null }), /no se pudo mirar/);
  // El tipo de datos del diagnóstico no tiene por dónde llevar títulos, notas ni cuentas.
  assert.deepEqual(Object.keys(d).sort(), ["avisos", "axiom", "baseEnClaro", "cifrado", "estructura", "marca", "microfono", "modelo", "sistema", "ultimaTareaDeFondo", "ultimoRespaldo", "variante", "voz", "zona"]);
});
