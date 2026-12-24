import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Momento } from '../../src/compartido/tipos';
import { crearDatos } from '../../src/principal/datos/nucleo';
import { limpiarMedicionesViejas, medirConFicticios } from '../../src/principal/rendimiento/medicion';
import { crearRespaldos } from '../../src/principal/respaldos/servicio';
import { crearBaseDePrueba, DIR_SQL, VERSION_DE_LA_BASE, type BaseDePrueba } from './ayuda';

let raiz: string;
beforeEach(() => { raiz = mkdtempSync(join(tmpdir(), 'axiom-auditoria-f10-')); });
afterEach(() => { rmSync(raiz, { recursive: true, force: true }); });

describe('Auditoría de F10: lo que encontró la revisión independiente', () => {
  it('T276 si la base de ejemplo ni siquiera se puede abrir, su carpeta temporal no se queda', async () => {
    await expect(medirConFicticios({
      dirSql: join(raiz, 'no-hay-sql'), raizTemporal: raiz, volumen: { fichas: 10, eventos: 0 }, pausa: () => Promise.resolve(),
    })).rejects.toThrow();
    expect(readdirSync(raiz)).toEqual([]);
  });

  it('T277 al abrir AXIOM se borran las bases de medición que quedaron de un cierre a medias, y nada más', () => {
    mkdirSync(join(raiz, 'axiom-medir-AbC123', 'copias'), { recursive: true });
    writeFileSync(join(raiz, 'axiom-medir-AbC123', 'medir.db'), 'datos de ejemplo');
    mkdirSync(join(raiz, 'axiom-medir-zzz'));
    mkdirSync(join(raiz, 'axiom-datos-de-alguien'));
    writeFileSync(join(raiz, 'axiom-medir-notas.txt'), 'un archivo, no una carpeta');
    writeFileSync(join(raiz, 'otro.txt'), 'x');
    expect(limpiarMedicionesViejas(raiz)).toBe(2);
    expect(readdirSync(raiz).sort()).toEqual(['axiom-datos-de-alguien', 'axiom-medir-notas.txt', 'otro.txt']);
    expect(limpiarMedicionesViejas(raiz)).toBe(0);
    expect(limpiarMedicionesViejas(join(raiz, 'no-existe'))).toBe(0);                 // sin carpeta temporal: no truena
    // Después de limpiar, una medición completa tampoco deja nada.
    return medirConFicticios({ dirSql: DIR_SQL, raizTemporal: raiz, volumen: { fichas: 20, eventos: 0 }, pausa: () => Promise.resolve() }).then((m) => {
      expect(m.fichas).toBeGreaterThanOrEqual(20);
      expect(readdirSync(raiz).filter((n) => n.startsWith('axiom-medir-') && !n.endsWith('.txt'))).toEqual([]);
    });
  });

  describe('la carpeta de respaldos', () => {
    let b: BaseDePrueba;
    beforeEach(() => { b = crearBaseDePrueba(); });
    afterEach(() => { b.cerrar(); });
    const estado = (carpeta: string | null) => crearRespaldos({
      db: b.db, momento: () => crearDatos(b.db, b.reloj.leer).consultas.momento(undefined) as Momento, carpeta: () => carpeta,
      frase: { disponible: () => true, leer: () => null, guardar: () => undefined }, carpetaDeDatos: b.carpeta, versionConocida: VERSION_DE_LA_BASE,
    }).estado();

    it('T278 «la carpeta está» significa lo mismo que exige el respaldo: una carpeta de verdad. Un archivo con ese nombre no cuenta', () => {
      const carpeta = join(raiz, 'respaldos');
      mkdirSync(carpeta);
      expect(estado(carpeta).carpetaExiste).toBe(true);
      const archivo = join(raiz, 'respaldos.txt');
      writeFileSync(archivo, 'no soy una carpeta');
      expect(estado(archivo).carpetaExiste).toBe(false);
      expect(estado(join(raiz, 'no-existe')).carpetaExiste).toBe(false);
      expect(estado(null).carpetaExiste).toBe(false);
    });
  });
});
