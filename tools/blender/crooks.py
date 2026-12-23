"""The Lantern Sage's staves by kind and rarity, each with the lamp that hangs from it: public/models/crooks.glb, and one icon each in public/icons.

Kinds differ in outline: the crook is one big curl, the hoopstaff a branch bent round into a leaf with the lamp inside, the lamppost a street lamp someone took along.
Rarity follows weapons.py: plain wood and iron; bronze leaves, one stone and a lit groove; parted wood with stones hung between; a rising sun with wings.
A staff stands along +Z from the middle of the grip. Its lamp is an object of its own, `<staff>-lamp`, which hangs from its ring at the origin; HOOKS says where that goes
(src/classes/sage/lamp.ts has the same numbers).
Usage: crooks.py [--draft] [--preview=out.png] [--grey] [--icons] [name ...]
"""
from kit import *
import weapons as W

HOOKS = {"crook": (0.400, 0.0, 1.150), "hoopstaff": (0.0, 0.0, 1.475), "lamppost": (0.350, 0.0, 1.260)}
LAMP = {"crook": 1.34, "hoopstaff": 1.38, "lamppost": 1.62}  # size of the lamp
RARITIES = ("common", "magic", "rare", "legendary")
SHAFT = {"common": "wood", "magic": "wood", "rare": "ash", "legendary": "dusk"}
METAL = {"common": "black", "magic": "bronze", "rare": "gold", "legendary": "gold"}
WRAP = {"common": "leather", "magic": "blue", "rare": "violet", "legendary": "crimson"}


def mats():
    W.mats()
    wood = dict(wear=0.8, wear_r=0.012, ao_dist=0.07, scale=5, streak=(2, 2, 0.2))
    paint("wood", dark="#3c2419", mid="#704628", light="#a27042", edge="#dcae7c", cavity="#180c0a", bump=0.25, rough=0.7, **wood)
    paint("ash", dark="#7d6248", mid="#b0926c", light="#d8c096", edge="#fbeecb", cavity="#2c1a18", bump=0.18, rough=0.6, **wood)
    paint("dusk", dark="#2c1a22", mid="#4c2f34", light="#74504a", edge="#c08a68", cavity="#120a10", bump=0.18, rough=0.55, **wood)
    paint("cap", dark="#16304c", mid="#2a5272", light="#4d829e", edge="#b8dbe0", cavity="#0a1424", wear=1.0, wear_r=0.014, bump=0.08, ao_dist=0.08, scale=3.5, rough=0.45, metal=0.25, chips=0.3)


# ------------------------------------------------------------------ parts

def flat(pts, depth, mat, bevel=0.005):
    """A flat piece in the plane of the staff, corners (x, z) in either order."""
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) < 0:
        pts = pts[::-1]
    return prism(pts, depth, mat, bevel, 1)


def turned(pts, at, deg, size=1.0, flip=1):
    """Corners drawn around the origin and pointing up, put somewhere else and turned to the right by `deg`."""
    c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
    return [(at[0] + size * (x * flip * c + z * s), at[1] + size * (-x * flip * s + z * c)) for x, z in pts]


LEAF = [(0, -0.02), (0.050, 0.050), (0.046, 0.120), (0.004, 0.220), (-0.034, 0.130), (-0.034, 0.050)]
THORN = [(-0.024, -0.01), (0.026, -0.01), (0.034, 0.060), (0.074, 0.150), (0.004, 0.092)]


def leaf(at, deg, size, mat, depth=0.030, shape=LEAF, flip=1):
    return flat(turned(shape, at, deg, size, flip), depth, mat)


def bough(at, deg, size, flip=1):
    """One large leaf of a legendary staff: it grows out of the wood through a gilt sheath and carries a vein of light."""
    broad = [(-0.022, -0.05), (0.022, -0.05), (0.034, 0.05), (0.094, 0.15), (0.102, 0.25), (0.062, 0.36), (0.004, 0.47), (-0.030, 0.35), (-0.058, 0.24), (-0.052, 0.13), (-0.024, 0.05)]
    vein = [(-0.006, 0.06), (0.006, 0.06), (0.020, 0.20), (0.008, 0.38), (0.006, 0.20)]
    sheath = [(-0.040, -0.05), (0.040, -0.05), (0.050, 0.03), (0.020, 0.09), (0, 0.055), (-0.020, 0.09), (-0.044, 0.03)]
    return [leaf(at, deg, size, "pale", 0.034, broad, flip), leaf(at, deg, size, "core", 0.044, vein, flip), leaf(at, deg, size, "gold", 0.070, sheath, flip)]


def stone(at, w, h, depth=0.060, rim=None):
    x, z = at
    d = lambda w, h, t, m: flat([(x, z + h), (x + w, z), (x, z - h), (x - w, z)], t, m, 0.004)
    return [d(w, h, depth, "core")] + ([d(w * 1.55, h * 1.45, depth * 0.78, rim)] if rim else [])


def sun(at, size):
    """A plain disc of light with rays. No ring inside it: small, that looks like an eye."""
    x, z = at
    p = [lathe([(0.001, -0.040), (0.050 * size, -0.036), (0.082 * size, -0.018), (0.082 * size, 0.018), (0.050 * size, 0.036), (0.001, 0.040)], "core", 16, loc=(x, 0, z), rot=(90, 0, 0))]
    return p + [leaf((x + 0.078 * size * math.sin(TAU * i / 12), z + 0.078 * size * math.cos(TAU * i / 12)), 30 * i, size, "gold", 0.030, [(-0.021, 0), (0.021, 0), (0, 0.105 if i % 2 == 0 else 0.070)]) for i in range(12)]


def ring(z, r, mat, h=0.018, x=0.0):
    return lathe([(r * 0.7, -h * 1.5), (r, -h), (r, h), (r * 0.7, h * 1.5)], mat, 12, loc=(x, 0, z))


def shaft(kind, rarity, top):
    """The straight part up to `top`: thick enough to be a tool and not a stick, thicker toward the head."""
    k = {"crook": 1.0, "hoopstaff": 0.94, "lamppost": 1.22}[kind]
    m, metal = SHAFT[rarity], METAL[rarity]
    zs = [-1.0, -0.5, 0.0, 0.45, top - 0.12, top]
    p = [tube([(x, 0, z) for x, z in zip((0.0, 0.030, -0.004, 0.034, 0, 0) if kind == "lamppost" else (0, 0.016, -0.004, 0.014, 0, 0), zs)], [r * k for r in (0.041, 0.045, 0.039, 0.051, 0.060, 0.064)], m, 10, subdiv=4)]
    p += [lathe([(0.041 * k, -0.005), (0.052 * k, 0.0), (0.052 * k, 0.017), (0.041 * k, 0.023)], WRAP[rarity], 10, loc=(0, 0, -0.27 + 0.035 * i), rot=(8, 0, 0)) for i in range(12)]
    p += [ring(z, 0.060 * k, metal, 0.012) for z in (-0.295, 0.160)]
    # the foot: iron on the ground, heavier for the post
    f = 1.0 if kind != "lamppost" else 1.35
    p.append(lathe([(0.001, -1.075), (0.028 * f, -1.060), (0.046 * f, -1.000), (0.040 * f, -0.935), (0.050 * f, -0.915), (0.050 * f, -0.890), (0.030 * f, -0.870)], metal, 10, 0.003))
    if rarity == "legendary":
        p.append(flat([(-0.010, 0.26), (0, 0.22), (0.010, 0.26), (0.013, top - 0.30), (0, top - 0.22), (-0.013, top - 0.30)], 0.118 * k, "core", 0.003))
    if rarity == "magic":
        p.append(flat([(-0.009, 0.40), (0, 0.37), (0.009, 0.40), (0.009, 0.68), (0, 0.72), (-0.009, 0.68)], 0.106 * k, "glow", 0.003))
    return p


def lamp(kind, rarity):
    """Hangs from its ring at the origin: panes of light in a frame. Each kind has its own shape and each rarity its own roof."""
    k, metal = LAMP[kind], METAL[rarity]
    roof = {"common": "black", "magic": "cap", "rare": "violet", "legendary": "crimson"}[rarity]
    wide, tall, n = {"crook": (1.0, 1.0, 8), "hoopstaff": (1.0, 0.92, 8), "lamppost": (1.08, 0.98, 4)}[kind]
    turn = (0, 0, 45 if n == 4 else 22.5)
    c = -0.030 - 0.215 * tall
    at = lambda prof, mat, **q: lathe([(r * wide, c + z * tall) for r, z in prof], mat, n, rot=turn, **q)
    p = [tube([(0.032 * math.sin(TAU * i / 14), 0, -0.030 + 0.032 * math.cos(TAU * i / 14)) for i in range(15)], [0.0095] * 15, metal, 6, subdiv=1, cap=False)]
    p += [at([(0.001, 0.188), (0.020, 0.176), (0.030, 0.156), (0.046, 0.144), (0.120, 0.084), (0.130, 0.066), (0.088, 0.060)], roof, bevel=0.004), at([(0.118, 0.056), (0.134, 0.060), (0.134, 0.074), (0.118, 0.080)], metal),
          at([(0.001, -0.138), (0.050, -0.128), (0.104, -0.102), (0.104, -0.076), (0.001, -0.070)], metal, bevel=0.005), at([(0.001, -0.074), (0.072, -0.072), (0.086, 0.0), (0.076, 0.064), (0.001, 0.066)], "core")]
    posts = 4
    for i in range(posts):
        a = math.radians(45 + 90 * i)
        r_ = 1.0 if n == 4 else 1.02
        p.append(tube([Vector((r * wide * r_ * math.cos(a), r * wide * r_ * math.sin(a), c + z * tall)) for r, z in ((0.090, -0.084), (0.102, 0.0), (0.092, 0.072))], [0.011] * 3, metal, 5, subdiv=2))
    if rarity in ("rare", "legendary"):  # the roof's corners curl up
        for i in range(4):
            q = leaf((0.112 * wide, c + 0.060 * tall), 62, 0.36 if rarity == "rare" else 0.46, "gold", 0.020, THORN, -1)
            p.append(xf(q, rot=(0, 0, 45 + 90 * i)))
    if rarity != "common" and kind != "hoopstaff":  # a drop of light under the floor
        p.append(at([(0.001, -0.205), (0.018, -0.182), (0.022, -0.162), (0.010, -0.136)], "core"))
    for o in p:
        xf(o, scale=(k, k, k))
    return p


# ------------------------------------------------------------------ the crook: one big curl

S = 1.20
CURL = [(x * S, 1.10 + (z - 1.10) * S) for x, z in ((0.0, 0.94), (0.0, 1.12), (0.045, 1.31), (0.165, 1.415), (0.300, 1.385), (0.378, 1.275), (0.374, 1.180), (0.333, 1.142), (0.286, 1.172))]
THICK = [0.062, 0.066, 0.071, 0.071, 0.064, 0.052, 0.039, 0.028, 0.016]


def spot(i, out=0.0, mid=(0.205, 1.285)):
    """A place on the curl, `out` metres away from its middle, and which way is outward there (degrees to the right of up)."""
    j = min(len(CURL) - 2, int(i))
    f = i - j
    x, z = [CURL[j][n] * (1 - f) + CURL[j + 1][n] * f for n in (0, 1)]
    d = Vector((x - mid[0], z - mid[1])).normalized()
    return (x + d.x * out, z + d.y * out), math.degrees(math.atan2(d.x, d.y))


def crook(rarity):
    m, metal = SHAFT[rarity], METAL[rarity]
    p = shaft("crook", rarity, 0.94)
    if rarity == "rare":  # two strands part over the curl and meet again at its end
        for s, thin in ((1, 0.70), (-1, 0.58)):
            pts = []
            for i, (x, z) in enumerate(CURL):
                g = 0.044 * math.sin(math.pi * min(1, max(0, (i - 0.6) / 5.0)))
                (a, b), _ = spot(i, s * g)
                pts.append((a, 0, b))
            p.append(tube(pts, [r * thin for r in THICK], m, 9, subdiv=5))
        for i in (1.9, 3.0, 4.1):
            at, deg = spot(i)
            p += stone(at, 0.022, 0.034, 0.052)
            p.append(leaf(at, deg, 0.40, "gold", 0.018, [(-0.02, -0.12), (0.02, -0.12), (0.02, 0.12), (-0.02, 0.12)]))
    else:
        p.append(tube([(x, 0, z) for x, z in CURL], THICK, m, 10, subdiv=5))
    p += [ring(z, r, metal) for z, r in ((0.80, 0.070), (0.95, 0.080))]
    if rarity == "common":
        p.append(ring(0.875, 0.074, "leather", 0.030))
        at, deg = spot(5.0)
        p.append(leaf(at, deg + 90, 1.0, metal, 0.116, [(-0.066, -0.022), (0.066, -0.022), (0.066, 0.022), (-0.066, 0.022)]))  # an old crack, mended with iron
        p.append(leaf(spot(2.4)[0], spot(2.4)[1] + 90, 1.0, m, 0.060, [(-0.03, 0.02), (0.03, 0.02), (0.078, -0.020), (0.070, -0.036), (0.020, -0.03)]))  # where a twig was cut
    if rarity == "magic":
        for i, size, lean in ((1.35, 0.72, 34), (2.1, 0.90, 36), (3.0, 0.82, 40), (3.8, 0.66, 44)):
            at, deg = spot(i, 0.042)
            p.append(leaf(at, deg + lean, size, "bronze", 0.034))
        p += stone((0, 0.875), 0.024, 0.040, 0.150, "bronze")
    if rarity == "rare":
        for i, size in ((1.5, 0.80), (2.4, 1.0), (3.4, 0.92), (4.3, 0.70)):
            at, deg = spot(i, 0.058)
            p.append(leaf(at, deg + 26, size, "gold", 0.030, THORN))
        p += stone((0, 0.875), 0.028, 0.050, 0.158, "gold")
    if rarity == "legendary":  # one wing lies along the back of the curl, and the sun rises inside it
        for i, size, lean in ((0.75, 0.84, 40), (1.75, 0.96, 50), (2.85, 0.80, 60)):
            at, deg = spot(i, 0.040)
            p += bough(at, deg + lean, size)
        p += sun((0.200, 1.295), 0.86)
        p.append(ring(0.875, 0.075, "core", 0.010))
    return p


# ------------------------------------------------------------------ the hoopstaff: a branch bent round and tied to itself, the lamp inside

def hoop(s, wide=1.0, end=1.0):
    """One side of the loop, from the staff to where both meet at the top. `end` past 1 lets it run on beyond the knot."""
    P = [(0, 0.90), (0.080, 0.950), (0.222, 1.040), (0.282, 1.200), (0.246, 1.370), (0.122, 1.492), (0.004, 1.565)]
    P = [(x * wide, z) for x, z in P] + ([(-0.050, 1.635), (-0.066, 1.700)] if end > 1 else [])
    return [(s * x, 0.012 * s * (i > 4), z) for i, (x, z) in enumerate(P)]


def hoopstaff(rarity):
    m, metal = SHAFT[rarity], METAL[rarity]
    p = shaft("hoopstaff", rarity, 0.92)
    r = [0.062, 0.059, 0.055, 0.050, 0.045, 0.039, 0.033, 0.024, 0.012]
    for s in (1, -1):
        P = hoop(s, end=2 if s > 0 else 1)
        if rarity == "rare":  # two strands a side, stones between
            p += [tube(P, [q * 0.68 for q in r[:len(P)]], m, 8, subdiv=4), tube(hoop(s, 1.27), [q * 0.56 for q in r[:7]], m, 8, subdiv=4)]
            p += [o for x, z in ((0.268, 1.070), (0.322, 1.210), (0.280, 1.355)) for o in stone((s * x, z), 0.017, 0.036, 0.052)]
            p += [leaf((s * x, z), s * d, k, "gold", 0.030, THORN, s) for x, z, d, k in ((0.255, 1.01, 78, 0.66), (0.362, 1.16, 44, 0.86), (0.345, 1.31, 14, 0.80), (0.215, 1.46, -10, 0.62))]
        else:
            p.append(tube(P, r[:len(P)], m, 9, subdiv=5))
        if rarity == "magic":
            p += [leaf((s * x, z), s * d, k, "bronze", 0.034, flip=s) for x, z, d, k in ((0.220, 1.02, 84, 0.66), (0.305, 1.19, 46, 0.86), (0.278, 1.35, 12, 0.76))]
        if rarity == "legendary":
            for x, z, deg, k in ((0.205, 1.020, 76, 0.70), (0.312, 1.170, 42, 0.86), (0.280, 1.340, 12, 0.72)):
                p += bough((s * x, z), s * deg, k, s)
    knot = 1.545
    p += [xf(ring(0, 0.050, "leather" if rarity == "common" else metal, 0.013), loc=(0.006 * i, 0, knot + 0.030 * i), rot=(0, 10 * i, 0)) for i in (-1, 0, 1)]
    p.append(tube([(0.028 * math.sin(TAU * i / 12), 0, 1.500 + 0.028 * math.cos(TAU * i / 12)) for i in range(13)], [0.009] * 13, metal, 6, subdiv=1, cap=False))
    p += [ring(0.79, 0.070, metal), ring(0.90, 0.078, metal)]
    if rarity == "common":
        p += [ring(0.845, 0.072, "leather", 0.026), leaf((0.034, 0.62), 58, 0.5, m, 0.050, [(-0.05, -0.02), (0.05, -0.02), (0.036, 0.10), (-0.028, 0.10)]), leaf((0.285, 1.22), 40, 0.44, m, 0.040, [(-0.05, -0.02), (0.05, -0.02), (0.030, 0.12), (-0.026, 0.12)])]
    elif rarity != "legendary":
        p += stone((0, 0.845), 0.028, 0.046, 0.156, metal) + [leaf((-0.040, 1.655), -28, 0.5, metal, 0.024, flip=-1)]
    else:
        p += sun((0, 0.880), 0.80)
    return p


# ------------------------------------------------------------------ the lamppost: what stood by the road, carried on

def lamppost(rarity):
    m, metal = SHAFT[rarity], METAL[rarity]
    x1, z1 = HOOKS["lamppost"][0], HOOKS["lamppost"][2]
    p = shaft("lamppost", rarity, 1.36)
    # collars, the arm and what holds it up
    p += [ring(z, r, metal, h) for z, r, h in ((0.74, 0.084, 0.024), (0.99, 0.090, 0.024), (1.30, 0.098, 0.034))]
    arm = [(-0.200, 0, 1.300), (-0.235, 0, 1.355), (-0.190, 0, 1.385), (-0.130, 0, 1.345), (0, 0, 1.325), (x1 - 0.10, 0, 1.345), (x1, 0, 1.330), (x1 + 0.055, 0, 1.365), (x1 + 0.030, 0, 1.410)]
    p.append(tube(arm, [0.015, 0.026, 0.034, 0.042, 0.047, 0.044, 0.038, 0.028, 0.015], metal if rarity != "common" else "black", 8, subdiv=4))
    p.append(tube([(0.030, 0, 1.02), (0.110, 0, 1.09), (0.185, 0, 1.20), (0.200, 0, 1.325)], [0.031, 0.031, 0.028, 0.022], metal, 7, subdiv=4))
    p.append(tube([(x1 + 0.030 * math.sin(TAU * i / 12), 0, z1 + 0.030 + 0.030 * math.cos(TAU * i / 12)) for i in range(13)], [0.010] * 13, metal, 6, subdiv=1, cap=False))
    top = {"common": [(0.052, 1.36), (0.066, 1.38), (0.060, 1.42), (0.024, 1.47), (0.001, 1.48)]}.get(rarity, [(0.052, 1.36), (0.070, 1.38), (0.058, 1.42), (0.030, 1.44), (0.044, 1.48), (0.030, 1.52), (0.001, 1.56)])
    p.append(lathe(top, metal, 10, 0.004))
    if rarity == "common":
        p += [flat([(-0.082, 0.80), (0.074, 0.82), (0.070, 0.93), (-0.078, 0.92)], 0.150, m, 0.008)]  # a board that once named a road
        p += [cyl(0.014, 0.164, "iron", 8, 0.003, loc=(x, 0.082, 0.868), rot=(90, 0, 0)) for x in (-0.052, 0.046)]
    if rarity == "magic":
        p += stone((0, 0.865), 0.032, 0.054, 0.176, "bronze")
        p += [leaf((0.060, 1.06), 70, 0.72, "bronze", 0.034), leaf((-0.044, 1.10), -28, 0.90, "bronze", 0.034, flip=-1), leaf((-0.040, 0.94), -46, 0.74, "bronze", 0.034, flip=-1), leaf((0.120, 1.350), 24, 0.62, "bronze", 0.034), leaf((-0.110, 1.360), -22, 0.62, "bronze", 0.034, flip=-1)]
    if rarity == "rare":
        # a window in the post with stones in it
        p += [flat([(s * 0.034, 0.80), (s * 0.092, 0.88), (s * 0.092, 1.10), (s * 0.034, 1.20), (s * 0.034, 1.17), (s * 0.066, 1.08), (s * 0.066, 0.90), (s * 0.034, 0.84)], 0.060, m, 0.006) for s in (1, -1)]
        p += stone((0, 0.865), 0.030, 0.052, 0.180, "gold") + stone((0, 1.14), 0.024, 0.048, 0.172, "gold")
        p += [leaf((-0.085, 0.90), -40, 1.0, "gold", 0.034, THORN, -1), leaf((-0.085, 1.06), -28, 1.1, "gold", 0.034, THORN, -1), leaf((0.105, 1.355), 22, 0.9, "gold", 0.032, THORN), leaf((-0.105, 1.360), -20, 0.9, "gold", 0.032, THORN, -1), leaf((0.0, 1.50), 0, 0.9, "gold", 0.032, [(-0.03, 0), (0.03, 0), (0.018, 0.09), (0, 0.17), (-0.018, 0.09)])]
    if rarity == "legendary":
        p += sun((0, 1.555), 1.05)
        for x, z, deg, size in ((-0.070, 0.86, -58, 0.82), (-0.072, 1.03, -42, 0.94), (-0.066, 1.19, -24, 0.80)):
            p += bough((x, z), deg, size, -1)
    return p


STAVES = {f"{k}-{r}": (lambda k=k, r=r: globals()[k](r)) for k in HOOKS for r in RARITIES}


def slant(ob):
    """Corner to corner, the lamp's side up."""
    return Matrix.Rotation(math.radians(40), 4, "Y") @ Matrix.Rotation(math.radians(-14), 4, "Z") @ Matrix.Diagonal((1.45, 1.45, 1, 1))


if __name__ == "__main__":
    draft, prev = args()
    names = [n for n in STAVES if n in sys.argv[1:]] or list(STAVES)
    whole = prev or "--icons" in sys.argv
    reset()
    mats()
    objs = []
    for i, n in enumerate(names):
        kind, rarity = n.split("-")
        parts, light = STAVES[n](), lamp(kind, rarity)
        if whole:  # pictures show the lamp in its place
            objs.append(group(n, parts + [xf(o, loc=HOOKS[kind]) for o in light], (3 * i, 0, 0)))
        else:
            objs += [group(n, parts, (3 * i, 0, 0)), group(f"{n}-lamp", light, (3 * i, 3, 0))]
    for o in objs:
        o.data.validate()
        print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), "tris", flush=True)
    if prev:
        n = len(objs)
        if "--grey" in sys.argv:
            grey = bpy.data.materials.new("grey")
            grey.use_nodes = True
            grey.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.32, 0.32, 0.32, 1)
            for o in objs:
                for i in range(len(o.data.materials)):
                    o.data.materials[i] = grey
        for i, o in enumerate(objs):
            o.rotation_euler = (0, 0, math.radians(-12))
            o.location = ((i - (n - 1) / 2) * 1.0, 0, 1.08)
        root = prev.rsplit(".", 1)[0]
        w = 1.0 * n
        for tag, cam, look in (("front", (0, -9, 2.4), (0.08, 0, 1.33)), ("game", (0, -6.6, 7.6), (0.08, 0, 1.45))):
            d = (Vector(cam) - Vector(look)).length
            preview("crooks", objs, f"{root}_{tag}.png", cam=cam, look=look, fov=2 * math.degrees(math.atan((w / 2 + 0.55) / d)) if n > 2 else 2 * math.degrees(math.atan(1.45 / d)), res=(200 * n, 580) if n > 2 else (580 * 1, 580), spp=8)
    elif whole:
        W.icons(objs, slant)
    elif len(names) < len(STAVES):
        sys.exit("The atlas holds every staff: bake without names.")
    else:
        bake("crooks", objs, 1536, spp=10, emissive=True, margin=0.003, draft=draft)
