// Contrato del puente (apartado 12.4). Lo comparten el proceso principal y la interfaz.
// Solo se listan los nombres que ya existen; cada historia agrega los suyos.
import type { MomentoDeDecision, Valoracion } from '../dominio/decisiones';
import type { ContenidoDeResumen } from '../dominio/resumen';
import type { ProyeccionLineal, ProyeccionPorCurva } from '../dominio/proyeccion';
import type { BaseDeEscenario, ResultadoDeEscenario, SupuestosDeEscenario } from '../dominio/escenario';
import type { MetaDelSiguiente } from '../dominio/cierreAnual';
import type { Conciliacion, ContenidoDeInforme, TipoDeInforme } from '../dominio/informe';
import type { FichaFiltrable, VistaGuardada } from '../dominio/filtros';

export const CONSULTAS = ['diagnostico', 'ficha', 'buscar', 'borrador', 'bandeja', 'fichas',
  'avisos', 'configuracion', 'momento', 'hoy', 'acercaDe', 'respaldos', 'bitacora',
  'proveedores', 'proveedor', 'tablero', 'proximos', 'burbuja', 'notas', 'personas', 'seguimiento', 'rutinas', 'agenda', 'resultados', 'cierre', 'credito', 'piloto',
  'objetivos', 'objetivo', 'proyectos', 'proyecto', 'vinculosDeFicha', 'decisiones', 'decision', 'decisionesDeFicha', 'resumenSemanal', 'informe',
  'indicadores', 'avanceDeProveedores', 'tiempo', 'tiempoDeFicha', 'relojEnCurso', 'valoracion',
  'proyecciones', 'uso'] as const;
export type Consulta = (typeof CONSULTAS)[number];

/**
 * Nombres que acepta ordenar(). 'probarAviso' es una orden de escritorio: no escribe datos,
 * por eso no cuenta entre las 41 operaciones del apartado 14 (ver ESTADO.md, decision L02).
 */
/** Ordenes que mueven ventanas o archivos de trabajo. No escriben en la base. */
export const ORDENES_DE_ESCRITORIO = ['probarAviso', 'abrirCaptura', 'cerrarCaptura', 'guardarBorrador',
  'abrirFicha', 'elegirCarpeta', 'guardarFrase', 'respaldar', 'elegirRespaldo', 'restaurar', 'exportar',
  'abrirPrincipal', 'burbuja', 'exportarInforme', 'medirRapidez', 'anotarUso'] as const;
export type OrdenDeEscritorio = (typeof ORDENES_DE_ESCRITORIO)[number];

/** Las operaciones del apartado 14: cada una escribe datos y pasa por ejecutar(). */
export const OPERACIONES_DE_DATOS = ['capturar', 'editarFicha', 'moverEstado', 'completar', 'cancelar',
  'reabrir', 'fijarLimite', 'agregarEvidencia', 'archivar',
  'programarRevision', 'posponerAviso', 'atenderAviso', 'revisarReloj', 'guardarConfiguracion',
  // F02 · Proveedores y seguimiento
  'guardarProveedor', 'guardarContacto', 'guardarTaller', 'vincularTaller', 'registrarCondicion', 'registrarRetro', 'resolverEtapa', 'solicitar', 'registrarGestion',
  'registrarEntrega', 'devolver', 'aceptarEntrega', 'descartarSolicitud', 'bloquear', 'agregarDependencia', 'quitarDependencia',
  // Notas rapidas (decision L93)
  'guardarNota', 'archivarNota', 'convertirNota',
  // F03 · 360, agenda, cierre del dia y credito
  'ligar360', 'registrarFolio360', 'fijarProntoPago', 'crearSerie', 'editarSerie', 'terminarSerie', 'generarOcurrencias',
  'moverBloque', 'quitarBloque', 'fijarPrioridades', 'decidirEnCierre', 'cerrarJornada', 'registrarMedicion', 'fijarMeta', 'guardarVista', 'quitarVista',
  'marcarRequisito', 'empezarPiloto', 'anotarJornada',
  // F04 · Plan, proyectos, decisiones y resumen semanal
  'crearObjetivo', 'editarObjetivo', 'registrarLectura', 'archivarObjetivo', 'guardarHitos', 'aceptarHito', 'reabrirHito',
  'crearProyecto', 'editarProyecto', 'cambiarSituacionDeProyecto', 'vincularFicha', 'desvincularFicha',
  'registrarDecision', 'editarDecision', 'evaluarDecision', 'generarResumen', 'editarResumen',
  'iniciarTiempo', 'detenerTiempo', 'anotarTiempo', 'corregirTiempo', 'anularTiempo', 'valorarFicha',
  // F06 · Proyecciones e informes completos
  'fijarCurva', 'guardarEscenario', 'archivarEscenario', 'emitirInforme', 'cerrarAnio'] as const;
export type OperacionDeDatos = (typeof OPERACIONES_DE_DATOS)[number];

export const OPERACIONES = [...ORDENES_DE_ESCRITORIO, ...OPERACIONES_DE_DATOS] as const;
export type Operacion = (typeof OPERACIONES)[number];

export type Respuesta<T> =
  | { ok: true; datos: T }
  | { ok: false; codigo: string; detalle?: unknown };

export interface Cambio { fichas: string[]; vistas: string[] }

export interface Axiom {
  consultar<T>(nombre: Consulta, entrada: unknown): Promise<Respuesta<T>>;
  ordenar<T>(nombre: Operacion, operacionId: string, entrada: unknown): Promise<Respuesta<T>>;
  alCambiar(fn: (cambio: Cambio) => void): () => void;
}

/** Lo que ocurrio con un aviso de prueba. Guarda codigos y tiempos, nunca datos del negocio. */
export type TipoRegistro =
  | 'solicitado'       // se pulso Probar aviso
  | 'enviado'          // Windows acepto el aviso (evento show)
  | 'fallido'          // Windows lo rechazo o no hay soporte
  | 'abrir'            // clic en el cuerpo o en el boton Abrir
  | 'posponer'         // clic en Posponer 15 min (en H01.3 solo se registra)
  | 'activacion';      // texto crudo que entrego Windows (arguments)

export interface EntradaRegistro { en: string; tipo: TipoRegistro; detalle: string | null }

/** lista: abierta y migrada. danada: no paso la revision. mas_nueva: es de un AXIOM mas reciente. */
export type EstadoBase = 'lista' | 'danada' | 'mas_nueva';

/** H10.3 · Lo que se mide en Diagnóstico › Rapidez: cuánto tarda la base en entregar los datos de cada pantalla. */
export const PANTALLAS_MEDIDAS = ['hoy', 'bandeja', 'avisos', 'seguimiento', 'pendientes', 'archivo', 'agenda', 'credito', 'plan',
  'proyecciones', 'rendimiento', 'proveedores', 'bitacora', 'notas', 'buscar', 'burbuja'] as const;
export type PantallaMedida = (typeof PANTALLAS_MEDIDAS)[number];
export const ORIGENES_DE_MEDICION = ['mis_datos', 'ficticios'] as const;
export interface MedicionDeRapidez {
  con: (typeof ORIGENES_DE_MEDICION)[number];
  fichas: number; eventos: number;
  /** Segundos que tardó en llenarse la base de medir. null con los datos propios: ahí no se guarda nada. */
  llenadoS: number | null;
  lecturas: { pantalla: PantallaMedida; ms: number }[];
  /** Milisegundos de capturar un pendiente y agregarle un avance. null con los datos propios. */
  guardarMs: number | null;
}
/** Tope del documento (H10.3): Hoy abre en menos de un segundo. */
export const TOPE_DE_RAPIDEZ_MS = 1000;

export interface Diagnostico {
  version: string;
  instalado: boolean;
  appId: string;
  plataforma: string;
  sistema: string;
  arquitectura: string;
  electron: string;
  node: string;
  sqlite: string | null;
  errorSqlite: string | null;
  base: EstadoBase;
  avisosSoportados: boolean;
  atajoListo: boolean;
  atajo: string;                 // el que esta en uso o el que se pidio, formato de Electron
  zona: string;
  registro: EntradaRegistro[];
  /** Resultado de la restauracion pedida antes de este arranque; null si no hubo. */
  restauracion: 'aplicada' | 'fallida' | null;
  /** La base esta dañada pero se pudo abrir para leer (14.3). */
  soloLectura: boolean;
  /**
   * H10.3 · Cuánto tardó en abrir ESTA vez, en milisegundos. `baseMs`: abrir y revisar la base. `hoyMs`: del arranque del
   * programa a que Hoy recibió sus datos por primera vez (null si Hoy todavía no los pide).
   */
  arranque: { baseMs: number; hoyMs: number | null };
}

export interface ResultadoProbarAviso { esperaSegundos: number }

// --- Fichas (apartados 6, 13 y 14) ---

export const ORIGENES = ['whatsapp', 'correo', 'llamada', 'junta', 'sistema360', 'manual'] as const;
export type Origen = (typeof ORIGENES)[number];

export type EstadoFicha = 'bandeja' | 'lista' | 'en_curso' | 'en_espera' | 'bloqueada'
  | 'por_validar' | 'completada' | 'cancelada';

/** Las tres tareas que Francisco hace en el sistema 360 (1.3, 21.3). AXIOM no se conecta: solo recuerda y anota el folio. */
export const TAREAS_360 = ['alta_proveedor', 'autorizar_compra', 'programar_pago'] as const;
export type Tarea360 = (typeof TAREAS_360)[number];
/** fecha: el dia en que se hizo en el 360. folio: el folio o la referencia escrita (D18). Sin ambos la ficha no se completa (R16). */
export interface LigaAl360 { tipo: Tarea360; folio: string | null; fecha: string | null }

/** Una ficha tal como la ve la interfaz. Los instantes van en UTC; los dias como AAAA-MM-DD. */
export interface Ficha {
  id: string; numero: number; version: number;
  textoOriginal: string; origen: Origen;
  titulo: string | null; resultadoEsperado: string | null; criterio: string | null;
  estado: EstadoFicha; requiereValidacion: boolean; requiereEvidencia: boolean;
  siguienteAccion: string | null; duracionMin: number | null; planFecha: string | null;
  limiteTipo: 'instante' | 'dia' | null; limiteOriginal: string | null; limiteVigente: string | null;
  resultadoReal: string | null; cerradaEn: string | null; motivoCierre: string | null;
  archivadaEn: string | null; creadaEn: string; actualizadaEn: string;
  /** F02: a que proveedor, etapa y taller pertenece. null = a ninguno. */
  proveedorId: string | null; etapaClave: ClaveDeEtapa | null; tallerId: string | null;
  /** F03: la tarea del 360 a la que esta ligada. null = no es del 360. */
  tarea360: LigaAl360 | null;
  /** F03: el dia en que se pierde el descuento por pronto pago (5.6). */
  prontoPagoVence: string | null;
}

/** Otra ficha ligada a esta (R02): de la que depende, o que depende de ella. liberadaEn: ya no la detiene. */
export interface VinculoDeFicha {
  fichaId: string; numero: number; texto: string; estado: EstadoFicha; condicion: string; liberadaEn: string | null;
}
/** Que detiene a una ficha Bloqueada (6.3). reanudar: lo que esperaba ya quedo; se propone retomarla. */
export interface BloqueoDeFicha {
  causa: string; responsable: string; desde: string | null; revisarEn: string | null; exigible: boolean; reanudar: boolean;
}

/** Campos que editarFicha permite cambiar. El texto original, el estado y el limite no entran. */
export const CAMPOS_EDITABLES = ['titulo', 'resultadoEsperado', 'criterio', 'requiereValidacion',
  'requiereEvidencia', 'siguienteAccion', 'duracionMin', 'planFecha', 'proveedorId', 'etapaClave', 'tallerId'] as const;
export type CampoEditable = (typeof CAMPOS_EDITABLES)[number];

export interface ReferenciaFicha { id: string; numero: number }
export interface ResultadoCapturar { fichaId: string; numero: number; version: number; repetidas: ReferenciaFicha[] }
export interface ResultadoFicha { fichaId: string; version: number }
/** revisionEn: cuando avisara AXIOM (null si se quito el pronto pago). alMomento: la fecha de revision ya habia pasado (R17). */
export interface ResultadoProntoPago extends ResultadoFicha { revisionEn: string | null; alMomento: boolean }

/** Un renglon del historial. No se edita ni se borra. */
export interface EventoHistorial {
  id: number; tipo: string; actor: 'francisco' | 'reloj' | 'sistema';
  antes: unknown; despues: unknown; motivo: string | null; ocurridoEn: string;
}

export interface Evidencia { id: string; tipo: 'nota' | 'referencia' | 'archivo'; contenido: string; creadaEn: string }

/** venceEn: instante desde el que cuenta como vencido. vencido: calculado con la hora del programa. */
export interface EstadoDelLimite { venceEn: string; vencido: boolean; cambiado: boolean }

export type MotivoDeRevision = 'seguimiento' | 'bloqueo' | 'pronto_pago' | 'manual';
export interface RevisionActiva {
  id: string; motivo: MotivoDeRevision; venceEn: string; exigible: boolean;
  /** F02: la solicitud que vigila («volver a preguntar a…») y el nombre de esa persona. */
  solicitudId?: string | null; contacto?: string | null;
}

export type MotivoDeAviso = 'revision_exigible' | 'promesa_incumplida' | 'limite_vencido';
/** Un aviso sin atender. programadoEn es la hora original del hecho (un dia si el limite es de dia completo). */
export interface AvisoActivo {
  id: string; fichaId: string; numero: number; titulo: string | null; motivo: MotivoDeAviso;
  programadoEn: string; estado: 'pendiente' | 'mostrado' | 'pospuesto'; mostrarDesde: string;
  atrasado: boolean; canalPc: 'sin_intentar' | 'enviado' | 'fallido' | 'agrupado';
}
/** fallidos: avisos que Windows no acepto. La pantalla Hoy lo dice y el icono lo marca. */
export interface CentroDeAvisos extends Momento {
  avisos: AvisoActivo[]; fallidos: number;
  ultimoEnviado: string | null;           // ultimo aviso que Windows acepto (Configuracion › Acerca de)
}

export interface DetalleFicha {
  ahora: string; hoy: string; zona: string;
  ficha: Ficha; historial: EventoHistorial[]; evidencias: Evidencia[]; limite: EstadoDelLimite | null;
  revisiones: RevisionActiva[]; avisos: AvisoActivo[];
  /** Notas a la vista que acompañan a esta ficha. */
  notas: Nota[];
  /** F02: el proveedor y el taller de la ficha, con su nombre. */
  proveedor: { id: string; nombre: string; activo: boolean } | null;
  /** La etapa del proveedor a la que pertenece la ficha y como va: al completar se propone marcarla lograda (5.3). */
  etapa: { clave: ClaveDeEtapa; situacion: SituacionDeEtapa } | null;
  taller: { id: string; nombre: string } | null;
  /** F02 (R02, R14): a quién se le pidió, qué prometió y cuántas respuestas hacen falta. */
  solicitudes: SolicitudDeFicha[];
  minimoRespuestas: number;
  /** F02 (R02): que la detiene, de que fichas depende y cuales dependen de ella. */
  bloqueo: BloqueoDeFicha | null;
  dependencias: { previas: VinculoDeFicha[]; siguientes: VinculoDeFicha[] };
  /** F03 (R10): la rutina que creo esta ficha y la fecha que le toca. */
  rutina: { serieId: string; titulo: string; fecha: string; activa: boolean } | null;
  /** H03.6: su lugar (1 a 3) entre los resultados de hoy, o null. */
  resultadoDeHoy: number | null;
  /** H03.5: sus bloques de hoy en adelante en la agenda. */
  bloques: { id: string; fecha: string; inicio: string; fin: string }[];
  /** F03 (R17): cuando avisara AXIOM del pronto pago (su revision activa) y con cuantos dias habiles de anticipacion. */
  prontoPago: { vence: string; revisionEn: string | null; diasHabiles: number } | null;
}

export type EstadoDeSolicitud = 'abierta' | 'recibida' | 'aceptada' | 'descartada';
export type ResultadoDePromesa = 'vigente' | 'cumplida' | 'incumplida' | 'renegociada';
export interface PromesaDeSolicitud {
  id: string; version: number; venceEn: string; zonaAcordada: string; resultado: ResultadoDePromesa;
  /** Ya no cuenta porque a esa persona se le dejó de esperar antes de la hora (descartada o ficha cerrada). */
  retirada: boolean;
  /** R19: la misma hora leída aquí y en la zona del contacto. */
  aqui: { dia: string; hora: string }; alla: { dia: string; hora: string }; distintas: boolean;
}
export interface SolicitudDeFicha {
  id: string; contactoId: string; contacto: string; puesto: string | null; zona: string; medio: Medio | null;
  proveedor: { id: string; nombre: string } | null;
  queSePide: string; estado: EstadoDeSolicitud; creadaEn: string;
  /** De la más nueva a la más vieja. Ninguna se borra (R05). */
  promesas: PromesaDeSolicitud[];
  /** «Volver a preguntar»: la revisión activa de esta solicitud. */
  revision: { id: string; venceEn: string; exigible: boolean } | null;
  /** Lo que ha entregado, de lo más nuevo a lo más viejo. */
  entregas: EntregaDeSolicitud[];
  /** Lo que Francisco ha hecho para conseguirlo, de lo más nuevo a lo más viejo (R03, R04). */
  gestiones: GestionDeSolicitud[];
  /** Gestiones sin respuesta seguidas; con dos se propone escalar (R12). */
  sinRespuesta: number; escalar: boolean;
}
/** Lo que llegó de esa persona. Una entrega devuelta no se borra: sigue consultable con su motivo (T07). */
export interface EntregaDeSolicitud {
  id: string; numero: number; descripcion: string; resultado: 'por_revisar' | 'aceptada' | 'devuelta';
  motivo: string | null; recibidaEn: string; revisadaEn: string | null;
}
export interface ResultadoEntrega { fichaId: string; version: number; estado: EstadoFicha; entregaId: string; numero: number }
export type RespuestaDeGestion = 'sin_respuesta' | 'acuse' | 'promesa';
export interface GestionDeSolicitud { id: string; medio: Medio; respuesta: RespuestaDeGestion; resumen: string; ocurridaEn: string }
export interface ResultadoGestion {
  fichaId: string; version: number; gestionId: string;
  /** Número de gestión dentro de la ficha: «Gestión 2». */
  numero: number; avisosAtendidos: number; sinRespuesta: number; escalar: boolean;
}
export interface ResultadoSolicitar { fichaId: string; version: number; solicitudes: string[] }

/** Personas a las que se les puede pedir algo: contactos activos de proveedores e internos. */
export interface PersonaParaPedir {
  id: string; nombre: string; puesto: string | null; medio: Medio | null; zona: string;
  proveedor: { id: string; nombre: string } | null;
}
export interface Personas { zona: string; personas: PersonaParaPedir[]; proveedores: { id: string; nombre: string }[] }

export interface ResultadoRevision { fichaId: string; revisionId: string; venceEn: string }
/** rebasaLimite: la nueva hora cae despues del limite de la ficha (R07): se advierte, no se impide. */
export interface ResultadoPosponer { avisoId: string; mostrarDesde: string; rebasaLimite: boolean }

/** Renglon de una lista de fichas. El texto va recortado: la lista no necesita mas. */
export interface FichaResumen {
  id: string; numero: number; version: number; titulo: string | null; texto: string; origen: Origen;
  estado: EstadoFicha; siguienteAccion: string | null; planFecha: string | null;
  limiteTipo: 'instante' | 'dia' | null; limiteVigente: string | null;
  creadaEn: string; cerradaEn: string | null; archivadaEn: string | null;
  tarea360: LigaAl360 | null;
  prontoPagoVence: string | null;
}

/** Texto a medio escribir en la captura rapida. Sobrevive a un cierre inesperado (H01.5). */
export interface Borrador { texto: string; origen: Origen; operacionId: string }

/** Destinos de moverEstado. Completar, cancelar y reabrir tienen su propia operacion. */
export const DESTINOS_DE_MOVER = ['lista', 'en_curso', 'en_espera', 'bloqueada', 'por_validar'] as const;
export type DestinoDeMover = (typeof DESTINOS_DE_MOVER)[number];

export const TIPOS_DE_EVIDENCIA = ['nota', 'referencia', 'archivo'] as const;
export type TipoDeEvidencia = (typeof TIPOS_DE_EVIDENCIA)[number];

/** puntual: true si cerro dentro del limite, false si cerro tarde, null si no tenia limite. */
/** liberadas: numeros de las fichas que dependian de esta y ya pueden reanudarse (14.2). */
export interface ResultadoCierre extends ResultadoFicha { puntual: boolean | null; liberadas: number[] }
export interface ResultadoBloqueo extends ResultadoFicha { revisionId: string; venceEn: string }

/** Toda lista trae la hora y la zona con que se calculo: la interfaz no usa su propio reloj. */
export interface Momento { ahora: string; hoy: string; zona: string }

/** F03 (R10): una rutina, lo que se repite. La ficha de cada fecha se crea sola, una por fecha. */
export interface Rutina {
  id: string; titulo: string; frecuencia: 'diaria' | 'semanal' | 'mensual';
  diasSemana: number[] | null; diaMes: number | null;
  inicia: string; termina: string | null; inhabil: 'respetar' | 'anterior' | 'siguiente'; activa: boolean;
  /** Las proximas fechas (hasta 3): la de la rutina y el dia para el que se planea. */
  proximas: { fecha: string; plan: string }[];
  /** Cuantas fichas ha creado, y las que siguen abiertas (las mas cercanas primero). */
  creadas: number;
  abiertas: { fichaId: string; numero: number; plan: string | null; estado: string }[];
}
export interface Rutinas extends Momento {
  activas: Rutina[]; terminadas: Rutina[];
  /** El calendario laboral, para que la pantalla muestre las proximas fechas antes de guardar. */
  calendario: { dias: number[]; inhabiles: string[] };
}
export interface ResultadoSerie { serieId: string; creadas: number; fichas: string[]; canceladas: number }

/** F03 (H03.5): un bloque de la agenda. Trabajo (con o sin ficha), reunion u ocupado. */
export type TipoDeBloque = 'trabajo' | 'reunion' | 'ocupado';
export interface BloqueDeAgenda {
  id: string; fecha: string;
  inicio: string; fin: string;              // HH:mm local; fin puede ser 24:00
  inicioMin: number; finMin: number;
  tipo: TipoDeBloque;
  /** El titulo propio o, si no tiene, el de su ficha. */
  titulo: string;
  ficha: { id: string; numero: number; estado: EstadoFicha; cerrada: boolean } | null;
  encimado: boolean;
  /** false: su ficha ya se cerro y el dia no ha llegado: ya no aparta tiempo. */
  cuenta: boolean;
  carril: number; carriles: number;         // para dibujarlos lado a lado cuando se enciman
}
/** Una ficha planeada para el dia con minutos que todavia no tienen horario (o sin duracion). */
export interface PlaneadaSinHorario {
  fichaId: string; numero: number; version: number; titulo: string; estado: EstadoFicha;
  duracionMin: number | null; enBloquesMin: number;
  /** Minutos sin lugar; null = sin duracion. */
  faltaMin: number | null;
  limiteDia: string | null;
}
export interface CapacidadDeAgenda {
  utiles: number; ocupado: number; reserva: number; disponibles: number;
  planeados: number; conHorario: number; sinLugar: number; exceso: number; sinDuracion: number;
}
export interface DiaDeSemana { fecha: string; laboral: boolean; disponibles: number; planeados: number; exceso: number; bloques: number }
export interface Agenda extends Momento {
  fecha: string;
  laboral: boolean;
  /** Nombre del dia inhabil, si lo es y tiene nombre. */
  inhabil: string | null;
  jornada: { inicio: string; fin: string; comidaMin: number };
  bloques: BloqueDeAgenda[];
  sinHorario: PlaneadaSinHorario[];
  capacidad: CapacidadDeAgenda;
  /** Si el dia se pasa: la ficha que podria moverse (la de limite mas lejano). Nadie la mueve sola. */
  sugerencia: { fichaId: string; numero: number; limiteDia: string | null } | null;
  /** Solo al ver hoy: pendientes de dias anteriores que siguen abiertos en Lista o En curso. */
  atrasadas: { cuantas: number; minutos: number };
  /** La semana (lunes a domingo) del dia que se ve. */
  semana: DiaDeSemana[];
  /** Pendientes abiertos y ya clasificados, para darles horario. */
  abiertas: { id: string; numero: number; titulo: string; duracionMin: number | null; planFecha: string | null }[];
}
/** F03 (H03.6): uno de los tres resultados del dia. */
export interface ResultadoDelDia {
  orden: number; fichaId: string; numero: number; version: number; titulo: string; estado: EstadoFicha;
  lograda: boolean; cancelada: boolean; duracionMin: number | null; siguienteAccion: string | null;
}
export interface CandidataAResultado {
  fichaId: string; numero: number; titulo: string; estado: EstadoFicha; duracionMin: number | null; planFecha: string | null;
  grupo: 'del_dia' | 'atrasada' | 'otra';
  /** H05.4: solo viene con el puntaje encendido. null = sin calificar. */
  puntos?: number | null;
}
/** Un bloque del dia que todavia no termina (11.1 «Despues»). */
export interface DespuesDeHoy { bloqueId: string; inicio: string; fin: string; tipo: TipoDeBloque; enCurso: boolean; titulo: string; fichaId: string | null; numero: number | null }
export interface ResultadosDelDia extends Momento {
  fecha: string;
  resultados: ResultadoDelDia[];            // de 0 a 3, en orden
  candidatas: CandidataAResultado[];
  despues: DespuesDeHoy[];
  /** H03.7: a que hora termina la jornada, si el dia ya se cerro y cuanto falta por decidir. Solo cuando la fecha es hoy. */
  cierre: { hora: string | null; cerradoEn: string | null; porDecidir: number; decididas: number } | null;
}
export interface ResultadoPrioridades { fecha: string; fichas: string[] }

// --- F03 (H03.7): cierre del dia. Una decision por ficha; se aplican todas juntas al terminar (R09). ---
export type DecisionDeCierre = import('../dominio/cierre').DecisionDeCierre;
export type FotoDelDia = import('../dominio/cierre').FotoDelDia;
/** La decision guardada mientras el dia no se cierra. `contacto` (el nombre) solo viene al consultar. */
export type DecisionGuardada =
  | { tipo: 'completar'; resultado: string | null }
  | { tipo: 'reprogramar'; planFecha: string }
  | { tipo: 'delegar'; contactoId: string; queSePide: string; revision: { dia: string; hora: string }; contacto?: string | null }
  | { tipo: 'cancelar'; motivo: string }
  | { tipo: 'dejar' };
export interface FichaEnCierre {
  fichaId: string; numero: number; version: number; titulo: string; estado: EstadoFicha;
  motivo: import('../dominio/cierre').MotivoEnCierre; planFecha: string | null; siguienteAccion: string | null; es360: boolean;
  opciones: DecisionDeCierre[];
  decision: DecisionGuardada | null;
}
export interface CierreDelDia extends Momento {
  fecha: string;
  /** false en una base anterior a F03: no hay donde guardar el cierre. */
  disponible: boolean;
  cerrado: { cerradoEn: string; foto: FotoDelDia } | null;
  fichas: FichaEnCierre[];                  // lo que pide decision, en orden; vacio si el dia ya se cerro
  decididas: number;
  hechas: { fichaId: string; numero: number; titulo: string }[];   // completadas ese dia
  /** Otro dia reciente, anterior a hoy, cuyo cierre se empezo y no se termino: su avance sigue guardado (11.9). */
  aMedias: { fecha: string; decididas: number } | null;
}
export interface ResultadoDecidir { fecha: string; fichaId: string; decididas: number; total: number }
export interface ResumenDeCierre { hecho: number; movido: number; delegado: number; cancelado: number; abierto: number; resultados: number; logrados: number }
export interface ResultadoCierreDelDia { fecha: string; foto: FotoDelDia; resumen: ResumenDeCierre }
/** planFecha: el dia planeado de la ficha si este cambio lo movio (null = no cambio). rebasaLimite: R07, se advierte y no se impide. */
export interface ResultadoBloque { bloqueId: string; fichaId: string | null; planFecha: string | null; rebasaLimite: boolean }

export interface FichaDeBandeja extends FichaResumen { antigua: boolean }       // mas de dos dias sin clasificar
export interface Bandeja extends Momento { fichas: FichaDeBandeja[] }

export const GRUPOS_DE_FICHAS = ['abiertas', 'cerradas'] as const;
export type GrupoDeFichas = (typeof GRUPOS_DE_FICHAS)[number];
/**
 * H03.9: lo que la lista necesita para filtrarse. porFicha: de cada ficha de la lista, por su id. Las opciones son solo
 * lo que aparece en esa lista. vistas: los filtros guardados con nombre para esta lista.
 */
export interface FiltrosDeLista {
  porFicha: Record<string, FichaFiltrable>;
  proveedores: { id: string; nombre: string }[]; talleres: { id: string; nombre: string }[]; personas: { id: string; nombre: string }[];
  vistas: VistaGuardada[];
}
export interface ResultadoVista { vistaId: string; cambio: boolean }
export interface ListaDeFichas extends Momento {
  fichas: FichaResumen[]; filtros: FiltrosDeLista;
  /** H05.4: solo con el puntaje encendido y en la lista de abiertas. `orden` son las mismas fichas, ordenadas por puntaje. */
  puntaje: { deFicha: Record<string, PuntajeDeFicha>; orden: string[] } | null;
}

/** Una ficha que pide atencion ahora, con todos sus motivos (11.1). desde: instante o dia del hecho. */
export interface FilaDeIntervenir {
  /** prontoPago: el dia en que se pierde el descuento, cuando la revision que toca es la del pronto pago (R17). */
  ficha: FichaResumen; motivos: { motivo: MotivoDeIntervenir; desde: string; prontoPago?: string }[]; limite: EstadoDelLimite | null;
}
/** Lo que pone una ficha en «Intervén ahora». El 360 sin folio no es un aviso de Windows: solo se ve en Hoy (11.1). */
export type MotivoDeIntervenir = MotivoDeAviso | 'sin_folio_360';
/** Seguimiento (11.5): lo que se espera de alguien, o una ficha bloqueada. Una fila por persona y ficha. */
export type PestanaDeSeguimiento = 'vencido' | 'hoy' | 'proximo' | 'por_validar';
export interface FilaDeSeguimiento {
  /** Identifica el renglon: la solicitud, o el bloqueo de la ficha. */
  clave: string; tipo: 'solicitud' | 'bloqueo'; pestana: PestanaDeSeguimiento;
  ficha: { id: string; numero: number; texto: string; estado: EstadoFicha };
  /** La persona a la que se le pidio, o quien puede resolver el bloqueo. */
  quien: string; contactoId: string | null; proveedor: { id: string; nombre: string } | null;
  /** Que se le pidio, o que detiene a la ficha. */
  meDebe: string;
  promesa: { venceEn: string; incumplida: boolean } | null;
  volverEn: string | null;
  sinRespuesta: number; escalar: boolean;
  /** Lo que ya es exigible en esta fila, todo junto (T23). */
  motivos: { motivo: MotivoDeAviso; desde: string }[];
}
export interface Seguimiento extends Momento { filas: FilaDeSeguimiento[]; cuentas: Record<PestanaDeSeguimiento, number> }
/** Bitacora: el historial de todas las fichas en una sola linea de tiempo. */
export const GRUPOS_DE_BITACORA = ['todo', 'capturas', 'cierres', 'cambios', 'avisos', 'seguimiento', 'proveedores', 'notas', 'plan'] as const;
export type GrupoDeBitacora = (typeof GRUPOS_DE_BITACORA)[number];
export interface EventoDeBitacora extends EventoHistorial {
  /** null: el evento es del programa (por ejemplo, un cambio de configuracion). */
  ficha: { id: string; numero: number; texto: string } | null;
}
export interface Bitacora extends Momento {
  eventos: EventoDeBitacora[];            // lo mas reciente primero
  total: number;                          // cuantos hay con ese filtro, en todas las paginas
  hayMas: boolean;
}
/** Lo hecho hoy por Francisco. movimientos: todo lo que anoto en fichas (capturas, cambios, cierres). */
export interface HechoHoy { completadas: FichaResumen[]; capturadas: number; movimientos: number }

/** Pantalla Hoy. Cada contador es el largo exacto de la lista que abre. */
export interface Hoy extends Momento {
  intervenir: FilaDeIntervenir[];
  planeadas: FichaResumen[];              // plan para hoy
  anteriores: FichaResumen[];             // plan de dias pasados que sigue abierto
  bandeja: number; avisos: number; avisosFallidos: number;
  siguienteRevision: { fichaId: string; numero: number; venceEn: string } | null;
  /** Hay fichas y el ultimo respaldo verificado tiene 48 horas o mas, o no existe (17.3). */
  respaldo: { atrasado: boolean; ultimo: string | null };
  hecho: HechoHoy;
  /** Las mismas cuentas que muestran las pestañas de Seguimiento (puerta de F02). */
  seguimiento: Record<PestanaDeSeguimiento, number>;
}

/** Configuracion › Acerca de y estado real de lo que depende de Windows (11.11). */
export interface AcercaDe extends Momento {
  version: string;
  rutaDeLaBase: string;
  atajoPedido: string;
  atajoEnUso: string | null;              // null: otro programa lo usa (T44)
  inicioConWindows: boolean | null;       // null: no aplica (abierto desde el codigo)
  ultimoAvisoEnviado: string | null;
  ultimoRespaldo: string | null;
}
export interface ResultadoElegirCarpeta { carpeta: string | null }

// --- Respaldos, restauracion y exportacion (17.3) ---

export const FORMATOS_DE_EXPORTACION = ['csv', 'json'] as const;
export type FormatoDeExportacion = (typeof FORMATOS_DE_EXPORTACION)[number];
export interface EstadoDeRespaldos extends Momento {
  carpeta: string | null;
  /** La carpeta elegida existe en ESTA computadora. Tras restaurar en otra PC, o sin la memoria conectada, puede no existir (H10.2). */
  carpetaExiste: boolean;
  hayFrase: boolean;
  puedeGuardarFrase: boolean;
  ultimo: { archivo: string; carpeta: string; creadoEn: string; bytes: number } | null;
  atrasado: boolean;                      // sin respaldo verificado en las ultimas 48 horas
  ultimaFalla: { codigo: string; en: string } | null;
}
export interface ResultadoRespaldar { archivo: string; carpeta: string; creadoEn: string; borrados: number }
export interface ResultadoElegirRespaldo { archivo: string | null }
export interface ResultadoExportar { carpeta: string; archivos: number; tablas: number }

// --- F02 · Proveedores (apartado 9) ---

export const TIPOS_DE_PROVEEDOR = ['llantas', 'refacciones_motor', 'suspension', 'accesorios', 'baterias', 'servicios', 'otro'] as const;
export type TipoDeProveedor = (typeof TIPOS_DE_PROVEEDOR)[number];
export const ABASTOS = ['origen', 'revendedor'] as const;
export type Abasto = (typeof ABASTOS)[number];
export const MEDIOS = ['whatsapp', 'correo', 'llamada', 'junta'] as const;
export type Medio = (typeof MEDIOS)[number];
export type ClaveDeEtapa = 'acercamiento' | 'credito' | 'lista_precios' | 'descuento_volumen' | 'descuento_pronto_pago' | 'contrato';
export type SituacionDeEtapa = 'sin_iniciar' | 'en_negociacion' | 'lograda' | 'detenida' | 'no_aplica';

export interface Proveedor {
  id: string; version: number; nombre: string;
  tipo: TipoDeProveedor | null; abasto: Abasto | null; folio360: string | null;
  activo: boolean; creadoEn: string;
}
/** proveedorId null: persona interna (Finanzas, Tesoreria). Un contacto nunca recibe acceso al programa. */
export interface Contacto {
  id: string; proveedorId: string | null; nombre: string; puesto: string | null;
  medio: Medio | null; zona: string; activo: boolean;
}
export interface Taller { id: string; nombre: string; estadoMx: string; activo: boolean }
export interface EtapaDeProveedor {
  id: string; clave: ClaveDeEtapa; situacion: SituacionDeEtapa; motivo: string | null; resueltaEn: string | null;
  evidencia?: string | null;              // solo en el expediente: la evidencia con la que se logro (viene del historial)
}
/** siguiente: de que etapa conviene proponer pendientes (9.3). Nada se crea solo. */
export interface ResultadoEtapa { etapaId: string; situacion: SituacionDeEtapa; siguiente: ClaveDeEtapa | null; condiciones: number }

/** Un renglon del catalogo: el proveedor con lo que se ve sin abrirlo. */
export interface ProveedorResumen extends Proveedor {
  etapas: EtapaDeProveedor[];             // siempre las seis, en su orden
  contactos: number;                      // activos
  talleres: string[];                     // ids de los talleres que atiende
}
export interface CatalogoDeProveedores extends Momento {
  proveedores: ProveedorResumen[];        // por nombre; los inactivos al final
  talleres: Taller[];
  internos: Contacto[];                   // personas de la empresa a quienes tambien se les pide algo
}
export interface ExpedienteDeProveedor extends Momento {
  proveedor: Proveedor;
  etapas: EtapaDeProveedor[];
  contactos: Contacto[];
  talleres: Taller[];                     // los que atiende
  /** cerradas: las 20 mas recientes. originales: el texto con que nacio cada ficha del proveedor (para no proponer dos veces lo mismo). */
  fichas: { abiertas: FichaDeProveedor[]; cerradas: FichaDeProveedor[]; totalCerradas: number; originales: string[] };
  condiciones: Condicion[];               // todas las versiones, la mas nueva primero
  retro: Retro[];                         // la mas reciente primero
  historial: EventoDeBitacora[];          // lo que se ha hecho con el proveedor, lo mas reciente primero (hasta 100)
}

export type TipoDeCondicion = 'plazo_credito' | 'limite_credito' | 'lista_precios' | 'descuento_volumen' | 'descuento_pronto_pago';
export type UnidadDeCondicion = 'dias' | 'centavos' | 'puntos_base';
/** valor: dias, centavos o puntos base segun la unidad. vigente: es la que vale hoy para su tipo. */
export interface Condicion {
  id: string; tipo: TipoDeCondicion; version: number; valor: number | null; unidad: UnidadDeCondicion | null;
  detalle: string; vigenteDesde: string; vigenteHasta: string | null; vigente: boolean;
}
export const TEMAS_DE_RETRO = ['cumplimiento', 'calidad', 'servicio', 'precio'] as const;
export type TemaDeRetro = (typeof TEMAS_DE_RETRO)[number];
export interface Retro { id: string; tema: TemaDeRetro; nota: string; creadaEn: string }
export interface FichaDeProveedor {
  id: string; numero: number; texto: string; estado: EstadoFicha; etapaClave: ClaveDeEtapa | null;
  planFecha: string | null; limiteTipo: 'instante' | 'dia' | null; limiteVigente: string | null; cerradaEn: string | null;
}
export interface ResultadoCondicion { condicionId: string; version: number }
export interface ResultadoRetro { retroId: string }

/** Lo que la tarjeta dice sin abrir el expediente: limite vencido, algo por validar o cuando toca revisar. */
export type SenalDeTablero = { clase: 'vencida' } | { clase: 'por_validar' } | { clase: 'revisar'; cuando: string };
export interface TarjetaDeTablero {
  proveedorId: string; nombre: string; tipo: TipoDeProveedor | null; activo: boolean; talleres: string[];
  situacion: SituacionDeEtapa; motivo: string | null; abiertas: number; senal: SenalDeTablero | null;
}
/** Tablero por etapa (11.6): las seis columnas en su orden, con los proveedores que van en cada una. */
export interface Tablero extends Momento {
  columnas: { clave: ClaveDeEtapa; tarjetas: TarjetaDeTablero[] }[];
  talleres: Taller[];
  proveedores: number;
}
export interface ResultadoGuardarProveedor { proveedorId: string; version: number }
export interface ResultadoGuardarContacto { contactoId: string }
export interface ResultadoGuardarTaller { tallerId: string }

// --- Lo que viene: burbuja flotante y pantalla Hoy ---

/** recordatorio: una revision puesta a mano; limite: vence la ficha; pospuesto: un aviso que vuelve a salir. */
export interface Proximo {
  /** null solo en un bloque de la agenda que no es de ninguna ficha (una junta, un rato ocupado). */
  fichaId: string | null; numero: number | null; version: number; texto: string;
  /** 'seguimiento' = volver a preguntar a alguien o revisar un bloqueo: no se mueve ni se da por hecho desde la burbuja.
   *  'bloque' = empieza un bloque de la agenda (H03.6): solo se anuncia. */
  tipo: 'recordatorio' | 'limite' | 'pospuesto' | 'promesa' | 'seguimiento' | 'pronto_pago' | 'bloque';
  cuando: string;                         // instante UTC
  soloDia: boolean;                       // limite por dia: vence al terminar ese dia
  bloque?: { id: string; tipo: TipoDeBloque; fin: string };   // fin: hora local «HH:mm»
}
export interface Proximos extends Momento {
  proximos: Proximo[];                    // los mas cercanos, del mas proximo al mas lejano
  total: number;                          // cuantos hay en los proximos 7 dias
  vencidos: number;                       // fichas con un aviso a la vista sin atender
  paraHoy: number;                        // en Lista o En curso con plan para hoy
  hechasHoy: number;
  enBandeja: number;
  burbuja: { activa: boolean; mostrarTexto: boolean };
  /** Notas fijadas (hasta 3): lo que se quiere tener a la vista. */
  notas: { id: string; texto: string; color: ColorDeNota }[];
  /** H03.7: desde cuando conviene cerrar el dia (15 min antes de terminar la jornada) y cuanto falta por decidir. null: hoy no se trabaja, ya se cerro o no hay cierre. */
  cierre: { desde: string; porDecidir: number } | null;
}
export const MODOS_DE_BURBUJA = ['mini', 'normal', 'lista'] as const;
export type ModoDeBurbuja = (typeof MODOS_DE_BURBUJA)[number];
/** Lo que la ventana de la burbuja le cuenta a su pantalla. */
export interface EstadoDeBurbuja { modo: ModoDeBurbuja }

// --- Notas rapidas (decision L93): no vencen ni avisan; se fijan, se ligan a una ficha o se convierten en pendiente ---
export const COLORES_DE_NOTA = ['amarillo', 'azul', 'verde', 'rosa', 'morado', 'gris'] as const;
export type ColorDeNota = (typeof COLORES_DE_NOTA)[number];
export interface Nota {
  id: string; version: number; texto: string; color: ColorDeNota; fijada: boolean;
  ficha: { id: string; numero: number; texto: string; cerrada: boolean } | null;
  creadaEn: string; actualizadaEn: string; archivadaEn: string | null;
}
export interface Notas extends Momento { notas: Nota[]; activas: number; archivadas: number }
export interface ResultadoNota { notaId: string; version: number }
export interface ResultadoConvertirNota extends ResultadoNota { fichaId: string; numero: number }


// --- Compras a credito (H03.8, 11.10). Dinero en centavos enteros; porcentajes en puntos base.
export type ResumenDeCredito = import('../dominio/credito').ResumenDeCredito;
export interface VersionDeMedicion { version: number; totalCentavos: number; creditoCentavos: number; fuente: string; registradaEn: string }
/** Un mes medido: su version vigente, su porcentaje, el acumulado hasta ahi y todas sus versiones (la vigente primero). */
export type MesDeCredito = import('../dominio/credito').FilaDeCredito & { fuente: string; registradaEn: string; versiones: VersionDeMedicion[] };
export interface CreditoDelAnio {
  ahora: string; hoy: string; zona: string; anio: number; mesActual: string;
  /** false: la base todavia no tiene las tablas de credito. */
  disponible: boolean;
  /** fijada false: se usa el objetivo del documento (70 %) y no hay estimado. */
  meta: { objetivoPb: number; estimadoCentavos: number | null; fijada: boolean };
  meses: MesDeCredito[];
  resumen: ResumenDeCredito;
  /** Meses de ese año que ya empezaron y no tienen medicion. */
  porRegistrar: string[];
}
export interface ResultadoMedicion { mes: string; version: number; nueva: boolean }
export interface ResultadoFijarMeta { anio: number; objetivoPb: number; estimadoCentavos: number | null; cambio: boolean }

/** Piloto (H03.10): una de las diez jornadas. llego: ese dia ya empezo. medianaS: mediana de segundos de captura de ese dia. */
export interface JornadaDePiloto {
  fecha: string; llego: boolean; esHoy: boolean; usada: boolean;
  capturas: number; medianaS: number | null; revisionMin: number | null; nota: string | null;
}
/** La lista del 17.1 (lo marca Francisco), las jornadas y las seis medidas del 16.6. */
export interface EstadoDelPiloto extends Momento {
  requisitos: { requisito: import('../dominio/piloto').Requisito; desde: string | null }[];
  faltan: number;
  inicio: string | null;
  jornadas: JornadaDePiloto[];
  resumen: import('../dominio/piloto').ResumenDelPiloto;
}
export interface ResultadoPiloto { cambio: boolean }

// --- F04 · Plan maestro (H04.2): objetivos con su indicador ---
export type UnidadDeObjetivo = import('../dominio/plan').UnidadDeObjetivo;
export type FuenteDeObjetivo = import('../dominio/plan').FuenteDeObjetivo;
export type SituacionDeObjetivo = import('../dominio/plan').SituacionDeObjetivo;
export type AvisoDeObjetivo = import('../dominio/plan').AvisoDeObjetivo;
/** Un objetivo con lo que ya se sabe de el. Valores en la unidad del objetivo: puntos base, enteros o centavos. */
export interface ObjetivoResumen {
  id: string; version: number; nombre: string; razon: string | null; indicador: string;
  unidad: UnidadDeObjetivo; fuente: FuenteDeObjetivo; fuenteNota: string | null;
  /** base: punto de partida. meta: en el de credito llega de «Credito» (metaFijada dice si Francisco ya la fijo). */
  base: number | null; meta: number | null; metaFijada: boolean;
  /** El valor de hoy y de cuando es: el dia de la lectura (AAAA-MM-DD) o el ultimo mes medido (AAAA-MM). null: sin datos. */
  actual: number | null; actualDe: string | null;
  /** Cuanto del camino se lleva, de 0 a 10000. */
  avancePb: number | null; faltaParaLaMeta: number | null; situacion: SituacionDeObjetivo;
  /** Solo en el de credito: lo que hay que decir junto al numero para que no engañe (va arriba sin asegurar, falta diciembre...). */
  aviso: AvisoDeObjetivo | null;
  corte: string; diasAlCorte: number; anio: number | null;
  archivadoEn: string | null; creadoEn: string;
  /** El dia que la persona escribio como inicio (null: no escribio ninguno) y el dia desde el que de verdad se cuenta. */
  inicio: string | null; empieza: string;
  /** Sus hitos, en resumen. En un objetivo «por hitos» ese avance es su valor de hoy; en los demas es solo un apoyo. */
  hitos: ResumenDeHitos;
  /** Las fichas que trabajan para el: directas, de sus hitos y de sus proyectos. Cada una cuenta una vez. */
  fichas: CuentaDeFichas;
}
export interface ResumenDeHitos { total: number; aceptados: number; avancePb: number | null }
/** Un paso del objetivo. pesoPb: su parte del 100 %. atrasado: su fecha ya paso y no esta aceptado. */
export interface HitoDeObjetivo { id: string; nombre: string; fecha: string | null; pesoPb: number; aceptadoEn: string | null; aceptadoNota: string | null; atrasado: boolean; /** Fichas ligadas a este hito. */ fichas: number }
export interface LecturaDeObjetivo { numero: number; fecha: string; valor: number; nota: string | null; registradaEn: string; vigente: boolean }
/** Un mes de «Credito» visto desde su objetivo: la medicion original, sin volver a capturarla. */
export interface MesDeObjetivo { mes: string; version: number; totalCentavos: number; creditoCentavos: number; acumuladoPb: number | null }
export interface ObjetivoDetalle extends Momento {
  objetivo: ObjetivoResumen;
  /** Solo en un objetivo «manual»: de la mas reciente a la mas vieja. */
  lecturas: LecturaDeObjetivo[];
  /** Solo en el de credito. */
  meses: MesDeObjetivo[];
  /** En su orden. */
  hitos: HitoDeObjetivo[];
  /** Las fichas que trabajan para el objetivo, cada una UNA vez, con los vinculos por los que llega. */
  fichas: FichaDelPlan[];
  /** Los proyectos que le sirven. */
  proyectos: ProyectoResumen[];
  /** Las decisiones que se tomaron por este objetivo. */
  decisiones: DecisionResumen[];
  historial: EventoHistorial[];
}
export interface Plan extends Momento {
  /** false: la base todavia no tiene las tablas de F04. */
  disponible: boolean;
  objetivos: ObjetivoResumen[];
  archivados: ObjetivoResumen[];
}
export interface ResultadoObjetivo { objetivoId: string; version: number; cambio: boolean }

// --- F06 · Proyecciones (H06.1). Un calculo con un supuesto, no una probabilidad (15.5). ---

/** Por que un objetivo todavia no se puede proyectar. */
export type MotivoSinProyeccion = 'sin_lecturas' | 'sin_mediciones' | 'sin_hitos';
/** De donde salen los numeros que se proyectan. La usa tambien un escenario como su «base usada» (H06.2). */
export interface BaseDeProyeccion {
  /** La unidad en la que se proyecta. El objetivo de credito se proyecta en dinero (pesos a credito). */
  unidad: 'porcentaje' | 'cantidad' | 'dinero';
  sinDatos: MotivoSinProyeccion | null;
  /** El primer mes del periodo (AAAA-MM) y todos sus meses, en orden. */
  desdeMes: string; meses: string[];
  /** El punto de partida y hacia donde va la meta: 1 si es subir, -1 si es bajar. */
  partida: number; sentido: 1 | -1;
  /** Contados desde la partida. meta null: no hay meta en esta unidad (credito sin estimado de compras). */
  meta: number | null; logrado: number;
  transcurridos: number; totales: number;
  /** Lo que de verdad se llevaba al terminar cada mes con dato (`mes` cuenta desde 1). Para dibujar el camino real. */
  historia: { mes: number; logrado: number }[];
  /** La curva planeada, si hay: un peso por mes en puntos base. */
  curva: { origen: 'hitos' | 'escrita'; pesos: number[] } | null;
  /** Habia una curva escrita, pero el objetivo cambio de meses y ya no corresponde. */
  curvaCaduca: boolean;
  /** Solo en el objetivo de credito. */
  credito: {
    anio: number; objetivoPb: number;
    /** El porcentaje acumulado: a este ritmo, asi cerraria el año. */
    cierrePb: number | null;
    estimadoCentavos: number | null; totalCentavos: number;
    nota: 'sin_estimado' | 'estimado_rebasado' | null;
    /** Meses anteriores al ultimo medido que no tienen medicion. */
    mesesSinMedir: string[];
  } | null;
}
export interface ProyeccionDeObjetivo extends BaseDeProyeccion {
  objetivoId: string; version: number; nombre: string; indicador: string; fuente: 'credito' | 'hitos' | 'manual'; corte: string;
  /** Hoy no pasa de la fecha de corte: todavia no hay resultado final. */
  enCurso: boolean;
  /** null: sin datos. */
  lineal: ProyeccionLineal | null;
  porCurva: ProyeccionPorCurva | null;
  /** Lo proyectado en linea recta, leido como valor del objetivo (partida ± proyectado). */
  proyectadoComoValor: number | null;
  /** ¿A este ritmo se llega? En credito se compara el porcentaje de cierre con el objetivo. */
  alcanza: boolean | null;
  /** Se le puede escribir una curva (los de hitos la toman de sus hitos). */
  admiteCurva: boolean;
  /** Sus escenarios guardados (H06.2), del mas nuevo al mas viejo; aparte, los archivados. */
  escenarios: EscenarioGuardado[]; escenariosArchivados: EscenarioGuardado[];
}

// --- F06 · Escenarios (H06.2): cambiar supuestos sin tocar datos. ---
export interface EscenarioGuardado {
  id: string; version: number; objetivoId: string; nombre: string;
  supuestos: SupuestosDeEscenario; resultado: ResultadoDeEscenario;
  /** La foto de los datos reales con los que se calculo, y cuando se tomo. */
  baseUsada: BaseDeEscenario; corte: string;
  /** Los datos reales de hoy ya no son los de la foto: las cifras guardadas son de entonces. */
  baseCambio: boolean;
  archivadoEn: string | null; creadoEn: string;
}
export interface ResultadoEscenario { escenarioId: string; version: number; cambio: boolean }

// --- F06 · Informe mensual y anual con corte (H06.3). Un informe emitido es una foto: no cambia. ---
export interface InformeEmitido extends VersionDeInforme { periodo: string; contenido: ContenidoDeInforme }
/** El informe de un mes o de un año. informe: la version que se muestra, o null si ese periodo no tiene informe. */
export interface InformeDePeriodo extends Momento {
  disponible: boolean; tipo: TipoDeInforme; periodo: string; desde: string; hasta: string; anterior: string | null; siguiente: string | null; esActual: boolean; futuro: boolean;
  /** De la mas nueva a la mas vieja. */
  versiones: VersionDeInforme[]; informe: InformeEmitido | null;
  /** La version que se muestra, comparada con las mediciones de la base (puerta de salida de F06). */
  conciliacion: Conciliacion | null;
  /** Los periodos de ese tipo que ya tienen informe, del mas nuevo al mas viejo. */
  emitidos: { periodo: string; versiones: number; corte: string }[];
  /** Solo en el informe anual: el cierre de ese año (H06.5). */
  cambioDeAnio: CambioDeAnio | null;
  /** El año pasado, si ya termino, tiene algo que contar y sigue sin cerrarse: la pantalla lo recuerda. */
  porCerrar: number | null;
}
/** Cerrar un año y abrir el siguiente (H06.5): como esta hoy y que pasaria, o paso, al cerrarlo. */
export interface CambioDeAnio {
  anio: number; siguiente: number;
  /** Hoy ya es del año siguiente o de despues: se puede cerrar. `desde` es el primer dia en que se puede. */
  terminado: boolean; desde: string;
  /** El cierre, con la version del informe anual que quedo como oficial. null: sigue abierto. */
  cierre: { cerradoEn: string; informeId: string; version: number } | null;
  /** Los pendientes sin cerrar hoy (Bandeja incluida): al cerrar el año siguen siendo los mismos. */
  abiertos: number;
  /** Cuantos de los doce meses tienen medicion de credito. */
  mesesMedidos: number;
  meta: { objetivoPb: number } | null;
  metaSiguiente: { objetivoPb: number; estimadoCentavos: number | null } | null;
}
export interface ResultadoCerrarAnio {
  anio: number; siguiente: number; informeId: string; version: number;
  /** false: el cierre se quedo con la version que ya habia, porque nada cambio desde entonces. */
  informeNuevo: boolean;
  abiertos: number; metaSiguiente: MetaDelSiguiente; objetivoPb: number | null;
}
export interface ResultadoInforme { informeId: string; tipo: TipoDeInforme; periodo: string; version: number; cambio: boolean }
/** El archivo que quedo guardado al exportar un informe (H06.4). */
export interface ResultadoExportarInforme { archivo: string; nombre: string; carpeta: string; bytes: number }
export interface Proyecciones extends Momento {
  disponible: boolean;
  objetivos: ProyeccionDeObjetivo[];
}
/** corrige: ese dia ya tenia un valor y este lo sustituye (el anterior queda en la lista). */
/** fichasPasadas: las fichas de los hitos quitados, que quedaron ligadas directo al objetivo. */
export interface ResultadoHitos { objetivoId: string; version: number; cambio: boolean; avancePb: number | null; fichasPasadas?: number | undefined }
export interface ResultadoLectura { objetivoId: string; numero: number; nueva: boolean; corrige: boolean }

// --- F04 · Proyectos y vinculos de las fichas con el plan (H04.4) ---
export type SituacionDeProyecto = import('../dominio/proyectos').SituacionDeProyecto;
export type CuentaDeFichas = import('../dominio/proyectos').CuentaDeFichas;
export const TIPOS_DE_DESTINO = ['objetivo', 'hito', 'proyecto'] as const;
export type TipoDeDestino = (typeof TIPOS_DE_DESTINO)[number];
/** A que puede servir una ficha. de: en un hito, el nombre de su objetivo. vigente: ahi todavia se pueden ligar fichas. */
export interface DestinoDePlan { tipo: TipoDeDestino; id: string; nombre: string; de: string | null; /** En un hito: el objetivo al que pertenece. */ objetivoId: string | null; vigente: boolean }
/** Una ficha vista desde el plan: cuantas evidencias tiene y por cuales vinculos llega. Aparece UNA vez aunque llegue por varios. */
export interface FichaDelPlan extends FichaResumen { evidencias: number; por: DestinoDePlan[] }
export interface ProyectoResumen {
  id: string; version: number; nombre: string; alcance: string | null; resultado: string | null; inicio: string | null; fin: string | null;
  situacion: SituacionDeProyecto; motivo: string | null; cerradoEn: string | null; creadoEn: string;
  /** El objetivo al que sirve, si lo dijo. */
  objetivo: { id: string; nombre: string; archivado: boolean } | null;
  /** Sus fichas, cada una contada una vez. */
  fichas: CuentaDeFichas;
  /** Su fecha de fin ya paso y sigue abierto. */
  atrasado: boolean;
}
export interface Proyectos extends Momento {
  disponible: boolean;
  /** Activos y en pausa. */
  proyectos: ProyectoResumen[];
  /** Terminados y cancelados. */
  cerrados: ProyectoResumen[];
}
export interface ProyectoDetalle extends Momento { proyecto: ProyectoResumen; fichas: FichaDelPlan[]; decisiones: DecisionResumen[]; historial: EventoHistorial[] }
/** «Pertenece a» de una ficha: sus vinculos vivos y a donde mas se puede ligar. */
export interface VinculosDeFicha { disponible: boolean; vinculos: DestinoDePlan[]; opciones: DestinoDePlan[] }
export interface ResultadoProyecto { proyectoId: string; version: number; cambio: boolean }
export interface ResultadoVinculo { fichaId: string; cambio: boolean }

/** F04 (H04.5): una decision con su dia de evaluacion. momento y dias dicen si ya toca (dias: cuantos faltan; negativo = atraso). */
export interface DecisionResumen {
  id: string; version: number; numero: number; problema: string; alternativas: string | null; decision: string; razon: string; resultadoEsperado: string | null;
  tomadaEl: string; evaluarEl: string;
  /** La evaluacion: las tres cosas llegan juntas. */
  valoracion: Valoracion | null; aprendizaje: string | null; evaluadaEn: string | null;
  momento: MomentoDeDecision; dias: number;
  /** La ficha que recuerda evaluarla. abierta: todavia no se completa ni se cancela. */
  recordatorio: { id: string; numero: number; estado: EstadoFicha; abierta: boolean } | null;
  /** La ficha donde nacio la decision, si nacio en una. */
  sobreFicha: { id: string; numero: number; titulo: string } | null;
  objetivo: { id: string; nombre: string } | null;
  proyecto: { id: string; nombre: string } | null;
}
export interface Decisiones extends Momento {
  disponible: boolean;
  /** Sin evaluar: la que toca antes, arriba. */
  pendientes: DecisionResumen[];
  /** Ya evaluadas: la mas reciente, arriba. */
  evaluadas: DecisionResumen[];
}
export interface DecisionDetalle extends Momento { decision: DecisionResumen; historial: EventoHistorial[] }
/** Lo que una ficha tiene que ver con las decisiones: la que recuerda evaluar y las que nacieron en ella. */
export interface DecisionesDeFicha { disponible: boolean; recuerda: DecisionResumen | null; nacidas: DecisionResumen[] }
/** fichaId: la ficha-recordatorio. fichaCerrada: al evaluar, el recordatorio quedo completado. */
/** Una version guardada de un resumen. corte: el instante en que se leyeron los datos; al editar se conserva. */
export interface VersionDeInforme { id: string; version: number; origen: 'generado' | 'editado'; corte: string; creadoEn: string }
export interface InformeSemanal extends VersionDeInforme { periodo: string; contenido: ContenidoDeResumen }
/** El resumen de una semana (lunes a domingo). informe: la version que se muestra, o null si esa semana no tiene resumen. */
export interface ResumenSemanal {
  disponible: boolean; ahora: string; hoy: string; zona: string; lunes: string; domingo: string; esActual: boolean; futura: boolean;
  informe: InformeSemanal | null; versiones: VersionDeInforme[]; semanas: { lunes: string; versiones: number }[];
}
export interface ResultadoResumen { informeId: string; periodo: string; version: number; cambio: boolean }
export interface ResultadoDecision { decisionId: string; numero: number; version: number; cambio: boolean; fichaId: string | null; fichaCerrada: boolean }

// ---------------------------------------------------------------------------
// F05 · Rendimiento y tiempo
// ---------------------------------------------------------------------------
export type ClaveDeIndicador = import('../dominio/indicadores').ClaveDeIndicador;
export type TipoDePeriodo = import('../dominio/indicadores').TipoDePeriodo;
/**
 * Un renglon de un indicador: lo que se conto y la ficha a la que pertenece. a y b son el dia o el instante que explican el renglon
 * (por ejemplo, el limite original y la hora de cierre); nota, el motivo de una devolucion o la clase de revision.
 */
export interface RenglonDeIndicador {
  id: string; fichaId: string; numero: number; titulo: string; estado: EstadoFicha;
  a: string | null; b: string | null; contacto: string | null; dias: number | null; nota: string | null;
}
export type GrupoDeIndicador = import('../dominio/indicadores').GrupoArmado<RenglonDeIndicador>;
/** pb: el porcentaje en puntos base; null es «sin datos» (sin denominador), nunca 0 %. */
export type Indicador = import('../dominio/indicadores').IndicadorArmado<RenglonDeIndicador>;
/** periodo: el lunes de la semana o el mes AAAA-MM. siguiente es null en el periodo actual: no se miran periodos que no han empezado. */
export interface DatosDeIndicadores {
  tipo: TipoDePeriodo; periodo: string; desde: string; hasta: string; anterior: string; siguiente: string | null; esActual: boolean;
  hoy: string; corte: string; zona: string; indicadores: Indicador[];
}

// --- F05 · H05.2 Avance de proveedores por etapa ---

/** Una etapa de un proveedor, reconstruida del historial. dias: acumulado por situacion; su suma son los dias de alta. */
export interface EtapaDeAvance {
  etapa: ClaveDeEtapa; situacion: SituacionDeEtapa;
  desde: string; diasEnLaActual: number;
  dias: Record<SituacionDeEtapa, number>;
  cambios: number;
  /** Por que esta detenida o por que no aplica; null en las demas situaciones. */
  motivo: string | null;
}
export interface ProveedorConAvance {
  proveedorId: string; nombre: string; tipo: TipoDeProveedor | null;
  alta: string; diasDeAlta: number;
  etapas: EtapaDeAvance[];                // las seis, en su orden
}
/** logradas entre los proveedores a los que la etapa les aplica; pb null = «sin datos». */
export interface ResumenDeEtapaDeAvance {
  etapa: ClaveDeEtapa; cuentas: Record<SituacionDeEtapa, number>;
  logradas: number; aplican: number; pb: number | null;
  detenidaMasVieja: number | null;
}
/** Solo proveedores activos. inactivos: cuantos se dejaron fuera por estar dados de baja. */
export interface AvanceDeProveedores extends Momento {
  proveedores: ProveedorConAvance[];
  resumen: ResumenDeEtapaDeAvance[];
  inactivos: number;
}

// --- F05 · H05.3 Registro de tiempo ---

export type CategoriaDeTiempo = import('../dominio/tiempo').CategoriaDeTiempo;
/** traslapeMin: minutos de este tramo que caen sobre otros (se avisa; no se suman dos veces). detenidoId: el reloj que corría y se detuvo al iniciar otro. */
// --- F05 · H05.4 Puntaje ponderado opcional (15.4) ---
export type CriterioDePuntaje = 'impacto' | 'urgencia' | 'economico' | 'riesgo' | 'libera' | 'directivo';
/** puntos null = «sin calificar» (falta al menos un valor). puestos: cuantos de los seis valores ya tiene. */
export interface PuntajeDeFicha { puntos: number | null; puestos: number }
export interface ResultadoValoracion extends PuntajeDeFicha { fichaId: string; version: number }
export interface ValoracionDeFicha extends PuntajeDeFicha, Momento {
  /** El puntaje esta encendido en Configuracion. Apagado: lo demas viene vacio. */
  activo: boolean;
  /** La ficha sigue abierta: solo asi se puede calificar. */
  abierta: boolean;
  version: number; valores: Record<CriterioDePuntaje, number | null>; valoradaEn: string | null;
  desglose: { criterio: CriterioDePuntaje; peso: number; valor: number | null; puntos: number | null }[];
}

export interface ResultadoTiempo { registroId: string; version: number; minutos: number; traslapeMin: number; detenidoId: string | null }
export interface FichaDeTiempo { id: string; numero: number; titulo: string; estado: EstadoFicha }
/** Un tramo de trabajo real. fin null = el reloj sigue corriendo y `minutos` cuenta hasta la lectura. */
export interface TramoDeTiempo {
  id: string; version: number; fecha: string; inicio: string; fin: string | null; minutos: number;
  /** Hora local «HH:mm». hasta null = sigue corriendo. Minutos contados desde las 00:00 de su día (pasa de 1440 si cruza la medianoche). */
  desde: string; hasta: string | null; desdeMin: number; hastaMin: number; cruzaDia: boolean;
  categoria: CategoriaDeTiempo; ficha: FichaDeTiempo | null; nota: string | null; origen: 'reloj' | 'a_mano';
  anulado: { en: string; motivo: string } | null;
  /** Se encima con otro tramo vivo. olvidado: el reloj lleva más de 16 horas corriendo. */
  seEncima: boolean; olvidado: boolean;
}
/** Un renglón de «planeado contra real»: una ficha, o lo que no es de ninguna ficha agrupado por categoría. null = sin plan o sin registro. */
export interface RenglonDeTiempo {
  clave: string; ficha: FichaDeTiempo | null; categoria: CategoriaDeTiempo | null;
  planeadoMin: number | null; realMin: number | null; diferenciaMin: number | null;
}
export interface DiaDeTiempo { dia: string; planeadoMin: number | null; realMin: number | null }
/** Un bloque de la Agenda que cuenta como planeado (Trabajo o Reunión). */
export interface BloquePlaneado { inicioMin: number; finMin: number; tipo: 'trabajo' | 'reunion'; titulo: string | null; ficha: FichaDeTiempo | null }
export interface DatosDeTiempo extends Momento {
  dia: string; anterior: string; siguiente: string | null; esHoy: boolean;
  /** El reloj que corre ahora, sea del día que sea. */
  enCurso: TramoDeTiempo | null;
  tramos: TramoDeTiempo[]; anulados: TramoDeTiempo[];
  /** realMin null = «sin registro»; planeadoMin null = «sin plan». */
  realMin: number | null; brutoMin: number; traslapeMin: number; porCategoria: Record<CategoriaDeTiempo, number>;
  /** Un tramo del día se encima con otro que empezó el día anterior (ese rato ya se contó allá) o con uno del día siguiente (se cuenta aquí). */
  encimaConElAnterior: boolean; encimaConElSiguiente: boolean;
  planeadoMin: number | null; diferenciaMin: number | null;
  bloques: BloquePlaneado[];
  /** La hora local de la lectura, «HH:mm». */
  horaActual: string;
  comparacion: RenglonDeTiempo[];
  semana: DiaDeTiempo[];
  /** Fichas abiertas para elegir en el reloj y al anotar. */
  fichas: FichaDeTiempo[];
}
/** Lo mínimo para avisar en todo el programa que el reloj está corriendo. */
export interface RelojEnCurso extends Momento { enCurso: TramoDeTiempo | null }
/** El tiempo de una ficha: lo estimado (su duración) contra lo real (todos sus tramos vivos). */
export interface TiempoDeFicha extends Momento {
  disponible: boolean;
  estimadoMin: number | null; realMin: number | null; diferenciaMin: number | null; tramos: number;
  /** El reloj que corre ahora. deEstaFicha dice si es de esta ficha. */
  enCurso: TramoDeTiempo | null; deEstaFicha: boolean;
}
