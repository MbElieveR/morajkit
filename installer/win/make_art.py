#!/usr/bin/env python3
"""FLUX Windows yükleyici görselleri (NSIS MUI2).

Üretir (installer/art/):
  welcome.bmp  164x314  hoş geldin / bitiş sayfası sol görseli
  header.bmp   150x57   iç sayfaların sağ üst görseli
  flux.ico     16..256  kurulum + kaldırma simgesi
Kaynak: panelin assets/flux-mark.svg (amblem) ve art/wordmark-white.svg (FLUX yazısı).
SVG yolları (M/L/C/Z) burada düzleştirilip Pillow ile 4x süper örneklemeyle çizilir.
Çalıştır: python3 installer/win/make_art.py
"""
import os, re
from PIL import Image, ImageDraw, ImageChops, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.normpath(os.path.join(HERE, "..", "art"))
PANEL = os.path.normpath(os.path.join(HERE, "..", "..", "com.moraj.panel"))

BG = (13, 15, 12)          # #0D0F0C
LIME = (172, 219, 60)      # #ACDB3C
WHITE = (242, 245, 236)    # #F2F5EC
MUTED = (124, 132, 118)    # #7C8476
SS = 4                     # süper örnekleme


def svg_paths(fn):
    s = open(fn, encoding="utf-8").read()
    vb = [float(v) for v in re.search(r'viewBox="([^"]+)"', s).group(1).split()]
    ds = re.findall(r'\sd="([^"]+)"', s)
    return vb, ds


def flatten(d):
    """M/L/C/Z mutlak komutlarını çokgen listesine çevirir."""
    toks = re.findall(r"[MLCZmlcz]|-?\d*\.?\d+(?:e-?\d+)?", d)
    polys, cur, i, cmd, pt = [], [], 0, None, (0.0, 0.0)
    while i < len(toks):
        t = toks[i]
        if t.isalpha():
            cmd = t.upper(); i += 1
            if cmd == "Z":
                if len(cur) > 2: polys.append(cur)
                cur = []
            continue
        if cmd == "M":
            if len(cur) > 2: polys.append(cur)
            pt = (float(toks[i]), float(toks[i + 1])); cur = [pt]; i += 2; cmd = "L"
        elif cmd == "L":
            pt = (float(toks[i]), float(toks[i + 1])); cur.append(pt); i += 2
        elif cmd == "C":
            x1, y1, x2, y2, x3, y3 = [float(v) for v in toks[i:i + 6]]; i += 6
            x0, y0 = pt
            for k in range(1, 17):
                u = k / 16.0; a = (1 - u) ** 3; b = 3 * (1 - u) ** 2 * u; c = 3 * (1 - u) * u * u; e = u ** 3
                cur.append((a * x0 + b * x1 + c * x2 + e * x3, a * y0 + b * y1 + c * y2 + e * y3))
            pt = (x3, y3)
        else:
            i += 1
    if len(cur) > 2: polys.append(cur)
    return polys


def shape_mask(fn, w):
    """SVG'yi w piksel genişlikte (yükseklik orantılı) çift-tek dolgulu maske olarak çizer."""
    vb, ds = svg_paths(fn)
    sc = w * SS / vb[2]
    W, H = int(round(vb[2] * sc)), int(round(vb[3] * sc))
    m = Image.new("L", (W, H), 0)
    for d in ds:
        for p in flatten(d):
            one = Image.new("L", (W, H), 0)
            ImageDraw.Draw(one).polygon([((x - vb[0]) * sc, (y - vb[1]) * sc) for x, y in p], fill=255)
            m = ImageChops.logical_xor(m.convert("1"), one.convert("1")).convert("L")
    return m.resize((max(1, W // SS), max(1, H // SS)), Image.LANCZOS)


def paste_color(img, mask, xy, color):
    layer = Image.new("RGB", mask.size, color)
    img.paste(layer, xy, mask)


def backdrop(w, h, glow=True, grid=True):
    img = Image.new("RGB", (w, h), BG)
    if grid:
        g = Image.new("L", (w, h), 0); dr = ImageDraw.Draw(g)
        for x in range(0, w, 14): dr.line([(x, 0), (x, h)], fill=255)
        for y in range(0, h, 14): dr.line([(0, y), (w, y)], fill=255)
        # merkezde görünür, kenarlara doğru söner
        fade = Image.new("L", (w, h), 0); fd = ImageDraw.Draw(fade)
        fd.ellipse([-w * 0.2, h * 0.05, w * 1.2, h * 0.85], fill=16)
        fade = fade.filter(ImageFilter.GaussianBlur(min(w, h) * 0.18))
        g = ImageChops.multiply(g, fade.point(lambda v: min(255, v * 16)))
        g = g.point(lambda v: v * 12 // 255)
        img.paste(Image.new("RGB", (w, h), (255, 255, 255)), (0, 0), g)
    if glow:
        gl = Image.new("L", (w, h), 0)
        ImageDraw.Draw(gl).ellipse([-w * 0.35, h * 0.80, w * 1.35, h * 1.25], fill=70)
        gl = gl.filter(ImageFilter.GaussianBlur(w * 0.22))
        img.paste(Image.new("RGB", (w, h), LIME), (0, 0), gl)
    return img


def font(px, weight="600"):
    for fn in (os.path.join(PANEL, "fonts", "hakimi-%s.woff2" % weight),
               "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf",
               "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"):
        try: return ImageFont.truetype(fn, px)
        except Exception: pass
    return ImageFont.load_default()


def spaced(draw, cx, y, text, f, fill, track):
    ws = [draw.textlength(ch, font=f) for ch in text]
    total = sum(ws) + track * (len(text) - 1)
    x = cx - total / 2
    for ch, cw in zip(text, ws):
        draw.text((x, y), ch, font=f, fill=fill); x += cw + track


def welcome():
    w, h = 164, 314
    img = backdrop(w, h)
    mark = shape_mask(os.path.join(PANEL, "assets", "flux-mark.svg"), 78)
    word = shape_mask(os.path.join(ART, "wordmark-white.svg"), 100)
    my = 86
    paste_color(img, mark, ((w - mark.width) // 2, my), LIME)
    wy = my + mark.height + 26
    paste_color(img, word, ((w - word.width) // 2, wy), WHITE)
    d = ImageDraw.Draw(img); f = font(7, "700")
    ty = wy + word.height + 14
    spaced(d, w / 2, ty, "FLEXIBLE · LAYERED", f, MUTED, 1.6)
    spaced(d, w / 2, ty + 11, "UTILITY · EXPERIENCE", f, MUTED, 1.6)
    # ince limon çizgi (sağ kenar, sayfa metnine geçiş)
    d.line([(w - 1, 0), (w - 1, h)], fill=(28, 32, 26))
    return img


def header():
    w, h = 150, 57
    img = backdrop(w, h, glow=False, grid=False)
    mark = shape_mask(os.path.join(PANEL, "assets", "flux-mark.svg"), 28)
    word = shape_mask(os.path.join(ART, "wordmark-white.svg"), 66)
    gap = 9; total = mark.width + gap + word.width
    x = w - total - 14
    paste_color(img, mark, (x, (h - mark.height) // 2), LIME)
    paste_color(img, word, (x + mark.width + gap, (h - word.height) // 2), WHITE)
    return img


def icon():
    sizes = [16, 24, 32, 48, 64, 128, 256]
    big = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
    r = Image.new("L", (256 * SS, 256 * SS), 0)
    ImageDraw.Draw(r).rounded_rectangle([0, 0, 256 * SS - 1, 256 * SS - 1], radius=56 * SS, fill=255)
    r = r.resize((256, 256), Image.LANCZOS)
    big.paste(Image.new("RGBA", (256, 256), BG + (255,)), (0, 0), r)
    mark = shape_mask(os.path.join(PANEL, "assets", "flux-mark.svg"), 170)
    big.paste(Image.new("RGBA", mark.size, LIME + (255,)), ((256 - mark.width) // 2, (256 - mark.height) // 2), mark)
    return big, [(s, s) for s in sizes]


if __name__ == "__main__":
    welcome().save(os.path.join(ART, "welcome.bmp"))
    welcome().save(os.path.join(ART, "welcome.png"))
    header().save(os.path.join(ART, "header.bmp"))
    header().save(os.path.join(ART, "header.png"))
    ic, sz = icon(); ic.save(os.path.join(ART, "flux.ico"), sizes=sz)
    print("ok:", ART)
