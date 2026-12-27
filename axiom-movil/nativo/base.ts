// La base del teléfono. Antes de actualizar su estructura guarda una copia; nunca crea una base vacía encima de datos que no reconoce.
import { backupDatabaseSync, openDatabaseSync } from "expo-sqlite";
import { preparar, versionDe, VERSION_DEL_ESQUEMA } from "../datos/migraciones";
import type { Base } from "../datos/base";
import { ahora } from "./reloj";

/** El mismo archivo del piloto: quien ya lo usaba conserva sus datos. */
const ARCHIVO = "personal-piloto-v1.db";

export async function abrirBase(): Promise<Base> {
  const db = openDatabaseSync(ARCHIVO);
  const version = versionDe(db);
  const tieneDatos = db.getAllSync<{ n: number }>("SELECT COUNT(*) n FROM sqlite_master WHERE type='table' AND name='ficha'")[0]?.n === 1;
  if (tieneDatos && version < VERSION_DEL_ESQUEMA) {
    // Copia de seguridad local antes de tocar la estructura. Se queda en el teléfono, junto a la base.
    const copia = openDatabaseSync(`personal-respaldo-antes-de-v${VERSION_DEL_ESQUEMA}.db`);
    try {
      backupDatabaseSync({ sourceDatabase: db, destDatabase: copia });
    } finally {
      copia.closeSync();
    }
  }
  preparar(db, ahora());
  return db;
}
