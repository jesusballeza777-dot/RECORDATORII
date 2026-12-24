import { FORMATOS_DE_INFORME } from '../dominio/exportacion';
import { LARGO_DE_LA_NOTA_DE_INFORME, TIPOS_DE_INFORME } from '../dominio/informe';
import { TIPOS_DE_PERIODO } from '../dominio/indicadores';
import { diaValido } from '../dominio/fechas';
import { CATEGORIAS_DE_TIEMPO } from '../dominio/tiempo';
import { DIAS_PARA_DECIDIR, PARTES_DE_USO, SECCIONES_OCULTABLES } from '../dominio/uso';
import { MAXIMO_DE_CAPTURA_S, REQUISITOS } from '../dominio/piloto';
import { z } from 'zod';
import {
  ABASTOS, COLORES_DE_NOTA, CONSULTAS, DESTINOS_DE_MOVER, FORMATOS_DE_EXPORTACION, GRUPOS_DE_BITACORA, GRUPOS_DE_FICHAS, MEDIOS, MODOS_DE_BURBUJA, OPERACIONES, ORIGENES, ORIGENES_DE_MEDICION,
  TAREAS_360, TEMAS_DE_RETRO, TIPOS_DE_DESTINO, TIPOS_DE_EVIDENCIA, TIPOS_DE_PROVEEDOR,
} from './tipos';
import { TIPOS_DE_CONDICION } from '../dominio/condiciones';
import { SITUACIONES_ELEGIBLES } from '../dominio/etapas';
import { RESPUESTAS } from '../dominio/gestiones';
import { TIPOS_DE_BLOQUE } from '../dominio/agenda';
import { FRECUENCIAS, REGLAS_DE_INHABIL } from '../dominio/rutinas';
import { DE_QUIEN } from '../dominio/solicitudes';
import { ETAPAS } from '../dominio/expediente';
import { FUENTES_DE_OBJETIVO, UNIDADES_DE_OBJETIVO } from '../dominio/plan';
import { VALORACIONES } from '../dominio/decisiones';
import { SITUACIONES_DE_PROYECTO } from '../dominio/proyectos';

// Todo lo que cruza el puente se valida aqui (apartado 12.4).

export const esquemaConsulta = z.enum(CONSULTAS);
export const esquemaOperacion = z.enum(OPERACIONES);

/** Lo crea la interfaz con crypto.randomUUID() al abrir el formulario. */
export const esquemaOperacionId = z.uuid();

export const entradaVacia = z.union([z.undefined(), z.null(), z.strictObject({})]);

/** 0 = ahora. 10 = da tiempo de cerrar la ventana con la X antes de que llegue el aviso. */
export const entradaProbarAviso = z.strictObject({
  esperaSegundos: z.union([z.literal(0), z.literal(10)]),
});
export type EntradaProbarAviso = z.infer<typeof entradaProbarAviso>;

// --- Piezas comunes ---

export const id = z.uuid();
export const version = z.number().int().min(1);
/** Dia como AAAA-MM-DD. Que el dia exista lo comprueba el dominio (FECHA_INVALIDA). */
export const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
/** Hora de reloj local, HH:mm. */
export const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const textoCorto = z.string().trim().min(1).max(500);
const textoLargo = z.string().trim().min(1).max(10_000);

// --- Operaciones F01 (apartado 14.2) ---

/** Dia y hora como los ve Francisco. El programa los convierte con la zona del espacio. */
export const cuandoLocal = z.strictObject({ dia, hora });

export const entradaCapturar = z.strictObject({
  texto: textoLargo,                                  // hasta 10,000 caracteres, no vacio
  origen: z.enum(ORIGENES),
  recordar: cuandoLocal.optional(),                   // "Recordarme" (11.2): crea una revision al capturar
  // F02: un pendiente sugerido por una etapa nace ya ligado a su proveedor (9.3).
  proveedorId: id.optional(),
  etapaClave: z.enum(ETAPAS).optional(),
  // H03.10: cuantos segundos tomo la captura rapida (16.6). Solo se guarda como medida; no cambia nada mas.
  segundos: z.number().int().min(0).max(MAXIMO_DE_CAPTURA_S).optional(),
});

export const camposEditables = z.strictObject({
  titulo: textoCorto.nullable(),
  resultadoEsperado: textoLargo.nullable(),
  criterio: textoLargo.nullable(),
  requiereValidacion: z.boolean(),
  requiereEvidencia: z.boolean(),
  siguienteAccion: textoCorto.nullable(),
  duracionMin: z.number().int().min(1).max(24 * 60).nullable(),
  planFecha: dia.nullable(),
  // F02: a que proveedor, etapa y taller pertenece la ficha. null la deja sin ligar.
  proveedorId: id.nullable(),
  etapaClave: z.enum(ETAPAS).nullable(),
  tallerId: id.nullable(),
}).partial().refine((c) => Object.keys(c).length > 0);

export const entradaEditarFicha = z.strictObject({ fichaId: id, version, campos: camposEditables });

/**
 * Datos que las reglas exigen (motivo, siguiente accion, fecha) llegan como texto libre o nulo:
 * si faltan, la regla responde con su propio codigo (FALTA_MOTIVO...) y no con ENTRADA_INVALIDA.
 */
const opcionalCorto = z.string().trim().max(500).nullish();
const opcionalLargo = z.string().trim().max(10_000).nullish();

export const evidencia = z.strictObject({ tipo: z.enum(TIPOS_DE_EVIDENCIA), contenido: textoLargo });

export const entradaMoverEstado = z.strictObject({
  fichaId: id, version, destino: z.enum(DESTINOS_DE_MOVER),
  datos: z.strictObject({ siguienteAccion: opcionalCorto, planFecha: dia.nullish() }),
});
export const entradaCompletar = z.strictObject({
  fichaId: id, version, resultado: opcionalLargo, evidencia: evidencia.optional(),
});
export const entradaCancelar = z.strictObject({ fichaId: id, version, motivo: opcionalLargo });

// --- F03 · Tareas del 360 (5.5, 14.2). El 360 no esta conectado: solo se anota el folio. ---
/** tipo null = la ficha deja de ser una tarea del 360. */
export const entradaLigar360 = z.strictObject({ fichaId: id, version, tipo: z.enum(TAREAS_360).nullable() });
// Rutinas (R10, H03.4). La regla viaja completa; lo que no aplica a la frecuencia se ignora.
const reglaDeSerie = {
  titulo: z.string().trim().min(1).max(200),
  frecuencia: z.enum(FRECUENCIAS),
  diasSemana: z.array(z.number().int().min(1).max(7)).max(7).nullish(),
  diaMes: z.number().int().min(1).max(31).nullish(),
  termina: dia.nullish(),
  inhabil: z.enum(REGLAS_DE_INHABIL).optional(),
};
/** Lo que se anota en las fichas futuras que la rutina ya no pide (cancelar exige motivo). */
const motivoDeRutina = z.string().trim().min(1).max(200);
export const entradaCrearSerie = z.strictObject({ ...reglaDeSerie, inicia: dia });
/** «Editar las futuras»: cambia la regla de hoy en adelante. El inicio no se toca. */
export const entradaEditarSerie = z.strictObject({ serieId: id, ...reglaDeSerie, motivo: motivoDeRutina });
export const entradaTerminarSerie = z.strictObject({ serieId: id, motivo: motivoDeRutina });
/** hasta: solo hoy y los 7 dias siguientes (14.2). Sin fecha, los 7 dias. */
export const entradaGenerarOcurrencias = z.strictObject({ hasta: dia.optional() });

// --- H03.5 · Agenda ---
/** La hora de fin de un bloque llega hasta las 24:00. */
const horaFin = z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/);
const tituloDeBloque = z.string().trim().max(120);
/**
 * moverBloque (14.2): un bloque existente (con su id) o uno nuevo (con su tipo). Solo un bloque de trabajo se liga a una ficha.
 * Nunca toca promesa ni limite (R07).
 */
export const entradaMoverBloque = z.union([
  z.strictObject({ bloqueId: id, fecha: dia, inicio: hora, fin: horaFin, titulo: tituloDeBloque.optional() }),
  z.strictObject({ tipo: z.enum(TIPOS_DE_BLOQUE), fichaId: id.nullish(), titulo: tituloDeBloque.optional(), fecha: dia, inicio: hora, fin: horaFin })
    .refine((e) => !e.fichaId || e.tipo === 'trabajo'),
]);
export const entradaQuitarBloque = z.strictObject({ bloqueId: id });
/** fijarPrioridades (14.2): la lista completa del dia, en orden. El maximo de tres y lo repetido los dice la operacion, con su texto. */
/** registrarMedicion (14.2): las compras de un mes en centavos enteros. Las reglas (credito no mayor que el total, mes no futuro) las revisa la operacion. */
const centavos = z.number().int().min(0).max(100_000_000_000_00);
export const entradaRegistrarMedicion = z.strictObject({ mes: z.string().regex(/^\d{4}-\d{2}$/), totalCentavos: centavos, creditoCentavos: centavos, fuente: z.string().max(200) });
/** fijarMeta (14.2): objetivo en puntos base y compras estimadas del año (opcional). Los limites los revisa la operacion para responder con su codigo. */
export const entradaFijarMeta = z.strictObject({ anio: z.number().int(), objetivoPb: z.number().int(), estimadoCentavos: z.number().int().nullish() });
export const entradaFijarPrioridades = z.strictObject({ fecha: dia, fichas: z.array(id).max(12) });
/** guardarVista (H03.9): un filtro con nombre. Los valores llegan como texto; que valgan para esa lista lo revisa la regla (FILTRO_INVALIDO). */
const valorDeFiltro = z.string().max(64).optional();
export const entradaGuardarVista = z.strictObject({
  vistaId: id.optional(), nombre: z.string().max(200), grupo: z.enum(['abiertas', 'cerradas']),
  filtro: z.strictObject({
    proveedorId: valorDeFiltro, tipo: valorDeFiltro, tallerId: valorDeFiltro, estado: valorDeFiltro, etapa: valorDeFiltro,
    personaId: valorDeFiltro, fecha: valorDeFiltro, tarea360: valorDeFiltro,
  }),
});
export const entradaQuitarVista = z.strictObject({ vistaId: id });
/** fecha: el dia en que se pierde el descuento. null = la ficha ya no tiene pronto pago. */
export const entradaFijarProntoPago = z.strictObject({ fichaId: id, version, fecha: dia.nullable() });
/** fecha: el dia en que se hizo en el 360. Sin folio = «la hice, me falta el folio»: la ficha sigue abierta (R16). */
export const entradaRegistrarFolio360 = z.strictObject({
  fichaId: id, version, folio: z.string().trim().max(120).nullish(), fecha: dia,
});

export const entradaReabrir = z.strictObject({
  fichaId: id, version, motivo: opcionalLargo, siguienteAccion: opcionalCorto, planFecha: dia.nullish(),
});
/** El dia y la hora llegan como los ve Francisco; el programa los convierte con la zona del espacio. */
export const limite = z.discriminatedUnion('tipo', [
  z.strictObject({ tipo: z.literal('dia'), dia }),
  z.strictObject({ tipo: z.literal('instante'), dia, hora }),
]);
export const entradaFijarLimite = z.strictObject({ fichaId: id, version, limite, motivo: opcionalLargo });
export const entradaAgregarEvidencia = z.strictObject({ fichaId: id, tipo: z.enum(TIPOS_DE_EVIDENCIA), contenido: textoLargo });
export const entradaArchivar = z.strictObject({ fichaId: id, version });

// --- Recordatorios y avisos (H01.8) ---

/** En F01 las revisiones las pone Francisco a mano. Los demas motivos llegan con F02 y F03. */
/** bloquear (14.2): que la detiene, quien puede resolverlo y cuando se vuelve a revisar. Lo que falte lo dice la operacion. */
export const entradaBloquear = z.strictObject({ fichaId: id, version, causa: opcionalCorto, responsable: opcionalCorto, revision: cuandoLocal.nullish() });
/** agregarDependencia (14.2): esta ficha depende de la previa. condicion: que se necesita de ella. */
export const entradaAgregarDependencia = z.strictObject({ fichaId: id, previaId: id, condicion: opcionalCorto });
export const entradaQuitarDependencia = z.strictObject({ fichaId: id, previaId: id, motivo: opcionalCorto });
export const entradaProgramarRevision = z.strictObject({
  fichaId: id, motivo: z.literal('manual'), cuando: cuandoLocal, confirmarPasada: z.boolean().optional(),
});
export const entradaPosponerAviso = z.strictObject({
  avisoId: id,
  hasta: z.union([z.strictObject({ minutos: z.number().int().min(1).max(7 * 24 * 60) }), cuandoLocal]),
});
/** R03: un aviso solo se atiende reprogramando con motivo, cambiando el limite o cerrando la ficha. */
export const resolucion = z.discriminatedUnion('tipo', [
  z.strictObject({ tipo: z.literal('reprogramar'), cuando: cuandoLocal, motivo: opcionalLargo }),
  z.strictObject({ tipo: z.literal('cambiarLimite'), limite, motivo: opcionalLargo }),
  z.strictObject({ tipo: z.literal('completar'), resultado: opcionalLargo, evidencia: evidencia.optional() }),
  z.strictObject({ tipo: z.literal('cancelar'), motivo: opcionalLargo }),
]);
export const entradaAtenderAviso = z.strictObject({ avisoId: id, resolucion });

// --- Configuracion (11.11) ---

const diaLaboral = z.number().int().min(1).max(7);
export const esquemasDeConfiguracion = {
  avisos: z.strictObject({ mostrarTitulo: z.boolean(), silencioDesde: hora, silencioHasta: hora, repasoManana: z.boolean() }),
  programa: z.strictObject({
    iniciarConWindows: z.boolean(),
    atajo: z.string().regex(/^(Control|Alt|Shift)(\+(Control|Alt|Shift)){0,2}\+([A-Z]|F([1-9]|1[0-2]))$/),
    tema: z.enum(['claro', 'oscuro', 'sistema']),
  }),
  jornada: z.strictObject({
    dias: z.array(diaLaboral).max(7).refine((d) => new Set(d).size === d.length),
    inicio: hora, fin: hora, reservaMin: z.number().int().min(0).max(600),
    comidaMin: z.number().int().min(0).max(600).optional(),
    inhabiles: z.array(dia).max(400),
    nombres: z.record(dia, z.string().max(80)).optional(),
  }).refine((j) => j.inicio < j.fin),
  respaldo: z.strictObject({ carpeta: z.string().min(1).max(1000).nullable() }),
  burbuja: z.strictObject({ activa: z.boolean(), mostrarTexto: z.boolean() }),
  reglas: z.strictObject({ diasProntoPago: z.number().int().min(1).max(15), gestionesParaEscalar: z.number().int().min(2).max(9) }),
  puntaje: z.strictObject({ activo: z.boolean() }),
  menu: z.strictObject({ ocultas: z.array(z.enum(SECCIONES_OCULTABLES)).max(SECCIONES_OCULTABLES.length).refine((o) => new Set(o).size === o.length) }),
} as const;
export const entradaGuardarConfiguracion = z.discriminatedUnion('clave', [
  z.strictObject({ clave: z.literal('avisos'), valor: esquemasDeConfiguracion.avisos }),
  z.strictObject({ clave: z.literal('programa'), valor: esquemasDeConfiguracion.programa }),
  z.strictObject({ clave: z.literal('jornada'), valor: esquemasDeConfiguracion.jornada }),
  z.strictObject({ clave: z.literal('respaldo'), valor: esquemasDeConfiguracion.respaldo }),
  z.strictObject({ clave: z.literal('burbuja'), valor: esquemasDeConfiguracion.burbuja }),
  z.strictObject({ clave: z.literal('reglas'), valor: esquemasDeConfiguracion.reglas }),
  z.strictObject({ clave: z.literal('puntaje'), valor: esquemasDeConfiguracion.puntaje }),
  z.strictObject({ clave: z.literal('menu'), valor: esquemasDeConfiguracion.menu }),
]);

// --- F10 · H10.5 Registro de uso: que pantalla y que dia. Nada mas. ---
export const entradaAnotarUso = z.strictObject({ parte: z.enum(PARTES_DE_USO) });
/** El archivo de uso, tal como se guarda. Un archivo con otra forma se descarta entero. */
const diaQueExiste = dia.refine((d) => { try { diaValido(d); return true; } catch { return false; } });
export const esquemaRegistroDeUso = z.strictObject({
  desde: diaQueExiste.nullable(),
  partes: z.partialRecord(z.enum(PARTES_DE_USO), z.strictObject({ ultima: diaQueExiste, dias: z.array(diaQueExiste).max(DIAS_PARA_DECIDIR) })),
  atrasos: z.array(diaQueExiste).max(2).optional(),
});

// --- F05 · H05.4 Puntaje ponderado opcional (15.4) ---
const valorDePuntaje = z.number().int().min(0).max(5).nullable();
/** version 0 = la ficha todavia no tiene valoracion. Un valor null es «todavia no lo califico». */
export const entradaValorarFicha = z.strictObject({
  fichaId: id, version: z.number().int().min(0),
  valores: z.strictObject({ impacto: valorDePuntaje, urgencia: valorDePuntaje, economico: valorDePuntaje, riesgo: valorDePuntaje, libera: valorDePuntaje, directivo: valorDePuntaje }),
});

// --- Ordenes de escritorio (no escriben en la base) ---

export const entradaGuardarBorrador = z.strictObject({
  texto: z.string().max(10_000), origen: z.enum(ORIGENES), operacionId: id,
});
export const entradaAbrirFicha = z.strictObject({ fichaId: id });
/** La frase viaja solo del formulario al proceso principal: nunca se guarda en la base ni en el registro. */
const frase = z.string().min(1).max(200);
export const entradaGuardarFrase = z.strictObject({ frase, confirmacion: z.string().max(200) });
export const entradaRestaurar = z.strictObject({ archivo: z.string().min(1).max(1000).regex(/\.axbk$/i), frase });
/** sinCifrar: Francisco confirmo en pantalla que la exportacion sale sin cifrar (14.2). */
export const entradaExportar = z.strictObject({ formato: z.enum(FORMATOS_DE_EXPORTACION), sinCifrar: z.literal(true) });
/** Cerrar un año y abrir el siguiente (H06.5). */
export const entradaCerrarAnio = z.strictObject({ anio: z.number().int(), nota: z.string().max(LARGO_DE_LA_NOTA_DE_INFORME).nullish() });
/** Exportar una version emitida de un informe (H06.4). */
/** H10.3 · Medir la rapidez: con los datos propios (solo lee) o con una base aparte de datos ficticios. */
export const entradaMedirRapidez = z.strictObject({ con: z.enum(ORIGENES_DE_MEDICION) });
export const entradaExportarInforme = z.strictObject({ tipo: z.enum(TIPOS_DE_INFORME), periodo: z.string().max(7), version: z.number().int().min(1), formato: z.enum(FORMATOS_DE_INFORME) });

// --- Consultas ---

/** exacto: mismo texto sin importar mayusculas ni espacios de mas (R13). Si no, busca por palabras. */
export const entradaFichas = z.strictObject({ grupo: z.enum(GRUPOS_DE_FICHAS) });
export const entradaBuscar = z.strictObject({ texto: z.string().max(10_000), exacto: z.boolean() });

export const entradaFicha = z.strictObject({ fichaId: id });

// --- F02 · Proveedores (apartados 9 y 14.2) ---

const nombre = z.string().trim().min(1).max(200);
const opcional = (largo: number) => z.string().trim().max(largo).nullish();
/** Sin proveedorId crea; con proveedorId y version edita. Solo el nombre es obligatorio (9.4). */
export const entradaGuardarProveedor = z.strictObject({
  proveedorId: id.optional(), version: version.optional(),
  nombre, tipo: z.enum(TIPOS_DE_PROVEEDOR).nullish(), abasto: z.enum(ABASTOS).nullish(),
  folio360: opcional(100), activo: z.boolean().optional(),
});
/** proveedorId null: persona interna. Que la zona exista lo comprueba la operacion (ZONA_INVALIDA). */
export const entradaGuardarContacto = z.strictObject({
  contactoId: id.optional(), proveedorId: id.nullable(),
  nombre, puesto: opcional(200), medio: z.enum(MEDIOS).nullish(), zona: z.string().trim().min(1).max(64),
  activo: z.boolean().optional(),
});
export const entradaGuardarTaller = z.strictObject({
  tallerId: id.optional(), nombre, estadoMx: z.string().trim().min(1).max(100), activo: z.boolean().optional(),
});
/** vinculado false quita la cobertura (para corregir un error); el historial conserva las dos cosas. */
export const entradaVincularTaller = z.strictObject({ proveedorId: id, tallerId: id, vinculado: z.boolean().optional() });
export const entradaProveedor = z.strictObject({ proveedorId: id });
/** valor: dias, centavos enteros o puntos base segun el tipo; las reglas responden con su propio codigo si falta. */
export const entradaRegistrarCondicion = z.strictObject({
  proveedorId: id, tipo: z.enum(TIPOS_DE_CONDICION),
  valor: z.number().int().nullish(), detalle: z.string().trim().max(1000).optional(),
  vigenteDesde: dia.optional(), vigenteHasta: dia.nullish(),
});
const condicionDeEtapa = entradaRegistrarCondicion.omit({ proveedorId: true });
/** R15: lograda pide evidencia; detenida y no aplica piden motivo. Las reglas responden con su propio codigo. */
export const entradaResolverEtapa = z.strictObject({
  proveedorId: id, etapa: z.enum(ETAPAS), situacion: z.enum(SITUACIONES_ELEGIBLES),
  evidencia: z.string().trim().max(2000).optional(), motivo: z.string().trim().max(500).optional(),
  condiciones: z.array(condicionDeEtapa).max(2).optional(),
});
/**
 * R02: persona, que se pide y revision son obligatorios, pero llegan opcionales para que la regla
 * responda con su codigo (FALTA_REVISION) y la pantalla conserve lo escrito (T02).
 */
export const entradaSolicitar = z.strictObject({
  fichaId: id, version,
  personas: z.array(z.strictObject({
    contactoId: id,
    promesa: z.strictObject({ cuando: cuandoLocal, de: z.enum(DE_QUIEN) }).optional(),
  })).max(12),
  queSePide: z.string().trim().max(500).optional(),
  revision: cuandoLocal.optional(),
  minimo: z.number().int().min(1).max(12).optional(),
});
/**
 * Cierre del dia (H03.7, R09). Lo que cada decision necesita llega opcional para que la regla responda con su
 * propio codigo (FALTA_FECHA, FALTA_MOTIVO, FALTA_PERSONA...) y la pantalla conserve lo escrito.
 */
export const decisionDeCierre = z.discriminatedUnion('tipo', [
  z.strictObject({ tipo: z.literal('completar'), resultado: opcionalLargo }),
  z.strictObject({ tipo: z.literal('reprogramar'), planFecha: dia.nullish() }),
  z.strictObject({ tipo: z.literal('delegar'), contactoId: id.nullish(), queSePide: z.string().trim().max(500).nullish(), revision: cuandoLocal.nullish() }),
  z.strictObject({ tipo: z.literal('cancelar'), motivo: opcionalLargo }),
  z.strictObject({ tipo: z.literal('dejar') }),
]);
/** Guarda (o quita, con null) la decision de una ficha mientras el dia no se cierra. */
export const entradaDecidirEnCierre = z.strictObject({ fecha: dia, fichaId: id, version, decision: decisionDeCierre.nullable() });
/** cerrarJornada (14.2): fecha y decisiones, una por ficha. */
export const entradaCerrarJornada = z.strictObject({
  fecha: dia,
  decisiones: z.array(z.strictObject({ fichaId: id, version, decision: decisionDeCierre })).max(5000),
});

/**
 * 11.4: medio, que respondio y proxima revision. Llegan opcionales para que la regla responda con su
 * codigo (FALTA_MEDIO, FALTA_REVISION) y la pantalla conserve lo escrito.
 */
export const entradaRegistrarGestion = z.strictObject({
  fichaId: id, version, solicitudId: id,
  medio: z.enum(MEDIOS).optional(), respuesta: z.enum(RESPUESTAS).optional(),
  resumen: z.string().trim().max(2000).optional(),
  revision: cuandoLocal.optional(),
  promesa: z.strictObject({ cuando: cuandoLocal, de: z.enum(DE_QUIEN) }).optional(),
});
/** H02.6 · Entregas (14.2). La descripcion y el motivo llegan opcionales para que la regla responda con su codigo. */
export const entradaRegistrarEntrega = z.strictObject({ fichaId: id, version, solicitudId: id, descripcion: z.string().trim().max(2000).optional() });
export const entradaDevolver = z.strictObject({
  fichaId: id, version, entregaId: id, motivo: opcionalLargo,
  promesa: z.strictObject({ cuando: cuandoLocal, de: z.enum(DE_QUIEN) }).optional(),
  revision: cuandoLocal.optional(),
});
export const entradaAceptarEntrega = z.strictObject({
  fichaId: id, version, entregaId: id, siguienteAccion: z.string().trim().max(500).optional(), planFecha: dia.optional(),
});
export const entradaDescartarSolicitud = z.strictObject({ solicitudId: id, motivo: opcionalLargo });
export const entradaRegistrarRetro = z.strictObject({ proveedorId: id, tema: z.enum(TEMAS_DE_RETRO), nota: z.string().trim().min(1).max(2000) });

export const entradaBitacora = z.strictObject({
  antesDe: z.number().int().positive().optional(),
  grupo: z.enum(GRUPOS_DE_BITACORA).optional(),
  texto: z.string().max(200).optional(),
}).optional();

// --- Notas rapidas (decision L93) ---
// Una nota necesita al menos un caracter que se vea (no solo espacios ni marcas invisibles).
const textoDeNota = z.string().trim().min(1).max(2000).refine((t) => t.replace(/[\s\u200B-\u200D\u2060\uFEFF]/g, '') !== '');
export const entradaGuardarNota = z.strictObject({
  notaId: id.optional(), version: version.optional(),               // sin notaId: nota nueva
  texto: textoDeNota, color: z.enum(COLORES_DE_NOTA).optional(), fijada: z.boolean().optional(),
  fichaId: id.nullable().optional(),                                  // null: quitarle la ficha
});
export const entradaArchivarNota = z.strictObject({ notaId: id, version, archivada: z.boolean() });
export const entradaConvertirNota = z.strictObject({ notaId: id, version, recordar: cuandoLocal.optional() });
export const entradaNotas = z.union([z.undefined(), z.null(), z.strictObject({ archivadas: z.boolean().optional() })]);

/** Trae la ventana principal al frente; con "ir" la deja en esa pantalla. Lo usa la burbuja flotante. */
export const entradaAbrirPrincipal = z.strictObject({ ir: z.enum(['hoy', 'avisos', 'bandeja', 'notas', 'agenda', 'cierre']).optional() });
/** Tamaño de la burbuja flotante. */
export const entradaBurbuja = z.strictObject({ modo: z.enum(MODOS_DE_BURBUJA) });

export const esquemasDeConsulta = {
  diagnostico: entradaVacia,
  ficha: entradaFicha,
  buscar: entradaBuscar,
  borrador: entradaVacia,
  bandeja: entradaVacia,
  fichas: entradaFichas,
  avisos: entradaVacia,
  configuracion: entradaVacia,
  momento: entradaVacia,
  hoy: entradaVacia,
  seguimiento: entradaVacia,
  acercaDe: entradaVacia,
  respaldos: entradaVacia,
  uso: entradaVacia,
  bitacora: entradaBitacora,
  proveedores: entradaVacia,
  proveedor: entradaProveedor,
  tablero: entradaVacia,
  proximos: entradaVacia,
  burbuja: entradaVacia,
  notas: entradaNotas,
  personas: entradaVacia,
  rutinas: entradaVacia,
  agenda: z.union([z.undefined(), z.null(), z.strictObject({ fecha: dia.optional() })]),
  resultados: z.union([z.undefined(), z.null(), z.strictObject({ fecha: dia.optional() })]),
  cierre: z.union([z.undefined(), z.null(), z.strictObject({ fecha: dia.optional() })]),
  credito: z.union([z.undefined(), z.null(), z.strictObject({ anio: z.number().int().optional() })]),
  piloto: entradaVacia,
  objetivos: entradaVacia,
  objetivo: z.strictObject({ objetivoId: id }),
  proyecciones: entradaVacia,
  proyectos: entradaVacia,
  proyecto: z.strictObject({ proyectoId: id }),
  vinculosDeFicha: z.strictObject({ fichaId: id }),
  decisiones: entradaVacia,
  decision: z.strictObject({ decisionId: id }),
  decisionesDeFicha: z.strictObject({ fichaId: id }),
  resumenSemanal: z.strictObject({ semana: dia.nullable().optional(), version: z.number().int().min(1).nullable().optional() }),
  informe: z.strictObject({ tipo: z.enum(TIPOS_DE_INFORME), periodo: z.string().max(7).nullish(), version: z.number().int().min(1).nullish() }),
  // F05. periodo: el lunes de la semana (AAAA-MM-DD) o el mes (AAAA-MM); sin el, el periodo de hoy.
  avanceDeProveedores: entradaVacia,
  tiempo: z.union([z.undefined(), z.null(), z.strictObject({ dia: dia.nullable().optional() })]),
  tiempoDeFicha: z.strictObject({ fichaId: id }),
  relojEnCurso: entradaVacia,
  valoracion: z.strictObject({ fichaId: id }),
  indicadores: z.union([z.undefined(), z.null(), z.strictObject({ tipo: z.enum(TIPOS_DE_PERIODO).optional(), periodo: z.string().max(10).nullable().optional() })]),
} as const;

/** Piloto (H03.10). Los requisitos del 17.1 los marca Francisco; AXIOM no los comprueba. */
export const entradaMarcarRequisito = z.strictObject({ requisito: z.enum(REQUISITOS), cumplido: z.boolean() });
/** inicio null: el piloto todavia no empieza. */
export const entradaEmpezarPiloto = z.strictObject({ inicio: dia.nullable() });
/** Los minutos llegan sin tope aqui para que la regla responda MINUTOS_INVALIDOS. */
export const entradaAnotarJornada = z.strictObject({ fecha: dia, revisionMin: z.number().int().nullish(), nota: z.string().max(500).nullish() });

// --- F04 · Plan maestro (H04.2). Los textos llegan sin recortar aqui para que la regla responda que falta. ---
const valorDeObjetivo = z.number().int();
export const entradaCrearObjetivo = z.strictObject({
  nombre: z.string().max(200), razon: opcionalLargo, indicador: z.string().max(500),
  unidad: z.enum(UNIDADES_DE_OBJETIVO), fuente: z.enum(FUENTES_DE_OBJETIVO), fuenteNota: opcionalCorto,
  base: valorDeObjetivo.nullish(), meta: valorDeObjetivo.nullish(), corte: dia, inicio: dia.nullish(),
});
/** Lo que no viene no se toca; null borra (razon, nota de la fuente, punto de partida). */
export const entradaEditarObjetivo = z.strictObject({
  objetivoId: id, version, nombre: z.string().max(200).optional(), razon: opcionalLargo, indicador: z.string().max(500).optional(),
  fuenteNota: opcionalCorto, base: valorDeObjetivo.nullish(), meta: valorDeObjetivo.nullish(), corte: dia.optional(), inicio: dia.nullish(),
});
export const entradaRegistrarLectura = z.strictObject({ objetivoId: id, fecha: dia, valor: valorDeObjetivo, nota: opcionalCorto });
export const entradaArchivarObjetivo = z.strictObject({ objetivoId: id, version, archivar: z.boolean() });
/** La curva planeada: un peso por mes en puntos base. null la quita (el plan vuelve a ser parejo). */
/** Un escenario (H06.2). Con escenarioId y version se cambia uno guardado; sin ellos nace uno nuevo. Las reglas las revisa la operacion. */
export const entradaGuardarEscenario = z.strictObject({
  objetivoId: id, escenarioId: id.optional(), version: version.optional(), nombre: z.string().max(80),
  supuestos: z.strictObject({ meta: z.number().nullable(), actual: z.number(), transcurridos: z.number(), totales: z.number(), ritmoFuturo: z.number().nullable() }),
});
export const entradaArchivarEscenario = z.strictObject({ escenarioId: id, version, archivar: z.boolean() });
/** Emitir el informe de un mes («AAAA-MM») o de un año («AAAA»). Que el periodo exista y ya haya empezado lo revisa la operacion. */
export const entradaEmitirInforme = z.strictObject({ tipo: z.enum(TIPOS_DE_INFORME), periodo: z.string().max(7), nota: z.string().max(LARGO_DE_LA_NOTA_DE_INFORME).nullish() });
export const entradaFijarCurva = z.strictObject({ objetivoId: id, version, pesos: z.array(z.number().int().min(0).max(10_000)).min(1).max(120).nullable() });
/** Los hitos se guardan todos juntos: el que trae id se conserva (con su aceptacion); el que no, es nuevo; el que falta, se quita. */
export const entradaGuardarHitos = z.strictObject({
  objetivoId: id, version,
  hitos: z.array(z.strictObject({ id: id.optional(), nombre: z.string().max(200), fecha: dia.nullish(), pesoPb: z.number().int() })).max(60),
});
/** version: la del objetivo. */
export const entradaAceptarHito = z.strictObject({ hitoId: id, version, nota: opcionalCorto });
export const entradaReabrirHito = z.strictObject({ hitoId: id, version, motivo: z.string().max(500) });
/** Proyectos (H04.4). Las reglas (nombre, fechas en orden) las revisa la operacion para responder con su codigo. */
export const entradaCrearProyecto = z.strictObject({
  nombre: z.string().max(200), alcance: opcionalLargo, resultado: opcionalLargo, inicio: dia.nullish(), fin: dia.nullish(), objetivoId: id.nullish(),
});
/** Lo que no llega, se queda como esta; null lo deja vacio. */
export const entradaEditarProyecto = z.strictObject({
  proyectoId: id, version, nombre: z.string().max(200).optional(), alcance: opcionalLargo, resultado: opcionalLargo, inicio: dia.nullish(), fin: dia.nullish(), objetivoId: id.nullish(),
});
export const entradaCambiarSituacionDeProyecto = z.strictObject({ proyectoId: id, version, situacion: z.enum(SITUACIONES_DE_PROYECTO), motivo: z.string().max(500).nullish() });
const destinoDePlan = z.strictObject({ tipo: z.enum(TIPOS_DE_DESTINO), id });
export const entradaVincularFicha = z.strictObject({ fichaId: id, destino: destinoDePlan });
export const entradaDesvincularFicha = z.strictObject({ fichaId: id, destino: destinoDePlan });

// F04 (H04.5): decisiones. Los textos pueden llegar vacios: la regla dice cual falta. Sin tomadaEl, es hoy.
const textoDeDecision = z.string().max(2000);
export const entradaRegistrarDecision = z.strictObject({
  problema: textoDeDecision, alternativas: opcionalLargo, decision: textoDeDecision, razon: textoDeDecision, resultadoEsperado: opcionalLargo,
  tomadaEl: dia.nullish(), evaluarEl: dia, objetivoId: id.nullish(), proyectoId: id.nullish(), sobreFichaId: id.nullish(),
});
/** Lo que no llega, se queda como esta; null lo deja vacio. */
export const entradaEditarDecision = z.strictObject({
  decisionId: id, version, problema: textoDeDecision.optional(), alternativas: opcionalLargo, decision: textoDeDecision.optional(), razon: textoDeDecision.optional(),
  resultadoEsperado: opcionalLargo, tomadaEl: dia.optional(), evaluarEl: dia.optional(), objetivoId: id.nullish(), proyectoId: id.nullish(),
});
export const entradaEvaluarDecision = z.strictObject({ decisionId: id, version, valoracion: z.enum(VALORACIONES), aprendizaje: z.string().max(4000) });

// Resumen semanal (H04.6). Los topes reales (renglones por seccion, largo del texto) los decide el dominio y contestan con su codigo.
const renglonEditado = z.strictObject({ id: z.string().min(1).max(120), texto: z.string().max(2000), fichaId: id.nullable().optional(), fichaNumero: z.number().int().min(1).nullable().optional(), decisionId: id.nullable().optional() });
const seccionEditada = z.array(renglonEditado).max(200);
export const entradaGenerarResumen = z.strictObject({ semana: dia.nullable().optional() });
export const entradaEditarResumen = z.strictObject({
  informeId: id, nota: z.string().max(4000).nullable().optional(),
  secciones: z.strictObject({ logros: seccionEditada, desvios: seccionEditada, bloqueos: seccionEditada, decisiones: seccionEditada }),
});

// --- F05 · H05.3 Registro de tiempo ---
const categoriaDeTiempo = z.enum(CATEGORIAS_DE_TIEMPO);
const notaDeTiempo = z.string().trim().max(300).nullish();
/** Echa a andar el reloj ahora. La ficha es opcional. */
export const entradaIniciarTiempo = z.strictObject({ categoria: categoriaDeTiempo, fichaId: id.nullish(), nota: notaDeTiempo });
/** Sin «fin» se detiene ahora. Con «fin» (hora local) se dice cuándo terminó de verdad: para el reloj olvidado. */
export const entradaDetenerTiempo = z.strictObject({ registroId: id, version, fin: z.strictObject({ dia, hora }).optional() });
/** Un tramo que ya pasó: de «desde» a «hasta», hora local de ese día. «hasta» 00:00 o 24:00 es la medianoche en que termina el día. */
export const entradaAnotarTiempo = z.strictObject({ dia, desde: hora, hasta: horaFin, categoria: categoriaDeTiempo, fichaId: id.nullish(), nota: notaDeTiempo });
/** El tramo completo como debe quedar. */
export const entradaCorregirTiempo = z.strictObject({ registroId: id, version, dia, desde: hora, hasta: horaFin, categoria: categoriaDeTiempo, fichaId: id.nullish(), nota: notaDeTiempo });
export const entradaAnularTiempo = z.strictObject({ registroId: id, version, motivo: z.string().trim().min(1).max(300) });

export const esquemasDeOperacion = {
  probarAviso: entradaProbarAviso,
  abrirCaptura: entradaVacia,
  cerrarCaptura: entradaVacia,
  guardarBorrador: entradaGuardarBorrador,
  abrirFicha: entradaAbrirFicha,
  elegirCarpeta: entradaVacia,
  guardarFrase: entradaGuardarFrase,
  respaldar: entradaVacia,
  elegirRespaldo: entradaVacia,
  restaurar: entradaRestaurar,
  exportar: entradaExportar,
  abrirPrincipal: entradaAbrirPrincipal,
  burbuja: entradaBurbuja,
  exportarInforme: entradaExportarInforme,
  medirRapidez: entradaMedirRapidez,
  anotarUso: entradaAnotarUso,
  guardarNota: entradaGuardarNota,
  archivarNota: entradaArchivarNota,
  convertirNota: entradaConvertirNota,
  capturar: entradaCapturar,
  editarFicha: entradaEditarFicha,
  moverEstado: entradaMoverEstado,
  completar: entradaCompletar,
  ligar360: entradaLigar360,
  registrarFolio360: entradaRegistrarFolio360,
  fijarProntoPago: entradaFijarProntoPago,
  crearSerie: entradaCrearSerie,
  editarSerie: entradaEditarSerie,
  terminarSerie: entradaTerminarSerie,
  generarOcurrencias: entradaGenerarOcurrencias,
  moverBloque: entradaMoverBloque,
  quitarBloque: entradaQuitarBloque,
  fijarPrioridades: entradaFijarPrioridades,
  decidirEnCierre: entradaDecidirEnCierre,
  cerrarJornada: entradaCerrarJornada,
  registrarMedicion: entradaRegistrarMedicion,
  fijarMeta: entradaFijarMeta,
  guardarVista: entradaGuardarVista,
  quitarVista: entradaQuitarVista,
  marcarRequisito: entradaMarcarRequisito,
  empezarPiloto: entradaEmpezarPiloto,
  anotarJornada: entradaAnotarJornada,
  crearObjetivo: entradaCrearObjetivo,
  editarObjetivo: entradaEditarObjetivo,
  registrarLectura: entradaRegistrarLectura,
  archivarObjetivo: entradaArchivarObjetivo,
  fijarCurva: entradaFijarCurva,
  guardarEscenario: entradaGuardarEscenario,
  archivarEscenario: entradaArchivarEscenario,
  emitirInforme: entradaEmitirInforme,
  cerrarAnio: entradaCerrarAnio,
  guardarHitos: entradaGuardarHitos,
  aceptarHito: entradaAceptarHito,
  reabrirHito: entradaReabrirHito,
  crearProyecto: entradaCrearProyecto,
  editarProyecto: entradaEditarProyecto,
  cambiarSituacionDeProyecto: entradaCambiarSituacionDeProyecto,
  vincularFicha: entradaVincularFicha,
  desvincularFicha: entradaDesvincularFicha,
  registrarDecision: entradaRegistrarDecision,
  editarDecision: entradaEditarDecision,
  evaluarDecision: entradaEvaluarDecision,
  generarResumen: entradaGenerarResumen,
  editarResumen: entradaEditarResumen,
  iniciarTiempo: entradaIniciarTiempo,
  detenerTiempo: entradaDetenerTiempo,
  anotarTiempo: entradaAnotarTiempo,
  corregirTiempo: entradaCorregirTiempo,
  anularTiempo: entradaAnularTiempo,
  cancelar: entradaCancelar,
  reabrir: entradaReabrir,
  fijarLimite: entradaFijarLimite,
  agregarEvidencia: entradaAgregarEvidencia,
  archivar: entradaArchivar,
  programarRevision: entradaProgramarRevision,
  bloquear: entradaBloquear,
  agregarDependencia: entradaAgregarDependencia,
  quitarDependencia: entradaQuitarDependencia,
  posponerAviso: entradaPosponerAviso,
  atenderAviso: entradaAtenderAviso,
  revisarReloj: entradaVacia,
  guardarConfiguracion: entradaGuardarConfiguracion,
  valorarFicha: entradaValorarFicha,
  guardarProveedor: entradaGuardarProveedor,
  guardarContacto: entradaGuardarContacto,
  guardarTaller: entradaGuardarTaller,
  vincularTaller: entradaVincularTaller,
  registrarCondicion: entradaRegistrarCondicion,
  registrarRetro: entradaRegistrarRetro,
  resolverEtapa: entradaResolverEtapa,
  solicitar: entradaSolicitar,
  registrarGestion: entradaRegistrarGestion,
  registrarEntrega: entradaRegistrarEntrega,
  devolver: entradaDevolver,
  aceptarEntrega: entradaAceptarEntrega,
  descartarSolicitud: entradaDescartarSolicitud,
} as const;

export type Entrada<K extends keyof typeof esquemasDeOperacion> = z.infer<(typeof esquemasDeOperacion)[K]>;
export type EntradaConsulta<K extends keyof typeof esquemasDeConsulta> = z.infer<(typeof esquemasDeConsulta)[K]>;
