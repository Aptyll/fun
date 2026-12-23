"""The Gatewarden: first boss. A loyal gatekeeping machine that carries its gate's stone arch on its shoulders.

Every moving part is its own rigid mesh, modelled around its joint. Parts are written in rest-pose space
(Z up, facing -Y, feet on z = 0) and moved to their joint at the end; joints go to gatewarden.json.
Glowing paint is white: the game tints it, hot pink in the fight and gold once the machine is calm.

Usage: python gatewarden.py [--draft] [--preview=FILE.png]   (preview shows the rest pose)
"""
import json

from kit import *
from enemies import aim, ball, spike, bolt

J = {  # joint: (parent, position)
    "hips": (None, (0, 0, 1.62)), "torso": ("hips", (0, 0, 1.92)), "head": ("torso", (0, -0.66, 3.42)),
    "browL": ("head", (0.22, -1.10, 3.66)), "browR": ("head", (-0.22, -1.10, 3.66)),
    "doorL": ("torso", (0.50, -0.98, 2.48)), "doorR": ("torso", (-0.50, -0.98, 2.48)), "stack": ("torso", (-0.52, 0.80, 3.10)),
}
for s, n in ((1, "L"), (-1, "R")):
    J["upper" + n] = ("torso", (s * 1.42, 0, 3.02))
    J["fore" + n] = ("upper" + n, (s * 1.62, 0.12, 2.02))
    J["thigh" + n] = ("hips", (s * 0.64, 0, 1.50))
    J["shin" + n] = ("thigh" + n, (s * 0.72, -0.10, 0.90))
    J["foot" + n] = ("shin" + n, (s * 0.72, 0, 0.24))
    J["stoneShoulder" + n] = ("upper" + n, (s * 1.62, 0, 3.10))
    J["stoneChest" + n] = ("torso", (s * 0.86, -0.86, 2.62))
    J["stoneBack" + n] = ("torso", (s * 0.52, 1.02, 2.40))
    J["stoneThigh" + n] = ("thigh" + n, (s * 0.80, -0.42, 1.28))
J["hammer"] = ("foreR", (-1.66, -0.06, 0.95))
J["claw"] = ("foreL", (1.66, -0.06, 0.98))
for k in range(3):
    a = TAU * k / 3 + math.pi / 2
    J[f"finger{k}"] = ("claw", (1.66 + 0.24 * math.cos(a), -0.06 + 0.24 * math.sin(a), 0.80))
ARCH = (0, 0.42, 3.10)
for k in range(7):
    a = math.radians(180 - (k + 0.5) * 180 / 7)
    J[f"arch{k}"] = ("torso", (1.55 * math.cos(a), ARCH[1], ARCH[2] + 1.55 * math.sin(a)))


def mats():
    paint("red", dark="#8e3a35", mid="#c8574a", light="#e88468", edge="#ffd0b0", cavity="#3c1622", top="#d8664f", wear=0.9, wear_r=0.03, bump=0.12, ao_dist=0.35,
          scale=1.4, rough=0.5, metal=0.12, worn_metal=0.35, crisp_top=True, chips=0.8, chip_col="#4a4450", chip_metal=0.5, scratches=0.35, runs=0.4, run_col="#5e2422", strokes=0.2)
    paint("iron", dark="#3e4052", mid="#61667a", light="#8c90a4", edge="#d2d2d8", cavity="#201c2c", wear=0.8, wear_r=0.025, bump=0.15, ao_dist=0.28,
          scale=1.8, rough=0.45, metal=0.65, chips=0.4, chip_col="#8a5a40", scratches=0.3, runs=0.3, run_col="#7a4a34")
    paint("brass", dark="#8a5a26", mid="#d09440", light="#f8cc70", edge="#ffeebc", cavity="#44202a", wear=0.8, wear_r=0.02, bump=0.1, ao_dist=0.2, scale=2.4, rough=0.38, metal=0.8)
    paint("cream", dark="#b8a898", mid="#e6d8c4", light="#fff6e4", edge="#fffaf0", cavity="#5a3c44", wear=0.6, wear_r=0.02, bump=0.08, ao_dist=0.2, scale=2, rough=0.5, chips=0.6, chip_col="#a04840")
    paint("bristle", dark="#c8b49a", mid="#efe2c8", light="#fff8e6", edge="#ffffff", cavity="#7a5a4a", wear=0.4, wear_r=0.01, bump=0.3, ao_dist=0.12, scale=3, streak=(8, 8, 0.6), rough=0.9)
    paint("stone", dark="#857a80", mid="#b8aaa0", light="#e2d5c2", edge="#fff2dc", cavity="#4a3a50", top="#c98a48", wear=0.85, wear_r=0.045, bump=0.35, ao_dist=0.35, cracks=0.8,
          scale=1.4, rough=0.88, strokes=0.35, pits=0.4, lichen=0.4, crisp_top=True)
    paint("void", dark="#241a26", mid="#30222e", light="#3c2c38", cavity="#1a121a", wear=0, bump=0.05, rough=0.95)
    paint("glow", dark="#ffffff", mid="#ffffff", light="#ffffff", emit="#ffffff", bump=0, wear=0)


def ring(at, d, r0, r1, h, mat, n=20, bevel=0.012):
    return aim(arc(r0, r1, -h / 2, h / 2, 0, 360, mat, n, bevel, bevel), at, d)


def axle(at, d, r, w, cap="brass"):
    """Round hinge with a brass cap at both ends, centred on `at`."""
    at, d = Vector(at), Vector(d).normalized()
    p = [aim(cyl(r, w, "iron", 18, 0.025), at - d * w / 2, d)]
    for s in (-1, 1):
        p.append(aim(cyl(r * 0.62, 0.05, cap, 6, 0.012, 1), at + d * s * (w / 2 - 0.005) - (d * 0.05 if s < 0 else Vector()), d))
    return p


def plate(size, mat, at, rot=(0, 0, 0), taper=0.94, bolts=True, bevel=0.035):
    """Enamel plate standing proud of the iron, bolted at the corners. Its face points along -Y."""
    w, h, t = size
    ps = [xf(box((w, t, h), mat, bevel, 2, taper), (0, 0, -h / 2))]
    if bolts:
        for sx in (-1, 1):
            for sz in (-1, 1):
                ps.append(bolt((sx * w * 0.38, -t / 2 - 0.012, sz * h * 0.38), (0, -1, 0), 0.028))
    return [xf(o, at, rot) for o in ps]


def build():
    P = {k: [] for k in J}
    add = lambda k, *o: P[k].extend(o)

    # --- pelvis: iron block with a red apron and side hubs
    add("hips", xf(lathe([(0.05, -0.30), (0.42, -0.28), (0.60, -0.10), (0.60, 0.14), (0.46, 0.26), (0.05, 0.28)], "iron", 20, 0.02), (0, 0, 1.60), scale=(1, 0.88, 1)))
    add("hips", *axle((0, 0, 1.50), (1, 0, 0), 0.24, 1.02))
    add("hips", *plate((0.52, 0.50, 0.10), "red", (0, -0.55, 1.50), (-8, 0, 0), 0.8))
    add("hips", *plate((0.52, 0.44, 0.10), "red", (0, 0.55, 1.52), (8, 0, 180), 0.8))

    # --- torso: a riveted boiler, wide at the shoulders, with a furnace in its chest
    S = (1.12, 0.94, 1)
    body = lathe([(0.05, 1.80), (0.52, 1.82), (0.66, 1.95), (0.86, 2.20), (0.98, 2.55), (1.00, 2.85), (0.92, 3.12), (0.74, 3.28), (0.05, 3.32)], "iron", 32, 0.0)
    add("torso", xf(body, scale=S))
    for z0, z1, r, n in ((2.80, 3.10, 1.06, 4), (2.02, 2.42, 0.96, 3)):
        for k in range(8):
            a = k * 45 + 22.5
            if 225 < a < 315:
                continue  # the furnace mouth
            o = arc(r - 0.16, r + (0.0 if z0 > 2.5 else -0.02), z0, z1, a - 21, a + 21, "red", 7, 0.05, 0.03)
            add("torso", xf(o, scale=S))
            for q in (-16, 16):
                b = math.radians(a + q)
                v = Vector((math.cos(b) * (r - 0.0) * S[0], math.sin(b) * r * S[1], (z0 + z1) / 2))
                add("torso", bolt(v - v.normalized() * 0.02, (math.cos(b), math.sin(b), 0), 0.034))
    for z, r in ((2.62, 1.03), (1.96, 0.76)):
        add("torso", xf(arc(r - 0.06, r + 0.02, z - 0.05, z + 0.05, 0, 360, "brass", 40, 0.01, 0.012), scale=S))
    for k in range(6):  # enamel deck round the neck
        add("torso", xf(arc(0.52, 0.90, 3.10, 3.27, k * 60 + 3, k * 60 + 57, "red", 7, 0.10, 0.03), scale=S))
    # furnace: frame, dark throat, glowing coals behind bars
    f = (0, -0.90, 2.48)
    add("torso", xf(box((1.10, 0.34, 0.86), "iron", 0.05), (0, -0.86, 2.05)))
    add("torso", xf(box((0.92, 0.08, 0.68), "void", 0.01), (0, -1.02, 2.14)))
    for k in range(9):
        x, z = ((k % 5) - 2) * 0.17 + (0.08 if k > 4 else 0), 2.24 + (0.13 if k > 4 else 0)
        add("torso", ball((x, -1.05, z), (0.105, 0.05, 0.085), "glow", (0, k * 30, 0), 10))
    add("torso", xf(box((0.80, 0.03, 0.30), "glow", 0.01), (0, -1.035, 2.42)))
    add("torso", xf(box((1.18, 0.12, 0.10), "brass", 0.02), (0, -1.02, 1.97)), xf(box((1.18, 0.12, 0.10), "brass", 0.02), (0, -1.02, 2.90)))
    # shoulder beam and the brackets that hold the arch
    for s in (-1, 1):
        add("torso", *axle((s * 1.10, 0, 3.02), (1, 0, 0), 0.30, 0.42))
        add("torso", xf(box((0.62, 0.86, 0.12), "iron", 0.03), (s * 1.52, 0.42, 3.02 - 0.06)))
        add("torso", xf(prism([(0, 0), (0.50, 0.0), (0.0, -0.62)], 0.16, "red", 0.02), (s * 1.0, 0.42, 2.98), (0, 0, 0), (s, 1, 1)))
    # tidy tool rail on the back: signal flags, rolled
    add("torso", tube([(0.50, 0.96, 2.15), (0.56, 1.02, 3.1), (0.60, 1.05, 3.9)], 0.028, "brass", 8), tube([(0.60, 1.05, 3.25), (0.605, 1.055, 3.55), (0.61, 1.06, 3.85)], [0.07, 0.085, 0.06], "cream", 10))
    for k in range(4):  # hoses round the flanks
        s = -1 if k % 2 else 1
        z = 2.2 + 0.16 * (k // 2)
        add("torso", tube([(s * 0.35, 0.86, z + 0.5), (s * 0.95, 0.80, z + 0.1), (s * 1.12, 0.1, z - 0.05), (s * 0.78, -0.74, z)], 0.05, "iron" if k < 2 else "red", 10))

    # --- chimney
    add("stack", xf(cyl(0.17, 0.95, "iron", 16, 0.02, r2=0.14), (-0.52, 0.80, 3.05), (-8, -6, 0)))
    for z in (0.10, 0.62):
        add("stack", xf(arc(0.12, 0.215, z, z + 0.09, 0, 360, "brass", 16, 0.015, 0.012), (-0.52, 0.80, 3.05), (-8, -6, 0)))
    add("stack", xf(lathe([(0.15, 0.92), (0.27, 1.06), (0.26, 1.14), (0.18, 1.12), (0.12, 0.98)], "red", 16, 0.0), (-0.52, 0.80, 3.05), (-8, -6, 0)))
    add("stack", xf(cyl(0.13, 0.02, "glow", 14, 0), (-0.52, 0.80, 3.05), (-8, -6, 0)))
    add("stack", xf(cyl(0.165, 0.02, "void", 14, 0, loc=(0, 0, 1.06)), (-0.52, 0.80, 3.05), (-8, -6, 0)))

    # --- head: round iron face, keeper's cap, bristle moustache
    h = (0, -0.70, 3.55)
    add("head", *axle((0, -0.60, 3.36), (1, 0, 0), 0.15, 0.52))
    add("head", ball(h, (0.50, 0.44, 0.42), "iron", sides=28))
    add("head", ball((0, -0.98, 3.52), (0.36, 0.17, 0.27), "cream", sides=24))
    for s in (-1, 1):
        d = Vector((s * 0.20, -1, 0.28))
        e = Vector((s * 0.185, -1.12, 3.56))
        add("head", ring(e, d, 0.108, 0.158, 0.09, "brass", 20), aim(cyl(0.115, 0.05, "void", 18, 0), e - d.normalized() * 0.04, d))
        add("head", ball(e + d.normalized() * 0.01, (0.100, 0.055, 0.100), "glow", (0, 0, s * 11), 16))
        add("head", ball((s * 0.49, -0.70, 3.52), (0.09, 0.15, 0.15), "brass", sides=14), ball((s * 0.55, -0.70, 3.52), (0.05, 0.08, 0.08), "red", sides=12))
    add("head", ball((0, -1.16, 3.44), (0.075, 0.075, 0.065), "brass", sides=14))
    for s in (-1, 1):  # moustache: a boot brush in two sweeps
        for k in range(11):
            t = k / 10
            b = Vector((s * (0.03 + 0.34 * t), -1.14 + 0.13 * t * t, 3.385 + 0.02 * math.sin(t * 3)))
            tip = b + Vector((s * (0.03 + 0.13 * t), -0.05 + 0.02 * t, -0.20 + 0.13 * t * t))
            add("head", tube([b, (b + tip) / 2 + Vector((0, -0.03, 0)), tip], [0.05, 0.045, 0.016], "bristle", 7, subdiv=3))
        add("head", tube([(0, -1.13, 3.40), (s * 0.18, -1.125, 3.405), (s * 0.37, -1.01, 3.40)], 0.034, "brass", 8))
    # cap: band, crown, peak, badge
    cap = [lathe([(0.47, 0.0), (0.50, 0.02), (0.50, 0.14), (0.47, 0.16)], "cream", 32), lathe([(0.46, 0.14), (0.56, 0.22), (0.60, 0.30), (0.56, 0.36), (0.30, 0.40), (0.02, 0.41)], "red", 32),
           arc(0.40, 0.66, 0.0, 0.05, 218, 322, "iron", 18, 0.02, 0.015), arc(0.53, 0.575, 0.185, 0.225, 0, 360, "brass", 32, 0.008, 0.008), ball((0, 0, 0.41), (0.06, 0.06, 0.03), "brass", sides=12)]
    cap += [aim(cyl(0.095, 0.05, "brass", 18, 0.012), (0, -0.49, 0.13), (0, -1, 0.15)), aim(cyl(0.05, 0.03, "glow", 14, 0), (0, -0.525, 0.135), (0, -1, 0.15))]
    for o in cap:
        add("head", xf(xf(o, scale=(1.04, 0.95, 1)), (0, -0.66, 3.76), (-9, 0, 0)))
    for s, n in ((1, "L"), (-1, "R")):  # shutters over the eyes, so it can frown
        add("brow" + n, xf(prism([(-0.17, -0.02), (-0.15, 0.06), (0.15, 0.07), (0.18, 0.0), (0.10, -0.045), (-0.08, -0.05)], 0.12, "red", 0.018), (s * 0.20, -1.15, 3.715), (0, 0, s * 11)))
        add("brow" + n, bolt((s * 0.20, -1.215, 3.725), (0, -1, 0), 0.022))

    # --- furnace doors with a grille of three slots
    for s, n in ((1, "L"), (-1, "R")):
        x = s * 0.255
        add("door" + n, xf(box((0.49, 0.07, 0.72), "iron", 0.02), (x, -1.13, 2.12)))
        add("door" + n, xf(box((0.40, 0.05, 0.20), "red", 0.02), (x, -1.17, 2.16)), xf(box((0.40, 0.05, 0.12), "red", 0.02), (x, -1.17, 2.68)))
        for k in range(3):
            add("door" + n, xf(box((0.34, 0.03, 0.045), "glow", 0.004, 1), (x, -1.157, 2.42 + k * 0.085)))
        add("door" + n, *[bolt((x + a * 0.16, -1.20, z), (0, -1, 0), 0.022) for a in (-1, 1) for z in (2.26, 2.74)])
        add("door" + n, tube([(s * 0.06, -1.19, 2.34), (s * 0.06, -1.25, 2.42), (s * 0.06, -1.25, 2.52), (s * 0.06, -1.19, 2.60)], 0.022, "brass", 8))
        for z in (2.24, 2.72):
            add("door" + n, cyl(0.05, 0.14, "brass", 10, 0.01, loc=(s * 0.50, -1.12, z - 0.07)))

    # --- arms
    for s, n in ((1, "L"), (-1, "R")):
        a, b, c = (Vector(J[k][1]) for k in ("upper" + n, "fore" + n, "claw" if n == "L" else "hammer"))
        add("upper" + n, ball(a, (0.36, 0.38, 0.38), "iron", sides=22), ring(a + Vector((s * 0.25, 0, 0)), (1, 0, 0), 0.16, 0.32, 0.12, "brass", 20))
        u = b - a
        add("upper" + n, aim(cyl(0.18, u.length * 0.8, "iron", 14, 0.02), a + u * 0.15, u), aim(cyl(0.25, u.length * 0.46, "red", 14, 0.035, r2=0.22), a + u * 0.34, u))
        add("upper" + n, ring(a + u * 0.36, u, 0.2, 0.275, 0.07, "brass", 16), ring(a + u * 0.80, u, 0.17, 0.25, 0.06, "iron", 16))
        add("fore" + n, *axle(b, (1, 0, 0), 0.27, 0.50))
        d = c - b
        add("fore" + n, aim(cyl(0.17, d.length * 0.95, "iron", 14, 0.02), b + d * 0.08, d))
        add("fore" + n, aim(cyl(0.27, d.length * 0.60, "red", 12, 0.04, r2=0.38), b + d * 0.24, d))
        add("fore" + n, ring(b + d * 0.27, d, 0.22, 0.305, 0.07, "brass", 18), ring(b + d * 0.80, d, 0.24, 0.42, 0.10, "iron", 18))
        for k in range(3):
            q = d.to_track_quat("Z", "Y") @ Vector((0.325 * math.cos(k * 2.1), 0.325 * math.sin(k * 2.1), 0))
            add("fore" + n, aim(box((0.05, 0.05, d.length * 0.36), "glow", 0.01, 1), b + d * 0.36 + q * 0.98, d))
        add("fore" + n, tube([b + Vector((0, 0.24, 0.1)), b + d * 0.4 + Vector((s * 0.05, 0.42, 0)), b + d * 0.8 + Vector((0, 0.30, 0))], 0.045, "iron", 8))
    # hammer: a banded drum, face down when the arm swings over
    c = Vector(J["hammer"][1])
    m = c + Vector((0, 0, -0.42))
    add("hammer", aim(cyl(0.22, 0.30, "iron", 14, 0.03), c + Vector((0, 0, -0.16)), (0, 0, 1)))
    y = Vector((0, 1, 0))
    add("hammer", aim(cyl(0.44, 1.10, "iron", 16, 0.05), m - y * 0.55, y))
    for t, r, mat, w in ((-0.62, 0.54, "stone", 0.40), (0.62, 0.54, "stone", 0.40)):
        add("hammer", aim(cyl(r, w, mat, 12, 0.06), m + y * (t - w / 2), y))
    for t in (-0.36, 0.36):
        add("hammer", ring(m + y * t, y, 0.40, 0.57, 0.13, "brass", 24, 0.02))
    add("hammer", ring(m, y, 0.40, 0.50, 0.30, "red", 24, 0.03))
    for t in (-0.235, 0.235):
        add("hammer", ring(m + y * t, y, 0.40, 0.455, 0.06, "glow", 28, 0.0))
    for k in range(8):
        q = Vector((math.cos(TAU * k / 8), 0, math.sin(TAU * k / 8)))
        add("hammer", bolt(m + q * 0.495, q, 0.035))
    # claw: palm and three fingers
    c = Vector(J["claw"][1])
    add("claw", aim(cyl(0.24, 0.22, "iron", 16, 0.03), c + Vector((0, 0, -0.14)), (0, 0, 1)), ring(c + Vector((0, 0, -0.10)), (0, 0, 1), 0.2, 0.33, 0.12, "red", 18, 0.02), aim(cyl(0.12, 0.04, "glow", 14, 0), c + Vector((0, 0, -0.17)), (0, 0, 1)))
    for k in range(3):
        o = Vector(J[f"finger{k}"][1])
        q = (o - c).to_2d().to_3d().normalized()
        side = q.cross(Vector((0, 0, 1)))
        add(f"finger{k}", *axle(o, side, 0.085, 0.24))
        kn = o + q * 0.20 + Vector((0, 0, -0.24))
        tip = o + q * 0.02 + Vector((0, 0, -0.56))
        add(f"finger{k}", tube([o, o + q * 0.13 + Vector((0, 0, -0.10)), kn], [0.085, 0.10, 0.09], "red", 9), *axle(kn, side, 0.095, 0.22))
        add(f"finger{k}", spike([kn, kn + Vector((0, 0, -0.14)) + q * 0.02, tip], 0.10, "iron", 9))

    # --- legs
    for s, n in ((1, "L"), (-1, "R")):
        a, b, c = (Vector(J[k + n][1]) for k in ("thigh", "shin", "foot"))
        u, d = b - a, c - b
        add("thigh" + n, ball(a, 0.27, "iron", sides=18), aim(cyl(0.21, u.length * 0.9, "iron", 14, 0.02), a + u * 0.1, u), aim(cyl(0.29, u.length * 0.56, "red", 12, 0.04, r2=0.26), a + u * 0.24, u))
        add("shin" + n, *axle(b, (1, 0, 0), 0.25, 0.54))
        add("shin" + n, aim(cyl(0.18, d.length * 0.95, "iron", 14, 0.02), b + d * 0.05, d), aim(cyl(0.27, d.length * 0.62, "red", 12, 0.04, r2=0.34), b + d * 0.30, d), ring(b + d * 0.88, d, 0.24, 0.37, 0.08, "brass", 18))
        add("shin" + n, *plate((0.30, 0.34, 0.08), "cream", b + Vector((0, -0.30, -0.14)), (12, 0, 0), 0.75))
        x = c.x
        add("foot" + n, xf(prism([(-0.62, 0), (-0.60, 0.13), (0.50, 0.13), (0.54, 0)], 0.76, "iron", 0.03), (x, 0, 0), (0, 0, 90)))
        add("foot" + n, xf(prism([(-0.60, 0.12), (-0.56, 0.26), (-0.18, 0.42), (0.30, 0.42), (0.46, 0.28), (0.48, 0.12)], 0.66, "red", 0.05), (x, 0, 0), (0, 0, 90)))
        add("foot" + n, xf(arc(0.24, 0.37, 0.10, 0.27, 180, 360, "brass", 14, 0.04, 0.02), (x, -0.36, 0), scale=(1, 0.8, 1)), ball((x, 0, 0.42), (0.22, 0.22, 0.12), "iron", sides=16))
        for q in (-1, 1):
            add("foot" + n, *axle((x + q * 0.34, 0.22, 0.24), (1, 0, 0), 0.09, 0.08))
    # prism() runs along X; turned a quarter so -X becomes the toes at -Y

    # --- stone armour, later the piers of the gate
    for s, n in ((1, "L"), (-1, "R")):
        for k, size, rot in (("stoneShoulder", (0.86, 0.92, 0.62), (0, s * 10, 0)), ("stoneChest", (0.70, 0.48, 0.74), (-6, 0, s * 32)), ("stoneBack", (0.84, 0.50, 0.80), (8, 0, 0)), ("stoneThigh", (0.66, 0.46, 0.60), (4, 0, s * 14))):
            at = Vector(J[k + n][1]) + (Vector((s * 0.14, 0, 0.22)) if k == "stoneShoulder" else Vector((0, 0, 0)))
            o = chisel(size, "stone", hash_(k + n), 5, (0.80, 0.95), 0.05, nicks=5)
            add(k + n, xf(xf(o, (0, 0, -size[2] / 2)), at, rot))
            if k != "stoneThigh":  # a brass clamp that holds it on
                add(k + n, xf(xf(box((0.16, size[1] * 1.03, 0.16), "brass", 0.02), (0, 0, -0.08)), at, rot))
    # --- the arch, seven stones; the keystone carries the gate lamp
    for k in range(7):
        a0 = 180 - (k + 1) * 180 / 7
        big = k == 3
        o = arc(1.22 - (0.08 if big else 0), 1.86 + (0.20 if big else (0.05 if k % 2 else 0)), -0.40 - (0.06 if big else 0), 0.40 + (0.06 if big else 0), a0 + 0.8, a0 + 180 / 7 - 0.8, "stone", 4, 0.0, 0.05)
        me = o.data
        for v in me.vertices:
            v.co += Vector((noise.noise(v.co * 2.1 + Vector((k, 0, 0))), noise.noise(v.co * 2.3 + Vector((0, k, 5))), noise.noise(v.co * 1.9 + Vector((7, 0, k))))) * 0.035
        add(f"arch{k}", xf(o, ARCH, (90, 0, 0)))
        for q in (-1, 1):  # a carved band on both faces
            add(f"arch{k}", xf(arc(1.36, 1.50, q * 0.41 - 0.02, q * 0.41 + 0.02, a0 + 2.5, a0 + 180 / 7 - 2.5, "stone", 4, 0.0, 0.015), ARCH, (90, 0, 0)))
    x, y, z = ARCH
    add("arch3", xf(box((0.30, 0.10, 0.36), "brass", 0.03), (x, y - 0.46, z + 1.52)), xf(box((0.20, 0.04, 0.26), "glow", 0.01), (x, y - 0.505, z + 1.57)), xf(box((0.025, 0.05, 0.28), "brass", 0.004, 1), (x, y - 0.525, z + 1.56)))
    add("arch3", xf(box((0.50, 1.0, 0.14), "stone", 0.04), (x, y, z + 2.02)))
    return P


def hash_(s):
    return sum(ord(c) * (i + 3) for i, c in enumerate(s))


def three(v):
    return [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]


if __name__ == "__main__":
    draft, prev = args()
    reset()
    mats()
    P = build()
    if prev:
        obs = [group(k, v) for k, v in P.items()]
        side = "--back" in sys.argv
        preview("gatewarden", obs, prev, cam=(5, 14, 9) if side else (-4, -13, 8.5), look=(0, 0, 2.3), fov=28, res=(900, 1000), spp=8)
        print(sum(len(p.vertices) - 2 for o in obs for p in o.data.polygons), "tris")
    else:
        obs = []
        for i, (k, v) in enumerate(P.items()):  # spread out, so no part shades another in the bake
            for o in v:
                xf(o, tuple(-c for c in J[k][1]))
            obs.append(group(k, v, ((i % 8) * 5, (i // 8) * 5, 0)))
        bake("gatewarden", obs, 2048, spp=8, emissive=True, draft=draft)
        with open(os.path.join(OUT, "gatewarden.json"), "w") as f:
            json.dump({k: {"parent": p, "at": three(at)} for k, (p, at) in J.items()}, f, separators=(",", ":"))
