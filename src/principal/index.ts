import { app, BrowserWindow, ipcMain, Menu, session } from 'electron';
import { join } from 'node:path';
import { leerDiagnostico } from './escritorio/diagnostico';
import { crearRegistro } from './escritorio/registro';
import { ErrorEsperado, registrarPuente } from './puente';

// Arranque de AXIOM. H01.1: una ventana segura que muestra el diagnostico.

// En desarrollo y en pruebas los datos viven aparte de los del programa instalado (12.8).
if (!app.isPackaged) {
  app.setPath('userData', process.env.AXIOM_DATOS ?? join(app.getPath('appData'), 'AXIOM-desarrollo'));
}

// AXIOM funciona sin internet (2.4). Se apagan las conexiones que Chromium hace por su cuenta
// (actualizador de componentes y servicios en segundo plano). Ver ESTADO.md, decision L03.
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('disable-background-networking');

const registro = crearRegistro();

void app.whenReady().then(() => {
  // Seguridad (12.6): sin permisos del navegador y sin menu con herramientas de desarrollo.
  session.defaultSession.setPermissionRequestHandler((_contenido, _permiso, responder) => responder(false));
  if (app.isPackaged) Menu.setApplicationMenu(null);

  registrarPuente(ipcMain, {
    consultas: { diagnostico: () => leerDiagnostico(registro) },
    operaciones: { probarAviso: () => { throw new ErrorEsperado('NO_DISPONIBLE'); } },
    registrarFalla: (canal, nombre, error) =>
      console.error('ERROR_INTERNO', canal, nombre, error instanceof Error ? error.name : 'Error'),
  });

  const ventana = new BrowserWindow({
    width: 1280, height: 800, minWidth: 960, minHeight: 640, show: false, title: 'AXIOM',
    webPreferences: {
      preload: join(__dirname, '../puente/index.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true,
      devTools: !app.isPackaged,
    },
  });
  ventana.once('ready-to-show', () => ventana.show());
  ventana.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  ventana.webContents.on('will-navigate', (e) => e.preventDefault());
  void ventana.loadFile(join(__dirname, '../interfaz/index.html'));
});

app.on('window-all-closed', () => app.quit());
