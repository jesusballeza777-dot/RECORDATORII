"""Ajolote, colibrí, xolo, jaguar y teporingo en 32×32. Arte original."""
from lienzo import *  # noqa: F401,F403


def _f(fn):
    L = Lienzo()
    fn(L)
    L.centrar()
    return L.filas()


def par(L, s, letra="A", **kw):
    """Pinta una parte y su espejo."""
    L.parte(s, letra, **kw)
    L.parte(esp(s), letra, **kw)


def pinta2(L, s, letra, solo=None):
    L.pinta(s, letra, solo)
    L.pinta(esp(s), letra, solo)


# ------------------------------------------------------------------ ajolote
def ajolote():
    col = {"K": "#6E2F5E", "A": "#F4B8D6", "B": "#DE93C0", "C": "#FCE3EE", "D": "#B274CE", "E": "#2B1426",
           "W": "#FFFFFF", "P": "#EF6F96", "F": "#DDB4EE", "G": "#8F56B0"}

    def branquias(L, lista):
        for (bx, by, tx, ty, a) in lista:
            par(L, hoja(bx, by, tx, ty, a), "D", sombra=("G", 0, 1))
        for (bx, by, tx, ty, a) in lista:
            n = linea(round(bx - 0.5), round(by - 0.5), round(tx + (bx - tx) * 0.35 - 0.5), round(ty + (by - ty) * 0.35 - 0.5))
            pinta2(L, n, "F", solo="DG")

    def cola(L, pts, desde):
        c = poli(pts)
        L.parte(c, "A", sombra=("B", 0, 1))
        L.pinta({p for p in c if (p[0], p[1] - 1) not in c and p[0] > desde}, "D")
        L.pinta({p for p in c if (p[0], p[1] - 1) not in c and p[0] > desde and p[0] % 2 == 0}, "F")

    def cria(L):
        cola(L, [(20, 27.5), (20, 31), (24, 31), (26.5, 28), (24, 28.8)], 22)
        branquias(L, [(10.5, 20, 6.5, 16.5, 1.1), (9.5, 23.8, 5.2, 23.5, 1.1), (10.5, 27, 6.5, 29.8, 1.1)])
        par(L, elipse(12.5, 30.2, 1.9, 1.0), "A")
        cab = elipse(16, 23.5, 7.6, 6.6, n=2.6)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(12, 18.8, 2.2, 0.9), "C", solo="A")
        ojos(L, 10, 22, 3, 3)
        chapas(L, 8, 25, 2, 1)
        L.px("K", (14, 25), (15, 26), espejo=True)
        L.px("B", (14, 19), (17, 20), (19, 18))

    def joven(L):
        cola(L, [(19, 27.5), (19, 31), (24, 31), (27.5, 29), (28.5, 25), (26, 27), (23, 27.8)], 21)
        branquias(L, [(9.5, 12.5, 4.5, 7.2, 1.5), (8.5, 16.5, 3.2, 16, 1.5), (9.5, 20.5, 4.5, 24.5, 1.5)])
        cuerpo = elipse(16, 27, 5.6, 4)
        L.parte(cuerpo, "A", sombra=("B", 1, 1))
        L.pinta(elipse(16, 27.8, 3.2, 2.8), "C", solo="AB")
        par(L, elipse(12, 30.1, 2.1, 1.1), "A")
        par(L, elipse(10.2, 26.6, 1.6, 1.2), "A")
        cab = elipse(16, 16.5, 8.6, 7.1, n=2.6)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(11.5, 11.2, 2.6, 1.0), "C", solo="A")
        ojos(L, 10, 15, 3, 4)
        chapas(L, 8, 19, 2, 1)
        L.px("K", (13, 19), (14, 20), (15, 20), espejo=True)
        L.px("B", (14, 12), (18, 13), (20, 11))

    def grande(L):
        cola(L, [(19, 27), (19, 31), (26, 31), (29.8, 28.5), (30.8, 22.5), (28.5, 25), (26, 27), (22, 27.2)], 21)
        branquias(L, [(7.5, 7, 1.6, 1.4, 1.9), (6.5, 12.5, 1.0, 11.5, 1.8), (7.5, 17, 1.6, 21.5, 1.9)])
        cuerpo = elipse(16, 25, 7.2, 6)
        L.parte(cuerpo, "A", sombra=("B", 1, 1))
        L.pinta(elipse(16, 26.5, 4.4, 4), "C", solo="AB")
        par(L, elipse(11, 30.1, 2.7, 1.3), "A", sombra=("B", 0, 1))
        par(L, elipse(9.2, 25.2, 2.0, 1.5), "A", sombra=("B", 0, 1))
        cab = elipse(16, 12, 10.6, 8.6, n=2.6)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(10.5, 5.8, 3.2, 1.1), "C", solo="A")
        ojos(L, 8, 10, 3, 4)
        chapas(L, 6, 14, 2, 2)
        L.px("K", (13, 15), (14, 16), (15, 16), espejo=True)
        L.px("B", (14, 6), (17, 7), (20, 5), (22, 7), (18, 4))

    return {"clave": "ajolote", "nombre": "Ajolote", "lema": "Tranquilo y curioso", "colores": col,
            "formas": [_f(cria), _f(joven), _f(grande)]}


# ------------------------------------------------------------------ colibrí
def colibri():
    col = {"K": "#0F4A3C", "A": "#23A56B", "B": "#178058", "C": "#EAF3E2", "D": "#C43D7E", "E": "#0A1F18",
           "W": "#FFFFFF", "P": "#F29A8E", "F": "#E09A3A", "G": "#2C8FB0", "H": "#6FD69A", "I": "#EE7FB2",
           "J": "#1D6F8E", "M": "#9A5A22"}

    def pico(L, x0, y, largo, base):
        L.pinta(rect(x0, y, x0 + largo - 1, y), "F")
        L.pinta(rect(x0, y + 1, x0 + base - 1, y + 1), "M")
        L.px("K", (x0 - 1, y), (x0 - 1, y + 1))
        L.pinta(rect(x0, y - 1, x0 + base - 2, y - 1), "K", solo="AB")

    def pluma(L, bx, by, tx, ty, a):
        for s in (hoja(bx, by, tx, ty, a), esp(hoja(bx, by, tx, ty, a))):
            L.parte(s, "G", sombra=("J", 0, 1))

    def cria(L):
        L.parte(hoja(13, 27.5, 9, 30.5, 1.3), "G", sombra=("J", 0, 1))
        L.parte(hoja(16.5, 18.5, 14.5, 15.2, 1.2), "A")
        cab = elipse(16, 24, 7.5, 6.5, n=2.4)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(16, 28.6, 3.6, 2.2), "C", solo="AB")
        L.pinta(elipse(12, 19.4, 2.2, 0.9), "H", solo="A")
        par(L, hoja(9.6, 26.2, 7.2, 29.2, 1.5), "G", sombra=("J", 0, 1))
        ojos(L, 10, 21, 3, 3)
        chapas(L, 8, 24, 2, 1)
        pico(L, 17, 26, 9, 3)
        L.px("D", (15, 28), (16, 28))
        L.px("F", (13, 31), (14, 31), espejo=True)

    def joven(L):
        L.parte(hoja(13.5, 28, 8.5, 31, 1.5), "G", sombra=("J", 0, 1))
        L.parte(hoja(12.5, 28.5, 10.5, 31.6, 1.2), "G", sombra=("J", 0, 1))
        pluma(L, 11, 25.5, 4.6, 21.5, 2.3)
        pluma(L, 11, 26.5, 5.6, 25.4, 1.6)
        cuerpo = elipse(16, 27, 5.2, 3.9)
        L.parte(cuerpo, "A", sombra=("B", 1, 1))
        L.pinta(elipse(16, 28.2, 3.2, 2.6), "C", solo="AB")
        L.parte(hoja(16.5, 11, 13.8, 6.8, 1.4), "A")
        cab = elipse(16, 16.5, 8.5, 7, n=2.4)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(11.5, 11.4, 2.6, 1.0), "H", solo="A")
        L.pinta(rect(14, 24, 17, 25), "D", solo="ABC")
        L.px("I", (15, 24))
        ojos(L, 9, 14, 3, 4)
        chapas(L, 7, 18, 2, 1)
        pico(L, 18, 20, 12, 4)
        L.px("H", (19, 11), (21, 13), (14, 13))
        L.px("F", (13, 32), (14, 32), espejo=True)

    def grande(L):
        L.parte(hoja(13.5, 26.5, 7.5, 31, 1.7), "G", sombra=("J", 0, 1))
        L.parte(hoja(13.5, 27.5, 10.5, 32, 1.4), "G", sombra=("J", 0, 1))
        pluma(L, 10, 21.5, 3.4, 14.5, 2.4)
        pluma(L, 10, 22.8, 3.4, 19.2, 2.0)
        pluma(L, 10.5, 24.2, 5.2, 23.4, 1.6)
        cuerpo = elipse(16, 25.2, 6.1, 5.4)
        L.parte(cuerpo, "A", sombra=("B", 1, 1))
        L.pinta(elipse(16, 27, 4, 3.6), "C", solo="AB")
        L.parte(hoja(16.5, 5.5, 12.8, 2.2, 1.6), "A")
        L.px("H", (14, 3), (15, 4))
        cab = elipse(16, 12, 9.6, 8.4, n=2.4)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(11, 6, 3, 1.1), "H", solo="A")
        gola = {p for p in elipse(16, 21.8, 4.6, 2.4) if p in cuerpo and p[1] >= 21}
        L.pinta(gola, "D", solo="ABC")
        L.px("I", (14, 22), (17, 23), (16, 21), (13, 23))
        ojos(L, 8, 9, 3, 4)
        chapas(L, 6, 13, 2, 2)
        pico(L, 18, 16, 16, 6)
        L.px("H", (19, 5), (21, 7), (14, 8), (17, 7))
        L.px("F", (13, 32), (14, 32), espejo=True)

    return {"clave": "colibri", "nombre": "Colibrí", "lema": "Ligero, veloz y alegre", "colores": col,
            "formas": [_f(cria), _f(joven), _f(grande)]}


# ------------------------------------------------------------------ xolo
def xolo():
    col = {"K": "#22262E", "A": "#6B7483", "B": "#525A68", "C": "#9AA2AE", "D": "#E2A19C", "E": "#0E1014",
           "W": "#FFFFFF", "P": "#E88C90", "F": "#EFE6CF", "G": "#C9694A", "H": "#F2C24F", "M": "#E9707C",
           "N": "#CFC3A4"}

    def orejas(L, pts, pts_in):
        par(L, poli(pts), "A", sombra=("B", 1, 0))
        pinta2(L, poli(pts_in), "D", solo="AB")

    def mechon(L, pts):
        s = L.parte(poli(pts), "F")
        L.pinta({p for p in s if (p[0] + 1, p[1]) not in s}, "N")

    def hocico(L, y):
        """y = fila de arriba de la nariz."""
        L.sello(12, y, ["  KKKK  ",
                        "   KK   ",
                        " K KK K ",
                        "  KMMK  ",
                        "   MM   "])

    def cria(L):
        L.parte(tubo([(21.5, 29.3), (24.6, 28.2)], 0.8), "A")
        par(L, elipse(12.3, 30.2, 2.0, 1.0), "A")
        orejas(L, [(9.5, 21.5), (5.8, 12.5), (7.8, 12), (14, 18)], [(9.8, 19.6), (7.4, 14.4), (12, 18.2)])
        cab = elipse(16, 23.5, 8.2, 6.4, n=2.3)
        L.parte(cab, "A", sombra=("B", 1, 2))
        mechon(L, [(14.2, 17.6), (14.6, 14.8), (16, 16.4), (17.4, 14.8), (17.8, 17.6)])
        L.pinta(elipse(16, 27, 3.5, 2.6), "C", solo="AB")
        ojos(L, 10, 21, 3, 3)
        chapas(L, 8, 25, 2, 1)
        L.sello(13, 25, [" KKKK ",
                         "  KK  ",
                         " KMMK ",
                         "  MM  "])
        L.px("B", (12, 19), (13, 19), espejo=True)

    def joven(L):
        t = tubo([(20.5, 29), (25, 28.5), (26.6, 25.2)], 0.8)
        L.parte(t, "A")
        L.pinta({p for p in t if p[1] <= 25}, "F")
        par(L, elipse(10.5, 30.2, 2.2, 1.1), "A")
        cuerpo = elipse(16, 27.5, 5.3, 3.6)
        L.parte(cuerpo, "A", sombra=("B", 1, 1))
        par(L, elipse(13.8, 28.9, 1.6, 2.2), "A")
        orejas(L, [(7.2, 15.5), (3.6, 5.5), (5.6, 5), (12.8, 11)], [(7.6, 13.6), (5.2, 7.4), (10.8, 11.4)])
        cab = elipse(16, 17, 8.8, 6.8, n=2.3)
        L.parte(cab, "A", sombra=("B", 1, 2))
        mechon(L, [(13.6, 11.4), (14.1, 8), (15.3, 9.8), (16, 6.8), (16.7, 9.8), (17.9, 8), (18.4, 11.4)])
        L.pinta(elipse(16, 21, 3.8, 2.9), "C", solo="AB")
        ojos(L, 10, 14, 3, 4)
        chapas(L, 8, 18, 2, 2)
        hocico(L, 18)
        L.px("B", (12, 12), (13, 12), espejo=True)

    def grande(L):
        t = tubo([(21, 28.2), (26, 27.6), (28.8, 24), (28.6, 20.6)], 0.9)
        L.parte(t, "A", sombra=("B", 0, 1))
        L.parte(elipse(28.6, 19.6, 1.4, 1.8), "F")
        par(L, elipse(9.2, 30, 2.8, 1.4), "A", sombra=("B", 0, 1))
        cuerpo = elipse(16, 25.5, 6.8, 5.6)
        L.parte(cuerpo, "A", sombra=("B", 1, 1))
        par(L, elipse(13.3, 27.8, 2.0, 3.3), "A", sombra=("B", 1, 0))
        L.px("K", (13, 30), espejo=True)
        orejas(L, [(5.8, 11.5), (1.4, 1.6), (3.6, 0.8), (12.8, 6.8)], [(6.4, 9.6), (3.4, 3.4), (10.6, 7.2)])
        cab = elipse(16, 13, 9.6, 7.6, n=2.3)
        L.parte(cab, "A", sombra=("B", 1, 2))
        mechon(L, [(12.8, 7.4), (13.2, 3.2), (14.8, 5.2), (16, 1.6), (17.2, 5.2), (18.8, 3.2), (19.2, 7.4)])
        L.pinta(elipse(16, 17.2, 4.4, 3.3), "C", solo="AB")
        L.pinta({p for p in rect(9, 22, 22, 23) if p in cuerpo}, "G")
        L.pinta(rect(15, 24, 16, 25), "H")
        ojos(L, 9, 10, 3, 4)
        chapas(L, 7, 14, 2, 2)
        hocico(L, 14)
        L.px("B", (11, 8), (12, 8), (13, 9), espejo=True)

    return {"clave": "xolo", "nombre": "Xolo", "lema": "Leal hasta el final", "colores": col,
            "formas": [_f(cria), _f(joven), _f(grande)]}


# ------------------------------------------------------------------ jaguar
def jaguar():
    col = {"K": "#5B3612", "A": "#ECB44C", "B": "#CE9034", "C": "#FBEDC8", "D": "#7A4A1E", "E": "#2A1808",
           "W": "#FFFFFF", "P": "#F08D7E", "F": "#D9776A"}

    def roseta(L, x, y, esp_=False):
        L.sello(x, y, [" DD", "DBD", "DD "], espejo=esp_)

    def boca(L, y, ancha=True):
        """y = fila de arriba de la nariz."""
        if ancha:
            L.px("F", (14, y), (15, y), (15, y + 1), espejo=True)
            L.px("K", (14, y + 2), (15, y + 3), espejo=True)
        else:
            L.px("F", (15, y), espejo=True)
            L.px("K", (14, y + 1), (15, y + 2), espejo=True)

    def orejas(L, cx, cy, r):
        par(L, elipse(cx, cy, r, r), "A", sombra=("B", 1, 1))
        pinta2(L, elipse(cx + 0.3, cy + 0.6, r * 0.55, r * 0.55), "F")

    def cria(L):
        c = tubo([(21, 29.5), (25.5, 29.3)], 1.3)
        L.parte(c, "A")
        L.pinta({p for p in c if p[0] >= 25}, "D")
        par(L, elipse(12.5, 30.2, 2.0, 1.0), "C")
        orejas(L, 10, 17.6, 2.5)
        cab = elipse(16, 23.5, 7.6, 6.6, n=2.4)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(16, 27, 3.4, 2.4), "C", solo="AB")
        ojos(L, 10, 22, 3, 3)
        chapas(L, 8, 25, 2, 1)
        boca(L, 25, False)
        L.px("D", (13, 18), (15, 19), (12, 20), espejo=True)

    def joven(L):
        c = tubo([(20, 29.5), (26, 29.5), (27.5, 26)], 1.4)
        L.parte(c, "A", sombra=("B", 0, 1))
        L.pinta({p for p in c if p[1] <= 26 or p[0] in (23,)}, "D")
        cuerpo = elipse(16, 27, 5.8, 4)
        L.parte(cuerpo, "A", sombra=("B", 1, 1))
        L.pinta(elipse(16, 27.5, 3, 3), "C", solo="AB")
        par(L, elipse(10.5, 30.1, 2.3, 1.1), "A")
        par(L, elipse(14, 30.2, 1.8, 1.0), "C")
        orejas(L, 9.4, 10.2, 3.0)
        cab = elipse(16, 16.5, 9, 7.2, n=2.4)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(16, 20.4, 4, 2.8), "C", solo="AB")
        ojos(L, 9, 14, 3, 4)
        chapas(L, 7, 18, 2, 2)
        boca(L, 18)
        L.px("D", (13, 10), (15, 11), (11, 12), (13, 13), espejo=True)
        roseta(L, 21, 26)
        L.px("D", (10, 26))

    def grande(L):
        c = tubo([(21, 29.3), (27.5, 29.3), (29.3, 26), (29, 21.5), (27, 20.5)], 1.5)
        L.parte(c, "A", sombra=("B", 0, 1))
        L.pinta({p for p in c if p[1] <= 22 or (p[1] in (25,) and p[0] > 26) or p[0] in (25,)}, "D")
        cuerpo = elipse(16, 25, 7.6, 6)
        L.parte(cuerpo, "A", sombra=("B", 1, 1))
        L.pinta(elipse(16, 25.5, 3.8, 4.6), "C", solo="AB")
        par(L, elipse(9.5, 29.9, 3.0, 1.5), "A", sombra=("B", 0, 1))
        par(L, elipse(13.6, 30.1, 2.2, 1.3), "C")
        orejas(L, 7, 4.5, 3.9)
        cab = elipse(16, 12, 10.8, 8.4, n=2.4)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(16, 16.5, 5, 3.2), "C", solo="AB")
        ojos(L, 9, 10, 3, 4)
        chapas(L, 6, 14, 2, 2)
        boca(L, 14)
        L.px("D", (13, 4), (15, 5), (11, 6), (13, 7), (15, 8), espejo=True)
        roseta(L, 5, 9, True)
        roseta(L, 9, 22, True)
        L.px("D", (10, 26), (21, 26), (12, 19), (19, 19))

    return {"clave": "jaguar", "nombre": "Jaguar", "lema": "Valiente y sereno", "colores": col,
            "formas": [_f(cria), _f(joven), _f(grande)]}


# ------------------------------------------------------------------ teporingo
def conejo():
    col = {"K": "#4B2E1C", "A": "#B98560", "B": "#99694A", "C": "#F0DFC4", "D": "#E9A0A0", "E": "#24140B",
           "W": "#FFFFFF", "P": "#EE8F8C", "F": "#FBF4E6", "H": "#D2A47E"}

    def orejas(L, cx, cy, rx, ry):
        par(L, elipse(cx, cy, rx, ry, n=2.4), "A", sombra=("B", 1, 0))
        pinta2(L, elipse(cx, cy + 0.4, rx * 0.45, ry * 0.65), "D")

    def cria(L):
        par(L, elipse(12, 30.4, 2.2, 1.0), "A")
        orejas(L, 12.2, 16.4, 2.2, 2.7)
        cab = elipse(16, 24, 7.8, 6.4, n=2.3)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(12, 19.6, 2.2, 0.9), "H", solo="A")
        L.pinta(elipse(16, 26.6, 2.6, 1.9), "C", solo="AB")
        ojos(L, 10, 21, 3, 3)
        chapas(L, 8, 24, 2, 1)
        L.px("D", (15, 25), espejo=True)
        L.px("F", (15, 26), espejo=True)
        L.px("K", (14, 26), (15, 27), espejo=True)
        L.px("C", (10, 26), (11, 27), espejo=True)

    def joven(L):
        par(L, elipse(11, 30.2, 2.7, 1.1), "A")
        cuerpo = elipse(16, 27, 6.8, 4)
        L.parte(cuerpo, "A", sombra=("B", 1, 1))
        L.pinta(elipse(16, 27.6, 3.8, 3), "C", solo="AB")
        orejas(L, 11.6, 9.2, 2.4, 3.7)
        cab = elipse(16, 17, 8.6, 6.8, n=2.3) | elipse(9.6, 19.6, 2.9, 2.9) | esp(elipse(9.6, 19.6, 2.9, 2.9))
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(11.5, 11.8, 2.6, 1.0), "H", solo="A")
        L.pinta(elipse(16, 20.6, 3, 2.3), "C", solo="AB")
        ojos(L, 10, 14, 3, 4)
        chapas(L, 8, 18, 2, 1)
        L.px("D", (15, 19), espejo=True)
        L.px("K", (15, 20), (14, 21), (15, 22), espejo=True)
        L.px("F", (15, 21), espejo=True)
        L.px("C", (9, 20), (10, 20), (10, 22), espejo=True)

    def grande(L):
        par(L, elipse(10, 30.1, 3.5, 1.4), "A", sombra=("B", 0, 1))
        cuerpo = elipse(16, 24.5, 9, 6.5)
        L.parte(cuerpo, "A", sombra=("B", 1, 1))
        L.pinta(elipse(16, 25.6, 5.4, 4.6), "C", solo="AB")
        orejas(L, 10.8, 5.2, 2.8, 4.6)
        cab = elipse(16, 13.5, 9.8, 7.6, n=2.3) | elipse(8.4, 16.6, 3.5, 3.5) | esp(elipse(8.4, 16.6, 3.5, 3.5))
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(11, 7.6, 3, 1.1), "H", solo="A")
        L.pinta(elipse(16, 17, 3.6, 2.7), "C", solo="AB")
        par(L, elipse(11.4, 24.4, 1.8, 1.5), "A")
        L.px("C", (14, 21), (15, 22), (16, 21), (17, 22), (13, 22), (18, 21))
        ojos(L, 9, 10, 3, 4)
        chapas(L, 7, 14, 2, 2)
        L.px("D", (15, 15), (14, 15), espejo=True)
        L.px("D", (15, 16), espejo=True)
        L.px("K", (15, 17), (14, 18), (15, 19), espejo=True)
        L.px("F", (15, 18), espejo=True)
        L.px("C", (8, 17), (9, 17), (10, 17), (9, 19), (10, 19), espejo=True)
        L.px("K", (9, 30), (11, 30), espejo=True)

    return {"clave": "conejo", "nombre": "Teporingo", "lema": "Chiquito pero constante", "colores": col,
            "formas": [_f(cria), _f(joven), _f(grande)]}
