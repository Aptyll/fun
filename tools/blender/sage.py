"""The Lantern Sage: the ember sits in a road lantern, over a long night-blue coat, and carries a shepherd's crook with a lamp on its hook.

Stands on the skeleton of hero.py, with the same objects (see build() there) and one more: `lamp`, which hangs from the crook by its ring and swings in the game.
What walks: the ivory robe is part of the body and bends with the legs, the coat over it is cloth (tailL, tailR), and so are the ends of the stole (tabard).
Usage: sage.py [--draft] [--preview=out.png]
"""
import json

import hero as H
from hero import *

ROBE = 0.23  # how far the robe stands out from the middle of the legs; what hangs over it rests on this
HOOK = (0.335, 0.0, 1.150)  # where the lamp's ring hangs, from the middle of the grip; src/classes/sage/craft.ts has the same numbers


def mats():
    H.mats()
    cloth = dict(wear=0.6, wear_r=0.012, bump=0.10, ao_dist=0.10, scale=3.0, streak=(1.4, 1.4, 0.2), rough=0.78)
    paint("night", dark="#152a4a", mid="#28486e", light="#4a769a", edge="#a9cbd8", cavity="#080f20", rise=(0.25, 1.35, 0.5), calm=0.4, **cloth)
    paint("mist", dark="#446672", mid="#648792", light="#8aa9ad", edge="#dbe8e0", cavity="#1c3040", calm=0.5, **cloth)  # what the high camera sees first
    paint("dusk", dark="#38285a", mid="#5d467e", light="#8a72a8", edge="#cdbbdc", cavity="#160e26", **cloth)
    paint("linen", dark="#9a8790", mid="#d6c6b8", light="#f4e8d4", edge="#fffaf0", cavity="#4a3444", wear=0.4, wear_r=0.012, bump=0.10, ao_dist=0.10, scale=3.5, streak=(1.3, 1.3, 0.2), rough=0.82)
    paint("cap", dark="#2a4f66", mid="#4a7a90", light="#7aa8b6", edge="#b8dbe0", cavity="#0a1424", wear=1.0, wear_r=0.014, bump=0.08, ao_dist=0.08, scale=3.5, rough=0.45, metal=0.25, chips=0.3)
    paint("cover", dark="#5c1a1c", mid="#8e2c28", light="#bd5038", edge="#efb07c", cavity="#200a0c", wear=0.8, wear_r=0.01, bump=0.1, ao_dist=0.06, scale=4, rough=0.6)
    paint("wood", dark="#3c2419", mid="#704628", light="#a27042", edge="#dcae7c", cavity="#180c0a", wear=0.8, wear_r=0.01, bump=0.25, ao_dist=0.06, scale=5, streak=(2, 2, 0.2), rough=0.7)
    paint("core", dark="#ffb040", mid="#ffc860", light="#ffe8a8", emit="#ffb93e", bump=0, wear=0)
    paint("bed", dark="#ff8a28", mid="#ffa03a", light="#ffc060", emit="#ff8c22", bump=0, wear=0)


def soft(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


# ------------------------------------------------------------------ the lantern

def lantern():
    """The head. Its cap is that of a plain road lamp, short in front so the eyes show from the high game camera."""
    o = AT["head"] + Vector((0, 0.0, -0.03))
    p = []
    lat = lambda prof, mat, sides=8, **k: lathe(prof, mat, sides, loc=tuple(o), **k)
    p.append(lat([(0.05, -0.10), (0.108, -0.085), (0.146, -0.045), (0.168, -0.025), (0.168, 0.0), (0.138, 0.016)], "gold", bevel=0.004))
    p.append(lat([(0.128, 0.010), (0.150, 0.12), (0.150, 0.20), (0.128, 0.285)], "void", 16))
    for i in range(1, 7):  # ribs of the glass, none across the face
        a = math.radians(51.43 * i)
        q = [Vector((math.sin(a) * r, -math.cos(a) * r, z)) + o for r, z in ((0.140, 0.005), (0.163, 0.12), (0.163, 0.20), (0.140, 0.290))]
        p.append(tube(q, [0.0125] * 4, "gold", 6, subdiv=2))

    def S(u, v):
        a = TAU * u
        r = float(np.interp(v, [0, 0.35, 0.65, 0.85, 1], [0.050, 0.125, 0.178, 0.215, 0.268])) * (1 + 0.035 * abs(math.cos(4 * a)))
        z = float(np.interp(v, [0, 0.35, 0.65, 0.85, 1], [0.515, 0.470, 0.385, 0.325, 0.298]))
        f = max(0, math.cos(a))
        return o + Vector((r * math.sin(a), -r * math.cos(a) * (1 - 0.20 * v * f), z + 0.045 * v ** 4 * f))
    p += plate(S, 64, 12, 0.014, "cap", "gold", 0.0135, sides="B")
    p += [tube([Vector(S(i / 8 + 1 / 16, v)) + Vector((0, 0, 0.008)) for v in (0.02, 0.3, 0.6, 0.85, 1.0)], [0.0095] * 5, "gold", 6, subdiv=2) for i in range(8)]
    p.append(lat([(0.128, 0.285), (0.150, 0.300), (0.150, 0.330), (0.120, 0.360)], "gold", 24))
    p.append(lat([(0.062, 0.500), (0.068, 0.520), (0.044, 0.545), (0.030, 0.575), (0.001, 0.590)], "gold", 16))
    p.append(tube([o + Vector((0.060 * math.sin(TAU * i / 20), 0, 0.637 + 0.060 * math.cos(TAU * i / 20))) for i in range(21)], [0.0125] * 21, "gold", 7, subdiv=1, cap=False))
    # round and a little taller than wide: friendly. Slanted eyes over a bright line looked like a carved pumpkin
    shape = [(0.027 * math.sin(TAU * i / 14), 0.037 * math.cos(TAU * i / 14)) for i in range(14)]
    eyes = [xf(prism([(s * x, z) for x, z in shape][::s], 0.012, "eye", 0.002), loc=o + Vector((s * 0.058, -0.160, 0.142)), rot=(-6, s * 8, 0)) for s in (1, -1)]
    p += eyes
    lean = Matrix.Translation(o) @ Matrix.Rotation(math.radians(-13), 4, "X") @ Matrix.Translation(-o)  # looks up a little
    for q in p[1:]:
        q.data.transform(lean)
    skin(p, "head", ORDER)
    enlarge(p, (0, 0.01, 1.60), 1.10, 0.02)
    m = Matrix.Translation(Vector((0, 0.01, 1.60 - 0.045))) @ Matrix.Scale(HEAD, 4) @ Matrix.Translation(-Vector((0, 0.01, 1.60)))  # as head() in hero.py moves these joints
    for k in ("head", "tail0", "tail1", "tail2", "tail3"):
        AT[k] = m @ AT[k]
    EYES.extend(sum((v.co for v in e.data.vertices), Vector()) / len(e.data.vertices) - AT["head"] for e in eyes)
    return p


def ribbons():
    """Two ribbons tied under the back of the cap. They ride on the bones of the hood's long point, so they swing."""
    h = [AT["tail%d" % i] for i in range(4)]
    path = [Vector((0, 0.150, h[0].z + 0.035))] + h + [h[3] + Vector((0, 0.004, -0.13))]
    out = []
    for s, L in ((1, 1.0), (-1, 0.86)):
        def S(u, v, s=s, L=L):
            t = v * L * (len(path) - 1)
            i = min(len(path) - 2, int(t))
            q = path[i].lerp(path[i + 1], t - i)
            w = 0.026 + 0.022 * v
            return q + Vector((s * (0.012 + 0.052 * v) + (0.5 - u) * -2 * w, 0.012 * math.sin(v * 7 + s), -0.03 * abs(u - 0.5) * (v > 0.97)))
        out += plate(S, 4, 16, 0.007, "dusk", "gold", 0.006, sides="LRT")
    out.append(xf(lathe([(0.001, -0.030), (0.030, -0.018), (0.036, 0.0), (0.030, 0.018), (0.001, 0.030)], "gold", 12), path[0] + Vector((0, 0.022, -0.02))))
    return skin(out, along(("head", None, 0), ("tail0", -h[0].z + 0.01, 0.08), ("tail1", -h[1].z, 0.10), ("tail2", -h[2].z, 0.11), ("tail3", -h[3].z, 0.11))(lambda q: -q.z), ORDER)


# ------------------------------------------------------------------ clothes

def robe():
    """The ivory robe under the coat, down to the ankles. It is part of the body: each half goes with its leg."""
    def S(u, v):
        th = math.radians(180 + 360 * u)
        r = 0.158 + 0.105 * v ** 0.8
        r *= 1 + 0.07 * v * math.sin(th * 11 + 1.2 * v)
        return (r * 1.06 * math.sin(th), 0.012 - r * 0.90 * math.cos(th) + 0.02 * v, 1.05 - 0.90 * v)

    def w(p):
        k, left, low = soft((1.0 - p.z) / 0.34) * 0.96, soft(0.5 + p.x / 0.30), soft((0.62 - p.z) / 0.34) * 0.72
        return {"hips": 1 - k, "thighL": k * left * (1 - low), "thighR": k * (1 - left) * (1 - low), "shinL": k * left * low, "shinR": k * (1 - left) * low}
    return skin(plate(S, 66, 14, 0.010, "linen", "gold", 0.011, sides="T"), w, ORDER)


def skirt(s):
    """One half of the coat, from the middle of the back around to the opening in front."""
    def F(u, v):
        th = math.radians(180 - 2 - 152 * u)
        a, b = 0.178 + 0.185 * v ** 0.95, 0.142 + 0.185 * v ** 0.95
        k = 1 + 0.075 * v ** 0.7 * math.cos(u * 26)
        front = max(0.0, u - 0.8) * 5
        return (a * k * math.sin(th), 0.008 - b * k * math.cos(th) + 0.03 * v * v, 1.0 - (0.80 - 0.05 * front) * v)
    n = "tailL" if s > 0 else "tailR"
    ob, rest = cloth_panel(H.mir(F, s), 9, 9, 0.016, "night", "gold", 30, 18, hem=0.945, side=0.03, lining="linen")
    CLOTH[n] = dict(bone="hips", cols=9, rows=9, rest=rest)
    return ob


def stole_ends():
    """The two long ends of the stole below the sash. One sheet of cloth moves both, so they never tangle."""
    def F(u, v):
        x = 1 - 2 * u
        return (x * (0.128 + 0.055 * v), -0.172 - 0.105 * v ** 0.9 + 0.030 * x * x, 0.985 - 0.66 * v)
    obs = []
    for a, b in ((0.0, 0.36), (0.64, 1.0)):
        ob, _ = cloth_panel(lambda u, v, a=a, b=b: F(a + (b - a) * u, v), 3, 8, 0.013, "dusk", "gold", 4, 14, hem=0.95, side=0.11, lining="plum")
        at = ob.data.attributes["_cloth"].data
        for q in at:
            q.vector = (a + (b - a) * q.vector[0], q.vector[1], q.vector[2])
        obs.append(ob)
    CLOTH["tabard"] = dict(bone="hips", cols=5, rows=8, rest=[list(F(i / 4, j / 7)) for j in range(8) for i in range(5)])
    return obs


def cape():
    ob, rest = cloth_panel(cape_shape(1.16, 0.24, 0.04), 9, 10, 0.016, "night", "gold", 28, 24, hem=0.95, side=0.03, lining="linen")
    CLOTH["cape"] = dict(bone="chest", cols=9, rows=10, rest=rest)
    return ob


def upper():
    """What mail takes the place of: bell sleeves, mantle, and the stole where it lies on the chest."""
    out = []
    for s in (1, -1):
        n = "L" if s > 0 else "R"
        E, W = AT["fore" + n], AT["hand" + n]
        c = plate(sleeve(E, W, [(0.02, 0.080), (0.50, 0.096), (0.80, 0.120), (1.04, 0.152)], -178, 178, (0, 0, -1), 0.034), 28, 9, 0.010, "mist", "gold", 0.0105, sides="T")
        c += plate(sleeve(E, W, [(0.60, 0.090), (1.00, 0.128)], -178, 178, (0, 0, -1), 0.026), 24, 4, 0.005, "linen")
        out += skin(c, "fore" + n, ORDER)
    stole = []
    for s in (1, -1):
        def S(u, v, s=s):
            k = u if s < 0 else 1 - u
            z = 1.50 - 0.50 * v
            x = s * (0.050 + 0.078 * k)
            T = np.array(TORSO)
            a, b, c = (float(np.interp(z, T[:, 0], T[:, i])) for i in (1, 2, 3))
            return (x, c - (b + 0.034) * math.sqrt(max(0.05, 1 - (x / (a + 0.05)) ** 2)) - 0.012 * math.sin(math.pi * v), z)
        stole += plate(S, 4, 12, 0.010, "dusk", "gold", 0.008, sides="LR")
    out += skin(stole, along(("hips", None, 0), ("spine", 1.05, 0.12), ("chest", 1.19, 0.14))(lambda q: q.z), ORDER)

    def M(u, v):
        th = TAU * u
        fold = 1.0 + 0.055 * v * math.sin(th * 11)
        return ((0.135 + 0.205 * v ** 0.75) * math.sin(th) * fold, 0.015 - (0.118 + 0.125 * v ** 0.8) * math.cos(th) * fold, 1.580 - 0.265 * v ** 1.35 - 0.035 * v * max(0, -math.cos(2 * th)))
    mantle = plate(M, 72, 9, 0.012, "mist", "gold", 0.0120, sides="T")
    clasp = [xf(lathe([(0.001, 0.030), (0.030, 0.024), (0.044, 0.004), (0.044, -0.010)], "gold", 8), (0, -0.196, 1.470), (78, 0, 0)), xf(lathe([(0.001, 0.036), (0.018, 0.030), (0.024, 0.014)], "core", 8), (0, -0.200, 1.471), (78, 0, 0))]

    def w(p):  # the hem over the arms lifts with them
        a = soft((abs(p.x) - 0.13) / 0.18) * 0.62
        n = "L" if p.x > 0 else "R"
        return {"chest": 1 - a, "arm" + n: a}
    out += skin(mantle, w, ORDER) + skin(clasp, "chest", ORDER)
    return out


def waist():
    sash = plate(lambda u, v: body_at(1.115 - 0.135 * v, -180 + 360 * u, 0.026 + 0.006 * math.sin(math.pi * v)), 36, 3, 0.014, "dusk", "gold", 0.0085, sides="TB")
    knot = [xf(lathe([(0.001, 0.020), (0.026, 0.014), (0.036, 0.0), (0.036, -0.014)], "gold", 8), (0, -0.158, 1.048), (90, 0, 0))]
    book = [box((0.15, 0.058, 0.19), "cover", 0.008, 2), box((0.135, 0.042, 0.180), "linen", 0.004, 1, loc=(0.012, 0, 0.005)), box((0.03, 0.066, 0.05), "gold", 0.004, 1, loc=(0.066, 0, 0.07)), box((0.012, 0.064, 0.194), "gold", 0.003, 1, loc=(-0.055, 0, -0.002))]
    for b in book:
        b.data.transform(Matrix.Translation((0.235, -0.085, 0.80)) @ Matrix.Rotation(math.radians(58), 4, "Z") @ Matrix.Rotation(math.radians(9), 4, "X"))
    strap = [tube([(0.185, -0.105, 1.03), (0.232, -0.090, 0.99)], [0.012, 0.012], "leather", 6, subdiv=1)]
    p = body_at(0.98, -70, 0.052)
    flask = [cyl(0.030, 0.085, "bed", 10, 0.012, loc=(p[0], p[1], 0.862)), cyl(0.014, 0.035, "gold", 8, 0.003, loc=(p[0], p[1], 0.945)), cyl(0.034, 0.012, "gold", 10, 0.003, loc=(p[0], p[1], 0.900))]  # oil for the lamp
    return skin(sash + knot + book + strap + flask, along(("hips", None, 0), ("spine", 1.05, 0.12))(lambda q: q.z), ORDER)


def neck():
    a = lambda u: math.radians(30 + 300 * u)
    c = plate(lambda u, v: ((0.156 - 0.02 * v) * math.sin(a(u)), 0.022 - 0.146 * math.cos(a(u)), 1.505 + (0.05 + 0.050 * (0.5 - 0.5 * math.cos(a(u)))) * (1 - v)), 24, 4, 0.010, "linen", "gold", 0.0075, sides="LRT")
    return skin(c, "chest", ORDER)


# ------------------------------------------------------------------ the crook

def crook():
    """Shepherd's crook along +Z, grip at the origin. The bend goes to +X and its end curls up into a hook."""
    P = [(0, 0, -1.00), (0.012, 0, -0.5), (-0.008, 0, 0), (0.006, 0, 0.45), (0.0, 0, 0.90), (0.0, 0, 1.12), (0.045, 0, 1.31), (0.165, 0, 1.415), (0.300, 0, 1.385), (0.372, 0, 1.275), (0.362, 0, 1.175), (0.318, 0, 1.150), (0.296, 0, 1.190)]
    p = [tube(P, [0.030, 0.033, 0.030, 0.037, 0.043, 0.048, 0.051, 0.049, 0.044, 0.036, 0.028, 0.020, 0.012], "wood", 10, subdiv=5)]
    for z, r in ((-0.93, 0.043), (0.86, 0.055), (0.93, 0.059), (1.00, 0.056)):
        p.append(lathe([(r * 0.7, -0.020), (r, -0.013), (r, 0.013), (r * 0.7, 0.020)], "gold", 12, loc=(0, 0, z)))
    p.append(lathe([(0.001, -1.06), (0.026, -1.045), (0.041, -1.0), (0.032, -0.97)], "gold", 10))
    p += [lathe([(0.030, -0.005), (0.039, 0.0), (0.039, 0.016), (0.030, 0.022)], "dusk", 10, loc=(0, 0, -0.26 + 0.033 * i), rot=(8, 0, 0)) for i in range(12)]
    for z in (-0.28, 0.145):
        p.append(lathe([(0.032, -0.012), (0.047, -0.006), (0.047, 0.008), (0.032, 0.014)], "gold", 12, loc=(0, 0, z)))
    return p


def lamp():
    """Hangs from its ring at the origin. Four plain panes of light in a gilt frame."""
    c = Vector((0, 0, -0.235))
    at = lambda prof, mat, n=8, **k: lathe(prof, mat, n, loc=tuple(c), **k)
    p = [tube([(0.030 * math.sin(TAU * i / 14), 0, -0.028 + 0.030 * math.cos(TAU * i / 14)) for i in range(15)], [0.0075] * 15, "gold", 6, subdiv=1, cap=False)]
    p += [at([(0.001, 0.172), (0.018, 0.160), (0.026, 0.146), (0.040, 0.138), (0.112, 0.078), (0.118, 0.066), (0.084, 0.062)], "cap", bevel=0.003), at([(0.110, 0.060), (0.122, 0.064), (0.122, 0.074), (0.110, 0.080)], "gold"),
          at([(0.001, -0.128), (0.050, -0.118), (0.094, -0.094), (0.094, -0.074), (0.001, -0.070)], "gold", bevel=0.004), at([(0.001, -0.072), (0.070, -0.070), (0.082, 0.0), (0.072, 0.064), (0.001, 0.066)], "core")]
    for i in range(4):
        a = math.radians(45 + 90 * i)
        p.append(tube([c + Vector((r * math.cos(a), r * math.sin(a), z)) for r, z in ((0.082, -0.080), (0.093, 0.0), (0.083, 0.070))], [0.0085] * 3, "gold", 5, subdiv=2))
    return [xf(o, scale=(1.22, 1.22, 1.22)) for o in p]


def build():
    reset()
    mats()
    (fistL, guardL), (fistR, guardR) = H.hand(1), H.hand(-1)
    for o in guardL + guardR:
        bpy.data.objects.remove(o)
    body = [H.coat(), H.trousers()] + H.boot(1) + H.boot(-1) + fistL + fistR
    for o in body:  # the hero's coat, boots and hands, in the Sage's colours
        for i, m in enumerate(o.data.materials):
            for a, b in (("ivory", "night"), ("steel", "leather")):
                if m == MATS[a]:
                    o.data.materials[i] = MATS[b]
    body += robe() + waist() + neck() + lantern() + ribbons()
    out = [group("body", body), group("plates", upper(), (0, 3, 0)), group("cape", [cape()], (3, 0, 0)), group("tailL", [skirt(1)], (-3, 0, 0)), group("tailR", [skirt(-1)], (-5, 0, 0)),
           group("tabard", stole_ends(), (5, 0, 0)), group("sword", crook(), (7, 0, 0)), group("lamp", lamp(), (9, 0, 0))]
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
        o[-2].location = (-0.85, 0.0, 1.02)
        o[-1].location = (-0.85 + HOOK[0], 0.0, 1.02 + HOOK[2])
        root = prev.rsplit(".", 1)[0]
        for tag, cam, look, fov, res in (("front", (1.6, -5.6, 1.9), (-0.1, 0, 1.2), 28, (760, 860)), ("back", (-2.2, 5.0, 2.6), (-0.1, 0, 1.2), 28, (760, 860)), ("face", (0.7, -1.9, 2.5), (0, 0, 1.76), 30, (640, 640))):
            preview("sage", o, f"{root}_{tag}.png", cam=cam, look=look, fov=fov, res=res, spp=8)
    else:
        bake("sage", o, 2048, spp=10, emissive=True, margin=0.002, draft=draft, attributes=True)
        g = lambda p: [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]
        js = dict(grip=GRIP, robe=ROBE, eyes=[g(e) for e in EYES], bones=[dict(name=k, parent=p, at=g(AT[k] - (AT[p] if p else Vector()))) for k, (p, _) in RIG.items()],
                  cloth={k: dict(c, rest=[x for p in c["rest"] for x in g(p)]) for k, c in CLOTH.items()})
        json.dump(js, open(os.path.join(OUT, "sage.json"), "w"))
