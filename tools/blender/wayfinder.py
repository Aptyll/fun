"""The Wayfinder: the ember in a fox-eared cowl, a mantle of leaves over leather, a quiver over the right shoulder and a longbow.

Built on the skeleton of hero.py, with the same objects, so every clip, cloak and mail of the game fits. The bow is held in the LEFT hand.
Its string and arrows are not part of it: src/classes/wayfinder/bow.ts draws them, because they move.
Usage: wayfinder.py [--draft] [--preview=out.png]
"""
import hero as H
from hero import *


def mats():
    H.mats()
    cloth = dict(wear=0.6, wear_r=0.012, bump=0.14, ao_dist=0.10, scale=3.5, streak=(1.4, 1.4, 0.2), rough=0.78)
    paint("moss", dark="#26351c", mid="#4a6030", light="#76904a", edge="#93a75c", cavity="#10160e", **cloth)
    paint("fern", dark="#37461f", mid="#667c38", light="#98ab58", edge="#b4c070", cavity="#151c0c", **cloth)
    paint("buff", dark="#7a5c40", mid="#ab8a62", light="#d6ba8c", edge="#f6e6c0", cavity="#33211c", **cloth)
    paint("wood", dark="#3a2219", mid="#6a4228", light="#98683f", edge="#d2a372", cavity="#180c0a", wear=0.8, wear_r=0.01, bump=0.25, ao_dist=0.06, scale=5, streak=(2, 2, 0.2), rough=0.7)
    paint("core", dark="#ffb040", mid="#ffc860", light="#ffe8a8", emit="#ffb93e", bump=0, wear=0)
    paint("fletch", dark="#a4522a", mid="#d98440", light="#f4bd70", edge="#fff0c8", cavity="#4a1c14", wear=0.4, bump=0.1, scale=6, rough=0.8)


def repaint(obs, swap):
    for o in obs:
        for i, m in enumerate(o.data.materials):
            for a, b in swap.items():
                if m == MATS[a]:
                    o.data.materials[i] = MATS[b]
                    break
    return obs


# ------------------------------------------------------------------ head

def fox_head():
    """A soft cowl cut like a fox: two tall ears, a peak like a muzzle over the brow, darkness and two gold eyes inside."""
    o = AT["head"]
    V = lambda x, y, z: (o.x + x, o.y + y, o.z + z)
    fs = [ball(V(0, 0.04, 0.17), (0.180, 0.200, 0.170)), ball(V(0, -0.075, 0.14), (0.150, 0.140, 0.155)), limb(V(0, -0.12, 0.27), V(0, 0.05, 0.31), 0.045, 0.075),
          limb(V(0, 0.015, -0.13), V(0, 0.02, 0.06), 0.165, 0.150, (1.12, 0.92, 1)), limb(V(0, -0.12, 0.275), V(0, -0.170, 0.268), 0.050, 0.030)]
    for s in (1, -1):
        fs.append(limb(V(s * 0.100, 0.03, 0.265), V(s * 0.182, 0.055, 0.475), 0.112, 0.014, (1, 0.40, 1)))
    outer = blend(0.045, *fs)
    folded = ripple(outer, 0.006, lambda p: np.sin((p[:, 2] - o.z) * 70 + np.abs(p[:, 0]) * 26) * np.exp(-((p[:, 2] - o.z + 0.01) / 0.07) ** 2)
                    + 0.7 * np.sin(np.arctan2(p[:, 0], p[:, 2] - (o.z + 0.10)) * 8 + p[:, 1] * 9) * np.clip((p[:, 1] - o.y) / 0.12, 0, 1) * np.clip((o.z + 0.34 - p[:, 2]) / 0.05, 0, 1))
    tilt = math.radians(26)
    D, Up, mid = np.array((0, -math.cos(tilt), math.sin(tilt))), np.array((0, math.sin(tilt), math.cos(tilt))), np.array(V(0, 0, 0.135))
    rows = ([-0.128, -0.09, -0.045, 0.0, 0.05, 0.090, 0.118], [0.0, 0.054, 0.096, 0.121, 0.126, 0.090, 0.0])

    def opening(p):  # wide at the eyes, pointed at the chin
        q = p - mid
        x, z, d = np.abs(q[:, 0]), q @ Up, q @ D
        return np.maximum(np.maximum(x - np.interp(z, *rows), np.abs(z + 0.005) - 0.123) * 0.8, 0.02 - d)
    inner = blend(0.05, ball(V(0, 0.04, 0.17), (0.156, 0.176, 0.150)), ball(V(0, -0.075, 0.14), (0.132, 0.122, 0.138)))
    hood = clay(carve(0.006, folded, inner, opening), V(-0.28, -0.32, -0.26), V(0.28, 0.34, 0.56), 0.0085, "moss", 6000, smooth=1)
    hood.data.materials.append(MATS["ink"])
    C = np.array([tuple(q.center) for q in hood.data.polygons])
    for q, a in zip(hood.data.polygons, inner(C)):
        q.material_index = int(a < 0.006)

    def surface(f, x, z):  # first hit of f looking in along the opening
        p = mid + np.array((x, 0, 0)) + Up * z + D * 0.45
        for _ in range(90):
            p = p - D * float(f(p[None])[0]) * 0.7
        return p
    # a rolled hem and a thin gold cord around the opening
    zs = np.linspace(-0.126, 0.114, 18)
    ring = [(float(np.interp(z, *rows)), float(z)) for z in zs]
    ring = ring + [(-x, z) for x, z in ring[::-1][1:-1]]
    edge = [Vector(surface(outer, x * 1.05, z * 1.05 + 0.002)) for x, z in ring]
    out = [hood, tube([p + (p - Vector(mid)).normalized() * 0.013 - Vector(D) * 0.012 for p in edge + edge[:2]], 0.0125, "moss", 7, subdiv=1), tube(edge + edge[:2], 0.0095, "gold", 6, subdiv=1)]
    for s in (1, -1):  # pale lining laid into the front of each ear
        a, b = Vector(V(s * 0.112, -0.2, 0.290)), Vector(V(s * 0.178, -0.2, 0.452))

        def lining(u, v, s=s, a=a, b=b):
            q = a.lerp(b, v) + (b - a).cross(Vector((0, 1, 0))).normalized() * (0.074 * (1 - 2 * u) * (1 - v) ** 0.8 * min(1, 0.55 + v * 3))
            for _ in range(70):
                q = q + Vector((0, 1, 0)) * float(outer(np.array(q)[None])[0]) * 0.6
            return q
        out += plate(lining, 6, 10, 0.005, "buff", None)
    # stitching over the crown, from the muzzle to the nape, and a leaf pinned at the brow
    out.append(tube([V(0, -0.176, 0.296), V(0, -0.11, 0.334), V(0, 0.04, 0.386), V(0, 0.16, 0.335), V(0, 0.240, 0.20)], [0.004, 0.009, 0.010, 0.009, 0.004], "gold", 6, subdiv=4))
    dark = blend(0.04, ball(V(0, 0.045, 0.17), (0.150, 0.135, 0.145)), ball(V(0, 0.0, 0.10), (0.125, 0.105, 0.115)))
    out.append(clay(dark, V(-0.18, -0.18, -0.06), V(0.18, 0.22, 0.36), 0.015, "void", 700))
    for s in (1, -1):  # round, friendly eyes that float just in front of the dark
        shape = [(0.034 * math.cos(a) + 0.004 * math.sin(a), 0.027 * math.sin(a) + 0.010 * math.cos(a)) for a in (2 * math.pi * i / 14 for i in range(14))]
        bm = bmesh.new()
        R = [[bm.verts.new(Vector(surface(dark, s * (0.054 + x * k), -0.004 + z * k)) + Vector(D) * off) for x, z in shape] for off, k in ((0.030, 1.0), (0.042, 0.70))]
        for i in range(len(shape)):
            j = (i + 1) % len(shape)
            bm.faces.new((R[0][i], R[0][j], R[1][j], R[1][i]))
        bm.faces.new(R[1])
        bm.faces.new(R[0][::-1])
        out.append(kit._finish(bm, "eye", "eye", 0, 0))
    eyes = [sum((v.co for v in e.data.vertices), Vector()) / len(e.data.vertices) for e in out[-2:]]
    skin(out[1:], "head", ORDER)
    skin(hood, along(("chest", None, 0), ("neck", 1.565, 0.05), ("head", 1.655, 0.09))(lambda q: q.z), ORDER)
    # a fox's brush hangs from the back of the cowl on the four tail bones
    h = [AT["tail%d" % i] for i in range(4)]
    end = h[3] + Vector((0, 0.03, -0.20))
    line = [Vector(V(0, 0.125, 0.225)), h[0], h[1], h[2], h[3], h[3].lerp(end, 0.45), end]
    R = [0.048, 0.042, 0.058, 0.076, 0.082, 0.062, 0.006]
    fur = blend(0.03, *[limb(p, q, r0, r1) for p, q, r0, r1 in zip(line, line[1:], R, R[1:])])
    comb = lambda p: np.abs(np.sin(np.arctan2(p[:, 0], p[:, 1] - h[2].y) * 3.5 + np.sin(p[:, 2] * 23) * 0.9)) * np.clip((h[0].z - 0.05 - p[:, 2]) / 0.1, 0, 1)
    lo, hi = end - Vector((0.13, 0.16, 0.03)), h[0] + Vector((0.13, 0.13, 0.10))
    brush = [clay(ripple(fur, 0.008, comb), lo, hi, 0.0085, "fletch", 1900, smooth=1)]
    brush[0].data.materials.append(MATS["ivory"])
    for q in brush[0].data.polygons:
        q.material_index = int(q.center.z < h[3].z - 0.045 + 0.022 * math.sin(math.atan2(q.center.x, q.center.y - h[3].y) * 5))
    brush.append(tube([h[0].lerp(h[1], 0.05), h[0].lerp(h[1], 0.32)], [0.053, 0.056], "gold", 12, subdiv=1))
    skin(brush, along(("head", None, 0), ("tail0", -h[0].z + 0.01, 0.08), ("tail1", -h[1].z, 0.10), ("tail2", -h[2].z, 0.11), ("tail3", -h[3].z, 0.11))(lambda q: -q.z), ORDER)
    out += brush
    m = enlarge(out, (0, 0.01, 1.60), HEAD, 0.045)
    for k in ("head", "tail0", "tail1", "tail2", "tail3"):
        AT[k] = m @ AT[k]
    H.EYES[:] = [m @ e - AT["head"] for e in eyes]
    return out


# ------------------------------------------------------------------ body

def leaf(at, down, out, L, w, mat):
    """One long leaf lying over the shoulders."""
    a, d = Vector(at), Vector(down).normalized()
    n = (Vector(out) - d * Vector(out).dot(d)).normalized()
    x = d.cross(n)
    lift = lambda v: 0.05 * math.sin(v * 2.4)

    def S(u, v):
        k = 1 - 2 * u
        return a + d * (L * v) + x * (k * w * math.sin(math.pi * min(1, v * 0.86 + 0.14)) ** 0.8) + n * (0.028 * (1 - abs(k)) + lift(v))
    rib = tube([a + d * (L * v) + n * (0.036 + lift(v)) for v in (0.05, 0.35, 0.65, 0.97)], [0.007, 0.006, 0.005, 0.002], "fern" if mat == "moss" else "moss", 5, subdiv=2)
    return plate(S, 6, 7, 0.010, mat, None) + [rib]


def leaf_mantle():
    out = []
    for row, (z, r, L, n, drop) in enumerate(((1.45, 0.205, 0.36, 13, 0.55), (1.535, 0.165, 0.27, 11, 0.42))):
        for i in range(n):
            th = math.radians(-158 + 316 * (i + 0.5) / n + 180)
            o = Vector((math.sin(th), -math.cos(th) * 0.86, 0))
            side = abs(o.x) > 0.6
            part = leaf(Vector((o.x * r * 0.92, 0.015 + o.y * r * 0.85, z + 0.02)), o * drop * (1.15 if side else 0.62) + Vector((0, 0, -1)), o, L * (1.12 if i % 2 else 1), 0.080, ("moss", "fern", "moss", "fletch" if row == 0 else "fern")[(i + row) % 4])
            n_ = "L" if o.x > 0 else "R"
            skin(part, (lambda q, n_=n_: {"chest": 0.45, "pad" + n_: 0.55}) if side else "chest", ORDER)  # over the arms they lift with them
            out += part
    return out


def vest():
    """Layered leather, laced down the front."""
    w = along(("hips", None, 0), ("spine", 1.06, 0.1), ("chest", 1.19, 0.12))(lambda q: q.z)
    v = plate(round_plate(1.00, 1.475, 176, 0.012, dip=0.03, lift=0.05), 44, 14, 0.012, "leather", "gold", 0.007)
    v += plate(round_plate(1.13, 1.455, 62, 0.026, keel=0.010, dip=0.05, lift=0.075), 18, 9, 0.010, "moss", "gold", 0.0065)
    for i in range(4):
        z = 1.175 + i * 0.055
        a, b = Vector(body_at(z, -9, 0.043)), Vector(body_at(z + 0.045, 9, 0.043))
        v += [tube([a, a.lerp(b, 0.5) + Vector((0, -0.004, 0)), b], 0.0055, "buff", 5, subdiv=1), tube([Vector((-a.x, a.y, a.z)), Vector((0, a.y - 0.007, (a.z + b.z) / 2)), Vector((-b.x, b.y, b.z))], 0.0055, "buff", 5, subdiv=1)]
    return skin(v, w, ORDER)


def bracers(s):
    """Laced leather on the arms. The bow arm (left) wears a long guard with a gold edge."""
    n = "L" if s > 0 else "R"
    E, W = AT["fore" + n], AT["hand" + n]
    out3 = (s, 0.0, 0.85)
    g = plate(sleeve(E, W, [(0.12, 0.086), (0.40, 0.077), (0.82, 0.059), (1.0, 0.063)], -176, 176, out3, 0.004), 18, 7, 0.009, "leather", "gold", 0.0075, sides="TB")
    g += plate(sleeve(E, W, [(-0.04 if s > 0 else 0.14, 0.104), (0.42, 0.090), (0.80 if s > 0 else 0.62, 0.070)], -68, 68, out3, 0.010), 12, 7, 0.010, "moss", "gold", 0.0075)
    for t in (0.34, 0.58, 0.80):
        r = float(np.interp(t, [0.12, 0.40, 0.82, 1.0], [0.097, 0.088, 0.070, 0.072]))
        g += plate(sleeve(E, W, [(t - 0.035, r), (t + 0.035, r - 0.002)], 70, 290, out3), 14, 1, 0.006, "buff", None)
    return skin(g, "fore" + n, ORDER)


QUIVER = (Vector((0.055, 0.285, 1.03)), Vector((-0.215, 0.275, 1.50)))  # foot and mouth


def quiver():
    a, b = QUIVER
    d = (b - a).normalized()
    p = [tube([a, a.lerp(b, 0.5), b], [0.056, 0.068, 0.080], "leather", 14, subdiv=2), tube([b - d * 0.055, b + d * 0.008], [0.089, 0.092], "gold", 14, subdiv=1), tube([a - d * 0.01, a + d * 0.05], [0.066, 0.068], "gold", 14, subdiv=1),
         tube([a.lerp(b, 0.42), a.lerp(b, 0.62)], [0.0745, 0.0785], "moss", 14, subdiv=1), tube([b - d * 0.02, b - d * 0.004], [0.077, 0.077], "ink", 14, subdiv=1)]
    side = d.cross(Vector((0, 1, 0))).normalized()
    deep = d.cross(side)
    for i in range(7):
        r, t = (0.046, i * TAU / 6) if i < 6 else (0.0, 0)
        o = side * r * math.cos(t) + deep * r * math.sin(t)
        lean = (d + o * 1.6).normalized()
        e = b + o + lean * (0.150 + 0.040 * ((i * 2) % 3) / 2)
        p.append(tube([b + o - d * 0.05, e], [0.0072, 0.0072], "wood", 5, subdiv=1))
        for k in range(3):
            q = prism([(0, 0.050), (0.034, 0.034), (0.034, -0.045), (0, -0.034)], 0.007, ("fletch", "ivory", "fletch")[k], 0.001)
            q.data.transform(Vector((0, 0, 1)).rotation_difference(lean).to_matrix().to_4x4() @ Matrix.Rotation(k * TAU / 3 + i, 4, "Z"))
            p.append(xf(q, e - lean * 0.045))
        p.append(lathe([(0.001, -0.011), (0.0085, -0.008), (0.012, 0), (0.0085, 0.008), (0.001, 0.011)], "core", 8, loc=e + lean * 0.006))
    # the strap: from the mouth over the right shoulder, across the chest and back under the left arm
    pts = [Vector((-0.175, 0.205, 1.475)), Vector((-0.160, 0.085, 1.560)), Vector((-0.120, -0.060, 1.545))]
    pts += [Vector(body_at(z, th, 0.046)) for z, th in ((1.42, -34), (1.33, -8), (1.24, 24), (1.165, 58), (1.115, 96), (1.09, 140))] + [Vector((0.06, 0.225, 1.08))]

    def S(u, v):
        f = v * (len(pts) - 1)
        i = min(len(pts) - 2, int(f))
        t = f - i
        P = [pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]]
        q = 0.5 * (2 * P[1] + (P[2] - P[0]) * t + (2 * P[0] - 5 * P[1] + 4 * P[2] - P[3]) * t * t + (3 * P[1] - P[0] - 3 * P[2] + P[3]) * t ** 3)
        run = (P[2] - P[1]).normalized()
        away = Vector((q.x, q.y - 0.01, 0.35 if q.z > 1.5 else 0)).normalized()
        return q + run.cross(away).normalized() * (0.026 * (2 * u - 1))
    strap = plate(S, 2, 30, 0.009, "leather", "gold", 0.0045, sides="LR")
    m = Vector(body_at(1.33, -8, 0.056))
    strap.append(xf(prism([(0, 0.036), (0.030, 0), (0, -0.036), (-0.030, 0)], 0.022, "gold", 0.004), m, (0, 0, -8)))
    strap.append(xf(prism([(0, 0.019), (0.015, 0), (0, -0.019), (-0.015, 0)], 0.034, "glow", 0.003), m, (0, 0, -8)))
    return skin(p, "chest", ORDER) + skin(strap, along(("spine", None, 0), ("chest", 1.17, 0.12))(lambda q: q.z), ORDER)


def tail_shape(s):
    """Coat tails cut to long leaf points."""
    def F(u, v):
        th = math.radians(180 - 4 - 126 * u)
        a, b = 0.166 + 0.12 * v ** 1.1, 0.128 + 0.14 * v ** 1.1
        L = 0.50 * (0.72 + 0.34 * abs(math.sin(math.pi * (u * 2 + 0.5))) ** 0.8)
        k = 1 + 0.05 * v * math.cos(u * 19)
        return (a * k * math.sin(th), 0.005 - b * k * math.cos(th), 0.985 - L * v)
    return mir(F, s)


def sheets():
    out = {}
    for n, F, bone, cols, rows, thick, mat, nu, nv, hem, side in (
            ("cape", cape_shape(0.66, 0.13, 0.16), "chest", 9, 10, 0.014, "moss", 26, 20, 0.94, 0.035), ("tailL", tail_shape(1), "hips", 7, 7, 0.014, "moss", 18, 12, 0.92, 0.05),
            ("tailR", tail_shape(-1), "hips", 7, 7, 0.014, "moss", 18, 12, 0.92, 0.05), ("tabard", tabard_shape(), "hips", 4, 6, 0.014, "fern", 6, 10, 0.93, 0.11)):
        out[n], rest = cloth_panel(F, cols, rows, thick, mat, "gold", nu, nv, hem=hem, side=side, lining="buff")
        CLOTH[n] = dict(bone=bone, cols=cols, rows=rows, rest=rest)
    return out


# ------------------------------------------------------------------ the bow

def longbow():
    """Along +Z from the middle of the grip; it shoots toward -Y. The string runs from tip to tip, 0.235 behind the grip."""
    pts = [(0, 0.235, -0.98), (0, 0.115, -0.93), (0, 0.045, -0.76), (0, -0.015, -0.45), (0, -0.012, -0.16), (0, 0, 0), (0, -0.012, 0.16), (0, -0.015, 0.45), (0, 0.045, 0.76), (0, 0.115, 0.93), (0, 0.235, 0.98)]
    p = [tube(pts, [0.009, 0.018, 0.022, 0.028, 0.031, 0.026, 0.031, 0.028, 0.022, 0.018, 0.009], "wood", 10, subdiv=4)]
    p.append(cyl(0.0215, 0.23, "leather", 10, 0.003, loc=(0, 0, -0.115)))
    p += [lathe([(0.021, -0.004), (0.0262, 0.0), (0.0262, 0.010), (0.021, 0.014)], "moss", 10, loc=(0, 0, -0.105 + 0.030 * i), rot=(9, 0, 0)) for i in range(7)]
    at = lambda z: float(np.interp(abs(z), [0, 0.16, 0.45, 0.76, 0.93, 0.98], [0, -0.012, -0.015, 0.045, 0.115, 0.235]))
    for s in (1, -1):
        for z, r in ((0.150, 0.040), (0.50, 0.036), (0.80, 0.030)):
            p.append(lathe([(r * 0.75, -0.018), (r, -0.012), (r, 0.012), (r * 0.75, 0.018)], "gold", 10, loc=(0, at(z), s * z)))
        # leaves of bronze grow along the limbs, and light runs in a groove between them
        for z, L in ((0.20, 0.17), (0.36, 0.13)):
            p.append(xf(prism([(0, L), (0.034, L * 0.45), (0.010, 0), (-0.010, 0), (-0.034, L * 0.45)], 0.020, "gold", 0.004), (0, at(z) - 0.030, s * z), (0, 0 if s > 0 else 180, 0)))
        p.append(prism([(-0.008, 0.008), (0, 0), (0.008, 0.008), (0.008, 0.222), (0, 0.230), (-0.008, 0.222)], 0.056, "glow", 0.002, loc=(0, -0.001, s * 0.655 - 0.115), rot=(-s * 11, 0, 0)))
        p.append(lathe([(0.001, -0.022), (0.014, -0.012), (0.017, 0), (0.014, 0.012), (0.001, 0.022)], "core", 8, loc=(0, 0.236, s * 0.985)))
    p.append(prism([(0, 0.052), (0.026, 0), (0, -0.052), (-0.026, 0)], 0.030, "gold", 0.004, loc=(0, -0.036, 0.195)))
    p.append(prism([(0, 0.028), (0.013, 0), (0, -0.028), (-0.013, 0)], 0.042, "glow", 0.003, loc=(0, -0.038, 0.195)))
    return p


def parts():
    """Everything by the object it belongs to. Mail takes the place of `plates` and the tails, cloaks that of `cape`."""
    (fL, gL), (fR, gR), (chest, belt) = hand(1), hand(-1), armour()
    for o in gL + gR + chest:
        bpy.data.objects.remove(o)
    scarf, *stiff = collar()
    for o in stiff:
        bpy.data.objects.remove(o)
    body = [coat(), trousers()] + boot(1) + boot(-1) + fL + fR + belt
    repaint(body, {"ivory": "buff", "crimson": "moss", "steel": "leather"})
    repaint([scarf], {"hood": "fletch"})
    return dict(body=body + [scarf] + fox_head() + quiver(), plates=vest() + bracers(1) + bracers(-1) + leaf_mantle(), **{k: [o] for k, o in sheets().items()}, sword=longbow())


if __name__ == "__main__":
    draft, prev = args()
    reset()
    mats()
    paint("eye", dark="#c8741a", mid="#f09a2c", light="#ffc860", emit="#e8861c", bump=0, wear=0)  # softer than the Emberblade's
    o = [group(k, v, (0, 0, 0) if prev else (3 * i, 0, 0)) for i, (k, v) in enumerate(parts().items())]
    for ob in o:
        ob.data.validate()
        print(ob.name, sum(len(p.vertices) - 2 for p in ob.data.polygons), "tris", flush=True)
    if prev:
        o[-1].location = (0.95, 0.0, 1.05)
        root = prev.rsplit(".", 1)[0]
        for tag, cam, look, fov, res in (("front", (1.6, -5.2, 1.9), (0.15, 0, 1.05), 26, (760, 760)), ("back", (-2.2, 4.8, 2.6), (0.1, 0, 1.05), 25, (760, 760)), ("face", (0.7, -1.75, 2.35), (0, 0, 1.74), 28, (640, 640))):
            preview("wayfinder", o, f"{root}_{tag}.png", cam=cam, look=look, fov=fov, res=res, spp=8)
    else:
        bake("wayfinder", o, 2048, spp=10, emissive=True, margin=0.002, draft=draft, attributes=True)
        g = lambda p: [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]
        js = dict(grip=GRIP, eyes=[g(e) for e in H.EYES], bones=[dict(name=k, parent=p, at=g(AT[k] - (AT[p] if p else Vector()))) for k, (p, _) in RIG.items()],
                  cloth={k: dict(c, rest=[x for p in c["rest"] for x in g(p)]) for k, c in CLOTH.items()})
        json.dump(js, open(os.path.join(OUT, "wayfinder.json"), "w"))
