// Junta la vista previa (dist-web) en UN solo archivo que se abre con doble clic, sin servidor ni internet.
// Uso: npm run demo   →   dist-web/axiom-demo.html
// Es una demostración con datos ficticios y micrófono simulado. No es la app del teléfono.
const fs = require("fs");
const path = require("path");

const raiz = path.join(__dirname, "..", "dist-web");
const html = fs.readFileSync(path.join(raiz, "index.html"), "utf8");
const m = html.match(/<script src="([^"]+)"[^>]*><\/script>/);
if (!m) throw new Error("No encontré el paquete en dist-web/index.html. Ejecuta primero: npm run previa");
const codigo = fs.readFileSync(path.join(raiz, m[1]), "utf8").replace(/<\/script/gi, "<\\/script");
const opciones = process.argv[2] ?? "demo=1&datos=completo";
// Las letras van DENTRO del archivo (en base64), para que la demostración se vea igual aunque se copie sola a otra carpeta.
const fuentes = path.join(__dirname, "..", "assets", "fuentes");
const letras = fs
  .readdirSync(fuentes)
  .filter((f) => f.endsWith(".ttf"))
  .map((f) => `@font-face{font-family:"${f.replace(".ttf", "")}";src:url(data:font/ttf;base64,${fs.readFileSync(path.join(fuentes, f)).toString("base64")}) format("truetype");font-display:block}`)
  .join("");
const marco = `<style>${letras}html,body{background:#dfe7ea}#root{max-width:430px;margin:0 auto;box-shadow:0 0 0 1px #c9d3d8}</style>`;
const salida = html
  .replace("</head>", `${marco}<script>window.__AXIOM_DEMO__=${JSON.stringify(opciones)};</script></head>`)
  .replace(m[0], () => `<script>${codigo}</script>`);
const destino = path.join(raiz, "axiom-demo.html");
fs.writeFileSync(destino, salida);
console.log(`${destino} · ${(salida.length / 1048576).toFixed(1)} MB`);
