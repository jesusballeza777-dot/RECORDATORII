import type Database from 'better-sqlite3';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hoyLocal } from '../../src/dominio/fechas';
import { abrirBase } from '../../src/principal/datos/conexion';
import { crearDatos } from '../../src/principal/datos/nucleo';
import { revisarBase } from '../../src/principal/datos/respaldo';
import { medirConFicticios, medirConMisDatos } from '../../src/principal/rendimiento/medicion';
import { PANTALLAS_MEDIDAS, TOPE_DE_RAPIDEZ_MS } from '../../src/compartido/tipos';
import { llenar } from '../rendimiento/generador';
import { crearBaseDePrueba, DIR_SQL, uuid, VERSION_DE_LA_BASE, ZONA } from './ayuda';

/**
 * H10.3 · Lo que la medición con 10,000 fichas encontró y cómo se cuida sin tener que llenar la base cada vez.
 * La medición completa es `npm run medir` (pruebas/rendimiento).
 */
const tablasDe = (db: Database.Database): string[] =>
  db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").pluck().all() as string[];
const volcar = (db: Database.Database, t: string): unknown[] => db.prepare(`SELECT * FROM ${t} ORDER BY rowid`).all();
const indicesDe = (db: Database.Database): string[] =>
  db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%' ORDER BY name").pluck().all() as string[];
const NUEVOS = ['ix_bloque_ficha', 'ix_evento_fecha', 'ix_evento_operacion', 'ix_evidencia_ficha', 'ix_ficha_abierta'];

describe('H10.3 la base no se hace lenta con el volumen', () => {
  it('T236 migración 012 sobre una base de la 011 con datos: copia previa sana, ningún dato cambia y aparecen los cinco índices', () => {
    const vieja = crearBaseDePrueba({ hasta: 11 });
    try {
      llenar(vieja, { fichas: 40, eventos: 0 });
      const tablas = tablasDe(vieja.db), antes = tablas.map((t) => volcar(vieja.db, t));
      expect(antes[tablas.indexOf('ficha')]).toHaveLength(40);
      expect(antes[tablas.indexOf('evento')]!.length).toBeGreaterThan(100);
      expect(indicesDe(vieja.db)).not.toEqual(expect.arrayContaining(NUEVOS));
      vieja.db.close();

      const abierta = abrirBase({ ruta: vieja.ruta, dirSql: DIR_SQL, dirCopias: join(vieja.carpeta, 'copias'), marca: 'antes-de-la-012' });
      try {
        expect(abierta.db.pragma('user_version', { simple: true })).toBe(VERSION_DE_LA_BASE);
        expect(VERSION_DE_LA_BASE).toBeGreaterThanOrEqual(12);
        expect(abierta.copiaPrevia).toBe(join(vieja.carpeta, 'copias', 'axiom-antes-de-migrar-v11-antes-de-la-012.db'));
        expect(() => revisarBase(abierta.copiaPrevia!)).not.toThrow();
        // Las mismas tablas, con las mismas columnas y las mismas filas.
        expect(tablasDe(abierta.db)).toEqual(tablas);
        tablas.forEach((t, i) => { expect(volcar(abierta.db, t), t).toEqual(antes[i]); });
        expect(indicesDe(abierta.db)).toEqual(expect.arrayContaining(NUEVOS));
        expect(abierta.db.pragma('integrity_check', { simple: true })).toBe('ok');
        expect(abierta.db.pragma('foreign_key_check')).toEqual([]);
        // Y se sigue trabajando.
        const datos = crearDatos(abierta.db, vieja.reloj.leer);
        expect((datos.ordenar('capturar', uuid(), { texto: 'Después de la 012', origen: 'manual' }) as { numero: number }).numero).toBe(41);
      } finally { abierta.db.close(); }
    } finally { vieja.cerrar(); }
  });

  it('T237 todo enlace que se comprueba al final de la transacción tiene índice del lado que se busca', () => {
    // Un enlace diferido sin índice obliga a leer la tabla hija completa en cada guardado (fue la causa principal en H10.3).
    const b = crearBaseDePrueba();
    try {
      const faltan: string[] = [];
      for (const tabla of tablasDe(b.db)) {
        const sql = b.db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?").pluck().get(tabla) as string;
        for (const m of sql.matchAll(/^\s*(\w+)\s+[A-Z]+[^,\n]*REFERENCES[^,\n]*DEFERRABLE/gim)) {
          const columna = m[1]!;
          const indices = (b.db.pragma(`index_list(${tabla})`) as { name: string }[]).map((i) => (b.db.pragma(`index_info(${i.name})`) as { seqno: number; name: string }[]).find((c) => c.seqno === 0)?.name);
          if (!indices.includes(columna)) faltan.push(`${tabla}.${columna}`);
        }
      }
      expect(faltan).toEqual([]);
      // La comprobación sí encuentra el caso: evento.operacion_id es diferido y su índice es el de la migración 012.
      expect((b.db.pragma('index_info(ix_evento_operacion)') as { name: string }[]).map((c) => c.name)).toEqual(['operacion_id']);
    } finally { b.cerrar(); }
  });

  it('T238 al guardar, ninguna consulta recorre completas las tablas que solo crecen: historial, evidencias y operaciones', () => {
    const b = crearBaseDePrueba();
    try {
      const vistas = new Set<string>();
      const preparar = b.db.prepare.bind(b.db);
      (b.db as { prepare: unknown }).prepare = (sql: string) => { vistas.add(sql); return preparar(sql); };
      // Un tramo de trabajo con todas las órdenes del día a día y el programador de avisos corriendo.
      const r = llenar(b, { fichas: 120, eventos: 0 });
      expect(r.rechazos).toBe(0);
      const abierta = b.db.prepare("SELECT id, version FROM ficha WHERE estado = 'lista' LIMIT 1").get() as { id: string; version: number };
      b.datos.ordenar('editarFicha', uuid(), { fichaId: abierta.id, version: abierta.version, campos: { titulo: 'Con título' } });
      const cerrada = b.db.prepare("SELECT id, version FROM ficha WHERE estado = 'completada' AND archivada_en IS NULL LIMIT 1").get() as { id: string; version: number };
      b.datos.ordenar('reabrir', uuid(), { fichaId: cerrada.id, version: cerrada.version, motivo: 'Faltó una pieza', siguienteAccion: 'Pedir la pieza', planFecha: hoyLocal(b.datos.ahora(), ZONA) });
      (b.db as { prepare: unknown }).prepare = preparar;

      const CRECEN = ['evento', 'evidencia', 'operacion'];
      const malas: string[] = [];
      let revisadas = 0;
      for (const sql of vistas) {
        if (!/^\s*(SELECT|UPDATE|DELETE|INSERT)/i.test(sql)) continue;
        if (sql.startsWith('SELECT COUNT(*) AS n FROM')) continue;          // las cuentas del propio generador, no del programa
        // En el plan aparece el alias, no el nombre de la tabla: se buscan los dos.
        const nombres = new Set<string>();
        for (const m of sql.matchAll(/\b(?:FROM|JOIN)\s+(evento|evidencia|operacion)\b(?:\s+(?:AS\s+)?([a-z_]\w*))?/gi)) {
          nombres.add(m[1]!.toLowerCase());
          if (m[2] && !/^(where|on|join|left|inner|cross|order|group|limit|using|set)$/i.test(m[2])) nombres.add(m[2]);
        }
        if (nombres.size === 0) continue;
        const conNombre = [...new Set([...sql.matchAll(/[@:$]([a-z_]\w*)/gi)].map((m) => m[1]!))];
        let plan: { detail: string }[];
        try {
          plan = (conNombre.length > 0
            ? b.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(Object.fromEntries(conNombre.map((n) => [n, 'x'])))
            : b.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...Array.from({ length: (sql.match(/\?/g) ?? []).length }, () => 'x'))) as { detail: string }[];
        } catch { continue; }
        revisadas += 1;
        for (const p of plan) for (const n of nombres) if (new RegExp(`^SCAN ${n}\\b`).test(p.detail)) malas.push(`${p.detail} ← ${sql.replace(/\s+/g, ' ').slice(0, 110)}`);
      }
      expect(revisadas).toBeGreaterThanOrEqual(3);
      expect(malas).toEqual([]);
      // Y tres planes en concreto, los que H10.3 corrigió.
      const plan = (sql: string, ...p: unknown[]): string => (b.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...p) as { detail: string }[]).map((x) => x.detail).join(' | ');
      const deCapturar = [...vistas].find((s) => s.includes('huella_texto = ?') && s.includes('SELECT id, numero'))!;
      expect(plan(deCapturar, 'x', 'x')).toContain('ix_ficha_huella (espacio_id=? AND huella_texto=?)');
      const deRevisiones = [...vistas].find((s) => s.includes('FROM revision r CROSS JOIN ficha f'))!;
      expect(plan(deRevisiones, 'x')).toMatch(/^SCAN r USING INDEX ix_revision_activa/);
      const deAvisos = [...vistas].find((s) => s.includes('FROM aviso a CROSS JOIN ficha f') && s.includes('a.mostrar_desde <= ?'))!;
      expect(plan(deAvisos, 'x', 'x')).toMatch(/^SEARCH a USING INDEX ix_aviso_activo/);
      const deVigilar = [...vistas].find((s) => s.includes('AS cambios_de_limite'))!;
      expect(plan(deVigilar, 'x')).toMatch(/^SEARCH f USING INDEX ix_ficha_abierta/);
    } finally { b.cerrar(); }
  });

  it('T239 medir con mis datos solo lee: 16 pantallas con su tiempo y ni un renglón nuevo en la base', () => {
    const b = crearBaseDePrueba();
    try {
      llenar(b, { fichas: 30, eventos: 0 });
      const cuenta = (): number[] => tablasDe(b.db).map((t) => (b.db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n);
      const antes = cuenta(), cambios = b.db.prepare('SELECT total_changes() AS n').pluck().get();
      const m = medirConMisDatos(b.datos);
      expect(m.con).toBe('mis_datos');
      expect(m.fichas).toBe(30);
      expect(m.eventos).toBe((b.db.prepare('SELECT COUNT(*) AS n FROM evento').get() as { n: number }).n);
      expect(m.llenadoS).toBeNull();
      expect(m.guardarMs).toBeNull();
      expect(m.lecturas.map((l) => l.pantalla)).toEqual([...PANTALLAS_MEDIDAS]);
      for (const l of m.lecturas) { expect(l.ms, l.pantalla).toBeGreaterThanOrEqual(0); expect(l.ms, l.pantalla).toBeLessThan(TOPE_DE_RAPIDEZ_MS); }
      expect(cuenta()).toEqual(antes);
      expect(b.db.prepare('SELECT total_changes() AS n').pluck().get()).toBe(cambios);
    } finally { b.cerrar(); }
  });

  it('T240 medir con datos de ejemplo trabaja en una base aparte que se borra al terminar, avisa su avance y cede el paso al programa', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'axiom-raiz-'));
    try {
      const avances: number[] = [];
      let pausas = 0;
      let vistaDurante: string[] = [];
      const m = await medirConFicticios({
        dirSql: DIR_SQL, raizTemporal: raiz, volumen: { fichas: 120, eventos: 1_500 },
        pausa: () => { pausas += 1; if (pausas === 1) vistaDurante = readdirSync(raiz); return Promise.resolve(); },
        alAvanzar: (f) => { avances.push(f); },
      });
      expect(m.con).toBe('ficticios');
      expect(m.fichas).toBeGreaterThanOrEqual(120);
      expect(m.eventos).toBeGreaterThanOrEqual(1_500);
      expect(m.llenadoS).not.toBeNull();
      expect(m.guardarMs).toBeGreaterThan(0);
      expect(m.lecturas.map((l) => l.pantalla)).toEqual([...PANTALLAS_MEDIDAS]);
      // Avanza siempre hacia adelante, de más de 0 a menos de 1, y cede el paso muchas veces.
      expect(avances.length).toBeGreaterThan(4);
      expect([...avances].sort((x, y) => x - y)).toEqual(avances);
      expect(avances[0]).toBeGreaterThan(0);
      expect(avances.at(-1)).toBeLessThanOrEqual(1);
      expect(pausas).toBe(avances.length);
      // Mientras mide hay una carpeta «axiom-medir-…»; al terminar no queda nada.
      expect(vistaDurante).toHaveLength(1);
      expect(vistaDurante[0]).toMatch(/^axiom-medir-/);
      expect(readdirSync(raiz)).toEqual([]);
    } finally { rmSync(raiz, { recursive: true, force: true }); }
  });

  it('T241 si la medición de ejemplo falla a medias, la base aparte también se borra', async () => {
    const raiz = mkdtempSync(join(tmpdir(), 'axiom-raiz-'));
    try {
      await expect(medirConFicticios({
        dirSql: DIR_SQL, raizTemporal: raiz, volumen: { fichas: 120, eventos: 0 },
        pausa: () => Promise.reject(new Error('se cerró el programa')),
      })).rejects.toThrow('se cerró el programa');
      expect(readdirSync(raiz)).toEqual([]);
    } finally { rmSync(raiz, { recursive: true, force: true }); }
  });
});
