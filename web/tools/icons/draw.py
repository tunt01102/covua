"""Draws the app icons of Cờ Tướng and Cờ Vây: a carved disc and two stones on a lit board.

  python web/tools/icons/draw.py            (needs Pillow, numpy, fonttools, brotli)

The character comes from the game's own subset of LXGW WenKai (SIL OFL 1.1).
"""
from io import BytesIO
from pathlib import Path

import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFilter, ImageFont

WEB = Path(__file__).resolve().parents[2]
S = 2048  # drawn at twice the final size
yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
rng = np.random.default_rng(7)


def noise(cells, stretch=(1, 1)):
    small = rng.random((max(2, cells // stretch[1]), max(2, cells // stretch[0]))).astype(np.float32)
    return np.asarray(Image.fromarray((small * 255).astype(np.uint8)).resize((S, S), Image.BICUBIC), np.float32) / 255


def mix(a, b, t):
    return np.array(a, np.float32) * (1 - t[..., None]) + np.array(b, np.float32) * t[..., None]


def board():
    grain = 0.55 * noise(160, (40, 1)) + 0.45 * noise(420, (60, 1))
    wood = mix((120, 72, 30), (214, 156, 84), grain * 0.75 + 0.15)
    fire = np.clip(1.15 - np.hypot(xx - 0.02, yy - 0.2) * 1.1, 0, 1) ** 1.6
    night = np.clip(1.1 - np.hypot(xx - 1.0, yy - 0.75) * 1.15, 0, 1) ** 1.4
    light = 0.30 + 0.75 * np.clip(1 - np.hypot(xx - 0.42, yy - 0.42) * 1.25, 0, 1)
    img = wood * light[..., None]
    img += np.array((120, 44, 4), np.float32) * fire[..., None] * 0.9
    img = img * (1 - night[..., None] * 0.62) + np.array((18, 42, 92), np.float32) * night[..., None] * 0.62
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).convert("RGBA")


def lines(img, xs, ys, width):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    pen = ImageDraw.Draw(layer)
    for x in xs:
        pen.line([(x * S + 5, 0), (x * S + 5, S)], fill=(255, 214, 150, 60), width=width)
        pen.line([(x * S, 0), (x * S, S)], fill=(30, 14, 4, 235), width=width)
    for y in ys:
        pen.line([(0, y * S + 5), (S, y * S + 5)], fill=(255, 214, 150, 60), width=width)
        pen.line([(0, y * S), (S, y * S)], fill=(30, 14, 4, 235), width=width)
    img.alpha_composite(layer)


def shadow(img, cx, cy, r, alpha=190):
    layer = Image.new("L", img.size, 0)
    ImageDraw.Draw(layer).ellipse([(cx - r + 0.03) * S, (cy - r + 0.05) * S, (cx + r + 0.03) * S, (cy + r + 0.05) * S], fill=alpha)
    dark = Image.new("RGBA", img.size, (6, 3, 2, 255))
    dark.putalpha(layer.filter(ImageFilter.GaussianBlur(S * 0.022)))
    img.alpha_composite(dark)


def paste_round(img, colour, cx, cy, r):
    d = np.hypot(xx - cx, yy - cy)
    alpha = np.clip((r - d) * S / 2, 0, 1)
    rgba = np.dstack([np.clip(colour, 0, 255), alpha * 255]).astype(np.uint8)
    img.alpha_composite(Image.fromarray(rgba, "RGBA"))


def stone(img, cx, cy, r, dark):
    shadow(img, cx, cy, r)
    d = np.clip(np.hypot(xx - cx, yy - cy) / r, 0, 1)
    dome = np.sqrt(1 - d * d)
    nx, ny = (xx - cx) / r, (yy - cy) / r
    lit = np.clip(-0.55 * nx - 0.6 * ny + 0.62 * dome, 0, 1)
    gloss = np.clip(1 - np.hypot(nx + 0.36, ny + 0.40) * 2.1, 0, 1) ** 2
    fire = np.clip(-nx * 0.9 - 0.25, 0, 1) * (d ** 4)
    cold = np.clip(nx * 0.8 + ny * 0.4 - 0.2, 0, 1) * (d ** 4)
    base = mix((8, 9, 13), (70, 74, 86), lit) if dark else mix((96, 92, 92), (252, 246, 232), lit ** 0.75)
    colour = base + np.array((255, 240, 215), np.float32) * gloss[..., None] * (0.62 if dark else 0.35)
    colour += np.array((255, 120, 30), np.float32) * fire[..., None] * 0.75 + np.array((50, 100, 210), np.float32) * cold[..., None] * 0.6
    paste_round(img, colour, cx, cy, r)


def disc(img, cx, cy, r, text):
    shadow(img, cx, cy, r, 215)
    for i in range(26):  # the side of the disc
        t = i / 25
        paste_round(img, mix((70, 38, 14), (170, 112, 54), np.clip(0.8 - (xx - cx + r) / (2 * r), 0, 1)) * (0.7 + 0.3 * t), cx + 0.012 * (1 - t), cy + 0.05 * (1 - t), r)
    d = np.hypot(xx - cx, yy - cy) / r
    grain = 0.6 * noise(120, (1, 22)) + 0.4 * noise(300, (1, 30))
    face = mix((206, 158, 96), (248, 218, 164), grain)
    lit = 1.08 - 0.42 * np.clip((xx - cx + yy - cy) / (2 * r) + 0.45, 0, 1)
    rim = np.clip((d - 0.90) * 10, 0, 1)
    face = face * lit[..., None] * (1 - 0.34 * rim[..., None])
    paste_round(img, face, cx, cy, r)

    font_file = TTFont(WEB / "src/xiangqi/scene/hanzi.woff2")
    font_file.flavor = None
    raw = BytesIO()
    font_file.save(raw)
    raw.seek(0)
    font = ImageFont.truetype(raw, int(r * S * 1.28))
    cut = Image.new("L", img.size, 0)
    pen = ImageDraw.Draw(cut)
    ring = lambda k, w: pen.ellipse([(cx - r * k) * S, (cy - r * k) * S, (cx + r * k) * S, (cy + r * k) * S], outline=255, width=w)
    ring(0.84, 26)
    ring(0.755, 9)
    pen.text((cx * S, cy * S), text, font=font, fill=255, anchor="mm", stroke_width=5)
    for offset, colour in (((7, 8), (255, 236, 196, 150)), ((-6, -7), (70, 8, 4, 255)), ((0, 0), (178, 24, 16, 255))):
        layer = Image.new("RGBA", img.size, colour)
        moved = Image.new("L", img.size, 0)
        moved.paste(cut, offset)
        layer.putalpha(moved.point(lambda v, a=colour[3]: v * a // 255))
        img.alpha_composite(layer)


def finish(img, game):
    edge = np.clip(1.12 - (np.hypot(xx - 0.5, yy - 0.5) * 1.25) ** 3, 0.25, 1)[..., None]
    out = np.asarray(img.convert("RGB"), np.float32) * edge
    path = WEB / "games" / game / "public/icon.png"
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS).save(path, optimize=True)
    print(path, path.stat().st_size)


icon = board()
lines(icon, (0.14, 0.86), (0.14, 0.86), 16)
disc(icon, 0.5, 0.48, 0.385, "帥")
finish(icon, "xiangqi")

icon = board()
lines(icon, (0.16, 0.5, 0.84), (0.16, 0.5, 0.84), 18)
stone(icon, 0.665, 0.33, 0.245, False)
stone(icon, 0.33, 0.67, 0.245, True)
finish(icon, "go")
