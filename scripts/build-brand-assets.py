#!/usr/bin/env python3
"""Build every served OriginRV brand image from the three 3D masters.

Masters, in assets/img/brand/source/ (change the artwork there, then run this):

  logo-3d.png       full logo, charcoal lettering, for light backgrounds
  logo-3d-dark.png  full logo, silver lettering, for dark mode
  pin-3d.png        the pin alone, square, transparent

The masters are raster art, so there is no vector copy and nothing is redrawn.

Outputs: favicon.ico, site.webmanifest, and in assets/img/brand/ the favicons,
app icons, maskable icon, nav and footer logos (light and dark), the social card,
and assets/towsafe/aistudio/originrv-logo.webp (the weight calculator's pin).

Run: python3 scripts/build-brand-assets.py && python3 scripts/stamp_assets.py
"""
from pathlib import Path

import io
import struct

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "img" / "brand"
SRC = OUT / "source"

# Brand palette, mirrored from the LIVE theme, never from :root. Every page puts
# class="g-theme-mist" on <body>, and that theme's --btn-grad is the blue family
# the share card's wash is built from. Read the body class, not the top of the
# stylesheet.
STOPS = [(0.0, (0, 89, 93)), (0.5, (0, 100, 104)), (1.0, (0, 111, 115))]
# Address-bar tint for mobile browsers and the installed-PWA theme colour: --brand
# of the teal palette (scripts/brand-tokens.json).
# Read from the palette rather than restated: see the note in site_constants.py.
def _theme_color():
    import json
    src = Path(__file__).resolve().parent / "brand-tokens.json"
    return json.loads(src.read_text(encoding="utf-8"))["brand"]["--brand"]["hex"]


THEME_COLOR = _theme_color()
INK = (15, 23, 42)          # --text
INK_2 = (85, 98, 122)       # --text-2
INK_3 = (103, 116, 142)     # --text-3
WHITE = (255, 255, 255)

# The plate behind the app icons is sampled from T's own plate export, so the
# maskable tile and the icons it sits beside are the same colour by construction.
PLATE = (18, 19, 22)

FONT_REGULAR = "/usr/share/fonts/truetype/lato/Lato-Regular.ttf"

def pin(size, fill=0.92, plate=None):
    """The pin centred on a square, covering `fill` of it."""
    with Image.open(SRC / "pin-3d.png") as src:
        art = src.convert("RGBA")
    art = art.crop(art.getbbox())
    k = size * fill / max(art.size)
    art = art.resize((max(1, round(art.width * k)), max(1, round(art.height * k))),
                     Image.LANCZOS)
    tile = Image.new("RGBA", (size, size), plate + (255,) if plate else (0, 0, 0, 0))
    tile.alpha_composite(art, ((size - art.width) // 2, (size - art.height) // 2))
    return tile.convert("RGB") if plate else tile


def logo(name, w, h):
    """A full logo fitted into w x h, so the img width/height attributes stay true."""
    with Image.open(SRC / name) as src:
        art = src.convert("RGBA")
    art = art.crop(art.getbbox())
    k = min(w / art.width, h / art.height)
    art = art.resize((round(art.width * k), round(art.height * k)), Image.LANCZOS)
    canvas = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    canvas.alpha_composite(art, ((w - art.width) // 2, (h - art.height) // 2))
    return canvas


def ramp(stops, n):
    """Sample a multi-stop colour ramp into n RGB rows."""
    pos = [s[0] for s in stops]
    cols = np.array([s[1] for s in stops], dtype=float)
    t = np.linspace(0, 1, n)
    out = np.zeros((n, 3))
    for c in range(3):
        out[:, c] = np.interp(t, pos, cols[:, c])
    return out


def diagonal_gradient(w, h, stops):
    """135deg-style linear gradient: top-left to bottom-right."""
    xx, yy = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h))
    t = (xx + yy) / 2
    flat = ramp(stops, 512)
    idx = np.clip((t * 511).astype(int), 0, 511)
    return Image.fromarray(flat[idx].astype("uint8"), "RGB")


def og_card(path, w=1200, h=630):
    """White card, soft brand wash, the logo, tagline and domain."""
    card = Image.new("RGB", (w, h), WHITE)

    # soft diagonal brand wash across the whole card
    wash = diagonal_gradient(w, h, STOPS).convert("RGBA")
    wash.putalpha(16)
    card = Image.alpha_composite(card.convert("RGBA"), wash)

    # blurred brand blob, bottom right
    blob = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(blob).ellipse((w - 520, h - 300, w + 180, h + 320),
                                 fill=STOPS[2][1] + (26,))
    ImageDraw.Draw(blob).ellipse((w - 640, h - 180, w - 40, h + 280),
                                 fill=STOPS[1][1] + (22,))
    card = Image.alpha_composite(card, blob.filter(ImageFilter.GaussianBlur(70)))

    card.alpha_composite(logo("logo-3d.png", 780, 200), (88, 110))

    draw = ImageDraw.Draw(card)
    draw.text((88, 372), "Every mile of the RV life, one toolkit.",
              font=ImageFont.truetype(FONT_REGULAR, 38), fill=INK_2, anchor="la")
    draw.text((88, 442), "Free RV tools, RV repair directory, and plain-English guides.",
              font=ImageFont.truetype(FONT_REGULAR, 30), fill=INK_3, anchor="la")

    rule = diagonal_gradient(140, 7, STOPS).convert("RGBA")
    card.alpha_composite(rule, (88, 512))
    draw.text((88, 546), "originrv.com", font=ImageFont.truetype(FONT_REGULAR, 27),
              fill=INK_2, anchor="la")

    bar = diagonal_gradient(w, 10, STOPS).convert("RGBA")
    card.alpha_composite(bar, (0, h - 10))
    card.convert("RGB").save(path, "PNG", optimize=True)


def ico_bytes(frames):
    """Minimal multi-frame ICO container (PNG-compressed frames).

    PIL can only downscale one master into an .ico, which would throw away the
    per-size framing of T's 16, 32 and 48 exports. The container is written by
    hand instead of shelling out to ImageMagick for one file.
    """
    n = len(frames)
    offset = 6 + 16 * n
    entries, blobs = b"", b""
    for img in frames:
        buf = io.BytesIO()
        img.save(buf, "PNG", optimize=True)
        data = buf.getvalue()
        w, h = (0 if img.width >= 256 else img.width), (0 if img.height >= 256 else img.height)
        entries += struct.pack("<BBBBHHII", w, h, 0, 0, 1, 32, len(data), offset)
        blobs += data
        offset += len(data)
    return struct.pack("<HHH", 0, 1, n) + entries + blobs


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, n in (("favicon-16.png", 16), ("favicon-32.png", 32)):
        pin(n).save(OUT / name, "PNG", optimize=True)
    for name, n in (("apple-touch-icon.png", 180), ("icon-192.png", 192),
                    ("icon-512.png", 512)):
        pin(n, 0.78, PLATE).save(OUT / name, "PNG", optimize=True)
    for tag in ("", "-dark"):
        for name, w, h in (("logo-lockup", 480, 135), ("lockup-960", 960, 270)):
            logo("logo-3d%s.png" % tag, w, h).save(OUT / (name + tag + ".png"),
                                                   "PNG", optimize=True)
    pin(512).save(ROOT / "assets" / "towsafe" / "aistudio" / "originrv-logo.webp",
                  "WEBP", lossless=True)
    print("  wrote  favicons, app icons, logos and the calculator pin")

    frames = [pin(n) for n in (16, 32, 48)]
    # legacy default lookup is /favicon.ico, so it lives at the site root
    (ROOT / "favicon.ico").write_bytes(ico_bytes(frames))
    with Image.open(ROOT / "favicon.ico") as check:
        sizes = sorted(check.ico.sizes())
    assert sizes == [(16, 16), (32, 32), (48, 48)], "favicon.ico frames: %s" % sizes
    print("  wrote  favicon.ico (%s)" % ", ".join("%d" % s[0] for s in sizes))

    # Android masks to a circle of 80% of the canvas, so the pin sits well inside it
    pin(512, 0.64, PLATE).save(OUT / "icon-maskable-512.png", "PNG", optimize=True)
    print("  wrote  assets/img/brand/icon-maskable-512.png")

    og_card(OUT / "og-default.png")
    print("  wrote  assets/img/brand/og-default.png (1200x630)")

    (ROOT / "site.webmanifest").write_text(
        '{\n'
        '  "name": "OriginRV",\n'
        '  "short_name": "OriginRV",\n'
        '  "description": "Free RV tools, plain-English guides, and an RV repair directory.",\n'
        '  "start_url": "/",\n'
        '  "display": "standalone",\n'
        '  "background_color": "#ffffff",\n'
        '  "theme_color": "' + THEME_COLOR + '",\n'
        '  "icons": [\n'
        '    { "src": "assets/img/brand/icon-192.png", "sizes": "192x192", "type": "image/png" },\n'
        '    { "src": "assets/img/brand/icon-512.png", "sizes": "512x512", "type": "image/png" },\n'
        '    { "src": "assets/img/brand/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }\n'
        '  ]\n'
        '}\n', encoding="utf-8")
    print("  wrote  site.webmanifest")


if __name__ == "__main__":
    main()
