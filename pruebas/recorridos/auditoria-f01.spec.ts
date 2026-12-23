import { expect, test } from '@playwright/test';
import Database from 'better-sqlite3';
import { mkdtempSync, openSync, closeSync, readdirSync, readFileSync, rmSync, writeFileSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Diagnostico, FichaResumen, ListaDeFichas } from '../../src/compartido/tipos';
import {
  abrirAxiom, abrirConReloj, consultar, elegirArchivoEnDialogo, elegirEnDialogo, esperarSalida, ordenar, reabrir, type Programa,
} from './ayuda';

// Recorridos que nacieron de la auditoria de F01: lo que pasa cuando algo sale mal.

const FRASE = 'caballo-verde-7-lunas';
const textosDeFichas = async (p: Programa) =>
  (await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'abiertas' })).fichas.map((f: FichaResumen) => f.texto).sort();

/** Una ficha en Lista, carpeta y frase puestas desde la pantalla, y un respaldo hecho. Devuelve el archivo. */
async function conRespaldo(p: Programa, carpeta: string): Promise<string> {
  const v = p.ventana;
  const a = await ordenar<{ fichaId: string }>(p, 'capturar', { texto: 'Lo que estaba en el respaldo', origen: 'manual' });
  await ordenar(p, 'moverEstado', { fichaId: a.fichaId, version: 1, destino: 'lista', datos: { siguienteAccion: 'Paso uno', planFecha: '2027-01-04' } });
  await v.locator('[data-prueba="nav-configuracion"]').click();
  await elegirEnDialogo(p, carpeta);
  await v.locator('[data-prueba="cfg-carpeta-elegir"]').click();
  await v.locator('[data-prueba="cfg-respaldo-guardar"]').click();
  await expect(v.locator('[data-prueba="cfg-respaldo-guardado"]')).toBeVisible();
  await v.locator('[data-prueba="resp-frase-abrir"]').click();
  await v.locator('[data-prueba="resp-frase-1"]').fill(FRASE);
  await v.locator('[data-prueba="resp-frase-2"]').fill(FRASE);
  await v.locator('[data-prueba="resp-frase-guardar"]').click();
  await v.locator('[data-prueba="resp-ahora"]').click();
  await expect(v.locator('[data-prueba="resp-nota"]')).toContainText('Respaldo guardado y comprobado');
  return join(carpeta, 'axiom-2027-01-04-0800.axbk');
}

test('base dañada que no se puede leer: AXIOM abre en Rescate, restaura el respaldo y aparta el archivo dañado (14.3, 17.4)', async () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'axiom-respaldos-'));
  const p = await abrirConReloj('2027-01-04T08:00');
  let q: Programa | null = null;
  let r: Programa | null = null;
  try {
    const archivo = await conRespaldo(p, carpeta);
    await p.cerrar({ conservarDatos: true });

    const base = join(p.datos, 'axiom.db');
    writeFileSync(base, 'esto ya no es una base de datos');                 // el disco la daño
    rmSync(`${base}-wal`, { force: true }); rmSync(`${base}-shm`, { force: true });

    q = await reabrir(p.datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-01-05T08:00' });
    const v = q.ventana;
    await expect(v.locator('[data-prueba="titulo-rescate"]')).toHaveText('Recuperar tus datos');
    await expect(v.getByText('está dañada y no se puede leer')).toBeVisible();
    expect(await consultar<Diagnostico>(q, 'diagnostico')).toMatchObject({ base: 'danada', soloLectura: false });
    // Desde cualquier otra pantalla, la franja roja lo dice y lleva al rescate.
    await v.locator('[data-prueba="nav-diagnostico"]').click();
    await expect(v.locator('[data-prueba="franja-base"]')).toContainText('Restaura un respaldo para seguir');
    await v.locator('[data-prueba="franja-base-boton"]').click();

    await elegirArchivoEnDialogo(q, archivo);
    await v.locator('[data-prueba="rescate-elegir"]').click();
    await expect(v.locator('[data-prueba="rescate-archivo"]')).toHaveText(archivo);
    // Frase equivocada: no cambia nada.
    await v.locator('[data-prueba="rescate-frase"]').fill('esta-no-es-la-frase');
    await v.locator('[data-prueba="rescate-restaurar"]').click();
    await expect(v.locator('[data-prueba="rescate-fallas"]')).toHaveText('La frase no abre este respaldo o el archivo está dañado.');
    expect(readFileSync(base, 'utf8')).toBe('esto ya no es una base de datos');
    expect(readdirSync(q.datos).filter((n) => n.startsWith('axiom-restaurada') || n === 'restauracion-pendiente.json')).toEqual([]);
    // Frase correcta: comprueba el respaldo y se cierra para cambiar de base.
    await v.locator('[data-prueba="rescate-frase"]').fill(FRASE);
    await v.locator('[data-prueba="rescate-restaurar"]').click();
    await esperarSalida(q);

    r = await reabrir(p.datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-01-05T08:05' });
    await expect(r.ventana.locator('[data-prueba="franja-restauracion"]')).toContainText('AXIOM abrió con los datos del respaldo');
    expect(await consultar<Diagnostico>(r, 'diagnostico')).toMatchObject({ base: 'lista', restauracion: 'aplicada' });
    expect(await textosDeFichas(r)).toEqual(['Lo que estaba en el respaldo']);
    const apartados = readdirSync(join(p.datos, 'copias-antes-de-restaurar')).filter((n) => n.startsWith('axiom-danada-'));
    expect(apartados).toHaveLength(1);
    expect(readFileSync(join(p.datos, 'copias-antes-de-restaurar', apartados[0]!), 'utf8')).toBe('esto ya no es una base de datos');
    expect(readdirSync(p.datos).filter((n) => n.startsWith('axiom-restaurada') || n === 'restauracion-pendiente.json')).toEqual([]);
    // El aviso se quita con "Entendido" y se puede seguir trabajando.
    await r.ventana.locator('[data-prueba="franja-restauracion-cerrar"]').click();
    await expect(r.ventana.locator('[data-prueba="franja-restauracion"]')).toHaveCount(0);
    expect((await ordenar<{ numero: number }>(r, 'capturar', { texto: 'Tras el rescate', origen: 'manual' })).numero).toBe(2);
  } finally {
    await (r ?? q ?? p).cerrar();
    rmSync(carpeta, { recursive: true, force: true });
  }
});

test('base dañada que aun se puede leer: se consulta, nada se guarda, y la franja ofrece restaurar (14.3)', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  let q: Programa | null = null;
  try {
    const a = await ordenar<{ fichaId: string }>(p, 'capturar', { texto: 'Se alcanza a leer', origen: 'manual' });
    await ordenar(p, 'moverEstado', { fichaId: a.fichaId, version: 1, destino: 'lista', datos: { siguienteAccion: 'Paso uno', planFecha: '2027-01-04' } });
    await p.cerrar({ conservarDatos: true });

    // Se daña una sola pagina: la raiz de un indice que las listas no usan. La tabla de fichas sigue entera.
    const base = join(p.datos, 'axiom.db');
    const x = new Database(base);
    const tamano = x.pragma('page_size', { simple: true }) as number;
    const pagina = x.prepare("SELECT rootpage FROM sqlite_master WHERE type = 'index' AND tbl_name = 'evidencia' ORDER BY name LIMIT 1").pluck().get() as number;
    x.pragma('wal_checkpoint(TRUNCATE)');
    x.close();
    expect(pagina).toBeGreaterThan(1);
    const f = openSync(base, 'r+');
    try { writeSync(f, Buffer.alloc(tamano, 0x5a), 0, tamano, (pagina - 1) * tamano); } finally { closeSync(f); }
    const dañada = readFileSync(base);

    q = await reabrir(p.datos, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-01-05T08:00' });
    const v = q.ventana;
    expect(await consultar<Diagnostico>(q, 'diagnostico')).toMatchObject({ base: 'danada', soloLectura: true });
    await expect(v.locator('[data-prueba="franja-base"]')).toContainText('Puedes consultar tus datos, pero nada se guarda');
    expect(await textosDeFichas(q)).toEqual(['Se alcanza a leer']);
    // Guardar responde con claridad y no toca el archivo.
    const intento = await v.evaluate(() => (window as unknown as { axiom: { ordenar(n: string, id: string, e: unknown): Promise<{ ok: boolean; codigo?: string }> } })
      .axiom.ordenar('capturar', crypto.randomUUID(), { texto: 'No debe guardarse', origen: 'manual' }));
    expect(intento).toMatchObject({ ok: false, codigo: 'BASE_DANADA' });
    await v.locator('[data-prueba="franja-base-boton"]').click();
    await expect(v.getByText('Todavía se puede leer, pero ya no es seguro guardar en ella')).toBeVisible();
    await q.cerrar({ conservarDatos: true });
    expect(readFileSync(base).equals(dañada)).toBe(true);                    // ni un byte cambio
  } finally {
    if (q) rmSync(p.datos, { recursive: true, force: true }); else await p.cerrar();
  }
});

test('seguridad de las tres ventanas (12.6): principal, captura y burbuja, sin Node, sin ventanas nuevas, sin navegar fuera y sin codigo inyectado', async () => {
  const p = await abrirAxiom([], undefined, { AXIOM_SIN_BURBUJA: '0' });
  try {
    await p.ventana.locator('[data-prueba="nav-capturar"]').dispatchEvent('click');
    await expect.poll(() => p.app.windows().map((w) => w.url().split('#')[1] ?? 'principal').sort()).toEqual(['burbuja', 'captura', 'principal']);
    const preferencias = await p.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((w) => {
      const x = (w.webContents as unknown as { getLastWebPreferences(): Record<string, unknown> | null }).getLastWebPreferences();
      return { contextIsolation: x?.contextIsolation, nodeIntegration: x?.nodeIntegration, sandbox: x?.sandbox, webSecurity: x?.webSecurity };
    }));
    expect(preferencias).toHaveLength(3);
    for (const x of preferencias) expect(x).toEqual({ contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true });

    for (const pagina of p.app.windows()) {
      const visto = await pagina.evaluate(async () => {
        const w = window as unknown as Record<string, unknown>;
        // Codigo que alguien lograra meter en la pagina (un <script> escrito a mano) no corre: la politica lo detiene.
        const violaciones: string[] = [];
        document.addEventListener('securitypolicyviolation', (e) => violaciones.push(e.violatedDirective));
        const s = document.createElement('script');
        s.textContent = 'window.__inyectado = true';
        document.body.appendChild(s);
        await new Promise((r) => setTimeout(r, 50));
        const evalBloqueado = w.__inyectado === undefined && violaciones.some((d) => d.startsWith('script-src'));
        let redBloqueada = false;
        try { await fetch('https://example.com/'); } catch { redBloqueada = true; }
        return {
          require: typeof w.require, process: typeof w.process, puente: Object.keys(w.axiom as object).sort(),
          ventanaNueva: window.open('https://example.com/') === null, evalBloqueado, redBloqueada,
        };
      });
      expect(visto).toEqual({
        require: 'undefined', process: 'undefined', puente: ['alCambiar', 'consultar', 'ordenar'],
        ventanaNueva: true, evalBloqueado: true, redBloqueada: true,
      });
    }
    // Intentar llevar la ventana a otra pagina no la mueve de la suya.
    const antes = p.ventana.url();
    await p.ventana.evaluate(() => { window.location.href = 'https://example.com/'; }).catch(() => undefined);
    await p.ventana.waitForTimeout(300);
    expect(p.ventana.url()).toBe(antes);
    expect(p.app.windows()).toHaveLength(3);
  } finally { await p.cerrar(); }
});

test('si la configuracion no se guarda, el atajo de captura sigue siendo el de antes', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    expect((await consultar<Diagnostico>(p, 'diagnostico')).atajo).toBe('Control+Alt+A');
    // El atajo nuevo esta libre, pero el resto de lo enviado no es valido: no se guarda nada.
    const r = await p.ventana.evaluate(() => (window as unknown as { axiom: { ordenar(n: string, id: string, e: unknown): Promise<{ ok: boolean; codigo?: string }> } })
      .axiom.ordenar('guardarConfiguracion', crypto.randomUUID(), { clave: 'programa', valor: { iniciarConWindows: true, atajo: 'Control+Alt+B', tema: 'morado' } }));
    expect(r).toMatchObject({ ok: false, codigo: 'ENTRADA_INVALIDA' });
    expect(await consultar<Diagnostico>(p, 'diagnostico')).toMatchObject({ atajo: 'Control+Alt+A', atajoListo: true });
    const registrados = await p.app.evaluate(({ globalShortcut }) => ['Control+Alt+A', 'Control+Alt+B'].map((a) => globalShortcut.isRegistered(a)));
    expect(registrados).toEqual([true, false]);
  } finally { await p.cerrar(); }
});
