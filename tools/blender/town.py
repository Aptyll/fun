"""Hearthwick, the market town: its inn, smithy, chapel, storehouse and homes. What stands in the streets is in market.py.

The camera always looks from the south and never turns, so fronts face -Y and carry the detail. Faces it can never see are left out
(`seen`), which halves the triangles; src/maps/town/buildings.ts gives each house a plain closed shape for its shadow.
Every building stands on its origin, which is the middle of its floor. Windows glow; the game brightens them after dark.
"""
import random

from frost import beam, lantern
from garden import courses
from kit import *


def mats():
    paint("timber", dark="#3b2723", mid="#654334", light="#926848", edge="#cfa274", cavity="#1f1218", wear=0.7, wear_r=0.03,
          bump=0.5, ao_dist=0.35, scale=1.5, streak=(0.16, 1, 1), rough=0.88, strokes=0.25, cracks=0.3)
    paint("timber_up", dark="#38242a", mid="#5e3f34", light="#88614a", edge="#c89a70", cavity="#1f1218", wear=0.7, wear_r=0.03,
          bump=0.5, ao_dist=0.35, scale=1.5, streak=(1, 1, 0.16), rough=0.88, strokes=0.25, cracks=0.3)
    # lime plaster: warm cream, rubbed thin at the corners, stained under the sills
    paint("plaster", dark="#b39474", mid="#dcc19a", light="#f3e1bf", edge="#fff2d6", cavity="#6b4a44", wear=0.35, wear_r=0.05, bump=0.3,
          ao_dist=0.55, scale=0.9, rough=0.92, strokes=0.35, runs=0.45, run_col="#a07a5c", pits=0.15, cracks=0.35)
    paint("rose", dark="#a8705a", mid="#d09a78", light="#ecc4a0", edge="#ffe4c4", cavity="#5c3a3c", wear=0.35, wear_r=0.05, bump=0.3,
          ao_dist=0.55, scale=0.9, rough=0.92, strokes=0.35, runs=0.45, run_col="#8c5a48", pits=0.15, cracks=0.35)
    old = dict(cavity="#1c141d", wear=0.7, wear_r=0.02, bump=0.5, ao_dist=0.25, scale=1.8, rough=0.85, island=0.55, strokes=0.4, top="#7d8068", crisp_top=True)
    paint("slate", dark="#2c4350", mid="#47656f", light="#6f8f92", edge="#b4cbc4", **old)
    paint("tile", dark="#6b2a24", mid="#a34a34", light="#cc7450", edge="#f0b088", **{**old, "top": "#c08a58"})
    paint("dusk", dark="#333a50", mid="#50596f", light="#7a859b", edge="#b6bfcc", **old)
    paint("moon", dark="#6d6064", mid="#998a84", light="#c2b3a0", edge="#ecdcc2", cavity="#2f2233", top="#a8652f", crisp_top=True, wear=0.8, wear_r=0.04,
          bump=0.5, ao_dist=0.5, cracks=0.6, rough=0.88, strokes=0.7, pits=0.6, island=0.2, chips=0.4, chip_col="#a3958f", runs=0.25, run_col="#5d484a")
    paint("ashlar", dark="#a5988c", mid="#cfc3b0", light="#eee5d2", edge="#fffaea", cavity="#54464e", wear=0.6, wear_r=0.04, bump=0.35, ao_dist=0.5,
          rough=0.88, strokes=0.5, island=0.14, chips=0.25, chip_col="#b8aa98", runs=0.35, run_col="#8c7868")
    paint("iron", dark="#25232c", mid="#3d3a44", light="#5b5660", edge="#a59a98", cavity="#120e18", wear=0.7, wear_r=0.02, bump=0.15, ao_dist=0.3, scale=1.6, rough=0.5, metal=0.7)
    paint("brass", dark="#744a20", mid="#bd8438", light="#ecbc62", edge="#ffe9b0", cavity="#2c1420", wear=0.8, wear_r=0.02, bump=0.12, ao_dist=0.15, scale=3, rough=0.38, metal=0.75)
    paint("umber", dark="#4a2c22", mid="#7d5238", light="#a87a54", edge="#e0b98a", cavity="#24141a", wear=0.85, wear_r=0.02, bump=0.12, ao_dist=0.25, scale=2, rough=0.6, chips=0.5, chip_col="#4a3a38", scratches=0.3)
    paint("teal", dark="#1f4f58", mid="#347e82", light="#6ab4ac", edge="#c4e4d4", cavity="#14202c", wear=0.8, wear_r=0.02, bump=0.12, ao_dist=0.25, scale=2, rough=0.6, chips=0.5, chip_col="#7a5a44")
    paint("window", dark="#ff9438", mid="#ffb050", light="#ffdc94", emit="#ff9d3e", bump=0, wear=0)
    paint("stained", dark="#ffb340", mid="#ffd070", light="#fff0b8", emit="#ffc058", bump=0, wear=0)
    paint("stainedB", dark="#4a8ad8", mid="#78b4f0", light="#b8e0ff", emit="#5a9ae8", bump=0, wear=0)
    paint("stainedR", dark="#d8583a", mid="#ec7a50", light="#ffb088", emit="#e05a34", bump=0, wear=0)
    paint("coal", dark="#1d1416", mid="#33211c", light="#5a3522", bump=0.4, embers="#ff8a2a", ember_scale=1.6)
    paint("fire", dark="#ff7a22", mid="#ffa838", light="#ffe08a", emit="#ff8c2c", wear=0)
    paint("dark", dark="#150e14", mid="#21161c", light="#302028", wear=0, bump=0.1)
    paint("leafy", dark="#3f5a2c", mid="#668038", light="#98a84c", edge="#cfd27c", cavity="#1f2c20", wear=0.4, wear_r=0.02, bump=0.6, ao_dist=0.15, scale=4)
    paint("petal", dark="#c8462e", mid="#ee7a3c", light="#ffbe58", edge="#ffe6a8", cavity="#6c2830", wear=0.3, bump=0.3, ao_dist=0.1, scale=6, island=0.9)


def b(size, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0, taper=1.0):
    """A plain box. The paint draws its worn edges; a bevel under 2 cm would be smaller than a pixel."""
    return box(size, mat, bevel if bevel >= 0.02 else 0, 1, taper, loc, rot)


VIEWS = [Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) for a in (math.radians(q) for q in (-50, -25, 0, 25, 50)) for e in (math.radians(q) for q in (5, 25, 47, 65))]


def seen(ob):
    """Removes the faces that no camera in the game can see: backs and undersides."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if max(f.normal.dot(v) for v in VIEWS) < 0.02], context="FACES")
    bm.to_mesh(ob.data)
    bm.free()
    return ob


# ------------------------------------------------------------------ parts of a house

def turn(parts, deg, at=(0, 0, 0)):
    return [xf(p, at, (0, 0, deg)) for p in parts]


def roof(L, half, rise, mat, seed, eave=0.55, ends=0.5, sag=0.06):
    """Two shingled slopes with the ridge along Y at z = 0, the walls' tops `rise` below it and `half` to either side. Boards close both ends."""
    r, out = random.Random(seed), []
    ang = math.atan2(rise, half)
    slope = math.hypot(rise, half) + eave
    y0, y1 = -L / 2 - ends, L / 2 + ends
    rows = max(5, round(slope / 0.44))
    step = slope / rows
    dip = lambda y: -sag * (1 - (2 * y / (y1 - y0)) ** 2)
    for s in (-1, 1):
        base = Matrix.Rotation(s * ang, 4, "Y")
        q = [b((slope, y1 - y0, 0.12), "timber", (s * slope / 2, 0, -0.13 - sag), bevel=0)]
        for i in range(rows):
            y = y0
            while y < y1 - 0.02:
                w = min(r.uniform(0.36, 0.66), y1 - y)
                if y1 - y - w < 0.2:
                    w = y1 - y
                lift = r.uniform(0, 0.03) + (0.05 if r.random() < 0.05 else 0)
                q.append(b((step * 1.42, w - 0.022, 0.055), mat, (s * (slope - (i + 0.5) * step + r.uniform(-0.02, 0.02)), y + w / 2, 0.0 + lift + dip(y + w / 2)), (0, s * 5.5, r.uniform(-2, 2)), 0.012))
                y += w
        for o in q:
            o.data.transform(base)
        out += q
        c, n = math.cos(ang), math.sin(ang)
        for y in (y0 - 0.03, y1 + 0.03):
            out.append(beam((s * 0.02, y, 0.02), (s * slope * c, y, 0.02 - slope * n), 0.12, 0.3, seed=seed + s * 3 + int(y)))
    y = y0 - 0.05
    while y < y1:  # ridge caps
        w = min(0.52, y1 + 0.05 - y)
        out.append(prism([(-0.24, -0.16), (0, 0.10), (0.24, -0.16), (0.17, -0.2), (0, -0.02), (-0.17, -0.2)], w + 0.05, mat, 0.012, 1, loc=(0, y + w / 2, 0.11 + dip(y + w / 2)), rot=(r.uniform(-2, 2), 0, 0)))
        y += w
    for y in (y0 - 0.05, y1 + 0.05):  # crossed ends
        out.append(tube([(0, y, -0.1), (0, y - math.copysign(0.02, y) * 2, 0.42)], [0.06, 0.03], "timber_up", 7, subdiv=1))
        out.append(lathe([(0.01, -0.07), (0.075, -0.02), (0.075, 0.03), (0.01, 0.09)], "brass", 8, loc=(0, y, 0.44)))
    return out


def window(x, y, z, w=1.0, h=1.2, bars=2, shut=None, flowers=False, glass="window"):
    """Lit panes in a frame on a wall that faces -Y. z is the sill."""
    p = [b((w, 0.05, h), glass, (x, y - 0.03, z), bevel=0)]
    for s in (-1, 1):
        p.append(b((0.12, 0.16, h + 0.22), "timber_up", (x + s * (w / 2 + 0.03), y - 0.05, z - 0.1)))
    p.append(b((w + 0.36, 0.22, 0.12), "timber", (x, y - 0.08, z - 0.12)))
    p.append(b((w + 0.3, 0.18, 0.13), "timber", (x, y - 0.06, z + h)))
    for k in range(1, bars + 1):
        p.append(b((0.045, 0.05, h), "timber_up", (x - w / 2 + w * k / (bars + 1), y - 0.075, z), bevel=0))
    for k in range(1, 3):
        p.append(b((w, 0.05, 0.045), "timber", (x, y - 0.075, z + h * k / 3), bevel=0))
    if shut:
        sw = 0.42
        for s in (-1, 1):
            cx = x + s * (w / 2 + 0.12 + sw / 2)
            p.append(b((sw, 0.06, h + 0.04), shut, (cx, y - 0.1, z - 0.02), (0, 0, s * 9)))
            for q in (0.2, 0.78):
                p.append(b((sw - 0.05, 0.05, 0.09), shut, (cx, y - 0.14, z + h * q), (0, 0, s * 9), 0.01))
    if flowers:
        p += flowerbox(x, y - 0.26, z - 0.3, w + 0.24)
    return p


def flowerbox(x, y, z, w):
    r = random.Random(int(x * 37 + z * 11))
    p = [b((w, 0.26, 0.2), "timber", (x, y, z))]
    n = int(w / 0.15)
    for k in range(n):
        px = x - w / 2 + (k + 0.5) * w / n
        p.append(xf(lathe([(0.02, -0.08), (0.12, -0.02), (0.1, 0.07), (0.01, 0.12)], "leafy", 6), (px, y + r.uniform(-0.07, 0.05), z + 0.22 + r.uniform(-0.02, 0.05)), (r.uniform(-20, 20), r.uniform(-20, 20), r.uniform(0, 90))))
        for _ in range(2):
            p.append(xf(lathe([(0.01, -0.03), (0.055, 0), (0.045, 0.035), (0.005, 0.05)], "petal", 6), (px + r.uniform(-0.09, 0.09), y - r.uniform(0.0, 0.14), z + 0.29 + r.uniform(-0.05, 0.09)), (r.uniform(10, 50), 0, 0)))
    return p


def leaf(w, h, mat, pane=True):
    """The door itself: planks to an arch, hinged at its left edge, which is its origin, so that it can open."""
    p, rad = [], w / 2
    n = 5
    for k in range(n):
        px = -rad + (k + 0.5) * w / n
        top = h - rad + math.sqrt(max(0.0, rad * rad - px * px))
        p.append(b((w / n - 0.012, 0.09, top), mat, (px, 0, 0.02)))
    for z in (0.45, h - rad - 0.1):
        p.append(b((w * 0.84, 0.05, 0.1), "iron", (-w * 0.06, -0.07, z)))
    p.append(cyl(0.05, 0.06, "brass", 10, 0.015, 1, loc=(rad * 0.62, -0.05, h * 0.45), rot=(90, 0, 0)))
    if pane:
        p += [xf(cyl(0.2, 0.05, "window", 14, 0), (0, -0.05, h - rad), (90, 0, 0)), xf(arc(0.18, 0.25, -0.03, 0.03, 0, 360, "iron", 14, 0, 0), (0, -0.09, h - rad), (90, 0, 0)),
              b((0.03, 0.03, 0.4), "iron", (0, -0.11, h - rad - 0.2)), b((0.4, 0.03, 0.03), "iron", (0, -0.11, h - rad - 0.015))]
    return turn(p, 0, (rad, 0, 0))


def door(x, y, w=1.2, h=2.2):
    """An arched doorway in a stone surround, with two steps. The room behind it glows; a `leaf` closes it."""
    p, rad = [], w / 2
    p += [b((w, 0.04, h - rad), "window", (x, y + 0.06, 0)), xf(cyl(rad, 0.04, "window", 16, 0), (x, y + 0.08, h - rad), (90, 0, 0))]
    for s in (-1, 1):
        z = 0
        for k in range(3):
            q = (h - rad) / 3
            p.append(chisel((0.3 + 0.08 * (k % 2), 0.34, q - 0.015), "moon", int(abs(x) * 10) + k + s * 7 + 90, 1, (0.9, 0.97), bevel=0.03, nicks=4, loc=(x + s * (rad + 0.13 + 0.04 * (k % 2)), y - 0.05, z)))
            z += q
    m = 7
    for i in range(m):
        a = 180 * i / m
        p.append(arc(rad, rad + 0.3 + (0.08 if i == m // 2 else 0), -0.12, 0.22, a + 0.8, a + 180 / m - 0.8, "moon", 2, 0, 0.025, loc=(x, y - 0.03, h - rad), rot=(90, 0, 0)))
    p += [chisel((w + 0.75, 0.62, 0.2), "moon", 71, 0, bevel=0.03, nicks=8, loc=(x, y - 0.42, -0.02)), chisel((w + 1.15, 0.6, 0.16), "moon", 72, 0, bevel=0.03, nicks=8, loc=(x, y - 0.86, -0.1))]
    return p


def frame(W, z0, z1, y, seed, posts=4, brace=True, wall="plaster"):
    """A timber-framed storey on a wall facing -Y: plaster between sill, plate, posts and braces."""
    p = [b((W, 0.16, z1 - z0), wall, (0, y + 0.08, z0), bevel=0)]
    p.append(beam((-W / 2 - 0.1, y - 0.03, z0 + 0.12), (W / 2 + 0.1, y - 0.03, z0 + 0.12), 0.2, 0.26, seed=seed))
    p.append(beam((-W / 2 - 0.1, y - 0.03, z1 - 0.1), (W / 2 + 0.1, y - 0.03, z1 - 0.1), 0.2, 0.24, seed=seed + 1))
    for k in range(posts):
        x = -W / 2 + W * k / (posts - 1)
        p.append(beam((x, y - 0.03, z0 + 0.2), (x, y - 0.03, z1 - 0.15), 0.19, 0.22 if k in (0, posts - 1) else 0.17, "timber_up", seed=seed + 5 + k))
    if brace:
        q = min(0.9, W / (posts - 1) * 0.72)
        for s in (-1, 1):
            p.append(beam((s * W / 2, y - 0.02, z1 - 0.35 - q), (s * (W / 2 - q), y - 0.02, z1 - 0.2), 0.14, 0.15, seed=seed + 20 + s))
    return p


def side(D, z0, z1, x, seed, wall="plaster", posts=4):
    """The same on a wall facing +X or -X; `x` says where it stands."""
    p = [b((0.16, D, z1 - z0), wall, (x - math.copysign(0.08, x), 0, z0), bevel=0)]
    for z, h in ((z0 + 0.12, 0.26), (z1 - 0.1, 0.24)):
        p.append(beam((x + math.copysign(0.03, x), -D / 2, z), (x + math.copysign(0.03, x), D / 2, z), 0.2, h, seed=seed + int(z * 3)))
    for k in range(posts):
        y = -D / 2 + D * k / (posts - 1)
        p.append(beam((x + math.copysign(0.03, x), y, z0 + 0.2), (x + math.copysign(0.03, x), y, z1 - 0.15), 0.18, 0.18, "timber_up", seed=seed + 40 + k))
    return p


def gable(W, z, rise, y, seed, wall="plaster", win=True, shut=None, flowers=False):
    p = [prism([(-W / 2, 0), (W / 2, 0), (0, rise)], 0.18, wall, 0, loc=(0, y + 0.09, z))]
    p.append(beam((0, y - 0.03, z), (0, y - 0.03, z + rise - 0.2), 0.17, 0.17, "timber_up", seed=seed))
    h = rise * 0.46
    if not win:
        p.append(beam((-W / 2 * 0.52, y - 0.03, z + h), (W / 2 * 0.52, y - 0.03, z + h), 0.17, 0.17, seed=seed + 1))
    for s in (-1, 1):
        p.append(beam((s * W * 0.40, y - 0.02, z + 0.1), (s * W * 0.17, y - 0.02, z + rise * 0.56), 0.14, 0.14, seed=seed + 3 + s))
    if win:
        p += window(0, y - 0.02, z + rise * 0.16, 0.86, 0.95, 1, shut, flowers)
    return p


def stones(W, D, h, seed, mat="moon", gaps=()):
    """Ground floor of coursed stone: a front with room for doors and windows, and two sides."""
    r, p = random.Random(seed), [b((W - 0.5, D - 0.5, h), "dark", (0, 0, 0), bevel=0)]
    z, k = 0.0, 0
    while z < h - 0.05:
        q = min(0.52 * r.uniform(0.9, 1.1), h - z)
        if h - z - q < 0.2:
            q = h - z
        cuts = [(-W / 2, W / 2)]
        for x0, x1, low, high in gaps:
            if z + q > low + 0.05 and z < high - 0.05:
                cuts = [c for a, e in cuts for c in ((a, min(e, x0)), (max(a, x1), e)) if c[1] - c[0] > 0.12]
        for a, e in cuts:
            p += courses(e - a, 0.45, z, z + q, r.randrange(9999), q, x=(a + e) / 2, y=-D / 2 + 0.2, mat=mat)
        z += q
        k += 1
    for s in (-1, 1):
        p += turn(courses(D - 0.4, 0.42, 0, h, seed + s, 0.55, mat=mat), 90, (s * (W / 2 - 0.2), 0.1, 0))
    p.append(b((W - 0.3, 0.3, h), mat, (0, D / 2 - 0.15, 0), bevel=0))
    return p


def chimney(x, y, z0, z1, seed, w=0.95):
    p = courses(w, w * 0.92, z0, z1, seed, 0.5, x=x, y=y, per=2)
    p.append(chisel((w + 0.22, w + 0.16, 0.2), "moon", seed + 1, 0, bevel=0.03, nicks=6, loc=(x, y, z1 - 0.02)))
    for s in (-1, 1):
        p.append(lathe([(0.12, 0), (0.15, 0.03), (0.12, 0.3), (0.15, 0.36), (0.15, 0.4), (0.1, 0.4)], "tile", 10, loc=(x + s * 0.22, y, z1 + 0.16)))
    return p


def hang(x, y, z, reach=0.95, sign=None):
    """An iron arm on a front, with a lantern or a sign below it."""
    p = [tube([(x, y, z), (x, y - reach * 0.6, z + 0.1), (x, y - reach, z)], 0.035, "iron", 7, subdiv=4), tube([(x, y, z - 0.45), (x, y - reach * 0.35, z - 0.25), (x, y - reach * 0.6, z + 0.06)], 0.025, "iron", 6, subdiv=4)]
    if sign:
        p += [tube([(x, y - reach * q, z), (x, y - reach * q, z - 0.22)], 0.014, "iron", 5, subdiv=1) for q in (0.45, 0.92)]
        p += [xf(o, (x, y - reach * 0.68, z - 0.72)) for o in sign]
    else:
        p += lantern((x, y - reach, z - 0.76))
    return p


def shield(emblem):
    """A round board that faces -Y, so it reads from the street."""
    p = [xf(cyl(0.44, 0.08, "timber_up", 18, 0.015, 1), (0, 0.04, 0), (90, 0, 0)), xf(arc(0.38, 0.47, -0.06, 0.06, 0, 360, "brass", 20, 0.01, 0.008), (0, 0, 0), (90, 0, 0))]
    return p + emblem


def kettle():
    k = [lathe([(0.02, -0.17), (0.17, -0.16), (0.22, -0.04), (0.17, 0.09), (0.06, 0.13), (0.02, 0.19)], "brass", 14, loc=(0.02, -0.08, 0), scale=(1, 0.45, 1)),
         tube([(0.2, -0.08, -0.04), (0.29, -0.08, 0.02), (0.32, -0.08, 0.12)], [0.045, 0.035, 0.025], "brass", 7, subdiv=2), tube([(-0.12, -0.08, 0.1), (-0.06, -0.08, 0.26), (0.1, -0.08, 0.26), (0.15, -0.08, 0.1)], 0.018, "iron", 6, subdiv=3)]
    return shield(k)


def hammer():
    return shield([b((0.36, 0.09, 0.17), "iron", (0, -0.08, 0.06), bevel=0.02), xf(b((0.07, 0.06, 0.48), "brass", (0, 0, -0.32), bevel=0.01), (0, -0.08, 0.08))])


def loaf():
    return shield([xf(lathe([(0.01, -0.27), (0.1, -0.24), (0.15, -0.1), (0.16, 0.05), (0.13, 0.2), (0.01, 0.27)], "plaster", 12), (0, -0.07, 0), (0, 62, 0), (1, 0.6, 1))] + [b((0.03, 0.03, 0.2), "timber", (q, -0.17, -0.1 + q * 0.5), (0, 20, 0)) for q in (-0.12, 0, 0.12)])


def key():
    return shield([xf(arc(0.07, 0.13, -0.03, 0.03, 0, 360, "brass", 14, 0, 0.006), (0, -0.08, 0.14), (90, 0, 0)), b((0.055, 0.05, 0.36), "brass", (0, -0.08, -0.28)), b((0.15, 0.05, 0.05), "brass", (0.08, -0.08, -0.26)), b((0.11, 0.05, 0.05), "brass", (0.06, -0.08, -0.16))])


# ------------------------------------------------------------------ buildings

def inn():
    """The Warm Kettle: a long hall with a tall gabled wing, a lit porch and more windows than it needs."""
    p = []
    # hall: ridge along X, to the right
    W, D, h1 = 7.4, 5.4, 2.7
    hall = stones(W, D, h1, 11, gaps=((-0.4, 1.0, 0, 2.55), (-3.4, -1.5, 0.8, 2.3), (1.75, 3.2, 0.8, 2.3)))
    hall += door(0.3, -D / 2, 1.3, 2.35)
    hall += window(-2.45, -D / 2, 0.92, 1.6, 1.2, 3) + window(2.45, -D / 2, 0.92, 1.2, 1.2, 2)
    top = h1 + 1.5
    hall += frame(W + 0.3, h1, top, -D / 2 - 0.25, 30, 7, False) + side(D + 0.3, h1, top, W / 2 + 0.15, 33)
    for x in (-2.55, -0.05, 2.45):
        hall += window(x, -D / 2 - 0.25, h1 + 0.36, 0.86, 0.8, 1)
    hall += [xf(o, (0, 0, top + 2.5), (0, 0, 90)) for o in roof(W + 0.2, D / 2 + 0.3, 2.5, "slate", 5)]
    hall.append(prism([(-D / 2 - 0.1, 0), (D / 2 + 0.1, 0), (0, 2.35)], 0.2, "plaster", 0, loc=(W / 2 + 0.05, 0, top), rot=(0, 0, 90)))
    # dormers look out over the street
    for x in (-1.7, 1.7):
        d = [b((1.15, 1.7, 1.1), "plaster", (0, 0.85, 0), bevel=0)] + window(0, 0, 0.16, 0.74, 0.74, 1) + [beam((s * 0.56, -0.03, 0), (s * 0.56, -0.03, 1.1), 0.12, 0.12, "timber_up", seed=50 + s) for s in (-1, 1)]
        d.append(prism([(-0.56, 0), (0.56, 0), (0, 0.62)], 0.12, "plaster", 0, loc=(0, 0.06, 1.1)))
        d += [xf(o, (0, 0.9, 1.78)) for o in roof(1.6, 0.6, 0.66, "slate", 60 + int(x), 0.26, 0.24, 0.0)]
        hall += [xf(o, (x, -D / 2 + 0.55, top + 0.42)) for o in d]
    hall += chimney(2.5, 1.0, top + 1.2, top + 3.5, 71)
    # the porch: a lean-to on posts over the door and the long bench
    for x in (-3.2, -0.75, 1.45, 3.3):
        hall += [chisel((0.42, 0.42, 0.3), "moon", 80 + int(x), 0, bevel=0.03, nicks=5, loc=(x, -D / 2 - 1.75, -0.05)), beam((x, -D / 2 - 1.75, 0.2), (x, -D / 2 - 1.75, 2.35), 0.2, 0.2, "timber_up", seed=84 + int(x))]
        hall.append(beam((x, -D / 2 - 1.75, 1.75), (x + (0.5 if x < 1 else -0.5), -D / 2 - 1.75, 2.3), 0.12, 0.12, seed=94 + int(x)))
    hall.append(beam((-3.6, -D / 2 - 1.75, 2.42), (3.7, -D / 2 - 1.75, 2.42), 0.22, 0.22, seed=99))
    p += turn(hall, 0, (2.1, 0.5, 0))
    # wing: gable to the street, a storey higher
    W2, D2 = 4.4, 6.6
    wing = stones(W2, D2, h1, 21, gaps=((-1.1, 1.1, 0.7, 2.35),)) + window(0, -D2 / 2, 0.86, 1.9, 1.3, 4, None, True)
    t2 = h1 + 2.35
    wing += frame(W2 + 0.5, h1, t2, -D2 / 2 - 0.35, 120, 4) + side(D2 + 0.6, h1, t2, -W2 / 2 - 0.25, 130) + side(D2 + 0.6, h1, t2, W2 / 2 + 0.25, 140)
    wing += window(-1.05, -D2 / 2 - 0.35, h1 + 0.72, 0.84, 1.15, 1, "teal", True) + window(1.05, -D2 / 2 - 0.35, h1 + 0.72, 0.84, 1.15, 1, "teal", True)
    wing += gable(W2 + 0.5, t2, 3.0, -D2 / 2 - 0.35, 150, shut="teal")
    wing += [xf(o, (0, 0, t2 + 3.1)) for o in roof(D2 + 0.6, W2 / 2 + 0.3, 3.1, "slate", 160)]
    for s in (-1, 0, 1):  # brackets under the overhang
        wing.append(beam((s * 2.0, -D2 / 2, h1 - 0.55), (s * 2.0, -D2 / 2 - 0.4, h1 + 0.05), 0.18, 0.18, seed=170 + s))
    wing += chimney(-1.2, 2.0, t2 + 1.0, t2 + 3.9, 175, 0.85)
    wing += hang(2.25, -D2 / 2 - 0.4, h1 + 1.15, 1.35, kettle()) + hang(-2.3, -D2 / 2 - 0.4, h1 + 0.6)
    p += turn(wing, 0, (-3.7, -0.4, 0))
    return p


def porch_roof():
    """Boards over the inn's porch, a piece of its own so that it can thin out in front of whoever stands under it."""
    p = [b((7.9, 2.5, 0.08), "timber", (0, 0, 0), (17, 0, 0), 0)]
    r = random.Random(7)
    for i in range(5):
        x = -4.0
        while x < 3.98:
            w = min(r.uniform(0.4, 0.7), 4.0 - x)
            y = -1.05 + i * 0.5
            p.append(b((w - 0.02, 0.68, 0.055), "slate", (x + w / 2, y, 0.1 + y * math.tan(math.radians(17)) + r.uniform(0, 0.02)), (22, 0, r.uniform(-2, 2)), 0.012))
            x += w
    return p


def smithy():
    """Open to the street: a stone back room, a deep roof on posts, and the forge at its left end with the fire facing out."""
    W, D, h = 6.4, 4.4, 2.8
    p = []
    p += [xf(o, (0, 1.2, 0)) for o in stones(W, D - 2.0, h, 201, gaps=((1.0, 2.3, 0, 2.3),))]
    y = 1.2 - (D - 2.0) / 2
    p += [b((1.2, 0.1, 2.2), "timber_up", (1.65, y + 0.1, 0)), b((1.1, 0.05, 0.1), "iron", (1.65, y + 0.03, 0.5)), b((1.1, 0.05, 0.1), "iron", (1.65, y + 0.03, 1.7))]
    for x in (-3.1, 0.1, 3.1):
        p += [chisel((0.5, 0.5, 0.35), "moon", 210 + int(x), 0, bevel=0.03, nicks=5, loc=(x, -1.95, -0.05)), beam((x, -1.95, 0.25), (x, -1.95, h), 0.24, 0.24, "timber_up", seed=214 + int(x))]
        for s in (-1, 1):
            if abs(x + s) < 3.4:
                p.append(beam((x, -1.95, h - 0.75), (x + s * 0.65, -1.95, h - 0.05), 0.14, 0.14, seed=220 + int(x) + s))
    p.append(beam((-3.5, -1.95, h + 0.05), (3.5, -1.95, h + 0.05), 0.26, 0.28, seed=230))
    p += [xf(o, (0, 0.2, h + 1.75), (0, 0, 90)) for o in roof(W + 0.4, D / 2 + 0.05, 1.75, "slate", 240)]
    for s in (-1, 1):
        p.append(prism([(-D / 2, 0), (D / 2, 0), (0, 1.62)], 0.18, "timber_up", 0, loc=(s * (W / 2 + 0.1), 0.2, h), rot=(0, 0, 90)))
    p += hang(3.15, -2.0, h - 0.05, 1.0, hammer())
    p += hang(0.1, -2.05, h - 0.02, 0.8)
    # rack with finished blades on the back wall
    p += [b((2.0, 0.12, 0.12), "timber", (-0.5, y - 0.02, z)) for z in (0.9, 1.7)]
    for k in range(5):
        x = -1.3 + k * 0.4
        p += [b((0.09, 0.03, 1.0 + 0.12 * (k % 2)), "iron", (x, y - 0.12, 0.65), bevel=0.01), b((0.26, 0.05, 0.05), "brass", (x, y - 0.12, 0.62)), b((0.05, 0.05, 0.22), "timber_up", (x, y - 0.12, 0.4))]
    return p


def forge():
    """Hearth, hood, chimney and bellows. Stands beside the smithy in the open, so its fire lights the yard."""
    p = courses(2.2, 1.7, 0, 0.85, 250, 0.42, per=3)
    p.append(chisel((2.4, 1.9, 0.16), "moon", 251, 0, bevel=0.03, nicks=8, loc=(0, 0, 0.83)))
    p.append(xf(lathe([(0.75, 0), (0.62, 0.12), (0.35, 0.2), (0.02, 0.24)], "coal", 14), (0, -0.15, 0.97)))
    r = random.Random(3)
    for k in range(7):
        a, q = k * 2.4, 0.09 * k ** 0.6
        h = 0.55 - 0.045 * k
        p.append(lathe([(0.02, 0), (0.1, h * 0.22), (0.07, h * 0.55), (0.025, h * 0.85), (0.004, h)], "fire", 7, loc=(q * math.cos(a), -0.15 + q * math.sin(a), 1.12), rot=(math.sin(a) * 9, math.cos(a) * 12, 0)))
    for s in (-1, 1):
        p += courses(0.42, 0.95, 0.98, 2.1, 255 + s, 0.4, x=s * 0.92, y=0.35, per=1)
    p += courses(2.2, 0.4, 0.98, 2.1, 258, 0.4, y=0.75, per=2)
    p.append(b((2.4, 1.35, 0.95), "moon", (0, 0.3, 2.08), bevel=0.04, taper=0.52))
    p.append(b((2.5, 1.45, 0.14), "iron", (0, 0.3, 2.02), bevel=0.02))
    p += courses(0.95, 0.85, 2.95, 5.4, 260, 0.45, y=0.35, per=1)
    p.append(chisel((1.2, 1.1, 0.22), "moon", 262, 0, bevel=0.03, nicks=6, loc=(0, 0.35, 5.38)))
    p += [prism([(-0.7, 0), (0.6, 0.12), (0.6, 0.24), (-0.7, 0.62)], 0.7, "umber", 0.03, 1, loc=(1.95, 0.0, 0.75)), tube([(1.25, 0, 0.95), (0.9, 0, 0.98)], 0.07, "iron", 8, subdiv=1), beam((1.3, 0.0, 1.35), (2.75, 0.0, 1.55), 0.08, 0.08, seed=9)]
    p += [b((0.12, 0.12, 0.8), "timber_up", (1.5 + 0.9 * k, 0, 0)) for k in (0, 1)]
    return p


def chapel():
    """A small stone chapel: steep slate roof, lit round window, a bell in the gable's turret and a plain cross at the top."""
    W, D, h = 5.0, 7.0, 3.5
    p = stones(W, D, h, 301, "ashlar", gaps=((-1.0, 1.0, 0, 2.95),))
    p += door(0, -D / 2, 1.5, 2.75)
    rise = 4.1
    p.append(prism([(-W / 2, 0), (W / 2, 0), (0, rise)], 0.4, "ashlar", 0.02, 1, loc=(0, -D / 2 + 0.2, h)))
    # coping stones up both slopes of the front
    n = 9
    for s in (-1, 1):
        for k in range(n):
            t = (k + 0.5) / n
            p.append(chisel((0.64, 0.6, 0.24), "ashlar", 310 + k + s * 20, 1, (0.92, 0.98), bevel=0.03, nicks=4, loc=(s * (W / 2 + 0.14) * (1 - t), -D / 2 + 0.16, h + rise * t - 0.04), rot=(0, s * math.degrees(math.atan2(rise, W / 2)), 0)))
        p.append(chisel((0.6, 0.62, 0.5), "ashlar", 335 + s, 1, (0.92, 0.98), bevel=0.03, nicks=4, loc=(s * (W / 2 + 0.08), -D / 2 + 0.16, h - 0.25)))
    # round window: petals of coloured glass
    cz, y = h + 0.95, -D / 2 - 0.02
    p.append(xf(cyl(0.86, 0.06, "stained", 24, 0), (0, y, cz), (90, 0, 0)))
    for k in range(8):
        a = TAU * k / 8
        p.append(xf(cyl(0.16, 0.06, "stainedB" if k % 2 else "stainedR", 10, 0), (0.56 * math.cos(a), y - 0.03, cz + 0.56 * math.sin(a)), (90, 0, 0)))
        a += TAU / 16
        p.append(tube([(0.2 * math.cos(a), y - 0.08, cz + 0.2 * math.sin(a)), (0.86 * math.cos(a), y - 0.08, cz + 0.86 * math.sin(a))], 0.028, "ashlar", 5, subdiv=1))
    p += [xf(arc(0.82, 1.08, -0.14, 0.1, 0, 360, "ashlar", 24, 0.02, 0.02), (0, y, cz), (90, 0, 0)), xf(arc(0.17, 0.25, -0.06, 0.06, 0, 360, "ashlar", 14, 0, 0.01), (0, y - 0.06, cz), (90, 0, 0))]
    for s in (-1, 1):  # slim lancets beside the door, and buttresses
        x = s * 1.72
        p += [b((0.4, 0.06, 1.2), "stained", (x, y, 1.0), bevel=0), xf(cyl(0.2, 0.06, "stained", 12, 0), (x, y + 0.03, 2.2), (90, 0, 0)), xf(arc(0.2, 0.33, -0.08, 0.1, 0, 180, "ashlar", 8, 0, 0.015), (x, y, 2.2), (90, 0, 0)), chisel((0.76, 0.3, 0.16), "ashlar", 341 + s, 0, bevel=0.02, nicks=4, loc=(x, y - 0.05, 0.84))]
        p += [b((0.13, 0.2, 1.22), "ashlar", (x + q * 0.265, y - 0.02, 0.98)) for q in (-1, 1)] + [b((0.03, 0.05, 1.3), "iron", (x, y - 0.05, 1.0), bevel=0)]
        for yy in (-D / 2 + 0.3, 0, D / 2 - 0.4):
            p += [chisel((0.62, 0.55, 1.9), "ashlar", 350 + int(yy * 3) + s, 1, (0.94, 0.99), bevel=0.03, nicks=6, loc=(s * (W / 2 + 0.2), yy, -0.05)), prism([(-0.3, 0), (0.3, 0), (-s * 0.3, 0.75)], 0.5, "ashlar", 0.02, 1, loc=(s * (W / 2 + 0.2), yy, 1.84))]
    p += [xf(o, (0, 0.3, h + rise - 0.12)) for o in roof(D - 0.6, W / 2, rise - 0.12, "dusk", 360, 0.5, 0.05, 0.03)]
    # turret for the bell
    z = h + rise - 0.35
    p.append(chisel((1.3, 0.95, 0.5), "ashlar", 370, 0, bevel=0.03, nicks=6, loc=(0, -D / 2 + 0.25, z)))
    z += 0.48
    for s in (-1, 1):
        p.append(chisel((0.28, 0.6, 1.05), "ashlar", 372 + s, 0, bevel=0.03, nicks=5, loc=(s * 0.45, -D / 2 + 0.25, z)))
    p.append(xf(lathe([(0.03, 0), (0.12, -0.02), (0.17, -0.12), (0.19, -0.3), (0.27, -0.45), (0.28, -0.5), (0.2, -0.48), (0.05, -0.3)], "brass", 16), (0, -D / 2 + 0.25, z + 0.86)))
    p.append(tube([(-0.35, -D / 2 + 0.25, z + 0.9), (0.35, -D / 2 + 0.25, z + 0.9)], 0.04, "timber", 6, subdiv=1))
    p.append(b((1.45, 1.1, 0.9), "dusk", (0, -D / 2 + 0.25, z + 1.02), bevel=0.03, taper=0.12))
    p += [b((0.1, 0.1, 1.05), "brass", (0, -D / 2 + 0.25, z + 1.85), bevel=0.02), b((0.62, 0.1, 0.1), "brass", (0, -D / 2 + 0.25, z + 2.42), bevel=0.02)]
    p += hang(-1.15, -D / 2 - 0.02, 2.95, 0.6) + hang(1.15, -D / 2 - 0.02, 2.95, 0.6)
    return p


def storehouse():
    """The Keeping House: thick walls, and a round vault door of dark iron and brass."""
    W, D, h = 6.0, 5.4, 3.4
    p = stones(W, D, h, 401, gaps=((-1.55, 1.55, 0, 3.05),))
    y = -D / 2
    cz, R = 1.5, 1.32
    m = 14
    for i in range(m):
        a = 360 * i / m
        p.append(arc(R, R + 0.42, -0.2, 0.3, a + 0.7, a + 360 / m - 0.7, "moon", 2, 0, 0.03, loc=(0, y, cz), rot=(90, 0, 0)))
    for s in (-1, 1):  # the corners the ring leaves
        p += courses(0.6, 0.4, 0, 0.62, 420 + s, 0.6, x=s * 1.35, y=y + 0.22, per=1) + courses(0.55, 0.4, 2.45, h, 424 + s, 0.5, x=s * 1.42, y=y + 0.22, per=1)
    p.append(xf(cyl(R, 0.12, "iron", 28, 0.03, 1), (0, y + 0.02, cz), (90, 0, 0)))
    p += [xf(arc(R - 0.2, R - 0.02, -0.1, 0.06, 0, 360, "brass", 28, 0.02, 0.015), (0, y - 0.08, cz), (90, 0, 0)), xf(arc(0.42, 0.56, -0.06, 0.06, 0, 360, "iron", 20, 0.01, 0.01), (0, y - 0.14, cz), (90, 0, 0))]
    for k in range(6):
        a = TAU * k / 6 + 0.3
        p.append(tube([(0.12 * math.cos(a), y - 0.2, cz + 0.12 * math.sin(a)), (0.62 * math.cos(a), y - 0.2, cz + 0.62 * math.sin(a))], 0.045, "brass", 7, subdiv=1))
        p.append(xf(cyl(0.085, 0.1, "brass", 10, 0.02, 1), (0.92 * math.cos(a), y - 0.08, cz + 0.92 * math.sin(a)), (90, 0, 0)))
        p.append(xf(lathe([(0.01, -0.07), (0.07, 0), (0.01, 0.07)], "brass", 8), (0.66 * math.cos(a), y - 0.2, cz + 0.66 * math.sin(a))))
    p.append(xf(cyl(0.18, 0.12, "brass", 14, 0.03, 1), (0, y - 0.14, cz), (90, 0, 0)))
    p.append(chisel((3.3, 1.0, 0.2), "moon", 440, 0, bevel=0.03, nicks=10, loc=(0, y - 0.5, -0.05)))
    p += frame(W + 0.3, h, h + 0.7, y - 0.2, 450, 6, False) + side(D + 0.3, h, h + 0.7, W / 2 + 0.15, 455, posts=5) + side(D + 0.3, h, h + 0.7, -W / 2 - 0.15, 457, posts=5)
    t = h + 0.7
    p += gable(W + 0.3, t, 2.9, y - 0.2, 460, win=False)
    p += [b((1.3, 0.1, 1.5), "teal", (0, y - 0.26, t + 0.12)), b((0.08, 0.08, 1.5), "timber_up", (0, y - 0.32, t + 0.12))] + [b((1.2, 0.05, 0.09), "iron", (0, y - 0.34, t + z)) for z in (0.35, 1.3)]
    p += [beam((s * 0.72, y - 0.26, t + 0.05), (s * 0.72, y - 0.26, t + 1.7), 0.14, 0.14, "timber_up", seed=470 + s) for s in (-1, 1)]
    p += [xf(o, (0, 0, t + 3.0)) for o in roof(D + 0.3, W / 2 + 0.2, 3.0, "dusk", 480)]
    # hoist beam over the loft door
    p += [beam((0, y + 0.4, t + 2.05), (0, y - 1.5, t + 2.05), 0.2, 0.22, seed=490), xf(arc(0.05, 0.2, -0.05, 0.05, 0, 360, "umber", 14, 0.01, 0.01), (0, y - 1.35, t + 1.8), (0, 90, 0)), tube([(0, y - 1.35, t + 1.65), (0, y - 1.35, t + 1.0)], 0.022, "timber_up", 5, subdiv=1),
          b((0.55, 0.5, 0.42), "timber", (0, y - 1.35, t + 0.6))]
    p += hang(-2.4, y - 0.05, 2.6) + hang(2.5, y - 0.05, 2.95, 1.0, key())
    return p


def home(kind):
    """Homes along the lanes: one tall and narrow, one broad and low, one with a stair up the side."""
    p = []
    if kind == 0:
        W, D, h1 = 4.0, 4.8, 2.4
        p += stones(W, D, h1, 501, gaps=((-1.6, -0.3, 0, 2.35), (0.35, 1.45, 0.8, 2.0))) + door(-0.95, -D / 2, 1.05, 2.1) + window(0.9, -D / 2, 0.9, 0.95, 0.95, 1, None, True)
        t = h1 + 2.2
        p += frame(W + 0.5, h1, t, -D / 2 - 0.3, 510, 4, wall="rose") + side(D + 0.5, h1, t, W / 2 + 0.25, 515, "rose") + side(D + 0.5, h1, t, -W / 2 - 0.25, 517, "rose")
        p += window(-0.98, -D / 2 - 0.3, h1 + 0.7, 0.72, 1.0, 1) + window(0.98, -D / 2 - 0.3, h1 + 0.7, 0.72, 1.0, 1, None, True)
        p += gable(W + 0.5, t, 2.9, -D / 2 - 0.3, 520, "rose") + [xf(o, (0, 0, t + 3.0)) for o in roof(D + 0.5, W / 2 + 0.3, 3.0, "slate", 525)] + chimney(1.1, 1.2, t + 0.9, t + 3.5, 530, 0.8)
        p += hang(0.02, -D / 2 - 0.05, 2.15, 0.7)
    elif kind == 1:
        W, D, h1 = 5.6, 4.6, 2.5
        p += stones(W, D, h1, 541, gaps=((0.5, 1.9, 0, 2.4), (-2.2, -0.6, 0.8, 2.1))) + door(1.2, -D / 2, 1.1, 2.15) + window(-1.4, -D / 2, 0.9, 1.35, 1.0, 2, "umber", True)
        p += gable(W + 0.2, h1, 3.4, -D / 2 - 0.12, 550, shut="umber", flowers=True) + [xf(o, (0, 0, h1 + 3.5)) for o in roof(D + 0.2, W / 2 + 0.15, 3.5, "tile", 555)] + chimney(-1.5, 0.9, h1 + 1.2, h1 + 3.9, 560, 0.85)
        p += hang(2.45, -D / 2 - 0.1, 2.3, 0.7)
    else:
        W, D, h1 = 6.2, 4.2, 2.45
        p += stones(W, D, h1, 571, gaps=((-2.5, -1.1, 0, 2.4), (0.2, 2.4, 0.8, 2.1))) + door(-1.8, -D / 2, 1.1, 2.15) + window(1.3, -D / 2, 0.9, 1.9, 1.0, 3, None, True)
        t = h1 + 1.3
        p += frame(W + 0.2, h1, t, -D / 2 - 0.15, 580, 6, False) + side(D + 0.2, h1, t, W / 2 + 0.1, 585) + side(D + 0.2, h1, t, -W / 2 - 0.1, 587)
        p += window(-1.3, -D / 2 - 0.15, h1 + 0.32, 0.8, 0.7, 1) + window(1.3, -D / 2 - 0.15, h1 + 0.32, 0.8, 0.7, 1)
        p += [xf(o, (0, 0, t + 2.1), (0, 0, 90)) for o in roof(W + 0.2, D / 2 + 0.2, 2.1, "tile", 590)]
        for s in (-1, 1):
            p.append(prism([(-D / 2, 0), (D / 2, 0), (0, 1.95)], 0.18, "plaster", 0, loc=(s * (W / 2), 0, t), rot=(0, 0, 90)))
        p += chimney(2.0, 0.7, t + 0.9, t + 2.9, 595, 0.85) + hang(-0.75, -D / 2 - 0.05, 2.2, 0.7) + hang(2.8, -D / 2 - 0.15, 2.5, 1.15, loaf())  # the bakery
    return p


def gatehouse():
    """The arch at each end of the road, 5 m clear between its piers, with a covered walk above."""
    p = []
    for s in (-1, 1):
        x = s * 3.35
        p.append(chisel((1.9, 1.9, 0.5), "moon", 600 + s, 0, bevel=0.05, nicks=12, loc=(x, 0, -0.15)))
        p += courses(1.55, 1.55, 0.3, 4.1, 604 + s, 0.55, x=x, per=2)
        p.append(chisel((1.85, 1.85, 0.3), "moon", 610 + s, 0, bevel=0.04, nicks=10, loc=(x, 0, 4.08)))
        p += hang(x - s * 0.1, -0.78, 3.5, 0.75)
        p += [b((0.95, 0.05, 1.9), "teal", (x, -0.86, 1.5), bevel=0.01), prism([(-0.475, 0), (0.475, 0), (0, -0.42)], 0.05, "teal", 0, loc=(x, -0.86, 1.51)), b((1.15, 0.08, 0.08), "brass", (x, -0.86, 3.38)), xf(cyl(0.25, 0.04, "brass", 14, 0), (x, -0.88, 2.5), (90, 0, 0)), xf(lathe([(0.02, -0.14), (0.09, -0.06), (0.05, 0.06), (0.005, 0.18)], "brass", 8), (x, -0.93, 2.5), None or (0, 0, 0), (1, 0.4, 1))]
    n = 13
    rad = 2.62
    for i in range(n):
        a = 14 + 152 * i / n
        p.append(arc(rad, rad + 0.5 + (0.14 if i == n // 2 else 0), -0.6, 0.6, a + 0.5, a + 152 / n - 0.5, "moon", 2, 0, 0.03, loc=(0, 0, 2.0), rot=(90, 0, 0)))
    p += courses(5.4, 1.15, 5.05, 5.35, 640, 0.3)
    z = 5.3
    p.append(b((8.4, 1.75, 0.2), "timber", (0, 0, z), bevel=0.02))
    for k in range(7):
        x = -3.95 + k * 7.9 / 6
        for y in (-0.78, 0.78):
            p.append(beam((x, y, z + 0.15), (x, y, z + 1.75), 0.15, 0.15, "timber_up", seed=650 + k))
    for y in (-0.78, 0.78):
        p.append(beam((-4.15, y, z + 1.8), (4.15, y, z + 1.8), 0.17, 0.18, seed=660))
        for q in (0.45, 0.8):
            p.append(beam((-4.1, y, z + q), (4.1, y, z + q), 0.08, 0.1, seed=664 + int(q * 10)))
    p += [xf(o, (0, 0, z + 3.0), (0, 0, 90)) for o in roof(8.0, 0.95, 1.15, "slate", 670, 0.4, 0.35)]
    p += lantern((-1.3, 0, z + 0.95)) + lantern((1.3, 0, z + 0.95))
    return p


def wall():
    """Four metres of town wall with a tiled cap, running along X."""
    p = courses(4.0, 0.7, -0.4, 1.75, 700, 0.5)
    r = random.Random(8)
    for s in (-1, 1):
        x = -2.05
        while x < 2.0:
            w = min(r.uniform(0.35, 0.55), 2.05 - x)
            p.append(b((w - 0.02, 0.62, 0.07), "slate", (x + w / 2, s * 0.24, 1.84), (s * -28, 0, r.uniform(-2, 2)), 0.012))
            x += w
    for k in range(9):
        p.append(b((0.47, 0.22, 0.12), "slate", (-1.84 + k * 0.46, 0, 1.98), (0, r.uniform(-2, 2), 0), 0.03))
    return p


def post():
    """Pier between two lengths of wall, with a lamp on top."""
    p = courses(0.95, 0.95, -0.4, 2.15, 720, 0.5, per=1)
    p.append(chisel((1.2, 1.2, 0.2), "moon", 722, 0, bevel=0.03, nicks=6, loc=(0, 0, 2.13)))
    return p + lantern((0, 0, 2.33))


# Two files, so that each keeps enough texture for a close look
KITS = {
    "town": {"inn": (inn, (-12, 0, 0)), "porch": (porch_roof, (-12, -9, 0)), "smithy": (smithy, (0, 0, 0)), "forge": (forge, (-1, -9, 0)), "storehouse": (storehouse, (10, 0, 0)), "wall": (wall, (6, -9, 0)), "wallpost": (post, (11, -9, 0))},
    "homes": {"chapel": (chapel, (-12, 0, 0)), "home0": (lambda: home(0), (-3, 0, 0)), "home1": (lambda: home(1), (5, 0, 0)), "home2": (lambda: home(2), (14, 0, 0)), "gatehouse": (gatehouse, (0, -11, 0)),
              "leaf_brown": (lambda: leaf(1.1, 2.15, "umber"), (7, -10, 0)), "leaf_teal": (lambda: leaf(1.1, 2.15, "teal"), (9, -10, 0)), "leaf_wood": (lambda: leaf(1.1, 2.15, "timber_up"), (11, -10, 0)), "leaf_chapel": (lambda: leaf(1.5, 2.75, "timber_up", False), (13, -10, 0))},
}


if __name__ == "__main__":
    draft, prev = args()
    names = [a for a in sys.argv[1:] if a in KITS] or list(KITS)
    only = next((a.split("=")[1].split(",") for a in sys.argv if a.startswith("--only=")), None)
    for kit in names:
        reset()
        MATS.clear()
        mats()
        o = [seen(group(n, f(), at)) for n, (f, at) in KITS[kit].items() if not only or n in only]
        print(kit, {x.name: sum(len(q.vertices) - 2 for q in x.data.polygons) for x in o}, flush=True)
        if prev:
            c, far = (Vector(o[0].location), 24) if len(o) == 1 else (Vector((0, -4, 0)), 46)
            preview(kit, o, prev, cam=(c.x, c.y - far * 0.69, far * 0.73 + 2), look=(c.x, c.y, 2), fov=30 if len(o) == 1 else 46, res=(1200, 860), spp=8)
        else:
            bake(kit, o, 2048, spp=5, emissive=True, draft=draft, margin=0.0012)
