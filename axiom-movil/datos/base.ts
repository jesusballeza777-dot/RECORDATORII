// Lo mínimo que AXIOM necesita de SQLite. En el teléfono lo cumple expo-sqlite; en las pruebas, node:sqlite.
export type Param = number | string | null;

export interface Base {
  execSync(s: string): void;
  runSync(s: string, ...p: Param[]): { changes: number };
  getAllSync<T>(s: string, ...p: Param[]): T[];
  withTransactionSync(fn: () => void): void;
}

export type CodigoDeError =
  | "repetida" // el mismo identificador de orden llegó con otros datos
  | "invalida" // falta un dato o no cumple una regla
  | "no_existe"
  | "cambio" // la ficha ya no está como la vio quien dio la orden
  | "conflicto" // otra pantalla cambió el mismo campo
  | "sin_base" // se quiso sumar a una meta que aún no tiene total
  | "esquema"; // la base no se reconoce o es de una versión más nueva

/** Un error que la pantalla puede explicar. El mensaje ya está en español y se puede mostrar tal cual. */
export class ErrorDeAxiom extends Error {
  codigo: CodigoDeError;
  detalle: unknown;
  constructor(codigo: CodigoDeError, mensaje: string, detalle?: unknown) {
    super(mensaje);
    this.name = "ErrorDeAxiom";
    this.codigo = codigo;
    this.detalle = detalle;
  }
}

export const esErrorDeAxiom = (e: unknown): e is ErrorDeAxiom => e instanceof ErrorDeAxiom;

/** Una ficha tal como está guardada. `hecha` y `cancelada` son 0 o 1, como en el piloto. */
export interface Ficha {
  id: string;
  titulo: string;
  dia: string;
  aviso: string | null;
  hecha: number;
  cancelada: number;
  meta: string | null;
  canal: string;
  version: number;
  origen: string;
  zona: string | null;
  paso: string | null;
  nota: string | null;
  creada: string | null;
  cerrada: string | null;
  cancelada_en: string | null;
  motivo: string | null;
  aviso_n: number;
}

export interface Meta {
  id: string;
  nombre: string;
  unidad: string;
  fin: number;
  corte: string;
  base: number;
  creada: string | null;
  /** Total vigente según sus lecturas. null = sin datos. */
  valor: number | null;
}

export type ModoDeLectura = "total" | "incremento" | "anulada";

export interface Lectura {
  id: number;
  meta: string;
  /** Total que quedó al registrarla. Es una foto de ese momento; el vigente sale de la serie completa. */
  valor: number;
  instante: string;
  modo: ModoDeLectura;
  /** Lo que se capturó: el total o el incremento. En lecturas del piloto es null y vale `valor`. */
  cantidad: number | null;
  orden: string | null;
  corrige: number | null;
  origen: string | null;
}

export type EstadoDeAviso = "pendiente" | "programado" | "fallo" | "retirado" | "vencido";

/** Un renglón de la cola de avisos. `id` es la clave con la que el teléfono conoce esa notificación. */
export interface Aviso {
  id: string;
  ficha: string;
  n: number;
  instante: string;
  /** 1 = debe existir en el teléfono. 0 = debe retirarse. */
  vigente: number;
  estado: EstadoDeAviso;
  intentos: number;
  error: string | null;
  creado: string;
  actualizado: string;
}

export interface Movimiento {
  id: number;
  orden: string;
  tipo: string | null;
  ficha: string | null;
  meta: string | null;
  antes: string | null;
  despues: string | null;
  motivo: string | null;
  origen: string | null;
  datos: string;
  instante: string;
}
