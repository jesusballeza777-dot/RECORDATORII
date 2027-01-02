// Dibuja el icono de AXIOM Personal a partir de la MISMA geometría del agave de Hoy (nucleo/agave.ts) y de los colores
// de interfaz/paletas.ts. Así el icono, el arranque y la app no se pueden desacomodar entre sí.
//   npm run iconos      → escribe los PNG en assets/
// Necesita un Chromium (el mismo de «npm run pantallas»). Los PNG generados sí se guardan en Git.
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { pencasDelAgave } from "../nucleo/agave.ts";
import { PALETAS } from "../interfaz/paletas.ts";

const ASSETS = join(dirname(fileURLToPath(import.meta.url)), "..", "assets");
const PENCAS = 5;
/** La piña, en proporción al tamaño del agave: centro un poco debajo de la base y radio que tapa los cortes. */
const PINA = { y: 0.07, r: 0.2 };

/** Las cinco pencas, centradas en un lienzo cuadrado de `lado`, ocupando `ancho` de lado a lado. */
function pencas(lado, ancho) {
  // Con cinco pencas el abanico mide de punta a punta unas 1.59 veces `tamano`; de alto, 0.92 más la base.
  const prueba = pencasDelAgave(PENCAS, 0, 100, false);
  const puntas = prueba.map((p) => {
    const rad = (p.angulo * Math.PI) / 180;
    return { x: p.x + p.largo * Math.sin(rad), y: p.y - p.largo * Math.cos(rad), a: p.ancho };
  });
  const izq = Math.min(...puntas.map((p) => p.x - p.a / 2), ...prueba.map((p) => p.x - p.ancho / 2));
  const der = Math.max(...puntas.map((p) => p.x + p.a / 2), ...prueba.map((p) => p.x + p.ancho / 2));
  const arriba = Math.min(...puntas.map((p) => p.y));
  // Abajo va la «piña»: el corazón redondo del agave, que cierra el dibujo (en Hoy esa base queda detrás de la tarjeta).
  const abajo = PINA.y * 100 + PINA.r * 100;
  const tamano = (100 * ancho) / (der - izq);
  const escala = tamano / 100;
  const cx = lado / 2 - ((izq + der) / 2) * escala;
  const cy = lado / 2 - ((arriba + abajo) / 2) * escala;
  return { lista: pencasDelAgave(PENCAS, 0, tamano, false), cx, cy, tamano, borde: Math.max(2, tamano * 0.03) };
}

const trazos = ({ lista, cx, cy, tamano, borde }, relleno, raya) =>
  lista.map((p) => `<g transform="translate(${cx + p.x} ${cy + p.y}) rotate(${p.angulo})"><path d="${p.trazo}" fill="${relleno}" stroke="${raya}" stroke-width="${borde}" stroke-linejoin="round"/></g>`).join("") +
  `<circle cx="${cx}" cy="${cy + PINA.y * tamano}" r="${PINA.r * tamano}" fill="${relleno}" stroke="${raya}" stroke-width="${borde}"/>`;

/** El agave a color: pencas en cempasúchil con la raya del color del fondo. `fondo` nulo = transparente. */
function aColor(lado, ancho, fondo, raya) {
  const g = pencas(lado, ancho);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}">${fondo ? `<rect width="${lado}" height="${lado}" fill="${fondo}"/>` : ""}${trazos(g, PALETAS.mercado.claro.fondo, raya)}</svg>`;
}

/** El agave en un solo color (blanco) y transparente entre pencas: para el icono temático y el de las notificaciones. */
function unColor(lado, ancho) {
  const g = pencas(lado, ancho);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}"><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${lado}" height="${lado}"><rect width="${lado}" height="${lado}" fill="#000"/>${trazos(g, "#FFF", "#000")}</mask><rect width="${lado}" height="${lado}" fill="#FFF" mask="url(#m)"/></svg>`;
}

// El icono no cambia con la paleta elegida: siempre es el añil de «Mercado» (encargo, sección 12).
const HONDO = PALETAS.mercado.claro.acento;
const HONDO_DE_NOCHE = PALETAS.mercado.oscuro.panel;
// En un icono adaptable solo el círculo central (66 de 108) se ve seguro: 1024 × 66 / 108 ≈ 626 de diámetro.
// El ancho que se pide incluye un margen alrededor de las puntas: el agave del icono adaptable mide unos 550.
const DIBUJOS = [
  { archivo: "icono.png", lado: 1024, svg: aColor(1024, 920, HONDO, HONDO) },
  { archivo: "icono-frente.png", lado: 1024, svg: aColor(1024, 630, null, HONDO) },
  { archivo: "icono-un-color.png", lado: 1024, svg: unColor(1024, 630) },
  { archivo: "aviso.png", lado: 96, svg: unColor(96, 112) },
  { archivo: "arranque.png", lado: 1024, svg: aColor(1024, 900, null, HONDO) },
  { archivo: "arranque-noche.png", lado: 1024, svg: aColor(1024, 900, null, HONDO_DE_NOCHE) },
  { archivo: "favicon.png", lado: 64, svg: aColor(64, 62, HONDO, HONDO) },
];

mkdirSync(ASSETS, { recursive: true });
const propio = process.env.CHROMIUM || (existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined);
const navegador = await chromium.launch(propio ? { executablePath: propio } : {});
for (const d of DIBUJOS) {
  const pagina = await navegador.newPage({ viewport: { width: d.lado, height: d.lado }, deviceScaleFactor: 1 });
  await pagina.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${d.svg}`);
  await pagina.screenshot({ path: join(ASSETS, d.archivo), omitBackground: true });
  await pagina.close();
  console.log("✔ assets/" + d.archivo + " · " + d.lado + "×" + d.lado);
}
await navegador.close();
