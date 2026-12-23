"""The Great Snuffer: last boss. Glasswood's great lamp, walking on three legs, with its own snuffing hood for a hand.

Beaten, it sets the hood down, opens its shutters like petals and is a lamp again, so everything here is lamp first and machine second.
Every moving part is its own rigid mesh, as in gatewarden.py: written in rest-pose space (Z up, facing -Y), joints go to snuffer.json.
Glowing paint is white: the game tints it.

Usage: python snuffer.py [--draft] [--preview=FILE.png [--back] [--open]]
"""
import json

import kit
from kit import *
from enemies import aim, ball, bolt
from gatewarden import axle, plate, ring, three

_round = kit._finish
kit._finish = lambda bm, name, mat, bevel, segments, smooth=True: _round(bm, name, mat, bevel, 1, smooth)  # one cut per edge: this machine has a great many edges

polar = lambda r, deg, z: (r * math.cos(math.radians(deg)), r * math.sin(math.radians(deg)), z)
LEGS = (-150, -30, 90)
HINGE, TOP = (0.93, 2.72), 4.34
J = {  # joint: (parent, position)
    "chassis": (None, (0, 0, 1.85)), "turret": (None, (0, 0, 2.15)),
    "core": ("turret", (0, 0, 3.12)), "horn": ("turret", (0, -0.80, 1.92)), "vane": ("turret", (0, 0, 5.30)), "cab": ("turret", (1.30, 0.05, 2.36)),
    "upper": ("turret", (-1.50, 0, 2.78)), "fore": ("upper", (-1.90, 0.30, 5.02)), "hood": ("fore", (-1.50, -1.70, 3.90)),
}
for k, a in enumerate(LEGS):
    J[f"thigh{k}"] = ("chassis", polar(0.74, a, 1.86))
    J[f"shin{k}"] = (f"thigh{k}", polar(1.56, a, 2.12))
    J[f"foot{k}"] = (f"shin{k}", polar(1.95, a, 0.34))
for k in range(6):
    J[f"shutter{k}"] = ("turret", polar(HINGE[0], -90 + 60 * k, HINGE[1]))


def mats():
    paint("copper", dark="#7c3a28", mid="#bf6238", light="#e6935a", edge="#ffe0b4", cavity="#4a2428", top="#cc7644", wear=0.9, wear_r=0.03, bump=0.14, ao_dist=0.35, scale=1.3, rough=0.45,
          metal=0.35, worn_metal=0.45, strokes=0.3, runs=0.7, run_col="#5aa08c", scratches=0.3)
    paint("ivory", dark="#b4a08e", mid="#e8d8bc", light="#fff4dc", edge="#fffaf0", cavity="#54343c", wear=0.8, wear_r=0.022, bump=0.1, ao_dist=0.3, scale=1.7, rough=0.5, chips=0.7, chip_col="#7a5648",
          strokes=0.25, runs=0.35, run_col="#a07858")
    paint("iron", dark="#3e4052", mid="#61667a", light="#8c90a4", edge="#d2d2d8", cavity="#201c2c", wear=0.8, wear_r=0.025, bump=0.15, ao_dist=0.28, scale=1.8, rough=0.45, metal=0.4, chips=0.3,
          chip_col="#8a5a40", scratches=0.3)
    paint("brass", dark="#8a5a26", mid="#d09440", light="#f8cc70", edge="#ffeebc", cavity="#44202a", wear=0.8, wear_r=0.02, bump=0.1, ao_dist=0.2, scale=2.4, rough=0.36, metal=0.6)
    paint("teal", dark="#1f4a58", mid="#35788a", light="#68b0b8", edge="#c8ecdc", cavity="#14202c", wear=0.8, wear_r=0.02, bump=0.1, ao_dist=0.25, scale=2, rough=0.45, chips=0.5, chip_col="#b88a50", strokes=0.2)
    paint("void", dark="#241a26", mid="#30222e", light="#3c2c38", cavity="#1a121a", wear=0, bump=0.05, rough=0.95)
    paint("glow", dark="#ffffff", mid="#ffffff", light="#ffffff", emit="#ffffff", bump=0, wear=0)


def build(petals=0):
    P = {k: [] for k in J}
    add = lambda k, *o: P[k].extend(o)
    up = Vector((0, 0, 1))

    # --- chassis: a turned iron drum with three hip forks
    add("chassis", lathe([(0.04, 1.46), (0.34, 1.48), (0.60, 1.62), (0.70, 1.80), (0.68, 2.02), (0.56, 2.12), (0.04, 2.13)], "iron", 30), arc(0.60, 0.74, 1.76, 1.88, 0, 360, "brass", 36, 0.02, 0.015))
    add("chassis", lathe([(0.02, 1.26), (0.10, 1.28), (0.16, 1.38), (0.24, 1.48), (0.02, 1.50)], "brass", 18))
    for k, a in enumerate(LEGS):
        d = Vector(polar(1, a, 0))
        t = d.cross(up)
        hip, knee, foot = (Vector(J[f"{n}{k}"][1]) for n in ("thigh", "shin", "foot"))
        for s in (-1, 1):
            add("chassis", aim(box((0.10, 0.26, 0.40), "iron", 0.03), hip - d * 0.30 + t * s * 0.20, d))
        add(f"thigh{k}", *axle(hip, t, 0.19, 0.52))
        u = knee - hip
        add(f"thigh{k}", aim(cyl(0.13, u.length, "iron", 14, 0.02), hip, u), aim(cyl(0.20, u.length * 0.5, "copper", 14, 0.035, r2=0.24), hip + u * 0.26, u), ring(hip + u * 0.30, u, 0.12, 0.235, 0.06, "brass", 18))
        add(f"shin{k}", *axle(knee, t, 0.24, 0.44), ball(knee + d * 0.10 + up * 0.10, (0.23, 0.23, 0.17), "ivory", sides=18))
        v = foot - knee
        add(f"shin{k}", aim(cyl(0.12, v.length * 0.98, "iron", 14, 0.02), knee, v), aim(cyl(0.21, v.length * 0.46, "copper", 14, 0.04, r2=0.15), knee + v * 0.16, v))
        for q, r in ((0.18, 0.235), (0.60, 0.185)):
            add(f"shin{k}", ring(knee + v * q, v, 0.10, r, 0.07, "brass", 18))
        add(f"shin{k}", aim(cyl(0.085, v.length * 0.34, "brass", 12, 0.01), knee + v * 0.60, v))
        for s in (-1, 1):  # side rods, as on a locomotive
            add(f"shin{k}", tube([knee + t * s * 0.20 + v * 0.05, knee + t * s * 0.19 + v * 0.5, foot + t * s * 0.12 - v * 0.05], 0.030, "brass", 8))
        # feet: broad bells that ring softly on stone
        add(f"foot{k}", lathe([(0.03, 0.0), (0.44, 0.0), (0.47, 0.03), (0.46, 0.08), (0.36, 0.13), (0.27, 0.22), (0.19, 0.30), (0.04, 0.33)], "copper", 26, loc=(foot.x, foot.y, 0)))
        add(f"foot{k}", arc(0.40, 0.485, 0.015, 0.075, 0, 360, "brass", 30, 0.01, 0.012, loc=(foot.x, foot.y, 0)), ball(foot, 0.17, "iron", sides=16))

    # --- turret: a flared tub, a gallery with a railing, and the plinth of the lamp
    add("turret", lathe([(0.04, 2.14), (0.62, 2.15), (0.66, 1.98), (0.80, 1.90), (0.98, 2.04), (1.16, 2.24), (1.34, 2.30), (1.36, 2.36), (1.30, 2.39), (0.04, 2.40)], "ivory", 44))
    for z, r, w in ((2.335, 1.385, 0.07), (1.93, 0.86, 0.06)):
        add("turret", arc(r - 0.09, r, z - w / 2, z + w / 2, 0, 360, "brass", 48, 0.01, 0.012))
    for k in range(12):  # copper ribs up the flare
        a = 30 * k + 15
        if abs(a - 270) < 25:
            continue
        add("turret", tube([polar(0.84, a, 1.93), polar(0.99, a, 2.05), polar(1.17, a, 2.235), polar(1.33, a, 2.295)], 0.035, "copper", 7, subdiv=3))
    for k in range(24):
        a = 15 * k
        if min(abs(a - 180), abs(a), abs(a - 360)) < 22:
            continue  # the arm and the cabin stand here
        add("turret", tube([polar(1.29, a, 2.36), polar(1.31, a, 2.70)], 0.018, "brass", 6, subdiv=1), ball(polar(1.31, a, 2.71), 0.032, "brass", sides=6))
    for a0, a1 in ((30, 150), (210, 330)):
        for z in (2.52, 2.69):
            add("turret", tube([polar(1.305, a0 + (a1 - a0) * i / 16, z) for i in range(17)], 0.020, "brass", 6, subdiv=1))
    add("turret", lathe([(0.04, 2.38), (0.90, 2.39), (0.94, 2.46), (0.86, 2.54), (0.86, 2.66), (0.90, 2.72), (0.80, 2.77), (0.04, 2.78)], "teal", 40), arc(0.80, 0.905, 2.56, 2.62, 0, 360, "brass", 40, 0.008, 0.008))
    # little jars of gathered light hang under the gallery
    for k in range(9):
        a = 40 * k + 10
        if abs(a - 270) < 30:
            continue
        x, y, _ = polar(1.23, a, 0)
        add("turret", tube([(x, y, 2.26), (x, y, 2.14)], 0.010, "brass", 5, subdiv=1), cyl(0.055, 0.035, "brass", 10, 0.006, loc=(x, y, 2.10)), ball((x, y, 2.02), (0.072, 0.072, 0.092), "glow", sides=10),
            *[arc(0.066, 0.084, z, z + 0.014, 0, 360, "brass", 8, 0, 0, loc=(x, y, 0)) for z in (1.945, 2.03)])
    # burner and wick
    add("turret", lathe([(0.04, 2.76), (0.50, 2.77), (0.52, 2.82), (0.30, 2.90), (0.20, 3.02), (0.26, 3.08), (0.24, 3.13), (0.04, 3.14)], "brass", 28), cyl(0.085, 0.30, "ivory", 12, 0.02, loc=(0, 0, 3.12)))
    for k in range(8):
        add("turret", tube([polar(0.22, 45 * k, 3.10), polar(0.31, 45 * k, 3.18), polar(0.29, 45 * k, 3.29)], [0.022, 0.018, 0.008], "brass", 6, subdiv=3))
    # cage: bars at the gaps between shutters, hoops, and the roof they carry
    for k in range(6):
        a = -60 + 60 * k
        add("turret", tube([polar(0.84, a, 2.74), polar(0.84, a, 4.40)], 0.042, "brass", 9, subdiv=1), ball(polar(0.84, a, 3.55), 0.062, "brass", sides=10))
    for z in (3.10, 4.02):
        add("turret", arc(0.80, 0.84, z, z + 0.045, 0, 360, "brass", 36, 0.005, 0.006))
    add("turret", lathe([(0.60, 4.34), (0.98, 4.34), (1.08, 4.38), (1.10, 4.44), (1.00, 4.49), (0.90, 4.52), (0.74, 4.74), (0.46, 4.94), (0.27, 5.02), (0.25, 5.14), (0.33, 5.18), (0.30, 5.24), (0.10, 5.30), (0.02, 5.31)], "copper", 44))
    add("turret", arc(1.03, 1.12, 4.375, 4.445, 0, 360, "brass", 48, 0.01, 0.012), arc(0.22, 0.30, 5.04, 5.10, 0, 360, "brass", 24, 0.01, 0.01), cyl(0.60, 0.03, "void", 24, 0, loc=(0, 0, 4.345)))
    for k in range(6):  # raised seams and small vents
        a = 60 * k
        add("turret", tube([polar(0.98, a, 4.51), polar(0.78, a, 4.73), polar(0.47, a, 4.95), polar(0.28, a, 5.03)], 0.030, "brass", 7, subdiv=4))
        add("turret", aim(cyl(0.085, 0.06, "brass", 14, 0.012), polar(0.72, a + 30, 4.70), polar(0.6, a + 30, 0.72)), aim(cyl(0.055, 0.07, "glow", 12, 0), polar(0.725, a + 30, 4.706), polar(0.6, a + 30, 0.72)))
    add("vane", tube([(0, 0, 5.28), (0, 0, 5.74)], 0.020, "brass", 7, subdiv=1), ball((0, 0, 5.40), 0.055, "brass", sides=12), tube([(-0.26, 0, 5.62), (0.24, 0, 5.62)], 0.014, "brass", 6, subdiv=1),
        xf(prism([(-0.30, 0.0), (-0.42, 0.10), (-0.22, 0.05), (-0.22, -0.05), (-0.42, -0.10)], 0.025, "teal", 0.006), (0, 0, 5.62)), xf(prism([(0.36, 0), (0.20, 0.08), (0.20, -0.08)], 0.03, "brass", 0.006), (0, 0, 5.62)))

    # --- the flame in the cage, taken away when the light turns out to be gone
    add("core", lathe([(0.01, 3.24), (0.17, 3.30), (0.27, 3.46), (0.26, 3.64), (0.17, 3.84), (0.08, 4.00), (0.005, 4.12)], "glow", 18))

    # --- shutters: ivory louvres that fold down like petals
    for k in range(6):
        a = -90 + 60 * k
        o = [arc(0.90, 0.955, HINGE[1], TOP, a - 27.5, a - 22.5, "brass", 2, 0, 0.012), arc(0.90, 0.955, HINGE[1], TOP, a + 22.5, a + 27.5, "brass", 2, 0, 0.012)]
        for z0, z1 in ((HINGE[1], HINGE[1] + 0.22), (3.44, 3.56), (TOP - 0.18, TOP)):
            o.append(arc(0.905, 0.965, z0, z1, a - 24, a + 24, "ivory", 5, 0, 0.012))
        for z0, z1, n in ((HINGE[1] + 0.22, 3.44, 5), (3.56, TOP - 0.18, 5)):
            for i in range(n):
                z = z0 + (z1 - z0) * (i + 0.5) / n
                s = arc(0.915, 0.945, z - 0.055, z + 0.028, a - 23, a + 23, "ivory", 5, 0, 0)
                for v in s.data.vertices:  # each slat leans out at its foot, so light falls through the gaps
                    lean = 0.055 * (z - v.co.z) / 0.055
                    q = Vector((v.co.x, v.co.y, 0)).normalized() * lean
                    v.co.x, v.co.y = v.co.x + q.x, v.co.y + q.y
                for f in s.data.polygons:
                    f.use_smooth = False
                o.append(s)
        c = Vector(polar(1, a, 0))
        o.append(aim(cyl(0.05, 0.05, "brass", 12, 0.012), Vector(polar(0.95, a, 3.50)), c))
        o += [aim(arc(0.028, 0.05, -0.16, 0.16, 0, 360, "brass", 8, 0, 0), Vector(polar(0.93, a, HINGE[1])), c.cross(up))]
        if petals:
            t = c.cross(up)
            h = Vector(J[f"shutter{k}"][1])
            m = Matrix.Translation(h) @ Matrix.Rotation(-math.radians(petals), 4, t) @ Matrix.Translation(-h)
            for x in o:
                x.data.transform(m)
        add(f"shutter{k}", *o)

    # --- horn: a brass trumpet that draws light in
    y = Vector((0, -1, 0.10)).normalized()
    h = Vector(J["horn"][1])
    add("horn", aim(lathe([(0.17, -0.04), (0.16, 0.30), (0.20, 0.52), (0.31, 0.70), (0.52, 0.84), (0.66, 0.88), (0.69, 0.91), (0.66, 0.935), (0.50, 0.90), (0.28, 0.77), (0.15, 0.58), (0.10, 0.30), (0.02, 0.28)], "brass", 34), h, y))
    add("horn", ring(h + y * 0.10, y, 0.14, 0.235, 0.12, "copper", 20), ring(h + y * 0.42, y, 0.14, 0.215, 0.06, "copper", 20), aim(cyl(0.20, 0.02, "void", 18, 0), h + y * 0.60, y), aim(arc(0.10, 0.155, 0.61, 0.63, 0, 360, "glow", 20, 0, 0), h, y))
    for k in range(8):
        d = Vector((math.cos(TAU * k / 8), 0, math.sin(TAU * k / 8)))
        add("horn", tube([h + y * 0.55 + d * 0.23, h + y * 0.74 + d * 0.37, h + y * 0.89 + d * 0.62], 0.018, "copper", 6, subdiv=3))

    # --- cabin: where Tallow sits, no bigger than a sentry box
    x, yy, z = 1.62, 0.05, 2.36
    add("cab", xf(box((0.62, 0.86, 0.10), "iron", 0.03), (1.46, yy, z - 0.05)), xf(prism([(-0.30, 0), (0.24, 0), (-0.30, -0.40)], 0.12, "copper", 0.02), (1.46, yy - 0.28, z - 0.04)), xf(prism([(-0.30, 0), (0.24, 0), (-0.30, -0.40)], 0.12, "copper", 0.02), (1.46, yy + 0.28, z - 0.04)))
    add("cab", xf(box((0.72, 0.80, 0.50), "teal", 0.06), (x, yy, z + 0.05)), xf(box((0.76, 0.84, 0.05), "brass", 0.015), (x, yy, z + 0.54)))
    for sx in (-1, 1):
        for sy in (-1, 1):
            add("cab", xf(box((0.07, 0.07, 0.56), "brass", 0.012), (x + sx * 0.32, yy + sy * 0.36, z + 0.58)))
    add("cab", xf(box((0.58, 0.66, 0.54), "glow", 0.02), (x, yy, z + 0.59)))
    for sy in (-1, 1):  # curtains and mullions soften the lit windows
        add("cab", xf(box((0.035, 0.04, 0.52), "brass", 0.006), (x, yy + sy * 0.345, z + 0.60)), xf(box((0.56, 0.04, 0.035), "brass", 0.006), (x, yy + sy * 0.345, z + 0.84)))
        for sx in (-1, 1):
            add("cab", xf(box((0.13, 0.03, 0.48), "copper", 0.02, 2, 0.7), (x + sx * 0.23, yy + sy * 0.34, z + 0.62)))
    add("cab", xf(box((0.04, 0.035, 0.52), "brass", 0.006), (x + 0.30, yy, z + 0.60)))
    roof = lathe([(0.02, 0.0), (0.60, 0.0), (0.66, 0.03), (0.64, 0.08), (0.40, 0.24), (0.16, 0.36), (0.05, 0.40), (0.05, 0.48), (0.02, 0.50)], "copper", 4, 0.02)
    add("cab", xf(roof, (x, yy, z + 1.13), (0, 0, 45), (0.98, 1.06, 1)), ball((x, yy, z + 1.66), 0.055, "brass", sides=12))
    add("cab", tube([(x + 0.18, yy + 0.22, z + 1.28), (x + 0.18, yy + 0.22, z + 1.66), (x + 0.27, yy + 0.22, z + 1.76)], 0.048, "iron", 9), tube([(x + 0.37, yy - 0.2, z + 0.3), (x + 0.46, yy - 0.2, z + 0.3)], 0.02, "brass", 6, subdiv=1), aim(cyl(0.09, 0.05, "brass", 14, 0.012), (x + 0.36, yy, z + 0.30), (1, 0, 0)))

    # --- arm: a crane of two beams
    a, b, c = (Vector(J[k][1]) for k in ("upper", "fore", "hood"))
    side = Vector((0, 1, 0)).cross(up)
    add("turret", xf(box((0.52, 0.56, 0.10), "iron", 0.03), (-1.42, 0, 2.31)), *[xf(prism([(-0.22, 0), (0.22, 0), (0.12, 0.48), (-0.12, 0.48)], 0.09, "iron", 0.02), (-1.50 + s * 0.22, 0, 2.38), (0, 0, 90)) for s in (-1, 1)])
    for p, q, n, k0, k1 in ((a, b, "upper", 0.17, 0.12), (b, c, "fore", 0.13, 0.09)):
        d = q - p
        t = Vector((1, 0, 0))
        add(n, *axle(p, t, 0.21 if n == "upper" else 0.19, 0.56 if n == "upper" else 0.46), aim(cyl(k0, d.length * 0.94, "copper", 12, 0.03, r2=k1), p + d * 0.04, d))
        for f in (0.12, 0.5, 0.88):
            r = k0 + (k1 - k0) * f
            add(n, ring(p + d * f, d, r * 0.7, r + 0.045, 0.08, "brass", 18))
        for s in (-1, 1):  # tension rods
            w = d.cross(t).normalized() * 0.20
            add(n, tube([p + d * 0.08 + w * 0.8 + t * s * 0.05, p + d * 0.5 + w * 1.35 + t * s * 0.05, p + d * 0.93 + w * 0.5 + t * s * 0.05], 0.018, "iron", 6))
    # --- hood: the snuffer itself, hanging by a ring
    add("hood", tube([(c.x + 0.11 * math.cos(TAU * i / 16), c.y, c.z - 0.07 + 0.11 * math.sin(TAU * i / 16)) for i in range(17)], 0.034, "brass", 7, subdiv=1), ball(c + up * 0.02, 0.13, "iron", sides=14))
    cone = [(0.02, -0.16), (0.11, -0.17), (0.14, -0.24), (0.10, -0.30), (0.20, -0.42), (0.44, -0.72), (0.76, -1.16), (1.02, -1.50), (1.17, -1.62), (1.22, -1.66), (1.22, -1.73), (1.15, -1.75), (1.05, -1.68), (0.96, -1.52), (0.70, -1.18), (0.38, -0.74), (0.02, -0.50)]
    add("hood", lathe([(r, c.z + z) for r, z in cone], "copper", 44, loc=(c.x, c.y, 0)))
    for z, r in ((-0.62, 0.385), (-1.20, 0.81)):
        add("hood", arc(r - 0.05, r + 0.022, c.z + z - 0.05, c.z + z + 0.03, 0, 360, "brass", 40, 0.012, 0.012, loc=(c.x, c.y, 0)))
    add("hood", arc(1.13, 1.255, c.z - 1.755, c.z - 1.675, 0, 360, "brass", 48, 0.012, 0.016, loc=(c.x, c.y, 0)))
    for k in range(8):
        add("hood", tube([Vector(polar(r + 0.008, 45 * k, z)) + c for r, z in ((0.40, -0.66), (0.60, -0.93), (0.79, -1.18))], 0.026, "brass", 6, subdiv=2), *[aim(cyl(0.036, 0.03, "brass", 6, 0.006, 1), Vector(polar(0.965, 45 * k + q, -1.42)) + c, polar(1, 45 * k + q, 0.6)) for q in (11, 34)])
    add("hood", lathe([(r, c.z + z) for r, z in ((0.03, -0.62), (0.34, -0.80), (0.62, -1.18), (0.90, -1.53))], "void", 30, loc=(c.x, c.y, 0)))
    return P


if __name__ == "__main__":
    draft, prev = args()
    reset()
    mats()
    P = build(95 if "--open" in sys.argv else 0)
    if prev:
        obs = [group(k, v) for k, v in P.items()]
        preview("snuffer", obs, prev, cam=(7, 15, 11) if "--back" in sys.argv else (-5, -15, 11), look=(0, 0, 2.7), fov=30, res=(800, 900), spp=8)
        print(sum(len(p.vertices) - 2 for o in obs for p in o.data.polygons), "tris")
    else:
        obs = []
        for i, (k, v) in enumerate(P.items()):  # spread out, so no part shades another in the bake
            for o in v:
                xf(o, tuple(-c for c in J[k][1]))
            obs.append(group(k, v, ((i % 6) * 6, (i // 6) * 6, 0)))
        bake("snuffer", obs, 2048, spp=8, emissive=True, draft=draft)
        with open(os.path.join(OUT, "snuffer.json"), "w") as f:
            json.dump({k: {"parent": p, "at": three(at)} for k, (p, at) in J.items()}, f, separators=(",", ":"))
