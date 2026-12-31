// Abrir la base cifrada. Aquí vive la decisión (qué hacer en cada caso); los archivos, la llave y SQLite llegan por
// puertos, para que la misma lógica se pruebe en Node y corra en el teléfono (nativo/base.ts).
//
// Reglas:
//  - La llave se aplica antes que cualquier otra cosa y se comprueba que el cifrado exista de verdad: sin SQLCipher
//    en el binario, «PRAGMA key» no da error y la base quedaría en claro.
//  - Si hay base y falta la llave, NO se crea otra base ni otra llave. Se devuelve «recuperar».
//  - Antes de actualizar la estructura se guarda una copia cifrada y se comprueba que abre.
import type { Base } from "./base.ts";
import { preparar, versionDe, VERSION_DEL_ESQUEMA } from "./migraciones.ts";

/** El archivo de la base desde la 0.7.0. El del piloto («personal-piloto-v1.db») no se reutiliza. */
export const ARCHIVO_DE_LA_BASE = "axiom.db";
/** 32 bytes en hexadecimal: la forma en que SQLCipher recibe una llave ya derivada. */
export const FORMA_DE_LA_LLAVE = /^[0-9a-f]{64}$/;

export interface BaseAbierta extends Base {
  closeSync(): void;
}

export interface Puertos<B extends BaseAbierta> {
  /** ¿Existe ya ese archivo de base? Preguntar no debe crearlo. */
  existe(nombre: string): boolean;
  /** Abre (o crea) el archivo. Todavía sin llave. */
  abrir(nombre: string): B;
  /** Quita un archivo de base que esta misma apertura acaba de crear vacío. Nunca se llama con datos. */
  quitarVacia(nombre: string): void;
  /** Copia completa de `origen` en otro archivo, cifrada con la misma llave. Devuelve la copia ya cerrada. */
  copiar(origen: B, nombre: string, llave: string): void;
  llave: {
    /** La llave guardada, o null si no hay. */
    leer(): string | null;
    /** Genera una llave nueva, la guarda y la devuelve. */
    crear(): string;
  };
}

export type MotivoDeRecuperar =
  | "falta_llave" // hay base pero el almacén seguro ya no tiene su llave
  | "no_abre" // hay base y hay llave, pero esa llave no la abre (o el archivo está dañado)
  | "sin_cifrado"; // esta instalación no trae SQLCipher: no se guarda nada en claro

export type Apertura<B extends BaseAbierta> =
  | { tipo: "lista"; base: B; cifrado: string; nueva: boolean; de: number; a: number; copia: string | null }
  | { tipo: "recuperar"; motivo: MotivoDeRecuperar };

/** Aplica la llave. Debe ser lo primero que se le dice a la base. */
export function desbloquear(b: Base, llave: string): void {
  if (!FORMA_DE_LA_LLAVE.test(llave)) throw new Error("La llave de la base no tiene la forma esperada.");
  b.execSync(`PRAGMA key = "x'${llave}'";`);
}

/** La versión de SQLCipher, o "" si el binario no lo trae. */
export function versionDelCifrado(b: Base): string {
  const fila = b.getAllSync<{ cipher_version?: string }>("PRAGMA cipher_version;")[0];
  return typeof fila?.cipher_version === "string" ? fila.cipher_version.trim() : "";
}

const lee = (b: Base): boolean => {
  try {
    b.getAllSync("SELECT COUNT(*) n FROM sqlite_master;");
    return true;
  } catch {
    return false;
  }
};

const cuenta = (b: Base, tabla: string): number => b.getAllSync<{ n: number }>(`SELECT COUNT(*) n FROM ${tabla};`)[0]?.n ?? -1;
const tieneFichas = (b: Base): boolean =>
  (b.getAllSync<{ n: number }>("SELECT COUNT(*) n FROM sqlite_master WHERE type='table' AND name='ficha';")[0]?.n ?? 0) === 1;

/** Nombre de la copia que se guarda antes de pasar a una estructura nueva. */
export const nombreDeCopia = (de: number, a: number): string => `axiom-antes-de-v${a}-desde-v${de}.db`;

export function abrirCifrada<B extends BaseAbierta>(p: Puertos<B>, ahora: string, archivo: string = ARCHIVO_DE_LA_BASE): Apertura<B> {
  const habia = p.existe(archivo);
  let llave = p.llave.leer();
  if (llave !== null && !FORMA_DE_LA_LLAVE.test(llave)) llave = null;
  if (habia && llave === null) return { tipo: "recuperar", motivo: "falta_llave" };
  if (llave === null) llave = p.llave.crear();

  const b = p.abrir(archivo);
  let lista = false;
  try {
    desbloquear(b, llave);
    const cifrado = versionDelCifrado(b);
    if (!cifrado) {
      b.closeSync();
      lista = true; // ya se cerró; que el `finally` no lo repita
      if (!habia) p.quitarVacia(archivo);
      return { tipo: "recuperar", motivo: "sin_cifrado" };
    }
    if (!lee(b)) {
      b.closeSync();
      lista = true;
      return { tipo: "recuperar", motivo: "no_abre" };
    }
    b.execSync("PRAGMA foreign_keys=ON;");

    const de = versionDe(b);
    let copia: string | null = null;
    if (tieneFichas(b) && de < VERSION_DEL_ESQUEMA) {
      copia = nombreDeCopia(de, VERSION_DEL_ESQUEMA);
      p.copiar(b, copia, llave);
      // La copia tiene que abrir con la misma llave y traer lo mismo. Si no, no se actualiza nada.
      const c = p.abrir(copia);
      try {
        desbloquear(c, llave);
        if (!lee(c) || cuenta(c, "ficha") !== cuenta(b, "ficha") || cuenta(c, "historial") !== cuenta(b, "historial"))
          throw new Error("La copia de seguridad no se pudo comprobar. No se actualizó nada.");
      } finally {
        c.closeSync();
      }
    }
    const r = preparar(b, ahora);
    lista = true;
    return { tipo: "lista", base: b, cifrado, nueva: !habia, de: r.de, a: r.a, copia };
  } finally {
    if (!lista) b.closeSync();
  }
}
