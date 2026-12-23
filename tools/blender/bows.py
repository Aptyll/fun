"""The Wayfinder's bows by kind and rarity: public/models/bows.glb, and one icon each in public/icons.

Kinds differ in outline: the longbow is one calm curve, the shortbow small with tips that turn forward again, the greatbow as thick as an arm.
Rarity follows weapons.py: plain wood; bronze leaves, one stone and a lit groove; split limbs with stones hung between; a rising sun with wings.
A bow stands along +Z from the middle of the grip and shoots toward -Y. Its highest point is where the string is tied (hold() in craft.ts looks for it).
String and arrows are drawn by the game; only the icons have a string of their own.
Usage: bows.py [--draft] [--preview=out.png] [--icons] [name ...]
"""
import numpy as np

from kit import *
import weapons as W
from weapons import grip, lozenge

# the limb from the grip to the tip: height, and how far behind the grip
SHAPE = {
    "longbow": [(0, 0), (0.16, -0.012), (0.45, -0.018), (0.76, 0.042), (0.93, 0.128), (0.98, 0.235)],
    "shortbow": [(0, 0), (0.13, -0.034), (0.29, -0.070), (0.46, -0.020), (0.58, 0.085), (0.655, 0.175), (0.715, 0.165)],
    "greatbow": [(0, 0), (0.17, -0.020), (0.48, -0.050), (0.80, 0.020), (0.99, 0.125), (1.05, 0.260)],
}
THICK = {"longbow": 1.0, "shortbow": 0.92, "greatbow": 1.55}
RADII = {"longbow": [0.030, 0.032, 0.029, 0.023, 0.018, 0.010], "shortbow": [0.030, 0.034, 0.031, 0.026, 0.020, 0.015, 0.009], "greatbow": [0.027, 0.031, 0.030, 0.024, 0.018, 0.009]}


def mats():
    W.mats()
    paint("wood", dark="#3a2219", mid="#6a4228", light="#98683f", edge="#d2a372", cavity="#180c0a", wear=0.8, wear_r=0.01, bump=0.25, ao_dist=0.06, scale=5, streak=(2, 2, 0.2), rough=0.7)
    paint("ash", dark="#7d6248", mid="#b0926c", light="#d8c096", edge="#fbeecb", cavity="#2c1a18", wear=0.8, wear_r=0.01, bump=0.18, ao_dist=0.06, scale=5, streak=(2, 2, 0.2), rough=0.6)
    paint("dusk", dark="#2c1a22", mid="#4c2f34", light="#74504a", edge="#c08a68", cavity="#120a10", wear=0.8, wear_r=0.01, bump=0.18, ao_dist=0.06, scale=5, streak=(2, 2, 0.2), rough=0.55)


class Curve:
    """Where the limb runs, smoothly, for everything that is fixed to it."""
    def __init__(self, kind):
        pts = SHAPE[kind]
        z, y = [p[0] for p in pts], [p[1] for p in pts]
        self.top, self.k = z[-1], THICK[kind]
        # Catmull-Rom through the points, sampled finely
        self.zs, self.ys = [], []
        for i in range(len(pts) - 1):
            P = [pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]]
            for n in range(12):
                t = n / 12
                c = lambda a: 0.5 * (2 * P[1][a] + (P[2][a] - P[0][a]) * t + (2 * P[0][a] - 5 * P[1][a] + 4 * P[2][a] - P[3][a]) * t * t + (3 * P[1][a] - P[0][a] - 3 * P[2][a] + P[3][a]) * t ** 3)
                self.zs.append(c(0))
                self.ys.append(c(1))
        self.zs.append(z[-1])
        self.ys.append(y[-1])

    def y(self, z):
        return float(np.interp(z, self.zs, self.ys))

    def r(self, kind, z):
        return float(np.interp(z, [p[0] for p in SHAPE[kind]], RADII[kind])) * self.k


def limbs(kind, mat, off=lambda z: 0.0, thin=1.0, z0=0.0, z1=None, wide=1.0, sides=8):
    """Both limbs as one bar (or two, when z0 is above the grip), `off` metres in front of the curve."""
    c = Curve(kind)
    z1 = z1 or c.top
    zs = [z0 + (z1 - z0) * i / 15 for i in range(16)]
    out = []
    for s in (1, -1):
        o = tube([(0, c.y(z) - off(z), s * z) for z in zs], [max(0.006, c.r(kind, z) * thin) for z in zs], mat, sides, subdiv=1)
        out.append(xf(o, scale=(wide, 1, 1)))
    return out


def side(pts, depth, mat, bevel=0.004):
    """A flat piece in the plane of the bow, given as (behind the grip, height), and the same on the lower limb."""
    def one(s):
        q = [(y, s * z) for y, z in pts]
        if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:] + q[:1])) < 0:
            q = q[::-1]
        return prism(q, depth, mat, bevel, 1, rot=(0, 0, 90))
    return [one(1), one(-1)]


def bands(kind, zs, mat, more=1.28, h=0.014):
    c = Curve(kind)
    out = []
    for z in zs:
        r = c.r(kind, z)
        tilt = math.degrees(math.atan2(c.y(z + 0.02) - c.y(z - 0.02), 0.04))
        for s in (1, -1):
            out.append(lathe([(r * 0.8, -h * 1.4), (r * more, -h), (r * more, h), (r * 0.8, h * 1.4)], mat, 10, loc=(0, c.y(z), s * z), rot=(-s * tilt, 0, 0)))
    return out


def tips(kind, mat):
    """Where the string is tied: the highest thing there is."""
    c = Curve(kind)
    return [lathe([(0.001, -0.022), (0.013, -0.012), (0.016, 0), (0.013, 0.012), (0.001, 0.022)], mat, 8, loc=(0, c.y(c.top), s * (c.top + 0.004))) for s in (1, -1)]


def facing(w, h, z, y, depth, mat):
    """A stone on the front of the bow, above and below the grip."""
    return [prism([(0, h), (w, 0), (0, -h), (-w, 0)], depth, mat, 0.003, 1, loc=(0, y, s * z)) for s in (1, -1)]


def handle(kind, mat, band=None):
    k = THICK[kind] ** 0.4
    return grip(mat, 7, -0.115, 0.115, 0.0235 * k, band)


def common(kind):
    """Cut from one branch by someone who needed it: iron bands and cord."""
    c, H = Curve(kind), SHAPE[kind][-1][0]
    p = limbs(kind, "wood") + handle(kind, "leather") + bands(kind, [H * 0.17, H * 0.52], "black") + tips(kind, "iron")
    p += bands(kind, [H * 0.83 + i * 0.016 for i in range(4)], "leather", 1.22, 0.005)
    if kind == "greatbow":  # a second stave bound on in front
        p += limbs(kind, "wood", lambda z: 0.052, 0.62, 0.15, 0.62) + bands(kind, [0.30, 0.42], "black", 1.6, 0.020)
    if kind == "shortbow":  # horn at the bend
        p += side([(c.y(0.20) - 0.02, 0.17), (c.y(0.29) - 0.060, 0.27), (c.y(0.38) - 0.02, 0.40), (c.y(0.29), 0.29)], 0.030, "black")
    return p


def leaves(kind, zs, L, mat, depth=0.022):
    """Leaves growing out in front of the limbs."""
    c, out = Curve(kind), []
    for z in zs:
        a, b = c.y(z), c.y(z + L)
        out += side([(a - 0.012, z), (a - 0.050 * c.k, z + L * 0.36), (b - 0.052 * c.k, z + L * 0.72), (b - 0.030 * c.k, z + L * 1.12), (b - 0.010, z + L * 0.78), (c.y(z + L * 0.4) - 0.008, z + L * 0.4)], depth, mat, 0.005)
    return out


def groove(kind, z0, z1, w, mat="glow"):
    """Light in both flanks of the limbs."""
    c, n = Curve(kind), 7
    zs = [z0 + (z1 - z0) * i / (n - 1) for i in range(n)]
    e = [math.sin(math.pi * (0.12 + 0.76 * i / (n - 1))) for i in range(n)]
    front, back = [(c.y(z) - w * k, z) for z, k in zip(zs, e)], [(c.y(z) + w * k, z) for z, k in zip(zs, e)]
    return side(front + back[::-1], 2.12 * max(c.r(kind, z0), c.r(kind, z1)), mat, 0.002)


def magic(kind):
    """Steamed and bent with care; bronze leaves along it, one lit groove and an amber stone."""
    H = SHAPE[kind][-1][0]
    p = limbs(kind, "wood") + handle(kind, "blue", "bronze") + bands(kind, [0.145, H * 0.44, H * 0.80], "bronze") + tips(kind, "core")
    p += leaves(kind, [H * 0.20, H * 0.31] + ([H * 0.50] if kind != "shortbow" else []), H * 0.13, "bronze")
    p += groove(kind, H * 0.50, H * 0.74, 0.009)
    c = Curve(kind)
    p += facing(0.028, 0.044, 0.178, c.y(0.178) - 0.020 * c.k, 0.040, "bronze") + facing(0.016, 0.028, 0.178, c.y(0.178) - 0.026 * c.k, 0.046, "core")
    return p


def rare(kind):
    """The limbs part and meet again, with stones hung in the gap; gilt thorns, violet grip."""
    c, H = Curve(kind), SHAPE[kind][-1][0]
    a, b = H * 0.17, H * 0.70
    gap = lambda z: (0.062 if kind != "greatbow" else 0.088) * max(0.0, math.sin(math.pi * min(1, max(0, (z - a) / (b - a))))) ** 0.7
    p = limbs(kind, "ash", thin=0.86) + limbs(kind, "ash", gap, 0.62, a, b) + handle(kind, "violet", "gold") + bands(kind, [0.142, H * 0.72, H * 0.88], "gold") + tips(kind, "core")
    for f in (0.31, 0.44, 0.57):
        z = H * f
        y = c.y(z) - gap(z) * 0.5
        w, h = gap(z) * 0.30, 0.036 if kind != "shortbow" else 0.027
        p += side([(y - w, z), (y, z + h), (y + w, z), (y, z - h)], 0.030, "core", 0.003)
        p += side([(c.y(z), z - 0.006), (c.y(z), z + 0.006), (c.y(z) - gap(z), z + 0.006), (c.y(z) - gap(z), z - 0.006)], 0.014, "gold", 0.002)
    for f in (0.36, 0.56):  # thorns curve toward the tips
        z = H * f
        y = c.y(z) - gap(z) - 0.008
        p += side([(y, z - 0.026), (y - 0.034, z + 0.024), (y - 0.044, z + 0.084), (y - 0.016, z + 0.046), (y + 0.004, z + 0.038)], 0.022, "gold", 0.004)
    y = c.y(H * 0.80)
    p += side([(y + 0.004, H * 0.76), (y - 0.046, H * 0.80), (y - 0.070, H * 0.88), (y - 0.026, H * 0.85), (c.y(H * 0.87), H * 0.87)], 0.022, "gold", 0.004)
    p += facing(0.034, 0.052, 0.176, c.y(0.176) - 0.016 * c.k, 0.040, "gold") + facing(0.018, 0.030, 0.176, c.y(0.176) - 0.024 * c.k, 0.050, "core")
    return p


def legendary(kind):
    """Dawn in the hand: a burning seam down dark limbs, wings of gilt and pale steel over the fist, a small sun before it."""
    c, H = Curve(kind), SHAPE[kind][-1][0]
    p = limbs(kind, "dusk") + handle(kind, "crimson", "gold") + tips(kind, "core") + bands(kind, [H * 0.62, H * 0.90], "gold")
    p += groove(kind, H * 0.24, H * 0.58, 0.012, "core") + groove(kind, H * 0.66, H * 0.87, 0.008, "core")
    big = 0.80 if kind == "shortbow" else 1.0 if kind == "longbow" else 1.18
    y0 = lambda z: c.y(z * big) - 0.006
    # three feathers on each limb, the longest nearest the string, sweeping toward the tips
    for z, out, L, mat, d in ((0.145, 0.150, 0.215, "gold", 0.020), (0.185, 0.118, 0.300, "pale", 0.027), (0.235, 0.080, 0.370, "gold", 0.034)):
        a = y0(z)
        e = c.y(min(H * 0.9, (z + L) * big))
        p += side([(a, z * big), (a - out * 0.62 * big, (z + L * 0.20) * big), (a - out * big, (z + L * 0.55) * big), (e - out * 0.72 * big, (z + L) * big), (a - out * 0.62 * big, (z + L * 0.62) * big), (c.y((z + L * 0.42) * big) - 0.004, (z + L * 0.42) * big)], d, mat, 0.005)
    # flames run on along the back of the limbs
    for f in (0.68, 0.78):
        z = H * f
        p += side([(c.y(z) - 0.008, z), (c.y(z) - 0.052, z + 0.052), (c.y(z + 0.09) - 0.034, z + 0.112), (c.y(z + 0.06) - 0.004, z + 0.060)], 0.020, "gold", 0.004)
    sun = W.sun(0, 0.62 * big, skip=())
    turn = Matrix.Translation(Vector((0, -0.062 * c.k ** 0.5, 0)))
    for o in sun:
        o.data.transform(turn)
    return p + sun


BOWS = {f"{k}-{r}": (lambda k=k, r=r: globals()[r](k)) for k in SHAPE for r in ("common", "magic", "rare", "legendary")}


def string(kind):
    c = Curve(kind)
    return tube([(0, c.y(c.top), c.top), (0, c.y(c.top) + 0.001, 0), (0, c.y(c.top), -c.top)], [0.007, 0.007, 0.007], "core", 6, subdiv=1)


def slant(ob):
    """Turned flat to the viewer, corner to corner, the string below."""
    return Matrix.Rotation(math.radians(38), 4, "Y") @ Matrix.Rotation(math.radians(-62), 4, "Z") @ Matrix.Diagonal((1.5, 1.35, 1, 1))


if __name__ == "__main__":
    draft, prev = args()
    names = [a for a in sys.argv[1:] if not a.startswith("--")]
    reset()
    mats()
    icons = "--icons" in sys.argv
    objs = [group(n, f() + ([string(n.split("-")[0])] if icons or prev else []), (3 * i, 0, 0)) for i, (n, f) in enumerate(BOWS.items()) if not names or n in names]
    for o in objs:
        o.data.validate()
        print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), "tris", flush=True)
    if prev:
        n = len(objs)
        for i, o in enumerate(objs):
            o.rotation_euler = (0, 0, math.radians(-68))
            o.location = ((i - (n - 1) / 2) * 0.62, 0, 1.06)
        preview("bows", objs, prev, cam=(0, -8, 2.2), look=(0, 0, 1.06), fov=4.6 * n + 1 if n > 1 else 17, res=(170 * n, 560), spp=8)
    elif icons:
        W.icons(objs, slant)
    elif names:
        sys.exit("The atlas holds every bow: bake without names.")
    else:
        bake("bows", objs, 1536, spp=10, emissive=True, margin=0.003, draft=draft)
