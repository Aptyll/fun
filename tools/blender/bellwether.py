"""The Bellwether: Bellfrost's boss. The huge woolly sheep that led travellers over the pass, a lantern on a crook above it and a bell at its throat.

The great bell fell silent, it lost the way, and ice grew over its own bell. Freed, the ice drops off and it is only a very large, very kind sheep.
Every moving part is its own rigid mesh, as in gatewarden.py: written in rest-pose space (Z up, facing -Y), joints go to bellwether.json.
Long wool hangs over every joint. Glowing paint is white: the game tints it.

Usage: python bellwether.py [--draft] [--preview=FILE.png [--back]]
"""
import json

from kit import *
from enemies import aim, ball, sheet
from gatewarden import ring, three
from jointed import crystal, lay, lighten, lock, skin

NECK, HEAD, BELL = (0, -1.38, 2.66), (0, -2.38, 3.30), (0, -2.14, 2.12)
J = {  # joint: (parent, position)
    "body": (None, (0, 0, 2.30)), "rump": ("body", (0, 0.50, 2.35)), "tail": ("rump", (0, 2.02, 2.35)),
    "neck": ("body", NECK), "head": ("neck", HEAD), "jaw": ("head", (0, -2.80, 3.00)), "ear_l": ("head", (0.40, -2.52, 3.50)), "ear_r": ("head", (-0.40, -2.52, 3.50)),
    "strap": ("neck", (0, BELL[1], 2.22)), "bell": ("neck", BELL), "clapper": ("bell", (0, BELL[1], BELL[2] - 0.18)), "lantern": ("body", (0, -2.86, 5.16)),
    "ice0": ("body", (0.62, -0.62, 3.28)), "ice1": ("rump", (-0.42, 1.18, 3.22)), "ice2": ("rump", (0.52, 1.52, 3.0)),
}
for k in range(3):
    J[f"rime{k}"] = ("bell", BELL)
for s, n in ((1, "l"), (-1, "r")):
    J[f"fore_{n}"] = ("body", (s * 0.66, -0.98, 1.86))
    J[f"cannon_{n}"] = (f"fore_{n}", (s * 0.68, -1.12, 0.98))
    J[f"hoof_{n}"] = (f"cannon_{n}", (s * 0.68, -1.00, 0.26))
    J[f"thigh_{n}"] = ("rump", (s * 0.66, 1.18, 1.86))
    J[f"hock_{n}"] = (f"thigh_{n}", (s * 0.68, 1.56, 1.02))
    J[f"heel_{n}"] = (f"hock_{n}", (s * 0.68, 1.32, 0.26))


def mats():
    paint("wool", dark="#8f7f94", mid="#cdb9ae", light="#f6e4c8", edge="#fff4dc", cavity="#453a66", wear=0.5, wear_r=0.05, bump=0.35, ao_dist=0.42, scale=1.5, streak=(1.5, 1.5, 0.6), rough=0.95)
    paint("shag", dark="#5f5272", mid="#937f8e", light="#cdb8ae", edge="#f2e0cc", cavity="#322a50", wear=0.5, wear_r=0.03, bump=0.3, ao_dist=0.35, scale=1.7, streak=(2.2, 2.2, 0.35), rough=0.95)
    paint("face", dark="#2e2834", mid="#4c4250", light="#7a6a72", edge="#b09a98", cavity="#1a1622", wear=0.5, wear_r=0.03, bump=0.2, ao_dist=0.25, scale=2.4, streak=(1.4, 0.6, 1.4), rough=0.8)
    paint("muzzle", dark="#8c6c6c", mid="#9a7a78", light="#c4a298", cavity="#4a3440", wear=0.2, wear_r=0.02, bump=0.12, ao_dist=0.2, scale=3, rough=0.7)
    paint("hoof", dark="#28242e", mid="#413a46", light="#6a606a", edge="#a8a0a4", cavity="#18141c", wear=0.8, wear_r=0.02, bump=0.2, ao_dist=0.2, scale=2.5, rough=0.55)
    paint("cloth", dark="#8a1c24", mid="#c43a34", light="#ea6a4a", edge="#ffc890", cavity="#46122a", wear=0.6, wear_r=0.02, bump=0.25, ao_dist=0.25, scale=2.6, streak=(5, 1, 1), rough=0.9)
    paint("trim", dark="#a8762c", mid="#e0a844", light="#ffd884", edge="#fff2c4", cavity="#5a3426", wear=0.6, wear_r=0.015, bump=0.15, ao_dist=0.15, scale=3, rough=0.7)
    paint("wood", dark="#5a3826", mid="#8c5c3a", light="#c08a58", edge="#eac490", cavity="#2e1c20", wear=0.7, wear_r=0.02, bump=0.3, ao_dist=0.2, scale=2, streak=(4, 4, 0.5), rough=0.8)
    paint("wicker", dark="#7a5230", mid="#b4844e", light="#e2b87a", edge="#fbe0ac", cavity="#3a2420", wear=0.6, wear_r=0.015, bump=0.4, ao_dist=0.12, scale=4, streak=(0.6, 0.6, 5), rough=0.85)
    paint("bronze", dark="#8a5422", mid="#d08e38", light="#fcc864", edge="#fff0b8", cavity="#48282a", wear=0.9, wear_r=0.025, bump=0.12, ao_dist=0.3, scale=1.8, rough=0.34, metal=0.65, runs=0.4, run_col="#5a9a88", scratches=0.3)
    paint("iron", dark="#3e4052", mid="#61667a", light="#8c90a4", edge="#d2d2d8", cavity="#201c2c", wear=0.8, wear_r=0.02, bump=0.15, ao_dist=0.2, scale=2.2, rough=0.45, metal=0.4)
    paint("ice", dark="#4f9ccc", mid="#8cd0ec", light="#d6f6ff", edge="#ffffff", cavity="#2c62a4", top="#ffffff", wear=1.0, wear_r=0.04, bump=0.18, ao_dist=0.3, cracks=0.7, scale=1.3, rough=0.2)
    paint("snow", dark="#c4d4f0", mid="#eaf2ff", light="#ffffff", cavity="#8a9cd0", wear=0, bump=0.12, ao_dist=0.3, scale=1.6, rough=0.8)
    paint("glow", dark="#ffffff", mid="#ffffff", light="#ffffff", emit="#ffffff", bump=0, wear=0)


def fib(n):
    """Points spread evenly over a ball."""
    for i in range(n):
        z = 1 - 2 * (i + 0.5) / n
        a = i * math.pi * (3 - math.sqrt(5))
        r = math.sqrt(1 - z * z)
        yield Vector((r * math.cos(a), r * math.sin(a), z))


def fleece(c, r, n, size, tris, keep=lambda d: True, seed=1, voxel=0.042):
    """Cauliflower wool: an egg grown all over with round curls."""
    rnd = random.Random(seed)
    c, r = Vector(c), Vector(r)
    q = [ball(c, tuple(r * 0.97), "wool", sides=24)]
    for d in fib(n):
        if not keep(d):
            continue
        d = (d + Vector([rnd.uniform(-0.05, 0.05) for _ in "xyz"])).normalized()
        out = Vector((d.x / r.x, d.y / r.y, d.z / r.z)).normalized()
        at = c + Vector((d.x * r.x, d.y * r.y, d.z * r.z))
        k = size * rnd.uniform(0.72, 1.12)
        x = out.cross(Vector((0.2, 0.3, 1))).normalized()
        y, turn, hand = out.cross(x), rnd.uniform(0, TAU), rnd.choice((-1, 1))
        # each curl is a coil that climbs to its own middle
        q.append(aim(ball((0, 0, 0), (k * 0.80, k * 0.80, k * 0.62), "wool", sides=12), at + out * k * 0.05, out))
        for i in range(7):
            t = i / 6
            a, w = turn + hand * t * 6.6, k * (0.78 - 0.66 * t)
            q.append(ball(at + (x * math.cos(a) + y * math.sin(a)) * w + out * k * (0.12 + 0.62 * t), k * (0.36 - 0.06 * t), "wool", sides=8))
    return skin(q, tris, voxel, 1)


def skirt(add, j, c, r, rows, L, W, mat="shag", skip=lambda d: False, seed=1, out_=0.35):
    """Rows of long hanging locks round an egg: (height in degrees, how many)."""
    rnd = random.Random(seed)
    c, r = Vector(c), Vector(r)
    for i, (el, n) in enumerate(rows):
        e = math.radians(el)
        for k in range(n):
            a = TAU * (k + 0.5 * (i % 2)) / n + rnd.uniform(-0.05, 0.05)
            d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
            if skip(d):
                continue
            at = c + Vector((d.x * r.x, d.y * r.y, d.z * r.z))
            out = Vector((d.x / r.x, d.y / r.y, d.z / r.z)).normalized()
            l = L * rnd.uniform(0.8, 1.2)
            add(j, lay(lock(l, W * rnd.uniform(0.85, 1.2), mat, 0.16, 0.5), at - out * 0.05, Vector((0, 0, -1)) + out * out_ + Vector((rnd.uniform(-0.1, 0.1), rnd.uniform(-0.1, 0.1), 0)), out))


def icicle(at, l, r):
    return aim(cyl(r, l, "ice", 6, 0, 1, r2=r * 0.12), at, (0, 0, -1))


def build():
    P = {k: [] for k in J}

    def add(k, *o):
        for x in o:
            P[k] += x if isinstance(x, (list, tuple)) else [x]
    rnd = random.Random(8)

    # --- the fleece, in two halves that slide inside each other
    C, R = Vector((0, -0.42, 2.42)), Vector((1.22, 1.30, 1.10))
    H, S = Vector((0, 0.98, 2.34)), Vector((1.16, 1.22, 1.02))
    add("body", fleece(C, R, 96, 0.36, 8200, lambda d: d.z > -0.55 and d.y < 0.75, 1), fleece((0, -0.72, 3.02), (0.86, 0.80, 0.66), 34, 0.30, 3000, lambda d: d.z > -0.2, 2))
    add("rump", fleece(H, S, 88, 0.36, 7600, lambda d: d.z > -0.55 and d.y > -0.7, 3))
    skirt(add, "body", C - Vector((0, 0, 0.12)), R * 0.99, ((-12, 22), (-34, 20), (-56, 14)), 0.86, 0.40, skip=lambda d: d.y > 0.72, seed=4)
    skirt(add, "rump", H - Vector((0, 0, 0.10)), S * 0.99, ((-12, 20), (-34, 18), (-56, 12)), 0.82, 0.40, skip=lambda d: d.y < -0.62, seed=5)
    for k in range(20):  # ice hangs from the wet wool
        a = TAU * k / 20 + rnd.uniform(-0.1, 0.1)
        front = math.sin(a) < 0
        c, r = (C, R) if front else (H, S)
        at = Vector((math.cos(a) * r.x * 0.98, c.y + math.sin(a) * r.y * (0.9 if front else 0.95), 1.42 + rnd.uniform(-0.05, 0.25)))
        add("body" if front else "rump", icicle(at, rnd.uniform(0.35, 0.75), rnd.uniform(0.045, 0.08)))
    # snow lying in drifts along its back
    def drift(j_, c, r, spots, tris):
        q = []
        for t, l, w in spots:  # degrees back from the top, degrees to the side, width
            t, l = math.radians(t), math.radians(l)
            d = Vector((math.sin(l), math.sin(t) * math.cos(l), math.cos(t) * math.cos(l)))
            out = Vector((d.x / r.x, d.y / r.y, d.z / r.z)).normalized()
            q.append(aim(ball((0, 0, 0), (w, w * 0.85, 0.11), "snow", sides=10), c + Vector((d.x * r.x, d.y * r.y, d.z * r.z)) + out * 0.13, out))
        add(j_, skin(q, tris, 0.05, 4))
    r3 = random.Random(12)
    drift("body", Vector((0, -0.72, 3.02)), Vector((0.86, 0.80, 0.66)), [(r3.gauss(-6, 24), r3.gauss(0, 26), r3.uniform(0.13, 0.30)) for _ in range(20)], 700)
    drift("rump", H, S, [(r3.gauss(26, 13), r3.gauss(-6, 22), r3.uniform(0.14, 0.32)) for _ in range(24)], 760)

    # --- tail: a woolly club
    add("tail", fleece((0, 2.36, 2.12), (0.30, 0.30, 0.52), 22, 0.21, 900, seed=6, voxel=0.04))

    # --- neck: a thick ruff over the collar
    n0, n1 = Vector(NECK), Vector(HEAD)
    add("neck", skin([ball(n0, (0.78, 0.60, 0.76), "wool"), ball(n0.lerp(n1, 0.55), (0.62, 0.52, 0.64), "wool"), ball(n1, (0.44, 0.40, 0.46), "wool")], 700, 0.07))
    for i, (t, r, n) in enumerate(((-0.10, 0.82, 15), (0.26, 0.72, 14), (0.56, 0.60, 12), (0.84, 0.50, 11))):
        c = n0.lerp(n1, t)
        for k in range(n):
            a = TAU * (k + 0.5 * (i % 2)) / n
            o = Vector((math.cos(a), 0.28 * math.sin(a), 0.92 * math.sin(a)))
            add("neck", lay(lock(0.62 * rnd.uniform(0.85, 1.15), 0.40, "wool", 0.14, 0.55), c + o * r - o * 0.08, Vector((0, 0.75, -0.35)) + o * 0.42 + Vector((0, 0, -0.3)), o))
    # yoke of bent wood with a red band, and the ring its bell hangs from
    yk = [(math.sin(a) * 0.80, -1.98 + 0.18 * math.cos(a), 2.84 - math.cos(a) * 0.62) for a in [math.radians(x) for x in range(-140, 141, 20)]]
    add("neck", tube(yk, 0.085, "wood", 9, subdiv=2), *[ring(yk[i], Vector(yk[i + 1]) - Vector(yk[i - 1]), 0.06, 0.115, 0.16, "cloth", 14) for i in (3, 5, 9, 11)])
    add("neck", ball((0, BELL[1], 2.22), 0.08, "iron", sides=12))
    add("strap", *[tube([(x, BELL[1], 2.22 - i * 0.125), (-x, BELL[1] - 0.02, 2.22 - (i + 1) * 0.125)], 0.055, "cloth", 7, subdiv=2) for i in range(8) for x in ((0.03,) if i % 2 else (-0.03,))])  # one metre, stretched to fit by the game

    # --- the bell, its tongue, and three crusts of ice that choke it
    b = Vector(BELL)
    prof = [(0.02, 0.02), (0.10, 0.0), (0.12, -0.05), (0.24, -0.09), (0.31, -0.20), (0.34, -0.42), (0.40, -0.64), (0.52, -0.80), (0.55, -0.86), (0.52, -0.90), (0.46, -0.86), (0.34, -0.62), (0.27, -0.24), (0.02, -0.16)]
    add("bell", lathe([(r, b.z + z) for r, z in prof], "bronze", 30, loc=(b.x, b.y, 0)))
    for z, r in ((-0.27, 0.318), (-0.33, 0.326), (-0.70, 0.45)):
        add("bell", arc(r - 0.03, r + 0.022, b.z + z - 0.02, b.z + z + 0.02, 0, 360, "bronze", 30, 0.004, 0.006, loc=(b.x, b.y, 0)))
    for k in range(8):  # a frieze of little lamps
        a = TAU * k / 8 + 0.2
        add("bell", aim(ball((0, 0, 0), (0.045, 0.06, 0.02), "trim", sides=8), b + Vector((math.cos(a) * 0.348, math.sin(a) * 0.348, -0.50)), (math.cos(a), math.sin(a), 0.1)))
    add("clapper", tube([(0, b.y, b.z - 0.18), (0, b.y, b.z - 0.78)], 0.035, "iron", 7, subdiv=1), ball((0, b.y, b.z - 0.86), 0.11, "iron", sides=12))
    for k in range(3):
        a0 = TAU * k / 3 - 1.2
        q = []
        for i in range(5):
            a, z = a0 + (i - 2) * 0.42 + rnd.uniform(-0.1, 0.1), rnd.uniform(-0.62, -0.18)
            rr = 0.34 + max(0, -z - 0.4) * 0.5
            q.append(aim(crystal(rnd.uniform(0.26, 0.42), rnd.uniform(0.13, 0.19), "ice", 6), b + Vector((math.cos(a) * rr * 0.8, math.sin(a) * rr * 0.8, z)), (math.cos(a), math.sin(a), rnd.uniform(-0.5, 0.5))))
        for i in range(4):
            a = a0 + (i - 1.5) * 0.5
            q.append(icicle(b + Vector((math.cos(a) * 0.46, math.sin(a) * 0.46, -0.80)), rnd.uniform(0.22, 0.5), 0.075))
        q.append(aim(ball((0, 0, 0), (0.34, 0.36, 0.14), "ice", sides=10), b + Vector((math.cos(a0) * 0.36, math.sin(a0) * 0.36, -0.46)), (math.cos(a0), math.sin(a0), 0.15)))
        for o in q:
            for p in o.data.polygons:
                p.use_smooth = False
        add(f"rime{k}", q)

    # --- head: a long dark face under a cap of curls, more worried than wild
    h = Vector(HEAD)
    f0, f1, f2 = h + Vector((0, -0.16, 0.06)), h + Vector((0, -0.52, -0.20)), h + Vector((0, -0.92, -0.52))
    add("head", skin([ball(f0, (0.42, 0.44, 0.44), "face"), ball(f0.lerp(f1, 0.6), (0.37, 0.38, 0.37), "face"), ball(f1, (0.29, 0.34, 0.30), "face"), ball(f1.lerp(f2, 0.6), (0.235, 0.28, 0.235), "face"), ball(f2, (0.215, 0.20, 0.19), "face")], 1500, 0.035))
    add("head", skin([ball(f2 + Vector((0, -0.10, 0.02)), (0.18, 0.13, 0.14), "muzzle"), ball(f2 + Vector((0.10, -0.12, -0.04)), (0.10, 0.10, 0.10), "muzzle"), ball(f2 + Vector((-0.10, -0.12, -0.04)), (0.10, 0.10, 0.10), "muzzle")], 420, 0.03))
    for s in (-1, 1):
        add("head", aim(ball((0, 0, 0), (0.05, 0.03, 0.02), "hoof", sides=8), f2 + Vector((s * 0.085, -0.245, 0.055)), (s * 0.4, -1, 0.3)))
        e, d = h + Vector((s * 0.335, -0.46, 0.10)), Vector((s * 0.80, -0.62, 0.22)).normalized()
        add("head", aim(ball((0, 0, 0), (0.135, 0.155, 0.07), "hoof", sides=14), e - d * 0.02, d), aim(ball((0, 0, 0), (0.098, 0.112, 0.07), "glow", sides=14), e + d * 0.018, d))
        add("head", lay(lock(0.34, 0.15, "face", 0.3, 0.6), e + Vector((-s * 0.10, -0.10, 0.18)), (s * 0.55, 0.62, -0.30), d + Vector((0, 0, 0.8))))  # a brow that lifts in the middle
        add("head", *[lay(lock(l, 0.17, "shag", 0.2, 0.5), h + Vector((s * 0.30, y, z)), (s * 0.25, 0.25, -1), (s, -0.2, 0)) for l, y, z in ((0.46, -0.30, -0.22), (0.40, -0.50, -0.34), (0.52, -0.08, -0.16))])
        ear = "ear_l" if s > 0 else "ear_r"
        at = Vector(J[ear][1])
        def leaf_(mat, w, l, lift):
            def fn(u, v):
                a = (u - 0.5) * 2
                q = math.sin(math.pi * min(1, v * 0.86 + 0.14)) ** 0.7 * w
                return at + Vector((s * l * v, 0.10 * v - 0.16 * (1 - a * a) * q / w * 0.6 - lift, -0.10 * v - 0.42 * v * v + a * q))
            return sheet(fn, 5, 8, mat, 0.035)
        add(ear, leaf_("face", 0.20, 0.92, 0), leaf_("muzzle", 0.13, 0.78, 0.045))
    add("head", fleece(h + Vector((0, 0.02, 0.30)), (0.46, 0.44, 0.34), 30, 0.21, 2200, lambda d: d.z > -0.35, 7, 0.032))
    for k in range(5):  # a fringe over the forehead
        add("head", lay(lock(0.36, 0.19, "wool", 0.25, 0.6), h + Vector(((k - 2) * 0.135, -0.34, 0.44)), ((k - 2) * 0.12, -0.80, -0.62), (0, -0.5, 0.9)))
    j = Vector(J["jaw"][1])
    add("jaw", skin([ball(j + Vector((0, -0.02, -0.12)), (0.20, 0.24, 0.10), "face"), ball(j + Vector((0, -0.34, -0.36)), (0.16, 0.20, 0.085), "muzzle")], 260, 0.03))
    add("jaw", *[lay(lock(0.40 - abs(k) * 0.05, 0.15, "shag", 0.1, 0.5), j + Vector((k * 0.08, -0.22, -0.32)), (k * 0.15, 0.1, -1), (0, -1, 0)) for k in (-1, 0, 1)])

    # --- legs: dark and slender under all that wool
    for s, n in ((1, "l"), (-1, "r")):
        for up, lo, ft, front in ((f"fore_{n}", f"cannon_{n}", f"hoof_{n}", True), (f"thigh_{n}", f"hock_{n}", f"heel_{n}", False)):
            a, k, z = (Vector(J[q][1]) for q in (up, lo, ft))
            add(up, skin([ball(a, (0.36, 0.40, 0.42), "shag"), tube([a, k], [0.32, 0.20], "shag", 12), ball(k, 0.19, "shag")], 260, 0.06))
            d = (k - a).normalized()
            for i in range(2):
                for m in range(9):
                    an = TAU * (m + 0.5 * i) / 9
                    o = Vector((math.cos(an), math.sin(an), 0))
                    add(up, lay(lock(0.55, 0.30, "shag", 0.12, 0.5), a + d * (0.10 + 0.36 * i) + o * (0.33 - 0.09 * i), d + o * 0.25, o))
            add(lo, skin([ball(k, 0.17, "face"), tube([k, z], [0.155, 0.115], "face", 12), ball(k.lerp(z, 0.96), 0.13, "face")], 220, 0.035))
            for m in range(8):  # feathered fetlocks
                an = TAU * m / 8
                o = Vector((math.cos(an), math.sin(an), 0))
                add(lo, lay(lock(0.34, 0.18, "shag", 0.1, 0.5), k.lerp(z, 0.62) + o * 0.11, (z - k).normalized() + o * 0.45, o))
            for t in (-1, 1):  # cloven
                add(ft, xf(prism([(-0.24, 0), (0.15, 0), (0.12, 0.26), (-0.10, 0.27)], 0.155, "hoof", 0.045, 2), (z.x + t * 0.088, z.y - 0.02, 0.0), (0, 0, 90 + t * 5)))
            add(ft, ball(z, (0.14, 0.15, 0.13), "face", sides=12))

    # --- what it carries: a red blanket, panniers, a bedroll, and the lantern everyone followed
    def drape(x0, x1, y0, y1, lift):
        def fn(u, v):
            a = math.radians(x0 + (x1 - x0) * u)
            y = y0 + (y1 - y0) * v
            w = 0.03 * math.sin(v * 19 + u * 7) * abs(math.sin(a))
            return Vector((math.sin(a) * (1.33 + lift + w), y, 2.42 + math.cos(a) * (1.27 - 0.10 * abs(v - 0.4) + lift)))
        return fn
    add("body", sheet(drape(-98, 98, -0.10, 0.86, 0.06), 26, 5, "cloth", 0.05), sheet(drape(-99, 99, -0.14, 0.02, 0.09), 26, 1, "trim", 0.04), sheet(drape(-99, 99, 0.76, 0.92, 0.09), 26, 1, "trim", 0.04))
    for s in (-1, 1):
        for i in range(7):
            y = -0.10 + i * 0.16
            add("body", ball((s * 1.41, y, 2.23), 0.05, "trim", sides=8), aim(cyl(0.022, 0.22, "trim", 6, 0, 1, r2=0.055), (s * 1.41, y, 2.20), (s * 0.05, 0, -1)))
        # pannier
        c = Vector((s * 1.52, 0.36, 2.02))
        add("body", xf(lathe([(0.02, 0), (0.30, 0.0), (0.36, 0.10), (0.40, 0.42), (0.43, 0.60), (0.39, 0.60), (0.35, 0.44), (0.02, 0.44)], "wicker", 18), c, (0, 0, 0), (0.78, 1.10, 1)))
        for z in (0.06, 0.30, 0.58):
            r = 0.36 + z * 0.12
            add("body", xf(arc(r - 0.02, r + 0.03, z, z + 0.05, 0, 360, "wood" if z > 0.5 else "wicker", 20, 0, 0.01), c, (0, 0, 0), (0.78, 1.10, 1)))
        for i in range(5):
            a = TAU * i / 5
            add("body", ball(c + Vector((math.cos(a) * 0.15, math.sin(a) * 0.24, 0.55)), 0.13, "snow" if i % 2 else "cloth", sides=10))
        add("body", tube([c + Vector((0, 0.1, 0.55)), c + Vector((-s * 0.04, 0.05, 0.66)), (s * 1.36, 0.38, 2.86), (s * 1.02, 0.38, 3.38)], 0.035, "trim", 7, subdiv=4))
    for x, m in ((-0.62, "cloth"), (0.62, "trim")):
        add("body", aim(ball((0, 0, 0), (0.17, 0.17, 0.03), m, sides=14), (x, 0.40, 3.86), (1 if x > 0 else -1, 0, 0)))
    add("body", aim(cyl(0.20, 1.24, "shag", 16, 0.05), (-0.62, 0.40, 3.86), (1, 0, 0)), *[aim(arc(0.19, 0.225, -0.05, 0.05, 0, 360, "cloth", 16, 0, 0.01), (x, 0.40, 3.86), (1, 0, 0)) for x in (-0.36, 0.36)])
    # the crook
    ck = [(0, -0.06, 3.50), (0, -0.20, 4.20), (0, -0.46, 4.92), (0, -1.02, 5.56), (0, -1.86, 5.86), (0, -2.54, 5.74), (0, -2.86, 5.36)]
    add("body", tube(ck, [0.085, 0.080, 0.075, 0.068, 0.060, 0.052, 0.042], "wood", 10, subdiv=5, wobble=0.25))
    for i, w in ((1, 0.11), (3, 0.095)):
        add("body", ring(ck[i], Vector(ck[i + 1]) - Vector(ck[i - 1]), 0.05, w, 0.14, "bronze", 16))
    add("body", *[icicle((0, y, z), l, 0.035) for y, z, l in ((-1.10, 5.52, 0.32), (-1.46, 5.68, 0.46), (-1.96, 5.76, 0.30), (-2.34, 5.70, 0.24))], ball((0, -1.70, 5.90), (0.08, 0.42, 0.06), "snow", sides=10))
    l = Vector(J["lantern"][1])
    add("lantern", tube([(0.09 * math.sin(TAU * i / 12), l.y, l.z + 0.10 + 0.10 * math.cos(TAU * i / 12)) for i in range(13)], 0.020, "bronze", 6, subdiv=1))
    add("lantern", lathe([(0.02, 0.04), (0.10, 0.02), (0.14, -0.05), (0.28, -0.14), (0.30, -0.18), (0.02, -0.18)], "bronze", 12, loc=l), lathe([(0.02, -0.66), (0.22, -0.66), (0.27, -0.62), (0.27, -0.57), (0.02, -0.56)], "bronze", 12, loc=l), ball(l + Vector((0, 0, -0.38)), (0.17, 0.17, 0.19), "glow", sides=14))
    for k in range(6):
        a = TAU * k / 6
        add("lantern", tube([l + Vector((math.cos(a) * 0.23, math.sin(a) * 0.23, -0.17)), l + Vector((math.cos(a) * 0.25, math.sin(a) * 0.25, -0.38)), l + Vector((math.cos(a) * 0.23, math.sin(a) * 0.23, -0.58))], 0.020, "bronze", 6, subdiv=2))

    # --- ice that grew over it while it wandered. One cluster breaks away with each part of the fight
    for name, lean_, n, big, sd in (("ice0", (0.7, -0.2, 1), 6, 1.15, 1), ("ice1", (-0.45, 0.35, 1), 7, 1.35, 2), ("ice2", (0.7, 0.5, 1), 5, 1.0, 3)):
        q, at, r2 = [], Vector(J[name][1]), random.Random(sd)
        for i in range(n):
            a, w = TAU * i / n + r2.uniform(-0.3, 0.3), (0 if i == 0 else 1)
            o = Vector((math.cos(a), math.sin(a), 0)) * w
            q.append(aim(crystal(big * (1 if i == 0 else r2.uniform(0.45, 0.8)), 0.17 * big * (1 if i == 0 else 0.75), "ice", 6), at + o * 0.20 - Vector((0, 0, 0.22)), Vector(lean_) + o * 0.55))
        q.append(skin([ball(at + Vector((0, 0, -0.08)), (0.40, 0.40, 0.18), "snow"), ball(at + Vector((0.2, 0.1, -0.10)), (0.28, 0.30, 0.15), "snow")], 160, 0.05))
        add(name, q)
    return P


if __name__ == "__main__":
    draft, prev = args()
    reset()
    mats()
    P = build()
    if prev:
        obs = [group(k, v) for k, v in P.items()]
        t = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in obs}
        print(sum(t.values()), "tris", t)
        preview("bellwether", obs, prev, cam=(8, 14, 11) if "--back" in sys.argv else (-9, -14, 10), look=(0, -0.4, 2.5), fov=30, res=(900, 900), spp=8)
    else:
        obs = []
        for i, (k, v) in enumerate(P.items()):  # spread out, so no part shades another in the bake
            for o in v:
                xf(o, tuple(-c for c in J[k][1]))
            obs.append(group(k, v, ((i % 7) * 7, (i // 7) * 7, 0)))
        bake("bellwether", obs, 2048, spp=8, emissive=True, draft=draft)
        with open(os.path.join(OUT, "bellwether.json"), "w") as f:
            json.dump({k: {"parent": p, "at": three(at)} for k, (p, at) in J.items()}, f, separators=(",", ":"))
