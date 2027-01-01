// Lo mínimo que Nemi necesita de SQLite. En el teléfono lo cumple expo-sqlite; en las pruebas, node:sqlite.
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
  /** El tipo que la persona eligió a mano («ejercicio»…). null = se deduce del título. Desde la 0.11.0. */
  clase: string | null;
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

export type Ritmo = "diario" | "laborables" | "semanal";

/** Algo que se repite: «ir al gym 4 veces por semana». No es una ficha: no se cierra, se marca cada día que se cumple. */
export interface Habito {
  id: string;
  nombre: string;
  ritmo: Ritmo;
  /** Días por semana con los que la semana cuenta como cumplida. Diario = 7; de lunes a viernes = 5. */
  veces: number;
  /** Lo que se está haciendo ahora dentro del hábito: el libro que se lee, la pieza que se practica. */
  detalle: string | null;
  /** «HH:MM» en hora del teléfono: aviso a esa hora. null = sin aviso. */
  hora: string | null;
  creado: string;
  archivado: number;
  version: number;
  /** Días elegidos de la semana, «1,3,5» (1 = lunes). null = sin días fijos. Desde la estructura 4. */
  dias: string | null;
  /** Clase del catálogo de objetivos («gimnasio», «leer»…): decide el dibujo y el premio. null = se deduce del nombre. */
  clase: string | null;
}

/** Un día en que el hábito se cumplió. Una sola marca vigente por hábito y día. Anularla no la borra. */
export interface Marca {
  id: string;
  habito: string;
  dia: string;
  /** El detalle del hábito ese día (el libro que se leía entonces). */
  detalle: string | null;
  /** Lo que se dijo al marcar: «10 hojas», «30 minutos». */
  nota: string | null;
  instante: string;
  anulada: number;
  origen: string | null;
}

/** Una nota suelta: algo que se quiere recordar y que no es un pendiente. */
export interface Apunte {
  id: string;
  texto: string;
  dia: string;
  creado: string;
  origen: string | null;
  archivado: number;
  version: number;
}

/** Una vez que se le dieron premios al compañero. Deshacerlo no lo borra: queda anulado y en el historial. Desde la estructura 5. */
export interface CuidadoGuardado {
  id: string;
  dia: string;
  /** Cuántos premios de cada dibujo, en JSON: {"pesa":2,"libro":1}. */
  premios: string;
  instante: string;
  anulado: number;
  origen: string | null;
}

export interface Movimiento {
  id: number;
  orden: string;
  tipo: string | null;
  ficha: string | null;
  meta: string | null;
  habito: string | null;
  apunte: string | null;
  antes: string | null;
  despues: string | null;
  motivo: string | null;
  origen: string | null;
  datos: string;
  instante: string;
}
