// Qué modelo de Claude contesta cada cosa y cuánto cuesta. Regla pura.
// El dinero se cuenta en millonésimas de dólar, enteras: así una respuesta de centavo y medio no se pierde en redondeos
// y el tope del mes se puede sumar sin decimales.
// Precios comprobados el 1 de enero de 2027 (dólares por millón de tokens). Si cambian, se cambian aquí y en su prueba.
// Desde la 0.15.0, por decisión del dueño, TODO lo que Nemi le pide a Claude va con el modelo chico (Haiku): es el más
// económico. Los otros dos siguen en la tabla de precios solo para poder leer cuentas viejas de la actividad.

export type Modelo = "claude-haiku-5-5" | "claude-sonnet-5-6" | "claude-opus-5-6";

/** Millonésimas de dólar por token, de entrada y de salida. */
export const PRECIOS: Record<Modelo, { entrada: number; salida: number }> = {
  "claude-haiku-5-5": { entrada: 0.1, salida: 0.5 },
  "claude-sonnet-5-6": { entrada: 2, salida: 10 },
  "claude-opus-5-6": { entrada: 4, salida: 20 },
};

export const NOMBRE_DE_MODELO: Record<Modelo, string> = { "claude-haiku-5-5": "Claude Haiku", "claude-sonnet-5-6": "Claude Sonnet", "claude-opus-5-6": "Claude Opus" };

export type Preferencia = "automatico" | "rapido" | "capaz";
/** Para qué se llama: platicar, contestar con lo guardado, trabajar un papel entero, o leer una foto o un PDF. */
export type Tarea = "platica" | "pregunta" | "papel" | "leer";
export type Esfuerzo = "low" | "medium" | "high";

/** El único modelo que usa Nemi. */
export const MODELO_DE_NEMI: Modelo = "claude-haiku-5-5";

/**
 * Siempre el modelo chico, para cualquier tarea. La preferencia guardada de versiones anteriores («automático»,
 * «económico», «el más capaz») ya no cambia nada: el dueño pidió que todo vaya por Haiku para que sea económico.
 */
export function modeloPara(_tarea: Tarea, _preferencia?: Preferencia): Modelo {
  return MODELO_DE_NEMI;
}

export const esfuerzoPara = (tarea: Tarea): Esfuerzo => (tarea === "papel" || tarea === "leer" ? "medium" : "low");
/** Tope de tokens de salida (incluye lo que el modelo piensa antes de contestar). */
export const salidaMaximaPara = (tarea: Tarea): number => (tarea === "leer" ? 16_000 : tarea === "papel" ? 4_000 : 2_000);

export interface Uso {
  entrada: number;
  salida: number;
}

/** El modelo chico tiene dos tarifas: la de la tabla hasta 100 mil tokens de entrada, y cinco veces más de ahí en adelante. */
export const ENTRADA_LARGA = 100_000;
const RECARGO_DE_ENTRADA_LARGA = 5;

/** Lo que costó una llamada, en millonésimas de dólar, redondeado hacia arriba (nunca se cobra de menos en la cuenta). */
export function costoEnMicros(modelo: Modelo, uso: Uso): number {
  const base = PRECIOS[modelo];
  const veces = modelo === "claude-haiku-5-5" && uso.entrada > ENTRADA_LARGA ? RECARGO_DE_ENTRADA_LARGA : 1;
  const p = { entrada: base.entrada * veces, salida: base.salida * veces };
  return Math.ceil(Math.max(0, uso.entrada) * p.entrada + Math.max(0, uso.salida) * p.salida);
}

// --- Topes ---

/** Kora: una sola pregunta no puede gastar más de cinco centavos de dólar, dar más de seis vueltas ni tardar más de 45 segundos. */
export const TOPE_POR_RESPUESTA = 50_000;
export const VUELTAS_MAXIMAS = 6;
export const TIEMPO_MAXIMO_MS = 45_000;
/** Leer un papel es una sola llamada más pesada: hasta cuarenta centavos y dos minutos. */
export const TOPE_POR_LECTURA = 400_000;
export const TIEMPO_DE_LECTURA_MS = 120_000;

/** De centavos de dólar (como se guarda el tope del mes) a millonésimas. */
export const microsDeCentavos = (centavos: number): number => Math.max(0, Math.round(centavos)) * 10_000;

/** «$0.0042 USD», «$0.31 USD», «$3.00 USD». Con menos de un centavo se enseñan cuatro decimales para que no parezca cero. */
export function textoDeMicros(micros: number): string {
  const dolares = Math.max(0, micros) / 1_000_000;
  if (micros <= 0) return "$0.00 USD";
  return `$${dolares < 0.01 ? dolares.toFixed(4) : dolares.toFixed(2)} USD`;
}

/** Qué parte del tope del mes va gastada, de 0 a 100. Sin tope (0) no hay porcentaje. */
export const porcentajeDelTope = (gastado: number, topeEnCentavos: number): number | null => (topeEnCentavos > 0 ? Math.min(100, Math.round((gastado / microsDeCentavos(topeEnCentavos)) * 100)) : null);

/**
 * Un cálculo aproximado de lo que costará mandar algo, para decírselo a la persona ANTES de que salga del teléfono.
 * Un token son, más o menos, tres letras y media en español; una página de PDF o una foto, unos 2,500 tokens.
 */
export function costoEstimado(modelo: Modelo, x: { letras?: number; paginas?: number; salida?: number }): number {
  const entrada = Math.ceil((x.letras ?? 0) / 3.5) + (x.paginas ?? 0) * 2_500 + 800;
  return costoEnMicros(modelo, { entrada, salida: x.salida ?? 700 });
}
