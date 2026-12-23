import { safeStorage } from 'electron';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import type { AlmacenDeFrase } from '../respaldos/servicio';

/**
 * La frase del respaldo automatico, protegida por Windows (safeStorage, 17.3). Vive en un archivo
 * aparte de la base: solo la sesion de Windows de Francisco en esta PC puede leerla.
 */
export function crearAlmacenDeFrase(ruta: string): AlmacenDeFrase {
  return {
    disponible: () => safeStorage.isEncryptionAvailable(),
    leer() {
      try { return safeStorage.decryptString(readFileSync(ruta)); } catch { return null; }
    },
    guardar(frase) {
      writeFileSync(`${ruta}.tmp`, safeStorage.encryptString(frase));
      renameSync(`${ruta}.tmp`, ruta);
    },
  };
}

/** Solo para los recorridos automaticos (banco de pruebas): sin proteccion, con frases inventadas. */
export function crearAlmacenDePrueba(ruta: string): AlmacenDeFrase {
  return {
    disponible: () => true,
    leer() { try { return Buffer.from(readFileSync(ruta, 'utf8'), 'base64').toString('utf8'); } catch { return null; } },
    guardar(frase) { writeFileSync(ruta, Buffer.from(frase, 'utf8').toString('base64'), 'utf8'); },
  };
}
