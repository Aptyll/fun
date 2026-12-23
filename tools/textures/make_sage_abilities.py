"""Paints the Lantern Sage's ability icons: public/hud/sage-<role>.webp. One lamp in each, and what its light does there.

Usage: make_sage_abilities.py [sheet.png]
"""
import math
import sys

import numpy as np
from scipy import ndimage as nd

from make_abilities import X, Y, draw, glow, ground, over, paint, pts, ramp, rgb, sparks, sweep
from make_wayfinder_abilities import light, turned

ROOF = [(0, "#16384a"), (0.5, "#3f7d92"), (1, "#a9d8dc")]


def rays(base, x, y, r0, r1, n, wide, turn=0.0, only=lambda i: True, k=1.2):
    """Wedges of light standing around a point."""
    return light(base, draw(lambda d: [d.polygon(turned([(-wide * 0.35, -r0), (-wide, -r1 * 0.80), (0, -r1 * (1 if i % 2 == 0 else 0.84)), (wide, -r1 * 0.80), (wide * 0.35, -r0)], x, y, turn + i * 360 / n), fill=255) for i in range(n) if only(i)]), 0.045, k)


def lamp(base, x, y, s, angle=0.0):
    """The lamp: ring, roof, lit panes and floor. `s` is its height."""
    at = lambda shape: turned(shape, x, y, angle, s)
    panes = draw(lambda d: d.polygon(at([(-0.21, -0.12), (0.21, -0.12), (0.25, 0.10), (0.20, 0.33), (-0.20, 0.33), (-0.25, 0.10)]), fill=255))
    base = glow(glow(base, panes, 0.16 * s, "#ff8a1e", 1.0), panes, 0.05 * s, "#ffc04a", 0.8)
    whole = draw(lambda d: [d.polygon(at(p), fill=255) for p in ([(-0.38, -0.08), (-0.07, -0.36), (0.07, -0.36), (0.38, -0.08)], [(-0.27, 0.32), (0.27, 0.32), (0.18, 0.46), (-0.18, 0.46)], [(-0.27, -0.12), (0.27, -0.12), (0.30, 0.10), (0.26, 0.36), (-0.26, 0.36), (-0.30, 0.10)])])
    base = over(base, rgb("#0a1018"), np.clip(nd.gaussian_filter(whole, 7) * 1.6, 0, 1) * 0.85)
    base = over(base, rgb("#7a4a1c"), whole)
    core = np.exp(-(((X - x) ** 2 + (Y - y - 0.1 * s) ** 2) / (0.16 * s) ** 2))
    base = over(base, ramp(np.clip(0.35 + 0.75 * core, 0, 1), [(0, "#d8740f"), (0.45, "#ffb63c"), (1, "#fffbe4")]), nd.gaussian_filter(panes, 1))
    roof = draw(lambda d: d.polygon(at([(-0.40, -0.08), (-0.08, -0.37), (0.08, -0.37), (0.40, -0.08)]), fill=255))
    base = over(base, ramp(np.clip(0.9 - (Y - y + 0.40 * s) / (0.36 * s) * 0.7 - (X - x) / s * 0.6, 0, 1), ROOF), nd.gaussian_filter(roof, 1))
    gold = draw(lambda d: [d.polygon(at(p), fill=255) for p in ([(-0.42, -0.11), (0.42, -0.11), (0.40, -0.045), (-0.40, -0.045)], [(-0.28, 0.32), (0.28, 0.32), (0.20, 0.45), (-0.20, 0.45)], [(-0.035, -0.12), (0.035, -0.12), (0.035, 0.34), (-0.035, 0.34)])])
    def ring(d):
        for r, f in ((0.105, 255), (0.055, 0)):
            d.polygon(at([(math.cos(t) * r, -0.45 + math.sin(t) * r) for t in np.linspace(0, 2 * math.pi, 40)]), fill=f)
    gold = np.maximum(gold, draw(ring))
    return over(base, ramp(np.clip(0.85 - (X - x) / s * 0.7 - (Y - y) / s * 0.4, 0, 1), [(0, "#7a4310"), (0.5, "#d99a34"), (1, "#fff0b4")]), nd.gaussian_filter(gold, 1))


def around():
    b = ground(41, "#0a1420", "#27597a")
    b = rays(b, 0.5, 0.52, 0.24, 0.48, 12, 0.055)
    return sparks(lamp(b, 0.5, 0.52, 0.50), 5, 12, ((0.2, 0.3), (0.8, 0.7)), 0.08)


def arrive():
    b = ground(42, "#0c1226", "#3a4a8c", (0.7, 0.35))
    b = light(b, draw(lambda d: d.polygon(sweep(0.66, 0.86, 0.56, 182, 292, 0.20, 1.0, 0.92), fill=255)), 0.07, 1.6)
    b = light(b, draw(lambda d: d.polygon(sweep(0.70, 0.98, 0.50, 190, 262, 0.05, 1.0, 0.9), fill=255)), 0.03, 0.8)
    return sparks(lamp(b, 0.72, 0.34, 0.42, 14), 7, 22, ((0.12, 0.8), (0.5, 0.4)), 0.09, (-0.7, 0.7))


def ahead():
    b = ground(43, "#0b1522", "#2c5c74", (0.3, 0.7))
    cone = draw(lambda d: d.polygon(pts([(0.30, 0.60), (1.02, 0.24), (1.02, 0.86), (0.30, 0.68)]), fill=255))
    far = np.clip(1.15 - np.hypot(X - 0.27, Y - 0.63) * 0.85, 0.25, 1)
    b = glow(b, cone, 0.05, "#ff8a1e", 0.5)
    b = over(b, ramp(far, [(0, "#b8600f"), (0.5, "#ffb43c"), (1, "#fff6d0")]), nd.gaussian_filter(cone, 5) * far * 0.95)
    return sparks(lamp(b, 0.29, 0.58, 0.52, -8), 9, 18, ((0.55, 0.55), (0.92, 0.55)), 0.09, (1, 0))


def guard():
    b = ground(44, "#0a1118", "#2f6a5e", (0.5, 0.6))
    # a doorway of light to stand in
    def arch(d):
        for g, f in ((0, 255), (0.075, 0)):
            d.pieslice(pts([(0.13 + g, 0.08 + g), (0.87 - g, 0.82 - g)]), 180, 360, fill=f)
            d.rectangle(pts([(0.13 + g, 0.44), (0.87 - g, 0.93)]), fill=f)
    b = light(b, draw(arch), 0.035, 1.5)
    inside = draw(lambda d: (d.pieslice(pts([(0.205, 0.155), (0.795, 0.745)]), 180, 360, fill=255), d.rectangle(pts([(0.205, 0.44), (0.795, 0.93)]), fill=255)))
    b = over(b, rgb("#c8741c"), nd.gaussian_filter(inside, 4) * np.clip((Y - 0.1) * 0.75, 0, 0.6))
    return lamp(b, 0.5, 0.56, 0.50)


def call():
    b = ground(45, "#0b1020", "#41407e", (0.5, 0.4))
    pool = draw(lambda d: d.ellipse(pts([(0.12, 0.76), (0.88, 0.96)]), fill=255))
    b = light(b, pool, 0.09, 1.0)
    fall = draw(lambda d: d.polygon(pts([(0.40, 0.45), (0.60, 0.45), (0.84, 0.86), (0.16, 0.86)]), fill=255))
    b = over(b, rgb("#ffb64a"), nd.gaussian_filter(fall, 8) * 0.55)
    b = rays(b, 0.5, 0.35, 0.22, 0.44, 12, 0.040, 0, lambda i: i not in (5, 6, 7), 0.9)
    return lamp(b, 0.5, 0.35, 0.46)


def dodge():
    b = ground(46, "#0b1620", "#2f6a80", (0.62, 0.5))
    for y, l, w in ((0.27, 0.42, 0.030), (0.50, 0.50, 0.040), (0.73, 0.42, 0.030)):
        b = light(b, draw(lambda d: d.polygon(pts([(0.05, y), (0.05 + l, y - w), (0.05 + l, y + w)]), fill=255)), 0.03, 0.9)
    b = light(b, draw(lambda d: d.polygon(pts([(0.46, 0.15), (0.62, 0.15), (0.90, 0.5), (0.62, 0.85), (0.46, 0.85), (0.67, 0.5)]), fill=255)), 0.06)
    return sparks(b, 11, 16, ((0.1, 0.35), (0.4, 0.65)), 0.09, (-1, 0))


if __name__ == "__main__":
    paint({f"sage-{f.__name__}": f for f in (around, arrive, ahead, guard, call, dodge)}, *sys.argv[1:])
