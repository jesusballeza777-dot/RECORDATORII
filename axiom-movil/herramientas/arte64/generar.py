"""Escribe nucleo/criaturas.ts con los dibujos al doble de definición: compañeros de 64×64 y premios de 32×32.

Las especies y los premios son los mismos de herramientas/arte32 (mismo código, mismo diseño); aquí se vuelven a
dibujar con el lienzo fino de esta carpeta. Uso:  python3 herramientas/arte64/generar.py [--escribir] [--hoja ruta.png]
"""
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)  # el lienzo fino manda…
sys.path.append(os.path.join(AQUI, "..", "arte32"))  # …y el diseño es el de siempre

import especies  # noqa: E402
import premios  # noqa: E402
from pulir import pulir  # noqa: E402

DESTINO = os.path.join(AQUI, "..", "..", "nucleo", "criaturas.ts")
LADO = 64
LADO_DE_PREMIO = 32
OBLIGATORIAS = "KABCDEWPe"


def ts_colores(col):
    return "{ " + ", ".join(f'{k}: "{v}"' for k, v in col.items()) + " }"


def ts_filas(filas, sangria):
    return "\n".join(f'{sangria}"{f}",' for f in filas)


def validar(lista, huevo, ps):
    fallas = []
    for e in lista:
        for n, filas in enumerate(e["formas"]):
            quien = f"{e['clave']}[{n}]"
            if len(filas) != LADO or any(len(f) != LADO for f in filas):
                fallas.append(f"{quien}: no mide {LADO}×{LADO}")
            letras = set("".join(filas)) - {"."}
            faltan = letras - set(e["colores"])
            if faltan:
                fallas.append(f"{quien}: letras sin color {sorted(faltan)}")
            if "T" in letras:
                fallas.append(f"{quien}: usa la T (es la lágrima)")
            if not any(ch != "." for ch in filas[-1]):
                fallas.append(f"{quien}: no pisa el último renglón")
    if len(huevo["filas"]) != LADO:
        fallas.append("el huevo no mide 64")
    for k, p in ps.items():
        if len(p["filas"]) != LADO_DE_PREMIO or any(len(f) != LADO_DE_PREMIO for f in p["filas"]):
            fallas.append(f"premio {k}: no mide {LADO_DE_PREMIO}")
    return fallas


def escribir(lista, huevo, ps):
    extras = sorted({l for e in lista for l in e["colores"]} - set(OBLIGATORIAS))
    s = []
    s.append("// Los dibujos de Nemi: diez compañeros que crecen, el huevo y los premios.")
    s.append("// Arte original de cuadritos, al doble de definición desde la 0.16.0 (64×64 y 32×32). Datos puros.")
    s.append("// Cada letra es un cuadrito; el punto «.» es transparente.")
    s.append("//   K contorno · A cuerpo · B sombra · C parte clara · D acento · E ojo · e iris · W brillo del ojo · P chapita")
    s.append(f"//   Extras propios de cada especie: {' '.join(extras)}. La letra T no se usa: es la lágrima.")
    s.append("// Cada ojo es un bloque redondeado de «E» con su iris «e» abajo y sus brillos «W» adentro. Bajo cada ojo")
    s.append("// hay piel (A, B o C): ahí cae la lágrima. Las chapitas «P» van debajo y hacia afuera de los ojos.")
    s.append("// Este archivo lo escribe herramientas/arte64/generar.py; para cambiar un dibujo se vuelve a generar completo.")
    s.append("")
    s.append("export type Etapa = 0 | 1 | 2; // 0 cría, 1 joven, 2 grande")
    s.append("")
    s.append("export interface Dibujo {")
    s.append("  /** Letra → color #RRGGBB. El punto «.» es transparente y no va aquí. */")
    s.append("  colores: Readonly<Record<string, string>>;")
    s.append("  /** Filas de arriba a abajo; todas del mismo largo. */")
    s.append("  filas: readonly string[];")
    s.append("}")
    s.append("")
    s.append("export interface Especie {")
    s.append("  /** Minúsculas sin acentos: \"ajolote\". */")
    s.append("  clave: string;")
    s.append("  nombre: string;")
    s.append("  /** Frase corta y cálida, máximo 32 caracteres. */")
    s.append("  lema: string;")
    s.append("  colores: Readonly<Record<string, string>>;")
    s.append(f"  /** Tres formas de {LADO} filas × {LADO} columnas: cría, joven y grande. */")
    s.append("  formas: readonly [readonly string[], readonly string[], readonly string[]];")
    s.append("}")
    s.append("")
    s.append(f"export const LADO = {LADO};")
    s.append(f"export const LADO_DE_PREMIO = {LADO_DE_PREMIO};")
    s.append("")
    s.append("export const ESPECIES: readonly Especie[] = [")
    nombres = ("cría", "joven", "grande")
    for e in lista:
        s.append("  {")
        s.append(f'    clave: "{e["clave"]}",')
        s.append(f'    nombre: "{e["nombre"]}",')
        s.append(f'    lema: "{e["lema"]}",')
        s.append(f"    colores: {ts_colores(e['colores'])},")
        s.append("    formas: [")
        for n, filas in enumerate(e["formas"]):
            s.append(f"      // {nombres[n]}")
            s.append("      [")
            s.append(ts_filas(filas, "        "))
            s.append("      ],")
        s.append("    ],")
        s.append("  },")
    s.append("];")
    s.append("")
    s.append("/** Cuando todavía no se elige compañero. */")
    s.append("export const HUEVO: Dibujo = {")
    s.append(f"  colores: {ts_colores(huevo['colores'])},")
    s.append("  filas: [")
    s.append(ts_filas(huevo["filas"], "    "))
    s.append("  ],")
    s.append("};")
    s.append("")
    s.append(f"/** Premios de {LADO_DE_PREMIO} × {LADO_DE_PREMIO}, cada uno con sus colores. */")
    s.append("export const PREMIOS: Readonly<Record<string, Dibujo>> = {")
    for k, p in ps.items():
        s.append(f"  {k}: {{")
        s.append(f"    colores: {ts_colores(p['colores'])},")
        s.append("    filas: [")
        s.append(ts_filas(p["filas"], "      "))
        s.append("    ],")
        s.append("  },")
    s.append("};")
    s.append("")
    with open(DESTINO, "w", encoding="utf-8") as fh:
        fh.write("\n".join(s))


def main():
    lista = [pulir(x) for x in especies.ESPECIES]
    fallas = validar(lista, premios.HUEVO, premios.PREMIOS) + list(premios.FUERA)
    for f in fallas:
        print("  ✗", f)
    if fallas:
        sys.exit(1)
    print(f"{len(lista)} especies × 3 formas de {LADO}, el huevo y {len(premios.PREMIOS)} premios de {LADO_DE_PREMIO}: sin fallas.")
    if "--escribir" in sys.argv:
        escribir(lista, premios.HUEVO, premios.PREMIOS)
        print("Escrito:", os.path.normpath(DESTINO))


if __name__ == "__main__":
    main()
