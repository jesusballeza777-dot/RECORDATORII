"""Los dibujos de los juegos del compañero (0.17.0): lo que se brinca, lo que se atrapa y los fondos que corren.
Arte original de cuadritos. Escribe nucleo/arteDeJuego.ts.

Las cosas (maceta, fruta, pájaro…) van al doble de definición que la pista: su medida en la pista es la del lienzo y
cada unidad son dos cuadritos, para que se vean tan finas como el compañero. Las franjas del fondo (lomas, cerca y
suelo) miden 160 cuadritos de ancho y se repiten sin que se note la costura.

Uso:  python3 juego.py --escribir      (escribe el archivo)
      python3 juego.py hoja.png        (una hoja para verlos)
"""
import math
import random

from lienzo import *  # noqa: F401,F403
from lienzo import _r
from escenas import _cosa, caja, camino_fino, colores_de, MOMENTOS

K = "#3F3A33"


# ------------------------------------------------------------------ lo que se brinca
def maceta(L):
    hojas = elipse(4.2, 5.2, 2.5, 2.9, lado=16) | elipse(9.8, 5.2, 2.5, 2.9, lado=16) | elipse(7, 3.9, 2.3, 3.3, lado=16)
    L.parte(hojas, "G", k="K", sombra=("H", 1, 1))
    L.pinta(elipse(6.2, 3, 1.1, 1.5, lado=16) | elipse(3.5, 4.5, 0.9, 1.2, lado=16), "I", solo="G")
    for (cx, cy) in ((4, 3.2), (10.2, 3.6)):
        L.parte(elipse(cx, cy, 1.3, 1.3, lado=16), "F", k="K")
        L.pinta({(_r(cx - 0.25), _r(cy - 0.25))}, "W")
    olla = poli([(2.6, 9.2), (11.4, 9.2), (10.2, 15.4), (3.8, 15.4)], lado=16)
    L.parte(olla, "A", k="K", sombra=("B", 1, 0))
    L.pinta(caja(4, 10, 1, 4.5), "C", solo="A")
    L.parte(caja(1.6, 7.6, 10.8, 1.8), "A", k="K")
    L.pinta(caja(1.6, 7.6, 10.8, 0.5), "C")


def cubeta(L):
    asa = tubo([(2.8, 4), (3.4, 1.6), (6, 0.9), (8.6, 1.6), (9.2, 4)], 0.45, lado=12)
    L.parte(asa, "F", k="K")
    cuerpo = poli([(1.4, 3.6), (10.6, 3.6), (9.4, 11.4), (2.6, 11.4)], lado=12)
    L.parte(cuerpo, "A", k="K", sombra=("B", 1, 0))
    L.pinta(caja(1.4, 3.6, 9.2, 1), "D")
    L.pinta(caja(3.2, 5.2, 1, 5), "C", solo="A")
    L.pinta(caja(2.2, 8, 7.6, 0.5), "B", solo="A")


def tronco(L):
    cuerpo = caja(3.5, 3, 19.5, 7) | elipse(23, 6.5, 2.2, 3.5, lado=26)
    L.parte(cuerpo, "A", k="K", sombra=("B", 0, 1))
    for x in (8, 13.5, 18.5):
        L.pinta(caja(x, 4.5, 3, 0.5), "B", solo="A")
        L.pinta(caja(x + 1.5, 7, 2.5, 0.5), "B", solo="A")
    L.pinta(caja(6, 3, 15, 0.5), "C", solo="A")
    corte = elipse(3.6, 6.5, 2.4, 3.6, lado=26)
    L.parte(corte, "D", k="K")
    L.pinta(elipse(3.6, 6.5, 1.5, 2.4, lado=26) - elipse(3.6, 6.5, 1.0, 1.8, lado=26), "C", solo="D")
    L.pinta({(3.5, 6.5)}, "B")
    rama = elipse(15.8, 1.8, 1.7, 1.1, lado=26)
    L.parte(rama, "G", k="K")
    L.pinta(caja(15.5, 2.5, 0.5, 1), "K")


def nopal(L):
    # Cada penca con su propio contorno: así se lee como nopal y no como una mancha.
    pencas = (elipse(7, 16.2, 3.9, 7, lado=24), elipse(3, 9.4, 2.4, 3.8, lado=24), elipse(11, 8, 2.5, 4.1, lado=24), elipse(6.8, 6.4, 2, 2.9, lado=24))
    rnd = random.Random(5)
    for s in pencas:
        L.parte(s, "G", k="K", sombra=("H", 1, 1))
        L.pinta({p for p in s if (p[0] - 0.5, p[1]) not in s or (p[0], p[1] - 0.5) not in s}, "I", solo="G")
        xs, ys = [p[0] for p in s], [p[1] for p in s]
        for _ in range(7):
            q = (_r(rnd.uniform(min(xs) + 1, max(xs) - 1)), _r(rnd.uniform(min(ys) + 1, max(ys) - 1)))
            if q in s:
                L.pinta({q}, "W", solo="G")
    for (cx, cy) in ((3, 5), (11.2, 3.2), (6.6, 3)):
        L.parte(elipse(cx, cy, 1.1, 1.2, lado=24), "F", k="K")
        L.pinta({(_r(cx - 0.25), _r(cy - 0.5))}, "J")


def pajaro(alas_arriba):
    def fn(L):
        cola = poli([(13, 6), (17.4, 4.2), (17.4, 8.2)], lado=18)
        L.parte(cola, "B", k="K")
        cuerpo = elipse(9.5, 6.8, 4.8, 3.3, lado=18)
        L.parte(cuerpo, "A", k="K", sombra=("B", 0, 1))
        L.pinta(elipse(8.5, 8.2, 3.2, 1.5, lado=18), "C", solo="AB")
        cabeza = elipse(5, 5.4, 2.7, 2.6, lado=18)
        L.parte(cabeza, "A", k="K")
        L.parte(poli([(0.6, 6), (2.8, 5), (2.8, 7)], lado=18), "D", k="K")
        L.pinta({(4, 4.5), (4.5, 4.5), (4, 5), (4.5, 5)}, "K")
        L.pinta({(4, 4.5)}, "W")
        if alas_arriba:
            ala = poli([(8, 5.5), (12.5, 5.5), (11.5, 0.8), (9, 1.6)], lado=18)
        else:
            ala = poli([(8, 6.5), (12.5, 6.5), (11.8, 10.8), (9.2, 10)], lado=18)
        L.parte(ala, "B", k="K")
        L.pinta({p for p in ala if (p[0] - 0.5, p[1]) not in ala}, "E")
    return fn


# ------------------------------------------------------------------ lo que se junta
def estrella(r_ext, r_int, lado, letra="A"):
    def fn(L):
        c = lado / 2
        pts = []
        for i in range(10):
            a = -math.pi / 2 + i * math.pi / 5
            r = r_ext if i % 2 == 0 else r_int
            pts.append((c + r * math.cos(a), c + 0.2 + r * math.sin(a)))
        s = poli(pts, lado=lado)
        L.parte(s, letra, k="K", sombra=("B", 1, 1))
        L.pinta({(_r(c - r_int * 0.6), _r(c - r_int * 0.5))}, "W")
        L.pinta({(_r(c - r_int * 0.6) + 0.5, _r(c - r_int * 0.5))}, "W", solo=letra)
    return fn


def corazon(L):
    s = elipse(3.9, 4.4, 2.7, 2.7, lado=12) | elipse(8.1, 4.4, 2.7, 2.7, lado=12) | poli([(1.4, 5.4), (10.6, 5.4), (6, 10.9)], lado=12)
    L.parte(s, "A", k="K", sombra=("B", 1, 1))
    L.pinta(elipse(3.4, 3.6, 1.1, 0.9, lado=12), "W", solo="A")


def iman(L):
    u = tubo([(3, 2.6), (3, 6.6), (6, 9.2), (9, 6.6), (9, 2.6)], 1.55, lado=12)
    L.parte(u, "A", k="K", sombra=("B", 1, 1))
    for x in (1.5, 7.5):
        punta = caja(x, 1, 3, 2.5)
        L.pinta(punta, "F", solo="AB")
        L.pinta(caja(x, 1, 3, 0.5), "W", solo="F")
    L.pinta(caja(2.2, 4, 0.5, 2.5), "W", solo="A")


def burbuja(L):
    s = elipse(6, 6, 5, 5, lado=12)
    L.parte(s, "A", k="B")
    L.pinta(s - elipse(6, 6, 4.2, 4.2, lado=12), "C")
    L.pinta(elipse(4.2, 4, 1.4, 1, lado=12), "W", solo="A")
    L.pinta({(8, 8), (8.5, 7.5)}, "W", solo="A")


def escudo(L):
    """La burbuja grande que lo rodea mientras lo protege."""
    aro = elipse(21, 21, 20.5, 20.5, lado=42) - elipse(21, 21, 19.4, 19.4, lado=42)
    L.pinta(aro, "C")
    L.pinta(elipse(21, 21, 19.4, 19.4, lado=42) - elipse(21, 21, 18.6, 18.6, lado=42), "A")
    brillo = (elipse(21, 21, 17.6, 17.6, lado=42) - elipse(21, 21, 16.4, 16.4, lado=42)) & caja(4, 4, 12, 12)
    L.pinta(brillo, "W")
    L.pinta(elipse(31, 32, 1.4, 1, lado=42), "W")


# ------------------------------------------------------------------ lo que cae
def manzana(L):
    s = elipse(4.3, 7, 3.3, 3.8, lado=12) | elipse(7.7, 7, 3.3, 3.8, lado=12)
    L.parte(s, "A", k="K", sombra=("B", 1, 1))
    L.pinta(elipse(3.8, 5.8, 1.1, 1.5, lado=12), "W", solo="A")
    L.pinta(caja(5.75, 1.6, 0.5, 2), "K")
    L.parte(elipse(8, 2.2, 1.6, 0.9, lado=12), "G", k="K")


def naranja(L):
    s = elipse(6, 6.8, 4.5, 4.4, lado=12)
    L.parte(s, "A", k="K", sombra=("B", 1, 1))
    L.pinta(elipse(4.2, 5.2, 1.3, 1.1, lado=12), "W", solo="A")
    for (x, y) in ((6.5, 8.5), (8, 6), (5, 9), (7.5, 4.5)):
        L.pinta({(x, y)}, "B", solo="A")
    L.parte(elipse(6.8, 2, 1.7, 0.9, lado=12), "G", k="K")
    L.pinta({(5.5, 2.5)}, "K")


def pera(L):
    s = elipse(6, 8, 3.9, 3.5, lado=12) | elipse(6, 4.8, 2.4, 2.8, lado=12)
    L.parte(s, "A", k="K", sombra=("B", 1, 1))
    L.pinta(elipse(4.8, 6.6, 1, 1.6, lado=12), "W", solo="A")
    L.pinta(caja(5.75, 0.6, 0.5, 1.6), "K")
    L.parte(elipse(7.8, 1.5, 1.4, 0.8, lado=12), "G", k="K")


def abejorro(alas_arriba):
    def fn(L):
        for cx in (4.6, 7.8):
            ala = elipse(cx, 3.4 if alas_arriba else 4.6, 1.9, 2.4 if alas_arriba else 1.4, lado=12)
            L.parte(ala, "E", k="B")
        cuerpo = elipse(6, 7.6, 4.4, 3.2, lado=12)
        L.parte(cuerpo, "A", k="K", sombra=("D", 0, 1))
        for x in (5, 7.5):
            L.pinta(caja(x, 4, 1.2, 7), "K", solo="AD")
        L.pinta(caja(9.5, 5.5, 1.5, 4.5), "K", solo="AD")
        L.pinta({(2.5, 6.5), (3, 6.5), (2.5, 7), (3, 7)}, "K")
        L.pinta({(2.5, 6.5)}, "W")
        L.pinta({(11, 7.5), (11.5, 7.5)}, "K")
    return fn


def canasta(L):
    cuerpo = poli([(1.2, 2.6), (22.8, 2.6), (20.4, 9.6), (3.6, 9.6)], lado=24)
    L.parte(cuerpo, "A", k="K", sombra=("B", 0, 1))
    for y in (4.5, 6.5, 8.5):
        for x in range(2, 23, 2):
            L.pinta(caja(x + (0.0 if int(y) % 4 == 0 else 1.0), y, 1, 0.5), "B", solo="A")
    for x in range(3, 22, 3):
        L.pinta(caja(x, 3.5, 0.5, 6), "C", solo="A")
    L.parte(caja(0.6, 1, 22.8, 1.8), "C", k="K")
    L.pinta(caja(0.6, 1, 22.8, 0.5), "W")


def cosas():
    tierra = {"A": "#C8693E", "B": "#9E4A2A", "C": "#E38F62", "K": K}
    verde = {"G": "#5FA956", "H": "#3F7E3F", "I": "#8CCB73"}
    return {
        "maceta": _cosa(14, {**tierra, **verde, "F": "#F7C948", "W": "#FFF6DC"}, maceta, alto=16),
        "cubeta": _cosa(12, {"A": "#D9483F", "B": "#A9302E", "C": "#F08377", "D": "#F2C24F", "F": "#8A9399", "K": K}, cubeta),
        "tronco": _cosa(26, {"A": "#8B5E3C", "B": "#6B4529", "C": "#A9784C", "D": "#E3BE8C", "G": "#7CC36B", "K": K}, tronco, alto=11),
        "nopal": _cosa(14, {**verde, "F": "#E8486A", "J": "#FFC2CF", "W": "#F4F8D8", "K": "#2F4F33"}, nopal, alto=24),
        "pajaro": _cosa(18, {"A": "#3E8E8A", "B": "#2C6B68", "C": "#F4E3B8", "D": "#F59A2E", "E": "#7FC9C2", "W": "#FFFFFF", "K": K}, pajaro(True), alto=12),
        "pajaro2": _cosa(18, {"A": "#3E8E8A", "B": "#2C6B68", "C": "#F4E3B8", "D": "#F59A2E", "E": "#7FC9C2", "W": "#FFFFFF", "K": K}, pajaro(False), alto=12),
        "estrella": _cosa(8, {"A": "#FFD34F", "B": "#F59A2E", "W": "#FFFBEA", "K": "#8A5A12"}, estrella(3.5, 1.55, 8)),
        "corazon": _cosa(12, {"A": "#E8486A", "B": "#C22F55", "W": "#FFC2CF", "K": "#7A1F38"}, corazon),
        "iman": _cosa(12, {"A": "#D9483F", "B": "#A9302E", "F": "#C8D0D4", "W": "#FFFFFF", "K": K}, iman),
        "burbuja": _cosa(12, {"A": "#D9F1FA", "B": "#5BA8C9", "C": "#A9DAF0", "W": "#FFFFFF"}, burbuja),
        "escudo": _cosa(42, {"A": "#D9F1FA", "C": "#7CC3E0", "W": "#FFFFFF"}, escudo),
        "manzana": _cosa(12, {"A": "#E5484D", "B": "#B5303A", "G": "#5FA956", "W": "#FFC2C2", "K": "#6B1F26"}, manzana),
        "naranja": _cosa(12, {"A": "#F59A2E", "B": "#D9741A", "G": "#5FA956", "W": "#FFE1A8", "K": "#7A4310"}, naranja),
        "pera": _cosa(12, {"A": "#B9D65C", "B": "#8FB03E", "G": "#5FA956", "W": "#EEF7C2", "K": "#4F6420"}, pera),
        "dorada": _cosa(12, {"A": "#FFD34F", "B": "#F59A2E", "W": "#FFFBEA", "K": "#8A5A12"}, estrella(5.4, 2.4, 12)),
        "abejorro": _cosa(12, {"A": "#F7C948", "D": "#D9A21F", "E": "#E6F4FA", "B": "#9CC4D6", "W": "#FFFFFF", "K": K}, abejorro(True)),
        "abejorro2": _cosa(12, {"A": "#F7C948", "D": "#D9A21F", "E": "#E6F4FA", "B": "#9CC4D6", "W": "#FFFFFF", "K": K}, abejorro(False)),
        "canasta": _cosa(24, {"A": "#C99B68", "B": "#9C7148", "C": "#E3BE8C", "W": "#F4DDB5", "K": "#5C3D20"}, canasta, alto=10),
    }


# ------------------------------------------------------------------ los fondos que corren (se repiten cada 160)
ANCHO = 80


def _franja(alto, fn):
    """Una franja de 160 cuadritos de ancho (80 unidades) y `alto` unidades. Lo que se sale por un lado entra por el otro."""
    L = Lienzo(ANCHO)
    fn(L)
    n = ANCHO * S
    m = {}
    for (x, y), v in L.m.items():
        i, j = int(round(x * S)) % n, int(round(y * S))
        if 0 <= j < alto * S:
            m[(i, j)] = v
    return ["".join(m.get((i, j), ".") for i in range(n)) for j in range(alto * S)]


def lomas(L):
    # Tres lomas lejanas que se repiten; abajo queda relleno, para que entre las tablas de la cerca no se vea el cielo.
    L.pinta(elipse(18, 17, 26, 12, lado=ANCHO) | elipse(98, 17, 26, 12, lado=ANCHO), "d")
    L.pinta(elipse(58, 19, 30, 15, lado=ANCHO) | elipse(-22, 19, 30, 15, lado=ANCHO), "f")
    L.pinta(elipse(40, 19, 14, 6, lado=ANCHO), "d")
    L.pinta(caja(0, 17, ANCHO, 9), "f")
    # Arbolitos lejanos: apenas una silueta redonda sobre la loma.
    for cx, cy, r in ((9, 6.4, 2.6), (14, 6.8, 2), (52, 5.2, 2.8), (66, 6.2, 2.2), (71, 7.4, 1.8)):
        L.pinta(elipse(cx, cy, r, r * 1.1, lado=ANCHO) | caja(cx - 0.25, cy + r, 0.5, 2), "h")


def cerca(L):
    rnd = random.Random(23)
    for x in range(0, ANCHO, 4):
        tabla = caja(x + 0.5, 2.5, 3, 10) | poli([(x + 0.5, 2.5), (x + 2, 0.8), (x + 3.5, 2.5)], lado=ANCHO)
        L.parte(tabla, "n", k="o")
        L.pinta(caja(x + 2.5, 2.5, 1, 10), "m", solo="n")
    L.pinta(caja(0, 5, ANCHO, 1), "m")
    L.pinta(caja(0, 5, ANCHO, 0.5), "o")
    for (cx, rx) in ((14, 6), (47, 5), (66, 7)):
        b = elipse(cx, 11, rx, 3.6, lado=ANCHO) | elipse(cx - rx * 0.5, 11.6, rx * 0.6, 2.8, lado=ANCHO) | elipse(cx + rx * 0.55, 11.5, rx * 0.6, 2.8, lado=ANCHO)
        L.parte(b, "p", k="r", sombra=("r", 0, 1))
        L.pinta(elipse(cx - 1.5, 9.6, rx * 0.45, 1.2, lado=ANCHO), "q", solo="p")
        for _ in range(3):
            fx, fy = cx + rnd.uniform(-rx * 0.6, rx * 0.6), 10.5 + rnd.uniform(-1, 0.8)
            L.pinta({(_r(fx), _r(fy)), (_r(fx) + H, _r(fy)), (_r(fx), _r(fy) + H), (_r(fx) + H, _r(fy) + H)}, rnd.choice("vwy"), solo="pq")


def suelo(L):
    rnd = random.Random(31)
    L.pinta(caja(0, 0, ANCHO, 9), "g")
    L.pinta(caja(0, 0, ANCHO, 0.5), "i")
    # El caminito de tierra por donde corre.
    L.pinta(caja(0, 0.5, ANCHO, 2), "z")
    L.pinta(caja(0, 2.5, ANCHO, 0.5), "B")
    for _ in range(40):
        x = rnd.randrange(0, ANCHO * S) / S
        L.pinta({(x, rnd.choice((1, 1.5, 2)))}, "B", solo="z")
    for _ in range(10):
        x = rnd.randrange(0, ANCHO * S) / S
        L.pinta({(x, 0.5), (x + 0.5, 0.5), (x + 1, 0.5)}, "A", solo="z")
    for _ in range(7):
        L.pinta(elipse(rnd.uniform(4, ANCHO - 4), rnd.uniform(5, 8), rnd.uniform(3, 6), rnd.uniform(0.7, 1.3), lado=ANCHO), "h", solo="g")
    for _ in range(34):
        x, y = rnd.randrange(2, (ANCHO - 3) * S) / S, rnd.randrange(4 * S, 8 * S) / S
        L.pinta({(x, y), (x + H, y - H), (x + 1, y), (x + H, y)}, "i", solo="gh")
    for _ in range(12):
        x, y = rnd.randrange(2, (ANCHO - 3) * S) / S, rnd.randrange(4 * S, 8 * S) / S
        letra = rnd.choice("vwxy")
        L.pinta({(x + H, y), (x, y + H), (x + 1, y + H), (x + H, y + 1)}, letra, solo="ghi")
        L.pinta({(x + H, y + H)}, "w" if letra != "w" else "x", solo="ghivwxy")


def franjas():
    pasto = {"g": "#7CC36B", "h": "#92D27F", "i": "#5FA956", "v": "#E8486A", "w": "#F7C948", "x": "#FFFFFF", "y": "#B274CE", "z": "#D9C9A3", "A": "#EADDBB", "B": "#C2B088"}
    return {
        "lomas": {"colores": {"d": "#9CCFA9", "f": "#7FBF95", "h": "#6DAE86"}, "filas": _franja(26, lomas)},
        "cerca": {"colores": {"m": "#B98B5A", "n": "#D8AE7B", "o": "#8F683F", "p": "#5C9F52", "q": "#7DBB64", "r": "#3F7E3F", "v": "#E8486A", "w": "#F7C948", "y": "#B274CE"}, "filas": _franja(13, cerca)},
        "suelo": {"colores": pasto, "filas": _franja(9, suelo)},
    }


def escribir(ruta):
    def cols(c):
        return "{ " + ", ".join(f'{k}: "{v}"' for k, v in c.items()) + " }"

    s = ["// Los dibujos de los juegos del compañero (0.17.0): lo que se brinca, lo que se atrapa y los fondos que corren.",
         "// Arte original de cuadritos. Datos puros: los escribe herramientas/arte64/juego.py; para cambiar un dibujo se",
         "// vuelve a generar completo. Cada letra es un cuadrito; el punto «.» es transparente.",
         'import type { Dibujo } from "./criaturas.ts";',
         "",
         "/** Cada cosa mide en la pista la mitad de sus cuadritos: van al doble de definición, como el compañero. */",
         "export const COSAS_DE_JUEGO: Readonly<Record<string, Dibujo>> = {"]
    for k, d in cosas().items():
        s.append(f"  {k}: {{")
        s.append(f"    colores: {cols(d['colores'])},")
        s.append("    filas: [")
        s += [f'      "{f}",' for f in d["filas"]]
        s.append("    ],")
        s.append("  },")
    s.append("};")
    s.append("")
    s.append("/** Los fondos que corren: 160 cuadritos de ancho, y se repiten sin costura. */")
    s.append("export const FRANJAS: Readonly<Record<\"lomas\" | \"cerca\" | \"suelo\", Dibujo>> = {")
    for k, d in franjas().items():
        s.append(f"  {k}: {{")
        s.append(f"    colores: {cols(d['colores'])},")
        s.append("    filas: [")
        s += [f'      "{f}",' for f in d["filas"]]
        s.append("    ],")
        s.append("  },")
    s.append("};")
    s.append("")
    with open(ruta, "w", encoding="utf-8") as fh:
        fh.write("\n".join(s))


if __name__ == "__main__":
    import os
    import sys

    if "--escribir" in sys.argv:
        destino = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "nucleo", "arteDeJuego.ts")
        escribir(destino)
        print("Escrito:", os.path.normpath(destino))
        sys.exit(0)
    from PIL import Image

    def pintar(img, d, x0, y0, e, momento="tarde"):
        col = colores_de(d, momento)
        for j, f in enumerate(d["filas"]):
            for i, ch in enumerate(f):
                if ch != ".":
                    c = col[ch].lstrip("#")
                    img.paste(tuple(int(c[k:k + 2], 16) for k in (0, 2, 4)), (x0 + i * e, y0 + j * e, x0 + (i + 1) * e, y0 + (j + 1) * e))

    e = 3
    img = Image.new("RGB", (1000, 560), "#A9DAF0")
    x, y, fila = 8, 8, 0
    for k, d in cosas().items():
        w, h = len(d["filas"][0]) * e, len(d["filas"]) * e
        if x + w > 990:
            x, y, fila = 8, y + fila + 12, 0
        pintar(img, d, x, y, e)
        x += w + 12
        fila = max(fila, h)
    y += fila + 16
    for k, d in franjas().items():
        for rep in range(2):
            pintar(img, d, 8 + rep * 160 * 3, y, 3)
        y += len(d["filas"]) * 3 + 8
    img.save(sys.argv[1])
