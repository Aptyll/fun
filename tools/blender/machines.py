"""Teleporter, ring gate, pipework, lamps: worn red enamel over dark iron."""
from kit import *


def mats():
    paint("red", dark="#6a2a2e", mid="#a1453f", light="#c26a59", edge="#eab39a", cavity="#2c1020", top="#b8504a",
          wear=0.85, wear_r=0.035, bump=0.12, ao_dist=0.35, scale=1.3, rough=0.52, metal=0.12, worn_metal=0.3, crisp_top=True, chips=0.95, chip_col="#3a3238", chip_metal=0.55,
          scratches=0.4, runs=0.6, run_col="#451a1c", strokes=0.25, pits=0.25)
    paint("iron", dark="#25232c", mid="#3d3a44", light="#5b5660", edge="#a59a98", cavity="#120e18",
          wear=0.7, wear_r=0.03, bump=0.15, ao_dist=0.3, scale=1.6, rough=0.5, metal=0.7, chips=0.6, chip_col="#7a4a34", scratches=0.35, runs=0.45, run_col="#6b3a26", strokes=0.25)
    paint("ceramic", dark="#8d8494", mid="#c2bac2", light="#e9e2de", edge="#fff6ea", cavity="#41324c",
          wear=0.6, wear_r=0.03, bump=0.1, ao_dist=0.3, scale=1.4, rough=0.5, chips=0.7, chip_col="#6a5c66", scratches=0.25, runs=0.65, run_col="#7a5648", pits=0.2)
    paint("marking", dark="#c9b7ae", mid="#e3d5ca", light="#f3e8dc", edge="#a1453f", cavity="#5a2a30",
          wear=0.6, wear_r=0.012, bump=0.05, ao_dist=0.05, scale=3, rough=0.6, chips=1.0, chip_col="#8a3a38", scratches=0.3)
    paint("seam", dark="#2a1218", mid="#3a1a20", light="#4a2428", cavity="#1a0a12", wear=0, bump=0, rough=0.8)
    paint("brass", dark="#6b4420", mid="#b27a35", light="#e2b25c", edge="#ffe3a0", cavity="#2c1420",
          wear=0.8, wear_r=0.025, bump=0.12, ao_dist=0.25, scale=2, rough=0.4, metal=0.85)
    paint("glow", dark="#58a8ff", mid="#7cc4ff", light="#c0e8ff", emit="#62b4ff", bump=0, wear=0)
    paint("ember", dark="#ff8a30", mid="#ffa040", light="#ffd080", emit="#ff8a2c", bump=0, wear=0)


def bolt(x, y, z, r=0.05):
    return cyl(r, 0.05, "brass", 6, 0.01, 1, loc=(x, y, z))


def ring_bolts(r, z, n, a0=0, size=0.05):
    return [bolt(r * math.cos(TAU * k / n + a0), r * math.sin(TAU * k / n + a0), z, size) for k in range(n)]


def handle(loc, rot, s=1.0, mat="red"):
    """Fat U pipe with collars."""
    p = [tube([(-0.38, 0, 0), (-0.38, 0, 0.34), (-0.26, 0, 0.5), (0.26, 0, 0.5), (0.38, 0, 0.34), (0.38, 0, 0)], 0.085, mat, 10, subdiv=3),
         cyl(0.13, 0.12, "iron", 10, 0.02, loc=(-0.38, 0, 0)), cyl(0.13, 0.12, "iron", 10, 0.02, loc=(0.38, 0, 0)),
         cyl(0.1, 0.07, "ceramic", 10, 0.01, loc=(-0.38, 0, 0.2)), cyl(0.1, 0.07, "ceramic", 10, 0.01, loc=(0.38, 0, 0.2))]
    if mat == "red":  # flaking warning bands
        p += [tube([(x, 0, 0.5), (x + 0.05, 0, 0.5)], 0.088, "marking", 10, subdiv=1) for x in (-0.2, -0.08)]
    return [xf(o, loc, rot, s) for o in p]


def teleporter():
    p = [arc(0.0001, 2.75, -0.3, 0.12, 0, 360, "iron", 48, 0.05, 0.03)]
    # outer enamel ring in eight plates with a gap for each hose
    for k in range(8):
        a = k * 45
        p.append(arc(1.95, 2.62, 0.1, 0.46, a + 3, a + 42, "red", 8, 0.10, 0.045))
        p.append(arc(2.12, 2.44, 0.44, 0.53, a + 9, a + 36, "red", 6, 0.05, 0.02))
        p.append(arc(2.5, 2.72, 0.05, 0.26, a + 12, a + 33, "iron", 5, 0.03, 0.02))
        m = math.radians(a + 45)
        p.append(arc(1.9, 2.7, 0.1, 0.36, a + 43, a + 47, "iron", 2, 0.04, 0.015))
        p.append(box((0.10, 0.34, 0.06), "glow", 0.01, 1, loc=(2.28 * math.cos(m), 2.28 * math.sin(m), 0.35), rot=(0, 0, a + 45 + 90)))
        for q in (10, 35):
            b = math.radians(a + q)
            p.append(bolt(2.53 * math.cos(b), 2.53 * math.sin(b), 0.4, 0.045))
        # panel seams, vents and stencilled marks on every plate
        p.append(arc(2.02, 2.035, 0.42, 0.463, a + 6, a + 39, "seam", 5, bevel=0))
        for q in (13, 32):
            p.append(arc(2.12, 2.44, 0.5, 0.533, a + q, a + q + 0.35, "seam", 1, bevel=0))
        if k % 2:
            for q in range(4):
                p.append(arc(2.2, 2.36, 0.5, 0.534, a + 16 + q * 2.2, a + 17 + q * 2.2, "seam", 1, bevel=0))
        else:
            for q in range(3):
                p.append(arc(2.17, 2.39, 0.5, 0.534, a + 25 + q * 2, a + 26.1 + q * 2, "marking", 1, bevel=0))
    # inner machinery
    p.append(arc(1.42, 1.93, 0.1, 0.36, 0, 360, "iron", 48, 0.05, 0.03))
    for k in range(24):
        p.append(arc(1.55, 1.8, 0.35, 0.385, k * 15 + 3, k * 15 + 12, "glow" if k % 3 else "ceramic", 3, 0.01, 0.006))
    p.append(arc(1.12, 1.4, 0.1, 0.44, 0, 360, "ceramic", 48, 0.06, 0.03))
    for k in range(6):
        p.append(arc(1.08, 1.44, 0.42, 0.5, k * 60 + 22, k * 60 + 38, "red", 4, 0.03, 0.015))
    p.append(arc(0.72, 1.1, 0.1, 0.30, 0, 360, "iron", 40, 0.03, 0.02))
    p.append(arc(0.80, 0.98, 0.29, 0.315, 0, 360, "glow", 40, 0.01, 0))
    p.append(lathe([(0.72, 0.1), (0.72, 0.30), (0.62, 0.34), (0.5, 0.27), (0.01, 0.22)], "ceramic", 32))
    p.append(cyl(0.4, 0.05, "glow", 32, 0.02, loc=(0, 0, 0.23)))
    # generator arm at the back right
    arm = []
    side = [(1.75, 0.0), (1.75, 0.5), (2.25, 0.95), (3.5, 1.35), (4.05, 1.3), (4.3, 0.75), (4.1, 0.0)]
    arm.append(prism(side, 1.05, "red", 0.06))
    arm.append(prism([(2.1, 0.2), (2.1, 0.62), (2.5, 0.88), (3.4, 1.15), (3.8, 1.1), (3.95, 0.7), (3.8, 0.2)], 1.3, "iron", 0.04))
    arm.append(prism([(2.45, 1.0), (2.6, 1.22), (3.6, 1.55), (4.15, 1.46), (4.12, 1.2), (3.5, 1.28)], 0.5, "red", 0.04))
    for k in range(5):
        arm.append(box((0.09, 0.62, 0.12), "iron", 0.02, 1, loc=(2.55 + k * 0.22, 0.0, 1.02 + k * 0.072), rot=(0, -17, 0)))
        if k < 3:
            for s in (-1, 1):
                arm.append(box((0.07, 0.012, 0.26), "marking", 0, loc=(3.62 + k * 0.14, s * 0.526, 0.92), rot=(0, 0, 0)))
    for s in (-1, 1):
        arm.append(box((1.5, 0.012, 0.018), "seam", 0, loc=(3.05, s * 0.526, 1.03), rot=(0, -17, 0)))
        arm.append(box((0.9, 0.06, 0.10), "glow", 0.015, 1, loc=(3.0, s * 0.655, 0.62), rot=(0, -17, 0)))
        arm.append(cyl(0.2, 0.08, "brass", 14, 0.02, loc=(3.72, s * 0.64, 0.62), rot=(90, 0, 0)))
        arm.append(box((1.9, 0.12, 0.16), "ceramic", 0.03, loc=(3.0, s * 0.6, 0.14)))
    arm.append(cyl(0.34, 0.55, "iron", 16, 0.03, loc=(4.3, -0.95, 0)))
    arm.append(cyl(0.39, 0.16, "red", 16, 0.03, loc=(4.3, -0.95, 0.5)))
    arm.append(cyl(0.27, 0.06, "iron", 16, 0.01, loc=(4.3, -0.95, 0.62)))
    for k in range(4):
        arm.append(box((0.46, 0.05, 0.05), "ceramic", 0.01, 1, loc=(4.3, -1.1 + k * 0.1, 0.67)))
    p += [xf(o, (0, 0, 0), (0, 0, 22)) for o in arm]
    # smaller key-shaped foot on the front left, echoing the arm
    foot = [prism([(2.4, 0), (2.4, 0.32), (3.0, 0.36), (3.3, 0.2), (3.3, 0)], 0.7, "red", 0.04),
            cyl(0.5, 0.34, "red", 18, 0.05, loc=(3.35, 0, 0)), cyl(0.27, 0.06, "iron", 18, 0.02, loc=(3.35, 0, 0.33)),
            box((0.8, 0.13, 0.04), "iron", 0.01, 1, loc=(2.85, 0, 0.345))]
    p += [xf(o, (0, 0, 0), (0, 0, 212)) for o in foot]
    # ribbed hoses hugging the rim
    for a in (75, 110, 145, 255, 300, 335):
        r = math.radians(a)
        t = Vector((-math.sin(r), math.cos(r), 0))
        c = Vector((math.cos(r), math.sin(r), 0))
        pts = [c * 2.45 - t * 0.35 + Vector((0, 0, 0.3)), c * 2.95 - t * 0.2 + Vector((0, 0, 0.42)), c * 3.05 + Vector((0, 0, 0.1)), c * 3.0 + t * 0.1 + Vector((0, 0, -0.4))]
        p.append(tube(pts, 0.1, "iron", 10, subdiv=4))
        for q in range(3):
            v = pts[0].lerp(pts[1], 0.25 + q * 0.33)
            p.append(xf(lathe([(0.09, -0.03), (0.14, -0.02), (0.14, 0.02), (0.09, 0.03)], "iron", 10), v, (0, 65, a)))
    p += handle((-1.7, 2.35, 0.3), (0, 0, 35), 1.1)
    p += handle((-2.55, 1.35, 0.25), (0, 0, 62), 1.0)
    return p


def ring_gate():
    """Broken levitation ring that hangs off the cliff, standing upright in XZ."""
    p = []
    for k in range(9):
        a = k * 33 - 40
        if k == 6:
            continue
        p.append(arc(1.62, 2.25, -0.32, 0.32, a + 1, a + 26, "red", 7, 0.08, 0.05))
        p.append(arc(1.75, 2.12, -0.38, 0.38, a + 6, a + 21, "red", 5, 0.05, 0.02))
        for s in (-1, 1):
            z0, z1 = sorted((s * 0.37, s * 0.386))
            p.append(arc(1.84, 1.855, z0, z1, a + 7, a + 20, "seam", 4, bevel=0))
            p.append(arc(2.02, 2.035, z0, z1, a + 7, a + 20, "seam", 4, bevel=0))
            for q in range(3):
                p.append(arc(1.88, 2.0, z0, z1, a + 10 + q * 1.6, a + 10.8 + q * 1.6, "marking" if k % 3 == 0 else "seam", 1, bevel=0))
        p.append(arc(1.55, 2.32, -0.4, 0.4, a + 26.5, a + 32.5, "iron", 3, 0.05, 0.03))
        p.append(arc(1.52, 1.64, -0.1, 0.1, a + 4, a + 23, "glow", 6, 0.01, 0.01))
        for s in (-1, 1):
            for q in range(3):
                b = math.radians(a + 27.9 + q * 1.6)
                p.append(box((0.42, 0.035, 0.03), "glow", 0.006, 1, loc=(1.93 * math.cos(b), 1.93 * math.sin(b), s * 0.405 - 0.015), rot=(0, 0, a + 29.5)))
    return [xf(o, (0, 0, 0), (90, 0, 0)) for o in p]


def lamp():
    p = [cyl(0.34, 0.16, "iron", 8, 0.03), cyl(0.24, 0.14, "red", 8, 0.03, loc=(0, 0, 0.16)),
         tube([(0, 0, 0.2), (0, 0, 1.6), (0.05, 0, 2.5), (0.42, 0, 2.95), (0.72, 0, 2.8)], [0.09, 0.075, 0.07, 0.06, 0.05], "iron", 10, subdiv=5),
         cyl(0.12, 0.2, "red", 8, 0.02, loc=(0, 0, 1.05)), cyl(0.11, 0.08, "brass", 8, 0.02, loc=(0, 0, 1.95)),
         tube([(0.72, 0, 2.82), (0.72, 0, 2.62)], 0.02, "brass", 6, subdiv=1),
         cyl(0.2, 0.1, "iron", 8, 0.02, r2=0.08, loc=(0.72, 0, 2.52)),
         cyl(0.15, 0.32, "ember", 8, 0.02, loc=(0.72, 0, 2.2)), cyl(0.19, 0.07, "iron", 8, 0.02, loc=(0.72, 0, 2.14))]
    for k in range(4):
        a = TAU * k / 4
        p.append(box((0.035, 0.035, 0.36), "iron", 0.006, 1, loc=(0.72 + 0.165 * math.cos(a), 0.165 * math.sin(a), 2.18)))
    return p


def pod():
    """Squat supply pod, half red shell and half ceramic cradle."""
    p = [arc(0.0001, 0.95, 0, 0.18, 0, 360, "ceramic", 28, 0.08, 0.04), arc(0.6, 1.02, 0.12, 0.3, 200, 340, "ceramic", 10, 0.06, 0.03),
         box((1.15, 1.05, 0.72), "red", 0.10, 3, 0.84, loc=(0, 0, 0.3)), box((1.22, 0.5, 0.52), "iron", 0.05, 2, 0.95, loc=(0, 0, 0.26)),
         box((0.8, 0.76, 0.14), "red", 0.04, 2, 0.85, loc=(0, 0, 1.0)), box((0.4, 0.4, 0.1), "iron", 0.02, 2, loc=(0, 0, 1.13))]
    for sx in (-1, 1):
        p.append(prism([(-0.14, 0), (-0.2, 0.2), (0.0, 0.42), (0.14, 0.42), (0.18, 0.14), (0.06, 0)], 0.05, "glow", 0.01, 1, loc=(sx * 0.26, -0.50, 0.42), rot=(-8, 0, 0)))
        p.append(tube([(sx * 0.52, -0.3, 0.3), (sx * 0.74, -0.2, 0.5), (sx * 0.7, 0.2, 0.7), (sx * 0.46, 0.3, 0.8)], 0.07, "iron", 8, subdiv=4))
    p += [box((0.86, 0.02, 0.012), "seam", 0, loc=(0, y, 1.014)) for y in (-0.41, 0.41)]
    p += [box((0.055, 0.17, 0.012), "marking", 0, loc=(0.16 + q * 0.09, -0.26, 1.137)) for q in range(3)]
    return p + ring_bolts(0.86, 0.17, 8, 0.2, 0.04)


def wreck():
    """Fallen harvester limb: large enamel shells over ribs and hoses."""
    p = []
    for k, (x, s) in enumerate([(-1.5, 1.0), (0.1, 1.15), (1.65, 0.9)]):
        lines = [box((0.02, 1.13, 0.012), "seam", 0, loc=(-0.12 + q * 0.09, 0, 1.268), rot=(0, 3, 0)) for q in (-2, 4)]
        lines += [box((1.15, 0.012, 0.02), "seam", 0, loc=(0, -0.553, 0.62)), box((0.02, 0.012, 0.5), "seam", 0, loc=(-0.42, -0.553, 0.62)),
                  box((0.02, 0.012, 0.42), "seam", 0, loc=(0.44, -0.553, 0.62))]
        lines += [box((0.06, 0.013, 0.2), "marking", 0, loc=(0.5 + q * 0.1 - 0.95, -0.553, 0.36), rot=(0, 14, 0)) for q in range(4)] if k == 1 else []
        for o in (*lines, prism([(-0.75, 0), (-0.8, 0.7), (-0.4, 1.25), (0.45, 1.3), (0.8, 0.8), (0.7, 0)], 1.1, "red", 0.08),
                  prism([(-0.35, 1.1), (-0.25, 1.42), (0.3, 1.46), (0.42, 1.12)], 0.66, "red", 0.04),
                  box((1.0, 1.24, 0.34), "iron", 0.04, loc=(0, 0, 0.2)),
                  box((0.5, 0.06, 0.12), "glow", 0.01, 1, loc=(0.05, -0.565, 0.85), rot=(0, 8, 0))):
            p.append(xf(o, (x, 0, k * 0.22), (0, -6 - k * 5, k * 7 - 7), s))
    for k in range(9):
        p.append(xf(lathe([(0.3, -0.07), (0.42, -0.05), (0.42, 0.05), (0.3, 0.07)], "iron", 12), (-2.5 - k * 0.17, 0, 0.62 - k * 0.055), (0, 78, 0)))
    p.append(tube([(-1.5, -0.62, 0.9), (-0.5, -0.85, 1.25), (0.8, -0.8, 1.1), (2.0, -0.62, 1.0), (2.9, -0.7, 0.2)], 0.1, "red", 10, subdiv=6))
    p.append(tube([(-1.8, 0.5, 1.1), (-0.8, 0.5, 1.9), (0.4, 0.4, 2.0), (1.8, 0.5, 1.6)], 0.085, "iron", 10, subdiv=6))
    p.append(xf(lathe([(0.42, -0.16), (0.62, -0.12), (0.62, 0.12), (0.42, 0.16), (0.42, 0.0)], "ceramic", 20), (3.0, -0.75, 0.55), (68, 12, 20)))
    p.append(xf(cyl(0.40, 0.06, "glow", 20, 0.01), (3.0, -0.72, 0.55), (68, 12, 20)))
    return p


def ring_post():
    """Bent antenna post with halo rings."""
    p = [cyl(0.5, 0.25, "iron", 12, 0.04), cyl(0.36, 0.3, "red", 12, 0.05, loc=(0, 0, 0.22)),
         tube([(0, 0, 0.3), (0.1, 0, 1.6), (-0.05, 0, 3.0), (0.25, 0, 4.4)], [0.15, 0.12, 0.10, 0.08], "red", 10, subdiv=5),
         tube([(-0.3, 0.1, 0.2), (-0.34, 0.1, 1.4), (-0.05, 0.05, 2.6)], 0.06, "iron", 8, subdiv=5),
         cyl(0.19, 0.22, "iron", 10, 0.03, loc=(0.1, 0, 1.55)), cyl(0.16, 0.2, "brass", 10, 0.03, loc=(-0.04, 0, 2.95))]
    for z, r, x in ((2.15, 0.62, 0.5), (3.7, 0.5, -0.4)):
        p.append(xf(arc(r - 0.13, r, -0.09, 0.09, 0, 360, "iron", 28, 0.03, 0.02), (x, 0, z), (74, 14, 0)))
        p.append(xf(arc(r - 0.16, r - 0.12, -0.03, 0.03, 0, 360, "glow", 28, 0.0, 0), (x, 0, z), (74, 14, 0)))
    p.append(xf(arc(0.1, 0.2, -0.05, 0.05, 0, 360, "ceramic", 16, 0.02, 0.01), (0.25, 0, 4.45), (90, 0, 0)))
    return p


def build():
    reset()
    mats()
    return [group("teleporter", teleporter(), (-6, 0, 0)), group("ring_gate", ring_gate(), (2, 0, 2.4)), group("lamp", lamp(), (5.5, 0, 0)),
            group("pod", pod(), (8, 0, 0)), group("wreck", wreck(), (-5, 7, 0)), group("ring_post", ring_post(), (3, 6, 0)),
            group("handles", handle((0, 0, 0), (0, 0, 0)) + handle((0.1, 0.5, 0), (0, 0, 4), 0.95), (10.5, 0, 0)),
            group("rail", [o for k in range(4) for o in handle((k * 0.02, k * 0.42, 0), (0, 0, 0), 0.95, "iron")], (10.5, 4, 0))]


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    if prev:
        preview("machines", o, prev, cam=(1, -26, 24), look=(1, 2, 0.8), fov=36, res=(1280, 720), spp=10)
    else:
        bake("machines", o, 2048, spp=5, emissive=True, draft=draft, margin=0.002)
