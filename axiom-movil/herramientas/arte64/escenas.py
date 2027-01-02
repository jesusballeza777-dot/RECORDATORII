"""Los lugares del compañero, al doble de definición: su cuarto y el patio de juego (160 × 104 cuadritos finos), y
las cosas que se mueven en ellos (nube, sol, luna, mariposa, balón, columpio, zeta). Arte original.

Las medidas van en las unidades del cuarto de siempre (80 × 52; el piso empieza en el renglón 37). Cada letra tiene
un color de día; los que cambian con la hora (el cielo, las estrellas, la luz de la ventana) llevan además el suyo
de mañana, atardecer y noche. Lo demás se tiñe en la app (nucleo/escena.ts).
"""
import math
import random

from lienzo import *  # noqa: F401,F403
from lienzo import _r

ANCHO, ALTO, PISO = 80, 52, 37


def caja(x, y, w, h):
    """Un rectángulo en unidades (con medios)."""
    return {(i / S, j / S) for i in range(int(round(x * S)), int(round((x + w) * S))) for j in range(int(round(y * S)), int(round((y + h) * S)))}


def _filas(L):
    n = ANCHO * S
    return ["".join(L.m.get((i / S, j / S), ".") for i in range(n)) for j in range(ALTO * S)]


def _limpio(L):
    """Fuera lo que se salió del marco: el lienzo es cuadrado y el lugar no."""
    for p in [p for p in L.m if not (0 <= p[0] < ANCHO and 0 <= p[1] < ALTO)]:
        dict.pop(L.m, p, None)


# ------------------------------------------------------------------ el cuarto
def cuarto():
    col = {
        "a": "#F3E6CF", "b": "#ECDCC0", "c": "#E2CDAA",  # pared: fondo, franja y rombitos
        "d": "#C99B68", "f": "#E3BE8C", "g": "#9C7148",  # cornisa y zoclo: madera, su luz y su sombra
        "h": "#DDB383", "i": "#C99C69", "j": "#E9C79B", "k": "#B98B5A",  # duela: tabla, junta, veta clara y sombra
        "l": "#F1D9AE", "m": "#F7E6C4",  # el rayo de luz en el piso
        "n": "#6B4A2B", "o": "#FBF6EA", "p": "#D9483F", "q": "#3E5B66", "r": "#E9DFCB",  # el reloj
        "s": "#E8D6B6",  # sombra suave en las esquinas de la pared
    }
    propios = {  # lo que cambia con la hora: mañana, tarde, atardecer, noche
        "l": ("#F4E1BD", "#F1D9AE", "#F2C691", "#5B6E93"),
        "m": ("#FBEFD4", "#F7E6C4", "#F7D3A0", "#6C81A8"),
    }
    L = Lienzo(ANCHO)
    rnd = random.Random(7)
    # La pared, con franjas anchas y un rombito cada tanto.
    L.pinta(caja(0, 0, ANCHO, PISO), "a")
    for x in range(0, ANCHO, 8):
        L.pinta(caja(x + 4, 0, 4, PISO), "b")
    for fila, y in enumerate(range(4, PISO - 3, 6)):
        for x in range(2 if fila % 2 else 6, ANCHO, 8):
            L.pinta({(x, y + 0.5), (x + 0.5, y), (x + 0.5, y + 1), (x + 1, y + 0.5), (x + 0.5, y + 0.5)}, "c")
    # Las esquinas se oscurecen un poco: el cuarto tiene fondo.
    for x, w in ((0, 1.5), (ANCHO - 1.5, 1.5)):
        L.pinta(caja(x, 0, w, PISO), "s")
    # La cornisa arriba y el zoclo abajo.
    L.pinta(caja(0, 0, ANCHO, 1.5), "d")
    L.pinta(caja(0, 1.5, ANCHO, 0.5), "g")
    L.pinta(caja(0, 0, ANCHO, 0.5), "f")
    L.pinta(caja(0, PISO - 2.5, ANCHO, 2.5), "d")
    L.pinta(caja(0, PISO - 2.5, ANCHO, 0.5), "f")
    L.pinta(caja(0, PISO - 0.5, ANCHO, 0.5), "g")
    # El piso de duela: tablas de tres, con las juntas cuatrapeadas y unas vetas.
    L.pinta(caja(0, PISO, ANCHO, ALTO - PISO), "h")
    L.pinta(caja(0, PISO, ANCHO, 0.5), "k")
    for n, y in enumerate([PISO + 3, PISO + 6, PISO + 9, PISO + 12]):
        L.pinta(caja(0, y, ANCHO, 0.5), "i")
    for n in range(5):
        y0 = PISO + 3 * n
        for x in range((5 if n % 2 else 13), ANCHO, 18):
            L.pinta(caja(x, y0 + 0.5, 0.5, 2.5), "i")
        for _ in range(7):
            x = rnd.randrange(1, ANCHO - 6)
            L.pinta(caja(x, y0 + 1 + rnd.choice((0, 0.5, 1)), rnd.choice((2, 3, 4)), 0.5), "j", solo="h")
    # El rayo de luz que entra por la ventana y cae en el piso.
    rayo = poli([(9, PISO + 0.5), (25, PISO + 0.5), (41, ALTO), (19, ALTO)], lado=ANCHO)
    L.pinta({p for p in rayo if L.m.get(p) == "h"}, "l")
    L.pinta({p for p in rayo if L.m.get(p) == "j"}, "m")
    # El reloj de pared: redondo, con sus manecillas en las diez y diez.
    cx, cy = 40, 10.5
    L.parte(elipse(cx, cy, 3.6, 3.6, lado=ANCHO), "o", k="n")
    L.pinta(elipse(cx, cy, 3.6, 3.6, lado=ANCHO) - elipse(cx, cy, 3.0, 3.0, lado=ANCHO), "d")
    L.pinta(elipse(cx + 0.6, cy + 0.8, 2.9, 2.9, lado=ANCHO) - elipse(cx, cy, 2.6, 2.6, lado=ANCHO), "r", solo="o")
    for ang in range(0, 360, 90):
        px, py = cx + 2.3 * math.sin(math.radians(ang)), cy - 2.3 * math.cos(math.radians(ang))
        L.pinta({(_r(px - 0.25), _r(py - 0.25))}, "q")
    L.pinta(camino_fino((cx, cy), (cx - 1.5, cy - 1.0)), "q")
    L.pinta(camino_fino((cx, cy), (cx + 1.8, cy - 1.2)), "q")
    L.pinta({(_r(cx - 0.25), _r(cy - 0.25))}, "p")
    _limpio(L)
    return {"colores": col, "propios": propios, "filas": _filas(L)}


def camino_fino(a, b):
    """Una línea de un cuadrito fino entre dos puntos en unidades."""
    s = set()
    pasos = int(max(abs(b[0] - a[0]), abs(b[1] - a[1])) * S * 2) + 1
    for i in range(pasos + 1):
        t = i / pasos
        s.add((_r(a[0] + (b[0] - a[0]) * t - H / 2), _r(a[1] + (b[1] - a[1]) * t - H / 2)))
    return s


# ------------------------------------------------------------------ el patio
def patio():
    col = {
        "a": "#8FCBE8", "b": "#A9DAF0", "c": "#CDEBF5",  # cielo: arriba, medio y horizonte
        "e": "#FFFFFF",  # estrellas (de día son del color del cielo)
        "d": "#9CCFA9", "f": "#7FBF95",  # lomas lejanas
        "g": "#7CC36B", "h": "#92D27F", "i": "#5FA956", "j": "#4F9349",  # pasto: fondo, claro, mata y sombra
        "K": "#3F3A33",
        "m": "#B98B5A", "n": "#D8AE7B", "o": "#8F683F",  # madera de la cerca
        "p": "#5C9F52", "q": "#7DBB64", "r": "#3F7E3F",  # arbustos y copa del árbol
        "s": "#8B5E3C", "t": "#A9784C", "u": "#6B4529",  # tronco
        "v": "#E8486A", "w": "#F7C948", "x": "#FFFFFF", "y": "#B274CE",  # flores y manzanas
        "z": "#D9C9A3", "A": "#EADDBB", "B": "#C2B088",  # arenero
        "C": "#D9483F", "D": "#F2C24F", "E": "#3E8E8A", "F": "#9AA3A8", "G": "#C8D0D4",  # juegos: rojo, amarillo, verde agua y metal
        "H": "#C9B79A", "I": "#DDCFB5",  # piedras del camino
    }
    propios = {
        "a": ("#A7D3EA", "#8FCBE8", "#F39B7B", "#172441"),
        "b": ("#C4E2EF", "#A9DAF0", "#F8B98A", "#1F2F52"),
        "c": ("#F7E3C8", "#CDEBF5", "#FCD9A0", "#2B3D63"),
        "e": ("#A7D3EA", "#8FCBE8", "#F39B7B", "#FFF6C9"),
    }
    L = Lienzo(ANCHO)
    rnd = random.Random(11)
    # El cielo en tres franjas, con el borde entre ellas punteado.
    L.pinta(caja(0, 0, ANCHO, PISO), "a")
    L.pinta(caja(0, 12, ANCHO, PISO - 12), "b")
    L.pinta(caja(0, 22, ANCHO, PISO - 22), "c")
    for y, letra in ((11.5, "b"), (21.5, "c")):
        for i in range(0, ANCHO * S, 2):
            L.pinta({(i / S, y)}, letra)
    # Estrellas: solo se ven de noche.
    for _ in range(34):
        x, y = rnd.randrange(0, ANCHO * S) / S, rnd.randrange(1, 10 * S) / S
        L.pinta({(x, y)}, "e")
        if rnd.random() < 0.3:
            L.pinta({(x + H, y), (x - H, y), (x, y + H), (x, y - H)}, "e")
    # Dos lomas al fondo.
    L.pinta(elipse(22, 33, 30, 9.5, lado=ANCHO), "d")
    L.pinta(elipse(66, 35, 26, 13, lado=ANCHO), "f")
    L.pinta(elipse(44, 37, 22, 9, lado=ANCHO), "d")
    # La cerca de tablitas, con su travesaño.
    for x in range(0, ANCHO, 4):
        tabla = caja(x + 0.5, 28.5, 3, PISO - 28.5) | poli([(x + 0.5, 28.5), (x + 2, 26.8), (x + 3.5, 28.5)], lado=ANCHO)
        L.parte(tabla, "n", k="o")
        L.pinta(caja(x + 2.5, 28.5, 1, PISO - 28.5), "m", solo="n")
    L.pinta(caja(0, 31, ANCHO, 1), "m")
    L.pinta(caja(0, 31, ANCHO, 0.5), "o")
    # Arbustos detrás de la cerca no: delante, a los lados.
    for (cx, cy, rx, ry) in ((30, 36.5, 6, 3.6), (50.5, 36.8, 5, 3.2)):
        b = elipse(cx, cy, rx, ry, lado=ANCHO) | elipse(cx - rx * 0.5, cy + 0.6, rx * 0.6, ry * 0.8, lado=ANCHO) | elipse(cx + rx * 0.55, cy + 0.5, rx * 0.6, ry * 0.8, lado=ANCHO)
        L.parte(b, "p", k="r", sombra=("r", 0, 1))
        L.pinta(elipse(cx - 1.5, cy - 1.4, rx * 0.45, ry * 0.35, lado=ANCHO), "q", solo="p")
        for _ in range(3):
            fx, fy = cx + rnd.uniform(-rx * 0.6, rx * 0.6), cy + rnd.uniform(-ry * 0.4, ry * 0.3)
            L.pinta({(_r(fx), _r(fy)), (_r(fx) + H, _r(fy)), (_r(fx), _r(fy) + H), (_r(fx) + H, _r(fy) + H)}, rnd.choice("vwy"), solo="pq")
    # El pasto, con manchas claras, matas y florecitas.
    L.pinta(caja(0, PISO, ANCHO, ALTO - PISO), "g")
    L.pinta(caja(0, PISO, ANCHO, 0.5), "i")
    for _ in range(9):
        L.pinta(elipse(rnd.uniform(2, ANCHO - 2), rnd.uniform(PISO + 2, ALTO - 1), rnd.uniform(3, 7), rnd.uniform(0.8, 1.6), lado=ANCHO), "h", solo="g")
    for _ in range(46):
        x, y = rnd.randrange(1, (ANCHO - 2) * S) / S, rnd.randrange((PISO + 1) * S, (ALTO - 1) * S) / S
        L.pinta({(x, y), (x + H, y - H), (x + 1, y), (x + H, y)}, "i", solo="gh")
    for _ in range(16):
        x, y = rnd.randrange(1, (ANCHO - 2) * S) / S, rnd.randrange((PISO + 1) * S, (ALTO - 1) * S) / S
        letra = rnd.choice("vwxy")
        L.pinta({(x + H, y), (x, y + H), (x + 1, y + H), (x + H, y + 1)}, letra, solo="ghi")
        L.pinta({(x + H, y + H)}, "w" if letra != "w" else "x", solo="ghivwxy")
        L.pinta({(x + H, y + 1.5)}, "j", solo="ghi")
    # Un caminito de piedras hacia el frente.
    for (cx, cy, rx) in ((36, 39.5, 2.2), (42.5, 42.5, 2.8), (37, 46, 3.2), (44, 49.6, 3.6)):
        L.parte(elipse(cx, cy, rx, rx * 0.42, lado=ANCHO), "I", k="H")
        L.pinta(elipse(cx + 0.4, cy + 0.3, rx * 0.8, rx * 0.25, lado=ANCHO) - elipse(cx, cy - 0.2, rx * 0.9, rx * 0.3, lado=ANCHO), "H", solo="I")
    # El árbol, a la izquierda: tronco con su rama y una copa de tres bolas, con manzanas.
    tronco = poli([(7.5, PISO + 1.5), (8.6, 24), (8, 14), (12.5, 14), (12, 24), (13.5, PISO + 1.5)], lado=ANCHO) | tubo([(11, 22), (17, 18.5), (21, 18.8)], 0.9, lado=ANCHO)
    L.parte(tronco, "s", k="u", sombra=("u", 1, 0))
    L.pinta(caja(9, 16, 0.5, 18), "t", solo="s")
    L.pinta(caja(10, 22, 0.5, 9), "t", solo="s")
    copa = elipse(10, 9.5, 10.5, 7.5, lado=ANCHO) | elipse(3.5, 13, 6, 5, lado=ANCHO) | elipse(17.5, 12.5, 6.5, 5.2, lado=ANCHO) | elipse(10.5, 4.5, 7, 4.5, lado=ANCHO)
    L.parte(copa, "p", k="r", sombra=("r", 1, 2))
    for (cx, cy, rx, ry) in ((7, 5.5, 4.5, 2.2), (2.5, 11, 2.6, 1.6), (16.5, 9.8, 3.4, 1.7), (11, 10.5, 3, 1.4)):
        L.pinta(elipse(cx, cy, rx, ry, lado=ANCHO), "q", solo="p")
    for (cx, cy) in ((5, 14.5), (13.5, 7), (19, 14), (9.5, 14.8)):
        L.parte(elipse(cx, cy, 1.1, 1.1, lado=ANCHO), "v", k="r")
        L.pinta({(_r(cx - 0.5), _r(cy - 0.5))}, "x")
    # El arenero, al frente a la izquierda, con su cubeta.
    arena = elipse(11.5, 46.5, 9.5, 3.6, lado=ANCHO)
    L.parte(arena, "A", k="o")
    L.pinta(arena - elipse(11.5, 46.1, 8.4, 2.8, lado=ANCHO), "n")
    L.pinta(elipse(13, 47.2, 5, 1.2, lado=ANCHO), "z", solo="A")
    for _ in range(14):
        x, y = rnd.uniform(5, 18), rnd.uniform(45, 48)
        L.pinta({(_r(x), _r(y))}, "B", solo="Az")
    cubeta = poli([(5.5, 43), (9.5, 43), (9, 46.5), (6, 46.5)], lado=ANCHO)
    L.parte(cubeta, "C", k="K")
    L.pinta(caja(5.5, 43, 4, 0.5), "D")
    L.pinta(caja(8.5, 43.5, 0.5, 3), "v", solo="C")
    # La resbaladilla y el marco del columpio, al fondo a la derecha (el asiento se mueve aparte).
    for x, inclina in ((57.5, -1.6), (75.5, 1.6)):
        poste = tubo([(x, 13), (x + inclina, PISO + 2.2)], 0.75, lado=ANCHO)
        L.parte(poste, "F", k="K")
        L.pinta({p for p in poste if (p[0] - 0.5, p[1]) not in poste}, "G")
        L.parte(elipse(x + inclina, PISO + 2.6, 1.6, 0.7, lado=ANCHO), "F", k="K")
    L.parte(caja(55.5, 12, 22, 1.5), "C", k="K")
    L.pinta(caja(55.5, 12, 22, 0.5), "v")
    for x in (61, 66.5, 72):
        L.parte(caja(x - 0.5, 13.5, 1, 1), "D", k="K")
    _limpio(L)
    return {"colores": col, "propios": propios, "cielo": "abce", "filas": _filas(L)}


# ------------------------------------------------------------------ lo que se mueve
def _cosa(lado, colores, fn, alto=None):
    L = Lienzo(max(lado, alto or 0))
    fn(L)
    n = lado * S
    m = alto * S if alto else n
    filas = ["".join(L.m.get((i / S, j / S), ".") for i in range(n)) for j in range(m)]
    usadas = set("".join(filas)) - {"."}
    return {"colores": {k: v for k, v in colores.items() if k in usadas}, "filas": filas}


def nube(L):
    s = elipse(8, 5.5, 7.2, 2.6, lado=16) | elipse(5.5, 4, 3.2, 2.6, lado=16) | elipse(10, 3.2, 3.8, 3, lado=16)
    L.parte(s, "A", k=None)
    L.pinta({p for p in s if (p[0], p[1] + 1) not in s}, "B")


def sol(L):
    for ang in range(0, 360, 45):
        a = math.radians(ang)
        L.pinta(camino_fino((6 + 3.6 * math.cos(a), 6 + 3.6 * math.sin(a)), (6 + 5.6 * math.cos(a), 6 + 5.6 * math.sin(a))), "B")
    L.parte(elipse(6, 6, 3.3, 3.3, lado=12), "A", k="B")
    L.pinta(elipse(5, 5, 1.4, 1.2, lado=12), "C", solo="A")


def luna(L):
    s = elipse(6, 6, 4.2, 4.2, lado=12) - elipse(8.2, 4.6, 3.6, 3.6, lado=12)
    L.parte(s, "A", k="B")
    L.pinta({p for p in s if (p[0] - 0.5, p[1]) not in s}, "C")


def mariposa(abierta):
    def fn(L):
        if abierta:
            L.parte(elipse(1.6, 1.8, 1.4, 1.5, lado=6) | elipse(4.4, 1.8, 1.4, 1.5, lado=6) | elipse(2, 3.8, 1, 1, lado=6) | elipse(4, 3.8, 1, 1, lado=6), "A", k="K")
            L.pinta({(1.5, 1.5), (4, 1.5)}, "B")
        else:
            L.parte(elipse(2.4, 1.9, 0.7, 1.5, lado=6) | elipse(3.6, 1.9, 0.7, 1.5, lado=6) | elipse(2.5, 3.7, 0.6, 0.9, lado=6) | elipse(3.5, 3.7, 0.6, 0.9, lado=6), "A", k="K")
        L.pinta(caja(2.75, 1, 0.5, 3.5), "K")
    return fn


def balon(L):
    s = elipse(4, 4, 3.5, 3.5, lado=8)
    L.parte(s, "C", k="K", sombra=("B", 1, 1))
    franja = elipse(4, 4.6, 3.6, 1.5, lado=8) - elipse(4, 3.4, 3.8, 1.5, lado=8)
    L.pinta(franja, "A", solo="CB")
    L.pinta(elipse(4, 6.2, 1.4, 0.5, lado=8), "D", solo="CB")
    L.pinta(elipse(2.7, 2.5, 1.0, 0.7, lado=8), "W", solo="C")


def columpio(L):
    """El asiento del columpio con sus dos cuerdas: cuelga del travesaño (arriba, al centro)."""
    for x in (1.5, 6):
        L.pinta(caja(x, 0, 0.5, 18), "F")
    L.parte(caja(0.5, 18, 7, 1.5), "C", k="K")
    L.pinta(caja(0.5, 18, 7, 0.5), "D")


def zeta(L):
    L.pinta(caja(0.5, 0.5, 3, 0.5) | caja(0.5, 3, 3, 0.5) | camino_fino((3.2, 1.2), (0.8, 3.0)), "A")


def utileria():
    return {
        "nube": _cosa(16, {"A": "#FFFFFF", "B": "#DCEBF2"}, nube, alto=9),
        "sol": _cosa(12, {"A": "#FFD34F", "B": "#F59A2E", "C": "#FFF3C4"}, sol),
        "luna": _cosa(12, {"A": "#FFF3C4", "B": "#D9C27A", "C": "#FFFBEA"}, luna),
        "mariposa": _cosa(6, {"A": "#F59A2E", "B": "#FFF3C4", "K": "#4A2E1A"}, mariposa(True), alto=5),
        "mariposa2": _cosa(6, {"A": "#F59A2E", "B": "#FFF3C4", "K": "#4A2E1A"}, mariposa(False), alto=5),
        "balon": _cosa(8, {"A": "#FFF6DC", "B": "#C22F55", "C": "#E8486A", "D": "#F7C948", "K": "#7A1F38", "W": "#FFC2CF"}, balon),
        "columpio": _cosa(8, {"C": "#D9483F", "D": "#F2C24F", "F": "#8A9399", "K": "#3F3A33"}, columpio, alto=20),
        "zeta": _cosa(4, {"A": "#FFFFFF"}, zeta),
    }


MOMENTOS = ("manana", "tarde", "atardecer", "noche")
# Cuánto queda de rojo, verde y azul en cada momento (igual que en nucleo/escena.ts).
TINTES = {"manana": (1.0, 0.98, 0.93), "tarde": (1.0, 1.0, 1.0), "atardecer": (1.0, 0.88, 0.78), "noche": (0.46, 0.52, 0.78)}


def _tenir(c, momento):
    f = TINTES[momento]
    return "#" + "".join(f"{round(int(c[1 + 2 * i:3 + 2 * i], 16) * f[i]):02X}" for i in range(3))


def colores_de(d, momento):
    n = MOMENTOS.index(momento)
    return {k: (d.get("propios", {})[k][n] if k in d.get("propios", {}) else _tenir(v, momento)) for k, v in d["colores"].items()}


def escribir(ruta):
    def cols(c):
        return "{ " + ", ".join(f'{k}: "{v}"' for k, v in c.items()) + " }"

    s = ["// Los lugares del compañero: su cuarto y el patio de juego, y las cosas que se mueven en ellos.",
         "// Arte original de cuadritos (160 × 104). Datos puros: los escribe herramientas/arte64/escenas.py; para cambiar",
         "// un dibujo se vuelve a generar completo. Cada letra es un cuadrito; el punto «.» es transparente.",
         'import type { Dibujo } from "./criaturas.ts";',
         "",
         "export interface Fondo extends Dibujo {",
         "  /** Las letras que cambian de color con la hora: mañana, tarde, atardecer y noche. Las demás se tiñen. */",
         "  propios: Readonly<Record<string, readonly [string, string, string, string]>>;",
         "  /** Las letras que son cielo: van en la capa de atrás, y el sol y las nubes pasan entre ella y lo demás. */",
         "  cielo: string;",
         "}",
         "",
         "export const FONDOS: Readonly<Record<\"cuarto\" | \"patio\", Fondo>> = {"]
    for nombre, d in (("cuarto", cuarto()), ("patio", patio())):
        s.append(f"  {nombre}: {{")
        s.append(f"    colores: {cols(d['colores'])},")
        s.append("    propios: { " + ", ".join(f'{k}: ["' + '", "'.join(v) + '"]' for k, v in d["propios"].items()) + " },")
        s.append(f'    cielo: "{d.get("cielo", "")}",')
        s.append("    filas: [")
        s += [f'      "{f}",' for f in d["filas"]]
        s.append("    ],")
        s.append("  },")
    s.append("};")
    s.append("")
    s.append("/** Lo que se mueve: la nube, el sol, la luna, la mariposa (con las alas abiertas y cerradas), el balón, el columpio y la zeta. */")
    s.append("export const UTILERIA: Readonly<Record<string, Dibujo>> = {")
    for k, d in utileria().items():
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
        destino = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "nucleo", "escenas.ts")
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

    e = 2
    img = Image.new("RGB", (160 * e * 4 + 12, 104 * e * 2 + 4 + 180), "#888888")
    c, p = cuarto(), patio()
    for n, m in enumerate(MOMENTOS):
        pintar(img, c, n * (160 * e + 4), 0, e, m)
        pintar(img, p, n * (160 * e + 4), 104 * e + 4, e, m)
    x = 4
    for k, d in utileria().items():
        pintar(img, d, x, 104 * e * 2 + 12, 4)
        x += len(d["filas"][0]) * 4 + 8
    img.save(sys.argv[1])
