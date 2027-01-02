"""El pulido final de un dibujo fino: los tonos que se derivan de la paleta de cada especie."""


def _rgb(h):
    h = h.lstrip("#")
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


def mezcla(a, b, t):
    """De `a` hacia `b` (0 = a, 1 = b)."""
    x, y = _rgb(a), _rgb(b)
    return "#" + "".join(f"{round(x[i] + (y[i] - x[i]) * t):02X}" for i in range(3))


def pulir(especie):
    col = dict(especie["colores"])
    # El iris: el color del ojo aclarado hacia el del cuerpo, para que el ojo tenga fondo.
    col["e"] = mezcla(col["E"], col.get("A", "#FFFFFF"), 0.38)
    return {**especie, "colores": col}
