"""The Warden: ivory coat, layered steel, crimson cape, ember greatsword.

One skinned body plus cloth sheets and the sword. Bones have no rest rotation, so
the game poses them directly; joints and cloth rest shapes live in hero.json.
Usage: hero.py [--draft] [--preview=out.png]
"""
import json

from sculpt import *

# bone: (parent, position) in Blender axes, facing -Y, +X is the hero's left
S40, C40 = 0.643, 0.766
RIG = {"hips": (None, (0, 0, 0.98)), "spine": ("hips", (0, 0, 1.10)), "chest": ("spine", (0, 0.01, 1.27)),
       "neck": ("chest", (0, 0.02, 1.56)), "head": ("neck", (0, 0.0, 1.655)),
       "hair0": ("head", (0, 0.15, 1.89)), "hair1": ("hair0", (0, 0.215, 1.77)), "hair2": ("hair1", (0, 0.24, 1.62)), "hair3": ("hair2", (0, 0.245, 1.47))}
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


def mats():
    paint("ivory", dark="#a08f9c", mid="#d9ccc6", light="#f8efe4", edge="#fffaf0", cavity="#4c3448", wear=0.5, wear_r=0.014, bump=0.12, ao_dist=0.09, scale=4, streak=(1, 1, 0.3), rough=0.8)
    paint("crimson", dark="#6d1222", mid="#ae2433", light="#dd4a45", edge="#ff9d80", cavity="#2a0a1c", wear=0.6, wear_r=0.012, bump=0.12, ao_dist=0.09, scale=3.5, streak=(1.3, 1.3, 0.2), rough=0.72)
    paint("plum", dark="#2f1526", mid="#4c2036", light="#6d3044", cavity="#180814", wear=0.2, wear_r=0.012, bump=0.1, ao_dist=0.09, scale=3.5, streak=(1.3, 1.3, 0.2), rough=0.8)
    paint("steel", dark="#626c8a", mid="#8791ae", light="#b9c4de", edge="#e8eefc", cavity="#14101c", wear=1.0, wear_r=0.014, bump=0.08, ao_dist=0.09, scale=4, rough=0.38, metal=0.4)
    paint("blade", dark="#5a6078", mid="#7d86a0", light="#aab4cf", edge="#f4f7ff", cavity="#1c1826", wear=1.0, wear_r=0.012, bump=0.05, ao_dist=0.05, scale=2.2, streak=(1.5, 1, 0.25), rough=0.3, metal=0.6)
    paint("gold", dark="#80491a", mid="#cf9038", light="#f7cd6c", edge="#fff3c0", cavity="#30141c", wear=0.8, wear_r=0.008, bump=0.04, ao_dist=0.05, scale=5, rough=0.33, metal=0.75)
    paint("leather", dark="#33212a", mid="#573a38", light="#80594a", edge="#b8906e", cavity="#160a12", wear=0.7, wear_r=0.01, bump=0.15, ao_dist=0.08, scale=5, rough=0.72)
    paint("trouser", dark="#2a2733", mid="#443e4c", light="#5f5663", edge="#82788a", cavity="#120e18", wear=0.4, wear_r=0.01, bump=0.12, ao_dist=0.09, scale=5, streak=(1, 1, 0.4), rough=0.85)
    paint("skin", dark="#c07e64", mid="#e8ae8e", light="#fbd3b4", edge="#ffd8ba", cavity="#8a4040", wear=0.25, wear_r=0.012, bump=0.02, ao_dist=0.045, scale=4, rough=0.55)
    paint("hair", dark="#9d93ac", mid="#d8d1dc", light="#ffffff", edge="#ffffff", cavity="#4a3a5c", wear=0.8, wear_r=0.012, bump=0.2, ao_dist=0.05, scale=5, streak=(2.5, 2.5, 0.4), rough=0.55)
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
    return skin(clay(f, (-0.68, -0.2, 0.93), (0.68, 0.22, 1.62), 0.011, "ivory", 5200), torso_weight, ORDER)


def trousers():
    fs = [ball((0, 0.005, 0.95), (0.145, 0.112, 0.10)), ball((0, 0.05, 0.92), (0.125, 0.085, 0.085))]
    f = blend(0.05, *fs)
    legs = []
    for n in "LR":
        th, k = AT["thigh" + n], AT["shin" + n]
        legs.append(blend(0.03, limb(th, k, 0.104, 0.07), limb(k, AT["foot" + n], 0.07, 0.055), limb(th + Vector((0, 0.02, -0.05)), k + Vector((0, 0.02, 0.1)), 0.09, 0.07)))
    f = blend(0.025, f, *legs)
    f = ripple(f, 0.004, lambda p: np.sin(p[:, 2] * 95 + p[:, 0] * 40) * np.exp(-((p[:, 2] - 0.60) / 0.09) ** 2))
    return skin(clay(f, (-0.3, -0.2, 0.3), (0.3, 0.22, 1.08), 0.011, "trouser", 2600), leg_weight, ORDER)


def boot(s):
    n = "L" if s > 0 else "R"
    x, y, _ = AT["foot" + n]
    k = AT["shin" + n]
    top = Vector((k.x, k.y + 0.012, 0.45))
    f = blend(0.03, limb(top, (x, y + 0.004, 0.13), 0.083, 0.058), ball((x, y + 0.012, 0.065), (0.055, 0.068, 0.065)),
              limb((x, y - 0.02, 0.105), (x + s * 0.005, y - 0.14, 0.062), 0.058, 0.052), ball((x + s * 0.006, y - 0.175, 0.052), (0.063, 0.075, 0.052)))
    f = ripple(f, 0.005, lambda p: np.sin(p[:, 2] * 110 + p[:, 1] * 30) * np.exp(-((p[:, 2] - 0.18) / 0.04) ** 2))
    g = lambda p: np.maximum(f(p), 0.018 - p[:, 2])
    out = [clay(g, (x - 0.14, y - 0.3, 0.0), (x + 0.14, y + 0.15, 0.56), 0.0095, "leather", 1500)]
    sole = lambda p: np.maximum(np.maximum(f(p * np.array([1, 1, 0]) + np.array([0, 0, 0.05])) - 0.007, p[:, 2] - 0.026), -p[:, 2] + 0.002)
    out.append(clay(sole, (x - 0.12, y - 0.3, -0.01), (x + 0.12, y + 0.13, 0.05), 0.008, "ink", 420, smooth=1))
    # toe cap over the leather
    def cap(u, v):
        a = math.radians(-82 + 164 * u)
        yy = 0.105 + 0.155 * math.sin(math.pi / 2 * v)
        w = math.cos(math.pi / 2 * v) ** 0.6
        return (x + 0.005 + 0.072 * math.sin(a) * w, y - yy, 0.030 + (0.096 - 0.030 * v) * max(0, math.cos(a)) * max(w, 0.12))
    out += plate(mir(lambda u, v: cap(1 - u, v), 1) if s > 0 else (lambda u, v: cap(1 - u, v)), 10, 6, 0.007, "steel", "gold", 0.006, sides="B")
    skin(out, boot_weight, ORDER)
    # greave, knee cop, cuff
    a, b = Vector((k.x, k.y, 0.50)), Vector((x, y, 0.15))
    g = plate(sleeve(a, b, [(0.0, 0.094), (0.3, 0.098), (0.7, 0.078), (1.0, 0.078)], -88, 88, (0, -1, 0), 0.014), 14, 8, 0.009, "steel", "gold", 0.007, sides="TBLR")
    g += plate(sleeve(a, b, [(0.02, 0.112), (0.16, 0.104)], -178, 178, (0, -1, 0)), 20, 2, 0.008, "leather", "gold", 0.007, sides="TB")
    skin(g, "shin" + n, ORDER)
    def cop(u, v):
        th, ph = math.radians(-75 + 150 * u), math.radians(-62 + 124 * v)
        r = 0.098 + 0.016 * math.exp(-(math.degrees(th) / 16) ** 2)
        return (k.x - r * math.sin(th) * math.cos(ph), k.y + 0.012 - r * 1.08 * math.cos(th) * math.cos(ph), k.z + 0.012 - 0.092 * math.sin(ph))
    c = plate(lambda u, v: cop(1 - u, v), 12, 8, 0.009, "steel", "gold", 0.007)
    c.append(prism([(0, 0.035), (0.022, 0), (0, -0.045), (-0.022, 0)], 0.02, "gold", 0.004, loc=(k.x, k.y - 0.112, k.z + 0.012)))
    skin(c, lambda p: {"shin" + n: 0.55, "thigh" + n: 0.45}, ORDER)
    enlarge(out, (x, y + 0.02, 0), 1.12)
    return out + g + c


def cuisse(s):
    n = "L" if s > 0 else "R"
    a, b = AT["thigh" + n], AT["shin" + n]
    out = []
    for t0, t1, r0, r1 in ((0.52, 0.80, 0.103, 0.095), (0.30, 0.58, 0.116, 0.107)):
        out += plate(sleeve(a, b, [(t0, r0), (t1, r1)], -80, 80, (s * 0.75, -1, 0), 0.006), 12, 4, 0.008, "steel", "gold", 0.0055, sides="B")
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
    fist = [clay(f, lo, hi, 0.0065, "leather", 1300, smooth=1)]

    def back(u, v):  # plate over the back of the hand
        w = -0.052 + 0.104 * u
        return at(-0.080 + 0.088 * v, 0.054 + 0.004 * math.sin(math.pi * v) - 0.10 * abs(w) ** 1.6 * 2.2, w if s < 0 else -w)
    fist += plate(back, 8, 5, 0.007, "steel", "gold", 0.005)
    skin(fist, "hand" + n, ORDER)
    enlarge(fist, H, HAND)
    # flared gauntlet with an overlapping elbow plate
    out3 = (s, 0.0, 0.85)
    g = plate(sleeve(E, H, [(0.10, 0.092), (0.32, 0.080), (0.80, 0.060), (1.0, 0.063)], -176, 176, out3, 0.006), 18, 7, 0.009, "steel", "gold", 0.008, sides="TB")
    g += plate(sleeve(E, H, [(-0.10, 0.108), (0.22, 0.098), (0.52, 0.078)], -72, 72, out3, 0.012), 12, 6, 0.010, "ivory", "gold", 0.007)
    skin(g, "fore" + n, ORDER)
    return fist + g


def pauldron(s):
    n = "L" if s > 0 else "R"
    big = 1.42 if s > 0 else 1.14
    c = AT["pad" + n] + Vector((s * 0.012, 0, -0.01))
    out = []
    lames = [(78, 116, 0.112, 0.012), (40, 86, 0.124, 0.014), (-42, 50, 0.136, 0.024)] if s > 0 else [(64, 106, 0.114, 0.012), (-34, 72, 0.128, 0.018)]
    for i, (t0, t1, R, flare) in enumerate(lames):
        def lame(u, v, t0=t0, t1=t1, R=R, flare=flare):
            ph = math.radians(-74 + 148 * u)
            th = math.radians(t0 + (t1 - t0) * v)
            r = (R + flare * v ** 2.5 + 0.014 * math.exp(-(math.degrees(ph) / 13) ** 2)) * big
            return (c.x + s * r * math.sin(th) * (0.35 + 0.65 * math.cos(ph)) * 1.04, c.y + r * 1.02 * math.sin(ph), c.z + r * math.cos(th) * (0.25 + 0.75 * math.cos(ph)))
        S = (lambda u, v, f=lame: f(1 - u, v)) if s > 0 else lame
        last = i == len(lames) - 1
        p = plate(S, 14, 8 if last else 5, 0.012, "ivory" if last else "steel", "gold", 0.0095 if last else 0.007, sides="LRTB" if last else "LRB")
        if last:  # ember stud on the crown of the plate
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
        waist += plate(round_plate(z0, z1, 66, g, keel=0.008, dip=0.018), 16, 3, 0.008, "steel", "gold", 0.0055, sides="B")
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
    return chest + waist + belt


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
    c = clay(cowl, (-0.22, -0.24, 1.42), (0.22, 0.22, 1.64), 0.009, "crimson", 1700, smooth=1)
    skin(c, lambda p: {"chest": 0.6, "neck": 0.4}, ORDER)

    def tall(u, v):  # standing collar, open at the front
        a = math.radians(38 + 284 * u)
        h = 0.5 - 0.5 * math.cos(a)
        r = 0.176 - 0.028 * v
        return (r * math.sin(a), 0.022 - r * 0.93 * math.cos(a), 1.505 + (0.055 + 0.085 * h) * (1 - v) + 0.0 * v)
    t = plate(tall, 22, 4, 0.010, "ivory", "gold", 0.0075, sides="LRT")
    skin(t, "chest", ORDER)
    return [c] + t


def head():
    o = AT["head"]
    V = lambda x, y, z: (o.x + x, o.y + y, o.z + z)
    f = blend(0.035, ball(V(0, 0.018, 0.205), (0.118, 0.142, 0.138)), ball(V(0, -0.040, 0.095), (0.088, 0.088, 0.085)), limb(V(-0.028, -0.103, 0.022), V(0.028, -0.103, 0.022), 0.026, 0.026))
    f = blend(0.022, f, ball(V(0.066, -0.075, 0.118), 0.036), ball(V(-0.066, -0.075, 0.118), 0.036), limb(V(-0.066, -0.100, 0.188), V(0.066, -0.100, 0.188), 0.026, 0.026),
              limb(V(-0.078, 0.0, 0.055), V(-0.030, -0.095, 0.025), 0.026, 0.022), limb(V(0.078, 0.0, 0.055), V(0.030, -0.095, 0.025), 0.026, 0.022))
    f = carve(0.016, f, ball(V(0.047, -0.150, 0.150), (0.032, 0.034, 0.019)), ball(V(-0.047, -0.150, 0.150), (0.032, 0.034, 0.019)))
    f = blend(0.012, f, limb(V(0, -0.125, 0.168), V(0, -0.156, 0.108), 0.012, 0.0185), ball(V(0.014, -0.140, 0.100), 0.0125), ball(V(-0.014, -0.140, 0.100), 0.0125))
    f = blend(0.008, f, limb(V(-0.022, -0.124, 0.063), V(0.022, -0.124, 0.063), 0.0085, 0.0085), limb(V(-0.017, -0.124, 0.050), V(0.017, -0.124, 0.050), 0.0095, 0.0095))
    f = carve(0.006, f, limb(V(-0.030, -0.139, 0.0565), V(0.030, -0.139, 0.0565), 0.0035, 0.0035))
    for s in (1, -1):
        f = blend(0.012, f, ball(V(s * 0.119, 0.012, 0.132), (0.016, 0.026, 0.040)))
        f = carve(0.008, f, ball(V(s * 0.136, 0.004, 0.136), (0.010, 0.014, 0.024)))
    f = blend(0.03, f, limb((0, 0.022, 1.53), V(0, 0.020, 0.07), 0.064, 0.062))
    face = clay(f, (o.x - 0.17, o.y - 0.2, 1.50), (o.x + 0.17, o.y + 0.2, o.z + 0.37), 0.0072, "skin", 2600, smooth=1)
    skin(face, along(("neck", None, 0), ("head", 1.655, 0.07))(lambda q: q.z), ORDER)
    eyes = []
    for s in (1, -1):
        e = lathe([(0.001, -0.016), (0.012, -0.012), (0.0165, 0), (0.012, 0.012), (0.001, 0.016)], "ivory", 10, loc=V(s * 0.047, -0.113, 0.151), rot=(0, 90, 0), scale=(1.0, 0.9, 1.75))
        i = ell_ball(0.0105, "glow", V(s * 0.043, -0.124, 0.151))
        pu = ell_ball(0.0045, "ink", V(s * 0.0425, -0.1325, 0.151))
        lash = lock([V(s * 0.018, -0.131, 0.158), V(s * 0.045, -0.136, 0.171), V(s * 0.076, -0.112, 0.160)], 0.0065, 0.004, "ink", V(0, 0, 0.15), root=0.5)
        brow = lock([V(s * 0.013, -0.140, 0.180), V(s * 0.045, -0.138, 0.200), V(s * 0.088, -0.098, 0.206)], 0.0125, 0.009, "hair", V(0, 0, 0.17), root=0.8)
        eyes += [e, i, pu, lash, brow]
    eyes.append(tube([V(0.052, -0.121, 0.205), V(0.062, -0.121, 0.165), V(0.066, -0.115, 0.125), V(0.060, -0.112, 0.095)], [0.001, 0.0032, 0.0032, 0.001], "crimson", 5, subdiv=2))  # scar
    eyes.append(tube([V(-0.031, -0.124, 0.053), V(-0.012, -0.1345, 0.0565), V(0.012, -0.1345, 0.0565), V(0.032, -0.123, 0.055)], [0.001, 0.003, 0.003, 0.001], "ink", 5, subdiv=2))
    # hair: a cap with swept-back locks, loose fringe, and a long tail
    C = V(0, 0.02, 0.17)
    capf = blend(0.02, ball(V(0, 0.032, 0.222), (0.129, 0.146, 0.134)), ball(V(0, 0.09, 0.16), (0.105, 0.085, 0.10)))
    face_cut = blend(0.03, ball(V(0, -0.15, 0.12), (0.105, 0.115, 0.125)), ball(V(0, -0.03, 0.02), (0.2, 0.1, 0.09)))
    hair = [clay(carve(0.02, capf, face_cut), V(-0.17, -0.17, 0.0), V(0.17, 0.22, 0.40), 0.010, "hair", 900)]
    L = []
    rnd = random.Random(5)
    for row, (z, y, n, lift, ln, w) in enumerate(((0.300, -0.085, 5, 0.100, 0.24, 0.052), (0.330, -0.020, 6, 0.075, 0.26, 0.052), (0.318, 0.060, 5, 0.045, 0.22, 0.054))):
        for i in range(n):
            t = (i / (n - 1) * 2 - 1)
            a = t * 1.15
            x = math.sin(a) * (0.112 + 0.012 * row)
            zz = z - (1 - math.cos(a)) * 0.17
            j = rnd.uniform(-1, 1)
            up = lift * (1 - 0.55 * abs(t)) * (1 + 0.35 * j)
            out = x * 0.75 + j * 0.012
            L.append(([V(x * 0.96, y, zz - 0.02), V(x + out * 0.25, y + ln * 0.25, zz + up * 0.75), V(x + out * 0.5, y + ln * 0.62, zz + up * 0.72 - 0.02), V(x + out * 0.85 + j * 0.01, y + ln * (1.0 + 0.14 * j), zz + up * (0.1 + 0.8 * (i % 2)) - 0.045)], w * (1 + 0.2 * j), 0.020))
    for s in (1, -1):  # temples and nape
        L += [([V(s * 0.105, -0.065, 0.250), V(s * 0.134, -0.080, 0.195), V(s * 0.134, -0.068, 0.120), V(s * 0.118, -0.082, 0.060)], 0.023, 0.012),
              ([V(s * 0.118, -0.010, 0.225), V(s * 0.150, 0.030, 0.190), V(s * 0.150, 0.075, 0.115), V(s * 0.150, 0.110, 0.040)], 0.036, 0.018),
              ([V(s * 0.095, 0.080, 0.190), V(s * 0.118, 0.130, 0.140), V(s * 0.112, 0.155, 0.060), V(s * 0.125, 0.175, -0.010)], 0.038, 0.018),
              ([V(s * 0.030, 0.120, 0.170), V(s * 0.050, 0.160, 0.110), V(s * 0.055, 0.165, 0.030), V(s * 0.065, 0.185, -0.035)], 0.036, 0.018)]
    # fringe falling over one brow
    L += [([V(-0.020, -0.090, 0.300), V(-0.052, -0.150, 0.300), V(-0.088, -0.158, 0.240), V(-0.098, -0.142, 0.175)], 0.027, 0.013),
          ([V(0.010, -0.090, 0.305), V(-0.008, -0.160, 0.305), V(-0.034, -0.176, 0.250), V(-0.036, -0.168, 0.196)], 0.023, 0.012),
          ([V(0.035, -0.090, 0.300), V(0.062, -0.146, 0.305), V(0.096, -0.146, 0.250), V(0.112, -0.120, 0.180)], 0.026, 0.013)]
    hair += [lock(p, w, t, "hair", C) for p, w, t in L]
    skin(eyes + hair, "head", ORDER)
    tie = cyl(0.034, 0.045, "gold", 10, 0.006, loc=(0, 0.150, 1.865), rot=(-52, 0, 0))
    skin([tie], "hair0", ORDER)
    h = [AT["hair%d" % i] for i in range(4)]
    end = h[3] + Vector((0, 0.0, -0.17))
    tail = []
    for dx, w, k in ((0, 0.050, 1.0), (0.030, 0.036, 0.86), (-0.032, 0.036, 0.90), (0.012, 0.032, 1.08)):
        dy = 0.0 if dx == 0 else -0.012
        pts = [h[0] + Vector((dx * 0.2, 0.0, 0))] + [q + Vector((dx * 1.2, dy, 0)) for q in h[1:]] + [h[3].lerp(end, k) + Vector((dx * 1.6, dy, 0))]
        tail.append(lock(pts, w, 0.026, "hair", (dx, 0.0, 1.62), root=0.45, belly=0.45))
    skin(tail, along(("hair0", None, 0), ("hair1", -h[1].z, 0.10), ("hair2", -h[2].z, 0.12), ("hair3", -h[3].z, 0.12))(lambda q: -q.z), ORDER)
    out = [face] + eyes + hair + [tie] + tail
    m = enlarge(out, (0, 0.01, 1.60), HEAD, 0.045)
    for k in ("head", "hair0", "hair1", "hair2", "hair3"):
        AT[k] = m @ AT[k]
    return out


def ell_ball(r, mat, loc):
    return lathe([(0.001, -r), (r * 0.7, -r * 0.7), (r, 0), (r * 0.7, r * 0.7), (0.001, r)], mat, 8, loc=loc)


def cape():
    def F(u, v):
        x = u * 2 - 1
        a = x * 1.25
        top = Vector((0.235 * math.sin(a), 0.035 + 0.125 * math.cos(a), 1.525 - 0.035 * x * x))
        L = 1.13 * (1 - 0.06 * abs(math.sin(x * 7.0)) * v) * (1 - 0.10 * x * x)
        w = 0.235 + 0.30 * v ** 0.8
        y = 0.16 + 0.05 * v + 0.16 * v ** 2 - 0.085 * x * x * (1 - v * 0.6) + 0.035 * min(1, v * 1.6) * math.cos(x * 10.5)
        low = Vector((w * math.sin(a) / 0.949 * 0.95, y, 1.525 - 0.035 * x * x - L * v))
        k = min(1, v * 5)
        return top.lerp(low, k * k * (3 - 2 * k)) if v < 0.2 else low
    ob, rest = cloth_panel(F, 9, 10, 0.016, "crimson", "gold", 26, 24, hem=0.945, side=0.035, lining="plum")
    CLOTH["cape"] = dict(bone="chest", cols=9, rows=10, rest=rest)
    # emblem: a gold sun blade stitched on the back, following the sheet
    return ob


def tails(s):
    def F(u, v):
        th = math.radians(180 - 4 - 126 * u)
        a, b = 0.166 + 0.13 * v ** 1.1, 0.128 + 0.15 * v ** 1.1
        L = 0.60 * (0.80 + 0.20 * math.sin(math.pi * min(1, (1 - u) * 0.62))) * (1 + 0.03 * math.sin(u * 14))
        k = 1 + 0.05 * v * math.cos(u * 19)
        return (a * k * math.sin(th), 0.005 - b * k * math.cos(th), 0.985 - L * v)
    n = "tailL" if s > 0 else "tailR"
    ob, rest = cloth_panel(mir(F, s), 7, 7, 0.016, "ivory", "crimson", 16, 12, hem=0.90, side=0.05, lining="plum")
    CLOTH[n] = dict(bone="hips", cols=7, rows=7, rest=rest)
    return ob


def tabard():
    def F(u, v):
        x = 1 - 2 * u
        return (x * (0.075 + 0.030 * v), -0.150 - 0.035 * math.sin(v * 1.8) + 0.018 * x * x, 0.955 - 0.50 * v * (1 - 0.10 * abs(x)))
    ob, rest = cloth_panel(F, 4, 6, 0.014, "crimson", "gold", 6, 10, hem=0.93, side=0.11, lining="plum")
    CLOTH["tabard"] = dict(bone="hips", cols=4, rows=6, rest=rest)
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
    body = [coat(), trousers()] + boot(1) + boot(-1) + cuisse(1) + cuisse(-1) + hand(1) + hand(-1) + pauldron(1) + pauldron(-1) + armour() + collar() + head()
    out = [group("body", body), group("cape", [cape()], (3, 0, 0)), group("tailL", [tails(1)], (-3, 0, 0)), group("tailR", [tails(-1)], (-5, 0, 0)),
           group("tabard", [tabard()], (5, 0, 0)), group("sword", sword(), (7, 0, 0))]
    for o in out:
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
        for tag, cam, look, fov, res in (("front", (1.6, -5.2, 1.9), (-0.1, 0, 1.05), 25, (760, 760)), ("back", (-2.2, 4.8, 2.6), (-0.1, 0, 1.05), 25, (760, 760)), ("face", (0.55, -1.5, 1.95), (0, 0, 1.78), 26, (640, 640))):
            preview("hero", o, f"{root}_{tag}.png", cam=cam, look=look, fov=fov, res=res, spp=8)
    else:
        bake("hero", o, 2048, spp=10, emissive=True, margin=0.002, draft=draft, attributes=True)
        g = lambda p: [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]
        js = dict(grip=GRIP, bones=[dict(name=k, parent=p, at=g(AT[k] - (AT[p] if p else Vector()))) for k, (p, _) in RIG.items()],
                  cloth={k: dict(c, rest=[x for p in c["rest"] for x in g(p)]) for k, c in CLOTH.items()})
        json.dump(js, open(os.path.join(OUT, "hero.json"), "w"))
