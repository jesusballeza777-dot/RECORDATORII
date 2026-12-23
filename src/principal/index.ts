import { app, BrowserWindow, ipcMain, Menu, session } from 'electron';
import { DateTime } from 'luxon';
import { join } from 'node:path';
import type { Entrada } from '../compartido/esquemas';
import type { Cambio, EstadoBase, OrdenDeEscritorio } from '../compartido/tipos';
import { abrirBase } from './datos/conexion';
import { ErrorOperacion } from './datos/ejecutar';
import { crearDatos, type Datos } from './datos/nucleo';
import type { CentroDeAvisos, EstadoDeRespaldos, Momento } from '../compartido/tipos';
import { CONFIGURACION_INICIAL, type Configuracion } from '../dominio/configuracion';
import { numeroDeFicha, textos } from '../interfaz/textos';
import { crearBorrador } from './escritorio/borrador';
import { crearCaptura } from './escritorio/captura';
import { crearAjustes, leerAcercaDe } from './escritorio/ajustes';
import { leerDiagnostico } from './escritorio/diagnostico';
import { crearAlmacenDeFrase, crearAlmacenDePrueba } from './escritorio/frase';
import { crearBancoDePruebas, type BancoDePruebas } from './escritorio/modoPruebas';
import { atenderActivaciones, mostrarEnPC, retirarDePC, type Salidas } from './escritorio/notificador';
import { arrancar, despertar, mostrarVentana, rotularIcono, ventanaPrincipal, type Nucleo } from './escritorio/principal';
import { crearPruebaDeAviso, FICHA_DE_PRUEBA } from './escritorio/pruebaAviso';
import { crearRegistro } from './escritorio/registro';
import { crearProgramador, type Programador } from './programador/programador';
import { cambiarDeBase, crearRespaldos, type Respaldos } from './respaldos/servicio';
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

// H01.3: aviso de prueba por el mismo camino que usaran los avisos reales (21.12).
const prueba = crearPruebaDeAviso({
  registro, mostrar: mostrarEnPC, abrirVentana: mostrarVentana, textos: textos.avisoDePrueba,
});

/**
 * Abre axiom.db en la carpeta de datos del usuario (nunca en OneDrive ni en red, 13.3).
 * Si la base esta danada o es de un programa mas nuevo, AXIOM abre sin datos y lo explica.
 */
function abrirDatos(reloj: () => Date): { datos: Datos | null; estado: EstadoBase } {
  const carpeta = app.getPath('userData');
  try {
    const { db } = abrirBase({
      ruta: join(carpeta, 'axiom.db'),
      dirSql: join(__dirname, '../../sql'),
      dirCopias: join(carpeta, 'copias-antes-de-migrar'),
      marca: DateTime.now().toFormat('yyyy-MM-dd-HHmmss'),
    });
    return { datos: crearDatos(db, reloj), estado: 'lista' };
  } catch (e) {
    const codigo = e instanceof ErrorOperacion ? e.codigo : 'BASE_DANADA';
    console.error('BASE_NO_ABRE', codigo, e instanceof Error ? e.name : 'Error');
    return { datos: null, estado: codigo === 'BASE_MAS_NUEVA' ? 'mas_nueva' : 'danada' };
  }
}

/** Se llama una vez, cuando Electron esta listo y antes de crear la ventana. */
function crearNucleo(): Nucleo {
  // Seguridad (12.6): sin permisos del navegador y sin menu con herramientas de desarrollo.
  session.defaultSession.setPermissionRequestHandler((_contenido, _permiso, responder) => responder(false));
  if (app.isPackaged) Menu.setApplicationMenu(null);
  // Sin corrector ortografico de Chromium: baja su diccionario de internet (decision L03).
  session.defaultSession.setSpellCheckerEnabled(false);
  session.defaultSession.setSpellCheckerLanguages([]);

  // Solo al abrir desde el codigo para los recorridos automaticos. El programa instalado usa el reloj y Windows reales.
  const banco: BancoDePruebas | null = !app.isPackaged && process.env.AXIOM_PRUEBAS === '1'
    ? crearBancoDePruebas(process.env.AXIOM_ZONA ?? 'America/Monterrey') : null;

  const { datos, estado } = abrirDatos(banco?.reloj ?? (() => new Date()));
  const conDatos = (): Datos => {
    if (!datos) throw new ErrorEsperado(estado === 'mas_nueva' ? 'BASE_MAS_NUEVA' : 'BASE_DANADA');
    return datos;
  };

  // H01.10: lo que la configuracion cambia fuera de la base (atajo, tema, inicio con Windows).
  const ajustes = crearAjustes(banco?.simulacion ?? null);
  const configuracion = (): Configuracion =>
    datos ? datos.consultas.configuracion(undefined) as Configuracion : CONFIGURACION_INICIAL;
  ajustes.aplicar(configuracion());

  // H01.11: respaldos cifrados, restauracion y exportacion (17.3).
  const rutaDeLaBase = join(app.getPath('userData'), 'axiom.db');
  const respaldos: Respaldos | null = datos && crearRespaldos({
    db: datos.db,
    momento: () => datos.consultas.momento(undefined) as Momento,
    carpeta: () => configuracion().respaldo.carpeta,
    frase: banco ? crearAlmacenDePrueba(join(app.getPath('userData'), 'frase-de-prueba.txt'))
      : crearAlmacenDeFrase(join(app.getPath('userData'), 'frase-respaldo.bin')),
    carpetaDeDatos: app.getPath('userData'),
    versionConocida: datos.db.pragma('user_version', { simple: true }) as number,
  });
  const conRespaldos = (): Respaldos => { conDatos(); return respaldos!; };
  /** Tras restaurar: el programa instalado se vuelve a abrir solo; en los recorridos lo reabre la prueba. */
  const reiniciar = (): void => { if (!banco) app.relaunch(); app.exit(0); };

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
      const d = conDatos();
      // Si la frase no abre el archivo, esto lanza y la base en uso no se toca (T45).
      const r = conRespaldos().prepararRestauracion(e.archivo, e.frase);
      setTimeout(() => {
        try { d.db.close(); cambiarDeBase(rutaDeLaBase, r); }
        catch (falla) { console.error('RESTAURAR_FALLO', falla instanceof Error ? falla.name : 'Error'); }
        reiniciar();
      }, 600);                                                       // deja llegar la respuesta a la pantalla
      return { reinicia: true };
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
        const d = leerDiagnostico(registro, estado, configuracion().programa.atajo);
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
      return conDatos().consultas[nombre](entrada as never);
    },
    ordenar: (nombre, operacionId, entrada) => {
      if (esDeEscritorio(nombre)) return escritorio[nombre](operacionId, entrada as never);
      // Lo que puede fallar fuera de la base (atajo ocupado, carpeta sin permiso) se prueba antes de guardar.
      if (nombre === 'guardarConfiguracion') {
        const e = entrada as { clave: string; valor: unknown };
        ajustes.comprobar(e.clave, e.valor);
      }
      const resultado = conDatos().ordenar(nombre, operacionId, entrada as never);
      if (nombre === 'guardarConfiguracion') ajustes.aplicar(configuracion());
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
  const programador: Programador | null = datos && crearProgramador({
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
  });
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
      void respaldos?.siToca().then((r) => { if (r) avisarCambio({ fichas: [], vistas: ['*'] }); });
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
