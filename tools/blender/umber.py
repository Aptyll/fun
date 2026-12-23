"""Umber: the old glassblower of Glasswood, a mole who taught Tallow and is still fond of him.

She sees very little, so her spectacles are enormous and her eyes behind them are too. She knows light by its warmth and glass by its ring.
Mauve velvet and a honey-coloured shawl keep her readable in the blue cave. Her lantern is a glass bubble at the end of her blowpipe.
"""
from folkparts import *

JOINTS = {"body": (0, 0, 0), "head": (0, -0.10, 0.98), "lids": (0, -0.10, 0.98), "arm": (-0.33, -0.04, 0.85), "lantern": (0.60, -0.50, 1.44)}
R = curve([(0.10, 0.28), (0.24, 0.43), (0.50, 0.465), (0.78, 0.40), (0.98, 0.28), (1.10, 0.16)])
DEEP = 0.90


def paints():
    fur("velvet", "#5e4c74", "#8e78a4", "#bca6cc", "#e2d2ea", "#342848", bump=0.18)
    paint("paw", dark="#c07c68", mid="#e8ab92", light="#ffd2bc", edge="#ffeadc", cavity="#74443e", wear=0.35, wear_r=0.012, bump=0.12, ao_dist=0.12, scale=4, rough=0.65)
    cloth("shawl", "#b86a1c", "#e89a34", "#ffc668", "#ffeab0", "#6c3420", bump=0.4)
    cloth("linen", "#b8ac9c", "#e0d6c4", "#f8f2e4", "#ffffff", "#75676c")
    cloth("skirt", "#1f5a5e", "#34868a", "#6cb8b4", "#b8e6dc", "#142f3c")
    paint("silver", dark="#a8a4b8", mid="#d8d6e2", light="#f8f6fc", edge="#ffffff", cavity="#6c6880", wear=0.3, wear_r=0.01, bump=0.25, ao_dist=0.08, scale=5, streak=(1.5, 1.5, 0.4), rough=0.8)
    paint("beadA", dark="#2c8c8c", mid="#58c4bc", light="#b0f0e2", edge="#f0fffa", cavity="#1c4c54", wear=0.3, wear_r=0.008, bump=0.02, scale=4, rough=0.12)
    paint("beadB", dark="#5c6cc0", mid="#8ea2e8", light="#d0dcff", edge="#ffffff", cavity="#303a74", wear=0.3, wear_r=0.008, bump=0.02, scale=4, rough=0.12)
    paint("hot", dark="#ff9a3c", mid="#ffb75a", light="#ffdf9c", emit="#ff8a28", bump=0, wear=0, rough=0.15)


def on(deg, z, off):
    a, q = math.radians(deg), R(z) + off
    return V((q * math.sin(a), -q * math.cos(a) * DEEP, z))


def paw(h, d, up, s):
    """Broad digging hand with five blunt claws."""
    h, d, up = V(h), V(d).normalized(), V(up).normalized()
    side = d.cross(up).normalized() * s
    up = side.cross(d).normalized() * s
    fr = Matrix((side, d, up)).transposed().to_4x4()
    pm = ball((0, 0, 0), (0.118, 0.112, 0.050), "paw")
    pm.data.transform(Matrix.Translation(h) @ fr)
    parts, claws = [pm], []
    for k in range(5):
        a = math.radians(-58 + 29 * k)
        q = h + side * math.sin(a) * 0.105 + d * math.cos(a) * 0.100
        g = (side * math.sin(a) + d * math.cos(a)).normalized()
        parts.append(tube([h + (q - h) * 0.4, q, q + g * 0.045], [0.036, 0.034, 0.026], "paw", 8, subdiv=2))
        claws.append(tube([q + g * 0.030, q + g * 0.075, q + g * 0.110 - up * 0.012], [0.024, 0.020, 0.009], "linen", 8, subdiv=2))
    return [melt(parts, 0.015, 3)] + claws


def body():
    p = [melt([trunk(R, 0.10, 1.10, DEEP, "velvet")] + [ball((s * 0.27, -0.02, 0.86), (0.14, 0.14, 0.12), "velvet") for s in (-1, 1)], 0.024, 6)]
    for s in (-1, 1):
        p += paw((s * 0.20, -0.36, 0.055), (s * 0.22, -1, -0.06), (0, 0, 1), s)
    p.append(tube([(0, 0.40, 0.24), (0, 0.52, 0.22), (0.03, 0.60, 0.28)], [0.055, 0.040, 0.018], "paw", 9))
    # long skirt and a scorched leather apron over it
    p.append(wrap(R, 0.10, 0.62, 0, 360, 0.030, DEEP, "skirt", thick=0.026, folds=13, fold=0.020, flare=0.055, nu=64, nv=8))
    p.append(tube([on(a, 0.112, 0.090 + 0.020 * math.sin(13 * math.radians(a))) for a in range(0, 361, 9)], 0.014, "linen", 6, subdiv=1))
    p.append(wrap(R, 0.20, 0.86, -46, 46, 0.075, DEEP, "leather", thick=0.030, folds=6, fold=0.010, flare=0.030, nu=18, nv=9))
    p.append(tube([on(a, 0.61, 0.095) for a in range(0, 361, 20)], 0.021, "leather", 8, subdiv=2))
    p.append(wrap(R, 0.36, 0.52, -36, 36, 0.105, DEEP, "leather", thick=0.024, nu=12, nv=3))
    p.append(tube([on(a, 0.525, 0.118) for a in (-37, -18, 0, 18, 37)], 0.012, "linen", 6))
    # tools in the apron pocket: shears, a wooden paddle, a rod with a hot tip
    for a, L, m, tip in ((-24, 0.15, "iron", None), (-13, 0.17, "wood", "wood"), (22, 0.16, "iron", "hot")):
        o = on(a, 0.50, 0.115)
        t = o + V((math.sin(math.radians(a)) * 0.05, -0.035, L))
        p.append(tube([o, t], 0.013, m, 7))
        if tip == "wood":
            p.append(xf(box((0.055, 0.018, 0.085), "wood", 0.007), t))
        elif tip:
            p.append(ball(t, 0.026, "hot", sides=12))
        else:
            p.append(aim(arc(0.017, 0.030, -0.007, 0.007, 0, 360, "iron", 12, 0.002, 0.002, rot=(0, 90, 0)), t + V((0, 0, 0.02)), (0, 0, 1)))
    # a string of glass beads at the waist
    for k in range(9):
        a = 52 + 11 * k
        p.append(ball(on(a, 0.555 - 0.05 * math.sin(math.pi * k / 8), 0.105), 0.036 if k % 2 else 0.028, "beadA" if k % 2 else "beadB", sides=14))
    # knitted shawl, crossed at the front and pinned
    SH = curve([(0.66, 0.50), (0.84, 0.475), (0.98, 0.375), (1.12, 0.205)])
    hug = lambda z: -0.62 * max(0.0, z - 0.90)  # leans forward to close round the neck
    drop = lambda a: 0.10 * abs(math.sin(a)) - 0.10 * max(0.0, -math.cos(a)) + 0.02 * math.sin(16 * a)
    p.append(wrap(SH, 0.76, 1.12, 0, 360, 0.034, DEEP, "shawl", hug, thick=0.034, folds=16, fold=0.014, flare=0.030, nu=72, nv=8, hem=drop))
    for k in range(26):  # fringe
        a = TAU * k / 26
        z = 0.76 + drop(a)
        q = SH(z) + 0.066
        o = V((q * math.sin(a), -q * math.cos(a) * DEEP, z + 0.006))
        p.append(tube([o, o + V((0.012 * math.sin(a), -0.012 * math.cos(a), -0.040)), o + V((0.008 * math.sin(a), -0.008 * math.cos(a), -0.080))], [0.013, 0.012, 0.015], "linen", 6, subdiv=2))
    p.append(ball((0, -0.450, 0.955), (0.050, 0.030, 0.050), "beadA", sides=16))
    p.append(xf(arc(0.046, 0.064, -0.012, 0.012, 0, 360, "brass", 18, 0.004, 0.004, rot=(68, 0, 0)), (0, -0.452, 0.955)))
    # left arm with the blowpipe
    h = V((0.52, -0.42, 0.72))
    p.append(melt([tube([(0.28, -0.03, 0.86), (0.47, -0.05, 0.72), (0.52, -0.22, 0.67), h + V((0, 0.08, -0.01))], [0.125, 0.112, 0.092, 0.078], "velvet", 13)], 0.020, 4))
    p.append(aim(arc(0.075, 0.108, 0, 0.08, 0, 360, "linen", 16, 0.008, 0.014), h + V((0.0, 0.135, -0.025)), (0, -1, 0.15)))
    p += paw(h + V((0.010, -0.030, 0.0)), (0.75, -0.75, 0.10), (0.65, 0.65, 0.2), -1)
    a, b = V((0.545, -0.445, 0.0)), V((0.60, -0.50, 1.46))
    p.append(tube([a, a.lerp(b, 0.5), b], 0.020, "iron", 9))
    p.append(aim(cyl(0.031, 0.32, "wood", 12, 0.008), a.lerp(b, 0.38), b - a))
    p.append(aim(cyl(0.030, 0.05, "brass", 12, 0.006), a, b - a))
    p.append(aim(cyl(0.030, 0.05, "brass", 12, 0.006), a.lerp(b, 0.90), b - a))
    return p


C = V((0, -0.24, 1.18))
EYES = [(C + V((s * 0.112, -0.170, 0.055)), V((s * 0.30, -1, 0.20))) for s in (-1, 1)]


def head():
    p = [melt([ball(C, (0.225, 0.225, 0.205), "velvet"), ball(C + V((0, -0.16, -0.050)), (0.130, 0.150, 0.100), "velvet"), ball((0, -0.12, 1.02), (0.18, 0.17, 0.13), "velvet"),
               tube([C + V((0, -0.24, -0.050)), C + V((0, -0.34, -0.035)), C + V((0, -0.40, -0.005))], [0.082, 0.056, 0.040], "velvet", 12)], 0.020, 5)]
    # upturned pink nose with a few pads around it
    n = C + V((0, -0.415, 0.004))
    p.append(ball(n, (0.044, 0.034, 0.038), "paw", sides=16))
    for k in range(6):
        a = TAU * k / 6 + 0.5
        p.append(ball(n + V((0.040 * math.cos(a), -0.008, 0.034 * math.sin(a))), 0.016, "paw", sides=10))
    for s in (-1, 1):
        p.append(tube([C + V((0, -0.325, -0.098)), C + V((s * 0.05, -0.290, -0.120)), C + V((s * 0.105, -0.215, -0.108))], [0.008, 0.009, 0.005], "pupil", 6))
        # white whiskers and cheek fur
        p += tufts([(C + V((s * 0.085, -0.285, -0.060 - 0.022 * k)), (s, -0.25, 0.10 - 0.38 * k), 0.15 - 0.015 * k, 0.017) for k in range(4)], "silver")
        p += tufts([(C + V((s * 0.195, -0.05, -0.06 - 0.045 * k)), (s, -0.1, -0.5 - 0.3 * k), 0.12, 0.045) for k in range(3)], "silver")
        e, d = EYES[(s + 1) // 2]
        d = d.normalized()
        g = V(e) + d * 0.052
        p.append(aim(arc(0.092, 0.114, -0.016, 0.018, 0, 360, "brass", 30, 0.005, 0.006), g, d))
        p.append(tube([g + V((s * 0.100, 0.02, 0.01)), g + V((s * 0.135, 0.12, 0.02)), C + V((s * 0.215, 0.05, 0.05))], 0.010, "brass", 6))
        # thin brows above the frames
        for k in range(4):
            o = V(e) + V((s * (-0.055 + 0.040 * k), 0.000 + 0.012 * k, 0.118 + 0.014 * math.sin(k)))
            p.append(spike([o, o + V((s * 0.025, -0.030, 0.026)), o + V((s * 0.070, -0.030, 0.018 - 0.010 * k))], 0.020, "silver", 7))
    g0, g1 = [V(e) + V(d).normalized() * 0.060 for e, d in EYES]
    p.append(tube([g0 + V((0.090, 0, 0.015)), (g0 + g1) / 2 + V((0, -0.012, 0.030)), g1 + V((-0.090, 0, 0.015))], 0.010, "brass", 7))
    for e, d in EYES:
        p += eye(e, d, 0.088, size=0.60, tall=1.0)
    # silver hair in a bun, held with two glass rods, and a scarf band
    p.append(melt([ball(C + V((0, 0.045, 0.075)), (0.222, 0.205, 0.165), "silver"), ball(C + V((0, -0.05, 0.165)), (0.13, 0.085, 0.055), "silver")], 0.022, 4))
    b = C + V((0, 0.115, 0.275))
    bun = lathe([(0.02, -0.085), (0.095, -0.065), (0.128, 0.0), (0.105, 0.065), (0.03, 0.095), (0.004, 0.095)], "silver", 30)
    for v in bun.data.vertices:
        a = math.atan2(v.co.y, v.co.x) + v.co.z * 7
        v.co.xy *= 1 + 0.05 * math.sin(a * 6)
    p.append(xf(bun, b, (-16, 0, 0)))
    p.append(xf(arc(0.088, 0.118, -0.020, 0.020, 0, 360, "shawl", 22, 0.004, 0.008), b + V((0, 0.016, -0.066)), (-16, 0, 0)))
    for s, m in ((-1, "beadA"), (1, "beadB")):
        o, d = b + V((-s * 0.10, -0.03, -0.055)), V((s, 0.10, 0.55)).normalized()
        p.append(tube([o, o + d * 0.32], 0.011, m, 7))
        p.append(ball(o + d * 0.33, 0.030, m, sides=14))
    return p


def lids():
    return [o for e, d in EYES for o in lid(e, d, 0.088, "velvet", "pupil", 1.0)]


def arm():
    h = V((-0.50, -0.42, 0.72))
    p = [melt([tube([(-0.28, -0.03, 0.86), (-0.48, -0.05, 0.71), (-0.51, -0.22, 0.67), h + V((0, 0.08, -0.01))], [0.125, 0.112, 0.092, 0.078], "velvet", 13)], 0.020, 4)]
    p.append(aim(arc(0.075, 0.108, 0, 0.08, 0, 360, "linen", 16, 0.008, 0.014), h + V((0.0, 0.135, -0.025)), (0, -1, 0.15)))
    return p + paw(h + V((0, -0.02, 0.01)), (0.12, -1, 0.10), (0.35, 0, 1), 1)


def lantern():
    """A glass bubble, still soft: its middle is 0.15 above the joint."""
    d = V((0.055, -0.055, 1.46)).normalized()
    q = [lathe([(0.018, -0.01), (0.030, 0.015), (0.045, 0.035), (0.098, 0.075), (0.128, 0.140), (0.122, 0.195), (0.088, 0.245), (0.045, 0.268), (0.004, 0.272)], "hot", 26),
         arc(0.024, 0.040, -0.012, 0.012, 0, 360, "brass", 14, 0.003, 0.003)]
    for k in range(3):  # trails of cooler glass wound round it
        q.append(tube([((0.004 + r) * math.cos(a), (0.004 + r) * math.sin(a), z) for a, r, z in
                       [(TAU * (k / 3 + 0.55 * t), 0.128 * math.sin(math.pi * (0.16 + 0.70 * t)) ** 0.75, 0.045 + 0.205 * t) for t in [i / 8 for i in range(9)]]], 0.010, "beadA", 6, subdiv=2))
    return [aim(x, JOINTS["lantern"], d) for x in q]


if __name__ == "__main__":
    make("umber", JOINTS, {"body": body, "head": head, "lids": lids, "arm": arm, "lantern": lantern}, paints, look=0.8, fov=21)
