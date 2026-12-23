// Configuracion de AXIOM (11.11). Valores iniciales del documento. Sin Electron ni base.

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
  reservaMin: number;
  inhabiles: string[];           // AAAA-MM-DD
}
export interface ConfigRespaldo { carpeta: string | null }

export interface Configuracion {
  avisos: ConfigAvisos; programa: ConfigPrograma; jornada: ConfigJornada; respaldo: ConfigRespaldo;
}
export type ClaveDeConfiguracion = keyof Configuracion;
export const CLAVES_DE_CONFIGURACION = ['avisos', 'programa', 'jornada', 'respaldo'] as const;

export const CONFIGURACION_INICIAL: Configuracion = {
  avisos: { mostrarTitulo: false, silencioDesde: '20:00', silencioHasta: '07:30', repasoManana: true },
  programa: { iniciarConWindows: true, atajo: 'Control+Alt+A', tema: 'sistema' },
  jornada: { dias: [1, 2, 3, 4, 5], inicio: '09:00', fin: '18:00', reservaMin: 60, inhabiles: [] },
  respaldo: { carpeta: null },
};

const aMinutos = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
/** Jornada util: duracion menos la reserva. De 09:00 a 18:00 con 60 de comida son 480 minutos (11.11). */
export const minutosUtiles = (j: ConfigJornada): number => Math.max(0, aMinutos(j.fin) - aMinutos(j.inicio) - j.reservaMin);

/** "Control+Alt+A" como se lee en el teclado: "Ctrl + Alt + A". */
export const atajoLegible = (atajo: string): string =>
  atajo.split('+').map((t) => (t === 'Control' ? 'Ctrl' : t === 'Shift' ? 'Mayús' : t)).join(' + ');
