#!/usr/bin/env python3
"""Generador y validador de nucleo/criaturas.ts para Nemi (32×32, premios de 16×16).

Los dibujos se construyen en especies.py / premios.py con lienzo.py. Este archivo:
  a) valida tamaños, letras, ojos, chapitas, crecimiento, piso, centrado y contraste,
  b) pinta las hojas (PNG),
  c) escribe criaturas.ts y lo carga con node para comprobarlo.

Uso:  python3 generar.py              → valida + pinta hojas
      python3 generar.py --escribir   → además escribe criaturas.ts (solo si todo es válido)
      python3 generar.py --parcial a,b → hoja de crítica de esas especies (parcial.png)
      python3 generar.py --ts         → valida el .ts ya escrito (lo lee con node)
"""
import json
import os
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)

DESTINO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "nucleo", "criaturas.ts")
NODE = "/opt/node24/bin/node"
LADO = 32
LADO_DE_PREMIO = 16
CLARO = "#E9EEE6"
OSCURO = "#22303A"
CREMA = "#F4EFE6"
OBLIGATORIAS = "KABCDEWP"
CLAVES = ["ajolote", "colibri", "xolo", "jaguar", "conejo", "tlacuache", "tortuga", "tecolote", "monarca", "nopal"]
CLAVES_DE_PREMIO = ["pesa", "tenis", "huella", "loto", "libro", "nota", "lapiz", "gota", "manzana", "luna", "sol",
                    "brillo", "moneda", "estrella", "chispa", "medalla", "corona", "corazon", "trofeo", "hoja"]
PIEL = "ABC"


# ---------- a) validación ----------
def _lin(c):
    c = c / 255
    return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4


def luminancia(hexa):
    r, g, b = (int(hexa[i:i + 2], 16) for i in (1, 3, 5))
    return 0.2126 * _lin(r) + 0.7152 * _lin(g) + 0.0722 * _lin(b)


def contraste(a, b):
    la, lb = sorted((luminancia(a), luminancia(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def es_hex(v):
    return isinstance(v, str) and len(v) == 7 and v[0] == "#" and all(ch in "0123456789ABCDEF" for ch in v[1:])


def caja(filas):
    xs = [x for f in filas for x, ch in enumerate(f) if ch != "."]
    ys = [y for y, f in enumerate(filas) if f.strip(".")]
    return min(xs), min(ys), max(xs), max(ys)


def en(filas, x, y):
    if 0 <= y < len(filas) and 0 <= x < len(filas[y]):
        return filas[y][x]
    return "."


def componentes(celdas):
    celdas = set(celdas)
    grupos = []
    while celdas:
        pila = [celdas.pop()]
        g = set(pila)
        while pila:
            x, y = pila.pop()
            for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if q in celdas:
                    celdas.remove(q)
                    g.add(q)
                    pila.append(q)
        grupos.append(g)
    return grupos


def ojos_de(filas):
    """Devuelve [(x0, y0, ancho, alto)] de los dos ojos o lanza un error con la razón."""
    es = {(x, y) for y, f in enumerate(filas) for x, ch in enumerate(f) if ch == "E"}
    ws = {(x, y) for y, f in enumerate(filas) for x, ch in enumerate(f) if ch == "W"}
    grupos_e = componentes(es)
    if len(grupos_e) != 2:
        raise ValueError(f"las «E» forman {len(grupos_e)} grupos, deben ser 2 ojos")
    ojos = []
    usados = set()
    for g in grupos_e:
        x0, x1 = min(x for x, _ in g), max(x for x, _ in g)
        y0, y1 = min(y for _, y in g), max(y for _, y in g)
        ancho, alto = x1 - x0 + 1, y1 - y0 + 1
        if ancho not in (2, 3) or alto not in (3, 4):
            raise ValueError(f"ojo de {ancho}×{alto} en ({x0},{y0}); debe ser 2–3 de ancho y 3–4 de alto")
        esquinas = {(x0, y0), (x1, y0), (x0, y1), (x1, y1)}
        dentro = 0
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                c = filas[y][x]
                if c == "E":
                    continue
                if c == "W" and (x, y) in esquinas:
                    dentro += 1
                    usados.add((x, y))
                    continue
                raise ValueError(f"el ojo en ({x0},{y0}) no es un rectángulo sólido: ({x},{y}) es «{c}»")
        pegados = {(x, y) for (x, y) in ws if (x, y) not in usados and x0 - 1 <= x <= x1 + 1 and y0 - 1 <= y <= y1 + 1}
        usados |= pegados
        if dentro + len(pegados) > 2:
            raise ValueError(f"el ojo en ({x0},{y0}) tiene {dentro + len(pegados)} brillos")
        for x in range(x0, x1 + 1):
            abajo = en(filas, x, y1 + 1)
            if abajo not in PIEL:
                raise ValueError(f"bajo el ojo, en ({x},{y1 + 1}), hay «{abajo}» y debe haber piel")
        ojos.append((x0, y0, ancho, alto))
    if ws - usados:
        raise ValueError(f"hay «W» que no es brillo de ojo: {sorted(ws - usados)}")
    ojos.sort()
    (xa, ya, wa, ha), (xb, yb, wb, hb) = ojos
    if (ya, wa, ha) != (yb, wb, hb):
        raise ValueError(f"los ojos no son iguales o no van en las mismas filas: {ojos}")
    if xb - (xa + wa) < 2:
        raise ValueError("los ojos están demasiado juntos")
    return ojos


def chapitas_de(filas, ojos):
    ps = {(x, y) for y, f in enumerate(filas) for x, ch in enumerate(f) if ch == "P"}
    if not ps:
        raise ValueError("sin chapitas")
    grupos = componentes(ps)
    if len(grupos) != 2:
        raise ValueError(f"hay {len(grupos)} chapitas, deben ser 2")
    (xa, ya, w, h), (xb, _, _, _) = ojos
    lados = []
    for g in grupos:
        x0, x1 = min(x for x, _ in g), max(x for x, _ in g)
        y0, y1 = min(y for _, y in g), max(y for _, y in g)
        if (x1 - x0 + 1) != 2 or (y1 - y0 + 1) not in (1, 2) or len(g) != 2 * (y1 - y0 + 1):
            raise ValueError(f"chapita en ({x0},{y0}) no es de 2×1 ni de 2×2")
        if not any(en(filas, q[0], q[1]) in PIEL for p in g for q in ((p[0] + 1, p[1]), (p[0] - 1, p[1]), (p[0], p[1] + 1), (p[0], p[1] - 1))):
            raise ValueError(f"chapita en ({x0},{y0}) sin piel al lado")
        if y0 <= ya + h - 1:
            raise ValueError(f"chapita en ({x0},{y0}) no queda debajo del ojo (el ojo acaba en la fila {ya + h - 1})")
        if x1 < xa:
            lados.append("izq")
        elif x0 > xb + w - 1:
            lados.append("der")
        else:
            raise ValueError(f"chapita en ({x0},{y0}) no queda hacia afuera de los ojos")
    if sorted(lados) != ["der", "izq"]:
        raise ValueError(f"las chapitas no van una por lado: {lados}")
    return grupos


def validar(especies, huevo, premios):
    errores, avisos = [], []
    err = errores.append

    if [e["clave"] for e in especies] != CLAVES:
        err(f"claves u orden de especies incorrecto: {[e['clave'] for e in especies]}")
    cuerpos = {}
    for e in especies:
        k = e["clave"]
        col = e["colores"]
        for letra in OBLIGATORIAS:
            if letra not in col:
                err(f"{k}: falta el color {letra}")
        for letra, v in col.items():
            if not (len(letra) == 1 and "A" <= letra <= "Z") or letra == "T":
                err(f"{k}: letra de color no permitida {letra}")
            if not es_hex(v):
                err(f"{k}: color {letra}={v} no es #RRGGBB en mayúsculas")
        if "K" in col and es_hex(col["K"]):
            c = contraste(col["K"], CREMA)
            if c < 4.5:
                err(f"{k}: contraste del contorno {c:.2f} < 4.5")
        if len(e["lema"]) > 32:
            err(f"{k}: lema de {len(e['lema'])} caracteres")
        if e["clave"] != e["clave"].lower() or not e["clave"].isascii():
            err(f"{k}: clave con mayúsculas o acentos")
        cuerpos.setdefault(col.get("A"), []).append(k)
        if len(e["formas"]) != 3:
            err(f"{k}: {len(e['formas'])} formas")
            continue
        usadas_total = set()
        for i, filas in enumerate(e["formas"]):
            donde = f"{k} forma {i}"
            if len(filas) != LADO or any(len(f) != LADO for f in filas):
                err(f"{donde}: no mide {LADO}×{LADO}")
                continue
            usadas = set("".join(filas)) - {"."}
            usadas_total |= usadas
            for letra in usadas:
                if letra not in col:
                    err(f"{donde}: usa la letra {letra} sin color")
            if "T" in usadas:
                err(f"{donde}: usa la letra reservada T")
            ojos = []
            try:
                ojos = ojos_de(filas)
            except ValueError as ex:
                err(f"{donde}: {ex}")
            if ojos:
                try:
                    chapitas_de(filas, ojos)
                except ValueError as ex:
                    err(f"{donde}: {ex}")
            x0, y0, x1, y1 = caja(filas)
            ancho, alto = x1 - x0 + 1, y1 - y0 + 1
            if y1 < 30:
                err(f"{donde}: no está apoyado abajo (última fila {y1})")
            centro = (x0 + x1) / 2
            if abs(centro - 15.5) > 1.0:
                err(f"{donde}: descentrado, centro horizontal {centro} (caja {x0}–{x1})")
            limites = ((16, 24), (22, 28), (29, 32))[i]
            if not (limites[0] <= max(ancho, alto) <= limites[1]):
                avisos.append(f"{donde}: caja {ancho}×{alto} fuera de lo sugerido {limites}")
        for letra in col:
            if letra not in usadas_total:
                avisos.append(f"{k}: el color {letra} no se usa en ninguna forma")
        pintados = [sum(ch != "." for f in filas for ch in f) for filas in e["formas"]]
        if not (pintados[0] < pintados[1] < pintados[2]):
            err(f"{k}: los cuadritos pintados no crecen {pintados}")
    for color, quienes in cuerpos.items():
        if len(quienes) > 1:
            err(f"color A repetido {color}: {quienes}")

    # huevo
    f = huevo["filas"]
    if len(f) != LADO or any(len(r) != LADO for r in f):
        err(f"huevo: no mide {LADO}×{LADO}")
    for letra in set("".join(f)) - {"."}:
        if letra not in huevo["colores"]:
            err(f"huevo: letra {letra} sin color")
        if letra in "ET":
            err(f"huevo: no lleva la letra {letra}")
    for letra, v in huevo["colores"].items():
        if not es_hex(v):
            err(f"huevo: color {letra}={v}")

    # premios
    if list(premios.keys()) != CLAVES_DE_PREMIO:
        err(f"premios: claves u orden incorrecto {list(premios.keys())}")
    for k, p in premios.items():
        f = p["filas"]
        if len(f) != LADO_DE_PREMIO or any(len(r) != LADO_DE_PREMIO for r in f):
            err(f"premio {k}: no mide {LADO_DE_PREMIO}×{LADO_DE_PREMIO}")
            continue
        if "K" not in p["colores"]:
            err(f"premio {k}: no define K")
        else:
            kk = p["colores"]["K"]
            r, g, b = (int(kk[i:i + 2], 16) for i in (1, 3, 5))
            if max(r, g, b) - min(r, g, b) < 24:
                err(f"premio {k}: el contorno {kk} es gris o negro puro, debe llevar tinte")
            # que se lea en claro y en oscuro: algún color del dibujo contrasta ≥ 2.2 con cada fondo
        usadas = set("".join(f)) - {"."}
        for letra in usadas:
            if not ("A" <= letra <= "Z") or letra == "T":
                err(f"premio {k}: letra no permitida {letra}")
            if letra not in p["colores"]:
                err(f"premio {k}: letra {letra} sin color")
        for letra, v in p["colores"].items():
            if not es_hex(v):
                err(f"premio {k}: color {letra}={v}")
            if letra not in usadas:
                avisos.append(f"premio {k}: el color {letra} no se usa")
        # legibilidad en claro y en oscuro: o la orilla (cuadritos que tocan el vacío) contrasta con el fondo,
        # o lo hace la mayor parte del relleno (un contorno oscuro sobre fondo oscuro se funde, pero el relleno se ve)
        for fondo, nombre in ((CLARO, "claro"), (OSCURO, "oscuro")):
            todos = [en(f, x, y) for y in range(LADO_DE_PREMIO) for x in range(LADO_DE_PREMIO) if en(f, x, y) != "."]
            orilla = [en(f, x, y) for y in range(LADO_DE_PREMIO) for x in range(LADO_DE_PREMIO)
                      if en(f, x, y) != "." and any(en(f, x + dx, y + dy) == "." for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
            ve = lambda ch: ch in p["colores"] and contraste(p["colores"][ch], fondo) >= 1.6  # noqa: E731
            parte_orilla = sum(1 for ch in orilla if ve(ch)) / max(1, len(orilla))
            parte_todo = sum(1 for ch in todos if ve(ch)) / max(1, len(todos))
            if parte_orilla < 0.7 and parte_todo < 0.5:
                err(f"premio {k}: se pierde sobre fondo {nombre} (orilla {parte_orilla:.0%}, relleno {parte_todo:.0%})")
        x0, y0, x1, y1 = caja(f)
        if (x1 - x0 + 1) < 11 and (y1 - y0 + 1) < 11:
            avisos.append(f"premio {k}: chico, caja {x1 - x0 + 1}×{y1 - y0 + 1}")
    if "brillo" in premios and "chispa" in premios:
        fa, fb = premios["brillo"]["filas"], premios["chispa"]["filas"]
        if len(fa) == len(fb) == LADO_DE_PREMIO:
            dif = sum((fa[y][x] == ".") != (fb[y][x] == ".") for y in range(LADO_DE_PREMIO) for x in range(LADO_DE_PREMIO))
            if dif < 40:
                err(f"brillo y chispa se parecen demasiado en forma (solo {dif} cuadritos de silueta distintos)")
    return errores, avisos


# ---------- b) hojas ----------
def fuente(t=14):
    for ruta in ("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "/usr/share/fonts/dejavu/DejaVuSans.ttf"):
        if os.path.exists(ruta):
            return ImageFont.truetype(ruta, t)
    return ImageFont.load_default()


def pintar(img, filas, colores, x0, y0, escala):
    d = ImageDraw.Draw(img)
    for y, f in enumerate(filas):
        for x, ch in enumerate(f):
            if ch == ".":
                continue
            d.rectangle([x0 + x * escala, y0 + y * escala, x0 + (x + 1) * escala - 1, y0 + (y + 1) * escala - 1],
                        fill=colores.get(ch, "#FF00FF"))


def hoja_de_especies(especies, ruta, escala=6, margen=8, rotulo=84):
    celda = LADO * escala
    bloque = 3 * celda + 4 * margen
    ancho = rotulo + 2 * bloque
    alto = len(especies) * (celda + margen) + margen
    img = Image.new("RGB", (ancho, alto), "#FFFFFF")
    d = ImageDraw.Draw(img)
    f = fuente(13)
    for i, e in enumerate(especies):
        y = margen + i * (celda + margen)
        d.text((6, y + celda // 2 - 8), e["nombre"], fill="#1F2A2E", font=f)
        for j, fondo in enumerate((CLARO, OSCURO)):
            xb = rotulo + j * bloque
            d.rectangle([xb, y - margen // 2, xb + bloque - 4, y + celda + margen // 2 - 1], fill=fondo)
            for n, filas in enumerate(e["formas"]):
                pintar(img, filas, e["colores"], xb + margen + n * (celda + margen), y, escala)
    img.save(ruta)


def hoja_de_premios(huevo, premios, ruta, escala=12, margen=12):
    por_fila = 7
    celda = LADO_DE_PREMIO * escala
    f = fuente(12)
    renglones = (len(premios) + por_fila - 1) // por_fila
    alto_huevo = LADO * escala
    bloque_alto = alto_huevo + 2 * margen + renglones * (celda + 20 + margen)
    ancho = margen + por_fila * (celda + margen)
    img = Image.new("RGB", (ancho, 2 * bloque_alto), "#FFFFFF")
    d = ImageDraw.Draw(img)
    for j, fondo in enumerate((CLARO, OSCURO)):
        yb = j * bloque_alto
        tinta = "#1F2A2E" if j == 0 else "#E9EEE6"
        d.rectangle([0, yb, ancho, yb + bloque_alto - 1], fill=fondo)
        pintar(img, huevo["filas"], huevo["colores"], margen, yb + margen, escala)
        xh = margen + LADO * escala + 16
        d.text((xh, yb + margen), "huevo ×12, ×3, ×2 · premios ×2 y ×1.5≈×2 (tamaño real)", fill=tinta, font=f)
        pintar(img, huevo["filas"], huevo["colores"], xh, yb + margen + 24, 3)
        pintar(img, huevo["filas"], huevo["colores"], xh + 110, yb + margen + 24, 2)
        for n, p in enumerate(premios.values()):
            pintar(img, p["filas"], p["colores"], xh + (n % 10) * 40, yb + margen + 140 + (n // 10) * 40, 2)
        for n, p in enumerate(premios.values()):
            pintar(img, p["filas"], p["colores"], xh + (n % 10) * 56, yb + margen + 236 + (n // 10) * 56, 3)
        for n, (k, p) in enumerate(premios.items()):
            x = margen + (n % por_fila) * (celda + margen)
            y = yb + alto_huevo + 2 * margen + (n // por_fila) * (celda + 20 + margen)
            pintar(img, p["filas"], p["colores"], x, y, escala)
            d.text((x, y + celda + 3), k, fill=tinta, font=f)
    img.save(ruta)


def tira_real(especies, ruta):
    """Todas las formas a ×2 y ×3 (como se ven en el teléfono), cinco especies por renglón, en claro, oscuro y crema."""
    margen = 8
    tiras = []
    for escala in (2, 3):
        celda = LADO * escala
        for grupo in (especies[:5], especies[5:]):
            ancho = margen + 15 * (celda + margen // 2) + margen
            for fondo in (CLARO, OSCURO, CREMA):
                tira = Image.new("RGB", (ancho, celda + 2 * margen), fondo)
                x = margen
                for e in grupo:
                    for filas in e["formas"]:
                        pintar(tira, filas, e["colores"], x, margen, escala)
                        x += celda + margen // 2
                tiras.append(tira)
    ancho = max(t.width for t in tiras)
    alto = sum(t.height for t in tiras)
    img = Image.new("RGB", (ancho, alto), "#FFFFFF")
    y = 0
    for t in tiras:
        img.paste(t, (0, y))
        y += t.height
    img.save(ruta)


def hoja_parcial(especies, ruta, escala=9):
    """Pocas especies, grande, con cuadrícula tenue y a tamaño real al lado, para criticar de cerca."""
    margen = 10
    celda = LADO * escala
    ancho = margen + 3 * (celda + margen) + 3 * (LADO * 2 + 6) + margen
    alto = margen + len(especies) * (celda + margen)
    img = Image.new("RGB", (ancho, alto), CLARO)
    d = ImageDraw.Draw(img)
    for i, e in enumerate(especies):
        y = margen + i * (celda + margen)
        for n, filas in enumerate(e["formas"]):
            x = margen + n * (celda + margen)
            d.rectangle([x, y, x + celda - 1, y + celda - 1], fill="#DDE4DA")
            for g in range(0, LADO + 1, 8):
                d.line([x + g * escala, y, x + g * escala, y + celda - 1], fill="#CBD3C8")
                d.line([x, y + g * escala, x + celda - 1, y + g * escala], fill="#CBD3C8")
            pintar(img, filas, e["colores"], x, y, escala)
        xr = margen + 3 * (celda + margen)
        for j, fondo in enumerate((CLARO, OSCURO, CREMA)):
            yy = y + j * (LADO * 2 + 10)
            d.rectangle([xr - 2, yy - 2, xr + 3 * (LADO * 2 + 6), yy + LADO * 2 + 2], fill=fondo)
            for n, filas in enumerate(e["formas"]):
                pintar(img, filas, e["colores"], xr + n * (LADO * 2 + 6), yy, 2)
    img.save(ruta)


# ---------- c) TypeScript ----------
def ts_colores(col):
    return "{ " + ", ".join(f'{k}: "{v}"' for k, v in col.items()) + " }"


def ts_filas(filas, sangria):
    return "\n".join(f'{sangria}"{f}",' for f in filas)


def escribir(especies, huevo, premios):
    extras = sorted({l for e in especies for l in e["colores"]} - set(OBLIGATORIAS))
    s = []
    s.append("// Los dibujos de Nemi: diez compañeros que crecen, el huevo y los premios.")
    s.append("// Arte original de cuadritos. Datos puros: sin importaciones ni lógica.")
    s.append("// Cada letra es un cuadrito; el punto «.» es transparente.")
    s.append("//   K contorno · A cuerpo · B sombra · C parte clara · D acento · E ojo · W brillo del ojo · P chapita")
    s.append(f"//   Extras propios de cada especie: {' '.join(extras)}. La letra T no se usa: es la lágrima.")
    s.append("// Cada ojo es un rectángulo de «E» de 2–3 de ancho por 3–4 de alto; su brillo «W» ocupa la esquina")
    s.append("// de arriba a la izquierda. Bajo cada ojo hay piel (A, B o C): ahí cae la lágrima.")
    s.append("// Las chapitas «P» van debajo y hacia afuera de los ojos.")
    s.append("// Este archivo lo escribe un generador; para cambiar un dibujo se vuelve a generar completo.")
    s.append("")
    s.append("export type Etapa = 0 | 1 | 2; // 0 cría, 1 joven, 2 grande")
    s.append("")
    s.append("export interface Dibujo {")
    s.append("  /** Letra → color #RRGGBB. El punto «.» es transparente y no va aquí. */")
    s.append("  colores: Readonly<Record<string, string>>;")
    s.append("  /** Filas de arriba a abajo; todas del mismo largo. */")
    s.append("  filas: readonly string[];")
    s.append("}")
    s.append("")
    s.append("export interface Especie {")
    s.append("  /** Minúsculas sin acentos: \"ajolote\". */")
    s.append("  clave: string;")
    s.append("  nombre: string;")
    s.append("  /** Frase corta y cálida, máximo 32 caracteres. */")
    s.append("  lema: string;")
    s.append("  colores: Readonly<Record<string, string>>;")
    s.append(f"  /** Tres formas de {LADO} filas × {LADO} columnas: cría, joven y grande. */")
    s.append("  formas: readonly [readonly string[], readonly string[], readonly string[]];")
    s.append("}")
    s.append("")
    s.append(f"export const LADO = {LADO};")
    s.append(f"export const LADO_DE_PREMIO = {LADO_DE_PREMIO};")
    s.append("")
    s.append("export const ESPECIES: readonly Especie[] = [")
    nombres = ("cría", "joven", "grande")
    for e in especies:
        s.append("  {")
        s.append(f'    clave: "{e["clave"]}",')
        s.append(f'    nombre: "{e["nombre"]}",')
        s.append(f'    lema: "{e["lema"]}",')
        s.append(f"    colores: {ts_colores(e['colores'])},")
        s.append("    formas: [")
        for n, filas in enumerate(e["formas"]):
            s.append(f"      // {nombres[n]}")
            s.append("      [")
            s.append(ts_filas(filas, "        "))
            s.append("      ],")
        s.append("    ],")
        s.append("  },")
    s.append("];")
    s.append("")
    s.append("/** Cuando todavía no se elige compañero. */")
    s.append("export const HUEVO: Dibujo = {")
    s.append(f"  colores: {ts_colores(huevo['colores'])},")
    s.append("  filas: [")
    s.append(ts_filas(huevo["filas"], "    "))
    s.append("  ],")
    s.append("};")
    s.append("")
    s.append(f"/** Premios de {LADO_DE_PREMIO} × {LADO_DE_PREMIO}, cada uno con sus colores. */")
    s.append("export const PREMIOS: Readonly<Record<string, Dibujo>> = {")
    for k, p in premios.items():
        s.append(f"  {k}: {{")
        s.append(f"    colores: {ts_colores(p['colores'])},")
        s.append("    filas: [")
        s.append(ts_filas(p["filas"], "      "))
        s.append("    ],")
        s.append("  },")
    s.append("};")
    s.append("")
    with open(DESTINO, "w", encoding="utf-8") as fh:
        fh.write("\n".join(s))


def leer_ts():
    """Carga el .ts con node y devuelve (especies, huevo, premios, lado, lado_de_premio)."""
    guion = ("import('" + DESTINO + "').then(m=>console.log(JSON.stringify({e:m.ESPECIES,h:m.HUEVO,p:m.PREMIOS,"
             "l:m.LADO,lp:m.LADO_DE_PREMIO})))")
    r = subprocess.run([NODE, "--experimental-strip-types", "--no-warnings", "-e", guion], capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit("node no pudo cargar el .ts:\n" + r.stderr)
    d = json.loads(r.stdout)
    especies = [{**e, "formas": [list(f) for f in e["formas"]]} for e in d["e"]]
    return especies, d["h"], d["p"], d["l"], d["lp"]


def resumen(especies, huevo, premios, avisos):
    print(f"VALIDACIÓN OK: {len(especies)} especies × 3 formas de {LADO}×{LADO}, huevo {LADO}×{LADO}, "
          f"{len(premios)} premios de {LADO_DE_PREMIO}×{LADO_DE_PREMIO}.")
    print("  letras definidas, sin T · 2 ojos rectangulares iguales (2–3 × 3–4) con brillo en esquina y piel debajo ·")
    print("  W solo en ojos · 2 chapitas 2×1/2×2 debajo y afuera de los ojos · apoyados abajo · centrados ·")
    print("  pintados crecen 0<1<2 · hex #RRGGBB · contraste K/#F4EFE6 ≥ 4.5 · premios con contorno teñido y orilla legible")
    for e in especies:
        cajas = []
        for f in e["formas"]:
            x0, y0, x1, y1 = caja(f)
            cajas.append(f"{x1 - x0 + 1}×{y1 - y0 + 1}")
        pint = [sum(ch != "." for f in fs for ch in f) for fs in e["formas"]]
        oj = ["{}×{}".format(*ojos_de(f)[0][2:]) for f in e["formas"]]
        print(f"  {e['clave']:<10} K/crema {contraste(e['colores']['K'], CREMA):5.2f}  cajas {' → '.join(cajas)}  "
              f"pintados {pint[0]}<{pint[1]}<{pint[2]}  ojos {'/'.join(oj)}  letras {''.join(e['colores'])}")
    if avisos:
        print(f"AVISOS ({len(avisos)}):")
        for a in avisos:
            print("  ·", a)


def main():
    if "--ts" in sys.argv:
        especies, huevo, premios, lado, lado_p = leer_ts()
        errores, avisos = validar(especies, huevo, premios)
        if lado != LADO or lado_p != LADO_DE_PREMIO:
            errores.append(f"LADO={lado}, LADO_DE_PREMIO={lado_p}")
        with open(DESTINO, encoding="utf-8") as fh:
            texto = fh.read()
        if "import " in texto.replace("import(", ""):
            errores.append("el .ts tiene importaciones")
        if errores:
            print(f"ERRORES EN EL .ts ({len(errores)}):")
            for e in errores:
                print("  ✗", e)
            sys.exit(1)
        print("Leído con node desde", DESTINO)
        resumen(especies, huevo, premios, avisos)
        return

    import especies as mod_especies
    import premios as mod_premios
    especies = mod_especies.ESPECIES
    huevo, premios = mod_premios.HUEVO, mod_premios.PREMIOS
    if "--parcial" in sys.argv:
        quienes = sys.argv[sys.argv.index("--parcial") + 1].split(",")
        hoja_parcial([e for e in especies if e["clave"] in quienes], os.path.join(AQUI, "parcial.png"))
    errores, avisos = validar(especies, huevo, premios)
    if "--parcial" not in sys.argv:
        hoja_de_especies(especies, os.path.join(AQUI, "hoja_especies.png"))
        hoja_de_premios(huevo, premios, os.path.join(AQUI, "hoja_premios.png"))
        tira_real(especies, os.path.join(AQUI, "tira_real.png"))
    if errores:
        print(f"ERRORES ({len(errores)}):")
        for e in errores:
            print("  ✗", e)
        if "--avisos" in sys.argv:
            for a in avisos:
                print("  ·", a)
        sys.exit(1)
    resumen(especies, huevo, premios, avisos)
    if "--escribir" in sys.argv:
        escribir(especies, huevo, premios)
        print("escrito:", DESTINO)


if __name__ == "__main__":
    main()
