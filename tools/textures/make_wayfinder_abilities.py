"""Paints the Wayfinder's ability icons: public/hud/wayfinder-<role>.webp. Arrows of light and leaves, where the Emberblade has blades and fire.

Usage: make_wayfinder_abilities.py [sheet.png]
"""
import math
import sys

import numpy as np
from scipy import ndimage as nd

from make_abilities import N, X, Y, draw, glow, ground, noise, over, paint, pts, ramp, rgb, sparks, sweep

LIGHT = [(0, "#8a3606"), (0.3, "#dd6f12"), (0.7, "#ffa42e"), (1, "#ffd27a")]
LEAF = [(0, "#1a3a22"), (0.5, "#3c6a38"), (1, "#86a556")]


def turned(shape, x, y, angle, size=1.0):
    """Points around the origin, looking up, put in place. Angle in degrees, clockwise from up."""
    c, s = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    return pts([(x + (u * c - v * s) * size, y + (u * s + v * c) * size) for u, v in shape])


def light(base, shape, thick=0.035, k=1.4):
    """A shape made of light: white gold inside, amber at the rim, with a glow around it."""
    d = np.clip(nd.distance_transform_edt(shape > 0.5) / (thick * N), 0, 1)
    base = glow(glow(base, shape, 0.09, "#ff8a1e", k * 0.6), shape, 0.03, "#ffb43c", k * 0.7)
    base = over(base, rgb("#2a1606"), np.clip(nd.gaussian_filter(shape, 5) * 1.4 - shape, 0, 1) * 0.55)
    return over(base, ramp(d, LIGHT), nd.gaussian_filter(shape, 1.1))


def arrow(base, x, y, angle, long, wide=1.0, trail=0.0):
    """An arrow with its point at x, y. `trail` is the length of the streak behind it."""
    if trail:
        t = draw(lambda d: d.polygon(turned([(-0.030 * wide, long * 0.8), (0.030 * wide, long * 0.8), (0, long + trail)], x, y, angle), fill=255))
        base = over(glow(base, t, 0.03, "#ff9a2a", 0.9), rgb("#ffc85a"), nd.gaussian_filter(t, 4) * 0.7)
    w = 0.060 * wide
    return light(base, draw(lambda d: [d.polygon(turned(s, x, y, angle), fill=255) for s in (
        [(0, 0), (w * 1.1, w * 2.5), (w * 0.3, w * 2.0), (-w * 0.3, w * 2.0), (-w * 1.1, w * 2.5)],
        [(-w * 0.24, w), (w * 0.24, w), (w * 0.24, long), (-w * 0.24, long)],
        [(0, long - w * 1.9), (w * 0.72, long - w * 1.1), (w * 0.72, long + w * 0.5), (0, long - w * 0.5), (-w * 0.72, long + w * 0.5), (-w * 0.72, long - w * 1.1)])]), 0.022 * wide)


def leaf(base, x, y, angle, size, seed=0):
    """One painted leaf with a pale rib, lit from above."""
    half = [(0, -0.5), (0.13, -0.32), (0.21, -0.08), (0.17, 0.16), (0.06, 0.36), (0, 0.44)]
    m = draw(lambda d: d.polygon(turned(half + [(-u, v) for u, v in half[::-1]], x, y, angle, size), fill=255))
    rib = draw(lambda d: d.polygon(turned([(-0.012, 0.6), (0.022, 0.6), (0, -0.42)], x, y, angle, size), fill=255))
    side = draw(lambda d: d.polygon(turned([(0, -0.6), (0.4, -0.6), (0.4, 0.6), (0, 0.6)], x, y, angle, size), fill=255))
    base = over(base, rgb("#0a1408"), np.clip(nd.gaussian_filter(m, 7) * 1.5, 0, 1) * 0.8)
    base = over(base, ramp(np.clip(0.75 - 0.35 * side + 0.35 * (noise(seed + 70, 60, 2) - 0.5) - (Y - y) * 0.7, 0, 1), LEAF), nd.gaussian_filter(m, 1.1))
    return over(base, rgb("#c2cf8c"), nd.gaussian_filter(rib, 1) * 0.8)


def around():
    b = ground(21, "#0a120e", "#1c3a26")
    for i in range(8):
        a = math.radians(i * 45)
        b = arrow(b, 0.5 + math.sin(a) * 0.43, 0.5 - math.cos(a) * 0.43, i * 45, 0.27, 1.1)
    return sparks(b, 5, 10, ((0.4, 0.4), (0.6, 0.6)), 0.05)


def arrive():
    b = ground(22, "#0a120f", "#22422a", (0.5, 0.75))
    # over and away, with an arrow left for whoever follows
    b = light(b, draw(lambda d: d.polygon(sweep(0.44, 0.74, 0.34, 185, 345, 0.13, 1.45, 0.9), fill=255)), 0.05)
    b = light(b, draw(lambda d: d.polygon(turned([(0, -0.20), (0.17, 0.05), (0, 0.0), (-0.17, 0.05)], 0.775, 0.66, 172), fill=255)), 0.05)
    b = arrow(b, 0.40, 0.90, 197, 0.40, 1.25)
    for x, y, a, s in ((0.17, 0.82, 60, 0.26), (0.62, 0.86, -50, 0.22), (0.88, 0.26, 35, 0.22)):
        b = leaf(b, x, y, a, s, int(x * 90))
    return b


def ahead():
    b = ground(23, "#0a120e", "#26402a", (0.65, 0.35))
    # straight through three rings of air
    for k, (x, y, r) in enumerate(((0.33, 0.67, 0.20), (0.50, 0.50, 0.155), (0.65, 0.35, 0.11))):
        def ring(d, x=x, y=y, r=r):
            for s, f in ((r, 255), (r - 0.022, 0)):
                d.polygon(turned([(math.cos(t) * s, math.sin(t) * s * 0.42) for t in np.linspace(0, 2 * math.pi, 60)], x, y, 45), fill=f)
        m = draw(ring)
        b = over(glow(b, m, 0.02, "#c08a3a", 0.6), rgb("#d8b878"), nd.gaussian_filter(m, 1.5) * 0.8)
    b = arrow(b, 0.90, 0.10, 45, 0.80, 1.75, 0.3)
    return sparks(b, 7, 18, ((0.12, 0.7), (0.5, 0.9)), 0.08, (0.7, -0.7))


def guard():
    b = ground(24, "#070e0a", "#1c3a26")
    b = b * (1 - 0.65 * np.exp(-((X - 0.5) ** 2 + (Y - 0.5) ** 2) / 0.05))[..., None]
    for i in range(11):
        a = math.radians(i * 360 / 11)
        b = leaf(b, 0.5 + math.sin(a) * 0.335, 0.5 - math.cos(a) * 0.335, i * 360 / 11 + 62, 0.30 + 0.05 * (i % 3), i)
    # someone looks out of them
    eye = [(0.055 * math.cos(t), 0.046 * math.sin(t) - 0.016 * math.cos(t)) for t in np.linspace(0, 2 * math.pi, 40)]
    return light(b, draw(lambda d: [d.polygon(pts([(0.5 + s * (0.105 - u), 0.5 + v) for u, v in eye]), fill=255) for s in (1, -1)]), 0.035, 1.8)


def call():
    b = ground(25, "#0a1016", "#1e3c34", (0.5, 0.8))
    def ring(d):
        for s, f in ((1, 255), (0.86, 0)):
            d.ellipse(pts([(0.5 - 0.42 * s, 0.80 - 0.135 * s), (0.5 + 0.42 * s, 0.80 + 0.135 * s)]), fill=f)
    b = light(b, draw(ring), 0.02)
    for x, y, l in ((0.70, 0.60, 0.26), (0.27, 0.66, 0.28), (0.50, 0.84, 0.34)):
        b = arrow(b, x, y, 192, l, 1.15, 0.30)
    return sparks(b, 9, 16, ((0.2, 0.8), (0.8, 0.8)), 0.06)


def dodge():
    b = ground(26, "#0a1312", "#1f4034", (0.62, 0.5))
    for y, l, w in ((0.27, 0.42, 0.026), (0.50, 0.52, 0.036), (0.73, 0.42, 0.026)):
        b = light(b, draw(lambda d: d.polygon(pts([(0.06, y), (0.06 + l, y - w), (0.06 + l, y + w)]), fill=255)), 0.03, 0.9)
    chev = [(0.46, 0.15), (0.62, 0.15), (0.90, 0.5), (0.62, 0.85), (0.46, 0.85), (0.67, 0.5)]
    b = light(b, draw(lambda d: d.polygon(pts(chev), fill=255)), 0.06)
    for x, y, a, s in ((0.25, 0.40, 100, 0.22), (0.36, 0.88, 70, 0.2), (0.32, 0.13, 115, 0.18)):
        b = leaf(b, x, y, a, s, int(y * 50))
    return b


if __name__ == "__main__":
    paint({f"wayfinder-{f.__name__}": f for f in (around, arrive, ahead, guard, call, dodge)}, *sys.argv[1:])
