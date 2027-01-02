"""Pinta una hoja de prueba con las especies al doble de definición. Uso: python3 hoja.py salida.png [especie,…]"""
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)  # el lienzo fino va primero…
sys.path.append(os.path.join(AQUI, "..", "arte32"))  # …y las especies son las de siempre
from PIL import Image  # noqa: E402

import especies  # noqa: E402
from pulir import pulir  # noqa: E402


def pintar(img, filas, colores, x0, y0, e):
    for j, f in enumerate(filas):
        for i, ch in enumerate(f):
            if ch != ".":
                c = colores[ch].lstrip("#")
                img.paste(tuple(int(c[k:k + 2], 16) for k in (0, 2, 4)), (x0 + i * e, y0 + j * e, x0 + (i + 1) * e, y0 + (j + 1) * e))


def main():
    salida = sys.argv[1]
    solo = sys.argv[2].split(",") if len(sys.argv) > 2 else None
    lista = [pulir(x) for x in especies.ESPECIES if not solo or x["clave"] in solo]
    e = 4
    lado = 64 * e + 12
    img = Image.new("RGB", (lado * 3 * 2, lado * len(lista)), "#E9EFE9")
    img.paste("#1F2E35", (lado * 3, 0, lado * 6, lado * len(lista)))
    for r, x in enumerate(lista):
        for c, filas in enumerate(x["formas"]):
            for lado_x in (0, lado * 3):
                pintar(img, filas, x["colores"], lado_x + c * lado + 6, r * lado + 6, e)
    img.save(salida)


if __name__ == "__main__":
    main()
