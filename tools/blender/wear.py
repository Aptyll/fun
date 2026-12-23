"""Everything worn besides blades, by kind and rarity: public/models/wear.glb, and one icon each in public/icons.

Same outline language as weapons.py: plain, then one curve and a stone, then pierced and hooked, then the rising sun.
Items stand upright around the origin and face -Y; src/items/art.ts lays the flat ones down.
Usage: wear.py [--draft] [--preview=out.png] [--icons] [name ...]   (names, or a kind such as `lantern`, limit preview and icons)
"""
from sculpt import *
import weapons as W
from weapons import both, lozenge, sun

RARITIES = ("common", "magic", "rare", "legendary")


def mats():
    W.mats()
    cloth = dict(cavity="#120a14", wear=0.5, wear_r=0.012, bump=0.14, ao_dist=0.10, scale=3.5, streak=(1.4, 1.4, 0.2), rough=0.82)
    paint("wool", dark="#4a3730", mid="#6d5344", light="#92735c", edge="#b89878", **cloth)
    paint("bluecloth", dark="#142a5a", mid="#234a92", light="#4a7cc8", edge="#9cc0f4", **cloth)
    paint("violetcloth", dark="#321a5a", mid="#553092", light="#8658c6", edge="#c8a6f4", **cloth)
    paint("redcloth", dark="#5e1020", mid="#a02434", light="#d44c46", edge="#ffa588", **cloth)
    paint("lining", dark="#221624", mid="#35222f", light="#4e3340", edge="#6d4a54", **cloth)
    leaf = dict(cavity="#2a1014", wear=0.8, wear_r=0.010, bump=0.12, ao_dist=0.05, scale=5, rough=0.6)
    paint("dry", dark="#7a3a1c", mid="#a8562a", light="#cf8044", edge="#f0b878", **leaf)
    paint("nut", dark="#5e3a20", mid="#8a5a30", light="#b98448", edge="#e8c088", streak=(3, 3, 0.4), **leaf)


CLOTH = dict(common="wool", magic="bluecloth", rare="violetcloth", legendary="redcloth")
METAL = dict(common="iron", magic="bronze", rare="gold", legendary="gold")


def ring(r, t, mat, z=0.0, y=0.0, flat=False, seg=20):
    """Round ring. Upright, facing the viewer, unless `flat`."""
    pts = [(r * math.cos(TAU * k / seg), 0, r * math.sin(TAU * k / seg)) for k in range(seg + 1)]
    return xf(tube(pts, t, mat, 6, subdiv=1), (0, y, z), (90, 0, 0) if flat else (0, 0, 0))


def around(n, f, turn=0.0):
    """n copies of the parts f() makes, turned about the upright axis."""
    out = []
    for k in range(n):
        out += [xf(o, rot=(0, 0, turn + 360 * k / n)) for o in f()]
    return out


# ------------------------------------------------------------------ lanterns, about 0.56 tall

def lantern(r):
    m = METAL[r]
    if r == "common":  # a box of iron bars with a small flame
        p = [box((0.25, 0.25, 0.045), "black", 0.010, loc=(0, 0, -0.26)), box((0.27, 0.27, 0.035), "iron", 0.010, loc=(0, 0, 0.10)), box((0.25, 0.25, 0.10), "black", 0.010, taper=0.42, loc=(0, 0, 0.135))]
        p += [box((0.030, 0.030, 0.33), "iron", 0.006, loc=(x, y, -0.225)) for x in (-0.105, 0.105) for y in (-0.105, 0.105)]
        p += [box((0.215, 0.016, 0.018), "iron", 0.004, 1, loc=(0, y, -0.07)) for y in (-0.110, 0.110)] + [box((0.016, 0.215, 0.018), "iron", 0.004, 1, loc=(x, 0, -0.07)) for x in (-0.110, 0.110)]
        p += [cyl(0.050, 0.05, "leather", 10, 0.008, loc=(0, 0, -0.215)), lathe([(0.001, -0.17), (0.028, -0.15), (0.036, -0.115), (0.022, -0.065), (0.001, -0.015)], "glow", 8)]
        return p + [ring(0.058, 0.011, "iron", 0.285)]
    if r == "magic":  # six sides under a swelling enamel roof
        p = [lathe([(0.075, -0.27), (0.135, -0.255), (0.135, -0.22), (0.10, -0.20)], m, 6, 0.006), lathe([(0.115, 0.075), (0.150, 0.085), (0.150, 0.110), (0.118, 0.122)], m, 6, 0.006),
             lathe([(0.135, 0.115), (0.142, 0.150), (0.105, 0.200), (0.045, 0.235), (0.026, 0.275), (0.012, 0.300)], "blue", 6, 0.004), lathe([(0.090, -0.205), (0.098, -0.07), (0.090, 0.080)], "core", 6, 0.004)]
        p += around(6, lambda: [tube([(0.112, 0, -0.215), (0.128, 0, -0.07), (0.116, 0, 0.09)], 0.011, m, 6)])
        p += [lozenge(0.135, 0.022, 0.030, 0.30, "core"), lozenge(0.135, 0.034, 0.044, 0.285, m)]
        return p + [tube([(-0.052, 0, 0.315), (-0.030, 0, 0.375), (0.035, 0, 0.385), (0.060, 0, 0.330), (0.022, 0, 0.300), (0, 0, 0.29)], [0.010] * 5 + [0.007], m, 6)]
    if r == "rare":  # tall pierced arches, hooked at top and foot
        p = [lathe([(0.030, -0.330), (0.085, -0.290), (0.120, -0.265), (0.120, -0.235), (0.080, -0.215)], m, 8, 0.005), lathe([(0.100, 0.105), (0.128, 0.115), (0.128, 0.140), (0.100, 0.150)], m, 8, 0.005),
             lathe([(0.112, 0.145), (0.078, 0.215), (0.030, 0.300), (0.006, 0.370)], "violet", 8, 0.004), lathe([(0.001, -0.205), (0.040, -0.17), (0.056, -0.06), (0.040, 0.05), (0.001, 0.105)], "core", 8)]
        arch = lambda: [prism([(0.096, -0.24), (0.120, -0.24), (0.126, 0.03), (0.112, 0.12), (0.098, 0.12), (0.106, 0.03)], 0.022, "pale", 0.003, 1),
                        prism([(0.112, 0.105), (0.158, 0.130), (0.186, 0.205), (0.146, 0.172), (0.108, 0.150)], 0.020, m, 0.003, 1), prism([(0.106, -0.228), (0.150, -0.252), (0.178, -0.325), (0.138, -0.292), (0.092, -0.272)], 0.020, m, 0.003, 1)]
        p += around(4, arch, 45) + around(4, lambda: [box((0.012, 0.15, 0.012), m, 0.002, 1, loc=(0.094, 0, -0.065))])
        p += [xf(lozenge(0.0, 0.020, 0.030, 0.26, "core"), (0, 0, 0.127)), xf(lozenge(0.0, 0.031, 0.044, 0.248, "pale"), (0, 0, 0.127))]
        return p + [ring(0.050, 0.010, m, 0.412), lozenge(0.412, 0.016, 0.026, 0.022, "core")]
    # legendary: a small sun carried between two wings
    p = [lathe([(0.001, -0.115), (0.066, -0.094), (0.112, -0.030), (0.118, 0.0), (0.112, 0.030), (0.066, 0.094), (0.001, 0.115)], "core", 14)]
    p += [xf(ring(0.128, 0.0095, m), rot=(0, 0, a)) for a in (0, 90)] + [ring(0.130, 0.012, m, 0.0, flat=True)]
    p += [arc(0.160, 0.184, -0.014, 0.014, 0, 360, m, 28, 0, 0.004, rot=(90, 0, 0))]
    for k in range(12):
        a, far = TAU * (k + 0.5) / 12, 0.250 if k % 2 else 0.225
        d, n = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
        p.append(prism([(v.x, v.z) for v in (d * 0.176 + n * 0.022, d * far, d * 0.176 - n * 0.022)][::-1], 0.020, m, 0.003, 1))
    p += both(lambda s: [W.plate([(0.150, -0.150), (0.240, -0.110), (0.310, -0.010), (0.340, 0.150), (0.352, 0.290), (0.290, 0.130), (0.226, 0.020), (0.150, -0.070)], s, 0.030, m, 0.006, 0.012),
                         W.plate([(0.110, -0.200), (0.220, -0.180), (0.306, -0.090), (0.360, 0.060), (0.276, -0.040), (0.190, -0.100), (0.110, -0.130)], s, 0.040, "pale", 0.006, 0.012),
                         W.plate([(0.060, -0.250), (0.180, -0.246), (0.276, -0.176), (0.330, -0.060), (0.240, -0.140), (0.150, -0.180), (0.060, -0.190)], s, 0.050, m, 0.006, 0.012)])
    p += [lathe([(0.040, -0.320), (0.100, -0.305), (0.100, -0.280), (0.050, -0.255), (0.036, -0.200), (0.050, -0.165)], m, 10, 0.004), lathe([(0.050, 0.165), (0.060, 0.195), (0.026, 0.235), (0.014, 0.265)], "crimson", 10, 0.003)]
    return p + [ring(0.048, 0.011, m, 0.312)]


# ------------------------------------------------------------------ acorns, about 0.45 tall

def acorn(r):
    m = METAL[r]
    nut = [(0.012, -0.235), (0.030, -0.215), (0.090, -0.165), (0.132, -0.085), (0.142, 0.0), (0.136, 0.050)]
    cap = [(0.140, 0.020), (0.172, 0.030), (0.176, 0.062), (0.150, 0.110), (0.096, 0.148), (0.030, 0.166)]

    def scales(mat, rows=3, size=0.030):
        """Overlapping studs that make a cap look like a cap."""
        out = []
        for j in range(rows):
            t = (j + 0.4) / rows
            R, z = 0.178 - 0.095 * t ** 1.6, 0.050 + 0.088 * t
            n = 12 - 2 * j
            for k in range(n):
                a = TAU * (k + 0.5 * (j % 2)) / n
                out.append(lathe([(size, -0.006), (size * 0.8, 0.010), (0.004, 0.018)], mat, 5, loc=(R * math.cos(a), R * math.sin(a), z), rot=(0, 0, math.degrees(a))))
                xf(out[-1])
        return out
    if r == "common":
        return [lathe(nut, "nut", 14), lathe(cap, "leather", 14, 0.005)] + scales("leather") + [tube([(0, 0, 0.15), (0.006, 0, 0.20), (0.030, 0, 0.245)], [0.020, 0.015, 0.018], "leather", 7)]
    if r == "magic":
        p = [lathe(nut, "blue", 16), lathe(cap, m, 16, 0.005)] + scales(m)
        p += [tube([(0, 0, 0.15), (0.004, 0, 0.21), (0.050, 0, 0.262), (0.105, 0, 0.250), (0.106, 0, 0.205), (0.076, 0, 0.206)], [0.018, 0.015, 0.013, 0.011, 0.009, 0.006], m, 7)]
        return p + [ring(0.147, 0.009, m, -0.012, flat=True), lozenge(-0.070, 0.032, 0.050, 0.292, "core"), lozenge(-0.070, 0.046, 0.068, 0.270, m)]
    if r == "rare":  # ribs of pale steel around a lit kernel
        p = [lathe([(a * 0.80, b * 0.94) for a, b in nut], "core", 12), lathe(cap, "violet", 16, 0.005)] + scales(m)
        p += around(7, lambda: [tube([(0.010, 0, -0.262), (0.092, 0, -0.176), (0.140, 0, -0.080), (0.150, 0, 0.0), (0.142, 0, 0.05)], [0.010, 0.019, 0.023, 0.023, 0.020], "pale", 6)], 90)
        p += around(6, lambda: [prism([(0.160, 0.020), (0.204, 0.030), (0.236, 0.090), (0.228, 0.140), (0.204, 0.088), (0.164, 0.066)], 0.022, m, 0.004, 1)], 0)
        p += [lathe([(0.004, -0.300), (0.018, -0.262), (0.030, -0.235)], m, 7), ring(0.151, 0.009, m, -0.03, flat=True)]
        return p + [tube([(0, 0, 0.15), (0, 0, 0.21)], [0.020, 0.013], m, 7), lozenge(0.250, 0.030, 0.050, 0.030, m), lozenge(0.250, 0.015, 0.028, 0.042, "core")]
    p = [lathe(nut, "core", 14), lathe(cap, "crimson", 16, 0.005)] + scales(m)
    # gilt leaves cradle the kernel, a sprout opens above, the sun stands behind
    p += around(6, lambda: plate(lambda u, v: (lambda a, k: ((0.030 + 0.128 * math.sin(v * 1.62)) * math.cos(a) * k, (0.030 + 0.128 * math.sin(v * 1.62)) * math.sin(a) * k, -0.255 + 0.225 * v))((u - 0.5) * 0.92 * math.sin(math.pi * (0.12 + 0.88 * v)) ** 0.8, 1.04), 4, 7, 0.010, m), 30)
    p += [tube([(0, 0, 0.15), (0, 0, 0.225)], [0.018, 0.012], m, 7)]
    p += both(lambda s: [W.plate([(0.000, 0.205), (0.070, 0.215), (0.135, 0.262), (0.176, 0.345), (0.104, 0.318), (0.040, 0.275)], s, 0.026, m, 0.005)])
    p += [lozenge(0.300, 0.026, 0.056, 0.040, "core")]
    halo = [arc(0.225, 0.250, -0.012, 0.012, 0, 360, m, 30, 0, 0.004, rot=(90, 0, 0))]
    for k in range(14):
        a, far = TAU * k / 14, 0.335 if k % 2 == 0 else 0.300
        d, n = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
        halo.append(prism([(v.x, v.z) for v in (d * 0.244 + n * 0.024, d * far, d * 0.244 - n * 0.024)][::-1], 0.018, m, 0.003, 1))
    return p + [xf(o, (0, 0.05, -0.01)) for o in halo]


# ------------------------------------------------------------------ leaves, about 0.6 tall

def fold(objs, k=0.2):
    """Folds flat parts along the middle, the way a leaf dries: both halves lean towards the viewer."""
    for o in objs:
        for v in o.data.vertices:
            v.co.y -= k * abs(v.co.x)
    return objs


def leaf_blade(half, mat, depth=0.020):
    """Leaf from its right-hand outline (x, z), bottom to top, split along the middle so it can bend."""
    return both(lambda s: [W.plate([(0, half[0][1])] + half + [(0, half[-1][1])], s, depth, mat, 0.004)])


def veins(tips, mat, r=0.008, stem=(-0.36, 0.26), y=-0.012):
    out = [tube([(0.012, y, stem[0]), (0, y, -0.15), (0, y, stem[1])], [r * 1.7, r * 1.4, r * 0.6], mat, 6)]
    for x, z, z0 in tips:
        out += [tube([(0, y, z0), (s * x * 0.55, y, z0 + (z - z0) * 0.42), (s * x, y, z)], [r, r * 0.8, r * 0.4], mat, 5) for s in (1, -1)]
    return out


def leaf(r):
    m = METAL[r]
    if r == "common":  # a plain fallen leaf
        half = [(0.040, -0.215), (0.105, -0.150), (0.150, -0.050), (0.152, 0.040), (0.112, 0.150), (0.052, 0.240), (0.004, 0.300)]
        return fold(leaf_blade(half, "dry") + veins([(0.110, -0.050, -0.140), (0.122, 0.050, -0.045), (0.090, 0.140, 0.055)], "leather"), 0.26)
    if r == "magic":  # enamel, one long sweep to a curling tip
        half = [(0.060, -0.205), (0.140, -0.140), (0.186, -0.040), (0.184, 0.055), (0.140, 0.160), (0.070, 0.262), (0.006, 0.350)]
        p = fold(leaf_blade(half, "blue") + veins([(0.150, -0.050, -0.150), (0.158, 0.060, -0.050), (0.118, 0.165, 0.055)], m, 0.010, (-0.30, 0.33)), 0.24)
        p += fold([tube([(s * x, -0.004, z) for x, z in half], 0.010, m, 6, subdiv=2) for s in (1, -1)], 0.24)
        p += [tube([(0, -0.012, -0.29), (0.020, -0.012, -0.345), (0.075, -0.012, -0.360), (0.090, -0.012, -0.315), (0.060, -0.012, -0.300)], [0.017, 0.014, 0.012, 0.009, 0.006], m, 6)]
        return p + [lozenge(-0.175, 0.034, 0.050, 0.075, "core"), lozenge(-0.175, 0.049, 0.068, 0.058, m)]
    if r == "rare":  # five points, cut through between the veins, a stone at each
        half = [(0.050, -0.190), (0.170, -0.225), (0.150, -0.150), (0.290, -0.070), (0.230, -0.020), (0.340, 0.130), (0.215, 0.110), (0.205, 0.165), (0.120, 0.120), (0.100, 0.215), (0.004, 0.375)]
        inner = [(0.030, -0.120), (0.110, -0.115), (0.180, -0.040), (0.190, 0.040), (0.135, 0.050), (0.075, 0.040), (0.050, 0.130), (0.024, 0.190)]
        rim = both(lambda s: [_band(half, inner, s, "violet")])
        p = fold(rim + veins([(0.250, -0.060, -0.160), (0.300, 0.110, -0.130), (0.090, 0.200, -0.02)], m, 0.011, (-0.36, 0.34)), 0.2)
        p += fold([tube([(s * x, -0.004, z) for x, z in half], 0.010, m, 6, subdiv=1) for s in (1, -1)], 0.2)
        p += fold([lozenge(z, 0.021, 0.034, 0.060, "core", x=x) for x, z in ((0.165, -0.029), (-0.165, -0.029), (0, 0.155))], 0.2)
        return p + [lozenge(-0.170, 0.034, 0.052, 0.080, "core"), lozenge(-0.170, 0.050, 0.072, 0.062, "pale")]
    # legendary: a leaf of flame, burning veins, the sun at its root
    half = [(0.090, -0.150), (0.230, -0.200), (0.205, -0.110), (0.355, -0.060), (0.275, 0.010), (0.400, 0.170), (0.255, 0.140), (0.270, 0.270), (0.150, 0.190), (0.135, 0.330), (0.060, 0.330), (0.004, 0.490)]
    p = fold(leaf_blade(half, "redcloth", 0.022) + veins([(0.300, -0.050, -0.130), (0.335, 0.140, -0.110), (0.225, 0.230, 0.0), (0.110, 0.300, 0.11)], "core", 0.013, (-0.12, 0.43), -0.014), 0.18)
    p += fold([tube([(s * x, -0.004, z) for x, z in half], 0.012, m, 6, subdiv=1) for s in (1, -1)], 0.18)
    p += [xf(o, (0, -0.02, 0)) for o in sun(-0.170, 0.92, range(-7, 7), ())]
    return p + [tube([(0, 0, -0.27), (0.008, 0, -0.33), (0.040, 0, -0.385)], [0.020, 0.016, 0.022], m, 7)]


def _band(out, inn, s, mat, depth=0.022):
    """Flat band between two outlines on one side of the middle line."""
    pts = [(0, out[0][1])] + out + [(0, out[-1][1])] + [(0, inn[-1][1])] + inn[::-1] + [(0, inn[0][1])]
    ob = prism([(s * x, z) for x, z in pts][::s], depth, mat, 0, 0)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(ob.data)
    bm.free()
    return ob


# ------------------------------------------------------------------ cloaks, seen from outside, about 0.95 tall

def cloak(r):
    m, cloth = METAL[r], CLOTH[r]
    long = dict(common=0.80, magic=0.86, rare=0.90, legendary=0.94)[r]
    wide = dict(common=0.30, magic=0.34, rare=0.38, legendary=0.42)[r]

    def hem(u):
        if r == "common":
            return 0.022 * math.sin(23 * u) + 0.016 * math.sin(41 * u + 1)
        if r == "magic":
            return 0.13 * (abs(2 * u - 1) ** 1.6) - 0.02
        if r == "rare":
            return 0.17 * abs(((u * 5) % 1) * 2 - 1) ** 1.0 - 0.05
        return 0.12 * (1 - math.sin(math.pi * ((u * 6) % 1)) ** 0.6) + 0.10 * abs(2 * u - 1) - 0.06

    def F(u, v):
        a = 2 * u - 1
        w = 0.150 + (wide - 0.150) * v ** 0.75
        fold = 0.030 * v ** 0.7 * math.cos(TAU * 3 * a + 0.6)
        return (a * w, 0.075 * a * a - 0.055 * math.sin(math.pi * min(1, v * 1.25)) + fold, 0.42 - long * v + hem(u) * v ** 5 - 0.055 * a * a * (1 - v))
    p = [cloth_panel(lambda u, v: F(1 - u, v), 4, 4, 0.016, cloth, cloth if r == "common" else m, 40, 14, hem=0.955, side=0.045, lining="lining")[0]]
    # hood lying on the back, rolled at the neck
    p.append(lock([(0, 0.02, 0.45), (0, -0.075, 0.38), (0, -0.115, 0.26), (0, -0.095, 0.10)], 0.150, 0.075, cloth, (0, 0.4, 0.25), root=0.9))
    p.append(tube([(0.155 * math.cos(a), 0.085 * math.sin(a) + 0.01, 0.415 - 0.022 * math.sin(a)) for a in np.linspace(0, TAU, 17)], 0.044, cloth, 9, subdiv=1))
    if r == "common":
        return p + [tube([(-0.15, -0.05, 0.40), (-0.06, -0.118, 0.37), (0.06, -0.118, 0.37), (0.15, -0.05, 0.40)], 0.012, "leather", 6), box((0.045, 0.03, 0.055), "leather", 0.010, loc=(0, -0.125, 0.342)), *both(lambda s: [tube([(s * 0.01, -0.13, 0.35), (s * 0.045, -0.15, 0.27), (s * 0.035, -0.155, 0.21)], [0.009, 0.009, 0.013], "leather", 6)])]
    # shoulder brooches
    p += both(lambda s: [xf(o, (s * 0.165, -0.045, 0.385), (0, 0, s * 25)) for o in (cyl(0.044, 0.030, m, 10, 0.006, loc=(0, 0.01, 0), rot=(90, 0, 0)), lathe([(0.026, 0), (0.020, 0.012), (0.001, 0.018)], "core", 8, loc=(0, -0.018, 0), rot=(90, 0, 0)))])
    quill = lambda u, v0, v1, mat, t: tube([Vector(F(u + (0.5 - u) * 0.25 * (1 - q), q)) + Vector((0, -0.020, 0)) for q in np.linspace(v0, v1, 7)], [t * 0.5] + [t] * 5 + [t * 0.4], mat, 5, subdiv=1)
    if r == "magic":
        p += [quill(0.5, 0.52, 0.93, m, 0.011), lozenge(-0.06, 0.030, 0.048, 0.225, "core"), lozenge(-0.06, 0.044, 0.066, 0.205, m)]
    if r == "rare":
        p += [quill((k + 0.5) / 5, 0.45, 0.94, m, 0.009) for k in range(5)]
        p += [xf(lozenge(0, 0.018, 0.032, 0.05, "core"), Vector(F((k + 0.5) / 5, 0.88)) + Vector((0, -0.012, 0))) for k in range(5)]
        p += both(lambda s: [W.plate([(0.120, 0.360), (0.230, 0.380), (0.320, 0.460), (0.350, 0.570), (0.268, 0.490), (0.190, 0.440), (0.120, 0.430)], s, 0.036, m, 0.006, -0.01), W.plate([(0.140, 0.310), (0.250, 0.310), (0.345, 0.360), (0.400, 0.440), (0.300, 0.396), (0.200, 0.376), (0.140, 0.376)], s, 0.044, "pale", 0.006, -0.01)])
    if r == "legendary":
        p += [quill((k + 0.5) / 6, 0.42, 0.95, m if k % 2 else "core", 0.010) for k in range(6)]
        p += both(lambda s: [W.plate([(0.110, 0.380), (0.220, 0.420), (0.320, 0.520), (0.390, 0.690), (0.300, 0.600), (0.200, 0.510), (0.110, 0.460)], s, 0.030, m, 0.006, 0.0),
                             W.plate([(0.120, 0.340), (0.250, 0.360), (0.370, 0.450), (0.450, 0.590), (0.340, 0.490), (0.220, 0.430), (0.120, 0.410)], s, 0.040, "pale", 0.006, 0.0),
                             W.plate([(0.130, 0.295), (0.260, 0.300), (0.390, 0.370), (0.470, 0.470), (0.350, 0.400), (0.230, 0.370), (0.130, 0.365)], s, 0.050, m, 0.006, 0.0)])
        p += [xf(o, (0, -0.150, 0)) for o in sun(0.155, 0.85, range(-7, 7), ())]
    return p


# ------------------------------------------------------------------ mail: a breastplate that stands by itself, about 0.62 tall

BODY = [(-0.32, 0.190, 0.135), (-0.20, 0.172, 0.125), (-0.10, 0.176, 0.132), (0.04, 0.216, 0.158), (0.14, 0.232, 0.160), (0.22, 0.212, 0.140), (0.30, 0.140, 0.105)]


def on_body(z, deg, grow=0.0):
    """Point on the breastplate at height z, deg measured from the front, positive to the right."""
    zs, w, d = zip(*BODY)
    a = math.radians(deg)
    return Vector(((float(np.interp(z, zs, w)) + grow) * math.sin(a), -(float(np.interp(z, zs, d)) + grow) * math.cos(a), z))


def mail(r):
    m, metal = METAL[r], dict(common="iron", magic="steel", rare="pale", legendary="pale")[r]
    # one curved sheet, cut low at the neck and arms, joined by a strap over each shoulder
    cut = lambda a: float(np.interp(abs(a), (0, 20, 33, 49, 62, 90, 118, 131, 147, 160, 180), (0.180, 0.200, 0.298, 0.298, 0.170, 0.060, 0.170, 0.298, 0.298, 0.220, 0.205)))
    p = plate(lambda u, v: on_body(-0.32 + (cut(-180 + 360 * u) + 0.32) * v, -180 + 360 * u), 56, 9, 0.014, metal, "black" if r == "common" else m, 0.007, sides="TB")
    p += both(lambda s: plate(lambda u, v: (s * 0.092 + 0.050 * (u - 0.5), -0.088 * math.cos(math.pi * v), 0.282 + 0.050 * math.sin(math.pi * v)), 2, 8, 0.012, "leather" if r == "common" else metal, None if r == "common" else m, 0.006, sides="LR"))
    band = lambda z, grow, h, mat, trim=None: plate(lambda u, v: on_body(z - h * (1 - v), -180 + 360 * u, grow + 0.012), 28, 1, 0.010, mat, trim, 0.007, sides="TB")
    line = lambda pts, t, mat: tube([on_body(z, a, 0.016) for z, a in pts], t, mat, 6, subdiv=2)
    if r == "common":
        p += band(-0.14, 0.004, 0.055, "leather") + [box((0.075, 0.03, 0.065), "black", 0.008, loc=(0, -0.160, -0.200))]
        p.append(line([(0.20, 0), (0.05, 0), (-0.12, 0)], 0.013, "black"))
        p += [xf(cyl(0.013, 0.020, "black", 8, 0.004), on_body(z, a, 0.022), (90, 0, 0)) for z in (0.12, -0.05) for a in (-48, 48)]
        return p
    p += band(-0.270, 0.004, 0.045, m) + band(-0.120, 0.004, 0.040, "leather", m)

    def shoulder(s, size, lames, mat):
        out = []
        for i in range(lames):
            def S(u, v, i=i):
                ph, th = math.radians(-82 + 164 * (u if s > 0 else 1 - u)), math.radians(8 + 34 * i + 52 * v)
                R = size * (1 + 0.09 * i)
                return (s * (0.150 + R * math.sin(th) * math.cos(ph)), R * 1.05 * math.sin(ph) * (0.35 + 0.65 * math.sin(th)), 0.215 + R * 0.9 * math.cos(th))
            out += plate(S, 10, 4, 0.010, mat, m, 0.008, sides="LRTB" if s > 0 else "LRTB")
        return out
    if r == "magic":
        p += both(lambda s: shoulder(s, 0.125, 2, metal))
        p += both(lambda s: [line([(-0.09, 0), (0.02, s * 30), (0.10, s * 62), (0.18, s * 76)], [0.012, 0.012, 0.010, 0.006], m)])
        return p + [xf(lozenge(0, 0.036, 0.056, 0.060, "core"), on_body(0.055, 0, 0.012)), xf(lozenge(0, 0.053, 0.077, 0.042, m), on_body(0.055, 0, 0.012))] + _tabard("bluecloth", m)
    if r == "rare":
        p += both(lambda s: shoulder(s, 0.132, 3, metal))
        for k in range(3):  # hooks rising off each shoulder
            p += both(lambda s: [xf(W.plate([(0, 0), (0.060, 0.012), (0.105, 0.075), (0.112, 0.165), (0.066, 0.092), (0, 0.064)], s, 0.026, m, 0.005), (s * (0.200 + 0.030 * k), -0.03 + 0.03 * k, 0.285 - 0.075 * k))])
        for k in range(2):  # chevrons with a lit slit under each, like wings folding upward
            z = -0.075 + 0.085 * k
            p += both(lambda s: [line([(z, s * 5), (z + 0.050, s * 32), (z + 0.125, s * 64)], [0.012, 0.012, 0.005], m), line([(z - 0.026, s * 7), (z + 0.022, s * 34), (z + 0.088, s * 62)], [0.004, 0.011, 0.004], "core")])
        p += [line([(0.19, 0), (0.05, 0), (-0.11, 0)], 0.012, m), xf(lozenge(0, 0.030, 0.050, 0.070, "core"), on_body(0.130, 0, 0.012)), xf(lozenge(0, 0.046, 0.070, 0.052, m), on_body(0.130, 0, 0.012))]
        return p + _tabard("violetcloth", m)
    p += both(lambda s: shoulder(s, 0.130, 2, m))
    p += both(lambda s: [W.plate([(0.165, 0.255), (0.270, 0.300), (0.370, 0.420), (0.430, 0.600), (0.330, 0.480), (0.240, 0.390), (0.165, 0.345)], s, 0.030, m, 0.006, 0.03),
                         W.plate([(0.185, 0.205), (0.300, 0.235), (0.410, 0.340), (0.490, 0.490), (0.370, 0.390), (0.270, 0.315), (0.185, 0.285)], s, 0.040, "pale", 0.006, 0.03),
                         W.plate([(0.200, 0.150), (0.320, 0.165), (0.430, 0.250), (0.510, 0.370), (0.390, 0.290), (0.290, 0.240), (0.200, 0.220)], s, 0.050, m, 0.006, 0.03)])
    p += both(lambda s: [line([(-0.10, s * 8), (-0.03, s * 40), (0.06, s * 66), (0.15, s * 78)], [0.010, 0.013, 0.011, 0.006], "core"), line([(-0.075, s * 5), (0.0, s * 36), (0.09, s * 62), (0.17, s * 72)], [0.009, 0.010, 0.009, 0.005], m)])
    p += [xf(o, (0, -0.172, 0)) for o in sun(0.075, 0.86, range(-7, 7), ())]
    return p + _tabard("redcloth", m)


def _tabard(cloth, trim):
    def F(u, v):
        a = 1 - 2 * u
        return (a * (0.070 + 0.015 * v), -0.166 - 0.012 * math.cos(3 * a), -0.235 - (0.120 - 0.045 * abs(a)) * v)
    return [cloth_panel(F, 4, 4, 0.012, cloth, trim, 8, 4, hem=0.86, side=0.12, lining="lining")[0]]


def lighten(ob, tris=2600):
    """Items are small on screen, so the game's copy drops detail nobody can see there. Icons keep it."""
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if n > tris:
        ob.modifiers.new("t", "TRIANGULATE")
        ob.modifiers.new("d", "DECIMATE").ratio = tris / n
        apply(ob)


KINDS = dict(lantern=lantern, acorn=acorn, leaf=leaf, cloak=cloak, mail=mail)


def facing(ob):
    """Icons look a little from above and from the side, which gives round things their volume."""
    flat = ob.name.split("-")[0] in ("leaf", "cloak")
    tilt = Matrix.Rotation(math.radians(24), 4, "Y") if ob.name.startswith("leaf") else Matrix.Identity(4)
    return tilt @ Matrix.Rotation(math.radians(8 if flat else 20), 4, "X") @ Matrix.Rotation(math.radians(-12 if flat else -24), 4, "Z")


if __name__ == "__main__":
    draft, prev = args()
    names = [a for a in sys.argv[1:] if not a.startswith("--")]
    reset()
    mats()
    objs = []
    for k, f in KINDS.items():
        for r in RARITIES:
            if not names or k in names or f"{k}-{r}" in names:
                objs.append(group(f"{k}-{r}", f(r), (2 * len(objs), 0, 0)))
                objs[-1].data.validate()
                print(objs[-1].name, sum(len(p.vertices) - 2 for p in objs[-1].data.polygons), "tris", flush=True)
    if prev:
        for i, o in enumerate(objs):
            o.location = ((i % 4 - 1.5) * 1.15, 0, -(i // 4) * 1.2)
        rows = (len(objs) + 3) // 4
        preview("wear", objs, prev, cam=(0, -16, 3.5 - 0.6 * (rows - 1)), look=(0, 0, 0.05 - 0.6 * (rows - 1)), fov=16.5 if rows < 3 else 17.5, res=(1600, 420 * rows), spp=8)
    elif "--icons" in sys.argv:
        W.icons(objs, facing)
    elif names:
        sys.exit("The atlas holds every item: bake without names.")
    else:
        for o in objs:
            lighten(o)
        bake("wear", objs, 1536, spp=10, emissive=True, margin=0.003, draft=draft)
