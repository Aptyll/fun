"""The Emberblade, tall: a warrior eight heads high in fitted steel and deep crimson, with lines of ember light let into the plates.

Same bones, objects and cloth sheets as hero.py had, so every clip, cloak and mail finds what it needs; the proportions are new.
Two heads for one body: `hood` (darkness, a hint of a face, two gold eyes) and `face` (hood laid back).
Usage: warden.py [--head=face|hood] [--draft] [--preview=out.png] [--grey]
"""
import json

import hero as H
from forge import *

# bone: (parent, position) in Blender axes, facing -Y, +X is the hero's left
RIG = {"hips": (None, (0, 0, 1.13)), "spine": ("hips", (0, 0.004, 1.25)), "chest": ("spine", (0, 0.010, 1.43)),
       "neck": ("chest", (0, 0.022, 1.750)), "head": ("neck", (0, 0.012, 1.812)),
       "tail0": ("head", (0, 0.170, 1.947)), "tail1": ("tail0", (0, 0.205, 1.857)), "tail2": ("tail1", (0, 0.220, 1.752)), "tail3": ("tail2", (0, 0.222, 1.652))}
for n, s in (("L", 1), ("R", -1)):
    RIG.update({
        "clav" + n: ("chest", (s * 0.06, 0.006, 1.725)), "pad" + n: ("clav" + n, (s * 0.215, 0.012, 1.725)), "arm" + n: ("clav" + n, (s * 0.218, 0.014, 1.715)),
        "fore" + n: ("arm" + n, (s * 0.425, 0.022, 1.468)), "hand" + n: ("fore" + n, (s * 0.603, -0.006, 1.255)),
        "thigh" + n: ("hips", (s * 0.098, 0, 1.095)), "shin" + n: ("thigh" + n, (s * 0.112, -0.006, 0.590)),
        "foot" + n: ("shin" + n, (s * 0.118, 0.026, 0.105)), "toe" + n: ("foot" + n, (s * 0.124, -0.115, 0.030))})
ORDER = list(RIG)
AT = {k: Vector(p) for k, (_, p) in RIG.items()}
CLOTH, EYES = {}, []
HAND = 0.94
GRIP = 0.088 * HAND

# the older parts that are kept (hands) find their bones and sizes here
H.AT.clear()
H.AT.update(AT)
H.HAND, H.GRIP = HAND, GRIP

TORSO = [(1.03, 0.150, 0.104, 0.006), (1.10, 0.160, 0.108, 0.006), (1.17, 0.148, 0.098, 0.004), (1.26, 0.128, 0.090, 0.002), (1.34, 0.132, 0.094, 0.002), (1.44, 0.152, 0.106, 0.004),
         (1.55, 0.188, 0.120, 0.006), (1.63, 0.202, 0.118, 0.010), (1.70, 0.184, 0.098, 0.016), (1.750, 0.108, 0.076, 0.022), (1.785, 0.066, 0.066, 0.024), (1.80, 0.062, 0.064, 0.022)]


def at(z, th, grow=0.0):
    """Point on the trunk at height z; th in degrees, 0 is the front, + is the hero's left."""
    T = np.array(TORSO)
    a, b, c = (float(np.interp(z, T[:, 0], T[:, i])) for i in (1, 2, 3))
    t = math.radians(th)
    return np.array(((a + grow) * math.sin(t), c - (b + grow) * math.cos(t), z))


def mats():
    oil("steel", "#283046", "#465069", "#6a7592", edge="#b9c3db", deep="#171523", rough=0.46, metal=0.50, cuts=(0.40, 0.74), brush=0.20, size=1.2, wear=0.85, wear_r=0.0035, soft=0.06, ao_dist=0.05, rise=(0.0, 1.9, 0.38))
    oil("shin", "#38425b", "#5f6a87", "#8c97b3", edge="#c4cde3", deep="#171523", rough=0.55, metal=0.40, cuts=(0.38, 0.72), brush=0.20, size=1.2, wear=0.85, wear_r=0.0035, soft=0.06, ao_dist=0.05)
    oil("thigh", "#393641", "#575360", "#7a7580", edge="#a59fa6", deep="#19151d", rough=0.84, metal=0.10, cuts=(0.40, 0.74), brush=0.24, size=1.3, wear=0.6, wear_r=0.0035, soft=0.10, ao_dist=0.05)
    oil("dark", "#262a3c", "#3d4560", "#667193", edge="#aab5d4", deep="#12111b", rough=0.52, metal=0.45, cuts=(0.42, 0.78), brush=0.20, size=1.2, wear=0.8, wear_r=0.003, soft=0.06, ao_dist=0.05)
    oil("suit", "#2b2431", "#43394a", "#62566a", edge="#83768c", deep="#15101a", rough=0.86, cuts=(0.42, 0.76), brush=0.30, size=1.4, wear=0.25, bump=0.10, soft=0.10)
    oil("leather", "#38252a", "#5a3d3d", "#85604f", edge="#b48c6c", deep="#180e13", rough=0.80, cuts=(0.40, 0.74), brush=0.30, size=1.6, wear=0.6, wear_r=0.004, bump=0.10)
    oil("crimson", "#4e0d1d", "#7f1a28", "#a82c30", edge="#cf5a45", deep="#2a0815", rough=0.92, cuts=(0.42, 0.74), brush=0.28, size=0.9, grain=(1.5, 1.5, 0.45), wear=0.45, wear_r=0.006, soft=0.12, ao_dist=0.12, rise=(0.35, 1.8, 0.42))
    oil("lining", "#2c1224", "#4a1f35", "#6d3044", edge="#8b4454", deep="#170a14", rough=0.94, cuts=(0.42, 0.78), brush=0.25, size=0.9, grain=(1.5, 1.5, 0.45), wear=0.2, soft=0.12, ao_dist=0.12)
    oil("gold", "#7a4b24", "#bd8640", "#ecc472", edge="#fff0c4", deep="#33171a", rough=0.42, metal=0.70, cuts=(0.38, 0.72), brush=0.2, size=2, wear=0.7, wear_r=0.003, ao_dist=0.03)
    oil("ember", "#ff8a26", "#ffa840", "#ffd384", deep="#ff7a1c", rough=0.6, brush=0, wear=0, ao=0, emit="#ff9a30")
    oil("blade", "#363e55", "#5d6884", "#8a95b2", edge="#dbe3f4", deep="#1c1a28", rough=0.34, metal=0.65, cuts=(0.38, 0.66), brush=0.22, size=0.9, grain=(1.6, 1, 0.4), wear=0.9, wear_r=0.004, soft=0.08, ao_dist=0.03)
    MATS["char"] = MATS["leather"]  # gloves


# ------------------------------------------------------------------ weights

def torso_weight(p):
    w = along(("hips", None, 0), ("spine", 1.20, 0.12), ("chest", 1.36, 0.14), ("neck", 1.755, 0.05))(lambda q: q.z)(p)
    n, s = ("L", 1) if p.x > 0 else ("R", -1)
    d = (AT["fore" + n] - AT["arm" + n]).normalized()
    t = (p - AT["arm" + n]).dot(d)
    a = min(1, max(0, (t + 0.045) / 0.11)) * min(1, max(0, (p.x * s - 0.165) / 0.06))
    cl = min(1, max(0, (p.x * s - 0.08) / 0.11)) * min(1, max(0, (p.z - 1.60) / 0.08)) * 0.7
    f = min(1, max(0, ((p - AT["fore" + n]).dot(d) + 0.04) / 0.08))
    out = {k: x * (1 - a) * (1 - cl) for k, x in w.items()}
    out["clav" + n] = (1 - a) * cl
    out["arm" + n], out["fore" + n] = a * (1 - f), a * f
    return out


def leg_weight(p):
    n = "L" if p.x > 0 else "R"
    w = along(("hips", None, 0), ("thigh" + n, -1.04, 0.13), ("shin" + n, -0.59, 0.09), ("foot" + n, -0.12, 0.05))(lambda q: -q.z)(p)
    mid = max(0.0, 1 - abs(p.x) / 0.045) * 0.5 if p.z > 0.95 else 0
    if mid:
        w = {k: v * (1 - mid) for k, v in w.items()}
        w["hips"] = w.get("hips", 0) + mid
    return w


def foot_weight(p):
    n = "L" if p.x > 0 else "R"
    w = along(("shin" + n, None, 0), ("foot" + n, -0.13, 0.05))(lambda q: -q.z)(p)
    if p.z < 0.13:
        t = min(1, max(0, (-0.095 - p.y) / 0.05))
        w = {k: v * (1 - t) for k, v in w.items()}
        w["toe" + n] = t
    return w


# ------------------------------------------------------------------ body

def suit():
    """A close dark suit of quilted leather: neck, trunk and arms in one."""
    fs = [column(TORSO), limb((-0.15, 0.014, 1.705), (0.15, 0.014, 1.705), 0.060, 0.060)]
    for x in (1, -1):  # the muscle that rises from shoulder to neck
        fs.append(limb((x * 0.034, 0.034, 1.795), (x * 0.165, 0.022, 1.740), 0.030, 0.042))
    for n in "LR":
        a, e, h = AT["arm" + n], AT["fore" + n], AT["hand" + n]
        fs.append(blend(0.03, limb(a, a.lerp(e, 0.45), 0.072, 0.066), limb(a.lerp(e, 0.4), e, 0.066, 0.049), limb(e, e.lerp(h, 0.30), 0.048, 0.049), limb(e.lerp(h, 0.30), h, 0.049, 0.030)))
    f = blend(0.045, *fs)
    # folds only where cloth really gathers: waist and elbow
    f = ripple(f, 0.0035, lambda p: np.sin(p[:, 2] * 210 + 9 * np.abs(p[:, 0])) * np.exp(-((np.abs(p[:, 0]) - 0.42) / 0.035) ** 2))
    return skin(clay(f, (-0.68, -0.18, 1.02), (0.68, 0.20, 1.88), 0.010, "suit", 4200), torso_weight, ORDER)


def trousers():
    f = blend(0.05, ball((0, 0.008, 1.08), (0.150, 0.108, 0.10)), ball((0, 0.045, 1.05), (0.128, 0.085, 0.085)))
    legs = []
    for n in "LR":
        t, k, a = AT["thigh" + n], AT["shin" + n], AT["foot" + n]
        legs.append(blend(0.03, limb(t, k, 0.092, 0.056), limb(k, a, 0.052, 0.036), limb(t + Vector((0, 0.018, -0.06)), k + Vector((0, 0.016, 0.12)), 0.080, 0.056), ball(k + Vector((0, 0.034, -0.13)), (0.050, 0.046, 0.105))))
    f = blend(0.022, f, *legs)
    f = ripple(f, 0.003, lambda p: np.sin(p[:, 2] * 150 + p[:, 0] * 40) * np.exp(-((p[:, 2] - 0.62) / 0.05) ** 2) * (p[:, 1] > 0))
    return skin(clay(f, (-0.28, -0.18, 0.08), (0.28, 0.20, 1.18), 0.010, "suit", 2600), leg_weight, ORDER)


def wrap(a, b, rows, angles, out, point=(), lean=0.0):
    """Grid around the line a-b. rows: [(t, radius)], angles from `out`. `point` maps a column to (dt of the first row, dt of the last row, extra radius)."""
    A, L = np.array(a), (Vector(b) - Vector(a)).length
    X, Y, D = (np.array(q) for q in H.frame(a, b, out))
    G = []
    for j, (t, r) in enumerate(rows):
        row = []
        for i, th in enumerate(angles):
            p = dict(point).get(i, (0, 0, 0))
            tt = t + (p[0] if j == 0 else 0) + (p[1] if j == len(rows) - 1 else 0)
            q = math.radians(th)
            row.append(A + D * L * tt + (X * math.cos(q) + Y * math.sin(q)) * (r + p[2]))
        G.append(row)
    return np.array(G)


def flip(G):
    """The same grid on the other side of the body."""
    return np.array(G)[:, ::-1] * np.array((-1, 1, 1))


def breast():
    th = [-88, -64, -38, -14, 0, 14, 38, 64, 88]
    tops = [1.560, 1.652, 1.722, 1.706, 1.686]
    rows = [(None, [0.014, 0.014, 0.014, 0.016, 0.020]),
            ([1.545, 1.605, 1.640, 1.640, 1.630], [0.016, 0.020, 0.027, 0.034, 0.046]),
            ([1.500, 1.525, 1.545, 1.550, 1.548], [0.016, 0.024, 0.036, 0.046, 0.060]),
            ([1.450, 1.460, 1.470, 1.468, 1.462], [0.014, 0.017, 0.024, 0.034, 0.048]),
            ([1.405, 1.392, 1.372, 1.345, 1.318], [0.013, 0.013, 0.015, 0.020, 0.030])]
    P = []
    for zs, gr in rows:
        zs = zs or tops
        P.append([at(zs[4 - abs(i - 4)], th[i], gr[4 - abs(i - 4)]) for i in range(9)])
    P = smooth(P, 4, 3, (4,))
    c = (0, 0.05, 1.53)
    out = [forged(P, "steel", 0.010, 0.0022, 1, 1, c, 16)]
    out += rimmed(P, "TB", 0.0032, "gold", c)
    # the one light he carries: down the keel of the breastplate
    out += inlay(P, [(0.5, 0.10), (0.5, 0.50), (0.5, 0.93)], 0.0080, away=c, taper=1)
    # raised second plate over the heart line, a shade darker
    # back: one spine, two blades
    tb = [92, 116, 142, 166, 180, 194, 218, 244, 268]
    zt, zb = [1.555, 1.640, 1.715, 1.735, 1.735], [1.400, 1.380, 1.360, 1.345, 1.330]
    Q = []
    for k, gr in ((0, [0.013, 0.014, 0.014, 0.014, 0.014]), (0.35, [0.015, 0.024, 0.032, 0.020, 0.024]), (0.68, [0.014, 0.018, 0.020, 0.014, 0.020]), (1, [0.012] * 5)):
        Q.append([at(zt[4 - abs(i - 4)] * (1 - k) + zb[4 - abs(i - 4)] * k, tb[i], gr[4 - abs(i - 4)]) for i in range(9)])
    out += [forged(smooth(Q, 3, 3, (4,)), "steel", 0.010, 0.0022, 1, 1, c, 16)]
    skin(out, "chest", ORDER)
    waist = []
    for i, z in enumerate((1.352, 1.288, 1.224)):
        ang = [-180, -150, -115, -84, -46, -16, 0, 16, 46, 84, 115, 150, 180]
        g = 0.008 + 0.004 * i
        R = [[at(z + dz - (0.034 if a == 0 else 0.022 if abs(a) == 16 else 0.004 if abs(a) == 46 else -0.006 if abs(a) < 170 else 0.014) * (1 if dz < 0 else 0.7), a, g + gg + (0.010 if a == 0 else 0)) for a in ang] for dz, gg in ((0.030, 0), (-0.036, 0.006))]
        waist += [forged(smooth(R, 3, 1, (6,)), "dark", 0.007, 0.0018, 1, 1, (0, 0.02, z), 16)]
    skin(waist, along(("hips", None, 0), ("spine", 1.20, 0.1), ("chest", 1.34, 0.1))(lambda q: q.z), ORDER)
    return out + waist


def gorget():
    ang = [-152, -112, -74, -40, -16, 0, 16, 40, 74, 112, 152, 180]
    P = []
    for lvl in range(3):
        row = []
        for a in ang + [208]:
            c = 0.5 + 0.5 * math.cos(math.radians(a))  # 1 in front
            r, z = ((0.132 - 0.012 * (1 - c), 1.722 + 0.016 * (1 - c) - 0.030 * c ** 3), (0.084, 1.766 + 0.008 * (1 - c) - 0.020 * c ** 4), (0.077 + 0.006 * (1 - c), 1.808 + 0.024 * (1 - c) - 0.032 * c ** 4))[lvl]
            t = math.radians(a)
            keel = 0.012 if a == 0 else 0
            row.append((r * 1.04 * math.sin(t), 0.018 - (r + keel) * math.cos(t), z))
        P.append(row[::-1])
    P = smooth(P, 3, 1, (7,), (1,))
    c = (0, 0.018, 1.76)
    # the grid runs all the way round; its normals point outwards, so tell it by a far row of centres
    ob = forged(P, "dark", 0.007, 0.002, 1, 1, c, 16)
    out = [ob] + rimmed(P, "B", 0.0030, "gold", c)
    return skin(out, lambda p: {"chest": 0.75, "neck": 0.25} if p.z < 1.79 else {"chest": 0.45, "neck": 0.55}, ORDER)


def pauldron(s):
    """Sword side: one great plate folded once along its ridge, rising to a wall beside the neck, and one lame under it. The other side is a close cap that the cape lies over."""
    n = "L" if s > 0 else "R"
    c = np.array(AT["pad" + n]) * np.array((s, 1, 1))

    def folded(R, bulge, k, crest=()):
        P = []
        for r, e in R:  # r: ridge (x, z); e: front rim (x, y, z)
            m = np.array(((r[0] * 0.5 + e[0] * 0.5), e[1] * 0.56, (r[1] * 0.54 + e[2] * 0.46))) + np.array((0.35, 0, 1)) * bulge * abs(e[1]) / 0.12
            row = [e, m, (r[0], 0.0, r[1]), m * (1, -1, 1), np.array(e) * (1, -1, 1)]
            P.append([(np.array(q) + (0, 0.012, 0) - c) * k + c for q in row])
        P = np.array(P)
        return smooth(P if s > 0 else flip(P), 4, 3, (2,), crest)
    a = (s * 0.20, 0.012, 1.62)
    own = lambda w: (lambda q: {"pad" + n: 1 - w, "arm" + n: w})
    if s > 0:
        P = folded([((0.150, 1.776), (0.150, -0.092, 1.736)), ((0.225, 1.782), (0.225, -0.104, 1.718)), ((0.284, 1.738), (0.276, -0.094, 1.684)), ((0.314, 1.672), (0.308, -0.070, 1.650)), ((0.326, 1.628), (0.322, -0.036, 1.622))], 0.012, 1.0)
        return skin([forged(P, "dark", 0.008, 0.0022, 1, 1, a, 16)] + rimmed(P, "LRB", 0.0028, "gold", a), own(0.15), ORDER)
    P = folded([((0.126, 1.842), (0.132, -0.094, 1.782)), ((0.158, 1.820), (0.154, -0.130, 1.750)), ((0.232, 1.846), (0.232, -0.150, 1.728)), ((0.338, 1.886), (0.316, -0.130, 1.690)), ((0.398, 1.770), (0.370, -0.082, 1.652)), ((0.418, 1.640), (0.412, -0.006, 1.634))], 0.014, 1.09, (3,))
    top = [forged(P, "steel", 0.011, 0.0028, 1, 1, a, 16)] + rimmed(P, "LRTB", 0.0036, "gold", a)
    top.append(tube(on(P, walk([(0.06, 0.6), (0.94, 0.6)], 0.04), 0.0, away=a), 0.0034, "gold", 5, subdiv=1))  # its crest
    skin(top, own(0.10), ORDER)
    low = folded([((0.300, 1.700), (0.292, -0.108, 1.650)), ((0.366, 1.668), (0.338, -0.100, 1.612)), ((0.398, 1.600), (0.372, -0.066, 1.560)), ((0.412, 1.520), (0.408, -0.006, 1.515))], 0.010, 1.0)
    b = AT["arm" + n].lerp(AT["fore" + n], 0.3)
    p = [forged(low, "dark", 0.009, 0.0024, 1, 1, b, 16)] + rimmed(low, "LRB", 0.0030, "gold", b)
    return top + skin(p, own(0.62), ORDER)


def vambrace(s):
    n = "L" if s > 0 else "R"
    E, W = AT["fore" + n], AT["hand" + n]
    o = (s, 0.25, 0.85)
    G = wrap(E, W, [(-0.03, 0.064), (0.20, 0.066), (0.58, 0.060), (0.93, 0.045)], [-104, -56, 0, 56, 104], o, {0: (0.10, 0, 0), 1: (0.02, 0, 0), 2: (-0.22, 0.02, 0.012), 3: (0.02, 0, 0), 4: (0.10, 0, 0)})
    m = E.lerp(W, 0.5)
    G = smooth(G, 5, 3, (2,))
    out = [forged(G, "steel", 0.008, 0.0022, 1, 1, m, 16)] + rimmed(G, "TB", 0.0028, "gold", m)
    U = wrap(E, W, [(0.16, 0.062), (0.58, 0.056), (0.92, 0.041)], [100, 140, 180, 220, 260], o)
    out += [forged(smooth(U, 3, 3), "dark", 0.006, 0.0018, 1, 1, m, 16)]
    C = wrap(E, W, [(0.86, 0.046), (1.00, 0.050)], [-180, -135, -90, -45, 0, 45, 90, 135, 180], o)  # flared cuff
    out += [forged(smooth(C, 3, 1), "dark", 0.006, 0.0018, 1, 1, m, 24)]
    return skin(out, "fore" + n, ORDER)


def leg(s):
    n = "L" if s > 0 else "R"
    T, K, F = AT["thigh" + n], AT["shin" + n], AT["foot" + n]
    out = []
    # thigh: one long plate with a crease that runs on from the hip
    m = T.lerp(K, 0.5)
    G = wrap(T, K, [(0.18, 0.103), (0.42, 0.102), (0.66, 0.090), (0.86, 0.074)], [-82, -42, 0, 42, 82], (s * 0.55, -1, 0), {0: (0.13, -0.05, -0.002), 1: (0.04, 0, 0), 2: (-0.03, 0.04, 0.012), 3: (0.02, 0, 0), 4: (0.08, -0.05, -0.002)})
    G = smooth(G, 5, 3, (2,))
    p = [forged(G, "thigh", 0.008, 0.0022, 1, 1, m, 16)] + rimmed(G, "B", 0.0028, "gold", m)
    out += skin(p, "thigh" + n, ORDER)
    # knee: a small pointed cop with a wing outside
    k0, k1 = K + Vector((0, 0.004, 0.10)), K + Vector((0, 0.004, -0.10))
    G = wrap(k0, k1, [(0.18, 0.060), (0.50, 0.074), (0.84, 0.062)], [-88, -44, 0, 44, 88], (0, -1, 0), {0: (0.18, -0.18, 0.0), 2: (-0.22, 0.16, 0.022), 4: (0.18, -0.18, 0.0)})
    G = smooth(G, 4, 3, (2,))
    p = [forged(G, "shin", 0.008, 0.0022, 1, 1, K, 18)] + rimmed(G, "TB", 0.0026, "gold", K)
    out += skin(p, {"L": lambda q: {"shinL": 0.55, "thighL": 0.45}, "R": lambda q: {"shinR": 0.55, "thighR": 0.45}}[n], ORDER)
    # greave: a shin like a keel, calf closed behind
    m = K.lerp(F, 0.5)
    G = wrap(K, F, [(0.15, 0.066), (0.34, 0.066), (0.66, 0.052), (0.90, 0.048)], [-104, -56, 0, 56, 104], (0, -1, 0), {2: (-0.03, 0.05, 0.016)})
    G = smooth(G, 5, 3, (2,))
    p = [forged(G, "shin", 0.008, 0.0022, 1, 1, m, 16)] + rimmed(G, "TB", 0.0028, "gold", m)
    B = wrap(K, F, [(0.12, 0.062), (0.30, 0.082), (0.62, 0.058), (0.90, 0.044)], [98, 138, 180, 222, 262], (0, -1, 0))
    p += [forged(smooth(B, 4, 3), "dark", 0.007, 0.002, 1, 1, m, 16)]
    out += skin(p, "shin" + n, ORDER)
    # foot: slim, jointed, ending in a point
    x, y = F.x, F.y
    f = blend(0.022, limb((x, y + 0.004, 0.16), (x, y + 0.008, 0.07), 0.038, 0.040), ball((x, y + 0.034, 0.042), (0.034, 0.042, 0.042)), limb((x, y - 0.02, 0.070), (x + s * 0.004, y - 0.15, 0.030), 0.036, 0.026), ball((x + s * 0.004, y - 0.185, 0.024), (0.028, 0.050, 0.018)))
    g = lambda q: np.maximum(f(q), 0.010 - q[:, 2])
    shoe = [clay(g, (x - 0.09, y - 0.30, 0.0), (x + 0.09, y + 0.12, 0.22), 0.0075, "leather", 900)]
    W = [(0.004, 0.050, 0.150), (-0.050, 0.050, 0.124), (-0.100, 0.049, 0.099), (-0.150, 0.046, 0.079), (-0.200, 0.036, 0.060), (-0.262, 0.004, 0.022)]
    for a, b in ((3, 6), (2, 4), (1, 3), (0, 2)):
        R = [[(x + s * 0.004 + w * c, y + yy, max(0.010, h * z)) for c, z in ((-1.0, 0.10), (-0.94, 0.50), (-0.52, 0.86), (0, 1.0), (0.52, 0.86), (0.94, 0.50), (1.0, 0.10))] for yy, w, h in [(q[0] - 0.012 * (i > 0 and b < 6), q[1] + 0.0025 * (3 - a), q[2] + 0.004 * (3 - a)) for i, q in enumerate(W[a:b])]]
        shoe += [forged(R, "steel" if a in (3, 1) else "dark", 0.005, 0.0018, 1, 1, (x, y - 0.1, 0.02), 14)]
    heel = [[(x + r * math.sin(math.radians(a)), y + 0.030 - r * math.cos(math.radians(a)), z - (0.012 if a in (92, 268) and z > 0.05 else 0) + (0.016 if a == 180 and z > 0.05 else 0)) for a in (92, 120, 150, 180, 210, 240, 268)] for z, r in ((0.096, 0.047), (0.050, 0.051), (0.008, 0.050))]
    shoe += [forged(smooth(heel, 3, 3), "dark", 0.005, 0.0018, 1, 1, (x, y + 0.02, 0.05), 16)]
    out += skin(shoe, foot_weight, ORDER)
    return out


def belt():
    out = []
    ring = lambda z, w, g, tilt=0.0: np.array([[at(zz, a, g) + np.array((0, 0, tilt * math.sin(math.radians(a)))) for a in range(-180, 181, 20)] for zz in (z, z - w)])
    out += [forged(ring(1.190, 0.040, 0.018), "leather", 0.006, 0.0015, 2, 1, (0, 0, 1.15), 30), forged(ring(1.128, 0.024, 0.022, 0.030), "leather", 0.006, 0.0015, 2, 1, (0, 0, 1.12), 30)]
    y = at(1.155, 0, 0.020)[1]
    for k, m, d in ((1.0, "gold", 0.016), (0.80, "dark", 0.022), (0.34, "ember", 0.026)):
        out.append(prism([(0, 0.034 * k), (0.036 * k, 0.016 * k), (0.030 * k, -0.018 * k), (0, -0.044 * k), (-0.030 * k, -0.018 * k), (-0.036 * k, 0.016 * k)], d, m, 0.002, 1, loc=(0, y - 0.004, 1.155)))
    p = at(1.13, 118, 0.045)
    out += [box((0.064, 0.036, 0.085), "leather", 0.006, 2, 0.94, loc=(p[0], p[1], 1.050), rot=(0, 0, 118)), box((0.066, 0.040, 0.036), "dark", 0.004, 1, loc=(p[0], p[1], 1.102), rot=(0, 0, 118))]
    skin(out, "hips", ORDER)
    for s in (1, -1):  # hip plates, long and pointed, over the outside of the thigh
        G = []
        for z, half, g in ((1.150, 26, 0.026), (1.085, 26, 0.045), (1.020, 19, 0.058), (0.955, 6, 0.060)):
            G.append([at(max(z, 1.06), 64 + half * c, g + (0.012 if c == 0 else 0)) * np.array((1, 1, 0)) + np.array((0, 0, z - (0.020 if c == 0 else 0) * (z < 1.0) - (0.006 * abs(c)))) for c in (-1, -0.5, 0, 0.5, 1)])
        G = np.array(G)
        if s < 0:
            G = flip(G)
        c = (s * 0.05, 0, 1.03)
        G = smooth(G, 3, 3, (2,))
        t = [forged(G, "steel", 0.008, 0.0022, 1, 1, c, 16)] + rimmed(G, "LRB", 0.0028, "gold", c)
        n = "L" if s > 0 else "R"
        out += skin(t, lambda q, n=n: {"hips": 0.55, "thigh" + n: 0.45}, ORDER)
    return out


# ------------------------------------------------------------------ cloth

# how the cape lies in front, over his left arm and down his back: along the cloth, out from the neck, height
FRONT = [(0.00, 0.108, 1.768), (0.07, 0.154, 1.712), (0.16, 0.196, 1.628), (0.26, 0.208, 1.530), (0.40, 0.196, 1.390), (1.50, 0.176, 0.290)]
SIDE = [(0.00, 0.104, 1.806), (0.10, 0.200, 1.804), (0.19, 0.288, 1.764), (0.25, 0.328, 1.712), (0.34, 0.352, 1.628), (0.55, 0.388, 1.424), (1.50, 0.42, 0.500)]
BACK = [(0.00, 0.100, 1.800), (0.08, 0.144, 1.734), (0.20, 0.166, 1.616), (0.50, 0.158, 1.316), (0.80, 0.196, 1.018), (1.50, 0.330, 0.330)]
LONG = 1.50


def cape_rest(u, v):
    """u runs from the right of his collar round the front and the left arm to the right shoulder blade."""
    th = math.radians(-34 + 236 * u)
    s, c = math.sin(th), math.cos(th)
    side = max(0.0, s) ** 2.4
    q = v * LONG
    prof = lambda T: np.array([np.interp(q, [t[0] for t in T], [t[i] for t in T]) for i in (1, 2)])
    k = 0.5 + 0.5 * max(-1.0, min(1.0, c * 2.2))
    r, z = (prof(FRONT) * k + prof(BACK) * (1 - k)) * (1 - side) + prof(SIDE) * side
    wide = 1 + 0.25 * abs(s) * (1 - side)
    x, y = r * s * wide, 0.018 - r * c
    if c < 0:  # behind him it gathers and drifts to the left
        k = min(1.0, v / 0.30)
        x += (-c) ** 0.7 * (0.19 * k * k * (3 - 2 * k) + 0.05 * v)  # drawn over to the left, clear of his waist
    return Vector((x, y, z))


def cape():
    def cut(u):  # short across the breast, to the elbow over the arm, then one long sweep to the left heel, rising again to the right hip
        return float(np.interp(u, [0, 0.10, 0.22, 0.36, 0.47, 0.55, 0.70, 0.76, 0.86, 1.0], [0.045, 0.110, 0.190, 0.270, 0.335, 0.430, 0.900, 1.0, 0.740, 0.36]))

    def fold(u, v):  # few, long, with one hard side
        w = max(0.0, 1 - u / 0.42)
        q = (u * 5.6 - 8 * v * w * w * (3 - 2 * w) + 0.16 * math.sin(v * 2.2) + 0.3) % 1.0  # over the breast they run out from the clasp
        k = min(1.0, max(0.0, (v - 0.02) / 0.22)) * min(1, u / 0.10) * min(1, (1 - u) / 0.06)
        return 0.050 * k * ((q / 0.84 if q < 0.84 else (1 - q) / 0.16) - 0.35)
    ob, info = sheet(cape_rest, 13, 12, cut, 0.010, "lining", "gold", "crimson", 104, 22, side=0.008, edge=0.012, fold=fold)
    CLOTH["cape"] = dict(bone="chest", **info)
    # the cord it hangs from, and the clasp on his right
    pts = [cape_rest(u, 0.004) + Vector((0, 0, 0.004)) for u in np.linspace(0, 1, 26)]
    return [ob], pts


def clasp(pts):
    p = pts[0]
    out = [prism([(0, 0.030), (0.024, 0.010), (0.019, -0.016), (0, -0.034), (-0.019, -0.016), (-0.024, 0.010)], 0.016, "gold", 0.002, 1), prism([(0, 0.015), (0.009, 0.003), (0, -0.016), (-0.009, 0.003)], 0.022, "ember", 0.001, 1)]
    for o in out:
        xf(o, tuple(p + Vector((0.004, -0.014, -0.006))), (0, 0, -34))
    return skin(out, "chest", ORDER)


def tails(s):
    def F(u, v):
        th = math.radians(180 - 6 - 96 * u)
        a, b = 0.176 + 0.060 * v, 0.120 + 0.085 * v
        return (a * math.sin(th), 0.006 - b * math.cos(th), 1.135 - 0.66 * v)
    n = "tailL" if s > 0 else "tailR"
    q = lambda u: (u * 3.2 + 0.2) % 1
    fold = lambda u, v: 0.018 * min(1, max(0, (v - 0.05) / 0.4)) * ((q(u) / 0.7 if q(u) < 0.7 else (1 - q(u)) / 0.3) - 0.5)
    ob, info = sheet(H.mir(F, s), 7, 7, lambda u: 1.0 - 0.34 * (1 - u if s > 0 else u) ** 1.0 * 0 - 0.30 * abs((u if s > 0 else 1 - u) - 0.22), 0.009, "crimson", "crimson", "lining", 34, 9, side=0.030, edge=0.030, fold=fold)
    CLOTH[n] = dict(bone="hips", **info)
    return ob


def tabard():
    def F(u, v):
        x = 1 - 2 * u
        return (x * (0.050 + 0.010 * math.sin(v * 2.4)), -0.132 - 0.034 * math.sin(v * 1.7) + 0.010 * x * x, 1.128 - 0.50 * v)
    ob, info = sheet(F, 4, 6, lambda u: 1 - 0.17 * abs(2 * u - 1), 0.009, "crimson", "gold", "lining", 12, 9, side=0.055, edge=0.022, fold=lambda u, v: 0.008 * (1 - abs(2 * u - 1)) * min(1, v * 3))
    CLOTH["tabard"] = dict(bone="hips", **info)
    return ob


def sword():
    """Greatsword along +Z from the middle of the grip; long, slim, and no wider than it needs to be."""
    rows = [(0.105, 0.044, 0.0125), (0.20, 0.050, 0.0120), (0.30, 0.056, 0.0115), (0.42, 0.053, 0.0110), (0.95, 0.050, 0.0095), (1.35, 0.047, 0.0078), (1.52, 0.036, 0.0058), (1.66, 0.001, 0.0012)]
    bm, R = bmesh.new(), []
    for z, h, t in rows:
        f = 0.30
        R.append([bm.verts.new((x, y, z)) for x, y in ((-h, 0), (-h * f, -t), (h * f, -t), (h, 0), (h * f, t), (-h * f, t))])
    for a, b in zip(R, R[1:]):
        for k in range(6):
            bm.faces.new((a[k], a[(k + 1) % 6], b[(k + 1) % 6], b[k]))
    bm.faces.new(R[0][::-1])
    bm.faces.new(R[-1])
    p = [edged(kit._finish(bm, "blade", "blade", 0, 0), 0.0012, 8, 1)]
    p.append(prism([(-0.0035, 0.18), (0, 0.15), (0.0035, 0.18), (0.0030, 1.10), (0, 1.20), (-0.0030, 1.10)], 0.0232, "ember", 0.0008, 1))
    for s in (1, -1):  # guard: two blades swept forward
        pts = [(0, 0.118), (s * 0.052, 0.104), (s * 0.120, 0.116), (s * 0.182, 0.168), (s * 0.150, 0.092), (s * 0.072, 0.062), (0, 0.058)]
        p.append(prism(pts[::s], 0.026, "dark", 0.004, 1))
        rim = [Vector((x, 0, z)) for x, z in pts[:4]]
        for y in (-0.0125, 0.0125):
            p.append(tube([q + Vector((0, y, 0.0)) for q in rim], 0.0024, "gold", 5, subdiv=1))
    p.append(prism([(0, 0.150), (0.030, 0.112), (0.024, 0.050), (0, 0.034), (-0.024, 0.050), (-0.030, 0.112)], 0.036, "gold", 0.004, 1))
    p.append(prism([(0, 0.128), (0.011, 0.098), (0, 0.062), (-0.011, 0.098)], 0.042, "ember", 0.002, 1))
    p.append(lathe([(0.0145, -0.325), (0.0165, -0.20), (0.0175, -0.06), (0.0160, 0.050)], "leather", 10))
    p += [lathe([(0.0160, -0.002), (0.0190, 0.001), (0.0190, 0.004), (0.0160, 0.007)], "leather", 10, loc=(0, 0, -0.300 + 0.024 * i), rot=(12, 0, 0)) for i in range(13)]
    p += [lathe([(0.001, -0.400), (0.020, -0.372), (0.024, -0.350), (0.018, -0.326), (0.0175, -0.316)], "gold", 6)]
    return p


# ------------------------------------------------------------------ put together

def body(head):
    import warden_heads as X
    fists = []
    for s in (1, -1):
        f, cuff = H.hand(s)
        for o in cuff:  # its old gauntlet; the new one is `vambrace`
            bpy.data.objects.remove(o)
        fists += f
    skinned = [suit(), trousers()] + fists + belt() + gorget() + X.head(head)
    plates = breast() + pauldron(1) + pauldron(-1) + vambrace(1) + vambrace(-1) + leg(1) + leg(-1)
    return skinned, plates


def build(head="face"):
    reset()
    H.mats()
    mats()
    b, p = body(head)
    cloak, line = cape()
    b += clasp(line)
    out = [group("body", b), group("plates", p, (0, 3, 0)), group("cape", cloak, (3, 0, 0)), group("tailL", [tails(1)], (-3, 0, 0)), group("tailR", [tails(-1)], (-5, 0, 0)),
           group("tabard", [tabard()], (5, 0, 0)), group("sword", sword(), (7, 0, 0))]
    for o in out:
        o.data.validate()
        print(o.name, sum(len(q.vertices) - 2 for q in o.data.polygons), "tris", flush=True)
    return out


def rig_data():
    g = lambda p: [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]
    return dict(grip=GRIP, breast=1.20, face=True, eyes=[g(e) for e in EYES], bones=[dict(name=k, parent=p, at=g(AT[k] - (AT[p] if p else Vector()))) for k, (p, _) in RIG.items()],
                cloth={k: dict(c, rest=[x for p in c["rest"] for x in g(p)]) for k, c in CLOTH.items()})


if __name__ == "__main__":
    import warden as W  # the same module the heads write their eyes into, not this second copy of it
    draft, _ = args()
    head = next((a.split("=")[1] for a in sys.argv if a.startswith("--head=")), "face")
    o = W.build(head)
    bake("warden-" + head, o, 2048, spp=10, emissive=True, margin=0.002, draft=draft, attributes=True, closer={"skin": 2.2, "shaded": 2.2, "hair": 1.3, "iris": 2.0})
    json.dump(W.rig_data(), open(os.path.join(OUT, f"warden-{head}.json"), "w"))
