"""Things the hero can find: two more blades to swing, and cloak, mail and keepsakes as they lie on the ground or show on the gear screen.

Blades share the greatsword's frame (grip at the origin, edge along X, point up at about 1.66) so any of them fits the hand and the sword trail.
Everything uses the hero's own paints, so found gear belongs to the same set.
Usage: gear.py [--draft] [--preview=out.png]
"""
from hero import *


def grip(wrap="leather", band="crimson", end=-0.40):
    n = int((-0.02 - end - 0.06) / 0.031)
    p = [cyl(0.0205, -end + 0.09, wrap, 10, 0.003, loc=(0, 0, end))]
    p += [lathe([(0.021, -0.004), (0.0262, 0.0), (0.0262, 0.010), (0.021, 0.014)], band, 10, loc=(0, 0, end + 0.06 + 0.031 * i), rot=(9, 0, 0)) for i in range(n)]
    return p


def cleaver():
    """Broad and heavy: one long belly of an edge, a thick spine and a clipped end."""
    p = [blade([(0.13, -0.060, 0.070, 0.026, 0.60), (0.22, -0.066, 0.078, 0.026, 0.60), (0.30, -0.070, 0.100, 0.025, 0.55), (0.36, -0.074, 0.168, 0.024, 0.50), (0.60, -0.080, 0.186, 0.024, 0.50),
                (0.95, -0.086, 0.206, 0.023, 0.50), (1.25, -0.092, 0.222, 0.022, 0.50), (1.42, -0.092, 0.214, 0.020, 0.48), (1.54, -0.086, 0.150, 0.017, 0.42), (1.64, -0.070, -0.010, 0.010, 0.35)], "blade")]
    # steel spine riveted along the back, and a glowing channel beside it
    p.append(prism([(-0.108, 0.20), (-0.052, 0.17), (-0.052, 1.40), (-0.080, 1.52), (-0.114, 1.44)], 0.064, "steel", 0.008))
    p += [cyl(0.015, 0.078, "gold", 8, 0.004, loc=(-0.082, 0.039, z), rot=(90, 0, 0)) for z in (0.32, 0.62, 0.92, 1.22)]
    z = 0.44
    for l in (0.26, 0.26, 0.26):
        p.append(prism([(0.012, z + 0.02), (0.032, z), (0.052, z + 0.02), (0.052, z + l - 0.02), (0.032, z + l), (0.012, z + l - 0.02)], 0.055, "glow", 0.0025, 1))
        z += l + 0.03
    p.append(prism([(-0.150, 0.075), (-0.120, 0.045), (0.120, 0.045), (0.205, 0.095), (0.190, 0.150), (0.100, 0.125), (-0.110, 0.135), (-0.165, 0.120)], 0.068, "gold", 0.012))
    p.append(prism([(0, 0.128), (0.030, 0.090), (0, 0.052), (-0.030, 0.090)], 0.094, "glow", 0.005))
    p += grip("leather", "gold", -0.42)
    p += [lathe([(0.020, -0.452), (0.050, -0.440), (0.056, -0.405), (0.030, -0.385)], "steel", 6), lathe([(0.001, -0.468), (0.020, -0.455), (0.020, -0.440)], "glow", 6)]
    return p


def longblade():
    """Slim and quick: a gently curved single edge with a swept guard."""
    bow = lambda z: 0.115 * max(0.0, (z - 0.25) / 1.4) ** 2
    rows = [(0.12, 0.034, 0.016, 0.6), (0.22, 0.040, 0.016, 0.6), (0.27, 0.052, 0.015, 0.5), (0.34, 0.044, 0.014, 0.45), (0.62, 0.043, 0.013, 0.45), (0.92, 0.042, 0.012, 0.45), (1.20, 0.040, 0.011, 0.42), (1.42, 0.034, 0.010, 0.4), (1.56, 0.022, 0.008, 0.35), (1.67, 0.002, 0.003, 0.3)]
    p = [blade([(z, -bow(z) - w, -bow(z) + w * 1.15, t, f) for z, w, t, f in rows], "blade")]
    pts = lambda a, b, n: [(z, -bow(z) - 0.006) for z in np.linspace(a, b, n)]
    for a, b in ((0.34, 0.74), (0.77, 1.02), (1.05, 1.24)):  # thin ember line that follows the curve
        q = pts(a, b, 6)
        p.append(prism([(x + 0.0065, z) for z, x in q] + [(x - 0.0065, z) for z, x in q[::-1]], 0.0335 - 0.004 * a, "glow", 0.0015, 1))
    for s in (1, -1):  # one wing sweeps up to the point, the other down over the hand
        p.append(tube([(s * 0.012, 0, 0.075), (s * 0.075, 0, 0.082), (s * 0.125, 0, 0.082 + s * 0.050), (s * 0.140, 0, 0.082 + s * 0.120)], [0.022, 0.018, 0.013, 0.004], "gold", 8))
    p += [box((0.080, 0.052, 0.080), "gold", 0.012, 2, 0.85, loc=(0, 0, 0.045)), prism([(0, 0.118), (0.019, 0.088), (0, 0.058), (-0.019, 0.088)], 0.068, "glow", 0.004)]
    p += grip("trouser", "ivory", -0.36)
    p += [lathe([(0.012, -0.405), (0.027, -0.392), (0.031, -0.370), (0.022, -0.345)], "gold", 8), lathe([(0.001, -0.450), (0.010, -0.425), (0.014, -0.400)], "crimson", 6)]
    return p


def cloak():
    """Hanging as if on a peg, open at the front."""
    def S(u, v):
        a = math.radians(24 + 312 * u)
        flare = 0.13 + 0.20 * v ** 0.75
        fold = 1 + (0.09 * v ** 0.7) * math.sin(a * 9) + 0.03 * v * math.sin(a * 4 + 1)
        return (flare * fold * math.sin(a), -flare * 0.72 * fold * math.cos(a), 0.42 - 0.86 * v - 0.03 * math.cos(a))
    p = plate(S, 96, 14, 0.014, "crimson", "gold", 0.011, sides="LRB")
    def inner(u, v):
        x, y, z = S(1 - u, v)
        return (x * 0.94, y * 0.94, z)
    p += plate(inner, 64, 8, 0.004, "plum", None)
    p.append(tube([(0.135 * math.sin(a), -0.100 * math.cos(a), 0.435 - 0.03 * math.cos(a)) for a in np.linspace(0.35, TAU - 0.35, 12)], [0.030] + [0.050] * 10 + [0.030], "crimson", 10, ridges=3, ridge=0.12, twist=0.5))
    for s in (1, -1):
        p.append(lathe([(0.002, 0), (0.040, 0.004), (0.036, 0.018), (0.020, 0.026), (0.002, 0.028)], "gold", 14, loc=(s * 0.078, -0.128, 0.395), rot=(90, 0, 0)))
    p.append(tube([(-0.075, -0.150, 0.390), (0, -0.165, 0.350), (0.075, -0.150, 0.390)], 0.008, "gold", 6))
    p.append(prism([(0, 0.030), (0.020, 0), (0, -0.036), (-0.020, 0)], 0.026, "glow", 0.004, loc=(0, -0.165, 0.342)))
    return p


def mail():
    p = []
    for s in (1, -1):  # drawn in, because no arms fill the gap
        p += [xf(o, (-0.075 * s, 0, -0.045)) for o in pauldron(s)]
    p += armour()
    p.append(lathe([(0.10, 0.93), (0.150, 0.95), (0.142, 1.10), (0.172, 1.28), (0.178, 1.40), (0.120, 1.50), (0.075, 1.51)], "trouser", 24, scale=(1, 0.78, 1)))
    for o in p:
        xf(o, (0, 0, -1.22))
    return p


def lantern():
    p = [lathe([(0.10, -0.24), (0.15, -0.235), (0.15, -0.20), (0.115, -0.18), (0.105, -0.165)], "gold", 8, 0.006),
         lathe([(0.115, 0.13), (0.150, 0.14), (0.145, 0.165), (0.085, 0.225), (0.040, 0.25), (0.034, 0.275)], "gold", 8, 0.006),
         lathe([(0.030, -0.16), (0.066, -0.11), (0.074, -0.04), (0.050, 0.05), (0.014, 0.12)], "glow", 10)]
    p += [tube([(0.108 * math.cos(a), 0.108 * math.sin(a), -0.19), (0.128 * math.cos(a), 0.128 * math.sin(a), -0.03), (0.112 * math.cos(a), 0.112 * math.sin(a), 0.15)], 0.0095, "steel", 6) for a in np.arange(8) * TAU / 8]
    p.append(tube([(0.070 * math.sin(a), 0, 0.325 - 0.070 * math.cos(a)) for a in np.linspace(0.2, TAU - 0.2, 14)], 0.010, "gold", 8))
    return p


def acorn():
    p = [lathe([(0.004, -0.27), (0.020, -0.235), (0.085, -0.17), (0.140, -0.07), (0.150, 0.03), (0.140, 0.07)], "gold", 20)]
    p.append(lathe([(0.150, 0.035), (0.182, 0.050), (0.184, 0.085), (0.150, 0.140), (0.080, 0.180), (0.022, 0.190)], "leather", 20))
    for j, (r, z, n) in enumerate(((0.180, 0.070, 14), (0.166, 0.115, 13), (0.126, 0.156, 10), (0.072, 0.184, 6))):
        for i in range(n):
            a = TAU * (i + 0.5 * (j % 2)) / n
            p.append(lathe([(0.004, 0.022), (0.026, 0.010), (0.034, -0.008), (0.010, -0.020)], "leather", 6, loc=(r * math.cos(a), r * math.sin(a), z)))
    p.append(tube([(0, 0, 0.18), (0.012, 0, 0.23), (0.045, 0, 0.28)], [0.020, 0.015, 0.018], "leather", 7))
    p += [prism([(0, 0.055), (0.030, 0), (0, -0.070), (-0.030, 0)], 0.030, "glow", 0.005, loc=(0.146 * math.sin(a), -0.146 * math.cos(a), -0.045), rot=(0, 0, math.degrees(a))) for a in (0, TAU / 3, -TAU / 3)]
    return p


def leaf():
    half = [(0, -0.20), (0.055, -0.185), (0.15, -0.20), (0.135, -0.13), (0.235, -0.06), (0.170, -0.02), (0.190, 0.10), (0.105, 0.06), (0.080, 0.15), (0.045, 0.14), (0, 0.29)]
    out = half + [(-x, z) for x, z in half[-2:0:-1]]
    p = [prism([(x * 1.10, z * 1.08 - 0.004) for x, z in out], 0.030, "gold", 0.008), prism(out, 0.050, "crimson", 0.010)]
    p.append(tube([(0, -0.025, 0.235), (0.004, -0.030, 0.02), (0, -0.026, -0.19), (0.022, 0, -0.30)], [0.004, 0.011, 0.012, 0.010], "gold", 6))
    for s in (1, -1):
        for a, b in (((0, -0.028, -0.10), (s * 0.150, -0.026, -0.055)), ((0, -0.028, -0.03), (s * 0.125, -0.026, 0.060)), ((0, -0.028, 0.08), (s * 0.055, -0.026, 0.130))):
            p.append(tube([a, tuple((x + y) / 2 for x, y in zip(a, b)), b], [0.008, 0.006, 0.002], "gold", 6))
    p.append(prism([(0, 0.052), (0.034, 0), (0, -0.052), (-0.034, 0)], 0.082, "glow", 0.007, loc=(0, 0, 0.0)))
    return p


def build():
    reset()
    mats()
    kinds = (cleaver, longblade, cloak, mail, lantern, acorn, leaf)
    out = [group(f.__name__, f(), (i * 1.2, 0, 0)) for i, f in enumerate(kinds)]
    for o in out:
        o.data.validate()
        print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), "tris", flush=True)
    return out


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    if prev:
        for i, ob in enumerate(o):
            ob.location = (i * 0.62 - 1.85, 0, -0.55 if i < 2 else 0)
        preview("gear", o, prev, cam=(0.6, -7, 2.2), look=(0, 0, 0.05), fov=36, res=(1500, 620), spp=8)
    else:
        bake("gear", o, 1024, spp=10, emissive=True, margin=0.002, draft=draft)
