"""Paints the ability icons on the on-screen display: public/hud/<role>.webp.

Each shape is drawn once in plain lines, then set alight: licked into tongues by noise and coloured by depth, from red at the rim to
white gold in the middle. The ground behind each has its own hue, so they can be told apart from the corner of an eye.
Usage: make_abilities.py [sheet.png]   (also draws all of them at game size on one picture)
"""
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd

N, OUT = 512, 128
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
Y, X = np.mgrid[0:N, 0:N] / N
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255


def noise(seed, cell, octaves=4):
    r, out, amp = np.random.default_rng(seed), np.zeros((N, N)), 1.0
    for _ in range(octaves):
        n = max(2, int(N / cell)) + 3
        out += amp * nd.zoom(r.random((n, n)), (N + 8) / (n - 3), order=3)[:N, :N]
        cell, amp = cell / 2, amp / 2
    out -= out.min()
    return out / out.max()


def draw(f):
    im = Image.new("L", (N, N), 0)
    f(ImageDraw.Draw(im))
    return np.asarray(im, float) / 255


def pts(l):
    return [(x * N, y * N) for x, y in l]


def sweep(cx, cy, r, a0, a1, wide, flat=1.0, head=0.72):
    """A stroke along an arc that swells towards its head and ends in a point. Angles in degrees, clockwise from the right."""
    outer, inner = [], []
    for k in range(61):
        u = k / 60
        a, w = math.radians(a0 + (a1 - a0) * u), wide * (u / head) ** 1.3 if u < head else wide * max(0, 1 - (u - head) / (1 - head)) ** 0.8
        for l, s in ((outer, w * 0.5), (inner, -w * 0.5)):
            l.append((cx + math.cos(a) * (r + s), cy + math.sin(a) * (r + s) * flat))
    return pts(outer + inner[::-1])


def ramp(v, stops):
    out = np.zeros(v.shape + (3,))
    x = [s[0] for s in stops]
    for i in range(3):
        out[..., i] = np.interp(v, x, [rgb(s[1])[i] for s in stops])
    return out


FIRE = [(0, "#7e1408"), (0.18, "#c8300e"), (0.42, "#f2701a"), (0.68, "#ffb43c"), (0.88, "#ffe48c"), (1, "#fff8dc")]


def alight(mask, seed, flow=(0.0, 1.0), lick=0.05, thick=0.05):
    """Mask to fire: colour and cover. `flow` is where the tongues point away from."""
    a, b = noise(seed, 70), noise(seed + 1, 34, 3)
    push = lick * N * (a - 0.42) * 1.6 + lick * N * 0.5 * (b - 0.5)
    m = nd.map_coordinates(nd.gaussian_filter(mask, 2), [Y * N + flow[1] * push + (b - 0.5) * 9, X * N + flow[0] * push + (a - 0.5) * 9], order=1)
    d = nd.distance_transform_edt(m > 0.45) / (thick * N)
    heat = np.clip(d, 0, 1) ** 0.8 * (0.80 + 0.32 * b)
    return ramp(np.clip(heat, 0, 1), FIRE), nd.gaussian_filter(np.clip((m - 0.3) * 4, 0, 1), 1.2)


def ground(seed, dark, light, at=(0.5, 0.5)):
    n = 0.65 * noise(seed, 120, 3) + 0.35 * nd.gaussian_filter(noise(seed + 9, 26, 3), (2, 9))
    v = np.clip(1.05 - np.hypot(X - at[0], Y - at[1]) * 1.55 + (n - 0.5) * 0.6, 0, 1)
    return rgb(dark) * (1 - v[..., None]) + rgb(light) * v[..., None]


def over(base, col, a):
    return base * (1 - a[..., None]) + col * a[..., None]


def glow(base, mask, r, col, k):
    g = nd.gaussian_filter(mask, r * N)
    return 1 - (1 - base) * (1 - np.clip(g * k, 0, 1)[..., None] * rgb(col))


def sparks(base, seed, n, where, spread, way=(0, -1)):
    r = np.random.default_rng(seed)
    def f(d):
        for _ in range(n):
            u, s = r.random(), r.uniform(0.004, 0.011)
            x, y = (where[0][i] + (where[1][i] - where[0][i]) * u + r.normal() * spread for i in (0, 1))
            l = r.uniform(1, 4) * s
            d.line(pts([(x, y), (x - way[0] * l, y - way[1] * l)]), fill=255, width=int(s * N))
            d.ellipse(pts([(x - s / 2, y - s / 2), (x + s / 2, y + s / 2)]), fill=255)
    m = draw(f)
    return over(glow(base, m, 0.012, "#ff8a2a", 1.6), rgb("#ffe6a0"), m)


def steel(base, blade, shade, rim="#fff2cc"):
    """A sword in front of the fire: cold metal with one lit half."""
    m = draw(lambda d: d.polygon(pts(blade), fill=255))
    h = draw(lambda d: d.polygon(pts(shade), fill=255))
    out = over(base, rgb("#1c0d12"), np.clip(nd.gaussian_filter(m, 7) * 1.7, 0, 1))
    out = over(out, ramp(1 - Y * 0.7, [(0, "#6d7690"), (1, "#eef2ff")]), nd.gaussian_filter(m, 1))
    out = over(out, rgb("#59607c"), nd.gaussian_filter(h * m, 1) * 0.75)
    edge = m - nd.binary_erosion(m > 0.5, iterations=4)
    return over(out, rgb(rim), np.clip(edge, 0, 1) * 0.85)


def fire(base, shape, seed, r=0.045, k=1.5, **how):
    col, a = alight(shape, seed, **how)
    base = glow(glow(base, a, r * 2.4, "#ff4a12", k * 0.7), a, r, "#ff7a1e", k * 0.7)
    base = over(base, rgb("#2a0806"), np.clip(nd.gaussian_filter(a, 5) * 1.4 - a, 0, 1) * 0.5)
    return over(base, col, a)


def around():
    b = ground(1, "#1d0a16", "#8c2a1c")
    # one swing all the way round, and the blade that made it
    b = fire(b, draw(lambda d: d.polygon(sweep(0.5, 0.52, 0.32, -30, 275, 0.20, 0.86, 0.8), fill=255)), 11, lick=0.04, thick=0.075)
    turn = lambda l: [(0.5 + (x - 0.5) * 0.64 - (y - 0.5) * 0.77, 0.5 + (x - 0.5) * 0.77 + (y - 0.5) * 0.64) for x, y in l]
    b = steel(b, turn([(0.5, 0.06), (0.555, 0.17), (0.55, 0.62), (0.45, 0.62), (0.445, 0.17)]), turn([(0.5, 0.05), (0.58, 0.15), (0.57, 0.63), (0.5, 0.63)]))
    for l, c in (([(0.36, 0.615), (0.64, 0.615), (0.64, 0.675), (0.36, 0.675)], "#e0a848"), ([(0.468, 0.67), (0.532, 0.67), (0.532, 0.83), (0.468, 0.83)], "#6b3a30"), ([(0.5, 0.81), (0.55, 0.86), (0.5, 0.91), (0.45, 0.86)], "#f2c868")):
        m = draw(lambda d: d.polygon(pts(turn(l)), fill=255))
        b = over(over(b, rgb("#1c0d12"), np.clip(nd.gaussian_filter(m, 6) * 1.5, 0, 1)), rgb(c), nd.gaussian_filter(m, 1))
    return sparks(b, 5, 22, ((0.15, 0.2), (0.85, 0.8)), 0.12)


def arrive():
    b = ground(2, "#170c1c", "#7a3a1e", (0.5, 0.8))
    burst = []
    for i in range(23):
        a, r = math.pi * (1 + i / 22), (0.43 if i % 2 == 0 else 0.17) * (1 if i % 4 else 0.86)
        burst.append((0.5 + math.cos(a) * r, 0.80 + math.sin(a) * r * 0.92))
    s = draw(lambda d: (d.polygon(pts(burst), fill=255), d.ellipse(pts([(0.12, 0.72), (0.88, 0.90)]), fill=255)))
    b = fire(b, s, 21, lick=0.05, thick=0.12)
    blade = [(0.5, 0.86), (0.43, 0.74), (0.43, 0.30), (0.57, 0.30), (0.57, 0.74)]
    b = steel(b, blade, [(0.5, 0.86), (0.5, 0.28), (0.6, 0.28), (0.6, 0.8)])
    for box, c in (((0.30, 0.235, 0.70, 0.305), "#e0a848"), ((0.465, 0.09, 0.535, 0.24), "#6b3a30"), ((0.445, 0.055, 0.555, 0.125), "#f2c868")):
        m = draw(lambda d: d.rounded_rectangle([v * N for v in box], 16, fill=255))
        b = over(over(b, rgb("#1c0d12"), np.clip(nd.gaussian_filter(m, 6) * 1.5, 0, 1)), rgb(c) * (1.15 - (Y[..., None] - box[1]) * 2.2), m)
    return sparks(np.clip(b, 0, 1), 6, 22, ((0.1, 0.55), (0.9, 0.55)), 0.10)


def ahead():
    b = ground(3, "#1c0e14", "#94501a", (0.62, 0.4))
    def moon(cx, cy, r, w):
        out = [(cx + math.cos(a) * r, cy + math.sin(a) * r) for a in np.radians(np.linspace(-128, 38, 50))]
        k, back = r * (1 + w), np.radians(np.linspace(30, -120, 50))
        ox, oy = cx - w * r * 1.0, cy + w * r * 1.0
        return pts(out + [(ox + math.cos(a) * r * 0.93, oy + math.sin(a) * r * 0.93) for a in back])
    s = draw(lambda d: d.polygon(moon(0.38, 0.62, 0.27, 0.34), fill=150))
    b = fire(b, (s > 0.3) * 1.0, 31, lick=0.05, thick=0.09, flow=(-0.7, 0.7), k=0.8) * 0.62 + b * 0.38
    s = draw(lambda d: d.polygon(moon(0.45, 0.55, 0.42, 0.36), fill=255))
    b = fire(b, s, 33, lick=0.07, thick=0.09, flow=(-0.7, 0.7))
    return sparks(b, 7, 26, ((0.15, 0.45), (0.55, 0.88)), 0.09, (0.7, -0.7))


def guard():
    b = ground(4, "#0f1220", "#3e4468")
    def shield(k, y=0.0):
        half = [(0, -0.42), (0.16, -0.36), (0.345, -0.32), (0.355, -0.05), (0.27, 0.20), (0.13, 0.35), (0, 0.44)]
        return pts([(0.5 + x * k, 0.5 + y + v * k) for x, v in half] + [(0.5 - x * k, 0.5 + y + v * k) for x, v in half[::-1]])
    s = draw(lambda d: (d.polygon(shield(1.0), fill=255), d.polygon(shield(0.68), fill=0)))
    b = fire(b, s, 41, lick=0.035, thick=0.055)
    inner = nd.gaussian_filter(draw(lambda d: d.polygon(shield(0.70), fill=255)), 3)
    b = over(b, ramp(np.clip(1.15 - Y, 0, 1), [(0, "#3a1018"), (1, "#8a2a24")]), inner * 0.75)
    flame = [(0.5, 0.235), (0.565, 0.36), (0.63, 0.46), (0.635, 0.59), (0.57, 0.69), (0.5, 0.72), (0.43, 0.69), (0.365, 0.59), (0.375, 0.47), (0.43, 0.42), (0.455, 0.34)]
    return sparks(fire(b, draw(lambda d: d.polygon(pts(flame), fill=255)), 43, lick=0.03, thick=0.11), 8, 14, ((0.2, 0.2), (0.8, 0.2)), 0.09)


def call():
    b = ground(5, "#100d26", "#54306a", (0.36, 0.66))
    c = (0.355, 0.655)
    s = draw(lambda d: [d.polygon(pts([(c[0] + x * w, c[1] + y * w) for x, y in ((-0.72, -0.72), (0.72, 0.72))] + [(c[0] + 0.18 * w + tx, c[1] + 0.10 * w - ty), (c[0] - 0.02 * w + tx, c[1] - 0.10 * w - ty)]), fill=255)
                        for w, tx, ty in ((0.20, 0.55, 0.55), (0.10, 0.30, 0.52), (0.10, 0.52, 0.30))])
    b = fire(b, s, 51, lick=0.06, thick=0.075, flow=(-0.7, 0.7))
    star = [(c[0] + math.sin(math.pi * i / 4) * r, c[1] - math.cos(math.pi * i / 4) * r) for i in range(8) for r in [0.30 if i % 2 == 0 else 0.105]]
    b = fire(b, draw(lambda d: (d.polygon(pts(star), fill=255), d.ellipse(pts([(c[0] - 0.125, c[1] - 0.125), (c[0] + 0.125, c[1] + 0.125)]), fill=255))), 53, lick=0.012, thick=0.085, k=2.2)
    return sparks(b, 9, 24, ((0.45, 0.5), (0.95, 0.1)), 0.08, (-0.7, 0.7))


def dodge():
    b = ground(6, "#0e1a1c", "#3c5a44", (0.62, 0.5))
    s = draw(lambda d: [d.polygon(pts([(0.05 + o, y), (0.60 + o, y - w), (0.60 + o, y + w)]), fill=255) for y, w, o in ((0.28, 0.028, 0.03), (0.50, 0.045, -0.02), (0.72, 0.028, 0.03))])
    b = fire(b, s, 61, lick=0.025, thick=0.04, flow=(1, 0), k=0.9)
    chev = lambda x, w: pts([(x, 0.16), (x + w, 0.16), (x + w + 0.24, 0.5), (x + w, 0.84), (x, 0.84), (x + 0.18, 0.5)])
    b = fire(b, draw(lambda d: d.polygon(chev(0.50, 0.13), fill=255)), 63, lick=0.03, thick=0.075, flow=(1, 0))
    return sparks(b, 10, 18, ((0.08, 0.3), (0.5, 0.7)), 0.08, (1, 0))


def watchfire():
    """A fire bowl on three iron legs, the kind that stands at the road, and the circle it guards."""
    b = ground(7, "#160c18", "#6e3420", (0.5, 0.42))
    circle = draw(lambda d: (d.ellipse(pts([(0.06, 0.70), (0.94, 0.97)]), fill=255), d.ellipse(pts([(0.115, 0.728), (0.885, 0.942)]), fill=0)))
    b = fire(b, circle, 71, lick=0.02, thick=0.03, k=0.8)
    legs = [[(0.30, 0.50), (0.36, 0.50), (0.25, 0.90), (0.20, 0.90)], [(0.64, 0.50), (0.70, 0.50), (0.80, 0.90), (0.75, 0.90)], [(0.47, 0.60), (0.53, 0.60), (0.52, 0.95), (0.48, 0.95)]]
    tongues = [(0.22, 0.52), (0.20, 0.38), (0.27, 0.27), (0.30, 0.37), (0.36, 0.30), (0.40, 0.17), (0.52, 0.03), (0.55, 0.17), (0.63, 0.29), (0.68, 0.22), (0.71, 0.34), (0.79, 0.30), (0.80, 0.42), (0.78, 0.52)]
    b = fire(b, draw(lambda d: (d.polygon(pts(tongues), fill=255), d.ellipse(pts([(0.20, 0.44), (0.80, 0.58)]), fill=255))), 73, lick=0.04, thick=0.11, k=1.8)
    bowl = [(0.17, 0.51), (0.83, 0.51), (0.83, 0.555), (0.77, 0.575), (0.70, 0.67), (0.58, 0.725), (0.42, 0.725), (0.30, 0.67), (0.23, 0.575), (0.17, 0.555)]
    for shapes, dark, light in ((legs, "#3a2a34", "#a08088"), ([bowl], "#4a3038", "#e0a878")):
        m = draw(lambda d: [d.polygon(pts(l), fill=255) for l in shapes])
        b = over(over(b, rgb("#120a0c"), np.clip(nd.gaussian_filter(m, 7) * 1.5, 0, 1)), ramp(np.clip(1.75 - Y * 1.6, 0, 1), [(0, dark), (1, light)]), nd.gaussian_filter(m, 1))
    return sparks(b, 12, 18, ((0.25, 0.25), (0.75, 0.15)), 0.09)


ALL = dict(around=around, arrive=arrive, ahead=ahead, guard=guard, call=call, dodge=dodge, watchfire=watchfire)


def paint(icons, sheet=None):
    """Writes each icon to public/hud/<name>.webp. `sheet` is a picture of all of them, also at game size."""
    os.makedirs(os.path.join(ROOT, "public", "hud"), exist_ok=True)
    all_ = Image.new("RGB", (len(icons) * 270, 340), (60, 46, 44))
    for i, (name, f) in enumerate(icons.items()):
        a = np.clip(f(), 0, 1)
        a *= (1 - 0.55 * np.clip(np.maximum(abs(X - 0.5), abs(Y - 0.5)) * 2 - 0.72, 0, 1) / 0.28)[..., None]  # darker towards the moulding
        im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
        im.resize((OUT, OUT), Image.LANCZOS).save(os.path.join(ROOT, "public", "hud", name + ".webp"), quality=90, method=6)
        all_.paste(im.resize((256, 256), Image.LANCZOS), (i * 270 + 7, 7))
        all_.paste(im.resize((54, 54), Image.LANCZOS), (i * 270 + 108, 275))
    if sheet:
        all_.save(sheet)


if __name__ == "__main__":
    paint(ALL, *sys.argv[1:])
