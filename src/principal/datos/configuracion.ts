import type Database from 'better-sqlite3';
import { esquemasDeConfiguracion } from '../../compartido/esquemas';
import { CLAVES_DE_CONFIGURACION, CONFIGURACION_INICIAL, type Configuracion } from '../../dominio/configuracion';

/** Lee la configuracion del espacio. Lo que falta o no pasa su esquema toma el valor inicial (11.11). */
export function leerConfiguracion(db: Database.Database, espacioId: string): Configuracion {
  const filas = db.prepare('SELECT clave, valor FROM configuracion WHERE espacio_id = ?').all(espacioId) as { clave: string; valor: string }[];
  const guardado = new Map(filas.map((f) => [f.clave, f.valor]));
  const c = structuredClone(CONFIGURACION_INICIAL) as unknown as Record<string, unknown>;
  for (const clave of CLAVES_DE_CONFIGURACION) {
    const texto = guardado.get(clave);
    if (texto === undefined) continue;
    try {
      const r = esquemasDeConfiguracion[clave].safeParse(JSON.parse(texto));
      if (r.success) c[clave] = r.data;
    } catch { /* valor ilegible: se queda el inicial */ }
  }
  return c as unknown as Configuracion;
}

/** Datos internos del programa guardados junto a la configuracion (no los edita Francisco). */
export function leerDato<T>(db: Database.Database, espacioId: string, clave: string): T | null {
  const f = db.prepare('SELECT valor FROM configuracion WHERE espacio_id = ? AND clave = ?').get(espacioId, clave) as { valor: string } | undefined;
  if (!f) return null;
  try { return JSON.parse(f.valor) as T; } catch { return null; }
}
