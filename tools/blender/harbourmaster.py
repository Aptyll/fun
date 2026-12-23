"""The Harbourmaster: boss of Golden Reach. The machine that moored the sky-ship, walking on six crab legs.

It has a captain's cap over two lamps, a winch drum on its back with a long chain, a boom that throws the anchor, a pincer for close work and two fans
that once held ships steady. The kit also has the chain's link and the mooring posts that stand round its ground.
Every moving part is its own rigid mesh, as in gatewarden.py: written in rest-pose space (Z up, facing -Y), joints go to harbourmaster.json.
Glowing paint is white: the game tints it.

Usage: python harbourmaster.py [--draft] [--preview=FILE.png [--back]]
"""
import json

import kit
from kit import *
from enemies import aim, ball, bolt
from gatewarden import axle, ring, three

_round = kit._finish
kit._finish = lambda bm, name, mat, bevel, segments, smooth=True: _round(bm, name, mat, bevel, 1, smooth)  # one cut per edge: this machine has a great many edges

UP = Vector((0, 0, 1))
J = {  # joint: (parent, position)
    "hull": (None, (0, 0, 1.40)), "drum": ("hull", (0, 0.28, 2.20)), "head": ("hull", (0, -1.02, 2.16)),
    "boom": ("hull", (-1.12, 0.10, 2.02)), "jib": ("boom", (-1.55, 0.55, 3.45)), "tip": ("jib", (-1.40, -1.10, 4.05)),
    "arm": ("hull", (1.18, -0.55, 1.72)), "fore": ("arm", (1.98, -0.72, 2.20)), "claw": ("fore", (1.62, -1.72, 1.62)), "thumb": ("claw", (1.44, -1.94, 1.66)),
    "fan0": ("hull", (0.86, 0.98, 2.05)), "fan1": ("hull", (-0.86, 0.98, 2.05)), "blade0": ("fan0", (0.86, 1.10, 2.62)), "blade1": ("fan1", (-0.86, 1.10, 2.62)),
    "sock": ("hull", (0, 1.02, 4.02)), "anchor": (None, (-1.40, -1.10, 3.86)),
}
LEGS = [(s, i) for s in (1, -1) for i in range(3)]
for k, (s, i) in enumerate(LEGS):
    J[f"thigh{k}"] = ("hull", (s * 1.10, -0.62 + 0.62 * i, 1.36))
    J[f"shin{k}"] = (f"thigh{k}", (s * 1.86, -1.02 + 1.02 * i, 2.02))
    J[f"foot{k}"] = (f"shin{k}", (s * 2.36, -1.42 + 1.42 * i, 0.12))


def mats():
    paint("teal", dark="#164450", mid="#24707c", light="#56aeb0", edge="#d2f0dc", cavity="#101f2c", top="#3c8c90", wear=0.95, wear_r=0.03, bump=0.13, ao_dist=0.35, scale=1.3, rough=0.48, metal=0.15,
          worn_metal=0.35, crisp_top=True, chips=0.8, chip_col="#7a4a34", scratches=0.35, runs=0.5, run_col="#8a5636", strokes=0.25)
    paint("oak", dark="#4e2e26", mid="#80503a", light="#b58058", edge="#e8c294", cavity="#26141c", wear=0.8, wear_r=0.025, bump=0.4, ao_dist=0.25, scale=1.7, streak=(0.5, 5, 5), rough=0.82, island=0.3, strokes=0.35)
    paint("iron", dark="#33384a", mid="#565d72", light="#848ca0", edge="#d2d6de", cavity="#1a1a28", wear=0.8, wear_r=0.025, bump=0.15, ao_dist=0.28, scale=1.8, rough=0.45, metal=0.45, chips=0.4,
          chip_col="#8a5a40", scratches=0.3, runs=0.3, run_col="#7a4a34")
    paint("brass", dark="#8a5a26", mid="#d09440", light="#f8cc70", edge="#ffeebc", cavity="#44202a", wear=0.8, wear_r=0.02, bump=0.1, ao_dist=0.2, scale=2.4, rough=0.36, metal=0.6)
    paint("cream", dark="#b8a48c", mid="#ecdcbe", light="#fff6e0", edge="#fffaf0", cavity="#54343c", wear=0.7, wear_r=0.02, bump=0.1, ao_dist=0.25, scale=1.9, rough=0.55, chips=0.6, chip_col="#7a5648",
          runs=0.3, run_col="#a07858")
    paint("rust", dark="#8a3a26", mid="#c8603a", light="#ee9660", edge="#ffdcb0", cavity="#3c1820", wear=0.85, wear_r=0.025, bump=0.12, ao_dist=0.3, scale=1.6, rough=0.5, chips=0.7, chip_col="#4a4450", scratches=0.3, strokes=0.2)
    paint("rope", dark="#9a7648", mid="#cba46c", light="#ecd09c", edge="#fff0cc", cavity="#4a3020", wear=0.4, wear_r=0.01, bump=0.35, ao_dist=0.12, scale=3, rough=0.95)
    paint("void", dark="#241a26", mid="#30222e", light="#3c2c38", cavity="#1a121a", wear=0, bump=0.05, rough=0.95)
    paint("glow", dark="#ffffff", mid="#ffffff", light="#ffffff", emit="#ffffff", bump=0, wear=0)


def hull_ring(z, w, front, back, n=26):
    """Outline of the tub at one height: a stubby tug's bow in front, square and round behind."""
    p = []
    for i in range(n):
        a = TAU * i / n
        c, s = math.cos(a), math.sin(a)
        x = math.copysign(abs(c) ** 0.62, c) * w
        y = -front * abs(s) ** 0.85 if s > 0 else back * abs(s) ** 0.6
        p.append((x, y, z))
    return p


def skin(rows, mat, cap=True):
    bm = bmesh.new()
    R = [[bm.verts.new(q) for q in r] for r in rows]
    n = len(R[0])
    for a, b in zip(R, R[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if cap:
        bm.faces.new(R[0][::-1])
        bm.faces.new(R[-1])
    return kit._finish(bm, "skin", mat, 0.012, 1)


def rail(z, w, f, b, r, mat, n=26):
    q = hull_ring(z, w, f, b, n)
    return tube(q + [q[0]], r, mat, 7, subdiv=2)


def link(mat="iron"):
    """One chain link along Z, 0.30 long."""
    q = [(0.065 * math.cos(TAU * i / 12), 0, 0.085 * math.copysign(1, math.sin(TAU * i / 12 + 1e-6)) * (abs(math.sin(TAU * i / 12)) ** 0.8) + (0.055 if math.sin(TAU * i / 12 + 1e-6) > 0 else -0.055)) for i in range(12)]
    return tube(q + [q[0]], 0.027, mat, 6, subdiv=1)


def anchor_at(p):
    x, y, z = p
    P = [tube([(x + 0.12 * math.cos(TAU * i / 14), y, z - 0.10 + 0.12 * math.sin(TAU * i / 14)) for i in range(15)], 0.034, "brass", 7, subdiv=1),
         xf(cyl(0.075, 1.22, "iron", 10, 0.015, r2=0.06), (x, y, z - 1.42)), ball((x, y, z - 0.24), 0.10, "brass", sides=12),
         tube([(x - 0.46, y, z - 0.40), (x + 0.46, y, z - 0.40)], 0.055, "oak", 9, subdiv=1), ball((x - 0.48, y, z - 0.40), 0.082, "brass", sides=10), ball((x + 0.48, y, z - 0.40), 0.082, "brass", sides=10)]
    P.append(tube([(x + 0.72 * math.cos(a), y, z - 0.80 + 0.72 * math.sin(a)) for a in [math.radians(200 + 140 * i / 10) for i in range(11)]], [0.03, 0.06, 0.08, 0.10, 0.115, 0.12, 0.115, 0.10, 0.08, 0.06, 0.03], "iron", 9, subdiv=1))
    for s in (-1, 1):  # broad flukes
        P.append(xf(prism([(-0.16, -0.06), (0.16, -0.06), (0.20, 0.12), (0, 0.42), (-0.20, 0.12)], 0.07, "rust", 0.014), (x + s * 0.64, y, z - 1.06), (0, s * 24, 90)))
    P += [xf(lathe([(0.02, -0.13), (0.11, -0.10), (0.13, 0), (0.10, 0.10), (0.02, 0.12)], "brass", 12), (x, y, z - 1.48))]
    return P


def fan(at, blade):
    """A lifting fan in a hoop, and its blades apart."""
    x, y, z = at
    bx, by, bz = blade
    d = Vector((0, 1, 0))
    P = [ring((bx, by, bz), d, 0.52, 0.62, 0.26, "teal", 28), ring((bx, by - 0.13, bz), d, 0.50, 0.65, 0.05, "brass", 28), ring((bx, by + 0.13, bz), d, 0.50, 0.65, 0.05, "brass", 28)]
    P += [xf(box((0.16, 0.18, 0.12), "iron", 0.02), (x, y, z - 0.04)), tube([(x, y, z), (x, y + 0.02, z + 0.06)], 0.07, "iron", 8, subdiv=1), aim(cyl(0.12, 0.34, "iron", 12, 0.02), (x, y - 0.17, z), d)]
    for k in range(3):
        a = TAU * k / 3 + math.pi / 2
        q = Vector((math.cos(a), 0, math.sin(a)))
        P.append(tube([Vector((bx, by + 0.12, bz)), Vector((bx, by + 0.12, bz)) + q * 0.55], 0.024, "iron", 6, subdiv=1))
    B = [aim(cyl(0.11, 0.18, "brass", 14, 0.03, r2=0.06), (bx, by - 0.02, bz), -d), aim(cyl(0.05, 0.03, "glow", 10, 0), (bx, by - 0.205, bz), -d)]
    for k in range(5):
        o = xf(prism([(-0.06, 0.08), (0.06, 0.08), (0.17, 0.44), (0.02, 0.49), (-0.12, 0.42)], 0.024, "cream" if k % 2 else "rust", 0.006), (0, 0, 0), (0, 0, 26))
        B.append(xf(o, (bx, by, bz), (0, 72 * k, 0)))
    return P, B


def pincer(c, thumb):
    """The great claw: a fixed lower jaw and a hinged thumb, both with worn teeth. It points along -Y."""
    c, t = Vector(c), Vector(thumb)
    P = [ball(c, (0.25, 0.25, 0.25), "iron", sides=16), ring(c + Vector((0, -0.10, 0)), (0, 1, 0), 0.10, 0.30, 0.12, "brass", 20)]
    out = [(0.06, 0.02), (0.36, -0.16), (0.50, -0.52), (0.44, -0.92), (0.22, -1.24), (0.04, -1.36), (0.10, -1.06), (0.12, -0.78), (0.05, -0.50), (-0.12, -0.34), (-0.22, -0.10)]
    P.append(xf(prism([(x, -y) for x, y in out], 0.34, "teal", 0.05), c + Vector((0, 0, 0)), (90, 0, 0)))
    P.append(xf(prism([(x * 0.86 + 0.05, -y * 0.9 + 0.06) for x, y in out[:6]] + [(0.26, 0.9), (0.30, 0.5), (0.16, 0.2)], 0.42, "cream", 0.03), c, (90, 0, 0)))
    for i in range(4):
        P.append(xf(prism([(0, -0.06), (-0.11, 0), (0, 0.06)], 0.2, "brass", 0.012), c + Vector((0.085 + 0.02 * (i % 2), -0.62 - 0.17 * i, 0)), (90, 0, 0)))
    P += [aim(cyl(0.12, 0.48, "brass", 14, 0.02), t - UP * 0.24, UP)]
    top = [(-0.10, 0.06), (0.10, -0.04), (0.06, -0.36), (0.04, -0.66), (0.12, -0.98), (0.10, -1.08), (-0.08, -0.92), (-0.20, -0.62), (-0.22, -0.26)]
    T = [xf(prism([(x, -y) for x, y in top], 0.24, "rust", 0.045), t, (90, 0, 0)), aim(cyl(0.16, 0.30, "iron", 14, 0.02), t - UP * 0.15, UP)]
    for i in range(3):
        T.append(xf(prism([(0, -0.05), (0.09, 0), (0, 0.05)], 0.16, "brass", 0.01), t + Vector((0.045, -0.44 - 0.17 * i, 0)), (90, 0, 0)))
    return P, T


def post():
    """Mooring post, 1.5 m, with a small lamp on top."""
    P = [lathe([(0.02, 0), (0.62, 0), (0.64, 0.06), (0.56, 0.14), (0.46, 0.18), (0.02, 0.19)], "iron", 20), lathe([(0.02, 0.12), (0.36, 0.13), (0.345, 0.6), (0.33, 1.12), (0.02, 1.13)], "oak", 12, 0.0)]
    P += [lathe([(0.02, 1.08), (0.38, 1.09), (0.43, 1.15), (0.43, 1.25), (0.34, 1.32), (0.20, 1.35), (0.02, 1.36)], "teal", 22), arc(0.40, 0.46, 1.16, 1.23, 0, 360, "brass", 22, 0.008, 0.01)]
    P += [arc(0.33, 0.385, z, z + 0.09, 0, 360, "iron", 20, 0.008, 0.01) for z in (0.24, 0.98)]
    P += [bolt((0.54 * math.cos(a), 0.54 * math.sin(a), 0.15), (0, 0, 1), 0.045) for a in [TAU * k / 6 for k in range(6)]]
    turns = [(0.395 * math.cos(TAU * k / 14), 0.395 * math.sin(TAU * k / 14), 0.46 + 0.082 * k / 14) for k in range(14 * 5)]
    P.append(tube(turns, 0.044, "rope", 7, subdiv=1))
    P.append(tube([turns[-1], (0.44, -0.16, 0.70), (0.50, -0.26, 0.36), (0.62, -0.30, 0.10), (0.86, -0.20, 0.05), (0.92, 0.10, 0.05)], 0.040, "rope", 7, subdiv=3))
    P.append(tube([(-0.62, 0, 0.98), (0.62, 0, 0.98)], 0.060, "iron", 9, subdiv=1))
    P += [ball((s * 0.64, 0, 0.98), 0.088, "brass", sides=12) for s in (-1, 1)]
    P += [ball((0, 0, 1.50), (0.16, 0.16, 0.18), "glow", sides=14), lathe([(0.02, 1.65), (0.15, 1.65), (0.10, 1.72), (0.02, 1.77)], "iron", 14)]
    P += [tube([(0.16 * c, 0.16 * s, 1.34), (0.19 * c, 0.19 * s, 1.50), (0.13 * c, 0.13 * s, 1.67)], 0.016, "brass", 5, subdiv=1) for c, s in ((1, 0), (0, 1), (-1, 0), (0, -1))]
    return P


def stump():
    """The hole and splinters a torn-out post leaves."""
    P = [lathe([(0.02, 0), (0.62, 0), (0.64, 0.05), (0.52, 0.10), (0.40, 0.06), (0.02, 0.05)], "iron", 20)]
    r = random.Random(4)
    for k in range(9):
        a = TAU * k / 9
        P.append(xf(prism([(-0.09, 0), (0.09, 0), (0.05, r.uniform(0.12, 0.34)), (-0.04, r.uniform(0.10, 0.30))], 0.08, "oak", 0.008), (0.26 * math.cos(a), 0.26 * math.sin(a), 0.03), (0, 0, math.degrees(a) + 90)))
    return P


def build():
    P = {k: [] for k in J}
    add = lambda k, *o: P[k].extend(o)

    # --- hull: oak planking under a teal iron gunwale, like a little tug without a sea
    rows = [(0.86, 0.45, 0.55, 0.45), (0.98, 0.78, 0.86, 0.74), (1.20, 1.02, 1.12, 0.92), (1.46, 1.12, 1.26, 1.00)]
    for a, b in zip(rows, rows[1:]):  # each strake overlaps the one below
        add("hull", skin([hull_ring(a[0], a[1] - 0.05, a[2] - 0.05, a[3] - 0.05), hull_ring(a[0], *a[1:]), hull_ring(b[0] + 0.02, b[1] + 0.035, b[2] + 0.035, b[3] + 0.035), hull_ring(b[0] + 0.02, b[1] - 0.05, b[2] - 0.05, b[3] - 0.05)], "oak"))
    add("hull", skin([hull_ring(1.44, 1.16, 1.32, 1.04), hull_ring(1.50, 1.22, 1.40, 1.10), hull_ring(1.74, 1.24, 1.44, 1.12), hull_ring(1.82, 1.16, 1.34, 1.04), hull_ring(1.80, 0.9, 1.0, 0.8)], "teal"))
    add("hull", rail(1.50, 1.235, 1.415, 1.115, 0.045, "brass"), rail(1.80, 1.20, 1.39, 1.08, 0.055, "brass"), rail(0.92, 0.66, 0.74, 0.62, 0.05, "iron"))
    add("hull", tube([(0, -1.46, 1.84), (0, -1.40, 1.44), (0, -1.16, 1.10), (0, -0.78, 0.90), (0, 0, 0.80), (0, 0.6, 0.90)], [0.09, 0.09, 0.08, 0.07, 0.07, 0.05], "iron", 8, subdiv=3))
    for s in (-1, 1):  # rope fenders over the side, and portholes
        for y in (-0.31, 0.31):
            add("hull", tube([(s * 1.24, y, 1.80), (s * 1.31, y, 1.70), (s * 1.31, y, 1.62)], 0.022, "rope", 6, subdiv=2), xf(lathe([(0.02, -0.17), (0.09, -0.15), (0.125, -0.05), (0.125, 0.05), (0.09, 0.15), (0.02, 0.17)], "rope", 12), (s * 1.31, y, 1.46)))
        add("hull", aim(cyl(0.11, 0.05, "brass", 16, 0.012), (s * 0.72, 0.98, 1.62), (0, 1, 0)), aim(cyl(0.075, 0.06, "glow", 14, 0), (s * 0.72, 0.985, 1.62), (0, 1, 0)))
        for k in range(5):
            add("hull", bolt((s * 1.245, -0.72 + 0.36 * k, 1.66), (s, 0, 0), 0.034))
    # deck and the cheeks that carry the drum
    add("hull", xf(box((1.7, 1.5, 0.08), "oak", 0.02), (0, 0.1, 1.76)))
    for s in (-1, 1):
        add("hull", xf(prism([(-0.62, 0), (0.62, 0), (0.42, 0.52), (0.20, 0.74), (-0.20, 0.74), (-0.42, 0.52)], 0.13, "teal", 0.03), (s * 0.74, 0.28, 1.80), (0, 0, 90)))
        add("hull", aim(cyl(0.21, 0.09, "brass", 18, 0.02), (s * 0.80, 0.28, 2.20), (s, 0, 0)), aim(cyl(0.10, 0.12, "iron", 6, 0.015), (s * 0.84, 0.28, 2.20), (s, 0, 0)))
        for a in (45, 135, 225, 315):
            add("hull", bolt((s * 0.81, 0.28 + 0.31 * math.cos(math.radians(a)), 2.14 + 0.26 * math.sin(math.radians(a))), (s, 0, 0), 0.036))
    # mast for the windsock, and a horn
    add("hull", tube([(0, 0.98, 1.78), (0, 1.0, 2.9), (0, 1.02, 4.06)], [0.055, 0.045, 0.030], "oak", 8, subdiv=2), ball((0, 1.02, 4.10), 0.06, "brass", sides=10), *[ring((0, 1.0, z), UP, 0.03, 0.075, 0.07, "brass", 12) for z in (2.0, 2.9, 3.6)])
    for s in (-1, 1):
        add("hull", tube([(s * 0.04, 1.02, 3.6), (s * 0.70, 0.62, 2.60)], 0.011, "iron", 5, subdiv=1))

    # --- drum wound with chain, gear teeth on its rims
    c = Vector(J["drum"][1])
    x = Vector((1, 0, 0))
    add("drum", aim(cyl(0.30, 1.30, "iron", 18, 0.02), c - x * 0.65, x))
    for s in (-1, 1):
        add("drum", ring(c + x * s * 0.58, x, 0.10, 0.60, 0.09, "rust", 28), ring(c + x * s * 0.58, x, 0.50, 0.63, 0.12, "brass", 28))
        for k in range(16):
            a = TAU * k / 16
            add("drum", aim(box((0.10, 0.10, 0.10), "brass", 0.018), c + x * s * 0.58 + Vector((0, math.cos(a), math.sin(a))) * 0.60, (0, math.cos(a), math.sin(a))))
        for k in range(6):
            a = TAU * k / 6
            add("drum", aim(cyl(0.05, 0.02, "void", 10, 0), c + x * s * 0.625 + Vector((0, math.cos(a), math.sin(a))) * 0.32, (s, 0, 0)))
    for k in range(8):  # coils: links read from their bumps
        r = 0.42 + 0.02 * (k % 2)
        n = 60
        w = -0.46 + 0.92 * k / 7
        q = [(c.x + w + 0.03 * math.sin(i * math.pi), c.y + r * math.cos(TAU * i / n), c.z + r * math.sin(TAU * i / n)) for i in range(n + 1)]
        add("drum", tube(q, [0.050 + 0.016 * (i % 2) for i in range(n + 1)], "iron", 6, subdiv=1))
    for k in range(6):  # light shows between the coils
        a = TAU * k / 6
        add("drum", aim(box((0.96, 0.05, 0.02), "glow", 0), c + Vector((0, math.cos(a), math.sin(a))) * 0.375, (0, math.cos(a), math.sin(a))))

    # --- head: two harbour lamps for eyes under a captain's cap
    h = Vector(J["head"][1])
    add("head", xf(lathe([(0.02, -0.26), (0.34, -0.26), (0.50, -0.16), (0.56, 0.02), (0.54, 0.22), (0.02, 0.24)], "cream", 26), h, (0, 0, 0), (1.12, 0.80, 1)))
    add("head", tube([h + Vector((0, 0.10, -0.2)), h + Vector((0, 0.30, -0.32))], 0.2, "iron", 10, subdiv=1))
    for s in (-1, 1):
        e = h + Vector((s * 0.29, -0.46, 0.0))
        d = Vector((s * 0.20, -1, 0.42)).normalized()
        add("head", aim(cyl(0.24, 0.30, "iron", 20, 0.02), e - d * 0.28, d), ring(e, d, 0.17, 0.275, 0.16, "brass", 24), aim(cyl(0.19, 0.05, "glow", 22, 0.012), e, d), ring(e + d * 0.07, d, 0.20, 0.245, 0.06, "iron", 24))
        add("head", tube([e + d * 0.085 + Vector((-0.20, 0, 0.0)), e + d * 0.085 + Vector((0.20, 0, 0.0))], 0.013, "iron", 5, subdiv=1))
    # whiskers of rope, like a drooping moustache
    for s in (-1, 1):
        for k in range(3):
            add("head", tube([h + Vector((s * 0.03, -0.56, -0.20 - 0.015 * k)), h + Vector((s * (0.20 + 0.03 * k), -0.66, -0.22 - 0.05 * k)), h + Vector((s * (0.38 + 0.03 * k), -0.58, -0.32 - 0.07 * k)), h + Vector((s * (0.47 + 0.02 * k), -0.48, -0.28 - 0.09 * k))], [0.055, 0.06, 0.045, 0.012], "rope", 8, subdiv=3))
    add("head", ball(h + Vector((0, -0.66, -0.14)), 0.09, "brass", sides=12))
    # the cap: band, badge, peak and a puffed crown. Pushed well back, or it hides the lamps from the camera
    cap = []
    cap += [xf(lathe([(0.02, 0.20), (0.57, 0.20), (0.585, 0.26), (0.58, 0.38), (0.02, 0.39)], "brass", 28), h, (0, 0, 0), (1.12, 0.84, 1))]
    cap += [xf(lathe([(0.02, 0.36), (0.57, 0.36), (0.68, 0.46), (0.72, 0.55), (0.66, 0.63), (0.46, 0.67), (0.02, 0.68)], "teal", 30), h + Vector((0, 0.04, 0)), (-7, 0, 0), (1.14, 0.90, 1))]
    peak = []
    for r, z in ((0.50, 0.25), (0.62, 0.26), (0.73, 0.24), (0.79, 0.20)):
        peak.append([(h.x + 1.10 * r * math.sin(math.radians(a)) * (1 if r < 0.6 else 0.98), h.y - 0.84 * r * math.cos(math.radians(a)), h.z + z) for a in range(-66, 67, 12)])
    bm = bmesh.new()
    R = [[bm.verts.new(q) for q in r] for r in peak]
    for a, b in zip(R, R[1:]):
        for i in range(len(a) - 1):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    o = kit._finish(bm, "peak", "iron", 0, 1)
    m = o.modifiers.new("t", "SOLIDIFY")
    m.thickness = 0.045
    apply(o)
    cap += [o, tube(peak[-1], 0.028, "brass", 6, subdiv=1)]
    b = h + Vector((0, -0.52, 0.45))
    cap += [ring(b, (0, -1, 0.15), 0.07, 0.115, 0.05, "brass", 16), tube([b + Vector((0, -0.05, 0.09)), b + Vector((0, -0.05, -0.08))], 0.018, "brass", 6, subdiv=1), tube([b + Vector((x_, -0.05, z_)) for x_, z_ in ((-0.07, -0.01), (-0.045, -0.07), (0, -0.09), (0.045, -0.07), (0.07, -0.01))], 0.018, "brass", 6, subdiv=2)]
    lean = Matrix.Translation(h + Vector((0, 0.16, 0.0))) @ Matrix.Rotation(math.radians(-20), 4, "X") @ Matrix.Scale(0.90, 4) @ Matrix.Translation(-h)
    for o in cap:
        o.data.transform(lean)
    add("head", *cap)

    # --- legs: teal shells over iron, brass spikes
    for k, (s, i) in enumerate(LEGS):
        hip, knee, foot = (Vector(J[f"{n}{k}"][1]) for n in ("thigh", "shin", "foot"))
        d = Vector((knee.x - hip.x, knee.y - hip.y, 0)).normalized()
        t = d.cross(UP)
        u, v = knee - hip, foot - knee
        add("hull", aim(box((0.34, 0.36, 0.16), "iron", 0.03), hip - d * 0.12, d))
        add(f"thigh{k}", *axle(hip, t, 0.16, 0.40), aim(cyl(0.11, u.length, "iron", 12, 0.015), hip, u))
        shell = lathe([(0.10, 0.10), (0.20, 0.14), (0.235, 0.34), (0.22, 0.62), (0.16, 0.84), (0.09, 0.88)], "teal", 14)
        add(f"thigh{k}", aim(shell, hip, u, 0, (0.86, 1, 1)), ring(hip + u * 0.30, u, 0.12, 0.225, 0.06, "brass", 16), ring(hip + u * 0.68, u, 0.12, 0.225, 0.05, "brass", 16))
        add(f"shin{k}", *axle(knee, t, 0.19, 0.36), ball(knee + d * 0.06 + UP * 0.07, (0.20, 0.20, 0.16), "cream", sides=14))
        add(f"shin{k}", aim(lathe([(0.08, 0.02), (0.17, 0.10), (0.20, 0.40), (0.165, 0.90), (0.11, 1.30), (0.09, 1.34)], "teal", 14), knee, v, 0, (0.82, 1, 1)))
        for q, r in ((0.10, 0.185), (0.34, 0.19), (0.66, 0.135)):
            add(f"shin{k}", ring(knee + v * q, v, 0.08, r, 0.05, "brass", 16))
        add(f"shin{k}", aim(cyl(0.085, v.length * 0.34, "iron", 12, 0.01, r2=0.065), knee + v * 0.64, v))
        for w in (-1, 1):  # sinews of cable
            add(f"shin{k}", tube([knee + t * w * 0.16 + v * 0.04, knee + t * w * 0.17 + v * 0.45, knee + t * w * 0.07 + v * 0.95], 0.017, "iron", 5))
        f = foot - UP * foot.z
        add(f"foot{k}", ball(foot + UP * 0.02, 0.12, "iron", sides=12), xf(lathe([(0.02, 0.0), (0.13, 0.0), (0.17, 0.03), (0.16, 0.08), (0.09, 0.15), (0.02, 0.16)], "brass", 14), f))
        for a in (0, 120, 240):
            q = Matrix.Rotation(math.radians(a), 3, "Z") @ d
            add(f"foot{k}", tube([f + q * 0.08 + UP * 0.09, f + q * 0.20 + UP * 0.07, f + q * 0.28], [0.045, 0.04, 0.012], "brass", 6, subdiv=2))

    # --- boom: two lattice beams, sheaves, and the anchor that hangs from them
    a, b, c = (Vector(J[k][1]) for k in ("boom", "jib", "tip"))
    add("hull", xf(box((0.50, 0.56, 0.16), "iron", 0.04), (-1.10, 0.10, 1.80)))
    for p, q, n, w0, w1, m in ((a, b, "boom", 0.17, 0.13, "rust"), (b, c, "jib", 0.14, 0.09, "rust")):
        d = q - p
        t = Vector((1, 0, 0))
        t = (t - d.normalized() * t.dot(d.normalized())).normalized()
        o = d.cross(t).normalized()
        add(n, *axle(p, t, 0.19, 0.50))
        for s1 in (-1, 1):
            for s2 in (-1, 1):
                add(n, tube([p + t * s1 * w0 + o * s2 * w0, q + t * s1 * w1 + o * s2 * w1], 0.034, m, 7, subdiv=1))
        steps = 5
        for i in range(steps):  # zigzag bracing
            for s1 in (-1, 1):
                f0, f1 = (i + 0.1) / steps, (i + 0.9) / steps
                w = lambda f: w0 + (w1 - w0) * f
                z = 1 if i % 2 else -1
                add(n, tube([p + d * f0 + t * s1 * w(f0) - o * z * w(f0), p + d * f1 + t * s1 * w(f1) + o * z * w(f1)], 0.018, "iron", 5, subdiv=1), tube([p + d * f0 + o * s1 * w(f0) - t * z * w(f0), p + d * f1 + o * s1 * w(f1) + t * z * w(f1)], 0.018, "iron", 5, subdiv=1))
        for f in (0.16, 0.92):
            r = w0 + (w1 - w0) * f + 0.05
            add(n, aim(box((r * 2, r * 2, 0.09), "teal", 0.02), p + d * f, d))
    add("tip", *axle(c, (1, 0, 0), 0.10, 0.34), ring(c, (1, 0, 0), 0.06, 0.24, 0.10, "brass", 24), ring(c + Vector((0.07, 0, 0)), (1, 0, 0), 0.05, 0.28, 0.04, "iron", 24), ring(c - Vector((0.07, 0, 0)), (1, 0, 0), 0.05, 0.28, 0.04, "iron", 24))
    add("anchor", *anchor_at(J["anchor"][1]))

    # --- pincer arm
    a, b, c = (Vector(J[k][1]) for k in ("arm", "fore", "claw"))
    for p, q, n, r in ((a, b, "arm", 0.13), (b, c, "fore", 0.12)):
        d = q - p
        t = d.cross(UP).normalized()
        add(n, *axle(p, t, 0.20, 0.44), aim(cyl(r, d.length, "iron", 12, 0.02), p, d), aim(lathe([(0.10, 0.16), (0.21, 0.22), (0.23, d.length * 0.5), (0.18, d.length * 0.82), (0.10, d.length * 0.86)], "teal", 14), p, d), ring(p + d * 0.5, d, 0.12, 0.25, 0.07, "brass", 18))
    claw, thumb = pincer(J["claw"][1], J["thumb"][1])
    add("claw", *claw)
    add("thumb", *thumb)

    # --- fans and windsock
    for k in (0, 1):
        f, bl = fan(J[f"fan{k}"][1], J[f"blade{k}"][1])
        add(f"fan{k}", *f)
        add(f"blade{k}", *bl)
    x, y, z = J["sock"][1]
    for k in range(5):  # striped, tapering, blown out along -Y
        r0, r1 = 0.20 - 0.022 * k, 0.20 - 0.022 * (k + 1)
        y0, y1 = 0.10 + 0.24 * k, 0.10 + 0.24 * (k + 1)
        o = lathe([(r0, y0), (r1, y1 + 0.004), (r1 - 0.02, y1), (r0 - 0.02, y0)], "rust" if k % 2 == 0 else "cream", 14)
        add("sock", aim(o, (x, y, z - 0.10 - 0.012 * k * k), (0, -1, -0.03 * k)))
    add("sock", ring((x, y - 0.10, z - 0.10), (0, 1, 0), 0.18, 0.215, 0.04, "brass", 18), tube([(x, y, z), (x, y - 0.10, z + 0.09)], 0.014, "brass", 5, subdiv=1), tube([(x, y, z - 0.2), (x, y - 0.10, z - 0.29)], 0.014, "brass", 5, subdiv=1))
    return P


if __name__ == "__main__":
    draft, prev = args()
    reset()
    mats()
    P = build()
    extra = {"link": [link()], "post": post(), "stump": stump()}
    if prev:
        for i, k in enumerate(("post", "stump")):
            for o in extra[k]:
                xf(o, (3.6, -1.6 + 1.8 * i, 0))
        obs = [group(k, v) for k, v in {**P, "post": extra["post"], "stump": extra["stump"]}.items()]
        print({o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in obs}, sum(len(p.vertices) - 2 for o in obs for p in o.data.polygons), "tris")
        preview("harbourmaster", obs, prev, cam=(6, 14, 11) if "--back" in sys.argv else (-4, -14, 11), look=(0, 0, 1.7), fov=30, res=(1000, 850), spp=8)
    else:
        obs = []
        for i, (k, v) in enumerate([*P.items(), *extra.items()]):  # spread out, so no part shades another in the bake
            for o in v:
                xf(o, tuple(-c for c in J[k][1]) if k in J else (0, 0, 0))
            obs.append(group(k, v, ((i % 7) * 7, (i // 7) * 7, 0)))
        bake("harbourmaster", obs, 2048, spp=8, emissive=True, draft=draft)
        with open(os.path.join(OUT, "harbourmaster.json"), "w") as f:
            json.dump({k: {"parent": p, "at": three(at)} for k, (p, at) in J.items()}, f, separators=(",", ":"))
