"""Cloak, mail and keepsakes as they lie on the ground or show on the gear screen. Blades are in weapons.py.

Everything uses the hero's own paints, so found gear belongs to the same set.
Usage: gear.py [--draft] [--preview=out.png]
"""
from hero import *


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
    kinds = (cloak, mail, lantern, acorn, leaf)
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
            ob.location = (i * 0.72 - 1.4, 0, 0)
        preview("gear", o, prev, cam=(0.6, -7, 2.2), look=(0, 0, 0.05), fov=36, res=(1500, 620), spp=8)
    else:
        bake("gear", o, 1024, spp=10, emissive=True, margin=0.002, draft=draft)
