"""El huevo (32×32) y los veinte premios (16×16) de Nemi. Arte original."""
import math

from lienzo import *  # noqa: F401,F403

P = 16


FUERA = []


def _p(colores, fn):
    L = Lienzo(P)
    fn(L)
    fuera = sorted(p for p in L.m if not (0 <= p[0] < P and 0 <= p[1] < P))
    if fuera:
        FUERA.append(f"{fn.__name__}: se sale {fuera[:8]}")
        for p in fuera:
            del L.m[p]
    filas = L.filas()
    usadas = set("".join(filas)) - {"."}
    return {"colores": {k: v for k, v in colores.items() if k in usadas}, "filas": filas}


def e2(s):
    """Espejo en el lienzo de 16."""
    return esp(s, P)


# ------------------------------------------------------------------ huevo
def huevo():
    col = {"K": "#6B5640", "A": "#F7ECD3", "B": "#E3D2AF", "C": "#FFFBF0", "D": "#5FA39A", "F": "#D9805E",
           "G": "#8C9692", "H": "#3F837A", "I": "#B9603F", "S": "#CDB98F"}
    L = Lienzo(32)
    L.pinta(elipse(16, 30.3, 9.5, 1.3), "G")
    s = elipse(16, 19.6, 10.2, 10.2) | elipse(16, 14.5, 8.2, 11.2) | elipse(16, 17, 9.6, 10.8)
    L.parte(s, "A", sombra=("B", 2, 2))
    L.pinta({p for p in s if (p[0] + 1, p[1] + 1) not in s}, "S")
    # pecas de colores
    for (cx, cy, rx, ry, letra, sombra) in ((11, 13, 2.2, 1.8, "D", "H"), (20.5, 9.5, 1.6, 1.4, "F", "I"),
                                            (21, 18, 2.6, 2.2, "D", "H"), (12.5, 22.5, 2.0, 1.7, "F", "I"),
                                            (18, 25.5, 1.7, 1.4, "D", "H"), (8.5, 18.5, 1.3, 1.2, "F", "I"),
                                            (15.5, 16.5, 1.2, 1.0, "F", "I"), (24, 23.5, 1.4, 1.5, "F", "I"),
                                            (15.5, 6.5, 1.3, 1.0, "D", "H")):
        m = {p for p in elipse(cx, cy, rx, ry) if p in s}
        L.pinta(m, letra)
        L.pinta({p for p in m if (p[0] + 1, p[1] + 1) not in m}, sombra)
    # brillo
    L.pinta(camino((10, 9), (11, 7), (13, 5)), "C", solo="A")
    L.pinta({(9, 11), (9, 12)}, "C", solo="A")
    filas = L.filas()
    return {"colores": col, "filas": filas}


# ------------------------------------------------------------------ premios
def pesa(L):
    L.parte(rect(3, 7, 12, 8), "B")
    L.pinta(rect(3, 8, 12, 8), "C")
    for s in (rect(1, 5, 1, 10), rect(3, 3, 5, 12)):
        for t in (s, e2(s)):
            t = L.parte(t, "A")
            L.pinta({p for p in t if (p[0], p[1] + 1) not in t}, "D")
    L.pinta(rect(5, 4, 5, 12) | rect(12, 4, 12, 12), "D")
    L.px("H", (3, 4), (3, 5), (10, 4), (10, 5), (1, 6), (14, 6))


def tenis(L):
    sup = poli([(1, 3), (5.2, 3), (7, 7), (11.5, 8), (15, 10.6), (15, 12), (1, 12)], lado=P)
    L.parte(sup, "A")
    suela = rect(1, 12, 14, 13)
    L.parte(suela, "B")
    L.pinta(rect(1, 13, 14, 13), "S")
    L.pinta({p for p in sup if (p[0] + 1, p[1] + 1) not in sup and p[1] < 11}, "D")
    L.px("H", (2, 4), (2, 5), (3, 4))
    L.px("C", (3, 8), (4, 9), (4, 8), (5, 9), (5, 10), (6, 10), (3, 9), (6, 11), (7, 11))
    L.px("B", (7, 8), (9, 9), (11, 10))
    L.px("K", (8, 8), (10, 9))
    L.px("S", (12, 11), (13, 11))


def huella(L):
    for (cx, cy, rx, ry) in ((2.6, 6.8, 1.5, 1.9), (5.9, 3.6, 1.5, 2.0), (10.1, 3.6, 1.5, 2.0), (13.4, 6.8, 1.5, 1.9)):
        t = L.parte(elipse(cx, cy, rx, ry, lado=P), "A")
        L.pinta({p for p in t if (p[0], p[1] + 1) not in t}, "B")
    t = L.parte(elipse(8, 11, 4.2, 3.4, lado=P) | elipse(8, 9.4, 2.6, 2.4, lado=P), "A")
    L.pinta({p for p in t if (p[0] + 1, p[1] + 1) not in t}, "B")
    L.px("H", (6, 9), (7, 8))


def loto(L):
    L.parte(elipse(8, 13.2, 6.6, 1.5, lado=P), "D")
    L.px("G", (3, 14), (5, 14), (10, 14), (12, 14), (8, 14))
    for (bx, by, tx, ty, a, letra) in ((6.2, 12.4, 1.0, 8.2, 2.0, "A"), (6.8, 12.2, 3.2, 3.6, 2.3, "A")):
        for t in (hoja(bx, by, tx, ty, a, lado=P), e2(hoja(bx, by, tx, ty, a, lado=P))):
            t = L.parte(t, letra)
            L.pinta({p for p in t if (p[0], p[1] + 1) not in t}, "J")
    t = L.parte(hoja(8, 12.6, 8, 1.2, 2.9, lado=P), "B")
    L.pinta({p for p in t if p[0] >= 9 and (p[0] + 1, p[1]) not in t}, "A")
    L.px("C", (7, 11), (8, 11), (7, 10), (8, 10))
    L.px("K", (7, 12), (8, 12))


def libro(L):
    L.parte(rect(1, 5, 14, 12), "A")
    L.pinta(rect(1, 12, 14, 12), "D")
    L.parte(rect(2, 4, 7, 10) | rect(8, 4, 13, 10), "B")
    L.pinta(rect(2, 10, 13, 10), "C")
    L.pinta(rect(7, 4, 8, 10), "C")
    L.px("K", (7, 3), (8, 3), (7, 11), (8, 11))
    L.px("B", (6, 3), (9, 3))
    L.px("K", (6, 2), (9, 2), (5, 3), (10, 3))
    for y in (5, 7):
        L.pinta(rect(3, y, 5, y) | rect(10, y, 12, y), "L")
    L.px("L", (3, 9), (4, 9), (10, 9), (11, 9))
    L.px("R", (11, 11), (11, 12), (11, 13))
    L.px("K", (10, 13), (12, 13), (11, 14))


def nota(L):
    viga = poli([(6, 2.6), (14, 0.6), (14, 3.6), (6, 5.6)], lado=P)
    L.parte(rect(6, 3, 6, 11) | rect(13, 2, 13, 10), "A")
    L.parte(viga, "A")
    for (cx, cy) in ((4.4, 12), (11.4, 11)):
        t = L.parte(elipse(cx, cy, 2.5, 2.0, lado=P), "A")
        L.pinta({p for p in t if (p[0], p[1] + 1) not in t}, "B")
        L.px("H", (int(cx) - 1, int(cy) - 1))
    L.pinta(rect(6, 6, 6, 10) | rect(13, 5, 13, 9), "A")
    L.px("H", (7, 2), (8, 2), (9, 2))


def lapiz(L):
    L.parte(poli([(0.6, 15.4), (2.2, 9.8), (6.2, 13.8)], lado=P), "C")
    L.px("G", (1, 14), (1, 13), (2, 14))
    cuerpo = tubo([(4.6, 11.4), (10.6, 5.4)], 2.0, lado=P)
    L.parte(cuerpo, "A")
    L.pinta({p for p in cuerpo if (p[0] + 1, p[1] + 1) not in cuerpo or (p[0] + 2, p[1] + 2) not in cuerpo and (p[0] + p[1]) >= 17}, "D")
    L.pinta(linea(4, 10, 9, 5), "H", solo="A")
    fer = tubo([(11.2, 4.8), (11.8, 4.2)], 2.0, lado=P)
    L.parte(fer, "M")
    goma = tubo([(12.8, 3.2), (13.2, 2.8)], 1.9, lado=P)
    L.parte(goma, "B")
    L.px("J", (14, 4), (13, 4), (14, 3))


def gota(L):
    s = elipse(8, 9.8, 4.6, 4.6, lado=P) | poli([(8, 0.4), (12, 8), (4, 8)], lado=P) | rect(7, 2, 8, 5)
    L.parte(s, "A", sombra=("B", 1, 1))
    L.px("H", (5, 9), (5, 10), (6, 8), (6, 11))
    L.px("C", (7, 4), (7, 5))


def manzana(L):
    s = elipse(5.6, 9.6, 4.2, 4.9, lado=P) | elipse(10.4, 9.6, 4.2, 4.9, lado=P)
    s -= {(7, 4), (8, 4)}
    L.parte(hoja(8.4, 4.4, 13.2, 1.4, 1.7, lado=P), "C", sombra=("G", 0, 1))
    L.parte(s, "A", sombra=("B", 1, 1))
    L.pinta({p for p in s if (p[0] + 2, p[1] + 1) not in s and p[0] > 9}, "B")
    L.px("D", (8, 2), (8, 3), (7, 4), (8, 4), (7, 5))
    L.px("K", (7, 1), (8, 1), (7, 2), (7, 3), (9, 2), (6, 4))
    L.px("H", (4, 7), (4, 8), (5, 6), (3, 9))


def luna(L):
    s = elipse(7.4, 8.4, 6.4, 6.4, lado=P) - elipse(10.6, 6.4, 5.0, 5.0, lado=P)
    L.parte(s, "A", sombra=("B", 0, 1))
    L.pinta({p for p in s if (p[0] - 1, p[1]) not in s and p[1] < 10}, "H")
    L.parte({(12, 4), (11, 4), (13, 4), (12, 3), (12, 5)}, "H")
    L.parte({(14, 10)}, "H")


def sol(L):
    for i in range(8):
        a = math.radians(i * 45)
        x0, y0 = 7.5 + 5.6 * math.cos(a), 7.5 + 5.6 * math.sin(a)
        x1, y1 = 7.5 + 7.2 * math.cos(a), 7.5 + 7.2 * math.sin(a)
        seg = linea(round(x0), round(y0), round(x1), round(y1))
        if i % 2 == 0:
            if i in (0, 4):
                seg |= mov(seg, 0, 1) if True else set()
            else:
                seg |= mov(seg, 1, 0)
        L.pinta(seg, "B")
    # rayos rectos: dos cuadritos de ancho, centrados en el disco par
    L.m = {p: v for p, v in L.m.items()}
    s = elipse(8, 8, 4.1, 4.1, lado=P)
    L.parte(s, "A", sombra=("D", 1, 1))
    L.px("H", (6, 6), (6, 7), (7, 5))


def brillo(L):
    def destello(cx, cy, r, letra="A"):
        s = set()
        for y in range(P):
            for x in range(P):
                dx, dy = abs(x + 0.5 - cx), abs(y + 0.5 - cy)
                if (dx / r) ** 0.55 + (dy / r) ** 0.55 <= 1.0:
                    s.add((x, y))
        return L.parte(s, letra)
    s = destello(6.5, 9.5, 5.6)
    L.pinta({(6, 9), (6, 8), (6, 10), (5, 9), (7, 9), (6, 7), (6, 11), (4, 9), (8, 9)}, "H", solo="A")
    destello(12.5, 3.5, 2.6)
    L.px("H", (12, 3))
    L.parte({(13, 13)}, "A")


def moneda(L):
    s = elipse(8, 8, 6.6, 6.6, lado=P)
    L.parte(s, "A", sombra=("B", 1, 1))
    ani = elipse(8, 8, 4.8, 4.8, lado=P)
    L.pinta(orilla(ani), "B")
    L.pinta({p for p in orilla(ani) if p[0] + p[1] > 17}, "H")
    L.pinta(rect(6, 5, 6, 10) | rect(9, 5, 9, 10) | {(7, 6), (7, 7), (8, 8), (8, 9)}, "K")
    L.px("H", (3, 5), (4, 4), (5, 3), (3, 6))


def estrella(L):
    pts = []
    for i in range(10):
        r = 7.4 if i % 2 == 0 else 3.3
        a = math.radians(-90 + i * 36)
        pts.append((8 + r * math.cos(a), 8.6 + r * math.sin(a)))
    s = poli(pts, lado=P)
    L.parte(s, "A", sombra=("B", 1, 1))
    L.px("H", (7, 4), (7, 5), (6, 6), (5, 7), (7, 3))


def chispa(L):
    rayo = poli([(9.5, 0.6), (3.4, 8.6), (7.2, 8.6), (5.2, 15.4), (12.6, 6.4), (8.6, 6.4), (11.8, 0.6)], lado=P)
    L.parte(rayo, "A", sombra=("B", 1, 0))
    L.px("H", (9, 2), (8, 3), (7, 4), (6, 6), (5, 7))
    L.px("B", (1, 3), (2, 4), (14, 11), (13, 12), (2, 12), (13, 2))
    L.px("K", (1, 12), (14, 2))


def medalla(L):
    izq = poli([(2.4, 0.6), (6.4, 0.6), (9.4, 7.6), (6.0, 8.6)], lado=P)
    L.parte(izq, "R")
    L.parte(e2(izq), "R")
    L.pinta({p for p in izq if p[0] - p[1] * 0.42 > 4.1}, "S")
    L.pinta({p for p in e2(izq) if (P - 1 - p[0]) - p[1] * 0.42 > 4.1}, "S")
    s = elipse(8, 10.4, 4.6, 4.6, lado=P)
    L.parte(s, "A", sombra=("B", 1, 1))
    L.pinta(orilla(elipse(8, 10.4, 3.0, 3.0, lado=P)), "B")
    L.px("H", (5, 8), (6, 7), (5, 9))
    L.px("H", (7, 10), (8, 10), (7, 11), (8, 11))


def corona(L):
    s = poli([(1, 12), (1, 5.6), (2, 5.6), (5, 9.2), (7, 6), (9, 6), (11, 9.2), (14, 5.6), (15, 5.6), (15, 12)], lado=P)
    s |= {(1, 6), (14, 6), (7, 6), (8, 6)}
    L.parte(s, "A")
    L.pinta(rect(1, 10, 14, 11), "B", solo="A")
    L.pinta(rect(1, 11, 14, 11), "S", solo="AB")
    L.px("H", (1, 7), (2, 8), (7, 7), (14, 7))
    L.px("D", (7, 10), (8, 10))
    L.px("G", (3, 10), (12, 10))
    L.px("H", (5, 10), (10, 10))


def corazon(L):
    s = elipse(4.9, 6.2, 3.7, 3.7, lado=P) | elipse(11.1, 6.2, 3.7, 3.7, lado=P) | poli([(1.5, 7.6), (14.5, 7.6), (8, 14.6)], lado=P)
    L.parte(s, "A", sombra=("B", 1, 1))
    L.px("H", (3, 5), (4, 4), (3, 6), (5, 4))


def trofeo(L):
    for t in (elipse(3.4, 5, 2.4, 2.6, lado=P), e2(elipse(3.4, 5, 2.4, 2.6, lado=P))):
        L.parte(t, "B")
    for t in (elipse(3.6, 5, 1.2, 1.4, lado=P), e2(elipse(3.6, 5, 1.2, 1.4, lado=P))):
        L.borra(t)
        L.pinta(t, "K")
    L.borra({(3, 5), (12, 5), (3, 4), (12, 4)})
    L.parte(rect(7, 10, 8, 11), "B")
    L.parte(rect(5, 12, 10, 13), "D")
    L.pinta(rect(5, 13, 10, 13), "S")
    copa = poli([(3.6, 1.6), (12.4, 1.6), (11.6, 6.6), (9.6, 9.8), (6.4, 9.8), (4.4, 6.6)], lado=P)
    L.parte(copa, "A", sombra=("B", 1, 1))
    L.pinta(rect(4, 2, 11, 2), "H", solo="A")
    L.px("H", (5, 4), (5, 5), (6, 6))
    L.px("B", (10, 3), (10, 4), (10, 5))


def hoja_verde(L):
    s = hoja(3.4, 12.8, 13.8, 1.6, 4.4, base=0.25, en=0.5, lado=P)
    L.parte(tubo([(1.4, 14.6), (3.6, 12.4)], 0.6, lado=P), "B")
    L.parte(s, "A")
    L.pinta({p for p in s if p[0] + p[1] > 15.6}, "B")
    L.pinta(linea(4, 12, 12, 3), "C", solo="AB")
    for (x, y) in ((6, 10), (8, 8), (10, 6)):
        L.pinta(linea(x, y, x - 1, y - 3), "C", solo="AB")
        L.pinta(linea(x, y, x + 3, y + 1), "C", solo="AB")


COLORES = {
    "pesa": {"K": "#2F6F6C", "A": "#4E9C97", "D": "#3A807B", "B": "#C5CECC", "C": "#8C9694", "H": "#BFE3DC"},
    "tenis": {"K": "#5B2E1C", "A": "#D9683F", "D": "#B9502C", "B": "#FBF7EC", "S": "#D8CFBB", "C": "#3E8E8A", "H": "#F0936C"},
    "huella": {"K": "#8A4A2E", "A": "#D27A58", "B": "#B9603F", "H": "#EBA487"},
    "loto": {"K": "#A84E80", "A": "#F2A7C6", "B": "#F9D3E2", "J": "#E28DB3", "C": "#F7D774", "D": "#5FA39A", "G": "#3F7F77"},
    "libro": {"K": "#2A6461", "A": "#3E8E8A", "D": "#2F7673", "B": "#FBF7EC", "C": "#E3D9C2", "L": "#9DB3AE", "R": "#D9683F"},
    "nota": {"K": "#5A3FA0", "A": "#8E6FD6", "B": "#7457BE", "H": "#C3B0F0"},
    "lapiz": {"K": "#6B4A2E", "A": "#F2B84B", "D": "#D99A2B", "H": "#FBD98A", "B": "#E9A0A0", "J": "#CF8585", "M": "#B9C2C0", "C": "#F0DFC4", "G": "#4A3A2E"},
    "gota": {"K": "#1F5F7A", "A": "#5FB3D9", "B": "#3C8FB8", "H": "#FFFFFF", "C": "#A9DBF0"},
    "manzana": {"K": "#6E1F1C", "A": "#D9483F", "B": "#B5322D", "H": "#F7A59E", "C": "#6DA857", "G": "#4A8340", "D": "#6B4422"},
    "luna": {"K": "#8A6A1F", "A": "#F7DC7A", "B": "#E3BE55", "H": "#FFF6CF"},
    "sol": {"K": "#C2691C", "A": "#F7C948", "B": "#F08A2A", "D": "#F2A93A", "H": "#FFF0B0"},
    "brillo": {"K": "#2F7F86", "A": "#7FD3CA", "H": "#FFFFFF"},
    "moneda": {"K": "#8A5A14", "A": "#F2C24F", "B": "#D9A033", "H": "#FFF3C4"},
    "estrella": {"K": "#9A6A12", "A": "#F7C948", "B": "#E9A93A", "H": "#FFF3C4"},
    "chispa": {"K": "#B9501F", "A": "#FFD34F", "B": "#F59A2E", "H": "#FFF8DC"},
    "medalla": {"K": "#8A5A14", "A": "#F2C24F", "B": "#D9A033", "H": "#FFF3C4", "R": "#D9483F", "S": "#B5322D"},
    "corona": {"K": "#8A5A14", "A": "#F7C948", "B": "#E9A93A", "S": "#D08F26", "H": "#FFF3C4", "D": "#D9483F", "G": "#3E8E8A"},
    "corazon": {"K": "#8E1F3A", "A": "#E8486A", "B": "#C22F55", "H": "#FFB9C8"},
    "trofeo": {"K": "#8A5A14", "A": "#F7C948", "B": "#E0A030", "H": "#FFF3C4", "D": "#9A6A4C", "S": "#7C5038"},
    "hoja": {"K": "#2F5A2A", "A": "#6DB35A", "B": "#4E9440", "C": "#B5E39A"},
}
FUNCIONES = {"pesa": pesa, "tenis": tenis, "huella": huella, "loto": loto, "libro": libro, "nota": nota, "lapiz": lapiz,
             "gota": gota, "manzana": manzana, "luna": luna, "sol": sol, "brillo": brillo, "moneda": moneda,
             "estrella": estrella, "chispa": chispa, "medalla": medalla, "corona": corona, "corazon": corazon,
             "trofeo": trofeo, "hoja": hoja_verde}

HUEVO = huevo()
PREMIOS = {k: _p(COLORES[k], FUNCIONES[k]) for k in FUNCIONES}

if FUERA:
    print("PREMIOS QUE SE SALEN DEL LIENZO:")
    for f in FUERA:
        print("  ✗", f)
