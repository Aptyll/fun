"""Golden Reach: wind-carved sandstone, palm trunks and cacti.

Rock is sculpted as blended volumes with ledges cut into it by height, the way layered sandstone weathers. Its colour
bands are added in the game (see src/maps/reach/sand.ts), so they run level across every rock however it is turned.
"""
import random

import numpy as np

from kit import *
from sculpt import ball, _sharp, blend, brick, carve, clay, limb


def vnoise(p, seed):
    """Smooth value noise in 0..1 for points (N,3)."""
    i = np.floor(p).astype(np.int64)
    f = p - i
    f = f * f * (3 - 2 * f)

    def h(dx, dy, dz):
        n = ((i[:, 0] + dx) * 374761393 + (i[:, 1] + dy) * 668265263 + (i[:, 2] + dz) * 1274126177 + seed * 971) & 0xFFFFFFFF
        n = ((n ^ (n >> 13)) * 1103515245) & 0xFFFFFFFF
        return ((n ^ (n >> 16)) & 0xFFFF) / 65535
    x, y, z = f.T
    a = [h(0, 0, 0) * (1 - x) + h(1, 0, 0) * x, h(0, 1, 0) * (1 - x) + h(1, 1, 0) * x, h(0, 0, 1) * (1 - x) + h(1, 0, 1) * x, h(0, 1, 1) * (1 - x) + h(1, 1, 1) * x]
    return (a[0] * (1 - y) + a[1] * y) * (1 - z) + (a[2] * (1 - y) + a[3] * y) * z


def weather(f, seed, amp=0.34, lay=1.5, lump=0.5):
    """Hard and soft layers: soft ones are scoured back by the wind, hard ones stand proud as ledges."""
    def g(p):
        sag = vnoise(p * [0.13, 0.13, 0.05], seed + 3) * 1.6
        z = p[:, 2] + sag
        one = np.stack([np.zeros(len(p)), np.zeros(len(p)), z * lay], 1)
        two = np.stack([np.zeros(len(p)), np.zeros(len(p)), z * lay * 3.1], 1)
        band = np.clip((vnoise(one, seed) - 0.5) * 6, -1, 1) * 0.68 + np.clip((vnoise(two, seed + 1) - 0.5) * 5.5, -1, 1) * 0.32
        big = vnoise(p * 0.42, seed + 5) - 0.5
        q = p + (vnoise(p * 0.5, seed + 9)[:, None] - 0.5) * 1.2
        scoop = np.abs(vnoise(q * [0.85, 0.85, 0.22], seed + 7) - 0.5) * 2  # scoops that meet in sharp upright creases
        return f(p) - amp * band - lump * big * 1.2 - (0.32 - np.minimum(scoop, 0.45)) * -1.5 * amp
    return g


def chain(pts, rad, squash=(1, 1, 1), k=0.8):
    return blend(k, *[limb(a, b, r0, r1, squash) for a, b, r0, r1 in zip(pts, pts[1:], rad, rad[1:])])


def rock(name, f, lo, hi, vox, tris, seed, **kw):
    return name, [_sharp(clay(weather(f, seed, **kw), lo, hi, vox, "sandstone", tris, smooth=1), 38)]


def arch_big():
    leg = chain([(-5.6, 0.2, -1.5), (-5.3, 0, 2.6), (-4.0, 0, 5.8), (-0.8, 0.1, 7.6), (2.6, 0, 7.1), (4.7, -0.1, 4.6), (5.5, 0, 1.6), (5.9, 0, -1.5)],
                [2.1, 1.55, 1.45, 1.25, 1.2, 1.35, 1.5, 2.0], (1, 1.15, 1), 0.9)
    f = blend(1.0, leg, ball((-6.9, 0.3, 0.2), (2.6, 2.4, 2.0)), ball((6.9, -0.2, 0), (2.2, 2.2, 1.6)), brick((-2.6, 0, 7.9), (2.6, 1.4, 0.7), 0.5, (0, -10, 0)))
    return rock("arch_big", f, (-10.5, -4, -1.4), (10, 4, 10.4), 0.13, 7000, 11, amp=0.36, lay=1.25)


def arch_small():
    leg = chain([(-2.9, 0, -1), (-2.7, 0, 1.6), (-1.5, 0, 3.5), (0.6, 0, 4.1), (2.2, 0, 2.9), (2.9, 0, 1.0), (3.1, 0, -1)], [1.2, 0.85, 0.8, 0.72, 0.74, 0.85, 1.2], (1, 1.1, 1), 0.5)
    return rock("arch_small", blend(0.7, leg, ball((3.7, 0.2, 0), (1.6, 1.3, 1.2))), (-5, -2.4, -0.9), (6, 2.4, 5.6), 0.085, 3400, 23, amp=0.22, lay=2.1, lump=0.3)


def window():
    """A long fin of rock with a hole worn right through it."""
    body = blend(0.9, brick((0, 0, 2.2), (6.4, 1.1, 3.4), 0.9, (0, 4, 0)), ball((-3.6, 0, 5.2), (3.0, 1.3, 1.6)), ball((5, 0, 0.6), (3.4, 1.9, 2)), ball((-6, 0, 0.2), (2.6, 1.8, 1.8)))
    f = carve(0.6, body, ball((1.5, 0, 2.7), (1.9, 6, 1.7)), ball((-3.2, 0, 3.6), (0.9, 6, 0.75)), ball((6.6, 0, 5.4), (3.4, 6, 2.6)))
    return rock("window", f, (-9.4, -3.4, -1), (9.6, 3.4, 8), 0.12, 5600, 37, amp=0.3, lay=1.5)


def hoodoo(k, h, w):
    r = random.Random(60 + k)
    pts, rad, z = [], [], -1.0
    while z < h * 0.8:
        pts.append((r.uniform(-0.2, 0.2) * w, r.uniform(-0.2, 0.2) * w, z))
        rad.append(w * (0.95 - 0.55 * max(0, z) / h) * r.uniform(0.85, 1.12))
        z += h * 0.2
    cap = ball((pts[-1][0] + 0.1, pts[-1][1], h * 0.90), (w * 1.02, w * 0.92, h * 0.105))
    f = blend(0.35, chain(pts, rad, k=0.4), cap)
    e = w * 1.9
    return rock(f"hoodoo{k}", f, (-e, -e, -0.8), (e, e, h * 1.1), 0.09 if h > 5 else 0.07, 2400, 70 + k, amp=0.2, lay=2.2, lump=0.25)


def fin(k, l, w, h):
    """Yardang: a blunt nose into the wind and a long tail down it."""
    f = blend(0.8, ball((-l * 0.25, 0, h * 0.25), (l * 0.30, w, h * 0.8)), ball((l * 0.12, 0, h * 0.1), (l * 0.42, w * 0.72, h * 0.55)), ball((-l * 0.32, 0, h * 0.72), (l * 0.20, w * 0.62, h * 0.32)))
    return rock(f"fin{k}", f, (-l * 0.75, -w * 1.6, -0.7), (l * 0.75, w * 1.6, h * 1.5), 0.1, 2600, 90 + k, amp=0.24, lay=1.9, lump=0.4)


def pebble(k, s):
    r = random.Random(30 + k)
    f = blend(0.25, brick((0, 0, s[2] * 0.42), (s[0] * 0.5, s[1] * 0.5, s[2] * 0.5), min(s) * 0.28, (r.uniform(-6, 6), r.uniform(-6, 6), r.uniform(0, 40))),
              ball((s[0] * r.uniform(-0.3, 0.3), s[1] * r.uniform(-0.3, 0.3), s[2] * 0.3), (s[0] * 0.55, s[1] * 0.5, s[2] * 0.45)))
    m = max(s)
    return rock(f"srock{k}", f, (-m, -m, -0.3), (m, m, s[2] * 1.5), m / 26, 900, 40 + k, amp=0.10 * m / 1.4, lay=3.4 / m * 1.4, lump=0.12)


def shelf(k):
    f = blend(0.3, brick((0, 0, 0.1), (2.4, 1.5, 0.45), 0.3, (0, 2, 8)), brick((0.5, 0.35, 0.55), (1.6, 1.0, 0.35), 0.25, (0, -2, -12)), brick((1.0, 0.6, 0.95), (0.8, 0.55, 0.28), 0.2))
    return rock(f"shelf{k}", f, (-3.4, -2.6, -0.5), (3.6, 2.8, 1.8), 0.075, 1800, 55 + k, amp=0.13, lay=3.4, lump=0.2)


def palm(k, pts, r0, r1):
    """Trunk with stacked leaf-base collars. The crown is grown in the game from the last point."""
    P = [tube(pts, [r0 * 1.35] + [r0 + (r1 - r0) * i / (len(pts) - 2) for i in range(len(pts) - 1)], "bark", 10, subdiv=6)]
    V = [Vector(p) for p in pts]
    n = 26
    for i in range(1, n):
        t = i / n * (len(V) - 1)
        a = min(int(t), len(V) - 2)
        f = t - a
        p0, p1, p2, p3 = V[max(a - 1, 0)], V[a], V[a + 1], V[min(a + 2, len(V) - 1)]
        q = lambda f: 0.5 * ((2 * p1) + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3)  # noqa: E731
        c, d = q(f), (q(min(f + 0.05, 1)) - q(max(f - 0.05, 0))).normalized()
        rr = (r0 + (r1 - r0) * i / n) * (1.0 + 0.28 * max(0, 1 - i / 4))
        o = lathe([(rr * 0.9, -0.12), (rr * 1.04, -0.06), (rr * 1.26, 0.09), (rr * 0.95, 0.12)], "bark", 9)
        m = d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        o.data.transform(Matrix.Translation(c) @ m @ Matrix.Rotation(i * 0.7, 4, "Z"))
        P.append(o)
    top = V[-1]
    for i in range(7):  # dates and dry stubs under the crown
        a = i * TAU / 7
        P.append(tube([top + Vector((0, 0, -0.1)), top + Vector((math.cos(a) * 0.3, math.sin(a) * 0.3, 0.12))], [0.09, 0.05], "bark", 5, subdiv=1))
    for a in (0.6, 2.9, 4.6):
        c = top + Vector((math.cos(a) * 0.36, math.sin(a) * 0.36, -0.35))
        P.append(tube([top, top + Vector((math.cos(a) * 0.3, math.sin(a) * 0.3, 0.02)), c], 0.025, "bark", 4, subdiv=2))
        for j in range(12):
            b = j * 2.4
            P.append(lathe([(0.02, -0.07), (0.062, 0), (0.02, 0.07)], "date", 5, loc=(c.x + math.cos(b) * 0.1 * (1 - j / 16), c.y + math.sin(b) * 0.1 * (1 - j / 16), c.z - 0.02 - j * 0.032)))
    return P


def bloom(p, s, mat="bloom"):
    P = []
    for k in range(6):
        a = k * TAU / 6
        P.append(xf(lathe([(0.01, 0), (0.05 * s, 0.07 * s), (0.01, 0.17 * s)], mat, 4), p, (0, 0, math.degrees(a))))
        P[-1].data.transform(Matrix.Translation(Vector(p)) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Rotation(0.75, 4, "Y") @ Matrix.Translation(-Vector(p)))
    return P + [lathe([(0.01, 0), (0.035 * s, 0.03 * s), (0.01, 0.08 * s)], "pollen", 5, loc=p)]


def tall_cactus():
    def arm(pts, rad):
        return tube(pts, rad, "cactus", 22, ridges=11, ridge=0.10, subdiv=6)
    P = [arm([(0, 0, -0.2), (0.02, 0, 1.2), (-0.03, 0, 2.6), (0, 0, 3.5), (0, 0, 3.74), (0, 0, 3.86)], [0.27, 0.31, 0.31, 0.27, 0.17, 0.03]),
         arm([(0.18, 0, 1.45), (0.72, 0, 1.5), (0.92, 0, 1.95), (0.92, 0, 2.7), (0.92, 0, 2.88), (0.92, 0, 2.97)], [0.15, 0.19, 0.20, 0.18, 0.11, 0.02]),
         arm([(-0.15, 0.03, 1.95), (-0.58, 0.1, 1.98), (-0.76, 0.12, 2.3), (-0.76, 0.12, 2.85), (-0.76, 0.12, 3.0), (-0.76, 0.12, 3.07)], [0.13, 0.165, 0.175, 0.155, 0.10, 0.02])]
    for p, s in (((0, 0, 3.8), 1.5), ((0.14, 0.05, 3.74), 1.1), ((0.92, 0, 2.93), 1.3), ((-0.76, 0.12, 3.03), 1.2)):
        P += bloom(p, s)
    return P


def ball_cactus():
    P = []
    for x, y, s in ((0, 0, 1.0), (0.46, -0.16, 0.66), (-0.36, -0.28, 0.54)):
        P.append(xf(tube([(0, 0, -0.06), (0, 0, 0.12), (0, 0, 0.3), (0, 0, 0.46), (0, 0, 0.56), (0, 0, 0.58)], [0.24, 0.36, 0.39, 0.30, 0.14, 0.02], "cactus", 28, ridges=14, ridge=0.10, subdiv=3), (x, y, 0), (0, 0, x * 90), s))
        P += bloom((x, y, 0.54 * s), 0.9)
        for k in range(3):
            P += bloom((x + 0.12 * s * math.cos(k * 2.1), y + 0.12 * s * math.sin(k * 2.1), 0.51 * s), 0.7)
    return P


def pear():
    """Prickly pear: flat pads growing from the tops of others."""
    r = random.Random(4)
    P = []

    def pad(base, tilt, turn, s, depth):
        o = xf(lathe([(0.05, 0), (0.17, 0.12), (0.225, 0.3), (0.19, 0.46), (0.09, 0.545), (0.01, 0.56)], "cactus", 14, scale=(1, 0.27, 1)), (0, 0, 0), scale=s)
        m = Matrix.Translation(base) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(tilt, 4, "Y")
        o.data.transform(m)
        P.append(o)
        for k in range(3 if depth else 4):
            a = r.uniform(-0.75, 0.75)
            tip = m @ Vector((0.2 * math.sin(a) * s, 0, (0.34 + 0.2 * math.cos(a)) * s))
            if depth and k < 2:
                pad(tip, tilt + a * 0.9, turn + r.uniform(-0.7, 0.7), s * 0.84, depth - 1)
            elif r.random() < 0.6:
                P.append(lathe([(0.015, -0.02), (0.045, 0.03), (0.035, 0.09), (0.01, 0.1)], "bloom", 6, loc=tip))
    for k in range(4):
        pad(Vector((0.26 * math.cos(k * 1.7), 0.2 * math.sin(k * 1.7), -0.05)), r.uniform(-0.35, 0.35), k * 1.3, r.uniform(0.95, 1.2), 2)
    return P


def build():
    reset()
    paint("sandstone", dark="#96573c", mid="#c4895a", light="#e8bb86", edge="#ffe4b4", cavity="#4c2430", top=None, wear=0.85, wear_r=0.10, bump=0.6, ao_dist=1.6, rough=0.92,
          scale=0.7, cracks=0.35, strokes=0.5, pits=0.35, runs=0.25, run_col="#7a4034")
    paint("bark", dark="#5a3d30", mid="#8f6a4c", light="#c49c6e", edge="#ecca94", cavity="#2a1820", wear=0.6, wear_r=0.02, bump=0.5, ao_dist=0.3, scale=1.6, streak=(3, 3, 0.5), island=0.3)
    paint("cactus", dark="#2f6248", mid="#5a9a62", light="#a4cc84", edge="#e6efb0", cavity="#122c30", wear=1.0, wear_r=0.03, bump=0.3, ao_dist=0.16, scale=2, pits=0.5)
    paint("bloom", dark="#b0305c", mid="#e8527c", light="#ff9ab0", cavity="#701c40", wear=0, bump=0.1, ao_dist=0.05, scale=3)
    paint("pollen", dark="#e09a30", mid="#f4c04a", light="#ffe28a", wear=0, bump=0, scale=3)
    paint("date", dark="#6a2c1c", mid="#a8502a", light="#e08a44", edge="#ffc070", cavity="#30141a", wear=0.3, wear_r=0.01, bump=0.1, ao_dist=0.1, scale=3)
    rocks = [(arch_big(), (-16, 0)), (arch_small(), (-1, 0)), (window(), (15, 0)), (hoodoo(0, 6.6, 1.35), (-20, -9)), (hoodoo(1, 4.2, 1.0), (-14, -9)), (hoodoo(2, 8.2, 1.7), (-26, -9)),
             (fin(0, 8.5, 1.5, 2.6), (-5, -9)), (fin(1, 5.5, 1.1, 1.7), (5, -9)), (shelf(0), (12, -9))]
    rocks += [(pebble(k, s), (-22 + k * 3.4, -16)) for k, s in enumerate([(1.7, 1.3, 1.0), (1.2, 1.1, 0.8), (2.3, 1.6, 1.5), (0.8, 0.7, 0.5)])]
    o = [group(n, p, (x, y, 0)) for (n, p), (x, y) in rocks]
    for r in o:
        r.data.validate()  # thinning can leave doubled faces
    o += [group("palm0", palm(0, PALMS[0], 0.24, 0.15), (18, -8, 0)), group("palm1", palm(1, PALMS[1], 0.21, 0.14), (24, -8, 0)),
          group("cactus_tall", tall_cactus(), (-6, -16, 0)), group("cactus_ball", ball_cactus(), (-3, -16, 0)), group("cactus_pear", pear(), (0, -16, 0))]
    return o


# trunk lines, repeated in src/maps/reach/plants.ts for the crowns
PALMS = [[(0, 0, -0.4), (0.25, 0, 1.4), (0.75, 0.1, 3.4), (1.55, 0.2, 5.4), (2.1, 0.2, 6.6)], [(0, 0, -0.4), (-0.35, 0, 1.0), (-0.8, 0.1, 2.6), (-1.0, 0.1, 4.6)]]

if __name__ == "__main__":
    draft, prev = args()
    o = build()
    print({x.name: sum(len(p.vertices) - 2 for p in x.data.polygons) for x in o}, flush=True)
    if prev:
        preview("reach", o, prev, cam=(0, -52, 42), look=(0, -5, 1), fov=46, res=(1440, 900), spp=8)
    else:
        bake("reach", o, 2048, spp=4, draft=draft, margin=0.002)
