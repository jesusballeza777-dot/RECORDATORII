/// <reference types="vite/client" />
import type { Axiom } from '../compartido/tipos';

declare global {
  interface Window {
    /** Lo unico que la interfaz puede usar del sistema (apartado 12.4). */
    axiom: Axiom;
  }
}
