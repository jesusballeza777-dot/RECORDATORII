// El cofre: cifra un texto con una contraseña y lo deja como un archivo de texto que se puede guardar donde sea.
// Regla pura: no conoce archivos, teléfono ni pantalla; recibe los bytes al azar y la fecha.
//
// Formato abierto, hecho solo con piezas estándar, para que el respaldo nunca dependa de AXIOM:
//   contraseña → scrypt (N, r, p, sal) → llave de 32 bytes → AES-256-GCM (nonce de 12 bytes) sobre el texto en UTF-8.
// La cabecera viaja a la vista y también va autenticada: si alguien la cambia, el archivo ya no abre.
// El mismo código corre en el teléfono, en la vista previa y en las pruebas.
import { gcm } from "@noble/ciphers/aes.js";
import { scryptAsync } from "@noble/hashes/scrypt.js";

export const FORMATO = "axiom-respaldo";
export const VERSION_DEL_FORMATO = 1;
/**
 * Costo de convertir la contraseña en llave. N=32768 usa 32 MB y tarda unos segundos en un teléfono: lo bastante caro
 * para que adivinar contraseñas a montones no sea práctico. Va escrito en cada archivo, así se puede subir después.
 */
export const COSTO = { N: 32768, r: 8, p: 1 } as const;
export const CLAVE_MINIMA = 8;

export type FalloDeCofre =
  | "formato" // no es un respaldo de AXIOM o está incompleto
  | "version" // lo hizo una versión más nueva
  | "clave" // la contraseña no abre (o el archivo cambió: no se pueden distinguir)
  | "clave_corta";

const MENSAJE: Record<FalloDeCofre, string> = {
  formato: "Ese archivo no es un respaldo de AXIOM o está incompleto.",
  version: "Este respaldo lo hizo una versión más nueva de AXIOM. Actualiza la app para abrirlo.",
  clave: "La contraseña no abre este respaldo, o el archivo está dañado.",
  clave_corta: `La contraseña necesita al menos ${CLAVE_MINIMA} letras o números.`,
};

export class ErrorDeCofre extends Error {
  codigo: FalloDeCofre;
  constructor(codigo: FalloDeCofre) {
    super(MENSAJE[codigo]);
    this.name = "ErrorDeCofre";
    this.codigo = codigo;
  }
}

export const esErrorDeCofre = (e: unknown): e is ErrorDeCofre => e instanceof ErrorDeCofre;

// --- Texto ↔ bytes, sin depender de lo que traiga cada motor de JavaScript ---

export function aUtf8(texto: string): Uint8Array {
  const salida = new Uint8Array(texto.length * 3);
  let n = 0;
  for (let i = 0; i < texto.length; i++) {
    let c = texto.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < texto.length) {
      const baja = texto.charCodeAt(i + 1);
      if (baja >= 0xdc00 && baja <= 0xdfff) {
        c = 0x10000 + ((c - 0xd800) << 10) + (baja - 0xdc00);
        i++;
      }
    }
    if (c >= 0xd800 && c <= 0xdfff) c = 0xfffd; // media pareja suelta: no existe como letra
    if (c < 0x80) salida[n++] = c;
    else if (c < 0x800) {
      salida[n++] = 0xc0 | (c >> 6);
      salida[n++] = 0x80 | (c & 63);
    } else if (c < 0x10000) {
      salida[n++] = 0xe0 | (c >> 12);
      salida[n++] = 0x80 | ((c >> 6) & 63);
      salida[n++] = 0x80 | (c & 63);
    } else {
      salida[n++] = 0xf0 | (c >> 18);
      salida[n++] = 0x80 | ((c >> 12) & 63);
      salida[n++] = 0x80 | ((c >> 6) & 63);
      salida[n++] = 0x80 | (c & 63);
    }
  }
  return salida.slice(0, n);
}

export function deUtf8(b: Uint8Array): string {
  const trozos: string[] = [];
  let unidades: number[] = [];
  for (let i = 0; i < b.length; ) {
    const a = b[i++]!;
    let c: number;
    if (a < 0x80) c = a;
    else if (a < 0xe0) c = ((a & 31) << 6) | (b[i++]! & 63);
    else if (a < 0xf0) c = ((a & 15) << 12) | ((b[i++]! & 63) << 6) | (b[i++]! & 63);
    else c = ((a & 7) << 18) | ((b[i++]! & 63) << 12) | ((b[i++]! & 63) << 6) | (b[i++]! & 63);
    if (c < 0x10000) unidades.push(c);
    else {
      c -= 0x10000;
      unidades.push(0xd800 + (c >> 10), 0xdc00 + (c & 1023));
    }
    if (unidades.length >= 8192) {
      trozos.push(String.fromCharCode(...unidades));
      unidades = [];
    }
  }
  trozos.push(String.fromCharCode(...unidades));
  return trozos.join("");
}

const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function aBase64(b: Uint8Array): string {
  const trozos: string[] = [];
  let t = "";
  for (let i = 0; i < b.length; i += 3) {
    const x = (b[i]! << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    t += ABC[x >> 18]! + ABC[(x >> 12) & 63]! + (i + 1 < b.length ? ABC[(x >> 6) & 63]! : "=") + (i + 2 < b.length ? ABC[x & 63]! : "=");
    if (t.length >= 8192) {
      trozos.push(t);
      t = "";
    }
  }
  trozos.push(t);
  return trozos.join("");
}

export function deBase64(t: string): Uint8Array {
  if (typeof t !== "string" || t.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(t)) throw new ErrorDeCofre("formato");
  const relleno = t.endsWith("==") ? 2 : t.endsWith("=") ? 1 : 0;
  const salida = new Uint8Array((t.length / 4) * 3 - relleno);
  let n = 0;
  for (let i = 0; i < t.length; i += 4) {
    const x = (ABC.indexOf(t[i]!) << 18) | (ABC.indexOf(t[i + 1]!) << 12) | ((ABC.indexOf(t[i + 2]!) & 63) << 6) | (ABC.indexOf(t[i + 3]!) & 63);
    if (n < salida.length) salida[n++] = x >> 16;
    if (n < salida.length) salida[n++] = (x >> 8) & 255;
    if (n < salida.length) salida[n++] = x & 255;
  }
  return salida;
}

// --- El sobre ---

/** Lo que se lee de un respaldo sin abrirlo. */
export interface Sobre {
  formato: typeof FORMATO;
  version: number;
  /** Cuándo se hizo. Va a la vista para poder decirlo antes de pedir la contraseña. */
  creado: string;
  kdf: { nombre: "scrypt"; N: number; r: number; p: number; sal: string };
  cifrado: { nombre: "AES-256-GCM"; nonce: string };
  datos: string;
}

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const entero = (x: unknown, min: number, max: number): x is number => typeof x === "number" && Number.isInteger(x) && x >= min && x <= max;

/** Lee la cabecera y comprueba que sea un respaldo de AXIOM con valores razonables. No pide la contraseña. */
export function leerSobre(archivo: string): Sobre {
  let x: unknown;
  try {
    x = JSON.parse(archivo);
  } catch {
    throw new ErrorDeCofre("formato");
  }
  if (!esObjeto(x) || x.formato !== FORMATO || !entero(x.version, 1, 1_000_000)) throw new ErrorDeCofre("formato");
  if (x.version > VERSION_DEL_FORMATO) throw new ErrorDeCofre("version");
  const { kdf, cifrado } = x;
  if (typeof x.creado !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(x.creado) || typeof x.datos !== "string" || !esObjeto(kdf) || !esObjeto(cifrado)) throw new ErrorDeCofre("formato");
  // Los costos tienen tope: un archivo armado a propósito no puede pedir memoria o tiempo sin fin.
  if (kdf.nombre !== "scrypt" || !entero(kdf.N, 1024, 131072) || (kdf.N & (kdf.N - 1)) !== 0 || !entero(kdf.r, 1, 16) || !entero(kdf.p, 1, 4) || typeof kdf.sal !== "string") throw new ErrorDeCofre("formato");
  if (cifrado.nombre !== "AES-256-GCM" || typeof cifrado.nonce !== "string") throw new ErrorDeCofre("formato");
  const sal = deBase64(kdf.sal);
  if (sal.length < 16 || sal.length > 64 || deBase64(cifrado.nonce).length !== 12 || x.datos.length < 24) throw new ErrorDeCofre("formato");
  return {
    formato: FORMATO,
    version: x.version,
    creado: x.creado,
    kdf: { nombre: "scrypt", N: kdf.N, r: kdf.r, p: kdf.p, sal: kdf.sal },
    cifrado: { nombre: "AES-256-GCM", nonce: cifrado.nonce },
    datos: x.datos,
  };
}

/** Lo que va autenticado junto con los datos: toda la cabecera, en un orden fijo. */
const sello = (s: Omit<Sobre, "datos">): Uint8Array =>
  aUtf8([s.formato, s.version, s.creado, s.kdf.nombre, s.kdf.N, s.kdf.r, s.kdf.p, s.kdf.sal, s.cifrado.nombre, s.cifrado.nonce].join("|"));

/** La contraseña tal como se usa: sin espacios en las orillas (los pone el teclado) y con los acentos en una sola forma. */
const normal = (clave: string): string => clave.normalize("NFC").trim();

export const claveSuficiente = (clave: string): boolean => Array.from(normal(clave)).length >= CLAVE_MINIMA;

type Avance = (fraccion: number) => void;

async function llaveDe(clave: string, k: Sobre["kdf"], alAvanzar?: Avance): Promise<Uint8Array> {
  let ultimo = -1;
  return scryptAsync(aUtf8(normal(clave)), deBase64(k.sal), {
    N: k.N,
    r: k.r,
    p: k.p,
    dkLen: 32,
    asyncTick: 25, // suelta el hilo cada 25 ms: la pantalla sigue viva mientras calcula
    onProgress: (f: number) => {
      const paso = Math.floor(f * 20);
      if (paso !== ultimo) {
        ultimo = paso;
        alAvanzar?.(f);
      }
    },
  });
}

/**
 * Cifra `texto` con la contraseña. `azar(n)` entrega n bytes al azar del sistema (16 para la sal y 12 para el nonce).
 * Devuelve el archivo completo, listo para guardarse.
 */
export async function cerrar(texto: string, clave: string, azar: (n: number) => Uint8Array, creado: string, alAvanzar?: Avance): Promise<string> {
  if (!claveSuficiente(clave)) throw new ErrorDeCofre("clave_corta");
  const sal = azar(16);
  const nonce = azar(12);
  if (!(sal instanceof Uint8Array) || sal.length !== 16 || !(nonce instanceof Uint8Array) || nonce.length !== 12) throw new Error("El sistema no entregó bytes al azar.");
  const cabecera: Omit<Sobre, "datos"> = {
    formato: FORMATO,
    version: VERSION_DEL_FORMATO,
    creado,
    kdf: { nombre: "scrypt", ...COSTO, sal: aBase64(sal) },
    cifrado: { nombre: "AES-256-GCM", nonce: aBase64(nonce) },
  };
  const llave = await llaveDe(clave, cabecera.kdf, alAvanzar);
  const datos = gcm(llave, nonce, sello(cabecera)).encrypt(aUtf8(texto));
  llave.fill(0);
  const sobre: Sobre = { ...cabecera, datos: aBase64(datos) };
  return JSON.stringify(sobre);
}

/** Abre un respaldo. Con otra contraseña, o con un solo byte cambiado, no devuelve nada: lanza ErrorDeCofre("clave"). */
export async function abrir(archivo: string, clave: string, alAvanzar?: Avance): Promise<{ texto: string; creado: string }> {
  const sobre = leerSobre(archivo);
  const { datos, ...cabecera } = sobre;
  const cifrado = deBase64(datos);
  const llave = await llaveDe(clave, sobre.kdf, alAvanzar);
  try {
    return { texto: deUtf8(gcm(llave, deBase64(sobre.cifrado.nonce), sello(cabecera)).decrypt(cifrado)), creado: sobre.creado };
  } catch {
    throw new ErrorDeCofre("clave");
  } finally {
    llave.fill(0);
  }
}
