import type Database from 'better-sqlite3';
import { esquemasDeConsulta, esquemasDeOperacion, type Entrada, type EntradaConsulta } from '../../compartido/esquemas';
import type { Consulta, OperacionDeDatos } from '../../compartido/tipos';
import { instanteDe } from '../../dominio/fechas';
import { catalogo } from '../operaciones';
import { iniciarEspacio } from '../operaciones/iniciarEspacio';
import { consultarBitacora } from './bitacora';
import { leerConfiguracion } from './configuracion';
import { consultarProveedor, consultarProveedores, consultarTablero } from './proveedores';
import { consultarNotas } from './notas';
import { consultarProximos } from './proximos';
import { consultarAgenda } from './agenda';
import { consultarCierre } from './cierre';
import { consultarCredito } from './credito';
import { consultarPiloto } from './piloto';
import { consultarObjetivo, consultarObjetivos } from './plan';
import { consultarInforme } from './informes';
import { consultarProyecciones } from './proyecciones';
import { consultarDecision, consultarDecisiones, consultarDecisionesDeFicha } from './decisiones';
import { consultarResumenSemanal } from './resumen';
import { consultarAvanceDeProveedores } from './avanceDeProveedores';
import { consultarIndicadores } from './indicadores';
import { consultarRelojEnCurso, consultarTiempo, consultarTiempoDeFicha } from './tiempo';
import { consultarValoracion } from './puntaje';
import { consultarProyecto, consultarProyectos, consultarVinculosDeFicha } from './proyectos';
import { consultarResultados } from './prioridades';
import { consultarRutinas } from './rutinas';
import { consultarSeguimiento } from './seguimiento';
import {
  buscarFichas, consultarAvisos, consultarBandeja, consultarFicha, consultarFichas, consultarHoy, consultarPersonas, momento, type Lector,
} from './consultas';
import { ejecutar, ErrorOperacion } from './ejecutar';

/**
 * Datos de AXIOM sin Electron: la base, su espacio y las dos unicas puertas (leer y ordenar).
 * El proceso principal lo envuelve con el puente; las pruebas lo usan directo con reloj controlado.
 */
export interface Datos extends Lector {
  ahora(): string;
  /** Ejecuta una operacion del apartado 14 dentro de ejecutar(): atomica, idempotente y con historial. */
  ordenar<K extends OperacionDeDatos>(nombre: K, operacionId: string, entrada: Entrada<K>): unknown;
  consultas: { [K in ConsultaDeDatos]: (entrada: EntradaConsulta<K>) => unknown };
}

/** Consultas que leen la base. Las demas las atiende el escritorio. */
export type ConsultaDeDatos = Exclude<Consulta, 'diagnostico' | 'borrador' | 'acercaDe' | 'respaldos' | 'burbuja' | 'uso'>;

/** SQLite ocupado o disco lleno: no se guardo nada y la pantalla conserva el texto (14.3, 17.4). */
function traducir(e: unknown): never {
  const codigo = (e as { code?: unknown }).code;
  if (typeof codigo === 'string' && /^SQLITE_(BUSY|LOCKED|FULL|IOERR)/.test(codigo)) {
    throw new ErrorOperacion('BASE_OCUPADA');
  }
  throw e;
}

function espacioExistente(db: Database.Database, id: string): { espacioId: string; zona: string } {
  const e = db.prepare('SELECT zona FROM espacio WHERE id = ?').get(id) as { zona: string } | undefined;
  if (!e) throw new ErrorOperacion('NO_ENCONTRADA');
  return { espacioId: id, zona: e.zona };
}

export function crearDatos(db: Database.Database, reloj: () => Date, espacio?: string): Datos {
  const ahora = (): string => instanteDe(reloj());
  // AXIOM usa un solo espacio. El parametro existe para comprobar el aislamiento entre espacios (T16).
  const { espacioId, zona } = espacio === undefined ? iniciarEspacio(db, ahora()) : espacioExistente(db, espacio);
  const lector: Lector = { db, espacioId, zona };
  return {
    ...lector,
    ahora,
    ordenar(nombre, operacionId, entrada) {
      // Se valida tambien aqui: el puente no es la unica entrada (programador, pruebas).
      const e = esquemasDeOperacion[nombre].safeParse(entrada);
      if (!e.success) throw new ErrorOperacion('ENTRADA_INVALIDA');
      const aplicar = catalogo[nombre] as (tx: Parameters<typeof catalogo.capturar>[0], x: unknown, c: { zona: string }) => unknown;
      try {
        return ejecutar(db, { operacionId, espacioId, nombre, entrada: e.data, ahora: ahora(), identidad: sinMedidas(nombre, e.data) },
          (tx) => aplicar(tx, e.data, { zona }));
      } catch (error) { return traducir(error); }
    },
    consultas: consultasDe(lector, ahora),
  };
}

/**
 * Una medida que acompaña a la orden no la vuelve otra orden. Los segundos que tardo una captura (piloto, 16.6) se miden en la
 * ventana: si el programa se cierra justo despues de guardar, el reintento llega sin ellos y debe responder la misma ficha (14.3).
 */
const MEDIDAS: Partial<Record<string, readonly string[]>> = { capturar: ['segundos'] };
function sinMedidas(nombre: string, entrada: unknown): unknown {
  const aparte = MEDIDAS[nombre];
  if (!aparte || typeof entrada !== 'object' || entrada === null) return undefined;
  return Object.fromEntries(Object.entries(entrada).filter(([clave]) => !aparte.includes(clave)));
}

function consultasDe(lector: Lector, ahora: () => string): Datos['consultas'] {
  return {
    ficha: (e) => consultarFicha(lector, esquemasDeConsulta.ficha.parse(e).fichaId, ahora()),
    fichas: (e) => consultarFichas(lector, e.grupo, ahora()),
    buscar: (e) => buscarFichas(lector, e.texto, e.exacto),
    seguimiento: () => consultarSeguimiento(lector, ahora()),
    bandeja: () => consultarBandeja(lector, ahora()),
    avisos: () => consultarAvisos(lector, ahora()),
    configuracion: () => leerConfiguracion(lector.db, lector.espacioId),
    momento: () => momento(lector, ahora()),
    hoy: () => consultarHoy(lector, ahora()),
    bitacora: (e) => consultarBitacora(lector, e ?? {}, ahora()),
    proximos: () => consultarProximos(lector, ahora()),
    notas: (e) => consultarNotas(lector, esquemasDeConsulta.notas.parse(e) ?? {}, ahora()),
    proveedores: () => consultarProveedores(lector, ahora()),
    personas: () => consultarPersonas(lector),
    proveedor: (e) => consultarProveedor(lector, esquemasDeConsulta.proveedor.parse(e).proveedorId, ahora()),
    tablero: () => consultarTablero(lector, ahora()),
    rutinas: () => consultarRutinas(lector, ahora()),
    agenda: (e) => consultarAgenda(lector, ahora(), esquemasDeConsulta.agenda.parse(e)?.fecha),
    resultados: (e) => consultarResultados(lector, ahora(), esquemasDeConsulta.resultados.parse(e)?.fecha),
    cierre: (e) => consultarCierre(lector, ahora(), esquemasDeConsulta.cierre.parse(e)?.fecha),
    credito: (e) => consultarCredito(lector, ahora(), esquemasDeConsulta.credito.parse(e)?.anio),
    piloto: () => consultarPiloto(lector, ahora()),
    objetivos: () => consultarObjetivos(lector, ahora()),
    proyecciones: () => consultarProyecciones(lector, ahora()),
    objetivo: (e) => consultarObjetivo(lector, esquemasDeConsulta.objetivo.parse(e).objetivoId, ahora()),
    proyectos: () => consultarProyectos(lector, ahora()),
    proyecto: (e) => consultarProyecto(lector, esquemasDeConsulta.proyecto.parse(e).proyectoId, ahora()),
    vinculosDeFicha: (e) => consultarVinculosDeFicha(lector, esquemasDeConsulta.vinculosDeFicha.parse(e).fichaId),
    decisiones: () => consultarDecisiones(lector, ahora()),
    decision: (e) => consultarDecision(lector, esquemasDeConsulta.decision.parse(e).decisionId, ahora()),
    decisionesDeFicha: (e) => consultarDecisionesDeFicha(lector, esquemasDeConsulta.decisionesDeFicha.parse(e).fichaId, ahora()),
    informe: (e) => { const x = esquemasDeConsulta.informe.parse(e); return consultarInforme(lector, ahora(), x.tipo, x.periodo, x.version); },
    resumenSemanal: (e) => { const x = esquemasDeConsulta.resumenSemanal.parse(e ?? {}); return consultarResumenSemanal(lector, ahora(), x.semana, x.version); },
    avanceDeProveedores: () => consultarAvanceDeProveedores(lector, ahora()),
    tiempo: (e) => consultarTiempo(lector, ahora(), esquemasDeConsulta.tiempo.parse(e)?.dia),
    relojEnCurso: () => consultarRelojEnCurso(lector, ahora()),
    valoracion: (e) => consultarValoracion(lector, ahora(), esquemasDeConsulta.valoracion.parse(e).fichaId),
    tiempoDeFicha: (e) => consultarTiempoDeFicha(lector, ahora(), esquemasDeConsulta.tiempoDeFicha.parse(e).fichaId),
    indicadores: (e) => { const x = esquemasDeConsulta.indicadores.parse(e) ?? {}; return consultarIndicadores(lector, ahora(), x.tipo, x.periodo); },
  };
}

/**
 * Base dañada (14.3, 17.4): se abre solo para leer. Las pantallas muestran lo que se pueda leer,
 * ninguna orden guarda nada (BASE_DANADA) y el programa ofrece restaurar un respaldo.
 */
export function crearDatosDeSoloLectura(db: Database.Database, reloj: () => Date): Datos {
  const ahora = (): string => instanteDe(reloj());
  const e = db.prepare('SELECT id, zona FROM espacio ORDER BY rowid LIMIT 1').get() as { id: string; zona: string } | undefined;
  if (!e) throw new ErrorOperacion('BASE_DANADA');
  const lector: Lector = { db, espacioId: e.id, zona: e.zona };
  return { ...lector, ahora, ordenar() { throw new ErrorOperacion('BASE_DANADA'); }, consultas: consultasDe(lector, ahora) };
}
