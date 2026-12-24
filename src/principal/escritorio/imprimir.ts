import { BrowserWindow } from 'electron';

/**
 * Imprime una pagina a PDF (H06.4) en una ventana que no se ve. La pagina es fija: no corre programas,
 * no abre otras ventanas y no navega a ningun lado. Carta, con los fondos de la pagina.
 */
export async function imprimirPDF(pagina: string): Promise<Buffer> {
  const v = new BrowserWindow({
    show: false, width: 816, height: 1056, skipTaskbar: true, focusable: false,
    // Sin sesion propia: usa la del programa, que ya tiene apagado el corrector (una sesion nueva intentaria bajar un diccionario de internet).
    webPreferences: { javascript: false, sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true, spellcheck: false },
  });
  try {
    v.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    await v.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(pagina)}`);
    v.webContents.on('will-navigate', (e) => e.preventDefault());
    return await v.webContents.printToPDF({ pageSize: 'Letter', printBackground: true, preferCSSPageSize: true });
  } finally {
    if (!v.isDestroyed()) v.destroy();
  }
}
