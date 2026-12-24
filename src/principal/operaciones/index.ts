import type { Entrada } from '../../compartido/esquemas';
import type { OperacionDeDatos } from '../../compartido/tipos';
import type { Tx } from '../datos/ejecutar';
import { agregarEvidencia } from './agregarEvidencia';
import { archivar } from './archivar';
import { atenderAviso } from './atenderAviso';
import { cancelar } from './cancelar';
import { capturar } from './capturar';
import type { Ctx } from './comun';
import { completar } from './completar';
import { editarFicha } from './editarFicha';
import { fijarLimite } from './fijarLimite';
import { guardarConfiguracion } from './guardarConfiguracion';
import { moverEstado } from './moverEstado';
import { archivarNota, convertirNota, guardarNota } from './notas';
import { posponerAviso } from './posponerAviso';
import { programarRevision } from './programarRevision';
import { resolverEtapa } from './etapas';
import { registrarCondicion, registrarRetro } from './expediente';
import { guardarContacto, guardarProveedor, guardarTaller, vincularTaller } from './proveedores';
import { reabrir } from './reabrir';
import { agregarDependencia, bloquear, quitarDependencia } from './bloqueos';
import { aceptarEntrega, descartarSolicitud, devolver, registrarEntrega } from './entregas';
import { registrarGestion } from './registrarGestion';
import { revisarReloj } from './revisarReloj';
import { solicitar } from './solicitar';
import { ligar360, registrarFolio360 } from './tarea360';
import { fijarProntoPago } from './prontoPago';
import { moverBloque, quitarBloque } from './bloques';
import { fijarPrioridades } from './prioridades';
import { cerrarJornada, decidirEnCierre } from './cierre';
import { fijarMeta, registrarMedicion } from './credito';
import { guardarVista, quitarVista } from './vistas';
import { anotarJornada, empezarPiloto, marcarRequisito } from './piloto';
import { crearSerie, editarSerie, generarOcurrencias, terminarSerie } from './series';
import { archivarEscenario, guardarEscenario } from './escenarios';
import { cerrarAnio } from './cierreAnual';
import { emitirInforme } from './informes';
import { aceptarHito, archivarObjetivo, crearObjetivo, editarObjetivo, fijarCurva, guardarHitos, reabrirHito, registrarLectura } from './plan';
import { editarDecision, evaluarDecision, registrarDecision } from './decisiones';
import { editarResumen, generarResumen } from './resumen';
import { anotarTiempo, anularTiempo, corregirTiempo, detenerTiempo, iniciarTiempo } from './tiempo';
import { valorarFicha } from './valoracion';
import { cambiarSituacionDeProyecto, crearProyecto, desvincularFicha, editarProyecto, vincularFicha } from './proyectos';

/** Catalogo del apartado 14.2: un archivo por operacion. No existe otra forma de modificar datos. */
export const catalogo: { [K in OperacionDeDatos]: (tx: Tx, e: Entrada<K>, ctx: Ctx) => unknown } = {
  capturar,
  editarFicha,
  moverEstado,
  completar,
  cancelar,
  reabrir,
  fijarLimite,
  agregarEvidencia,
  archivar,
  programarRevision,
  posponerAviso,
  atenderAviso,
  revisarReloj,
  guardarConfiguracion,
  guardarProveedor,
  guardarContacto,
  guardarTaller,
  vincularTaller,
  registrarCondicion,
  registrarRetro,
  resolverEtapa,
  solicitar,
  registrarGestion,
  registrarEntrega,
  devolver,
  aceptarEntrega,
  descartarSolicitud,
  bloquear,
  agregarDependencia,
  quitarDependencia,
  ligar360,
  registrarFolio360,
  fijarProntoPago,
  crearSerie,
  editarSerie,
  terminarSerie,
  generarOcurrencias,
  moverBloque,
  quitarBloque,
  fijarPrioridades,
  decidirEnCierre,
  cerrarJornada,
  registrarMedicion,
  fijarMeta,
  guardarVista,
  quitarVista,
  marcarRequisito,
  empezarPiloto,
  anotarJornada,
  crearObjetivo,
  editarObjetivo,
  registrarLectura,
  archivarObjetivo,
  fijarCurva,
  guardarEscenario,
  archivarEscenario,
  emitirInforme,
  cerrarAnio,
  guardarHitos,
  aceptarHito,
  reabrirHito,
  crearProyecto,
  editarProyecto,
  cambiarSituacionDeProyecto,
  vincularFicha,
  desvincularFicha,
  registrarDecision,
  editarDecision,
  evaluarDecision,
  generarResumen,
  editarResumen,
  iniciarTiempo,
  detenerTiempo,
  anotarTiempo,
  corregirTiempo,
  anularTiempo,
  valorarFicha,
  guardarNota,
  archivarNota,
  convertirNota,
};
