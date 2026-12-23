"""Paints the picture of every choice on the ability screen, public/hud/choices/<id>.webp, and the Heart that holds the passives, public/hud/heart.webp.

Same brush as the ability icons (make_abilities.py). Of the two shapes of an ability one burns gold and the other deep red, as in a fight, and each has an
outline of its own, so they can be told apart in grey and at 48 pixels. What an ability leaves on enemies looks as it does above them (src/world/touchfx.ts).
Usage: make_choices.py [sheet.png]   (also draws all of them at screen size, in colour and in grey)
"""
import math
import os
import sys

import numpy as np
from PIL import Image

import make_abilities as M
from make_abilities import N, OUT, ROOT, X, Y, draw, fire, ground, over, pts, rgb, sparks, sweep

GOLD = [(0, "#8a4208"), (0.18, "#d8780f"), (0.42, "#f8a828"), (0.68, "#ffd05c"), (0.88, "#ffeda8"), (1, "#fffbe6")]
COAL = [(0, "#5e0c08"), (0.18, "#a81c0a"), (0.42, "#dd3d10"), (0.68, "#f8772a"), (0.88, "#ffb866"), (1, "#ffe9bc")]
PLAIN = M.FIRE
WARM, DEEP, DUSK = ("#1f1210", "#80501c"), ("#160a14", "#64201c"), ("#121020", "#45405e")


def lit(ramp, base, f, seed, **how):
    """Sets one drawing alight in the colours of `ramp`."""
    M.FIRE = ramp
    out = fire(base, draw(f), seed, **{**dict(lick=0.03, thick=0.07), **how})
    M.FIRE = PLAIN
    return out


poly = lambda *shapes: lambda d: [d.polygon(pts(s) if s and s[0][0] <= 2 else s, fill=255) for s in shapes]
turn = lambda l, a, c=(0.5, 0.5): [(c[0] + (x - c[0]) * math.cos(a) - (y - c[1]) * math.sin(a), c[1] + (x - c[0]) * math.sin(a) + (y - c[1]) * math.cos(a)) for x, y in l]
star = lambda x, y, r, n=4, waist=0.30, a0=0.0: [(x + math.sin(a0 + math.pi * i / n) * r * (1 if i % 2 == 0 else waist), y - math.cos(a0 + math.pi * i / n) * r * (1 if i % 2 == 0 else waist)) for i in range(2 * n)]
flame = lambda x, y, w, h: [(x + u * w, y - v * h) for u, v in ((0.05, 1), (0.16, 0.74), (0.36, 0.52), (0.5, 0.30), (0.42, 0.10), (0.18, 0), (-0.18, 0), (-0.42, 0.10), (-0.5, 0.32), (-0.34, 0.54), (-0.27, 0.42), (-0.16, 0.66))]
shield = lambda k, cx=0.5, cy=0.5: (lambda half: [(cx + x * k, cy + y * k) for x, y in half] + [(cx - x * k, cy + y * k) for x, y in half[::-1]])([(0, -0.42), (0.16, -0.36), (0.345, -0.32), (0.355, -0.05), (0.27, 0.20), (0.13, 0.35), (0, 0.44)])
heart = lambda x, y, r: [(x + r * 1.05 * math.sin(t) ** 3, y - r * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 15) for t in np.linspace(0, 2 * math.pi, 60)]
chevron = lambda x, w, h=0.34, cy=0.5: [(x, cy - h), (x + w, cy - h), (x + w + h * 0.7, cy), (x + w, cy + h), (x, cy + h), (x + h * 0.52, cy)]


def ring(cx, cy, rx, ry, wide, a=0.0, gap=()):
    """An outline of an ellipse, turned by `a`. `gap` leaves out the angles between two values, in degrees."""
    def f(d):
        for k in range(120):
            t0, t1 = 360 * k / 120, 360 * (k + 1.3) / 120
            if gap and gap[0] < t0 < gap[1]:
                continue
            q = [(cx + math.cos(math.radians(t)) * (rx + s), cy + math.sin(math.radians(t)) * (ry + s)) for t, s in ((t0, wide / 2), (t1, wide / 2), (t1, -wide / 2), (t0, -wide / 2))]
            d.polygon(pts(turn(q, a, (cx, cy))), fill=255)
    return f


both = lambda *fs: lambda d: [f(d) for f in fs]


def arrow(cx, cy, r, a0, a1, wide, head):
    """Part of a circle with an arrow head at its end. Angles in degrees, clockwise from the right."""
    a, way = math.radians(a1), 1 if a1 > a0 else -1
    tip = [(cx + math.cos(a) * (r + s) - math.sin(a) * o * way, cy + math.sin(a) * (r + s) + math.cos(a) * o * way) for s, o in ((-head, 0), (head, 0), (0, head * 1.35))]
    lo, hi = sorted((a0, a1))
    return both(ring(cx, cy, r, r, wide, 0, ()) if hi - lo >= 360 else lambda d: d.arc([(cx - r - wide / 2) * N, (cy - r - wide / 2) * N, (cx + r + wide / 2) * N, (cy + r + wide / 2) * N], lo, hi, fill=255, width=int(wide * N)), poly(tip))


def moon(cx, cy, r, w, a):
    """A crescent that flies toward `a` (radians, 0 is up)."""
    out = [(cx + math.sin(t) * r, cy - math.cos(t) * r) for t in np.linspace(-1.25, 1.25, 40)]
    back = [(cx + math.sin(t) * r * 0.98, cy + w - math.cos(t) * r * 0.92) for t in np.linspace(1.22, -1.22, 40)]
    return turn(out + back, a, (cx, cy))


def sweeping():
    b = ground(21, *WARM)
    arms = [[(x / N, y / N) for x, y in sweep(0.5 + 0.17 * math.cos(a), 0.5 + 0.17 * math.sin(a), 0.27, math.degrees(a) - 150, math.degrees(a) + 20, 0.15)] for a in (0.4, 0.4 + 2.094, 0.4 + 4.189)]
    b = lit(GOLD, b, poly(*arms, star(0.5, 0.5, 0.10, 4, 0.5)), 211, thick=0.06)
    return sparks(b, 21, 14, ((0.1, 0.15), (0.9, 0.85)), 0.12)


def unbroken():
    b = ground(22, *DEEP)
    runs = [[(x / N, y / N) for x, y in sweep(0.5, 0.5, 0.31, a, a + 142, 0.20, 1.0, 0.80)] for a in (10, 130, 250)] # three flames that chase each other, closed to a ring
    return lit(COAL, b, both(ring(0.5, 0.5, 0.31, 0.31, 0.07), poly(*runs)), 221, lick=0.035, thick=0.07)


def hearth():
    b = ground(23, *DEEP)
    b = lit(COAL, b, lambda d: d.ellipse(pts([(0.08, 0.68), (0.92, 0.90)]), fill=255), 231, lick=0.02, thick=0.10)
    b = lit(COAL, b, poly(flame(0.24, 0.80, 0.27, 0.44), flame(0.77, 0.80, 0.27, 0.48), flame(0.5, 0.84, 0.36, 0.72)), 233, thick=0.09)
    return sparks(b, 23, 12, ((0.15, 0.2), (0.85, 0.3)), 0.08)


def twice():
    b = ground(24, *WARM)
    hop = lambda x0, x1, h, w: (lambda t: [(x0 + (x1 - x0) * u, 0.74 - 4 * h * u * (1 - u) - w * (0.3 + 0.7 * u)) for u in t] + [(x0 + (x1 - x0) * u, 0.74 - 4 * h * u * (1 - u) + w * (0.3 + 0.7 * u)) for u in t[::-1]])(np.linspace(0, 1, 30))
    b = lit(GOLD, b, poly(hop(0.05, 0.36, 0.26, 0.03)), 241, lick=0.015, thick=0.035)
    b = lit(GOLD, b, poly(star(0.36, 0.77, 0.12, 4, 0.42)), 242, lick=0.015, thick=0.05)
    b = lit(GOLD, b, poly(hop(0.38, 0.73, 0.52, 0.04)), 243, lick=0.02, thick=0.045)
    return lit(GOLD, b, poly(star(0.73, 0.73, 0.25, 6, 0.45)), 244, thick=0.09, k=2)


def fan():
    b = ground(25, *DEEP)
    for i, a in enumerate((-0.95, 0.95, 0)):
        b = lit(COAL, b, poly(moon(0.5 + math.sin(a) * 0.30, 0.76 - math.cos(a) * (0.30 if a else 0.42), 0.20 if a else 0.23, 0.13, a)), 251 + i, thick=0.06, flow=(-math.sin(a), math.cos(a)))
    return sparks(b, 25, 12, ((0.3, 0.8), (0.7, 0.8)), 0.09)


def homing():
    b = ground(26, *WARM)
    b = lit(GOLD, b, arrow(0.47, 0.54, 0.27, -60, 205, 0.085, 0.13), 261, lick=0.02, thick=0.05)
    return lit(GOLD, b, poly(moon(0.70, 0.30, 0.25, 0.16, 0.75)), 262, thick=0.07, k=2, flow=(-0.7, 0.7))


def mend():
    b = ground(27, *WARM)
    b = lit(GOLD, b, poly(shield(1.0)), 271, lick=0.025, thick=0.05)
    b = over(b, rgb("#5a1a16"), M.nd.gaussian_filter(draw(poly(shield(0.72))), 3) * 0.95)
    return lit(GOLD, b, poly(heart(0.5, 0.50, 0.165)), 273, lick=0.012, thick=0.08, k=2)


def carry():
    b = ground(28, *DEEP)
    b = lit(COAL, b, poly(*[[(0.03 + o, y), (0.46, y - w), (0.46, y + w)] for y, w, o in ((0.27, 0.035, 0.04), (0.47, 0.045, 0), (0.67, 0.035, 0.06))]), 281, lick=0.02, thick=0.04, flow=(1, 0))
    b = lit(COAL, b, poly(turn(shield(0.86, 0.63, 0.5), 0.14, (0.63, 0.5))), 282, lick=0.025, thick=0.055)
    b = over(b, rgb("#3c0f16"), M.nd.gaussian_filter(draw(poly(turn(shield(0.58, 0.63, 0.5), 0.14, (0.63, 0.5)))), 3) * 0.95)
    return lit(COAL, b, poly(flame(0.63, 0.66, 0.20, 0.33)), 283, lick=0.012, thick=0.06)


def shower():
    b = ground(29, *DEEP)
    def comet(x, y, r):
        return poly([(x - r * 0.6, y - r * 0.5), (x + r * 3.0, y - r * 3.2), (x + r * 0.6, y + r * 0.5)]), poly(star(x, y, r * 1.25, 4, 0.48))
    for i, (x, y, r) in enumerate(((0.62, 0.30, 0.075), (0.16, 0.44, 0.085), (0.80, 0.60, 0.085), (0.42, 0.62, 0.115), (0.68, 0.86, 0.08), (0.20, 0.84, 0.085))):
        t, s = comet(x, y, r)
        b = lit(COAL, b, t, 291 + i, lick=0.02, thick=0.05, k=0.8)
        b = lit(COAL, b, s, 391 + i, lick=0.008, thick=0.05, k=1.4)
    return b


def drawing():
    b = ground(30, *WARM)
    arms = [[(x / N, y / N) for x, y in sweep(0.5 + 0.20 * math.cos(a), 0.5 + 0.20 * math.sin(a), 0.25, math.degrees(a) - 60, math.degrees(a) + 120, 0.085, 1.0, 0.35)] for a in np.arange(4) * math.pi / 2 + 0.5]
    b = lit(GOLD, b, poly(*arms), 301, lick=0.02, thick=0.05)
    return lit(GOLD, b, poly(star(0.5, 0.5, 0.21, 4, 0.40)), 303, lick=0.012, thick=0.07, k=2.4)


def charge():
    b = ground(31, *DEEP)
    b = lit(COAL, b, poly(star(0.70, 0.5, 0.29, 7, 0.55, 0.2)), 311, thick=0.09, k=0.9)
    b = over(b, rgb("#1c0a10"), np.clip(M.nd.gaussian_filter(draw(poly(chevron(0.14, 0.24, 0.36))), 9) * 1.6, 0, 1) * 0.85)
    return lit(COAL, b, poly(chevron(0.14, 0.22, 0.33)), 313, lick=0.03, thick=0.09, flow=(1, 0), k=2)


def escape():
    b = ground(32, *WARM)
    b = lit(GOLD, b, arrow(0.5, 0.5, 0.34, 150, -115, 0.07, 0.11), 321, lick=0.012, thick=0.04)
    return lit(GOLD, b, poly(chevron(0.27, 0.10, 0.19), chevron(0.46, 0.10, 0.19)), 323, lick=0.015, thick=0.05, flow=(1, 0), k=1.6)


def bowl(x, y, k):
    """The iron fire bowl of the watchfire (make_abilities.py) from the side, its rim at `y`. Legs first, then the bowl."""
    at = lambda l: [(x + u * k, y + v * k) for u, v in l]
    return poly(at([(-0.30, 0.02), (-0.20, 0.02), (-0.33, 0.62), (-0.42, 0.62)]), at([(0.20, 0.02), (0.30, 0.02), (0.42, 0.62), (0.33, 0.62)]), at([(-0.05, 0.2), (0.05, 0.2), (0.04, 0.70), (-0.04, 0.70)])), \
        poly(at([(-0.50, 0), (0.50, 0), (0.50, 0.075), (0.41, 0.11), (0.30, 0.28), (0.12, 0.36), (-0.12, 0.36), (-0.30, 0.28), (-0.41, 0.11), (-0.50, 0.075)]))


def twin():
    """Two of them, side by side, with room for one between."""
    b = ground(47, *WARM)
    for i, x in enumerate((0.265, 0.735)):
        b = lit(GOLD, b, ring(x, 0.845, 0.215, 0.07, 0.028), 471 + i, lick=0.006, thick=0.02, k=0.8)
        b = lit(GOLD, b, both(poly(flame(x, 0.57, 0.33, 0.50)), lambda d, x=x: d.ellipse(pts([(x - 0.17, 0.52), (x + 0.17, 0.60)]), fill=255)), 473 + i, lick=0.02, thick=0.08, k=1.8)
        legs, body = bowl(x, 0.555, 0.42)
        b = iron(iron(b, legs, "#3a2a34", "#a08088"), body)
    return b


def homefire():
    """The bowl stays behind, empty, and its fire is on the way."""
    b = ground(48, *DEEP)
    legs, body = bowl(0.70, 0.52, 0.52)
    b = iron(iron(b, legs, "#3a2a34", "#a08088"), body)
    path = lambda w: [(0.50 + math.cos(t) * (0.25 + w * u ** 0.8), 0.44 - math.sin(t) * (0.32 + w * u ** 0.8)) for u in np.linspace(0, 1, 40) for t in [0.35 + u * 2.75]]
    b = lit(COAL, b, both(poly(path(0.095) + path(-0.095)[::-1]), lambda d: d.ellipse(pts([(0.10, 0.36), (0.40, 0.67)]), fill=255)), 481, lick=0.025, thick=0.10, flow=(0.2, -1), k=2)
    return sparks(b, 48, 12, ((0.3, 0.2), (0.65, 0.12)), 0.06)


def alight():
    b = ground(33, *DUSK)
    b = lit(PLAIN, b, poly(flame(0.5, 0.90, 0.66, 0.82)), 331, thick=0.16)
    return sparks(b, 33, 9, ((0.2, 0.25), (0.8, 0.25)), 0.08)


def held():
    b = ground(34, *DUSK)
    body = both(lambda d: d.ellipse(pts([(0.36, 0.08), (0.64, 0.36)]), fill=255), lambda d: d.rounded_rectangle([v * N for v in (0.29, 0.34, 0.71, 0.93)], 0.14 * N, fill=255))
    b = over(b, rgb("#8d86ac"), M.nd.gaussian_filter(draw(body), 2))  # someone, wound in rope: only the near side of each turn shows
    for i, (y, a) in enumerate(((0.44, 0.16), (0.60, -0.14), (0.76, 0.12))):
        b = lit(GOLD, b, ring(0.5, y, 0.33, 0.10, 0.075, a, (188, 352)), 341 + i, lick=0.008, thick=0.032)
    return b


def marked():
    b = ground(35, *DUSK)
    b = lit(GOLD, b, ring(0.5, 0.80, 0.30, 0.09, 0.045, 0), 351, lick=0.008, thick=0.025)
    return lit(GOLD, b, poly(star(0.5, 0.42, 0.36, 4, 0.30)), 352, lick=0.008, thick=0.10, k=2.4)


def burst():
    b = ground(36, *DUSK)
    return lit(PLAIN, b, both(poly(*[turn(flame(0.5, 0.36, 0.17, 0.32), a) for a in np.arange(8) * math.pi / 4]), lambda d: d.ellipse(pts([(0.34, 0.34), (0.66, 0.66)]), fill=255)), 361, lick=0.02, thick=0.08, k=2)


def snapped():
    b = ground(37, *DUSK)
    b = lit(GOLD, b, ring(0.42, 0.54, 0.33, 0.25, 0.085, -0.3, (292, 360)), 371, lick=0.008, thick=0.038)
    bits = [turn([(x - l, y), (x, y - 0.035), (x + l, y), (x, y + 0.035)], a, (x, y)) for x, y, l, a in ((0.72, 0.30, 0.11, -0.8), (0.86, 0.46, 0.10, -0.2), (0.58, 0.14, 0.09, -1.3), (0.88, 0.18, 0.09, -0.75))]
    return sparks(lit(GOLD, b, poly(*bits), 373, lick=0.006, thick=0.03, k=2), 37, 9, ((0.6, 0.3), (0.95, 0.1)), 0.06)


def quicken():
    b = ground(38, *DUSK)
    b = lit(GOLD, b, arrow(0.5, 0.5, 0.36, -50, 235, 0.07, 0.115), 381, lick=0.010, thick=0.04)
    return lit(GOLD, b, poly(star(0.5, 0.5, 0.235, 4, 0.34)), 382, lick=0.008, thick=0.07, k=2.2)


def the_heart():
    """Always at work, so it is still: a lamp of iron and glass with a small steady flame."""
    b = ground(39, "#120e18", "#4c3226", (0.5, 0.56))
    glass = [(0.35, 0.34), (0.65, 0.34), (0.71, 0.74), (0.29, 0.74)]
    g = draw(poly(glass))
    b = M.glow(b, g, 0.09, "#ff9a3a", 0.75)
    b = over(b, M.ramp(np.clip(1.15 - np.hypot(X - 0.5, (Y - 0.60) * 0.9) * 3.4, 0, 1), [(0, "#6e2a10"), (0.5, "#c8691e"), (1, "#ffc65a")]), M.nd.gaussian_filter(g, 1.5))
    b = lit(GOLD, b, poly(flame(0.5, 0.715, 0.17, 0.27)), 391, lick=0.008, thick=0.06, k=1.2)
    bars = [[(x0 - 0.022, 0.33), (x0 + 0.022, 0.33), (x1 + 0.024, 0.75), (x1 - 0.024, 0.75)] for x0, x1 in ((0.345, 0.29), (0.655, 0.71))]
    b = iron(b, poly(*bars), "#6a4426", "#d9a55c")
    b = iron(b, both(poly([(0.24, 0.35), (0.76, 0.35), (0.64, 0.225), (0.36, 0.225)], [(0.23, 0.73), (0.77, 0.73), (0.73, 0.83), (0.27, 0.83)]), ring(0.5, 0.165, 0.085, 0.085, 0.036)))
    return b


def iron(b, f, dark="#5c3a22", light="#e8b564"):
    """Lays a drawing down as lamp iron, lit from above, with a dark edge."""
    return over(over(b, rgb("#120a0c"), np.clip(M.nd.gaussian_filter(draw(f), 6) * 1.5, 0, 1) * 0.9), M.ramp(1.1 - Y * 0.75, [(0, dark), (1, light)]), M.nd.gaussian_filter(draw(f), 1))


# The passives. They belong to the hero and not to a key, so they stand on the brown of the lamp (the_heart) and burn orange.
LAMP = ("#140d14", "#553624")
stroke = lambda x, y, l, w, a: turn([(x + (t - 0.5) * l, y - w * math.sin(math.pi * t ** 1.5)) for t in np.linspace(0, 1, 24)] + [(x + (t - 0.5) * l, y + w * 0.35 * math.sin(math.pi * t ** 1.5)) for t in np.linspace(1, 0, 24)], a, (x, y))


def rhythm():
    """One, two, three: each stroke of the chain larger, the last one alight."""
    b = ground(41, *LAMP)
    b = over(b, rgb("#c9a184"), M.nd.gaussian_filter(draw(poly(stroke(0.21, 0.60, 0.46, 0.055, -1.0))), 1.5) * 0.75)
    b = over(b, rgb("#efcfa6"), M.nd.gaussian_filter(draw(poly(stroke(0.40, 0.55, 0.62, 0.070, -1.0))), 1.5) * 0.95)
    return sparks(lit(PLAIN, b, poly(stroke(0.66, 0.49, 0.90, 0.135, -1.0)), 411, lick=0.03, thick=0.06), 41, 10, ((0.6, 0.3), (0.95, 0.15)), 0.08)


def close_call():
    """A blade goes through, and the flame has bent out of its way."""
    b = ground(42, *LAMP)
    b = lit(PLAIN, b, poly([(x / N, y / N) for x, y in sweep(0.60, 0.52, 0.33, 100, 285, 0.21, 1.0, 0.75)]), 421, lick=0.035, thick=0.07)
    cut = lambda l: turn(l, 0.30, (0.62, 0.5))
    return M.steel(b, cut([(0.62, 0.95), (0.55, 0.80), (0.55, 0.03), (0.69, 0.03), (0.69, 0.80)]), cut([(0.62, 0.95), (0.62, 0.03), (0.70, 0.03), (0.70, 0.82)]))


def overflow():
    """A bowl so full that the fire runs over its rim."""
    b = ground(43, *LAMP)
    b = lit(PLAIN, b, both(poly(flame(0.5, 0.56, 0.46, 0.48), flame(0.30, 0.56, 0.26, 0.28), flame(0.70, 0.56, 0.26, 0.30)), lambda d: d.ellipse(pts([(0.15, 0.47), (0.85, 0.61)]), fill=255)), 431, lick=0.035, thick=0.10)
    b = iron(b, poly([(0.17, 0.555), (0.83, 0.555), (0.76, 0.74), (0.62, 0.85), (0.38, 0.85), (0.24, 0.74)], [(0.36, 0.84), (0.64, 0.84), (0.70, 0.92), (0.30, 0.92)]))
    drop = lambda x, y, h, w: [(x - w, y), (x + w, y), (x + w * 0.8, y + h * 0.7), (x + w * 1.1, y + h * 0.88), (x, y + h), (x - w * 1.1, y + h * 0.88), (x - w * 0.8, y + h * 0.7)]
    return lit(PLAIN, b, poly(drop(0.25, 0.53, 0.24, 0.035), drop(0.42, 0.53, 0.36, 0.042), drop(0.71, 0.53, 0.29, 0.038)), 433, lick=0.006, thick=0.035)


def rooted():
    """A flame that has grown roots."""
    b = ground(44, *LAMP)
    root = lambda l, w: [(x + o * w * (1 - i / (len(l) - 1)) , y) for o, way in ((-1, 1), (1, -1)) for i, (x, y) in list(enumerate(l))[::way]]
    b = iron(b, poly(root([(0.5, 0.50), (0.50, 0.64), (0.47, 0.78), (0.51, 0.95)], 0.075), root([(0.47, 0.52), (0.38, 0.62), (0.25, 0.68), (0.20, 0.80), (0.08, 0.86)], 0.06), root([(0.53, 0.52), (0.62, 0.62), (0.75, 0.68), (0.80, 0.80), (0.92, 0.86)], 0.06),
                     root([(0.42, 0.60), (0.36, 0.74), (0.30, 0.80), (0.29, 0.94)], 0.045), root([(0.58, 0.60), (0.64, 0.74), (0.70, 0.80), (0.71, 0.94)], 0.045)))
    return lit(PLAIN, b, poly(flame(0.5, 0.60, 0.40, 0.54)), 441, lick=0.03, thick=0.11)


def momentum():
    """Speed gathered into one heavy head."""
    b = ground(45, *LAMP)
    head = lambda x, y, r, l: [(x + math.cos(t) * r, y + math.sin(t) * r) for t in np.linspace(-1.75, 1.75, 30)] + [(x - l * 0.45, y + r * 0.42), (x - l, y + r * 0.62), (x - l * 0.62, y), (x - l * 0.9, y - r * 0.55), (x - l * 0.45, y - r * 0.42)]
    b = over(b, rgb("#efcfa6"), M.nd.gaussian_filter(draw(poly([(0.04, 0.215), (0.50, 0.19), (0.50, 0.225)], [(0.10, 0.80), (0.54, 0.775), (0.54, 0.81)])), 1.5) * 0.8)
    return lit(PLAIN, b, poly(head(0.66, 0.5, 0.255, 0.58)), 451, lick=0.045, thick=0.12)


def in_the_thick():
    """They close in, and the fire between them burns higher."""
    b = ground(46, *LAMP)
    for a, near, w in ((0.7, 0.25, 0.27), (2.0, 0.27, 0.24), (3.05, 0.31, 0.25), (4.2, 0.26, 0.28), (5.6, 0.28, 0.24)):  # bent claws, no two alike
        along = [(near + t * 0.42, a + 0.42 * t * t, w * 0.5 * t ** 0.75) for t in np.linspace(0, 1, 16)]
        edge = lambda side: [(0.5 + math.sin(q) * r + side * h * math.cos(q), 0.52 - math.cos(q) * r + side * h * math.sin(q)) for r, q, h in along]
        m = draw(poly(edge(1) + edge(-1)[::-1]))
        b = over(over(b, rgb("#0c0810"), np.clip(M.nd.gaussian_filter(m, 7) * 1.4, 0, 1)), M.ramp(np.clip(1.25 - np.hypot(X - 0.5, Y - 0.5) * 2.2, 0, 1), [(0, "#3c3654"), (0.5, "#776c96"), (1, "#f0b890")]), M.nd.gaussian_filter(m, 1.5))
    return lit(PLAIN, b, poly(flame(0.5, 0.70, 0.36, 0.42)), 461, lick=0.025, thick=0.10, k=2)


CHOICES = {"sweep": sweeping, "unbroken": unbroken, "hearth": hearth, "twice": twice, "fan": fan, "homing": homing, "mend": mend, "carry": carry, "shower": shower, "draw": drawing,
           "twin": twin, "homefire": homefire, "charge": charge, "escape": escape, "touch.alight": alight, "touch.held": held, "touch.marked": marked, "follow.burst": burst, "follow.break": snapped, "follow.quicken": quicken,
           "heart.rhythm": rhythm, "heart.closecall": close_call, "heart.overflow": overflow, "heart.rooted": rooted, "heart.momentum": momentum, "heart.thick": in_the_thick}

if __name__ == "__main__":
    folder = os.path.join(ROOT, "public", "hud", "choices")
    os.makedirs(folder, exist_ok=True)
    every = {**{k: (os.path.join(folder, k + ".webp"), f) for k, f in CHOICES.items()}, "heart": (os.path.join(ROOT, "public", "hud", "heart.webp"), the_heart)}
    sheet = Image.new("RGB", (10 * 180, 3 * 300), (60, 46, 44))
    for i, (path, f) in enumerate(every.values()):
        a = np.clip(f(), 0, 1)
        a *= (1 - 0.55 * np.clip(np.maximum(abs(X - 0.5), abs(Y - 0.5)) * 2 - 0.72, 0, 1) / 0.28)[..., None]
        im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))
        im.resize((OUT, OUT), Image.LANCZOS).save(path, quality=88, method=6)
        x, y, small = i % 10 * 180, i // 10 * 300, im.resize((48, 48), Image.LANCZOS)
        sheet.paste(im.resize((168, 168), Image.LANCZOS), (x + 6, y + 6))
        sheet.paste(small, (x + 30, y + 200))
        sheet.paste(small.convert("L").convert("RGB"), (x + 100, y + 200))
    if len(sys.argv) > 1:
        sheet.save(sys.argv[1])
