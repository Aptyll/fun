"""The Warden: an ember spirit in a deep crimson hood, ivory coat and layered steel, with an ember greatsword.

One skinned body, the plates over it, cloth sheets and the sword. The plates are apart because mail takes their place (worn.py). Bones have no rest rotation, so
the game poses them directly; joints and cloth rest shapes live in hero.json.
Usage: hero.py [--draft] [--preview=out.png]
"""
import json

from sculpt import *

# bone: (parent, position) in Blender axes, facing -Y, +X is the hero's left
S40, C40 = 0.643, 0.766
RIG = {"hips": (None, (0, 0, 0.98)), "spine": ("hips", (0, 0, 1.10)), "chest": ("spine", (0, 0.01, 1.27)),
       "neck": ("chest", (0, 0.02, 1.56)), "head": ("neck", (0, 0.0, 1.655)),
       "tail0": ("head", (0, 0.200, 1.865)), "tail1": ("tail0", (0, 0.262, 1.77)), "tail2": ("tail1", (0, 0.284, 1.66)), "tail3": ("tail2", (0, 0.286, 1.55))}
for n, s in (("L", 1), ("R", -1)):
    RIG.update({
        "clav" + n: ("chest", (s * 0.07, 0.0, 1.49)), "pad" + n: ("clav" + n, (s * 0.235, 0.01, 1.475)), "arm" + n: ("clav" + n, (s * 0.24, 0.01, 1.47)),
        "fore" + n: ("arm" + n, (s * 0.425, 0.018, 1.25)), "hand" + n: ("fore" + n, (s * 0.595, -0.01, 1.045)),
        "thigh" + n: ("hips", (s * 0.105, 0, 0.94)), "shin" + n: ("thigh" + n, (s * 0.122, -0.008, 0.53)),
        "foot" + n: ("shin" + n, (s * 0.13, 0.025, 0.12)), "toe" + n: ("foot" + n, (s * 0.135, -0.12, 0.035))})
ORDER = list(RIG)
AT = {k: Vector(p) for k, (_, p) in RIG.items()}
HAND, HEAD = 1.22, 1.13  # heroic proportions: oversized hands and head
GRIP = 0.088 * HAND  # wrist to the centre of the closed fist
CLOTH = {}
EYES = []  # measured from the head joint, for the glow sprites


def mats():
    cloth = dict(streak=(1.3, 1.3, 0.2), ao_dist=0.09, scale=3.5, calm=0.55)
    paint("ivory", dark="#7e6874", mid="#b39e92", light="#d9c6ae", edge="#fff2dc", cavity="#3c2838", wear=0.7, wear_r=0.014, bump=0.10, ao_dist=0.10, scale=4, streak=(1, 1, 0.3), rough=0.72, calm=0.4, rise=(0.85, 1.60, 0.25))
    paint("crimson", dark="#741122", mid="#b62434", light="#e24c42", edge="#ff9d80", cavity="#22071a", wear=0.6, wear_r=0.012, bump=0.10, rough=0.74, rise=(0.35, 1.40, 0.36), **cloth)
    paint("plum", dark="#2f1526", mid="#4c2036", light="#6d3044", cavity="#180814", wear=0.2, wear_r=0.012, bump=0.1, rough=0.8, **cloth)
    paint("steel", dark="#4b5474", mid="#7984a4", light="#aab6d2", edge="#e4ecff", cavity="#110d1a", wear=1.0, wear_r=0.014, bump=0.06, ao_dist=0.10, scale=4, rough=0.36, metal=0.45, calm=0.45, rise=(0.0, 1.35, 0.25))
    paint("blade", dark="#5a6078", mid="#7d86a0", light="#aab4cf", edge="#f4f7ff", cavity="#1c1826", wear=1.0, wear_r=0.012, bump=0.05, ao_dist=0.05, scale=2.2, streak=(1.5, 1, 0.25), rough=0.3, metal=0.6)
    paint("gold", dark="#80491a", mid="#cf9038", light="#f7cd6c", edge="#fff3c0", cavity="#30141c", wear=0.8, wear_r=0.008, bump=0.04, ao_dist=0.05, scale=5, rough=0.33, metal=0.75)
    paint("leather", dark="#33212a", mid="#573a38", light="#80594a", edge="#b8906e", cavity="#160a12", wear=0.7, wear_r=0.01, bump=0.15, ao_dist=0.08, scale=5, rough=0.72)
    paint("trouser", dark="#3a2a34", mid="#5a4048", light="#7a585a", edge="#82788a", cavity="#120e18", wear=0.4, wear_r=0.01, bump=0.12, ao_dist=0.09, scale=5, streak=(1, 1, 0.4), rough=0.85)
    paint("hood", dark="#5a0c1e", mid="#9a1e2e", light="#cf3a3c", edge="#ff927a", cavity="#1c0412", wear=0.8, wear_r=0.014, bump=0.12, rough=0.78, rise=(1.35, 1.95, 0.24), **dict(cloth, ao_dist=0.15))
    paint("char", dark="#1c1518", mid="#2c2124", light="#43322f", edge="#7a4a34", cavity="#0a0607", wear=0.6, wear_r=0.01, bump=0.25, ao_dist=0.05, scale=6, rough=0.8, embers="#ff7a1c")
    paint("singe", dark="#1a0c10", mid="#2e1216", light="#4a1a1a", edge="#ff8a3c", cavity="#0a0406", wear=0.8, wear_r=0.010, bump=0.2, ao_dist=0.05, scale=5, rough=0.9, embers="#ff6a14", ember_scale=1.6)
    paint("void", dark="#000000", mid="#000000", light="#000000", edge="#000000", cavity="#000000", bump=0, wear=0, rough=1.0)
    paint("eye", dark="#ffb52e", mid="#ffc844", light="#ffe08a", emit="#ffb42a", bump=0, wear=0)
    paint("ink", dark="#1a1018", mid="#241620", light="#33202c", cavity="#0a0508", bump=0, wear=0, rough=0.6)
    paint("glow", dark="#ff7a20", mid="#ff9a38", light="#ffd080", emit="#ff7a1c", bump=0, wear=0)
    paint("vial", dark="#d01838", mid="#ff3050", light="#ff8090", emit="#e01838", bump=0, wear=0, rough=0.2)


# ------------------------------------------------------------------ surfaces

def mir(S, s):
    return S if s > 0 else (lambda u, v: (lambda p: (-p[0], p[1], p[2]))(S(1 - u, v)))


def frame(a, b, out=(0, 0, 1)):
    """Axes (X, Y, D) with D from a to b and X as close to `out` as possible."""
    D = (Vector(b) - Vector(a)).normalized()
    X = Vector(out)
    X = (X - D * X.dot(D)).normalized()
    return X, D.cross(X), D


def sleeve(a, b, prof, a0, a1, out, ridge=0.0):
    """Curved plate wrapped around the line a-b. prof: [(t, radius)], angles measured from `out`."""
    A, L = Vector(a), (Vector(b) - Vector(a)).length
    X, Y, D = frame(a, b, out)
    ts, rs = zip(*prof)

    def S(u, v):
        t = ts[0] + (ts[-1] - ts[0]) * v
        th = math.radians(a0 + (a1 - a0) * u)
        r = float(np.interp(t, ts, rs)) + ridge * math.exp(-(math.degrees(th) / 14) ** 2)
        return A + D * (L * t) + (X * math.cos(th) + Y * math.sin(th)) * r
    return S


TORSO = [(0.90, 0.150, 0.115, 0.0), (0.98, 0.152, 0.112, 0.0), (1.06, 0.138, 0.102, 0.0), (1.14, 0.140, 0.104, 0.0), (1.27, 0.182, 0.130, 0.004),
         (1.38, 0.208, 0.142, 0.008), (1.46, 0.196, 0.128, 0.012), (1.52, 0.130, 0.100, 0.018), (1.58, 0.070, 0.070, 0.02)]


def body_at(z, th, grow=0.0, keel=0.0):
    """Point on the torso at height z; th in degrees, 0 is the front, + is the hero's left."""
    T = np.array(TORSO)
    a, b, c = (float(np.interp(z, T[:, 0], T[:, i])) for i in (1, 2, 3))
    t = math.radians(th)
    k = keel * math.exp(-(th / 16) ** 2)
    return ((a + grow) * math.sin(t), c - (b + grow + k) * math.cos(t), z)


def round_plate(z0, z1, th, grow, keel=0.0, dip=0.0, lift=0.0, mid=0.0):
    """Breastplate-like sheet; dip lowers the bottom centre, lift scoops the neckline."""
    def S(u, v):
        t = -th + 2 * th * u
        c = max(0.0, math.cos(math.radians(t)))
        lo, hi = z0 - dip * c ** 6, z1 - lift * c ** 4
        z = hi + (lo - hi) * v
        return body_at(z, t, grow + mid * math.sin(math.pi * v), keel * (0.4 + 0.6 * math.sin(math.pi * min(1, v * 1.15))))
    return S


# ------------------------------------------------------------------ parts

def torso_weight(p):
    z = along(("hips", None, 0), ("spine", 1.06, 0.12), ("chest", 1.20, 0.14), ("neck", 1.555, 0.06))(lambda q: q.z)(p)
    n = "L" if p.x > 0 else "R"
    s = 1 if p.x > 0 else -1
    d = (AT["fore" + n] - AT["arm" + n]).normalized()
    t = (p - AT["arm" + n]).dot(d)
    a = min(1, max(0, (t + 0.05) / 0.12)) * min(1, max(0, (p.x * s - 0.185) / 0.06))
    cl = min(1, max(0, (p.x * s - 0.08) / 0.12)) * min(1, max(0, (p.z - 1.36) / 0.08)) * 0.7
    f = min(1, max(0, ((p - AT["fore" + n]).dot(d) + 0.045) / 0.09))
    out = {k: w * (1 - a) * (1 - cl) for k, w in z.items()}
    out["clav" + n] = (1 - a) * cl
    out["arm" + n] = a * (1 - f)
    out["fore" + n] = a * f
    return out


def leg_weight(p):
    n = "L" if p.x > 0 else "R"
    w = along(("hips", None, 0), ("thigh" + n, -0.90, 0.13), ("shin" + n, -0.53, 0.09), ("foot" + n, -0.135, 0.05))(lambda q: -q.z)(p)
    mid = max(0.0, 1 - abs(p.x) / 0.05) * 0.5 if p.z > 0.8 else 0  # soften the seam between the legs
    if mid:
        w = {k: v * (1 - mid) for k, v in w.items()}
        w["hips"] = w.get("hips", 0) + mid
    return w


def boot_weight(p):
    n = "L" if p.x > 0 else "R"
    w = along(("shin" + n, None, 0), ("foot" + n, -0.14, 0.05))(lambda q: -q.z)(p)
    if p.z < 0.12:
        t = min(1, max(0, (-0.095 - p.y) / 0.05))
        w = {k: v * (1 - t) for k, v in w.items()}
        w["toe" + n] = t
    return w


def coat():
    A = AT
    fs = [column(TORSO), limb((-0.17, 0.012, 1.455), (0.17, 0.012, 1.455), 0.072, 0.072)]
    for n in "LR":
        fs.append(blend(0.03, limb(A["arm" + n], A["fore" + n], 0.078, 0.062), limb(A["fore" + n], A["hand" + n], 0.063, 0.046), ball(A["arm" + n], 0.082)))
    f = blend(0.05, *fs)
    # gathered cloth at the waist and elbows
    f = ripple(f, 0.004, lambda p: np.sin(p[:, 2] * 150 + 6 * p[:, 0]) * np.exp(-((np.abs(p[:, 0]) - 0.42) / 0.05) ** 2) +
               np.sin(np.arctan2(p[:, 0], p[:, 1]) * 17) * np.exp(-((p[:, 2] - 1.05) / 0.06) ** 2))
    return skin(clay(f, (-0.68, -0.2, 0.93), (0.68, 0.22, 1.62), 0.011, "ivory", 4200), torso_weight, ORDER)


def trousers():
    fs = [ball((0, 0.005, 0.95), (0.145, 0.112, 0.10)), ball((0, 0.05, 0.92), (0.125, 0.085, 0.085))]
    f = blend(0.05, *fs)
    legs = []
    for n in "LR":
        th, k = AT["thigh" + n], AT["shin" + n]
        legs.append(blend(0.03, limb(th, k, 0.104, 0.07), limb(k, AT["foot" + n], 0.07, 0.055), limb(th + Vector((0, 0.02, -0.05)), k + Vector((0, 0.02, 0.1)), 0.09, 0.07)))
    f = blend(0.025, f, *legs)
    f = ripple(f, 0.004, lambda p: np.sin(p[:, 2] * 95 + p[:, 0] * 40) * np.exp(-((p[:, 2] - 0.60) / 0.09) ** 2))
    return skin(clay(f, (-0.3, -0.2, 0.3), (0.3, 0.22, 1.08), 0.011, "trouser", 2200), leg_weight, ORDER)


def boot(s):
    n = "L" if s > 0 else "R"
    x, y, _ = AT["foot" + n]
    k = AT["shin" + n]
    top = Vector((k.x, k.y + 0.012, 0.45))
    f = blend(0.03, limb(top, (x, y + 0.004, 0.13), 0.083, 0.058), ball((x, y + 0.012, 0.065), (0.055, 0.068, 0.065)),
              limb((x, y - 0.02, 0.105), (x + s * 0.005, y - 0.14, 0.062), 0.058, 0.052), ball((x + s * 0.006, y - 0.172, 0.054), (0.068, 0.080, 0.056)))
    f = ripple(f, 0.005, lambda p: np.sin(p[:, 2] * 110 + p[:, 1] * 30) * np.exp(-((p[:, 2] - 0.18) / 0.04) ** 2))
    g = lambda p: np.maximum(f(p), 0.018 - p[:, 2])
    out = [clay(g, (x - 0.14, y - 0.3, 0.0), (x + 0.14, y + 0.15, 0.56), 0.0095, "leather", 1500)]
    sole = lambda p: np.maximum(np.maximum(f(p * np.array([1, 1, 0]) + np.array([0, 0, 0.05])) - 0.007, p[:, 2] - 0.026), -p[:, 2] + 0.002)
    out.append(clay(sole, (x - 0.12, y - 0.3, -0.01), (x + 0.12, y + 0.13, 0.05), 0.008, "ink", 420, smooth=1))
    # toe cap over the leather
    def cap(u, v):
        a = math.radians(-82 + 164 * u)
        yy = 0.178 + 0.088 * math.sin(math.pi / 2 * v)
        w = math.cos(math.pi / 2 * v) ** 0.6
        return (x + 0.005 + 0.079 * math.sin(a) * w, y - yy, 0.030 + (0.090 - 0.026 * v) * max(0, math.cos(a)) * max(w, 0.12))
    out += plate(mir(lambda u, v: cap(1 - u, v), 1) if s > 0 else (lambda u, v: cap(1 - u, v)), 10, 6, 0.007, "leather", "gold", 0.007, sides="B")
    skin(out, boot_weight, ORDER)
    # greave, knee cop, cuff
    a, b = Vector((k.x, k.y, 0.50)), Vector((x, y, 0.15))
    g = plate(sleeve(a, b, [(0.0, 0.094), (0.3, 0.098), (0.7, 0.078), (1.0, 0.078)], -88, 88, (0, -1, 0), 0.014), 14, 8, 0.009, "steel", "gold", 0.007, sides="TBLR")
    g += plate(sleeve(a, b, [(-0.02, 0.134), (0.10, 0.122), (0.24, 0.104)], -178, 178, (0, 1, 0)), 20, 3, 0.012, "leather", "gold", 0.008, sides="B")
    for t, r in ((0.52, 0.084), (0.76, 0.076)):  # straps
        g += plate(sleeve(a, b, [(t, r + 0.012), (t + 0.075, r + 0.010)], -178, 178, (0, 1, 0)), 16, 1, 0.008, "leather", None)
        g.append(box((0.030, 0.014, 0.034), "gold", 0.004, 1, loc=(x + s * (r + 0.020), y * (t) + k.y * (1 - t), a.z + (b.z - a.z) * (t + 0.037) - 0.017), rot=(0, 0, 90)))
    skin(g, "shin" + n, ORDER)
    def cop(u, v):
        th, ph = math.radians(-75 + 150 * u), math.radians(-62 + 124 * v)
        r = 0.098 + 0.016 * math.exp(-(math.degrees(th) / 16) ** 2)
        return (k.x - r * math.sin(th) * math.cos(ph), k.y + 0.012 - r * 1.08 * math.cos(th) * math.cos(ph), k.z + 0.012 - 0.092 * math.sin(ph))
    c = plate(lambda u, v: cop(1 - u, v), 12, 8, 0.009, "steel", "gold", 0.007)
    c.append(prism([(0, 0.035), (0.022, 0), (0, -0.045), (-0.022, 0)], 0.02, "gold", 0.004, loc=(k.x, k.y - 0.112, k.z + 0.012)))
    skin(c, lambda p: {"shin" + n: 0.55, "thigh" + n: 0.45}, ORDER)
    enlarge(out, (x, y + 0.02, 0), 1.13)
    return out + g + c


def cuisse(s):
    n = "L" if s > 0 else "R"
    a, b = AT["thigh" + n], AT["shin" + n]
    out = []
    for t0, t1, r0, r1 in ((0.52, 0.80, 0.103, 0.095), (0.30, 0.58, 0.116, 0.107)):
        out += plate(sleeve(a, b, [(t0, r0), (t1, r1)], -80, 80, (s * 0.75, -1, 0), 0.006), 12, 4, 0.008, "steel", "gold" if t0 < 0.4 else None, 0.0055, sides="B")
    return skin(out, "thigh" + n, ORDER)


def enlarge(obs, about, k, drop=0.0):
    c = Vector(about)
    m = Matrix.Translation(c + Vector((0, 0, -drop))) @ Matrix.Scale(k, 4) @ Matrix.Translation(-c)
    for o in obs:
        o.data.transform(m)
    return m


def hand(s):
    n = "L" if s > 0 else "R"
    H, E = AT["hand" + n], AT["fore" + n]
    D = (H - E).normalized()
    K = Vector((0, -1, 0))
    K = (K - D * K.dot(D)).normalized()  # handle axis, thumb side
    N = D.cross(K) * (1 if D.cross(K).x * s > 0 else -1)  # back of the hand, away from the body
    G = H + D * GRIP / HAND
    at = lambda d, o, k: G + D * d + N * o + K * k
    fs = [limb(H - D * 0.03, H + D * 0.02, 0.040, 0.042), brick((0, 0, 0), (1, 1, 1), 0)]
    M = np.array([list(D), list(N), list(K)])
    c = np.array(at(-0.032, 0.022, 0))
    pal = brick((0, 0, 0), (0.050, 0.026, 0.050), 0.018)
    fs[1] = lambda p: pal((p - c) @ M.T)
    f = blend(0.02, *fs)
    for i in range(4):
        k = 0.041 - i * 0.027
        r = 0.0375 - 0.002 * abs(i - 1.3)
        pts = [at(r * math.sin(a) * 1.05, r * math.cos(a), k - 0.003) for a in (math.radians(x) for x in (8, 58, 108, 158, 205))]
        g = blend(0.004, *[limb(p, q, 0.0165, 0.0155) for p, q in zip(pts, pts[1:])])
        f = blend(0.007, f, g)
    th = [at(-0.055, 0.0, 0.040), at(-0.030, -0.028, 0.056), at(0.004, -0.040, 0.046), at(0.026, -0.036, 0.034)]
    f = blend(0.010, f, *[limb(p, q, 0.019 - 0.001 * i, 0.017) for i, (p, q) in enumerate(zip(th, th[1:]))])
    lo, hi = np.array(H + D * 0.05) - 0.14, np.array(H + D * 0.05) + 0.14
    fist = [clay(f, lo, hi, 0.0065, "char", 1300, smooth=1)]

    def back(u, v):  # plate over the back of the hand
        w = -0.052 + 0.104 * u
        return at(-0.080 + 0.088 * v, 0.054 + 0.004 * math.sin(math.pi * v) - 0.10 * abs(w) ** 1.6 * 2.2, w if s < 0 else -w)
    fist += plate(back, 8, 5, 0.007, "steel", "gold", 0.005)
    for i in range(4):  # two small plates over each finger
        k, r = 0.038 - i * 0.027, 0.0375 - 0.002 * abs(i - 1.3) + 0.0165
        for a0, a1 in ((14, 60), (66, 112)):
            def cap(u, v, k=k, r=r, a0=a0, a1=a1):
                a, w = math.radians(a0 + (a1 - a0) * v), -0.0115 + 0.023 * u
                q = r + 0.004 - 14 * w * w
                return at(q * math.sin(a) * 1.05, q * math.cos(a), k + (w if s < 0 else -w))
            fist += plate(cap, 4, 3, 0.004, "steel", None)
    skin(fist, "hand" + n, ORDER)
    enlarge(fist, H, HAND)
    # flared gauntlet with an overlapping elbow plate
    out3 = (s, 0.0, 0.85)
    g = plate(sleeve(E, H, [(0.04, 0.108), (0.30, 0.088), (0.78, 0.062), (1.0, 0.074)], -176, 176, out3, 0.006), 18, 7, 0.010, "steel", "gold", 0.008, sides="TB")
    g += plate(sleeve(E, H, [(-0.16, 0.132), (0.16, 0.112), (0.56, 0.080)], -78, 78, out3, 0.022), 12, 6, 0.011, "ivory", "gold", 0.008)
    skin(g, "fore" + n, ORDER)
    return fist, g


def pauldron(s):
    n = "L" if s > 0 else "R"
    big = 1.42 if s > 0 else 1.14
    c = AT["pad" + n] + Vector((s * 0.012, 0, -0.01))
    out = []
    lames = [(78, 116, 0.112, 0.012), (40, 86, 0.124, 0.014), (-42, 50, 0.136, 0.024)] if s > 0 else [(64, 106, 0.114, 0.012), (-34, 72, 0.128, 0.018)]
    for i, (t0, t1, R, flare) in enumerate(lames):
        def lame(u, v, t0=t0, t1=t1, R=R, flare=flare, last=i == len(lames) - 1):
            ph = math.radians(-74 + 148 * u)
            th = math.radians(t0 + (t1 - t0) * v)
            pt = math.cos(ph) ** 8  # every plate ends in a point and carries a ridge, with a groove to each side
            th += math.radians(9 if last else 6) * pt * v ** 2
            deg = abs(math.degrees(ph))
            r = (R + flare * v ** 2.5 + 0.024 * math.exp(-(deg / 11) ** 2) - (0.010 * math.exp(-((deg - 27) / 8) ** 2) if last else 0)) * big
            return (c.x + s * r * math.sin(th) * (0.35 + 0.65 * math.cos(ph)) * 1.04, c.y + r * 1.02 * math.sin(ph), c.z + r * math.cos(th) * (0.25 + 0.75 * math.cos(ph)))
        S = (lambda u, v, f=lame: f(1 - u, v)) if s > 0 else lame
        last = i == len(lames) - 1
        p = plate(S, 22 if last else 16, 9 if last else 5, 0.013, "ivory" if last else "steel", "gold", 0.0095 if last else 0.007, sides="LRTB" if last else "LRB")
        if last:  # ember stud on the crown of the plate
            for g in (-1, 1):  # raised gold ribs fan out from the stud and give the pale plate its form
                pts = [Vector(lame(0.5 + g * (0.10 + 0.13 * t), 0.46 + 0.47 * t)) for t in np.linspace(0, 1, 7)]
                p.append(tube([a + (a - c).normalized() * 0.013 for a in pts], [0.0075 * big] * 5 + [0.0055 * big, 0.003 * big], "gold", 6, subdiv=1))
            q = Vector(lame(0.5, 0.42))
            o = (q - c).normalized()
            m = Vector((0, 0, 1)).rotation_difference(o).to_matrix().to_4x4()
            m.translation = q + o * 0.004
            for part in (cyl(0.032 * big, 0.018, "gold", 8, 0.004), cyl(0.019 * big, 0.026, "glow", 8, 0.004)):
                part.data.transform(m)
                p.append(part)
        k = 0.0 if last else (0.5 if i == 0 else 0.2)
        skin(p, lambda q, k=k: {"pad" + n: 1 - k, "arm" + n: k}, ORDER)
        out += p
    if s > 0:  # raised neck guard on the shield side
        def guard(u, v):
            a = math.radians(-62 + 124 * u)
            r = 0.165 + 0.016 * v
            return (c.x - r * math.cos(a) * 0.55 + 0.012, c.y + r * math.sin(a), c.z + 0.150 + 0.090 * (1 - v) * (0.55 + 0.45 * math.cos(a)))
        g = plate(guard, 12, 4, 0.010, "steel", "gold", 0.0085)
        out += skin(g, "pad" + n, ORDER)
    return out


def armour():
    chest = plate(round_plate(1.155, 1.475, 84, 0.016, keel=0.022, dip=0.035, lift=0.055, mid=0.006), 22, 12, 0.012, "steel", "gold", 0.008)
    # ember core in a gold mount
    y = body_at(1.355, 0, 0.016, 0.02)[1]
    for size, mat, d in ((1.0, "gold", 0.030), (0.62, "glow", 0.046)):
        chest.append(prism([(0, 0.062 * size), (0.046 * size, 0.0), (0, -0.078 * size), (-0.046 * size, 0.0)], d, mat, 0.004, loc=(0, y - 0.008, 1.350)))
    for s in (1, -1):  # raised ribs running out from the core
        pts = [Vector(body_at(1.352 + 0.02 * t - 0.045 * t * t, s * (17 + 56 * t), 0.029, 0.012 * (1 - t))) for t in np.linspace(0, 1, 9)]
        chest.append(tube(pts, [0.010 - 0.005 * i / 8 for i in range(9)], "gold", 6, subdiv=1))
    skin(chest, "chest", ORDER)
    waist = []
    for z0, z1, g in ((1.005, 1.075, 0.014), (1.055, 1.13, 0.020), (1.11, 1.19, 0.024)):
        waist += plate(round_plate(z0, z1, 66, g, keel=0.008, dip=0.018), 16, 3, 0.008, "steel", None)
    skin(waist, along(("hips", None, 0), ("spine", 1.05, 0.1), ("chest", 1.17, 0.1))(lambda q: q.z), ORDER)
    # belts, buckle, pouches, a health vial and a rolled map
    belt = []
    ring = lambda z, grow, tilt=0: (lambda u, v: (lambda p: (p[0], p[1], p[2] + tilt * p[0]))(body_at(z - 0.05 * v, -180 + 360 * u, grow)))
    belt += plate(ring(1.012, 0.020), 28, 1, 0.012, "leather", "gold", 0.005, sides="TB")
    belt += plate(ring(0.975, 0.030, 0.28), 28, 1, 0.010, "leather", None)
    f = body_at(0.99, 0, 0.034)
    belt += [box((0.105, 0.03, 0.082), "gold", 0.010, 2, loc=(0, f[1], 0.946)), box((0.058, 0.036, 0.042), "crimson", 0.006, 2, loc=(0, f[1] - 0.003, 0.966))]
    for th, w, h, z in ((62, 0.075, 0.095, 0.90), (92, 0.085, 0.10, 0.895), (-128, 0.09, 0.10, 0.875)):
        p = body_at(0.96, th, 0.052)
        belt += [box((w, 0.052, h), "leather", 0.014, 2, 1.05, loc=(p[0], p[1], z), rot=(0, 0, th)), box((w * 1.1, 0.060, h * 0.42), "leather", 0.012, 2, 0.9, loc=(p[0], p[1], z + h * 0.62), rot=(0, 0, th)),
                 box((0.018, 0.068, 0.024), "gold", 0.004, 1, loc=(p[0], p[1], z + h * 0.56), rot=(0, 0, th))]
    p = body_at(0.96, -62, 0.050)
    belt += [cyl(0.026, 0.075, "vial", 10, 0.010, loc=(p[0], p[1], 0.872)), cyl(0.013, 0.035, "steel", 8, 0.003, loc=(p[0], p[1], 0.945)), cyl(0.030, 0.014, "gold", 10, 0.003, loc=(p[0], p[1], 0.905))]
    skin(belt, "hips", ORDER)
    return chest + waist, belt


def collar():
    def cowl(p):  # heavy scarf: a leaning ring with rolled folds
        a = np.arctan2(p[:, 0], -p[:, 1] + 0.01)
        front = 0.5 + 0.5 * np.cos(a)
        z = 1.545 - 0.045 * front
        rx, ry = 0.118 + 0.01 * np.cos(2 * a), 0.112 + 0.022 * front
        r = np.sqrt((p[:, 0] / rx) ** 2 + ((p[:, 1] - 0.012) / ry) ** 2)
        d = np.sqrt(((r - 1) * 0.115) ** 2 + ((p[:, 2] - z) * 0.80) ** 2)
        fold = 0.007 * np.sin(np.arctan2((p[:, 2] - z), (r - 1) * 0.115) * 3 + a * 2.0) + 0.004 * np.sin(a * 5 + p[:, 2] * 60)
        return d - 0.046 - fold
    c = clay(cowl, (-0.22, -0.24, 1.42), (0.22, 0.22, 1.64), 0.012, "hood", 900, smooth=1)
    skin(c, lambda p: {"chest": 0.6, "neck": 0.4}, ORDER)

    def tall(u, v):  # standing collar, open at the front
        a = math.radians(38 + 284 * u)
        h = 0.5 - 0.5 * math.cos(a)
        r = 0.176 - 0.028 * v
        return (r * math.sin(a), 0.022 - r * 0.93 * math.cos(a), 1.505 + (0.045 + 0.050 * h) * (1 - v))
    t = plate(tall, 22, 4, 0.010, "ivory", "gold", 0.0075, sides="LRT")
    skin(t, "chest", ORDER)
    return [c] + t


def head():
    """No face: a deep hood, darkness, and two gold eyes. The hood's long point swings on the tail bones."""
    o = AT["head"]
    V = lambda x, y, z: (o.x + x, o.y + y, o.z + z)
    chain = lambda pts, rs, k=0.02, sq=(1, 1, 1): blend(k, *[limb(a, b, r, q, sq) for a, b, r, q in zip(pts, pts[1:], rs, rs[1:])])
    outer = blend(0.06, ball(V(0, 0.035, 0.180), (0.182, 0.195, 0.185)), ball(V(0, -0.070, 0.150), (0.156, 0.140, 0.170)),
                  chain([V(0, -0.105, 0.300), V(0, 0.000, 0.372), V(0, 0.100, 0.362), V(0, 0.190, 0.262), V(0, 0.236, 0.165)], [0.036, 0.054, 0.072, 0.084, 0.066], 0.04),
                  limb(V(0, 0.010, -0.150), V(0, 0.025, 0.060), 0.186, 0.150, (1.16, 0.90, 1)))
    # heavy folds: two that frame the opening and run down over the collar, swags under the chin, long ones down the back
    frames = [chain([V(s * 0.176, -0.050, 0.050), V(s * 0.184, -0.060, -0.040), V(s * 0.186, -0.080, -0.120), V(s * 0.130, -0.140, -0.190)], [0.016, 0.028, 0.032, 0.020]) for s in (1, -1)]
    draped = blend(0.03, outer, limb(V(0, -0.060, -0.040), V(0, -0.050, -0.170), 0.115, 0.135, (1.15, 0.85, 1)), *frames)

    def swag(p):  # cloth hanging in deep curves under the chin, from shoulder to shoulder
        a = np.arctan2(p[:, 0], -(p[:, 1] - o.y) + 0.02)
        z = (p[:, 2] - o.z + 0.06) - 0.055 * np.abs(a) ** 1.6
        q = np.clip(-z / 0.03, 0, 1) * np.clip((1.75 - np.abs(a)) / 0.5, 0, 1)
        t = np.mod(z / 0.058 + 0.10 * np.sin(a * 1.3 + 0.6), 1.0)
        return (np.sin(math.pi * t ** 0.65) - 0.55) * q  # round below, a sharp crease above

    def pleat(p):  # sharp ridges with wide valleys, fanning out from the crown and deepening downward
        a = np.arctan2(p[:, 0], p[:, 1] - o.y + 0.02)  # 0 at the back
        h = np.clip((o.z + 0.36 - p[:, 2]) / 0.30, 0, 1)
        back = np.clip((p[:, 1] - o.y + 0.07) / 0.10, 0, 1)
        return (np.abs(np.cos(a * 3.5 + 0.9 * np.sin(p[:, 2] * 9 + a))) ** 0.7 - 0.6) * h * back
    folded = ripple(ripple(draped, 0.026, pleat), 0.019, swag)
    # the opening faces forward and up, so the eyes stay visible from the high game camera
    tilt = math.radians(26)
    D = np.array((0, -math.cos(tilt), math.sin(tilt)))
    Up = np.array((0, math.sin(tilt), math.cos(tilt)))
    mid = np.array(V(0, 0.0, 0.148))

    def rim(a):  # a pointed arch above, drawn in to a soft point at the chin
        c = math.cos(a)
        return 0.139 * math.copysign(abs(math.sin(a)) ** 0.92, math.sin(a)) * (1 - 0.50 * max(0, c) ** 1.5 - 0.34 * max(0, -c) ** 1.6), (0.186 if c > 0 else 0.146) * math.copysign(abs(c) ** (0.86 if c > 0 else 0.96), c)
    A = [rim(TAU * i / 72) for i in range(72)]
    ang = np.unwrap([math.atan2(x, z) for x, z in A])
    rad = np.array([math.hypot(x, z) for x, z in A])

    def opening(p):
        q = p - mid
        x, z, d = q[:, 0], q @ Up, q @ D
        t = np.mod(np.arctan2(x, z), TAU)
        return np.maximum(np.hypot(x, z) - np.interp(t, np.append(ang, ang[0] + TAU), np.append(rad, rad[0])), 0.02 - d)
    inner = blend(0.05, ball(V(0, 0.035, 0.185), (0.162, 0.172, 0.160)), ball(V(0, -0.075, 0.150), (0.134, 0.150, 0.148)))
    shell = carve(0.006, folded, inner, opening)
    hood = clay(shell, V(-0.30, -0.32, -0.32), V(0.30, 0.36, 0.52), 0.0085, "hood", 8200, smooth=1)
    hood.data.materials.append(MATS["plum"])  # the lining darkens toward the void
    mids = np.array([tuple(q.center) for q in hood.data.polygons])
    for q, d in zip(hood.data.polygons, inner(mids)):
        q.material_index = int(d < 0.006)
    skin(hood, along(("chest", None, 0), ("neck", 1.565, 0.05), ("head", 1.655, 0.09))(lambda q: q.z), ORDER)

    def surface(f, x, z):  # first hit of f looking in along the opening
        p = mid + np.array((x, 0, 0)) + Up * z + D * 0.4
        for _ in range(80):
            p = p - D * float(f(p[None])[0]) * 0.8
        return p
    edge = [Vector(surface(outer, x * 1.03, z * 1.03)) for x, z in A]
    out = [(p - Vector(mid)).normalized() for p in edge]
    ring = lambda at, back: [p + Vector(D) * back + q * at for p, q in zip(edge + edge[:2], out + out[:2])]
    # a thick rolled hem with a thin gold cord sunk into it, in place of a metal ring
    trim = tube(ring(0.003, 0.010), 0.0075, "gold", 6, subdiv=1)
    roll = tube(ring(0.021, -0.016), [0.021 + 0.004 * math.sin(i * 0.9) * math.sin(i * 0.37) for i in range(74)], "hood", 8, subdiv=1)
    lip = tube(ring(-0.006, -0.014), 0.012, "plum", 6, subdiv=1)
    band = []  # a second line of stitching a hand behind the hem
    for p, q in zip(edge, out):
        r = np.array(p) - D * 0.060 + np.array(q) * 0.14
        for _ in range(50):
            r = r - np.array(q) * float(folded(r[None])[0]) * 0.7
        band.append(r + np.array(q) * 0.001)
    stitch = tube(band + band[:2], 0.0055, "gold", 5, subdiv=1)
    seam = []
    for t in np.linspace(0.04, 0.80, 15):  # stitching from the peak of the opening over the crown
        d = np.array((0, -math.cos(t * 2.5 + 0.55), math.sin(t * 2.5 + 0.55)))
        p = np.array(V(0, 0.030, 0.190)) + d * 0.45
        for _ in range(60):
            p = p - d * float(folded(p[None])[0]) * 0.7
        seam.append(p + d * 0.002)
    face = [trim, roll, lip, stitch, tube(seam, [0.003] + [0.0065] * 13 + [0.003], "gold", 6, subdiv=2)]
    for g in (prism([(0, 0.050), (0.030, 0.012), (0.018, -0.022), (0, -0.040), (-0.018, -0.022), (-0.030, 0.012)], 0.026, "gold", 0.005), prism([(0, 0.028), (0.014, 0.006), (0, -0.022), (-0.014, 0.006)], 0.040, "glow", 0.003)):
        face.append(xf(g, loc=edge[0] + Vector((0, -0.004, 0.012)), rot=(-38, 0, 0)))  # brow piece with an ember
    dark = blend(0.04, ball(V(0, 0.045, 0.185), (0.155, 0.140, 0.155)), ball(V(0, 0.005, 0.10), (0.130, 0.105, 0.12)))
    face.append(clay(dark, V(-0.18, -0.18, -0.06), V(0.18, 0.22, 0.38), 0.015, "void", 700))
    for s in (1, -1):  # large slanted eyes that float just in front of the dark
        shape = [(-0.036, -0.016), (-0.020, -0.028), (0.004, -0.030), (0.027, -0.018), (0.044, 0.006), (0.054, 0.036), (0.030, 0.027), (0.004, 0.015), (-0.022, 0.000)]
        bm = bmesh.new()
        rows = [[bm.verts.new(Vector(surface(dark, s * (0.058 + x * k), 0.002 + z * k)) + Vector(D) * off) for x, z in shape] for off, k in ((0.030, 1.0), (0.042, 0.70))]
        for i in range(len(shape)):
            j = (i + 1) % len(shape)
            bm.faces.new((rows[0][i], rows[0][j], rows[1][j], rows[1][i]))
        bm.faces.new(rows[1])
        bm.faces.new(rows[0][::-1])
        face.append(kit._finish(bm, "eye", "eye", 0, 0))
    skin(face, "head", ORDER)
    # the hood's point: a long soft tail with gold rings and an ember tassel
    h = [AT["tail%d" % i] for i in range(4)]
    end = h[3] + Vector((0, 0.0, -0.115))
    tail = [tube([Vector(V(0, 0.130, 0.262))] + h + [end], [0.050, 0.058, 0.060, 0.045, 0.029, 0.010], "hood", 14, subdiv=5, ridges=3, ridge=0.12, twist=0.22)]
    d = (h[2] - h[1]).normalized()  # a gold cuff where the point leaves the hood, over the seam between them
    turn = Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
    turn.translation = h[1] - d * 0.012
    cuff = lathe([(0.058, -0.024), (0.074, -0.020), (0.079, -0.010), (0.073, 0.0), (0.077, 0.010), (0.071, 0.019), (0.056, 0.022)], "gold", 18)
    cuff.data.transform(turn)
    tail.append(cuff)
    d = (end - h[3]).normalized()
    turn = Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
    turn.translation = h[3].lerp(end, 0.42)
    for part in (lathe([(0.020, -0.012), (0.027, -0.006), (0.028, 0.004), (0.023, 0.010)], "gold", 12), lathe([(0.021, 0.004), (0.022, 0.020), (0.013, 0.060), (0.001, 0.098)], "gold", 10),
                 lathe([(0.0235, 0.022), (0.0245, 0.029), (0.0215, 0.036)], "glow", 10)):
        part.data.transform(turn)
        tail.append(part)
    skin(tail, along(("head", None, 0), ("tail0", -h[0].z + 0.01, 0.08), ("tail1", -h[1].z, 0.10), ("tail2", -h[2].z, 0.11), ("tail3", -h[3].z, 0.11))(lambda q: -q.z), ORDER)
    eyes = [sum((v.co for v in e.data.vertices), Vector()) / len(e.data.vertices) for e in face[-2:]]
    out = [hood] + face + tail
    m = enlarge(out, (0, 0.01, 1.60), HEAD, 0.045)
    for k in ("head", "tail0", "tail1", "tail2", "tail3"):
        AT[k] = m @ AT[k]
    EYES.extend(m @ e - AT["head"] for e in eyes)
    return out


def cape_shape(length=1.13, spread=0.30, waves=0.06):
    """Rest surface of a cape hung from the shoulders."""
    def F(u, v):
        x = u * 2 - 1
        a = x * 1.25
        top = Vector((0.235 * math.sin(a), 0.035 + 0.125 * math.cos(a), 1.525 - 0.035 * x * x))
        L = length * (1 - waves * abs(math.sin(x * 7.0)) * v) * (1 - 0.10 * x * x)
        w = 0.235 + spread * v ** 0.8
        y = 0.16 + 0.05 * v + 0.16 * v ** 2 - 0.085 * x * x * (1 - v * 0.6) + 0.035 * min(1, v * 1.6) * math.cos(x * 10.5)
        low = Vector((w * math.sin(a) / 0.949 * 0.95, y, 1.525 - 0.035 * x * x - L * v))
        k = min(1, v * 5)
        return top.lerp(low, k * k * (3 - 2 * k)) if v < 0.2 else low
    return F


def pleats(n, deep, start=0.08, seed=0.0):
    """Folds for `sheet`: sharp ridges and wide valleys that deepen toward the hem, none of them quite alike."""
    def fold(u, v):
        a = math.pi * n * (u + 0.022 * math.sin(u * 9 + seed) + 0.012 * math.sin(v * 5 + u * 6))
        k = min(1.0, max(0.0, (v - start) / 0.45)) * (0.75 + 0.25 * math.sin(u * 13 + 2 * seed + 1))
        return deep * k * (abs(math.cos(a)) ** 1.5 - 0.45)
    return fold


def cape():
    F = cape_shape(1.17, 0.33, 0)

    def burnt(u):  # eaten away by embers: long at the corners, a few deep tears
        q = (5.5 * u + 0.35) % 1
        return 1.0 - 0.10 * math.sin(math.pi * u) ** 2 - 0.085 * abs(2 * q - 1) ** 1.6 * (0.6 + 0.4 * math.sin(17 * u)) - 0.018 * abs(math.sin(41 * u)) - 0.012 * abs(math.sin(67 * u + 1))
    ob, info = sheet(F, 9, 10, burnt, 0.016, "crimson", "gold", "plum", 60, 16, side=0.022, edge=0.040, hem="singe", fold=pleats(8, 0.034))
    # a short mantle over the shoulders, cut from the same cloth space so it swings with the cape
    folds = pleats(8, 0.016, 0.0, 2.0)
    over, _ = sheet(F, 9, 10, lambda u: 0.27 + 0.085 * (1 - abs(2 * u - 1)) ** 1.1, 0.014, "hood", "gold", "plum", 40, 6, side=0.030, edge=0.020, fold=lambda u, v: folds(u, v) - 0.050 * max(0.0, 1 - v / 0.13), lift=0.046)
    CLOTH["cape"] = dict(bone="chest", **info)
    return [ob, over]


def tails(s, cloth="ivory", trim="crimson"):
    def F(u, v):
        th = math.radians(180 - 4 - 126 * u)
        a, b = 0.166 + 0.13 * v ** 1.1, 0.128 + 0.15 * v ** 1.1
        L = 0.60 * (0.80 + 0.20 * math.sin(math.pi * min(1, (1 - u) * 0.62))) * (1 + 0.03 * math.sin(u * 14))
        k = 1 + 0.05 * v * math.cos(u * 19)
        return (a * k * math.sin(th), 0.005 - b * k * math.cos(th), 0.985 - L * v)
    n = "tailL" if s > 0 else "tailR"
    ob, info = sheet(mir(F, s), 7, 7, lambda u: 1.0, 0.016, cloth, trim, "plum", 26, 9, side=0.04, edge=0.085, fold=pleats(5, 0.020, 0.10, s))
    CLOTH[n] = dict(bone="hips", **info)
    return ob


def tabard_shape():
    def F(u, v):
        x = 1 - 2 * u
        return (x * (0.094 + 0.044 * v), -0.150 - 0.035 * math.sin(v * 1.8) + 0.018 * x * x, 0.955 - 0.50 * v * (1 - 0.10 * abs(x)))
    return F


def tabard():
    ob, info = sheet(tabard_shape(), 4, 6, lambda u: 1 - 0.20 * abs(2 * u - 1) ** 1.3, 0.014, "crimson", "gold", "plum", 10, 9, side=0.10, edge=0.055)
    CLOTH["tabard"] = dict(bone="hips", **info)
    return ob


def sword():
    """Greatsword along +Z from the middle of the grip; the flat faces Y, the cutting edges face X."""
    def blade(rows, mat, seg=None):
        bm, R = bmesh.new(), []
        for z, l, r, t, f in rows:  # left edge, right edge, half thickness, flat width share
            m, h = (l + r) / 2, (r - l) / 2
            R.append([bm.verts.new((x, y, z)) for x, y in ((l, 0), (m - h * f, -t), (m + h * f, -t), (r, 0), (m + h * f, t), (m - h * f, t))])
        for a, b in zip(R, R[1:]):
            for k in range(6):
                bm.faces.new((a[k], a[(k + 1) % 6], b[(k + 1) % 6], b[k]))
        bm.faces.new(R[0][::-1])
        bm.faces.new(R[-1])
        ob = kit._finish(bm, "blade", mat, 0, 0, smooth=False)
        m = ob.modifiers.new("b", "BEVEL")
        m.width, m.segments, m.limit_method, m.angle_limit = 0.003, 1, "ANGLE", math.radians(12)
        apply(ob)
        return ob
    p = [blade([(0.17, -0.060, 0.060, 0.022, 0.6), (0.24, -0.066, 0.066, 0.022, 0.6), (0.30, -0.052, 0.052, 0.021, 0.55), (0.33, -0.075, 0.066, 0.020, 0.5), (0.40, -0.120, 0.078, 0.020, 0.45), (0.46, -0.096, 0.082, 0.019, 0.45),
                (0.80, -0.090, 0.086, 0.018, 0.45), (1.15, -0.098, 0.094, 0.017, 0.45), (1.38, -0.104, 0.088, 0.015, 0.42), (1.52, -0.080, 0.050, 0.012, 0.35), (1.66, -0.002, 0.002, 0.003, 0.3)], "blade")]
    # ember fuller broken into rune segments
    z = 0.40
    for i, (l, w) in enumerate(((0.20, 0.017), (0.05, 0.026), (0.24, 0.016), (0.05, 0.026), (0.26, 0.014), (0.13, 0.010))):
        t = 0.050 - 0.0022 * i
        p.append(prism([(-w, z + w), (0, z), (w, z + w), (w, z + l - w), (0, z + l), (-w, z + l - w)], t, "glow", 0.0025, 1))
        z += l + 0.016
    # winged guard, wrapped grip, weighted pommel
    for s in (1, -1):
        p.append(prism([(0, 0.105), (s * 0.075, 0.100), (s * 0.150, 0.125), (s * 0.215, 0.205), (s * 0.190, 0.120), (s * 0.120, 0.062), (0, 0.055)][::s], 0.050, "gold", 0.009))
        p.append(prism([(s * 0.045, 0.145), (s * 0.105, 0.160), (s * 0.150, 0.215), (s * 0.090, 0.128), (s * 0.045, 0.110)][::s], 0.036, "steel", 0.006))
    p += [box((0.120, 0.072, 0.120), "gold", 0.014, 2, 0.85, loc=(0, 0, 0.055)), prism([(0, 0.155), (0.026, 0.115), (0, 0.072), (-0.026, 0.115)], 0.092, "glow", 0.005)]
    p.append(cyl(0.0205, 0.42, "leather", 10, 0.003, loc=(0, 0, -0.33)))
    p += [lathe([(0.021, -0.004), (0.0262, 0.0), (0.0262, 0.010), (0.021, 0.014)], "crimson", 10, loc=(0, 0, -0.29 + 0.031 * i), rot=(9, 0, 0)) for i in range(11)]
    p += [lathe([(0.012, -0.415), (0.038, -0.395), (0.046, -0.365), (0.032, -0.335), (0.024, -0.325)], "gold", 8), lathe([(0.001, -0.432), (0.018, -0.420), (0.020, -0.405)], "glow", 8)]
    return p


def build():
    reset()
    mats()
    (fistL, guardL), (fistR, guardR), (chest, belt) = hand(1), hand(-1), armour()
    body = [coat(), trousers()] + boot(1) + boot(-1) + fistL + fistR + belt + collar() + head()
    plates = cuisse(1) + cuisse(-1) + guardL + guardR + pauldron(1) + pauldron(-1) + chest
    out = [group("body", body), group("plates", plates, (0, 3, 0)), group("cape", cape(), (3, 0, 0)), group("tailL", [tails(1)], (-3, 0, 0)), group("tailR", [tails(-1)], (-5, 0, 0)),
           group("tabard", [tabard()], (5, 0, 0)), group("sword", sword(), (7, 0, 0))]
    for o in out:
        o.data.validate()
        print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), "tris", flush=True)
    return out


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    if prev:
        for ob in o:
            ob.location = (0, 0, 0)
        o[-1].location = (-0.9, 0.0, 0.45)
        root = prev.rsplit(".", 1)[0]
        for tag, cam, look, fov, res in (("front", (1.6, -5.2, 1.9), (-0.1, 0, 1.05), 25, (760, 760)), ("back", (-2.2, 4.8, 2.6), (-0.1, 0, 1.05), 25, (760, 760)), ("face", (0.7, -1.75, 2.35), (0, 0, 1.74), 26, (640, 640))):
            preview("hero", o, f"{root}_{tag}.png", cam=cam, look=look, fov=fov, res=res, spp=8)
    else:
        bake("hero", o, 2048, spp=10, emissive=True, margin=0.002, draft=draft, attributes=True)
        g = lambda p: [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]
        js = dict(grip=GRIP, eyes=[g(e) for e in EYES], bones=[dict(name=k, parent=p, at=g(AT[k] - (AT[p] if p else Vector()))) for k, (p, _) in RIG.items()],
                  cloth={k: dict(c, rest=[x for p in c["rest"] for x in g(p)]) for k, c in CLOTH.items()})
        json.dump(js, open(os.path.join(OUT, "hero.json"), "w"))
