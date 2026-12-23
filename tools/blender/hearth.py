"""What the opening scene shows: a supper table that was left standing, and a village far off on its hill.

supper  the laid table with its bench, 1.7 m long. chair  the empty chair. flame  the candle's flame, origin at the wick.
maren  the old lamp keeper, seen from behind. lantern and lantern_lit  what she carries, origin at the ring it hangs from.
house0 to house2, belfry, wall, biglamp  the village, made to be seen from 60 m and more. Windows and the great lamp's glass are
separate pieces with the ending _lit and the same origin as what they belong to, and the game sets how brightly they burn.
Faces -Y, metres, base on z = 0.

Usage: python hearth.py [--draft] [--preview=FILE.png]
"""
from errands import walker, walker_glass, walker_lamp
from kit import *

STONE = dict(dark="#6b5a5c", mid="#97807a", light="#c4aa94", edge="#e8d0b0", cavity="#2f2030", wear=0.7, wear_r=0.05, bump=0.5, ao_dist=0.6, strokes=0.7, island=0.3)


def mats():
    wood = dict(cavity="#24161c", rough=0.84, streak=(0.22, 1.0, 1.0), island=0.34, strokes=0.3, pits=0.2)
    paint("wood", dark="#4d3029", mid="#82563c", light="#b98a60", edge="#eac694", wear=0.75, wear_r=0.012, bump=0.4, ao_dist=0.25, scale=2.6, cracks=0.3, **wood)
    paint("cloth", dark="#7a2a2c", mid="#ad443a", light="#d8775a", edge="#f4bd90", cavity="#35141c", wear=0.3, wear_r=0.01, bump=0.3, ao_dist=0.15, scale=3, rough=0.95)
    paint("hem", dark="#a58c62", mid="#dcc492", light="#f6e6bc", cavity="#4a3038", wear=0.3, wear_r=0.01, bump=0.2, ao_dist=0.1, scale=4, rough=0.95)
    paint("glaze", dark="#1f5560", mid="#35868c", light="#74c0b4", edge="#ecdcb8", cavity="#14202c", wear=0.8, wear_r=0.008, bump=0.08, ao_dist=0.08, scale=5, rough=0.4)
    paint("clay", dark="#8a4a38", mid="#ba7250", light="#e0a67e", edge="#f6d4ac", cavity="#381a20", wear=0.6, wear_r=0.008, bump=0.1, ao_dist=0.08, scale=5, rough=0.7)
    paint("soup", dark="#a8602a", mid="#cf8a3c", light="#f0b860", cavity="#5a2c1c", wear=0, bump=0.1, scale=8, rough=0.35)
    paint("crust", dark="#8a4c24", mid="#c07c3c", light="#eab468", edge="#f8d898", cavity="#4a2416", wear=0.5, wear_r=0.01, bump=0.35, ao_dist=0.06, scale=3, calm=0.5, rough=0.8)
    paint("crumb", dark="#d8b888", mid="#f0d8aa", light="#fff0cc", cavity="#8a5c34", wear=0, bump=0.3, scale=10, rough=0.9)
    paint("apple", dark="#8a2420", mid="#c4402e", light="#ee8a4c", cavity="#3a1018", wear=0, bump=0.05, scale=5, rough=0.4)
    paint("wax", dark="#d8c4a0", mid="#f0e2c0", light="#fff8e0", cavity="#8a6c50", wear=0, bump=0.1, ao_dist=0.05, scale=5, rough=0.5)
    paint("brass", dark="#744a20", mid="#bd8438", light="#ecbc62", edge="#ffe9b0", cavity="#2c1420", wear=0.8, wear_r=0.01, bump=0.1, ao_dist=0.1, scale=3, rough=0.4, metal=0.8)
    paint("plaster", dark="#9c8470", mid="#cbb292", light="#ecd8b4", edge="#fff0cc", cavity="#4a3440", wear=0.4, wear_r=0.05, bump=0.3, ao_dist=0.8, runs=0.5, run_col="#7a5c50", strokes=0.3)
    paint("beam", dark="#3a2424", mid="#5e3e32", light="#8a6248", edge="#c09a70", cavity="#1c1018", wear=0.6, wear_r=0.03, bump=0.4, ao_dist=0.4, scale=1.4, island=0.3)
    paint("roof", dark="#5a2c2e", mid="#8e4438", light="#c06c4c", edge="#ecae80", cavity="#2a141e", wear=0.8, wear_r=0.03, bump=0.5, ao_dist=0.35, island=0.55, strokes=0.4)
    paint("stone", **STONE)
    paint("iron", dark="#25232c", mid="#3d3a44", light="#5b5660", edge="#a59a98", cavity="#120e18", wear=0.7, wear_r=0.03, bump=0.15, ao_dist=0.25, rough=0.5, metal=0.6)
    paint("cloak", dark="#4a4456", mid="#756a78", light="#a8968f", edge="#dcc6ae", cavity="#241c2c", wear=0.4, wear_r=0.03, bump=0.35, ao_dist=0.35, scale=2.0, streak=(1.4, 1.4, 0.35), rough=0.95)
    paint("scarf", dark="#7a2a2c", mid="#ad443a", light="#d8775a", edge="#f4bd90", cavity="#35141c", wear=0.35, wear_r=0.02, bump=0.35, ao_dist=0.2, scale=3, streak=(1.5, 1.5, 0.4), rough=0.92)
    paint("dark", dark="#1a141c", mid="#241b24", light="#30242c", wear=0, bump=0, rough=0.95)
    paint("skin", dark="#1a141c", mid="#2a2028", light="#3a2c34", wear=0, bump=0, rough=0.95)
    paint("leather", dark="#4e3228", mid="#7d5238", light="#ab7a50", edge="#dcae7c", cavity="#251620", wear=0.7, wear_r=0.015, bump=0.25, ao_dist=0.15, scale=3, rough=0.75)
    paint("flame", dark="#ffa040", mid="#ffb658", light="#ffe0a0", emit="#ff9a34", bump=0, wear=0, rough=0.4)
    paint("lit", dark="#ffb050", mid="#ffc470", light="#ffe2a4", emit="#ffa844", bump=0, wear=0)


# ------------------------------------------------------------------ the table

def bowl(x, y, z, full=True):
    p = [lathe([(0.045, 0), (0.05, 0.012), (0.10, 0.045), (0.125, 0.085), (0.117, 0.087), (0.095, 0.055), (0.04, 0.03)], "glaze", 26, loc=(x, y, z))]
    if full:
        p.append(cyl(0.107, 0.004, "soup", 24, 0, loc=(x, y, z + 0.066)))
    return p


def spoon(x, y, z, turn):
    return [xf(tube([(0, 0, 0.012), (0.09, 0, 0.018), (0.17, 0, 0.012)], [0.006, 0.006, 0.008], "wood", 6), (x, y, z), (0, 0, turn)),
            xf(lathe([(0.004, 0), (0.022, 0.006), (0.026, 0.014), (0.02, 0.012)], "wood", 12, scale=(1.35, 1, 1)), (x + 0.19 * math.cos(math.radians(turn)), y + 0.19 * math.sin(math.radians(turn)), z), (0, 0, turn))]


def cup(x, y, z):
    return [lathe([(0.032, 0), (0.038, 0.01), (0.04, 0.085), (0.034, 0.086), (0.032, 0.02)], "clay", 20, loc=(x, y, z)),
            xf(tube([(0, 0, 0.066), (0.03, 0, 0.066), (0.036, 0, 0.042), (0.026, 0, 0.02), (0, 0, 0.02)], 0.006, "clay", 7), (x + 0.038, y, z))]


def supper():
    rnd, p, top = random.Random(5), [], 0.74
    for i in range(4):
        w = 0.205
        p.append(box((1.74 + rnd.uniform(-0.03, 0.03), w - 0.006, 0.048), "wood", 0.010, 2, loc=(rnd.uniform(-0.01, 0.01), (i - 1.5) * w, top - 0.048), rot=(0, 0, rnd.uniform(-0.3, 0.3))))
    for s in (-1, 1):  # trestles
        x = s * 0.58
        p.append(box((0.08, 0.72, 0.07), "wood", 0.012, loc=(x, 0, top - 0.118)))
        for t in (-1, 1):
            p.append(xf(box((0.07, 0.075, 0.68), "wood", 0.012), (x, t * 0.33, -0.01), (t * 9, 0, 0)))
        p.append(box((0.055, 0.50, 0.06), "wood", 0.01, loc=(x, 0, 0.24)))
    p.append(box((1.22, 0.05, 0.07), "wood", 0.01, loc=(0, 0, 0.245)))
    # a runner that hangs over both ends
    for x0, x1, m in ((-0.885, 0.885, "cloth"),):
        pts = [(x0 - 0.012, top - 0.24), (x0 - 0.014, top - 0.02), (x0, top + 0.006), (x1, top + 0.006), (x1 + 0.014, top - 0.02), (x1 + 0.012, top - 0.24)]
        for (ax, az), (bx, bz) in zip(pts, pts[1:]):
            L = math.hypot(bx - ax, bz - az)
            p.append(xf(box((L + 0.004, 0.36, 0.006), m, 0.002, 1), ((ax + bx) / 2, 0, (az + bz) / 2 - 0.003), (0, -math.degrees(math.atan2(bz - az, bx - ax)), 0)))
    for s in (-1, 1):
        p.append(box((0.010, 0.37, 0.035), "hem", 0.002, 1, loc=(s * 0.90, 0, top - 0.262)))
    z = top + 0.007
    p += bowl(-0.46, -0.22, z - 0.007) + spoon(-0.30, -0.30, z - 0.007, 78)
    p += bowl(0.40, -0.24, z - 0.007) + spoon(0.56, -0.31, z - 0.007, 95)
    p += bowl(-0.05, 0.27, z - 0.007) + spoon(-0.22, 0.33, z - 0.007, -100)
    p += cup(-0.62, -0.05, z) + cup(0.22, -0.13, z) + cup(0.18, 0.26, z - 0.007)
    # bread on its board, with a slice already cut
    p.append(box((0.42, 0.23, 0.02), "wood", 0.008, loc=(-0.24, 0.02, z), rot=(0, 0, 8)))
    loaf = lathe([(0.02, -0.15), (0.066, -0.13), (0.085, -0.06), (0.09, 0.02), (0.088, 0.075)], "crust", 20)
    p.append(xf(loaf, (-0.27, 0.015, z + 0.075), (0, 90, 8), (0.86, 1.05, 1)))
    p.append(xf(cyl(0.082, 0.006, "crumb", 20, 0), (-0.196, 0.026, z + 0.075), (0, 90, 8), (0.86, 1.05, 1)))
    p.append(xf(cyl(0.084, 0.020, "crust", 20, 0.004), (-0.09, 0.03, z + 0.022), (0, 6, 0), (1, 0.84, 1)))
    p.append(xf(cyl(0.077, 0.004, "crumb", 20, 0), (-0.092, 0.03, z + 0.041), (0, 6, 0), (1, 0.84, 1)))
    # jug, apples, candle
    p.append(lathe([(0.05, 0), (0.085, 0.03), (0.095, 0.09), (0.07, 0.16), (0.05, 0.20), (0.06, 0.235), (0.052, 0.236), (0.042, 0.20)], "clay", 24, loc=(0.60, 0.08, z)))
    p.append(xf(tube([(0, 0, 0.21), (0.06, 0, 0.21), (0.085, 0, 0.15), (0.06, 0, 0.09), (0.03, 0, 0.08)], 0.011, "clay", 8), (0.645, 0.08, z)))
    for x, y in ((0.36, 0.05), (0.44, 0.10), (0.40, 0.15)):
        p.append(lathe([(0.012, 0.004), (0.034, 0.012), (0.042, 0.038), (0.032, 0.066), (0.008, 0.062)], "apple", 16, loc=(x, y, z)))
    p.append(lathe([(0.075, 0), (0.08, 0.012), (0.03, 0.018), (0.02, 0.03), (0.026, 0.055)], "brass", 22, loc=(0.06, 0.06, z)))
    p.append(lathe([(0.020, 0), (0.021, 0.12), (0.016, 0.128), (0.010, 0.122)], "wax", 14, loc=(0.06, 0.06, z + 0.045)))
    # the bench behind
    p.append(box((1.40, 0.27, 0.045), "wood", 0.012, loc=(0, 0.72, 0.42)))
    for s in (-1, 1):
        p.append(box((0.06, 0.24, 0.42), "wood", 0.012, taper=0.9, loc=(s * 0.55, 0.72, 0)))
    return p


FLAME = (0.06, -0.06)  # where the candle stands on the table, as x, z in the game; its wick is 0.92 m up


def flame():
    return [lathe([(0.001, 0), (0.009, 0.008), (0.013, 0.022), (0.009, 0.044), (0.001, 0.072)], "lit", 12)]


def chair():
    p = [box((0.42, 0.40, 0.035), "wood", 0.010, loc=(0, 0, 0.42))]
    for sx in (-1, 1):
        p.append(box((0.045, 0.045, 0.42), "wood", 0.008, taper=0.95, loc=(sx * 0.18, -0.17, 0)))
        p.append(xf(box((0.045, 0.045, 0.96), "wood", 0.008), (sx * 0.18, 0.17, 0), (-3, 0, 0)))
        p.append(box((0.028, 0.32, 0.03), "wood", 0.006, loc=(sx * 0.18, 0, 0.18)))
    for z, h in ((0.60, 0.07), (0.80, 0.11)):
        p.append(xf(box((0.36, 0.024, h), "wood", 0.008), (0, 0.17 + z * 0.052, z), (-3, 0, 0)))
    p.append(xf(box((0.38, 0.35, 0.05), "cloth", 0.02), (0, -0.01, 0.452)))
    return p


# ------------------------------------------------------------------ the village

def gable(w, d, h, up, name, over=0.45):
    """A roof of rows of shingles over a w by d house whose walls end at h."""
    p, a, L, rnd = [], math.degrees(math.atan2(up, w / 2)), math.hypot(w / 2, up) + over, random.Random(name)
    rows = 6
    for s in (-1, 1):
        for i in range(rows):
            t, n = (i + 0.5) / rows, max(3, round(d / 0.95))
            for k in range(n):
                y = (k + 0.5) / n * (d + over * 2) - d / 2 - over
                q = L * (1 - t)
                b = box(((L / rows) * 1.28, (d + over * 2) / n - 0.03, 0.10), "roof", 0, 1, rot=(rnd.uniform(-1.5, 1.5), 0, 0))
                xf(b, (0, 0, 0), (0, 5, 0))
                p.append(xf(b, (s * q * math.cos(math.radians(a)), y, h + up - q * math.sin(math.radians(a)) + 0.06), (0, 0, 0) if s > 0 else (0, 0, 180)))
    for b in p:  # lean every shingle with the roof, about its own middle
        c = sum((v.co for v in b.data.vertices), Vector()) / len(b.data.vertices)
        s = 1 if c.x > 0 else -1
        b.data.transform(Matrix.Translation(c) @ Matrix.Rotation(math.radians(a) * s, 4, "Y") @ Matrix.Translation(-c))
    p.append(prism([(-w / 2, 0), (w / 2, 0), (0, up)], d, "plaster", 0, 1, loc=(0, 0, h)))
    p.append(xf(cyl(0.11, d + over * 2.2, "beam", 8, 0.02, 1), (0, d / 2 + over * 1.1, h + up + 0.10), (90, 0, 0)))
    return p


def house(w, d, h, up, seed, floors=1, stack=True):
    """Timber frame over a stone foot. Returns the house and its windows."""
    rnd, p, lit = random.Random(seed), [], []
    p.append(box((w + 0.25, d + 0.25, 0.8), "stone", 0.08, 2))
    p.append(box((w, d, h), "plaster", 0, 1))
    B = 0.2
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.append(box((B, B, h), "beam", 0, 1, loc=(sx * w / 2, sy * d / 2, 0)))
    for z in [h - 0.14] + ([h / 2] if floors > 1 else []) + [0.8]:
        for s in (-1, 1):
            p.append(box((w + 0.1, B * 0.8, 0.2), "beam", 0, 1, loc=(0, s * d / 2, z)))
            p.append(box((B * 0.8, d + 0.1, 0.2), "beam", 0, 1, loc=(s * w / 2, 0, z)))
    for s in (-1, 1):  # posts and a king post in the gables
        p.append(box((0.16, 0.12, up * 0.86), "beam", 0, 1, loc=(0, s * (d / 2 + 0.02), h)))
        p.append(box((w * 0.52, 0.12, 0.16), "beam", 0, 1, loc=(0, s * (d / 2 + 0.02), h + up * 0.42)))
    p += gable(w, d, h, up, seed)

    def window(x, y, z, turn, ww=0.72, hh=0.86):
        f = [box((ww + 0.2, 0.16, 0.12), "beam", 0, 1, loc=(0, 0, -0.10)), box((ww + 0.2, 0.14, 0.12), "beam", 0, 1, loc=(0, 0, hh)),
             box((0.10, 0.14, hh), "beam", 0, 1, loc=(-ww / 2 - 0.04, 0, 0)), box((0.10, 0.14, hh), "beam", 0, 1, loc=(ww / 2 + 0.04, 0, 0)),
             box((0.05, 0.12, hh), "beam", 0, 1), box((ww, 0.12, 0.05), "beam", 0, 1, loc=(0, 0, hh * 0.5))]
        p.extend(xf(o, (x, y, z), (0, 0, turn)) for o in f)
        lit.append(xf(box((ww, 0.06, hh), "lit", 0), (x, y, z), (0, 0, turn)))
    for k in range(floors):
        z = 1.25 + k * (h - 0.6) / 2 if floors > 1 else 1.35
        for s, turn in ((-1, 0), (1, 180)):
            for x in ((-w * 0.27, w * 0.27) if k or s > 0 else (w * 0.27,)):
                window(x, s * (d / 2 + 0.02), z, turn)
        for s in (-1, 1):
            for y in (-d * 0.26, d * 0.26):
                window(s * (w / 2 + 0.02), y, z, 90)
    window(0, -d / 2 - 0.03, h + up * 0.12, 0, 0.55, 0.62)
    p.append(box((0.95, 0.14, 1.85), "beam", 0, 1, loc=(-w * 0.22, -d / 2 - 0.03, 0.15)))
    p.append(box((1.2, 0.7, 0.22), "stone", 0.05, 1, loc=(-w * 0.22, -d / 2 - 0.4, 0)))
    if stack:
        p.append(box((0.8, 0.8, h + up * 1.05), "stone", 0.06, 2, taper=0.85, loc=(w * 0.24, d * 0.22, 0)))
        p.append(box((0.9, 0.9, 0.2), "stone", 0.05, 1, loc=(w * 0.24, d * 0.22, h + up * 1.05)))
    return p, lit


def belfry():
    """The village chapel: a small nave with a plain tower."""
    p, lit = house(4.6, 7.5, 3.6, 2.9, 31, 1, False)
    p.append(box((2.7, 2.7, 9.0), "stone", 0.10, 2, taper=0.92, loc=(0, 4.6, 0)))
    for s in (-1, 1):
        lit.append(box((0.55, 0.08, 1.5), "lit", 0, loc=(0, 4.6 + s * 1.27, 6.3)))
        lit.append(box((0.08, 0.55, 1.5), "lit", 0, loc=(s * 1.27, 4.6, 6.3)))
    p.append(box((2.95, 2.95, 0.3), "beam", 0, 1, loc=(0, 4.6, 8.9)))
    p.append(cyl(2.15, 4.4, "roof", 4, 0.05, 1, 0.05, loc=(0, 4.6, 9.2), rot=(0, 0, 45)))
    return p, lit


def wall():
    p, rnd = [], random.Random(9)
    for row in range(4):
        for k in range(5):
            p.append(chisel((1.25, 0.9, 0.72), "stone", 60 + row * 9 + k, 8, (0.86, 0.97), 0.05, loc=((k - 2) * 1.2 + (row % 2) * 0.5 - 0.25, 0, row * 0.66)))
    for k in range(3):
        p.append(chisel((0.95, 0.85, 0.7), "stone", 120 + k, 8, (0.86, 0.97), 0.05, loc=((k - 1) * 2.0, 0, 2.62)))
    return p


def biglamp():
    """The village's great lamp: a stone foot, four iron legs, a glass as tall as a man under a pointed cap."""
    p = [cyl(1.5, 0.5, "stone", 8, 0.08, 2), cyl(1.15, 0.6, "stone", 8, 0.08, 2, loc=(0, 0, 0.5)), cyl(0.42, 5.2, "stone", 8, 0.05, 2, 0.32, loc=(0, 0, 1.0))]
    for k in range(4):
        c, s = math.cos(TAU * (k + 0.5) / 4), math.sin(TAU * (k + 0.5) / 4)
        p.append(tube([(1.0 * c, 1.0 * s, 1.0), (0.62 * c, 0.62 * s, 3.4), (0.55 * c, 0.55 * s, 5.2), (0.98 * c, 0.98 * s, 6.3)], [0.10, 0.08, 0.08, 0.10], "iron", 8))
        p.append(box((0.12, 0.12, 2.3), "brass", 0.02, 1, loc=(0.92 * c, 0.92 * s, 6.3)))
    p += [cyl(1.15, 0.2, "brass", 16, 0.04, 2, loc=(0, 0, 6.2)), cyl(1.2, 0.18, "brass", 16, 0.04, 2, loc=(0, 0, 8.55)),
          lathe([(1.45, 0), (1.3, 0.18), (0.75, 0.8), (0.34, 1.5), (0.12, 2.2), (0.02, 2.5)], "roof", 16, loc=(0, 0, 8.7))]
    return p, [lathe([(0.45, 0), (0.75, 0.35), (0.82, 1.1), (0.7, 1.85), (0.4, 2.15)], "lit", 16, loc=(0, 0, 6.4))]


if __name__ == "__main__":
    draft, prev = args()
    reset()
    mats()
    out, at = [], [0]

    def add(name, parts, w):
        out.append(group(name, parts, (at[0] + w / 2, 0, 0)))
        at[0] += w

    def pair(name, made, w):
        add(name, made[0], w)
        out.append(group(name + "_lit", made[1], out[-1].location))
    add("supper", supper(), 3)
    add("chair", chair(), 1.5)
    add("flame", flame(), 1)
    add("maren", walker(23, 1.58, 0.46), 2.5)
    pair("lantern", (walker_lamp(), walker_glass()), 1)
    pair("house0", house(5.0, 6.4, 3.0, 2.9, 11), 9)
    pair("house1", house(5.6, 7.4, 5.2, 3.2, 12, 2), 10)
    pair("house2", house(4.2, 4.8, 2.7, 2.6, 13), 8)
    pair("belfry", belfry(), 9)
    pair("biglamp", biglamp(), 6)
    add("wall", wall(), 9)
    if prev:
        o = {x.name: x for x in out}
        for n, (x, y, r) in {"supper": (0, 0, 0), "chair": (0.35, -0.75, 160), "flame": (0.06, 0.06, 0), "maren": (-1.3, 0.3, 200), "lantern": (-3, 0, 0), "lantern_lit": (-3, 0, 0)}.items():
            o[n].location = (x, y, 0.915 if n == "flame" else 0)
            o[n].rotation_euler = (0, 0, math.radians(r))
        preview("hearth", out, prev, cam=(1.6, -3.2, 2.2), look=(0, 0, 0.6), fov=38, res=(1000, 640), spp=16)
        preview("hearth", out, prev.replace(".png", "-far.png"), cam=(28, -48, 22), look=(29, 0, 4), fov=52, res=(1400, 560), spp=16)
    else:
        bake("hearth", out, 1536, spp=12, emissive=True, draft=draft)
