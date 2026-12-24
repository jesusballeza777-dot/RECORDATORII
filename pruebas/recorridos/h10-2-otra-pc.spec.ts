import { expect, test } from '@playwright/test';
import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { EstadoDeRespaldos } from '../../src/compartido/tipos';
import {
  abrirConReloj, avanzarReloj, avisosEnPC, consultar, elegirArchivoEnDialogo, elegirEnDialogo, esperarSalida, irA, ordenar, reabrir, type Programa,
} from './ayuda';

// H10.2 · Ensayo de recuperación en otra PC (17.3, 16.13). La «otra PC» es una carpeta de datos nueva y vacía: sin base,
// sin frase guardada y sin la carpeta de respaldos de la primera. La guía que sigue Francisco es docs/GUIA-DE-RECUPERACION.md;
// este recorrido hace los mismos pasos, en el mismo orden. Datos ficticios (18.3).
const FRASE = 'caballo-verde-7-lunas';
/** Con AXIOM_FOTOS=carpeta, el recorrido deja las fotos que usa la guía. */
const foto = async (p: Programa, nombre: string): Promise<void> => {
  if (!process.env.AXIOM_FOTOS) return;
  await p.ventana.waitForTimeout(600);                               // deja terminar la animación de entrada
  await p.ventana.screenshot({ path: join(process.env.AXIOM_FOTOS, `${nombre}.png`) });
};
const x = (p: Programa, nombre: string) => p.ventana.locator(`[data-prueba="${nombre}"]`);

/** Todo lo que se ve en las pantallas que salen de la base, para comparar una PC contra la otra. */
async function inventario(p: Programa): Promise<Record<string, unknown>> {
  // «ahora» es la hora del momento de preguntar: entre una PC y otra pasan unos segundos. Todo lo demás debe ser idéntico.
  const sinReloj = (dato: unknown): unknown => JSON.parse(JSON.stringify(dato, (clave, valor: unknown) => (clave === 'ahora' ? undefined : valor)));
  return {
    abiertas: sinReloj(await consultar(p, 'fichas', { grupo: 'abiertas' })),
    cerradas: sinReloj(await consultar(p, 'fichas', { grupo: 'cerradas' })),
    bandeja: sinReloj(await consultar(p, 'bandeja')),
    bitacora: sinReloj(await consultar(p, 'bitacora', {})),
    proveedores: sinReloj(await consultar(p, 'proveedores')),
    seguimiento: sinReloj(await consultar(p, 'seguimiento')),
    objetivos: sinReloj(await consultar(p, 'objetivos')),
    agenda: sinReloj(await consultar(p, 'agenda')),
    notas: sinReloj(await consultar(p, 'notas')),
    configuracion: sinReloj(await consultar(p, 'configuracion')),
  };
}

test('T245 (programa) ensayo de recuperación en otra PC: con el archivo de respaldo y la frase, todo vuelve y se sigue trabajando', async () => {
  test.setTimeout(180_000);
  const respaldosDeA = mkdtempSync(join(tmpdir(), 'axiom-respaldos-a-'));
  const memoria = mkdtempSync(join(tmpdir(), 'axiom-memoria-usb-'));
  const respaldosDeB = mkdtempSync(join(tmpdir(), 'axiom-respaldos-b-'));
  const pcB = mkdtempSync(join(tmpdir(), 'axiom-otra-pc-'));
  let a: Programa | null = await abrirConReloj('2027-01-04T08:00');
  let b: Programa | null = null;
  try {
    // ---------- En la primera PC: trabajo de varios tipos y un respaldo ----------
    const prov = await ordenar<{ proveedorId: string }>(a, 'guardarProveedor', { nombre: 'Aceros del Norte' });
    const f1 = await ordenar<{ fichaId: string }>(a, 'capturar', { texto: 'Pedir cotización de lámina', origen: 'llamada', proveedorId: prov.proveedorId });
    await ordenar(a, 'moverEstado', { fichaId: f1.fichaId, version: 1, destino: 'lista', datos: { siguienteAccion: 'Llamar al vendedor', planFecha: '2027-01-05' } });
    await ordenar(a, 'fijarLimite', { fichaId: f1.fichaId, version: 2, limite: { tipo: 'dia', dia: '2027-01-08' }, motivo: 'Lo pidió compras' });
    await ordenar(a, 'programarRevision', { fichaId: f1.fichaId, motivo: 'manual', cuando: { dia: '2027-01-05', hora: '10:00' } });
    const f2 = await ordenar<{ fichaId: string }>(a, 'capturar', { texto: 'Confirmar entrega de tornillo', origen: 'correo' });
    await ordenar(a, 'moverEstado', { fichaId: f2.fichaId, version: 1, destino: 'lista', datos: { siguienteAccion: 'Revisar la guía', planFecha: '2027-01-04' } });
    await ordenar(a, 'completar', { fichaId: f2.fichaId, version: 2, resultado: 'Llegó completo', evidencia: { tipo: 'nota', contenido: 'Firmó almacén (dato ficticio)' } });
    await ordenar(a, 'capturar', { texto: 'Revisar factura de solvente', origen: 'manual' });
    await ordenar(a, 'crearObjetivo', { nombre: 'Visitas a proveedores', indicador: 'Visitas hechas en el año', unidad: 'cantidad', fuente: 'manual', base: 0, meta: 120, corte: '2027-12-31' });

    await irA(a, 'configuracion');
    await elegirEnDialogo(a, respaldosDeA);
    await x(a, 'cfg-carpeta-elegir').click();
    await x(a, 'cfg-respaldo-guardar').click();
    await expect(x(a, 'cfg-respaldo-guardado')).toBeVisible();
    await x(a, 'resp-frase-abrir').click();
    await x(a, 'resp-frase-1').fill(FRASE);
    await x(a, 'resp-frase-2').fill(FRASE);
    await x(a, 'resp-frase-guardar').click();
    await expect(x(a, 'resp-frase')).toHaveText('Guardada y protegida por Windows en esta computadora.');
    await x(a, 'resp-ahora').click();
    await expect(x(a, 'resp-nota')).toContainText('Respaldo guardado y comprobado: axiom-2027-01-04-0800.axbk');

    const enA = await inventario(a);
    expect(JSON.stringify(enA.abiertas)).toContain('Pedir cotización de lámina');
    expect(JSON.stringify(enA.cerradas)).toContain('Confirmar entrega de tornillo');
    expect(JSON.stringify(enA.proveedores)).toContain('Aceros del Norte');
    expect(JSON.stringify(enA.objetivos)).toContain('Visitas a proveedores');

    // Lo único que sale de la primera PC: el archivo de respaldo, en una memoria. La frase va en la cabeza (o en papel).
    copyFileSync(join(respaldosDeA, 'axiom-2027-01-04-0800.axbk'), join(memoria, 'axiom-2027-01-04-0800.axbk'));
    await a.cerrar();                                                 // la primera PC «se perdió»: su carpeta de datos se borra
    a = null;
    rmSync(respaldosDeA, { recursive: true, force: true });

    // ---------- En la otra PC: AXIOM recién instalado, vacío ----------
    b = await abrirConReloj('2027-01-04T08:00', [], pcB);
    expect(JSON.stringify((await inventario(b)).abiertas)).not.toContain('Pedir cotización');
    await irA(b, 'configuracion');
    await expect(x(b, 'resp-frase')).toHaveText('Sin crear.');
    await expect(x(b, 'resp-estado')).toContainText('Todavía no hay ningún respaldo.');

    // Paso 1 de la guía: Restaurar…, elegir el archivo de la memoria y escribir la frase.
    await x(b, 'resp-restaurar-abrir').click();
    await expect(b.ventana.getByText('Restaurar cambia todos tus datos por los del respaldo.')).toBeVisible();
    await elegirArchivoEnDialogo(b, join(memoria, 'axiom-2027-01-04-0800.axbk'));
    await x(b, 'resp-archivo-elegir').click();
    await expect(x(b, 'resp-archivo')).toHaveText(join(memoria, 'axiom-2027-01-04-0800.axbk'));
    // Un error al teclear la frase no rompe nada: lo dice y deja intentar otra vez.
    await x(b, 'resp-frase-r').fill('caballo-verde-7-luna');
    await x(b, 'resp-restaurar').scrollIntoViewIfNeeded();
    await foto(b, 'h10-2-restaurar');
    await x(b, 'resp-restaurar').click();
    await expect(x(b, 'resp-fallas')).toHaveText('La frase no abre este respaldo o el archivo está dañado.');
    await x(b, 'resp-frase-r').fill(FRASE);
    await x(b, 'resp-restaurar').click();
    await esperarSalida(b);

    // Paso 2: AXIOM se abre solo con los datos del respaldo y lo dice arriba.
    b = await reabrir(pcB, [], { AXIOM_PRUEBAS: '1', AXIOM_RELOJ: '2027-01-04T08:00' });
    await expect(x(b, 'franja-restauracion')).toBeVisible();
    await expect(x(b, 'franja-restauracion')).toHaveClass(/franja-verde/);
    // Lo mismo que se veía en la primera PC, pantalla por pantalla: pendientes, historial, proveedores, plan, agenda, notas y ajustes.
    const enB = await inventario(b);
    for (const pantalla of Object.keys(enA)) expect(enB[pantalla], pantalla).toEqual(enA[pantalla]);
    // La base vacía que tenía esta PC no se tiró: quedó guardada aparte.
    expect(readdirSync(join(pcB, 'copias-antes-de-restaurar')).filter((n) => n.endsWith('.db'))).toHaveLength(1);

    // Paso 3: en esta PC todavía no hay frase (Windows la guardaba en la otra) y la carpeta de respaldos de antes ya no existe.
    const estado = await consultar<EstadoDeRespaldos>(b, 'respaldos');
    expect(estado.hayFrase).toBe(false);
    expect(estado.carpeta).toBe(respaldosDeA);
    expect(existsSync(respaldosDeA)).toBe(false);
    // El programa lo dice solo, sin depender de la guía, y lleva a donde se arregla.
    await expect(x(b, 'franja-restauracion-falta')).toHaveText('En esta computadora todavía no se hacen respaldos: falta elegir la carpeta y crear la frase.');
    await foto(b, 'h10-2-listo');
    await x(b, 'franja-restauracion-respaldos').click();
    await expect(x(b, 'titulo-configuracion')).toBeVisible();
    await expect(x(b, 'resp-frase')).toHaveText('Sin crear.');
    await expect(x(b, 'resp-ahora')).toBeDisabled();
    await expect(x(b, 'resp-carpeta-falta')).toContainText(`La carpeta de respaldos no está en esta computadora: ${respaldosDeA}.`);
    await x(b, 'resp-carpeta-falta').scrollIntoViewIfNeeded();
    await foto(b, 'h10-2-falta');
    await expect(x(b, 'resp-falta')).toContainText('crear la frase');
    // Se elige una carpeta de esta PC y se crea la frase otra vez (puede ser la misma).
    await elegirEnDialogo(b, respaldosDeB);
    await x(b, 'cfg-carpeta-elegir').click();
    await x(b, 'cfg-respaldo-guardar').click();
    await expect(x(b, 'cfg-respaldo-guardado')).toBeVisible();
    await expect(x(b, 'resp-carpeta-falta')).toHaveCount(0);
    await expect(x(b, 'franja-restauracion-falta')).toHaveText('En esta computadora todavía no se hacen respaldos: falta crear la frase.');
    await x(b, 'resp-frase-abrir').click();
    await x(b, 'resp-frase-1').fill(FRASE);
    await x(b, 'resp-frase-2').fill(FRASE);
    await x(b, 'resp-frase-guardar').click();
    await expect(x(b, 'resp-frase')).toHaveText('Guardada y protegida por Windows en esta computadora.');
    // Ya no falta nada: el aviso de arriba deja de pedirlo y se puede cerrar.
    await expect(x(b, 'franja-restauracion-falta')).toHaveCount(0);
    await x(b, 'franja-restauracion-cerrar').click();
    await expect(x(b, 'franja-restauracion')).toHaveCount(0);
    // Con carpeta y frase, esta PC ya hace sus propios respaldos. El primero se pide a mano para no esperar a mañana.
    await expect(x(b, 'resp-estado')).toContainText('Último respaldo: hoy 08:00');                    // el de la otra PC: el dato viajó en la base
    await x(b, 'resp-ahora').click();
    await expect(x(b, 'resp-nota')).toContainText('Respaldo guardado y comprobado: axiom-2027-01-04-08');
    expect(readdirSync(respaldosDeB).filter((n) => n.endsWith('.axbk'))).toHaveLength(1);
    expect((await consultar<EstadoDeRespaldos>(b, 'respaldos')).ultimo?.carpeta).toBe(respaldosDeB);

    // Paso 4: se sigue trabajando donde se quedó. El número continúa y el recordatorio pendiente suena en esta PC.
    expect((await ordenar<{ numero: number }>(b, 'capturar', { texto: 'Primer pendiente en la PC nueva', origen: 'manual' })).numero).toBe(4);
    expect(await avisosEnPC(b)).toEqual([]);
    await avanzarReloj(b, 26 * 60 + 5);                               // del lunes 08:00 al martes 10:05: toca la revisión de P-001
    await expect.poll(async () => (await avisosEnPC(b!)).length).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(await avisosEnPC(b))).toContain('P-001');
  } finally {
    await a?.cerrar();
    await b?.cerrar();
    for (const c of [respaldosDeA, memoria, respaldosDeB, pcB]) rmSync(c, { recursive: true, force: true });
  }
});
