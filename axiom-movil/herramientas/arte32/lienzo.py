"""Herramientas de dibujo de cuadritos para Nemi (32×32 y 16×16).

Un Lienzo guarda letras por cuadrito. Las partes se pintan de atrás hacia adelante; cada parte
puede llevar contorno de 1 cuadrito (K), sombra abajo a la derecha y luz arriba a la izquierda.
"""
N = 32


def elipse(cx, cy, rx, ry, n=2.0, lado=N):
    """Superelipse; n=2 es elipse, n>2 se vuelve más cuadradita. Centro en coordenadas continuas."""
    s = set()
    for y in range(-6, lado + 6):
        for x in range(-6, lado + 6):
            dx = abs((x + 0.5 - cx) / rx)
            dy = abs((y + 0.5 - cy) / ry)
            if dx ** n + dy ** n <= 1.0:
                s.add((x, y))
    return s


def rect(x0, y0, x1, y1):
    return {(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)}


def poli(pts, lado=N):
    """Polígono relleno (se prueba el centro de cada cuadrito)."""
    s = set()
    n = len(pts)
    for y in range(-6, lado + 6):
        for x in range(-6, lado + 6):
            px, py = x + 0.5, y + 0.5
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
    s = set()
    dx, dy = abs(x1 - x0), -abs(y1 - y0)
    sx = 1 if x0 < x1 else -1
    sy = 1 if y0 < y1 else -1
    e = dx + dy
    while True:
        s.add((x0, y0))
        if x0 == x1 and y0 == y1:
            break
        e2 = 2 * e
        if e2 >= dy:
            e += dy
            x0 += sx
        if e2 <= dx:
            e += dx
            y0 += sy
    return s


def camino(*pts):
    s = set()
    for a, b in zip(pts, pts[1:]):
        s |= linea(a[0], a[1], b[0], b[1])
    return s


def esp(s, lado=N):
    """Espejo respecto al centro del lienzo."""
    return {(lado - 1 - x, y) for x, y in s}


def mov(s, dx, dy):
    return {(x + dx, y + dy) for x, y in s}


def vec4(p):
    x, y = p
    return ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))


def borde(s):
    return {q for p in s for q in vec4(p)} - s


def orilla(s):
    return {p for p in s if any(q not in s for q in vec4(p))}


class Lienzo:
    def __init__(self, lado=N):
        self.lado = lado
        self.m = {}

    def ok(self, p):
        # Se permite salirse un poco mientras se dibuja; centrar() lo acomoda y filas() exige que quepa.
        return -6 <= p[0] < self.lado + 6 and -6 <= p[1] < self.lado + 6

    def centrar(self, piso=True):
        """Centra a lo ancho y apoya el dibujo en la última fila."""
        xs = [x for x, _ in self.m]
        ys = [y for _, y in self.m]
        c = (min(xs) + max(xs)) / 2
        dx = int(round((self.lado - 1) / 2 - c - 0.01))
        dy = (self.lado - 1 - max(ys)) if piso else 0
        self.m = {(x + dx, y + dy): v for (x, y), v in self.m.items()}
        return dx, dy

    def parte(self, pix, letra="A", k="K", sombra=None, luz=None, solo_vacio=False):
        """Pinta una parte con su contorno. sombra=("B", gx, gy): cuadritos cuyo vecino (x+gx, y+gy) queda fuera."""
        pix = {p for p in pix if self.ok(p)}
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
        """Cambia la letra de los cuadritos dados; con `solo`, únicamente donde hoy hay una de esas letras."""
        for p in pix:
            if self.ok(p) and (solo is None or self.m.get(p, ".") in solo):
                self.m[p] = letra

    def px(self, letra, *puntos, espejo=False):
        for (x, y) in puntos:
            self.m[(x, y)] = letra
            if espejo:
                self.m[(self.lado - 1 - x, y)] = letra

    def borra(self, pix):
        for p in pix:
            self.m.pop(p, None)

    def sello(self, x, y, filas, espejo=False):
        """Estampa ASCII: espacio = no tocar, «_» = borrar."""
        for j, f in enumerate(filas):
            for i, ch in enumerate(f):
                if ch == " ":
                    continue
                ps = [(x + i, y + j)]
                if espejo:
                    ps.append((self.lado - 1 - (x + i), y + j))
                for p in ps:
                    if not self.ok(p):
                        continue
                    if ch == "_":
                        self.m.pop(p, None)
                    else:
                        self.m[p] = ch

    def en(self, x, y):
        return self.m.get((x, y), ".")

    def filas(self):
        fuera = [p for p in self.m if not (0 <= p[0] < self.lado and 0 <= p[1] < self.lado)]
        if fuera:
            raise ValueError(f"se sale del lienzo: {sorted(fuera)[:6]} …")
        return ["".join(self.m.get((x, y), ".") for x in range(self.lado)) for y in range(self.lado)]


def ojos(L, xi, y, w=3, h=4, xd=None, brillo=True):
    """Dos ojos iguales: rectángulo de E con un brillo W en la esquina de arriba a la izquierda."""
    if xd is None:
        xd = L.lado - xi - w
    for x0 in (xi, xd):
        for dx in range(w):
            for dy in range(h):
                L.m[(x0 + dx, y + dy)] = "E"
        if brillo:
            L.m[(x0, y)] = "W"


def chapas(L, xi, y, w=2, h=1, xd=None):
    if xd is None:
        xd = L.lado - xi - w
    for x0 in (xi, xd):
        for dx in range(w):
            for dy in range(h):
                L.m[(x0 + dx, y + dy)] = "P"


def tubo(pts, r, lado=N):
    """Unión de discos de radio r a lo largo de una línea quebrada (colas, brazos)."""
    import math
    s = set()
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        pasos = max(2, int(math.hypot(x1 - x0, y1 - y0) * 3))
        for i in range(pasos + 1):
            t = i / pasos
            s |= elipse(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, r, lado=lado)
    return s


def hoja(bx, by, tx, ty, a, base=0.6, en=0.45, lado=N):
    """Forma de hoja/pluma: base en (bx,by), punta en (tx,ty), medio ancho a."""
    import math
    dx, dy = tx - bx, ty - by
    l = math.hypot(dx, dy)
    px, py = -dy / l, dx / l
    pts = [(bx + px * a * base, by + py * a * base), (bx + dx * en + px * a, by + dy * en + py * a), (tx, ty),
           (bx + dx * en - px * a, by + dy * en - py * a), (bx - px * a * base, by - py * a * base)]
    return poli(pts, lado=lado)


def gotaf(bx, by, tx, ty, r0, r1, lado=N):
    """Forma de gota/oreja con punta redonda: discos de radio r0 (base) a r1 (punta)."""
    import math
    s = set()
    pasos = max(2, int(math.hypot(tx - bx, ty - by) * 3))
    for i in range(pasos + 1):
        t = i / pasos
        r = r0 + (r1 - r0) * t
        s |= elipse(bx + (tx - bx) * t, by + (ty - by) * t, r, r, lado=lado)
    return s
