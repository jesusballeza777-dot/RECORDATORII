"""Tlacuache, tortuga, tecolote, monarca y nopal en 32×32. Arte original."""
import math

from lienzo import *  # noqa: F401,F403
from esp_a import _f, par, pinta2


# ------------------------------------------------------------------ tlacuache
def tlacuache():
    col = {"K": "#33393E", "A": "#EFEBE3", "B": "#D6D1C7", "C": "#FAF8F3", "D": "#E896A4", "E": "#15181A",
           "W": "#FFFFFF", "P": "#F2A0A8", "F": "#9DA4AA", "G": "#737B82", "H": "#C96F82"}

    def cola(L, pts, r):
        t = tubo(pts, r)
        L.parte(t, "D")
        L.pinta({p for p in t if (p[0] + 2 * p[1]) % 4 == 0}, "H")

    def orejas(L, cx, cy, r):
        par(L, elipse(cx, cy, r, r * 1.05), "G")
        pinta2(L, elipse(cx + 0.3, cy + 0.5, r * 0.5, r * 0.55), "D")

    def cabeza(L, cx_e, ry_e, rx_e, y_hombro, y_punta, medio_hombro, y_ojo, h_ojo):
        s = elipse(16, cx_e, rx_e, ry_e, n=2.2) | poli([(16 - medio_hombro, y_hombro), (16 + medio_hombro, y_hombro),
                                                      (18.6, y_punta), (13.4, y_punta)])
        L.parte(s, "A", sombra=("B", 1, 2))
        return s

    def nariz(L, y):
        """y = fila de arriba de la nariz."""
        L.px("D", (14, y), (15, y), espejo=True)
        L.px("H", (15, y + 1), espejo=True)
        L.px("K", (14, y + 2), (15, y + 3), espejo=True)

    def cria(L):
        cola(L, [(21, 29.6), (24.6, 29.9), (26.2, 27.8), (24.8, 26.2)], 0.8)
        cuerpo = elipse(16, 27, 6.6, 3.7)
        L.parte(cuerpo, "F", sombra=("G", 1, 1))
        par(L, elipse(10.8, 30.6, 1.9, 0.9), "D")
        orejas(L, 9.6, 16.2, 2.7)
        s = elipse(16, 21, 7.6, 4.9, n=2.2) | poli([(10, 22), (22, 22), (18, 29.5), (14, 29.5)])
        L.parte(s, "A", sombra=("B", 1, 2))
        L.pinta({p for p in s if p[1] <= 17} | poli([(13, 16), (19, 16), (16, 20)]), "F", solo="AB")
        pinta2(L, {p for p in elipse(11, 19.8, 2.6, 2.4) if p[1] <= 21}, "G", solo="ABF")
        L.pinta(rect(15, 21, 16, 24), "C", solo="A")
        ojos(L, 10, 19, 3, 3)
        chapas(L, 8, 22, 2, 1)
        nariz(L, 25)

    def joven(L):
        cola(L, [(20.5, 29.6), (25, 30), (27.8, 28), (27.8, 25), (25.8, 24.2), (24.8, 26)], 0.9)
        cuerpo = elipse(16, 27, 6.2, 4)
        L.parte(cuerpo, "F", sombra=("G", 1, 1))
        L.pinta(elipse(16, 28, 3.2, 2.8), "A", solo="FG")
        par(L, elipse(10.8, 30.4, 2.2, 1.0), "D")
        orejas(L, 8.2, 8.6, 3.1)
        s = elipse(16, 14.5, 8.8, 5.7, n=2.2) | poli([(9, 15.5), (23, 15.5), (18.3, 24.5), (13.7, 24.5)])
        L.parte(s, "A", sombra=("B", 1, 2))
        L.pinta({p for p in s if p[1] <= 10} | poli([(12.5, 9), (19.5, 9), (16, 13.5)]), "F", solo="AB")
        pinta2(L, {p for p in elipse(10.6, 13.2, 3, 2.8) if p[1] <= 15}, "G", solo="ABF")
        par(L, elipse(12.6, 25.6, 1.4, 1.1), "D")
        L.pinta(rect(15, 15, 16, 19), "C", solo="A")
        ojos(L, 10, 12, 3, 4)
        chapas(L, 8, 16, 2, 1)
        nariz(L, 20)

    def grande(L):
        cola(L, [(21, 29.2), (26.5, 29.8), (29.8, 27.5), (30, 23.8), (27.8, 22), (25.8, 23.8), (27.3, 25.6)], 1.0)
        cuerpo = elipse(16, 25.5, 7.8, 5.6)
        L.parte(cuerpo, "F", sombra=("G", 1, 1))
        L.pinta(elipse(16, 27, 4.2, 3.6), "A", solo="FG")
        par(L, elipse(10, 30.2, 2.9, 1.2), "D")
        orejas(L, 6.6, 4.8, 3.9)
        s = elipse(16, 11.5, 10.4, 6.9, n=2.2) | poli([(7.5, 13), (24.5, 13), (18.6, 22.5), (13.4, 22.5)])
        L.parte(s, "A", sombra=("B", 1, 2))
        L.pinta({p for p in s if p[1] <= 6} | poli([(11.5, 5), (20.5, 5), (16, 10.5)]), "F", solo="AB")
        pinta2(L, {p for p in elipse(9.6, 10.2, 3.6, 3.2) if p[1] <= 12}, "G", solo="ABF")
        par(L, elipse(12.2, 24.4, 1.7, 1.3), "D")
        L.pinta(rect(15, 12, 16, 17), "C", solo="A")
        L.pinta(elipse(16, 27.4, 2.6, 2.2), "C", solo="A")
        ojos(L, 9, 9, 3, 4)
        chapas(L, 7, 13, 2, 2)
        nariz(L, 18)
        L.px("K", (9, 30), (11, 30), espejo=True)

    return {"clave": "tlacuache", "nombre": "Tlacuache", "lema": "Ingenioso y sin prisa", "colores": col,
            "formas": [_f(cria), _f(joven), _f(grande)]}


# ------------------------------------------------------------------ tortuga
def tortuga():
    col = {"K": "#2A5A4C", "A": "#CFE0A0", "B": "#A9C47A", "C": "#F1F3CF", "D": "#45A98A", "E": "#14241D",
           "W": "#FFFFFF", "P": "#F09C8C", "F": "#24705F", "G": "#8FDDB9", "H": "#E4D592", "I": "#3A9379"}

    def caparazon(L, cx, cy, rx, ry, y_corte, hx, hy, hrx, hry, largo):
        s = {p for p in elipse(cx, cy, rx, ry) if p[1] <= y_corte}
        L.parte(s, "D", sombra=("I", 2, 1))
        L.pinta({p for p in s if p[1] >= y_corte - 1}, "H")
        L.pinta({p for p in s if p[1] == y_corte and p[0] % 3 == 0}, "F")
        v = [(hx - hrx / 2, hy - hry), (hx + hrx / 2, hy - hry), (hx + hrx, hy), (hx + hrx / 2, hy + hry),
             (hx - hrx / 2, hy + hry), (hx - hrx, hy)]
        vi = [(round(x), round(y)) for x, y in v]
        lineas = camino(*vi, vi[0])
        for (x, y) in v:
            d = math.hypot(x - hx, y - hy)
            lineas |= linea(round(x), round(y), round(x + (x - hx) / d * largo), round(y + (y - hy) / d * largo))
        L.pinta(lineas, "F", solo="DI")
        L.pinta({(vi[0][0] + 1, vi[0][1] + 1), (vi[0][0] + 2, vi[0][1] + 1), (vi[0][0] + 1, vi[0][1] + 2)}, "G", solo="D")
        return s

    def cria(L):
        L.parte(poli([(24.5, 26.5), (27.6, 28.6), (24, 29)]), "A")
        par_patas = (elipse(14.5, 29.6, 2.0, 1.5), elipse(22.5, 29.6, 2.0, 1.5))
        for s in par_patas:
            L.parte(s, "A", sombra=("B", 1, 1))
        L.parte(elipse(19, 27.6, 6, 1.5), "C")
        s = caparazon(L, 19.5, 24.2, 6.6, 6.8, 27, 20, 22, 2.6, 2.4, 3)
        L.px("G", (17, 19), (18, 19), (16, 20))
        cab = elipse(11.5, 23.6, 5.6, 5.2, n=2.3)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(9.4, 20, 1.6, 0.8), "C", solo="A")
        ojos(L, 8, 22, 2, 3, xd=13)
        chapas(L, 6, 25, 2, 1, xd=15)
        L.px("K", (10, 25), (11, 26), (12, 25))

    def joven(L):
        L.parte(poli([(26.5, 24.5), (30.2, 27), (26, 27.5)]), "A")
        for s in (elipse(13.8, 28.6, 2.6, 2.6), elipse(23.4, 28.6, 2.6, 2.6)):
            L.parte(s, "A", sombra=("B", 1, 1))
        L.parte(elipse(18.5, 26, 8, 1.8), "C")
        caparazon(L, 19, 19.5, 9.2, 9.8, 25, 20, 16.5, 3.6, 3.4, 4)
        L.px("G", (14, 13), (15, 12), (16, 12), (13, 14), (24, 13), (25, 14))
        cab = elipse(9.5, 20.5, 6.3, 5.9, n=2.3)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(7, 16.4, 1.9, 0.8), "C", solo="A")
        ojos(L, 6, 18, 2, 4, xd=11)
        chapas(L, 4, 22, 2, 1, xd=13)
        L.px("K", (8, 22), (9, 23), (10, 22))
        L.px("C", (12, 30), (14, 30), (22, 30), (24, 30))

    def grande(L):
        L.parte(poli([(28.5, 21), (32.2, 24.4), (28, 25)]), "A", sombra=("B", 0, 1))
        for s in (elipse(13.6, 27, 3.1, 3.9), elipse(24.6, 27, 3.1, 3.9)):
            L.parte(s, "A", sombra=("B", 1, 1))
        L.parte(elipse(19, 23.6, 10, 2.3), "C")
        caparazon(L, 19.5, 15.2, 11.3, 11.8, 22, 20.5, 12.5, 4.6, 4.4, 5)
        L.px("G", (13, 7), (14, 6), (15, 6), (12, 8), (26, 7), (27, 8), (10, 12), (29, 14), (13, 19), (14, 19))
        cab = elipse(8.2, 17.5, 7, 6.6, n=2.3)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(5.6, 12.8, 2.2, 0.9), "C", solo="A")
        ojos(L, 3, 15, 3, 4, xd=10)
        chapas(L, 1, 19, 2, 2, xd=13)
        L.px("K", (6, 20), (7, 21), (8, 21), (9, 20))
        L.px("C", (12, 30), (14, 30), (23, 30), (25, 30))

    return {"clave": "tortuga", "nombre": "Tortuga", "lema": "Paso a paso se llega", "colores": col,
            "formas": [_f(cria), _f(joven), _f(grande)]}


# ------------------------------------------------------------------ tecolote
def tecolote():
    col = {"K": "#4A3016", "A": "#B5853C", "B": "#8E6229", "C": "#F6E7C3", "D": "#E8923A", "E": "#20140A",
           "W": "#FFFFFF", "P": "#E98B7B", "F": "#6E4A1F", "G": "#DDBE85", "M": "#B9691F"}

    def plumitas(L, zona, paso_x=6, paso_y=3, y0=0, x0=0):
        """Plumas del pecho: arquitos «U» en tresbolillo, bien separados."""
        for (x, y) in zona:
            fila = (y - y0) // paso_y
            if (y - y0) % paso_y == 0 and (x - x0 + 3 * (fila % 2)) % paso_x == 0:
                v = {(x, y), (x + 1, y + 1), (x + 2, y + 1), (x + 3, y)}
                if all(p in zona for p in v):
                    L.pinta(v, "G")

    def pico(L, y):
        L.px("D", (15, y), (15, y + 1), espejo=True)
        L.px("M", (16, y + 1))
        L.px("K", (15, y + 2), espejo=True)

    def patas(L, y):
        for x0 in (11, 18):
            L.px("D", (x0, y), (x0 + 1, y), (x0 + 2, y))

    def alas(L, cuerpo, cx, cy, rx, ry):
        for s in (elipse(cx, cy, rx, ry), esp(elipse(cx, cy, rx, ry))):
            a = {p for p in s if p in cuerpo}
            L.pinta(a, "B")
            L.pinta({p for p in a if (p[1] - int(cy)) % 3 == 0 and p[1] > cy - ry + 2}, "F")
            L.pinta({p for p in borde(a) if p in cuerpo}, "K")

    def cria(L):
        par(L, poli([(10.5, 18.8), (9.4, 14.6), (13.8, 17.2)]), "A")
        cuerpo = elipse(16, 23.4, 7.7, 6.9, n=2.3)
        L.parte(cuerpo, "A", sombra=("B", 1, 2))
        L.pinta(elipse(16, 27.8, 4.2, 2.6), "C", solo="AB")
        pinta2(L, elipse(12.4, 22.4, 3.6, 3.4), "C", solo="AB")
        L.px("G", (14, 28), (15, 29), (16, 28), (17, 27), (18, 28), (19, 27))
        ojos(L, 11, 21, 3, 3)
        chapas(L, 9, 24, 2, 1)
        L.px("D", (15, 23), (15, 24), espejo=True)
        L.px("K", (15, 25), espejo=True)
        L.px("F", (12, 18), (13, 19), (14, 20), espejo=True)
        patas(L, 31)

    def joven(L):
        par(L, poli([(8.6, 13), (6.6, 6.4), (13.2, 10.4)]), "A", sombra=("F", -1, 0))
        cuerpo = elipse(16, 19.5, 9.1, 10.7, n=2.4)
        L.parte(cuerpo, "A", sombra=("B", 1, 2))
        alas(L, cuerpo, 7.4, 23.4, 2.9, 5.6)
        pecho = {p for p in elipse(16, 25, 5.4, 5.2) if p in cuerpo}
        L.pinta(pecho, "C", solo="AB")
        plumitas(L, {p for p in pecho if L.en(*p) == "C"}, y0=21, x0=14)
        pinta2(L, elipse(11.7, 15.8, 4.3, 4.2), "C", solo="AB")
        pinta2(L, camino((15, 14), (12, 11), (8, 10)), "F")
        ojos(L, 10, 14, 3, 4)
        chapas(L, 8, 18, 2, 1)
        pico(L, 17)
        patas(L, 31)

    def grande(L):
        par(L, poli([(6.6, 9.4), (4.0, 0.8), (12.8, 5.2)]), "A", sombra=("F", -1, 0))
        cuerpo = elipse(16, 17, 11.1, 13.3, n=2.4)
        L.parte(cuerpo, "A", sombra=("B", 1, 2))
        alas(L, cuerpo, 5.8, 21.5, 3.7, 7.6)
        pecho = {p for p in elipse(16, 23.4, 6.8, 6.8) if p in cuerpo}
        L.pinta(pecho, "C", solo="AB")
        plumitas(L, {p for p in pecho if L.en(*p) == "C"}, y0=18, x0=14)
        pinta2(L, elipse(10.8, 12.2, 5.1, 4.9), "C", solo="AB")
        pinta2(L, camino((15, 11), (12, 8), (9, 6), (6, 5)) | camino((15, 10), (12, 7), (9, 5)), "F")
        ojos(L, 9, 10, 3, 4)
        chapas(L, 7, 14, 2, 2)
        pico(L, 13)
        patas(L, 31)

    return {"clave": "tecolote", "nombre": "Tecolote", "lema": "Atento y sabio", "colores": col,
            "formas": [_f(cria), _f(joven), _f(grande)]}


# ------------------------------------------------------------------ monarca
def monarca():
    col = {"K": "#4A2A12", "A": "#F7DC7A", "B": "#E3BE55", "C": "#FBF7EC", "D": "#EE8A2E", "E": "#1C1410",
           "W": "#FFFFFF", "P": "#F28C7A", "F": "#2E2420", "G": "#F9B45A"}

    def ala(L, s, rx, ry, destinos, claro):
        for lado in (0, 1):
            t = esp(s) if lado else s
            t = L.parte(t, "F")
            d1 = {p for p in t if all(q in t for q in vec4(p))}
            d2 = {p for p in d1 if all(q in d1 for q in vec4(p))}
            L.pinta(d2, "D")
            r0 = (31 - rx) if lado else rx
            L.pinta({p for p in d2 if math.hypot(p[0] - r0, p[1] - ry) < claro}, "G")
            for (tx, ty) in destinos:
                tx = (31 - tx) if lado else tx
                L.pinta(linea(int(r0), int(ry), tx, ty), "F", solo="DG")
            anillo = d1 - d2
            L.pinta({p for p in anillo if (p[0] + p[1]) % 2 == 0}, "C")

    def antenas(L, pts):
        pinta2(L, camino(*pts), "K")
        x, y = pts[-1]
        pinta2(L, {(x, y), (x - 1, y), (x, y - 1), (x - 1, y - 1)}, "K")

    def rayas(L, s, y0):
        L.pinta({p for p in s if (p[1] - y0) % 3 == 0}, "F")
        L.pinta({p for p in s if (p[1] - y0) % 3 == 1}, "C")

    def cria(L):
        for (cx, cy, r) in ((24.4, 27.7, 2.4), (21.2, 26.9, 3.2), (17.6, 26.2, 3.8)):
            s = L.parte(elipse(cx, cy, r, r), "A", sombra=("B", 1, 1))
            L.pinta({p for p in s if p[0] == int(cx)}, "F")
            L.pinta({p for p in s if p[0] == int(cx) + 1}, "C")
        L.px("K", (17, 31), (21, 31), (24, 31))
        L.pinta(camino((9, 18), (8, 15), (7, 14)) | camino((15, 18), (16, 15), (17, 14)), "K")
        L.px("K", (6, 14), (6, 13), (7, 13), (18, 14), (18, 13), (17, 13))
        cab = elipse(12, 23.6, 6.6, 6.2, n=2.2)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(9.6, 19.4, 1.9, 0.8), "C", solo="A")
        ojos(L, 8, 21, 2, 3, xd=14)
        chapas(L, 6, 24, 2, 1, xd=16)
        L.px("K", (10, 25), (11, 26), (12, 26), (13, 25))

    def joven(L):
        ala(L, elipse(8.6, 15.4, 5.9, 5.5), 14, 17, [(4, 12), (3, 16), (6, 20), (9, 11)], 4.5)
        ala(L, elipse(10, 24.6, 4.5, 4.3), 14, 23, [(6, 24), (8, 28), (11, 28)], 3.5)
        cuerpo = L.parte(elipse(16, 25, 3, 5.8), "A")
        rayas(L, cuerpo, 21)
        antenas(L, [(13, 10), (11, 7), (10, 5)])
        cab = elipse(16, 14.5, 6.2, 5.4)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(13.6, 10.8, 1.8, 0.8), "C", solo="A")
        ojos(L, 12, 12, 2, 4)
        chapas(L, 10, 16, 2, 1)
        L.px("K", (14, 17), (15, 18), espejo=True)

    def grande(L):
        ala(L, elipse(7.8, 9.8, 7.1, 8.5), 14, 14, [(2, 6), (1, 11), (4, 16), (6, 2), (10, 2), (9, 17)], 6)
        ala(L, elipse(8.9, 23, 6.1, 6.5), 14, 20, [(3, 22), (5, 27), (9, 29), (12, 28)], 4.5)
        cuerpo = L.parte(elipse(16, 22.5, 3.1, 8.1), "A")
        rayas(L, cuerpo, 15)
        antenas(L, [(13, 5), (11, 2), (10, 1)])
        cab = elipse(16, 9.5, 6.2, 5.6)
        L.parte(cab, "A", sombra=("B", 1, 2))
        L.pinta(elipse(13.4, 5.6, 2, 0.8), "C", solo="A")
        ojos(L, 12, 7, 2, 4)
        chapas(L, 10, 11, 2, 1)
        L.px("K", (14, 12), (15, 13), espejo=True)

    return {"clave": "monarca", "nombre": "Monarca", "lema": "Cambia y vuela lejos", "colores": col,
            "formas": [_f(cria), _f(joven), _f(grande)]}


# ------------------------------------------------------------------ nopal
def nopal():
    col = {"K": "#2F5224", "A": "#86BA5E", "B": "#669A47", "C": "#B4D98A", "D": "#D5473F", "E": "#16240F",
           "W": "#FFFFFF", "P": "#F08E7E", "F": "#F4C542", "G": "#F3EBC5", "H": "#F08A3C", "I": "#A52F3A"}

    def penca(L, cx, cy, rx, ry, n=2.0, puas=()):
        s = L.parte(elipse(cx, cy, rx, ry, n=n), "A", sombra=("B", 1, 2), luz=("C", 1, 1))
        for ang in puas:
            x = cx + (rx + 1.4) * math.cos(math.radians(ang))
            y = cy - (ry + 1.4) * math.sin(math.radians(ang))
            p = (int(math.floor(x)), int(math.floor(y)))
            if L.en(*p) == ".":
                L.px("K", p)
        return s

    def espinas(L, pts):
        for (x, y) in pts:
            if L.en(x, y) in "AB":
                L.px("G", (x, y))
                if L.en(x + 1, y + 1) == "A":
                    L.px("B", (x + 1, y + 1))

    def flor(L, x, y):
        """Flor amarilla de 5×4 con centro naranja; (x, y) es su esquina de arriba a la izquierda."""
        s = {(x + 1, y), (x + 3, y), (x, y + 1), (x + 1, y + 1), (x + 2, y + 1), (x + 3, y + 1), (x + 4, y + 1),
             (x + 1, y + 2), (x + 2, y + 2), (x + 3, y + 2), (x + 2, y + 3)}
        L.parte(s, "F")
        L.px("H", (x + 2, y + 1), (x + 2, y + 2))

    def tuna(L, cx, cy, rx=1.6, ry=2.1):
        L.parte(elipse(cx, cy, rx, ry), "D", sombra=("I", 1, 1))

    def cria(L):
        par(L, elipse(13, 30.4, 1.9, 1.0), "A")
        flor(L, 15, 14)
        penca(L, 16, 24, 6.9, 6.1, n=2.2, puas=(150, 30))
        espinas(L, [(12, 19), (16, 20), (20, 19), (10, 27), (14, 28), (18, 28), (22, 26)])
        ojos(L, 11, 22, 3, 3)
        chapas(L, 9, 25, 2, 1)
        L.px("K", (14, 25), (15, 26), espejo=True)

    def joven(L):
        par(L, elipse(13, 30.4, 2.1, 1.0), "A")
        tuna(L, 8.4, 10.6, 1.4, 1.7)
        flor(L, 21, 5)
        penca(L, 22.8, 13.4, 3.9, 4.7, puas=(60, 10, 120))
        penca(L, 8.6, 14.4, 2.6, 3.0, puas=(160,))
        penca(L, 16, 22, 7.7, 8.1, n=2.2, puas=(178, 215, 0, 325))
        espinas(L, [(22, 11), (24, 14), (21, 15), (8, 14), (12, 16), (16, 17), (20, 17), (10, 26), (13, 28), (18, 28),
                    (22, 26), (23, 21), (9, 21)])
        ojos(L, 10, 19, 3, 4)
        chapas(L, 8, 23, 2, 2)
        L.px("K", (14, 24), (15, 25), espejo=True)

    def grande(L):
        par(L, elipse(12.5, 29.9, 2.3, 1.0), "A")
        tuna(L, 21.4, 2.6)
        tuna(L, 26.4, 3.4)
        flor(L, 2, 5)
        penca(L, 24, 9.2, 5.2, 6.2, puas=(20, 340, 60, 120))
        penca(L, 4.6, 13.6, 3.5, 4.7, puas=(110, 170, 215))
        tuna(L, 12.4, 8.4, 1.5, 1.9)
        penca(L, 16, 20, 9.9, 10.1, n=2.2, puas=(150, 200, 225, 0, 340, 315))
        espinas(L, [(4, 12), (5, 15), (23, 6), (26, 9), (22, 11), (25, 13), (11, 13), (16, 12), (20, 14),
                    (8, 24), (11, 27), (15, 28), (20, 27), (23, 24), (25, 19), (7, 19), (16, 15)])
        ojos(L, 9, 17, 3, 4)
        chapas(L, 7, 21, 2, 2)
        L.px("K", (13, 22), (14, 23), (15, 23), espejo=True)

    return {"clave": "nopal", "nombre": "Nopal", "lema": "Firme, con flor y fruto", "colores": col,
            "formas": [_f(cria), _f(joven), _f(grande)]}
