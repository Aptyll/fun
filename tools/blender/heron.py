"""The Thirsty Heron: Moonwater's boss. A clockwork heron that once walked the terraces and watered every bed.

Its belly is a watering can: a brass cage round a tank, a filling neck between the wings, a carrying handle over the tail and a rose for a chin.
Every moving part is its own rigid mesh, as in gatewarden.py. Body and legs are written in rest-pose space (Z up, facing -Y). Neck rings, head and wings
are written around their own joint instead: a neck ring along +Z, the bill along -Y, a wing spread along +X (the bird's left) with its trailing edge at +Y.
Joints go to heron.json. Glowing paint is white: the game tints it.

Usage: python heron.py [--draft] [--preview=FILE.png [--back]]
"""
import json

import kit
from kit import *
from enemies import aim, ball, bolt
from gatewarden import axle, ring, three

_round = kit._finish
kit._finish = lambda bm, name, mat, bevel, segments, smooth=True: _round(bm, name, mat, bevel, 1, smooth)  # one cut per edge, as on the snuffer

RINGS, LINK = 9, 0.42  # neck rings, and the length of each
BODY = Vector((0, 0.10, 3.05))
J = {  # joint: (parent, position)
    "body": (None, tuple(BODY)), "water": ("body", (0, 0.10, 2.43)), "tail": ("body", (0, 1.20, 3.22)),
    "head": ("body", (0, -1.75, 5.60)), "jaw": ("head", (0, -1.93, 5.53)), "crest": ("head", (0, -1.55, 5.74)),
}
for k in range(RINGS):
    J[f"neck{k}"] = ("body", (0, -0.95 - 0.1 * k, 3.45 + 0.22 * k))
for s, n in ((1, "L"), (-1, "R")):
    J["wing" + n] = ("body", (s * 0.62, -0.52, 3.62))
    J["tip" + n] = ("wing" + n, (s * 2.02, -0.52, 3.62))
    J["thigh" + n] = ("body", (s * 0.38, 0.20, 2.62))
    J["shin" + n] = ("thigh" + n, (s * 0.42, 0.62, 1.52))
    J["foot" + n] = ("shin" + n, (s * 0.44, 0.10, 0.16))


def mats():
    paint("ivory", dark="#a9a6ae", mid="#dfdcd6", light="#fbf6ea", edge="#ffffff", cavity="#474a60", wear=0.8, wear_r=0.022, bump=0.1, ao_dist=0.3, scale=1.7, rough=0.42, chips=0.6, chip_col="#5f7480",
          strokes=0.25, runs=0.4, run_col="#7aa39c")
    paint("slate", dark="#2c4a66", mid="#4c7691", light="#86adbe", edge="#dcf0ee", cavity="#182438", wear=0.9, wear_r=0.022, bump=0.12, ao_dist=0.28, scale=1.8, rough=0.42, chips=0.5, chip_col="#c8a060", strokes=0.3)
    paint("ink", dark="#1c2c44", mid="#2c4762", light="#4d7088", edge="#a8ccd2", cavity="#101a2a", wear=0.8, wear_r=0.02, bump=0.1, ao_dist=0.25, scale=2, rough=0.4, strokes=0.25)
    paint("copper", dark="#8a4030", mid="#cf7044", light="#f0a264", edge="#ffe4b8", cavity="#46242c", wear=0.9, wear_r=0.025, bump=0.12, ao_dist=0.3, scale=1.6, rough=0.4, metal=0.35, worn_metal=0.4, runs=0.6, run_col="#58a08e")
    paint("iron", dark="#3e4052", mid="#61667a", light="#8c90a4", edge="#d2d2d8", cavity="#201c2c", wear=0.8, wear_r=0.025, bump=0.15, ao_dist=0.28, scale=1.8, rough=0.45, metal=0.4, scratches=0.3)
    paint("brass", dark="#8a5a26", mid="#d09440", light="#f8cc70", edge="#ffeebc", cavity="#44202a", wear=0.8, wear_r=0.02, bump=0.1, ao_dist=0.2, scale=2.4, rough=0.36, metal=0.6, runs=0.4, run_col="#5aa08c")
    paint("void", dark="#141a26", mid="#1c2430", light="#28303c", cavity="#10141c", wear=0, bump=0.05, rough=0.95)
    paint("glow", dark="#ffffff", mid="#ffffff", light="#ffffff", emit="#ffffff", bump=0, wear=0)


def feather(length, width, mat, at, d, up=(0, 0, 1), thick=0.028, curve=0.0, tip=0.35):
    """An enamel plate with a rounded end and a raised spine. `d` points along it, `up` out of its face; it droops by `curve` at the end."""
    d, up = Vector(d).normalized(), Vector(up).normalized()
    side = d.cross(up).normalized()
    up = side.cross(d)
    out = [(0.0, 0.62), (0.18, 0.92), (0.55, 1.0), (1 - tip * 0.55, 0.86), (1 - tip * 0.2, 0.52), (1.0, 0.0)]
    bm = bmesh.new()
    rows = []
    for t, w in out:
        c = Vector(at) + d * length * t - up * curve * t * t
        half = side * width * 0.5 * w
        rows.append([bm.verts.new(p) for p in ((c - half, c + up * thick, c + half, c - up * thick * 0.6) if w else (c,))])
    bm.faces.new(rows[0])
    for a, b in zip(rows, rows[1:]):
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((a[i], a[j], b[j], b[i]) if len(b) > 1 else (a[i], a[j], b[0]))
    ob = kit._finish(bm, "feather", mat, 0, 1, False)
    return ob


def build():
    P = {k: [] for k in J}
    add = lambda k, *o: P[k].extend(o)
    B = BODY
    egg = lambda a, b, r=1.0: Vector((B.x + 0.80 * r * math.sin(a) * math.cos(b), B.y + 1.18 * r * math.sin(a) * math.sin(b), B.z + 0.70 * r * math.cos(a)))  # a from the top, b round it

    # --- belly: a tank of water in a brass cage, with an enamel saddle over it
    add("water", ball(B, (0.71, 1.07, 0.62), "glow", sides=26))
    for k in range(12):  # ribs
        b = TAU * (k + 0.5) / 12
        add("body", tube([egg(math.radians(q), b) for q in (56, 76, 96, 116, 134, 152, 172)], 0.032, "brass", 7, subdiv=2))
    for q, w in ((88, 0.040), (122, 0.034)):  # hoops
        add("body", tube([egg(math.radians(q), TAU * i / 32) for i in range(33)], w, "brass", 7, subdiv=1))
    add("body", xf(lathe([(0.02, -0.76), (0.22, -0.75), (0.34, -0.68), (0.40, -0.60), (0.02, -0.56)], "copper", 24), tuple(B), scale=(1, 1.35, 1)))
    cap = lathe([(0.02, 0.74), (0.34, 0.70), (0.58, 0.60), (0.73, 0.475), (0.77, 0.41), (0.74, 0.37), (0.02, 0.37)], "ivory", 40)
    add("body", xf(cap, tuple(B), scale=(0.95, 1.38, 1)))
    add("body", xf(arc(0.71, 0.795, 0.35, 0.425, 0, 360, "brass", 40, 0.01, 0.012), tuple(B), scale=(0.95, 1.38, 1)))
    for row, (y, z, L, W, n) in enumerate(((0.98, 0.36, 0.62, 0.34, 5), (0.58, 0.60, 0.62, 0.36, 5), (0.16, 0.73, 0.60, 0.36, 4), (-0.26, 0.75, 0.58, 0.34, 3))):  # back feathers, lowest first
        for i in range(n):
            x = (i - (n - 1) / 2) * 0.27
            n_ = Vector((x * 1.3, y * 0.45, 0.8)).normalized()
            at = B + Vector((x, y - 0.30, z - abs(x) * 0.34 + 0.12))
            add("body", feather(L, W, "slate" if row < 2 else "ivory", at, (x * 0.5, 1, -0.34 + row * 0.12), n_, 0.034))
    # breast: copper, where the neck comes out
    add("body", aim(lathe([(0.04, -0.06), (0.48, -0.04), (0.52, 0.06), (0.43, 0.24), (0.31, 0.42), (0.23, 0.56), (0.04, 0.57)], "copper", 32), B + Vector((0, -0.70, 0.12)), (0, -0.75, 0.66)))
    for h, r in ((0.02, 0.54), (0.30, 0.41), (0.54, 0.26)):
        add("body", ring(B + Vector((0, -0.70, 0.12)) + Vector((0, -0.75, 0.66)) * h, (0, -0.75, 0.66), r - 0.09, r, 0.06, "brass", 32))
    for k in range(5):  # long breast plumes hang over the cage
        x = (k - 2) * 0.17
        add("body", feather(0.86 - abs(x) * 0.7, 0.20, "ivory", B + Vector((x, -1.10 + abs(x) * 0.4, 0.16)), (x * 0.5, 0.12, -1), (x, -1, -0.1), 0.026, -0.08))
    # filling neck and lid between the wings
    add("body", lathe([(0.24, 0.66), (0.20, 0.74), (0.19, 0.86), (0.25, 0.90), (0.25, 0.94), (0.14, 0.99), (0.05, 1.02), (0.05, 1.07), (0.02, 1.08)], "brass", 22, loc=(B.x, B.y - 0.36, B.z)), ball(B + Vector((0, -0.36, 1.10)), 0.055, "copper", sides=12))
    # handle: over the back to the tail
    add("body", tube([B + Vector(p) for p in ((0, -0.05, 0.70), (0, 0.10, 1.02), (0, 0.55, 1.22), (0, 1.02, 1.06), (0, 1.26, 0.62), (0, 1.16, 0.26))], [0.05, 0.058, 0.066, 0.066, 0.058, 0.05], "copper", 12, subdiv=5))
    for t in ((0, 0.10, 1.02), (0, 1.13, 0.90)):
        add("body", ball(B + Vector(t), 0.085, "brass", sides=14))
    add("body", tube([B + Vector((0, 0.36, 1.17)), B + Vector((0, 0.56, 1.225)), B + Vector((0, 0.78, 1.19))], 0.092, "ink", 12, subdiv=3))
    # dials on the flanks: how full it is, turned by nobody now
    for s in (-1, 1):
        c, d = B + Vector((s * 0.80, 0.42, 0.10)), Vector((s, 0.25, 0))
        add("body", aim(cyl(0.17, 0.06, "brass", 20, 0.015), c, d), aim(cyl(0.13, 0.066, "ivory", 18, 0.005), c, d), aim(cyl(0.02, 0.09, "ink", 8, 0), c, d))
        add("body", *axle(B + Vector((s * 0.60, -0.62, 0.57)), (s, 0, 0), 0.17, 0.30), *axle(Vector(J["thighL" if s > 0 else "thighR"][1]), (1, 0, 0), 0.17, 0.36))

    # --- tail: slate plates, fanned
    t0 = Vector(J["tail"][1])
    for k in range(5):
        x = (k - 2)
        add("tail", feather(1.0 - abs(x) * 0.09, 0.30, "slate" if k % 2 else "ink", t0 + Vector((x * 0.10, -0.14, 0.02 * (2 - abs(x)))), (x * 0.20, 1, -0.34), (x * 0.1, 0.34, 1), 0.03, 0.10))
    add("tail", *axle(t0 + Vector((0, -0.10, -0.02)), (1, 0, 0), 0.09, 0.56))

    # --- neck: rings of enamel over a copper hose, narrower towards the head
    for k in range(RINGS):
        c, u = Vector(J[f"neck{k}"][1]), k / (RINGS - 1)
        r = 0.20 * (1 - u) ** 1.2 + 0.125
        add(f"neck{k}", lathe([(r * 0.70, -0.09), (r * 0.98, -0.05), (r * 1.06, 0.02), (r * 0.95, LINK * 0.62), (r * 0.84, LINK * 0.96), (r * 0.66, LINK * 1.02)], "ivory", 20, loc=tuple(c)))
        add(f"neck{k}", arc(r * 0.8, r * 1.13, -0.035, 0.035, 0, 360, "brass" if k % 2 == 0 else "copper", 22, 0.01, 0.01, loc=tuple(c)))
        add(f"neck{k}", xf(ball((0, 0, 0), r * 0.80, "iron", sides=14), tuple(c + Vector((0, 0, LINK)))))
        if k < 5:  # dark dashes down the throat, as a heron has, with a lit bull's-eye in every other
            add(f"neck{k}", feather(LINK * 0.95, r * 0.7, "ink", c + Vector((0, -r * 0.93, LINK * 0.92)), (0, -0.06, -1), (0, -1, 0), 0.03))
        if k in (0, 2, 4):
            add(f"neck{k}", *[aim(cyl(0.062 - 0.006 * k, 0.05, "brass", 14, 0.01), c + Vector((s * r * 0.90, 0, LINK * 0.42)), (s, 0, 0)) for s in (-1, 1)], *[aim(cyl(0.040 - 0.004 * k, 0.062, "glow", 12, 0), c + Vector((s * r * 0.90, 0, LINK * 0.42)), (s, 0, 0)) for s in (-1, 1)])

    # --- head: long and narrow, with a shutter over each eye
    h = Vector(J["head"][1])
    add("head", ball(h + Vector((0, -0.10, 0.05)), (0.215, 0.36, 0.205), "ivory", (6, 0, 0), 22), ball(h + Vector((0, 0.06, -0.02)), (0.18, 0.20, 0.18), "iron", sides=16))
    for s in (-1, 1):
        e = h + Vector((s * 0.175, -0.20, 0.09))
        add("head", aim(cyl(0.098, 0.07, "brass", 18, 0.014), e - Vector((s * 0.02, 0, 0)), (s, -0.28, 0.12)), aim(cyl(0.068, 0.082, "glow", 16, 0.006), e - Vector((s * 0.02, 0, 0)), (s, -0.28, 0.12)))
        add("head", feather(0.62, 0.17, "ink", h + Vector((s * 0.155, -0.40, 0.17)), (s * 0.04, 1, 0.16), (s * 0.9, 0, 0.6), 0.03))  # the dark stripe over the eye
    # upper bill: hollow brass, a spout
    y0 = h + Vector((0, -0.38, 0.03))
    add("head", tube([y0, y0 + Vector((0, -0.45, -0.015)), y0 + Vector((0, -0.95, -0.05)), y0 + Vector((0, -1.36, -0.09))], [0.135, 0.098, 0.060, 0.018], "copper", 12, subdiv=4), ring(y0 + Vector((0, -0.03, 0)), (0, -1, 0), 0.10, 0.158, 0.07, "brass", 20))
    add("head", tube([y0 + Vector((0, 0.02, 0.125)), y0 + Vector((0, -0.45, 0.085)), y0 + Vector((0, -1.0, 0.0)), y0 + Vector((0, -1.34, -0.075))], [0.03, 0.026, 0.02, 0.010], "brass", 7, subdiv=3))
    j = Vector(J["jaw"][1])
    add("jaw", tube([j + Vector((0, -0.10, -0.03)), j + Vector((0, -0.55, -0.045)), j + Vector((0, -0.98, -0.05)), j + Vector((0, -1.24, -0.045))], [0.105, 0.075, 0.045, 0.014], "copper", 12, subdiv=3), tube([j + Vector((0, -0.12, 0.05)), j + Vector((0, -0.70, 0.005))], [0.05, 0.02], "glow", 8, subdiv=2))
    # rose of a watering can under the chin
    add("jaw", aim(lathe([(0.03, 0.0), (0.05, 0.05), (0.11, 0.13), (0.12, 0.16), (0.10, 0.175), (0.01, 0.18)], "brass", 18), j + Vector((0, -0.12, -0.10)), (0, -0.25, -1)))
    # crest: three long plumes
    c = Vector(J["crest"][1])
    for k, (x, L) in enumerate(((0.07, 1.0), (-0.07, 1.0), (0, 1.35))):
        add("crest", tube([c + Vector((x, 0, 0)), c + Vector((x * 1.8, L * 0.4, 0.10)), c + Vector((x * 2.6, L * 0.8, 0.06)), c + Vector((x * 3, L, -0.02))], [0.034, 0.030, 0.022, 0.006], "ink", 7, subdiv=4))
        add("crest", feather(L * 0.36, 0.11, "slate", c + Vector((x * 2.3, L * 0.66, 0.085)), (x, 1, -0.24), (0, 0.2, 1), 0.02))
    add("crest", ball(c + Vector((0, 0.02, 0)), (0.12, 0.10, 0.055), "brass", sides=14))

    # --- wings, spread: an arm of copper, coverts of ivory, long feathers of slate
    for s, n in ((1, "L"), (-1, "R")):
        w, t = Vector(J["wing" + n][1]), Vector(J["tip" + n][1])
        X = Vector((s, 0, 0))
        add("wing" + n, tube([w, w + X * 0.7 + Vector((0, -0.05, 0.02)), t], [0.105, 0.09, 0.075], "copper", 12, subdiv=4), *[ring(w + X * q, X, 0.06, 0.125, 0.06, "brass", 18) for q in (0.22, 1.16)])
        for k in range(7):
            q = 0.10 + 0.205 * k
            add("wing" + n, feather(1.10 + 0.05 * k, 0.30, "slate" if k % 2 else "ink", w + X * q + Vector((0, 0.02, -0.035 - 0.004 * (k % 2))), (s * 0.05 * (k - 1), 1, -0.03), (0, 0, 1), 0.026, 0.06))
        for k in range(6):
            q = 0.16 + 0.225 * k
            add("wing" + n, feather(0.60, 0.30, "ivory", w + X * q + Vector((0, -0.04, 0.045 + 0.006 * (k % 2))), (s * 0.05 * (k - 1), 1, -0.06), (0, 0, 1), 0.028, 0.05))
        add("tip" + n, *axle(t, (0, 0, 1), 0.12, 0.20), tube([t, t + X * 0.6 + Vector((0, 0.06, 0)), t + X * 1.1 + Vector((0, 0.22, 0))], [0.078, 0.06, 0.03], "copper", 10, subdiv=4))
        for k in range(8):  # the last ones reach outwards
            a = math.radians(4 + 9.5 * k)
            d = Vector((s * math.sin(a), math.cos(a), 0))
            add("tip" + n, feather(1.22 + 0.10 * k - 0.012 * k * k, 0.27, "ink" if k % 2 else "slate", t + X * (0.05 + 0.14 * k) + Vector((0, 0.02 + 0.02 * k, -0.03 - 0.005 * (k % 2))), d, (0, 0, 1), 0.024, 0.05))
        for k in range(5):
            a = math.radians(4 + 12 * k)
            add("tip" + n, feather(0.56, 0.26, "ivory", t + X * (0.06 + 0.19 * k) + Vector((0, 0.0 + 0.03 * k, 0.04 + 0.005 * (k % 2))), (s * math.sin(a), math.cos(a), -0.04), (0, 0, 1), 0.026, 0.04))

        # --- legs: stilts whose joint bends backwards
        hip, knee, foot = (Vector(J[f"{m}{n}"][1]) for m in ("thigh", "shin", "foot"))
        u = knee - hip
        add("thigh" + n, aim(lathe([(0.03, -0.06), (0.17, -0.02), (0.20, 0.12), (0.16, 0.42), (0.09, 0.62), (0.03, 0.64)], "ivory", 18), hip, u), aim(cyl(0.062, u.length, "iron", 12, 0.01), hip, u), ring(hip + u * 0.60, u, 0.05, 0.115, 0.07, "brass", 16))
        for k in range(4):  # feathered trousers
            a = TAU * k / 4 + 0.6
            o = Vector((math.cos(a), math.sin(a), 0))
            add("thigh" + n, feather(0.50, 0.24, "ivory", hip + o * 0.15 + u * 0.10, u + o * 0.08, o, 0.024))
        add("shin" + n, *axle(knee, (1, 0, 0), 0.115, 0.26))
        v = foot - knee
        add("shin" + n, aim(cyl(0.066, v.length, "copper", 12, 0.012, r2=0.052), knee, v), *[ring(knee + v * q, v, 0.04, 0.092, 0.05, "brass", 14) for q in (0.16, 0.5, 0.9)])
        add("shin" + n, tube([knee + Vector((0, 0.10, 0.02)), knee + v * 0.45 + Vector((0, 0.10, 0)), knee + v * 0.86 + Vector((0, 0.05, 0))], 0.020, "iron", 6))
        add("foot" + n, ball(foot, 0.10, "brass", sides=14))
        for a in (-38, 0, 38, 180):
            d = Vector((math.sin(math.radians(a)), -math.cos(math.radians(a)), 0))
            L = 0.34 if a == 180 else 0.56
            add("foot" + n, tube([foot, foot + d * L * 0.45 + Vector((0, 0, -0.03)), foot + d * L * 0.85 + Vector((0, 0, -0.115)), foot + d * L + Vector((0, 0, -0.145))], [0.062, 0.056, 0.044, 0.014], "copper", 9, subdiv=3), ball(foot + d * L * 0.5 + Vector((0, 0, -0.035)), 0.066, "brass", sides=10))
    return P


def pose(P):
    """Bends the neck and folds the wings, for a preview that looks like the bird."""
    pts = [Vector(p) for p in ((0, -1.05, 3.45), (0, -1.40, 3.62), (0, -1.66, 3.92), (0, -1.66, 4.30), (0, -1.44, 4.62), (0, -1.22, 4.92), (0, -1.14, 5.26), (0, -1.24, 5.54), (0, -1.46, 5.68), (0, -1.72, 5.64))]
    for k in range(RINGS):
        c, d = Vector(J[f"neck{k}"][1]), pts[k + 1] - pts[k]
        m = Matrix.Translation(pts[k]) @ d.normalized().to_track_quat("Z", "Y").to_matrix().to_4x4() @ Matrix.Diagonal((1, 1, d.length / LINK, 1)) @ Matrix.Translation(-c)
        for o in P[f"neck{k}"]:
            o.data.transform(m)
    for s, n in ((1, "L"), (-1, "R")):
        w, t = Vector(J["wing" + n][1]), Vector(J["tip" + n][1])
        R = lambda a, ax: Matrix.Rotation(math.radians(a), 4, ax)
        inner = R(s * 14, "Z") @ R(s * 78, "Y") @ R(s * 38, "Z")
        for o in P["wing" + n]:
            o.data.transform(Matrix.Translation(w) @ inner @ Matrix.Translation(-w))
        elbow = w + inner @ (t - w)
        for o in P["tip" + n]:
            o.data.transform(Matrix.Translation(elbow) @ inner @ R(s * -40, "Z") @ Matrix.Translation(-t))


if __name__ == "__main__":
    draft, prev = args()
    reset()
    mats()
    P = build()
    print("tris", {k: sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in v) for k, v in P.items()})
    if prev:
        if "--spread" not in sys.argv:
            pose(P)
        obs = [group(k, v) for k, v in P.items()]
        preview("heron", obs, prev, cam=(7, 13, 10) if "--back" in sys.argv else (-7, -13, 10), look=(0, -0.2, 3.0), fov=30, res=(720, 800), spp=8)
        print(sum(len(p.vertices) - 2 for o in obs for p in o.data.polygons), "tris")
    else:
        obs = []
        for i, (k, v) in enumerate(P.items()):  # spread out, so no part shades another in the bake
            for o in v:
                xf(o, tuple(-c for c in J[k][1]))
            obs.append(group(k, v, ((i % 6) * 6, (i // 6) * 6, 0)))
        bake("heron", obs, 2048, spp=8, emissive=True, draft=draft)
        with open(os.path.join(OUT, "heron.json"), "w") as f:
            json.dump({k: {"parent": p, "at": three(at)} for k, (p, at) in J.items()}, f, separators=(",", ":"))
