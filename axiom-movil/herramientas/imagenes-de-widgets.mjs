// Dibuja las tres imágenes de muestra que el teléfono enseña al elegir un widget (assets/widgets/*.png).
// Usa los mismos dibujos y colores que el widget de verdad, con datos inventados. Se corre a mano cuando cambie el diseño:
//   node --experimental-strip-types --no-warnings herramientas/imagenes-de-widgets.mjs
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { PALETAS } from "../interfaz/paletas.ts";
import { svgDeAgave, svgDeCompanero } from "../nucleo/widget.ts";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? "playwright");
const p = PALETAS.mercado.claro;
const letra = "font-family: Roboto, 'Noto Sans', Arial, sans-serif;";
const microfono = `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="${p.sobreHondo}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/></svg>`;

const WIDGETS = {
  dictar: { ancho: 170, alto: 64, html: `<div style="width:170px;height:64px;border-radius:24px;background:${p.hondo};display:flex;align-items:center;justify-content:center;gap:10px;${letra}">${microfono}<span style="color:${p.sobreHondo};font-size:18px;font-weight:700">Dictar</span></div>` },
  hoy: {
    ancho: 320,
    alto: 120,
    html: `<div style="width:320px;height:120px;box-sizing:border-box;border-radius:24px;background:${p.hondo};display:flex;align-items:center;gap:12px;padding:14px;${letra}">
      <div style="width:84px;display:flex;flex-direction:column;align-items:center">${svgDeAgave(5, 2, 34, { cumplida: p.pencaCumplida, falta: p.pencaFalta, sigue: p.calido, borde: p.hondo })}<span style="color:${p.sobreHondo};font-size:30px;font-weight:700;line-height:34px">3</span></div>
      <div style="flex:1;display:flex;flex-direction:column;gap:2px;min-width:0">
        <span style="color:${p.suaveEnHondo};font-size:12px;font-weight:600">Nemi · lun 4 ene</span>
        <span style="color:${p.sobreHondo};font-size:16px;font-weight:700">Te quedan tres para hoy</span>
        <span style="color:${p.sobreHondo};font-size:13px">17:00 · Dentista</span>
        <span style="color:${p.suaveEnHondo};font-size:13px">Comprar tóner</span>
        <span style="color:${p.suaveEnHondo};font-size:13px">Falta 1 hábito</span>
      </div></div>`,
  },
  companero: {
    ancho: 150,
    alto: 150,
    html: `<div style="width:150px;height:150px;box-sizing:border-box;border-radius:24px;background:${p.panel};border:1px solid ${p.linea};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:12px;${letra}">${svgDeCompanero("ajolote", 1, "feliz", 64)}<span style="color:${p.tinta};font-size:15px;font-weight:700">Pipo</span><span style="color:${p.tintaSuave};font-size:12px;text-align:center">Nivel 4 · Feliz: hoy ya cumpliste algo</span></div>`,
  },
};

mkdirSync(new URL("../assets/widgets/", import.meta.url), { recursive: true });
const navegador = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const pagina = await navegador.newPage({ deviceScaleFactor: 3 });
for (const [nombre, w] of Object.entries(WIDGETS)) {
  await pagina.setViewportSize({ width: w.ancho, height: w.alto });
  await pagina.setContent(`<body style="margin:0;background:transparent">${w.html}</body>`);
  await pagina.screenshot({ path: new URL(`../assets/widgets/${nombre}.png`, import.meta.url).pathname, omitBackground: true });
  console.log("listo", nombre);
}
await navegador.close();
