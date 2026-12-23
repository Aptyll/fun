"""What stands in Hearthwick's streets: the great lamp, market stalls, the small fire, benches, tables, notice board, well, oven, street
lamps and garlands, and what people left lying about when they fled. Buildings are in town.py, whose paints and helpers these share.
"""
import random

from frost import beam, lantern
from garden import courses
from kit import *
from town import b, flowerbox, mats as town_mats, seen, turn


def mats():
    town_mats()
    cloth = dict(cavity="#4a2c34", wear=0.4, wear_r=0.03, bump=0.25, ao_dist=0.3, scale=2.4, streak=(3, 0.4, 1), rough=0.95, strokes=0.35)
    paint("cream", dark="#c4a888", mid="#e8d2ac", light="#f8eccc", edge="#fff8e2", **cloth)
    paint("tealcloth", dark="#1f5058", mid="#347e82", light="#66aca6", edge="#c4e4d4", **cloth)
    paint("goldcloth", dark="#8a5524", mid="#c98a3c", light="#eab865", edge="#ffe6ae", **cloth)
    paint("plumcloth", dark="#46324f", mid="#6d5073", light="#97789a", edge="#d8c0d4", **cloth)
    paint("bread", dark="#8a4f26", mid="#c78442", light="#ecba74", edge="#ffe2a8", cavity="#4a2618", wear=0.5, wear_r=0.02, bump=0.4, ao_dist=0.1, scale=5, island=0.4)
    paint("fruit", dark="#8c3a24", mid="#c9602e", light="#ee9a48", edge="#ffd890", cavity="#4a1e1c", wear=0.3, bump=0.1, ao_dist=0.1, scale=5, island=0.9)
    paint("green", dark="#3f5a2c", mid="#6f8a3c", light="#a8bc5c", edge="#dce28c", cavity="#1f2c20", wear=0.3, bump=0.3, ao_dist=0.1, scale=5, island=0.8)
    paint("glassy", dark="#c98a4a", mid="#eec07c", light="#fff0c8", edge="#ffffff", cavity="#6a4430", emit="#6a3410", wear=0.8, wear_r=0.02, bump=0.05, rough=0.2)
    paint("wickcold", dark="#5a4a44", mid="#8a7466", light="#b8a08a", edge="#e8d8bc", cavity="#2a1c1e", wear=0.6, wear_r=0.02, bump=0.4, scale=4, streak=(3, 3, 0.4))
    paint("tealroof", dark="#234a52", mid="#3b7478", light="#6aa6a0", edge="#c0e0d0", cavity="#14202c", wear=0.8, wear_r=0.03, bump=0.3, ao_dist=0.3, scale=2, rough=0.5, runs=0.4, run_col="#8ac4b0")


# ------------------------------------------------------------------ the great lamp

BIG = 1.35  # the lantern is larger than life, so that it is the first thing seen from every street


def lamp():
    """8.3 m of stone, timber and brass in the middle of the square: three steps, a carved post and a six-sided lantern with nothing in it."""
    p = []
    for k, (r, h) in enumerate(((2.05, 0.24), (1.6, 0.26), (1.15, 0.3))):
        z, n = sum((0.24, 0.26, 0.3)[:k]), 11 - 2 * k
        for i in range(n):
            a = 360 / n
            p.append(arc(0.4 if k == 2 else r - 0.62, r, z, z + h, i * a + 0.9, (i + 1) * a - 0.9, "ashlar", 3, 0.02, 0.035, rot=(0, 0, k * 13)))
        p.append(cyl(r - 0.5, h - 0.02, "ashlar", 16, 0, loc=(0, 0, z)))
    z = 0.8
    p.append(lathe([(0.01, 0), (0.62, 0), (0.66, 0.12), (0.5, 0.3), (0.42, 0.62), (0.5, 0.74), (0.5, 0.86), (0.3, 0.95), (0.01, 0.95)], "ashlar", 12, 0.02, loc=(0, 0, z)))
    for k in range(6):  # six timbers bound together, leaning in and out again: chunky from above
        a = TAU * k / 6
        c, s = math.cos(a), math.sin(a)
        p.append(tube([(0.24 * c, 0.24 * s, z + 0.9), (0.2 * c, 0.2 * s, z + 2.0), (0.24 * c, 0.24 * s, z + 3.0), (0.62 * c, 0.62 * s, z + 3.75)], [0.15, 0.13, 0.13, 0.09], "timber_up", 7, subdiv=3))
    for q in (1.15, 2.0, 2.85):
        p.append(xf(arc(0.3, 0.43, -0.07, 0.07, 0, 360, "brass", 18, 0.015, 0.01), (0, 0, z + q)))
    # lantern
    y0, head = z + 3.7, len(p)
    p.append(lathe([(0.02, 0), (0.55, 0.0), (0.92, 0.12), (0.98, 0.24), (0.86, 0.3), (0.3, 0.34), (0.02, 0.34)], "brass", 6, 0.02, loc=(0, 0, y0)))
    p.append(lathe([(0.02, 0), (0.24, 0), (0.28, 0.08), (0.2, 0.16), (0.14, 0.16), (0.12, 0.06), (0.02, 0.05)], "iron", 14, loc=(0, 0, y0 + 0.33)))  # the empty socket, where the wick belongs
    for k in range(6):
        a = TAU * k / 6
        p.append(tube([(0.8 * math.cos(a), 0.8 * math.sin(a), y0 + 0.26), (0.98 * math.cos(a), 0.98 * math.sin(a), y0 + 1.5)], [0.075, 0.065], "brass", 7, subdiv=1))
    p.append(lathe([(0.02, 0.62), (0.13, 0.62), (0.24, 0.5), (0.62, 0.38), (1.28, 0.0), (1.32, -0.09), (1.05, -0.05), (0.02, 0.0)], "tealroof", 6, 0.02, loc=(0, 0, y0 + 1.5)))
    p.append(lathe([(0.01, 0), (0.11, 0.05), (0.15, 0.17), (0.06, 0.3), (0.01, 0.52)], "brass", 10, loc=(0, 0, y0 + 2.1)))
    p[head:] = [xf(o, (0, 0, y0 * (1 - BIG)), (0, 0, 0), (BIG, BIG, BIG)) for o in p[head:]]
    for k in range(6):  # hooks around the eaves for people's own lanterns
        c, t = math.cos(TAU * (k + 0.5) / 6), math.sin(TAU * (k + 0.5) / 6)
        p.append(tube([(q * BIG * c, q * BIG * t, y0 + h * BIG) for q, h in ((1.12, 1.5), (1.38, 1.42), (1.36, 1.3))], 0.03, "iron", 5, subdiv=2))
    return p


def wick():
    """The wick the Gatewarden gives back, 0.5 m tall. Origin where it sits in the socket, 4.95 m above the ground. The game draws its flame."""
    return [tube([(0, 0, -0.05), (0.03, 0, 0.2), (-0.02, 0.01, 0.48)], [0.12, 0.115, 0.07], "wickcold", 9, ridges=5, ridge=0.2, twist=2),
            xf(arc(0.1, 0.16, -0.03, 0.03, 0, 360, "brass", 12, 0, 0.006), (0, 0, 0.1))]


# ------------------------------------------------------------------ market

def awning(w, d, z0, z1, a, c, seed):
    """Striped cloth from a high back edge to a low front edge with a scalloped hem."""
    p, n, r = [], round(w / 0.42), random.Random(seed)
    for k in range(n):
        x0, x1 = -w / 2 + w * k / n, -w / 2 + w * (k + 1) / n
        bm = bmesh.new()
        rows = []
        for i in range(7):
            t = i / 6
            y, z = d / 2 - d * t, z1 + (z0 - z1) * t - 0.12 * math.sin(math.pi * t)
            rows.append([bm.verts.new((x, y, z + 0.03 * math.sin(x * 3 + t * 4))) for x in (x0, (x0 + x1) / 2, x1)])
        y = -d / 2 - 0.02
        rows.append([bm.verts.new((x, y - 0.02, z0 - q)) for x, q in ((x0, 0.16), ((x0 + x1) / 2, 0.29), (x1, 0.16))])
        for u, v in zip(rows, rows[1:]):
            for j in range(2):
                bm.faces.new((u[j], v[j], v[j + 1], u[j + 1]))
        from kit import _finish
        o = _finish(bm, "cloth", a if k % 2 else c, 0, 0)
        if sum(f.normal.z * f.area for f in o.data.polygons) < 0:
            o.data.flip_normals()
        p.append(o)
    return p


def heap(x, y, z, mat, r, w=0.5, d=0.4, size=0.09, n=14):
    out = []
    for k in range(n):
        px, py = r.uniform(-w / 2, w / 2), r.uniform(-d / 2, d / 2)
        top = 0.12 * (1 - abs(px) * 2 / w) + 0.04
        s = size * r.uniform(0.85, 1.15)
        out.append(lathe([(0.01, -s), (s * 0.8, -s * 0.6), (s, 0), (s * 0.75, s * 0.65), (0.01, s * 0.9)], mat, 8, loc=(x + px, y + py, z + top + r.uniform(0, 0.04)), rot=(r.uniform(-30, 30), r.uniform(-30, 30), 0)))
    return out


def tray(x, y, z, w=0.62, d=0.5):
    return [b((w, d, 0.04), "timber", (x, y, z), (12, 0, 0))] + [b((w, 0.04, 0.12), "timber", (x, y + s * d / 2, z - 0.02 + s * 0.05), (12, 0, 0)) for s in (-1, 1)] + [b((0.04, d, 0.12), "timber", (x + s * w / 2, y, z - 0.02), (12, 0, 0)) for s in (-1, 1)]


def stall(kind):
    """3 m wide. The counter faces -Y; whoever sells stands behind it."""
    r = random.Random(kind + 40)
    W, a = 3.0, ("tealcloth", "goldcloth", "plumcloth")[kind]
    p = []
    for sx in (-1, 1):
        p.append(beam((sx * W / 2, -0.62, 0), (sx * W / 2, -0.62, 2.12), 0.15, 0.15, "timber_up", seed=kind * 9 + sx + 2))
        p.append(beam((sx * W / 2, 0.85, 0), (sx * W / 2, 0.85, 2.6), 0.15, 0.15, "timber_up", seed=kind * 9 + sx + 5))
        p.append(beam((sx * W / 2, 0.9, 2.52), (sx * W / 2, -0.85, 1.94), 0.1, 0.12, seed=kind * 9 + sx + 7))
    p.append(beam((-W / 2 - 0.1, -0.62, 2.1), (W / 2 + 0.1, -0.62, 2.1), 0.1, 0.12, seed=kind + 60))
    p += awning(W + 0.5, 1.95, 2.13, 2.84, a, "cream", kind)
    p.append(b((W - 0.1, 0.85, 0.09), "timber", (0, -0.35, 0.92), bevel=0.02))
    n = 7
    for k in range(n):
        w = (W - 0.2) / n
        p.append(b((w - 0.02, 0.06, 0.86), "timber_up", (-(W - 0.2) / 2 + (k + 0.5) * w, -0.7, 0.06), (0, 0, r.uniform(-1, 1))))
    p.append(b((W - 0.3, 0.03, 0.42), a, (0, -0.76, 0.56)))
    if kind == 0:  # fruit and greens
        for x, m in ((-1.02, "fruit"), (-0.34, "green"), (0.34, "fruit"), (1.02, "bread")):
            p += tray(x, -0.36, 1.05) + heap(x, -0.36, 1.1, m, r)
    elif kind == 1:  # cloth and gear
        for k, m in enumerate(("tealcloth", "cream", "plumcloth", "goldcloth", "tealcloth")):
            p.append(xf(cyl(0.1, 0.72, m, 10, 0.02, 1), (-1.1 + 0.24 * k, 0.0, 1.11), (90, 0, 0)))
        p += [b((0.62, 0.5, 0.06), m, (0.62, -0.36, 1.01 + 0.07 * k), (0, 0, r.uniform(-6, 6)), bevel=0.02) for k, m in enumerate(("plumcloth", "cream", "goldcloth"))]
        p += [lathe([(0.01, 0), (0.13, 0), (0.15, 0.12), (0.08, 0.24), (0.1, 0.3), (0.01, 0.3)], "brass", 12, loc=(1.2, -0.4, 1.01))]
        for k, m in enumerate(("goldcloth", "plumcloth")):
            p.append(b((0.6, 0.05, 0.85), m, (-0.8 + 1.5 * k, 0.86, 1.45), bevel=0.02))
    else:  # glass and lanterns
        for k in range(5):
            h = 0.28 + 0.1 * (k % 3)
            p.append(lathe([(0.01, 0), (0.11, 0), (0.13, h * 0.35), (0.05, h * 0.65), (0.055, h), (0.03, h), (0.01, h * 0.7)], "glassy", 10, loc=(-1.15 + 0.32 * k, -0.35 + 0.12 * (k % 2), 1.01)))
        p += lantern((0.75, -0.42, 1.01)) + lantern((1.15, -0.25, 1.01))
    p += [o for x in (-0.75, 0.75) for o in lantern((x, -0.62, 1.42))] + [tube([(x, -0.62, 2.1), (x, -0.62, 2.0)], 0.015, "iron", 5, subdiv=1) for x in (-0.75, 0.75)]
    return p


def shut():
    """Cloth let down over a stall's front: the market when nobody is there."""
    return [b((3.1, 0.06, 1.3), "cream", (0, -0.86, 0.85), (-3, 0, 0), bevel=0.02)] + [b((0.05, 0.03, 1.28), "timber_up", (x, -0.93, 0.86), (-3, 0, 0)) for x in (-0.8, 0.8)]


def bench():
    """Seat for two, 0.48 m high, back towards +Y."""
    p = []
    for s in (-1, 1):
        p += [chisel((0.24, 0.5, 0.42), "moon", 800 + s, 1, (0.9, 0.97), bevel=0.03, nicks=5, loc=(s * 0.72, 0, 0)), beam((s * 0.72, 0.24, 0.3), (s * 0.72, 0.36, 1.02), 0.1, 0.1, "timber_up", seed=802 + s)]
    p += [beam((-0.98, y, 0.5), (0.98, y, 0.5), 0.2, 0.09, seed=810 + k) for k, y in enumerate((-0.17, 0.06))]
    p += [beam((-0.98, 0.29 + 0.05 * k, 0.78 + 0.22 * k), (0.98, 0.29 + 0.05 * k, 0.78 + 0.22 * k), 0.07, 0.16, seed=815 + k) for k in range(2)]
    return p


def table():
    """Round table laid for supper, with four stools."""
    p = [cyl(0.72, 0.09, "timber", 18, 0.025, 1, loc=(0, 0, 0.74)), cyl(0.13, 0.7, "timber_up", 9, 0.02, 1, loc=(0, 0, 0.05)), cyl(0.36, 0.09, "timber", 12, 0.02, 1)]
    for k in range(4):
        a = TAU * k / 4 + 0.5
        x, y = 1.05 * math.cos(a), 1.05 * math.sin(a)
        p += [cyl(0.23, 0.08, "timber", 12, 0.02, 1, loc=(x, y, 0.42)), cyl(0.15, 0.42, "timber_up", 8, 0, r2=0.1, loc=(x, y, 0))]
        q = 0.48
        p += [lathe([(0.01, 0), (0.09, 0), (0.14, 0.05), (0.12, 0.05), (0.01, 0.02)], "cream", 12, loc=(q * math.cos(a), q * math.sin(a), 0.83)), cyl(0.045, 0.1, "brass", 8, 0, loc=(q * math.cos(a + 0.5), q * math.sin(a + 0.5), 0.83))]
    p += [lathe([(0.01, -0.16), (0.08, -0.12), (0.1, 0), (0.07, 0.13), (0.01, 0.17)], "bread", 10, loc=(0.05, 0.02, 0.9), rot=(0, 80, 20))]
    return p


def fire():
    """Small camp fire: a ring of stones and logs. The flames are src/world/campfire.ts."""
    p, r = [], random.Random(4)
    for k in range(9):
        a = TAU * k / 9
        p.append(chisel((0.3, 0.24, 0.24), "moon", 830 + k, 5, (0.75, 0.95), bevel=0.03, loc=(0.62 * math.cos(a), 0.62 * math.sin(a), -0.04), rot=(0, 0, math.degrees(a) + r.uniform(-20, 20))))
    p.append(lathe([(0.52, 0), (0.4, 0.08), (0.01, 0.12)], "coal", 12))
    for k in range(4):
        a = TAU * k / 4 + 0.4
        p.append(tube([(0.44 * math.cos(a), 0.44 * math.sin(a), 0.1), (-0.05 * math.cos(a), -0.05 * math.sin(a), 0.42)], [0.075, 0.06], "timber_up", 7, subdiv=1))
    return p


def log():
    p = [tube([(-0.8, 0, 0.24), (0, 0.02, 0.25), (0.8, 0, 0.24)], [0.24, 0.25, 0.235], "timber", 11, ridges=5, ridge=0.06, subdiv=2)]
    return p + [xf(cyl(0.2, 0.02, "bread", 11, 0), (s * 0.81, 0, 0.24), (0, 90, 0)) for s in (-1, 1)]


def board():
    """Notice board under a little roof."""
    p = [beam((s * 0.85, 0, 0), (s * 0.85, 0, 2.05), 0.16, 0.16, "timber_up", seed=850 + s) for s in (-1, 1)]
    p += [b((1.6, 0.08, 1.05), "timber", (0, 0, 0.85)), b((2.3, 0.62, 0.08), "slate", (0, -0.16, 2.16), (24, 0, 0)), b((2.3, 0.62, 0.08), "slate", (0, 0.24, 2.16), (-24, 0, 0)), b((2.35, 0.16, 0.1), "slate", (0, 0.04, 2.27))]
    r = random.Random(6)
    for x, z, m in ((-0.55, 1.4, "cream"), (-0.1, 1.45, "plaster"), (0.42, 1.38, "cream"), (-0.42, 0.98, "plaster"), (0.12, 0.95, "cream"), (0.58, 0.98, "goldcloth")):
        p += [b((r.uniform(0.28, 0.4), 0.02, r.uniform(0.32, 0.42)), m, (x, -0.055, z), (0, r.uniform(-7, 7), 0)), cyl(0.022, 0.03, "brass", 6, 0, loc=(x, -0.07, z + 0.33), rot=(90, 0, 0))]
    return p


def postbox():
    return [beam((0, 0, 0), (0, 0, 1.0), 0.16, 0.16, "timber_up", seed=861), b((0.5, 0.42, 0.55), "tealcloth", (0, 0, 0.95), bevel=0.03), b((0.62, 0.34, 0.06), "timber", (0, -0.12, 1.56), (22, 0, 0)), b((0.62, 0.34, 0.06), "timber", (0, 0.14, 1.56), (-22, 0, 0)),
            b((0.3, 0.03, 0.05), "dark", (0, -0.215, 1.3)), xf(cyl(0.09, 0.03, "brass", 12, 0), (0, -0.21, 1.12), (90, 0, 0))]


def well():
    n, p = 11, []
    for row, z in enumerate((0.0, 0.36)):
        for i in range(n):
            a = 360 / n
            p.append(arc(0.72, 1.04 - 0.05 * row, z, z + 0.35, i * a + 1 + row * 16, (i + 1) * a - 1 + row * 16, "moon", 2, 0.01, 0.03))
    for i in range(9):
        p.append(arc(0.68, 1.12, 0.71, 0.84, i * 40 + 0.8, i * 40 + 39.2, "moon", 3, 0.01, 0.025))
    p.append(cyl(0.72, 0.04, "tealcloth", 20, 0, loc=(0, 0, 0.45)))
    for s in (-1, 1):
        p.append(beam((s * 0.9, 0, 0.7), (s * 0.9, 0, 2.35), 0.15, 0.15, "timber_up", seed=870 + s))
    p += [xf(cyl(0.09, 1.7, "timber", 9, 0, loc=(0, 0, -0.85)), (0, 0, 1.75), (0, 90, 0)), tube([(0, 0, 1.7), (0, 0, 1.2)], 0.02, "goldcloth", 5, subdiv=1), lathe([(0.01, 0), (0.15, 0), (0.19, 0.28), (0.16, 0.28), (0.01, 0.06)], "timber_up", 11, loc=(0, 0, 0.92))]
    for s in (-1, 1):
        for i in range(3):
            y, z = s * (0.18 + 0.28 * i), 2.62 - 0.2 * i
            p += [b((0.42, 0.42, 0.06), "slate", (-0.86 + 0.43 * k + 0.03 * i, y, z), (s * -36, 0, 0)) for k in range(5)]
    p.append(b((2.25, 0.2, 0.1), "slate", (0, 0, 2.72)))
    return p


def oven():
    """The baker's oven, a stone dome with a glowing mouth."""
    p = courses(1.9, 1.7, 0, 0.75, 880, 0.38, per=2) + [chisel((2.1, 1.9, 0.14), "moon", 881, 0, bevel=0.03, nicks=6, loc=(0, 0, 0.73))]
    p.append(lathe([(0.86, 0), (0.86, 0.3), (0.72, 0.65), (0.42, 0.9), (0.01, 0.98)], "plaster", 16, 0.02, loc=(0, 0.05, 0.86)))
    p += [b((0.6, 0.1, 0.32), "window", (0, -0.79, 0.88)), xf(cyl(0.3, 0.1, "window", 14, 0), (0, -0.74, 1.2), (90, 0, 0))]
    for i in range(6):
        p.append(arc(0.32, 0.54, -0.12, 0.2, i * 30 + 1, i * 30 + 29, "moon", 2, 0, 0.02, loc=(0, -0.8, 1.2), rot=(90, 0, 0)))
    p += [b((0.22, 0.3, 0.36), "moon", (s * 0.42, -0.8, 0.86), bevel=0.02) for s in (-1, 1)]
    p += courses(0.5, 0.5, 1.6, 2.7, 885, 0.35, y=0.45, per=1)
    return p + [lathe([(0.01, -0.17), (0.09, -0.12), (0.11, 0), (0.08, 0.13), (0.01, 0.17)], "bread", 10, loc=(-0.7 + 0.24 * k, -0.78, 0.97), rot=(90, 0, 14 * k)) for k in (0, 5, 6)]


def street():
    """A street lamp, 3.1 m: one per road corner. The lantern hangs 0.62 m to +X at 2.35 m."""
    p = [chisel((0.55, 0.55, 0.4), "moon", 890, 1, (0.9, 0.97), bevel=0.03, nicks=5, loc=(0, 0, -0.06)), beam((0, 0, 0.3), (0.02, 0, 3.05), 0.2, 0.2, "timber_up", seed=891), beam((-0.18, 0, 2.86), (0.85, 0, 2.94), 0.13, 0.15, seed=892), beam((0.02, 0, 2.3), (0.45, 0, 2.86), 0.1, 0.1, seed=893)]
    return p + [xf(o, (0.62, 0, 2.02), (0, 0, 0), (1.25, 1.25, 1.1)) for o in lantern((0, 0, 0))]


def garland():
    """Eight metres of line between two posts, hung with small lanterns and flags. Runs along X from the origin, ends 3.4 m up."""
    sag = lambda x: 3.4 - 0.75 * (1 - (x / 4 - 1) ** 2)
    p = [tube([(x, 0, sag(x)) for x in (0, 1, 2, 3, 4, 5, 6, 7, 8)], 0.02, "timber_up", 5, subdiv=1)]
    for k in range(15):
        x = 0.5 + k * 0.5
        if k % 3 == 1:
            p += [cyl(0.1, 0.03, "iron", 6, 0, loc=(x, 0, sag(x) - 0.08)), lathe([(0.01, 0), (0.09, 0.03), (0.12, 0.12), (0.08, 0.22), (0.01, 0.24)], "window", 8, loc=(x, 0, sag(x) - 0.3))]
        else:
            p.append(prism([(-0.17, 0), (0.17, 0), (0, -0.36)], 0.02, ("tealcloth", "cream", "goldcloth", "plumcloth")[k % 4], 0, loc=(x, 0.01, sag(x)), rot=(-14, 0, 0)))
    return p


def pole():
    return [chisel((0.42, 0.42, 0.34), "moon", 895, 1, (0.9, 0.97), bevel=0.03, nicks=5, loc=(0, 0, -0.06)), beam((0, 0, 0.2), (0, 0, 3.5), 0.15, 0.15, "timber_up", seed=896), lathe([(0.01, 0), (0.1, 0.04), (0.1, 0.1), (0.01, 0.2)], "brass", 9, loc=(0, 0, 3.48))]


def planter():
    return flowerbox(0, 0, 0.0, 1.3) + [b((1.36, 0.42, 0.14), "timber", (0, 0, 0))]


# what was left behind: a toy, a shawl, a basket. Never frightening, only empty
def toy():
    """A wooden duck on wheels, with its string."""
    p = [lathe([(0.01, -0.17), (0.08, -0.13), (0.1, 0), (0.07, 0.11), (0.01, 0.16)], "goldcloth", 10, loc=(0, 0, 0.17), rot=(0, 78, 0)), lathe([(0.01, -0.07), (0.07, -0.03), (0.07, 0.03), (0.01, 0.075)], "goldcloth", 10, loc=(0.13, 0, 0.32)), b((0.09, 0.05, 0.03), "fruit", (0.21, 0, 0.3)), b((0.3, 0.16, 0.03), "timber", (0, 0, 0.06))]
    return p + [xf(cyl(0.05, 0.03, "tealcloth", 10, 0), (x, s * 0.1 + 0.015, 0.05), (90, 0, 0)) for x in (-0.1, 0.1) for s in (-1, 1)] + [tube([(0.15, 0, 0.08), (0.35, 0.1, 0.02), (0.6, -0.02, 0.015), (0.8, 0.12, 0.015)], 0.01, "cream", 4, subdiv=3)]


def shawl():
    """Laid over the seat of a bench, one end hanging."""
    return [b((0.62, 0.42, 0.05), "plumcloth", (0, -0.05, 0.5), (0, 0, 5), bevel=0.02), b((0.58, 0.05, 0.36), "plumcloth", (0.02, -0.29, 0.17), (-6, 0, 5), bevel=0.02), b((0.6, 0.06, 0.05), "goldcloth", (0.02, -0.31, 0.15), (0, 0, 5))]


def basket():
    p = [lathe([(0.01, 0), (0.2, 0), (0.27, 0.22), (0.24, 0.22), (0.01, 0.1)], "bread", 14), tube([(-0.25, 0, 0.2), (-0.18, 0, 0.42), (0, 0, 0.5), (0.18, 0, 0.42), (0.25, 0, 0.2)], 0.025, "timber", 6, subdiv=3)]
    return p + heap(0, 0, 0.12, "fruit", random.Random(2), 0.26, 0.26, 0.07, 8)


def anvil():
    """Orla's anvil on its oak block, bound with brass. The face is worn bright in the middle, where she works. The horn points to -x."""
    p = [tube([(0, 0, 0), (0.01, 0, 0.3), (0, 0, 0.58)], [0.43, 0.39, 0.37], "timber", 13, ridges=6, ridge=0.05, subdiv=2), xf(cyl(0.35, 0.03, "bread", 13, 0), (0, 0, 0.57))]
    p += [xf(arc(r - 0.05, r, -0.045, 0.045, 0, 360, "brass", 18, 0.012, 0.01), (0, 0, z)) for z, r in ((0.14, 0.44), (0.46, 0.4))]
    p.append(lathe([(0.01, 0), (0.33, 0), (0.31, 0.08), (0.17, 0.16), (0.15, 0.24), (0.22, 0.32), (0.01, 0.32)], "iron", 8, 0.015, loc=(0, 0, 0.6), scale=(1, 0.72, 1)))
    p.append(b((0.66, 0.27, 0.16), "iron", (0.1, 0, 0.9), bevel=0.02))
    p.append(b((0.5, 0.21, 0.014), "moon", (0.08, 0, 1.055), bevel=0.005))
    p.append(tube([(-0.2, 0, 0.985), (-0.42, 0, 1.0), (-0.62, 0, 1.03)], [0.095, 0.075, 0.015], "iron", 10, subdiv=2))
    p.append(tube([(0.3, -0.36, 0.0), (0.3, -0.4, 0.62), (0.26, -0.37, 0.72)], 0.018, "iron", 6, subdiv=2))  # tongs leaning on the block
    return p


def hammer():
    """Held at the origin, handle upwards, striking face to -y."""
    p = [tube([(0, 0, -0.14), (0, 0, 0.16), (0, 0, 0.44)], [0.032, 0.026, 0.03], "timber_up", 8, subdiv=2), xf(arc(0.026, 0.04, -0.03, 0.03, 0, 360, "brass", 10, 0.006, 0.005), (0, 0, 0.3))]
    p.append(b((0.17, 0.34, 0.17), "iron", (0, 0, 0.36), bevel=0.028))
    return p + [b((0.145, 0.03, 0.145), "moon", (0, s * 0.18, 0.372), bevel=0.012) for s in (-1, 1)]


PARTS = {
    "greatlamp": (lamp, (-14, 0, 0)), "wick": (wick, (-11, 0, 0)), "stall0": (lambda: stall(0), (-7, 0, 0)), "stall1": (lambda: stall(1), (-2, 0, 0)), "stall2": (lambda: stall(2), (3, 0, 0)), "shut": (shut, (8, 0, 0)),
    "bench": (bench, (12, 0, 0)), "table": (table, (-14, -5, 0)), "fire": (fire, (-10.5, -5, 0)), "log": (log, (-6, -5, 0)), "board": (board, (-3, -5, 0)), "postbox": (postbox, (-0.8, -5, 0)),
    "well": (well, (1.5, -5, 0)), "oven": (oven, (5, -5, 0)), "street": (street, (8, -5, 0)), "pole": (pole, (10.5, -5, 0)), "planter": (planter, (12.5, -5, 0)),
    "garland": (garland, (-13, -9, 0)), "toy": (toy, (-3, -9, 0)), "shawl": (shawl, (-0.5, -9, 0)), "basket": (basket, (1.5, -9, 0)), "anvil": (anvil, (4, -9, 0)), "hammer": (hammer, (6, -9, 0)),
}

if __name__ == "__main__":
    draft, prev = args()
    reset()
    mats()
    o = [seen(group(n, f(), at)) for n, (f, at) in PARTS.items()]
    print({x.name: sum(len(q.vertices) - 2 for q in x.data.polygons) for x in o}, flush=True)
    if prev:
        preview("market", o, prev, cam=(-1, -28, 25), look=(-1, -4, 1.2), fov=54, res=(1600, 860), spp=8)
    else:
        bake("market", o, 2048, spp=5, emissive=True, draft=draft, margin=0.0015)
