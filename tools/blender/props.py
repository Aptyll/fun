"""Things to break, open and ring: crates, barrels, pots, loose rubble, chests, bells and signal lanterns,
and the parts of the puzzles that belong to one map: moonflowers and light-turning crystals.

Fronts face -Y here, which is +Z (towards the camera) in the game. Lids and bells have their origin where they turn.
The numbers the game needs to put lids and bells in place are in src/props/models.ts.
"""
import random

import kit
from kit import *


def mats():
    paint("wood", dark="#5a3d33", mid="#8a6147", light="#b98a5e", edge="#e8c08a", cavity="#26141c",
          wear=0.8, wear_r=0.02, bump=0.35, ao_dist=0.22, scale=2.2, streak=(0.35, 3.0, 3.0), island=0.34, scratches=0.3, pits=0.3, rough=0.82)
    paint("stave", dark="#54362d", mid="#7f5540", light="#ab7a52", edge="#e0b680", cavity="#26141c",
          wear=0.8, wear_r=0.02, bump=0.35, ao_dist=0.22, scale=2.2, streak=(3.0, 3.0, 0.35), island=0.34, scratches=0.3, rough=0.82)
    paint("chestwood", dark="#4a1f26", mid="#7a3432", light="#a85642", edge="#e8a878", cavity="#1e0e18",
          wear=0.8, wear_r=0.02, bump=0.3, ao_dist=0.22, scale=2.2, streak=(0.35, 3.0, 3.0), island=0.3, scratches=0.35, rough=0.7)
    paint("iron", dark="#2b2932", mid="#46424e", light="#6a6470", edge="#b8aca6", cavity="#120e18",
          wear=0.8, wear_r=0.018, bump=0.15, ao_dist=0.15, scale=3, rough=0.5, metal=0.6, chips=0.5, chip_col="#7a4a34")
    paint("brass", dark="#744a20", mid="#bd8438", light="#ecbc62", edge="#ffe9b0", cavity="#2c1420",
          wear=0.8, wear_r=0.018, bump=0.12, ao_dist=0.15, scale=3, rough=0.38, metal=0.75)
    paint("red", dark="#6a2a2e", mid="#a8463f", light="#cc7060", edge="#f0bda2", cavity="#2c1020",
          wear=0.85, wear_r=0.02, bump=0.12, ao_dist=0.25, scale=2, rough=0.5, metal=0.1, chips=0.8, chip_col="#3a3238", chip_metal=0.5, scratches=0.35)
    paint("ceramic", dark="#8d8494", mid="#c8c0c6", light="#efe8e2", edge="#fff6ea", cavity="#41324c",
          wear=0.6, wear_r=0.018, bump=0.1, ao_dist=0.2, scale=2, rough=0.45, chips=0.6, chip_col="#6a5c66", runs=0.4, run_col="#7a5648")
    # glazed clay: teal stands apart from the orange world, so pots read as something to hit
    paint("glaze", dark="#1f5560", mid="#33838a", light="#69b8b0", edge="#e6d2b0", cavity="#14202c",
          wear=0.7, wear_r=0.02, bump=0.1, ao_dist=0.2, scale=2.4, rough=0.36, chips=0.55, chip_col="#b06a48", runs=0.5, run_col="#a4d2c4")
    paint("clay", dark="#8a4a38", mid="#b8704e", light="#dca07a", edge="#f4d0a8", cavity="#381a20",
          wear=0.7, wear_r=0.02, bump=0.25, ao_dist=0.2, scale=2.6, rough=0.85, pits=0.4)
    paint("loose", dark="#75666c", mid="#a4938e", light="#cdbba8", edge="#f0dfc6", cavity="#291c2c", top="#9a5a30", crisp_top=True,
          wear=0.9, wear_r=0.035, bump=0.55, ao_dist=0.4, scale=1.5, cracks=1.0, strokes=0.6, pits=0.5, rough=0.88, island=0.2)
    paint("inside", dark="#241318", mid="#38202a", light="#4c2e34", cavity="#140a10", wear=0, bump=0.1, rough=0.9)
    paint("hoard", dark="#ffb03c", mid="#ffc860", light="#ffe6a0", emit="#ffb648", bump=0, wear=0)
    paint("blue", dark="#58a8ff", mid="#7cc4ff", light="#c0e8ff", emit="#62b4ff", bump=0, wear=0)
    paint("flame", dark="#ff8a30", mid="#ffa040", light="#ffd080", emit="#ff962c", bump=0, wear=0)
    # moonflowers: pale blue petals, dark glossy leaves. No pink, which belongs to enemies
    paint("bloom", dark="#8fa8e8", mid="#ccd8ff", light="#f6f8ff", edge="#ffffff", cavity="#5a6cc0", wear=0.3, wear_r=0.01, bump=0.06, ao_dist=0.1, scale=4, rough=0.5)
    paint("frond", dark="#1f4a4a", mid="#36786a", light="#6cb08c", edge="#b4dcb0", cavity="#122c34", wear=0.4, wear_r=0.01, bump=0.12, ao_dist=0.12, scale=4, rough=0.55)
    paint("glass", dark="#2f9cae", mid="#74dcd8", light="#d0fff2", edge="#ffffff", cavity="#2c5ca4", wear=1.0, wear_r=0.014, bump=0.05, ao_dist=0.14, scale=2, rough=0.14)


def b(size, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.014, taper=1.0):
    return box(size, mat, bevel, 1, taper, loc, rot)


def crate(r):
    s, p = 0.94, []
    p.append(b((s - 0.16, s - 0.16, s - 0.14), "inside", (0, 0, 0.05), bevel=0))
    for k in range(4):  # planks on four sides, then a lid
        x = (k - 1.5) * 0.2
        for a in range(4):
            c, n = [(0, -1), (1, 0), (0, 1), (-1, 0)][a]
            o = s / 2 - 0.055 + r.uniform(-0.006, 0.01)
            p.append(b((0.188, 0.04, s - 0.1), "stave", (c * o - n * x, n * o + c * x, 0.05), (0, 0, a * 90 + r.uniform(-1.2, 1.2))))
        p.append(b((s - 0.08, 0.19, 0.04), "wood", (0, x, s - 0.075 + r.uniform(0, 0.012)), (0, r.uniform(-1, 1), r.uniform(-1.5, 1.5))))
    e = s / 2 - 0.035
    for x in (-e, e):
        for y in (-e, e):
            p.append(b((0.1, 0.1, s), "stave", (x, y, 0)))
    for z in (0, s - 0.09):
        for q in (-e, e):
            p.append(b((s - 0.13, 0.09, 0.09), "wood", (0, q, z)))
            p.append(b((s - 0.13, 0.09, 0.09), "wood", (q, 0, z), (0, 0, 90)))
    for a in range(4):  # one brace a side, and iron corners
        p.append(xf(b((1.0, 0.04, 0.09), "wood", (0, -e - 0.012, s / 2 - 0.045), (0, 41, 0)), rot=(0, 0, a * 90)))
        for z in (0.0, s - 0.15):
            p.append(xf(b((0.15, 0.15, 0.15), "iron", (e - 0.012, e - 0.012, z), bevel=0.02), rot=(0, 0, a * 90)))
    return p


def barrel(r):
    p, n = [], 12
    prof = [(0.33, 0.0), (0.40, 0.28), (0.42, 0.5), (0.40, 0.72), (0.33, 1.0)]
    for k in range(n):  # staves bulge, each a hair different
        q = r.uniform(-0.007, 0.007)
        bm = bmesh.new()
        a0, a1 = TAU * (k + 0.03) / n, TAU * (k + 0.97) / n
        rows = [[bm.verts.new((rad * math.cos(a), rad * math.sin(a), z)) for a, rad in
                 ((a0, R + q), (a1, R + q), (a1, R - 0.06), (a0, R - 0.06))] for R, z in prof]
        for u, v in zip(rows, rows[1:]):
            for i in range(4):
                bm.faces.new((u[i], u[(i + 1) % 4], v[(i + 1) % 4], v[i]))
        bm.faces.new(rows[0][::-1])
        bm.faces.new(rows[-1])
        p.append(finish(bm, "stave"))
    p.append(cyl(0.31, 0.04, "wood", 12, 0, loc=(0, 0, 0.93)))
    for z, R in ((0.1, 0.365), (0.32, 0.412), (0.62, 0.417), (0.84, 0.375)):
        p.append(arc(R - 0.02, R + 0.016, z, z + 0.065, 0, 360, "iron", 16, 0, 0))
    p.append(cyl(0.045, 0.06, "brass", 8, 0.01, 1, loc=(0.1, 0.05, 0.95)))
    return p


def finish(bm, mat):
    return kit._finish(bm, "part", mat, 0.01, 1)


def pot_tall():
    body = [(0.15, 0), (0.17, 0.03), (0.26, 0.16), (0.32, 0.34), (0.315, 0.46)]
    neck = [(0.315, 0.46), (0.27, 0.58), (0.17, 0.68), (0.14, 0.76), (0.15, 0.81), (0.2, 0.85), (0.2, 0.875), (0.14, 0.88), (0.115, 0.80), (0.11, 0.70)]
    p = [lathe(body, "clay", 18), lathe(neck, "glaze", 18)]
    p.append(arc(0.30, 0.328, 0.43, 0.475, 0, 360, "ceramic", 18, 0.005, 0))
    for s in (-1, 1):
        p.append(tube([(s * 0.15, 0, 0.78), (s * 0.29, 0, 0.77), (s * 0.31, 0, 0.62), (s * 0.255, 0, 0.56)], 0.026, "glaze", 6, subdiv=2))
    return p


def pot_wide():
    prof = [(0.2, 0), (0.22, 0.025), (0.36, 0.14), (0.41, 0.28), (0.38, 0.41), (0.29, 0.49), (0.27, 0.53), (0.32, 0.565), (0.32, 0.595), (0.25, 0.6), (0.22, 0.52)]
    return [lathe(prof[:4], "clay", 20), lathe(prof[3:], "glaze", 20), arc(0.395, 0.42, 0.255, 0.3, 0, 360, "ceramic", 20, 0.005, 0)]


def rubble(r):
    p = [chisel((0.95, 0.8, 0.85), "loose", 11, 12, bevel=0.03, nicks=5)]
    for k in range(6):
        a = k / 6 * TAU + 0.3
        s = r.uniform(0.38, 0.62)
        p.append(chisel((s, s * 0.85, s * 0.8), "loose", 20 + k, 9, bevel=0.025, loc=(0.55 * math.cos(a), 0.5 * math.sin(a), -0.04), rot=(r.uniform(-14, 14), r.uniform(-14, 14), r.uniform(0, 360))))
    p.append(chisel((0.5, 0.46, 0.38), "loose", 31, 9, bevel=0.025, loc=(0.08, -0.05, 0.72), rot=(9, -12, 25)))
    return p


def box_shell(w, d, h, wall, mat, lining):
    """Open box: floor, four walls and a dark lining."""
    p = [b((w, d, 0.07), mat, (0, 0, 0.05))]
    for s in (-1, 1):
        p.append(b((w, wall, h - 0.05), mat, (0, s * (d - wall) / 2, 0.05)))
        p.append(b((wall, d - 2 * wall, h - 0.05), mat, (s * (w - wall) / 2, 0, 0.05)))
        p.append(b((w - 2 * wall, 0.01, h - 0.08), lining, (0, s * (d / 2 - wall - 0.006), 0.06), bevel=0))
        p.append(b((0.01, d - 2 * wall, h - 0.08), lining, (s * (w / 2 - wall - 0.006), 0, 0.06), bevel=0))
    return p


def coins(w, d, z, r, n=26):
    """What glows inside: a low mound with a few coins and cut stones on it."""
    p = [xf(lathe([(0.5, 0), (0.42, 0.09), (0.22, 0.17), (0.02, 0.2)], "hoard", 12), (0, 0, z), scale=(w * 0.96, d * 0.92, 0.75))]
    for _ in range(n):
        x, y = r.uniform(-0.4, 0.4) * w, r.uniform(-0.36, 0.36) * d
        lift = 0.15 * (1 - min(1, (2 * x / w) ** 2 + (2 * y / d) ** 2) ** 0.5)
        p.append(cyl(0.045, 0.016, "brass", 8, 0, loc=(x, y, z + lift + 0.005), rot=(r.uniform(-35, 35), r.uniform(-35, 35), 0)))
    return p


def chest(r):
    """A traveller's chest: dark planks, broad brass bands, a big lock. The lid is low so it never reads as a barrel lying down."""
    w, d, h, R = 1.40, 0.90, 0.56, 0.45
    base = box_shell(w, d, h, 0.06, "chestwood", "inside")
    for s in (-1, 1):
        for y in (-1, 1):
            base.append(b((0.11, 0.11, h + 0.01), "brass", (s * (w / 2 - 0.035), y * (d / 2 - 0.035), 0.03), bevel=0.016))
            base.append(b((0.15, 0.15, 0.09), "iron", (s * (w / 2 - 0.04), y * (d / 2 - 0.04), 0), bevel=0.02))
        base.append(b((0.09, 0.022, h - 0.03), "brass", (s * 0.33, -d / 2 - 0.008, 0.05)))
        base.append(tube([(s * (w / 2 + 0.02), -0.13, 0.36), (s * (w / 2 + 0.09), -0.1, 0.27), (s * (w / 2 + 0.09), 0.1, 0.27), (s * (w / 2 + 0.02), 0.13, 0.36)], 0.02, "brass", 6, subdiv=2))
        for z in (0.12, 0.42):
            base.append(cyl(0.024, 0.02, "brass", 6, 0, loc=(s * 0.33, -d / 2 - 0.018, z), rot=(90, 0, 0)))
    for z in (0.215, 0.38):  # gaps between the planks
        base.append(b((w - 0.16, 0.006, 0.014), "inside", (0, -d / 2 - 0.001, z), bevel=0))
    base.append(b((0.27, 0.04, 0.24), "ceramic", (0, -d / 2 - 0.012, 0.3), bevel=0.02))
    base.append(b((0.035, 0.012, 0.085), "inside", (0, -d / 2 - 0.034, 0.335), bevel=0.004))
    # the lid is half a barrel lying along x, hinged at the back: swept round z, then laid down with its round side up
    lid, n = [], 7
    for k in range(n):
        a = k * 180 / n
        lid.append(arc(R - 0.05, R + r.uniform(-0.004, 0.006), -w / 2 + 0.02, w / 2 - 0.02, a + 0.7, a + 180 / n - 0.7, "chestwood", 2, 0, 0.008))
    for x, wide in ((-w / 2 + 0.05, 0.13), (-0.33, 0.11), (0.33, 0.11), (w / 2 - 0.05, 0.13)):
        lid.append(arc(R - 0.02, R + 0.022, x - wide / 2, x + wide / 2, 0, 180, "brass", 7, 0, 0.008))
    for s in (-1, 1):  # end boards
        x = s * (w / 2 - 0.07)
        lid.append(arc(0.0001, R - 0.03, x - 0.02, x + 0.02, 0, 180, "wood", 7, 0, 0))
    lid = [xf(xf(o, rot=(0, 90, 0)), rot=(90, 0, 0)) for o in lid]
    for o in lid:
        xf(o, scale=(1, 1, 0.66))
    lid += [b((w + 0.02, 0.05, 0.07), "brass", (0, s * (R - 0.012), -0.012), bevel=0.012) for s in (-1, 1)]
    lid.append(b((0.17, 0.06, 0.19), "brass", (0, -R - 0.02, -0.08), bevel=0.018))
    return base, [xf(o, (0, -d / 2, 0)) for o in lid], coins(w - 0.13, d - 0.13, 0.13, r)


def coffer(r):
    """A machine-age strongbox: red enamel, pale corners, a blue lamp in the lock."""
    w, d, h = 1.55, 0.95, 0.62
    base = box_shell(w, d, h, 0.08, "red", "inside")
    base.append(b((w + 0.1, d + 0.1, 0.09), "iron", (0, 0, 0), bevel=0.025))
    base += [b((w + 0.05, 0.05, 0.07), "brass", (0, s * (d / 2), h - 0.07), bevel=0.014) for s in (-1, 1)]
    base += [b((0.05, d, 0.07), "brass", (s * (w / 2), 0, h - 0.07), bevel=0.014) for s in (-1, 1)]
    for s in (-1, 1):
        for y in (-1, 1):
            base.append(b((0.19, 0.19, h - 0.1), "ceramic", (s * (w / 2 - 0.055), y * (d / 2 - 0.055), 0.03), bevel=0.03))
        base.append(b((0.3, 0.03, 0.24), "iron", (s * 0.42, -d / 2 - 0.004, 0.2), bevel=0.012))
        for k in range(3):
            base.append(b((0.24, 0.02, 0.025), "inside", (s * 0.42, -d / 2 - 0.018, 0.25 + k * 0.06), bevel=0))
        base.append(tube([(s * (w / 2 + 0.02), -0.2, 0.4), (s * (w / 2 + 0.12), -0.17, 0.4), (s * (w / 2 + 0.12), 0.17, 0.4), (s * (w / 2 + 0.02), 0.2, 0.4)], 0.03, "iron", 8, subdiv=2))
    base.append(cyl(0.15, 0.06, "brass", 16, 0.015, 1, loc=(0, -d / 2 + 0.01, 0.37), rot=(90, 0, 0)))
    base.append(cyl(0.085, 0.03, "blue", 12, 0.01, 1, loc=(0, -d / 2 - 0.045, 0.37), rot=(90, 0, 0)))
    prof = [(-d / 2, 0), (-d / 2, 0.13), (-d / 2 + 0.17, 0.31), (d / 2 - 0.17, 0.31), (d / 2, 0.13), (d / 2, 0)]
    q = 0.07
    under = [(d / 2 - q, 0), (d / 2 - q, 0.10), (d / 2 - 0.2, 0.24), (-d / 2 + 0.2, 0.24), (-d / 2 + q, 0.10), (-d / 2 + q, 0)]
    lid = [prism(prof + under, w - 0.1, "red", 0.016, 1, rot=(0, 0, 90))]
    for s in (-1, 1):  # pale end caps and a brass keel
        grow = [(y * 1.03, z * 1.05) for y, z in prof]
        lid.append(prism(grow, 0.13, "ceramic", 0.02, 1, loc=(s * (w / 2 - 0.04), 0, 0), rot=(0, 0, 90)))
        lid.append(b((w - 0.3, 0.05, 0.035), "brass", (0, s * 0.16, 0.3), bevel=0.01))
        lid.append(b((0.1, 0.5, 0.03), "iron", (s * 0.4, 0, 0.302), bevel=0.01))
    lid.append(b((0.3, 0.05, 0.13), "brass", (0, -d / 2 - 0.01, 0.0), bevel=0.018))
    return base, [xf(o, (0, -d / 2, 0)) for o in lid], coins(w - 0.17, d - 0.17, 0.2, r, 34)


def bell():
    """A tuned signal bell on a crook. Origin of the bell is where it hangs."""
    post = [cyl(0.27, 0.12, "iron", 10, 0.03, 1), cyl(0.17, 0.12, "red", 10, 0.02, 1, loc=(0, 0, 0.12)),
            tube([(0, 0, 0.2), (0, 0, 1.0), (0, 0, 1.65), (0.1, 0, 1.92), (0.36, 0, 2.0), (0.52, 0, 1.92)], [0.075, 0.062, 0.055, 0.05, 0.042, 0.035], "iron", 8, subdiv=3),
            cyl(0.095, 0.09, "brass", 10, 0.015, 1, loc=(0, 0, 0.62)), cyl(0.09, 0.09, "brass", 10, 0.015, 1, loc=(0, 0, 1.5)),
            tube([(0, 0, 1.25), (0.2, 0, 1.45), (0.27, 0, 1.75), (0.28, 0, 1.97)], 0.025, "red", 6, subdiv=3)]
    out = [(0.05, 0), (0.12, -0.02), (0.165, -0.09), (0.185, -0.22), (0.21, -0.36), (0.275, -0.47), (0.29, -0.51), (0.25, -0.51), (0.18, -0.37), (0.15, -0.2), (0.1, -0.1)]
    ring = [tube([(-0.03, 0, -0.02), (-0.035, 0, 0.05), (0, 0, 0.085), (0.035, 0, 0.05), (0.03, 0, -0.02)], 0.014, "iron", 6, subdiv=2)]
    body = lathe(out, "brass", 20)
    band = arc(0.2, 0.216, -0.35, -0.315, 0, 360, "red", 20, 0, 0)
    clap = [tube([(0, 0, -0.1), (0, 0, -0.45)], 0.014, "iron", 6, subdiv=1), lathe([(0.02, -0.56), (0.055, -0.53), (0.055, -0.49), (0.02, -0.46)], "iron", 8)]
    return post, [body, band] + ring + clap


def signal():
    """A low road lantern. Struck, it catches light: the game swaps the dark core for the burning one."""
    p = [cyl(0.3, 0.1, "iron", 8, 0.025, 1), cyl(0.2, 0.1, "red", 8, 0.02, 1, loc=(0, 0, 0.1)), cyl(0.085, 0.62, "iron", 8, 0.01, 1, loc=(0, 0, 0.2)),
         cyl(0.12, 0.08, "brass", 8, 0.015, 1, loc=(0, 0, 0.5)), cyl(0.13, 0.07, "iron", 8, 0.01, 1, r2=0.25, loc=(0, 0, 0.8)), cyl(0.27, 0.06, "red", 8, 0.015, 1, loc=(0, 0, 0.87))]
    for k in range(4):
        a = TAU * k / 4 + TAU / 8
        p.append(b((0.035, 0.035, 0.42), "iron", (0.21 * math.cos(a), 0.21 * math.sin(a), 0.92), (0, 0, 45), 0.006))
    p += [cyl(0.29, 0.06, "red", 8, 0.015, 1, loc=(0, 0, 1.33)), cyl(0.27, 0.16, "iron", 8, 0.015, 1, r2=0.07, loc=(0, 0, 1.39)), cyl(0.05, 0.08, "brass", 8, 0.012, 1, loc=(0, 0, 1.54))]
    wick = [cyl(0.05, 0.12, "iron", 6, 0, loc=(0, 0, 0.93))]
    return p + wick, [lathe([(0.03, 0.96), (0.13, 1.02), (0.14, 1.1), (0.08, 1.22), (0.015, 1.31)], "flame", 8)]


def blade(length, wide, curl, mat, cup=0.18, rows=4):
    """A leaf or petal standing on its root at the origin, its face toward -Y, curling outward toward the tip."""
    bm, grid = bmesh.new(), []
    for i in range(rows + 1):
        t = i / rows
        w = wide * (math.sin(math.pi * min(1, t * 0.86 + 0.1)) ** 0.75) * (1 if t < 1 else 0.12)
        y, z = -curl * t ** 2.4, length * (t - 0.12 * t ** 3)
        grid.append([[bm.verts.new((x * w, y - cup * w * abs(x) ** 1.6 + d, z)) for x in (-1, -0.5, 0, 0.5, 1)] for d in (0, 0.012)])
    for (a0, b0), (a1, b1) in zip(grid, grid[1:]):
        for k in range(4):
            bm.faces.new((a0[k], a0[k + 1], a1[k + 1], a1[k]))
            bm.faces.new((b0[k + 1], b0[k], b1[k], b1[k + 1]))
        bm.faces.new((b0[0], a0[0], a1[0], b1[0]))
        bm.faces.new((a0[4], b0[4], b1[4], a1[4]))
    for (a, c), up in ((grid[0], 0), (grid[-1], 1)):
        for k in range(4):
            q = (a[k], a[k + 1], c[k + 1], c[k])
            bm.faces.new(q if up else q[::-1])
    return kit._finish(bm, "part", mat, 0, 1)


def moonflower():
    """Stem and leaves with a glowing heart, and one petal that the game sets round it twice. The flower sits 0.62 up."""
    stem = [tube([(0.05, 0.03, -0.05), (-0.03, 0.02, 0.25), (0, 0, 0.6)], [0.05, 0.04, 0.045], "frond", 6, subdiv=2),
            lathe([(0.03, 0.54), (0.10, 0.58), (0.12, 0.63), (0.07, 0.67)], "frond", 8), lathe([(0.075, 0.64), (0.085, 0.70), (0.05, 0.78), (0.01, 0.80)], "blue", 8)]
    for k in range(7):
        big = 0.62 if k % 2 else 0.48
        stem.append(xf(xf(blade(big, 0.15, 0.34, "frond"), rot=(38 + 10 * (k % 3), 0, 0)), (0, 0, 0.02), (0, 0, k * 360 / 7 + 8)))
    return stem, [blade(0.62, 0.19, 0.12, "bloom")]


def prism_stand():
    """A turning socket with a cut crystal. Its brass sight points along -Y, where the light leaves."""
    foot = [cyl(0.36, 0.12, "iron", 8, 0.03, 1), cyl(0.27, 0.16, "red", 8, 0.025, 1, loc=(0, 0, 0.12)), cyl(0.2, 0.3, "iron", 8, 0, 1, loc=(0, 0, 0.28)), cyl(0.27, 0.07, "brass", 10, 0.015, 1, loc=(0, 0, 0.56))]
    gem = [lathe([(0.03, 0.66), (0.24, 0.98), (0.25, 1.3), (0.14, 1.66), (0.01, 1.86)], "glass", 6), cyl(0.2, 0.09, "red", 10, 0.02, 1, loc=(0, 0, 0.63))]
    for s in (-1, 1):  # two arms carry a ring that the beam passes through
        gem.append(tube([(s * 0.15, 0, 0.68), (s * 0.33, -0.05, 0.84), (s * 0.33, -0.16, 1.1), (s * 0.2, -0.40, 1.2)], [0.04, 0.034, 0.03, 0.026], "brass", 5, subdiv=2))
    gem.append(xf(arc(0.15, 0.215, -0.04, 0.04, 0, 360, "brass", 12, 0, 0), (0, -0.42, 1.22), (90, 0, 0)))
    gem.append(xf(prism([(-0.09, 0), (0.09, 0), (0, 0.17)], 0.05, "red", 0.01, 1), (0, -0.42, 1.43)))
    return foot, gem


def debris(r):
    out = {}
    for k, (L, wide) in enumerate(((0.8, 0.17), (0.46, 0.15))):  # snapped planks
        pts = [(-L / 2, -0.5), (-L / 2 + 0.05, -0.1), (-L / 2 - 0.05, 0.2), (-L / 2 + 0.02, 0.5), (L / 2 - 0.08, 0.5), (L / 2 + 0.03, 0.15), (L / 2 - 0.05, -0.15), (L / 2, -0.5)]
        out[f"bit_plank{k}"] = [xf(prism([(x, z * wide) for x, z in pts], 0.035, "wood", 0.006, 1), rot=(90, 0, 0))]
    out["bit_hoop"] = [xf(arc(0.36, 0.395, -0.03, 0.03, 0, 130, "iron", 7, 0, 0), (-0.15, -0.28, 0))]
    out["bit_shard0"] = [xf(arc(0.29, 0.325, -0.13, 0.13, -34, 34, "glaze", 4, 0.0, 0.006), (-0.3, 0, 0), (12, 0, 0))]
    out["bit_shard1"] = [xf(arc(0.27, 0.305, -0.08, 0.1, -20, 22, "clay", 3, 0.0, 0.006), (-0.28, 0, 0), (-20, 0, 0))]
    out["bit_stone0"] = [xf(chisel((0.42, 0.36, 0.34), "loose", 71, 10, bevel=0.02), (0, 0, -0.17))]
    out["bit_stone1"] = [xf(chisel((0.24, 0.2, 0.18), "loose", 72, 8, bevel=0.014), (0, 0, -0.09))]
    return out


def build():
    reset()
    mats()
    r = random.Random(5)
    cb, cl, ch = chest(r)
    fb, fl, fh = coffer(r)
    post, bl = bell()
    lamp, flame = signal()
    stem, petal = moonflower()
    foot, gem = prism_stand()
    parts_of = {"crate": crate(r), "barrel": barrel(r), "pot0": pot_tall(), "pot1": pot_wide(), "rubble": rubble(r),
           "chest": cb, "chest_lid": cl, "chest_hoard": ch, "coffer": fb, "coffer_lid": fl, "coffer_hoard": fh, "bell_post": post, "bell": bl,
           "pip": [cyl(0.05, 0.05, "ceramic", 8, 0.01, 1)], "signal": lamp, "signal_flame": flame, **debris(r),
           "bloom_stem": stem, "bloom_petal": petal, "prism_foot": foot, "prism": gem}
    return [group(n, parts, (i % 6 * 2.6 - 6.5, 4.5 - i // 6 * 3.0, 0)) for i, (n, parts) in enumerate(parts_of.items())]


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    if prev:
        preview("props", o, prev, cam=(0, -22, 17), look=(0, 0.2, 0.3), fov=40, res=(1600, 900))
    else:
        bake("props", o, 1536, spp=5, emissive=True, draft=draft)
