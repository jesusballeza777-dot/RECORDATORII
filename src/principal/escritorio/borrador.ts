import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { entradaGuardarBorrador } from '../../compartido/esquemas';
import type { Borrador } from '../../compartido/tipos';

/**
 * Borrador de la captura rapida (H01.5). Vive en un archivo aparte de la base para que un
 * cierre inesperado no lo pierda y para no llenar el historial con cada tecla.
 * Se escribe completo y se renombra: nunca queda un archivo a medias.
 */
export function crearBorrador(ruta: string) {
  return {
    leer(): Borrador | null {
      try {
        const b = entradaGuardarBorrador.safeParse(JSON.parse(readFileSync(ruta, 'utf8')));
        return b.success && b.data.texto.trim().length > 0 ? b.data : null;
      } catch { return null; }
    },
    guardar(b: Borrador): void {
      if (b.texto.trim().length === 0) { rmSync(ruta, { force: true }); return; }
      writeFileSync(`${ruta}.tmp`, JSON.stringify(b), 'utf8');
      renameSync(`${ruta}.tmp`, ruta);
    },
  };
}
export type AlmacenDeBorrador = ReturnType<typeof crearBorrador>;
