// Los widgets de la pantalla de inicio (0.14.0): «Dictar», «Hoy» y «Mi compañero».
// Un widget se pinta con la app cerrada y no puede abrir la base cifrada cada vez, así que Nemi le deja una **foto**
// pequeña de hoy y de los dos días que siguen cada vez que algo cambia. El widget lee la foto y decide qué enseñar con
// la hora del momento. Si la foto ya no trae el día de hoy, no inventa: pide abrir Nemi.
// Regla pura: sin React, sin reloj y sin teléfono. Si se apagan los títulos (`ocultar`), la foto no guarda ninguno.
import { hoyLocal, horaLocal, sumarDias, textoDeDia } from "../dominio/fechas.ts";
import { cuentaDelDia, fraseDelDia, lienzoDelAgave, pencasDelAgave, bordeDelAgave, type HabitoContable } from "./agave.ts";
import { ESPECIES, HUEVO } from "./criaturas.ts";
import { caraSegunAnimo, tramosDe, trazosDe } from "./pixeles.ts";
import type { Animo } from "./companero.ts";

export const DIAS_DE_FOTO = 3;
export const PENDIENTES_POR_DIA = 4;
export const LARGO_DE_TITULO = 42;
/** Nombres de los widgets: son los mismos en app.config.ts (el teléfono los conoce por este nombre). */
export const WIDGETS = ["Dictar", "Hoy", "Companero"] as const;
export type NombreDeWidget = (typeof WIDGETS)[number];

export interface PendienteDeFoto {
  /** Título recortado. Vacío si el contenido va oculto. */
  t: string;
  /** Instante del aviso, o null si no tiene hora. */
  a: string | null;
}

export interface DiaDeFoto {
  total: number;
  hechas: number;
  /** Pendientes sin hacer de ese día (los que caben), primero los que tienen hora. */
  p: PendienteDeFoto[];
  /** Pendientes sin hacer en total (pueden ser más de los que caben en `p`). */
  quedan: number;
  /** Hábitos que ese día cuentan y faltan. */
  habitos: number;
}

export interface FotoDeWidget {
  v: 1;
  /** Cuándo se tomó. */
  hecha: string;
  zona: string;
  ocultar: boolean;
  dias: Record<string, DiaDeFoto>;
  companero: { especie: string; etapa: 0 | 1 | 2; animo: Animo; nombre: string; nivel: number } | null;
}

export interface EntradaDeFoto {
  ahora: string;
  zona: string;
  ocultar: boolean;
  fichas: readonly { titulo: string; dia: string; hecha: number | boolean; cancelada?: number | boolean; aviso: string | null }[];
  habitos: readonly (Omit<HabitoContable, "creadoEl"> & { creado: string })[];
  marcas: readonly { habito: string; dia: string }[];
  companero: { especie: string; etapa: 0 | 1 | 2; animo: Animo; nombre: string; nivel: number } | null;
}

const recortar = (t: string): string => {
  const limpio = t.replace(/\s+/g, " ").trim();
  return limpio.length > LARGO_DE_TITULO ? `${limpio.slice(0, LARGO_DE_TITULO - 1).trimEnd()}…` : limpio;
};

/** La foto que Nemi deja para los widgets. Pesa poco: unos cuantos renglones por día. */
export function fotoDeWidget(x: EntradaDeFoto): FotoDeWidget {
  const hoy = hoyLocal(x.ahora, x.zona);
  const marcados = new Map<string, Set<string>>();
  for (const m of x.marcas) marcados.set(m.habito, (marcados.get(m.habito) ?? new Set()).add(m.dia));
  const habitos = x.habitos.map((h) => ({ id: h.id, ritmo: h.ritmo, veces: h.veces, dias: h.dias, creadoEl: hoyLocal(h.creado, x.zona) }));
  const fichas = x.fichas.map((f) => ({ ...f, hecha: f.hecha ? 1 : 0, cancelada: f.cancelada ? 1 : 0 }));
  const dias: Record<string, DiaDeFoto> = {};
  for (let i = 0; i < DIAS_DE_FOTO; i++) {
    const dia = sumarDias(hoy, i);
    const c = cuentaDelDia(fichas, habitos, marcados, dia);
    const faltan = fichas.filter((f) => !f.cancelada && !f.hecha && f.dia === dia).sort((a, b) => (a.aviso === b.aviso ? 0 : a.aviso === null ? 1 : b.aviso === null ? -1 : a.aviso < b.aviso ? -1 : 1));
    dias[dia] = { total: c.total, hechas: c.hechas, p: faltan.slice(0, PENDIENTES_POR_DIA).map((f) => ({ t: x.ocultar ? "" : recortar(f.titulo), a: f.aviso })), quedan: faltan.length, habitos: c.habitos.total - c.habitos.hechas };
  }
  return { v: 1, hecha: x.ahora, zona: x.zona, ocultar: x.ocultar, dias, companero: x.companero ? { ...x.companero, nombre: x.ocultar ? "" : x.companero.nombre } : null };
}

/** Lee la foto guardada. Cualquier cosa rara es «no hay foto»: el widget pedirá abrir Nemi. */
export function leerFoto(texto: string | null | undefined): FotoDeWidget | null {
  try {
    const f = JSON.parse(texto || "null") as FotoDeWidget | null;
    if (!f || f.v !== 1 || typeof f.hecha !== "string" || typeof f.zona !== "string" || typeof f.dias !== "object" || f.dias === null) return null;
    for (const d of Object.values(f.dias)) if (!d || !Number.isFinite(d.total) || !Number.isFinite(d.hechas) || !Array.isArray(d.p)) return null;
    return f;
  } catch {
    return null;
  }
}

export interface VistaDeHoy {
  /** false = la foto no trae el día de hoy (o no hay foto): no se enseña ningún dato. */
  vigente: boolean;
  /** «lun 4 ene». Vacío si no es vigente. */
  fecha: string;
  /** La cifra grande: lo que falta hoy. Vacío si no hay nada planeado o no es vigente. */
  cifra: string;
  frase: string;
  /** Hasta tres renglones: lo que sigue y lo que queda. */
  renglones: string[];
  total: number;
  hechas: number;
  /** Lo que lee el lector de pantalla. */
  voz: string;
}

export const TEXTO_SIN_FOTO = "Abre Nemi para ponerlo al día";

/** Lo que enseña el widget de Hoy en este momento. */
export function vistaDeHoy(foto: FotoDeWidget | null, ahora: string): VistaDeHoy {
  const hoy = foto ? hoyLocal(ahora, foto.zona) : "";
  const d = foto?.dias[hoy];
  if (!foto || !d) return { vigente: false, fecha: "", cifra: "", frase: TEXTO_SIN_FOTO, renglones: [], total: 0, hechas: 0, voz: `Nemi. ${TEXTO_SIN_FOTO}.` };
  const faltan = d.total - d.hechas;
  const frase = fraseDelDia(d);
  const renglones: string[] = [];
  if (foto.ocultar) {
    if (d.quedan) renglones.push(d.quedan === 1 ? "1 pendiente" : `${d.quedan} pendientes`);
  } else {
    // Lo que sigue: el primero con hora que todavía no pasa. Después, los demás en su orden.
    const sigue = d.p.find((p) => p.a !== null && p.a > ahora) ?? null;
    if (sigue) renglones.push(`${horaLocal(sigue.a!, foto.zona)} · ${sigue.t}`);
    for (const p of d.p) if (p !== sigue && renglones.length < 2) renglones.push(p.a ? `${horaLocal(p.a, foto.zona)} · ${p.t}` : p.t);
    const demas = d.quedan - renglones.length;
    if (demas > 0) renglones.push(demas === 1 ? "y 1 más" : `y ${demas} más`);
  }
  if (d.habitos && renglones.length < 3) renglones.push(d.habitos === 1 ? "Falta 1 hábito" : `Faltan ${d.habitos} hábitos`);
  const fecha = textoDeDia(hoy);
  return { vigente: true, fecha, cifra: d.total === 0 ? "" : String(faltan), frase, renglones: renglones.slice(0, 3), total: d.total, hechas: d.hechas, voz: `Nemi, ${fecha}. ${frase}.${renglones.length ? ` ${renglones.join(". ")}.` : ""}` };
}

export interface VistaDeCompanero {
  vigente: boolean;
  nombre: string;
  frase: string;
  especie: string | null;
  etapa: 0 | 1 | 2;
  animo: Animo;
  voz: string;
}

const FRASE_DE_ANIMO: Record<Animo, string> = { feliz: "Feliz: hoy ya cumpliste algo", tranquilo: "Tranquilo, listo para hoy", triste: "Te extrañó ayer", dormido: "Duerme tranquilo" };

/** Lo que enseña el widget del compañero. Con una foto vieja no se afirma su ánimo: solo invita a abrir Nemi. */
export function vistaDeCompanero(foto: FotoDeWidget | null, ahora: string): VistaDeCompanero {
  const c = foto?.companero ?? null;
  const vigente = !!foto && !!foto.dias[hoyLocal(ahora, foto.zona)];
  if (!foto || !c) return { vigente: false, nombre: "Nemi", frase: foto ? "Abre Nemi y elige a tu compañero" : TEXTO_SIN_FOTO, especie: null, etapa: 0, animo: "tranquilo", voz: "Nemi. Abre la app para ver a tu compañero." };
  const nombre = c.nombre || "Tu compañero";
  if (!vigente) return { vigente: false, nombre, frase: "Abre Nemi para saludarlo", especie: c.especie, etapa: c.etapa, animo: "tranquilo", voz: `${nombre}. Abre Nemi para saludarlo.` };
  const frase = `Nivel ${c.nivel} · ${FRASE_DE_ANIMO[c.animo]}`;
  return { vigente: true, nombre, frase, especie: c.especie, etapa: c.etapa, animo: c.animo, voz: `${nombre}. ${frase}.` };
}

// --- Dibujos en SVG (el widget no puede usar las piezas de la app) ----------------------------------------------------------

/**
 * El compañero en cuadritos, como un SVG de `lado` puntos. Sin especie conocida, el huevo.
 * Un trazo por color (0.16.0): con el dibujo de 64 × 64 serían cientos de rectángulos y el texto del widget pesaría el triple.
 */
export function svgDeCompanero(especie: string | null, etapa: 0 | 1 | 2, animo: Animo, lado: number): string {
  const e = ESPECIES.find((x) => x.clave === especie);
  const filas = e ? caraSegunAnimo(e.formas[etapa], animo) : HUEVO.filas;
  const n = filas.length;
  const trazos = trazosDe(tramosDe(filas, e ? e.colores : HUEVO.colores))
    .map((t) => `<path d="${t.d}" fill="${t.color}"/>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges">${trazos}</svg>`;
}

export interface ColoresDeAgave {
  cumplida: string;
  falta: string;
  sigue: string;
  borde: string;
}

/** El agave del día como SVG: una penca por cosa de hoy, llenas las cumplidas. El mismo dibujo que el encabezado de Hoy. */
export function svgDeAgave(total: number, hechas: number, tamano: number, c: ColoresDeAgave): string {
  const l = lienzoDelAgave(tamano);
  const borde = bordeDelAgave(tamano);
  const n2 = (v: number): string => String(Math.round(v * 100) / 100);
  const pencas = pencasDelAgave(total, hechas, tamano, total > hechas)
    .map((p) => {
      const color = p.estado === "cumplida" ? c.cumplida : p.estado === "sigue" ? c.sigue : c.falta;
      return `<path d="${p.trazo}" transform="translate(${n2(l.cx + p.x)} ${n2(l.cy + p.y)}) rotate(${n2(p.angulo)})" fill="${color}"${p.estado === "tenue" ? ' fill-opacity="0.55"' : ""} stroke="${c.borde}" stroke-width="${n2(borde)}"/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${l.ancho}" height="${l.alto}" viewBox="0 0 ${l.ancho} ${l.alto}">${pencas}</svg>`;
}

// --- El enlace del widget «Dictar» -------------------------------------------------------------------------------------------

/**
 * `nemi://dictar` (o `nemiprueba://dictar`): abre Nemi escuchando. Cualquier otra dirección no hace nada.
 * `marca` (el instante en que se dibujó el widget) hace distinta cada dirección: así Nemi puede distinguir un toque
 * nuevo de la misma dirección que Android vuelve a entregar cuando restaura la app (ver `atenderEnlaceInicial`).
 */
export const enlaceDeDictar = (esquema: string, marca = ""): string => `${esquema}://dictar${marca ? `?t=${encodeURIComponent(marca)}` : ""}`;

/**
 * ¿Se atiende la dirección con la que Android dice que se abrió la app? Android guarda esa dirección mientras la app
 * siga en «recientes» y la vuelve a entregar si restaura la app (por ejemplo, después de cerrarla por memoria): sin
 * este candado, el micrófono se abriría solo mucho después del toque. Regla: la dirección de arranque se atiende una
 * sola vez; si es la misma que la última atendida, se ignora. Un toque con la app ya abierta no pasa por aquí.
 */
export function atenderEnlaceInicial(url: string | null | undefined, ultimaAtendida: string | null | undefined): boolean {
  return typeof url === "string" && url.trim() !== "" && url.trim() !== (ultimaAtendida ?? "").trim();
}
export function esEnlaceDeDictar(url: string | null | undefined): boolean {
  return typeof url === "string" && /^nemi(prueba)?:\/\/dictar\/?(\?.*)?$/i.test(url.trim());
}
