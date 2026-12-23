"""The other vessels the ember can live in: the Wayfinder, the Lantern Sage and the Forgeheart. Shapes for concept pictures so far, not baked for the game.

All of them stand on the skeleton of hero.py, so every clip, cloak and mail made for the hero can be tried on them.
Usage: classes.py OUTDIR [--draft] [name ...]      names: emberblade wayfinder sage forgeheart, or lineup
"""
import concept
import hero as H
from hero import *

PAINTS = H.mats
NAMES = ("emberblade", "wayfinder", "sage", "forgeheart")


def mats():
    concept.enemies.mats()
    H.mats()
    cloth = dict(wear=0.6, wear_r=0.012, bump=0.14, ao_dist=0.10, scale=3.5, streak=(1.4, 1.4, 0.2), rough=0.78)
    paint("moss", dark="#26351c", mid="#4a6030", light="#76904a", edge="#c3cf86", cavity="#10160e", **cloth)
    paint("fern", dark="#37461f", mid="#667c38", light="#98ab58", edge="#dbe0a0", cavity="#151c0c", **cloth)
    paint("buff", dark="#7a5c40", mid="#ab8a62", light="#d6ba8c", edge="#f6e6c0", cavity="#33211c", **cloth)
    paint("night", dark="#152a4a", mid="#28486e", light="#4a769a", edge="#a9cbd8", cavity="#080f20", **cloth)  # these three as in sage.py
    paint("mist", dark="#446672", mid="#648792", light="#8aa9ad", edge="#dbe8e0", cavity="#1c3040", calm=0.5, **cloth)
    paint("dusk", dark="#38285a", mid="#5d467e", light="#8a72a8", edge="#cdbbdc", cavity="#160e26", **cloth)
    paint("iron", dark="#2b2a32", mid="#474650", light="#6c6b78", edge="#b4b6c6", cavity="#0c0a10", wear=1.0, wear_r=0.014, bump=0.22, ao_dist=0.09, scale=4, rough=0.5, metal=0.5, pits=0.5)
    paint("enamel", dark="#6b1a18", mid="#a13024", light="#cc5638", edge="#ffb07c", cavity="#230a0c", wear=1.0, wear_r=0.014, bump=0.08, ao_dist=0.09, scale=3, rough=0.4, metal=0.15, chips=0.5)
    paint("wood", dark="#3a2219", mid="#6a4228", light="#98683f", edge="#d2a372", cavity="#180c0a", wear=0.8, wear_r=0.01, bump=0.25, ao_dist=0.06, scale=5, streak=(2, 2, 0.2), rough=0.7)
    paint("core", dark="#ffb040", mid="#ffc860", light="#ffe8a8", emit="#ffb93e", bump=0, wear=0)
    paint("fletch", dark="#a4522a", mid="#d98440", light="#f4bd70", edge="#fff0c8", cavity="#4a1c14", wear=0.4, bump=0.1, scale=6, rough=0.8)


def route(mode):
    """Like concept.route, but these figures are not baked, so their paints carry the glow."""
    plain(mode)
    for mat in MATS.values():
        ns, links = mat.node_tree.nodes, mat.node_tree.links
        if mode == "glow":
            links.new(ns["R_emit"].outputs[0], ns["GLOW_ONLY"].inputs["Color"])
        else:
            links.new(ns["R_emit"].outputs[0], ns["LIT"].inputs["Emission Color"])
            ns["LIT"].inputs["Emission Strength"].default_value = 1.3


plain, concept.route = concept.route, route


def repaint(obs, swap):
    for o in obs:
        for i, m in enumerate(o.data.materials):
            for a, b in swap.items():
                if m == MATS[a]:
                    o.data.materials[i] = MATS[b]
    return obs


# ------------------------------------------------------------------ posing

def pose(obs, turns):
    """Bends the figure at its joints. turns: bone -> degrees around X, Y, Z (Blender axes)."""
    M = {}
    for b in ORDER:
        p = RIG[b][0]
        r = Matrix.Identity(4)
        for ax, a in zip("XYZ", turns.get(b, (0, 0, 0))):
            r = Matrix.Rotation(math.radians(a), 4, ax) @ r
        at = Matrix.Translation(AT[b])
        M[b] = (M[p] if p else Matrix.Identity(4)) @ at @ r @ at.inverted()
    for o in obs:
        J, W = o.data.attributes.get("_joints"), o.data.attributes.get("_weights")
        for i, v in enumerate(o.data.vertices):
            if not J or sum(W.data[i].value) < 0.5:
                v.co = M["chest"] @ v.co
                continue
            q = Vector()
            for j, w in zip(J.data[i].value, W.data[i].value):
                if w:
                    q += (M[ORDER[int(j)]] @ v.co) * w
            v.co = q
    return M


def fist(M, s):
    """Middle of the closed fist after posing, and the direction from the wrist through it."""
    n = "L" if s > 0 else "R"
    D = (AT["hand" + n] - AT["fore" + n]).normalized()
    return M["hand" + n] @ (AT["hand" + n] + D * GRIP), (M["hand" + n].to_3x3() @ D).normalized()


def held(obs, at, up, turn=0.0):
    """Puts something modelled along +Z around the grip into the hand."""
    m = Vector((0, 0, 1)).rotation_difference(Vector(up).normalized()).to_matrix().to_4x4() @ Matrix.Rotation(math.radians(turn), 4, "Z")
    m.translation = at
    for o in obs:
        o.data.transform(m)
    return obs


def robe(cloth, trim, top=1.02, bottom=0.14, wide=0.36, folds=9, open_at=0.0, lining="plum", mid=0.5):
    """Skirt of a long coat, open in front by `open_at` degrees each side."""
    def S(u, v):
        th = math.radians(open_at * (0.4 + 0.6 * v) + (360 - 2 * open_at * (0.4 + 0.6 * v)) * u)
        r = 0.165 + (wide - 0.165) * v ** 0.85
        r *= 1 + 0.075 * v * math.sin(th * folds)
        return (r * math.sin(th), 0.01 - r * 0.88 * math.cos(th) + 0.05 * v * v, top + (bottom - top) * v)
    return plate(S, 72, 12, 0.012, cloth, trim, 0.011, sides="LRB" if open_at else "B")


def eyes(at, wide=0.058, size=1.0, tilt=24, lean=1.0):
    """The ember's two eyes, around the point `at` of whatever dark they float in."""
    out = []
    shape = [(-0.036, -0.016), (-0.020, -0.028), (0.004, -0.030), (0.027, -0.018), (0.044, 0.006), (0.054, 0.036), (0.030, 0.027), (0.004, 0.015), (-0.022, 0.000)]
    for s in (1, -1):
        p = prism([(s * x * size, (z * lean) * size) for x, z in shape][::s], 0.012, "eye", 0.002)
        out.append(xf(p, loc=(at[0] + s * wide, at[1], at[2]), rot=(-tilt, 0, 0)))
    return out


# ------------------------------------------------------------------ the Wayfinder: a fox-eared cowl, a leaf mantle and a longbow

def fox_head():
    o = AT["head"]
    V = lambda x, y, z: (o.x + x, o.y + y, o.z + z)
    fs = [ball(V(0, 0.04, 0.17), (0.180, 0.200, 0.170)), ball(V(0, -0.075, 0.14), (0.150, 0.140, 0.155)), limb(V(0, -0.12, 0.27), V(0, 0.05, 0.31), 0.045, 0.075), limb(V(0, 0.015, -0.13), V(0, 0.02, 0.06), 0.165, 0.150, (1.12, 0.92, 1))]
    fs.append(limb(V(0, -0.13, 0.275), V(0, -0.235, 0.225), 0.050, 0.012))  # a peak like a muzzle over the brow
    for s in (1, -1):
        fs.append(limb(V(s * 0.095, 0.05, 0.27), V(s * 0.185, 0.085, 0.50), 0.078, 0.010, (1, 0.62, 1)))
    outer = blend(0.045, *fs)
    outer = ripple(outer, 0.006, lambda p: np.sin((p[:, 2] - o.z) * 70 + np.abs(p[:, 0]) * 26) * np.exp(-((p[:, 2] - o.z + 0.01) / 0.07) ** 2))
    tilt = math.radians(22)
    D, Up, mid = np.array((0, -math.cos(tilt), math.sin(tilt))), np.array((0, math.sin(tilt), math.cos(tilt))), np.array(V(0, 0, 0.135))

    def opening(p):  # wide at the eyes, pointed at the chin
        q = p - mid
        x, z, d = np.abs(q[:, 0]), q @ Up, q @ D
        w = np.interp(z, [-0.16, -0.05, 0.04, 0.11, 0.135], [0.0, 0.098, 0.128, 0.085, 0.0])
        return np.maximum(np.maximum(x - w, np.abs(z + 0.012) - 0.147) * 0.8, 0.02 - d)
    inner = blend(0.05, ball(V(0, 0.04, 0.17), (0.156, 0.176, 0.150)), ball(V(0, -0.075, 0.14), (0.132, 0.150, 0.138)))
    ears = [limb(V(s * 0.112, -0.012, 0.315), V(s * 0.182, 0.045, 0.468), 0.036, 0.006, (1, 0.6, 1)) for s in (1, -1)]
    hood = clay(carve(0.006, outer, inner, opening, *ears), V(-0.28, -0.32, -0.26), V(0.28, 0.34, 0.56), 0.0085, "moss", 6000, smooth=1)
    hood.data.materials.append(MATS["buff"])
    hood.data.materials.append(MATS["ink"])
    C = np.array([tuple(q.center) for q in hood.data.polygons])
    e = np.minimum(ears[0](C), ears[1](C))
    for q, a, b in zip(hood.data.polygons, inner(C), e):
        q.material_index = 2 if a < 0.006 else 1 if b < 0.006 else 0
    dark = clay(blend(0.04, ball(V(0, 0.045, 0.17), (0.150, 0.135, 0.145)), ball(V(0, 0.0, 0.10), (0.125, 0.105, 0.115))), V(-0.18, -0.18, -0.06), V(0.18, 0.22, 0.36), 0.015, "void", 700)
    out = [hood, dark] + eyes(V(0, -0.118, 0.125), 0.060, 1.0, 22)
    out.append(tube([V(0, -0.20, 0.262), V(0, -0.11, 0.335), V(0, 0.04, 0.385), V(0, 0.16, 0.33), V(0, 0.235, 0.20)], [0.004, 0.008, 0.009, 0.008, 0.004], "gold", 6, subdiv=4))
    skin(out, "head", ORDER)
    enlarge(out, (0, 0.01, 1.60), HEAD, 0.045)
    return out


def leaf(at, down, out, L, w, mat):
    """One long leaf lying over the shoulders."""
    a, d = Vector(at), Vector(down).normalized()
    n = (Vector(out) - d * Vector(out).dot(d)).normalized()
    x = d.cross(n)

    def S(u, v):
        k = (1 - 2 * u)
        ww = w * (math.sin(math.pi * min(1, v * 0.86 + 0.14)) ** 0.8)
        return a + d * (L * v) + x * (k * ww) + n * (0.028 * (1 - abs(k)) + 0.05 * math.sin(v * 2.4))
    rib = tube([a + d * (L * v) + n * (0.036 + 0.05 * math.sin(v * 2.4)) for v in (0.05, 0.35, 0.65, 0.97)], [0.007, 0.006, 0.005, 0.002], "gold", 5, subdiv=2)
    return plate(S, 6, 7, 0.010, mat, None) + [rib]


def leaf_mantle():
    out = []
    for row, (z, r, L, n, drop) in enumerate(((1.45, 0.205, 0.36, 13, 0.55), (1.535, 0.165, 0.27, 11, 0.42))):
        for i in range(n):
            th = math.radians(-150 + 300 * (i + 0.5) / n + 180)
            o = Vector((math.sin(th), -math.cos(th) * 0.86, 0))
            out += leaf(Vector((o.x * r * 0.92, 0.015 + o.y * r * 0.85, z + 0.02)), o * drop * (1.15 if abs(o.x) > 0.6 else 0.62) + Vector((0, 0, -1)), o, L * (1.12 if i % 2 else 1), 0.066, ("moss", "fern")[(i + row) % 2])
    return skin(out, "chest", ORDER)


def longbow():
    """Along Z, held in the middle, belly toward -Y. The string is a line of fire."""
    pts = [(0, 0.235, -0.98), (0, 0.115, -0.93), (0, 0.045, -0.76), (0, -0.015, -0.45), (0, -0.012, -0.16), (0, 0, 0), (0, -0.012, 0.16), (0, -0.015, 0.45), (0, 0.045, 0.76), (0, 0.115, 0.93), (0, 0.235, 0.98)]
    p = [tube(pts, [0.008, 0.018, 0.022, 0.028, 0.030, 0.026, 0.030, 0.028, 0.022, 0.018, 0.008], "wood", 10, subdiv=4)]
    p.append(cyl(0.036, 0.20, "leather", 10, 0.008, loc=(0, 0, -0.10)))
    for s in (1, -1):
        for z, r in ((0.115, 0.037), (0.48, 0.034), (0.79, 0.029)):
            p.append(xf(lathe([(r * 0.8, -0.018), (r, -0.012), (r, 0.012), (r * 0.8, 0.018)], "gold", 10), (0, -0.012 if z < 0.7 else 0.052, s * z)))
        p.append(xf(prism([(0, 0.13), (0.045, 0.02), (0, -0.05), (-0.045, 0.02)], 0.03, "fletch", 0.005), (0, -0.045, s * 0.30), (0, 0, 90)))
        p.append(lathe([(0.001, -0.020), (0.019, 0), (0.001, 0.020)], "core", 8, loc=(0, -0.048, s * 0.48)))
    p.append(tube([(0, 0.232, -0.97), (0, 0.255, 0), (0, 0.232, 0.97)], [0.0062] * 3, "glow", 6, subdiv=2))
    return p


def quiver():
    a, b = Vector((-0.02, 0.215, 1.00)), Vector((-0.225, 0.245, 1.50))
    p = [tube([a, a.lerp(b, 0.5), b], [0.058, 0.070, 0.082], "leather", 12, subdiv=2), tube([b - (b - a) * 0.10, b + (b - a) * 0.01], [0.092, 0.094], "gold", 12, subdiv=1), tube([a, a + (b - a) * 0.09], [0.070, 0.072], "gold", 12, subdiv=1)]
    d = (b - a).normalized()
    for i in range(6):
        o = Vector((0.040 * math.cos(i * 1.05), 0.040 * math.sin(i * 1.05), 0))
        e = b + o + d * (0.17 + 0.035 * (i % 3))
        p.append(tube([b + o - d * 0.05, e], [0.007, 0.007], "wood", 5, subdiv=1))
        for k in range(3):
            q = prism([(0, 0.055), (0.030, 0.035), (0.030, -0.045), (0, -0.030)], 0.006, "fletch", 0.001)
            q.data.transform(Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4() @ Matrix.Rotation(k * TAU / 3 + i, 4, "Z"))
            p.append(xf(q, e - d * 0.05))
        p.append(xf(ball_mesh(0.013, "core"), e))
    return skin(p, "chest", ORDER)


def ball_mesh(r, mat, scale=None):
    return lathe([(0.001, -r), (r * 0.7, -r * 0.7), (r, 0), (r * 0.7, r * 0.7), (0.001, r)], mat, 12, scale=scale)


def wayfinder():
    (fL, gL), (fR, gR), (chest, belt) = hand(1), hand(-1), armour()
    body = [coat(), trousers()] + boot(1) + boot(-1) + fL + fR + belt
    repaint(body, {"ivory": "buff", "crimson": "moss", "steel": "leather"})
    arms = repaint(gL + gR, {"ivory": "moss", "steel": "leather"})
    vest = repaint(plate(round_plate(1.02, 1.475, 176, 0.012, dip=0.03, lift=0.05), 40, 12, 0.012, "leather", "gold", 0.007), {})
    skin(vest, "chest", ORDER)
    for o in chest:
        bpy.data.objects.remove(o)
    skirts = repaint([tails(1, "moss", "gold"), tails(-1, "moss", "gold"), tabard()], {"crimson": "fern"})
    skin(skirts, "hips", ORDER)
    cp, _ = cloth_panel(cape_shape(0.74, 0.16, 0.10), 9, 10, 0.014, "moss", "gold", 26, 20, hem=0.94, side=0.035, lining="buff")
    scarf = collar()[:1]
    repaint(scarf, {"hood": "fletch"})
    obs = body + arms + vest + skirts + [cp] + scarf + fox_head() + leaf_mantle() + quiver()
    M = pose(obs, {"hips": (0, 0, 24), "spine": (4, 0, -6), "chest": (0, 0, -8), "head": (0, 0, -18), "armL": (-48, -10, -8), "foreL": (-32, 0, 14), "armR": (12, 14, 0), "foreR": (-38, 0, 26),
                   "thighL": (-16, 3, 0), "shinL": (16, 0, 0), "thighR": (12, 5, 0), "shinR": (8, 0, 0)})
    p, _ = fist(M, 1)
    return obs + held(longbow(), p, (0.16, -0.10, 1), 24)


# ------------------------------------------------------------------ the Lantern Sage: the flame sits in a road lantern, over a long night-blue coat

def lantern_head():
    o = AT["head"] + Vector((0, 0.0, -0.03))
    p = []
    lat = lambda prof, mat, sides=8, **k: lathe(prof, mat, sides, loc=tuple(o), **k)
    p.append(lat([(0.05, -0.10), (0.105, -0.085), (0.140, -0.045), (0.160, -0.025), (0.160, 0.0), (0.135, 0.015)], "gold", bevel=0.004))
    p.append(lat([(0.128, 0.010), (0.150, 0.12), (0.150, 0.20), (0.128, 0.285)], "void"))
    for i in range(1, 7):  # ribs of the glass, none across the face
        a = math.radians(51.43 * i)
        q = [Vector((math.sin(a) * r, -math.cos(a) * r, z)) + o for r, z in ((0.140, 0.005), (0.162, 0.12), (0.162, 0.20), (0.140, 0.290))]
        p.append(tube(q, [0.0115] * 4, "gold", 6, subdiv=2))
    # the domed cap of a road lamp, short in front so the eyes show from the high game camera
    def S(u, v):
        a = TAU * u
        r = float(np.interp(v, [0, 0.35, 0.65, 0.85, 1], [0.050, 0.125, 0.178, 0.215, 0.262])) * (1 + 0.035 * abs(math.cos(4 * a)))
        z = float(np.interp(v, [0, 0.35, 0.65, 0.85, 1], [0.515, 0.470, 0.385, 0.325, 0.300]))
        return o + Vector((r * math.sin(a), -r * math.cos(a) * (1 - 0.13 * v * max(0, math.cos(a))), z + 0.035 * v ** 4 * max(0, math.cos(a))))
    p += plate(S, 64, 12, 0.014, "mist", "gold", 0.0125, sides="B")
    p += [tube([Vector(S(i / 8 + 1 / 16, v)) + Vector((0, 0, 0.008)) for v in (0.02, 0.3, 0.6, 0.85, 1.0)], [0.009] * 5, "gold", 6, subdiv=2) for i in range(8)]
    p.append(lat([(0.128, 0.285), (0.150, 0.300), (0.150, 0.330), (0.120, 0.360)], "gold", 24))
    p.append(lat([(0.062, 0.500), (0.068, 0.520), (0.044, 0.545), (0.030, 0.575), (0.001, 0.590)], "gold", 16))
    p.append(tube([o + Vector((0.058 * math.sin(TAU * i / 20), 0, 0.635 + 0.058 * math.cos(TAU * i / 20))) for i in range(21)], [0.0115] * 21, "gold", 7, subdiv=1, cap=False))
    dot = [(0.027 * math.sin(TAU * i / 14), 0.037 * math.cos(TAU * i / 14)) for i in range(14)]  # round and friendly, as in sage.py
    p += [xf(prism([(s * x, z) for x, z in dot][::s], 0.012, "eye", 0.002), loc=o + Vector((s * 0.058, -0.160, 0.142)), rot=(-6, s * 8, 0)) for s in (1, -1)]
    lean = Matrix.Translation(o) @ Matrix.Rotation(math.radians(-13), 4, "X") @ Matrix.Translation(-o)  # looks up a little
    for q in p[1:]:
        q.data.transform(lean)
    skin(p, "head", ORDER)
    enlarge(p, (0, 0.01, 1.60), 1.08, 0.02)
    return p


def crook():
    """Shepherd's crook with a small lamp swinging in the bend; grip at the origin."""
    p = [tube([(0, 0, -1.02), (0.012, 0, -0.5), (-0.008, 0, 0), (0.006, 0, 0.45), (0, 0, 0.78), (0.03, 0, 0.96), (0.15, 0, 1.09), (0.30, 0, 1.06), (0.365, 0, 0.93), (0.31, 0, 0.83)], [0.020, 0.023, 0.025, 0.027, 0.030, 0.031, 0.030, 0.027, 0.022, 0.012], "wood", 10, subdiv=5, wobble=0.0)]
    for z, r in ((-0.96, 0.031), (-0.12, 0.034), (0.12, 0.034), (0.72, 0.040), (0.78, 0.038)):
        p.append(lathe([(r * 0.7, -0.018), (r, -0.012), (r, 0.012), (r * 0.7, 0.018)], "gold", 12, loc=(0, 0, z)))
    c = Vector((0.205, 0, 0.80))
    p += [tube([(0.205, 0, 1.075), (0.205, 0, 0.93)], [0.006, 0.006], "gold", 6, subdiv=1), lathe([(0.001, 0.145), (0.03, 0.125), (0.085, 0.072), (0.062, 0.066)], "gold", 8, loc=tuple(c)), lathe([(0.050, -0.075), (0.070, -0.066), (0.066, -0.048), (0.001, -0.095)], "gold", 8, loc=tuple(c)),
          lathe([(0.001, -0.050), (0.052, -0.045), (0.060, 0.010), (0.050, 0.068), (0.001, 0.072)], "core", 8, loc=tuple(c))]
    for i in range(4):
        a = math.radians(45 + 90 * i)
        p.append(tube([c + Vector((0.064 * math.cos(a), 0.064 * math.sin(a), z)) for z in (-0.055, 0.0, 0.070)], [0.006] * 3, "gold", 5, subdiv=1))
    return p


def sage():
    (fL, gL), (fR, gR), (chest, belt) = hand(1), hand(-1), armour()
    body = [coat(), trousers()] + boot(1) + boot(-1) + fL + fR
    repaint(body, {"ivory": "night", "steel": "leather"})
    for o in gL + gR + chest + belt:
        bpy.data.objects.remove(o)
    cuffs = []
    for s in (1, -1):  # bell sleeves
        n = "L" if s > 0 else "R"
        E, W = AT["fore" + n], AT["hand" + n]
        c = plate(sleeve(E, W, [(0.10, 0.078), (0.55, 0.098), (1.02, 0.142)], -178, 178, (0, 0, -1), 0.03), 24, 8, 0.010, "mist", "gold", 0.009, sides="T")
        c += plate(sleeve(E, W, [(0.12, 0.070), (0.98, 0.118)], -178, 178, (0, 0, -1), 0.02), 20, 4, 0.006, "ivory")
        cuffs += skin(c, "fore" + n, ORDER)
    skirt = robe("night", "gold", 1.06, 0.13, 0.38, 9, 20)
    under = robe("ivory", "gold", 1.05, 0.09, 0.30, 7)
    sash = plate(lambda u, v: body_at(1.10 - 0.11 * v, -180 + 360 * u, 0.022), 32, 3, 0.014, "dusk", "gold", 0.007, sides="TB")
    stole = []
    for s in (1, -1):  # two long bands down the front
        stole += plate((lambda u, v, s=s: (s * (0.052 + 0.075 * (u if s < 0 else 1 - u)) * (1 + 0.55 * v), -0.150 - 0.02 * math.sin(v * 3) - 0.18 * v ** 1.1, 1.50 - 1.02 * v)), 4, 18, 0.010, "dusk", "dusk", 0.0075)
    skin(skirt + under + sash, "hips", ORDER)
    skin(stole, "hips", ORDER)
    mantle = plate(lambda u, v: ((0.14 + 0.19 * v ** 0.8) * math.sin(TAU * u) * (1.0 + 0.06 * v * math.sin(TAU * u * 9)), 0.015 - (0.12 + 0.115 * v ** 0.8) * math.cos(TAU * u), 1.575 - 0.245 * v ** 1.35), 64, 8, 0.012, "mist", "gold", 0.0105, sides="B")
    skin(mantle, "chest", ORDER)
    cp, _ = cloth_panel(cape_shape(1.2, 0.22, 0.04), 9, 10, 0.016, "night", "gold", 26, 24, hem=0.95, side=0.03, lining="ivory")
    c = plate(lambda u, v: ((0.150 - 0.02 * v) * math.sin(math.radians(30 + 300 * u)), 0.022 - 0.142 * math.cos(math.radians(30 + 300 * u)), 1.505 + (0.05 + 0.055 * (0.5 - 0.5 * math.cos(math.radians(30 + 300 * u)))) * (1 - v)), 24, 4, 0.010, "ivory", "gold", 0.0075, sides="LRT")
    skin(c, "chest", ORDER)
    book = [box((0.15, 0.055, 0.19), "enamel", 0.008, 2), box((0.135, 0.040, 0.180), "ivory", 0.004, 1, loc=(0.012, 0, 0.005)), box((0.03, 0.062, 0.05), "gold", 0.004, 1, loc=(0.066, 0, 0.07))]
    for b in book:
        b.data.transform(Matrix.Translation((0.20, -0.10, 0.80)) @ Matrix.Rotation(math.radians(48), 4, "Z") @ Matrix.Rotation(math.radians(8), 4, "X"))
    skin(book, "hips", ORDER)
    obs = body + cuffs + skirt + under + sash + stole + mantle + [cp] + c + lantern_head() + book
    M = pose(obs, {"hips": (0, 0, -12), "head": (4, 0, 14), "armR": (-34, 18, 0), "foreR": (-52, 0, 8), "armL": (-30, -8, 0), "foreL": (-68, 0, -12), "handL": (-20, 0, 0)})
    p, _ = fist(M, -1)
    q, _ = fist(M, 1)
    spark = [xf(ball_mesh(0.052, "core"), q + Vector((0.03, -0.05, 0.20)))]
    for i in range(3):
        a = i * TAU / 3 + 0.4
        spark.append(xf(ball_mesh(0.013, "glow"), q + Vector((0.03 + 0.125 * math.cos(a), -0.05 + 0.10 * math.sin(a), 0.22 + 0.05 * math.sin(a * 2)))))
    return obs + held(crook(), p, (-0.05, -0.07, 1), 200) + spark


# ------------------------------------------------------------------ the Forgeheart: a walking stove with a fire behind its grate

def stove_body():
    o = []
    f = ripple(column([(0.90, 0.225, 0.190, 0.0), (1.00, 0.262, 0.225, -0.01), (1.14, 0.292, 0.252, -0.02), (1.30, 0.296, 0.245, -0.01), (1.42, 0.262, 0.210, 0.005), (1.50, 0.185, 0.155, 0.01)]), 0.0, lambda p: p[:, 2])
    door = brick((0, -0.27, 1.165), (0.128, 0.09, 0.115), 0.03)
    o.append(clay(carve(0.006, blend(0.02, f), door), (-0.33, -0.31, 0.86), (0.33, 0.27, 1.54), 0.010, "enamel", 5200))
    o.append(box((0.235, 0.02, 0.21), "core", 0.004, 1, loc=(0, -0.185, 1.06)))
    for x in (-0.082, -0.041, 0, 0.041, 0.082):
        o.append(tube([(x, -0.262, 1.055), (x, -0.281, 1.165), (x, -0.262, 1.275)], [0.0125] * 3, "iron", 6, subdiv=2))
    fr = [(math.copysign(abs(math.cos(a)) ** 0.45, math.cos(a)) * 0.142, -0.268, 1.165 + math.copysign(abs(math.sin(a)) ** 0.45, math.sin(a)) * 0.128) for a in [TAU * i / 40 for i in range(41)]]
    o.append(tube(fr, [0.019] * 41, "gold", 8, subdiv=1, cap=False))
    for z, r in ((0.955, 0.250), (1.395, 0.285)):  # hoops with rivets
        k = 0.85
        ring = [(r * math.sin(a), -0.01 - r * k * math.cos(a), z) for a in [TAU * i / 48 for i in range(49)]]
        o.append(tube(ring, [0.020] * 49, "iron", 8, subdiv=1, cap=False))
        for i in range(12):
            a = TAU * (i + 0.5) / 12
            o.append(xf(ball_mesh(0.016, "gold"), (1.07 * r * math.sin(a), -0.01 - 1.07 * r * k * math.cos(a), z)))
    skin(o, "chest", ORDER)
    # chimney on the back with a cap
    p = [tube([(-0.13, 0.17, 1.28), (-0.15, 0.30, 1.40), (-0.16, 0.31, 1.62), (-0.17, 0.315, 1.90)], [0.062, 0.066, 0.064, 0.062], "iron", 12, subdiv=5), lathe([(0.066, -0.02), (0.084, -0.014), (0.084, 0.014), (0.066, 0.02)], "gold", 14, loc=(-0.165, 0.313, 1.76)),
         lathe([(0.055, 0), (0.090, 0.004), (0.090, 0.022), (0.052, 0.034), (0.052, 0.05), (0.105, 0.056), (0.09, 0.075), (0.001, 0.115)], "iron", 14, loc=(-0.17, 0.315, 1.885)), lathe([(0.050, 0.034), (0.060, 0.044), (0.050, 0.056)], "glow", 12, loc=(-0.17, 0.315, 1.885))]
    return o + skin(p, "chest", ORDER)


def kettle_helm():
    o = Vector((0, -0.035, 1.555))
    L = lambda prof, mat, **k: lathe(prof, mat, 28, loc=tuple(o), **k)
    f = blend(0.02, limb(tuple(o + Vector((0, 0, 0.05))), tuple(o + Vector((0, 0, 0.17))), 0.172, 0.158))
    slot = brick(tuple(o + Vector((0, -0.17, 0.135))), (0.125, 0.10, 0.036), 0.012, (-6, 0, 0))
    p = [clay(carve(0.004, f, slot), tuple(o + Vector((-0.2, -0.2, -0.13))), tuple(o + Vector((0.2, 0.2, 0.34))), 0.009, "iron", 3200)]
    p.append(xf(cyl(0.150, 0.16, "void", 20, 0.01), o + Vector((0, 0.012, 0.05))))
    p.append(L([(0.168, 0.030), (0.186, 0.036), (0.186, 0.058), (0.168, 0.064)], "gold"))
    p.append(L([(0.150, 0.205), (0.176, 0.200), (0.176, 0.222), (0.146, 0.236)], "gold"))
    p.append(tube([o + Vector(q) for q in ((0, -0.185, 0.18), (0, -0.165, 0.265), (0, -0.05, 0.340), (0, 0.09, 0.325), (0, 0.175, 0.22))], [0.014, 0.020, 0.024, 0.022, 0.014], "gold", 8, subdiv=4))
    for i in range(5):  # breathing holes
        p.append(xf(ball_mesh(0.0115, "glow"), o + Vector((-0.07 + 0.035 * i, -0.168 + 0.006 * abs(i - 2), 0.075 - 0.01 * (i % 2)))))
    p += eyes(o + Vector((0, -0.150, 0.128)), 0.058, 0.88, 2, 0.8)
    skin(p, "head", ORDER)
    enlarge(p, tuple(o), 1.16)
    return p


def big_pad(s):
    n = "L" if s > 0 else "R"
    c = Vector((s * 0.335, 0.0, 1.455))
    p = []
    for i, (z, r) in enumerate(((-0.095, 0.150), (-0.035, 0.172), (0.03, 0.190))):
        def S(u, v, z=z, r=r):
            a, b = math.radians(-95 + 190 * u), math.radians(-6 + 84 * v if i == 2 else -4 + 30 * v)
            q = Vector((s * r * math.cos(a) * math.cos(b), r * 1.02 * math.sin(a) * math.cos(b), z + r * 0.82 * math.sin(b)))
            return c + q
        F = S if s > 0 else (lambda u, v, S=S: S(1 - u, v))
        p += plate(F, 18, 8 if i == 2 else 4, 0.014, "enamel" if i == 2 else "iron", "gold", 0.0105, sides="B")
    p.append(xf(lathe([(0.001, 0.02), (0.030, 0.012), (0.042, 0.0), (0.042, -0.012)], "gold", 12), c + Vector((s * 0.045, 0, 0.185)), (0, s * 18, 0)))
    return skin(p, "arm" + n, ORDER)


def hammer():
    p = [cyl(0.026, 1.12, "wood", 10, 0.004, loc=(0, 0, -0.30))]
    p += [lathe([(0.026, -0.006), (0.033, 0.0), (0.033, 0.014), (0.026, 0.020)], "leather", 10, loc=(0, 0, -0.22 + 0.034 * i), rot=(8, 0, 0)) for i in range(12)]
    p += [lathe([(0.001, -0.33), (0.036, -0.32), (0.042, -0.29), (0.028, -0.26)], "gold", 10), box((0.40, 0.21, 0.21), "iron", 0.030, 3, loc=(0, 0, 0.735)), box((0.14, 0.235, 0.245), "gold", 0.016, 2, loc=(0, 0, 0.72))]
    for s in (1, -1):
        p.append(box((0.065, 0.255, 0.255), "iron", 0.022, 2, loc=(s * 0.215, 0, 0.7125)))
        p.append(box((0.012, 0.17, 0.17), "glow", 0.004, 1, loc=(s * 0.248, 0, 0.755)))
        p.append(xf(prism([(0, 0.060), (0.036, 0), (0, -0.060), (-0.036, 0)], 0.02, "core", 0.004), (0, s * 0.122, 0.84)))
    return p


def door_shield():
    """A round oven door carried as a shield, facing -Y, grip at the origin."""
    R = 0.36
    p = [xf(lathe([(0.001, 0.075), (0.12, 0.066), (0.24, 0.042), (R, 0.0), (R, -0.024), (0.001, -0.020)], "enamel", 36), (0, -0.07, 0), (90, 0, 0))]
    p.append(xf(lathe([(R - 0.03, 0.014), (R - 0.02, 0.034), (R + 0.02, 0.022), (R + 0.024, -0.026), (R - 0.02, -0.030)], "iron", 36), (0, -0.07, 0), (90, 0, 0)))
    p.append(xf(lathe([(0.105, 0.066), (0.112, 0.092), (0.145, 0.086), (0.150, 0.056)], "gold", 28), (0, -0.07, 0), (90, 0, 0)))
    p.append(xf(lathe([(0.001, 0.080), (0.108, 0.074), (0.108, 0.05)], "core", 24), (0, -0.07, 0), (90, 0, 0)))
    for a in (0, 45, 90, 135):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        p.append(tube([(-0.110 * c, -0.158, -0.110 * s), (0, -0.166, 0), (0.110 * c, -0.158, 0.110 * s)], [0.010] * 3, "iron", 6, subdiv=1))
    for i in range(8):
        a = TAU * (i + 0.5) / 8
        c, s = math.cos(a), math.sin(a)
        p.append(tube([(0.155 * c, -0.136, 0.155 * s), (0.25 * c, -0.116, 0.25 * s), (0.335 * c, -0.082, 0.335 * s)], [0.011, 0.009, 0.007], "gold", 6, subdiv=1))
        p.append(xf(ball_mesh(0.017, "gold"), (R * math.cos(a + 0.39), -0.098, R * math.sin(a + 0.39))))
    return p


def forgeheart():
    (fL, gL), (fR, gR), (chest, belt) = hand(1), hand(-1), armour()
    ct = coat()
    legs = boot(1) + boot(-1)
    body = [ct, trousers()] + legs + fL + fR
    repaint(body, {"ivory": "leather", "steel": "iron"})
    repaint(gL + gR, {"ivory": "enamel", "steel": "iron"})
    th = repaint(cuisse(1) + cuisse(-1), {"steel": "iron"})
    for o in chest + belt:
        bpy.data.objects.remove(o)
    for s, obs in ((1, fL + gL), (-1, fR + gR)):  # heavier hands and forearms
        n = "L" if s > 0 else "R"
        enlarge(obs, AT["hand" + n], 1.24)
    apron = plate(lambda u, v: ((0.5 - u) * 0.40 * (1 + 0.18 * v), -0.215 - 0.05 * v + 0.10 * (1 - 2 * u) ** 2, 0.955 - 0.42 * v), 14, 8, 0.012, "leather", "gold", 0.009, sides="LRT")
    skirt = plate(lambda u, v: body_at(0.96 - 0.17 * v, -180 + 360 * u, 0.085 + 0.045 * v), 32, 4, 0.014, "iron", "gold", 0.010, sides="T")
    skin(apron + skirt, "hips", ORDER)
    obs = body + gL + gR + th + apron + skirt + stove_body() + kettle_helm() + big_pad(1) + big_pad(-1)
    M = pose(obs, {"hips": (0, 0, -16), "chest": (3, 0, -4), "head": (6, 0, 16), "armR": (-10, 24, 0), "foreR": (-62, 0, 6), "armL": (-26, -12, 0), "foreL": (-54, 0, -16), "thighL": (-10, -7, 0), "shinL": (10, 4, 0), "thighR": (4, 8, 0), "shinR": (6, -4, 0)})
    p, _ = fist(M, -1)
    q, _ = fist(M, 1)
    ham = held(hammer(), p, (-0.42, -0.10, 1), 20)
    sh = door_shield()
    for o in sh:
        o.data.transform(Matrix.Translation(q + Vector((0.03, -0.04, 0.02))) @ Matrix.Rotation(math.radians(18), 4, "Z") @ Matrix.Rotation(math.radians(4), 4, "X"))
    out = obs + ham + sh
    for o in out:
        o.data.transform(Matrix.Scale(1.06, 4))
    return out


def emberblade():
    H.reset = H.mats = lambda: None  # the scene and its paints are ready
    try:
        obs = H.build()
    finally:
        H.reset, H.mats = reset, PAINTS
    blade = obs.pop()
    for o in obs[2:]:
        skin([o], "chest" if o.name == "cape" else "hips", ORDER)
    M = pose(obs, {"hips": (0, 0, -14), "head": (0, 0, 12), "armR": (-16, 16, 0), "foreR": (-58, 0, 18), "armL": (6, -6, 0), "foreL": (-24, 0, 0), "thighL": (-8, -4, 0), "shinL": (8, 0, 0), "thighR": (6, 4, 0)})
    p, _ = fist(M, -1)
    blade.location = (0, 0, 0)
    held([blade], p, (-0.50, -0.34, 1), 30)
    return obs + [blade]


# ------------------------------------------------------------------ pictures

def fresh():
    reset()
    concept.BAKED.clear()
    MATS.clear()
    EYES.clear()
    for k, (_, p) in RIG.items():
        AT[k] = Vector(p)
    mats()


def one(name, out, draft):
    fresh()
    obs = globals()[name]()
    for o in obs:
        o.location = (0, 0, 0)
    ob = group(name, obs)
    print(name, sum(len(p.vertices) - 2 for p in ob.data.polygons), "tris", flush=True)
    concept.world()
    concept.key_rig(1.05)
    concept.light("POINT", (0, -0.75, 1.75), 5, (1.0, 0.68, 0.25), 0.1)
    concept.stage(1.35)
    look = Vector((0, 0, 1.05))
    e = math.radians(20)
    concept.camera(look + Vector((0, -math.cos(e), math.sin(e))) * 8.6, look, fov=22.5)
    concept.render(f"{out}/{name}", (520, 620) if draft else (1000, 1200), 10 if draft else 14)


if __name__ == "__main__":
    out = os.path.abspath(sys.argv[1])
    os.makedirs(out, exist_ok=True)
    asked = [a for a in sys.argv[2:] if a in NAMES] or NAMES
    for n in asked:
        one(n, out, "--draft" in sys.argv)
