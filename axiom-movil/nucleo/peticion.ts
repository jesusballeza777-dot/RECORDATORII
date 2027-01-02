// Cómo se le escribe a Claude y cómo se lee lo que contesta. Regla pura: arma el cuerpo y las cabeceras, y traduce la
// respuesta (o el error) a algo que el director entiende. Aquí no hay red: la red vive en nativo/claude.ts.
// La llave nunca pasa por aquí como dato guardado: se recibe, se pone en la cabecera y no se registra en ningún lado.
import type { Bloque, Contestacion, Llamada, MotivoDeFalla } from "./orquesta.ts";
import type { Uso } from "./modelos.ts";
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
 * `flujo` pide la respuesta por partes, para enseñarla mientras llega.
 *
 * (0.14.0) Las instrucciones van en dos pedazos: lo fijo, marcado para que la API lo guarde en su memoria de corto plazo
 * (junto con las herramientas, que van antes), y lo del momento (día y hora) después, sin marca. Releer lo guardado
 * cuesta una fracción; si el texto fijo fuera más corto que el mínimo del modelo, la API simplemente no lo guarda.
 */
export function cuerpoDe(l: Llamada, minimo = false, flujo = false): Record<string, unknown> {
  const sistema = minimo || !l.momento ? [l.sistema, l.momento].filter(Boolean).join("\n\n") : [{ type: "text", text: l.sistema, cache_control: { type: "ephemeral" } }, { type: "text", text: l.momento }];
  return {
    model: l.modelo,
    max_tokens: l.salidaMaxima,
    system: sistema,
    messages: l.mensajes,
    ...(l.herramientas.length ? { tools: l.herramientas } : {}),
    ...(minimo ? {} : { output_config: { effort: l.esfuerzo } }),
    ...(conRespaldo(l.modelo) && !minimo ? { fallbacks: "default" } : {}),
    ...(flujo ? { stream: true } : {}),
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

/** Escribir en la memoria de corto plazo de la API cuesta un cuarto más que la entrada normal (con la duración de 5 minutos, la que usa Nemi). */
const RECARGO_POR_GUARDAR = 1.25;

const cuenta = (u: Record<string, unknown>): Uso => ({
  // Lo escrito en la memoria de la API se cuenta con su recargo, y lo leído de ella como entrada normal aunque cueste
  // una fracción: la cuenta de Nemi puede salir de más, nunca de menos.
  entrada: entero(u.input_tokens) + Math.ceil(entero(u.cache_creation_input_tokens) * RECARGO_POR_GUARDAR) + entero(u.cache_read_input_tokens),
  salida: entero(u.output_tokens),
});

/**
 * Lo que se cobra de una respuesta. Si contestó un modelo de respaldo, la API detalla cada intento en `iterations` y el
 * total de arriba solo cubre el último: se toma lo mayor de las dos cuentas.
 */
export function usoDeLaRespuesta(usage: unknown): Uso {
  const u = esObjeto(usage) ? usage : {};
  const arriba = cuenta(u);
  const intentos = Array.isArray(u.iterations) ? u.iterations.filter(esObjeto).map(cuenta) : [];
  const suma = intentos.reduce<Uso>((s, x) => ({ entrada: s.entrada + x.entrada, salida: s.salida + x.salida }), { entrada: 0, salida: 0 });
  return { entrada: Math.max(arriba.entrada, suma.entrada), salida: Math.max(arriba.salida, suma.salida) };
}

/**
 * Los bloques que se le regresan a Claude cuando pidió usar una herramienta. Casi siempre son todos, tal cual (el
 * razonamiento incluido, con su firma). La excepción: si a media respuesta contestó un modelo de respaldo, la API deja un
 * bloque «fallback» de frontera, y de lo que hay ANTES de la última frontera solo se regresa el texto; la frontera se
 * queda en su lugar y lo de después va completo.
 */
export function bloquesParaRegresar(bloques: readonly Bloque[]): Bloque[] {
  let frontera = -1;
  bloques.forEach((b, i) => {
    if (b.type === "fallback") frontera = i;
  });
  return bloques.filter((b, i) => i >= frontera || b.type === "text" || b.type === "fallback");
}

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
  return { ok: true, bloques, paro: typeof cuerpo.stop_reason === "string" ? cuerpo.stop_reason : "end_turn", uso: usoDeLaRespuesta(uso) };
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
