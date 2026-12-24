import { app, BrowserWindow, ipcMain, Menu, session } from 'electron';
import { join } from 'node:path';
import type { Entrada } from '../compartido/esquemas';
import type { Cambio, EstadoBase, OrdenDeEscritorio } from '../compartido/tipos';
import { abrirBase, abrirSoloLectura, leerMigraciones } from './datos/conexion';
import { ErrorOperacion } from './datos/ejecutar';
import { crearDatos, crearDatosDeSoloLectura, type Datos } from './datos/nucleo';
import type { CentroDeAvisos, EstadoDeRespaldos, InformeDePeriodo, Momento } from '../compartido/tipos';
import { CONFIGURACION_INICIAL, type Configuracion } from '../dominio/configuracion';
import { marcaConSegundos } from '../dominio/fechas';
import { numeroDeFicha, textos } from '../interfaz/textos';
import { crearBorrador } from './escritorio/borrador';
import { crearUso } from './escritorio/uso';
import { resumirUso, type ResumenDeUso } from '../dominio/uso';
import { crearBurbuja } from './escritorio/burbuja';
import { crearCaptura } from './escritorio/captura';
import { crearAjustes, leerAcercaDe } from './escritorio/ajustes';
import { leerDiagnostico } from './escritorio/diagnostico';
import { imprimirPDF } from './escritorio/imprimir';
import { contenidoDeExportacion, guardarExportacion } from './informes/exportar';
import { crearAlmacenDeFrase, crearAlmacenDePrueba } from './escritorio/frase';
import { crearBancoDePruebas, type BancoDePruebas } from './escritorio/modoPruebas';
import { atenderActivaciones, mostrarEnPC, retirarDePC, type Salidas } from './escritorio/notificador';
import { arrancar, despertar, mostrarVentana, rotularIcono, ventanaPrincipal, type Nucleo } from './escritorio/principal';
import { crearPruebaDeAviso, FICHA_DE_PRUEBA } from './escritorio/pruebaAviso';
import { crearRegistro } from './escritorio/registro';
import { limpiarMedicionesViejas, medirConFicticios, medirConMisDatos } from './rendimiento/medicion';
import { crearProgramador, type Programador } from './programador/programador';
import {
  aplicarRestauracionPendiente, crearRespaldos, dejarRestauracionPendiente, prepararRescate, type Respaldos,
} from './respaldos/servicio';
import { CANAL_CAMBIO, ErrorEsperado, registrarPuente } from './puente';

// Arranque de AXIOM (apartado 12.3). La ventana, el icono junto al reloj, la instancia unica
// y el ciclo del programador vienen de escritorio/principal.ts (apartado 21.11).

// En desarrollo y en pruebas los datos viven aparte de los del programa instalado (12.8).
if (!app.isPackaged) {
  app.setPath('userData', process.env.AXIOM_DATOS ?? join(app.getPath('appData'), 'AXIOM-desarrollo'));
}

// AXIOM funciona sin internet (2.4). Se apagan las conexiones que Chromium hace por su cuenta
// (actualizador de componentes y servicios en segundo plano). Ver ESTADO.md, decision L03.
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('disable-background-networking');
// Calendarios y controles del sistema en español de Mexico (dd/mm/aaaa), sin depender de la PC.
app.commandLine.appendSwitch('lang', 'es-MX');

/** Avisa a la interfaz que algo cambio para que vuelva a consultar (12.4). */
function avisarCambio(cambio: Cambio): void {
  for (const v of BrowserWindow.getAllWindows()) {
    if (!v.isDestroyed()) v.webContents.send(CANAL_CAMBIO, cambio);
  }
}

const registro = crearRegistro(() => avisarCambio({ fichas: [], vistas: ['diagnostico'] }));

// H01.5: captura rapida y su borrador.
const captura = crearCaptura(() => avisarCambio({ fichas: [], vistas: ['captura:mostrar'] }));
const borrador = crearBorrador(join(app.getPath('userData'), 'borrador-captura.json'));
/** Qué pantallas se abren y qué días (H10.5). Archivo local: no entra a la base ni a los respaldos, ni sale de la PC. */
const uso = crearUso(join(app.getPath('userData'), 'uso.json'));

// H01.3: aviso de prueba por el mismo camino que usaran los avisos reales (21.12).
const prueba = crearPruebaDeAviso({
  registro, mostrar: mostrarEnPC, abrirVentana: mostrarVentana, textos: textos.avisoDePrueba,
});

/**
 * Abre axiom.db en la carpeta de datos del usuario (nunca en OneDrive ni en red, 13.3).
 * Si la base es de un programa mas nuevo, AXIOM abre sin datos y lo explica.
 * Si esta dañada, intenta abrirla solo para leer (14.3) y ofrece restaurar un respaldo.
 */
const DIR_SQL = join(__dirname, '../../sql');
function abrirDatos(reloj: () => Date): { datos: Datos | null; estado: EstadoBase } {
  const carpeta = app.getPath('userData');
  const ruta = join(carpeta, 'axiom.db');
  try {
    const { db } = abrirBase({
      ruta, dirSql: DIR_SQL,
      dirCopias: join(carpeta, 'copias-antes-de-migrar'),
      marca: marcaConSegundos(new Date()),
    });
    return { datos: crearDatos(db, reloj), estado: 'lista' };
  } catch (e) {
    const codigo = e instanceof ErrorOperacion ? e.codigo : 'BASE_DANADA';
    console.error('BASE_NO_ABRE', codigo, e instanceof Error ? e.name : 'Error');
    if (codigo === 'BASE_MAS_NUEVA') return { datos: null, estado: 'mas_nueva' };
    try { return { datos: crearDatosDeSoloLectura(abrirSoloLectura(ruta), reloj), estado: 'danada' }; }
    catch { return { datos: null, estado: 'danada' }; }
  }
}

/** Se llama una vez, cuando Electron esta listo y antes de crear la ventana. */
function crearNucleo(): Nucleo {
  // Si AXIOM se cerró a media medición de rapidez, su base de datos ficticios quedó en la carpeta temporal: se borra al abrir.
  limpiarMedicionesViejas(app.getPath('temp'));
  // Seguridad (12.6): sin permisos del navegador y sin menu con herramientas de desarrollo.
  session.defaultSession.setPermissionRequestHandler((_contenido, _permiso, responder) => responder(false));
  if (app.isPackaged) Menu.setApplicationMenu(null);
  // Sin corrector ortografico de Chromium: baja su diccionario de internet (decision L03).
  session.defaultSession.setSpellCheckerEnabled(false);
  session.defaultSession.setSpellCheckerLanguages([]);

  // Solo al abrir desde el codigo para los recorridos automaticos. El programa instalado usa el reloj y Windows reales.
  const banco: BancoDePruebas | null = !app.isPackaged && process.env.AXIOM_PRUEBAS === '1'
    ? crearBancoDePruebas(process.env.AXIOM_ZONA ?? 'America/Monterrey') : null;

  // Restaurar, segunda mitad: si el programa se cerro para cambiar de base, se cambia ahora, antes de abrirla.
  const rutaDeLaBase = join(app.getPath('userData'), 'axiom.db');
  const restauracion = aplicarRestauracionPendiente(app.getPath('userData'), rutaDeLaBase);

  // H10.3 · Cuánto tarda en abrir, para que se pueda leer en Diagnóstico › Rapidez (en la PC de quien lo usa).
  const antesDeLaBase = performance.now();
  const { datos, estado } = abrirDatos(banco?.reloj ?? (() => new Date()));
  const arranque: { baseMs: number; hoyMs: number | null } = { baseMs: Math.round(performance.now() - antesDeLaBase), hoyMs: null };
  /** Para leer: sirve tambien la base dañada abierta en solo lectura. */
  const conDatos = (): Datos => {
    if (!datos) throw new ErrorEsperado(estado === 'mas_nueva' ? 'BASE_MAS_NUEVA' : 'BASE_DANADA');
    return datos;
  };
  /** Para guardar: solo una base sana. */
  const paraGuardar = (): Datos => {
    if (estado !== 'lista') throw new ErrorEsperado(estado === 'mas_nueva' ? 'BASE_MAS_NUEVA' : 'BASE_DANADA');
    return conDatos();
  };

  // H01.10: lo que la configuracion cambia fuera de la base (atajo, tema, inicio con Windows).
  const ajustes = crearAjustes(banco?.simulacion ?? null);
  const configuracion = (): Configuracion => {
    if (!datos) return CONFIGURACION_INICIAL;
    // Una base dañada puede fallar al leerse: el programa sigue con los valores de fabrica para poder rescatarla.
    try { return datos.consultas.configuracion(undefined) as Configuracion; }
    catch (e) { if (estado === 'lista') throw e; return CONFIGURACION_INICIAL; }
  };
  ajustes.aplicar(configuracion());

  // Burbuja flotante: lo que viene y cuanto falta, siempre encima. Se crea despues de la ventana principal.
  const burbuja = crearBurbuja(join(app.getPath('userData'), 'burbuja.json'));
  // Solo para las pruebas automaticas (nunca en el programa instalado): los recorridos de F01 cuentan ventanas sin la burbuja.
  const sinBurbuja = !app.isPackaged && process.env.AXIOM_SIN_BURBUJA === '1';
  const acomodarBurbuja = (): void => burbuja.mostrar(!sinBurbuja && estado === 'lista' && configuracion().burbuja.activa);
  // La burbuja nace cuando la ventana principal YA cargo: asi la principal siempre es la primera ventana del programa.
  const trasLaPrincipal = (intentos = 0): void => {
    const v = ventanaPrincipal();
    if (!v) { if (intentos < 100) setTimeout(() => trasLaPrincipal(intentos + 1), 50); else acomodarBurbuja(); return; }
    if (v.webContents.isLoading()) {
      v.webContents.once('did-finish-load', acomodarBurbuja);
      v.webContents.once('did-fail-load', acomodarBurbuja);
    } else acomodarBurbuja();
  };
  setImmediate(trasLaPrincipal);

  // H01.11: respaldos cifrados, restauracion y exportacion (17.3).
  const respaldos: Respaldos | null = datos && estado === 'lista' ? crearRespaldos({
    db: datos.db,
    momento: () => datos.consultas.momento(undefined) as Momento,
    carpeta: () => configuracion().respaldo.carpeta,
    frase: banco ? crearAlmacenDePrueba(join(app.getPath('userData'), 'frase-de-prueba.txt'))
      : crearAlmacenDeFrase(join(app.getPath('userData'), 'frase-respaldo.bin')),
    carpetaDeDatos: app.getPath('userData'),
    versionConocida: datos.db.pragma('user_version', { simple: true }) as number,
  }) : null;
  const conRespaldos = (): Respaldos => { paraGuardar(); return respaldos!; };
  /**
   * Tras restaurar: el programa instalado se vuelve a abrir solo, y con la ventana a la vista aunque
   * hubiera arrancado oculto con Windows. En los recorridos lo reabre la prueba.
   */
  const reiniciar = (): void => {
    if (!banco) app.relaunch({ args: process.argv.slice(1).filter((a) => a !== '--oculto') });
    app.exit(0);
  };

  let midiendo = false, avanceAvisado = -1;
  const fichasDePrueba = Math.max(50, Math.min(10_000, Number(process.env.AXIOM_MEDIR_FICHAS) || 200));
  /** Ordenes que mueven ventanas o archivos de trabajo. Ninguna pasa por ejecutar(); solo los respaldos anotan su propia tabla. */
  const escritorio: { [K in OrdenDeEscritorio]: (operacionId: string, e: Entrada<K>) => unknown } = {
    probarAviso: (operacionId, e) => prueba.probar(operacionId, e.esperaSegundos),
    abrirCaptura: () => { captura.abrir(); return null; },
    cerrarCaptura: () => { captura.cerrar(); return null; },
    guardarBorrador: (_id, e) => { borrador.guardar(e); return null; },
    abrirFicha: (_id, e) => {
      mostrarVentana();
      avisarCambio({ fichas: [e.fichaId], vistas: ['ir:ficha'] });
      return null;
    },
    elegirCarpeta: () => ajustes.elegirCarpeta(ventanaPrincipal()),
    guardarFrase: (_id, e) => {
      const r = conRespaldos().guardarFrase(e.frase, e.confirmacion);
      avisarCambio({ fichas: [], vistas: ['*'] });
      setImmediate(despertar);                                       // con frase y carpeta, toca el primer respaldo
      return r;
    },
    respaldar: async () => {
      try { return await conRespaldos().respaldar(); } finally { avisarCambio({ fichas: [], vistas: ['*'] }); }
    },
    elegirRespaldo: () => ajustes.elegirRespaldo(ventanaPrincipal(), configuracion().respaldo.carpeta),
    restaurar: (_id, e) => {
      if (estado === 'mas_nueva') throw new ErrorEsperado('BASE_MAS_NUEVA');
      // Si la frase no abre el archivo, esto lanza y la base en uso no se toca (T45).
      // Con la base dañada no hay copia que sacar: el archivo dañado se aparta entero y no se borra.
      const r = respaldos
        ? respaldos.prepararRestauracion(e.archivo, e.frase)
        : prepararRescate({
          archivo: e.archivo, frase: e.frase, carpetaDeDatos: app.getPath('userData'),
          marca: marcaConSegundos(banco?.reloj() ?? new Date()), versionConocida: leerMigraciones(DIR_SQL).at(-1)?.numero ?? 0,
        });
      dejarRestauracionPendiente(app.getPath('userData'), r);
      setTimeout(() => {
        try { if (datos?.db.open) datos.db.close(); } catch { /* el cambio se hace al volver a abrir */ }
        reiniciar();
      }, 600);                                                       // deja llegar la respuesta a la pantalla
      return { reinicia: true };
    },
    abrirPrincipal: (_id, e) => {
      mostrarVentana();
      if (e.ir) avisarCambio({ fichas: [], vistas: [`ir:${e.ir}`] });
      return null;
    },
    burbuja: (_id, e) => burbuja.cambiarModo(e.modo),
    // Exportar un informe emitido (H06.4): solo lee la base y escribe un archivo donde la persona diga.
    exportarInforme: async (_id, e) => {
      const p = conDatos().consultas.informe({ tipo: e.tipo, periodo: e.periodo, version: e.version }) as InformeDePeriodo;
      if (!p.informe) throw new ErrorOperacion('INFORME_NO_ENCONTRADO');
      const { carpeta } = await ajustes.elegirCarpeta(ventanaPrincipal());
      if (!carpeta) return null;
      return guardarExportacion(p, e.formato, carpeta, await contenidoDeExportacion(p, e.formato, imprimirPDF));
    },
    // H10.3 · Medir la rapidez. Con los datos propios solo lee. Con ficticios trabaja en una base aparte, en la carpeta
    // temporal de Windows, que se borra al terminar: la base de la persona no se abre de nuevo, no se copia y no se toca.
    // H10.5: el día sale del reloj del programa (el mismo de los avisos). Sin base no hay reloj: no se anota.
    anotarUso: (_id, e) => {
      let hoy: string;
      try { hoy = (conDatos().consultas.momento(undefined) as Momento).hoy; } catch { return null; }
      if (uso.anotar(e.parte, hoy)) avisarCambio({ fichas: [], vistas: ['uso'] });
      return null;
    },
    medirRapidez: async (_id, e) => {
      if (e.con === 'mis_datos') return medirConMisDatos(conDatos());
      if (midiendo) throw new ErrorEsperado('MEDICION_EN_CURSO');
      midiendo = true;
      try {
        return await medirConFicticios({
          dirSql: DIR_SQL, raizTemporal: app.getPath('temp'),
          // El programa de pruebas mide con poco para no tardar; AXIOM_MEDIR_FICHAS le pide otro volumen (solo ahí).
          volumen: banco ? { fichas: fichasDePrueba, eventos: fichasDePrueba * 10 } : { fichas: 10_000, eventos: 100_000 },
          pausa: () => new Promise<void>((seguir) => { setImmediate(seguir); }),
          alAvanzar: (f) => {
            const porciento = Math.floor(f * 100);
            if (porciento !== avanceAvisado) { avanceAvisado = porciento; avisarCambio({ fichas: [], vistas: [`medicion:${porciento}`] }); }
          },
        });
      } finally { midiendo = false; avanceAvisado = -1; }
    },
    exportar: async (_id, e) => {
      const r = conRespaldos();
      const { carpeta } = await ajustes.elegirCarpeta(ventanaPrincipal());
      return carpeta ? r.exportar(e.formato, carpeta) : null;
    },
  };
  const esDeEscritorio = (n: string): n is OrdenDeEscritorio => n in escritorio;

  registrarPuente(ipcMain, {
    consultar: (nombre, entrada) => {
      // Con el banco de pruebas, "Windows" es simulado y siempre acepta avisos.
      if (nombre === 'diagnostico') {
        const d = leerDiagnostico(registro, estado, configuracion().programa.atajo, { restauracion, soloLectura: estado === 'danada' && datos !== null, arranque: { ...arranque } });
        return banco ? { ...d, avisosSoportados: true } : d;
      }
      if (nombre === 'acercaDe') {
        const d = conDatos();
        return leerAcercaDe({
          ...(d.consultas.momento(undefined) as Momento),
          rutaDeLaBase: join(app.getPath('userData'), 'axiom.db'),
          atajoPedido: configuracion().programa.atajo,
          inicioConWindows: ajustes.inicioConWindows(),
          ultimoAvisoEnviado: (d.consultas.avisos(undefined) as CentroDeAvisos).ultimoEnviado,
          ultimoRespaldo: respaldos?.estado().ultimo?.creadoEn ?? null,
        });
      }
      if (nombre === 'respaldos') return conRespaldos().estado() satisfies EstadoDeRespaldos;
      if (nombre === 'borrador') return borrador.leer();
      if (nombre === 'uso') return resumirUso(uso.leer(), configuracion().menu.ocultas, (conDatos().consultas.momento(undefined) as Momento).hoy) satisfies ResumenDeUso;
      if (nombre === 'burbuja') return burbuja.estado();
      const respuesta = conDatos().consultas[nombre](entrada as never);
      // process.uptime() cuenta desde que arrancó el programa: la primera respuesta de Hoy marca cuánto tardó en abrir.
      if (nombre === 'hoy' && arranque.hoyMs === null) arranque.hoyMs = Math.round(process.uptime() * 1000);
      return respuesta;
    },
    ordenar: (nombre, operacionId, entrada) => {
      if (esDeEscritorio(nombre)) return escritorio[nombre](operacionId, entrada as never);
      // Lo que puede fallar fuera de la base (atajo ocupado, carpeta sin permiso) se prueba antes de guardar.
      if (nombre === 'guardarConfiguracion') {
        const e = entrada as { clave: string; valor: unknown };
        ajustes.comprobar(e.clave, e.valor);
      }
      const atajoAnterior = configuracion().programa.atajo;
      let resultado: unknown;
      try { resultado = paraGuardar().ordenar(nombre, operacionId, entrada as never); } catch (falla) {
        // Si no se guardo, el atajo que ya se habia probado vuelve a ser el de antes.
        if (nombre === 'guardarConfiguracion') ajustes.restablecerAtajo(atajoAnterior);
        throw falla;
      }
      if (nombre === 'guardarConfiguracion') { ajustes.aplicar(configuracion()); acomodarBurbuja(); }
      // Despues de confirmar la transaccion: las pantallas vuelven a consultar (12.5)
      // y el programador revisa: lo guardado pudo crear, mover o resolver un aviso.
      avisarCambio({ fichas: [], vistas: ['*'] });
      setImmediate(despertar);
      return resultado;
    },
    registrarFalla: (canal, nombre, error) =>
      console.error('ERROR_INTERNO', canal, nombre, error instanceof Error ? error.name : 'Error',
        // Los candados de la base (13.2) traen un codigo, nunca datos del negocio.
        error instanceof Error && /^[A-Z_]+$/.test(error.message) ? error.message : ''),
  });

  // H01.8: programador de avisos reales. Primero guarda el aviso, despues llama a Windows.
  const programador: Programador | null = datos && estado === 'lista' ? crearProgramador({
    datos,
    mostrar: banco?.mostrar ?? mostrarEnPC,
    retirar: banco?.retirar ?? retirarDePC,
    abrirFicha: (fichaId) => { mostrarVentana(); avisarCambio({ fichas: [fichaId], vistas: ['ir:ficha'] }); },
    abrirAvisos: () => { mostrarVentana(); avisarCambio({ fichas: [], vistas: ['ir:avisos'] }); },
    alCambiar: (fichas) => {
      avisarCambio({ fichas, vistas: ['*'] });
      const fallidos = (datos.consultas.avisos(undefined) as CentroDeAvisos).fallidos;
      rotularIcono(fallidos > 0 ? textos.icono.conFalla : textos.icono.normal);
    },
    textos: { ...textos.avisosPC, numero: numeroDeFicha },
  }) : null;
  // Al mover el reloj de prueba, el programador revisa y las pantallas vuelven a preguntar la hora.
  banco?.conectar(() => { despertar(); avisarCambio({ fichas: [], vistas: ['*'] }); });

  // Clic en un aviso viejo o con el programa cerrado (10.5). Va despues de app.whenReady().
  // El aviso de prueba y los avisos reales comparten el camino; la ficha ficticia decide a quien le toca.
  const esPrueba = (clave: string): boolean => clave === `ficha-${FICHA_DE_PRUEBA}`;
  const salidas: Salidas = {
    abrir: (clave) => (esPrueba(clave) || !programador ? prueba.salidas : programador.salidas).abrir(clave),
    posponer: (clave, minutos) => (esPrueba(clave) || !programador ? prueba.salidas : programador.salidas).posponer(clave, minutos),
    resultado: () => undefined,
    activacion: prueba.salidas.activacion,
  };
  atenderActivaciones(salidas);

  return {
    // Un fallo aqui (base ocupada, disco lleno) no debe tirar el programa: se anota y se reintenta al siguiente ciclo.
    revisar: () => {
      // Primer uso del dia: respaldo automatico si hay carpeta y frase (17.3). No espera ni detiene los avisos.
      void respaldos?.siToca().then((r) => { if (r) avisarCambio({ fichas: [], vistas: ['*'] }); })
        .catch((e: unknown) => console.error('RESPALDO_FALLO', e instanceof Error ? e.name : 'Error'));
      try { programador?.revisar(); } catch (e) { console.error('PROGRAMADOR_FALLO', e instanceof ErrorOperacion ? e.codigo : e instanceof Error ? e.name : 'Error'); }
    },
    siguienteHecho: () => { try { return programador?.siguienteHecho() ?? null; } catch { return null; } },
    cerrar: () => { if (datos?.db.open) datos.db.close(); },
    atajo: () => configuracion().programa.atajo,
  };
}

/** Menu "Capturar" y atajo Ctrl+Alt+A: abren la ventana de captura rapida. */
const abrirCaptura = (): void => captura.abrir();

arrancar(crearNucleo, abrirCaptura);
