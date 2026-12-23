import { app, BrowserWindow, ipcMain, Menu, session } from 'electron';
import { DateTime } from 'luxon';
import { join } from 'node:path';
import type { Entrada } from '../compartido/esquemas';
import type { Cambio, EstadoBase, OrdenDeEscritorio } from '../compartido/tipos';
import { abrirBase } from './datos/conexion';
import { ErrorOperacion } from './datos/ejecutar';
import { crearDatos, type Datos } from './datos/nucleo';
import { textos } from '../interfaz/textos';
import { crearBorrador } from './escritorio/borrador';
import { crearCaptura } from './escritorio/captura';
import { leerDiagnostico } from './escritorio/diagnostico';
import { atenderActivaciones, mostrarEnPC } from './escritorio/notificador';
import { arrancar, mostrarVentana, type Nucleo } from './escritorio/principal';
import { crearPruebaDeAviso } from './escritorio/pruebaAviso';
import { crearRegistro } from './escritorio/registro';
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
function abrirDatos(): { datos: Datos | null; estado: EstadoBase } {
  const carpeta = app.getPath('userData');
  try {
    const { db } = abrirBase({
      ruta: join(carpeta, 'axiom.db'),
      dirSql: join(__dirname, '../../sql'),
      dirCopias: join(carpeta, 'copias-antes-de-migrar'),
      marca: DateTime.now().toFormat('yyyy-MM-dd-HHmmss'),
    });
    return { datos: crearDatos(db, () => new Date()), estado: 'lista' };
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

  // Clic en un aviso viejo o con el programa cerrado (10.5). Va despues de app.whenReady().
  atenderActivaciones(prueba.salidas);

  const { datos, estado } = abrirDatos();
  const conDatos = (): Datos => {
    if (!datos) throw new ErrorEsperado(estado === 'mas_nueva' ? 'BASE_MAS_NUEVA' : 'BASE_DANADA');
    return datos;
  };

  /** Ordenes que mueven ventanas o archivos de trabajo. Ninguna escribe en la base. */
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
  };
  const esDeEscritorio = (n: string): n is OrdenDeEscritorio => n in escritorio;

  registrarPuente(ipcMain, {
    consultar: (nombre, entrada) => {
      if (nombre === 'diagnostico') return leerDiagnostico(registro, estado);
      if (nombre === 'borrador') return borrador.leer();
      return conDatos().consultas[nombre](entrada as never);
    },
    ordenar: (nombre, operacionId, entrada) => {
      if (esDeEscritorio(nombre)) return escritorio[nombre](operacionId, entrada as never);
      const resultado = conDatos().ordenar(nombre, operacionId, entrada as never);
      // Despues de confirmar la transaccion: las pantallas vuelven a consultar (12.5).
      avisarCambio({ fichas: [], vistas: ['*'] });
      return resultado;
    },
    registrarFalla: (canal, nombre, error) =>
      console.error('ERROR_INTERNO', canal, nombre, error instanceof Error ? error.name : 'Error',
        // Los candados de la base (13.2) traen un codigo, nunca datos del negocio.
        error instanceof Error && /^[A-Z_]+$/.test(error.message) ? error.message : ''),
  });

  // El programador ya despierta cada 60 s como maximo; revisar() se llena en H01.8.
  return { revisar: () => {}, siguienteHecho: () => null, cerrar: () => { datos?.db.close(); } };
}

/** Menu "Capturar" y atajo Ctrl+Alt+A: abren la ventana de captura rapida. */
const abrirCaptura = (): void => captura.abrir();

arrancar(crearNucleo, abrirCaptura);
