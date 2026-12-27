// Configuracion de AXIOM (11.11). Valores iniciales del documento. Sin Electron ni base.
import type { SeccionOcultable } from './uso.ts';

export interface ConfigAvisos {
  mostrarTitulo: boolean;        // el aviso de Windows muestra el titulo de la ficha (viene apagado, 10.3)
  silencioDesde: string;         // HH:mm local
  silencioHasta: string;
  repasoManana: boolean;
}
export interface ConfigPrograma {
  iniciarConWindows: boolean;
  atajo: string;                 // formato de Electron: "Control+Alt+A"
  tema: 'claro' | 'oscuro' | 'sistema';
}
export interface ConfigJornada {
  dias: number[];                // 1 = lunes ... 7 = domingo
  inicio: string;                // HH:mm local
  fin: string;
  reservaMin: number;            // minutos que se apartan para imprevistos (15.2)
  /** Minutos de comida. Si falta (una jornada guardada antes de F03) vale una hora. */
  comidaMin?: number;
  inhabiles: string[];           // AAAA-MM-DD
  /** Como se llama cada dia inhabil («Día de Reyes»). El que no esta aqui no tiene nombre. */
  nombres?: Record<string, string>;
}
export interface ConfigRespaldo { carpeta: string | null }
/** La burbuja flotante: siempre encima, dice lo que viene y cuanto falta. */
export interface ConfigBurbuja {
  activa: boolean;
  mostrarTexto: boolean;         // apagado: solo el numero de ficha (por si alguien mas ve la pantalla)
}

/** Reglas con numero (11.11). */
export interface ConfigReglas {
  diasProntoPago: number;        // dias habiles de anticipacion para avisar de un pronto pago (D17, R17)
  gestionesParaEscalar: number;  // gestiones seguidas sin respuesta que proponen escalar (R12)
}

/** Puntaje ponderado opcional (15.4). Viene apagado: ordena pendientes, no evalua personas. */
export interface ConfigPuntaje { activo: boolean }
/** Pantallas que Francisco quito del menu (H10.5). No se borra nada: siguen en el buscador. */
export interface ConfigMenu { ocultas: SeccionOcultable[] }

export interface Configuracion {
  avisos: ConfigAvisos; programa: ConfigPrograma; jornada: ConfigJornada; respaldo: ConfigRespaldo; burbuja: ConfigBurbuja;
  reglas: ConfigReglas; puntaje: ConfigPuntaje; menu: ConfigMenu;
}
export type ClaveDeConfiguracion = keyof Configuracion;
export const CLAVES_DE_CONFIGURACION = ['avisos', 'programa', 'jornada', 'respaldo', 'burbuja', 'reglas', 'puntaje', 'menu'] as const;

export const CONFIGURACION_INICIAL: Configuracion = {
  avisos: { mostrarTitulo: false, silencioDesde: '20:00', silencioHasta: '07:30', repasoManana: true },
  programa: { iniciarConWindows: true, atajo: 'Control+Alt+A', tema: 'sistema' },
  jornada: { dias: [1, 2, 3, 4, 5], inicio: '09:00', fin: '18:00', reservaMin: 60, inhabiles: [] },
  respaldo: { carpeta: null },
  burbuja: { activa: true, mostrarTexto: true },
  reglas: { diasProntoPago: 3, gestionesParaEscalar: 2 },
  puntaje: { activo: false },
  menu: { ocultas: [] },
};

const aMinutos = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
/** La comida, si no se ha dicho otra cosa: una hora (11.11). */
export const COMIDA_INICIAL_MIN = 60;
type Horario = Pick<ConfigJornada, 'inicio' | 'fin' | 'reservaMin' | 'comidaMin'>;
export const minutosDeComida = (j: Pick<ConfigJornada, 'comidaMin'>): number => j.comidaMin ?? COMIDA_INICIAL_MIN;
/** Jornada util: la duracion menos la comida. De 09:00 a 18:00 con una hora de comida son 480 minutos (11.11). */
export const minutosUtiles = (j: Horario): number => Math.max(0, aMinutos(j.fin) - aMinutos(j.inicio) - minutosDeComida(j));
/** Lo que queda para planear en un dia sin juntas: la jornada util menos la reserva (15.2). */
export const minutosParaPlanear = (j: Horario): number => Math.max(0, minutosUtiles(j) - j.reservaMin);

/** "Control+Alt+A" como se lee en el teclado: "Ctrl + Alt + A". */
export const atajoLegible = (atajo: string): string =>
  atajo.split('+').map((t) => (t === 'Control' ? 'Ctrl' : t === 'Shift' ? 'Mayús' : t)).join(' + ');
