"""Рисует иконки Obscura через Pillow (без внешних SVG-бинарей).
Запуск: python scripts/make_icons.py
"""
import math
import os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), "..", "src-tauri", "icons")
os.makedirs(OUT, exist_ok=True)

S = 1024
BG = (10, 10, 15, 255)
TEAL = (0, 212, 170)
BLUE = (0, 136, 255)
VIOLET = (108, 0, 255)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def grad_color(t):
    if t < 0.5:
        return lerp(TEAL, BLUE, t / 0.5)
    return lerp(BLUE, VIOLET, (t - 0.5) / 0.5)


def rounded_mask(size, radius):
    m = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return m


def radial_glow(size, center, r, color, alpha_max):
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    steps = 28
    for i in range(steps, 0, -1):
        rr = r * i / steps
        a = int(alpha_max * (1 - i / steps) ** 2)
        if a <= 0:
            continue
        d.ellipse(
            [center[0] - rr, center[1] - rr, center[0] + rr, center[1] + rr],
            fill=(color[0], color[1], color[2], a),
        )
    return layer


def ring(size, center, r, width, colors=True, opacity=255):
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    steps = 240
    for i in range(steps):
        a0 = 360 * i / steps
        a1 = a0 + 360 / steps + 1
        col = grad_color(i / steps) if colors else TEAL
        d.arc(
            [center[0] - r, center[1] - r, center[0] + r, center[1] + r],
            a0, a1, fill=(*col, opacity), width=width,
        )
    return layer


def shield(draw, cx, cy, scale, color, width):
    """Щит внутри зрачка (контур)."""
    h = 34 * scale
    w = 22 * scale
    draw.line(
        [
            (cx, cy - h), (cx - w, cy - h * 0.55),
            (cx - w * 0.92, cy + h * 0.25),
            (cx, cy + h),
            (cx + w * 0.92, cy + h * 0.25),
            (cx + w, cy - h * 0.55),
            (cx, cy - h),
        ],
        fill=(*color, 255), width=int(width), joint="curve",
    )
    draw.line([(cx, cy - h * 0.45), (cx, cy + h * 0.3)], fill=(*color, 255), width=int(width * 0.8))
    rr = width * 0.9
    draw.ellipse([cx - rr, cy + h * 0.55 - rr, cx + rr, cy + h * 0.55 + rr], fill=(*color, 255))


def render(size):
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # фон
    d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=BG)
    c = (S // 2, S // 2)
    # свечение
    img.alpha_composite(radial_glow(S, c, int(S * 0.40), TEAL, 95))
    # внешнее кольцо (тонкое)
    img.alpha_composite(ring(S, c, int(S * 0.40), max(2, S // 128), opacity=90))
    # радужка
    img.alpha_composite(ring(S, c, int(S * 0.295), max(4, S // 52), opacity=255))
    # зрачок
    r = int(S * 0.172)
    d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=(0, 0, 0, 255))
    # щит
    sd = ImageDraw.Draw(img)
    shield(sd, c[0], c[1] - int(S * 0.01), S / 512 * 1.55, TEAL, max(2, S // 150))
    # блик
    gl = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(gl)
    rx, ry = int(S * 0.055), int(S * 0.036)
    gx, gy = c[0] - int(S * 0.115), c[1] - int(S * 0.115)
    gd.ellipse([gx - rx, gy - ry, gx + rx, gy + ry], fill=(255, 255, 255, 42))
    img.alpha_composite(gl)

    if size != S:
        img = img.resize((size, size), Image.LANCZOS)
    return img


master = render(1024)
master.save(os.path.join(OUT, "icon.png"))

sizes = [32, 128, 256, 512]
for s in sizes:
    render(s).save(os.path.join(OUT, f"{s}x{s}.png"))
render(256).save(os.path.join(OUT, "128x128@2x.png"))
render(512).save(os.path.join(OUT, "icon-512.png"))

# Windows .ico
render(256).save(
    os.path.join(OUT, "icon.ico"),
    sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
)

# macOS .icns (структура iconset → icns пишет tauri/скрипт; Pillow умеет .icns в новых версиях)
try:
    render(512).save(
        os.path.join(OUT, "icon.icns"),
        sizes=[(16, 16), (32, 32), (64, 64), (128, 128), (256, 256), (512, 512)],
    )
    print("icns ok")
except Exception as e:  # noqa: BLE001
    print("icns skipped:", e)

# Android mipmaps (готовые PNG, пригодятся при ручной замене)
adbases = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
gen = os.path.join(os.path.dirname(__file__), "..", "src-tauri", "gen")
for name, px in adbases.items():
    folder = os.path.join(gen, "icons", f"mipmap-{name}")
    os.makedirs(folder, exist_ok=True)
    render(px).save(os.path.join(folder, "ic_launcher.png"))
    render(px).save(os.path.join(folder, "ic_launcher_round.png"))

print("done ->", os.path.abspath(OUT))
