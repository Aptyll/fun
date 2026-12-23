"""The lamp caravan of a world event: a wagon that carries a great lamp home, the shaggy ox that draws it, and the four who travel with it.

Every moving part is its own rigid mesh around its joint, as for the bosses (see gatewarden.py), so the whole company is one draw. Written in rest-pose
space (Z up, facing -Y, ground at z = 0): the wagon stands over the origin and the ox before it. The walkers stand to the sides, and the game gives each a
place of its own. `candle` belongs to nobody: it is the small light they leave beside the road.
The wagon's left side (+X) is the one that opens as a market, because the camera sees it when the wagon has come from the east.

Usage: python caravan.py [--draft] [--preview=FILE.png] [--turn=DEGREES] [--rise=METRES] [--on=PART,PART] [--market]
"""
import json

import caravanfolk as folk
import kit
from folkparts import *
from jointed import lay, lighten, lock

LIGHT = {"wagon": 9500, "shaft": 380, "awning": 1100, "counter": 3000, "wheel": 820, "lamp": 640, "driver": 2700, "child": 2000, "ox": 5200, "oxHead": 3900,
         "oxTail": 260, "guide": 2900, "guideArm": 1700, "guideL": 420, "guideR": 420, "cook": 3200, "cookL": 380, "cookR": 380, "thigh": 560, "shin": 560, "candle": 620}  # triangles, by the longest name that fits

J = {  # joint: (parent, position)
    "wagon": (None, (0, 0, 0)), "shaft": ("wagon", (0, -1.22, 0.58)), "awning": ("wagon", (0.74, 0.12, 1.98)), "counter": ("wagon", (1.10, 0.12, 0)),
    "wheelFL": ("wagon", (0.76, -0.80, 0.46)), "wheelFR": ("wagon", (-0.76, -0.80, 0.46)), "wheelBL": ("wagon", (0.76, 0.82, 0.52)), "wheelBR": ("wagon", (-0.76, 0.82, 0.52)),
    "lampFL": ("wagon", (0.98, -1.20, 2.34)), "lampFR": ("wagon", (-0.98, -1.20, 2.34)), "lampBL": ("wagon", (0.98, 1.36, 2.34)), "lampBR": ("wagon", (-0.98, 1.36, 2.34)),
    "driver": ("wagon", (0.10, -0.98, 1.06)), "driverHead": ("driver", (0.10, -1.06, 1.70)),
    "child": ("wagon", (-0.26, 1.14, 1.42)), "childHead": ("child", (-0.26, 1.12, 1.74)),
    "ox": (None, (0, -2.95, 0.80)), "oxHead": ("ox", (0, -3.62, 1.26)), "oxTail": ("ox", (0, -2.14, 1.22)),
    "guide": (None, (2.6, -1.4, 0.62)), "guideHead": ("guide", (2.6, -1.42, 1.27)), "guideArm": ("guide", (2.42, -1.42, 1.13)),
    "guideL": ("guide", (2.69, -1.40, 0.62)), "guideR": ("guide", (2.51, -1.40, 0.62)),
    "cook": (None, (-2.6, 1.0, 0.42)), "cookHead": ("cook", (-2.6, 1.0, 1.10)), "cookL": ("cook", (-2.47, 1.02, 0.42)), "cookR": ("cook", (-2.73, 1.02, 0.42)),
}
for a, y in (("F", -3.42), ("B", -2.44)):
    for s, b in ((1, "L"), (-1, "R")):
        J["thigh" + a + b] = ("ox", (s * 0.25, y, 0.78))
        J["shin" + a + b] = ("thigh" + a + b, (s * 0.26, y + (0.03 if a == "F" else 0.07), 0.42))


def paints():
    cloth("cream", "#c9a878", "#ecd6a8", "#fbeed0", "#fffaf0", "#8a6048", calm=0.4)
    cloth("red", "#7d2a26", "#b0463e", "#d96e58", "#ffc0a0", "#40161e", calm=0.4)
    cloth("mustard", "#94651a", "#cf9a34", "#efc25e", "#ffeab0", "#523020", calm=0.4)
    cloth("teal", "#144e58", "#26797f", "#50aaa6", "#a8e0d6", "#10303e", calm=0.4)
    cloth("sack", "#93764e", "#bb9d6c", "#dcc394", "#f6e6c0", "#5a4038")
    paint("board", dark="#15505a", mid="#25787e", light="#4aa19e", edge="#a6d8cc", cavity="#122a38", wear=0.75, wear_r=0.014, bump=0.35, ao_dist=0.2, scale=2.6,
          streak=(1.8, 0.35, 1.8), rough=0.75, island=0.3, chips=0.35, chip_col="#8a6448")
    paint("trim", dark="#a8742c", mid="#dfa748", light="#ffd98a", edge="#fff2c8", cavity="#5a3028", wear=0.6, wear_r=0.01, bump=0.15, ao_dist=0.1, scale=4, rough=0.55)
    cloth("trouser", "#4a4440", "#686058", "#8e8478", "#b8aea0", "#26222a", calm=0.4)
    fur("wool", "#b08e66", "#dcc29a", "#f4e4c4", "#fffaea", "#6a4a40", scale=3.2, bump=0.5)
    fur("muzzle", "#a87a68", "#cf9f8a", "#ecc6b0", "#ffe6d6", "#6a4048")
    paint("horn", dark="#8a6a4c", mid="#d2b484", light="#f6e6c2", edge="#fffbe8", cavity="#4a3230", wear=0.4, wear_r=0.012, bump=0.12, ao_dist=0.1, scale=3, rough=0.45)
    paint("hoof", dark="#3c2c30", mid="#574348", light="#7a6462", cavity="#1e141c", wear=0.4, wear_r=0.01, bump=0.15, ao_dist=0.1, scale=4, rough=0.6)
    paint("bread", dark="#9a5a24", mid="#d08e44", light="#f0bf78", edge="#ffe2ac", cavity="#54301f", wear=0.4, wear_r=0.01, bump=0.3, ao_dist=0.08, scale=5, rough=0.8)


# ------------------------------------------------------------------ the wagon

def board(a, b, w, t, mat, up=(0, 0, 1)):
    """A plank from a to b, `w` wide along `up` and `t` thick."""
    a, b, up = V(a), V(b), V(up)
    d = (b - a).normalized()
    side = d.cross(up).normalized()
    o = box((t, (b - a).length, w), mat, min(t, w) * 0.22, 2)
    o.data.transform(Matrix.Translation((0, 0, -w / 2)))
    o.data.transform(Matrix.Translation((a + b) / 2) @ Matrix((side, d, side.cross(d))).transposed().to_4x4())
    return o


def wheel(r, at, s):
    p = [arc(r - 0.075, r - 0.012, -0.045, 0.045, 0, 360, "wood", 24, 0.004, 0.010), arc(r - 0.016, r + 0.008, -0.050, 0.050, 0, 360, "iron", 24, 0.002, 0.004),
         cyl(0.095, 0.19, "trim", 12, 0.016, loc=(0, 0, -0.095)), cyl(0.045, 0.24, "brass", 10, 0.010, loc=(0, 0, -0.12))]
    for k in range(8):
        a = TAU * k / 8
        p.append(tube([(0.06 * math.cos(a), 0.06 * math.sin(a), 0), ((r - 0.05) * math.cos(a), (r - 0.05) * math.sin(a), 0)], [0.034, 0.026], "board", 7, subdiv=1))
    return [xf(o, at, (0, 90 * s, 0)) for o in p]


def great_lamp(c):
    """The lamp itself: a glass as tall as a child in a brass cage, under a roof like a small tower's."""
    p = [cyl(0.52, 0.10, "wood", 8, 0.018, loc=c), cyl(0.46, 0.12, "brass", 16, 0.02, 2, 0.42, loc=c + V((0, 0, 0.10))),
         lathe([(0.10, 0.20), (0.33, 0.22), (0.40, 0.42), (0.42, 0.72), (0.40, 1.00), (0.33, 1.22), (0.24, 1.33), (0.10, 1.36)], "glass", 20, loc=c),
         lathe([(0.05, 1.32), (0.27, 1.32), (0.30, 1.35), (0.275, 1.385), (0.19, 1.45), (0.14, 1.56), (0.12, 1.58), (0.11, 1.65), (0.07, 1.70), (0.03, 1.76), (0.01, 1.77)], "teal", 14, 0.006, loc=c),
         arc(0.262, 0.312, 1.318, 1.352, 0, 360, "brass", 20, 0.006, 0.008, loc=c),
         ball(c + V((0, 0, 1.81)), 0.055, "brass", sides=10)]
    for k in range(8):
        a = TAU * (k + 0.5) / 8
        p.append(tube([c + V((math.cos(a) * r, math.sin(a) * r, z)) for r, z in ((0.42, 0.20), (0.452, 0.72), (0.40, 1.12), (0.275, 1.35))], 0.017, "brass", 6, subdiv=3))
    for z, r in ((0.60, 0.448), (0.95, 0.438)):
        p.append(xf(arc(r - 0.016, r + 0.016, -0.016, 0.016, 0, 360, "brass", 24, 0.004, 0.006), c + V((0, 0, z))))
    return p


def wagon():
    p = []
    for k in range(5):  # floor
        p.append(board((-0.50 + k * 0.25, -1.30, 0.66), (-0.50 + k * 0.25, 1.36, 0.66), 0.235, 0.05, "wood", (1, 0, 0)))
    for x in (-0.36, 0.36):
        p.append(board((x, -1.26, 0.57), (x, 1.32, 0.57), 0.12, 0.09, "wood"))
    for y, r in ((-0.80, 0.46), (0.82, 0.52)):
        p.append(xf(cyl(0.042, 1.52, "iron", 10, 0.008), (-0.76, y, r), (0, 90, 0)))
        p.append(box((0.92, 0.13, 0.62 - r + 0.05), "wood", 0.015, loc=(0, y, r - 0.02)))
    # sides lean outwards; painted boards between gilded rails
    for s in (-1, 1):
        lean = lambda z: s * (0.62 + (z - 0.68) * 0.24)
        for z in (0.76, 0.91, 1.06):
            up = V((s * 0.24, 0, 1)).normalized()
            p.append(board((lean(z), -0.62, z), (lean(z), 1.36, z), 0.142, 0.036, "board", up))
        p.append(board((lean(1.155), -0.66, 1.155), (lean(1.155), 1.40, 1.155), 0.045, 0.070, "trim"))
        for y in (-0.60, 0.12, 0.70, 1.34):
            p.append(board((lean(0.62) + s * 0.030, y, 0.62), (lean(1.17) + s * 0.030, y, 1.17), 0.060, 0.050, "trim", (0, 1, 0)))
        for y in (-0.24, 0.41, 1.02):  # a small painted sun on every panel
            o, d = V((lean(0.91) + s * 0.024, y, 0.91)), V((s, 0, -0.24))
            p.append(aim(cyl(0.060, 0.016, "trim", 14, 0.004, 1), o, d))
            for k in range(8):
                a = TAU * k / 8
                p.append(aim(ball((0, 0, 0), (0.012, 0.030, 0.008), "trim", (0, 0, 0), 6), o + V((0, math.sin(a) * 0.105, math.cos(a) * 0.105)), d, math.degrees(a) * s))
    for z in (0.76, 0.91, 1.06):  # tail and front
        p.append(board((-0.60 - (z - 0.68) * 0.24, 1.37, z), (0.60 + (z - 0.68) * 0.24, 1.37, z), 0.142, 0.036, "board"))
        p.append(board((-0.60 - (z - 0.68) * 0.24, -0.62, z), (0.60 + (z - 0.68) * 0.24, -0.62, z), 0.142, 0.036, "board"))
    p.append(board((-0.76, 1.38, 1.155), (0.76, 1.38, 1.155), 0.045, 0.070, "trim"))
    # driver's bench, footboard and a folded blanket on the seat
    p += [box((1.26, 0.38, 0.06), "wood", 0.014, loc=(0, -0.94, 0.98)), box((1.22, 0.05, 0.34), "board", 0.012, loc=(0, -0.72, 1.02), rot=(-10, 0, 0)), box((0.10, 0.30, 0.34), "wood", 0.012, loc=(-0.5, -0.94, 0.66)), box((0.10, 0.30, 0.34), "wood", 0.012, loc=(0.5, -0.94, 0.66)),
          board((-0.58, -1.36, 0.78), (0.58, -1.36, 0.78), 0.20, 0.035, "board", (0, -0.5, 1)), box((0.44, 0.36, 0.045), "red", 0.018, 3, loc=(-0.36, -0.94, 1.04)), box((0.40, 0.34, 0.045), "cream", 0.018, 3, loc=(-0.36, -0.94, 1.083))]
    p += great_lamp(V((0, 0.12, 0.70)))
    # four curved poles that hold the hanging lamps out over the road, and a line of flags from each to the great lamp
    top = V((0, 0.12, 2.36))
    for n in ("FL", "FR", "BL", "BR"):
        h = V(J["lamp" + n][1])
        s, e = (1 if h.x > 0 else -1), (1 if h.y > 0 else -1)
        foot = V((s * 0.62, -0.66 if e < 0 else 1.30, 0.72))
        p.append(tube([foot, foot + V((s * 0.05, e * 0.03, 0.9)), foot + V((s * 0.10, e * 0.10, 1.55)), h + V((-s * 0.10, -e * 0.10, 0.20)), h + V((s * 0.02, e * 0.02, 0.16)), h + V((s * 0.01, 0, 0.02))],
                      [0.040, 0.036, 0.031, 0.026, 0.020, 0.013], "wood", 9))
        for z in (0.55, 1.35):
            p.append(cyl(0.050, 0.07, "brass", 10, 0.008, loc=foot + V((s * (0.03 + z * 0.045), e * (0.02 + z * 0.04), z))))
        a, b = h + V((-s * 0.10, -e * 0.10, 0.20)), top
        at = lambda t: a.lerp(b, t) - V((0, 0, 0.26 * 4 * t * (1 - t)))
        p.append(tube([at(k / 6) for k in range(7)], 0.007, "cream", 5, subdiv=2))
        for k in range(5):
            t, d = (k + 0.9) / 6.0, (b - a).normalized()
            o = at(t)
            side = V((d.x, d.y, 0)).normalized()
            f = prism([(-0.062, 0), (0.062, 0), (0, -0.155)], 0.012, ("red", "cream", "mustard")[k % 3], 0.003, 1)
            f.data.transform(Matrix.Translation(o) @ Matrix((side, V((0, 0, 1)).cross(side), V((0, 0, 1)))).transposed().to_4x4())
            p.append(f)
    # the bar the market's awning is rolled around
    for y in (-0.60, 0.84):
        p.append(tube([(0.71, y, 1.10), (0.74, y, 1.98)], [0.028, 0.024], "wood", 8, subdiv=2))
    p.append(xf(cyl(0.058, 1.62, "red", 14, 0.012), (0.74, 0.12 + 0.81, 1.98), (90, 0, 0)))
    for y in (-0.42, 0.12, 0.66):
        p.append(xf(cyl(0.063, 0.09, "cream", 14, 0.008), (0.74, y + 0.045, 1.98), (90, 0, 0)))
    # what they carry: chests, barrels, rolled carpets, sacks, and lamps for those who have none
    p += [box((0.52, 0.42, 0.34), "wood", 0.016, loc=(-0.24, 1.08, 0.70)), box((0.55, 0.45, 0.05), "trim", 0.012, loc=(-0.24, 1.08, 1.03))]
    for x in (-0.42, -0.06):
        p.append(box((0.045, 0.44, 0.36), "iron", 0.006, loc=(x, 1.08, 0.70)))
    p += [lathe([(0.15, 0), (0.185, 0.12), (0.195, 0.25), (0.185, 0.38), (0.15, 0.50), (0.02, 0.50)], "wood", 16, 0.008, loc=(0.30, 1.10, 0.70)), arc(0.186, 0.200, 0.10, 0.145, 0, 360, "iron", 16, 0.002, 0.003, loc=(0.30, 1.10, 0.70)),
          arc(0.186, 0.200, 0.36, 0.405, 0, 360, "iron", 16, 0.002, 0.003, loc=(0.30, 1.10, 0.70))]
    for k, (c, z, y, L) in enumerate((("red", 0.83, -0.36, 1.10), ("mustard", 0.82, -0.16 - 0.36, 1.0), ("teal", 0.99, -0.44, 1.05))):
        p.append(xf(cyl(0.095, L, c, 14, 0.022), (-L / 2, y, z + 0.02), (0, 90, 0)))
        for s in (-1, 1):
            p.append(xf(arc(0.090, 0.106, -0.02, 0.02, 0, 360, "leather", 14, 0.003, 0.004), (s * L * 0.30, y, z + 0.02), (0, 90, 0)))
    p += [melt([ball((0.50, 0.62, 0.86), (0.17, 0.20, 0.20), "sack"), ball((0.50, 0.62, 1.05), (0.07, 0.07, 0.08), "sack")], 0.03, 4, 0.4), melt([ball((-0.50, 0.60, 0.85), (0.16, 0.21, 0.18), "sack"), ball((-0.48, 0.58, 1.02), (0.06, 0.06, 0.08), "sack")], 0.03, 4, 0.4)]
    return p


def hanging(n):
    s = 0.86
    return lamp(V(J[n][1]), s)


def shaft():
    p = []
    for s in (-1, 1):
        p.append(tube([(s * 0.44, -1.18, 0.58), (s * 0.55, -2.0, 0.74), (s * 0.56, -2.9, 0.92), (s * 0.50, -3.35, 1.02)], [0.040, 0.038, 0.034, 0.028], "wood", 9))
        p.append(ball((s * 0.50, -3.37, 1.025), 0.042, "brass", sides=10))
    p.append(board((-0.50, -1.42, 0.62), (0.50, -1.42, 0.62), 0.07, 0.06, "wood"))
    return p


def awning():
    """Striped cloth, open: from the bar outwards and down, with a scalloped edge. The game unrolls it by drawing it out along x."""
    o, p, n = V(J["awning"][1]), [], 9
    for k in range(n):
        y0, y1 = -0.90 + 1.8 * k / n, -0.90 + 1.8 * (k + 1) / n

        def f(u, v, y0=y0, y1=y1):
            y, x = y0 + (y1 - y0) * u, 1.42 * min(v / 0.86, 1)
            drop = max(0, v - 0.86) / 0.14 * (0.12 + 0.07 * math.sin(math.pi * u))
            return o + V((x, y, 0.045 - 0.30 * (x / 1.42) - 0.07 * math.sin(math.pi * x / 1.42) - drop))
        p.append(sheet(f, 4, 10, "red" if k % 2 == 0 else "cream", 0.016))
    for y in (-0.86, 0.86):
        p.append(tube([o + V((0, y, 0.0)), o + V((1.40, y, -0.29))], 0.018, "wood", 7, subdiv=1))
        p.append(tube([o + V((1.38, y, -0.27)), V((J["awning"][1][0] + 1.40, 0.12 + y, 0.0))], 0.024, "wood", 7, subdiv=1))
    return p


def counter():
    """The market's table and what lies on it."""
    x, y, h, p = 1.62, 0.12, 0.80, []
    p += [box((0.50, 1.50, 0.05), "wood", 0.012, loc=(x, y, h - 0.05)), box((0.44, 1.42, 0.62), "board", 0.014, loc=(x - 0.01, y, 0.10)), box((0.47, 1.46, 0.07), "trim", 0.010, loc=(x - 0.01, y, 0.62))]
    p.append(sheet(lambda u, v: V((x - 0.27 + 0.56 * min(v / 0.7, 1), y - 0.30 + 0.60 * u, h + 0.012 - max(0, v - 0.7) / 0.3 * (0.20 + 0.05 * math.cos(u * TAU)))), 8, 8, "mustard", 0.014))
    p += lamp(V((x + 0.05, y - 0.58, h + 0.235)), 0.62)
    p += lamp(V((x - 0.10, y - 0.42, h + 0.19)), 0.5)
    for k, (dx, dy) in enumerate(((0.02, -0.12), (0.10, 0.06), (-0.10, 0.02), (0.0, -0.02))):
        p.append(ball((x + dx, y + dy, h + (0.065 if k < 3 else 0.155)), (0.085, 0.115, 0.062), "bread", (0, 0, 25 * k), 14))
    for k, (dy, c) in enumerate(((0.36, "teal"), (0.50, "red"), (0.63, "mustard"))):
        p.append(lathe([(0.05, 0), (0.075, 0.05), (0.075, 0.11), (0.045, 0.155), (0.055, 0.175), (0.02, 0.175)], c, 12, 0.004, loc=(x + 0.08 - 0.05 * k, y + dy, h)))
    p.append(xf(cyl(0.05, 0.34, "red", 12, 0.012), (x - 0.13, y + 0.35, h + 0.05), (-90, 0, 0)))
    return p


# ------------------------------------------------------------------ the ox

def shag(rows, mat):
    """Locks of long hair: rows of (point, way it grows, outward, length, width)."""
    return [lay(lock(L, W, mat, 0.18, 0.42), V(at), V(grow), V(out)) for at, grow, out, L, W in rows]


def ox():
    c, rnd = V((0, -2.95, 1.02)), random.Random(4)
    p = [melt([ball(c, (0.385, 0.60, 0.36), "wool"), ball(c + V((0, -0.42, 0.10)), (0.37, 0.36, 0.37), "wool"), ball(c + V((0, 0.44, 0.03)), (0.36, 0.33, 0.35), "wool"),
               tube([c + V((0, -0.52, 0.16)), c + V((0, -0.76, 0.26))], [0.27, 0.23], "wool", 14)], 0.034, 6, 0.4)]
    hair = []
    for s in (-1, 1):  # a skirt of hair along the flanks, two rows deep
        for row, (z, out, L) in enumerate(((-0.02, 0.385, 0.46), (0.15, 0.375, 0.42))):
            for k in range(9):
                y = -0.62 + 1.24 * (k + 0.5 * row) / 8.5
                w = out * math.sqrt(max(0.2, 1 - (y / 0.98) ** 2))
                hair.append((c + V((s * w, y, z)), (s * 0.20, 0.25 + rnd.uniform(-0.2, 0.2), -1), (s, 0, 0.2), L * rnd.uniform(0.85, 1.15), 0.21))
    for k in range(5):  # and down the chest
        a = (k - 2) * 0.42
        hair.append((c + V((0.27 * math.sin(a), -0.66 - 0.10 * math.cos(a), 0.10)), (0.1 * math.sin(a), -0.10, -1), (math.sin(a), -math.cos(a), 0), rnd.uniform(0.36, 0.46), 0.16))
    p += shag(hair, "wool")
    # a blanket with a gilded edge, a girth, the yoke and its hoop with a lamp
    def cover(u, v, lift=0.0):
        a, y = (u - 0.5) * 2.15, -0.28 + 0.66 * v
        r = (0.405 + 0.03 * abs(u - 0.5) * 2 + lift)
        return c + V((r * math.sin(a), y, 0.02 + (r - 0.015) * math.cos(a)))
    p += [sheet(cover, 14, 5, "teal", 0.022), tube([cover(k / 12, 0.02, 0.012) for k in range(13)], 0.018, "trim", 6, subdiv=1), tube([cover(k / 12, 0.98, 0.012) for k in range(13)], 0.018, "trim", 6, subdiv=1),
          tube([cover(0.0, k / 4, 0.010) for k in range(5)], 0.018, "trim", 6, subdiv=1), tube([cover(1.0, k / 4, 0.010) for k in range(5)], 0.018, "trim", 6, subdiv=1)]
    for u in (0.27, 0.73):
        q = cover(u, 0.5, 0.012)
        p.append(aim(cyl(0.085, 0.012, "trim", 12, 0.003, 1), q, q - c - V((0, 0.05, 0))))
    y = -3.50
    p.append(tube([(-0.60, y, 1.00), (-0.50, y, 1.24), (-0.28, y - 0.02, 1.52), (0, y - 0.02, 1.58), (0.28, y - 0.02, 1.52), (0.50, y, 1.24), (0.60, y, 1.00)], [0.040, 0.050, 0.055, 0.058, 0.055, 0.050, 0.040], "wood", 9))
    for s in (-1, 1):
        p.append(cyl(0.062, 0.05, "brass", 10, 0.008, loc=(s * 0.40, y - 0.01, 1.36), rot=(0, s * 40, 0)))
    p.append(tube([(0, y, 1.60), (0, y + 0.03, 1.92), (0, y - 0.05, 2.12), (0, y - 0.20, 2.14), (0, y - 0.25, 2.06)], [0.026, 0.022, 0.019, 0.016, 0.012], "iron", 8))
    p += lamp(V((0, y - 0.25, 2.04)), 0.72)
    return p


def ox_head():
    o = V((0, -3.98, 1.22))
    p = [melt([tube([(0, -3.52, 1.20), (0, -3.72, 1.26), o + V((0, 0.02, 0.04))], [0.23, 0.215, 0.21], "wool", 14), ball(o, (0.205, 0.22, 0.205), "wool"), ball(o + V((0, -0.20, -0.12)), (0.160, 0.20, 0.145), "wool")], 0.026, 5, 0.42),
         melt([ball(o + V((0, -0.345, -0.155)), (0.155, 0.095, 0.115), "muzzle"), ball(o + V((0, -0.33, -0.235)), (0.11, 0.08, 0.05), "muzzle")], 0.02, 4, 0.5)]
    for s in (-1, 1):
        p.append(ball(o + V((s * 0.070, -0.432, -0.135)), (0.026, 0.014, 0.020), "pupil", (0, 0, s * 20), 10))
        p += eye(o + V((s * 0.165, -0.165, 0.055)), (s * 0.80, -0.75, 0.12), 0.046)
        # wide horns: out, forward and up
        p.append(tube([o + V((s * 0.12, 0.04, 0.17)), o + V((s * 0.30, 0.03, 0.22)), o + V((s * 0.50, -0.03, 0.24)), o + V((s * 0.63, -0.12, 0.36)), o + V((s * 0.66, -0.17, 0.53))], [0.070, 0.064, 0.052, 0.036, 0.010], "horn", 10, subdiv=4))
        p.append(xf(arc(0.056, 0.074, -0.022, 0.022, 0, 360, "brass", 12, 0.003, 0.004), o + V((s * 0.36, 0.022, 0.226)), (0, 84, 0)))
        ear = sheet(lambda u, v, s=s: o + V((s * (0.17 + 0.25 * v), 0.05 + 0.02 * v, 0.095 - 0.10 * v)) + V((0, (u - 0.5) * 0.13 * math.sin(math.pi * min(1, v * 0.86 + 0.12)), -0.04 * abs(u - 0.5))), 4, 6, "wool", 0.030)
        p.append(ear)
    hair = [(o + V((0.045 * (k - 2.5), -0.02 - 0.03 * (k % 2), 0.205)), (0.10 * (k - 2.5), -0.95, -0.55 - 0.1 * (k % 2)), (0, -0.4, 1), 0.30 + 0.05 * (k % 3), 0.105) for k in range(6)]
    hair += [(o + V((s * 0.17, 0.06, -0.03)), (s * 0.12, 0.05, -1), (s, -0.2, 0), 0.26, 0.12) for s in (-1, 1)] + [(o + V((x, 0.02, -0.17)), (x, -0.05, -1), (0, -1, 0), 0.24, 0.12) for x in (-0.09, 0.0, 0.09)]
    p += shag(hair, "wool")
    # collar with a bell, and a sprig of maple leaves behind one ear
    ring = [V((0.262 * math.cos(a), -3.68 + 0.05 * math.sin(a), 1.235 + 0.262 * math.sin(a))) for a in [TAU * k / 14 for k in range(15)]]
    p.append(tube(ring, 0.036, "red", 8, subdiv=2))
    b = V((0, -3.76, 0.93))
    p += [lathe([(0.03, 0.0), (0.055, -0.01), (0.070, -0.07), (0.095, -0.135), (0.075, -0.135), (0.02, -0.11)], "brass", 14, 0.003, loc=b), ball(b + V((0, 0, -0.135)), 0.024, "iron", sides=8)]
    for k, (a, c) in enumerate(((-30, "red"), (15, "mustard"), (60, "red"))):
        p.append(aim(leaf(0.17, 0.11, c, 0.2), o + V((0.13, 0.06, 0.17)), V((math.sin(math.radians(a)) + 0.4, 0.2 - 0.3 * k, 0.8)), 40 * k))
    return p


def ox_leg(k):
    a, s, front = V(J["thigh" + k][1]), (1 if k[1] == "L" else -1), k[0] == "F"
    b = V(J["shin" + k][1])
    t = [melt([ball(a + V((s * 0.03, 0, 0.06)), (0.145, 0.19 if front else 0.215, 0.20), "wool"), tube([a, b], [0.135, 0.098], "wool", 12), ball(b, 0.098, "wool")], 0.026, 4, 0.42)]
    t += shag([(a + V((s * 0.13, (j - 1) * 0.10, -0.06)), (s * 0.08, 0.1, -1), (s, 0, 0), 0.26, 0.12) for j in range(3)], "wool")
    c = V((b.x, b.y - 0.01, 0.13))
    u = [melt([ball(b, 0.094, "wool"), tube([b, c], [0.088, 0.088], "wool", 12), ball(c + V((0, 0, 0.02)), (0.105, 0.11, 0.08), "wool")], 0.024, 4, 0.42)]
    u += [lathe([(0.115, 0.0), (0.112, 0.03), (0.088, 0.105), (0.02, 0.11)], "hoof", 12, 0.006, loc=(c.x, c.y - 0.012, 0), scale=(1, 1.12, 1)), box((0.012, 0.10, 0.09), "pupil", 0.002, 1, loc=(c.x, c.y - 0.10, 0.004))]
    u += shag([(c + V((0.095 * math.sin(g), -0.095 * math.cos(g), 0.10)), (0.4 * math.sin(g), -0.4 * math.cos(g), -1), (math.sin(g), -math.cos(g), 0.2), 0.15, 0.10) for g in [TAU * j / 7 for j in range(7)]], "wool")
    return t, u


def ox_tail():
    a = V(J["oxTail"][1])
    p = [tube([a + V((0, -0.05, 0)), a + V((0, 0.09, -0.06)), a + V((0, 0.13, -0.34)), a + V((0, 0.11, -0.52))], [0.050, 0.036, 0.026, 0.026], "wool", 9)]
    return p + shag([(a + V((0.02 * math.cos(g), 0.11 + 0.02 * math.sin(g), -0.46)), (0.18 * math.cos(g), 0.18 * math.sin(g), -1), (math.cos(g), math.sin(g), 0), 0.26, 0.09) for g in [TAU * j / 5 for j in range(5)]], "wool")


# ------------------------------------------------------------------ those who travel with it

def cloak(o, r, z0, z1, mat, trim, gap=24, deep=0.92, folds=9, fold=0.022, flare=0.10):
    """A travelling cloak, open down the front, over whoever stands at `o`."""
    parts = [wrap(r, z0, z1, gap, 360 - gap, 0.03, deep, mat, thick=0.026, folds=folds, fold=fold, flare=flare, nu=34, nv=9)]
    edge = lambda a: V(((r(z0) + 0.03 + flare + fold * math.sin(folds * a)) * math.sin(a), -(r(z0) + 0.03 + flare + fold * math.sin(folds * a)) * math.cos(a) * deep, z0))
    parts.append(tube([edge(math.radians(gap + (360 - 2 * gap) * k / 34)) for k in range(35)], 0.017, trim, 6, subdiv=1))
    return [xf(q, o) for q in parts]


def boot(o, s, hem="trouser", size=(0.066, 0.122, 0.055)):
    """One leg and its boot, from a hip at `o`."""
    x, y, z = o
    return [melt([tube([(x, y, z + 0.02), (x + s * 0.004, y - 0.004, 0.24)], [0.078, 0.062], hem, 10)], 0.016, 3, 0.4),
            melt([tube([(x, y, 0.29), (x, y, 0.08)], [0.064, 0.058], "leather", 10), ball((x + s * 0.008, y - 0.050, size[2]), size, "leather")], 0.014, 3, 0.4),
            tube([(x + 0.070 * math.cos(a), y + 0.070 * math.sin(a), 0.285) for a in [TAU * k / 10 for k in range(11)]], 0.013, "leather", 6, subdiv=1)]


def guide():
    """Long and light, in a mustard cloak: he walks ahead in the dark and is seen from far away."""
    o = V((2.6, -1.4, 0))
    r = curve([(0.42, 0.170), (0.70, 0.162), (0.98, 0.172), (1.14, 0.150), (1.24, 0.085)])
    p = [xf(trunk(r, 0.42, 1.24, 0.82, "cream"), o), xf(arc(0.158, 0.184, 0.700, 0.750, 0, 360, "leather", 24, 0.004, 0.006), o)]
    p += cloak(o, r, 0.36, 1.18, "mustard", "trim", gap=34, deep=0.86, folds=8, fold=0.028, flare=0.10)
    p.append(tube([o + V((0.150 * math.cos(a), 0.012 + 0.135 * math.sin(a), 1.205 + 0.028 * math.sin(a))) for a in [TAU * k / 12 for k in range(13)]], 0.048, "mustard", 10, ridges=5, ridge=0.12, twist=0.4))
    p.append(ball(o + V((0, -0.175, 1.165)), 0.028, "brass", sides=10))
    # left hand holds a coil of rope at the hip
    p.append(melt([tube([o + V((0.17, 0.0, 1.13)), o + V((0.275, -0.03, 0.90)), o + V((0.235, -0.20, 0.755))], [0.074, 0.060, 0.050], "cream", 10)], 0.018, 3, 0.45))
    p.append(folk.fist(o + V((0.228, -0.245, 0.735)), (1, 0, 0), "guide", 0.043))
    for k in range(3):
        p.append(xf(arc(0.098, 0.118, -0.011, 0.011, 0, 360, "leather", 18, 0.002, 0.004), o + V((0.200 + 0.024 * k, -0.245, 0.640)), (0, 78 + 8 * k, 0)))
    return p


def guide_arm():
    """The arm that carries a lamp on a long crook."""
    a = V(J["guideArm"][1])
    g = a + V((-0.10, -0.32, -0.06))
    p = [melt([tube([a + V((0.04, 0, 0.0)), a + V((-0.09, -0.10, -0.17)), g + V((0, 0.035, -0.01))], [0.080, 0.064, 0.050], "cream", 10)], 0.018, 3, 0.45)]
    x, y = g.x, g.y - 0.035
    p.append(folk.fist((x, y, g.z + 0.01), (0, 0, 1), "guide", 0.043, -1))
    p.append(tube([(x, y, 0.05), (x + 0.01, y, 0.9), (x - 0.01, y, 1.62), (x - 0.01, y - 0.06, 1.86), (x - 0.01, y - 0.22, 1.92), (x - 0.01, y - 0.30, 1.83)], [0.022, 0.024, 0.024, 0.022, 0.019, 0.013], "wood", 9))
    p += [cyl(0.034, 0.07, "brass", 10, 0.006, loc=(x, y, 0.03)), cyl(0.034, 0.05, "brass", 10, 0.006, loc=(x, y, 1.50))]
    return p + lamp(V((x - 0.01, y - 0.30, 1.81)), 0.86)


def cook():
    """Round and quick, a red shawl crossed on her chest and the day's bread on her back."""
    o = V((-2.6, 1.0, 0))
    r = curve([(0.10, 0.285), (0.34, 0.255), (0.62, 0.205), (0.76, 0.190), (0.92, 0.195), (1.03, 0.150), (1.09, 0.085)])
    p = [xf(trunk(r, 0.60, 1.09, 0.88, "teal"), o), xf(wrap(r, 0.11, 0.72, 0, 360, 0.004, 0.88, "teal", thick=0.026, folds=11, fold=0.020, flare=0.045, nu=44, nv=8), o),
         xf(wrap(r, 0.20, 0.74, -46, 46, 0.034, 0.90, "cream", thick=0.016, folds=9, fold=0.014, flare=0.045, nu=20, nv=8), o), xf(arc(0.188, 0.212, 0.715, 0.755, 0, 360, "cream", 24, 0.004, 0.006, ), o)]
    # the shawl: over both shoulders, its ends crossed and tucked in at the waist
    p.append(sheet(lambda u, v: o + V((math.sin((u - 0.5) * TAU * 0.97) * (0.105 + 0.150 * v), 0.012 - math.cos((u - 0.5) * TAU * 0.97) * (0.100 + 0.115 * v), 1.10 - 0.25 * v ** 1.5 - 0.03 * v * math.cos((u - 0.5) * TAU) + 0.008 * math.sin(u * 60) * v)), 34, 7, "red", 0.024))
    for s in (-1, 1):
        p.append(tube([o + V((s * 0.115, -0.150, 1.03)), o + V((s * 0.020, -0.215, 0.90)), o + V((-s * 0.085, -0.205, 0.77))], [0.050, 0.055, 0.036], "red", 10, ridges=4, ridge=0.12, subdiv=3))
        # sleeves pushed up, one hand on the strap of the basket, the other holding up her apron
        elbow, hand = (V((s * 0.285, -0.02, 0.80)), V((s * 0.150, -0.215, 0.925))) if s > 0 else (V((s * 0.300, 0.0, 0.78)), V((s * 0.200, -0.215, 0.660)))
        p.append(melt([tube([o + V((s * 0.17, 0.010, 0.995)), o + elbow, o + elbow.lerp(hand, 0.42)], [0.076, 0.070, 0.062], "teal", 10)], 0.018, 3, 0.45))
        p.append(folk.flesh(tube([o + elbow.lerp(hand, 0.35), o + hand], [0.044, 0.034], "skin", 10, subdiv=2), "cook"))
        p.append(folk.fist(o + hand, (0, 0.2, 1) if s > 0 else (1, 0, 0), "cook", 0.040, s))
        p.append(tube([o + V((s * 0.110, 0.17, 0.98)), o + V((s * 0.135, 0.02, 1.085)), o + V((s * 0.150, -0.165, 0.985)), o + V((s * 0.165, -0.190, 0.88)), o + V((s * 0.19, 0.02, 0.77))], 0.016, "leather", 7, subdiv=4))
    b = o + V((0, 0.300, 0.70))
    p += [lathe([(0.02, 0.0), (0.125, 0.0), (0.158, 0.14), (0.182, 0.30), (0.160, 0.30), (0.140, 0.20), (0.02, 0.20)], "sack", 18, 0.004, loc=b), arc(0.158, 0.194, 0.282, 0.320, 0, 360, "leather", 18, 0.004, 0.006, loc=b), arc(0.150, 0.168, 0.110, 0.135, 0, 360, "leather", 18, 0.003, 0.005, loc=b)]
    for k, (x, y, t) in enumerate(((-0.06, -0.04, 20), (0.07, 0.01, -30), (0.0, 0.08, 80), (-0.02, -0.01, 55))):
        p.append(ball(b + V((x, y, 0.29 + 0.026 * k)), (0.062, 0.105, 0.054), "bread", (0, 0, t), 12))
    return p


def driver():
    o = V((0.10, -0.94, 1.06))
    r = curve([(0.0, 0.205), (0.20, 0.195), (0.42, 0.185), (0.54, 0.155), (0.62, 0.090)])
    p = [xf(trunk(r, 0.0, 0.63, 0.86, "cream"), o)]
    p += [xf(wrap(r, 0.02, 0.60, 30, 330, 0.018, 0.86, "teal", thick=0.022, folds=6, fold=0.010, flare=0.03, nu=28, nv=7), o)]
    p += buttons([(o + V((0, -0.185 + 0.03 * k, 0.14 + 0.14 * k)), (0, -1, 0.25)) for k in range(3)])
    for s in (-1, 1):  # knees over the edge of the bench, hands on the reins
        p.append(melt([tube([o + V((s * 0.10, -0.02, 0.09)), o + V((s * 0.135, -0.29, 0.12)), o + V((s * 0.135, -0.32, -0.10))], [0.100, 0.082, 0.066], "trouser", 10)], 0.02, 3, 0.45))
        p.append(melt([tube([o + V((s * 0.135, -0.32, -0.02)), o + V((s * 0.135, -0.325, -0.17))], [0.066, 0.058], "leather", 10), ball(o + V((s * 0.140, -0.375, -0.195)), (0.060, 0.112, 0.050), "leather", sides=12)], 0.014, 3, 0.4))
        p.append(melt([tube([o + V((s * 0.17, 0.0, 0.50)), o + V((s * 0.265, -0.08, 0.30)), o + V((s * 0.120, -0.285, 0.275))], [0.076, 0.064, 0.050], "teal", 10)], 0.018, 3, 0.45))
        p.append(tube([o + V((s * 0.140, -0.255, 0.28)), o + V((s * 0.118, -0.290, 0.275))], [0.056, 0.056], "cream", 9, subdiv=1))
        p.append(folk.fist(o + V((s * 0.098, -0.330, 0.275)), (0.25 * s, 0.35, 1), "driver", 0.042, s))
    p.append(tube([o + V((0.125 * math.cos(a), 0.115 * math.sin(a), 0.590 + 0.02 * math.sin(a))) for a in [TAU * k / 12 for k in range(13)]], 0.046, "red", 10, ridges=5, ridge=0.12, twist=0.4))
    return p


def child():
    """Small enough to ride on the chest, wrapped in a blanket, with a lamp of its own in both hands."""
    o = V((-0.26, 1.10, 1.08))
    r = curve([(0.0, 0.17), (0.12, 0.172), (0.30, 0.125), (0.38, 0.07)])
    p = [xf(trunk(r, 0.0, 0.38, 0.92, "cream"), o), xf(wrap(r, -0.01, 0.37, 24, 336, 0.022, 0.92, "red", thick=0.026, folds=7, fold=0.014, flare=0.05, nu=30, nv=6), o)]
    p.append(tube([o + V((0.100 * math.cos(a), 0.092 * math.sin(a), 0.365)) for a in [TAU * k / 10 for k in range(11)]], 0.036, "cream", 9))
    for s in (-1, 1):
        p.append(melt([tube([o + V((s * 0.125, -0.02, 0.27)), o + V((s * 0.140, -0.13, 0.19)), o + V((s * 0.060, -0.185, 0.215))], [0.050, 0.044, 0.036], "red", 9)], 0.014, 3, 0.45))
        p.append(folk.fist(o + V((s * 0.040, -0.205, 0.222)), (1, 0, 0.2 * s), "child", 0.028, s))
        p.append(melt([tube([o + V((s * 0.065, -0.10, 0.03)), o + V((s * 0.075, -0.20, 0.035))], [0.052, 0.046], "leather", 9), ball(o + V((s * 0.078, -0.215, 0.055)), (0.040, 0.040, 0.062), "leather", sides=10)], 0.012, 3, 0.4))
    return p + lamp(o + V((0, -0.235, 0.225)), 0.50)


def candle():
    """The small light that stays behind: a jar with a flame, on three stones, tied with a strip of the caravan's cloth."""
    p = [lathe([(0.03, 0.055), (0.085, 0.055), (0.105, 0.10), (0.105, 0.21), (0.075, 0.265), (0.03, 0.265)], "glass", 14), arc(0.070, 0.095, 0.255, 0.295, 0, 360, "brass", 14, 0.004, 0.005), tube([(0.10 * math.cos(a), 0.10 * math.sin(a), 0.225) for a in [TAU * k / 12 for k in range(13)]], 0.015, "red", 6, subdiv=1),
         spike([(0.10, -0.03, 0.225), (0.15, -0.06, 0.17), (0.155, -0.075, 0.09)], 0.022, "red", 6), spike([(0.10, -0.03, 0.225), (0.13, -0.10, 0.18), (0.125, -0.125, 0.12)], 0.020, "red", 6), lathe([(0.02, 0.0), (0.125, 0.0), (0.135, 0.03), (0.115, 0.058), (0.02, 0.058)], "wood", 12, 0.006)]
    return p


def build():
    P = {"wagon": wagon(), "shaft": shaft(), "awning": awning(), "counter": counter(), "ox": ox(), "oxHead": ox_head(), "oxTail": ox_tail(), "guide": guide(), "guideHead": folk.guide_head((2.6, -1.44), 1.625, 0.300), "guideArm": guide_arm(),
         "cook": cook(), "cookHead": folk.cook_head((-2.6, 0.985), 1.450, 0.290), "driver": driver(), "driverHead": folk.driver_head((0.10, -0.995), 2.100, 0.290), "child": child(), "childHead": folk.child_head((-0.26, 1.075), 1.755, 0.270)}
    for n in J:
        if n.startswith("wheel"):
            P[n] = wheel(J[n][1][2], J[n][1], 1 if n[-1] == "L" else -1)
        if n.startswith("lamp"):
            P[n] = hanging(n)
    for k in ("FL", "FR", "BL", "BR"):
        P["thigh" + k], P["shin" + k] = ox_leg(k)
    for n, s in (("guideL", 1), ("guideR", -1)):
        P[n] = boot(J[n][1], s)
    for n, s in (("cookL", 1), ("cookR", -1)):
        P[n] = boot(J[n][1], s, "teal", (0.060, 0.112, 0.052))
    P["candle"] = candle()
    return {n: P[n] for n in [*J, "candle"]}


def join(n, parts):
    """One object per joint, thinned to what it is worth on screen."""
    fits = [k for k in LIGHT if n.startswith(k) and "Head" not in n or n == k]  # the travellers' heads are light already, and a face spoils easily
    return lighten(group(n, parts), LIGHT[max(fits, key=len)]) if fits else group(n, parts)


def three(v):
    return [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]


if __name__ == "__main__":
    draft, prev = args()
    reset()
    folk.basics()
    mats()
    paints()
    P = build()
    num = lambda k, d: next((x.split("=")[1] for x in sys.argv if x.startswith(f"--{k}=")), d)
    if prev:
        only = num("on", "")
        obs = {k: join(k, v) for k, v in P.items()}
        obs["candle"].location = (1.8, -2.6, 0)
        if "--market" not in sys.argv:
            obs["counter"].hide_render = obs["awning"].hide_render = True
        shown = [o for k, o in obs.items() if not only or any(k.startswith(w) for w in only.split(","))]
        for o in obs.values():
            o.hide_render = o.hide_render or o not in shown
        pts = [o.matrix_world @ V(c) for o in shown if not o.hide_render for c in o.bound_box]
        mid = sum(pts, V()) / len(pts)
        size = max((q - mid).length for q in pts)
        a, el = math.radians(float(num("turn", 40))), math.radians(float(num("rise", 40)))
        preview("caravan", list(obs.values()), prev, cam=mid + V((math.sin(a) * math.cos(el), -math.cos(a) * math.cos(el), math.sin(el))) * size * 4.4, look=mid, fov=26, res=(1100, 850), spp=10)
        t = {k: sum(len(p.vertices) - 2 for p in o.data.polygons) for k, o in obs.items()}
        print(sum(t.values()), "tris", t)
    else:
        obs = []
        for i, (k, v) in enumerate(P.items()):  # spread out, so no part shades another in the bake
            for o in v:
                xf(o, tuple(-c for c in J.get(k, (None, (0, 0, 0)))[1]))
            ob = join(k, v)
            ob.location = ((i % 7) * 7, (i // 7) * 7, 0)
            obs.append(ob)
        kit.OUT = OUT  # `human` sends everything to the folder of the people
        bake("caravan", obs, 2048, spp=8, emissive=True, draft=draft)
        with open(os.path.join(OUT, "caravan.json"), "w") as f:
            json.dump({k: {"parent": p, "at": three(at)} for k, (p, at) in J.items()}, f, separators=(",", ":"))
