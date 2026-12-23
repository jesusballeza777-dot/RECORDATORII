// Codigo de referencia del apartado 21.10.
import Database from 'better-sqlite3';
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync, rmSync } from 'node:fs';

const FIRMA = Buffer.from('AXIOMBK1');
const llave = (frase: string, sal: Buffer) =>
  scryptSync(frase.normalize('NFC'), sal, 32, { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 });

/** Copia consistente, revisada y cifrada con la frase de Francisco (AES-256-GCM). */
export async function respaldar(db: Database.Database, destino: string, frase: string): Promise<number> {
  const claro = `${destino}.tmp.db`, parcial = `${destino}.parcial`;
  try {
    await db.backup(claro);
    revisarBase(claro);
    const sal = randomBytes(16), iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', llave(frase, sal), iv);
    const cuerpo = Buffer.concat([c.update(readFileSync(claro)), c.final()]);
    writeFileSync(parcial, Buffer.concat([FIRMA, sal, iv, c.getAuthTag(), cuerpo]));
    descifrar(parcial, frase);                                      // comprueba que abre
    renameSync(parcial, destino);
    return cuerpo.length;
  } finally { rmSync(claro, { force: true }); rmSync(parcial, { force: true }); }
}

export function descifrar(ruta: string, frase: string): Buffer {
  const b = readFileSync(ruta);
  if (!b.subarray(0, 8).equals(FIRMA)) throw new Error('RESPALDO_INVALIDO');
  const d = createDecipheriv('aes-256-gcm', llave(frase, b.subarray(8, 24)), b.subarray(24, 36));
  d.setAuthTag(b.subarray(36, 52));
  try { return Buffer.concat([d.update(b.subarray(52)), d.final()]); }
  catch { throw new Error('FRASE_INCORRECTA_O_ARCHIVO_DANADO'); }
}

export function revisarBase(ruta: string): void {
  const x = new Database(ruta, { readonly: true });
  try {
    if (x.pragma('integrity_check', { simple: true }) !== 'ok') throw new Error('BASE_DANADA');
    if ((x.pragma('foreign_key_check') as unknown[]).length > 0) throw new Error('RELACIONES_ROTAS');
  } finally { x.close(); }
}

/** Escribe la base restaurada en una ruta nueva. Nunca pisa la base en uso. */
export function restaurarEn(respaldo: string, frase: string, destinoNuevo: string): void {
  writeFileSync(destinoNuevo, descifrar(respaldo, frase), { flag: 'wx' });
  try { revisarBase(destinoNuevo); } catch (e) { rmSync(destinoNuevo, { force: true }); throw e; }
}
