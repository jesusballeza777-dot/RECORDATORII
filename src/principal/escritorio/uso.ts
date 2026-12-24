import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { esquemaRegistroDeUso } from '../../compartido/esquemas';
import { anotarUso, REGISTRO_VACIO, type ParteDeUso, type RegistroDeUso } from '../../dominio/uso';

/**
 * Registro de uso (H10.5): qué pantallas se abren y qué días. Vive en un archivo de esta computadora, fuera de la base:
 * no entra al historial, no viaja en los respaldos y no sale de la PC. Si el archivo falta o está ilegible, se empieza
 * de nuevo; si no se puede escribir, el programa sigue igual (saber qué se usa nunca debe estorbar el trabajo).
 */
export function crearUso(ruta: string) {
  let enMemoria: RegistroDeUso | null = null;
  const leer = (): RegistroDeUso => {
    if (enMemoria) return enMemoria;
    try {
      const r = esquemaRegistroDeUso.safeParse(JSON.parse(readFileSync(ruta, 'utf8')));
      enMemoria = r.success ? (r.data as RegistroDeUso) : REGISTRO_VACIO;
    } catch { enMemoria = REGISTRO_VACIO; }
    return enMemoria;
  };
  return {
    leer,
    /** Anota la parte en el día dado. Devuelve true si escribió (la primera vez de ese día). */
    anotar(parte: ParteDeUso, hoy: string): boolean {
      const antes = leer(), despues = anotarUso(antes, parte, hoy);
      if (despues === antes) return false;
      enMemoria = despues;
      try { writeFileSync(`${ruta}.tmp`, JSON.stringify(despues), 'utf8'); renameSync(`${ruta}.tmp`, ruta); } catch { /* se queda en memoria */ }
      return true;
    },
  };
}
export type Uso = ReturnType<typeof crearUso>;
