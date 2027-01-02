// Respaldo: saca todo lo guardado como un solo texto y lo vuelve a poner. Es uno de los escritores permitidos fuera de
// las órdenes de negocio (junto con las migraciones). Restaurar es todo o nada: si algo no cuadra, no cambia nada.
import { ErrorDeAxiom, type Base, type Param } from "./base.ts";
import { VERSION_DEL_ESQUEMA, versionDe } from "./migraciones.ts";

/** En este orden se vuelven a escribir: primero lo que otras tablas señalan. */
export const TABLAS = ["meta", "ficha", "lectura", "historial", "aviso", "ajuste", "habito", "marca", "apunte", "cuidado", "papel", "trozo", "recuerdo", "olvido", "charla", "actividad"] as const;
/** Las tablas que traía un respaldo de la estructura 2 (versión 0.5.0). */
const TABLAS_DE_LA_2: readonly Tabla[] = ["meta", "ficha", "lectura", "historial", "aviso", "ajuste"];
/** Las de la 3 y la 4 (0.6.0 a 0.9.1): todavía sin los cuidados del compañero. */
const TABLAS_DE_LA_4: readonly Tabla[] = [...TABLAS_DE_LA_2, "habito", "marca", "apunte"];
/** Las de la 5 y la 6 (0.10.0 y 0.11.0): todavía sin la biblioteca ni el asistente. */
const TABLAS_DE_LA_6: readonly Tabla[] = [...TABLAS_DE_LA_4, "cuidado"];
export type Tabla = (typeof TABLAS)[number];
type Fila = Record<string, Param>;

/**
 * Ajustes que hablan de este teléfono y no viajan: el texto a medio escribir, el calendario elegido aquí, cuándo se
 * respaldó y (0.10.0) dónde quedó el compañero flotante en esta pantalla y cuántas veces se ha abierto la app aquí. Desde la
 * 0.13.0 tampoco viaja el respaldo automático (su carpeta es de este teléfono).
 */
const AJUSTES_DEL_TELEFONO: readonly string[] = ["borrador", "calendario", "ultimo_respaldo", "lugar_de_burbuja", "turno_de_mensaje", "claude", "permiso_de_claude", "respaldo_auto", "carpeta_de_respaldo", "intento_de_respaldo", "fallo_de_respaldo", "llegada"];

export interface Contenido {
  /** Versión de Nemi que hizo el respaldo. */
  app: string;
  /** Versión de la estructura de datos. */
  esquema: number;
  creado: string;
  zona: string;
  tablas: Record<Tabla, Fila[]>;
}

/** Lo que hay, dicho en números que una persona reconoce. */
export interface Cuenta {
  pendientes: number;
  hechos: number;
  cancelados: number;
  metas: number;
  avances: number;
  movimientos: number;
  habitos: number;
  notas: number;
  /** Desde la 0.12.0. Un respaldo anterior trae cero. */
  papeles: number;
  recuerdos: number;
}

const columnasDe = (b: Base, tabla: Tabla): string[] => b.getAllSync<{ name: string }>(`PRAGMA table_info(${tabla})`).map((c) => c.name);

/** Todo lo guardado, tal cual está. Solo lee. */
export function exportar(b: Base, ahora: string, zona: string, app: string): Contenido {
  const tablas = {} as Record<Tabla, Fila[]>;
  b.withTransactionSync(() => {
    for (const t of TABLAS) tablas[t] = b.getAllSync<Fila>(`SELECT * FROM ${t} ORDER BY rowid`);
  });
  tablas.ajuste = tablas.ajuste.filter((a) => !AJUSTES_DEL_TELEFONO.includes(String(a.clave)));
  return { app, esquema: versionDe(b), creado: ahora, zona, tablas };
}

const contar = (filas: readonly Fila[], cuales: (f: Fila) => boolean): number => filas.filter(cuales).length;

export function cuentaDe(c: Contenido): Cuenta {
  const f = c.tablas.ficha;
  return {
    pendientes: contar(f, (x) => !x.hecha && !x.cancelada),
    hechos: contar(f, (x) => !!x.hecha && !x.cancelada),
    cancelados: contar(f, (x) => !!x.cancelada),
    metas: c.tablas.meta.length,
    avances: contar(c.tablas.lectura, (x) => x.modo !== "anulada"),
    movimientos: c.tablas.historial.length,
    habitos: contar(c.tablas.habito, (x) => !x.archivado),
    notas: contar(c.tablas.apunte, (x) => !x.archivado),
    papeles: contar(c.tablas.papel, (x) => !x.archivado && !x.borrado),
    recuerdos: contar(c.tablas.recuerdo, (x) => !x.archivado && !x.borrado),
  };
}

export const estaVacia = (c: Cuenta): boolean => c.pendientes + c.hechos + c.cancelados + c.metas + c.avances + c.habitos + c.notas + c.papeles + c.recuerdos === 0;

const noSirve = (): never => {
  throw new ErrorDeAxiom("esquema", "El respaldo se abrió, pero su contenido no se reconoce. No se cambió nada.");
};

/** Convierte el texto de un respaldo ya abierto en su contenido, comprobando la forma antes de tocar nada. */
export function leerContenido(texto: string): Contenido {
  let x: unknown;
  try {
    x = JSON.parse(texto);
  } catch {
    return noSirve();
  }
  if (typeof x !== "object" || x === null || Array.isArray(x)) return noSirve();
  const c = x as Record<string, unknown>;
  if (typeof c.app !== "string" || typeof c.creado !== "string" || typeof c.zona !== "string" || typeof c.esquema !== "number" || !Number.isInteger(c.esquema)) return noSirve();
  if (c.esquema > VERSION_DEL_ESQUEMA) throw new ErrorDeAxiom("esquema", "Este respaldo es de una versión más nueva de Nemi. Actualiza la app para restaurarlo.");
  // Los respaldos nacieron con la estructura 2 (0.5.0). Uno de la 2, la 3, la 4 o la 5 se sube aquí a la vigente: lo nuevo llega vacío.
  if (c.esquema < 2) return noSirve();
  const esperadas: readonly Tabla[] = c.esquema === 2 ? TABLAS_DE_LA_2 : c.esquema < 5 ? TABLAS_DE_LA_4 : c.esquema < 7 ? TABLAS_DE_LA_6 : TABLAS;
  const t = c.tablas;
  if (typeof t !== "object" || t === null || Array.isArray(t)) return noSirve();
  const tablas = {} as Record<Tabla, Fila[]>;
  for (const nombre of TABLAS) {
    if (!esperadas.includes(nombre)) {
      tablas[nombre] = [];
      continue;
    }
    const filas = (t as Record<string, unknown>)[nombre];
    if (!Array.isArray(filas)) return noSirve();
    for (const fila of filas) {
      if (typeof fila !== "object" || fila === null || Array.isArray(fila)) return noSirve();
      for (const v of Object.values(fila as Record<string, unknown>)) if (v !== null && typeof v !== "string" && !(typeof v === "number" && Number.isFinite(v))) return noSirve();
    }
    tablas[nombre] = filas as Fila[];
  }
  if (Object.keys(t).some((k) => !(esperadas as readonly string[]).includes(k))) return noSirve();
  // En la 2 el historial no tenía las columnas de hábito y apunte: se agregan vacías, sin tocar lo demás.
  if (c.esquema === 2) tablas.historial = tablas.historial.map((h) => ("habito" in h || "apunte" in h ? h : { ...h, habito: null, apunte: null }));
  // Hasta la 3 el hábito no tenía días elegidos ni clase: se agregan vacíos.
  if (c.esquema < 4) tablas.habito = tablas.habito.map((h) => ("dias" in h || "clase" in h ? h : { ...h, dias: null, clase: null }));
  // Hasta la 5 el pendiente no guardaba su tipo elegido: llega vacío, y se sigue deduciendo del título.
  if (c.esquema < 6) tablas.ficha = tablas.ficha.map((f) => ("clase" in f ? f : { ...f, clase: null }));
  // Hasta la 6 el historial no señalaba papeles ni recuerdos: esas dos columnas llegan vacías.
  if (c.esquema < 7) tablas.historial = tablas.historial.map((h) => ("papel" in h || "recuerdo" in h ? h : { ...h, papel: null, recuerdo: null }));
  return { app: c.app, esquema: VERSION_DEL_ESQUEMA, creado: c.creado, zona: c.zona, tablas };
}

/**
 * Reemplaza todo lo guardado por el contenido de un respaldo, en una sola transacción. Si una fila no cumple las reglas
 * de la base, o queda un vínculo roto, se deshace completo y los datos siguen como estaban.
 * Deja anotado en el historial que hubo una restauración: el historial restaurado no se edita, se le agrega ese renglón.
 */
export function restaurar(b: Base, c: Contenido, ahora: string): void {
  if (c.esquema !== versionDe(b)) noSirve();
  const habia = cuentaDe(exportar(b, ahora, c.zona, c.app));
  const propios = b.getAllSync<Fila>("SELECT clave, valor FROM ajuste").filter((a) => AJUSTES_DEL_TELEFONO.includes(String(a.clave)));
  b.withTransactionSync(() => {
    // Dentro de la transacción los vínculos se comprueban al final: así no importa el orden en que se vacía y se llena.
    b.execSync("PRAGMA defer_foreign_keys=ON;");
    for (const t of [...TABLAS].reverse()) b.runSync(`DELETE FROM ${t}`);
    for (const t of TABLAS) {
      // Los nombres de columna salen de la base, nunca del archivo: un respaldo no puede meter SQL.
      const columnas = columnasDe(b, t);
      const poner = `INSERT INTO ${t}(${columnas.join(",")}) VALUES(${columnas.map(() => "?").join(",")})`;
      for (const fila of c.tablas[t]) {
        const dadas = Object.keys(fila);
        if (dadas.length !== columnas.length || dadas.some((k) => !columnas.includes(k))) noSirve();
        if (t === "ajuste" && AJUSTES_DEL_TELEFONO.includes(String(fila.clave))) continue;
        try {
          b.runSync(poner, ...columnas.map((k) => fila[k] ?? null));
        } catch {
          noSirve();
        }
      }
    }
    for (const a of propios) b.runSync("INSERT INTO ajuste(clave,valor) VALUES(?,?) ON CONFLICT(clave) DO UPDATE SET valor=excluded.valor", a.clave ?? null, a.valor ?? null);
    if (b.getAllSync("PRAGMA foreign_key_check").length) noSirve();
    // La misma regla que la base impone al modificar: una ficha no puede estar hecha y cancelada a la vez.
    if (b.getAllSync("SELECT 1 FROM ficha WHERE hecha=1 AND cancelada=1 LIMIT 1").length) noSirve();
    // Este teléfono todavía no tiene programado ningún aviso del respaldo: se dice así hasta que el teléfono confirme.
    b.runSync("UPDATE aviso SET estado='pendiente', error=NULL, intentos=0, actualizado=? WHERE vigente=1 AND estado IN ('programado','fallo')", ahora);
    b.runSync("UPDATE ficha SET canal='pendiente' WHERE hecha=0 AND cancelada=0 AND id IN (SELECT ficha FROM aviso WHERE vigente=1 AND estado='pendiente')");
    const hay = cuentaDe(c);
    let orden = `restauracion:${ahora}`;
    for (let n = 2; b.getAllSync("SELECT 1 FROM historial WHERE orden=?", orden).length; n++) orden = `restauracion:${ahora}#${n}`;
    b.runSync(
      "INSERT INTO historial(orden,datos,instante,tipo,origen) VALUES(?,?,?,'restauracion','sistema')",
      orden,
      JSON.stringify({ tipo: "restauracion", respaldoDe: c.creado, hechoCon: c.app, habia, hay }),
      ahora,
    );
  });
}
