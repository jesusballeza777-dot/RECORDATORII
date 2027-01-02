"""Herramientas de dibujo de cuadritos para Nemi, al doble de definición (64×64 y 32×32).

Misma interfaz que herramientas/arte32/lienzo.py, para volver a dibujar las mismas especies sin tocar su código:
las medidas siguen en «unidades» de la rejilla vieja (32), pero cada unidad son S cuadritos finos. Un cuadrito fino
se nombra por su esquina en unidades: (14, 25), (14.5, 25), (14, 25.5)… Las curvas (elipses, polígonos, tubos) se
calculan directo en la rejilla fina, así que salen más redondas; el contorno mide un cuadrito fino.
"""
import math

S = 2
N = 32
H = 1.0 / S


def _r(v):
    """Al cuadrito fino más cercano."""
    return round(v * S) / S


def _rejilla(lado):
    return [i / S for i in range(-6 * S, (lado + 6) * S)]


def elipse(cx, cy, rx, ry, n=2.0, lado=N):
    s = set()
    ejes = _rejilla(lado)
    for y in ejes:
        dy = abs((y + H / 2 - cy) / ry)
        if dy > 1:
            continue
        for x in ejes:
            dx = abs((x + H / 2 - cx) / rx)
            if dx <= 1 and dx ** n + dy ** n <= 1.0:
                s.add((x, y))
    return s


def rect(x0, y0, x1, y1):
    return {(i / S, j / S) for i in range(int(round(x0 * S)), int(round((x1 + 1) * S))) for j in range(int(round(y0 * S)), int(round((y1 + 1) * S)))}


def poli(pts, lado=N):
    s = set()
    n = len(pts)
    ejes = _rejilla(lado)
    for y in ejes:
        for x in ejes:
            px, py = x + H / 2, y + H / 2
            d = False
            j = n - 1
            for i in range(n):
                xi, yi = pts[i]
                xj, yj = pts[j]
                if (yi > py) != (yj > py) and px < (xj - xi) * (py - yi) / (yj - yi) + xi:
                    d = not d
                j = i
            if d:
                s.add((x, y))
    return s


def linea(x0, y0, x1, y1):
    """Una línea del grueso de una unidad (dos cuadritos finos), de centro a centro, con las puntas redondas."""
    ax, ay, bx, by = x0 + 0.5, y0 + 0.5, x1 + 0.5, y1 + 0.5
    s = set()
    dx, dy = bx - ax, by - ay
    l2 = dx * dx + dy * dy
    for j in range(int((min(ay, by) - 1) * S), int((max(ay, by) + 1) * S) + 1):
        for i in range(int((min(ax, bx) - 1) * S), int((max(ax, bx) + 1) * S) + 1):
            px, py = i / S + H / 2, j / S + H / 2
            t = 0 if l2 == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / l2))
            if math.hypot(px - ax - t * dx, py - ay - t * dy) <= 0.5:
                s.add((i / S, j / S))
    return s


def camino(*pts):
    s = set()
    for a, b in zip(pts, pts[1:]):
        s |= linea(a[0], a[1], b[0], b[1])
    return s


def esp(s, lado=N):
    return {(lado - H - x, y) for x, y in s}


def mov(s, dx, dy):
    return {(_r(x + dx), _r(y + dy)) for x, y in s}


def vec4(p):
    x, y = p
    return ((x + H, y), (x - H, y), (x, y + H), (x, y - H))


def borde(s):
    return {q for p in s for q in vec4(p)} - s


def orilla(s):
    return {p for p in s if any(q not in s for q in vec4(p))}


def _bloque(p):
    """Un cuadrito dicho con enteros es una unidad entera: sus S×S cuadritos finos."""
    x, y = p
    if isinstance(x, int) and isinstance(y, int):
        return [(x + i / S, y + j / S) for i in range(S) for j in range(S)]
    return [(_r(x), _r(y))]


class _Mapa(dict):
    """El lienzo: escribir con enteros llena la unidad completa; con medios, un solo cuadrito fino."""

    def __setitem__(self, p, v):
        for q in _bloque(p):
            dict.__setitem__(self, q, v)

    def pop(self, p, *resto):
        ultimo = None
        for q in _bloque(p):
            ultimo = dict.pop(self, q, None)
        return ultimo


def doble(filas, vacio=" "):
    """Scale2x/EPX para un sello de letras: duplica redondeando las esquinas de las escaleras."""
    alto = len(filas)
    ancho = max(len(f) for f in filas)
    g = [f.ljust(ancho, vacio) for f in filas]

    def en(x, y):
        return g[y][x] if 0 <= y < alto and 0 <= x < ancho else vacio

    salida = []
    for y in range(alto):
        r0, r1 = [], []
        for x in range(ancho):
            p, a, b, c, d = en(x, y), en(x, y - 1), en(x + 1, y), en(x - 1, y), en(x, y + 1)
            r0.append(a if c == a and c != d and a != b else p)
            r0.append(b if a == b and a != c and b != d else p)
            r1.append(c if d == c and d != b and c != a else p)
            r1.append(d if b == d and b != a and d != c else p)
        salida.append("".join(r0))
        salida.append("".join(r1))
    return salida


class Lienzo:
    def __init__(self, lado=N):
        self.lado = lado
        self.m = _Mapa()

    def ok(self, p):
        return -6 <= p[0] < self.lado + 6 and -6 <= p[1] < self.lado + 6

    def centrar(self, piso=True):
        xs = [x for x, _ in self.m]
        ys = [y for _, y in self.m]
        c = (min(xs) + max(xs)) / 2
        dx = _r((self.lado - H) / 2 - c - 0.01)
        dy = (self.lado - H - max(ys)) if piso else 0
        nuevo = _Mapa()
        for (x, y), v in self.m.items():
            dict.__setitem__(nuevo, (x + dx, y + dy), v)
        self.m = nuevo
        return dx, dy

    def parte(self, pix, letra="A", k="K", sombra=None, luz=None, solo_vacio=False):
        pix = {q for p in pix for q in _bloque(p) if self.ok(q)}
        if k:
            for q in borde(pix):
                if self.ok(q) and (not solo_vacio or q not in self.m):
                    self.m[q] = k
        for p in pix:
            self.m[p] = letra
        if sombra:
            lb, gx, gy = sombra
            for (x, y) in pix:
                if (x + gx, y + gy) not in pix:
                    self.m[(x, y)] = lb
        if luz:
            lc, gx, gy = luz
            for (x, y) in pix:
                if (x - gx, y - gy) not in pix and (x - 1, y) in pix and (x, y - 1) in pix:
                    self.m[(x, y)] = lc
        return pix

    def pinta(self, pix, letra, solo=None):
        for p0 in pix:
            for p in _bloque(p0):
                if self.ok(p) and (solo is None or self.m.get(p, ".") in solo):
                    self.m[p] = letra

    def px(self, letra, *puntos, espejo=False):
        for (x, y) in puntos:
            self.m[(x, y)] = letra
            if espejo:
                if isinstance(x, int):
                    self.m[(self.lado - 1 - x, y)] = letra
                else:
                    self.m[(self.lado - H - x, y)] = letra

    def borra(self, pix):
        for p in pix:
            self.m.pop(p, None)

    def sello(self, x, y, filas, espejo=False):
        """Estampa ASCII (espacio = no tocar, «_» = borrar), al doble y con las esquinas redondeadas."""
        for j, f in enumerate(doble(list(filas))):
            for i, ch in enumerate(f):
                if ch == " ":
                    continue
                ps = [(float(x) + i / S, float(y) + j / S)]
                if espejo:
                    ps.append((self.lado - H - ps[0][0], ps[0][1]))
                for p in ps:
                    if not self.ok(p):
                        continue
                    if ch == "_":
                        dict.pop(self.m, p, None)
                    else:
                        dict.__setitem__(self.m, p, ch)

    def en(self, x, y):
        return self.m.get((x, y), ".")

    def filas(self):
        fuera = [p for p in self.m if not (0 <= p[0] < self.lado and 0 <= p[1] < self.lado)]
        if fuera:
            raise ValueError(f"se sale del lienzo: {sorted(fuera)[:6]} …")
        n = self.lado * S
        return ["".join(self.m.get((i / S, j / S), ".") for i in range(n)) for j in range(n)]


def _ovalo(L, x0, y, w, h, letra):
    """Un rectángulo de unidades con las cuatro esquinas finas recortadas: se ve redondo."""
    esquinas = {(x0, y), (x0 + w - H, y), (x0, y + h - H), (x0 + w - H, y + h - H)}
    for i in range(w * S):
        for j in range(h * S):
            p = (x0 + i / S, y + j / S)
            if p in esquinas and w * S > 2 and h * S > 2:
                continue
            dict.__setitem__(L.m, p, letra)


def ojos(L, xi, y, w=3, h=4, xd=None, brillo=True):
    """Dos ojos redondeados: «E» con brillo «W» arriba a la izquierda, un destello chico abajo a la derecha y el
    iris «e» (más claro) en la parte baja."""
    if xd is None:
        xd = L.lado - xi - w
    for x0 in (xi, xd):
        _ovalo(L, x0, y, w, h, "E")
        if h * S >= 6:
            for i in range(1, w * S - 1):
                dict.__setitem__(L.m, (x0 + i / S, y + h - 2 * H), "e")
        if brillo:
            for (i, j) in ((1, 1), (2, 1), (1, 2), (2, 2)) if w * S >= 6 else ((1, 1), (1, 2), (2, 1)) if w * S >= 4 else ((0, 0),):
                dict.__setitem__(L.m, (x0 + i / S, y + j / S), "W")
            if w * S >= 6 and h * S >= 8:
                dict.__setitem__(L.m, (x0 + w - 2 * H - H, y + h - 4 * H), "W")


def chapas(L, xi, y, w=2, h=1, xd=None):
    if xd is None:
        xd = L.lado - xi - w
    for x0 in (xi, xd):
        _ovalo(L, x0, y, w, h, "P")


def tubo(pts, r, lado=N):
    s = set()
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        pasos = max(2, int(math.hypot(x1 - x0, y1 - y0) * 3 * S))
        for i in range(pasos + 1):
            t = i / pasos
            s |= elipse(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, r, lado=lado)
    return s


def hoja(bx, by, tx, ty, a, base=0.6, en=0.45, lado=N):
    dx, dy = tx - bx, ty - by
    l = math.hypot(dx, dy)
    px, py = -dy / l, dx / l
    pts = [(bx + px * a * base, by + py * a * base), (bx + dx * en + px * a, by + dy * en + py * a), (tx, ty),
           (bx + dx * en - px * a, by + dy * en - py * a), (bx - px * a * base, by - py * a * base)]
    return poli(pts, lado=lado)


def gotaf(bx, by, tx, ty, r0, r1, lado=N):
    s = set()
    pasos = max(2, int(math.hypot(tx - bx, ty - by) * 3 * S))
    for i in range(pasos + 1):
        t = i / pasos
        r = r0 + (r1 - r0) * t
        s |= elipse(bx + (tx - bx) * t, by + (ty - by) * t, r, r, lado=lado)
    return s
