// Migraciones numeradas de la base personal. Una migración publicada no se edita: se agrega la siguiente.
// 1 = el esquema de cuatro tablas del piloto 0.1.0. 2 = fichas corregibles, lecturas con modo, cola de avisos y ajustes.
// 3 = hábitos con sus marcas diarias y apuntes (notas sueltas). Solo agrega: no toca ni una fila de lo que ya había.
// 4 = dos columnas vacías en hábito: los días elegidos de la semana («1,3,5») y la clase del catálogo («gimnasio»).
// 5 = la tabla de cuidados: cada vez que se le dan premios al compañero. Solo agrega una tabla vacía.
// 6 = una columna vacía en ficha: el tipo del pendiente («ejercicio», «personas»…) cuando la persona lo elige a mano.
// 7 = el asistente (0.12.0): papeles con sus trozos, recuerdos, reglas de olvido, la plática y el registro de actividad.
//     Seis tablas vacías y dos columnas vacías en el historial. No toca ni una fila de lo que ya había.
import { ErrorDeAxiom, type Base } from "./base.ts";

export const VERSION_DEL_ESQUEMA = 7;

const ESQUEMA_DEL_PILOTO = `
 CREATE TABLE IF NOT EXISTS meta(id TEXT PRIMARY KEY,nombre TEXT NOT NULL,unidad TEXT NOT NULL,fin INTEGER NOT NULL CHECK(fin>0),corte TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS lectura(id INTEGER PRIMARY KEY,meta TEXT NOT NULL REFERENCES meta,valor INTEGER NOT NULL CHECK(valor>=0),instante TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS ficha(id TEXT PRIMARY KEY,titulo TEXT NOT NULL,dia TEXT NOT NULL,aviso TEXT,hecha INTEGER NOT NULL DEFAULT 0,cancelada INTEGER NOT NULL DEFAULT 0,meta TEXT REFERENCES meta,canal TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS historial(id INTEGER PRIMARY KEY,orden TEXT UNIQUE NOT NULL,datos TEXT NOT NULL,instante TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS dia_ficha ON ficha(dia);
 CREATE INDEX IF NOT EXISTS lectura_meta ON lectura(meta,id);`;

const COLUMNAS_DEL_PILOTO: Record<string, string[]> = {
  meta: ["id", "nombre", "unidad", "fin", "corte"],
  lectura: ["id", "meta", "valor", "instante"],
  ficha: ["id", "titulo", "dia", "aviso", "hecha", "cancelada", "meta", "canal"],
  historial: ["id", "orden", "datos", "instante"],
};

const AMPLIACION = `
 ALTER TABLE ficha ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
 ALTER TABLE ficha ADD COLUMN origen TEXT NOT NULL DEFAULT 'desconocido';
 ALTER TABLE ficha ADD COLUMN zona TEXT;
 ALTER TABLE ficha ADD COLUMN paso TEXT;
 ALTER TABLE ficha ADD COLUMN nota TEXT;
 ALTER TABLE ficha ADD COLUMN creada TEXT;
 ALTER TABLE ficha ADD COLUMN cerrada TEXT;
 ALTER TABLE ficha ADD COLUMN cancelada_en TEXT;
 ALTER TABLE ficha ADD COLUMN motivo TEXT;
 ALTER TABLE ficha ADD COLUMN aviso_n INTEGER NOT NULL DEFAULT 0;
 ALTER TABLE meta ADD COLUMN base INTEGER NOT NULL DEFAULT 0;
 ALTER TABLE meta ADD COLUMN creada TEXT;
 ALTER TABLE lectura ADD COLUMN modo TEXT NOT NULL DEFAULT 'total';
 ALTER TABLE lectura ADD COLUMN cantidad INTEGER;
 ALTER TABLE lectura ADD COLUMN orden TEXT;
 ALTER TABLE lectura ADD COLUMN corrige INTEGER REFERENCES lectura(id);
 ALTER TABLE lectura ADD COLUMN origen TEXT;
 CREATE UNIQUE INDEX lectura_orden ON lectura(orden) WHERE orden IS NOT NULL;
 ALTER TABLE historial ADD COLUMN tipo TEXT;
 ALTER TABLE historial ADD COLUMN ficha TEXT;
 ALTER TABLE historial ADD COLUMN meta TEXT;
 ALTER TABLE historial ADD COLUMN antes TEXT;
 ALTER TABLE historial ADD COLUMN despues TEXT;
 ALTER TABLE historial ADD COLUMN motivo TEXT;
 ALTER TABLE historial ADD COLUMN origen TEXT;
 CREATE INDEX historial_ficha ON historial(ficha,id);
 CREATE INDEX historial_meta ON historial(meta,id);
 CREATE TABLE aviso(
   id TEXT PRIMARY KEY,
   ficha TEXT NOT NULL REFERENCES ficha(id),
   n INTEGER NOT NULL,
   instante TEXT NOT NULL,
   vigente INTEGER NOT NULL DEFAULT 1,
   estado TEXT NOT NULL DEFAULT 'pendiente' CHECK(estado IN ('pendiente','programado','fallo','retirado','vencido')),
   intentos INTEGER NOT NULL DEFAULT 0,
   error TEXT,
   creado TEXT NOT NULL,
   actualizado TEXT NOT NULL,
   UNIQUE(ficha,n));
 CREATE UNIQUE INDEX aviso_vigente ON aviso(ficha) WHERE vigente=1;
 CREATE TABLE ajuste(clave TEXT PRIMARY KEY,valor TEXT NOT NULL);
 CREATE TRIGGER ficha_un_solo_cierre BEFORE UPDATE ON ficha WHEN NEW.hecha=1 AND NEW.cancelada=1
   BEGIN SELECT RAISE(ABORT,'Una ficha no puede estar hecha y cancelada a la vez'); END;`;

const cuenta = (b: Base, tabla: string): number => b.getAllSync<{ n: number }>(`SELECT COUNT(*) n FROM ${tabla}`)[0]!.n;

/** El último total de cada meta, como lo veía el piloto. Sirve para comprobar que la migración no movió ningún avance. */
const totales = (b: Base): string =>
  JSON.stringify(
    b.getAllSync<{ meta: string; valor: number }>(
      "SELECT meta, valor FROM lectura WHERE id IN (SELECT MAX(id) FROM lectura GROUP BY meta) ORDER BY meta",
    ),
  );

function ampliar(b: Base, ahora: string): void {
  const habia = { fichas: cuenta(b, "ficha"), metas: cuenta(b, "meta"), lecturas: cuenta(b, "lectura"), movimientos: cuenta(b, "historial") };
  const antes = totales(b);
  const claves = JSON.stringify(b.getAllSync<{ id: string }>("SELECT id FROM ficha ORDER BY id"));
  b.execSync(AMPLIACION);

  // El piloto nunca dejó una ficha hecha y cancelada a la vez. Si apareciera, manda la cancelación (está fuera de las listas).
  b.runSync("UPDATE ficha SET hecha=0 WHERE hecha=1 AND cancelada=1");

  // Lo que el piloto sí guardó se recupera de su historial. Lo que no guardó se queda en blanco: no se inventan fechas.
  type Viejo = { id: number; orden: string; datos: string; instante: string };
  for (const m of b.getAllSync<Viejo>("SELECT id, orden, datos, instante FROM historial ORDER BY id")) {
    let d: { tipo?: unknown; id?: unknown } = {};
    try {
      // Un renglón que no es un objeto («null», un número) se trata como ilegible: se conserva y no se interpreta.
      const leido: unknown = JSON.parse(m.datos);
      if (typeof leido === "object" && leido !== null) d = leido as typeof d;
    } catch {
      /* un renglón ilegible se conserva tal cual */
    }
    const tipo = typeof d.tipo === "string" ? d.tipo : null;
    const destino = typeof d.id === "string" ? d.id : null;
    const ficha = tipo === "alta" ? m.orden : tipo === "cerrar" || tipo === "abrir" || tipo === "deshacer" || tipo === "canal" ? destino : null;
    const meta = tipo === "meta" ? m.orden : tipo === "lectura" ? destino : null;
    b.runSync("UPDATE historial SET tipo=?, ficha=?, meta=?, origen='piloto' WHERE id=?", tipo, ficha, meta, m.id);
    if (tipo === "alta") b.runSync("UPDATE ficha SET creada=? WHERE id=? AND creada IS NULL", m.instante, m.orden);
    if (tipo === "meta") b.runSync("UPDATE meta SET creada=? WHERE id=? AND creada IS NULL", m.instante, m.orden);
    if (tipo === "cerrar" && destino) b.runSync("UPDATE ficha SET cerrada=? WHERE id=? AND hecha=1", m.instante, destino);
    if (tipo === "deshacer" && destino)
      b.runSync("UPDATE ficha SET cancelada_en=?, motivo='Captura deshecha' WHERE id=? AND cancelada=1", m.instante, destino);
  }
  b.runSync("UPDATE lectura SET cantidad=valor WHERE cantidad IS NULL");

  // Los avisos que el piloto pidió conservan su clave (era el id de la ficha): así el teléfono no avisa dos veces.
  type ConAviso = { id: string; aviso: string; canal: string };
  for (const f of b.getAllSync<ConAviso>("SELECT id, aviso, canal FROM ficha WHERE aviso IS NOT NULL AND hecha=0 AND cancelada=0")) {
    const estado = f.canal === "programado" ? "programado" : f.canal === "falló" ? "fallo" : "pendiente";
    b.runSync("INSERT INTO aviso(id,ficha,n,instante,vigente,estado,creado,actualizado) VALUES(?,?,1,?,1,?,?,?)", f.id, f.id, f.aviso, estado, ahora, ahora);
    b.runSync("UPDATE ficha SET aviso_n=1 WHERE id=?", f.id);
  }

  const hay = { fichas: cuenta(b, "ficha"), metas: cuenta(b, "meta"), lecturas: cuenta(b, "lectura"), movimientos: cuenta(b, "historial") };
  const mismasClaves = claves === JSON.stringify(b.getAllSync<{ id: string }>("SELECT id FROM ficha ORDER BY id"));
  if (JSON.stringify(habia) !== JSON.stringify(hay) || antes !== totales(b) || !mismasClaves)
    throw new ErrorDeAxiom("esquema", "La actualización no conservó todos los datos. No se cambió nada.");
  if (b.getAllSync("PRAGMA foreign_key_check").length) throw new ErrorDeAxiom("esquema", "La actualización dejó vínculos rotos. No se cambió nada.");

  // Solo queda anotada cuando había algo que conservar: una base nueva no tiene nada que contar.
  if (habia.fichas + habia.metas + habia.lecturas + habia.movimientos > 0)
    b.runSync(
      "INSERT INTO historial(orden,datos,instante,tipo,origen) VALUES(?,?,?,'migracion','sistema')",
      "migracion:2",
      JSON.stringify({ tipo: "migracion", de: 1, a: 2, ...habia }),
      ahora,
    );
}

const HABITOS_Y_APUNTES = `
 CREATE TABLE habito(
   id TEXT PRIMARY KEY,
   nombre TEXT NOT NULL,
   ritmo TEXT NOT NULL CHECK(ritmo IN ('diario','laborables','semanal')),
   veces INTEGER NOT NULL CHECK(veces BETWEEN 1 AND 7),
   detalle TEXT,
   hora TEXT,
   creado TEXT NOT NULL,
   archivado INTEGER NOT NULL DEFAULT 0,
   version INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE marca(
   id TEXT PRIMARY KEY,
   habito TEXT NOT NULL REFERENCES habito(id),
   dia TEXT NOT NULL,
   detalle TEXT,
   nota TEXT,
   instante TEXT NOT NULL,
   anulada INTEGER NOT NULL DEFAULT 0,
   origen TEXT);
 CREATE UNIQUE INDEX marca_del_dia ON marca(habito,dia) WHERE anulada=0;
 CREATE INDEX marca_habito ON marca(habito,dia);
 CREATE TABLE apunte(
   id TEXT PRIMARY KEY,
   texto TEXT NOT NULL,
   dia TEXT NOT NULL,
   creado TEXT NOT NULL,
   origen TEXT,
   archivado INTEGER NOT NULL DEFAULT 0,
   version INTEGER NOT NULL DEFAULT 1);
 CREATE INDEX apunte_dia ON apunte(dia);
 ALTER TABLE historial ADD COLUMN habito TEXT;
 ALTER TABLE historial ADD COLUMN apunte TEXT;
 CREATE INDEX historial_habito ON historial(habito,id);`;

/** De la 2 a la 3 solo se agregan tablas y dos columnas vacías. Se comprueba que nada de lo anterior cambió. */
function agregarHabitos(b: Base, ahora: string): void {
  const foto = (): string => JSON.stringify(["meta", "ficha", "lectura", "aviso", "ajuste"].map((t) => b.getAllSync(`SELECT * FROM ${t} ORDER BY rowid`)));
  const movimientos = (): string => JSON.stringify(b.getAllSync("SELECT id,orden,datos,instante,tipo,ficha,meta,antes,despues,motivo,origen FROM historial ORDER BY id"));
  const antes = [foto(), movimientos()];
  const habia = cuenta(b, "ficha") + cuenta(b, "meta") + cuenta(b, "lectura") + cuenta(b, "historial");
  b.execSync(HABITOS_Y_APUNTES);
  if (antes[0] !== foto() || antes[1] !== movimientos()) throw new ErrorDeAxiom("esquema", "La actualización no conservó todos los datos. No se cambió nada.");
  if (habia > 0)
    b.runSync("INSERT INTO historial(orden,datos,instante,tipo,origen) VALUES(?,?,?,'migracion','sistema')", "migracion:3", JSON.stringify({ tipo: "migracion", de: 2, a: 3 }), ahora);
}

/** De la 3 a la 4 solo se agregan dos columnas vacías al hábito. Se comprueba que ninguna fila cambió. */
function agregarDiasYClase(b: Base, ahora: string): void {
  const foto = (): string =>
    JSON.stringify([
      b.getAllSync("SELECT id,nombre,ritmo,veces,detalle,hora,creado,archivado,version FROM habito ORDER BY rowid"),
      ...["meta", "ficha", "lectura", "aviso", "ajuste", "marca", "apunte", "historial"].map((t) => b.getAllSync(`SELECT * FROM ${t} ORDER BY rowid`)),
    ]);
  const antes = foto();
  const habia = cuenta(b, "ficha") + cuenta(b, "meta") + cuenta(b, "habito") + cuenta(b, "apunte") + cuenta(b, "historial");
  b.execSync("ALTER TABLE habito ADD COLUMN dias TEXT; ALTER TABLE habito ADD COLUMN clase TEXT;");
  if (antes !== foto()) throw new ErrorDeAxiom("esquema", "La actualización no conservó todos los datos. No se cambió nada.");
  if (habia > 0)
    b.runSync("INSERT INTO historial(orden,datos,instante,tipo,origen) VALUES(?,?,?,'migracion','sistema')", "migracion:4", JSON.stringify({ tipo: "migracion", de: 3, a: 4 }), ahora);
}

const CUIDADOS = `
 CREATE TABLE cuidado(
   id TEXT PRIMARY KEY,
   dia TEXT NOT NULL,
   premios TEXT NOT NULL,
   instante TEXT NOT NULL,
   anulado INTEGER NOT NULL DEFAULT 0,
   origen TEXT);
 CREATE INDEX cuidado_dia ON cuidado(dia);`;

/** De la 4 a la 5 solo se agrega una tabla vacía. Se comprueba que ninguna fila de lo anterior cambió. */
function agregarCuidados(b: Base, ahora: string): void {
  const foto = (): string => JSON.stringify(["meta", "ficha", "lectura", "aviso", "ajuste", "habito", "marca", "apunte", "historial"].map((t) => b.getAllSync(`SELECT * FROM ${t} ORDER BY rowid`)));
  const antes = foto();
  const habia = cuenta(b, "ficha") + cuenta(b, "meta") + cuenta(b, "habito") + cuenta(b, "apunte") + cuenta(b, "historial");
  b.execSync(CUIDADOS);
  if (antes !== foto()) throw new ErrorDeAxiom("esquema", "La actualización no conservó todos los datos. No se cambió nada.");
  if (habia > 0)
    b.runSync("INSERT INTO historial(orden,datos,instante,tipo,origen) VALUES(?,?,?,'migracion','sistema')", "migracion:5", JSON.stringify({ tipo: "migracion", de: 4, a: 5 }), ahora);
}

/** De la 5 a la 6 solo se agrega una columna vacía a los pendientes. Se comprueba que ninguna fila de lo anterior cambió. */
function agregarClaseDeFicha(b: Base, ahora: string): void {
  const foto = (): string =>
    JSON.stringify([
      b.getAllSync("SELECT id,titulo,dia,aviso,hecha,cancelada,meta,canal,version,origen,zona,paso,nota,creada,cerrada,cancelada_en,motivo,aviso_n FROM ficha ORDER BY rowid"),
      ...["meta", "lectura", "aviso", "ajuste", "habito", "marca", "apunte", "cuidado", "historial"].map((t) => b.getAllSync(`SELECT * FROM ${t} ORDER BY rowid`)),
    ]);
  const antes = foto();
  const habia = cuenta(b, "ficha") + cuenta(b, "meta") + cuenta(b, "habito") + cuenta(b, "apunte") + cuenta(b, "historial");
  b.execSync("ALTER TABLE ficha ADD COLUMN clase TEXT;");
  if (antes !== foto()) throw new ErrorDeAxiom("esquema", "La actualización no conservó todos los datos. No se cambió nada.");
  if (habia > 0)
    b.runSync("INSERT INTO historial(orden,datos,instante,tipo,origen) VALUES(?,?,?,'migracion','sistema')", "migracion:6", JSON.stringify({ tipo: "migracion", de: 5, a: 6 }), ahora);
}

const BIBLIOTECA = `
 CREATE TABLE papel(
   id TEXT PRIMARY KEY,
   titulo TEXT NOT NULL,
   clase TEXT NOT NULL CHECK(clase IN ('texto','archivo','foto','pdf')),
   lector TEXT NOT NULL CHECK(lector IN ('telefono','claude')),
   paginas INTEGER NOT NULL CHECK(paginas>=0),
   letras INTEGER NOT NULL CHECK(letras>=0),
   certeza INTEGER NOT NULL CHECK(certeza BETWEEN 0 AND 10000),
   huella TEXT NOT NULL,
   dia TEXT NOT NULL,
   creado TEXT NOT NULL,
   origen TEXT,
   archivado INTEGER NOT NULL DEFAULT 0,
   borrado INTEGER NOT NULL DEFAULT 0,
   version INTEGER NOT NULL DEFAULT 1);
 CREATE INDEX papel_huella ON papel(huella);
 CREATE TABLE trozo(
   id INTEGER PRIMARY KEY,
   papel TEXT NOT NULL REFERENCES papel(id),
   n INTEGER NOT NULL,
   pagina INTEGER NOT NULL CHECK(pagina>=1),
   texto TEXT NOT NULL,
   UNIQUE(papel,n));
 CREATE TABLE recuerdo(
   id TEXT PRIMARY KEY,
   texto TEXT NOT NULL,
   fuente TEXT NOT NULL CHECK(fuente IN ('dicho','papel','apunte','deducido')),
   fuente_id TEXT,
   fuente_pagina INTEGER,
   certeza INTEGER NOT NULL CHECK(certeza BETWEEN 0 AND 10000),
   sensible INTEGER NOT NULL DEFAULT 0,
   dia TEXT NOT NULL,
   creado TEXT NOT NULL,
   origen TEXT,
   archivado INTEGER NOT NULL DEFAULT 0,
   borrado INTEGER NOT NULL DEFAULT 0,
   version INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE olvido(
   id TEXT PRIMARY KEY,
   texto TEXT NOT NULL,
   creado TEXT NOT NULL,
   quitado INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE charla(
   id INTEGER PRIMARY KEY,
   clave TEXT UNIQUE NOT NULL,
   rol TEXT NOT NULL CHECK(rol IN ('persona','nemi')),
   texto TEXT NOT NULL,
   extra TEXT,
   instante TEXT NOT NULL);
 CREATE TABLE actividad(
   id INTEGER PRIMARY KEY,
   clave TEXT UNIQUE NOT NULL,
   tipo TEXT NOT NULL,
   detalle TEXT,
   micros INTEGER NOT NULL DEFAULT 0 CHECK(micros>=0),
   instante TEXT NOT NULL);
 CREATE INDEX actividad_instante ON actividad(instante);
 ALTER TABLE historial ADD COLUMN papel TEXT;
 ALTER TABLE historial ADD COLUMN recuerdo TEXT;`;

/** De la 6 a la 7 solo se agregan seis tablas vacías y dos columnas vacías al historial. Se comprueba que ninguna fila de lo anterior cambió. */
function agregarBiblioteca(b: Base, ahora: string): void {
  const foto = (): string =>
    JSON.stringify([
      b.getAllSync("SELECT id,orden,datos,instante,tipo,ficha,meta,antes,despues,motivo,origen,habito,apunte FROM historial ORDER BY id"),
      ...["meta", "ficha", "lectura", "aviso", "ajuste", "habito", "marca", "apunte", "cuidado"].map((t) => b.getAllSync(`SELECT * FROM ${t} ORDER BY rowid`)),
    ]);
  const antes = foto();
  const habia = cuenta(b, "ficha") + cuenta(b, "meta") + cuenta(b, "habito") + cuenta(b, "apunte") + cuenta(b, "historial");
  b.execSync(BIBLIOTECA);
  if (antes !== foto()) throw new ErrorDeAxiom("esquema", "La actualización no conservó todos los datos. No se cambió nada.");
  if (habia > 0)
    b.runSync("INSERT INTO historial(orden,datos,instante,tipo,origen) VALUES(?,?,?,'migracion','sistema')", "migracion:7", JSON.stringify({ tipo: "migracion", de: 6, a: 7 }), ahora);
}

const MIGRACIONES: Record<number, (b: Base, ahora: string) => void> = {
  1: (b) => b.execSync(ESQUEMA_DEL_PILOTO),
  2: ampliar,
  3: agregarHabitos,
  4: agregarDiasYClase,
  5: agregarCuidados,
  6: agregarClaseDeFicha,
  7: agregarBiblioteca,
};

export const versionDe = (b: Base): number => b.getAllSync<{ user_version: number }>("PRAGMA user_version")[0]?.user_version ?? 0;

const tablasDe = (b: Base): string[] =>
  b.getAllSync<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").map((t) => t.name);

/** El piloto no numeró su esquema. Se reconoce por sus cuatro tablas y sus columnas exactas antes de darlo por conocido. */
function esElPiloto(b: Base): boolean {
  const tablas = tablasDe(b);
  if (tablas.join() !== Object.keys(COLUMNAS_DEL_PILOTO).sort().join()) return false;
  return tablas.every(
    (t) => b.getAllSync<{ name: string }>(`PRAGMA table_info(${t})`).map((c) => c.name).join() === COLUMNAS_DEL_PILOTO[t]!.join(),
  );
}

export interface ResultadoDePreparar {
  /** Versión con la que se encontró la base. 0 = recién creada. */
  de: number;
  a: number;
}

/**
 * Deja la base en la versión vigente sin perder datos. Cada migración es una transacción: o se aplica completa o no cambia nada,
 * así que una actualización interrumpida se puede repetir. Nunca crea una base vacía encima de una que no reconoce.
 */
export function preparar(b: Base, ahora: string = new Date().toISOString().slice(0, 19) + "Z"): ResultadoDePreparar {
  b.execSync("PRAGMA foreign_keys=ON;");
  let de = versionDe(b);
  if (de > VERSION_DEL_ESQUEMA)
    throw new ErrorDeAxiom("esquema", "Estos datos son de una versión más nueva de Nemi. Instala la versión más reciente.");
  if (de === 0 && tablasDe(b).length > 0) {
    if (!esElPiloto(b)) throw new ErrorDeAxiom("esquema", "No reconozco estos datos. No se cambió nada.");
    de = 1;
  }
  for (let n = de + 1; n <= VERSION_DEL_ESQUEMA; n++)
    b.withTransactionSync(() => {
      MIGRACIONES[n]!(b, ahora);
      b.execSync(`PRAGMA user_version=${n};`);
    });
  return { de, a: VERSION_DEL_ESQUEMA };
}
