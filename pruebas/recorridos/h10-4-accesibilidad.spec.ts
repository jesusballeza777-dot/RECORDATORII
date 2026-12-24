import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { LUNES_DE_SEMILLA, sembrar, type PuenteDeSemilla } from '../semilla';
import { RAIZ, abrirCaptura, abrirConReloj, avanzarReloj, consultar, irA, ordenar, type Programa } from './ayuda';

/**
 * H10.4 · Revisión de accesibilidad (11: «todo se puede hacer sin ratón, con foco visible y contraste mínimo de 4.5 a 1»).
 * Cada pantalla, con los datos ficticios de la semilla, se pasa por axe-core con las reglas WCAG 2.1 A y AA
 * (nombres accesibles, etiquetas de campos, contraste, roles, idioma). Es una revisión automática: encuentra lo que una
 * máquina puede medir. Lo que solo nota una persona (orden lógico, textos claros) va en el recorrido con teclado.
 */
const AXE = readFileSync(join(RAIZ, 'node_modules/axe-core/axe.min.js'), 'utf8');
const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const x = (pagina: Page, nombre: string) => pagina.locator(`[data-prueba="${nombre}"]`);
const puente = (p: Programa): PuenteDeSemilla => ({ ordenar: (nombre, entrada) => ordenar(p, nombre, entrada), consultar: (nombre, entrada) => consultar(p, nombre, entrada) });

interface Nodo { target: string[]; html: string; failureSummary: string }
interface Falla { id: string; impact: string | null; help: string; nodes: Nodo[] }
interface ConAxe { axe?: { run(contexto: Document, opciones: object): Promise<{ violations: Falla[]; incomplete: Falla[] }> } }
const sinDecidir: Hallazgo[] = [];
const medidos = { n: 0 };

/**
 * Corre dentro de la página. Para cada elemento: su color de texto contra todos los colores que puede tener detrás
 * (cada parada de un degradado, o el color liso), ya mezclados con lo que haya debajo. Devuelve los que no llegan a
 * 4.5 a 1 (3 a 1 si la letra es grande o es un icono). Lo apagado (disabled) no cuenta: así lo dice la norma.
 */
function medirContraste(selectores: string[]): string[] {
  type Color = [number, number, number, number];
  const leer = (c: string): Color => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return [0, 0, 0, 0];
    const n = m[1]!.split(/[ ,/]+/).filter(Boolean).map(Number);
    return [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, n[3] ?? 1];
  };
  const sobre = (a: Color, b: Color): Color => [0, 1, 2].map((i) => a[i]! * a[3] + b[i]! * (1 - a[3])).concat(1) as Color;
  const luz = (c: Color): number => {
    const [r, g, b] = [0, 1, 2].map((i) => { const v = c[i]! / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const razon = (a: Color, b: Color): number => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
  const fondos = (el: Element): Color[] => {
    const capas: Color[][] = [];
    for (let a: Element | null = el; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      const liso = leer(cs.backgroundColor);
      const degradado = cs.backgroundImage === 'none' ? [] : [...cs.backgroundImage.matchAll(/rgba?\([^)]+\)/g)].map((m) => leer(m[0]));
      // Un fondo puede traer varias capas (un brillo que termina en transparente sobre un degradado liso): las paradas
      // translúcidas se mezclan con las opacas del mismo fondo, que son las que quedan debajo.
      const opacos = degradado.filter((c) => c[3] === 1), translucidos = degradado.filter((c) => c[3] < 1);
      if (opacos.length > 0) { capas.push([...opacos, ...translucidos.flatMap((t) => opacos.map((o) => sobre(t, o)))]); break; }
      if (translucidos.length > 0) capas.push(translucidos);
      if (liso[3] > 0) capas.push([liso]);
      if (liso[3] === 1) break;
    }
    let base: Color[] = [[255, 255, 255, 1]];
    for (const capa of capas.reverse()) {
      base = capa.flatMap((c) => base.map((b) => sobre(c, b))).slice(0, 64);
    }
    return base;
  };
  const malos: string[] = [];
  for (const selector of selectores) {
    const el = document.querySelector(selector);
    if (!el || el.closest(':disabled, [aria-disabled="true"]')) continue;
    const cs = getComputedStyle(el);
    let opacidad = 1;
    for (let a: Element | null = el; a; a = a.parentElement) opacidad *= Number(getComputedStyle(a).opacity);
    const texto = leer(cs.color);
    texto[3] *= opacidad;
    const tamano = parseFloat(cs.fontSize), grueso = Number(cs.fontWeight) >= 700;
    const minimo = tamano >= 24 || (tamano >= 18.66 && grueso) || el.getAttribute('aria-hidden') === 'true' ? 3 : 4.5;
    const peor = Math.min(...fondos(el).map((f) => razon(sobre(texto, f), f)));
    if (peor < minimo) malos.push(`${selector} :: ${peor.toFixed(2)} a 1 (mínimo ${minimo}) :: ${(el.textContent ?? '').trim().slice(0, 50)} :: color ${cs.color}`);
  }
  return malos;
}
interface Hallazgo { donde: string; regla: string; gravedad: string; que: string; cuantos: number; ejemplos: string[] }

async function revisar(pagina: Page, donde: string, hallazgos: Hallazgo[]): Promise<void> {
  await pagina.waitForTimeout(450);                                  // las animaciones de entrada cambian la opacidad (y el contraste medido)
  if (!(await pagina.evaluate(() => Boolean((window as unknown as ConAxe).axe)))) await pagina.evaluate(AXE);
  const todo = await pagina.evaluate(async (reglas) => {
    const r = await (window as unknown as ConAxe).axe!.run(document, { runOnly: { type: 'tag', values: reglas }, resultTypes: ['violations', 'incomplete'] });
    return { violations: r.violations, incomplete: r.incomplete };
  }, REGLAS);
  const fallas = todo.violations;
  // Lo que axe no pudo decidir solo es casi siempre contraste sobre un degradado (el menú, el panel del día, los globos).
  // Eso se mide aquí: el color del texto contra CADA color del degradado; cuenta el peor.
  const dudosos = todo.incomplete.filter((f) => f.id === 'color-contrast').flatMap((f) => f.nodes.map((n) => n.target.join(' ')));
  const pobres = await pagina.evaluate(medirContraste, dudosos);
  if (pobres.length > 0) hallazgos.push({ donde, regla: 'contraste-sobre-degradado', gravedad: 'serious', que: 'El texto no alcanza el contraste mínimo sobre su fondo', cuantos: pobres.length, ejemplos: pobres.slice(0, 8) });
  for (const f of todo.incomplete.filter((i) => i.id !== 'color-contrast')) {
    sinDecidir.push({ donde, regla: f.id, gravedad: f.impact ?? '', que: f.help, cuantos: f.nodes.length, ejemplos: f.nodes.slice(0, 6).map((n) => `${n.target.join(' ')} :: ${n.html.slice(0, 160)}`) });
  }
  medidos.n += dudosos.length;
  for (const f of fallas) {
    hallazgos.push({
      donde, regla: f.id, gravedad: f.impact ?? '', que: f.help, cuantos: f.nodes.length,
      ejemplos: f.nodes.slice(0, 4).map((n) => `${n.target.join(' ')} :: ${n.html.slice(0, 160)} :: ${n.failureSummary.replace(/\s+/g, ' ').slice(0, 260)}`),
    });
  }
}

/** Recorre todas las pantallas del programa y en cada una llama a `alVer` (la revisión que toque). Devuelve cuántas vio. */
async function recorrerTodo(p: Programa, alVer: (donde: string, pagina: Page) => Promise<void>): Promise<number> {
  const v = p.ventana;
  let pantallas = 0;
  const ver = async (donde: string): Promise<void> => { pantallas += 1; await alVer(donde, v); };

  for (const s of ['hoy', 'avisos', 'bandeja', 'abiertas', 'cerradas', 'proveedores', 'bitacora', 'configuracion', 'diagnostico', 'notas', 'agenda', 'credito', 'piloto']) {
    await irA(p, s);
    await expect(x(v, `nav-${s}`)).toHaveAttribute('aria-current', 'page');
    await ver(s);
  }
  await irA(p, 'seguimiento');
  await expect(v.locator('[data-prueba^="pestana-"]')).toHaveCount(4);
  for (const pestana of await v.locator('[data-prueba^="pestana-"]').all()) { await pestana.click(); await ver(`seguimiento › ${(await pestana.innerText()).split('\n')[0]}`); }
  await irA(p, 'plan');
  for (const pestana of ['objetivos', 'proyectos', 'decisiones', 'proyecciones', 'resumen', 'informes']) { await x(v, `plan-pestana-${pestana}`).click(); await ver(`plan › ${pestana}`); }
  await irA(p, 'rendimiento');
  for (const pestana of ['indicadores', 'proveedores', 'tiempo']) { await x(v, `rendimiento-pestana-${pestana}`).click(); await ver(`rendimiento › ${pestana}`); }

  // Una ficha abierta, con todo su detalle.
  await irA(p, 'abiertas');
  await v.locator('[data-prueba="fichas-abiertas"] button.renglon').first().click();
  await expect(x(v, 'detalle-ficha')).toBeVisible();
  await ver('detalle de una ficha');
  // El expediente de un proveedor.
  await irA(p, 'proveedores');
  await v.locator('.tarjeta-proveedor').first().click();
  await ver('expediente de un proveedor');
  // El cierre del día.
  await irA(p, 'hoy');
  await v.locator('[data-prueba="cierre-en-hoy"] button').first().click();
  await expect(x(v, 'cierre')).toBeVisible();
  await ver('cierre del día');
  // El buscador y la lista de atajos, que son ventanas encima de la pantalla.
  await irA(p, 'hoy');
  await v.keyboard.press('Control+k');
  await expect(x(v, 'buscador')).toBeVisible();
  await v.keyboard.type('balatas');
  await ver('buscador');
  await v.keyboard.press('Escape');
  await x(v, 'nav-atajos').click();
  await expect(x(v, 'atajos')).toBeVisible();
  await ver('lista de atajos');
  await v.keyboard.press('Escape');
  // La ventana de captura rápida.
  const captura = await abrirCaptura(p);
  pantallas += 1;
  await alVer('captura rápida', captura);
  await captura.keyboard.press('Escape');
  return pantallas;
}

const resumen = (h: Hallazgo[]): string => h.map((f) => `${f.donde} — ${f.regla} (${f.gravedad}) ×${f.cuantos}: ${f.que}\n      ${f.ejemplos.join('\n      ')}`).join('\n');

for (const tema of ['Claro', 'Oscuro'] as const) {
  test(`T248 (programa) accesibilidad · tema ${tema.toLowerCase()}: ninguna pantalla tiene fallas WCAG 2.1 A o AA que una máquina pueda medir (nombres, etiquetas, contraste 4.5 a 1, roles)`, async () => {
    test.setTimeout(240_000);
    const p = await abrirConReloj(`${LUNES_DE_SEMILLA}T08:00`);
    try {
      const v = p.ventana;
      await sembrar(puente(p));
      await ordenar(p, 'fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 400_000_000 });   // las compras del ejemplo son de meses que aún no llegan
      await ordenar(p, 'moverBloque', { tipo: 'reunion', titulo: 'Junta de Compras', fecha: LUNES_DE_SEMILLA, inicio: '10:00', fin: '11:00' });
      await irA(p, 'configuracion');
      await x(v, 'cfg-tema').getByText(tema, { exact: true }).click();
      await x(v, 'cfg-programa-guardar').click();
      await expect.poll(() => v.evaluate(() => document.documentElement.dataset.tema)).toBe(tema.toLowerCase());

      const hallazgos: Hallazgo[] = [];
      const pantallas = await recorrerTodo(p, (donde, pagina) => revisar(pagina, `${tema} · ${donde}`, hallazgos));
      if (process.env.AXIOM_FOTOS) { await irA(p, 'hoy'); await v.waitForTimeout(600); await v.screenshot({ path: join(process.env.AXIOM_FOTOS, `h10-4-hoy-${tema.toLowerCase()}.png`) }); }
      const informe = process.env.AXIOM_AXE_INFORME;
      if (informe) { mkdirSync(dirname(informe), { recursive: true }); writeFileSync(`${informe}-${tema.toLowerCase()}.json`, JSON.stringify(hallazgos, null, 1)); writeFileSync(`${informe}-${tema.toLowerCase()}-sin-decidir.json`, JSON.stringify(sinDecidir, null, 1)); }
      expect(pantallas).toBe(32);
      expect(medidos.n, 'textos sobre degradado medidos aparte').toBeGreaterThan(100);
      expect(hallazgos, resumen(hallazgos)).toEqual([]);
    } finally { await p.cerrar(); }
  });
}

test('T249 (programa) accesibilidad · la burbuja flotante: vacía, con algo lejos, con algo en menos de una hora y con algo ya encima, sin fallas y con contraste suficiente', async () => {
  const p = await abrirConReloj('2027-01-04T12:00', [], undefined, { AXIOM_SIN_BURBUJA: '0' });
  try {
    let burbuja: Page | undefined;
    await expect.poll(() => { burbuja = p.app.windows().find((w) => w.url().endsWith('#burbuja')); return burbuja !== undefined; }).toBe(true);
    const b = burbuja!;
    await b.waitForLoadState('domcontentloaded');
    const hallazgos: Hallazgo[] = [];
    const urgencias: string[] = [];
    const ver = async (donde: string): Promise<void> => {
      urgencias.push(await b.locator('.burbuja').evaluate((e) => [...e.classList].find((c) => c.startsWith('urgencia-')) ?? 'sin-urgencia'));
      await revisar(b, `burbuja · ${donde}`, hallazgos);
    };
    await expect(x(b, 'burbuja-vacia')).toBeVisible();
    await ver('vacía');
    await ordenar(p, 'capturar', { texto: 'Llamar a Carlos por la carta de crédito', origen: 'manual', recordar: { dia: '2027-01-04', hora: '16:00' } });
    await ordenar(p, 'capturar', { texto: 'Enviar lista de precios', origen: 'manual', recordar: { dia: '2027-01-04', hora: '17:30' } });
    await expect(x(b, 'burbuja-falta')).toHaveText('en 4 h');
    await ver('faltan 4 horas');
    await avanzarReloj(p, 195);
    await expect(x(b, 'burbuja-falta')).toHaveText('en 45 min');
    await ver('faltan 45 minutos');
    // Y con el teclado: Tab llega a todos sus botones y el foco se ve sobre el fondo oscuro.
    const teclado = await revisarTeclado(b, 'burbuja');
    expect(teclado.paradas).toBeGreaterThanOrEqual(3);
    expect([teclado.sinAlcanzar, teclado.sinFoco]).toEqual([[], []]);
    await avanzarReloj(p, 40);
    await expect(x(b, 'burbuja-falta')).toHaveText('en 5 min');
    await ver('faltan 5 minutos');
    expect(new Set(urgencias).size, urgencias.join(', ')).toBeGreaterThanOrEqual(3);   // se vieron al menos tres colores de urgencia
    expect(hallazgos, resumen(hallazgos)).toEqual([]);
  } finally { await p.cerrar(); }
});

test('T250 (programa) control de la revisión: si a una pantalla se le pone un botón sin nombre, un texto gris sobre gris y un texto blanco sobre un brillo claro (dos capas de fondo, como el panel de Hoy), la revisión los encuentra', async () => {
  const p = await abrirConReloj('2027-01-04T08:00');
  try {
    const v = p.ventana;
    await irA(p, 'hoy');
    const limpia: Hallazgo[] = [];
    await revisar(v, 'hoy sin tocar', limpia);
    expect(limpia, resumen(limpia)).toEqual([]);
    await v.evaluate(() => {
      // Los colores se ponen por propiedad (el.style.x): la política de seguridad de la página bloquea el atributo style.
      const caja = document.createElement('div');
      const boton = document.createElement('button');                                   // sin texto ni nombre
      const gris = Object.assign(document.createElement('p'), { textContent: 'Texto gris sobre gris', id: 'control-gris' });
      gris.style.color = 'rgb(170, 170, 170)';
      gris.style.backgroundColor = 'rgb(200, 200, 200)';
      const sobre = document.createElement('div');
      sobre.style.background = 'radial-gradient(600px 200px at 0% 0%, rgb(160, 200, 255) 0%, transparent 60%), linear-gradient(135deg, rgb(18, 51, 110) 0%, rgb(11, 31, 71) 100%)';
      sobre.style.padding = '8px';
      const claro = Object.assign(document.createElement('p'), { textContent: 'Texto blanco sobre un brillo claro', id: 'control-degradado' });
      claro.style.color = 'rgb(255, 255, 255)';
      sobre.append(claro);
      caja.append(boton, gris, sobre);
      document.querySelector('main')!.append(caja);
    });
    const con: Hallazgo[] = [];
    await revisar(v, 'hoy con tres fallas puestas a propósito', con);
    expect(con.map((h) => h.regla).sort()).toEqual(['button-name', 'color-contrast', 'contraste-sobre-degradado']);
    expect(con.find((h) => h.regla === 'color-contrast')!.ejemplos.join(' ')).toContain('#control-gris');
    expect(con.find((h) => h.regla === 'contraste-sobre-degradado')!.ejemplos.join(' ')).toContain('#control-degradado');
  } finally { await p.cerrar(); }
});

/**
 * Corre en la página. Marca cada control visible y habilitado con un número y dice cuáles NO se alcanzan con Tab.
 * Los botones de opción (radio) de un mismo grupo cuentan como uno: a un grupo se entra con Tab y se elige con flechas.
 */
function marcarControles(): { total: number; fueraDeTab: string[]; grupos: Record<string, string> } {
  const SELECTOR = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"], [role="checkbox"], [role="radio"], [role="switch"], [role="link"], [role="option"], [role="slider"], [tabindex]:not([tabindex="-1"])';
  const describir = (e: Element): string => `<${e.tagName.toLowerCase()}> ${e.getAttribute('data-prueba') ?? e.getAttribute('aria-label') ?? (e.textContent ?? '').trim().slice(0, 40)}`;
  const modal = document.querySelector('[aria-modal="true"]');
  const fueraDeTab: string[] = [], grupos: Record<string, string> = {};
  let n = 0;
  for (const e of document.querySelectorAll<HTMLElement>(SELECTOR)) {
    e.removeAttribute('data-control');
    if (e.matches(':disabled') || e.closest('[inert], [aria-hidden="true"], [hidden]')) continue;
    if (modal && !modal.contains(e)) continue;                       // con una ventana encima, lo de atrás no cuenta
    if (e.getClientRects().length === 0 || getComputedStyle(e).visibility === 'hidden') continue;
    n += 1;
    e.setAttribute('data-control', String(n));
    if (e instanceof HTMLInputElement && e.type === 'radio' && e.name !== '') grupos[String(n)] = `radio:${e.name}`;
    if (e.tabIndex < 0) fueraDeTab.push(describir(e));
  }
  return { total: n, fueraDeTab, grupos };
}

/** Corre en la página, después de pulsar Tab: qué control tiene el foco y si el foco SE VE (contorno de 2 px o más con contraste 3 a 1). */
function mirarFoco(): { control: string | null; que: string; seVe: boolean; porQue: string } {
  type Color = [number, number, number, number];
  const leer = (c: string): Color => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return [0, 0, 0, 0];
    const n = m[1]!.split(/[ ,/]+/).filter(Boolean).map(Number);
    return [n[0] ?? 0, n[1] ?? 0, n[2] ?? 0, n[3] ?? 1];
  };
  const sobre = (a: Color, b: Color): Color => [0, 1, 2].map((i) => a[i]! * a[3] + b[i]! * (1 - a[3])).concat(1) as Color;
  const luz = (c: Color): number => {
    const [r, g, b] = [0, 1, 2].map((i) => { const v = c[i]! / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const razon = (a: Color, b: Color): number => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };
  const fondos = (el: Element | null): Color[] => {
    const capas: Color[][] = [];
    for (let a: Element | null = el; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      const liso = leer(cs.backgroundColor);
      const degradado = cs.backgroundImage === 'none' ? [] : [...cs.backgroundImage.matchAll(/rgba?\([^)]+\)/g)].map((m) => leer(m[0]));
      const opacos = degradado.filter((c) => c[3] === 1), translucidos = degradado.filter((c) => c[3] < 1);
      if (opacos.length > 0) { capas.push([...opacos, ...translucidos.flatMap((t) => opacos.map((o) => sobre(t, o)))]); break; }
      if (translucidos.length > 0) capas.push(translucidos);
      if (liso[3] > 0) capas.push([liso]);
      if (liso[3] === 1) break;
    }
    let base: Color[] = [[255, 255, 255, 1]];
    for (const capa of capas.reverse()) base = capa.flatMap((c) => base.map((b) => sobre(c, b))).slice(0, 64);
    return base;
  };
  const a = document.activeElement;
  if (!a || a === document.body) return { control: null, que: 'nada', seVe: true, porQue: '' };
  const que = `<${a.tagName.toLowerCase()}> ${a.getAttribute('data-prueba') ?? a.getAttribute('aria-label') ?? (a.textContent ?? '').trim().slice(0, 40)}`;
  // El contorno puede estar en el control o en su envoltura (un chip que rodea a un botón de opción escondido).
  let porQue = 'no tiene contorno';
  for (let e: Element | null = a, i = 0; e && i < 4; e = e.parentElement, i += 1) {
    const cs = getComputedStyle(e);
    if (cs.outlineStyle === 'none' || parseFloat(cs.outlineWidth) < 2) continue;
    const color = leer(cs.outlineColor);
    const peor = Math.min(...fondos(e.parentElement).map((f) => razon(sobre(color, f), f)));
    if (peor >= 3) return { control: a.getAttribute('data-control'), que, seVe: true, porQue: '' };
    porQue = `el contorno ${cs.outlineColor} solo da ${peor.toFixed(2)} a 1 contra el fondo`;
  }
  return { control: a.getAttribute('data-control'), que, seVe: false, porQue };
}

interface Teclado { donde: string; controles: number; paradas: number; sinAlcanzar: string[]; sinFoco: string[] }

/** Pulsa Tab por toda la pantalla, de principio a fin, y anota a qué no se llega y dónde el foco no se ve. */
async function revisarTeclado(pagina: Page, donde: string): Promise<Teclado> {
  await pagina.waitForTimeout(300);
  const marcados = await pagina.evaluate(marcarControles);
  const vistos = new Set<string>(), sinFoco: string[] = [];
  let paradas = 0, primero: string | null = null;
  for (let i = 0; i < marcados.total * 3 + 40; i++) {
    await pagina.keyboard.press('Tab');
    const f = await pagina.evaluate(mirarFoco);
    if (f.control === null) continue;                                // el foco salió a la página (pasa una vez al dar la vuelta)
    if (f.control === primero) break;                                // dio la vuelta completa
    if (vistos.has(f.control)) continue;                             // sigue en el mismo control: un campo de fecha u hora tiene varias partes
    primero ??= f.control;
    vistos.add(f.control);
    paradas += 1;
    if (!f.seVe) sinFoco.push(`${f.que}: ${f.porQue}`);
  }
  const gruposVistos = new Set([...vistos].map((c) => marcados.grupos[c]).filter(Boolean));
  const sinAlcanzar = await pagina.evaluate(({ vistos: v, grupos, gruposVistos: gv }) =>
    [...document.querySelectorAll('[data-control]')]
      .filter((e) => !v.includes(e.getAttribute('data-control')!) && !(grupos[e.getAttribute('data-control')!] && gv.includes(grupos[e.getAttribute('data-control')!]!)))
      .map((e) => `<${e.tagName.toLowerCase()}> ${e.getAttribute('data-prueba') ?? e.getAttribute('aria-label') ?? (e.textContent ?? '').trim().slice(0, 40)}`),
  { vistos: [...vistos], grupos: marcados.grupos, gruposVistos: [...gruposVistos] });
  return { donde, controles: marcados.total, paradas, sinAlcanzar: [...new Set([...sinAlcanzar, ...marcados.fueraDeTab])], sinFoco };
}

test('T251 (programa) teclado: en cada pantalla, pulsando solo Tab se llega a TODOS los controles y en cada uno el foco se ve (contorno de 2 px con contraste 3 a 1)', async () => {
  test.setTimeout(420_000);
  const p = await abrirConReloj(`${LUNES_DE_SEMILLA}T08:00`);
  try {
    await sembrar(puente(p));
    await ordenar(p, 'fijarMeta', { anio: 2027, objetivoPb: 7000, estimadoCentavos: 400_000_000 });
    await ordenar(p, 'moverBloque', { tipo: 'reunion', titulo: 'Junta de Compras', fecha: LUNES_DE_SEMILLA, inicio: '10:00', fin: '11:00' });
    const informe: Teclado[] = [];
    const pantallas = await recorrerTodo(p, async (donde, pagina) => { informe.push(await revisarTeclado(pagina, donde)); });
    const destino = process.env.AXIOM_AXE_INFORME;
    if (destino) { mkdirSync(dirname(destino), { recursive: true }); writeFileSync(`${destino}-teclado.json`, JSON.stringify(informe, null, 1)); }
    expect(pantallas).toBe(32);
    expect(informe.reduce((n, t) => n + t.paradas, 0), 'paradas de Tab en total').toBeGreaterThan(1000);
    const malas = informe.filter((t) => t.sinAlcanzar.length > 0 || t.sinFoco.length > 0);
    expect(malas, malas.map((t) => `${t.donde}\n   sin alcanzar: ${t.sinAlcanzar.join(' | ')}\n   foco que no se ve: ${t.sinFoco.join(' | ')}`).join('\n')).toEqual([]);
  } finally { await p.cerrar(); }
});
