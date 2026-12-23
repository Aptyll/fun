"""The hidden ledge of the Amber Cliffs: a long stair, the gate at its head, and what travellers built to rest in.

Everything stands on its origin except the stair, which hangs from its top step and runs down towards the camera.
"""
import random

from garden import courses
from kit import *

STONE = dict(dark="#6a666c", mid="#96918c", light="#beb8a6", edge="#e6dfc8", cavity="#26222f", top="#5f7a34", crisp_top=True,
             wear=0.8, wear_r=0.035, bump=0.5, ao_dist=0.5, cracks=0.6, rough=0.86, strokes=0.65, pits=0.6, island=0.18,
             chips=0.4, chip_col="#aaa394", runs=0.4, run_col="#47513a", lichen=0.45, lichen_col="#b7c283")
RISE, RUN, STEPS = 0.24, 0.37, 25  # 6 m down over 9.25 m; src/maps/autumn/ledge.ts walks on these numbers


def stair():
    r, out = random.Random(5), []
    out.append(chisel((3.3, 1.5, 0.4), "moss", 1, 0, bevel=0.035, nicks=12, loc=(0, 0.72, -0.4)))
    for k in range(1, STEPS + 1):
        y, z = -(k - 0.5) * RUN, -k * RISE
        cut = r.uniform(-0.7, 0.7) if r.random() < 0.7 else None
        for a, b in ([(-1.55, cut), (cut, 1.55)] if cut is not None else [(-1.55, 1.55)]):
            out.append(chisel((b - a - 0.02, RUN + 0.3, 0.42), "moss", r.randrange(9999), 0, bevel=0.03, nicks=7,
                              loc=((a + b) / 2, y + 0.13 + r.uniform(-0.02, 0.02), z - 0.42 + r.uniform(-0.012, 0.012)), rot=(r.uniform(-1, 1), r.uniform(-1.2, 1.2), 0)))
    for s in (-1, 1):  # kerb stones step down beside the treads; one or two have gone
        y = 0.9
        while y > -STEPS * RUN - 0.3:
            L = r.uniform(0.75, 1.15)
            z = min(0, (y - L / 2) * RISE / RUN)
            if r.random() > 0.12:
                out.append(chisel((r.uniform(0.44, 0.54), L, 1.15), "moss", r.randrange(9999), 2, (0.9, 0.98), bevel=0.04, nicks=8,
                                  loc=(s * 1.78, y - L / 2, z - 0.72 + r.uniform(-0.05, 0.06)), rot=(r.uniform(-3, 3), s * r.uniform(-2, 3), r.uniform(-4, 4))))
            y -= L + 0.03
    return out


def gate():
    out = []
    for s in (-1, 1):
        out += courses(0.62, 0.62, 0, 1.15 if s < 0 else 1.0, 20 + s, 0.4, x=s * 1.75, mat="moss", per=1)
        out.append(box((0.24, 0.24, 1.75), "wood", 0.03, loc=(s * 1.75, 0, 1.0), rot=(0, s * 1.2, 0)))
        out.append(box((0.13, 0.15, 0.95), "wood", 0.02, loc=(s * 1.72, 0, 1.98), rot=(0, -s * 46, 0)))
    out.append(box((4.7, 0.26, 0.24), "wood", 0.035, loc=(0, 0, 2.7), rot=(0, 1.4, 0)))
    # a small pitched roof of weathered boards, with one or two gone
    r = random.Random(77)
    for s in (-1, 1):
        for x in (-2.1, 0.0, 2.1):
            out.append(box((0.12, 1.15, 0.1), "wood", 0.02, loc=(x, s * 0.42, 3.05), rot=(s * -38, 0, 0)))
        for row in range(4):
            x = -2.4
            while x < 2.35:
                w = min(r.uniform(0.34, 0.6), 2.42 - x)
                d = 0.12 + row * 0.24
                if r.random() > 0.07:
                    out.append(box((w - 0.015, 0.34, 0.045), "shingle", 0.012, loc=(x + w / 2, s * (d + 0.02), 3.5 - d * 0.78 + r.uniform(-0.01, 0.012)), rot=(s * -34 , r.uniform(-1.5, 1.5), r.uniform(-2, 2))))
                x += w
    out.append(box((5.0, 0.16, 0.12), "wood", 0.03, loc=(0, 0, 3.47), rot=(0, 0.8, 0)))
    for x in (-2.1, 2.1):
        out.append(box((0.12, 0.12, 0.7), "wood", 0.02, loc=(x, 0, 2.8)))
        out.append(box((0.14, 1.3, 0.14), "wood", 0.02, loc=(x, 0, 2.72)))
    # a lantern of iron and horn under the beam
    out += [cyl(0.018, 0.42, "iron", 6, 0, loc=(0.55, 0, 2.28)), cyl(0.16, 0.05, "iron", 8, 0.01, loc=(0.55, 0, 2.25), r2=0.06),
            cyl(0.105, 0.26, "glow", 8, 0.02, loc=(0.55, 0, 1.98)), cyl(0.14, 0.05, "iron", 8, 0.01, loc=(0.55, 0, 1.94))]
    out += [box((0.022, 0.022, 0.27), "iron", 0, loc=(0.55 + 0.12 * math.cos(a), 0.12 * math.sin(a), 1.98)) for a in (0.4, 1.97, 3.54, 5.11)]
    return out


def hollow():
    """A shelter cut into the cliff: arched front, a fire in the middle of the floor where the high camera can see it, a bench and shelves."""
    r, out = random.Random(31), []
    rad, spring, w, top, dep = 1.45, 1.5, 5.6, 4.0, 0.95
    n = 11
    for i in range(n):
        a = 180 * i / n
        key = i == n // 2
        out.append(arc(rad, rad + 0.44 + (0.12 if key else 0), -0.08 - (0.08 if key else 0), dep, a + 0.6, a + 180 / n - 0.6, "moss", seg=2, bevel=0.035, loc=(0, 0, spring), rot=(90, 0, 0)))
    z = 0.0
    while z < top - 0.05:  # wall round the arch; +Y runs into the rock
        h = min(0.52 * r.uniform(0.9, 1.12), top - z)
        dz = z + h * 0.55 - spring
        inner = rad + 0.40 if dz < 0 else math.sqrt(max(0.0, (rad + 0.42) ** 2 - dz * dz))
        if dz > rad + 0.3:
            out += courses(w - (z - 2.8) * 0.8, dep, z, z + h, r.randrange(9999), h, y=0.42, mat="moss")
        else:
            for s in (-1, 1):
                out += courses(w / 2 - inner, dep, z, z + h, r.randrange(9999), h, x=s * (inner + w / 2) / 2, y=0.42, mat="moss", per=2)
        z += h
    for k, (x, y, z, s) in enumerate([(-3.0, 0.5, -0.1, 1.5), (3.05, 0.45, -0.1, 1.6), (-2.7, 0.7, 1.5, 1.5), (2.75, 0.8, 1.5, 1.35), (-1.7, 0.7, 3.5, 1.2), (0.1, 0.8, 3.75, 1.3), (1.7, 0.7, 3.45, 1.25)]):
        out.append(chisel((s * 1.15, s, s * 1.2), "rock", 60 + k, 14, bevel=0.06, loc=(x, y, z), rot=(0, 0, k * 50)))
    # the room
    out.append(chisel((3.3, 3.7, 0.3), "moss", 80, 0, bevel=0.03, nicks=8, loc=(0, 1.55, -0.24)))
    out.append(chisel((2.3, 0.75, 0.16), "moss", 81, 0, bevel=0.03, nicks=8, loc=(0, -0.42, -0.1)))
    back = 3.3
    out.append(box((4.0, 0.3, 3.3), "inner", 0, loc=(0, back + 0.15, 0)))
    for s in (-1, 1):
        out.append(box((0.3, 2.6, 3.3), "inner", 0, loc=(s * 1.8, 2.1, 0)))
    out.append(box((4.0, 2.6, 0.3), "inner", 0, loc=(0, 2.1, 2.75)))
    # a ring of stones with the fire in it
    fy = 1.35
    for k in range(8):
        a = k / 8 * TAU + 0.2
        out.append(chisel((0.3, 0.24, 0.24), "moss", 90 + k, 5, (0.8, 0.95), bevel=0.03, nicks=4, loc=(0.46 * math.cos(a), fy + 0.46 * math.sin(a), 0.03), rot=(0, 0, math.degrees(a) + 90)))
    out.append(cyl(0.42, 0.05, "log", 12, 0.01, loc=(0, fy, 0.04)))
    for k, rz in enumerate((24, 84, 150)):
        c, d = math.cos(math.radians(rz)), math.sin(math.radians(rz))
        out.append(xf(cyl(0.065, 0.66, "log", 7, 0.01, rot=(0, 78, 0)), (-0.3 * c, fy - 0.3 * d, 0.1), (0, 0, rz)))
    for k in range(9):  # flames: slender leaning drops
        a, q = k * 2.4, 0.03 + 0.022 * k
        h = 0.68 - 0.05 * k
        out.append(lathe([(0.02, 0), (0.09, h * 0.22), (0.065, h * 0.55), (0.022, h * 0.85), (0.004, h)], "flame", 7, loc=(q * math.cos(a), fy + q * math.sin(a), 0.12), rot=(math.sin(a) * 9, math.cos(a) * 12, 0)))
    out.append(box((1.9, 0.62, 0.035), "cloth2", 0.012, 1, loc=(-0.05, 0.42, 0.055), rot=(0, 0, 3)))
    out.append(box((1.6, 0.4, 0.04), "cloth", 0.012, 1, loc=(-0.05, 0.42, 0.06), rot=(0, 0, 3)))
    out += [box((0.5, 1.9, 0.09), "wood", 0.02, loc=(1.36, 1.95, 0.42)), box((0.4, 0.14, 0.42), "wood", 0.02, loc=(1.36, 1.2, 0)), box((0.4, 0.14, 0.42), "wood", 0.02, loc=(1.36, 2.7, 0)),
            box((0.46, 1.5, 0.12), "cloth", 0.05, loc=(1.36, 1.95, 0.51)), box((0.42, 0.42, 0.16), "cloth2", 0.07, loc=(1.36, 1.3, 0.6), rot=(0, 0, 12))]
    for k in range(3):
        out.append(box((0.34, 1.7, 0.055), "wood", 0.012, loc=(-1.46, 2.0, 0.55 + 0.52 * k)))
        for j in range(5):
            if (k * 5 + j) % 4 == 1:
                continue
            y = 1.35 + j * 0.32
            m = ("clay", "glaze", "wood", "clay", "glaze")[(k + j) % 5]
            out.append(lathe([(0.05, 0), (0.09, 0.05), (0.095, 0.16), (0.05, 0.24), (0.06, 0.27)], m, 10, loc=(-1.46, y, 0.605 + 0.52 * k), scale=0.85 + 0.25 * ((k * 3 + j) % 3) / 2))
    return out


def bench():
    out = [chisel((0.42, 0.6, 0.46), "moss", 101 + s, 2, (0.9, 0.97), bevel=0.035, nicks=8, loc=(s * 0.78, 0, -0.04)) for s in (-1, 1)]
    for k in range(3):
        out.append(box((2.3, 0.19, 0.07), "wood", 0.018, loc=(0.02 * k, -0.2 + 0.21 * k, 0.42), rot=(0, 0, k - 1)))
    for s in (-1, 1):
        out.append(box((0.1, 0.09, 0.62), "wood", 0.015, loc=(s * 0.86, 0.31, 0.4), rot=(-11, 0, 0)))
    for k in range(2):
        out.append(box((2.24, 0.055, 0.17), "wood", 0.015, loc=(0, 0.36 + 0.05 * k, 0.62 + 0.23 * k), rot=(-11, 0, 0)))
    return out


def arbor():
    out = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            out.append(chisel((0.42, 0.42, 0.3), "moss", 120 + sx * 2 + sy, 1, (0.9, 0.97), bevel=0.03, nicks=6, loc=(sx * 1.55, sy * 0.95, -0.06)))
            out.append(box((0.17, 0.17, 2.3), "wood", 0.022, loc=(sx * 1.55, sy * 0.95, 0.2), rot=(sy * -1.0, sx * 1.3, 0)))
        out.append(box((0.12, 2.6, 0.16), "wood", 0.02, loc=(sx * 1.55, 0, 2.46)))
    for k in range(7):
        out.append(box((3.9, 0.1, 0.12), "wood", 0.018, loc=(0, -1.14 + k * 0.38, 2.61), rot=(0, 0, (k * 31 % 5) - 2)))
    for sx in (-1, 1):
        for k in range(3):
            out.append(box((0.05, 1.9, 0.07), "wood", 0.01, loc=(sx * 1.55, 0, 0.75 + 0.5 * k)))
    return out


def bed():
    r, out = random.Random(140), []
    for s in (-1, 1):
        x = -1.3
        while x < 1.25:
            L = min(r.uniform(0.45, 0.75), 1.32 - x)
            out.append(chisel((L, 0.26, 0.38), "moss", r.randrange(9999), 2, (0.86, 0.96), bevel=0.04, nicks=6, loc=(x + L / 2, s * 0.62, -0.08), rot=(0, 0, r.uniform(-5, 5))))
            x += L + 0.02
        for y in (-0.3, 0.3):
            out.append(chisel((0.26, 0.56, 0.36), "moss", r.randrange(9999), 2, (0.86, 0.96), bevel=0.04, nicks=6, loc=(s * 1.32, y, -0.08)))
    out.append(chisel((2.5, 1.15, 0.26), "soil", 150, 4, (0.92, 0.98), bevel=0.05, loc=(0, 0, 0)))
    return out


def spout():
    """The lip a spring runs over, and the worn boulders round it. Its top is the water's edge."""
    out = [chisel((1.5, 1.7, 0.3), "moss", 160, 0, bevel=0.05, nicks=12, loc=(0, 0.35, -0.42))]
    out += [chisel((0.95, 1.5, 1.2), "rock", 161 + k, 14, bevel=0.06, loc=(s * 1.1, 0.35, -0.85), rot=(0, 0, 30 * s)) for k, s in enumerate((-1, 1))]
    out.append(chisel((2.4, 1.3, 1.1), "rock", 165, 16, bevel=0.07, loc=(0.1, 1.2, -0.3)))
    return out


def mossy():
    for k, (size, cuts) in enumerate((((1.7, 1.4, 1.15), 18), ((1.2, 1.0, 0.8), 16), ((2.4, 1.8, 1.6), 20))):
        yield f"mossrock{k}", [chisel(size, "rock", 170 + k, cuts, (0.68, 0.92), bevel=0.05)], (21 + k * 3.4, 0, 0)


def build():
    reset()
    paint("moss", **STONE)
    paint("rock", dark="#665458", mid="#94796e", light="#bd9c84", edge="#e2caae", cavity="#2f2030", top="#5f7a34", crisp_top=True, wear=0.75, wear_r=0.06,
          bump=0.5, ao_dist=0.8, cracks=0.7, scale=0.8, strokes=0.8, pits=0.5, chips=0.3, chip_col="#ab9280", runs=0.45, run_col="#47513a", lichen=0.35, lichen_col="#b7c283")
    paint("inner", dark="#4a3c3c", mid="#6e584e", light="#8f7462", cavity="#1c1420", bump=0.5, strokes=0.8, ao_dist=0.9, wear=0.0)
    paint("wood", dark="#4d3527", mid="#7d5a3e", light="#a98258", edge="#d8b88a", cavity="#24161c", wear=0.8, wear_r=0.02, bump=0.35, ao_dist=0.3, streak=(1.2, 1.2, 1.2), strokes=0.9, runs=0.25, run_col="#4e5a34", island=0.25)
    paint("shingle", dark="#4a3a34", mid="#78604e", light="#a08a70", edge="#cdb895", cavity="#20161c", top="#66803a", crisp_top=True, wear=0.7, wear_r=0.015, bump=0.4, ao_dist=0.2, streak=(3, 0.6, 1), strokes=0.6, island=0.5)
    paint("log", dark="#1d1416", mid="#33211c", light="#5a3522", bump=0.4, embers="#ff8a2a")
    paint("soot", dark="#120d10", mid="#1c1416", light="#2a1d1b", wear=0)
    paint("soil", dark="#35241e", mid="#513a2c", light="#6d5038", bump=0.8, scale=2.2, wear=0.1, pits=0.8)
    paint("clay", dark="#8a4a30", mid="#b8694a", light="#d8936c", edge="#f0c09a", wear=0.5, wear_r=0.015, ao_dist=0.12)
    paint("glaze", dark="#24585c", mid="#3c8a86", light="#78bcae", edge="#c8e8d8", wear=0.5, wear_r=0.015, ao_dist=0.12, rough=0.4)
    paint("cloth", dark="#6c5a3a", mid="#a08a58", light="#cdbb88", wear=0.2, bump=0.3, scale=2, ao_dist=0.2)
    paint("cloth2", dark="#6e2a2a", mid="#a3423a", light="#cc6e58", wear=0.2, bump=0.3, scale=2, ao_dist=0.2)
    paint("iron", dark="#2a2830", mid="#45434c", light="#6c6a70", edge="#a8a4a0", rough=0.5, metal=0.7, wear=0.6, wear_r=0.01)
    paint("glow", dark="#ffb45a", mid="#ffc870", light="#ffe0a0", emit="#ffb050", wear=0)
    paint("flame", dark="#ff8a2a", mid="#ffb040", light="#ffe08a", emit="#ff9030", wear=0)
    # spaced well apart: parts that touch in the layout bake black
    return [group(n, p, at) for n, p, at in (
        ("stair", stair(), (-22, 0, 8)), ("gate", gate(), (-14, 0, 0)), ("hollow", hollow(), (-5, 0, 0)), ("bench", bench(), (2, 0, 0)),
        ("arbor", arbor(), (7, 0, 0)), ("bed", bed(), (12, 0, 0)), ("spout", spout(), (17, 0, 2)), *mossy())]


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    if prev:
        preview("refuge", o, prev, cam=(-8, -22, 17), look=(-8, 0, 1), fov=42, res=(1500, 800), spp=12)
    else:
        bake("refuge", o, 2048, spp=5, emissive=True, draft=draft)
