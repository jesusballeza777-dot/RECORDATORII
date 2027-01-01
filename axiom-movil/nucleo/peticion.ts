// Cómo se le escribe a Claude y cómo se lee lo que contesta. Regla pura: arma el cuerpo y las cabeceras, y traduce la
// respuesta (o el error) a algo que el director entiende. Aquí no hay red: la red vive en nativo/claude.ts.
// La llave nunca pasa por aquí como dato guardado: se recibe, se pone en la cabecera y no se registra en ningún lado.
import type { Bloque, Contestacion, Llamada, MotivoDeFalla } from "./orquesta.ts";
import { INSTRUCCIONES_DE_LECTURA, PETICION_DE_LECTURA } from "./instrucciones.ts";
import { esfuerzoPara, salidaMaximaPara, type Modelo } from "./modelos.ts";

export const DIRECCION_DE_CLAUDE = "https://api.anthropic.com/v1/messages";
export const VERSION_DE_LA_API = "2026-10-21";
/** Si el modelo se niega por seguridad, Anthropic puede contestar con otro. Solo existe para los modelos medianos y grandes. */
const RESPALDO_DE_NEGATIVA = "server-side-fallback-2026-07-01";
const conRespaldo = (modelo: Modelo): boolean => modelo !== "claude-haiku-5-5";

/** La forma de una llave de la consola de Claude. No dice si funciona: solo evita guardar algo que no lo es. */
export const FORMA_DE_LLAVE_DE_CLAUDE = /^sk-ant-[A-Za-z0-9_-]{20,300}$/;
/** Para enseñarla sin enseñarla: «sk-ant-…a1B2». */
export const llaveDisfrazada = (llave: string): string => `sk-ant-…${llave.slice(-4)}`;

export function cabecerasDe(llave: string, modelo: Modelo, minimo = false): Record<string, string> {
  return {
    "content-type": "application/json",
    "x-api-key": llave,
    "anthropic-version": VERSION_DE_LA_API,
    ...(conRespaldo(modelo) && !minimo ? { "anthropic-beta": RESPALDO_DE_NEGATIVA } : {}),
  };
}

/**
 * El cuerpo de una pregunta. Sin temperatura ni parecidos (esta versión de la API los rechaza) y sin forzar herramientas.
 * `minimo` quita lo opcional: se usa una sola vez si la API rechaza el cuerpo completo.
 */
export function cuerpoDe(l: Llamada, minimo = false): Record<string, unknown> {
  return {
    model: l.modelo,
    max_tokens: l.salidaMaxima,
    system: l.sistema,
    messages: l.mensajes,
    ...(l.herramientas.length ? { tools: l.herramientas } : {}),
    ...(minimo ? {} : { output_config: { effort: l.esfuerzo } }),
    ...(conRespaldo(l.modelo) && !minimo ? { fallbacks: "default" } : {}),
  };
}

export type ClaseDeArchivo = "pdf" | "foto";
export interface ArchivoParaLeer {
  clase: ClaseDeArchivo;
  /** image/jpeg, image/png, image/webp o application/pdf. */
  tipo: string;
  base64: string;
}

/** El cuerpo para copiar a texto un PDF o una foto. El documento va antes de la petición, como pide la API. */
export function cuerpoDeLectura(modelo: Modelo, archivo: ArchivoParaLeer, minimo = false): Record<string, unknown> {
  const documento: Bloque =
    archivo.clase === "pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: archivo.base64 } }
      : { type: "image", source: { type: "base64", media_type: archivo.tipo, data: archivo.base64 } };
  return {
    model: modelo,
    max_tokens: salidaMaximaPara("leer"),
    system: INSTRUCCIONES_DE_LECTURA,
    messages: [{ role: "user", content: [documento, { type: "text", text: PETICION_DE_LECTURA }] }],
    ...(minimo ? {} : { output_config: { effort: esfuerzoPara("leer") } }),
    ...(conRespaldo(modelo) && !minimo ? { fallbacks: "default" } : {}),
  };
}

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const entero = (x: unknown): number => (typeof x === "number" && Number.isFinite(x) && x > 0 ? Math.round(x) : 0);

const MOTIVO_POR_ESTADO: Record<number, MotivoDeFalla> = { 400: "pedido", 401: "llave", 402: "saldo", 403: "permiso", 404: "pedido", 408: "tiempo", 413: "grande", 429: "limite", 500: "saturado", 502: "saturado", 503: "saturado", 504: "tiempo", 529: "saturado" };

/**
 * Traduce lo que contestó la API. `estado` es el número de HTTP y `cuerpo` lo que vino, ya leído como JSON (o null).
 * De un error solo se conserva su clase («authentication_error»): nunca el texto, que podría repetir parte de lo enviado.
 */
export function leerContestacion(estado: number, cuerpo: unknown): Contestacion {
  if (estado < 200 || estado >= 300) {
    const clase = esObjeto(cuerpo) && esObjeto(cuerpo.error) && typeof cuerpo.error.type === "string" ? cuerpo.error.type.slice(0, 40) : undefined;
    const porClase: Record<string, MotivoDeFalla> = { authentication_error: "llave", billing_error: "saldo", permission_error: "permiso", request_too_large: "grande", rate_limit_error: "limite", overloaded_error: "saturado", timeout_error: "tiempo", invalid_request_error: "pedido", not_found_error: "pedido" };
    return { ok: false, motivo: (clase && porClase[clase]) || MOTIVO_POR_ESTADO[estado] || (estado >= 500 ? "saturado" : "otro"), detalle: clase };
  }
  if (!esObjeto(cuerpo) || !Array.isArray(cuerpo.content)) return { ok: false, motivo: "otro", detalle: "respuesta_rara" };
  const bloques = cuerpo.content.filter((b): b is Bloque => esObjeto(b) && typeof b.type === "string");
  const uso = esObjeto(cuerpo.usage) ? cuerpo.usage : {};
  return {
    ok: true,
    bloques,
    paro: typeof cuerpo.stop_reason === "string" ? cuerpo.stop_reason : "end_turn",
    // Lo leído de la memoria de la API y lo escrito en ella también se cobra: se cuenta todo como entrada (de más, nunca de menos).
    uso: { entrada: entero(uso.input_tokens) + entero(uso.cache_creation_input_tokens) + entero(uso.cache_read_input_tokens), salida: entero(uso.output_tokens) },
  };
}

/** El texto de una contestación, ya junto. */
export const textoDe = (bloques: readonly Bloque[]): string =>
  bloques
    .filter((b): b is { type: "text"; text: string } => b.type === "text" && typeof (b as { text?: unknown }).text === "string")
    .map((b) => b.text)
    .join("\n")
    .trim();

/** Tamaños máximos de lo que se manda a leer, en bytes del archivo original. */
export const MAXIMO_DE_PDF = 12 * 1024 * 1024;
export const MAXIMO_DE_FOTO = 4 * 1024 * 1024;
/** El lado largo al que se achica una foto antes de mandarla: suficiente para leer letra chica. */
export const LADO_DE_FOTO = 1568;
