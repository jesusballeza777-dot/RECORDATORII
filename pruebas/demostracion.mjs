// Demostración con los datos ficticios del apartado 18.3: abre AXIOM en una carpeta temporal, con el reloj en
// lunes 4 de enero de 2027 a las 8:00, carga la semilla y deja a la vista el día saturado (360 minutos planeados, 300 disponibles).
// No toca los datos reales: usa su propia carpeta y la borra al cerrar. Los avisos no salen en Windows (modo de pruebas).
//
// Uso: npm run demo            (compila y abre; cierra la ventana con «Salir» del menú del ícono, o cierra esta terminal)
//      AXIOM_DEMO_REVISAR=1    (solo para la prueba automática: carga, cuenta, imprime y cierra)
import { _electron } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LUNES_DE_SEMILLA, sembrar } from './semilla.ts';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const datos = mkdtempSync(join(tmpdir(), 'axiom-demostracion-'));
const soloRevisar = process.env.AXIOM_DEMO_REVISAR === '1';

const app = await _electron.launch({
  args: [...(process.platform === 'linux' ? ['--no-sandbox'] : []), RAIZ],
  env: { ...process.env, AXIOM_DATOS: datos, AXIOM_PRUEBAS: '1', AXIOM_RELOJ: `${LUNES_DE_SEMILLA}T08:00` },
});
const limpiar = () => { try { rmSync(datos, { recursive: true, force: true }); } catch { /* la carpeta temporal se borra sola después */ } };

try {
  let ventana = await app.firstWindow();
  await ventana.waitForLoadState('domcontentloaded');
  if (ventana.url().includes('#')) {
    while (!app.windows().some((w) => w.url().endsWith('index.html'))) await new Promise((r) => setTimeout(r, 100));
    ventana = app.windows().find((w) => w.url().endsWith('index.html'));
    await ventana.waitForLoadState('domcontentloaded');
  }
  await ventana.locator('[data-prueba="nav-hoy"]').waitFor();

  // Todo entra por las órdenes del programa, igual que si se capturara a mano.
  const pedir = (tipo) => (nombre, entrada) => ventana.evaluate(async ([t, n, e]) => {
    const r = t === 'ordenar' ? await window.axiom.ordenar(n, crypto.randomUUID(), e) : await window.axiom.consultar(n, e);
    if (!r.ok) throw new Error(`${n}: ${r.codigo}`);
    return r.datos;
  }, [tipo, nombre, entrada]);
  const puente = { ordenar: pedir('ordenar'), consultar: pedir('consultar') };

  await sembrar(puente);
  await puente.ordenar('moverBloque', { tipo: 'reunion', titulo: 'Junta de Compras', fecha: LUNES_DE_SEMILLA, inicio: '10:00', fin: '11:00' });
  await puente.ordenar('moverBloque', { tipo: 'reunion', titulo: 'Junta con Finanzas', fecha: LUNES_DE_SEMILLA, inicio: '12:00', fin: '13:00' });
  // Las compras a crédito del ejemplo (42.0 % y 79.3 %) son de enero a marzo: en este lunes de enero todavía no existen.
  // No se adelanta el reloj para anotarlas: al regresar quedarían avisos y promesas vencidas «del futuro».

  await ventana.locator('[data-prueba="nav-agenda"]').click();
  const agenda = await puente.consultar('agenda', { fecha: LUNES_DE_SEMILLA });
  const abiertas = await puente.consultar('fichas', { grupo: 'abiertas' });
  console.log(`AXIOM de demostración: ${abiertas.fichas.length} pendientes abiertos · lunes con ${agenda.capacidad.planeados} min planeados y ${agenda.capacidad.disponibles} disponibles (te pasas por ${agenda.capacidad.exceso}).`);
  console.log('Son datos ficticios en una carpeta temporal. Tus datos reales no se tocan. Cierra el programa con «Salir» para terminar.');

  if (soloRevisar) {
    await app.evaluate(({ app: a }) => a.quit()).catch(() => undefined);
  } else {
    await new Promise((listo) => app.on('close', listo));
  }
} finally {
  await app.close().catch(() => undefined);
  limpiar();
}
