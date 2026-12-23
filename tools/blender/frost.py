"""Bellfrost: the great bell in its timber belfry, a wayfarers' cabin, log fences, woodpile and lantern post.
Snow is added by the game's material, so everything here is painted bare."""
import random

from kit import *


def mats():
    paint("bronze", dark="#54351f", mid="#93602e", light="#c98f48", edge="#ffdc9a", cavity="#2a1a1e", top="#6f8f7e",
          wear=0.85, wear_r=0.05, bump=0.18, ao_dist=0.5, scale=0.9, rough=0.40, metal=0.75, runs=0.55, run_col="#6b9484", scratches=0.15, strokes=0.25, pits=0.2)
    paint("timber", dark="#3d2a27", mid="#6b4a3a", light="#98704f", edge="#d0a67a", cavity="#1f1218", wear=0.7, wear_r=0.035,
          bump=0.6, ao_dist=0.4, scale=1.5, streak=(0.16, 1, 1), rough=0.88, strokes=0.25, cracks=0.3)
    paint("timber_up", dark="#38262a", mid="#62443a", light="#8d6850", edge="#c89e76", cavity="#1f1218", wear=0.7, wear_r=0.035,
          bump=0.6, ao_dist=0.4, scale=1.5, streak=(1, 1, 0.16), rough=0.88, strokes=0.25, cracks=0.3)
    paint("endgrain", dark="#8a6242", mid="#b98a5c", light="#dcb27e", edge="#f0d0a0", cavity="#3a2220", wear=0.4, bump=0.4, scale=3, rough=0.85, cracks=0.8)
    paint("shingle", dark="#3b333c", mid="#5b5058", light="#83737a", edge="#b7a6a0", cavity="#1c141d", wear=0.7, wear_r=0.02,
          bump=0.5, ao_dist=0.25, scale=1.8, rough=0.9, island=0.4, strokes=0.4)
    paint("stone", dark="#6d6470", mid="#978b8e", light="#bcaea6", edge="#e2d3c2", cavity="#2f2233", wear=0.8, wear_r=0.04, bump=0.5,
          ao_dist=0.5, cracks=0.6, rough=0.88, strokes=0.7, pits=0.6, island=0.16, chips=0.4, chip_col="#a3958f", runs=0.25, run_col="#5d484a")
    paint("iron", dark="#25232c", mid="#3d3a44", light="#5b5660", edge="#a59a98", cavity="#120e18",
          wear=0.7, wear_r=0.02, bump=0.15, ao_dist=0.3, scale=1.6, rough=0.5, metal=0.7, chips=0.5, chip_col="#7a4a34", runs=0.4, run_col="#6b3a26")
    paint("window", dark="#ff9a3c", mid="#ffb050", light="#ffd488", emit="#ff9d3e", bump=0, wear=0)
    paint("cloth", dark="#7a4a22", mid="#b9772c", light="#e0a548", edge="#f4cf86", cavity="#3a2018", wear=0.5, bump=0.3, scale=2, rough=0.95)


def beam(a, b, w, d, mat="timber", bevel=0.035, seed=0):
    """Hewn timber from a to b, slightly irregular so it reads as axe work."""
    a, b = Vector(a), Vector(b)
    L = (b - a).length
    r = random.Random(seed or int((a.x + b.z) * 977 + b.y * 131))
    o = chisel((L, w, d), mat, r.randrange(9999), 0, bevel=bevel, nicks=10)
    o.data.transform(Matrix.Translation((0, 0, -d / 2)))
    q = (b - a).to_track_quat("X", "Z")
    o.data.transform(Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4())
    return o


def bell():
    """3.2 m across the lip. Origin at the crown, hanging down."""
    prof = [(0.02, -0.02), (0.30, -0.02), (0.52, -0.08), (0.72, -0.22), (0.83, -0.44), (0.88, -0.8), (0.93, -1.25), (1.02, -1.7), (1.18, -2.1), (1.42, -2.42),
            (1.58, -2.62), (1.62, -2.78), (1.56, -2.86), (1.42, -2.80), (1.22, -2.45), (1.0, -2.0), (0.82, -1.4), (0.76, -0.8), (0.6, -0.4), (0.02, -0.3)]
    p = [lathe(prof, "bronze", 56)]
    for r, z, w in ((0.865, -0.60, 0.045), (0.885, -0.74, 0.03), (0.985, -1.55, 0.035), (1.02, -1.66, 0.05), (1.52, -2.52, 0.05), (1.44, -2.43, 0.03)):
        p.append(lathe([(r - 0.05, z - w), (r + 0.045, z - w * 0.7), (r + 0.045, z + w * 0.7), (r - 0.05, z + w)], "bronze", 56))
    # relief: a ring of eight-pointed stars above wheat ears
    for k in range(10):
        a = TAU * k / 10
        for t in range(4):
            o = xf(box((0.055, 0.06, 0.40 if t % 2 == 0 else 0.25), "bronze", 0.015, 1), (0, 0, -0.20 if t % 2 == 0 else -0.125))
            p.append(xf(xf(o, rot=(0, t * 45, 0)), (0.955 * math.sin(a), -0.955 * math.cos(a), -1.1), (3, 0, math.degrees(a))))
        b = a + TAU / 20
        for q in range(4):
            for s in (-1, 1):
                p.append(xf(xf(lathe([(0.004, -0.06), (0.03, -0.02), (0.026, 0.03), (0.004, 0.07)], "bronze", 6), rot=(0, s * 32, 0), loc=(s * 0.035, 0, q * 0.085)),
                            (1.215 * math.sin(b), -1.215 * math.cos(b), -2.1), (22, 0, math.degrees(b))))
    # crown loops and clapper
    for k in range(3):
        p.append(xf(tube([(-0.26, 0, -0.06), (-0.28, 0, 0.16), (0, 0, 0.34), (0.28, 0, 0.16), (0.26, 0, -0.06)], 0.075, "bronze", 10, subdiv=4), rot=(0, 0, k * 60)))
    p += [tube([(0, 0, -0.4), (0.03, 0, -2.5)], 0.06, "iron", 8, subdiv=2), xf(lathe([(0.02, -0.3), (0.2, -0.2), (0.24, 0), (0.16, 0.2), (0.05, 0.3)], "iron", 14), (0.03, 0, -2.65))]
    return p


def belfry():
    """Open frame of two A-shaped trestles and a headstock on a stone kerb. Opening faces the camera (-Y)."""
    H, W = 5.6, 2.65
    p = []
    for s in (-1, 1):
        x = s * W
        p += [chisel((1.0, 3.5, 0.7), "stone", 60 + s, 0, bevel=0.04, nicks=12, loc=(x, 0, -0.1)), chisel((0.8, 1.2, 0.5), "stone", 70 + s, 0, bevel=0.04, nicks=8, loc=(x, 0, 0.58))]
        p.append(beam((x, -1.45, 0.5), (x, -0.18, H), 0.42, 0.42))
        p.append(beam((x, 1.45, 0.5), (x, 0.18, H), 0.42, 0.42))
        p.append(beam((x, 0, 1.0), (x, 0, H - 0.2), 0.36, 0.36))
        p.append(beam((x, -1.25, 1.75), (x, 1.25, 1.75), 0.26, 0.3))
        p.append(beam((x, -0.75, 3.7), (x, 0.75, 3.7), 0.26, 0.3))
        p.append(beam((x, 0, 3.6), (x - s * 1.25, 0, H - 0.05), 0.26, 0.28))  # knee brace
        for y, z in ((-1.2, 1.62), (1.2, 1.62), (0, 1.6)):
            p.append(box((0.5, 0.5, 0.12), "iron", 0.015, 1, loc=(x, y * 0.97, z + 0.55)))
        p.append(chisel((0.75, 1.0, 0.5), "timber", 80 + s, 0, bevel=0.05, nicks=6, loc=(x, 0, H - 0.2)))
        p.append(box((0.16, 1.08, 0.56), "iron", 0.02, 1, loc=(x - s * 0.18, 0, H - 0.23)))
        # wheel side bracket for a lantern
        p.append(tube([(x + s * 0.2, -0.3, 4.2), (x + s * 0.75, -0.5, 4.35), (x + s * 0.95, -0.55, 4.1)], 0.045, "iron", 8, subdiv=5))
        p += lantern((x + s * 0.95, -0.55, 3.35))
    p.append(beam((-W - 0.75, 0, H + 0.55), (W + 0.75, 0, H + 0.55), 0.62, 0.66, bevel=0.06, seed=5))
    for x in (-0.55, 0, 0.55):
        p.append(box((0.13, 0.72, 0.76), "iron", 0.02, 1, loc=(x, 0, H + 0.17)))
    p.append(tube([(0, 0, H + 0.3), (0, 0, H - 0.2)], 0.12, "iron", 10, subdiv=1))
    # bell wheel and rope
    p.append(xf(arc(1.05, 1.22, -0.07, 0.07, 0, 360, "timber", 32, 0.01, 0.02), (W - 0.85, 0, H + 0.45), (0, 90, 0)))
    for k in range(3):
        a = math.radians(k * 60 + 10)
        p.append(beam((W - 0.85, -1.1 * math.cos(a), H + 0.45 - 1.1 * math.sin(a)), (W - 0.85, 1.1 * math.cos(a), H + 0.45 + 1.1 * math.sin(a)), 0.09, 0.09, seed=k + 3))
    p.append(tube([(W - 0.85, -1.22, H + 0.45), (W - 0.85, -1.24, 3.0), (W - 0.75, -1.2, 1.5), (W - 0.8, -1.22, 1.0)], 0.035, "cloth", 7, subdiv=5))
    return p


def lantern(at):
    x, y, z = at
    p = [cyl(0.17, 0.05, "iron", 6, 0.01, loc=(x, y, z)), cyl(0.125, 0.34, "window", 6, 0.01, loc=(x, y, z + 0.05)),
         cyl(0.2, 0.16, "iron", 6, 0.012, r2=0.05, loc=(x, y, z + 0.39)), tube([(x, y, z + 0.54), (x, y, z + 0.76)], 0.018, "iron", 6, subdiv=1)]
    for k in range(6):
        a = TAU * k / 6
        p.append(box((0.022, 0.022, 0.36), "iron", 0, loc=(x + 0.135 * math.cos(a), y + 0.135 * math.sin(a), z + 0.04)))
    return p


def cabin():
    """Log cabin 6 by 4.6 m, gable to the side so the long roof and the lit front face the camera."""
    L, D, H = 6.0, 4.6, 2.5
    r = random.Random(8)
    p = [chisel((L + 0.5, D + 0.5, 0.55), "stone", 3, 0, bevel=0.05, nicks=14, loc=(0, 0, -0.15))]
    n = 8
    for i in range(n):
        z = 0.52 + i * (H / n)
        rr = H / n * 0.56
        for y in (-D / 2, D / 2):
            if y < 0 and 0 < i < 6:  # gaps for door and windows
                spans = [(-L / 2 - 0.35, -2.25), (-1.05, 0.0), (1.25, L / 2 + 0.35)] if i >= 2 else [(-L / 2 - 0.35, 0.0), (1.25, L / 2 + 0.35)]
            elif y < 0 and i == 0:
                spans = [(-L / 2 - 0.35, 0.0), (1.25, L / 2 + 0.35)]
            else:
                spans = [(-L / 2 - 0.35, L / 2 + 0.35)]
            for a, b in spans:
                p.append(tube([(a - r.uniform(0, 0.12), y, z), ((a + b) / 2, y + r.uniform(-0.02, 0.02), z), (b + r.uniform(0, 0.12), y, z)], rr * r.uniform(0.94, 1.05), "timber", 10, subdiv=2))
                for e in (a - 0.06, b + 0.06):
                    if abs(e) > L / 2:
                        p.append(xf(cyl(rr * 0.96, 0.03, "endgrain", 10, 0.005), (e + (0.1 if e > 0 else -0.13), y, z), (0, 90, 0)))
        for x in (-L / 2, L / 2) if i < n - 1 else ():  # the topmost would poke through the roof
            p.append(tube([(x, -D / 2 - 0.3, z + rr), (x, D / 2 + 0.3, z + rr)], rr, "timber", 10, subdiv=1))
            p.append(xf(cyl(rr * 0.98, 0.03, "endgrain", 10, 0.005), (x, -D / 2 - 0.3, z + rr), (90, 0, 0)))
    top = 0.52 + H
    # gables
    for x in (-L / 2, L / 2):
        p.append(xf(prism([(-D / 2 - 0.1, 0), (D / 2 + 0.1, 0), (0, 2.0)], 0.25, "timber_up", 0.03), (x, 0, top - 0.05), (0, 0, 90)))
    # roof: overlapping split shingles over boards
    ang = math.atan2(2.05, D / 2 + 0.0)
    slope = math.hypot(2.05, D / 2) + 0.75
    for s in (-1, 1):
        base = Matrix.Translation((0, 0, top + 2.05)) @ Matrix.Rotation(-s * ang, 4, "X")
        q = [box((L + 1.5, slope, 0.12), "timber", 0.02, 1, loc=(0, s * slope / 2, -0.1))]
        rows = 9
        for i in range(rows):
            y = s * (slope - (i + 0.5) * slope / rows)
            x = -L / 2 - 0.8
            while x < L / 2 + 0.7:
                w = min(r.uniform(0.34, 0.62), L / 2 + 0.76 - x)
                if w < 0.12:
                    break
                q.append(box((w - 0.03, slope / rows * 1.45, 0.06), "shingle", 0.012, 1, loc=(x + w / 2, y, 0.03 + r.uniform(0, 0.025)), rot=(s * 5, 0, r.uniform(-1.5, 1.5))))
                x += w
        for o in q:
            o.data.transform(base)
        p += q
        p.append(beam((-L / 2 - 0.78, s * 0.05, top + 2.08), (-L / 2 - 0.78, s * slope * math.cos(ang), top + 2.08 - slope * math.sin(ang)), 0.12, 0.26, seed=30 + s))
        p.append(beam((L / 2 + 0.78, s * 0.05, top + 2.08), (L / 2 + 0.78, s * slope * math.cos(ang), top + 2.08 - slope * math.sin(ang)), 0.12, 0.26, seed=40 + s))
    p.append(tube([(-L / 2 - 0.9, 0, top + 2.16), (0, 0, top + 2.12), (L / 2 + 0.9, 0, top + 2.16)], 0.13, "timber", 9, subdiv=3))
    # chimney
    z = top - 0.2
    for i in range(6):
        p.append(chisel((1.0 - i * 0.03, 0.95 - i * 0.03, 0.55), "stone", 90 + i, 2, (0.9, 0.97), bevel=0.04, nicks=6, loc=(1.7 + r.uniform(-.03, .03), 0.9, z), rot=(0, 0, r.uniform(-4, 4))))
        z += 0.54
    p.append(chisel((1.2, 1.15, 0.22), "stone", 99, 0, bevel=0.03, nicks=6, loc=(1.7, 0.9, z)))
    # door with a lit pane, window with shutters
    y = -D / 2 - 0.02
    p += [box((1.25, 0.12, 2.0), "timber_up", 0.02, 1, loc=(0.625, y + 0.05, 0.4))]
    for k in range(4):
        p.append(box((0.28, 0.07, 1.86), "timber_up", 0.015, 1, loc=(0.18 + k * 0.295, y - 0.05, 0.45)))
    p += [box((1.2, 0.05, 0.1), "iron", 0.01, 1, loc=(0.62, y - 0.1, zz)) for zz in (0.8, 1.95)]
    p += [box((0.36, 0.06, 0.36), "window", 0.01, 1, loc=(0.62, y - 0.1, 1.4))]
    for a, b in (((-0.04, y - 0.05, 0.4), (-0.04, y - 0.05, 2.5)), ((1.29, y - 0.05, 0.4), (1.29, y - 0.05, 2.5)), ((-0.25, y - 0.05, 2.45), (1.5, y - 0.05, 2.45))):
        p.append(beam(a, b, 0.17, 0.17))
    p.append(box((1.2, 0.08, 1.3), "window", 0, loc=(-1.65, y + 0.02, 1.05)))
    for a, b in (((-2.3, y - 0.05, 1.0), (-1.0, y - 0.05, 1.0)), ((-2.3, y - 0.05, 2.35), (-1.0, y - 0.05, 2.35)), ((-2.25, y - 0.05, 1.0), (-2.25, y - 0.05, 2.35)), ((-1.05, y - 0.05, 1.0), (-1.05, y - 0.05, 2.35))):
        p.append(beam(a, b, 0.13, 0.13))
    p += [box((0.06, 0.08, 1.3), "timber", 0.01, 1, loc=(-1.65, y - 0.03, 1.05)), box((1.2, 0.08, 0.06), "timber", 0.01, 1, loc=(-1.65, y - 0.03, 1.7))]
    for s in (-1, 1):
        p.append(box((0.55, 0.06, 1.3), "cloth", 0.015, 1, loc=(-1.65 + s * 0.98, y - 0.12, 1.03)))
    # porch step, posts and lantern
    p.append(chisel((1.9, 0.9, 0.3), "stone", 45, 0, bevel=0.035, nicks=8, loc=(0.62, y - 0.55, -0.02)))
    p.append(tube([(1.75, y, 2.55), (1.8, y - 0.35, 2.6), (1.8, y - 0.42, 2.45)], 0.03, "iron", 7, subdiv=4))
    p += lantern((1.8, y - 0.42, 1.72))
    return p


def fence():
    """Three metres of split-rail fence, running along X."""
    p = []
    for x, h, t in ((-1.5, 1.15, 3), (1.5, 1.05, -4)):
        p.append(xf(tube([(0, 0, -0.4), (0.02, 0, h * 0.5), (0, 0.01, h)], [0.12, 0.11, 0.095], "timber_up", 9, subdiv=2), (x, 0, 0), (t, t * 0.6, 0)))
    for z, dz, y in ((0.38, 0.05, -0.1), (0.8, -0.07, 0.1)):
        p.append(tube([(-1.85, y, z), (0, y * 0.8 + 0.02, z + dz * 0.4), (1.85, y, z + dz)], [0.065, 0.08, 0.06], "timber", 8, subdiv=3, wobble=0.12, seed=int(z * 9)))
    return p


def fence_broken():
    p = [xf(tube([(0, 0, -0.4), (0.02, 0, 0.5), (0, 0.01, 1.05)], [0.12, 0.11, 0.1], "timber_up", 9, subdiv=2), (-1.5, 0, 0), (9, -7, 0))]
    p.append(tube([(-1.8, 0.1, 0.75), (-0.3, 0.12, 0.42), (1.1, 0.15, 0.05)], [0.07, 0.075, 0.05], "timber", 8, subdiv=3, wobble=0.12, seed=2))
    p.append(tube([(-0.9, -0.5, 0.06), (0.9, -0.2, 0.08)], [0.06, 0.07], "timber", 8, subdiv=3, wobble=0.12, seed=5))
    return p


def woodpile():
    r = random.Random(4)
    p = []
    for row in range(5):
        for k in range(8 - row % 2):
            rr = r.uniform(0.12, 0.155)
            x, z = -1.05 + k * 0.3 + (row % 2) * 0.15, 0.14 + row * 0.255
            y = r.uniform(-0.06, 0.06)
            p.append(xf(cyl(rr, 0.9, "timber_up", 8, 0.012, 1), (x, y + 0.45, z), (90, 0, 0)))
            p.append(xf(cyl(rr * 0.9, 0.02, "endgrain", 8, 0), (x, y - 0.44, z), (90, 0, 0)))
    p += [beam((-1.3, 0, -0.2), (-1.3, 0, 1.5), 0.12, 0.12), beam((1.3, 0, -0.2), (1.3, 0, 1.45), 0.12, 0.12)]
    p += [xf(cyl(0.34, 0.5, "timber_up", 12, 0.03), (2.0, -0.35, -0.05)), xf(cyl(0.31, 0.02, "endgrain", 12, 0), (2.0, -0.35, 0.445))]
    p += [tube([(2.0, -0.35, 0.45), (2.35, -0.2, 1.05)], 0.03, "timber", 7, subdiv=2), xf(box((0.3, 0.05, 0.16), "iron", 0.012, 1), (2.03, -0.34, 0.42), (0, -30, 24))]
    return p


def post():
    """Wayside lantern on a leaning timber post."""
    p = [chisel((0.62, 0.62, 0.3), "stone", 12, 3, (0.85, 0.95), bevel=0.04, nicks=6, loc=(0, 0, -0.08)),
         beam((0, 0, 0.05), (0.06, 0, 2.75), 0.2, 0.2, "timber_up", seed=3), beam((-0.18, 0, 2.55), (0.88, 0, 2.62), 0.13, 0.15, seed=9),
         beam((0.04, 0, 1.95), (0.5, 0, 2.55), 0.09, 0.09, seed=11), box((0.28, 0.28, 0.07), "iron", 0.01, 1, loc=(0.03, 0, 1.3))]
    return p + lantern((0.76, 0, 1.75))


def build():
    reset()
    mats()
    return [group("bell", bell(), (-9, 0, 4)), group("belfry", belfry(), (-2, 0, 0)), group("cabin", cabin(), (8, 1, 0)),
            group("fence", fence(), (-9, -6, 0)), group("fence_broken", fence_broken(), (-3, -7, 0)), group("woodpile", woodpile(), (3, -7, 0)), group("post", post(), (8, -7, 0))]


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    if prev:
        preview("frost", o, prev, cam=(0, -26, 20), look=(0, -1.5, 1.6), fov=46, res=(1280, 720), spp=8)
    else:
        bake("frost", o, 2048, spp=5, emissive=True, draft=draft, margin=0.002)
