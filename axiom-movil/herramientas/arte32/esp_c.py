"""Segunda pasada: colibrí y xolo redibujados."""
from lienzo import *  # noqa: F401,F403
from esp_a import _f, par, pinta2


# ------------------------------------------------------------------ colibrí
def colibri():
    col = {"K": "#0F4A3C", "A": "#23A56B", "B": "#178058", "C": "#EAF3E2", "D": "#C43D7E", "E": "#0A1F18",
           "W": "#FFFFFF", "P": "#F29A8E", "F": "#E9A13B", "G": "#2C8FB0", "H": "#6FD69A", "I": "#F08CBB",
           "J": "#1D6F8E", "M": "#97D5E6", "N": "#9E2C63"}

    def pico(L, x0, y, largo, base):
        """Pico fino hacia la derecha: nace junto al ojo, dos filas en el arranque y una sola hasta la punta."""
        L.pinta(rect(x0, y, x0 + largo - 1, y), "F")
        L.pinta(rect(x0, y + 1, x0 + base - 1, y + 1), "F")
        L.pinta(rect(x0, y - 1, x0 + base, y - 1), "K", solo="AB")
        L.pinta(rect(x0, y + 2, x0 + base - 1, y + 2), "K", solo="ABCDIN")
        L.pinta({(x0 - 1, y), (x0 - 1, y + 1)}, "K")

    def ala(L, bx, by, tx, ty, a, cx=15.5):
        for lado in (0, 1):
            s = hoja(bx, by, tx, ty, a, base=0.8, en=0.55)
            if lado:
                s = {(int(2 * cx) - 1 - x, y) for (x, y) in s}
            L.parte(s, "G", sombra=("J", 0, 1))
            for (x, y) in s:
                xx = (int(2 * cx) - 1 - x) if lado else x
                if (xx - y) % 3 == 0 and L.en(x, y) == "G" and (x, y - 1) in s and (x, y + 1) in s:
                    L.px("M", (x, y))

    def gola(L, zona):
        L.pinta(zona, "D")
        L.pinta({p for p in zona if (p[0], p[1] + 1) not in zona}, "N")
        L.pinta({p for p in zona if (p[0] + 2 * p[1]) % 5 == 0 and (p[0], p[1] + 1) in zona}, "I")

    def cria(L):
        L.parte(hoja(13, 27.5, 9.0, 30.8, 1.4), "G", sombra=("J", 0, 1))
        cab = elipse(15.5, 23.8, 7.4, 6.6, n=2.2)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(15.5, 28.8, 3.8, 2.2), "C", solo="AB")
        L.pinta(elipse(11.6, 19.2, 2.2, 0.9), "H", solo="A")
        for s in (hoja(9.2, 25.4, 6.0, 29.2, 1.7, base=0.8), {(30 - x, y) for (x, y) in hoja(9.2, 25.4, 6.0, 29.2, 1.7, base=0.8)}):
            L.parte(s, "G", sombra=("J", 0, 1))
        L.parte({(14, 16), (15, 15), (15, 16), (16, 16)}, "A")
        L.px("H", (15, 15))
        ojos(L, 10, 21, 3, 3, xd=18)
        chapas(L, 8, 24, 2, 1, xd=21)
        pico(L, 20, 26, 7, 2)
        L.px("D", (15, 27), (16, 28), (14, 28))
        L.px("F", (12, 31), (13, 31), (17, 31), (18, 31))

    def joven(L):
        L.parte(hoja(13.5, 28, 8.5, 31.4, 1.6), "G", sombra=("J", 0, 1))
        ala(L, 11, 26.5, 3.2, 21.5, 2.6)
        cuerpo = elipse(15.5, 27, 5.2, 3.9)
        L.parte(cuerpo, "A", sombra=("B", 1, 1))
        L.pinta(elipse(15.5, 28.4, 3.4, 2.6), "C", solo="AB")
        cab = elipse(15.5, 16.5, 8.2, 7.2, n=2.1)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(11.5, 11.2, 2.6, 1.0), "H", solo="A")
        gola(L, {p for p in cab | cuerpo if 22 <= p[1] <= 25 and abs(p[0] - 16) < 4.2 - (p[1] - 22) * 0.9})
        ojos(L, 10, 14, 3, 4, xd=18)
        chapas(L, 8, 18, 2, 1, xd=21)
        pico(L, 20, 20, 10, 3)
        L.px("F", (12, 32), (13, 32), (17, 32), (18, 32))

    def grande(L):
        L.parte(hoja(13.5, 27, 7.6, 31.2, 1.8), "G", sombra=("J", 0, 1))
        L.parte(hoja(14.5, 28, 11, 32.2, 1.4), "G", sombra=("J", 0, 1))
        ala(L, 10.5, 23.5, 1.8, 15.0, 3.2)
        cuerpo = elipse(15.5, 25.2, 6.0, 5.5)
        L.parte(cuerpo, "A", sombra=("B", 1, 1))
        L.pinta(elipse(15.5, 27.2, 4, 3.6), "C", solo="AB")
        cab = elipse(15.5, 12, 8.8, 7.9, n=2.1)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(11, 6.6, 3, 1.1), "H", solo="A")
        L.px("H", (8, 9), (8, 10))
        gola(L, {p for p in cab | cuerpo if 17 <= p[1] <= 23 and abs(p[0] - 16) < 6 - max(0, p[1] - 19) * 1.2})
        L.pinta({p for p in borde(cab) if p[1] >= 19 and 11 <= p[0] <= 20}, "N")
        ojos(L, 10, 9, 3, 4, xd=18)
        chapas(L, 8, 13, 2, 2, xd=21)
        pico(L, 20, 15, 12, 4)
        L.px("F", (12, 32), (13, 32), (17, 32), (18, 32))

    return {"clave": "colibri", "nombre": "Colibrí", "lema": "Ligero, veloz y alegre", "colores": col,
            "formas": [_f(cria), _f(joven), _f(grande)]}


# ------------------------------------------------------------------ xolo
def xolo():
    col = {"K": "#22262E", "A": "#6B7483", "B": "#525A68", "C": "#A3ABB6", "D": "#E2A19C", "E": "#0E1014",
           "W": "#FFFFFF", "P": "#E88C90", "F": "#EFE6CF", "G": "#C9694A", "H": "#F2C24F", "M": "#E9707C",
           "N": "#CFC3A4", "I": "#878F9B"}

    def orejas(L, bx, by, tx, ty, r0, r1, lados=(0, 1)):
        """Orejas de murciélago: grandes, abiertas hacia afuera y de punta redonda."""
        for lado in lados:
            s = gotaf(bx, by, tx, ty, r0, r1)
            d = gotaf(bx + (tx - bx) * 0.1, by + (ty - by) * 0.1, tx + (bx - tx) * 0.12, ty + (by - ty) * 0.12, r0 * 0.5, r1 * 0.45)
            if lado:
                s, d = esp(s), esp(d)
            L.parte(s, "A", sombra=("B", 1, 0))
            L.pinta(d, "D", solo="AB")

    def mechon(L, pts):
        s = L.parte(poli(pts), "F")
        L.pinta({p for p in s if (p[0] + 1, p[1]) not in s}, "N")

    def hocico(L, cy, rx, ry, lengua=True):
        """Hocico saliente: parte clara con su contorno, nariz grande arriba y lengua."""
        s = elipse(16, cy, rx, ry)
        L.parte(s, "C", sombra=("I", 1, 1))
        y = min(p[1] for p in s)
        L.px("K", (14, y), (15, y), (14, y + 1), (15, y + 1), (15, y + 2), espejo=True)
        L.px("I", (15, y))
        L.px("K", (13, y + 3), (14, y + 4), espejo=True)
        if lengua:
            L.px("M", (15, y + 4), (15, y + 5), espejo=True)
            L.px("K", (15, y + 3), espejo=True)
        else:
            L.px("K", (15, y + 4), espejo=True)

    def cria(L):
        L.parte(tubo([(21.5, 29.6), (24.8, 28.4)], 0.8), "A")
        par(L, elipse(11.6, 30.3, 2.1, 1.0), "A")
        orejas(L, 10.8, 19.5, 6.8, 12.8, 2.7, 1.4, lados=(0,))
        L.parte(gotaf(21.2, 19.5, 23.6, 16.4, 2.7, 2.2), "A", sombra=("B", 1, 0))
        L.parte(poli([(21.4, 14.6), (27.4, 15.4), (27, 19.4), (23.6, 17.2)]), "B")
        cab = elipse(16, 22.8, 7.9, 6.2, n=2.2)
        L.parte(cab, "A", sombra=("B", 1, 2))
        mechon(L, [(14.6, 17.2), (15, 14.6), (16, 16), (17, 14.2), (17.4, 17.2)])
        ojos(L, 10, 20, 3, 3)
        chapas(L, 8, 23, 2, 1)
        s = elipse(16, 27.2, 3.9, 3.1)
        L.parte(s, "C", sombra=("I", 1, 1))
        L.px("K", (14, 25), (15, 25), (15, 26), espejo=True)
        L.px("K", (14, 27), espejo=True)
        L.px("M", (15, 27), (15, 28), espejo=True)
        L.px("B", (13, 18), espejo=True)

    def joven(L):
        t = tubo([(20.5, 29), (25, 28.5), (26.8, 25.2)], 0.8)
        L.parte(t, "A")
        L.pinta({p for p in t if p[1] <= 25}, "F")
        par(L, elipse(10.8, 30.3, 2.2, 1.1), "A")
        cuerpo = elipse(16, 27.4, 5.2, 3.8)
        L.parte(cuerpo, "A", sombra=("B", 1, 1))
        par(L, elipse(13.8, 29, 1.6, 2.2), "A")
        orejas(L, 9.8, 12.6, 5.4, 6.6, 2.9, 1.4)
        cab = elipse(16, 16.2, 8.7, 6.8, n=2.2)
        L.parte(cab, "A", sombra=("B", 1, 2))
        mechon(L, [(14.2, 10.6), (14.6, 7.4), (15.6, 9.2), (16.2, 6.2), (17, 9.2), (17.8, 7.6), (18, 10.6)])
        ojos(L, 10, 13, 3, 4)
        chapas(L, 8, 17, 2, 2)
        hocico(L, 21.2, 4.3, 3.4)
        L.px("B", (13, 11), (14, 12), espejo=True)

    def grande(L):
        t = tubo([(21, 28.2), (26, 27.6), (28.8, 24), (28.6, 20.6)], 0.9)
        L.parte(t, "A", sombra=("B", 0, 1))
        L.parte(elipse(28.6, 19.6, 1.4, 1.8), "F")
        par(L, elipse(9.4, 30, 2.8, 1.4), "A", sombra=("B", 0, 1))
        cuerpo = elipse(16, 25.5, 6.6, 5.7)
        L.parte(cuerpo, "A", sombra=("B", 1, 1))
        par(L, elipse(13.3, 27.8, 2.0, 3.3), "A", sombra=("B", 1, 0))
        L.px("K", (13, 30), espejo=True)
        orejas(L, 9, 8.6, 3.4, 2.4, 3.3, 1.6)
        cab = elipse(16, 12.5, 8.9, 7.2, n=2.2)
        L.parte(cab, "A", sombra=("B", 1, 2))
        mechon(L, [(14.4, 6.4), (14.0, 2.6), (15.6, 4.8), (16.6, 0.8), (17.1, 4.8), (18.6, 3.0), (17.8, 6.4)])
        L.pinta({p for p in rect(9, 22, 22, 23) if p in cuerpo}, "G")
        L.pinta({p for p in rect(9, 23, 22, 23) if p in cuerpo and L.en(*p) == "G" and p[0] > 17}, "G")
        ojos(L, 10, 9, 3, 4)
        chapas(L, 8, 13, 2, 2)
        hocico(L, 17.9, 4.9, 3.9)
        L.pinta(rect(15, 24, 16, 25), "H")
        L.px("K", (15, 26), (16, 26), (14, 25), (17, 25))
        L.px("B", (11, 6), (12, 6), (13, 7), (14, 8), espejo=True)
        L.px("B", (15, 10), espejo=True)

    return {"clave": "xolo", "nombre": "Xolo", "lema": "Leal hasta el final", "colores": col,
            "formas": [_f(cria), _f(joven), _f(grande)]}
