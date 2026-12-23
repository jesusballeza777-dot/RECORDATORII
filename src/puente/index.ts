import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { Axiom, Cambio, Consulta, Operacion, Respuesta } from '../compartido/tipos';

// Lo unico visible para la interfaz: window.axiom con tres funciones (apartado 12.4).
// Los nombres de canal se repiten aqui a proposito: este archivo corre aislado (sandbox)
// y no debe arrastrar codigo del proceso principal.
const axiom: Axiom = {
  consultar: <T>(nombre: Consulta, entrada: unknown) =>
    ipcRenderer.invoke('axiom:consultar', nombre, entrada) as Promise<Respuesta<T>>,
  ordenar: <T>(nombre: Operacion, operacionId: string, entrada: unknown) =>
    ipcRenderer.invoke('axiom:ordenar', nombre, operacionId, entrada) as Promise<Respuesta<T>>,
  alCambiar: (fn: (cambio: Cambio) => void) => {
    const escucha = (_evento: IpcRendererEvent, cambio: Cambio): void => fn(cambio);
    ipcRenderer.on('axiom:cambio', escucha);
    return () => { ipcRenderer.removeListener('axiom:cambio', escucha); };
  },
};

contextBridge.exposeInMainWorld('axiom', axiom);
