import { expect, test } from '@playwright/test';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { EstadoDeRespaldos, FichaResumen, ListaDeFichas } from '../../src/compartido/tipos';
import {
  abrirConReloj, consultar, elegirArchivoEnDialogo, elegirEnDialogo, esperarSalida, ordenar, reabrir, type Programa,
} from './ayuda';

const FRASE = 'caballo-verde-7-lunas';
const irAConfiguracion = async (p: Programa) => {
  await p.ventana.locator('[data-prueba="nav-configuracion"]').click();
  await expect(p.ventana.locator('[data-prueba="titulo-configuracion"]')).toBeVisible();
};
const textosDeFichas = async (p: Programa) =>
  (await consultar<ListaDeFichas>(p, 'fichas', { grupo: 'abiertas' })).fichas.map((f: FichaResumen) => f.texto).sort();
/** Deja carpeta y frase listas desde la pantalla, como lo haria Francisco. */
async function preparar(p: Programa, carpeta: string): Promise<void> {
  const v = p.ventana;
  await irAConfiguracion(p);
  await elegirEnDialogo(p, carpeta);
  await v.locator('[data-prueba="cfg-carpeta-elegir"]').click();
  await v.locator('[data-prueba="cfg-respaldo-guardar"]').click();
  await expect(v.locator('[data-prueba="cfg-respaldo-guardado"]')).toBeVisible();
  await v.locator('[data-prueba="resp-frase-abrir"]').click();
  await v.locator('[data-prueba="resp-frase-1"]').fill(FRASE);
  await v.locator('[data-prueba="resp-frase-2"]').fill(FRASE);
  await v.locator('[data-prueba="resp-frase-guardar"]').click();
  await expect(v.locator('[data-prueba="resp-frase"]')).toHaveText('Guardada y protegida por Windows en esta computadora.');
}

test('H01.11 crear la frase, respaldar, y Hoy deja de avisar', async () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'axiom-respaldos-'));
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    await ordenar(p, 'capturar', { texto: 'Pendiente ficticio', origen: 'manual' });
    await expect(v.locator('[data-prueba="franja-respaldo"]')).toContainText('Todavía no hay ningún respaldo de tus datos.');
    await v.locator('[data-prueba="franja-respaldo-boton"]').click();
    await expect(v.locator('[data-prueba="resp-ahora"]')).toBeDisabled();
    await expect(v.locator('[data-prueba="resp-falta"]')).toHaveText('Para respaldar falta elegir y guardar la carpeta y crear la frase.');

    // La frase: corta y distinta se rechazan con su explicacion.
    await v.locator('[data-prueba="resp-frase-abrir"]').click();
    await expect(v.getByText('nadie podrá abrir tus respaldos')).toBeVisible();
    await v.locator('[data-prueba="resp-frase-1"]').fill('corta');
    await v.locator('[data-prueba="resp-frase-2"]').fill('corta');
    await v.locator('[data-prueba="resp-frase-guardar"]').click();
    await expect(v.locator('[data-prueba="resp-fallas"]')).toHaveText('La frase necesita 12 caracteres o más.');
    await v.locator('[data-prueba="resp-frase-1"]').fill(FRASE);
    await v.locator('[data-prueba="resp-frase-2"]').fill(`${FRASE}!`);
    await v.locator('[data-prueba="resp-frase-guardar"]').click();
    await expect(v.locator('[data-prueba="resp-fallas"]')).toHaveText('Las dos frases no son iguales.');

    await preparar(p, carpeta);
    // Con carpeta y frase, el primer uso del dia respalda solo; el boton hace otro al momento.
    await expect.poll(() => readdirSync(carpeta)).toEqual(['axiom-2027-01-04-0800.axbk']);
    await v.locator('[data-prueba="resp-ahora"]').click();
    await expect(v.locator('[data-prueba="resp-nota"]')).toHaveText('Respaldo guardado y comprobado: axiom-2027-01-04-0800.axbk');
    await expect(v.locator('[data-prueba="resp-estado"]')).toContainText('Último respaldo: hoy 08:00');
    await expect(v.locator('[data-prueba="cfg-ultimo-respaldo"]')).toHaveText('hoy 08:00');
    // Va cifrado y la frase no esta en la base.
    const crudo = readFileSync(join(carpeta, 'axiom-2027-01-04-0800.axbk'));
    expect(crudo.subarray(0, 8).toString()).toBe('AXIOMBK1');
    expect(crudo.includes(Buffer.from('Pendiente ficticio'))).toBe(false);
    expect(readFileSync(join(p.datos, 'axiom.db')).includes(Buffer.from(FRASE))).toBe(false);
    expect(readdirSync(p.datos).filter((n) => n.startsWith('respaldo-en-curso'))).toEqual([]);

    await v.locator('[data-prueba="nav-hoy"]').click();
    await expect(v.locator('[data-prueba="franja-respaldo"]')).toHaveCount(0);
  } finally {
    await p.cerrar();
    rmSync(carpeta, { recursive: true, force: true });
  }
});

test('T45 y restaurar (programa): frase equivocada no toca nada; con la correcta vuelve al respaldo y guarda copia', async () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'axiom-respaldos-'));
  const p = await abrirConReloj('2027-01-04T08:00');
  let q: Programa | null = null;
  try {
    const v = p.ventana;
    const a = await ordenar<{ fichaId: string }>(p, 'capturar', { texto: 'Antes del respaldo', origen: 'manual' });
    await ordenar(p, 'moverEstado', { fichaId: a.fichaId, version: 1, destino: 'lista', datos: { siguienteAccion: 'Paso uno', planFecha: '2027-01-04' } });
    await preparar(p, carpeta);
    await v.locator('[data-prueba="resp-ahora"]').click();
    await expect(v.locator('[data-prueba="resp-nota"]')).toContainText('Respaldo guardado y comprobado');
    const archivo = join(carpeta, 'axiom-2027-01-04-0800.axbk');
    const c = await ordenar<{ fichaId: string }>(p, 'capturar', { texto: 'Despues del respaldo', origen: 'manual' });
    await ordenar(p, 'moverEstado', { fichaId: c.fichaId, version: 1, destino: 'lista', datos: { siguienteAccion: 'Paso dos', planFecha: '2027-01-04' } });
    expect(await textosDeFichas(p)).toEqual(['Antes del respaldo', 'Despues del respaldo']);

    // T45: frase equivocada.
    await v.locator('[data-prueba="resp-restaurar-abrir"]').click();
    await expect(v.getByText('Antes se guarda una copia de los datos actuales')).toBeVisible();
    await elegirArchivoEnDialogo(p, archivo);
    await v.locator('[data-prueba="resp-archivo-elegir"]').click();
    await expect(v.locator('[data-prueba="resp-archivo"]')).toHaveText(archivo);
    await v.locator('[data-prueba="resp-frase-r"]').fill('esta-no-es-la-frase');
    await v.locator('[data-prueba="resp-restaurar"]').click();
    await expect(v.locator('[data-prueba="resp-fallas"]')).toHaveText('La frase no abre este respaldo o el archivo está dañado.');
    expect(await textosDeFichas(p)).toEqual(['Antes del respaldo', 'Despues del respaldo']);          // la base actual, intacta
    expect(readdirSync(p.datos).filter((n) => n.startsWith('axiom-restaurada') || n === 'copias-antes-de-restaurar')).toEqual([]);

    // Con la frase correcta: comprueba, guarda copia, cambia de base y se cierra para reiniciar.
    await v.locator('[data-prueba="resp-frase-r"]').fill(FRASE);
    await v.locator('[data-prueba="resp-restaurar"]').click();
    await esperarSalida(p);

    q = await reabrir(p.datos, [], { AXIOM_PRUEBAS: '1' });
    expect(await textosDeFichas(q)).toEqual(['Antes del respaldo']);
    expect((await consultar<EstadoDeRespaldos>(q, 'respaldos')).hayFrase).toBe(true);                // la frase vive fuera de la base
    const copias = readdirSync(join(p.datos, 'copias-antes-de-restaurar'));
    expect(copias.filter((n) => n.endsWith('.db'))).toHaveLength(1);
    expect(readFileSync(join(p.datos, 'copias-antes-de-restaurar', copias.find((n) => n.endsWith('.db'))!)).includes(Buffer.from('Despues del respaldo'))).toBe(true);
    expect(readdirSync(p.datos).filter((n) => n.startsWith('axiom-restaurada'))).toEqual([]);
    // Y se puede seguir trabajando.
    expect((await ordenar<{ numero: number }>(q, 'capturar', { texto: 'Tras restaurar', origen: 'manual' })).numero).toBe(2);
  } finally {
    await (q ?? p).cerrar();
    rmSync(carpeta, { recursive: true, force: true });
  }
});

test('H01.11 exportar CSV y JSON pide confirmar que sale sin cifrar', async () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'axiom-exportar-'));
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    await ordenar(p, 'capturar', { texto: 'Pendiente para exportar', origen: 'manual' });
    await irAConfiguracion(p);
    await elegirEnDialogo(p, null);                               // cancela el dialogo: no exporta nada
    await v.locator('[data-prueba="resp-exportar-csv"]').click();
    await expect(v.locator('[data-prueba="resp-confirmar-exportar"]')).toContainText('SIN cifrar');
    await v.locator('[data-prueba="resp-exportar"]').click();
    await expect(v.locator('[data-prueba="resp-nota"]')).toHaveCount(0);
    expect(readdirSync(carpeta)).toEqual([]);

    await elegirEnDialogo(p, carpeta);
    await v.locator('[data-prueba="resp-exportar"]').click();
    const destino = join(carpeta, 'axiom-exportacion-2027-01-04-0800');
    await expect(v.locator('[data-prueba="resp-nota"]')).toHaveText(`Exportado en ${destino}`);
    expect(readdirSync(destino)).toEqual(expect.arrayContaining(['ficha.csv', 'evento.csv', 'aviso.csv']));
    expect(readFileSync(join(destino, 'ficha.csv'), 'utf8')).toContain('Pendiente para exportar');

    await v.locator('[data-prueba="resp-exportar-json"]').click();
    await v.locator('[data-prueba="resp-exportar"]').click();
    await expect.poll(() => existsSync(join(destino, 'axiom.json'))).toBe(true);
    const j = JSON.parse(readFileSync(join(destino, 'axiom.json'), 'utf8')) as { tablas: { ficha: { texto_original: string }[] } };
    expect(j.tablas.ficha.map((f) => f.texto_original)).toEqual(['Pendiente para exportar']);
  } finally {
    await p.cerrar();
    rmSync(carpeta, { recursive: true, force: true });
  }
});

test('H01.11 el primer uso de cada dia respalda solo, y Hoy avisa cuando pasan 48 horas sin respaldo', async () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'axiom-respaldos-'));
  const p = await abrirConReloj('2027-01-04T08:00');
  await ordenar(p, 'capturar', { texto: 'Pendiente ficticio', origen: 'manual' });
  await preparar(p, carpeta);
  await expect.poll(() => readdirSync(carpeta)).toEqual(['axiom-2027-01-04-0800.axbk']);
  await p.cerrar({ conservarDatos: true });

  const q = await abrirConReloj('2027-01-05T09:15', ['--oculto'], p.datos);        // martes: arranca con Windows
  await expect.poll(() => readdirSync(carpeta).sort()).toEqual(['axiom-2027-01-04-0800.axbk', 'axiom-2027-01-05-0915.axbk']);
  await q.cerrar({ conservarDatos: true });

  // La USB de respaldos ya no esta: no hay respaldo nuevo y, al pasar 48 horas, Hoy lo dice.
  rmSync(carpeta, { recursive: true, force: true });
  const r = await abrirConReloj('2027-01-07T09:30', [], p.datos);
  try {
    await expect(r.ventana.locator('[data-prueba="franja-respaldo"]')).toContainText('El último respaldo es de mar 5 ene, 09:15. Ya pasaron más de 48 horas.');
    await r.ventana.locator('[data-prueba="franja-respaldo-boton"]').click();
    await expect(r.ventana.locator('[data-prueba="resp-falla"]')).toHaveText('El último intento falló: No se puede guardar en esa carpeta. Elige otra.');
  } finally {
    await r.cerrar();
  }
});
