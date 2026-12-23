import { app, BrowserWindow, ipcMain, Menu, session } from 'electron';
import { join } from 'node:path';
import type { Cambio } from '../compartido/tipos';
import { textos } from '../interfaz/textos';
import { leerDiagnostico } from './escritorio/diagnostico';
import { atenderActivaciones, mostrarEnPC } from './escritorio/notificador';
import { arrancar, mostrarVentana, type Nucleo } from './escritorio/principal';
import { crearPruebaDeAviso } from './escritorio/pruebaAviso';
import { crearRegistro } from './escritorio/registro';
import { CANAL_CAMBIO, registrarPuente } from './puente';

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

/** Avisa a la interfaz que algo cambio para que vuelva a consultar (12.4). */
function avisarCambio(cambio: Cambio): void {
  for (const v of BrowserWindow.getAllWindows()) {
    if (!v.isDestroyed()) v.webContents.send(CANAL_CAMBIO, cambio);
  }
}

const registro = crearRegistro(() => avisarCambio({ fichas: [], vistas: ['diagnostico'] }));

// H01.3: aviso de prueba por el mismo camino que usaran los avisos reales (21.12).
const prueba = crearPruebaDeAviso({
  registro, mostrar: mostrarEnPC, abrirVentana: mostrarVentana, textos: textos.avisoDePrueba,
});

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

  registrarPuente(ipcMain, {
    consultas: { diagnostico: () => leerDiagnostico(registro) },
    operaciones: { probarAviso: (operacionId, entrada) => prueba.probar(operacionId, entrada.esperaSegundos) },
    registrarFalla: (canal, nombre, error) =>
      console.error('ERROR_INTERNO', canal, nombre, error instanceof Error ? error.name : 'Error'),
  });

  // El programador ya despierta cada 60 s como maximo, pero aun no hay base de datos:
  // revisar() se llena en H01.8.
  return { revisar: () => {}, siguienteHecho: () => null, cerrar: () => {} };
}

/** Menu "Capturar" y atajo Ctrl+Alt+A. La ventana de captura rapida llega en H01.5. */
function abrirCaptura(): void {
  mostrarVentana();
  avisarCambio({ fichas: [], vistas: ['captura'] });
}

arrancar(crearNucleo, abrirCaptura);
