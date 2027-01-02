// Hojas para revisar a ojo la ropa del compañero y su cuarto (nucleo/atuendo.ts). No es parte de la app.
//   node --experimental-strip-types --no-warnings herramientas/atuendo-hoja.mjs [carpeta]
// Escribe atuendo-*.png en la carpeta que se le pase (o en la del sistema para archivos temporales).
// Sin dependencias: el PNG se arma aquí mismo con lo que trae Node.
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import { ESPECIES } from "../nucleo/criaturas.ts";
import { caraSegunAnimo, tramosDe } from "../nucleo/pixeles.ts";
import { CUARTO, PRENDAS, ajusteDe, cuartoDe, tramosFinosDelAtuendo, tramosDelCuarto } from "../nucleo/atuendo.ts";

const CARPETA = process.argv[2] ?? join(tmpdir(), "atuendo");
mkdirSync(CARPETA, { recursive: true });

// ── Un lienzo de colores y su PNG ──
const color = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16), 255];
function lienzo(ancho, alto, fondo) {
  const datos = Buffer.alloc(ancho * alto * 4);
  for (let i = 0; i < ancho * alto; i++) datos.set(color(fondo), i * 4);
  return { ancho, alto, datos };
}
function caja(l, x, y, ancho, alto, hex) {
  const c = color(hex);
  for (let j = Math.max(0, y); j < Math.min(l.alto, y + alto); j++) for (let i = Math.max(0, x); i < Math.min(l.ancho, x + ancho); i++) l.datos.set(c, (j * l.ancho + i) * 4);
}
/** Pinta tramos (los mismos que pinta la app) con cuadritos de `px` puntos. */
const pintar = (l, tramos, x, y, px) => tramos.forEach((t) => caja(l, x + t.x * px, y + t.y * px, t.ancho * px, px, t.color));
function guardar(l, nombre) {
  const renglon = l.ancho * 4 + 1;
  const crudo = Buffer.alloc(renglon * l.alto);
  for (let y = 0; y < l.alto; y++) l.datos.copy(crudo, y * renglon + 1, y * l.ancho * 4, (y + 1) * l.ancho * 4);
  const trozo = (tipo, datos) => {
    const cuerpo = Buffer.concat([Buffer.from(tipo, "ascii"), datos]);
    const largo = Buffer.alloc(4);
    largo.writeUInt32BE(datos.length);
    const suma = Buffer.alloc(4);
    suma.writeUInt32BE(crc32(cuerpo) >>> 0);
    return Buffer.concat([largo, cuerpo, suma]);
  };
  const cabecera = Buffer.alloc(13);
  cabecera.writeUInt32BE(l.ancho, 0);
  cabecera.writeUInt32BE(l.alto, 4);
  cabecera[8] = 8; // 8 bits por canal
  cabecera[9] = 6; // color con transparencia
  const ruta = join(CARPETA, nombre);
  writeFileSync(ruta, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo("IHDR", cabecera), trozo("IDAT", deflateSync(crudo)), trozo("IEND", Buffer.alloc(0))]));
  console.log("✔ " + ruta + " · " + l.ancho + "×" + l.alto);
}

const FONDO = "#E4EFEA";
const CELDA = "#F9FAF4";
/** El compañero con esa ropa: sus cuadritos y, encima, los de las prendas. */
const vestido = (e, etapa, claves, cara = "tranquilo") => [...tramosDe(caraSegunAnimo(e.formas[etapa], cara), e.colores), ...tramosFinosDelAtuendo(claves, e.formas[etapa], ajusteDe(e.clave, etapa))];

// (a) Las diez especies en sus tres etapas con un atuendo completo. Cinco especies por hoja, para que se vean grandes.
const ATUENDOS = [
  ["gorra", "lentes", "paliacate"],
  ["sombrero", "sol", "bufanda"],
  ["gorro", "antifaz", "collar"],
  ["flor", "lentes", "corbata"],
  ["mono", "sol", "paliacate"],
  ["boina", "antifaz", "bufanda"],
  ["fiesta", "lentes", "collar"],
];
function hojaDeEspecies(claves, nombre, cara) {
  const px = 4;
  const lado = 64 * px;
  const margen = 8;
  [ESPECIES.slice(0, 5), ESPECIES.slice(5)].forEach((grupo, n) => {
    const l = lienzo(grupo.length * (lado + margen) + margen, 3 * (lado + margen) + margen, FONDO);
    grupo.forEach((e, i) =>
      [0, 1, 2].forEach((etapa) => {
        const x = margen + i * (lado + margen);
        const y = margen + etapa * (lado + margen);
        caja(l, x, y, lado, lado, CELDA);
        pintar(l, vestido(e, etapa, claves, cara), x, y, px);
      }),
    );
    guardar(l, `atuendo-${nombre}-${n ? "b" : "a"}.png`);
  });
}
ATUENDOS.forEach((claves, i) => hojaDeEspecies(claves, `especies-${i + 1}-${claves[0]}`));
hojaDeEspecies(ATUENDOS[1], "dormidos", "dormido");
hojaDeEspecies([], "tristes", "triste");
hojaDeEspecies([], "cerrados", "dormido");
hojaDeEspecies([], "cansados", "cansado");

// (b) Cada prenda sola (como en el ropero) y puesta en un joven de cada especie, por turnos.
{
  const px = 4;
  const lado = 64 * px;
  const margen = 8;
  const porFila = 5;
  const filas = Math.ceil(PRENDAS.length / porFila);
  const l = lienzo(porFila * (lado + margen) + margen, filas * (lado + margen) + margen, FONDO);
  PRENDAS.forEach((p, i) => {
    const x = margen + (i % porFila) * (lado + margen);
    const y = margen + Math.floor(i / porFila) * (lado + margen);
    caja(l, x, y, lado, lado, CELDA);
    const e = ESPECIES[i % ESPECIES.length];
    pintar(l, vestido(e, 1, [p.clave]), x, y, px);
    // Arriba a la izquierda, la prenda sola al doble de tamaño de sus cuadritos en el ropero.
    pintar(l, tramosDe(p.dibujo.filas, p.dibujo.colores), x + 4, y + 4, 4);
  });
  guardar(l, "atuendo-prendas.png");
}

// (b2) El ropero: cada prenda sola, centrada en su disco, como se ve en la pantalla del compañero.
{
  const celda = 208;
  const margen = 8;
  const porFila = 7;
  const l = lienzo(porFila * (celda + margen) + margen, Math.ceil(PRENDAS.length / porFila) * (celda + margen) + margen, FONDO);
  PRENDAS.forEach((p, i) => {
    const x = margen + (i % porFila) * (celda + margen);
    const y = margen + Math.floor(i / porFila) * (celda + margen);
    caja(l, x, y, celda, celda, "#FFFFFF");
    const ancho = p.dibujo.filas[0].length;
    const alto = p.dibujo.filas.length;
    // En la app el cuadro mide 40 puntos; aquí, cuatro veces más.
    const px = Math.max(1, Math.floor(40 / Math.max(ancho, alto))) * 4;
    pintar(l, tramosDe(p.dibujo.filas, p.dibujo.colores), x + Math.floor((celda - ancho * px) / 2), y + Math.floor((celda - alto * px) / 2), px);
  });
  guardar(l, "atuendo-ropero.png");
}

// (c) El cuarto: recién empezado, a medias y lleno, con un compañero adentro.
{
  const px = 8;
  const casos = [
    { nombre: "vacio", entrada: { nivel: 1, retos: 0, dias: 1, logros: 0 }, especie: "ajolote", etapa: 0, ropa: ["gorra"] },
    { nombre: "medio", entrada: { nivel: 4, retos: 2, dias: 10, logros: 2 }, especie: "xolo", etapa: 1, ropa: ["gorro", "lentes", "bufanda"] },
    { nombre: "lleno", entrada: { nivel: 12, retos: 9, dias: 120, logros: 8 }, especie: "jaguar", etapa: 2, ropa: ["sombrero", "sol", "paliacate"] },
  ];
  for (const c of casos) {
    const l = lienzo(CUARTO.ancho * px, CUARTO.alto * px, FONDO);
    const objetos = cuartoDe(c.entrada);
    pintar(l, tramosDelCuarto(objetos), 0, 0, px);
    const e = ESPECIES.find((x) => x.clave === c.especie);
    pintar(l, vestido(e, c.etapa, c.ropa, "feliz"), CUARTO.companero.x * px, CUARTO.companero.y * px, px);
    guardar(l, `atuendo-cuarto-${c.nombre}.png`);
    console.log("   " + objetos.filter((o) => o.ganado).length + " de " + objetos.length + " cosas");
  }
}
