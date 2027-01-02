"""Hoja de prueba del huevo (64) y los premios (32) al doble de definición. Uso: python3 hoja_premios.py salida.png"""
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
sys.path.append(os.path.join(AQUI, "..", "arte32"))
from PIL import Image  # noqa: E402

import premios  # noqa: E402
from hoja import pintar  # noqa: E402


def main():
    h = premios.huevo()
    ps = premios.premios() if callable(getattr(premios, "premios", None)) else premios.PREMIOS
    e = 5
    lado = 32 * e + 10
    img = Image.new("RGB", (lado * 7, 64 * 4 + 20 + lado * 3), "#E9EFE9")
    pintar(img, h["filas"], h["colores"], 6, 6, 4)
    for n, (k, p) in enumerate(ps.items()):
        pintar(img, p["filas"], p["colores"], (n % 7) * lado + 5, 64 * 4 + 16 + (n // 7) * lado, e)
    img.save(sys.argv[1])
    print(premios.FUERA)


if __name__ == "__main__":
    main()
