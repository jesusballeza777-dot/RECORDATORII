import type Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DateTime } from 'luxon';
import type {
  Bitacora, CatalogoDeProveedores, CentroDeAvisos, DetalleFicha, ExpedienteDeProveedor, Hoy, ListaDeFichas, Notas, Proximos, Seguimiento, Tablero,
} from '../../src/compartido/tipos';
import type { DatosDeTiempo, InformeDePeriodo, Proyecciones, ResultadoCerrarAnio, ResultadoInforme, ResultadoTiempo, ResultadoValoracion, TiempoDeFicha, ValoracionDeFicha } from '../../src/compartido/tipos';
import type { Agenda, AvanceDeProveedores, CierreDelDia, CreditoDelAnio, DatosDeIndicadores, Decisiones, EstadoDelPiloto, Plan, Proyectos, ResultadosDelDia, ResumenSemanal, VinculosDeFicha } from '../../src/compartido/tipos';
import { TAREAS_360, TIPOS_DE_PROVEEDOR } from '../../src/compartido/tipos';
import { ESTADOS_DE_FILTRO, cuantosFiltros, cumpleFiltro, faltaEnFiltro, type FiltroDeFichas } from '../../src/dominio/filtros';
import { moverResultado, ponerResultado } from '../../src/dominio/prioridades';
import { REQUISITOS } from '../../src/dominio/piloto';
import { TRANSICIONES, type Estado } from '../../src/dominio/estados';
import { enSilencio } from '../../src/dominio/avisos';
import { aMinutosDelDia } from '../../src/dominio/calculos';
import { minutosUtiles, type Configuracion } from '../../src/dominio/configuracion';
import { SECCIONES_FIJAS, SECCIONES_OCULTABLES } from '../../src/dominio/uso';
import { alMinuto, horaLocal, hoyLocal, inicioDelDia, lunesDe, mesDeUnDia, mesesDeUnMesAOtro, minutosEntre, sumarDias, sumarMinutos } from '../../src/dominio/fechas';
import { TOPE_DE_UN_TRAMO_MIN } from '../../src/dominio/tiempo';
import { INDICADORES } from '../../src/dominio/indicadores';
import { ETAPAS } from '../../src/dominio/expediente';
import { SECCIONES_DE_RESUMEN, SECCION_DE_CLASE, type ContenidoDeResumen } from '../../src/dominio/resumen';
import { MAXIMO_DE_UNIDAD, repartirParejo } from '../../src/dominio/plan';
import { instanteDeRevision } from '../../src/dominio/prontoPago';
import { nombreNormalizado } from '../../src/dominio/texto';
import { textoDeError, textos } from '../../src/interfaz/textos';
import { abrirBase } from '../../src/principal/datos/conexion';
import { leerConfiguracion } from '../../src/principal/datos/configuracion';
import { faltanOcurrencias } from '../../src/principal/datos/rutinas';
import { ErrorOperacion } from '../../src/principal/datos/ejecutar';
import { crearDatos, type Datos } from '../../src/principal/datos/nucleo';
import { hechosSinAviso } from '../../src/principal/datos/vigilancia';
import type { AvisoPC, Salidas } from '../../src/principal/escritorio/notificador';
import { crearProgramador, type Programador } from '../../src/principal/programador/programador';
import { DIR_SQL, ZONA } from '../operaciones/ayuda';
import { comoSeLee, leerLibro } from '../ayuda/leerLibro';
import { letraDeColumna } from '../../src/dominio/exportacion';
import { libroDeExcel, RENGLON } from '../../src/principal/informes/excel';
import { piezasDeInforme } from '../../src/principal/informes/exportar';
import { paginaDeInforme } from '../../src/principal/informes/pagina';

// Simulador de uso: una persona imaginaria usa AXIOM al azar durante dias (captura, mueve, cierra, reabre,
// pospone avisos, cambia la configuracion, da de alta proveedores, apaga y prende la computadora) y despues de
// CADA accion se comprueba que el programa siga sano. La semilla hace que un fallo se pueda repetir igual.

/** Generador con semilla (mulberry32): la misma semilla da la misma historia. */
export function azarCon(semilla: number) {
  let a = semilla >>> 0;
  const sig = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const entero = (min: number, max: number): number => min + Math.floor(sig() * (max - min + 1));
  return {
    sig, entero,
    si: (p: number): boolean => sig() < p,
    uno: <T,>(lista: readonly T[]): T => lista[entero(0, lista.length - 1)]!,
    uuid: (): string => {
      const h = Array.from({ length: 32 }, () => entero(0, 15).toString(16)).join('');
      return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
    },
  };
}
type Azar = ReturnType<typeof azarCon>;

/** Codigos que significan "el programa se equivoco". Ninguna accion de una persona debe provocarlos. */
const NUNCA = new Set(['ERROR_INTERNO', 'VERSION_INVALIDA', 'HISTORIAL_INMUTABLE', 'LIMITE_ORIGINAL_INMUTABLE',
  'ESPACIO_INMUTABLE', 'FICHA_NO_SE_BORRA', 'BASE_OCUPADA', 'BASE_DANADA', 'RELACIONES_ROTAS']);
/** Tablas que no son datos de trabajo: el registro de operaciones, el historial mismo y la lista de respaldos. */
const NO_SON_DATOS = new Set(['operacion', 'evento', 'respaldo']);
interface FilaTiempo {
  id: string; version: number; fecha: string; inicio: string; fin: string | null; categoria: string; ficha_id: string | null; nota: string | null;
  origen: string; anulado_en: string | null; motivo_anulado: string | null; creado_en: string; actualizado_en: string;
}

const PALABRAS = ['Pedir', 'carta', 'crédito', 'Carlos', 'cotización', 'llantas', 'revisar', 'factura', 'Laura', 'contrato',
  'descuento', 'enviar', 'lista', 'precios', 'taller', 'Norte', 'confirmar', 'entrega', 'baterías', 'ñandú', 'año', 'P-041',
  '100%', 'a_b', "O'Brien", '"urgente"', '<b>x</b>', '🚚', 'SELECT', '--', ';', '\\', 'mañana', 'viernes', '9am'];
const NOMBRES = ['Suspensiones Ejemplo', 'Frenos Prueba', 'Llantas Muestra', 'Motor Ficticio', 'Baterías Demo', 'Servicios Modelo',
  'Aceites Simulados', 'Amortiguadores Ensayo', 'Filtros Maqueta', 'Bujías Inventadas', 'Radiadores Ñandú', 'Clutch O\'Brien'];
const ZONAS = ['America/Monterrey', 'America/Cancun', 'America/Hermosillo', 'America/Tijuana', 'America/Bogota', 'Europe/Madrid'];
const ESTADOS_MX = ['Nuevo León', 'Quintana Roo', 'Sonora', 'Jalisco'];
const CERRADOS: readonly string[] = ['completada', 'cancelada'];
// H05.4 Puntaje: la cuenta hecha aquí, por otro camino que el del programa (pesos escritos a mano, 15.4).
interface FilaValoracion { ficha_id: string; version: number; impacto: number | null; urgencia: number | null; economico: number | null; riesgo: number | null; libera: number | null; directivo: number | null }
const SEIS = ['impacto', 'urgencia', 'economico', 'riesgo', 'libera', 'directivo'] as const;
type SeisValores = Record<(typeof SEIS)[number], number | null>;
function puntosAMano(v: SeisValores): number | null {
  if (SEIS.some((k) => v[k] === null)) return null;
  return (30 * (v.impacto ?? 0) + 20 * (v.urgencia ?? 0) + 15 * (v.economico ?? 0) + 15 * (v.riesgo ?? 0) + 10 * (v.libera ?? 0) + 10 * (v.directivo ?? 0)) / 5;
}

interface FilaFicha {
  id: string; numero: number; estado: Estado; version: number; limite_original: string | null; limite_vigente: string | null;
  cerrada_en: string | null; archivada_en: string | null; texto_original: string; creada_en: string;
}
export interface Resumen {
  semilla: number; pasos: number; guardadas: number; rechazadas: Record<string, number>; fichas: number; eventos: number;
  avisosEnPC: number; reinicios: number; proveedores: number; diasSimulados: number;
  solicitudes: number; gestiones: number; promesasIncumplidas: number; entregas: number; devueltas: number; aceptadas: number; descartadas: number; bloqueos: number; vinculos: number; liberadas: number;
  tareas360: number; folios360: number; cerradasCon360: number;
  prontosPago: number; recalculadas: number;
  rutinas: number; ocurrencias: number; canceladasPorRutina: number;
  bloques: number; bloquesMovidos: number; bloquesQuitados: number; diasConExceso: number;
  cambiosDeResultados: number; diasConResultados: number;
  cierres: number; decisionesDeCierre: number; cierresRechazados: number;
  mediciones: number; correcciones: number; metasFijadas: number;
  objetivosCreados: number; objetivosCambiados: number; objetivosArchivados: number; objetivosRegresados: number; lecturasAnotadas: number; lecturasCorregidas: number;
  curvasFijadas: number; curvasQuitadas: number; proyeccionesRevisadas: number; proyeccionesConCurva: number;
  objetivosConInicio: number; proyeccionesTopadas: number; ultimosMesesEnCurso: number;
  escenariosGuardados: number; escenariosCambiados: number; escenariosArchivados: number; escenariosRevisados: number;
  informesEmitidos: number; informesSinCambio: number; informesRechazados: number; informesConciliados: number;
  exportacionesRevisadas: number; celdasExportadas: number; textosNeutralizados: number;
  aniosCerrados: number; aniosRechazados: number; aniosConInformePrevio: number; aniosConMetaNueva: number; cierresDeAnioRevisados: number;
  hitosGuardados: number; hitosAceptados: number; hitosReabiertos: number;
  proyectosCreados: number; proyectosCambiados: number; situacionesDeProyecto: number; vinculosPuestos: number; vinculosQuitados: number;
  decisionesRegistradas: number; decisionesCambiadas: number; decisionesEvaluadas: number;
  resumenesArmados: number; resumenesEditados: number; resumenesSinCambio: number;
  indicadoresConDatos: number; indicadoresSinDatos: number; etapasConHistoria: number;
  tiemposIniciados: number; tiemposDetenidos: number; tiemposAnotados: number; tiemposCorregidos: number; tiemposAnulados: number; diasConTraslape: number;
  diasEncimadosConOtro: number; relojesOlvidadosEnCerradas: number; relojesSeguidos: number; tramosHastaMedianoche: number;
  puntajesPuestos: number; puntajeEncendido: number; listasPorPuntaje: number;
  vistasGuardadas: number; vistasQuitadas: number;
  cambiosDePiloto: number; capturasMedidas: number; omitidosVistos: number;
}

export function simular(semilla: number, pasos: number): Resumen {
  const r = azarCon(semilla);
  // El puntaje (H05.4) tira su propio dado: así las historias de siempre no cambian por haberlo agregado.
  const rP = azarCon(semilla * 7919 + 13);
  // Y otro para encimar tramos de tiempo a propósito (auditoría de F05), por la misma razón.
  const rT = azarCon(semilla * 104729 + 7);
  // H10.5: el menú tiene su propio azar, para que las historias de las semillas anteriores sigan siendo las mismas.
  const rM = azarCon(semilla * 15485863 + 29);
  // La curva planeada (H06.1) también lleva su propio azar: así las historias de antes siguen siendo las mismas.
  const rC = azarCon(semilla * 15485863 + 11);
  // Y los escenarios (H06.2), el suyo.
  const rE = azarCon(semilla * 32452843 + 13);
  // Y los informes mensuales y anuales (H06.3), el suyo.
  const rI = azarCon(semilla * 49979687 + 17);
  // Y exportarlos a Excel y PDF (H06.4), el suyo.
  const rX = azarCon(semilla * 86028121 + 19);
  // Y el cambio de año (H06.5), el suyo.
  const rA = azarCon(semilla * 15485863 + 23);
  // Y la fecha de inicio de un objetivo (auditoria de F06), la suya.
  const rQ = azarCon(semilla * 32452843 + 29);
  const carpeta = mkdtempSync(join(tmpdir(), 'axiom-simulacion-'));
  const ruta = join(carpeta, 'axiom.db');
  let reloj = DateTime.fromISO('2027-01-04T08:00', { zone: ZONA });
  const inicio = reloj;
  const leer = (): Date => reloj.toJSDate();

  let db!: Database.Database;
  let datos!: Datos;
  let prog!: Programador;
  let salidas!: Salidas;
  let windowsFalla = false;
  let enPC: AvisoPC[] = [];
  let totalEnPC = 0;
  let reinicios = 0;
  const bitacora: string[] = [];                                    // las ultimas acciones, para explicar un fallo
  const anotar = (linea: string): void => { bitacora.push(linea); if (bitacora.length > 25) bitacora.shift(); };

  function abrir(): void {
    db = abrirBase({ ruta, dirSql: DIR_SQL, dirCopias: join(carpeta, 'copias'), marca: 'simulacion' }).db;
    datos = crearDatos(db, leer);
    enPC = [];
    prog = crearProgramador({
      datos,
      textos: {
        numero: (n) => `P-${String(n).padStart(3, '0')}`,
        motivos: { revision_exigible: 'Toca dar seguimiento', promesa_incumplida: 'No llegó lo prometido', limite_vencido: 'Venció el límite' },
        varios: (n) => `Tienes ${n} asuntos por atender`, repasoTitulo: 'AXIOM: buenos días',
        repaso: (v, s) => `${v} vencidos, ${s} por dar seguimiento`,
      },
      mostrar: (a, s) => {
        salidas = s; enPC.push(a); totalEnPC += 1;
        s.resultado(a.avisoIds, windowsFalla ? 'fallido' : 'enviado', windowsFalla ? 'NO_SOPORTADO' : undefined);
      },
      retirar: () => undefined, abrirFicha: () => undefined, abrirAvisos: () => undefined, alCambiar: () => undefined,
    });
    salidas = prog.salidas;
  }

  // --- Fotos de la base para comparar antes y despues ---
  const tablas = (): string[] => (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .pluck().all() as string[]);
  const huellaDe = (nombres: string[]): string => {
    const h = createHash('sha1');
    for (const t of nombres) { h.update(t); for (const fila of (db.prepare(`SELECT * FROM ${t}`).all()).map((x) => JSON.stringify(x)).sort()) h.update(fila); }
    return h.digest('hex');
  };
  const huellaDeDatos = (): string => huellaDe(tablas().filter((t) => !NO_SON_DATOS.has(t)));
  const huellaTotal = (): string => huellaDe(tablas());
  const cuenta = (sql: string, ...p: unknown[]): number => db.prepare(sql).pluck().get(...p) as number;
  let diasConExceso = 0;
  const fotos = new Map<string, string>();                      // fecha → la foto de su cierre, que no se reescribe
  let decisionesGuardadas = 0, cierresRechazados = 0;
  const medicionesVistas = new Map<string, string>();           // mes#version → lo guardado, que no cambia
  let mediciones = 0, correcciones = 0, metasFijadas = 0;
  const objetivosVistos = new Map<string, string>();            // objetivo → lo que nunca cambia de él
  const lecturasVistas = new Map<string, string>();             // objetivo#numero → lo anotado, que no cambia
  let objetivosCreados = 0, objetivosCambiados = 0, objetivosArchivados = 0, objetivosRegresados = 0, lecturasAnotadas = 0, lecturasCorregidas = 0;
  let curvasFijadas = 0, curvasQuitadas = 0, proyeccionesRevisadas = 0, proyeccionesConCurva = 0;
  let objetivosConInicio = 0, proyeccionesTopadas = 0, ultimosMesesEnCurso = 0;
  let escenariosGuardados = 0, escenariosCambiados = 0, escenariosArchivados = 0, escenariosRevisados = 0;
  const escenariosVistos = new Map<string, { version: number; contenido: string }>();   // escenario → lo guardado, que solo cambia con otra versión
  /** Todo menos los escenarios, el historial y el registro de órdenes: lo que un escenario jamás puede tocar. */
  const huellaReal = (): string => huellaDe(tablas().filter((t) => !['escenario', 'evento', 'operacion'].includes(t)));
  let informesEmitidos = 0, informesSinCambio = 0, informesRechazados = 0, informesConciliados = 0;
  let exportacionesRevisadas = 0, celdasExportadas = 0, textosNeutralizados = 0;
  let aniosCerrados = 0, aniosRechazados = 0, aniosConInformePrevio = 0, aniosConMetaNueva = 0, cierresDeAnioRevisados = 0;
  /** Lo que un cierre de año jamás puede tocar: todo menos el informe anual, el cierre, la meta del año siguiente, el historial y el registro de órdenes. */
  const huellaSinCierre = (): string => huellaDe(tablas().filter((t) => !['informe', 'cierre_anual', 'meta_credito', 'evento', 'operacion'].includes(t)));
  /** Todo menos los informes, el historial y el registro de órdenes: lo que emitir un informe jamás puede tocar. */
  const huellaSinInformes = (): string => huellaDe(tablas().filter((t) => !['informe', 'evento', 'operacion'].includes(t)));
  let hitosVistos = 0, hitosGuardados = 0, hitosAceptados = 0, hitosReabiertos = 0;
  let proyectosVistos = 0, vinculosVistos = 0, proyectosCreados = 0, proyectosCambiados = 0, situacionesDeProyecto = 0, vinculosPuestos = 0, vinculosQuitados = 0;
  let decisionesVistas = 0, evaluadasVistas = 0, decisionesRegistradas = 0, decisionesCambiadas = 0, decisionesEvaluadas = 0;
  const informesVistos = new Map<string, string>();             // versión de un resumen → lo guardado, que no cambia
  let resumenesArmados = 0, resumenesEditados = 0, resumenesSinCambio = 0;
  let indicadoresConDatos = 0, indicadoresSinDatos = 0, etapasConHistoria = 0;
  let tiemposIniciados = 0, tiemposDetenidos = 0, tiemposAnotados = 0, tiemposCorregidos = 0, tiemposAnulados = 0, diasConTraslape = 0;
  let diasEncimadosConOtro = 0, relojesOlvidadosEnCerradas = 0, relojesSeguidos = 0, tramosHastaMedianoche = 0;
  let puntajesPuestos = 0, puntajeEncendido = 0, listasPorPuntaje = 0;
  const valoracionesVistas = new Map<string, number>();   // una valoración nunca desaparece ni retrocede de versión
  const tiemposVistos = new Map<string, { origen: string; anulado: boolean; foto: string; version: number }>();   // un tramo nunca desaparece
  let vistasGuardadas = 0, vistasQuitadas = 0;
  let cambiosDePiloto = 0, capturasMedidas = 0, omitidosVistos = 0;
  let pilotoAntes = { terminadas: '', omitidos: 0 };
  const resultadosPasados = new Map<string, string>();          // fecha → sus resultados, tal como quedaron cuando el dia paso
  /** Rutinas que ya se vieron terminadas: no pueden volver a activarse. */
  const rutinaTerminada = new Set<string>();
  const eventos = (): number => cuenta('SELECT COUNT(*) FROM evento');

  const falla = (paso: number, que: string): never => {
    throw new Error(`Simulación ${semilla}, paso ${paso}: ${que}\nÚltimas acciones:\n  ${bitacora.join('\n  ')}`);
  };

  // --- Lo que se recuerda entre pasos ---
  const limiteOriginal = new Map<string, string>();
  const notaAnterior = new Map<string, number>();
  const registradoAntes = new Map<string, { condiciones: number; retro: number }>();
  const estadoAnterior = new Map<string, { estado: Estado; version: number }>();
  let huellaDelHistorial = '';
  let ultimoEvento = 0;
  const hechas: { nombre: string; id: string; entrada: unknown; resultado: unknown }[] = [];
  const rechazadas: Record<string, number> = {};
  let guardadas = 0;

  const fichas = (): FilaFicha[] => db.prepare(`SELECT id, numero, estado, version, limite_original, limite_vigente, cerrada_en, archivada_en,
    texto_original, creada_en FROM ficha WHERE espacio_id = ? ORDER BY numero`).all(datos.espacioId) as FilaFicha[];

  /** Lo que tiene que ser cierto siempre, haga lo que haga la persona. */
  function comprobar(paso: number, completo: boolean): void {
    const lista = fichas();
    lista.forEach((f, i) => {
      if (f.numero !== i + 1) falla(paso, `los números de ficha tienen un hueco o se repiten en P-${f.numero}`);
      const antes = estadoAnterior.get(f.id);
      if (antes) {
        if (f.version < antes.version) falla(paso, `la versión de P-${f.numero} bajó de ${antes.version} a ${f.version}`);
        if (f.estado !== antes.estado && !TRANSICIONES[antes.estado].includes(f.estado)) falla(paso, `P-${f.numero} pasó de ${antes.estado} a ${f.estado}, que no está permitido`);
        if (f.estado !== antes.estado && f.version === antes.version) falla(paso, `P-${f.numero} cambió de estado sin subir de versión`);
      }
      estadoAnterior.set(f.id, { estado: f.estado, version: f.version });
      const original = limiteOriginal.get(f.id);
      if (original !== undefined && original !== f.limite_original) falla(paso, `el límite original de P-${f.numero} cambió de ${original} a ${String(f.limite_original)}`);
      if (f.limite_original !== null) limiteOriginal.set(f.id, f.limite_original);
    });
    if (estadoAnterior.size !== lista.length) falla(paso, 'desapareció una ficha');

    // R08: una ficha cerrada no conserva recordatorios ni avisos vivos.
    const vivos = cuenta(`SELECT (SELECT COUNT(*) FROM revision r JOIN ficha f ON f.id = r.ficha_id WHERE r.estado = 'activa' AND f.estado IN ('completada','cancelada'))
      + (SELECT COUNT(*) FROM aviso a JOIN ficha f ON f.id = a.ficha_id WHERE a.estado IN ('pendiente','mostrado','pospuesto') AND f.estado IN ('completada','cancelada'))`);
    if (vivos > 0) falla(paso, `quedan ${vivos} recordatorios o avisos vivos en fichas cerradas`);

    // R02 y 6.3: nadie espera sin control. Toda ficha En espera tiene a quien esperar y cuando volver a preguntar.
    const sinControl = cuenta(`SELECT COUNT(*) FROM ficha f WHERE f.estado = 'en_espera' AND (
      NOT EXISTS (SELECT 1 FROM solicitud s WHERE s.ficha_id = f.id AND s.estado = 'abierta')
      OR NOT EXISTS (SELECT 1 FROM revision r WHERE r.ficha_id = f.id AND r.estado = 'activa'))`);
    if (sinControl > 0) falla(paso, `${sinControl} fichas están En espera sin solicitud abierta o sin revisión activa`);
    // R02 y 6.3: toda ficha Bloqueada dice que la detiene, quien lo resuelve y tiene una sola revision de bloqueo; las demas, nada de eso.
    const bloqueoMal = cuenta(`SELECT COUNT(*) FROM ficha f WHERE
      (f.estado = 'bloqueada' AND (length(trim(coalesce(f.bloqueo_causa, ''))) = 0 OR length(trim(coalesce(f.bloqueo_responsable, ''))) = 0
        OR (SELECT COUNT(*) FROM revision r WHERE r.ficha_id = f.id AND r.motivo = 'bloqueo' AND r.estado = 'activa') <> 1))
      OR (f.estado <> 'bloqueada' AND (f.bloqueo_causa IS NOT NULL OR f.bloqueo_responsable IS NOT NULL
        OR EXISTS (SELECT 1 FROM revision r WHERE r.ficha_id = f.id AND r.motivo = 'bloqueo' AND r.estado = 'activa')))`);
    if (bloqueoMal > 0) falla(paso, `${bloqueoMal} fichas tienen el bloqueo a medias: bloqueadas sin causa, responsable o revisión, o libres con restos de un bloqueo`);
    // 14.2: nadie depende de una ficha cerrada, y los vinculos vivos nunca forman un circulo (T13).
    const previaCerrada = cuenta("SELECT COUNT(*) FROM dependencia d JOIN ficha p ON p.id = d.depende_de WHERE d.liberada_en IS NULL AND p.estado IN ('completada', 'cancelada')");
    if (previaCerrada > 0) falla(paso, `${previaCerrada} fichas siguen dependiendo de una ficha cerrada`);
    const ligas = db.prepare('SELECT ficha_id AS ficha, depende_de AS previa FROM dependencia WHERE liberada_en IS NULL').all() as { ficha: string; previa: string }[];
    for (let quedan = ligas; quedan.length > 0;) {
      // Se quitan una y otra vez los vinculos cuya previa ya no depende de nadie; si algo queda sin poder quitarse, es un circulo.
      const conPrevias = new Set(quedan.map((x) => x.ficha));
      const menos = quedan.filter((x) => conPrevias.has(x.previa));
      if (menos.length === quedan.length) falla(paso, `${quedan.length} vínculos entre fichas forman un círculo`);
      quedan = menos;
    }
    const liberadas = cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'dependencia_liberada'");
    const cierresConDependientes = cuenta('SELECT COUNT(*) FROM dependencia WHERE liberada_en IS NOT NULL');
    if (liberadas > cierresConDependientes + cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'dependencia'")) falla(paso, 'hay más avisos de «ya puede reanudarse» que vínculos');

    // R14: el mínimo de respuestas nunca pasa del número de personas a las que se les pidió.
    const minimoDeMas = cuenta(`SELECT COUNT(*) FROM ficha f WHERE f.minimo_respuestas > 1
      AND f.minimo_respuestas > (SELECT COUNT(*) FROM solicitud s WHERE s.ficha_id = f.id)`);
    if (minimoDeMas > 0) falla(paso, `${minimoDeMas} fichas piden más respuestas que personas`);
    // Y mientras la ficha espera o valida, tampoco pasa de las personas que siguen contando (las descartadas ya no).
    const minimoInalcanzable = cuenta(`SELECT COUNT(*) FROM ficha f WHERE f.estado IN ('en_espera', 'por_validar') AND f.minimo_respuestas > 1
      AND f.minimo_respuestas > (SELECT COUNT(*) FROM solicitud s WHERE s.ficha_id = f.id AND s.estado <> 'descartada')`);
    if (minimoInalcanzable > 0) falla(paso, `${minimoInalcanzable} fichas esperan más respuestas que personas les quedan`);
    // 6.3: una ficha en Lista tiene su propio día de plan o su propio recordatorio; el seguimiento de una solicitud no cuenta.
    const listaSinFecha = cuenta(`SELECT COUNT(*) FROM ficha f WHERE f.estado = 'lista' AND f.plan_fecha IS NULL
      AND NOT EXISTS (SELECT 1 FROM revision r WHERE r.ficha_id = f.id AND r.estado = 'activa' AND r.motivo NOT IN ('bloqueo', 'seguimiento'))`);
    if (listaSinFecha > 0) falla(paso, `${listaSinFecha} fichas en Lista quedaron sin fecha ni recordatorio propio`);
    // 5.3: al completar, lo recibido queda aceptado; ninguna ficha cerrada conserva solicitudes vivas.
    const vivasEnCerradas = cuenta(`SELECT COUNT(*) FROM solicitud s JOIN ficha f ON f.id = s.ficha_id
      WHERE f.estado IN ('completada', 'cancelada') AND s.estado IN ('abierta', 'recibida')`);
    if (vivasEnCerradas > 0) falla(paso, `${vivasEnCerradas} solicitudes siguen vivas en fichas cerradas`);
    // R16 (H03.2): ninguna ficha ligada al 360 queda completada sin folio y fecha; sin liga no hay folio ni fecha; «cuándo se hizo» nunca es un día futuro.
    const cerradasSinFolio = cuenta("SELECT COUNT(*) FROM ficha WHERE estado = 'completada' AND tarea360_tipo IS NOT NULL AND (tarea360_folio IS NULL OR tarea360_fecha IS NULL OR trim(tarea360_folio) = '')");
    if (cerradasSinFolio > 0) falla(paso, `${cerradasSinFolio} fichas del 360 se completaron sin folio o sin fecha`);
    const folioSuelto = cuenta('SELECT COUNT(*) FROM ficha WHERE tarea360_tipo IS NULL AND (tarea360_folio IS NOT NULL OR tarea360_fecha IS NOT NULL)');
    if (folioSuelto > 0) falla(paso, `${folioSuelto} fichas guardan folio o fecha del 360 sin estar ligadas`);
    const hechaEnElFuturo = cuenta('SELECT COUNT(*) FROM ficha WHERE tarea360_fecha IS NOT NULL AND (date(tarea360_fecha) IS NOT tarea360_fecha OR tarea360_fecha > ?)', hoyLocal(datos.ahora(), datos.zona));
    if (hechaEnElFuturo > 0) falla(paso, `${hechaEnElFuturo} fichas del 360 dicen haberse hecho en un día que no ha llegado`);
    // R10 (H03.4): una ficha por rutina y fecha (lo impide la llave); ninguna ficha sirve a dos fechas; nada nace más allá de 7 días;
    // cada ocurrencia dejó escrito de qué rutina viene, y una rutina terminada no vuelve a activarse.
    const fichaRepetida = cuenta('SELECT COUNT(*) FROM (SELECT ficha_id FROM serie_ocurrencia GROUP BY ficha_id HAVING COUNT(*) > 1)');
    if (fichaRepetida > 0) falla(paso, `${fichaRepetida} fichas quedaron ligadas a dos fechas de rutina`);
    const adelantadas = cuenta('SELECT COUNT(*) FROM serie_ocurrencia WHERE fecha > ? OR date(fecha) IS NOT fecha', sumarDias(hoyLocal(datos.ahora(), datos.zona), 7));
    if (adelantadas > 0) falla(paso, `${adelantadas} fichas de rutina nacieron para más allá de 7 días o con una fecha que no existe`);
    const antesDeEmpezar = cuenta('SELECT COUNT(*) FROM serie_ocurrencia o JOIN serie s ON s.id = o.serie_id WHERE o.fecha < s.inicia');
    if (antesDeEmpezar > 0) falla(paso, `${antesDeEmpezar} fichas de rutina son de antes de que la rutina empezara`);
    const ocurrencias = cuenta('SELECT COUNT(*) FROM serie_ocurrencia');
    const anotadasDeRutina = cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'capturada' AND json_extract(despues, '$.serie_id') IS NOT NULL");
    if (ocurrencias !== anotadasDeRutina) falla(paso, `hay ${ocurrencias} fichas de rutina y ${anotadasDeRutina} anotadas en el historial`);
    const rutinasRaras = cuenta(`SELECT COUNT(*) FROM serie WHERE trim(titulo) = '' OR date(inicia) IS NOT inicia OR (termina IS NOT NULL AND date(termina) IS NOT termina)
      OR (frecuencia = 'semanal' AND json_array_length(dias_semana) = 0) OR (frecuencia = 'diaria' AND (dias_semana IS NOT NULL OR dia_mes IS NOT NULL OR inhabil <> 'respetar'))`);
    if (rutinasRaras > 0) falla(paso, `${rutinasRaras} rutinas quedaron mal guardadas`);
    for (const [id, activa] of db.prepare('SELECT id, activa FROM serie').raw().all() as [string, number][]) {
      if (rutinaTerminada.has(id) && activa === 1) falla(paso, 'una rutina terminada volvió a quedar activa');
      if (activa === 0) rutinaTerminada.add(id);
    }
    // H03.5: los bloques bien formados, y la capacidad de un día cualquiera cuadra con lo que hay en la base (15.2).
    const bloquesRaros = cuenta(`SELECT COUNT(*) FROM bloque b WHERE b.fin_min <= b.inicio_min OR date(b.fecha) IS NOT b.fecha OR (b.ficha_id IS NOT NULL AND b.tipo <> 'trabajo')
      OR (b.ficha_id IS NULL AND (b.titulo IS NULL OR trim(b.titulo) = '')) OR (b.ficha_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ficha f WHERE f.id = b.ficha_id AND f.estado <> 'bandeja'))`);
    if (bloquesRaros > 0) falla(paso, `${bloquesRaros} bloques de la agenda quedaron mal guardados`);
    // R17 (H03.3): la revisión de pronto pago solo vive en fichas abiertas que tienen fecha de descuento; la fecha existe.
    const revisionSuelta = cuenta(`SELECT COUNT(*) FROM revision r JOIN ficha f ON f.id = r.ficha_id
      WHERE r.motivo = 'pronto_pago' AND r.estado = 'activa' AND (f.pronto_pago_vence IS NULL OR f.estado IN ('completada', 'cancelada'))`);
    if (revisionSuelta > 0) falla(paso, `${revisionSuelta} revisiones de pronto pago quedaron vivas en fichas cerradas o sin pronto pago`);
    const prontoPagoRaro = cuenta('SELECT COUNT(*) FROM ficha WHERE pronto_pago_vence IS NOT NULL AND date(pronto_pago_vence) IS NOT pronto_pago_vence');
    if (prontoPagoRaro > 0) falla(paso, `${prontoPagoRaro} fichas guardan un pronto pago con una fecha que no existe`);
    // «Cambiar un día inhábil recalcula lo futuro»: la revisión que puso AXIOM y aún no llega está donde manda el calendario de hoy.
    {
      const c = leerConfiguracion(db, datos.espacioId);
      if (c.reglas.diasProntoPago < 1 || c.reglas.diasProntoPago > 15 || c.reglas.gestionesParaEscalar < 2 || c.reglas.gestionesParaEscalar > 9) falla(paso, 'se guardaron reglas fuera de su rango');
      const vivas = db.prepare(`SELECT f.numero, f.pronto_pago_vence AS vence, r.vence_en FROM revision r JOIN ficha f ON f.id = r.ficha_id
        WHERE r.motivo = 'pronto_pago' AND r.estado = 'activa' AND r.vence_en > ?
          AND EXISTS (SELECT 1 FROM evento e WHERE e.ficha_id = f.id AND e.tipo = 'revision' AND json_extract(e.despues, '$.revision_id') = r.id)`)
        .all(datos.ahora()) as { numero: number; vence: string; vence_en: string }[];
      if (c.jornada.dias.length > 0) for (const v of vivas) {
        const debe = instanteDeRevision(v.vence, c.reglas.diasProntoPago, c.jornada, datos.zona);
        if (debe !== v.vence_en) falla(paso, `el aviso de pronto pago de P-${v.numero} está en ${v.vence_en} y el calendario pide ${debe}`);
      }
    }
    // H03.1: los días inhábiles viven en su tabla, una fila por fecha válida; la jornada guardada no trae copia.
    const inhabilesFuera = cuenta(`SELECT COUNT(*) FROM configuracion WHERE clave = 'jornada' AND json_array_length(valor, '$.inhabiles') > 0`);
    if (inhabilesFuera > 0) falla(paso, 'la jornada guardó días inhábiles fuera de su tabla');
    const inhabilesRaros = cuenta("SELECT COUNT(*) FROM dia_inhabil WHERE date(fecha) IS NOT fecha OR nombre <> trim(nombre)");
    if (inhabilesRaros > 0) falla(paso, `${inhabilesRaros} días inhábiles con fecha o nombre mal guardados`);

    // R05: cada promesa incumplida se anota una sola vez, y solo si de verdad paso su hora; la renegociada, antes de su hora.
    const incumplidas = cuenta("SELECT COUNT(*) FROM promesa WHERE resultado = 'incumplida'");
    const anotadas = cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'promesa_incumplida'");
    if (incumplidas !== anotadas) falla(paso, `hay ${incumplidas} promesas incumplidas y ${anotadas} anotadas en el historial`);
    const malCerradas = cuenta(`SELECT COUNT(*) FROM promesa WHERE (resultado = 'incumplida' AND resuelta_en <= vence_en)
      OR (resultado = 'renegociada' AND resuelta_en > vence_en) OR (resultado = 'vigente' AND resuelta_en IS NOT NULL)`);
    if (malCerradas > 0) falla(paso, `${malCerradas} promesas quedaron con un resultado que no corresponde a su hora`);
    const dosVigentes = cuenta("SELECT COUNT(*) FROM (SELECT solicitud_id FROM promesa WHERE resultado = 'vigente' GROUP BY solicitud_id HAVING COUNT(*) > 1)");
    if (dosVigentes > 0) falla(paso, `${dosVigentes} solicitudes tienen dos promesas vigentes`);
    // Entregas (H02.6): cada solicitud dice lo que sus entregas dicen, y nada queda vivo donde ya no se espera.
    const recibidaMal = cuenta(`SELECT COUNT(*) FROM solicitud s WHERE
      (s.estado = 'recibida' AND (SELECT COUNT(*) FROM entrega e WHERE e.solicitud_id = s.id AND e.resultado = 'por_revisar') <> 1)
      OR (s.estado IN ('abierta', 'aceptada') AND EXISTS (SELECT 1 FROM entrega e WHERE e.solicitud_id = s.id AND e.resultado = 'por_revisar'))
      OR (s.estado = 'aceptada' AND NOT EXISTS (SELECT 1 FROM entrega e WHERE e.solicitud_id = s.id AND e.resultado = 'aceptada'))`);
    if (recibidaMal > 0) falla(paso, `${recibidaMal} solicitudes no coinciden con sus entregas`);
    const huecoDeEntrega = cuenta('SELECT COUNT(*) FROM (SELECT solicitud_id FROM entrega GROUP BY solicitud_id HAVING MAX(numero) <> COUNT(*))');
    if (huecoDeEntrega > 0) falla(paso, `${huecoDeEntrega} solicitudes tienen huecos en sus entregas: alguna se perdió`);
    const sinMotivo = cuenta("SELECT COUNT(*) FROM entrega WHERE (resultado = 'devuelta' AND length(trim(coalesce(motivo, ''))) = 0) OR (resultado <> 'por_revisar' AND revisada_en IS NULL)");
    if (sinMotivo > 0) falla(paso, `${sinMotivo} entregas revisadas quedaron sin motivo o sin hora`);
    const vigenteDeMas = cuenta("SELECT COUNT(*) FROM promesa p JOIN solicitud s ON s.id = p.solicitud_id WHERE p.resultado = 'vigente' AND s.estado <> 'abierta'");
    if (vigenteDeMas > 0) falla(paso, `${vigenteDeMas} promesas siguen vigentes en solicitudes que ya no esperan`);
    const revisionDeMas = cuenta("SELECT COUNT(*) FROM revision r JOIN solicitud s ON s.id = r.solicitud_id WHERE r.estado = 'activa' AND s.estado <> 'abierta'");
    if (revisionDeMas > 0) falla(paso, `${revisionDeMas} revisiones siguen activas para personas a las que ya no se espera`);
    const vivaEnCerrada = cuenta("SELECT COUNT(*) FROM solicitud s JOIN ficha f ON f.id = s.ficha_id WHERE s.estado IN ('abierta', 'recibida') AND f.estado IN ('completada', 'cancelada')");
    if (vivaEnCerrada > 0) falla(paso, `${vivaEnCerrada} solicitudes siguen esperando en fichas cerradas`);
    const avisoDeMas = cuenta(`SELECT COUNT(*) FROM aviso a JOIN promesa p ON a.clave = 'pro:' || p.id JOIN solicitud s ON s.id = p.solicitud_id
      WHERE a.estado IN ('pendiente', 'mostrado', 'pospuesto') AND s.estado <> 'abierta'`);
    if (avisoDeMas > 0) falla(paso, `${avisoDeMas} avisos de promesa siguen vivos para quien ya entregó o ya no se espera`);
    // R06: nadie esta Por validar sin algo que validar (una entrega en pie o evidencia propia).
    const validarNada = cuenta(`SELECT COUNT(*) FROM ficha f WHERE f.estado = 'por_validar'
      AND NOT EXISTS (SELECT 1 FROM solicitud s WHERE s.ficha_id = f.id AND s.estado IN ('recibida', 'aceptada'))
      AND NOT EXISTS (SELECT 1 FROM evidencia e WHERE e.ficha_id = f.id)`);
    if (validarNada > 0) falla(paso, `${validarNada} fichas están Por validar sin entrega ni evidencia`);

    // Las versiones de promesa de cada solicitud van 1, 2, 3… sin huecos: ninguna se borra.
    const conHueco = cuenta('SELECT COUNT(*) FROM (SELECT solicitud_id FROM promesa GROUP BY solicitud_id HAVING MAX(version) <> COUNT(*))');
    if (conHueco > 0) falla(paso, `${conHueco} solicitudes tienen huecos en sus promesas`);

    // El historial solo crece: lo ya escrito no cambia ni se borra.
    const maximo = cuenta('SELECT COALESCE(MAX(id), 0) FROM evento');
    if (maximo < ultimoEvento) falla(paso, 'se borraron eventos del historial');
    if (completo) {
      const previo = createHash('sha1').update(JSON.stringify(db.prepare('SELECT * FROM evento WHERE id <= ? ORDER BY id').all(ultimoEvento))).digest('hex');
      if (huellaDelHistorial !== '' && previo !== huellaDelHistorial) falla(paso, 'cambió un evento que ya estaba en el historial');
      huellaDelHistorial = createHash('sha1').update(JSON.stringify(db.prepare('SELECT * FROM evento WHERE id <= ? ORDER BY id').all(maximo))).digest('hex');
      ultimoEvento = maximo;
    }

    // Las pantallas siempre se pueden pintar y cuentan lo mismo que la base.
    const leerPantalla = <T,>(nombre: string, fn: () => unknown): T => {
      try { return fn() as T; } catch (e) { return falla(paso, `la pantalla «${nombre}» no se pudo consultar: ${e instanceof Error ? e.message : String(e)}`); }
    };
    if (completo || paso % 4 === 0) {
      const hoyA = hoyLocal(datos.ahora(), datos.zona), fechaA = sumarDias(hoyA, r.entero(-1, 6));
      const a = leerPantalla<Agenda>('agenda', () => datos.consultas.agenda({ fecha: fechaA }));
      const c = a.capacidad, j = leerConfiguracion(db, datos.espacioId).jornada;
      const utiles = a.laboral ? minutosUtiles(j) : 0;
      if (c.utiles !== utiles || c.reserva !== (a.laboral ? j.reservaMin : 0)) falla(paso, `la agenda dice ${c.utiles} útiles y ${c.reserva} de reserva; la jornada da ${utiles} y ${j.reservaMin}`);
      if (c.disponibles !== Math.max(0, c.utiles - c.ocupado - c.reserva)) falla(paso, `la capacidad no cuadra: ${c.utiles} − ${c.ocupado} − ${c.reserva} no da ${c.disponibles}`);
      if (c.planeados !== c.conHorario + c.sinLugar || c.exceso !== Math.max(0, c.planeados - c.disponibles)) falla(paso, 'lo planeado o el exceso de la agenda no cuadran');
      const deTrabajo = (db.prepare(`SELECT COALESCE(SUM(b.fin_min - b.inicio_min), 0) FROM bloque b LEFT JOIN ficha f ON f.id = b.ficha_id
        WHERE b.fecha = ? AND b.tipo = 'trabajo' AND NOT (f.id IS NOT NULL AND f.estado IN ('completada', 'cancelada') AND b.fecha > ?)`).pluck().get(fechaA, hoyA) as number);
      if (c.conHorario !== deTrabajo) falla(paso, `la agenda cuenta ${c.conHorario} min con horario y los bloques de trabajo suman ${deTrabajo}`);
      const ventanaA = aMinutosDelDia(j.fin) - aMinutosDelDia(j.inicio);
      if (c.ocupado < 0 || c.ocupado > ventanaA) falla(paso, `lo ocupado (${c.ocupado}) no cabe en la jornada (${ventanaA})`);
      if (a.bloques.length !== cuenta('SELECT COUNT(*) FROM bloque WHERE fecha = ?', fechaA)) falla(paso, 'la agenda no muestra todos los bloques del día');
      if (a.bloques.some((b, i) => i > 0 && b.inicioMin < a.bloques[i - 1]!.inicioMin)) falla(paso, 'los bloques de la agenda no van en orden');
      if (a.bloques.some((b) => b.carril >= b.carriles || (b.encimado && b.carriles < 2))) falla(paso, 'los bloques encimados no se acomodaron lado a lado');
      const sinLugarEnBase = cuenta("SELECT COUNT(*) FROM ficha WHERE plan_fecha = ? AND estado IN ('lista', 'en_curso')", fechaA);
      // «Sin lugar», contado aparte: de cada ficha del día, lo que su duración no tiene apartado en ningún bloque (de cualquier día).
      const sinLugarAparte = (db.prepare(`SELECT f.duracion_min AS d, (SELECT COALESCE(SUM(b.fin_min - b.inicio_min), 0) FROM bloque b WHERE b.ficha_id = f.id AND b.tipo = 'trabajo') AS apartado
        FROM ficha f WHERE f.plan_fecha = ? AND f.estado IN ('lista', 'en_curso') AND f.duracion_min IS NOT NULL`).all(fechaA) as { d: number; apartado: number }[]).reduce((s, x) => s + Math.max(0, x.d - x.apartado), 0);
      if (c.sinLugar !== sinLugarAparte) falla(paso, `la agenda dice ${c.sinLugar} min sin lugar y la cuenta aparte da ${sinLugarAparte}`);
      if (a.sinHorario.length > sinLugarEnBase || a.sinHorario.filter((x) => x.faltaMin === null).length !== c.sinDuracion) falla(paso, 'lo planeado sin horario no cuadra con las fichas del día');
      const deLaSemana = a.semana.find((d) => d.fecha === fechaA);
      if (!deLaSemana || deLaSemana.planeados !== c.planeados || deLaSemana.exceso !== c.exceso || a.semana.length !== 7) falla(paso, 'la semana de la agenda no coincide con el día');
      if (c.exceso > 0) diasConExceso += 1;
      if (a.sugerencia && (c.exceso === 0 || (a.sugerencia.limiteDia !== null && a.sugerencia.limiteDia <= fechaA))) falla(paso, 'la agenda propone mover algo que no debe');
      // Tres resultados (H03.6): nunca más de tres por día, sin huecos; lo de un día que ya pasó no cambia; la pantalla dice lo que hay en la base.
      const porDia = db.prepare("SELECT fecha, COUNT(*) AS n, MAX(orden) AS mayor, group_concat(ficha_id || ':' || orden) AS lista FROM (SELECT * FROM prioridad_dia ORDER BY fecha, orden) GROUP BY fecha").all() as
        { fecha: string; n: number; mayor: number; lista: string }[];
      for (const d of porDia) {
        if (d.n > 3 || d.mayor !== d.n) falla(paso, `el ${d.fecha} tiene ${d.n} resultados (lugar mayor: ${d.mayor})`);
        if (d.fecha < hoyA) { const previa = resultadosPasados.get(d.fecha); if (previa !== undefined && previa !== d.lista) falla(paso, `cambiaron los resultados del ${d.fecha}, un día que ya pasó`); resultadosPasados.set(d.fecha, d.lista); }
      }
      for (const [fecha] of resultadosPasados) if (!porDia.some((d) => d.fecha === fecha)) falla(paso, `desaparecieron los resultados del ${fecha}`);
      const res = leerPantalla<ResultadosDelDia>('resultados', () => datos.consultas.resultados(undefined));
      const enBase = db.prepare('SELECT ficha_id FROM prioridad_dia WHERE fecha = ? ORDER BY orden').pluck().all(hoyA) as string[];
      if (res.fecha !== hoyA || JSON.stringify(res.resultados.map((x) => x.fichaId)) !== JSON.stringify(enBase)) falla(paso, '«Tus tres resultados» no muestra lo que hay guardado para hoy');
      if (res.resultados.some((x, i) => x.orden !== i + 1 || x.lograda !== (lista.find((f) => f.id === x.fichaId)?.estado === 'completada'))) falla(paso, 'un resultado del día está en mal lugar o mal marcado');
      if (res.candidatas.some((cnd) => enBase.includes(cnd.fichaId) || ['bandeja', 'completada', 'cancelada'].includes(cnd.estado))) falla(paso, 'se ofrece como resultado algo cerrado, sin clasificar o ya elegido');
      if (res.despues.some((b, i) => i > 0 && b.inicio < res.despues[i - 1]!.inicio)) falla(paso, '«Después» no va en orden');
      if (a.sugerencia && fechaA === hoyA && enBase.includes(a.sugerencia.fichaId)) falla(paso, 'la agenda propone mover un resultado del día');
      // Cierre del día (H03.7): la foto no se reescribe; el avance solo existe para días sin cerrar; la pantalla pide lo que debe.
      for (const d of db.prepare('SELECT fecha, foto FROM cierre_diario').all() as { fecha: string; foto: string }[]) {
        const previa = fotos.get(d.fecha);
        if (previa !== undefined && previa !== d.foto) falla(paso, `la foto del cierre del ${d.fecha} cambió`);
        fotos.set(d.fecha, d.foto);
        if (d.fecha > hoyA) falla(paso, `hay un cierre de un día que no ha llegado (${d.fecha})`);
      }
      if (cuenta('SELECT COUNT(*) FROM cierre_diario') !== fotos.size) falla(paso, 'desapareció la foto de un cierre');
      if (cuenta('SELECT COUNT(*) FROM cierre_avance a WHERE EXISTS (SELECT 1 FROM cierre_diario c WHERE c.fecha = a.fecha)') > 0) falla(paso, 'quedó avance de cierre de un día ya cerrado');
      const ci = leerPantalla<CierreDelDia>('cierre', () => datos.consultas.cierre(undefined));
      if (ci.cerrado ? ci.fichas.length > 0 : res.cierre !== null && res.cierre.porDecidir + res.cierre.decididas !== ci.fichas.length) falla(paso, 'el cierre y «Hoy» no cuentan lo mismo por decidir');
      if (new Set(ci.fichas.map((f) => f.fichaId)).size !== ci.fichas.length) falla(paso, 'una ficha sale dos veces en el cierre');
      for (const f of ci.fichas) {
        const enBaseF = lista.find((x) => x.id === f.fichaId);
        if (!enBaseF || ['completada', 'cancelada'].includes(enBaseF.estado)) falla(paso, 'el cierre pide decisión de una ficha cerrada');
        if (f.motivo === 'bandeja' && enBaseF?.estado !== 'bandeja') falla(paso, 'el cierre dice «sin clasificar» de algo que ya lo está');
        if (f.decision && !f.opciones.includes(f.decision.tipo)) falla(paso, 'el cierre muestra una decisión guardada que ya no aplica');
      }
      if (ci.decididas !== ci.fichas.filter((f) => f.decision !== null).length) falla(paso, 'el cierre cuenta mal lo decidido');
      // Crédito (H03.8): una medición guardada no cambia ni desaparece; las versiones de un mes van de 1 en 1; el crédito nunca
      // supera al total; la pantalla suma exactamente las versiones vigentes, en centavos enteros.
      for (const m of db.prepare('SELECT mes, version, total_centavos, credito_centavos, fuente, registrada_en FROM medicion_credito').all() as { mes: string; version: number; total_centavos: number; credito_centavos: number }[]) {
        const clave = `${m.mes}#${m.version}`, dicho = JSON.stringify(m), previa = medicionesVistas.get(clave);
        if (previa !== undefined && previa !== dicho) falla(paso, `la medición ${clave} cambió después de guardarse`);
        medicionesVistas.set(clave, dicho);
        if (m.credito_centavos > m.total_centavos || !Number.isInteger(m.total_centavos) || !Number.isInteger(m.credito_centavos)) falla(paso, `la medición ${clave} tiene cantidades que no pueden ser`);
      }
      if (cuenta('SELECT COUNT(*) FROM medicion_credito') !== medicionesVistas.size) falla(paso, 'desapareció una medición de crédito');
      if (cuenta('SELECT COUNT(*) FROM (SELECT mes FROM medicion_credito GROUP BY mes HAVING MAX(version) <> COUNT(*) OR MIN(version) <> 1)') > 0) falla(paso, 'las versiones de un mes tienen huecos');
      const cr = leerPantalla<CreditoDelAnio>('credito', () => datos.consultas.credito(undefined));
      const sumas = db.prepare(`SELECT COALESCE(SUM(total_centavos), 0) AS t, COALESCE(SUM(credito_centavos), 0) AS c FROM medicion_credito m
        WHERE mes LIKE ? AND version = (SELECT MAX(version) FROM medicion_credito x WHERE x.mes = m.mes)`).get(`${cr.anio}-%`) as { t: number; c: number };
      if (cr.resumen.totalCentavos !== sumas.t || cr.resumen.creditoCentavos !== sumas.c) falla(paso, `Crédito muestra ${cr.resumen.creditoCentavos} de ${cr.resumen.totalCentavos} y la base suma ${sumas.c} de ${sumas.t}`);
      if (cr.resumen.avancePb !== null && (cr.resumen.avancePb < 0 || cr.resumen.avancePb > 10_000)) falla(paso, `el avance de crédito (${cr.resumen.avancePb}) no es un porcentaje`);
      if ((cr.resumen.avancePb === null) !== (sumas.t === 0)) falla(paso, '«Sin datos» no coincide con que no haya compras');
      if (cr.resumen.situacion === 'alcanzable' && (cr.resumen.ritmoPb === null || cr.resumen.ritmoPb < 0 || cr.resumen.ritmoPb > 10_000)) falla(paso, `dice «alcanzable» con un ritmo de ${String(cr.resumen.ritmoPb)}`);
      if (cr.meses.some((m, i) => m.versiones[0]?.version !== m.version || m.versiones.length !== m.version || (i > 0 && cr.meses[i - 1]!.mes >= m.mes))) falla(paso, 'la tabla de crédito no muestra la versión vigente o no está en orden');
      // Objetivos (H04.2): un objetivo no desaparece ni cambia de forma de medir o de unidad; un valor anotado no cambia ni se borra
      // y sus números van de 1 en 1; la pantalla muestra todos, cada uno una vez, con un avance que sí es un porcentaje; el de
      // crédito dice lo mismo que «Crédito» y el que se anota a mano, su valor más reciente.
      for (const o of db.prepare('SELECT id, fuente, unidad, creado_en FROM objetivo').all() as { id: string }[]) {
        const dicho = JSON.stringify(o), previo = objetivosVistos.get(o.id);
        if (previo !== undefined && previo !== dicho) falla(paso, `el objetivo ${o.id} cambió su forma de medir, su unidad o su fecha de creación`);
        objetivosVistos.set(o.id, dicho);
      }
      if (cuenta('SELECT COUNT(*) FROM objetivo') !== objetivosVistos.size) falla(paso, 'desapareció un objetivo');
      for (const l of db.prepare('SELECT objetivo_id, numero, fecha, valor, nota, registrada_en FROM lectura_objetivo').all() as { objetivo_id: string; numero: number }[]) {
        const clave = `${l.objetivo_id}#${l.numero}`, dicho = JSON.stringify(l), previa = lecturasVistas.get(clave);
        if (previa !== undefined && previa !== dicho) falla(paso, `el valor anotado ${clave} cambió después de guardarse`);
        lecturasVistas.set(clave, dicho);
      }
      if (cuenta('SELECT COUNT(*) FROM lectura_objetivo') !== lecturasVistas.size) falla(paso, 'desapareció un valor anotado de un objetivo');
      if (cuenta('SELECT COUNT(*) FROM (SELECT objetivo_id FROM lectura_objetivo GROUP BY objetivo_id HAVING MAX(numero) <> COUNT(*) OR MIN(numero) <> 1)') > 0) falla(paso, 'los valores anotados de un objetivo tienen huecos');
      if (cuenta("SELECT COUNT(*) FROM lectura_objetivo l JOIN objetivo o ON o.id = l.objetivo_id WHERE o.fuente <> 'manual'") > 0) falla(paso, 'un objetivo que no se anota a mano tiene valores anotados');
      if (cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'lectura_objetivo'") !== lecturasVistas.size) falla(paso, 'un valor anotado no dejó su renglón en el historial (o dejó dos)');
      if (cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'objetivo' AND json_extract(despues, '$.accion') = 'creado'") !== objetivosVistos.size) falla(paso, 'un objetivo no tiene su renglón de «creado»');
      const pl = leerPantalla<Plan>('objetivos', () => datos.consultas.objetivos(undefined));
      const enPantalla = [...pl.objetivos, ...pl.archivados];
      if (!pl.disponible || enPantalla.length !== objetivosVistos.size || new Set(enPantalla.map((o) => o.id)).size !== enPantalla.length) falla(paso, `el Plan muestra ${enPantalla.length} objetivos y hay ${objetivosVistos.size}`);
      if (pl.objetivos.some((o) => o.archivadoEn !== null) || pl.archivados.some((o) => o.archivadoEn === null)) falla(paso, 'un objetivo archivado sale entre los vivos, o al revés');
      if (new Set(pl.objetivos.map((o) => nombreNormalizado(o.nombre))).size !== pl.objetivos.length) falla(paso, 'hay dos objetivos vivos con el mismo nombre');
      const deCredito = pl.objetivos.filter((o) => o.fuente === 'credito').map((o) => o.anio);
      if (new Set(deCredito).size !== deCredito.length) falla(paso, 'hay dos objetivos de crédito vivos para el mismo año');
      for (const o of enPantalla) {
        if (o.avancePb !== null && (!Number.isInteger(o.avancePb) || o.avancePb < 0 || o.avancePb > 10_000)) falla(paso, `el avance del objetivo «${o.nombre}» (${o.avancePb}) no es un porcentaje`);
        // El de crédito se juzga por el año completo (más abajo, contra «Crédito»); los demás, por su avance.
        if (o.fuente !== 'credito') {
          if ((o.situacion === 'logrado') !== (o.avancePb === 10_000)) falla(paso, `el objetivo «${o.nombre}» dice «${o.situacion}» con avance ${String(o.avancePb)}`);
          if (o.situacion === 'sin_datos' && (o.avancePb !== null || o.diasAlCorte < 0)) falla(paso, `el objetivo «${o.nombre}» dice «sin datos» y no debería`);
          if (o.aviso !== null) falla(paso, `el objetivo «${o.nombre}» trae un aviso que es solo del de crédito`);
        }
        if (o.fuente === 'manual') {
          const vale = db.prepare('SELECT fecha, valor FROM lectura_objetivo WHERE objetivo_id = ? ORDER BY fecha DESC, numero DESC LIMIT 1').get(o.id) as { fecha: string; valor: number } | undefined;
          if ((vale?.valor ?? null) !== o.actual || (vale?.fecha ?? null) !== o.actualDe) falla(paso, `el objetivo «${o.nombre}» muestra ${String(o.actual)} y su valor más reciente es ${String(vale?.valor)}`);
          if (o.base === null || o.meta === null || o.meta === o.base) falla(paso, `el objetivo «${o.nombre}» se guardó sin partida, sin meta o con la meta igual a la partida`);
        }
        if (o.fuente === 'credito') {
          if (o.anio === null || o.unidad !== 'porcentaje') falla(paso, `el objetivo de crédito «${o.nombre}» no tiene año o no es un porcentaje`);
          const suyo = leerPantalla<CreditoDelAnio>('credito', () => datos.consultas.credito({ anio: o.anio ?? undefined }));
          if (o.actual !== suyo.resumen.avancePb || o.meta !== suyo.meta.objetivoPb || o.actualDe !== suyo.resumen.ultimoMes) falla(paso, `el objetivo «${o.nombre}» muestra ${String(o.actual)} de ${String(o.meta)} y «Crédito» dice ${String(suyo.resumen.avancePb)} de ${suyo.meta.objetivoPb}`);
          // «Logrado» solo cuando «Crédito» da la meta del año por asegurada; «no se logró» solo con diciembre medido y el corte pasado.
          const debe = suyo.resumen.avancePb === null ? 'sin_datos' : suyo.resumen.situacion === 'meta_asegurada' ? 'logrado' : suyo.resumen.anioCerrado && o.diasAlCorte < 0 ? 'vencido' : 'en_curso';
          if (o.situacion !== debe) falla(paso, `el objetivo de crédito «${o.nombre}» dice «${o.situacion}» y por «Crédito» (${suyo.resumen.situacion}) debe decir «${debe}»`);
          const sinCamino = o.base !== null && o.base >= suyo.meta.objetivoPb;
          if (sinCamino !== (o.aviso === 'partida_sin_camino') || (sinCamino && o.avancePb !== null)) falla(paso, `el objetivo de crédito «${o.nombre}» parte de ${String(o.base)} con meta ${suyo.meta.objetivoPb} y no lo avisa`);
          if (o.aviso === 'arriba_sin_asegurar' && (o.situacion !== 'en_curso' || o.actual === null || o.actual < suyo.meta.objetivoPb)) falla(paso, `el objetivo de crédito «${o.nombre}» dice «arriba de la meta» y no lo está`);
          if (o.aviso === 'falta_el_cierre' && (o.diasAlCorte >= 0 || suyo.resumen.anioCerrado)) falla(paso, `el objetivo de crédito «${o.nombre}» pide diciembre y no hace falta`);
          if (o.situacion === 'en_curso' && !sinCamino && o.aviso === null && o.actual !== null && o.actual >= suyo.meta.objetivoPb) falla(paso, `el objetivo de crédito «${o.nombre}» va arriba de la meta sin asegurarla y no lo avisa`);
        }
        if (o.fuente === 'hitos' && (o.base !== 0 || o.meta !== 10_000 || o.unidad !== 'porcentaje')) falla(paso, `el objetivo por hitos «${o.nombre}» no va de 0 a 100 %`);
      }
      // Proyecciones (H06.1): una por objetivo vivo; cada cifra se vuelve a sacar aqui, con otra cuenta, de lo que dice el Plan.
      // Sin datos es «sin datos» (nunca cero); nada se divide entre cero; la curva suma 100 % y lo de cada mes suma lo que falta.
      const proy = leerPantalla<Proyecciones>('proyecciones', () => datos.consultas.proyecciones(undefined));
      if (!proy.disponible || proy.objetivos.length !== pl.objetivos.length || proy.objetivos.some((x) => !pl.objetivos.some((o) => o.id === x.objetivoId))) falla(paso, `hay ${pl.objetivos.length} objetivos vivos y ${proy.objetivos.length} proyecciones`);
      const casi = (a: number, b: number, holgura: number): boolean => Math.abs(a - b) <= holgura + Math.abs(b) * 1e-9;
      // Escenarios (H06.2): ninguno desaparece; lo guardado solo cambia con otra versión; lo que enseña la pantalla es lo que hay;
      // cada uno avisa «tus datos cambiaron» justo cuando su foto ya no es la de hoy; y sus cifras salen de sus supuestos con otra cuenta.
      const enBaseE = db.prepare('SELECT id, objetivo_id, version, nombre, supuestos, resultado, base_usada, corte, archivado_en FROM escenario').all() as
        { id: string; objetivo_id: string; version: number; nombre: string; supuestos: string; resultado: string; base_usada: string; corte: string; archivado_en: string | null }[];
      if (enBaseE.length < escenariosVistos.size) falla(paso, 'desapareció un escenario');
      for (const e of enBaseE) {
        const contenido = JSON.stringify([e.nombre, e.supuestos, e.resultado, e.base_usada, e.corte, e.archivado_en]), visto = escenariosVistos.get(e.id);
        if (visto && (e.version < visto.version || (e.version === visto.version && contenido !== visto.contenido))) falla(paso, `el escenario «${e.nombre}» cambió sin cambiar de versión`);
        escenariosVistos.set(e.id, { version: e.version, contenido });
        const s = JSON.parse(e.supuestos) as { meta: number | null; actual: number; transcurridos: number; totales: number; ritmoFuturo: number | null };
        const b = JSON.parse(e.base_usada) as { partida: number; meta: number | null; unidad: 'porcentaje' | 'cantidad' | 'dinero' };
        const rr = JSON.parse(e.resultado) as { logrado: number; meta: number | null; alcanza: boolean | null; lineal: { ritmo: number | null; proyectado: number | null; faltan: number | null; necesario: number | null; restantes: number } };
        const sentido = (s.meta ?? b.meta ?? b.partida) < b.partida ? -1 : 1, logrado = sentido * (s.actual - b.partida), restantes = s.totales - s.transcurridos;
        // Lo proyectado no se sale del rango del indicador (de 0 a su tope), ensanchado por lo que el escenario suponga fuera de él.
        const piso = Math.min(0, s.actual, s.meta ?? 0), techo = Math.max(MAXIMO_DE_UNIDAD[b.unidad], s.actual, s.meta ?? 0);
        const cabe = (v: number): number => (sentido === 1 ? Math.min(techo - b.partida, Math.max(piso - b.partida, v)) : Math.min(b.partida - piso, Math.max(b.partida - techo, v)));
        const cruda = restantes === 0 ? logrado : s.ritmoFuturo !== null ? logrado + s.ritmoFuturo * restantes : s.transcurridos === 0 ? null : (logrado / s.transcurridos) * s.totales;
        const debe = cruda === null || restantes === 0 ? cruda : cabe(cruda);
        const deQuien = `el escenario «${e.nombre}»`;
        if (rr.logrado !== logrado || rr.lineal.restantes !== restantes || (rr.meta === null) !== (s.meta === null) || (rr.meta !== null && rr.meta !== Math.abs(s.meta! - b.partida))) falla(paso, `${deQuien} no parte de sus supuestos`);
        if ((rr.lineal.proyectado === null) !== (debe === null) || (debe !== null && !casi(rr.lineal.proyectado!, debe, 0.006))) falla(paso, `${deQuien} proyecta ${String(rr.lineal.proyectado)} y debe ser ${String(debe)}`);
        if ((rr.lineal.faltan === null) !== (s.meta === null) || (rr.lineal.faltan !== null && !casi(rr.lineal.faltan, Math.max(0, rr.meta! - logrado), 0.006))) falla(paso, `${deQuien} dice que faltan ${String(rr.lineal.faltan)}`);
        // Con el ritmo necesario se llega: va redondeado hacia arriba, nunca por debajo de lo que falta.
        if (rr.lineal.necesario !== null && (rr.lineal.necesario * restantes < Math.max(0, rr.meta! - logrado) - 1e-6 || rr.lineal.necesario * restantes > rr.lineal.faltan! + 0.01 * restantes + 0.006)) falla(paso, `${deQuien} pide ${String(rr.lineal.necesario)} por mes para ${String(rr.lineal.faltan)} en ${restantes} meses`);
        if ((rr.alcanza === null) !== (s.meta === null || debe === null) || (rr.alcanza !== null && Math.abs(debe! - rr.meta!) > 0.01 && rr.alcanza !== (debe! >= rr.meta!))) falla(paso, `${deQuien} dice que ${rr.alcanza ? 'llega' : 'no llega'} con ${String(debe)} de ${String(rr.meta)}`);
        if ([rr.lineal.ritmo, rr.lineal.proyectado, rr.lineal.faltan, rr.lineal.necesario].some((n) => n !== null && !Number.isFinite(n))) falla(paso, `${deQuien} dividió entre cero`);
        escenariosRevisados += 1;
      }
      for (const x of proy.objetivos) {
        const suyos = enBaseE.filter((e) => e.objetivo_id === x.objetivoId);
        if (x.escenarios.length !== suyos.filter((e) => e.archivado_en === null).length || x.escenariosArchivados.length !== suyos.filter((e) => e.archivado_en !== null).length) falla(paso, `la proyección de «${x.nombre}» no enseña sus escenarios`);
        if (new Set(x.escenarios.map((e) => nombreNormalizado(e.nombre))).size !== x.escenarios.length || x.escenarios.length > 20) falla(paso, `«${x.nombre}» tiene escenarios vivos repetidos o de más`);
        // La foto de hoy, sacada aquí de lo que dice la proyección.
        const hoyReal = { unidad: x.unidad, partida: x.partida, meta: x.meta === null ? null : x.partida + x.sentido * x.meta, actual: x.sinDatos !== null ? null : x.partida + x.sentido * x.logrado,
          transcurridos: x.transcurridos, totales: x.totales, curva: x.curva?.pesos ?? null };
        for (const e of [...x.escenarios, ...x.escenariosArchivados]) {
          const enBase = suyos.find((y) => y.id === e.id);
          if (!enBase || JSON.stringify(e.supuestos) !== enBase.supuestos || JSON.stringify(e.resultado) !== enBase.resultado || e.version !== enBase.version) falla(paso, `el escenario «${e.nombre}» no se enseña como se guardó`);
          const igual = (['unidad', 'partida', 'meta', 'actual', 'transcurridos', 'totales'] as const).every((k) => e.baseUsada[k] === hoyReal[k]) && JSON.stringify(e.baseUsada.curva) === JSON.stringify(hoyReal.curva);
          if (e.baseCambio === igual) falla(paso, `el escenario «${e.nombre}» ${e.baseCambio ? 'avisa' : 'no avisa'} que los datos cambiaron y ${igual ? 'no' : 'sí'} cambiaron`);
        }
      }
      for (const x of proy.objetivos) {
        const o = pl.objetivos.find((y) => y.id === x.objetivoId)!, deQuien = `la proyección de «${x.nombre}»`;
        proyeccionesRevisadas += 1;
        if (x.totales !== x.meses.length || x.transcurridos < 0 || x.transcurridos > x.totales || !Number.isInteger(x.transcurridos)) falla(paso, `${deQuien} lleva ${x.transcurridos} de ${x.totales} meses y lista ${x.meses.length}`);
        if (x.meses.some((m, i) => i > 0 && m <= x.meses[i - 1]!) || (x.meses.length > 0 && x.meses[0] !== x.desdeMes)) falla(paso, `${deQuien} tiene los meses desordenados`);
        if (x.historia.some((h, i) => h.mes < 1 || h.mes > x.transcurridos || (i > 0 && h.mes <= x.historia[i - 1]!.mes))) falla(paso, `${deQuien} dibuja un mes que no ha pasado, o dos veces el mismo`);
        if ([x.logrado, x.meta ?? 0, x.partida].some((n) => !Number.isFinite(n))) falla(paso, `${deQuien} tiene una cifra que no es un número`);
        const sinDatos = o.actual === null;
        if (sinDatos !== (x.sinDatos !== null) || sinDatos !== (x.lineal === null)) falla(paso, `${deQuien} dice «${String(x.sinDatos)}» y el objetivo ${sinDatos ? 'no tiene' : 'tiene'} datos`);
        if (x.sinDatos !== null && (x.porCurva !== null || x.alcanza !== null || x.proyectadoComoValor !== null)) falla(paso, `${deQuien} no tiene datos y aun así enseña cifras`);
        const guardado = db.prepare('SELECT inicio, creado_en, corte FROM objetivo WHERE id = ?').get(x.objetivoId) as { inicio: string | null; creado_en: string; corte: string };
        if (o.inicio !== (x.fuente === 'credito' ? null : guardado.inicio) || (x.fuente === 'credito' && guardado.inicio !== null)) falla(paso, `${deQuien} no enseña el inicio guardado`);
        if (x.fuente !== 'credito' && (o.empieza !== (guardado.inicio ?? hoyLocal(guardado.creado_en, datos.zona)) || x.desdeMes !== o.empieza.slice(0, 7))) falla(paso, `${deQuien} cuenta desde ${x.desdeMes} y empieza el ${o.empieza}`);
        if (guardado.inicio !== null && guardado.inicio > guardado.corte) falla(paso, `«${x.nombre}» empieza después de su corte`);
        if (x.fuente === 'credito') {
          const suyo = leerPantalla<CreditoDelAnio>('credito', () => datos.consultas.credito({ anio: o.anio ?? undefined }));
          if (x.unidad !== 'dinero' || x.totales !== 12 || x.credito === null) falla(paso, `${deQuien} no se proyecta en pesos de enero a diciembre`);
          else {
            if (x.logrado !== suyo.resumen.creditoCentavos || x.credito.cierrePb !== suyo.resumen.avancePb || x.credito.objetivoPb !== suyo.meta.objetivoPb) falla(paso, `${deQuien} no usa los números de «Crédito»`);
            if (x.transcurridos !== (suyo.resumen.ultimoMes === null ? 0 : Number(suyo.resumen.ultimoMes.slice(5)))) falla(paso, `${deQuien} cuenta ${x.transcurridos} meses y el último medido es ${String(suyo.resumen.ultimoMes)}`);
            const conMeta = suyo.resumen.anualCentavos !== null && suyo.resumen.situacion !== 'estimado_rebasado' && suyo.resumen.situacion !== 'sin_estimado';
            if (conMeta !== (x.meta !== null) || (x.meta !== null && x.meta !== Math.ceil((suyo.meta.objetivoPb * suyo.resumen.anualCentavos!) / 10_000))) falla(paso, `${deQuien} tiene una meta en pesos (${String(x.meta)}) que no sale del estimado`);
            if (x.lineal !== null && x.alcanza !== (x.credito.cierrePb === null ? null : x.credito.cierrePb >= x.credito.objetivoPb)) falla(paso, `${deQuien} dice que ${x.alcanza ? 'alcanza' : 'no alcanza'} con ${String(x.credito.cierrePb)} de ${x.credito.objetivoPb}`);
            const medidos = new Set(suyo.meses.map((m) => m.mes));
            if (x.credito.mesesSinMedir.some((m) => medidos.has(m)) || x.credito.mesesSinMedir.length !== x.transcurridos - [...medidos].filter((m) => m <= (suyo.resumen.ultimoMes ?? '')).length) falla(paso, `${deQuien} avisa meses sin medir que no son`);
          }
        } else {
          if (x.credito !== null || x.unidad !== o.unidad) falla(paso, `${deQuien} no usa la unidad del objetivo`);
          if (!sinDatos && x.partida + x.sentido * x.logrado !== o.actual) falla(paso, `${deQuien} parte de ${x.partida} y lleva ${x.logrado}; el objetivo va en ${String(o.actual)}`);
          if (o.meta !== null && x.meta !== Math.abs(o.meta - (o.base ?? 0))) falla(paso, `${deQuien} tiene una meta (${String(x.meta)}) que no es la distancia de la partida a la meta`);
          if (x.lineal !== null && x.alcanza !== x.lineal.alcanza) falla(paso, `${deQuien} dice otra cosa que su línea recta`);
        }
        if (x.admiteCurva !== (x.fuente !== 'hitos' && x.totales >= 1 && x.totales <= 120) || (x.curva !== null && (x.curva.origen === 'hitos') !== (x.fuente === 'hitos'))) falla(paso, `${deQuien} confunde la curva escrita con la de los hitos`);
        const guardada = db.prepare('SELECT curva FROM objetivo WHERE id = ?').pluck().get(x.objetivoId) as string | null;
        if (x.fuente !== 'hitos' && (guardada === null) !== (x.curva === null && !x.curvaCaduca)) falla(paso, `${deQuien} no enseña la curva guardada, o enseña una que no hay`);
        if (x.curva !== null && (x.curva.pesos.length !== x.totales || x.curva.pesos.reduce((s, p) => s + p, 0) !== 10_000 || x.curvaCaduca)) falla(paso, `${deQuien} tiene una curva que no suma 100 % o no es de sus meses`);
        const l = x.lineal;
        if (l !== null) {
          if (l.totales !== x.totales || l.transcurridos !== x.transcurridos || l.restantes !== x.totales - x.transcurridos) falla(paso, `${deQuien} cuenta mal los meses que quedan`);
          // «Resultado final» solo cuando ya no quedan meses Y ya pasó la fecha de corte: en el último mes todavía no.
          if (x.enCurso !== (o.diasAlCorte >= 0) || l.terminado !== (l.restantes === 0 && !x.enCurso)) falla(paso, `${deQuien} ${l.terminado ? 'da' : 'no da'} un resultado final con ${l.restantes} meses por delante y ${o.diasAlCorte} días al corte`);
          if (l.restantes === 0 && x.enCurso) ultimosMesesEnCurso += 1;
          if ((l.ritmo === null) !== (x.transcurridos === 0) || (l.ritmo !== null && !casi(l.ritmo * x.transcurridos, x.logrado, 0.005 * x.transcurridos + 0.001))) falla(paso, `${deQuien} tiene un ritmo (${String(l.ritmo)}) que no es ${x.logrado} entre ${x.transcurridos}`);
          const tope = MAXIMO_DE_UNIDAD[x.unidad], cabe = (v: number): number => (x.sentido === 1 ? Math.min(tope - x.partida, Math.max(-x.partida, v)) : Math.min(x.partida, Math.max(x.partida - tope, v)));
          const cruda = l.restantes === 0 ? x.logrado : x.transcurridos === 0 ? null : (x.logrado / x.transcurridos) * x.totales;
          const debeProyectar = cruda === null || l.restantes === 0 ? cruda : cabe(cruda);
          if (cruda !== null && l.restantes > 0 && Math.abs(cruda - cabe(cruda)) > 0.02 && !l.topado) falla(paso, `${deQuien} se topó en ${String(debeProyectar)} y no lo dice`);
          if (l.topado) { proyeccionesTopadas += 1; if (cruda === null || Math.abs(cruda - cabe(cruda)) < 1e-9) falla(paso, `${deQuien} dice que se topó y la cuenta cabía`); }
          if (x.proyectadoComoValor !== null && (x.proyectadoComoValor < -0.01 || x.proyectadoComoValor > tope + 0.01) && l.restantes > 0) falla(paso, `${deQuien} proyecta ${x.proyectadoComoValor}, fuera de lo que puede valer`);
          if ((l.proyectado === null) !== (debeProyectar === null) || (l.proyectado !== null && !casi(l.proyectado, debeProyectar!, 0.006))) falla(paso, `${deQuien} proyecta ${String(l.proyectado)} y debe ser ${String(debeProyectar)}`);
          if ((l.faltan === null) !== (x.meta === null) || (l.faltan !== null && (l.faltan < 0 || !casi(l.faltan, Math.max(0, x.meta! - x.logrado), 0.006)))) falla(paso, `${deQuien} dice que faltan ${String(l.faltan)}`);
          if ((l.necesario === null) !== (x.meta === null || l.restantes === 0) || (l.necesario !== null && (l.necesario * l.restantes < Math.max(0, x.meta! - x.logrado) - 1e-6 || l.necesario * l.restantes > l.faltan! + 0.01 * l.restantes + 0.006))) falla(paso, `${deQuien} pide ${String(l.necesario)} por mes para ${String(l.faltan)} en ${l.restantes} meses`);
          if ([l.ritmo, l.proyectado, l.faltan, l.necesario].some((n) => n !== null && !Number.isFinite(n))) falla(paso, `${deQuien} dividió entre cero`);
          if ((x.proyectadoComoValor === null) !== (l.proyectado === null)) falla(paso, `${deQuien} no dice a qué valor llega`);
        }
        const c = x.porCurva;
        if ((c !== null) !== (x.curva !== null && l !== null)) falla(paso, `${deQuien} ${c === null ? 'no calcula su' : 'calcula una'} curva que ${x.curva === null ? 'no hay' : 'sí hay'}`);
        if (c !== null && x.curva !== null && l !== null) {
          proyeccionesConCurva += 1;
          const planeadoPb = x.curva.pesos.slice(0, x.transcurridos).reduce((s, p) => s + p, 0);
          if (c.planeadoPb !== planeadoPb) falla(paso, `${deQuien} dice ${c.planeadoPb} planeado y la curva da ${planeadoPb}`);
          if ((c.planeado === null) !== (x.meta === null) || (c.planeado !== null && (!casi(c.planeado, (x.meta! * planeadoPb) / 10_000, 0.006) || !casi(c.desvio!, x.logrado - (x.meta! * planeadoPb) / 10_000, 0.006)))) falla(paso, `${deQuien} tiene mal lo planeado a la fecha o el desvío`);
          const tope = MAXIMO_DE_UNIDAD[x.unidad], cabe = (v: number): number => (x.sentido === 1 ? Math.min(tope - x.partida, Math.max(-x.partida, v)) : Math.min(x.partida, Math.max(x.partida - tope, v)));
          const debe = l.restantes === 0 ? x.logrado : planeadoPb === 0 ? null : cabe((x.logrado * 10_000) / planeadoPb);
          if ((c.proyectado === null) !== (debe === null) || (c.proyectado !== null && !casi(c.proyectado, debe!, 0.006))) falla(paso, `${deQuien} proyecta por curva ${String(c.proyectado)} y debe ser ${String(debe)}`);
          const n = x.meta === null || l.restantes === 0 ? 0 : l.restantes;
          if (c.necesarioPorMes.length !== n || (n > 0 && !casi(c.necesarioPorMes.reduce((s, y) => s + y, 0), l.faltan!, 0.005 * n + 0.006)) || c.necesarioPorMes.some((y) => y < 0 || !Number.isFinite(y))) falla(paso, `${deQuien} reparte por curva algo que no suma lo que falta`);
        }
      }
      // Hitos (H04.3): los pesos vigentes de un objetivo suman 100 % o no hay ninguno; un hito no desaparece; los aceptados son
      // exactamente los que dice el historial; la pantalla cuenta lo mismo que la base y el objetivo «por hitos» vale su avance.
      if (cuenta('SELECT COUNT(*) FROM (SELECT objetivo_id FROM hito WHERE quitado_en IS NULL GROUP BY objetivo_id HAVING SUM(peso_pb) <> 10000)') > 0) falla(paso, 'los pesos de los hitos de un objetivo no suman 100 %');
      const hitosEnBase = cuenta('SELECT COUNT(*) FROM hito');
      if (hitosEnBase < hitosVistos) falla(paso, 'desapareció un hito');
      hitosVistos = hitosEnBase;
      if (cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'hito' AND json_extract(despues, '$.accion') = 'aceptado'") - cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'hito' AND json_extract(despues, '$.accion') = 'reabierto'")
        !== cuenta('SELECT COUNT(*) FROM hito WHERE aceptado_en IS NOT NULL')) falla(paso, 'los hitos aceptados no coinciden con lo que dice el historial');
      for (const o of enPantalla) {
        const suyos = db.prepare('SELECT COUNT(*) AS total, COALESCE(SUM(aceptado_en IS NOT NULL), 0) AS aceptados, COALESCE(SUM(CASE WHEN aceptado_en IS NOT NULL THEN peso_pb ELSE 0 END), 0) AS avance FROM hito WHERE objetivo_id = ? AND quitado_en IS NULL')
          .get(o.id) as { total: number; aceptados: number; avance: number };
        if (o.hitos.total !== suyos.total || o.hitos.aceptados !== suyos.aceptados || o.hitos.avancePb !== (suyos.total === 0 ? null : suyos.avance)) falla(paso, `el objetivo «${o.nombre}» muestra ${o.hitos.aceptados} de ${o.hitos.total} hitos (${String(o.hitos.avancePb)}) y la base dice ${suyos.aceptados} de ${suyos.total} (${suyos.avance})`);
        if (o.fuente === 'hitos' && o.actual !== o.hitos.avancePb) falla(paso, `el objetivo por hitos «${o.nombre}» vale ${String(o.actual)} y sus hitos aceptados suman ${String(o.hitos.avancePb)}`);
      }
      // Proyectos y vínculos (H04.4): nada desaparece; lo que muestra «Proyectos» es lo que hay; y cada cuenta de fichas —la del
      // proyecto y la del objetivo, por sus tres caminos— es la de fichas DISTINTAS: una ficha con varios vínculos cuenta una vez.
      const proyectosEnBase = cuenta('SELECT COUNT(*) FROM proyecto'), vinculosEnBase = cuenta('SELECT COUNT(*) FROM vinculo_plan');
      if (proyectosEnBase < proyectosVistos) falla(paso, 'desapareció un proyecto');
      if (vinculosEnBase < vinculosVistos) falla(paso, 'desapareció un vínculo de una ficha con el plan');
      proyectosVistos = proyectosEnBase; vinculosVistos = vinculosEnBase;
      if (cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'vinculo_plan' AND json_extract(despues, '$.accion') = 'vinculada'") !== vinculosEnBase) falla(paso, 'un vínculo no dejó su renglón en el historial (o dejó dos)');
      if (cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'vinculo_plan' AND json_extract(despues, '$.accion') = 'desvinculada'") !== cuenta('SELECT COUNT(*) FROM vinculo_plan WHERE quitado_en IS NOT NULL')) falla(paso, 'un vínculo quitado no dejó su renglón en el historial (o dejó dos)');
      if (cuenta('SELECT COUNT(*) FROM vinculo_plan v JOIN hito h ON h.id = v.hito_id WHERE v.quitado_en IS NULL AND h.quitado_en IS NOT NULL') > 0) falla(paso, 'una ficha quedó ligada a un hito que ya se quitó del objetivo');
      const py = leerPantalla<Proyectos>('proyectos', () => datos.consultas.proyectos(undefined));
      if (!py.disponible || py.proyectos.length + py.cerrados.length !== proyectosEnBase) falla(paso, `«Proyectos» muestra ${py.proyectos.length + py.cerrados.length} y hay ${proyectosEnBase}`);
      if (py.proyectos.some((p) => p.situacion === 'terminado' || p.situacion === 'cancelado') || py.cerrados.some((p) => p.situacion === 'activo' || p.situacion === 'en_pausa')) falla(paso, 'un proyecto está en la lista que no le toca');
      const estadosDe = (sql: string, id: string): { total: number; completadas: number; canceladas: number } =>
        db.prepare(`SELECT COUNT(*) AS total, COALESCE(SUM(estado = 'completada'), 0) AS completadas, COALESCE(SUM(estado = 'cancelada'), 0) AS canceladas FROM ficha WHERE id IN (${sql})`).get({ id }) as never;
      const mismaCuenta = (c: { total: number; abiertas: number; completadas: number; canceladas: number; avancePb: number | null }, n: { total: number; completadas: number; canceladas: number }): boolean =>
        c.total === n.total && c.completadas === n.completadas && c.canceladas === n.canceladas && c.abiertas === n.total - n.completadas - n.canceladas
        && c.avancePb === (n.total - n.canceladas === 0 ? null : Math.floor((n.completadas * 10_000) / (n.total - n.canceladas)));
      for (const p of [...py.proyectos, ...py.cerrados]) {
        const n = estadosDe('SELECT ficha_id FROM vinculo_plan WHERE proyecto_id = @id AND quitado_en IS NULL', p.id);
        if (!mismaCuenta(p.fichas, n)) falla(paso, `el proyecto «${p.nombre}» dice ${JSON.stringify(p.fichas)} y la base dice ${JSON.stringify(n)}`);
        if ((p.cerradoEn !== null) !== (p.situacion === 'terminado' || p.situacion === 'cancelado')) falla(paso, `el proyecto «${p.nombre}» está ${p.situacion} y su fecha de cierre no corresponde`);
        if ((p.situacion === 'en_pausa' || p.situacion === 'cancelado') && !p.motivo) falla(paso, `el proyecto «${p.nombre}» está ${p.situacion} sin motivo`);
      }
      for (const o of enPantalla) {
        const n = estadosDe(`SELECT ficha_id FROM vinculo_plan WHERE quitado_en IS NULL AND (objetivo_id = @id
          OR hito_id IN (SELECT id FROM hito WHERE objetivo_id = @id AND quitado_en IS NULL)
          OR proyecto_id IN (SELECT id FROM proyecto WHERE objetivo_id = @id AND situacion <> 'cancelado'))`, o.id);
        if (!mismaCuenta(o.fichas, n)) falla(paso, `el objetivo «${o.nombre}» dice ${JSON.stringify(o.fichas)} fichas y la base dice ${JSON.stringify(n)}`);
      }
      // Decisiones (H04.5): ninguna desaparece; «Decisiones» muestra las que hay, cada una en su lista y en su momento;
      // cada una dejó su renglón al registrarse y al evaluarse; y su recordatorio es una ficha que existe.
      const decisionesEnBase = cuenta('SELECT COUNT(*) FROM decision'), evaluadasEnBase = cuenta('SELECT COUNT(*) FROM decision WHERE evaluada_en IS NOT NULL');
      if (decisionesEnBase < decisionesVistas) falla(paso, 'desapareció una decisión');
      if (evaluadasEnBase < evaluadasVistas) falla(paso, 'una decisión evaluada dejó de estarlo');
      decisionesVistas = decisionesEnBase; evaluadasVistas = evaluadasEnBase;
      if (cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'decision' AND json_extract(despues, '$.accion') = 'registrada'") !== decisionesEnBase) falla(paso, 'una decisión no dejó su renglón al registrarse (o dejó dos)');
      if (cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'decision' AND json_extract(despues, '$.accion') = 'evaluada'") !== evaluadasEnBase) falla(paso, 'una evaluación no dejó su renglón (o dejó dos)');
      if (cuenta('SELECT COUNT(*) FROM decision d WHERE d.ficha_id IS NULL OR NOT EXISTS (SELECT 1 FROM ficha f WHERE f.id = d.ficha_id)') !== 0) falla(paso, 'una decisión se quedó sin la ficha que la recuerda');
      const dc = leerPantalla<Decisiones>('decisiones', () => datos.consultas.decisiones(undefined));
      if (!dc.disponible || dc.pendientes.length !== decisionesEnBase - evaluadasEnBase || dc.evaluadas.length !== evaluadasEnBase) falla(paso, `«Decisiones» muestra ${dc.pendientes.length} por evaluar y ${dc.evaluadas.length} evaluadas; hay ${decisionesEnBase - evaluadasEnBase} y ${evaluadasEnBase}`);
      for (const [i, d] of dc.pendientes.entries()) {
        if (d.evaluadaEn !== null || d.valoracion !== null || d.aprendizaje !== null) falla(paso, 'una decisión por evaluar trae evaluación');
        if (d.momento !== (d.evaluarEl <= dc.hoy ? 'toca' : d.dias <= 7 ? 'pronto' : 'a_tiempo')) falla(paso, `la decisión ${d.numero} se evalúa el ${d.evaluarEl}, hoy es ${dc.hoy} y dice «${d.momento}»`);
        if (i > 0 && dc.pendientes[i - 1]!.evaluarEl > d.evaluarEl) falla(paso, 'las decisiones por evaluar no van de la que toca antes a la que toca después');
        if (d.recordatorio === null) falla(paso, `la decisión ${d.numero} no dice qué ficha la recuerda`);
      }
      if (dc.evaluadas.some((d) => d.momento !== 'evaluada' || d.valoracion === null || !d.aprendizaje)) falla(paso, 'una decisión evaluada no trae cómo salió y qué se aprendió');
      // Resumen semanal (H04.6): ninguna versión desaparece ni cambia; las versiones de cada semana van 1, 2, 3… sin huecos;
      // cada una dejó su renglón en el historial; y la pantalla de esta semana muestra la más nueva.
      const informesEnBase = db.prepare("SELECT id, tipo, periodo, version, corte || '#' || origen || '#' || contenido AS todo FROM informe ORDER BY rowid").all() as { id: string; tipo: string; periodo: string; version: number; todo: string }[];
      if (informesEnBase.length < informesVistos.size) falla(paso, 'desapareció una versión de un resumen');
      for (const x of informesEnBase) {
        const visto = informesVistos.get(x.id);
        if (visto !== undefined && visto !== x.todo) falla(paso, `la versión ${x.version} del resumen de ${x.periodo} cambió después de guardarse`);
        informesVistos.set(x.id, x.todo);
      }
      if (cuenta('SELECT COUNT(*) FROM (SELECT periodo FROM informe GROUP BY espacio_id, tipo, periodo HAVING COUNT(*) <> MAX(version) OR MIN(version) <> 1)') !== 0) falla(paso, 'las versiones de un resumen no van seguidas desde la 1');
      if (cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'informe'") !== informesEnBase.length) falla(paso, 'una versión de un resumen no dejó su renglón en el historial (o dejó dos)');
      // Informes mensuales y anuales (H06.3 y puerta de F06): cada versión emitida concilia con las mediciones que usó, que siguen en la base;
      // su crédito es la suma de sus renglones; y la pantalla enseña justo las versiones que hay.
      if (completo) {
        for (const x of informesEnBase.filter((i) => i.tipo !== 'semanal')) {
          const p = leerPantalla<InformeDePeriodo>('informe', () => datos.consultas.informe({ tipo: x.tipo as 'mensual', periodo: x.periodo, version: x.version }));
          const deQuien = `el informe ${x.tipo} de ${x.periodo} (versión ${x.version})`, c = p.informe?.contenido;
          if (!c || p.informe!.id !== x.id || p.versiones.length !== informesEnBase.filter((i) => i.tipo === x.tipo && i.periodo === x.periodo).length) falla(paso, `la pantalla no enseña ${deQuien}`);
          if (!p.conciliacion?.concilia) falla(paso, `${deQuien} no concilia con las mediciones originales`);
          let total = 0, credito = 0;
          for (const m of c!.credito.mediciones) {
            const o = db.prepare('SELECT total_centavos AS t, credito_centavos AS c FROM medicion_credito WHERE espacio_id = ? AND mes = ? AND version = ?').get(datos.espacioId, m.mes, m.version) as { t: number; c: number } | undefined;
            if (!o || o.t !== m.totalCentavos || o.c !== m.creditoCentavos) falla(paso, `${deQuien} trae en ${m.mes} algo que no es su medición`);
            if (m.mes.slice(0, 4) !== x.periodo.slice(0, 4) || (x.tipo === 'mensual' && m.mes > x.periodo)) falla(paso, `${deQuien} sumó ${m.mes}, que no le toca`);
            total += m.totalCentavos; credito += m.creditoCentavos;
          }
          const a = c!.credito.acumulado, pb = total > 0 ? Number((BigInt(credito) * 10_000n) / BigInt(total)) : null;
          if (a.totalCentavos !== total || a.creditoCentavos !== credito || a.pb !== pb) falla(paso, `${deQuien} dice ${a.creditoCentavos} de ${a.totalCentavos} (${String(a.pb)}) y la suma da ${credito} de ${total} (${String(pb)})`);
          if (c!.credito.mediciones.some((m) => c!.credito.mesesSinMedir.includes(m.mes))) falla(paso, `${deQuien} dice que falta medir un mes que sí trae`);
          informesConciliados += 1;
        }
        // Cada cierre de año sigue ahí, con su informe anual, y la pantalla lo enseña (H06.5). Ninguno se perdió, ni al reiniciar.
        const cierres = db.prepare('SELECT c.anio, c.cerrado_en, c.informe_id, i.tipo, i.periodo, i.version FROM cierre_anual c LEFT JOIN informe i ON i.id = c.informe_id WHERE c.espacio_id = ? ORDER BY c.anio')
          .all(datos.espacioId) as { anio: number; cerrado_en: string; informe_id: string; tipo: string | null; periodo: string | null; version: number | null }[];
        if (cierres.length !== aniosCerrados) falla(paso, `hay ${cierres.length} años cerrados y se cerraron ${aniosCerrados}`);
        for (const k of cierres) {
          if (k.tipo !== 'anual' || k.periodo !== String(k.anio)) falla(paso, `el cierre de ${k.anio} no apunta a su informe anual`);
          const pk = leerPantalla<InformeDePeriodo>('informe', () => datos.consultas.informe({ tipo: 'anual', periodo: String(k.anio) }));
          if (pk.cambioDeAnio?.cierre?.informeId !== k.informe_id || pk.cambioDeAnio.cierre.version !== k.version || pk.cambioDeAnio.cierre.cerradoEn !== k.cerrado_en) falla(paso, `«Informes» ya no enseña el cierre de ${k.anio}`);
          if (!pk.versiones.some((n) => n.version === k.version)) falla(paso, `la versión del cierre de ${k.anio} ya no está entre las del informe`);
          cierresDeAnioRevisados += 1;
        }
      }
      const rs = leerPantalla<ResumenSemanal>('resumenSemanal', () => datos.consultas.resumenSemanal({}));
      const semanales = informesEnBase.filter((x) => x.tipo === 'semanal'), deEstaSemana = semanales.filter((x) => x.periodo === rs.lunes);
      if (!rs.disponible || !rs.esActual || rs.lunes !== lunesDe(rs.hoy) || rs.versiones.length !== deEstaSemana.length || (rs.informe?.version ?? 0) !== deEstaSemana.length) {
        falla(paso, `«Resumen semanal» muestra la semana ${rs.lunes} con ${rs.versiones.length} versiones (la ${rs.informe?.version ?? 0}); hay ${deEstaSemana.length}`);
      }
      if (rs.semanas.length !== Math.min(26, new Set(semanales.map((x) => x.periodo)).size)) falla(paso, '«Resumen semanal» no enlista las semanas que tienen resumen');
      // «Pertenece a» de la última ficha vinculada dice exactamente sus vínculos vivos (sin los de hitos quitados) y no ofrece lo que ya tiene.
      const ultimaVinculada = db.prepare('SELECT ficha_id FROM vinculo_plan ORDER BY rowid DESC LIMIT 1').pluck().get() as string | undefined;
      if (ultimaVinculada) {
        const va = leerPantalla<VinculosDeFicha>('vinculosDeFicha', () => datos.consultas.vinculosDeFicha({ fichaId: ultimaVinculada }));
        const suyos = cuenta('SELECT COUNT(*) FROM vinculo_plan v WHERE v.ficha_id = ? AND v.quitado_en IS NULL AND (v.hito_id IS NULL OR v.hito_id IN (SELECT id FROM hito WHERE quitado_en IS NULL))', ultimaVinculada);
        if (va.vinculos.length !== suyos) falla(paso, `«Pertenece a» muestra ${va.vinculos.length} vínculos y la ficha tiene ${suyos}`);
        if (va.opciones.some((o) => va.vinculos.some((v) => v.tipo === o.tipo && v.id === o.id))) falla(paso, '«Pertenece a» ofrece algo a lo que la ficha ya pertenece');
      }
    }
    // Indicadores (H05.1): mirar no escribe; cada cifra es la suma de sus grupos; «sin datos» si y solo si no hay entre qué dividir;
    // lo que abre cada cifra son fichas que existen, sin repetir; y los totales coinciden con la base contada por otro camino.
    if (completo || paso % 4 === 0) {
      const antesDeMirar = completo ? huellaTotal() : null;
      const hoyI = hoyLocal(datos.ahora(), datos.zona);
      const pedidos: { tipo: 'semana' | 'mes'; periodo?: string }[] = [{ tipo: 'semana' }, { tipo: 'mes' }, { tipo: 'semana', periodo: sumarDias(lunesDe(hoyI), -7) }];
      for (const pedido of pedidos) {
        const ind = leerPantalla<DatosDeIndicadores>('indicadores', () => datos.consultas.indicadores(pedido));
        const dice = `indicadores de ${ind.tipo} ${ind.periodo}`;
        if (ind.indicadores.map((i) => i.clave).join() !== INDICADORES.join()) falla(paso, `${dice}: no vienen los seis indicadores en su orden`);
        if (ind.desde > ind.hasta || ind.desde > hoyI || ind.esActual !== (ind.desde <= hoyI && hoyI <= ind.hasta) || (ind.siguiente === null) !== ind.esActual) falla(paso, `${dice}: el periodo no cuadra con hoy (${hoyI})`);
        for (const i of ind.indicadores) {
          const de = (papel: string): number => i.grupos.filter((g) => g.papel === papel).reduce((n, g) => n + g.cuenta, 0);
          if (i.numerador !== de('arriba') || i.denominador !== de('arriba') + de('abajo')) falla(paso, `${dice}: ${i.clave} dice ${i.numerador} de ${i.denominador} y sus grupos suman otra cosa`);
          if ((i.pb === null) !== (i.denominador === 0)) falla(paso, `${dice}: ${i.clave} con denominador ${i.denominador} dice ${i.pb === null ? '«sin datos»' : i.pb}`);
          if (i.pb !== null && (i.pb !== Math.floor((i.numerador * 10000) / i.denominador) || i.pb < 0 || i.pb > 10000)) falla(paso, `${dice}: ${i.clave} ${i.numerador} de ${i.denominador} no da ${i.pb}`);
          const vistos = new Set<string>();
          for (const g of i.grupos) {
            if (g.renglones.length !== Math.min(g.cuenta, 500)) falla(paso, `${dice}: ${i.clave} · ${g.clave} dice ${g.cuenta} y abre ${g.renglones.length}`);
            for (const x of g.renglones) {
              if (vistos.has(x.id)) falla(paso, `${dice}: ${i.clave} cuenta dos veces el mismo renglón`);
              vistos.add(x.id);
              if (!lista.some((f) => f.id === x.fichaId)) falla(paso, `${dice}: ${i.clave} abre una ficha que no existe`);
            }
          }
          if (i.denominador > 0) indicadoresConDatos += 1; else indicadoresSinDatos += 1;
        }
        const grupo = (clave: string, g: string): number => ind.indicadores.find((i) => i.clave === clave)!.grupos.find((y) => y.clave === g)?.cuenta ?? 0;
        const todos = (clave: string): number => ind.indicadores.find((i) => i.clave === clave)!.grupos.reduce((n, g) => n + g.cuenta, 0);
        // Por otro camino: los instantes que limitan el periodo y conteos directos de la base.
        const desdeI = inicioDelDia(ind.desde, datos.zona), hastaI = inicioDelDia(sumarDias(ind.hasta, 1), datos.zona);
        const promesas = cuenta('SELECT COUNT(*) FROM promesa p JOIN solicitud s ON s.id = p.solicitud_id JOIN ficha f ON f.id = s.ficha_id WHERE f.espacio_id = ? AND p.version = 1 AND p.vence_en >= ? AND p.vence_en < ?', datos.espacioId, desdeI, hastaI);
        if (todos('promesas') !== promesas) falla(paso, `${dice}: se enseñan ${todos('promesas')} primeras promesas y en el periodo vencían ${promesas}`);
        const revisadas = cuenta("SELECT COUNT(*) FROM entrega e JOIN solicitud s ON s.id = e.solicitud_id JOIN ficha f ON f.id = s.ficha_id WHERE f.espacio_id = ? AND e.numero = 1 AND e.resultado <> 'por_revisar' AND e.revisada_en >= ? AND e.revisada_en < ?", datos.espacioId, desdeI, hastaI);
        if (grupo('aceptacion', 'aceptada') + grupo('aceptacion', 'devuelta') !== revisadas) falla(paso, `${dice}: aceptación cuenta ${grupo('aceptacion', 'aceptada') + grupo('aceptacion', 'devuelta')} primeras entregas revisadas y hay ${revisadas}`);
        const fijados = cuenta('SELECT COUNT(*) FROM prioridad_dia WHERE espacio_id = ? AND fecha >= ? AND fecha <= ?', datos.espacioId, ind.desde, ind.hasta < hoyI ? ind.hasta : hoyI);
        if (todos('arrastre') !== fijados) falla(paso, `${dice}: arrastre enseña ${todos('arrastre')} resultados y se fijaron ${fijados}`);
        if (grupo('arrastre', 'de_hoy') !== (ind.esActual ? cuenta('SELECT COUNT(*) FROM prioridad_dia WHERE espacio_id = ? AND fecha = ?', datos.espacioId, hoyI) : 0)) falla(paso, `${dice}: los resultados de hoy no van aparte`);
        const limitadas = cuenta("SELECT COUNT(*) FROM ficha WHERE espacio_id = ? AND limite_original IS NOT NULL AND substr(limite_original, 1, 10) BETWEEN ? AND ?", datos.espacioId, sumarDias(ind.desde, -1), sumarDias(ind.hasta, 1));
        if (todos('puntualidad') > limitadas) falla(paso, `${dice}: puntualidad enseña ${todos('puntualidad')} fichas y con límite original cerca del periodo solo hay ${limitadas}`);
        // «Sin control» es la foto de hoy: no depende del periodo.
        const abiertasI = lista.filter((f) => !['bandeja', 'completada', 'cancelada'].includes(f.estado)).length;
        if (grupo('sin_control', 'sin_control') + grupo('sin_control', 'con_control') !== abiertasI) falla(paso, `${dice}: «Sin control» reparte ${grupo('sin_control', 'sin_control') + grupo('sin_control', 'con_control')} fichas abiertas y hay ${abiertasI}`);
        const sueltas = cuenta(`SELECT COUNT(*) FROM ficha f WHERE f.espacio_id = ? AND f.estado NOT IN ('bandeja', 'completada', 'cancelada') AND trim(COALESCE(f.siguiente_accion, '')) = ''
          AND NOT EXISTS (SELECT 1 FROM revision r WHERE r.ficha_id = f.id AND r.estado = 'activa')
          AND NOT EXISTS (SELECT 1 FROM aviso a WHERE a.ficha_id = f.id AND a.estado IN ('pendiente', 'mostrado', 'pospuesto'))`, datos.espacioId);
        if (grupo('sin_control', 'sin_control') !== sueltas) falla(paso, `${dice}: «Sin control» dice ${grupo('sin_control', 'sin_control')} y por la base son ${sueltas}`);
        const enBandejaI = lista.filter((f) => f.estado === 'bandeja').length;
        if (todos('sin_control') - abiertasI !== enBandejaI) falla(paso, `${dice}: la Bandeja aparte suma ${todos('sin_control') - abiertasI} y hay ${enBandejaI}`);
      }
      // Un periodo que no ha empezado no se puede mirar, y el intento no cambia nada.
      try { datos.consultas.indicadores({ tipo: 'semana', periodo: sumarDias(lunesDe(hoyI), 7) }); falla(paso, 'se pudieron mirar los indicadores de una semana que no ha empezado'); }
      catch (e) { if (!(e instanceof ErrorOperacion) || e.codigo !== 'PERIODO_FUTURO') throw e; }
      // Avance de proveedores (H05.2): sale del historial y coincide con el expediente; los días de cada etapa suman los días de alta;
      // el resumen es la cuenta de la tabla de etapas hecha por otro camino; «sin datos» solo si a nadie le aplica.
      const av = leerPantalla<AvanceDeProveedores>('avanceDeProveedores', () => datos.consultas.avanceDeProveedores(undefined));
      if (av.proveedores.length !== cuenta('SELECT COUNT(*) FROM proveedor WHERE activo = 1') || av.inactivos !== cuenta('SELECT COUNT(*) FROM proveedor WHERE activo = 0')) falla(paso, `el avance enseña ${av.proveedores.length} proveedores y deja fuera ${av.inactivos}; la base dice otra cosa`);
      const situacionHoy = db.prepare('SELECT situacion FROM etapa WHERE proveedor_id = ? AND clave = ?').pluck();
      const cambiosDe = db.prepare("SELECT COUNT(*) FROM evento WHERE tipo = 'etapa' AND json_extract(despues, '$.proveedor_id') = ? AND json_extract(despues, '$.etapa') = ?").pluck();
      for (const pv of av.proveedores) {
        if (pv.etapas.map((e) => e.etapa).join() !== ETAPAS.join()) falla(paso, `el avance de ${pv.nombre} no trae las seis etapas en su orden`);
        if (pv.diasDeAlta < 0) falla(paso, `${pv.nombre} lleva ${pv.diasDeAlta} días de alta`);
        for (const e of pv.etapas) {
          const suma = Object.values(e.dias).reduce((a, b) => a + b, 0);
          if (suma !== pv.diasDeAlta || Object.values(e.dias).some((d) => d < 0)) falla(paso, `${pv.nombre} · ${e.etapa}: los días por situación suman ${suma} y lleva ${pv.diasDeAlta} de alta`);
          if (e.situacion !== situacionHoy.get(pv.proveedorId, e.etapa)) falla(paso, `${pv.nombre} · ${e.etapa}: el avance dice «${e.situacion}» y el expediente otra cosa`);
          if (e.cambios !== cambiosDe.get(pv.proveedorId, e.etapa)) falla(paso, `${pv.nombre} · ${e.etapa}: el avance cuenta ${e.cambios} cambios y el historial ${String(cambiosDe.get(pv.proveedorId, e.etapa))}`);
          if (e.diasEnLaActual < 0 || e.diasEnLaActual > e.dias[e.situacion] || (e.cambios === 0 && (e.situacion !== 'sin_iniciar' || e.diasEnLaActual !== pv.diasDeAlta))) falla(paso, `${pv.nombre} · ${e.etapa}: lleva ${e.diasEnLaActual} días en «${e.situacion}» y eso no cuadra con su historia`);
          if ((e.motivo !== null) !== (e.situacion === 'detenida' || e.situacion === 'no_aplica')) falla(paso, `${pv.nombre} · ${e.etapa}: «${e.situacion}» ${e.motivo === null ? 'sin' : 'con'} motivo`);
          if (e.cambios > 0) etapasConHistoria += 1;
        }
      }
      for (const [i, re] of av.resumen.entries()) {
        const enLaBase = db.prepare('SELECT e.situacion, COUNT(*) AS n FROM etapa e JOIN proveedor p ON p.id = e.proveedor_id WHERE p.activo = 1 AND e.clave = ? GROUP BY e.situacion').all(re.etapa) as { situacion: string; n: number }[];
        for (const s of Object.keys(re.cuentas) as (keyof typeof re.cuentas)[]) {
          if (re.cuentas[s] !== (enLaBase.find((y) => y.situacion === s)?.n ?? 0)) falla(paso, `resumen de ${re.etapa}: ${re.cuentas[s]} en «${s}» y la base dice ${enLaBase.find((y) => y.situacion === s)?.n ?? 0}`);
        }
        const aplican = av.proveedores.length - re.cuentas.no_aplica;
        if (re.etapa !== ETAPAS[i] || re.logradas !== re.cuentas.lograda || re.aplican !== aplican || (re.pb === null) !== (aplican === 0) || (re.pb !== null && re.pb !== Math.floor((re.logradas * 10000) / aplican))) falla(paso, `resumen de ${re.etapa}: ${re.logradas} de ${re.aplican} no da ${String(re.pb)}`);
        const masVieja = av.proveedores.map((pv) => pv.etapas[i]!).filter((e) => e.situacion === 'detenida').reduce<number | null>((m, e) => (m === null || e.diasEnLaActual > m ? e.diasEnLaActual : m), null);
        if (re.detenidaMasVieja !== masVieja) falla(paso, `resumen de ${re.etapa}: la detenida más vieja dice ${String(re.detenidaMasVieja)} y es ${String(masVieja)}`);
      }
      if (antesDeMirar !== null && huellaTotal() !== antesDeMirar) falla(paso, 'mirar los indicadores o el avance de proveedores cambió algo en la base');
    }
    // Puntaje ponderado (H05.4). En cada paso: ninguna valoración desaparece ni retrocede; sus valores van de 0 a 5 o vacíos;
    // cada cambio dejó su renglón en el historial (tantos renglones como versiones).
    const valoraciones = db.prepare('SELECT * FROM valoracion').all() as FilaValoracion[];
    {
      const vivas = new Set(valoraciones.map((x) => x.ficha_id));
      for (const id of valoracionesVistas.keys()) if (!vivas.has(id)) falla(paso, 'desapareció la valoración de una ficha');
      const renglones = new Map((db.prepare("SELECT ficha_id, COUNT(*) AS n FROM evento WHERE tipo = 'valoracion' GROUP BY ficha_id").all() as { ficha_id: string; n: number }[]).map((x) => [x.ficha_id, x.n]));
      for (const x of valoraciones) {
        const previa = valoracionesVistas.get(x.ficha_id);
        if (previa !== undefined && x.version < previa) falla(paso, 'la versión de una valoración retrocedió');
        valoracionesVistas.set(x.ficha_id, x.version);
        for (const k of SEIS) { const n = x[k]; if (n !== null && (!Number.isInteger(n) || n < 0 || n > 5)) falla(paso, `una valoración guardó ${k} = ${n}`); }
        if ((renglones.get(x.ficha_id) ?? 0) !== x.version) falla(paso, `una valoración va en la versión ${x.version} y tiene ${renglones.get(x.ficha_id) ?? 0} renglones de historial`);
      }
      for (const id of renglones.keys()) if (!vivas.has(id)) falla(paso, 'hay historial de puntaje de una ficha sin valoración');
    }
    // Al mirar: apagado no se ve nada; encendido, cada pendiente dice los puntos de la cuenta hecha aquí y el orden por puntaje es
    // «primero lo calificado, de más a menos; los empates y lo sin calificar, en su orden por fecha» (15.4).
    if (completo || paso % 4 === 0) {
      const antesP = completo ? huellaTotal() : null;
      const activo = leerConfiguracion(db, datos.espacioId).puntaje.activo;
      const mios = new Map(valoraciones.map((x) => [x.ficha_id, { puntos: puntosAMano(x), puestos: SEIS.filter((k) => x[k] !== null).length }]));
      const lp = leerPantalla<ListaDeFichas>('pendientes con puntaje', () => datos.consultas.fichas({ grupo: 'abiertas' }));
      const la = leerPantalla<ListaDeFichas>('archivo', () => datos.consultas.fichas({ grupo: 'cerradas' }));
      if (la.puntaje !== null) falla(paso, 'el Archivo trae puntaje');
      if (!activo && lp.puntaje !== null) falla(paso, 'con el puntaje apagado, Pendientes trae puntos');
      if (activo && lp.puntaje === null) falla(paso, 'con el puntaje encendido, Pendientes no trae puntos');
      if (activo && lp.puntaje !== null) {
        const con = lp.fichas.map((f, i) => ({ id: f.id, i, p: mios.get(f.id)?.puntos ?? null }));
        const calificadas = con.filter((x): x is { id: string; i: number; p: number } => x.p !== null).sort((a, b) => b.p - a.p || a.i - b.i);
        const esperado = [...calificadas, ...con.filter((x) => x.p === null)].map((x) => x.id);
        if (JSON.stringify(lp.puntaje.orden) !== JSON.stringify(esperado)) falla(paso, 'el orden por puntaje de Pendientes no es el de la cuenta hecha a mano');
        if (Object.keys(lp.puntaje.deFicha).length !== lp.fichas.length) falla(paso, 'Pendientes trae puntos de fichas que no están en la lista (o le faltan)');
        for (const f of lp.fichas) {
          const suyo = lp.puntaje.deFicha[f.id], mio = mios.get(f.id) ?? { puntos: null, puestos: 0 };
          if (!suyo || suyo.puntos !== mio.puntos || suyo.puestos !== mio.puestos) falla(paso, `P-${f.numero} dice ${String(suyo?.puntos)} puntos y la cuenta a mano da ${String(mio.puntos)}`);
          if (suyo && suyo.puntos !== null && (suyo.puntos < 0 || suyo.puntos > 100 || !Number.isInteger(suyo.puntos))) falla(paso, `P-${f.numero} tiene ${suyo.puntos} puntos`);
        }
        if (calificadas.length > 0) listasPorPuntaje += 1;
      }
      // Las candidatas a resultado del día: llevan puntos solo con el puntaje encendido; dentro de cada grupo, de más a menos.
      const rp = leerPantalla<ResultadosDelDia>('resultados con puntaje', () => datos.consultas.resultados(undefined));
      for (const c of rp.candidatas) {
        if (('puntos' in c) !== activo) falla(paso, activo ? 'una candidata no trae sus puntos' : 'con el puntaje apagado, una candidata trae puntos');
        if (activo && (c.puntos ?? null) !== (mios.get(c.fichaId)?.puntos ?? null)) falla(paso, `la candidata P-${c.numero} dice ${String(c.puntos)} puntos`);
      }
      if (activo) for (const g of ['del_dia', 'atrasada', 'otra'] as const) {
        const ps = rp.candidatas.filter((c) => c.grupo === g).map((c) => c.puntos ?? null);
        for (let i = 1; i < ps.length; i += 1) { const a = ps[i - 1] ?? null, b = ps[i] ?? null; if (b !== null && (a === null || a < b)) falla(paso, `las candidatas «${g}» no van de más a menos puntos`); }
      }
      // La tarjeta de una ficha cualquiera: sus puntos, su cuenta renglón por renglón y si se puede calificar.
      if (lista.length > 0) {
        const fP = rP.uno(lista), vP = leerPantalla<ValoracionDeFicha>('valoracion', () => datos.consultas.valoracion({ fichaId: fP.id }));
        const mio = mios.get(fP.id) ?? { puntos: null, puestos: 0 };
        if (vP.activo !== activo || vP.abierta !== !CERRADOS.includes(fP.estado)) falla(paso, `la tarjeta de puntaje de P-${fP.numero} dice activo ${String(vP.activo)} y abierta ${String(vP.abierta)}`);
        if (!activo && (vP.puntos !== null || vP.version !== 0 || vP.puestos !== 0)) falla(paso, 'con el puntaje apagado, la tarjeta de una ficha trae valores');
        if (activo) {
          if (vP.puntos !== mio.puntos || vP.puestos !== mio.puestos) falla(paso, `la tarjeta de P-${fP.numero} dice ${String(vP.puntos)} puntos y la cuenta a mano da ${String(mio.puntos)}`);
          const suma = vP.desglose.reduce((s, d) => s + (d.puntos ?? 0), 0);
          if (vP.puntos !== null && suma !== vP.puntos) falla(paso, `los renglones del puntaje de P-${fP.numero} suman ${suma} y el total dice ${vP.puntos}`);
          if (vP.desglose.reduce((s, d) => s + d.peso, 0) !== 100) falla(paso, 'los pesos del puntaje no suman 100');
          if (vP.version !== (valoracionesVistas.get(fP.id) ?? 0)) falla(paso, 'la tarjeta de puntaje trae otra versión que la base');
        }
      }
      if (antesP !== null && huellaTotal() !== antesP) falla(paso, 'mirar el puntaje cambió algo en la base');
    }
    // Registro de tiempo (H05.3). En cada paso: corre un solo reloj; ningún tramo desaparece; lo anulado ya no cambia; las horas van al
    // minuto y en su día; cada tramo tiene su renglón en el historial.
    {
      const regs = db.prepare('SELECT * FROM registro_tiempo ORDER BY rowid').all() as FilaTiempo[];
      if (regs.filter((x) => x.fin === null).length > 1) falla(paso, 'hay dos relojes corriendo a la vez');
      // Al completar o cancelar una ficha su reloj se detiene; solo el olvidado (más de 16 horas) se queda, avisando.
      const corriendo = regs.find((x) => x.fin === null);
      if (corriendo?.ficha_id && CERRADOS.includes((db.prepare('SELECT estado FROM ficha WHERE id = ?').pluck().get(corriendo.ficha_id)) as never)) {
        if (minutosEntre(corriendo.inicio, alMinuto(datos.ahora())) <= TOPE_DE_UN_TRAMO_MIN) falla(paso, 'sigue corriendo el reloj de una ficha que ya está cerrada');
        else relojesOlvidadosEnCerradas += 1;
      }
      const vivosAhora = new Set(regs.map((x) => x.id));
      for (const id of tiemposVistos.keys()) if (!vivosAhora.has(id)) falla(paso, 'desapareció un tramo del registro de tiempo');
      for (const x of regs) {
        const previo = tiemposVistos.get(x.id), foto = JSON.stringify(x);
        if (previo && previo.origen !== x.origen) falla(paso, 'cambió el origen de un tramo (reloj o a mano)');
        if (previo?.anulado && previo.foto !== foto) falla(paso, 'cambió un tramo que ya estaba anulado');
        if (previo && x.version < previo.version) falla(paso, 'la versión de un tramo retrocedió');
        tiemposVistos.set(x.id, { origen: x.origen, anulado: x.anulado_en !== null, foto, version: x.version });
        if (!x.inicio.endsWith(':00Z') || (x.fin !== null && !x.fin.endsWith(':00Z'))) falla(paso, `un tramo guardó segundos: ${x.inicio} – ${String(x.fin)}`);
        if (x.fin !== null && (x.fin <= x.inicio || minutosEntre(x.inicio, x.fin) > TOPE_DE_UN_TRAMO_MIN)) falla(paso, `un tramo va de ${x.inicio} a ${x.fin}`);
        if (x.fecha !== hoyLocal(x.inicio, datos.zona)) falla(paso, `un tramo que empezó ${x.inicio} quedó en el día ${x.fecha}`);
        if (x.anulado_en !== null && (x.fin === null || (x.motivo_anulado ?? '').trim() === '')) falla(paso, 'un tramo anulado quedó sin fin o sin motivo');
      }
      const nacidos = cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'tiempo' AND json_extract(despues, '$.accion') IN ('iniciado', 'anotado')");
      if (nacidos !== regs.length) falla(paso, `hay ${regs.length} tramos y ${nacidos} renglones de historial que los crean`);
    }
    // Al mirar un día: el tiempo real es la unión de sus tramos contada minuto por minuto (otro camino que el del programa);
    // lo encimado es la suma simple menos el real; «sin registro» si y solo si no hay tramos; lo planeado sale de la Agenda.
    if (completo || paso % 4 === 0) {
      const antesT = completo ? huellaTotal() : null;
      const ahoraT = datos.ahora(), hoyT = hoyLocal(ahoraT, datos.zona);
      const minuto = (utc: string): number => Math.floor(Date.parse(utc) / 60_000);
      const union = (tramos: { de: number; a: number }[]): number => { const s = new Set<number>(); for (const x of tramos) for (let m = x.de; m < x.a; m += 1) s.add(m); return s.size; };
      for (const diaT of [hoyT, sumarDias(hoyT, -r.entero(1, 3))]) {
        const d = leerPantalla<DatosDeTiempo>('tiempo', () => datos.consultas.tiempo({ dia: diaT }));
        const enBase = db.prepare('SELECT * FROM registro_tiempo WHERE fecha = ? ORDER BY inicio').all(diaT) as FilaTiempo[];
        const vivos = enBase.filter((x) => x.anulado_en === null), ahoraMin = Math.floor(Date.parse(ahoraT) / 60_000);
        const rango = (x: FilaTiempo): { de: number; a: number } => ({ de: minuto(x.inicio), a: x.fin === null ? Math.min(ahoraMin, minuto(x.inicio) + TOPE_DE_UN_TRAMO_MIN) : minuto(x.fin) });
        // Los tramos vivos de los días de junto: lo que ya cubre uno de ayer no se vuelve a contar hoy (auditoría de F05).
        const vivosDel = (otro: string): { de: number; a: number }[] => (db.prepare('SELECT * FROM registro_tiempo WHERE fecha = ? AND anulado_en IS NULL').all(otro) as FilaTiempo[]).map(rango).filter((y) => y.a > y.de);
        const deAyer = vivosDel(sumarDias(diaT, -1)), deManana = vivosDel(sumarDias(diaT, 1));
        if (d.tramos.length !== vivos.length || d.anulados.length !== enBase.length - vivos.length) falla(paso, `Tiempo del ${diaT}: ${d.tramos.length} tramos y ${d.anulados.length} anulados; la base tiene ${vivos.length} y ${enBase.length - vivos.length}`);
        const real = union([...vivos.map(rango), ...deAyer]) - union(deAyer), bruto = vivos.reduce((n, x) => n + Math.max(0, rango(x).a - rango(x).de), 0);
        if ((d.realMin === null) !== (vivos.length === 0)) falla(paso, `Tiempo del ${diaT}: real ${String(d.realMin)} con ${vivos.length} tramos`);
        if (d.realMin !== null && d.realMin !== real) falla(paso, `Tiempo del ${diaT}: el programa dice ${d.realMin} min reales y contando minuto por minuto son ${real}`);
        if (d.brutoMin !== bruto || d.traslapeMin !== bruto - real || d.traslapeMin < 0) falla(paso, `Tiempo del ${diaT}: suma simple ${d.brutoMin} (es ${bruto}), encimado ${d.traslapeMin} (es ${bruto - real})`);
        if (d.tramos.reduce((n, x) => n + x.minutos, 0) !== d.brutoMin) falla(paso, `Tiempo del ${diaT}: los tramos no suman la suma simple`);
        for (const x of d.tramos) {
          const mio = vivos.find((y) => y.id === x.id);
          if (!mio) { falla(paso, `Tiempo del ${diaT}: enseña un tramo que no es de ese día`); continue; }
          const toca = (y: { de: number; a: number }): boolean => y.de < yo.a && yo.de < y.a && y.a > y.de && yo.a > yo.de;
          const yo = rango(mio), encima = vivos.some((y) => y.id !== mio.id && toca(rango(y))) || deAyer.some(toca) || deManana.some(toca);
          if (x.seEncima !== encima) falla(paso, `Tiempo del ${diaT}: el tramo de las ${x.desde} ${x.seEncima ? 'se marca' : 'no se marca'} encimado y ${encima ? 'sí' : 'no'} lo está`);
          if (x.minutos !== Math.max(0, yo.a - yo.de) || x.hastaMin - x.desdeMin !== x.minutos) falla(paso, `Tiempo del ${diaT}: el tramo de las ${x.desde} dice ${x.minutos} min`);
        }
        // Lo que se enciman los tramos del día entre sí o con uno de ayer se descuenta aquí; lo que se encima con uno de mañana se descuenta allá.
        const conAyer = vivos.some((y) => deAyer.some((v) => v.de < rango(y).a && rango(y).de < v.a && rango(y).a > rango(y).de));
        const conManana = vivos.some((y) => deManana.some((v) => v.de < rango(y).a && rango(y).de < v.a && rango(y).a > rango(y).de));
        if (d.encimaConElAnterior !== conAyer || d.encimaConElSiguiente !== conManana) falla(paso, `Tiempo del ${diaT}: dice encimarse con el día anterior ${String(d.encimaConElAnterior)} (es ${String(conAyer)}) y con el siguiente ${String(d.encimaConElSiguiente)} (es ${String(conManana)})`);
        if (d.traslapeMin > 0 && !d.tramos.some((x) => x.seEncima)) falla(paso, `Tiempo del ${diaT}: ${d.traslapeMin} min encimados y ningún tramo marcado`);
        if (d.traslapeMin === 0 && d.tramos.some((x) => x.seEncima) && !conManana) falla(paso, `Tiempo del ${diaT}: hay tramos marcados como encimados y no se descontó nada`);
        if (conAyer || conManana) diasEncimadosConOtro += 1;
        if (d.traslapeMin > 0) diasConTraslape += 1;
        for (const c of ['trabajo', 'reunion', 'imprevisto', 'otro'] as const) {
          if (d.porCategoria[c] !== union(vivos.filter((x) => x.categoria === c).map(rango))) falla(paso, `Tiempo del ${diaT}: «${c}» dice ${d.porCategoria[c]} min`);
        }
        const bloques = db.prepare("SELECT inicio_min AS de, fin_min AS a, ficha_id FROM bloque WHERE fecha = ? AND tipo IN ('trabajo', 'reunion')").all(diaT) as { de: number; a: number; ficha_id: string | null }[];
        const planeado = bloques.length === 0 ? null : union(bloques);
        if (d.planeadoMin !== planeado) falla(paso, `Tiempo del ${diaT}: planeado ${String(d.planeadoMin)} y la Agenda da ${String(planeado)}`);
        if (d.diferenciaMin !== (planeado === null || d.realMin === null ? null : d.realMin - planeado)) falla(paso, `Tiempo del ${diaT}: diferencia ${String(d.diferenciaMin)}`);
        for (const rg of d.comparacion) {
          if (rg.ficha) {
            const suyo = vivos.filter((x) => x.ficha_id === rg.ficha!.id), plan = bloques.filter((x) => x.ficha_id === rg.ficha!.id);
            if (rg.realMin !== (suyo.length === 0 ? null : union(suyo.map(rango))) || rg.planeadoMin !== (plan.length === 0 ? null : union(plan))) falla(paso, `Tiempo del ${diaT}: el renglón de P-${rg.ficha.numero} no coincide con sus tramos y bloques`);
          }
          if (rg.diferenciaMin !== (rg.planeadoMin === null || rg.realMin === null ? null : rg.realMin - rg.planeadoMin)) falla(paso, `Tiempo del ${diaT}: un renglón de planeado contra real resta mal`);
          if (rg.planeadoMin === null && rg.realMin === null) falla(paso, `Tiempo del ${diaT}: hay un renglón sin plan y sin registro`);
        }
        const deSemana = d.semana.find((x) => x.dia === diaT);
        if (d.semana.length !== 7 || !deSemana || deSemana.realMin !== d.realMin || deSemana.planeadoMin !== d.planeadoMin) falla(paso, `Tiempo del ${diaT}: la semana no coincide con el día`);
        if (d.semana.some((x) => x.dia > hoyT && x.realMin !== null)) falla(paso, 'la semana enseña tiempo real de un día que no ha llegado');
        const corre = db.prepare('SELECT id FROM registro_tiempo WHERE fin IS NULL').pluck().get() as string | undefined;
        if ((d.enCurso?.id ?? null) !== (corre ?? null)) falla(paso, 'el reloj que enseña «Tiempo» no es el que corre en la base');
      }
      // El tiempo de una ficha: todos sus tramos vivos, del día que sean.
      if (lista.length > 0) {
        const fT = r.uno(lista), dT = leerPantalla<TiempoDeFicha>('tiempoDeFicha', () => datos.consultas.tiempoDeFicha({ fichaId: fT.id }));
        const ahoraMin = Math.floor(Date.parse(ahoraT) / 60_000);
        const suyos = (db.prepare('SELECT * FROM registro_tiempo WHERE ficha_id = ? AND anulado_en IS NULL').all(fT.id) as FilaTiempo[]).map((x) => ({ de: minuto(x.inicio), a: x.fin === null ? Math.min(ahoraMin, minuto(x.inicio) + TOPE_DE_UN_TRAMO_MIN) : minuto(x.fin) }));
        const realT = suyos.length === 0 ? null : union(suyos);
        if (dT.realMin !== realT || dT.tramos !== suyos.length || dT.estimadoMin !== ((db.prepare('SELECT duracion_min FROM ficha WHERE id = ?').pluck().get(fT.id) as number | null) ?? null)) falla(paso, `el tiempo de P-${fT.numero} dice ${String(dT.realMin)} min en ${dT.tramos} tramos y son ${String(realT)} en ${suyos.length}`);
        if (dT.diferenciaMin !== (dT.estimadoMin === null || realT === null ? null : realT - dT.estimadoMin)) falla(paso, `el tiempo de P-${fT.numero} resta mal lo estimado`);
      }
      try { datos.consultas.tiempo({ dia: sumarDias(hoyT, 1) }); falla(paso, 'se pudo mirar el tiempo de un día que no ha llegado'); }
      catch (e) { if (!(e instanceof ErrorOperacion) || e.codigo !== 'FECHA_FUTURA') throw e; }
      if (antesT !== null && huellaTotal() !== antesT) falla(paso, 'mirar el registro de tiempo cambió algo en la base');
    }
    const bandeja = leerPantalla<{ fichas: unknown[] }>('bandeja', () => datos.consultas.bandeja(undefined));
    const enBandeja = lista.filter((f) => f.estado === 'bandeja').length;
    if (bandeja.fichas.length !== enBandeja) falla(paso, `la Bandeja muestra ${bandeja.fichas.length} y hay ${enBandeja}`);
    const hoy = leerPantalla<Hoy>('hoy', () => datos.consultas.hoy(undefined));
    // Seguimiento (H02.8): Hoy y Seguimiento cuentan lo mismo; cada persona a la que se espera y cada ficha bloqueada
    // ocupa exactamente una fila; lo vencido de Seguimiento está en «Intervén ahora» con esos mismos motivos.
    const seg = leerPantalla<Seguimiento>('seguimiento', () => datos.consultas.seguimiento(undefined));
    if (JSON.stringify(hoy.seguimiento) !== JSON.stringify(seg.cuentas)) falla(paso, `Hoy cuenta ${JSON.stringify(hoy.seguimiento)} y Seguimiento ${JSON.stringify(seg.cuentas)}`);
    for (const p of ['vencido', 'hoy', 'proximo', 'por_validar'] as const) {
      const n = seg.filas.filter((x) => x.pestana === p).length;
      if (n !== seg.cuentas[p]) falla(paso, `la pestaña ${p} de Seguimiento dice ${seg.cuentas[p]} y abre ${n} filas`);
    }
    if (new Set(seg.filas.map((x) => x.clave)).size !== seg.filas.length) falla(paso, 'Seguimiento repite una fila');
    const esperadas = [
      ...(db.prepare(`SELECT s.id FROM solicitud s JOIN ficha f ON f.id = s.ficha_id
        WHERE s.estado IN ('abierta', 'recibida') AND f.estado NOT IN ('completada', 'cancelada')`).pluck().all() as string[]),
      ...lista.filter((f) => f.estado === 'bloqueada').map((f) => `bloqueo:${f.id}`),
    ].sort();
    if (JSON.stringify(seg.filas.map((x) => x.clave).sort()) !== JSON.stringify(esperadas)) falla(paso, `Seguimiento muestra ${seg.filas.length} filas y se espera algo de ${esperadas.length}`);
    for (const fila of seg.filas) {
      const urgente = hoy.intervenir.find((x) => x.ficha.id === fila.ficha.id);
      if (fila.pestana === 'vencido' && !urgente) falla(paso, `P-${fila.ficha.numero} está vencida en Seguimiento y no en «Intervén ahora»`);
      if (fila.pestana !== 'por_validar' && (fila.pestana === 'vencido') !== fila.motivos.length > 0) falla(paso, `P-${fila.ficha.numero}: la pestaña ${fila.pestana} no cuadra con sus motivos`);
      for (const m of fila.motivos) if (!urgente?.motivos.some((x) => x.motivo === m.motivo && x.desde === m.desde)) falla(paso, `P-${fila.ficha.numero}: Seguimiento dice «${m.motivo}» y Hoy no`);
      if (fila.pestana === 'por_validar' && fila.motivos.some((m) => m.motivo !== 'limite_vencido')) falla(paso, `P-${fila.ficha.numero}: una entrega por revisar no debe promesa ni seguimiento`);
    }
    const centro = leerPantalla<CentroDeAvisos>('avisos', () => datos.consultas.avisos(undefined));
    for (const a of centro.avisos) {
      const f = lista.find((x) => x.id === a.fichaId);
      if (!f || CERRADOS.includes(f.estado)) falla(paso, `el centro de avisos muestra un aviso de una ficha cerrada o que no existe (${a.id})`);
    }
    if (completo) {
      const abiertas = leerPantalla<ListaDeFichas>('pendientes', () => datos.consultas.fichas({ grupo: 'abiertas' }));
      const cerradas = leerPantalla<ListaDeFichas>('archivo', () => datos.consultas.fichas({ grupo: 'cerradas' }));
      const vistas = new Set([...abiertas.fichas, ...cerradas.fichas].map((f) => f.id));
      if (vistas.size !== abiertas.fichas.length + cerradas.fichas.length) falla(paso, 'una ficha aparece a la vez en Pendientes y en Archivo');
      for (const f of lista) if (f.estado !== 'bandeja' && !vistas.has(f.id)) falla(paso, `P-${f.numero} (${f.estado}) no aparece en Pendientes ni en Archivo`);
      // Filtros y vistas guardadas (H03.9): lo que la lista entrega para filtrar coincide con sus fichas; sin filtro pasan todas; cada
      // criterio reparte la lista sin perder ni repetir; por proveedor, persona, atraso y «sin folio» se cuenta lo mismo que en la base;
      // las vistas son de su lista, válidas, sin nombres repetidos, a lo más doce, y cada alta, cambio o baja dejó su renglón.
      for (const [grupo, l] of [['abiertas', abiertas], ['cerradas', cerradas]] as const) {
        const donde = grupo === 'abiertas' ? "estado NOT IN ('bandeja', 'completada', 'cancelada')" : "estado IN ('completada', 'cancelada')";
        if (JSON.stringify(Object.keys(l.filtros.porFicha).sort()) !== JSON.stringify(l.fichas.map((f) => f.id).sort())) falla(paso, `lo que ${grupo} entrega para filtrar no coincide con sus fichas`);
        const pasan = (x: FiltroDeFichas): number => l.fichas.filter((f) => cumpleFiltro(l.filtros.porFicha[f.id]!, x, l.hoy)).length;
        if (pasan({}) !== l.fichas.length) falla(paso, `sin filtro, ${grupo} no muestra todas sus fichas`);
        const porEstado = ESTADOS_DE_FILTRO[grupo].reduce((n, e) => n + pasan({ estado: e }), 0);
        if (porEstado !== l.fichas.length) falla(paso, `filtrar ${grupo} por estado suma ${porEstado} y hay ${l.fichas.length}`);
        const porTarea = pasan({ tarea360: 'sin_tarea' }) + TAREAS_360.reduce((n, x) => n + pasan({ tarea360: x }), 0);
        if (porTarea !== l.fichas.length) falla(paso, `filtrar ${grupo} por tarea del 360 suma ${porTarea} y hay ${l.fichas.length}`);
        if (l.fichas.length < 500) {                                   // el Archivo muestra a lo más 500
          for (const pv of l.filtros.proveedores) {
            const n = cuenta(`SELECT COUNT(*) FROM ficha WHERE proveedor_id = ? AND ${donde}`, pv.id);
            if (n === 0 || pasan({ proveedorId: pv.id }) !== n) falla(paso, `filtrar ${grupo} por «${pv.nombre}» da ${pasan({ proveedorId: pv.id })} y la base tiene ${n}`);
          }
          if (l.filtros.proveedores.length !== cuenta(`SELECT COUNT(DISTINCT proveedor_id) FROM ficha WHERE proveedor_id IS NOT NULL AND ${donde}`)) falla(paso, `${grupo} no ofrece todos sus proveedores para filtrar`);
          for (const pe of l.filtros.personas) {
            const n = cuenta(`SELECT COUNT(DISTINCT s.ficha_id) FROM solicitud s JOIN ficha f ON f.id = s.ficha_id WHERE s.contacto_id = ? AND s.estado <> 'descartada' AND f.${donde}`, pe.id);
            if (n === 0 || pasan({ personaId: pe.id }) !== n) falla(paso, `filtrar ${grupo} por «${pe.nombre}» da ${pasan({ personaId: pe.id })} y la base tiene ${n}`);
          }
          if (grupo === 'abiertas') {
            const atrasadas = cuenta(`SELECT COUNT(*) FROM ficha WHERE plan_fecha < ? AND ${donde}`, l.hoy), sinFecha = cuenta(`SELECT COUNT(*) FROM ficha WHERE plan_fecha IS NULL AND ${donde}`);
            if (pasan({ fecha: 'atrasadas' }) !== atrasadas || pasan({ fecha: 'sin_fecha' }) !== sinFecha) falla(paso, 'el filtro por fecha de Pendientes no cuenta lo mismo que la base');
            const sinFolio = cuenta(`SELECT COUNT(*) FROM ficha WHERE tarea360_tipo IS NOT NULL AND coalesce(tarea360_folio, '') = '' AND ${donde}`);
            if (pasan({ tarea360: 'sin_folio' }) !== sinFolio) falla(paso, `«360 sin folio» muestra ${pasan({ tarea360: 'sin_folio' })} y la base tiene ${sinFolio}`);
          }
        }
        const nombres = l.filtros.vistas.map((w) => w.nombre.trim().toLocaleLowerCase('es'));
        if (new Set(nombres).size !== nombres.length) falla(paso, `hay dos vistas de ${grupo} con el mismo nombre`);
        for (const w of l.filtros.vistas) {
          if (w.grupo !== grupo || w.nombre.trim() === '' || cuantosFiltros(w.filtro) === 0 || faltaEnFiltro(w.filtro, grupo, TIPOS_DE_PROVEEDOR) !== null) falla(paso, `la vista «${w.nombre}» de ${grupo} no es válida`);
        }
      }
      const guardadasV = JSON.parse((db.prepare("SELECT valor FROM configuracion WHERE clave = 'vistas'").pluck().get() as string | undefined) ?? '[]') as unknown[];
      if (guardadasV.length > 12 || guardadasV.length !== abiertas.filtros.vistas.length + cerradas.filtros.vistas.length) falla(paso, `hay ${guardadasV.length} vistas guardadas y las listas muestran ${abiertas.filtros.vistas.length + cerradas.filtros.vistas.length}`);
      if (cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'vista'") !== vistasGuardadas + vistasQuitadas) falla(paso, 'un cambio en las vistas guardadas no dejó su renglón en la bitácora');
      // Piloto (H03.10): cada medida se comprueba con una cuenta independiente; el programa nunca pierde una ficha ni repite un aviso.
      const pl = leerPantalla<EstadoDelPiloto>('piloto', () => datos.consultas.piloto(undefined));
      const guardadoP = JSON.parse((db.prepare("SELECT valor FROM configuracion WHERE clave = 'piloto'").pluck().get() as string | undefined) ?? '{}') as { inicio?: string | null; requisitos?: Record<string, string> };
      if (pl.requisitos.length !== REQUISITOS.length || pl.faltan !== REQUISITOS.length - Object.keys(guardadoP.requisitos ?? {}).length) falla(paso, `la lista del piloto dice que faltan ${pl.faltan} y hay ${Object.keys(guardadoP.requisitos ?? {}).length} marcados`);
      if (pl.inicio !== (guardadoP.inicio ?? null) || pl.jornadas.length > 10 || (pl.inicio === null && pl.jornadas.length > 0)) falla(paso, 'las jornadas del piloto no corresponden a su inicio');
      if (pl.jornadas.some((j, i) => (i > 0 && j.fecha <= pl.jornadas[i - 1]!.fecha) || (pl.inicio !== null && j.fecha < pl.inicio))) falla(paso, 'las jornadas del piloto no van en orden a partir del inicio');
      const instante = (d: DateTime): string => d.toUTC().toFormat("yyyy-MM-dd'T'HH:mm:ss'Z'");
      const todosLosSegundos: number[] = [];
      let usadasP = 0, omitidosP = 0;
      const avisosDeSeguimiento = db.prepare("SELECT ficha_id, primera_vez_en, resuelto_en FROM aviso WHERE motivo IN ('revision_exigible', 'promesa_incumplida') AND primera_vez_en IS NOT NULL")
        .all() as { ficha_id: string; primera_vez_en: string; resuelto_en: string | null }[];
      for (const j of pl.jornadas) {
        const d0 = DateTime.fromISO(j.fecha, { zone: datos.zona }).startOf('day'), desde = instante(d0), hasta = instante(d0.plus({ days: 1 }));
        // Seguimiento omitido, contado aparte: salió por primera vez en una jornada ya terminada y hasta acabar ese día nadie lo resolvió ni tocó su ficha.
        if (j.fecha < pl.hoy) {
          for (const a of avisosDeSeguimiento) {
            if (a.primera_vez_en < desde || a.primera_vez_en >= hasta || (a.resuelto_en !== null && a.resuelto_en < hasta)) continue;
            if (cuenta("SELECT COUNT(*) FROM evento WHERE ficha_id = ? AND actor = 'francisco' AND ocurrido_en >= ? AND ocurrido_en < ?", a.ficha_id, a.primera_vez_en, hasta) === 0) omitidosP += 1;
          }
        }
        if (j.llego !== (j.fecha <= pl.hoy)) falla(paso, `la jornada ${j.fecha} del piloto dice mal si ya llegó`);
        if (!j.llego) { if (j.usada || j.capturas !== 0) falla(paso, `una jornada que no ha llegado (${j.fecha}) aparece con uso`); continue; }
        const uso = cuenta("SELECT COUNT(*) FROM evento WHERE actor = 'francisco' AND tipo <> 'piloto' AND ocurrido_en >= ? AND ocurrido_en < ?", desde, hasta);
        if ((uso > 0) !== j.usada) falla(paso, `la jornada ${j.fecha} del piloto dice ${j.usada ? 'usada' : 'sin uso'} y hubo ${uso} movimientos de Francisco`);
        const segundosDelDia = db.prepare("SELECT json_extract(despues, '$.captura_s') FROM evento WHERE tipo = 'capturada' AND json_extract(despues, '$.captura_s') IS NOT NULL AND ocurrido_en >= ? AND ocurrido_en < ?").pluck().all(desde, hasta) as number[];
        if (segundosDelDia.length !== j.capturas) falla(paso, `la jornada ${j.fecha} cuenta ${j.capturas} capturas medidas y hay ${segundosDelDia.length}`);
        todosLosSegundos.push(...segundosDelDia);
        if (j.usada) usadasP += 1;
      }
      const medidaP = (m: string): number | null => pl.resumen.medidas.find((y) => y.medida === m)!.valor;
      const enOrden = [...todosLosSegundos].sort((a, c) => a - c), mitad = Math.floor(enOrden.length / 2);
      const medianaP = enOrden.length === 0 ? null : enOrden.length % 2 === 1 ? enOrden[mitad]! : (enOrden[mitad - 1]! + enOrden[mitad]!) / 2;
      if (medidaP('captura') !== medianaP) falla(paso, `el piloto dice mediana de captura ${String(medidaP('captura'))} y la cuenta aparte da ${String(medianaP)}`);
      if (pl.resumen.usadas !== usadasP || pl.resumen.transcurridas !== pl.jornadas.filter((j) => j.llego).length || pl.resumen.usadas > pl.resumen.transcurridas) falla(paso, 'el piloto cuenta mal las jornadas usadas o transcurridas');
      if (pl.resumen.medidas.length !== 6) falla(paso, 'el piloto no muestra sus seis medidas');
      if ((medidaP('perdidas') ?? 0) !== 0) falla(paso, `el piloto cuenta ${String(medidaP('perdidas'))} fichas perdidas`);
      if ((medidaP('duplicados') ?? 0) !== 0) falla(paso, `el piloto cuenta ${String(medidaP('duplicados'))} avisos duplicados`);
      if ((medidaP('omitidos') ?? 0) !== omitidosP) falla(paso, `el piloto cuenta ${String(medidaP('omitidos'))} seguimientos omitidos y la cuenta aparte da ${omitidosP}`);
      // Una omisión no se borra hacia atrás: mientras las jornadas terminadas sean las mismas (o más), la cuenta no baja.
      const terminadasP = pl.jornadas.filter((j) => j.fecha < pl.hoy).map((j) => j.fecha).join(',');
      if (terminadasP.startsWith(pilotoAntes.terminadas) && omitidosP < pilotoAntes.omitidos) falla(paso, `los seguimientos omitidos bajaron de ${pilotoAntes.omitidos} a ${omitidosP} sin que cambiaran las jornadas`);
      pilotoAntes = { terminadas: terminadasP, omitidos: omitidosP };
      if (omitidosP > 0) omitidosVistos = Math.max(omitidosVistos, omitidosP);
      if (cuenta('SELECT COUNT(*) FROM aviso WHERE (primera_vez_en IS NULL) <> (mostrado_en IS NULL) OR primera_vez_en > mostrado_en') !== 0) falla(paso, 'un aviso tiene mal anotada la primera vez que se mostró');
      if (cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'piloto'") !== cambiosDePiloto) falla(paso, 'un cambio en el piloto no dejó su renglón en la bitácora');
      if (cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'capturada' AND json_extract(despues, '$.captura_s') IS NOT NULL") !== capturasMedidas) falla(paso, 'una captura medida no guardó sus segundos (o los guardó sin haberlos mandado)');
      const b = leerPantalla<Bitacora>('bitácora', () => datos.consultas.bitacora({}));
      const enHistorial = cuenta("SELECT COUNT(*) FROM evento WHERE espacio_id = ? AND tipo <> 'espacio_creado'", datos.espacioId);
      if (b.total !== enHistorial) falla(paso, `la Bitácora cuenta ${b.total} movimientos y el historial tiene ${enHistorial}`);
      if (lista.length > 0) {
        const f = r.uno(lista);
        const d = leerPantalla<DetalleFicha>('ficha', () => datos.consultas.ficha({ fichaId: f.id }));
        const suyos = cuenta('SELECT COUNT(*) FROM evento WHERE ficha_id = ?', f.id);
        if (d.historial.length !== suyos) falla(paso, `el historial de P-${f.numero} muestra ${d.historial.length} de ${suyos} movimientos`);
        if (d.historial.at(-1)?.tipo !== 'capturada') falla(paso, `el historial de P-${f.numero} no empieza por su captura`);
        if (d.ficha.textoOriginal !== f.texto_original) falla(paso, `el texto original de P-${f.numero} cambió`);
        leerPantalla('buscar', () => datos.consultas.buscar({ texto: r.uno(PALABRAS), exacto: false } as never));
      }
      const cat = leerPantalla<CatalogoDeProveedores>('proveedores', () => datos.consultas.proveedores(undefined));
      const normas = new Set<string>();
      for (const p of cat.proveedores) {
        if (p.etapas.length !== 6 || new Set(p.etapas.map((e) => e.clave)).size !== 6) falla(paso, `el proveedor «${p.nombre}» no tiene sus seis etapas`);
        const n = nombreNormalizado(p.nombre);
        if (normas.has(n)) falla(paso, `hay dos proveedores con el mismo nombre: «${p.nombre}»`);
        normas.add(n);
        const x = leerPantalla<ExpedienteDeProveedor>('expediente', () => datos.consultas.proveedor({ proveedorId: p.id }));
        // Expediente (H02.2): sus pendientes abiertos son los de la base; de cada condicion hay a lo mas una vigente
        // y sus versiones van 1, 2, 3… sin huecos; nada de lo registrado desaparece.
        const suyas = cuenta("SELECT COUNT(*) FROM ficha WHERE proveedor_id = ? AND archivada_en IS NULL AND estado NOT IN ('completada','cancelada')", p.id);
        if (x.fichas.abiertas.length !== suyas) falla(paso, `el expediente de «${p.nombre}» muestra ${x.fichas.abiertas.length} pendientes abiertos y tiene ${suyas}`);
        const porTipo = new Map<string, number[]>();
        for (const c of x.condiciones) porTipo.set(c.tipo, [...(porTipo.get(c.tipo) ?? []), c.version]);
        for (const [tipo, versiones] of porTipo) {
          if (x.condiciones.filter((c) => c.tipo === tipo && c.vigente).length > 1) falla(paso, `«${p.nombre}» tiene dos condiciones vigentes de ${tipo}`);
          if ([...versiones].sort((a, b) => a - b).some((v, i) => v !== i + 1)) falla(paso, `las versiones de ${tipo} de «${p.nombre}» tienen huecos: ${versiones.join(', ')}`);
        }
        const antes = registradoAntes.get(p.id);
        if (antes && (x.condiciones.length < antes.condiciones || x.retro.length < antes.retro)) falla(paso, `«${p.nombre}» perdió condiciones o notas de retroalimentación`);
        registradoAntes.set(p.id, { condiciones: x.condiciones.length, retro: x.retro.length });
      }
      // Tablero (H02.2): seis columnas, cada proveedor aparece al menos una vez y nunca dos veces en la misma columna.
      const tab = leerPantalla<Tablero>('tablero', () => datos.consultas.tablero(undefined));
      if (tab.columnas.length !== 6) falla(paso, `el tablero tiene ${tab.columnas.length} columnas`);
      const enTablero = new Set<string>();
      for (const c of tab.columnas) {
        const ids = c.tarjetas.map((x) => x.proveedorId);
        if (new Set(ids).size !== ids.length) falla(paso, `un proveedor aparece dos veces en la columna ${c.clave}`);
        for (const x of c.tarjetas) { enTablero.add(x.proveedorId); if (x.abiertas < 0 || (x.abiertas === 0 && x.senal !== null)) falla(paso, `la tarjeta de «${x.nombre}» no cuadra con sus pendientes`); }
      }
      if (enTablero.size !== cat.proveedores.length || tab.proveedores !== cat.proveedores.length) falla(paso, `el tablero muestra ${enTablero.size} proveedores de ${cat.proveedores.length}`);
      // Notas: ninguna desaparece, su version no baja, y la pantalla cuenta todas (a la vista + archivadas).
      const todas = notas();
      for (const n of todas) {
        const antes = notaAnterior.get(n.id);
        if (antes !== undefined && n.version < antes) falla(paso, `la version de una nota bajó de ${antes} a ${n.version}`);
        notaAnterior.set(n.id, n.version);
      }
      if (todas.length < notaAnterior.size) falla(paso, `desapareció una nota: había ${notaAnterior.size} y quedan ${todas.length}`);
      const vista = leerPantalla<Notas>('notas', () => datos.consultas.notas(undefined));
      const guardadasN = leerPantalla<Notas>('notas archivadas', () => datos.consultas.notas({ archivadas: true }));
      if (vista.activas + vista.archivadas !== todas.length || vista.notas.length !== Math.min(vista.activas, 500) || guardadasN.notas.length !== Math.min(vista.archivadas, 500)) {
        falla(paso, `la pantalla de Notas cuenta ${vista.activas} + ${vista.archivadas} y en la base hay ${todas.length}`);
      }
      if (vista.notas.some((n, i) => i > 0 && n.fijada && !vista.notas[i - 1]!.fijada)) falla(paso, 'las notas fijadas no van primero');
      const viene = leerPantalla<Proximos>('lo que viene', () => datos.consultas.proximos(undefined));
      if (viene.proximos.some((x, i) => i > 0 && x.cuando < viene.proximos[i - 1]!.cuando)) falla(paso, '«lo que viene» no va del más cercano al más lejano');
      if (viene.proximos.some((x) => x.cuando <= viene.ahora)) falla(paso, '«lo que viene» muestra algo que ya pasó');
      if (viene.proximos.some((x) => (x.tipo === 'bloque') !== (x.bloque !== undefined) || (x.tipo !== 'bloque' && (x.fichaId === null || x.numero === null)))) falla(paso, '«lo que viene» trae algo sin ficha que no es un bloque de la agenda');
      if (viene.proximos.some((x) => x.fichaId !== null && ['completada', 'cancelada'].includes(lista.find((f) => f.id === x.fichaId)?.estado ?? ''))) falla(paso, '«lo que viene» anuncia algo de una ficha cerrada');
      if ((db.pragma('foreign_key_check') as unknown[]).length > 0) falla(paso, 'hay relaciones rotas en la base');
    }
  }

  // --- Datos al azar ---
  const texto = (): string => {
    if (r.si(0.02)) return 'x'.repeat(10_000);
    return Array.from({ length: r.entero(1, 9) }, () => r.uno(PALABRAS)).join(r.si(0.1) ? '\n' : ' ');
  };
  const dia = (desde = -2, hasta = 9): string => (r.si(0.03) ? '2027-02-30' : reloj.plus({ days: r.entero(desde, hasta) }).toFormat('yyyy-MM-dd'));
  const hora = (): string => `${String(r.entero(0, 23)).padStart(2, '0')}:${r.uno(['00', '15', '30', '45', '59'])}`;
  const cuando = (): { dia: string; hora: string } => ({ dia: dia(), hora: hora() });
  const limite = (): unknown => (r.si(0.5) ? { tipo: 'dia', dia: dia(-1, 12) } : { tipo: 'instante', dia: dia(-1, 12), hora: hora() });
  const motivo = (): string | null => (r.si(0.8) ? texto().slice(0, 200) : null);
  const evidencia = (): unknown => ({ tipo: r.uno(['nota', 'referencia']), contenido: texto().slice(0, 300) });
  /** La version que la persona cree tener: casi siempre la buena; a veces una vieja (dos ventanas, doble clic). */
  const versionDe = (f: FilaFicha): number => (r.si(0.06) ? Math.max(1, f.version - 1) : f.version);

  /** Una orden como la mandaria la pantalla. Devuelve si se guardo. */
  function ordenar(paso: number, nombre: string, entrada: unknown, id = r.uuid()): { ok: boolean; codigo?: string; resultado?: unknown } {
    const antes = huellaTotal(), datosAntes = huellaDeDatos(), eventosAntes = eventos();
    try {
      const resultado = datos.ordenar(nombre as never, id, entrada as never);
      guardadas += 1;
      hechas.push({ nombre, id, entrada, resultado }); if (hechas.length > 40) hechas.shift();
      anotar(`${nombre} ✓ ${JSON.stringify(entrada).slice(0, 160)}`);
      // "Que siempre haya historial": si cambio algun dato de trabajo, quedo al menos un movimiento escrito.
      // La unica excepcion es el borrador del cierre (H03.7): guardar una decision todavia no cambia nada; el historial se escribe al terminar.
      if (huellaDeDatos() !== datosAntes && eventos() === eventosAntes && nombre !== 'decidirEnCierre') falla(paso, `«${nombre}» cambió datos sin dejar nada en el historial`);
      return { ok: true, resultado };
    } catch (e) {
      if (!(e instanceof ErrorOperacion)) return falla(paso, `«${nombre}» tronó sin código: ${e instanceof Error ? e.message : String(e)} · ${JSON.stringify(entrada).slice(0, 300)}`);
      anotar(`${nombre} ✗ ${e.codigo} ${JSON.stringify(entrada).slice(0, 160)}`);
      rechazadas[e.codigo] = (rechazadas[e.codigo] ?? 0) + 1;
      if (NUNCA.has(e.codigo)) falla(paso, `«${nombre}» respondió ${e.codigo}, que es un error del programa`);
      if (textoDeError(e.codigo) === textos.errores.porDefecto) falla(paso, `el rechazo ${e.codigo} no tiene un texto propio para la pantalla`);
      // Un rechazo no guarda nada: ni datos, ni historial, ni el registro de la operacion.
      if (huellaTotal() !== antes) falla(paso, `«${nombre}» fue rechazada con ${e.codigo} pero algo cambió en la base`);
      return { ok: false, codigo: e.codigo };
    }
  }

  const notas = (): { id: string; version: number; texto: string; ficha_id: string | null; archivada_en: string | null }[] =>
    db.prepare('SELECT id, version, texto, ficha_id, archivada_en FROM nota WHERE espacio_id = ? ORDER BY rowid').all(datos.espacioId) as never;
  const proveedores = (): { id: string; version: number; nombre: string; activo: number }[] =>
    db.prepare('SELECT id, version, nombre, activo FROM proveedor ORDER BY nombre_norm').all() as never;
  const talleres = (): { id: string; nombre: string; estado_mx: string; activo: number }[] => db.prepare('SELECT id, nombre, estado_mx, activo FROM taller ORDER BY nombre').all() as never;
  const contactos = (): { id: string; proveedor_id: string | null; nombre: string }[] => db.prepare('SELECT id, proveedor_id, nombre FROM contacto ORDER BY nombre').all() as never;

  /**
   * Puntaje ponderado (H05.4): encenderlo o apagarlo, y calificar una ficha; a veces con el puntaje apagado, con valores fuera
   * de 0 a 5, con una versión vieja, sobre una ficha cerrada o que no existe, o sin cambiar nada. Se sabe de antemano qué debe pasar.
   */
  function puntuar(paso: number, lista: FilaFicha[], abiertas: FilaFicha[]): void {
    const activo = leerConfiguracion(db, datos.espacioId).puntaje.activo;
    if (rP.si(activo ? 0.12 : 0.5)) {
      const nuevo = rP.si(0.8);
      const x = ordenar(paso, 'guardarConfiguracion', { clave: 'puntaje', valor: { activo: nuevo } }, rP.uuid());
      if (!x.ok) falla(paso, `no se pudo ${nuevo ? 'encender' : 'apagar'} el puntaje: ${String(x.codigo)}`);
      if (leerConfiguracion(db, datos.espacioId).puntaje.activo !== nuevo) falla(paso, 'el puntaje no quedó como se pidió');
      if (nuevo && !activo) puntajeEncendido += 1;
      return;
    }
    if (lista.length === 0) return;
    const f = rP.si(0.04) ? null : rP.si(0.9) && abiertas.length > 0 ? rP.uno(abiertas) : rP.uno(lista);
    const fichaId = f?.id ?? rP.uuid();
    const hay = db.prepare('SELECT * FROM valoracion WHERE ficha_id = ?').get(fichaId) as FilaValoracion | undefined;
    const actual = hay?.version ?? 0, version = rP.si(0.06) ? Math.max(0, actual - 1) : actual;
    const uno = (): number | null => (rP.si(0.1) ? null : rP.si(0.03) ? rP.uno([6, -1, 2.5]) : rP.entero(0, 5));
    const valores = (hay && rP.si(0.08) ? Object.fromEntries(SEIS.map((k) => [k, hay[k]])) : Object.fromEntries(SEIS.map((k) => [k, uno()]))) as SeisValores;
    const malos = SEIS.some((k) => { const n = valores[k]; return n !== null && (!Number.isInteger(n) || n < 0 || n > 5); });
    const igual = SEIS.every((k) => (hay?.[k] ?? null) === valores[k]);
    const debe = malos ? 'ENTRADA_INVALIDA' : !activo ? 'PUNTAJE_APAGADO' : !f ? 'NO_ENCONTRADA' : CERRADOS.includes(f.estado) ? 'FICHA_CERRADA'
      : version !== actual ? 'CONFLICTO_VERSION' : igual ? 'VALORACION_SIN_CAMBIO' : null;
    const x = ordenar(paso, 'valorarFicha', { fichaId, version, valores }, rP.uuid());
    if (x.ok !== (debe === null) || (!x.ok && x.codigo !== debe)) falla(paso, `calificar debía ${debe === null ? 'guardarse' : `rechazarse con ${debe}`} y ${x.ok ? 'se guardó' : `respondió ${String(x.codigo)}`}`);
    if (x.ok) {
      puntajesPuestos += 1;
      const res = x.resultado as ResultadoValoracion;
      if (res.puntos !== puntosAMano(valores) || res.version !== actual + 1 || res.puestos !== SEIS.filter((k) => valores[k] !== null).length) falla(paso, `calificar respondió ${JSON.stringify(res)} para ${JSON.stringify(valores)}`);
      const ficha = f ? db.prepare('SELECT version FROM ficha WHERE id = ?').pluck().get(f.id) as number : 0;
      if (f && ficha !== f.version) falla(paso, 'calificar una ficha le cambió la versión');
    }
  }

  /** Cada accion es algo que una persona puede hacer desde las pantallas. */
  function accion(paso: number): void {
    const lista = fichas();
    const abiertas = lista.filter((f) => !CERRADOS.includes(f.estado));
    // H05.4: aparte de la acción del paso, de vez en cuando se toca el puntaje.
    if (rP.si(0.09)) puntuar(paso, lista, abiertas);
    const cerradas = lista.filter((f) => CERRADOS.includes(f.estado));
    const alguna = (): FilaFicha | null => (lista.length === 0 ? null : r.si(0.8) && abiertas.length > 0 ? r.uno(abiertas) : r.uno(lista));
    const t = r.entero(1, 100);
    const f = alguna();

    const pedidas = db.prepare(`SELECT s.id, s.ficha_id, s.estado, f.version, f.estado AS estado_ficha, f.numero FROM solicitud s JOIN ficha f ON f.id = s.ficha_id`).all() as
      { id: string; ficha_id: string; estado: string; version: number; estado_ficha: string; numero: number }[];
    const vivas = pedidas.filter((x) => (x.estado === 'abierta' || x.estado === 'recibida') && !CERRADOS.includes(x.estado_ficha as never));

    /** Solicitar y esperar (H02.4): a una o varias personas, con o sin lo que R02 exige. */
    const pedir = (f: FilaFicha, cs: { id: string }[]): void => {
    const quienes = Array.from({ length: r.uno([0, 1, 1, 1, 2, 3]) }, () => r.uno(cs).id);
    const x = ordenar(paso, 'solicitar', {
      fichaId: f.id, version: r.si(0.05) ? f.version + 1 : f.version,
      personas: quienes.map((contactoId) => ({ contactoId, ...(r.si(0.5) ? { promesa: { cuando: { dia: dia(0, 9), hora: hora() }, de: r.uno(['mia', 'contacto']) } } : {}) })),
      ...(r.si(0.9) ? { queSePide: r.si(0.05) ? '   ' : `Pedir ${r.uno(PALABRAS)}` } : {}),
      ...(r.si(0.85) ? { revision: { dia: dia(0, 9), hora: hora() } } : {}),
      ...(r.si(0.3) ? { minimo: r.entero(1, 4) } : {}),
    });
    if (x.ok) {
      const estado = db.prepare('SELECT estado FROM ficha WHERE id = ?').pluck().get(f.id);
      if (estado !== 'en_espera') falla(paso, `P-${f.numero} quedó en ${String(estado)} después de pedirle a alguien`);
      const sinRevision = cuenta(`SELECT COUNT(*) FROM solicitud s WHERE s.ficha_id = ? AND s.estado = 'abierta' AND s.creada_en = (SELECT MAX(creada_en) FROM solicitud WHERE ficha_id = s.ficha_id)
        AND NOT EXISTS (SELECT 1 FROM revision r WHERE r.solicitud_id = s.id AND r.estado = 'activa')`, f.id);
      if (sinRevision > 0) falla(paso, `P-${f.numero} tiene ${sinRevision} solicitudes recién hechas sin fecha para volver a preguntar`);
      // R19: al guardarse, la promesa lleva la zona en que se dijo: la del espacio o la de su contacto en ese momento.
      // (Si el contacto cambia de zona despues, la promesa conserva la suya: el instante no se mueve. Por eso solo se miran
      // las promesas de este paso: al volver a pedirle a alguien, sus promesas anteriores siguen con la zona de entonces.)
      const zonaAjena = cuenta(`SELECT COUNT(*) FROM promesa p JOIN solicitud s ON s.id = p.solicitud_id JOIN contacto c ON c.id = s.contacto_id
        JOIN ficha f ON f.id = s.ficha_id JOIN espacio e ON e.id = f.espacio_id
        WHERE s.ficha_id = ? AND s.creada_en = (SELECT MAX(creada_en) FROM solicitud WHERE ficha_id = s.ficha_id) AND p.creada_en = ? AND p.zona_acordada NOT IN (c.zona, e.zona)`, f.id, datos.ahora());
      if (zonaAjena > 0) falla(paso, `${zonaAjena} promesas de P-${f.numero} guardan una zona que no es la del contacto ni la del espacio`);
    }
    };

    // F02 tiene su propio dado, para no quitarle lugar a lo demas: de cada 100 acciones, 7 son gestiones, 12 son entregas,
    // 7 son bloqueos o vinculos entre fichas y 6 son solicitudes.
    const u = r.entero(1, 100);
    // Casi siempre sobre lo que sigue vivo; de vez en cuando sobre lo ya cerrado, que debe rechazarse.
    const hayDonde = pedidas.length > 0 && (vivas.length > 0 || r.si(0.15));
    if (u <= 7 && hayDonde) {
      // Gestiones y promesas (H02.5): sin respuesta, acuse o promesa, con o sin lo que se exige.
      const s = r.si(0.85) && vivas.length > 0 ? r.uno(vivas) : r.uno(pedidas);
      const respuesta = r.uno(['sin_respuesta', 'sin_respuesta', 'acuse', 'promesa']);
      const x = ordenar(paso, 'registrarGestion', {
        fichaId: s.ficha_id, version: r.si(0.05) ? s.version + 1 : s.version, solicitudId: r.si(0.03) ? r.uuid() : s.id,
        ...(r.si(0.95) ? { medio: r.uno(['whatsapp', 'correo', 'llamada', 'junta']) } : {}),
        ...(r.si(0.95) ? { respuesta } : {}),
        ...(r.si(0.5) ? { resumen: `Dijo ${r.uno(PALABRAS)}` } : {}),
        ...(r.si(0.9) ? { revision: { dia: dia(0, 9), hora: hora() } } : {}),
        ...((respuesta === 'promesa' ? r.si(0.9) : r.si(0.05)) ? { promesa: { cuando: { dia: dia(0, 9), hora: hora() }, de: r.uno(['mia', 'contacto']) } } : {}),
      });
      if (x.ok) {
        // R06: una gestion nunca cambia el estado. Y siempre deja cuando volver a preguntar.
        const estado = db.prepare('SELECT estado FROM ficha WHERE id = ?').pluck().get(s.ficha_id);
        if (estado !== s.estado_ficha) falla(paso, `P-${s.numero} pasó de ${s.estado_ficha} a ${String(estado)} al registrar una gestión`);
        if (cuenta("SELECT COUNT(*) FROM revision WHERE solicitud_id = ? AND estado = 'activa'", s.id) !== 1) falla(paso, `una solicitud de P-${s.numero} quedó sin su revisión después de una gestión`);
      }
    } else if (u <= 19 && hayDonde) {
      // Entregas y validacion (H02.6): recibir, devolver, aceptar y dejar de esperar, con y sin lo que se exige.
      const s = r.si(0.85) && vivas.length > 0 ? r.uno(vivas) : r.uno(pedidas);
      const version = r.si(0.05) ? s.version + 1 : s.version;
      const porRevisar = db.prepare(`SELECT e.id, e.solicitud_id, s.ficha_id, f.version, f.numero FROM entrega e JOIN solicitud s ON s.id = e.solicitud_id
        JOIN ficha f ON f.id = s.ficha_id WHERE e.resultado = 'por_revisar'`).all() as { id: string; solicitud_id: string; ficha_id: string; version: number; numero: number }[];
      const e = porRevisar.length > 0 ? r.uno(porRevisar) : null;
      const que = r.entero(1, 10);
      if (que <= 4 || !e) {
        const x = ordenar(paso, 'registrarEntrega', { fichaId: s.ficha_id, version, solicitudId: s.id, ...(r.si(0.92) ? { descripcion: r.si(0.03) ? '   ' : `Llegó ${r.uno(PALABRAS)}` } : {}) });
        if (x.ok && db.prepare('SELECT estado FROM solicitud WHERE id = ?').pluck().get(s.id) !== 'recibida') falla(paso, `una entrega de P-${s.numero} se guardó y su solicitud no quedó recibida`);
      } else if (que <= 6) {
        const x = ordenar(paso, 'devolver', { fichaId: e.ficha_id, version: r.si(0.05) ? e.version + 1 : e.version, entregaId: e.id,
          ...(r.si(0.85) ? { motivo: r.si(0.05) ? '  ' : `Falta ${r.uno(PALABRAS)}` } : {}),
          ...(r.si(0.5) ? { promesa: { cuando: { dia: dia(0, 9), hora: hora() }, de: r.uno(['mia', 'contacto']) } } : {}),
          ...(r.si(0.6) ? { revision: { dia: dia(0, 9), hora: hora() } } : {}) });
        if (x.ok) {
          // T07 en cada historia: la entrega devuelta se conserva y a esa persona se le vuelve a esperar, con fecha.
          const fila = db.prepare('SELECT e.resultado, e.motivo, s.estado FROM entrega e JOIN solicitud s ON s.id = e.solicitud_id WHERE e.id = ?').get(e.id) as { resultado: string; motivo: string | null; estado: string };
          if (fila.resultado !== 'devuelta' || !fila.motivo?.trim() || fila.estado !== 'abierta') falla(paso, `la devolución en P-${e.numero} no conservó la entrega con su motivo`);
          if (cuenta("SELECT COUNT(*) FROM revision WHERE solicitud_id = ? AND estado = 'activa'", e.solicitud_id) !== 1) falla(paso, `tras devolver en P-${e.numero} no quedó fecha para volver a preguntar`);
        }
      } else if (que <= 8) {
        ordenar(paso, 'aceptarEntrega', { fichaId: e.ficha_id, version: r.si(0.05) ? e.version + 1 : e.version, entregaId: r.si(0.03) ? r.uuid() : e.id,
          ...(r.si(0.5) ? { siguienteAccion: `Sigue ${r.uno(PALABRAS)}` } : {}), ...(r.si(0.2) ? { planFecha: dia(0, 5) } : {}) });
      } else {
        const x = ordenar(paso, 'descartarSolicitud', { solicitudId: r.si(0.03) ? r.uuid() : s.id, ...(r.si(0.6) ? { motivo: `Ya no ${r.uno(PALABRAS)}` } : {}) });
        if (x.ok && db.prepare('SELECT estado FROM solicitud WHERE id = ?').pluck().get(s.id) !== 'descartada') falla(paso, `se dejó de esperar a alguien en P-${s.numero} y su solicitud no quedó descartada`);
      }
    } else if (u > 19 && u <= 26 && f) {
      // Bloqueos y dependencias (H02.7): bloquear con y sin lo que se exige, ligar fichas (tambien en circulo) y quitar vinculos.
      const que = r.entero(1, 10);
      if (que <= 5) {
        const x = ordenar(paso, 'bloquear', { fichaId: f.id, version: versionDe(f),
          ...(r.si(0.9) ? { causa: r.si(0.04) ? '   ' : `Falta ${r.uno(PALABRAS)}` } : {}),
          ...(r.si(0.9) ? { responsable: r.uno(['Finanzas', 'Compras', 'Dirección', 'Laura']) } : {}),
          ...(r.si(0.9) ? { revision: { dia: dia(0, 9), hora: hora() } } : {}) });
        if (x.ok && db.prepare('SELECT estado FROM ficha WHERE id = ?').pluck().get(f.id) !== 'bloqueada') falla(paso, `P-${f.numero} se bloqueó y no quedó Bloqueada`);
      } else if (que <= 9) {
        // La previa: casi siempre otra ficha abierta; a veces una cerrada, ella misma o una que no existe.
        const previa = r.si(0.8) && abiertas.length > 0 ? r.uno(abiertas) : r.uno(lista);
        const habia = db.prepare('SELECT ficha_id, depende_de, condicion, liberada_en FROM dependencia ORDER BY ficha_id, depende_de').all();
        const x = ordenar(paso, 'agregarDependencia', { fichaId: f.id, previaId: r.si(0.03) ? r.uuid() : previa.id, ...(r.si(0.5) ? { condicion: `Que quede ${r.uno(PALABRAS)}` } : {}) });
        // T13 en cada historia: un circulo rechazado conserva los vinculos tal como estaban.
        if (!x.ok && JSON.stringify(db.prepare('SELECT ficha_id, depende_de, condicion, liberada_en FROM dependencia ORDER BY ficha_id, depende_de').all()) !== JSON.stringify(habia)) {
          falla(paso, `un vínculo rechazado en P-${f.numero} cambió los vínculos que ya había`);
        }
      } else {
        const v = db.prepare('SELECT ficha_id, depende_de FROM dependencia WHERE liberada_en IS NULL').all() as { ficha_id: string; depende_de: string }[];
        const uno = v.length > 0 ? r.uno(v) : { ficha_id: f.id, depende_de: r.uno(lista).id };
        ordenar(paso, 'quitarDependencia', r.si(0.85) ? { fichaId: uno.ficha_id, previaId: uno.depende_de, ...(r.si(0.5) ? { motivo: 'Era al revés' } : {}) } : { fichaId: uno.depende_de, previaId: uno.ficha_id });
      }
    } else if (u > 26 && u <= 32 && f) {
      // Pedirle a alguien es de todos los dias en F02: tramo propio. Sin personas, primero se da de alta una.
      const cs = contactos();
      const pedibles = abiertas.filter((x) => ['bandeja', 'lista', 'en_curso', 'en_espera'].includes(x.estado));
      if (cs.length === 0) ordenar(paso, 'guardarContacto', { proveedorId: null, nombre: r.uno(['Carlos', 'Laura', 'Raúl', 'Finanzas']), zona: r.uno(ZONAS) });
      else pedir(r.si(0.85) && pedibles.length > 0 ? r.uno(pedibles) : f, cs);
    } else if (u > 36 && u <= 42) {
      // Agenda (H03.5): bloques nuevos, movidos y quitados, con y sin lo que se exige. Mover un bloque nunca toca promesa ni limite (R07, T03).
      const bloques = db.prepare('SELECT id, ficha_id, tipo, fecha FROM bloque ORDER BY rowid').all() as { id: string; ficha_id: string | null; tipo: string; fecha: string }[];
      const horario = (): { fecha: string; inicio: string; fin: string } => {
        const a = r.entero(0, 23) * 60 + r.uno([0, 15, 30, 45]), largo = r.si(0.08) ? r.uno([0, -30]) : r.uno([15, 30, 60, 90, 120, 240]);
        const hhmm = (m: number): string => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
        return { fecha: dia(-2, 9), inicio: hhmm(a), fin: hhmm(Math.max(0, Math.min(1440, a + largo))) };
      };
      // Lo que un bloque no puede tocar: promesas, revisiones, solicitudes, avisos y, de la ficha, todo menos su dia planeado.
      const intocable = (): string => `${huellaDe(['promesa', 'revision', 'solicitud', 'aviso', 'gestion', 'entrega'])}:${JSON.stringify(db.prepare(
        'SELECT id, estado, limite_tipo, limite_original, limite_vigente, siguiente_accion, duracion_min, cerrada_en, titulo FROM ficha ORDER BY numero').raw().all())}`;
      const planes = (): Map<string, string | null> => new Map(db.prepare('SELECT id, plan_fecha FROM ficha').raw().all() as [string, string | null][]);
      const antes = intocable(), planAntes = planes();
      let x: { ok: boolean; codigo?: string; resultado?: unknown };
      if (bloques.length === 0 || r.si(0.5)) {
        const tipo = r.uno(['trabajo', 'trabajo', 'reunion', 'ocupado']);
        const conFicha = f && (tipo === 'trabajo' ? r.si(0.7) : r.si(0.04));
        x = ordenar(paso, 'moverBloque', { tipo, ...(conFicha ? { fichaId: r.si(0.03) ? r.uuid() : f.id } : {}), ...(r.si(conFicha ? 0.2 : 0.92) ? { titulo: r.si(0.05) ? '  ' : `Bloque ${r.uno(PALABRAS)}` } : {}), ...horario() });
      } else if (r.si(0.7)) {
        x = ordenar(paso, 'moverBloque', { bloqueId: r.si(0.05) ? r.uuid() : r.uno(bloques).id, ...horario(), ...(r.si(0.15) ? { titulo: r.si(0.2) ? '' : `Bloque ${r.uno(PALABRAS)}` } : {}) });
      } else x = ordenar(paso, 'quitarBloque', { bloqueId: r.si(0.05) ? r.uuid() : r.uno(bloques).id });
      if (intocable() !== antes) falla(paso, 'un cambio en la agenda tocó promesas, revisiones, avisos, límites u otro dato de una ficha que no es su día planeado');
      const planDespues = planes(), res = x.ok ? x.resultado as { fichaId: string | null; planFecha: string | null } : null;
      for (const [id, plan] of planDespues) {
        const cambio = planAntes.get(id) !== plan;
        if (cambio && !(res && res.fichaId === id && res.planFecha === plan)) falla(paso, 'la agenda cambió el día planeado de una ficha sin decirlo');
        if (!cambio && res && res.fichaId === id && res.planFecha !== null) falla(paso, 'la agenda dijo que cambió un día planeado y no lo cambió');
      }
    } else if (u > 46 && u <= 51) {
      // Cierre del día (H03.7): decidir ficha por ficha (el avance no toca nada) y terminar (todo o nada). A veces faltan decisiones,
      // sobran, llevan datos que no sirven, o el día ya está cerrado o todavía no llega.
      const hoyC = hoyLocal(datos.ahora(), datos.zona), fechaC = r.si(0.12) ? dia(-2, 2) : hoyC;
      const valida = /^\d{4}-\d{2}-\d{2}$/.test(fechaC) && fechaC !== '2027-02-30';
      const c = valida ? datos.consultas.cierre({ fecha: fechaC }) as CierreDelDia : null;
      const cs = contactos();
      const decisionAlAzar = (opciones: readonly string[]): Record<string, unknown> => {
        const tipo = r.si(0.9) && opciones.length > 0 ? r.uno([...opciones]) : r.uno(['completar', 'reprogramar', 'delegar', 'cancelar', 'dejar']);
        return tipo === 'completar' ? { tipo, ...(r.si(0.5) ? { resultado: `Hecho ${r.uno(PALABRAS)}` } : {}) }
          : tipo === 'reprogramar' ? { tipo, ...(r.si(0.92) ? { planFecha: dia(-1, 9) } : {}) }
          : tipo === 'delegar' ? { tipo, ...(cs.length > 0 && r.si(0.9) ? { contactoId: r.si(0.05) ? r.uuid() : r.uno(cs).id } : {}), ...(r.si(0.9) ? { queSePide: `Pedir ${r.uno(PALABRAS)}` } : {}), ...(r.si(0.9) ? { revision: { dia: dia(0, 6), hora: hora() } } : {}) }
          : tipo === 'cancelar' ? { tipo, ...(r.si(0.9) ? { motivo: r.si(0.05) ? '  ' : 'Ya no hace falta' } : {}) }
          : { tipo: 'dejar' };
      };
      const loDemas = (): string => huellaDe(['ficha', 'evento', 'revision', 'solicitud', 'promesa', 'aviso', 'gestion', 'entrega', 'bloque', 'prioridad_dia', 'cierre_diario']);
      const antes = loDemas(), avanceAntes = huellaDe(['cierre_avance']);
      if (!c || c.cerrado || c.fichas.length === 0 || r.si(0.5)) {
        // Decidir (o quitar la decisión de) una ficha: nunca toca la ficha ni deja historial.
        const una = c && c.fichas.length > 0 && r.si(0.92) ? r.uno(c.fichas) : null;
        const cualquiera = una ? null : (lista.length > 0 ? r.uno(lista) : null);
        const x = ordenar(paso, 'decidirEnCierre', {
          fecha: fechaC, fichaId: una?.fichaId ?? cualquiera?.id ?? r.uuid(), version: una ? (r.si(0.05) ? una.version + 1 : una.version) : (cualquiera?.version ?? 1),
          decision: r.si(0.1) ? null : decisionAlAzar(una?.opciones ?? []),
        });
        if (loDemas() !== antes) falla(paso, 'guardar el avance del cierre cambió una ficha, su historial u otra tabla');
        if (!x.ok && huellaDe(['cierre_avance']) !== avanceAntes) falla(paso, 'una decisión de cierre rechazada dejó avance guardado');
        if (x.ok) decisionesGuardadas += 1;
      } else {
        // Terminar el cierre con lo guardado; lo que falta, casi siempre «dejar visible».
        const planes = new Map(db.prepare('SELECT id, plan_fecha FROM ficha').raw().all() as [string, string | null][]);
        const decisiones: { fichaId: string; version: number; decision: Record<string, unknown> }[] = c.fichas.flatMap((f) => {
          if (f.decision) { const { contacto: _n, ...d } = f.decision as unknown as Record<string, unknown>; return [{ fichaId: f.fichaId, version: f.version, decision: d as Record<string, unknown> }]; }
          return r.si(0.85) ? [{ fichaId: f.fichaId, version: f.version, decision: r.si(0.8) ? { tipo: 'dejar' } : decisionAlAzar(f.opciones) }] : [];
        });
        if (r.si(0.05) && lista.length > 0) { const extra = r.uno(lista); decisiones.push({ fichaId: extra.id, version: extra.version, decision: { tipo: 'dejar' } }); }
        const x = ordenar(paso, 'cerrarJornada', { fecha: fechaC, decisiones });
        if (!x.ok) {
          if (loDemas() !== antes || huellaDe(['cierre_avance']) !== avanceAntes) falla(paso, `un cierre rechazado (${x.codigo}) dejó algo aplicado: debe ser todo o nada`);
          cierresRechazados += 1;
        } else {
          const tipoDe = new Map(decisiones.map((d) => [d.fichaId, String((d.decision as { tipo: string }).tipo)]));
          for (const [id, plan] of db.prepare('SELECT id, plan_fecha FROM ficha').raw().all() as [string, string | null][]) {
            if (planes.has(id) && planes.get(id) !== plan && tipoDe.get(id) !== 'reprogramar') falla(paso, 'al cerrar el día cambió de fecha una ficha sin esa decisión (R09)');
          }
          for (const d of decisiones) {
            const f = db.prepare('SELECT estado, version, plan_fecha FROM ficha WHERE id = ?').get(d.fichaId) as { estado: string; version: number; plan_fecha: string | null };
            const tipo = tipoDe.get(d.fichaId)!;
            if (tipo === 'cancelar' && f.estado !== 'cancelada') falla(paso, 'una ficha cancelada en el cierre no quedó cancelada');
            if (tipo === 'completar' && f.estado !== 'completada') falla(paso, 'una ficha completada en el cierre no quedó completada');
            if (tipo === 'delegar' && f.estado !== 'en_espera') falla(paso, 'una ficha delegada en el cierre no quedó En espera');
            if (tipo === 'reprogramar' && (f.plan_fecha === null || f.plan_fecha <= fechaC)) falla(paso, 'una ficha reprogramada en el cierre no pasó a un día posterior');
            if (tipo === 'reprogramar' && f.plan_fecha !== null && f.plan_fecha < hoyLocal(datos.ahora(), datos.zona)) falla(paso, 'una ficha reprogramada en el cierre quedó en un día que ya pasó');
          }
          if (cuenta('SELECT COUNT(*) FROM cierre_diario WHERE fecha = ?', fechaC) !== 1 || cuenta('SELECT COUNT(*) FROM cierre_avance WHERE fecha = ?', fechaC) !== 0) falla(paso, 'el cierre no guardó su foto o dejó avance sin borrar');
          if (cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'cierre' AND json_extract(despues, '$.fecha') = ?", fechaC) !== 1) falla(paso, 'el cierre no dejó su renglón en la bitácora');
        }
      }
    } else if (u > 51 && u <= 54) {
      // Crédito 70 % (H03.8): registrar y corregir meses, fijar la meta; a veces con crédito mayor que el total, meses que no existen
      // o que no han empezado, sin fuente, u objetivos fuera de 0.01 % a 100 %.
      const hoyK = hoyLocal(datos.ahora(), datos.zona), anioK = Number(hoyK.slice(0, 4)), dos = (n: number): string => String(n).padStart(2, '0');
      if (r.si(0.25)) {
        const x = ordenar(paso, 'fijarMeta', {
          anio: r.si(0.9) ? anioK : r.uno([anioK - 1, anioK + 1, 1999]),
          objetivoPb: r.si(0.9) ? r.uno([7000, 6500, 5050, 1, 10_000]) : r.uno([0, 10_001, -5]),
          ...(r.si(0.75) ? { estimadoCentavos: r.si(0.92) ? r.entero(1, 60) * 100_000_00 : r.uno([0, -100]) } : {}),
        });
        if (x.ok && (x.resultado as { cambio: boolean }).cambio) metasFijadas += 1;
      } else {
        const mes = r.si(0.85) ? `${anioK}-${dos(r.entero(1, Number(hoyK.slice(5, 7))))}` : r.uno([`${anioK}-13`, `${anioK}-00`, `${anioK + 1}-01`, `${anioK - 1}-12`]);
        const total = r.entero(0, 500_000) * 100 + (r.si(0.3) ? r.entero(0, 99) : 0);
        const versiones = cuenta('SELECT COUNT(*) FROM medicion_credito WHERE mes = ?', mes);
        const x = ordenar(paso, 'registrarMedicion', {
          mes, totalCentavos: total, creditoCentavos: r.si(0.9) ? r.entero(0, total) : total + r.entero(1, 1000), fuente: r.si(0.93) ? `Reporte ${r.uno(PALABRAS)}` : '   ',
        });
        if (x.ok) {
          const res = x.resultado as { version: number; nueva: boolean };
          if (res.version !== versiones + (res.nueva ? 1 : 0)) falla(paso, `la medición de ${mes} quedó en la versión ${res.version} y había ${versiones}`);
          if (res.nueva) { mediciones += 1; if (res.version > 1) correcciones += 1; }
        }
      }
    } else if (u > 54 && u <= 56) {
      // Vistas guardadas (H03.9): guardar, cambiar y quitar filtros con nombre; a veces sin nombre, sin filtro, repetidas,
      // con un estado o una fecha de la otra lista, o nombrando algo que no existe. Nunca tocan una ficha.
      const todasLasFichas = (): string => JSON.stringify(db.prepare('SELECT * FROM ficha ORDER BY numero').raw().all());
      const guardadas = (): string => (db.prepare("SELECT valor FROM configuracion WHERE clave = 'vistas'").pluck().get() as string | undefined) ?? '[]';
      const antesF = todasLasFichas(), antesV = guardadas(), lasVistas = JSON.parse(antesV) as { id: string; nombre: string; grupo: 'abiertas' | 'cerradas' }[];
      let rechazada: boolean;
      if (lasVistas.length > 0 && r.si(0.3)) {
        const x = ordenar(paso, 'quitarVista', { vistaId: r.si(0.9) ? r.uno(lasVistas).id : r.uuid() });
        if (x.ok) vistasQuitadas += 1;
        rechazada = !x.ok;
      } else {
        const cambiar = lasVistas.length > 0 && r.si(0.2) ? r.uno(lasVistas) : null;
        const grupo = cambiar && r.si(0.85) ? cambiar.grupo : r.si(0.7) ? 'abiertas' : 'cerradas';
        const provs = db.prepare('SELECT id FROM proveedor').pluck().all() as string[], conts = db.prepare('SELECT id FROM contacto').pluck().all() as string[];
        const filtro: Record<string, string> = {};
        if (r.si(0.5)) filtro.estado = r.si(0.88) ? r.uno([...ESTADOS_DE_FILTRO[grupo]]) : r.uno(['completada', 'lista', 'bandeja']);
        if (r.si(0.4)) filtro.fecha = r.si(0.88) ? r.uno(grupo === 'abiertas' ? ['hoy', 'atrasadas', 'proximos7', 'sin_fecha'] : ['hoy', 'ultimos7', 'ultimos30']) : r.uno(['ultimos7', 'atrasadas', 'mañana']);
        if (r.si(0.3) && provs.length > 0) filtro.proveedorId = r.si(0.9) ? r.uno(provs) : r.uuid();
        if (r.si(0.2) && conts.length > 0) filtro.personaId = r.si(0.9) ? r.uno(conts) : r.uuid();
        if (r.si(0.2)) filtro.tarea360 = r.uno(['alta_proveedor', 'programar_pago', 'sin_folio', 'sin_tarea', 'transferir_dinero']);
        if (r.si(0.2)) filtro.tipo = r.uno(['llantas', 'suspension', 'baterias', 'pinturas']);
        if (r.si(0.15)) filtro.etapa = r.uno(['credito', 'contrato', 'lista_precios', 'inventada']);
        const x = ordenar(paso, 'guardarVista', {
          ...(cambiar ? { vistaId: cambiar.id } : r.si(0.03) ? { vistaId: r.uuid() } : {}),
          nombre: r.si(0.9) ? `Vista ${r.uno(PALABRAS)} ${r.entero(1, 9)}` : r.uno(['   ', 'x'.repeat(60)]), grupo, filtro,
        });
        if (x.ok && (x.resultado as { cambio: boolean }).cambio) vistasGuardadas += 1;
        rechazada = !x.ok;
      }
      if (todasLasFichas() !== antesF) falla(paso, 'guardar o quitar una vista cambió una ficha');
      if (rechazada && guardadas() !== antesV) falla(paso, 'una vista rechazada dejó algo guardado');
    } else if (u > 56 && u <= 58) {
      // Piloto (H03.10): marcar la lista del 17.1, empezar (a veces en una fecha absurda) y anotar jornadas (a veces de un día
      // que no es del piloto, que no ha llegado o con minutos imposibles). Nunca toca una ficha.
      const todasLasFichas = (): string => JSON.stringify(db.prepare('SELECT * FROM ficha ORDER BY numero').raw().all());
      const guardado = (): string => (db.prepare("SELECT valor FROM configuracion WHERE clave = 'piloto'").pluck().get() as string | undefined) ?? '';
      const antesF = todasLasFichas(), antesP = guardado();
      const pl = datos.consultas.piloto(undefined) as EstadoDelPiloto;
      let x: { ok: boolean; codigo?: string; resultado?: unknown };
      if (r.si(0.3)) x = ordenar(paso, 'marcarRequisito', { requisito: r.si(0.95) ? r.uno([...REQUISITOS]) : 'inventado', cumplido: r.si(0.7) });
      else if (pl.inicio === null || r.si(0.12)) x = ordenar(paso, 'empezarPiloto', { inicio: r.si(0.08) ? null : r.si(0.85) ? dia(-12, 3) : r.uno([dia(-200, -40), dia(70, 300), '2027-02-30']) });
      else {
        const llegaron = pl.jornadas.filter((j) => j.llego);
        const fecha = llegaron.length > 0 && r.si(0.8) ? r.uno(llegaron).fecha : dia(-15, 15);
        x = ordenar(paso, 'anotarJornada', { fecha, ...(r.si(0.9) ? { revisionMin: r.si(0.93) ? r.entero(0, 15) : r.uno([-1, 601, 5000]) } : {}), ...(r.si(0.3) ? { nota: `Estorbó ${r.uno(PALABRAS)}` } : {}) });
      }
      if (x.ok && (x.resultado as { cambio: boolean }).cambio) cambiosDePiloto += 1;
      if (todasLasFichas() !== antesF) falla(paso, 'una orden del piloto cambió una ficha');
      if ((!x.ok || !(x.resultado as { cambio: boolean }).cambio) && guardado() !== antesP) falla(paso, 'una orden del piloto rechazada o repetida dejó algo guardado');
    } else if (u > 58 && u <= 63) {
      // Objetivos (H04.2): crear (a veces sin nombre, sin meta, con la meta igual a la partida, repetidos o con una fecha que no
      // existe), cambiar, anotar valores (a veces de mañana, de otra unidad o en uno que no se anota a mano), archivar y regresar.
      // Nunca tocan una ficha ni una medición de crédito.
      const todasLasFichas = (): string => JSON.stringify(db.prepare('SELECT * FROM ficha ORDER BY numero').raw().all());
      const medidas = (): string => JSON.stringify(db.prepare('SELECT * FROM medicion_credito ORDER BY mes, version').raw().all());
      const antesF = todasLasFichas(), antesM = medidas();
      const hoyO = hoyLocal(datos.ahora(), datos.zona), anioO = Number(hoyO.slice(0, 4));
      const losObjetivos = db.prepare('SELECT id, version, nombre, unidad, fuente, base, meta, archivado_en FROM objetivo ORDER BY rowid').all() as
        { id: string; version: number; nombre: string; unidad: 'porcentaje' | 'cantidad' | 'dinero'; fuente: string; base: number | null; meta: number | null; archivado_en: string | null }[];
      const tope = { porcentaje: 10_000, cantidad: 500, dinero: 5_000_000_00 } as const;
      const v = r.entero(1, 10);
      if (losObjetivos.length === 0 || v <= 3) {
        const unidad = r.uno(['cantidad', 'porcentaje', 'dinero'] as const);
        const x = ordenar(paso, 'crearObjetivo', {
          nombre: r.si(0.9) ? `${r.uno(['Meta', 'Objetivo', 'Reto'])} ${r.uno(PALABRAS)} ${r.entero(1, 9)}` : '   ',
          indicador: r.si(0.93) ? `Cuenta de ${r.uno(PALABRAS)}` : ' ',
          unidad, fuente: r.uno(['manual', 'manual', 'manual', 'credito', 'hitos']),
          ...(r.si(0.5) ? { razon: r.si(0.8) ? `Para ${r.uno(PALABRAS)}` : null } : {}),
          ...(r.si(0.6) ? { base: r.si(0.9) ? r.entero(0, tope[unidad]) : tope[unidad] * 1_000_000 } : {}),
          ...(r.si(0.9) ? { meta: r.si(0.92) ? r.entero(0, tope[unidad]) : r.uno([null, 10_001]) } : {}),
          corte: r.si(0.92) ? `${anioO + r.entero(0, 1)}-${String(r.entero(1, 12)).padStart(2, '0')}-${String(r.entero(1, 28)).padStart(2, '0')}` : r.uno([`${anioO}-02-30`, '1999-12-31', '2150-01-01']),
          // A veces con fecha de inicio: el primero de enero, un día cercano o, pocas veces, una que no sirve.
          ...(rQ.si(0.4) ? { inicio: rQ.si(0.88) ? (rQ.si(0.5) ? `${anioO}-01-01` : sumarDias(hoyO, -rQ.entero(0, 240))) : rQ.uno(['2027-02-30', '2160-01-01', null]) } : {}),
        });
        if (x.ok) objetivosCreados += 1;
        if (x.ok && (db.prepare('SELECT inicio FROM objetivo WHERE id = ?').pluck().get((x.resultado as { objetivoId: string }).objetivoId) as string | null) !== null) objetivosConInicio += 1;
      } else {
        // Los valores se anotan casi siempre donde sí se puede (a mano y sin archivar) y, a menudo, sobre un día que ya tiene valor: eso es corregir.
        const anotables = losObjetivos.filter((x) => x.fuente === 'manual' && x.archivado_en === null);
        const o = v > 3 && v <= 7 && anotables.length > 0 && r.si(0.85) ? r.uno(anotables) : r.uno(losObjetivos), viejo = r.si(0.08);
        if (v <= 7) {
          const lecturas = cuenta('SELECT COUNT(*) FROM lectura_objetivo WHERE objetivo_id = ?', o.id);
          const yaAnotado = db.prepare('SELECT fecha FROM lectura_objetivo WHERE objetivo_id = ? ORDER BY numero DESC LIMIT 1').pluck().get(o.id) as string | undefined;
          const x = ordenar(paso, 'registrarLectura', {
            objetivoId: r.si(0.95) ? o.id : r.uuid(), fecha: r.si(0.9) ? (yaAnotado !== undefined && r.si(0.45) ? yaAnotado : sumarDias(hoyO, r.si(0.5) ? 0 : -r.entero(0, 20))) : r.uno([sumarDias(hoyO, 1), '2027-02-30']),
            valor: r.si(0.93) ? r.entero(0, tope[o.unidad]) : 10_000_000_000_000_000, ...(r.si(0.4) ? { nota: `Según ${r.uno(PALABRAS)}` } : {}),
          });
          if (x.ok) {
            const res = x.resultado as { numero: number; nueva: boolean; corrige: boolean };
            if (res.nueva ? res.numero !== lecturas + 1 : res.numero > lecturas) falla(paso, `el valor anotado quedó con el número ${res.numero} y había ${lecturas}`);
            if (o.fuente !== 'manual' || o.archivado_en !== null) falla(paso, 'se anotó un valor en un objetivo archivado o que no se anota a mano');
            if (res.nueva) { lecturasAnotadas += 1; if (res.corrige) lecturasCorregidas += 1; }
          }
        } else if (v <= 8) {
          const x = ordenar(paso, 'editarObjetivo', {
            objetivoId: o.id, version: viejo ? o.version + 1 : o.version,
            ...(r.si(0.3) ? { nombre: r.si(0.85) ? `${r.uno(['Meta', 'Objetivo', 'Reto'])} ${r.uno(PALABRAS)} ${r.entero(1, 9)}` : ' ' } : {}),
            ...(r.si(0.5) ? { meta: r.si(0.9) ? r.entero(0, tope[o.unidad]) : o.base } : {}),
            ...(r.si(0.3) ? { base: r.si(0.8) ? r.entero(0, tope[o.unidad]) : null } : {}),
            ...(r.si(0.3) ? { corte: r.si(0.9) ? sumarDias(hoyO, r.entero(-30, 400)) : '2027-02-30' } : {}),
            ...(r.si(0.2) ? { razon: r.si(0.7) ? `Para ${r.uno(PALABRAS)}` : null } : {}),
            ...(rQ.si(0.3) ? { inicio: rQ.si(0.2) ? null : rQ.si(0.9) ? sumarDias(hoyO, rQ.entero(-300, 90)) : '2027-02-30' } : {}),
          });
          if (x.ok) {
            const res = x.resultado as { version: number; cambio: boolean };
            if (res.cambio && (db.prepare('SELECT inicio FROM objetivo WHERE id = ?').pluck().get(o.id) as string | null) !== null) objetivosConInicio += 1;
            if (res.version !== o.version + (res.cambio ? 1 : 0)) falla(paso, `el objetivo quedó en la versión ${res.version} y estaba en la ${o.version}`);
            if (viejo || o.archivado_en !== null) falla(paso, 'se cambió un objetivo archivado o con una versión que no era la suya');
            if (res.cambio) objetivosCambiados += 1;
          } else if (viejo && x.codigo !== 'CONFLICTO_VERSION' && x.codigo !== 'OBJETIVO_ARCHIVADO') falla(paso, `cambiar un objetivo con otra versión respondió ${x.codigo ?? ''}`);
        } else {
          const archivar = o.archivado_en === null ? r.si(0.85) : r.si(0.4);
          const x = ordenar(paso, 'archivarObjetivo', { objetivoId: o.id, version: viejo ? o.version + 1 : o.version, archivar });
          if (x.ok && (x.resultado as { cambio: boolean }).cambio) { if (archivar) objetivosArchivados += 1; else objetivosRegresados += 1; }
          if (x.ok && (x.resultado as { cambio: boolean }).cambio !== (archivar !== (o.archivado_en !== null))) falla(paso, 'archivar o regresar un objetivo dijo que cambió cuando no, o al revés');
        }
      }
      if (cuenta('SELECT COUNT(*) FROM objetivo') > 0 && rC.si(0.35)) {
        // La curva planeada (H06.1): se escribe (casi siempre bien: un peso por mes que suman 100 %; a veces con otra cuenta de meses,
        // sin sumar 100, en uno por hitos, archivado o con otra versión), se repite y se quita. No toca lecturas, meta ni fichas.
        const lecturasDe = (): string => JSON.stringify(db.prepare('SELECT * FROM lectura_objetivo ORDER BY objetivo_id, numero').raw().all());
        const ahoraHay = db.prepare('SELECT id, version, archivado_en FROM objetivo ORDER BY rowid').all() as { id: string; version: number; archivado_en: string | null }[];
        const o = rC.uno(ahoraHay), viejo = rC.si(0.08), antesL = lecturasDe();
        const fila = db.prepare('SELECT nombre, indicador, unidad, fuente, base, meta, anio, corte, archivado_en, creado_en, curva FROM objetivo WHERE id = ?').get(o.id) as
          { fuente: string; anio: number | null; corte: string; creado_en: string; curva: string | null; [k: string]: unknown };
        const meses = fila.fuente === 'credito' ? 12 : mesesDeUnMesAOtro(mesDeUnDia(hoyLocal(fila.creado_en, datos.zona)), mesDeUnDia(fila.corte));
        const n = rC.si(0.88) ? meses : rC.entero(1, 14);
        // Pesos al azar que suman 100 %: n − 1 cortes entre 0 y 10000.
        const cortes = Array.from({ length: Math.max(0, n - 1) }, () => rC.entero(0, 10_000)).sort((a, b) => a - b);
        const buenos = n < 1 ? [] : [...cortes, 10_000].map((c, i) => c - (i === 0 ? 0 : cortes[i - 1]!));
        const pesos = rC.si(0.12) ? null : rC.si(0.9) ? buenos : buenos.map((p, i) => (i === 0 ? Math.min(10_000, p + 1) : p));
        const x = ordenar(paso, 'fijarCurva', { objetivoId: o.id, version: viejo ? o.version + 1 : o.version, pesos: pesos !== null && pesos.length === 0 ? [10_000] : pesos });
        const despuesFila = db.prepare('SELECT nombre, indicador, unidad, fuente, base, meta, anio, corte, archivado_en, creado_en, curva FROM objetivo WHERE id = ?').get(o.id) as typeof fila;
        if (x.ok) {
          const res = x.resultado as { version: number; cambio: boolean };
          if (viejo || o.archivado_en !== null || fila.fuente === 'hitos') falla(paso, 'se escribió la curva de un objetivo archivado, por hitos o con una versión que no era la suya');
          if (pesos !== null && (pesos.length !== meses || pesos.reduce((s, p) => s + p, 0) !== 10_000)) falla(paso, `se guardó una curva de ${pesos.length} pesos que no suma 100 % o no es de ${meses} meses`);
          if (res.version !== o.version + (res.cambio ? 1 : 0) || res.cambio !== (fila.curva !== despuesFila.curva)) falla(paso, 'escribir la curva dijo que cambió cuando no, o al revés');
          if (despuesFila.curva !== (pesos === null ? null : JSON.stringify(pesos))) falla(paso, 'la curva guardada no es la que se escribió');
          if (res.cambio) { if (pesos === null) curvasQuitadas += 1; else curvasFijadas += 1; }
        } else {
          if (fila.curva !== despuesFila.curva) falla(paso, 'una curva rechazada dejó algo guardado');
          // Una lista de más de 120 pesos no pasa de la puerta (un objetivo de muchos años no lleva curva).
          const debe = pesos !== null && pesos.length > 120 ? 'ENTRADA_INVALIDA' : viejo ? 'CONFLICTO_VERSION' : o.archivado_en !== null ? 'OBJETIVO_ARCHIVADO' : fila.fuente === 'hitos' ? 'CURVA_SALE_DE_LOS_HITOS' : null;
          if (debe !== null && x.codigo !== debe) falla(paso, `escribir la curva respondió ${x.codigo ?? ''} y debía ser ${debe}`);
        }
        if (JSON.stringify({ ...fila, curva: null }) !== JSON.stringify({ ...despuesFila, curva: null })) falla(paso, 'escribir la curva cambió otro dato del objetivo');
        if (lecturasDe() !== antesL) falla(paso, 'escribir la curva cambió un valor anotado');
      }
      if (todasLasFichas() !== antesF) falla(paso, 'una orden de objetivos cambió una ficha');
      if (medidas() !== antesM) falla(paso, 'una orden de objetivos cambió una medición de crédito');
    } else if (u > 63 && u <= 67) {
      // Hitos (H04.3): definir el conjunto (a veces sin sumar 100 %, con un peso imposible, nombres repetidos, quitando uno aceptado o
      // con un id ajeno), aceptar y quitar la aceptación (a veces sin motivo o con una versión que no es). Nunca tocan una ficha.
      const todasLasFichas = (): string => JSON.stringify(db.prepare('SELECT * FROM ficha ORDER BY numero').raw().all());
      const antesF = todasLasFichas();
      const losObjetivos = db.prepare('SELECT id, version, archivado_en FROM objetivo ORDER BY rowid').all() as { id: string; version: number; archivado_en: string | null }[];
      if (losObjetivos.length > 0) {
        const o = r.uno(losObjetivos), viejo = r.si(0.08), ver = viejo ? o.version + 1 : o.version;
        const vivosDe = (): { id: string; nombre: string; peso_pb: number; aceptado_en: string | null }[] =>
          db.prepare('SELECT id, nombre, peso_pb, aceptado_en FROM hito WHERE objetivo_id = ? AND quitado_en IS NULL ORDER BY orden').all(o.id) as never;
        const vivos = vivosDe(), w = r.entero(1, 10);
        if (vivos.length === 0 || w <= 3) {
          const conservados = vivos.filter((h) => (h.aceptado_en !== null ? r.si(0.93) : r.si(0.6)));
          const n = r.si(0.07) ? 0 : Math.max(conservados.length, r.entero(1, 6)) + (r.si(0.02) ? 20 : 0);
          const partes = repartirParejo(n), rompe = r.si(0.15);
          const lista = Array.from({ length: n }, (_, i) => ({
            ...(i < conservados.length ? { id: r.si(0.97) ? conservados[i]!.id : r.uuid() } : {}),
            nombre: i < conservados.length && r.si(0.7) ? conservados[i]!.nombre : r.si(0.95) ? `Paso ${r.uno(PALABRAS)} ${i + 1}` : ' ',
            pesoPb: partes[i]! + (rompe && i === 0 ? r.uno([-1, 1, 500, -partes[i]!]) : 0),
            ...(r.si(0.4) ? { fecha: dia(-10, 60) } : {}),
          }));
          const x = ordenar(paso, 'guardarHitos', { objetivoId: o.id, version: ver, hitos: r.si(0.1) ? [...lista].reverse() : lista });
          if (x.ok) {
            const res = x.resultado as { version: number; cambio: boolean; avancePb: number | null }, quedan = vivosDe();
            if (viejo || o.archivado_en !== null) falla(paso, 'se guardaron hitos en un objetivo archivado o con una versión que no era la suya');
            if (res.version !== o.version + (res.cambio ? 1 : 0)) falla(paso, `guardar hitos dejó al objetivo en la versión ${res.version} y estaba en la ${o.version}`);
            if (quedan.length !== n || (n > 0 && quedan.reduce((s, h) => s + h.peso_pb, 0) !== 10_000)) falla(paso, 'después de guardar, los hitos no son los pedidos o no suman 100 %');
            if (vivos.some((h) => h.aceptado_en !== null && !quedan.some((q) => q.id === h.id && q.aceptado_en === h.aceptado_en))) falla(paso, 'guardar hitos quitó o cambió la aceptación de uno ya aceptado');
            if (res.cambio) hitosGuardados += 1;
          }
        } else {
          const h = r.uno(vivos), aceptar = h.aceptado_en === null ? r.si(0.9) : r.si(0.3);
          const x = aceptar
            ? ordenar(paso, 'aceptarHito', { hitoId: r.si(0.95) ? h.id : r.uuid(), version: ver, ...(r.si(0.4) ? { nota: `Con ${r.uno(PALABRAS)}` } : {}) })
            : ordenar(paso, 'reabrirHito', { hitoId: h.id, version: ver, motivo: r.si(0.85) ? `Faltó ${r.uno(PALABRAS)}` : '   ' });
          if (x.ok) {
            const res = x.resultado as { version: number; cambio: boolean; avancePb: number | null };
            if (viejo || o.archivado_en !== null) falla(paso, 'se aceptó o reabrió un hito de un objetivo archivado o con una versión que no era la suya');
            if (res.cambio !== (aceptar === (h.aceptado_en === null))) falla(paso, 'aceptar o reabrir un hito dijo que cambió cuando no, o al revés');
            if (res.avancePb !== vivosDe().reduce((s, q) => s + (q.aceptado_en !== null ? q.peso_pb : 0), 0)) falla(paso, `el avance por hitos que respondió la orden (${String(res.avancePb)}) no es la suma de los aceptados`);
            if (res.cambio) { if (aceptar) hitosAceptados += 1; else hitosReabiertos += 1; }
          }
        }
      }
      if (todasLasFichas() !== antesF) falla(paso, 'una orden de hitos cambió una ficha');
    } else if (u > 67 && u <= 72) {
      // Proyectos y vínculos (H04.4): crear (a veces sin nombre, con fechas al revés o con un objetivo que no existe), cambiar,
      // pausar, terminar, cancelar y reabrir (a veces sin motivo o con una versión vieja); vincular y desvincular fichas
      // (a veces a algo que no existe, que está cerrado o dos veces). Nada de esto cambia una ficha.
      const todasLasFichas = (): string => JSON.stringify(db.prepare('SELECT * FROM ficha ORDER BY numero').raw().all());
      const antesF = todasLasFichas();
      const proys = db.prepare('SELECT id, version, situacion FROM proyecto ORDER BY rowid').all() as { id: string; version: number; situacion: string }[];
      const objs = db.prepare('SELECT id, archivado_en FROM objetivo ORDER BY rowid').all() as { id: string; archivado_en: string | null }[];
      const w = r.entero(1, 10);
      if (proys.length === 0 || w <= 2) {
        const x = ordenar(paso, 'crearProyecto', {
          nombre: r.si(0.93) ? `Proyecto ${r.uno(PALABRAS)} ${r.entero(1, 60)}` : '  ',
          ...(r.si(0.5) ? { resultado: `Que quede ${r.uno(PALABRAS)}` } : {}), ...(r.si(0.3) ? { alcance: `Solo ${r.uno(PALABRAS)}` } : {}),
          ...(r.si(0.4) ? { inicio: dia(-20, 10) } : {}), ...(r.si(0.4) ? { fin: dia(-12, 60) } : {}),
          ...(objs.length > 0 && r.si(0.55) ? { objetivoId: r.si(0.95) ? r.uno(objs).id : r.uuid() } : {}),
        });
        if (x.ok) proyectosCreados += 1;
      } else if (w <= 5) {
        const p = r.uno(proys), viejo = r.si(0.08), ver = viejo ? p.version + 1 : p.version;
        const cerrado = p.situacion === 'terminado' || p.situacion === 'cancelado';
        if (r.si(0.4)) {
          const x = ordenar(paso, 'editarProyecto', {
            proyectoId: r.si(0.97) ? p.id : r.uuid(), version: ver, ...(r.si(0.5) ? { nombre: `Proyecto ${r.uno(PALABRAS)} ${r.entero(1, 60)}` } : {}),
            ...(r.si(0.4) ? { fin: r.si(0.2) ? null : dia(-12, 60) } : {}), ...(r.si(0.3) ? { resultado: r.si(0.2) ? null : `Que quede ${r.uno(PALABRAS)}` } : {}),
            ...(r.si(0.3) ? { objetivoId: objs.length > 0 && r.si(0.8) ? r.uno(objs).id : null } : {}),
          });
          if (x.ok) {
            const res = x.resultado as { version: number; cambio: boolean };
            if (viejo || cerrado) falla(paso, 'se editó un proyecto cerrado o con una versión que no era la suya');
            if (res.version !== p.version + (res.cambio ? 1 : 0)) falla(paso, `editar un proyecto lo dejó en la versión ${res.version} y estaba en la ${p.version}`);
            if (res.cambio) proyectosCambiados += 1;
          }
        } else {
          const destino = r.uno(['activo', 'en_pausa', 'terminado', 'cancelado', 'terminado']), conMotivo = r.si(0.85);
          const x = ordenar(paso, 'cambiarSituacionDeProyecto', { proyectoId: p.id, version: ver, situacion: destino, ...(conMotivo ? { motivo: `Porque ${r.uno(PALABRAS)}` } : {}) });
          if (x.ok) {
            const res = x.resultado as { version: number; cambio: boolean };
            if (viejo) falla(paso, 'se cambió la situación de un proyecto con una versión que no era la suya');
            if (res.cambio !== (destino !== p.situacion)) falla(paso, 'cambiar la situación de un proyecto dijo que cambió cuando no, o al revés');
            if (res.cambio && !conMotivo && (destino === 'en_pausa' || destino === 'cancelado')) falla(paso, 'un proyecto se pausó o se canceló sin motivo');
            if ((db.prepare('SELECT situacion FROM proyecto WHERE id = ?').pluck().get(p.id) as string) !== destino) falla(paso, 'la situación del proyecto no quedó como se pidió');
            if (res.cambio) situacionesDeProyecto += 1;
          }
        }
      } else if (lista.length > 0) {
        const vivos = db.prepare('SELECT ficha_id, objetivo_id, hito_id, proyecto_id FROM vinculo_plan WHERE quitado_en IS NULL').all() as { ficha_id: string; objetivo_id: string | null; hito_id: string | null; proyecto_id: string | null }[];
        const destinoDe = (v: { objetivo_id: string | null; hito_id: string | null; proyecto_id: string | null }): { tipo: string; id: string } =>
          (v.proyecto_id ? { tipo: 'proyecto', id: v.proyecto_id } : v.hito_id ? { tipo: 'hito', id: v.hito_id } : { tipo: 'objetivo', id: v.objetivo_id! });
        if (vivos.length > 0 && r.si(0.28)) {
          const v = r.uno(vivos), antes = cuenta('SELECT COUNT(*) FROM vinculo_plan WHERE quitado_en IS NULL');
          const x = ordenar(paso, 'desvincularFicha', { fichaId: v.ficha_id, destino: destinoDe(v) });
          // Un hito quitado ya no se encuentra: su vínculo se queda como estaba.
          if (x.ok && (x.resultado as { cambio: boolean }).cambio) { vinculosQuitados += 1; if (cuenta('SELECT COUNT(*) FROM vinculo_plan WHERE quitado_en IS NULL') !== antes - 1) falla(paso, 'quitar un vínculo no quitó exactamente uno'); }
        } else {
          const hitos = db.prepare('SELECT id FROM hito WHERE quitado_en IS NULL').pluck().all() as string[];
          // Casi siempre repite una ficha que ya tiene vínculos: así una misma ficha llega por varios caminos.
          const fichaId = vivos.length > 0 && r.si(0.55) ? r.uno(vivos).ficha_id : r.si(0.97) ? r.uno(lista).id : r.uuid();
          const tipo = r.uno(['proyecto', 'proyecto', 'objetivo', 'hito', 'hito']);
          const id = r.si(0.04) ? r.uuid() : tipo === 'proyecto' ? (proys.length > 0 ? r.uno(proys).id : r.uuid()) : tipo === 'objetivo' ? (objs.length > 0 ? r.uno(objs).id : r.uuid()) : (hitos.length > 0 ? r.uno(hitos) : r.uuid());
          const antes = cuenta('SELECT COUNT(*) FROM vinculo_plan');
          const x = ordenar(paso, 'vincularFicha', { fichaId, destino: { tipo, id } });
          const nuevos = cuenta('SELECT COUNT(*) FROM vinculo_plan') - antes;
          if (x.ok && nuevos !== ((x.resultado as { cambio: boolean }).cambio ? 1 : 0)) falla(paso, 'vincular dijo una cosa y escribió otra');
          if (!x.ok && nuevos !== 0) falla(paso, 'un vínculo rechazado dejó un renglón');
          if (x.ok && (x.resultado as { cambio: boolean }).cambio) vinculosPuestos += 1;
        }
      }
      if (todasLasFichas() !== antesF) falla(paso, 'una orden de proyectos o de vínculos cambió una ficha');
    } else if (u > 72 && u <= 75) {
      // Decisiones (H04.5): registrar (a veces sin un texto, con fechas que no se pueden o ligada a algo que no existe), cambiar
      // (a veces el día de evaluar, a veces una ya evaluada o con versión vieja) y evaluar (a veces sin decir qué se aprendió).
      const decs = db.prepare('SELECT id, version, evaluada_en, ficha_id FROM decision ORDER BY rowid').all() as { id: string; version: number; evaluada_en: string | null; ficha_id: string }[];
      const objs = db.prepare('SELECT id FROM objetivo ORDER BY rowid').pluck().all() as string[], proys = db.prepare('SELECT id FROM proyecto ORDER BY rowid').pluck().all() as string[];
      const fichasAntes = cuenta('SELECT COUNT(*) FROM ficha'), revisionesAntes = cuenta('SELECT COUNT(*) FROM revision'), decisionesAntes = cuenta('SELECT COUNT(*) FROM decision');
      const textoDe = (que: string): string => `${que} ${r.uno(PALABRAS)} ${r.entero(1, 99)}`;
      const w = r.entero(1, 10);
      if (decs.length === 0 || w <= 4) {
        const evaluarEl = dia(-3, 45);
        const x = ordenar(paso, 'registrarDecision', {
          problema: r.si(0.94) ? textoDe('Problema') : '  ', decision: r.si(0.95) ? textoDe('Decidir') : '', razon: r.si(0.95) ? textoDe('Porque') : ' ',
          ...(r.si(0.4) ? { alternativas: textoDe('O bien') } : {}), ...(r.si(0.3) ? { resultadoEsperado: textoDe('Que pase') } : {}),
          ...(r.si(0.3) ? { tomadaEl: dia(-25, 2) } : {}), evaluarEl,
          ...(objs.length > 0 && r.si(0.3) ? { objetivoId: r.si(0.93) ? r.uno(objs) : r.uuid() } : {}), ...(proys.length > 0 && r.si(0.3) ? { proyectoId: r.si(0.93) ? r.uno(proys) : r.uuid() } : {}),
          ...(lista.length > 0 && r.si(0.3) ? { sobreFichaId: r.si(0.93) ? r.uno(lista).id : r.uuid() } : {}),
        });
        const nuevas = [cuenta('SELECT COUNT(*) FROM decision') - decisionesAntes, cuenta('SELECT COUNT(*) FROM ficha') - fichasAntes, cuenta('SELECT COUNT(*) FROM revision') - revisionesAntes];
        if (x.ok) {
          decisionesRegistradas += 1;
          if (nuevas.join() !== '1,1,1') falla(paso, `registrar una decisión creó ${nuevas.join()} (decisión, ficha, revisión) y debía crear 1,1,1`);
          const rec = db.prepare(`SELECT f.estado, f.plan_fecha, (SELECT COUNT(*) FROM revision v WHERE v.ficha_id = f.id AND v.motivo = 'manual' AND v.estado = 'activa') AS activas
            FROM ficha f WHERE f.id = ?`).get((x.resultado as { fichaId: string }).fichaId) as { estado: string; plan_fecha: string | null; activas: number } | undefined;
          if (!rec || rec.estado !== 'lista' || rec.plan_fecha !== evaluarEl || rec.activas !== 1) falla(paso, `el recordatorio de la decisión nació mal: ${JSON.stringify(rec)}`);
        } else if (nuevas.join() !== '0,0,0') falla(paso, `una decisión rechazada dejó ${nuevas.join()} (decisión, ficha, revisión)`);
      } else if (w <= 7) {
        const d = r.uno(decs), viejo = r.si(0.08);
        const x = ordenar(paso, 'editarDecision', {
          decisionId: r.si(0.97) ? d.id : r.uuid(), version: viejo ? d.version + 1 : d.version, ...(r.si(0.5) ? { evaluarEl: dia(-3, 55) } : {}),
          ...(r.si(0.4) ? { decision: r.si(0.95) ? textoDe('Decidir') : ' ' } : {}), ...(r.si(0.3) ? { razon: textoDe('Porque') } : {}), ...(r.si(0.2) ? { alternativas: r.si(0.3) ? null : textoDe('O bien') } : {}),
          ...(r.si(0.2) ? { proyectoId: proys.length > 0 && r.si(0.7) ? r.uno(proys) : null } : {}),
        });
        if (x.ok) {
          const res = x.resultado as { version: number; cambio: boolean };
          if (viejo || d.evaluada_en !== null) falla(paso, 'se cambió una decisión ya evaluada o con una versión que no era la suya');
          if (res.version !== d.version + (res.cambio ? 1 : 0)) falla(paso, `cambiar una decisión la dejó en la versión ${res.version} y estaba en la ${d.version}`);
          if (res.cambio) decisionesCambiadas += 1;
        } else if (cuenta('SELECT COUNT(*) FROM ficha') !== fichasAntes) falla(paso, 'un cambio rechazado a una decisión creó una ficha');
      } else {
        const d = r.uno(decs), viejo = r.si(0.08);
        const x = ordenar(paso, 'evaluarDecision', { decisionId: d.id, version: viejo ? d.version + 1 : d.version, valoracion: r.uno(['funciono', 'a_medias', 'no_funciono']), aprendizaje: r.si(0.9) ? textoDe('Aprendí') : '  ' });
        if (x.ok) {
          if (viejo || d.evaluada_en !== null) falla(paso, 'se evaluó una decisión ya evaluada o con una versión que no era la suya');
          decisionesEvaluadas += 1;
          const estado = db.prepare('SELECT estado FROM ficha WHERE id = ?').pluck().get(d.ficha_id) as string;
          if ((x.resultado as { fichaCerrada: boolean }).fichaCerrada && estado !== 'completada') falla(paso, `evaluar dijo que cerró el recordatorio y quedó ${estado}`);
        }
        if (cuenta('SELECT COUNT(*) FROM ficha') !== fichasAntes) falla(paso, 'evaluar una decisión creó una ficha');
      }
    } else if (u > 75 && u <= 77) {
      // Resumen semanal (H04.6): armar el de esta semana o el de una pasada (a veces una que no ha empezado o un día que no existe)
      // y editarlo: corregir, quitar, voltear y agregar renglones (a veces uno vacío, repetido, una versión vieja o una ficha que no existe).
      const sinInformes = (): string => huellaDe(tablas().filter((t) => !NO_SON_DATOS.has(t) && t !== 'informe'));
      const eventosDeFichas = (): number => cuenta('SELECT COUNT(*) FROM evento WHERE ficha_id IS NOT NULL');
      type FilaI = { id: string; periodo: string; version: number; corte: string; origen: string; contenido: string };
      const informes = db.prepare("SELECT id, periodo, version, corte, origen, contenido FROM informe WHERE tipo = 'semanal' ORDER BY rowid").all() as FilaI[];
      const antesR = sinInformes(), eventosR = eventosDeFichas(), hoyR = hoyLocal(datos.ahora(), datos.zona);
      const ultima = (periodo: string): number => Math.max(0, ...informes.filter((i) => i.periodo === periodo).map((i) => i.version));
      if (informes.length === 0 || r.si(0.45)) {
        const semana = r.si(0.5) ? undefined : dia(-25, 9);
        const x = ordenar(paso, 'generarResumen', semana === undefined ? {} : { semana });
        if (x.ok) {
          const res = x.resultado as { informeId: string; periodo: string; version: number; cambio: boolean };
          const fila = db.prepare('SELECT id, periodo, version, corte, origen, contenido FROM informe WHERE id = ?').get(res.informeId) as FilaI | undefined;
          if (res.periodo !== lunesDe(semana ?? hoyR) || res.periodo > lunesDe(hoyR)) falla(paso, `se pidió el resumen de ${semana ?? hoyR} y se armó el de la semana ${res.periodo}`);
          if (!res.cambio) {
            // Los datos siguen igual que en la versión más nueva: no se guarda otra idéntica y contesta esa misma.
            resumenesSinCambio += 1;
            if (cuenta("SELECT COUNT(*) FROM informe WHERE tipo = 'semanal'") !== informes.length || res.version !== ultima(res.periodo) || !fila || fila.version !== res.version) falla(paso, 'volver a leer sin cambios guardó otra versión o contestó una que no es la más nueva');
          } else {
            resumenesArmados += 1;
            if (!fila || fila.corte !== datos.ahora() || fila.origen !== 'generado' || fila.periodo !== res.periodo) falla(paso, `el resumen armado quedó mal guardado: ${JSON.stringify(fila).slice(0, 200)}`);
            if (res.version !== ultima(res.periodo) + 1) falla(paso, `el resumen de ${res.periodo} quedó en la versión ${res.version} y la última era la ${ultima(res.periodo)}`);
          }
          // Cada renglón sale de una ficha que existe y que está como el renglón dice; los logros se cerraron dentro de esa semana.
          const c = JSON.parse(fila!.contenido) as ContenidoDeResumen;
          const desde = inicioDelDia(c.lunes, datos.zona), hasta = inicioDelDia(sumarDias(c.domingo, 1), datos.zona);
          const terminadaR = datos.ahora() >= hasta, referenciaR = terminadaR ? hasta : datos.ahora();
          // «informes» es la lista de antes de este paso. Si se guardó una versión, se compara con la que era la más nueva. Si no hubo
          // cambios, la que contesta ES la más nueva: sus renglones a mano pueden venir de una edición, y no hay nada nuevo que comparar.
          const anteriorR = informes.filter((y) => y.periodo === res.periodo).at(-1);
          const aManoAntes = anteriorR === undefined ? [] : SECCIONES_DE_RESUMEN.flatMap((s) => (JSON.parse(anteriorR.contenido) as ContenidoDeResumen).secciones[s].filter((g) => g.de === 'mano').map((g) => g.id));
          for (const s of SECCIONES_DE_RESUMEN) for (const g of c.secciones[s]) {
            if (g.de === 'mano') { if (!aManoAntes.includes(g.id)) falla(paso, 'al armar el resumen apareció un renglón «a mano» que nadie escribió'); continue; }
            if (g.de !== 'programa' || g.clase === null || SECCION_DE_CLASE[g.clase] !== s) falla(paso, `el renglón «${g.texto.slice(0, 40)}» cayó en ${s} siendo ${g.clase}`);
            const fi = g.fichaId === null ? undefined : db.prepare('SELECT numero, estado, cerrada_en, limite_tipo, limite_vigente FROM ficha WHERE id = ?').get(g.fichaId) as { numero: number; estado: string; cerrada_en: string | null; limite_tipo: 'dia' | 'instante' | null; limite_vigente: string | null } | undefined;
            if (!fi || fi.numero !== g.numero) { falla(paso, `un renglón del resumen (${g.clase}) no apunta a una ficha que exista`); continue; }
            const bien = g.clase === 'completada' ? fi.estado === 'completada' && fi.cerrada_en! >= desde && fi.cerrada_en! < hasta
              : g.clase === 'cancelada' ? fi.estado === 'cancelada' && fi.cerrada_en! >= desde && fi.cerrada_en! < hasta
              // Vencida: sigue abierta y su límite ya había pasado al terminar esa semana (o ahora, si la semana sigue).
              : g.clase === 'vencida' ? !['completada', 'cancelada'].includes(fi.estado) && fi.limite_vigente !== null
                && (fi.limite_tipo === 'dia' ? fi.limite_vigente < hoyLocal(referenciaR, datos.zona) : fi.limite_vigente < referenciaR)
              : g.clase === 'bloqueada' ? fi.estado === 'bloqueada' : g.clase === 'por_validar' ? fi.estado === 'por_validar' : g.decisionId !== null;
            if (!bien) falla(paso, `el resumen puso como ${g.clase} la ficha ${fi.numero}, que está ${fi.estado}`);
          }
          // Lo escrito a mano tiene su lugar asegurado: del programa caben los que dejan libres hasta el tope de 60.
          const delPrograma = (s: 'logros' | 'bloqueos'): number => c.secciones[s].filter((g) => g.de === 'programa').length;
          const aMano = (s: 'logros' | 'bloqueos'): number => c.secciones[s].filter((g) => g.de === 'mano').length;
          if (delPrograma('logros') !== Math.min(60 - aMano('logros'), c.cifras.completadas) || delPrograma('bloqueos') !== Math.min(60 - aMano('bloqueos'), c.cifras.bloqueadas)) falla(paso, 'los renglones del resumen no coinciden con lo que contó');
          for (const s of SECCIONES_DE_RESUMEN) for (const id of (anteriorR === undefined ? [] : (JSON.parse(anteriorR.contenido) as ContenidoDeResumen).secciones[s].filter((g) => g.de === 'mano').map((g) => g.id))) {
            if (!c.secciones[s].some((g) => g.id === id)) falla(paso, 'al volver a leer los datos se perdió un renglón escrito a mano');
          }
          if (c.cifras.completadas !== cuenta("SELECT COUNT(*) FROM ficha WHERE estado = 'completada' AND cerrada_en >= ? AND cerrada_en < ?", desde, hasta)) falla(paso, 'el resumen contó mal lo completado en la semana');
          // Lo detenido: en la semana en curso, todo lo que está detenido ahora; en una que ya terminó, solo lo que ya lo estaba.
          const detenidas = cuenta("SELECT COUNT(*) FROM ficha WHERE estado = 'bloqueada' AND archivada_en IS NULL");
          if (terminadaR ? c.cifras.bloqueadas > detenidas : c.cifras.bloqueadas !== detenidas) falla(paso, 'el resumen contó mal lo detenido');
        } else if (cuenta("SELECT COUNT(*) FROM informe WHERE tipo = 'semanal'") !== informes.length) falla(paso, 'un resumen rechazado dejó una versión');
      } else {
        const i = r.si(0.8) ? informes.filter((y) => y.version === ultima(y.periodo)).at(-1)! : r.uno(informes), c = JSON.parse(i.contenido) as ContenidoDeResumen;
        const esLaNueva = i.version === ultima(i.periodo);
        const secciones: Record<string, { id: string; texto: string; fichaNumero?: number | null }[]> = {};
        for (const s of SECCIONES_DE_RESUMEN) {
          let filas: { id: string; texto: string; fichaNumero?: number | null }[] = c.secciones[s].filter(() => r.si(0.85)).map((g) => ({ id: g.id, texto: r.si(0.2) ? `${r.uno(PALABRAS)} ${r.entero(1, 99)}` : g.texto }));
          if (r.si(0.25)) filas = filas.reverse();
          if (r.si(0.35)) filas.push({ id: `mano:${r.uuid()}`, texto: r.si(0.93) ? `A mano ${r.uno(PALABRAS)}` : '  ', ...(r.si(0.5) ? { fichaNumero: lista.length > 0 && r.si(0.9) ? r.uno(lista).numero : 9_999_999 } : {}) });
          if (filas.length > 0 && r.si(0.04)) filas.push({ ...filas[0]! });
          secciones[s] = filas;
        }
        const x = ordenar(paso, 'editarResumen', { informeId: r.si(0.96) ? i.id : r.uuid(), secciones, ...(r.si(0.4) ? { nota: r.si(0.7) ? `Nota ${r.uno(PALABRAS)}` : null } : {}) });
        const ahoraHay = cuenta("SELECT COUNT(*) FROM informe WHERE tipo = 'semanal'");
        if (x.ok) {
          const res = x.resultado as { informeId: string; periodo: string; version: number; cambio: boolean };
          if (!esLaNueva) falla(paso, 'se editó una versión del resumen que no era la más nueva');
          if (res.cambio) {
            resumenesEditados += 1;
            const fila = db.prepare('SELECT id, periodo, version, corte, origen, contenido FROM informe WHERE id = ?').get(res.informeId) as FilaI | undefined;
            if (!fila || fila.version !== i.version + 1 || fila.corte !== i.corte || fila.origen !== 'editado' || fila.periodo !== i.periodo || ahoraHay !== informes.length + 1) falla(paso, 'la versión editada del resumen quedó mal guardada');
            const n = JSON.parse(fila!.contenido) as ContenidoDeResumen;
            if (JSON.stringify(n.cifras) !== JSON.stringify(c.cifras) || n.lunes !== c.lunes) falla(paso, 'editar el resumen cambió lo que se había contado');
            if (JSON.stringify(SECCIONES_DE_RESUMEN.map((s) => n.secciones[s].map((g) => g.id))) !== JSON.stringify(SECCIONES_DE_RESUMEN.map((s) => secciones[s]!.map((g) => g.id)))) falla(paso, 'el resumen editado no quedó con los renglones que se pidieron');
            if (SECCIONES_DE_RESUMEN.some((s) => n.secciones[s].some((g) => g.texto.trim() === '' || (g.id.startsWith('mano:') && g.de !== 'mano')))) falla(paso, 'el resumen editado guardó un renglón vacío o disfrazó uno escrito a mano');
          } else if (res.version !== i.version || ahoraHay !== informes.length) falla(paso, 'guardar el resumen sin cambios creó una versión');
        } else if (ahoraHay !== informes.length) falla(paso, 'una edición rechazada del resumen dejó una versión');
      }
      // «Editarlo no cambia los datos»: ninguna tabla, fuera de la de los resúmenes, se movió; ni el historial de ninguna ficha.
      if (sinInformes() !== antesR) falla(paso, 'una orden del resumen semanal cambió algún dato');
      if (eventosDeFichas() !== eventosR) falla(paso, 'una orden del resumen semanal escribió en el historial de una ficha');
    } else if (u > 42 && u <= 46) {
      // Tres resultados (H03.6): elegir, ordenar, cambiar y quitar; a veces cuatro, repetidos, cerrados, sin clasificar o de un día que ya pasó.
      const hoyP = hoyLocal(datos.ahora(), datos.zona), fechaP = r.si(0.12) ? dia(-2, 3) : hoyP;
      const actuales = db.prepare('SELECT ficha_id FROM prioridad_dia WHERE fecha = ? ORDER BY orden').pluck().all(fechaP) as string[];
      const todasLasFichas = (): string => JSON.stringify(db.prepare('SELECT * FROM ficha ORDER BY numero').raw().all());
      const antes = todasLasFichas(), q = r.entero(1, 10);
      const nueva = q <= 4 && abiertas.length > 0 ? [...actuales, r.uno(abiertas).id]
        : q <= 6 && actuales.length > 1 ? moverResultado(actuales, r.entero(0, actuales.length - 1), r.si(0.5) ? 1 : -1)
        : q <= 8 && actuales.length > 0 ? actuales.filter((_, i) => i !== r.entero(0, actuales.length - 1))
        : q === 9 && lista.length > 0 ? ponerResultado(actuales, r.entero(1, 3), r.uno(lista).id)
        : Array.from({ length: r.entero(0, 4) }, () => (lista.length === 0 || r.si(0.1) ? r.uuid() : r.uno(lista).id));
      const x = ordenar(paso, 'fijarPrioridades', { fecha: fechaP, fichas: nueva });
      if (todasLasFichas() !== antes) falla(paso, 'fijar los resultados del día cambió una ficha');
      const quedo = JSON.stringify(db.prepare('SELECT ficha_id FROM prioridad_dia WHERE fecha = ? ORDER BY orden').pluck().all(fechaP));
      if (x.ok && quedo !== JSON.stringify(nueva)) falla(paso, 'los resultados del día no quedaron como se pidieron');
      if (!x.ok && quedo !== JSON.stringify(actuales)) falla(paso, 'un cambio de resultados rechazado dejó algo');
      if (x.ok && fechaP < hoyP) falla(paso, 'se cambiaron los resultados de un día que ya pasó');
      if (x.ok && quedo !== JSON.stringify(actuales) && cuenta('SELECT COUNT(*) FROM cierre_diario WHERE fecha = ?', fechaP) > 0) falla(paso, 'se cambiaron los resultados de un día ya cerrado');
    } else if (u > 32 && u <= 36) {
      // Rutinas (H03.4): crear, editar las futuras, terminar y generar (a veces fuera de los 7 dias, o sin lo que la frecuencia exige).
      const series = db.prepare('SELECT id, activa FROM serie ORDER BY rowid').all() as { id: string; activa: number }[];
      const regla = (): Record<string, unknown> => ({
        titulo: r.si(0.04) ? '   ' : `Rutina ${r.uno(PALABRAS)}`,
        frecuencia: r.uno(['diaria', 'semanal', 'mensual', ...(r.si(0.05) ? ['anual'] : [])]),
        ...(r.si(0.85) ? { diasSemana: Array.from({ length: r.entero(0, 4) }, () => r.entero(1, 7)) } : {}),
        ...(r.si(0.85) ? { diaMes: r.si(0.4) ? r.entero(28, 31) : r.entero(1, 31) } : {}),
        ...(r.si(0.3) ? { termina: dia(-1, 40) } : {}),
        ...(r.si(0.5) ? { inhabil: r.uno(['respetar', 'anterior', 'siguiente']) } : {}),
      });
      const una = (): string => (series.length > 0 && r.si(0.92) ? r.uno(series).id : r.uuid());
      if (series.length === 0 || (series.length < 8 && r.si(0.45))) {
        const antes = cuenta('SELECT COUNT(*) FROM ficha');
        const x = ordenar(paso, 'crearSerie', { ...regla(), inicia: dia(-3, 12) });
        const creadas = cuenta('SELECT COUNT(*) FROM ficha') - antes;
        if (x.ok && creadas !== (x.resultado as { creadas: number }).creadas) falla(paso, `crear una rutina dijo ${(x.resultado as { creadas: number }).creadas} fichas y nacieron ${creadas}`);
        if (!x.ok && creadas !== 0) falla(paso, 'una rutina rechazada dejó fichas');
      } else if (r.si(0.5)) ordenar(paso, 'editarSerie', { serieId: una(), ...regla(), motivo: 'La rutina cambió' });
      else if (r.si(0.4)) ordenar(paso, 'terminarSerie', { serieId: una(), motivo: 'La rutina terminó' });
      else ordenar(paso, 'generarOcurrencias', r.si(0.5) ? {} : { hasta: dia(-2, 10) });
    } else if (u > 77 && u <= 82) {
      // Registro de tiempo (H05.3): iniciar, detener, anotar, corregir y anular; a veces con versión vieja, horas al revés,
      // en el futuro, de más de 16 horas, sobre una ficha cerrada o que no existe, o sobre un tramo ya anulado.
      const regs = db.prepare('SELECT * FROM registro_tiempo ORDER BY rowid').all() as FilaTiempo[];
      const corre = regs.find((x) => x.fin === null) ?? null;
      const categoria = r.uno(['trabajo', 'trabajo', 'reunion', 'imprevisto', 'otro']);
      const deFicha = lista.length > 0 && r.si(0.6) ? { fichaId: r.si(0.04) ? r.uuid() : r.uno(r.si(0.85) && abiertas.length > 0 ? abiertas : lista).id } : {};
      const nota = r.si(0.3) ? { nota: texto().slice(0, 200) } : {};
      const versionT = (x: FilaTiempo): number => (r.si(0.06) ? Math.max(1, x.version - 1) : x.version);
      const leer = (id: string): FilaTiempo => db.prepare('SELECT * FROM registro_tiempo WHERE id = ?').get(id) as FilaTiempo;
      const ahoraMinuto = alMinuto(datos.ahora()), q = r.entero(1, 10);
      if (q <= 3) {
        const x = ordenar(paso, 'iniciarTiempo', { categoria, ...deFicha, ...nota });
        if (x.ok) {
          tiemposIniciados += 1;
          const res = x.resultado as ResultadoTiempo, nuevo = leer(res.registroId);
          const recien = (db.prepare('SELECT fin FROM registro_tiempo WHERE anulado_en IS NULL AND fin IS NOT NULL AND id <> ?').pluck().all(nuevo.id) as string[])
            .filter((f) => f > ahoraMinuto && f <= sumarMinutos(ahoraMinuto, 2)).sort().at(-1);
          if (recien) relojesSeguidos += 1;
          if (nuevo.inicio !== (recien ?? ahoraMinuto) || nuevo.fin !== null || nuevo.origen !== 'reloj' || nuevo.version !== 1) falla(paso, `el reloj nuevo quedó ${JSON.stringify(nuevo)}`);
          if (res.traslapeMin !== 0 && recien) falla(paso, 'un reloj iniciado justo después de otro dice encimarse');
          if ((res.detenidoId ?? null) !== (corre?.id ?? null)) falla(paso, 'iniciar el reloj no dijo cuál detuvo');
          if (corre && (leer(corre.id).fin === null || leer(corre.id).fin! <= corre.inicio)) falla(paso, 'el reloj anterior no quedó detenido al iniciar otro');
          if (nuevo.ficha_id && CERRADOS.includes((db.prepare('SELECT estado FROM ficha WHERE id = ?').pluck().get(nuevo.ficha_id)) as never)) falla(paso, 'se inició el reloj en una ficha cerrada');
        } else if (x.codigo === 'TIEMPO_OLVIDADO' && (!corre || minutosEntre(corre.inicio, ahoraMinuto) <= TOPE_DE_UN_TRAMO_MIN)) falla(paso, 'se dijo «reloj olvidado» sin que hubiera uno de más de 16 horas');
      } else if (q <= 5) {
        const cual = corre && r.si(0.85) ? corre : regs.length > 0 ? r.uno(regs) : null;
        if (cual) {
          const olvidado = cual.fin === null && minutosEntre(cual.inicio, ahoraMinuto) > TOPE_DE_UN_TRAMO_MIN;
          const conFin = olvidado ? r.si(0.8) : r.si(0.15);
          const x = ordenar(paso, 'detenerTiempo', { registroId: cual.id, version: versionT(cual), ...(conFin ? { fin: { dia: r.si(0.7) ? cual.fecha : dia(-2, 1), hora: hora() } } : {}) });
          if (x.ok) {
            tiemposDetenidos += 1;
            const ya = leer(cual.id);
            if (cual.fin !== null || cual.anulado_en !== null) falla(paso, 'se detuvo un reloj que no corría');
            if (ya.fin === null || ya.version !== cual.version + 1 || (x.resultado as ResultadoTiempo).minutos !== minutosEntre(ya.inicio, ya.fin)) falla(paso, `el reloj detenido quedó ${JSON.stringify(ya)}`);
            if (ya.fin !== null && ya.fin > sumarMinutos(ahoraMinuto, 1)) falla(paso, 'un reloj se detuvo en el futuro');
            if (!conFin && olvidado) falla(paso, 'un reloj olvidado se detuvo «ahora», con más de 16 horas');
          }
        }
      } else if (q <= 7) {
        let d = dia(-3, 1), desde = hora(), hasta = r.si(0.7) ? `${String(Math.min(23, Number(desde.slice(0, 2)) + r.entero(0, 3))).padStart(2, '0')}:${r.uno(['10', '20', '40', '50'])}` : hora();
        // A propósito: a veces el tramo cae encima de otro que ya existe (el mismo día, o en la madrugada del día siguiente
        // si aquel pasó de la medianoche), y a veces termina justo a la medianoche.
        const terminados = regs.filter((y) => y.anulado_en === null && y.fin !== null), suerte = rT.entero(1, 10);
        if (suerte <= 5 && terminados.length > 0) {
          // De preferencia uno de hoy: es el día que más se mira.
          const deHoy = terminados.filter((y) => y.fecha === hoyLocal(datos.ahora(), datos.zona));
          const base = rT.uno(deHoy.length > 0 && rT.si(0.7) ? deHoy : terminados), finLocal = hoyLocal(base.fin!, datos.zona);
          if (finLocal > base.fecha && rT.si(0.7)) { d = finLocal; desde = '00:00'; hasta = `0${rT.entero(0, 3)}:${rT.uno(['10', '20', '40', '50'])}`; }
          else { d = base.fecha; desde = horaLocal(base.inicio, datos.zona); hasta = `${String(Math.min(23, Number(desde.slice(0, 2)) + rT.entero(0, 2))).padStart(2, '0')}:${rT.uno(['10', '20', '40', '59'])}`; }
        } else if (suerte === 6) {
          d = sumarDias(hoyLocal(datos.ahora(), datos.zona), -rT.entero(1, 3)); desde = `${rT.entero(18, 23)}:${rT.uno(['00', '30'])}`; hasta = '00:00';
        }
        const x = ordenar(paso, 'anotarTiempo', { dia: d, desde, hasta, categoria, ...deFicha, ...nota });
        if (x.ok) {
          tiemposAnotados += 1;
          const res = x.resultado as ResultadoTiempo, nuevo = leer(res.registroId);
          if (nuevo.fecha !== d || nuevo.origen !== 'a_mano' || nuevo.fin === null || nuevo.fin > ahoraMinuto || res.minutos !== (hasta === '00:00' ? 1440 : aMinutosDelDia(hasta)) - aMinutosDelDia(desde)) falla(paso, `el tramo anotado quedó ${JSON.stringify(nuevo)}`);
          if (hasta === '00:00') tramosHastaMedianoche += 1;
          // Lo que la orden avisó al guardar («se encima») y lo que enseña la pantalla de ese día tienen que decir lo mismo.
          const vistaT = datos.consultas.tiempo({ dia: d }) as DatosDeTiempo, suyoT = vistaT.tramos.find((y) => y.id === res.registroId);
          if (!suyoT || suyoT.seEncima !== (res.traslapeMin > 0)) falla(paso, `un tramo anotado avisó ${res.traslapeMin} min encimados y en su día ${suyoT ? (suyoT.seEncima ? 'sale' : 'no sale') : 'no aparece'} marcado`);
          if (vistaT.traslapeMin > 0) diasConTraslape += 1;
          if (vistaT.encimaConElAnterior || vistaT.encimaConElSiguiente) diasEncimadosConOtro += 1;
          if (res.traslapeMin < 0 || res.traslapeMin > res.minutos) falla(paso, `un tramo de ${res.minutos} min dice encimarse ${res.traslapeMin}`);
        }
      } else if (q <= 9) {
        if (regs.length > 0) {
          const cual = r.uno(regs), desde = hora(), hasta = r.si(0.7) ? `${String(Math.min(23, Number(desde.slice(0, 2)) + r.entero(0, 3))).padStart(2, '0')}:${r.uno(['10', '20', '40', '50'])}` : hora();
          const x = ordenar(paso, 'corregirTiempo', { registroId: cual.id, version: versionT(cual), dia: r.si(0.7) ? cual.fecha : dia(-3, 1), desde, hasta, categoria, ...deFicha, ...nota });
          if (x.ok) {
            tiemposCorregidos += 1;
            const ya = leer(cual.id);
            if (cual.fin === null || cual.anulado_en !== null) falla(paso, 'se corrigió un tramo que corría o que estaba anulado');
            if (ya.version !== cual.version + 1 || ya.origen !== cual.origen || ya.creado_en !== cual.creado_en) falla(paso, 'corregir un tramo le cambió lo que no cambia');
            if (JSON.stringify({ ...ya, version: 0, actualizado_en: '' }) === JSON.stringify({ ...cual, version: 0, actualizado_en: '' })) falla(paso, 'una corrección que no cambió nada se guardó');
          }
        }
      } else if (regs.length > 0) {
        const cual = r.uno(regs);
        const x = ordenar(paso, 'anularTiempo', { registroId: cual.id, version: versionT(cual), motivo: `Motivo ${r.uno(PALABRAS)}` });
        if (x.ok) {
          tiemposAnulados += 1;
          const ya = leer(cual.id);
          if (cual.anulado_en !== null) falla(paso, 'se anuló dos veces el mismo tramo');
          if (ya.anulado_en === null || ya.fin === null || ya.inicio !== cual.inicio) falla(paso, `el tramo anulado quedó ${JSON.stringify(ya)}`);
        }
      }
    } else if (t <= 14 || !f) {
      // H03.10: la captura rápida manda cuántos segundos tomó; a veces un valor imposible, que se rechaza entero.
      const segundos = r.si(0.6) ? (r.si(0.96) ? r.entero(1, 45) : r.uno([3601, -1, 2.5])) : undefined;
      const xc = ordenar(paso, 'capturar', { texto: r.si(0.03) ? '   ' : texto(), origen: r.uno(['whatsapp', 'correo', 'llamada', 'junta', 'sistema360', 'manual']), ...(r.si(0.3) ? { recordar: cuando() } : {}), ...(segundos === undefined ? {} : { segundos }) });
      if (xc.ok && segundos !== undefined) capturasMedidas += 1;
      if (!xc.ok && segundos !== undefined && (segundos > 3600 || segundos < 0 || !Number.isInteger(segundos)) && xc.codigo !== 'ENTRADA_INVALIDA') falla(paso, `una captura con ${segundos} segundos respondió ${xc.codigo ?? '?'}`);
    } else if (t <= 22 && r.si(0.5)) {
      // Tareas del 360 (H03.2): ligar, cambiar de tipo, desligar, anotar folio (a veces sin folio, o con un dia que no ha llegado).
      // Pronto pago (H03.3): fijar, cambiar o quitar la fecha del descuento (a veces un día que ya pasó o que no existe).
      if (r.si(0.35)) ordenar(paso, 'fijarProntoPago', { fichaId: f.id, version: versionDe(f), fecha: r.si(0.12) ? null : dia(-1, 20) });
      else if (r.si(0.45)) ordenar(paso, 'ligar360', { fichaId: f.id, version: versionDe(f), tipo: r.si(0.15) ? null : r.uno(['alta_proveedor', 'autorizar_compra', 'programar_pago', ...(r.si(0.05) ? ['otra_cosa'] : [])]) });
      else {
        // Casi siempre sobre una ficha que sí es del 360 y sigue abierta; a veces sobre cualquiera (se rechaza).
        const del360 = db.prepare("SELECT id FROM ficha WHERE tarea360_tipo IS NOT NULL AND estado NOT IN ('completada', 'cancelada')").pluck().all() as string[];
        const g = (r.si(0.85) && del360.length > 0 ? lista.find((x) => x.id === r.uno(del360)) : null) ?? f;
        ordenar(paso, 'registrarFolio360', { fichaId: g.id, version: versionDe(g), folio: r.si(0.3) ? null : r.si(0.05) ? '   ' : `F360-${r.entero(1, 999_999)}`, fecha: dia(-3, 1) });
        // Con folio, la mitad de las veces intenta cerrarla en seguida («Guardar folio y completar»).
        if (r.si(0.5)) { const h = fichas().find((x) => x.id === g.id)!; ordenar(paso, 'completar', { fichaId: h.id, version: h.version, resultado: 'Hecha en el 360' }); }
      }
    } else if (t <= 22) {
      const campos: Record<string, unknown> = {};
      if (r.si(0.5)) campos.titulo = r.si(0.9) ? texto().slice(0, 80) : null;
      if (r.si(0.3)) campos.resultadoEsperado = r.si(0.8) ? texto().slice(0, 300) : null;
      if (r.si(0.2)) campos.criterio = texto().slice(0, 200);
      if (r.si(0.2)) campos.requiereValidacion = r.si(0.5);
      if (r.si(0.2)) campos.requiereEvidencia = r.si(0.5);
      if (r.si(0.4)) campos.siguienteAccion = r.si(0.9) ? texto().slice(0, 100) : null;
      if (r.si(0.2)) campos.duracionMin = r.entero(1, 600);
      if (r.si(0.3)) campos.planFecha = r.si(0.9) ? dia() : null;
      ordenar(paso, 'editarFicha', { fichaId: f.id, version: versionDe(f), campos });
    } else if (t <= 36) {
      ordenar(paso, 'moverEstado', { fichaId: f.id, version: versionDe(f), destino: r.uno(['lista', 'en_curso', 'en_espera', 'bloqueada', 'por_validar']),
        datos: { siguienteAccion: r.si(0.7) ? texto().slice(0, 100) : null, planFecha: r.si(0.7) ? dia(0, 6) : null } });
    } else if (t <= 44) {
      ordenar(paso, 'completar', { fichaId: f.id, version: versionDe(f), resultado: motivo(), ...(r.si(0.3) ? { evidencia: evidencia() } : {}) });
    } else if (t <= 48) {
      ordenar(paso, 'cancelar', { fichaId: f.id, version: versionDe(f), motivo: motivo() });
    } else if (t <= 53) {
      const c = cerradas.length > 0 ? r.uno(cerradas) : f;
      ordenar(paso, 'reabrir', { fichaId: c.id, version: versionDe(c), motivo: motivo(), siguienteAccion: r.si(0.8) ? texto().slice(0, 100) : null, planFecha: r.si(0.8) ? dia(0, 5) : null });
    } else if (t <= 56) {
      const c = cerradas.length > 0 ? r.uno(cerradas) : f;
      ordenar(paso, 'archivar', { fichaId: c.id, version: versionDe(c) });
    } else if (t <= 62) {
      ordenar(paso, 'fijarLimite', { fichaId: f.id, version: versionDe(f), limite: limite(), motivo: motivo() });
    } else if (t <= 66) {
      ordenar(paso, 'agregarEvidencia', { fichaId: f.id, ...(evidencia() as object) });
    } else if (t <= 73) {
      ordenar(paso, 'programarRevision', { fichaId: f.id, motivo: 'manual', cuando: cuando(), ...(r.si(0.5) ? { confirmarPasada: true } : {}) });
    } else if (t <= 80) {
      // Los avisos se atienden desde el centro de avisos o desde el propio aviso de Windows.
      const centro = datos.consultas.avisos(undefined) as CentroDeAvisos;
      if (centro.avisos.length === 0) { tiempo(paso); return; }
      const a = r.uno(centro.avisos);
      const que = r.entero(1, 7);
      if (que <= 2) ordenar(paso, 'posponerAviso', { avisoId: a.id, hasta: r.si(0.6) ? { minutos: r.uno([10, 30, 60, 24 * 60]) } : cuando() });
      else if (que === 3) ordenar(paso, 'atenderAviso', { avisoId: a.id, resolucion: { tipo: 'reprogramar', cuando: cuando(), motivo: motivo() } });
      else if (que === 4) ordenar(paso, 'atenderAviso', { avisoId: a.id, resolucion: { tipo: 'cambiarLimite', limite: limite(), motivo: motivo() } });
      else if (que === 5) ordenar(paso, 'atenderAviso', { avisoId: a.id, resolucion: { tipo: 'completar', resultado: motivo(), ...(r.si(0.3) ? { evidencia: evidencia() } : {}) } });
      else if (que === 6) ordenar(paso, 'atenderAviso', { avisoId: a.id, resolucion: { tipo: 'cancelar', motivo: motivo() } });
      else if (enPC.length > 0) {
        const pc = r.uno(enPC), clave = pc.fichaId ? `ficha-${pc.fichaId}` : 'resumen';
        try {
          if (r.si(0.5)) salidas.abrir(clave); else salidas.posponer(clave, r.uno([10, 60]));
          anotar(`clic en el aviso de Windows ${clave}`);
        } catch (e) { falla(paso, `el clic en un aviso de Windows tronó: ${e instanceof Error ? e.message : String(e)}`); }
      }
      prog.sincronizar();
    } else if (t <= 83) {
      const dias = Array.from(new Set(Array.from({ length: r.entero(0, 6) }, () => r.entero(1, 7))));
      // De cero a tres días inhábiles, a veces repetidos y a veces con nombre (con espacios de más).
      const diasInhabiles = (): { inhabiles: string[]; nombres?: Record<string, string> } => {
        const inhabiles = r.si(0.4) ? Array.from({ length: r.entero(1, 3) }, () => dia(0, 9)) : [];
        return r.si(0.5) ? { inhabiles, nombres: Object.fromEntries(inhabiles.map((d, i) => [d, i % 2 === 0 ? ' Inventario ' : ''])) } : { inhabiles };
      };
      const [a, b] = [hora(), hora()].sort() as [string, string];
      if (rM.si(0.15)) {
        // H10.5: ocultar pantallas del menú. Una fija o una repetida debe rechazarse sin cambiar lo guardado; ocultar nunca toca los pendientes.
        const ocultas = SECCIONES_OCULTABLES.filter(() => rM.si(0.3)) as string[];
        const mala = rM.si(0.25);
        if (mala) ocultas.push(rM.si(0.5) ? rM.uno([...SECCIONES_FIJAS]) : (ocultas[0] ?? 'inventada'));
        const antes = JSON.stringify((datos.consultas.configuracion(undefined) as Configuracion).menu);
        const fichasAntes = cuenta('SELECT COUNT(*) FROM ficha');
        const x = ordenar(paso, 'guardarConfiguracion', { clave: 'menu', valor: { ocultas } });
        const despues = (datos.consultas.configuracion(undefined) as Configuracion).menu;
        if (mala) {
          if (x.ok || x.codigo !== 'ENTRADA_INVALIDA') falla(paso, `ocultar ${ocultas.join(', ')} respondió ${x.codigo ?? 'que sí guardó'}`);
          if (JSON.stringify(despues) !== antes) falla(paso, 'un menú rechazado cambió lo guardado');
        } else if (!x.ok) falla(paso, `ocultar ${ocultas.join(', ')} respondió ${String(x.codigo)}`);
        else if (JSON.stringify(despues.ocultas) !== JSON.stringify(ocultas)) falla(paso, `el menú guardó ${despues.ocultas.join(', ')} y se pidió ${ocultas.join(', ')}`);
        if (cuenta('SELECT COUNT(*) FROM ficha') !== fichasAntes) falla(paso, 'ocultar pantallas cambió el número de pendientes');
      }
      if (r.si(0.2)) ordenar(paso, 'guardarConfiguracion', { clave: 'burbuja', valor: { activa: r.si(0.7), mostrarTexto: r.si(0.7) } });
      else if (r.si(0.2)) ordenar(paso, 'guardarConfiguracion', { clave: 'reglas', valor: { diasProntoPago: r.entero(0, 7), gestionesParaEscalar: r.entero(1, 4) } });
      else if (r.si(0.5)) ordenar(paso, 'guardarConfiguracion', { clave: 'jornada', valor: { dias, inicio: a, fin: b, reservaMin: r.entero(0, 120), ...(r.si(0.5) ? { comidaMin: r.uno([0, 30, 45, 60, 90]) } : {}), ...diasInhabiles() } });
      else ordenar(paso, 'guardarConfiguracion', { clave: 'avisos', valor: { mostrarTitulo: r.si(0.5), silencioDesde: hora(), silencioHasta: hora(), repasoManana: r.si(0.7) } });
    } else if (t <= 89) {
      // Catalogos de F02.
      const ps = proveedores(), ts = talleres(), cs = contactos();
      const que = r.entero(1, 26);
      if (que >= 20 && cs.length > 0 && fichas().length > 0) {
        pedir(r.uno(fichas()), cs);
      } else if (que >= 17 && ps.length > 0) {
        // Etapas (H02.3): cambiar la situacion con o sin lo que exige, y crear un pendiente sugerido ya ligado.
        const p = r.uno(ps);
        const etapa = r.uno(['acercamiento', 'credito', 'lista_precios', 'descuento_volumen', 'descuento_pronto_pago', 'contrato']);
        if (que === 19) {
          ordenar(paso, 'capturar', { texto: `Pendiente sugerido ${r.uno(PALABRAS)} — ${p.nombre}`, origen: 'manual', ...(r.si(0.95) ? { proveedorId: p.id } : {}), ...(r.si(0.7) ? { etapaClave: etapa } : {}) });
        } else {
          const situacion = r.uno(['en_negociacion', 'lograda', 'lograda', 'detenida', 'no_aplica', ...(r.si(0.05) ? ['sin_iniciar'] : [])]);
          const acordado = { credito: [{ tipo: 'plazo_credito', valor: r.uno([15, 30, 45, 99_999]) }, { tipo: 'limite_credito', valor: r.entero(1, 50) * 1_000_000 }], lista_precios: [{ tipo: 'lista_precios' }],
            descuento_volumen: [{ tipo: 'descuento_volumen', valor: r.uno([300, 500]) }], descuento_pronto_pago: [{ tipo: 'descuento_pronto_pago', valor: 250 }], acercamiento: [{ tipo: 'plazo_credito', valor: 30 }], contrato: [] }[etapa] ?? [];
          const x = ordenar(paso, 'resolverEtapa', { proveedorId: p.id, etapa, situacion,
            ...(r.si(0.8) ? { evidencia: `Evidencia ${r.uno(PALABRAS)}` } : {}), ...(r.si(0.8) ? { motivo: `Motivo ${r.uno(PALABRAS)}` } : {}),
            ...(r.si(0.4) && acordado.length > 0 ? { condiciones: r.si(0.5) ? acordado : acordado.slice(0, 1) } : {}) });
          // T28 en cada historia: si el contrato quedo logrado, en ese momento las otras cinco estaban resueltas.
          if (x.ok && etapa === 'contrato' && situacion === 'lograda') {
            const sueltas = cuenta("SELECT COUNT(*) FROM etapa WHERE proveedor_id = ? AND clave <> 'contrato' AND situacion NOT IN ('lograda','no_aplica')", p.id);
            if (sueltas > 0) falla(paso, `el contrato de «${p.nombre}» se logró con ${sueltas} etapas sin resolver`);
          }
        }
      } else if (que >= 14 && ps.length > 0) {
        // Expediente (H02.2): ligar un pendiente a su proveedor, registrar una condicion o una nota de retroalimentacion.
        const p = r.uno(ps), fs = fichas();
        if (que === 14 && fs.length > 0) {
          const f = r.uno(fs);
          ordenar(paso, 'editarFicha', { fichaId: f.id, version: f.version, campos: {
            ...(r.si(0.85) ? { proveedorId: r.si(0.15) ? null : p.id } : {}),
            ...(r.si(0.6) ? { etapaClave: r.uno(['acercamiento', 'credito', 'lista_precios', 'descuento_volumen', 'descuento_pronto_pago', 'contrato', null]) } : {}),
            ...(r.si(0.3) && ts.length > 0 ? { tallerId: r.si(0.2) ? null : r.uno(ts).id } : {}),
          } });
        } else if (que === 15) {
          const tipo = r.uno(['plazo_credito', 'limite_credito', 'lista_precios', 'descuento_volumen', 'descuento_pronto_pago']);
          ordenar(paso, 'registrarCondicion', { proveedorId: p.id, tipo,
            ...(r.si(0.8) ? { valor: r.uno([0, 15, 30, 250, 800, 5000, 15_000_000, -1]) } : {}),
            ...(r.si(0.7) ? { detalle: `Acuerdo ${r.uno(PALABRAS)}` } : {}),
            ...(r.si(0.4) ? { vigenteDesde: dia(-3, 20) } : {}), ...(r.si(0.2) ? { vigenteHasta: dia(-5, 90) } : {}) });
        } else {
          ordenar(paso, 'registrarRetro', { proveedorId: p.id, tema: r.uno(['cumplimiento', 'calidad', 'servicio', 'precio', ...(r.si(0.05) ? ['humor'] : [])]),
            nota: r.si(0.05) ? '  ' : `Nota de ${r.uno(PALABRAS)} ${r.entero(1, 99)}` });
        }
      } else if (que >= 10) {
        // Notas rapidas: crear, editar, fijar, ligar, archivar, restaurar y convertir en pendiente.
        const ns = notas(), fs = fichas();
        const color = r.uno(['amarillo', 'azul', 'verde', 'rosa', 'morado', 'gris', ...(r.si(0.05) ? ['rojo'] : [])]);
        if (que === 10 || ns.length === 0) {
          ordenar(paso, 'guardarNota', { texto: r.si(0.05) ? '   ' : `Nota ${r.uno(PALABRAS)} ${r.entero(1, 99)}`, color, fijada: r.si(0.3), ...(r.si(0.3) && fs.length > 0 ? { fichaId: r.uno(fs).id } : {}) });
        } else if (que === 11) {
          const n = r.uno(ns);
          ordenar(paso, 'guardarNota', { notaId: n.id, version: r.si(0.1) ? n.version + 1 : n.version, texto: r.si(0.5) ? n.texto : `${n.texto} +`.slice(0, 1900), color, fijada: r.si(0.5),
            ...(r.si(0.3) ? { fichaId: r.si(0.5) || fs.length === 0 ? null : r.uno(fs).id } : {}) });
        } else if (que === 12) {
          const n = r.uno(ns);
          ordenar(paso, 'archivarNota', { notaId: n.id, version: n.version, archivada: r.si(0.7) });
        } else {
          const n = r.uno(ns);
          ordenar(paso, 'convertirNota', { notaId: n.id, version: n.version, ...(r.si(0.5) ? { recordar: cuando() } : {}) });
        }
      } else if (que <= 2 || ps.length === 0) ordenar(paso, 'guardarProveedor', { nombre: r.si(0.3) ? r.uno(NOMBRES).toUpperCase().replace(/ /g, '  ') : r.uno(NOMBRES) });
      else if (que === 3) {
        const p = r.uno(ps);
        ordenar(paso, 'guardarProveedor', { proveedorId: p.id, version: r.si(0.1) ? p.version + 1 : p.version, nombre: r.si(0.7) ? p.nombre : r.uno(NOMBRES),
          tipo: r.uno(['llantas', 'suspension', 'otro', null]), abasto: r.uno(['origen', 'revendedor', null]), folio360: r.si(0.5) ? `PRV-${r.entero(1, 999)}` : null, activo: r.si(0.85) });
      } else if (que <= 5) {
        ordenar(paso, 'guardarContacto', { proveedorId: r.si(0.8) ? r.uno(ps).id : null, nombre: r.uno(['Carlos', 'Laura', 'Raúl', 'Finanzas', 'Tesorería']),
          puesto: r.si(0.5) ? 'Ventas' : null, medio: r.uno(['whatsapp', 'correo', 'llamada', 'junta', null]), zona: r.si(0.9) ? r.uno(ZONAS) : 'America/Inventada' });
      } else if (que === 6 && cs.length > 0) {
        const c = r.uno(cs);
        ordenar(paso, 'guardarContacto', { contactoId: c.id, proveedorId: r.si(0.9) ? c.proveedor_id : r.uno(ps).id, nombre: c.nombre, zona: r.uno(ZONAS), activo: r.si(0.8) });
      } else if (que === 7 || ts.length === 0) {
        ordenar(paso, 'guardarTaller', { nombre: `Taller ${r.uno(['Norte', 'Centro', 'Caribe', 'Desierto', 'norte'])}`, estadoMx: r.uno(ESTADOS_MX) });
      } else if (que === 8) {
        const x = r.uno(ts);
        ordenar(paso, 'guardarTaller', { tallerId: x.id, nombre: x.nombre, estadoMx: x.estado_mx, activo: r.si(0.7) });
      } else {
        ordenar(paso, 'vincularTaller', { proveedorId: r.uno(ps).id, tallerId: r.uno(ts).id, ...(r.si(0.3) ? { vinculado: false } : {}) });
      }
    } else if (t <= 92 && hechas.length > 0) {
      // Doble clic o reintento: la misma orden con el mismo identificador no guarda dos veces (R01).
      const h = r.uno(hechas);
      const antes = huellaTotal();
      if (r.si(0.7)) {
        let otra: unknown;
        try { otra = datos.ordenar(h.nombre as never, h.id, h.entrada as never); } catch (e) { falla(paso, `repetir «${h.nombre}» con el mismo identificador tronó: ${e instanceof Error ? e.message : String(e)}`); }
        if (JSON.stringify(otra) !== JSON.stringify(h.resultado)) falla(paso, `repetir «${h.nombre}» respondió distinto la segunda vez`);
        if (huellaTotal() !== antes) falla(paso, `repetir «${h.nombre}» con el mismo identificador volvió a guardar`);
        anotar(`reintento de ${h.nombre} ✓`);
      } else {
        const x = ordenar(paso, 'capturar', { texto: 'Otra cosa con un identificador ya usado', origen: 'manual' }, h.id);
        // Los segundos medidos no cuentan para saber si es la misma orden.
        const { segundos: _medida, ...loPedido } = h.entrada as { segundos?: number };
        const misma = h.nombre === 'capturar' && JSON.stringify(loPedido) === JSON.stringify({ texto: 'Otra cosa con un identificador ya usado', origen: 'manual' });
        if (!misma && x.codigo !== 'OPERACION_REUTILIZADA') falla(paso, `un identificador ya usado con otros datos respondió ${x.codigo ?? 'que sí guardó'}`);
      }
    } else if (t <= 94) {
      // Algo que la pantalla nunca mandaria: datos sin forma. Se rechaza completo.
      const x = ordenar(paso, r.uno(['capturar', 'moverEstado', 'completar', 'guardarProveedor', 'programarRevision']), r.uno([{}, null, { fichaId: 'no-es-un-id' }, { texto: 5 }, [], 'hola', { nombre: '' }]));
      if (x.ok || x.codigo !== 'ENTRADA_INVALIDA') falla(paso, `una entrada sin forma respondió ${x.codigo ?? 'que sí guardó'}`);
    } else if (t <= 96) {
      // Se apaga la computadora (o se cierra AXIOM) y se vuelve a abrir.
      const sinAvisos = (): string => huellaDe(tablas().filter((x) => x !== 'aviso'));
      const antes = sinAvisos();
      db.close();
      abrir(); reinicios += 1;
      anotar('AXIOM se cerró y se volvió a abrir');
      // Al abrir solo puede cambiar el canal de un aviso que se quedo a medio entregar; nada mas.
      if (sinAvisos() !== antes) falla(paso, 'cerrar y abrir cambió datos');
      if (r.si(0.5)) { reloj = reloj.plus({ minutes: r.entero(1, 60 * 30) }); anotar(`estuvo apagada hasta ${reloj.toFormat('ccc yyyy-MM-dd HH:mm')}`); }
      revisar(paso);
    } else if (t <= 97) {
      windowsFalla = !windowsFalla;
      anotar(windowsFalla ? 'Windows deja de aceptar avisos' : 'Windows vuelve a aceptar avisos');
    } else {
      tiempo(paso);
    }
  }

  function revisar(paso: number): void {
    try { prog.revisar(); prog.siguienteHecho(); } catch (e) { falla(paso, `la revisión del reloj tronó: ${e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e)}`); }
    // R10: después de revisar no falta ninguna ficha de rutina de hoy a 7 días, y volver a generar no crea nada (abrir varias veces no duplica).
    if (faltanOcurrencias(datos, datos.ahora())) falla(paso, 'después de revisar quedaron fichas de rutina sin crear');
    if (r.si(0.25)) {
      const antes = cuenta('SELECT COUNT(*) FROM ficha');
      try { datos.ordenar('generarOcurrencias' as never, r.uuid(), {} as never); prog.revisar(); } catch (e) { falla(paso, `generar de nuevo tronó: ${e instanceof Error ? e.message : String(e)}`); }
      if (cuenta('SELECT COUNT(*) FROM ficha') !== antes) falla(paso, 'generar las rutinas por segunda vez creó fichas repetidas');
    }
    const ahora = datos.ahora();
    // Ningun vencimiento se queda sin su aviso guardado.
    const sinAviso = hechosSinAviso(datos, ahora).length;
    if (sinAviso > 0) falla(paso, `tras revisar el reloj quedan ${sinAviso} vencimientos sin aviso`);
    // Y fuera del horario de silencio, con Windows aceptando, ningun aviso que ya toca se queda sin salir.
    const cfg = leerConfiguracion(db, datos.espacioId);
    if (!windowsFalla && !enSilencio(ahora, datos.zona, cfg.avisos.silencioDesde, cfg.avisos.silencioHasta)) {
      const atorados = cuenta("SELECT COUNT(*) FROM aviso WHERE estado IN ('pendiente', 'pospuesto') AND mostrar_desde <= ?", ahora);
      if (atorados > 0) falla(paso, `hay ${atorados} avisos que ya tocaban y no salieron`);
    }
  }
  /** Pasa el tiempo: minutos, horas o dias. El programa revisa el reloj como lo hace cada minuto. */
  function tiempo(paso: number): void {
    const minutos = r.uno([1, 5, 20, 45, 60, 90, 180, 480, 60 * 16, 60 * 24, 60 * 24 * 3]);
    reloj = reloj.plus({ minutes: minutos });
    anotar(`pasan ${minutos} min → ${reloj.toFormat('ccc yyyy-MM-dd HH:mm')}`);
    revisar(paso);
  }

  /**
   * Escenarios (H06.2): guardar (casi siempre bien; a veces sin nombre, con meses imposibles, una meta igual a la partida, un ritmo
   * negativo, sobre un objetivo archivado o con otra versión), cambiar, archivar y regresar. Pase lo que pase, ningún dato real cambia.
   */
  function jugarEscenario(paso: number): void {
    if (!rE.si(0.14)) return;
    const objetivos = db.prepare('SELECT id, archivado_en FROM objetivo ORDER BY rowid').all() as { id: string; archivado_en: string | null }[];
    if (objetivos.length === 0) return;
    const real = huellaReal();
    const todos = db.prepare('SELECT id, objetivo_id, version, nombre, archivado_en FROM escenario ORDER BY rowid').all() as { id: string; objetivo_id: string; version: number; nombre: string; archivado_en: string | null }[];
    if (todos.length === 0 || rE.si(0.68)) {
      const o = rE.uno(objetivos), suyos = todos.filter((e) => e.objetivo_id === o.id);
      const p = (datos.consultas.proyecciones(undefined) as Proyecciones).objetivos.find((x) => x.objetivoId === o.id);
      const previo = suyos.length > 0 && rE.si(0.4) ? rE.uno(suyos) : null, viejo = previo !== null && rE.si(0.1);
      const partida = p?.partida ?? 0;
      const totales = rE.si(0.92) ? rE.entero(1, 36) : rE.uno([0, 601, 2.5]);
      const transcurridos = rE.si(0.92) ? rE.entero(0, Math.max(0, Math.floor(totales))) : rE.uno([-1, Math.floor(totales) + 1]);
      const meta = rE.si(0.1) ? null : rE.si(0.94) ? partida + rE.entero(1, 5000) * (rE.si(0.2) ? -1 : 1) : partida;
      const supuestos = { meta, actual: partida + rE.entero(-200, 4000), transcurridos, totales, ritmoFuturo: rE.si(0.5) ? null : rE.si(0.93) ? rE.entero(0, 80_000) / 100 : -1 };
      const nombre = rE.si(0.93) ? `Escenario ${rE.entero(1, 14)}` : rE.uno(['', '   ']);
      const x = ordenar(paso, 'guardarEscenario', { objetivoId: o.id, nombre, supuestos, ...(previo ? { escenarioId: previo.id, version: viejo ? previo.version + 1 : previo.version } : {}) }, rE.uuid());
      const malos = !Number.isInteger(totales) || totales < 1 || totales > 600 || !Number.isInteger(transcurridos) || transcurridos < 0 || transcurridos > totales || meta === partida || (supuestos.ritmoFuturo ?? 0) < 0;
      if (x.ok) {
        const res = x.resultado as { escenarioId: string; version: number; cambio: boolean };
        if (o.archivado_en !== null || viejo || malos || nombre.trim() === '' || (previo !== null && previo.archivado_en !== null)) falla(paso, 'se guardó un escenario que no debía guardarse');
        if (!p) return void falla(paso, 'se guardó un escenario de un objetivo sin proyección');
        const fila = db.prepare('SELECT nombre, supuestos, base_usada, version, archivado_en FROM escenario WHERE id = ?').get(res.escenarioId) as { nombre: string; supuestos: string; base_usada: string; version: number; archivado_en: string | null };
        if (fila.supuestos !== JSON.stringify(supuestos) || fila.nombre !== nombre || fila.version !== res.version || fila.archivado_en !== null) falla(paso, 'el escenario guardado no es el que se escribió');
        if (previo === null ? res.version !== 1 || !res.cambio : res.version !== previo.version + (res.cambio ? 1 : 0)) falla(paso, 'guardar un escenario dijo que cambió cuando no, o al revés');
        // La foto es la de los datos reales de este instante.
        const b = JSON.parse(fila.base_usada) as { partida: number; meta: number | null; actual: number | null; transcurridos: number; totales: number };
        if (b.partida !== p.partida || b.meta !== (p.meta === null ? null : p.partida + p.sentido * p.meta) || b.actual !== (p.sinDatos !== null ? null : p.partida + p.sentido * p.logrado) || b.transcurridos !== p.transcurridos || b.totales !== p.totales) {
          falla(paso, `la foto del escenario «${nombre}» no es la de los datos reales`);
        }
        if (res.cambio) { if (previo === null) escenariosGuardados += 1; else escenariosCambiados += 1; }
      } else {
        const debe = o.archivado_en !== null ? 'OBJETIVO_ARCHIVADO' : viejo ? 'CONFLICTO_VERSION' : previo !== null && previo.archivado_en !== null ? 'ESCENARIO_ARCHIVADO' : null;
        if (debe !== null && x.codigo !== debe) falla(paso, `guardar un escenario respondió ${x.codigo ?? ''} y debía ser ${debe}`);
        const admitidos = ['MESES_TOTALES_INVALIDOS', 'MESES_TRANSCURRIDOS_INVALIDOS', 'META_IGUAL_A_PARTIDA', 'SUPUESTO_INVALIDO', 'FALTA_NOMBRE_DE_ESCENARIO', 'ESCENARIO_REPETIDO', 'DEMASIADOS_ESCENARIOS'];
        if (debe === null && !admitidos.includes(x.codigo ?? '')) falla(paso, `guardar un escenario respondió ${x.codigo ?? ''}`);
        if (debe === null && !malos && nombre.trim() !== '' && !['ESCENARIO_REPETIDO', 'DEMASIADOS_ESCENARIOS'].includes(x.codigo ?? '')) falla(paso, `un escenario bien escrito fue rechazado con ${x.codigo ?? ''}`);
      }
    } else {
      const e = rE.uno(todos), archivar = rE.si(0.7), viejo = rE.si(0.08);
      const x = ordenar(paso, 'archivarEscenario', { escenarioId: e.id, version: viejo ? e.version + 1 : e.version, archivar }, rE.uuid());
      if (x.ok) {
        const res = x.resultado as { version: number; cambio: boolean };
        if (viejo || res.cambio !== (archivar !== (e.archivado_en !== null)) || res.version !== e.version + (res.cambio ? 1 : 0)) falla(paso, 'archivar o regresar un escenario dijo que cambió cuando no, o al revés');
        if (res.cambio) escenariosArchivados += 1;
      } else if (!(viejo ? ['CONFLICTO_VERSION'] : ['OBJETIVO_ARCHIVADO', 'ESCENARIO_REPETIDO', 'DEMASIADOS_ESCENARIOS']).includes(x.codigo ?? '') || (archivar && !viejo)) {
        falla(paso, `archivar un escenario respondió ${x.codigo ?? ''}`);
      }
    }
    if (huellaReal() !== real) falla(paso, 'una orden de escenarios cambió un dato real');
  }

  /**
   * Informes (H06.3): emitir el del mes o el del año, de este periodo, de uno pasado, de uno que no empieza o de uno que no existe.
   * Emitir no toca ningún dato; un informe sin cambios no guarda otra versión; lo que guarda es lo que la base tenía en ese momento.
   */
  function jugarInforme(paso: number): void {
    if (!rI.si(0.1)) return;
    const anual = rI.si(0.3), atras = rI.si(0.6) ? 0 : rI.entero(1, 4);
    const buen = anual ? reloj.minus({ years: atras > 2 ? 1 : 0 }).toFormat('yyyy') : reloj.minus({ months: atras }).toFormat('yyyy-MM');
    const periodo = rI.si(0.86) ? buen : rI.uno(anual ? [reloj.plus({ years: 1 }).toFormat('yyyy'), '27', '2027-03'] : [reloj.plus({ months: rI.entero(1, 3) }).toFormat('yyyy-MM'), '2027-13', '2027', '2027-00']);
    const nota = rI.si(0.6) ? null : rI.si(0.94) ? `Nota del informe ${rI.entero(1, 9)}` : 'x'.repeat(1001);
    const tipo = anual ? 'anual' : 'mensual', entrada = { tipo, periodo, nota };
    const real = huellaSinInformes(), habia = cuenta('SELECT COUNT(*) FROM informe'), suyas = cuenta('SELECT COUNT(*) FROM informe WHERE tipo = ? AND periodo = ?', tipo, periodo);
    const x = ordenar(paso, 'emitirInforme', entrada, rI.uuid());
    if (!x.ok) {
      informesRechazados += 1;
      if (!['PERIODO_FUTURO', 'PERIODO_INVALIDO', 'ENTRADA_INVALIDA'].includes(x.codigo ?? '')) falla(paso, `emitir un informe respondió ${String(x.codigo)}`);
      if (periodo === buen && nota !== null && nota.length <= 1000) falla(paso, `no dejó emitir el informe de ${periodo}: ${String(x.codigo)}`);
    } else {
      const res = x.resultado as ResultadoInforme;
      if (periodo !== buen) falla(paso, `emitió un informe de ${periodo}, que no existe o no ha empezado`);
      const fila = db.prepare('SELECT id, tipo, periodo, version, corte, origen, contenido FROM informe WHERE id = ?').get(res.informeId) as { id: string; tipo: string; periodo: string; version: number; corte: string; origen: string; contenido: string } | undefined;
      if (!fila || fila.tipo !== tipo || fila.periodo !== periodo || fila.version !== res.version || fila.origen !== 'generado') falla(paso, 'el informe emitido no es el que quedó guardado');
      if (res.cambio ? (res.version !== suyas + 1 || cuenta('SELECT COUNT(*) FROM informe') !== habia + 1) : (res.version !== suyas || cuenta('SELECT COUNT(*) FROM informe') !== habia)) falla(paso, `emitir el informe de ${periodo} dejó la versión ${res.version} habiendo ${suyas}`);
      if (res.cambio && fila!.corte !== datos.ahora()) falla(paso, 'el corte del informe no es el momento en que se emitió');
      if (res.cambio) informesEmitidos += 1; else informesSinCambio += 1;
      // Lo que guardó es lo que la base tiene ahora: las mediciones vigentes de sus meses, ni una más ni una menos.
      const c = JSON.parse(fila!.contenido) as { enCurso: boolean; nota: string | null; credito: { mediciones: { mes: string; version: number }[] }; indicadores: { mes: string; valores: { clave: string; pb: number | null; numerador: number; denominador: number }[] }[] };
      if (res.cambio) {
        const hasta = anual ? `${periodo}-12` : periodo;
        const vigentes = db.prepare('SELECT mes, MAX(version) AS version FROM medicion_credito WHERE espacio_id = ? AND mes >= ? AND mes <= ? GROUP BY mes ORDER BY mes').all(datos.espacioId, `${periodo.slice(0, 4)}-01`, hasta) as { mes: string; version: number }[];
        if (JSON.stringify(c.credito.mediciones.map((m) => [m.mes, m.version])) !== JSON.stringify(vigentes.map((m) => [m.mes, m.version]))) falla(paso, `el informe de ${periodo} no trae las mediciones vigentes de sus meses`);
        if (c.nota !== nota) falla(paso, 'el informe no guardó su nota');
        const mesDeHoy = reloj.toFormat('yyyy-MM');
        if (c.enCurso !== (hasta >= mesDeHoy)) falla(paso, `el informe de ${periodo} dice ${c.enCurso ? 'parcial' : 'cerrado'} y hoy es ${mesDeHoy}`);
        // Sus indicadores del último mes son los que «Rendimiento» enseña en este instante.
        const ultimo = c.indicadores[c.indicadores.length - 1];
        if (ultimo) {
          const ind = datos.consultas.indicadores({ tipo: 'mes', periodo: ultimo.mes }) as DatosDeIndicadores;
          if (JSON.stringify(ultimo.valores) !== JSON.stringify(ind.indicadores.map((i) => ({ clave: i.clave, numerador: i.numerador, denominador: i.denominador, pb: i.pb })))) falla(paso, `los indicadores del informe de ${periodo} no son los de «Rendimiento» en ${ultimo.mes}`);
        }
      }
      // Emitir otra vez enseguida, sin que nada cambie: no hay otra versión.
      if (rI.si(0.45)) {
        const y = ordenar(paso, 'emitirInforme', { tipo, periodo, nota: c.nota }, rI.uuid());
        const otra = y.resultado as ResultadoInforme | undefined;
        if (!y.ok || !otra || otra.cambio || otra.version !== res.version || otra.informeId !== res.informeId) falla(paso, `emitir dos veces seguidas el informe de ${periodo} guardó otra versión`);
        informesSinCambio += 1;
      }
    }
    if (!x.ok && cuenta('SELECT COUNT(*) FROM informe') !== habia) falla(paso, 'un informe rechazado dejó una versión');
    if (huellaSinInformes() !== real) falla(paso, 'emitir un informe cambió un dato');
  }

  /**
   * Exportar (H06.4): toma un informe emitido cualquiera (a veces emite antes uno con una nota que empieza con = + - @ o con signos de
   * etiqueta), arma su libro de Excel y su página de PDF, y los lee con otro lector: cada celda dice lo que dice la tabla de la pantalla,
   * las cifras son números que se leen igual, ningún texto empieza con un signo peligroso y la base no cambia.
   * No crea objetivos ni fichas: así las historias de siempre siguen siendo las mismas (los nombres peligrosos se prueban en T201 y T205).
   */
  function jugarExportacion(paso: number): void {
    if (!rX.si(0.06)) return;
    const PELIGRO = ['=', '+', '-', '@', '\t=', '=cmd|', '<b>', '</t></is></c>', '&', ']]>', '"', "'"];
    const texto = (): string => `${rX.uno(PELIGRO)}${rX.uno(['SUMA(A1:A9)', '1+1', '52 81 5550 0100', 'nota', 'HIPERVINCULO("x";"y")'])}`;
    if (rX.si(0.5)) ordenar(paso, 'emitirInforme', { tipo: rX.si(0.7) ? 'mensual' : 'anual', periodo: rX.si(0.7) ? reloj.toFormat('yyyy-MM') : reloj.toFormat('yyyy'), nota: texto() }, rX.uuid());
    const emitidos = db.prepare("SELECT tipo, periodo, version FROM informe WHERE tipo <> 'semanal' ORDER BY rowid").all() as { tipo: 'mensual' | 'anual'; periodo: string; version: number }[];
    if (emitidos.length === 0) return;
    const f = rX.uno(emitidos), deQuien = `el informe ${f.tipo} de ${f.periodo} (versión ${f.version})`, antes = huellaTotal();
    let x: ReturnType<typeof piezasDeInforme>, xlsx: Buffer, pagina: string;
    try {
      x = piezasDeInforme(datos.consultas.informe({ tipo: f.tipo, periodo: f.periodo, version: f.version }) as InformeDePeriodo);
      xlsx = libroDeExcel(x.hojas, x.titulo, x.fecha);
      pagina = paginaDeInforme(x.titulo, x.sello, x.hojas.filter((h) => h.clave !== 'resumen'), x.pie);
    } catch (e) { return falla(paso, `no se pudo exportar ${deQuien}: ${e instanceof Error ? e.message : String(e)}`); }
    let libro: ReturnType<typeof leerLibro>;
    try { libro = leerLibro(xlsx); } catch (e) { return falla(paso, `el Excel de ${deQuien} no se puede leer: ${e instanceof Error ? e.message : String(e)}`); }
    if (libro.hojas.length !== x.hojas.length) falla(paso, `el Excel de ${deQuien} trae ${libro.hojas.length} hojas y son ${x.hojas.length}`);
    const seguro = (t: string): string => (/^[=+\-@\t\r\n]/.test(t) ? `'${t}` : t);
    const enPagina = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    x.hojas.forEach((h, n) => {
      const leida = libro.hojas[n]!;
      h.filas.forEach((fila, r) => fila.forEach((c, i) => {
        const ref = `${letraDeColumna(i + 1)}${RENGLON.datos + r}`, celda = leida.celdas.get(ref), donde = `${deQuien}, «${h.titulo}» ${ref}`;
        if (c.texto === '') { if (celda) falla(paso, `${donde}: la tabla está vacía y el Excel trae «${celda.valor}»`); return; }
        if (!celda) return falla(paso, `${donde}: falta «${c.texto}» en el Excel`);
        if (c.numero !== undefined) {
          if (celda.tipo !== 'numero' || !Number.isFinite(Number(celda.valor))) falla(paso, `${donde}: «${c.texto}» no quedó como número (${celda.valor})`);
          const leido = comoSeLee(celda.valor, libro.formatos.get(celda.estilo) ?? '');
          if (leido !== c.texto) falla(paso, `${donde}: en pantalla dice «${c.texto}» y en Excel se lee «${leido}»`);
        } else {
          if (celda.tipo !== 'texto' || celda.valor !== seguro(c.texto)) falla(paso, `${donde}: en pantalla dice «${c.texto}» y el Excel guarda «${celda.valor}»`);
          if (celda.valor !== c.texto) textosNeutralizados += 1;
        }
        if (h.clave !== 'resumen' && !pagina.includes(`>${enPagina(c.texto)}<`)) falla(paso, `${donde}: «${c.texto}» no está en la página del PDF`);
        celdasExportadas += 1;
      }));
      for (const [ref, celda] of leida.celdas) if (celda.tipo === 'texto' && /^[=+\-@\t\r\n]/.test(celda.valor)) falla(paso, `${deQuien}, «${h.titulo}» ${ref}: un texto empieza con un signo que Excel ejecutaría`);
    });
    if (/<script|<img|<iframe|<link|https?:\/\//i.test(pagina)) falla(paso, `la página del PDF de ${deQuien} trae algo que no es texto`);
    if (!libroDeExcel(x.hojas, x.titulo, x.fecha).equals(xlsx)) falla(paso, `exportar dos veces ${deQuien} dio archivos distintos`);
    if (huellaTotal() !== antes) falla(paso, 'exportar un informe cambió algo en la base');
    exportacionesRevisadas += 1;
  }

  /**
   * Cambio de año (H06.5): cerrar un año que ya terminó, el que corre, uno que no ha empezado, uno fuera de rango o uno ya cerrado.
   * «Los abiertos siguen visibles, sin copia»: cerrar no toca la tabla de pendientes ni ninguna otra, fuera del informe anual, el
   * renglón del cierre y, si no existía, la meta de crédito del año siguiente. Un cierre no se repite, no se cambia y no se borra.
   */
  function jugarCierreDeAnio(paso: number): void {
    if (!rA.si(0.05)) return;
    const anioHoy = Number(hoyLocal(datos.ahora(), datos.zona).slice(0, 4));
    const cerrados = db.prepare('SELECT anio FROM cierre_anual ORDER BY anio').pluck().all() as number[];
    const queHacer = rA.entero(1, 100);
    const anio = queHacer <= 55 ? anioHoy - rA.entero(1, 4) : queHacer <= 75 && cerrados.length > 0 ? rA.uno(cerrados) : rA.uno([anioHoy, anioHoy + 1, 1999, 2101]);
    const nota = rA.si(0.7) ? null : `Cierre ${rA.entero(1, 9)}`;
    const esperado = anio < 2000 || anio > 2100 ? 'ANIO_INVALIDO' : cerrados.includes(anio) ? 'ANIO_YA_CERRADO' : anio >= anioHoy ? 'ANIO_EN_CURSO' : null;
    type Meta = { objetivo_pb: number; estimado_centavos: number | null } | undefined;
    const metaDe = (a: number): Meta => db.prepare('SELECT objetivo_pb, estimado_centavos FROM meta_credito WHERE espacio_id = ? AND anio = ?').get(datos.espacioId, a) as Meta;
    const fichasAntes = huellaDe(['ficha']), loDemas = huellaSinCierre(), cuantas = cuenta('SELECT COUNT(*) FROM ficha');
    const sinCerrar = cuenta("SELECT COUNT(*) FROM ficha WHERE estado NOT IN ('completada', 'cancelada')");
    // A veces el año que se va a cerrar ya tiene meta (solo años viejos: así no se mueve la meta del año que corre) o ya tiene su informe emitido.
    if (esperado === null && anio <= anioHoy - 2 && rA.si(0.4)) ordenar(paso, 'fijarMeta', { anio, objetivoPb: rA.uno([7000, 6500, 5050]) }, rA.uuid());
    const yaEmitido = esperado === null && rA.si(0.3) && ordenar(paso, 'emitirInforme', { tipo: 'anual', periodo: String(anio), nota }, rA.uuid()).ok;
    const informes = cuenta('SELECT COUNT(*) FROM informe'), metas = cuenta('SELECT COUNT(*) FROM meta_credito'), suMeta = metaDe(anio), laSiguiente = metaDe(anio + 1);
    const x = ordenar(paso, 'cerrarAnio', { anio, nota }, rA.uuid());
    if (!x.ok) {
      // «ordenar» ya comprobó que un rechazo no cambia nada en la base.
      aniosRechazados += 1;
      if (x.codigo !== esperado) falla(paso, `cerrar ${anio} respondió ${String(x.codigo)} y se esperaba ${String(esperado)}`);
      return;
    }
    if (esperado !== null) falla(paso, `dejó cerrar ${anio}, que debía rechazarse con ${esperado}`);
    const res = x.resultado as ResultadoCerrarAnio;
    aniosCerrados += 1;
    // Los pendientes: la misma tabla, renglón por renglón. Ni uno más, ni uno menos, ni uno distinto.
    if (huellaDe(['ficha']) !== fichasAntes || cuenta('SELECT COUNT(*) FROM ficha') !== cuantas) falla(paso, `cerrar ${anio} cambió, copió o quitó un pendiente`);
    if (huellaSinCierre() !== loDemas) falla(paso, `cerrar ${anio} tocó algo que no es el informe anual, el cierre ni la meta del año siguiente`);
    if (res.anio !== anio || res.siguiente !== anio + 1 || res.abiertos !== sinCerrar) falla(paso, `cerrar ${anio} dijo ${res.abiertos} pendientes sin cerrar y hay ${sinCerrar}`);
    // El cierre y su informe anual.
    const fila = db.prepare('SELECT cerrado_en, informe_id FROM cierre_anual WHERE espacio_id = ? AND anio = ?').get(datos.espacioId, anio) as { cerrado_en: string; informe_id: string } | undefined;
    const inf = db.prepare('SELECT tipo, periodo, version FROM informe WHERE id = ?').get(res.informeId) as { tipo: string; periodo: string; version: number } | undefined;
    if (!fila || fila.cerrado_en !== datos.ahora() || fila.informe_id !== res.informeId) falla(paso, `el cierre de ${anio} no quedó guardado como se dijo`);
    if (!inf || inf.tipo !== 'anual' || inf.periodo !== String(anio) || inf.version !== res.version) falla(paso, `el cierre de ${anio} no apunta a su informe anual`);
    if (cuenta('SELECT COUNT(*) FROM informe') !== informes + (res.informeNuevo ? 1 : 0)) falla(paso, `cerrar ${anio} dejó un número de informes que no corresponde`);
    if (yaEmitido && res.informeNuevo) falla(paso, `cerrar ${anio} guardó otro informe anual idéntico al que se acababa de emitir`);
    if (!res.informeNuevo) aniosConInformePrevio += 1;
    if (cuenta('SELECT COUNT(*) FROM cierre_anual') !== cerrados.length + 1) falla(paso, 'el cierre no agregó exactamente un renglón');
    // La meta del año que se abre: no se toca la que existe, se prepara igual si el año cerrado tenía, y no se inventa.
    const ahoraLaSiguiente = metaDe(anio + 1), queMeta = laSiguiente ? 'ya_estaba' : suMeta ? 'creada' : 'sin_meta';
    if (res.metaSiguiente !== queMeta) falla(paso, `al cerrar ${anio} la meta de ${anio + 1} quedó «${res.metaSiguiente}» y debía ser «${queMeta}»`);
    if (queMeta === 'ya_estaba' && JSON.stringify(ahoraLaSiguiente) !== JSON.stringify(laSiguiente)) falla(paso, `cerrar ${anio} cambió la meta que ${anio + 1} ya tenía`);
    if (queMeta === 'creada' && (ahoraLaSiguiente?.objetivo_pb !== suMeta!.objetivo_pb || ahoraLaSiguiente.estimado_centavos !== null || res.objetivoPb !== suMeta!.objetivo_pb)) falla(paso, `la meta preparada para ${anio + 1} no es la de ${anio} sin estimado`);
    if (queMeta === 'sin_meta' && ahoraLaSiguiente !== undefined) falla(paso, `cerrar ${anio} inventó una meta para ${anio + 1}`);
    if (JSON.stringify(metaDe(anio)) !== JSON.stringify(suMeta) || cuenta('SELECT COUNT(*) FROM meta_credito') !== metas + (queMeta === 'creada' ? 1 : 0)) falla(paso, `cerrar ${anio} movió metas que no le tocan`);
    if (queMeta === 'creada') aniosConMetaNueva += 1;
    // La pantalla lo enseña, y enseña la versión del cierre.
    const p = datos.consultas.informe({ tipo: 'anual', periodo: String(anio) }) as InformeDePeriodo;
    const c = p.cambioDeAnio;
    if (!c || !c.terminado || c.cierre?.informeId !== res.informeId || c.cierre.version !== res.version || c.cierre.cerradoEn !== fila!.cerrado_en || c.abiertos !== sinCerrar) falla(paso, `«Informes» no enseña el cierre de ${anio} como quedó`);
    // No se repite (con otra orden), no se cambia y no se borra.
    const otra = ordenar(paso, 'cerrarAnio', { anio, nota: null }, rA.uuid());
    if (otra.ok || otra.codigo !== 'ANIO_YA_CERRADO') falla(paso, `${anio} se dejó cerrar dos veces`);
    aniosRechazados += 1;
    for (const sql of ["UPDATE cierre_anual SET cerrado_en = '2000-01-01T00:00:00Z'", 'DELETE FROM cierre_anual']) {
      let paso2 = false;
      try { db.prepare(sql).run(); paso2 = true; } catch { /* la base lo impide */ }
      if (paso2) falla(paso, 'la base dejó cambiar o borrar un cierre de año');
    }
  }

  try {
    abrir();
    comprobar(0, true);
    for (let paso = 1; paso <= pasos; paso++) {
      accion(paso);
      jugarEscenario(paso);
      jugarInforme(paso);
      jugarExportacion(paso);
      jugarCierreDeAnio(paso);
      if (r.si(0.35)) tiempo(paso);
      comprobar(paso, paso % 10 === 0 || paso === pasos);
    }
    if (db.pragma('integrity_check', { simple: true }) !== 'ok') falla(pasos, 'la base terminó dañada');
    return {
      semilla, pasos, guardadas, rechazadas, fichas: fichas().length, eventos: eventos(), avisosEnPC: totalEnPC, reinicios,
      gestiones: cuenta('SELECT COUNT(*) FROM gestion'), solicitudes: cuenta('SELECT COUNT(*) FROM solicitud'),
      bloqueos: cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'bloqueada'"), vinculos: cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'dependencia'"),
      liberadas: cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'dependencia_liberada'"),
      tareas360: cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'tarea360'"), folios360: cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'folio360'"),
      cerradasCon360: cuenta("SELECT COUNT(*) FROM ficha WHERE estado = 'completada' AND tarea360_tipo IS NOT NULL"),
      bloques: cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'bloque' AND json_extract(despues, '$.accion') = 'creado'"),
      bloquesMovidos: cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'bloque' AND json_extract(despues, '$.accion') = 'movido'"),
      bloquesQuitados: cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'bloque' AND json_extract(despues, '$.accion') = 'quitado'"), diasConExceso,
      cambiosDeResultados: cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'prioridades'"), diasConResultados: cuenta('SELECT COUNT(DISTINCT fecha) FROM prioridad_dia'),
      cierres: cuenta('SELECT COUNT(*) FROM cierre_diario'), decisionesDeCierre: decisionesGuardadas, cierresRechazados,
      mediciones, correcciones, metasFijadas,
      objetivosCreados, objetivosCambiados, objetivosArchivados, objetivosRegresados, lecturasAnotadas, lecturasCorregidas,
      curvasFijadas, curvasQuitadas, proyeccionesRevisadas, proyeccionesConCurva, objetivosConInicio, proyeccionesTopadas, ultimosMesesEnCurso,
      escenariosGuardados, escenariosCambiados, escenariosArchivados, escenariosRevisados,
      informesEmitidos, informesSinCambio, informesRechazados, informesConciliados,
      exportacionesRevisadas, celdasExportadas, textosNeutralizados,
      aniosCerrados, aniosRechazados, aniosConInformePrevio, aniosConMetaNueva, cierresDeAnioRevisados,
      hitosGuardados, hitosAceptados, hitosReabiertos,
      proyectosCreados, proyectosCambiados, situacionesDeProyecto, vinculosPuestos, vinculosQuitados,
      decisionesRegistradas, decisionesCambiadas, decisionesEvaluadas, resumenesArmados, resumenesEditados, resumenesSinCambio,
      indicadoresConDatos, indicadoresSinDatos, etapasConHistoria,
      tiemposIniciados, tiemposDetenidos, tiemposAnotados, tiemposCorregidos, tiemposAnulados, diasConTraslape, diasEncimadosConOtro, relojesOlvidadosEnCerradas, relojesSeguidos, tramosHastaMedianoche,
      puntajesPuestos, puntajeEncendido, listasPorPuntaje,
      vistasGuardadas, vistasQuitadas,
      cambiosDePiloto, capturasMedidas, omitidosVistos,
      rutinas: cuenta('SELECT COUNT(*) FROM serie'), ocurrencias: cuenta('SELECT COUNT(*) FROM serie_ocurrencia'),
      canceladasPorRutina: cuenta("SELECT COUNT(*) FROM serie_ocurrencia o JOIN ficha f ON f.id = o.ficha_id WHERE f.estado = 'cancelada' AND f.motivo_cierre IN ('La rutina cambió', 'La rutina terminó')"),
      prontosPago: cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'pronto_pago'"),
      recalculadas: cuenta("SELECT COUNT(*) FROM evento WHERE tipo = 'revision' AND json_extract(despues, '$.por') = 'calendario'"),
      entregas: cuenta('SELECT COUNT(*) FROM entrega'), devueltas: cuenta("SELECT COUNT(*) FROM entrega WHERE resultado = 'devuelta'"),
      aceptadas: cuenta("SELECT COUNT(*) FROM entrega WHERE resultado = 'aceptada'"), descartadas: cuenta("SELECT COUNT(*) FROM solicitud WHERE estado = 'descartada'"),
      promesasIncumplidas: cuenta("SELECT COUNT(*) FROM promesa WHERE resultado = 'incumplida'"),
      proveedores: proveedores().length, diasSimulados: Math.round(reloj.diff(inicio, 'days').days),
    };
  } finally {
    if (db?.open) db.close();
    rmSync(carpeta, { recursive: true, force: true });
  }
}
