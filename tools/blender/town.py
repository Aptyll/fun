"""The smith's forge in Hearthwick, and the paints and helpers that market.py and supper.py share. The buildings are in holds.py.

The camera always looks from the south and never turns, so fronts face -Y and carry the detail. Faces it can never see are left out
(`seen`), which halves the triangles.
"""
import random

from frost import beam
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


# ------------------------------------------------------------------ shared parts

def turn(parts, deg, at=(0, 0, 0)):
    return [xf(p, at, (0, 0, deg)) for p in parts]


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


# ------------------------------------------------------------------ the forge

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


KITS = {"town": {"forge": (forge, (0, 0, 0))}}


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
            bake(kit, o, 1024, spp=5, emissive=True, draft=draft, margin=0.0012)
