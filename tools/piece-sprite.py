#!/usr/bin/env python3
"""Build cm-chessboard piece sprites whose colours come from the board theme.

Usage: python3 tools/piece-sprite.py <dir with wK.svg ... bP.svg> <name> "<credit line>"
Writes vendor/cm-chessboard/assets/pieces/<name>.svg and <name>-outline.svg.

Every colour in a piece becomes a mix of two CSS variables by its lightness:
white pieces between --pw-lo (ink) and --pw-hi (ivory), black pieces between
--pb-lo (ebony) and --pb-hi (highlights). css/app.css sets these from each board's
squares. The -outline sprite, for the true-black Midnight board, draws black pieces
with the white drawing in the black side's colour, so both sides are line art.
"""
import os, re, sys

SRC, NAME, CREDIT = sys.argv[1], sys.argv[2], sys.argv[3]
OUT = os.path.join(os.path.dirname(__file__), "..", "vendor", "cm-chessboard", "assets", "pieces")
PIECES = "KQRBNP"
NAMED = {"white": "#ffffff", "black": "#000000"}


def to_hex(v):
    v = v.strip().strip('"')
    if re.fullmatch(r"#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}", v): return v
    if v.lower() in NAMED: return NAMED[v.lower()]
    m = re.match(r"rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)", v)
    return "#%02x%02x%02x" % tuple(int(float(x)) for x in m.groups()) if m else None


def lum(hexc):
    h = hexc.lstrip("#")
    if len(h) == 3: h = "".join(ch * 2 for ch in h)
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def colours(text):
    return [to_hex(v) for v in re.findall(r'(?:fill|stroke|stop-color)\s*[:=]\s*"?\s*(#[0-9a-fA-F]{3,6}|white|black|rgba?\([^)]*\))', text) if to_hex(v)]


def convert(svg, side, rng, prefix):
    """The drawing as one <g>, its colours swapped for theme variables, plus its view box."""
    lo, hi = rng

    def mix(hexc):
        L = lum(hexc)
        t = L / hi if side == "w" else (L - lo) / (1 - lo)  # lightest white = ivory, darkest black = ebony
        return f"color-mix(in oklab,var(--p{side}-hi) {round(max(0, min(1, t)) * 100)}%,var(--p{side}-lo))"

    def col(v):
        hx = to_hex(v)
        return mix(hx) if hx else v

    m = re.search(r"<svg\b([^>]*)>(.*)</svg>", svg, re.S)
    attrs, body = m.group(1), m.group(2)
    vb = [float(x) for x in re.search(r'viewBox="([^"]+)"', attrs).group(1).replace(",", " ").split()]
    body = re.sub(r"<\?xml.*?\?>|<!--.*?-->|<metadata.*?</metadata>|<title>.*?</title>", "", body, flags=re.S)
    body = re.sub(r'\bid="([^"]+)"', lambda m: f'id="{prefix}{m.group(1)}"', body)
    body = re.sub(r"url\(\s*['\"]?#([^)'\"]+)['\"]?\s*\)", lambda m: f"url(#{prefix}{m.group(1)})", body)
    body = re.sub(r'(xlink:href|href)="#([^"]+)"', lambda m: f'href="#{prefix}{m.group(2)}"', body)
    styles = {}  # element index -> extra declarations

    def attr(m):
        name, val = m.group(1), m.group(2)
        return m.group(0) if to_hex(val) is None else f'data-s="{name}:{col(val)}"'
    body = re.sub(r'\b(fill|stroke|stop-color)="([^"]*)"', attr, body)
    body = re.sub(r'style="([^"]*)"', lambda m: 'style="' + re.sub(r"(fill|stroke|stop-color)\s*:\s*([^;]+)", lambda d: f"{d.group(1)}:{col(d.group(2))}", m.group(1)) + '"', body)

    def merge(m):  # fold data-s into one style attribute
        tag = m.group(0)
        extra = re.findall(r'data-s="([^"]*)"', tag)
        if not extra: return tag
        tag = re.sub(r'\s*data-s="[^"]*"', "", tag)
        old = re.search(r'style="([^"]*)"', tag)
        decl = ";".join(extra + ([old.group(1).strip(";")] if old else []))
        tag = re.sub(r'\s*style="[^"]*"', "", tag)
        return re.sub(r"^<(\S+)", lambda t: f'<{t.group(1)} style="{decl}"', tag)
    body = re.sub(r"<[a-zA-Z][^<>]*>", merge, body)
    root = []
    for a in ("fill-rule", "clip-rule", "stroke-width", "stroke-linecap", "stroke-linejoin"):
        mm = re.search(rf'\b{a}="([^"]*)"', attrs)
        if mm: root.append(f'{a}="{mm.group(1)}"')
    fill = re.search(r'\bfill="([^"]*)"', attrs)
    root.append(f'style="fill:{col(fill.group(1)) if fill else mix("#000000")}"')
    return vb, f'<g {" ".join(root)}>{body}</g>'


def ranges():
    out = {}
    for side in "wb":
        vals = [lum(h) for p in PIECES for h in colours(open(os.path.join(SRC, f"{side}{p}.svg")).read())] or [0, 1]
        out[side] = (min(vals + [0]) if side == "b" else min(vals), max(vals) or 1)
    return out


def sprite(outline):
    rng = ranges()
    title = f"{NAME} pieces{' (outline)' if outline else ''} for cm-chessboard, coloured by the board theme"
    out = [f'<?xml version="1.0" encoding="UTF-8"?>\n<!--\n{CREDIT}\nRecoloured with tools/piece-sprite.py to take its colours from CSS variables.\n-->\n'
           f'<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">\n<title>{title}</title>']
    for side in "wb":
        for p in PIECES:
            # The outline sprite draws black with the white drawing, in the black side's colour.
            draw = "w" if outline else side
            vb, g = convert(open(os.path.join(SRC, f"{draw}{p}.svg")).read(), draw, rng[draw], f"{side}{p.lower()}-")
            s = 40 / max(vb[2], vb[3])
            tr = f"scale({s:g}) translate({-vb[0]:g} {-vb[1]:g})"
            over = ' style="--pw-hi:#000;--pw-lo:var(--pc-b)"' if outline and side == "b" else ""
            out.append(f'<g id="{side}{p.lower()}"{over}><g transform="{tr}">{g}</g></g>')
    out.append("</svg>\n")
    name = f"{NAME}-outline" if outline else NAME
    open(os.path.join(OUT, f"{name}.svg"), "w").write("\n".join(out))
    print(f"{name}.svg", sum(len(x) for x in out) // 1024, "KB")


sprite(False)
sprite(True)
