"""Things the quests of the four later maps need: the ice on Bellfrost's bell, the lost travellers, Moonwater's sluices,
Golden Reach's launch and Glasswood's lamp glass. One small kit, fetched just after play starts on a map that uses it.

Each part turns around its own origin, noted where it is made. Faces -Y, metres, feet or base on z = 0.
Pieces marked LIT glow, and the game sets how strongly.
"""
import random

from kit import *
from enemies import aim, ball, sheet


def mats():
    paint("cloak", dark="#5b4a52", mid="#8a6f6c", light="#b79a8a", edge="#e2c8ac", cavity="#2a1f2c", wear=0.4, wear_r=0.03, bump=0.35,
          ao_dist=0.35, scale=2.0, streak=(1.4, 1.4, 0.35), rough=0.95)
    paint("scarf", dark="#7c3a22", mid="#bf6a30", light="#eaa04c", edge="#ffd694", cavity="#3a1c1e", wear=0.35, wear_r=0.02, bump=0.35,
          ao_dist=0.2, scale=3, streak=(1.5, 1.5, 0.4), rough=0.92)
    paint("dark", dark="#1a141c", mid="#241b24", light="#30242c", wear=0, bump=0, rough=0.95)
    paint("skin", dark="#a8745a", mid="#d09a78", light="#ecc09a", edge="#ffe0be", cavity="#5a3430", wear=0.2, wear_r=0.02, bump=0.08, ao_dist=0.12, scale=3, rough=0.7)
    paint("leather", dark="#4e3228", mid="#7d5238", light="#ab7a50", edge="#dcae7c", cavity="#251620", wear=0.7, wear_r=0.015, bump=0.25, ao_dist=0.15, scale=3, rough=0.75)
    paint("iron", dark="#25232c", mid="#3d3a44", light="#5b5660", edge="#a59a98", cavity="#120e18", wear=0.7, wear_r=0.02, bump=0.15,
          ao_dist=0.25, scale=1.8, rough=0.5, metal=0.7, chips=0.5, chip_col="#7a4a34", runs=0.4, run_col="#6b3a26")
    paint("red", dark="#6a2a2e", mid="#a63f38", light="#cc6c56", edge="#f0bd98", cavity="#2c1020", wear=0.85, wear_r=0.025, bump=0.12,
          ao_dist=0.25, scale=1.8, rough=0.52, metal=0.12, chips=0.9, chip_col="#3a3238", chip_metal=0.55, scratches=0.4, runs=0.5, run_col="#451a1c")
    paint("brass", dark="#6b4420", mid="#b27a35", light="#e2b25c", edge="#ffe3a0", cavity="#2c1420", wear=0.8, wear_r=0.015, bump=0.12,
          ao_dist=0.2, scale=2.4, rough=0.4, metal=0.85, runs=0.45, run_col="#3f7f74")
    paint("stone", dark="#5a6168", mid="#828b8e", light="#aab3b0", edge="#d6dccf", cavity="#272d38", top="#5f7f5a", wear=0.8, wear_r=0.035,
          bump=0.5, ao_dist=0.4, cracks=0.6, rough=0.88, strokes=0.7, pits=0.6, island=0.16, chips=0.4, chip_col="#98a09c", lichen=0.4)
    wood = dict(cavity="#24161c", rough=0.86, streak=(0.22, 1.0, 1.0), island=0.34, strokes=0.25, pits=0.3)
    paint("wood", dark="#4d3029", mid="#80553d", light="#b48560", edge="#e6c292", wear=0.7, wear_r=0.02, bump=0.45, ao_dist=0.35, scale=1.8, cracks=0.4, **wood)
    paint("teal", dark="#14484f", mid="#237a7c", light="#5cb3a6", edge="#e8d8a8", wear=0.8, wear_r=0.02, bump=0.3, ao_dist=0.35, scale=1.8,
          chips=0.8, chip_col="#8a5c42", scratches=0.4, **wood)
    paint("cream", dark="#a58c72", mid="#d6bf9a", light="#f2e4c4", edge="#fff6de", wear=0.6, wear_r=0.015, bump=0.2, ao_dist=0.3, scale=2.0,
          chips=0.5, chip_col="#8a5c42", cavity="#4a3038")
    paint("rope", dark="#7a5c3c", mid="#b08a58", light="#dcbc84", cavity="#3a2622", wear=0.3, wear_r=0.02, bump=0.5, ao_dist=0.15, scale=4, streak=(1, 1, 3))
    paint("ice", dark="#5fa3b8", mid="#9ccfdc", light="#d8f0f4", edge="#ffffff", cavity="#2f6f8c", wear=0.8, wear_r=0.03, bump=0.25, ao_dist=0.4, scale=1.2, rough=0.2)
    paint("glass", dark="#7fc8c4", mid="#a8e4dc", light="#e0fbf4", edge="#ffffff", cavity="#3a8a90", wear=0.9, wear_r=0.02, bump=0.08, ao_dist=0.3, scale=1.4,
          rough=0.12, emit="#8fe8dc")
    paint("flame", dark="#ffa040", mid="#ffb658", light="#ffe0a0", emit="#ff9a34", bump=0, wear=0, rough=0.4)


# --------------------------------------------------------------- Bellfrost

BELL = [(0.90, -0.5), (0.95, -1.0), (1.02, -1.5), (1.20, -2.0), (1.48, -2.42), (1.66, -2.74)]


def bell_ice(k):
    """A third of the crust over the bell. Origin at the bell's crown, like the bell itself, so it swings along until it breaks off."""
    r, p = random.Random(40 + k), []
    for i in range(15):
        a = math.radians(k * 120 + r.uniform(-58, 58))
        t = r.random() ** 0.8 * (len(BELL) - 1.001)
        (r0, z0), (r1, z1) = BELL[int(t)], BELL[int(t) + 1]
        f = t - int(t)
        rad, z, s = r0 + (r1 - r0) * f, z0 + (z1 - z0) * f, r.uniform(0.42, 0.78)
        o = chisel((s, 0.34, s * r.uniform(0.9, 1.5)), "ice", 200 + k * 40 + i, 9, bevel=0.03, loc=(0, 0, -s * 0.5))
        p.append(xf(o, (rad * math.sin(a), -rad * math.cos(a), z), (r.uniform(-14, 4), r.uniform(-14, 14), math.degrees(a))))
    for i in range(9):  # icicles from the lip
        a, L = math.radians(k * 120 - 54 + i * 13.5 + r.uniform(-4, 4)), r.uniform(0.35, 1.0)
        p.append(tube([(1.60 * math.sin(a), -1.60 * math.cos(a), -2.66), (1.61 * math.sin(a), -1.61 * math.cos(a), -2.75 - L * 0.5), (1.61 * math.sin(a), -1.61 * math.cos(a), -2.75 - L)],
                      [0.10, 0.055, 0.008], "ice", 7, subdiv=3, wobble=0.3, seed=i))
    return p


def walker(seed, tall, wide):
    """A traveller bundled against the snow. The left hand is hidden in the cloak, the right one holds a lantern out in front."""
    r = random.Random(seed)
    H, W = tall, wide
    folds = [r.uniform(0, TAU) for _ in range(3)]

    def cloak(u, v):
        a, z = u * TAU, (1 - v) * (H - 0.42) + 0.06
        rad = W * (0.44 + 0.62 * v ** 1.25) * (1 + 0.075 * v * math.sin(7 * a + folds[0]) + 0.05 * v * math.sin(11 * a + folds[1]))
        return Vector((rad * math.sin(a), -rad * 0.86 * math.cos(a) + 0.05 * v, z + 0.03 * math.sin(5 * a + folds[2]) * v))
    p = [sheet(cloak, 48, 14, "cloak", 0.035, True)]
    p.append(ball((0, 0, H - 0.42), (W * 0.52, W * 0.46, 0.13), "cloak"))
    # short cape over the shoulders
    p.append(sheet(lambda u, v: Vector((W * (0.42 + 0.36 * v) * math.sin(u * TAU), -W * (0.40 + 0.32 * v) * math.cos(u * TAU), H - 0.36 - 0.26 * v + 0.02 * math.sin(u * TAU * 6 + 1))), 40, 6, "cloak", 0.03, True))
    # hood with a face in shadow
    c = Vector((0, -0.02, H - 0.13))
    p.append(ball(c + Vector((0, 0.035, 0.0)), (0.205, 0.215, 0.215), "cloak", sides=24))
    p.append(aim(arc(0.125, 0.195, -0.03, 0.05, 0, 360, "cloak", 22, 0.02, 0.02), c + Vector((0, -0.150, -0.01)), (0, -1, -0.12)))
    p.append(ball(c + Vector((0, -0.125, -0.012)), (0.128, 0.06, 0.128), "dark"))
    p.append(ball(c + Vector((0, -0.150, -0.03)), (0.088, 0.055, 0.095), "skin"))
    p.append(ball(c + Vector((0, -0.208, -0.035)), 0.020, "skin", sides=10))
    for s in (-1, 1):
        p.append(ball(c + Vector((s * 0.034, -0.200, -0.006)), (0.012, 0.010, 0.016), "dark", sides=8))
    ring = [Vector((0.20 * math.cos(a), -0.02 + 0.19 * math.sin(a), H - 0.315 + 0.015 * math.sin(a * 3))) for a in [TAU * k / 12 for k in range(13)]]
    p.append(tube(ring, 0.072, "scarf", 12, ridges=6, ridge=0.12, twist=0.5))
    p.append(tube([(0.10, -0.20, H - 0.34), (0.13, -0.30, H - 0.50), (0.12, -0.34, H - 0.70)], [0.05, 0.06, 0.068], "scarf", 10, ridges=6, ridge=0.12))
    # arm holding the lantern out, and boots under the hem
    p.append(tube([(-0.20, -0.06, H - 0.42), (-0.33, -0.18, H - 0.56), (-0.32, -0.36, H - 0.52)], [0.10, 0.09, 0.075], "cloak", 12))
    p.append(ball((-0.32, -0.41, H - 0.515), 0.058, "leather"))
    for s in (-1, 1):
        p.append(ball((s * 0.12, -0.10, 0.07), (0.085, 0.15, 0.075), "leather"))
    # a pack and bedroll on the back
    p.append(box((0.36, 0.22, 0.40), "leather", 0.05, 3, 0.9, loc=(0, 0.30, H - 0.84), rot=(-6, 0, 0)))
    p.append(xf(cyl(0.085, 0.50, "scarf", 16, 0.02), (-0.25, 0.30, H - 0.36), (0, 90, 0)))
    return p


def walker_lamp():
    """Hand lantern. Origin at the ring it hangs from."""
    q = [tube([(0, 0, 0), (0, 0, -0.07)], 0.010, "iron", 6, subdiv=1), lathe([(0.02, -0.06), (0.04, -0.08), (0.105, -0.13), (0.11, -0.145), (0.02, -0.145)], "iron", 8, 0.006),
         lathe([(0.02, -0.33), (0.09, -0.33), (0.10, -0.315), (0.09, -0.295), (0.02, -0.295)], "iron", 8, 0.006)]
    for i in range(4):
        a = TAU * (i + 0.5) / 4
        q.append(tube([(0.085 * math.cos(a), 0.085 * math.sin(a), -0.30), (0.09 * math.cos(a), 0.09 * math.sin(a), -0.14)], 0.009, "iron", 6, subdiv=1))
    return q


def walker_glass():
    """LIT. Same origin as the lantern."""
    return [cyl(0.068, 0.155, "flame", 8, 0.012, loc=(0, 0, -0.30))]


# --------------------------------------------------------------- Moonwater Gardens

def sluice():
    """Stone piers with an iron frame. The gate slides in the slot between them; the wheel sits on the front."""
    p = []
    for s in (-1, 1):
        p.append(chisel((0.46, 0.62, 1.15), "stone", 60 + s, 8, depth=(0.84, 0.97), bevel=0.05, nicks=10, loc=(s * 0.98, 0, -0.45)))
        p.append(chisel((0.58, 0.72, 0.22), "stone", 70 + s, 6, depth=(0.86, 0.97), bevel=0.05, nicks=8, loc=(s * 0.98, 0, 0.66)))
        p.append(box((0.13, 0.18, 1.15), "iron", 0.02, loc=(s * 0.86, 0, 0.80)))
        for z in (1.0, 1.72):
            p.append(aim(cyl(0.045, 0.03, "brass", 8, 0.01), (s * 0.86, -0.09, z), (0, -1, 0)))
    p.append(box((2.02, 0.24, 0.17), "iron", 0.03, loc=(0, 0, 1.88)))
    p.append(box((1.5, 0.28, 0.06), "red", 0.015, loc=(0, 0, 2.05)))
    p.append(cyl(0.15, 0.16, "brass", 14, 0.02, loc=(0, 0, 2.08)))
    # gearbox the wheel turns
    p.append(box((0.42, 0.26, 0.46), "red", 0.04, 3, loc=(0, -0.10, 1.38)))
    p.append(aim(cyl(0.15, 0.06, "brass", 16, 0.015), (0, -0.23, 1.61), (0, -1, 0)))
    p.append(aim(cyl(0.055, 0.22, "iron", 12, 0.01), (0, -0.24, 1.61), (0, -1, 0)))
    for x, z in ((-0.17, 1.43), (0.17, 1.43), (-0.17, 1.79), (0.17, 1.79)):
        p.append(aim(cyl(0.022, 0.02, "brass", 8, 0.005), (x, -0.23, z), (0, -1, 0)))
    return p


def sluice_gate():
    """Boards bound in iron, with the screw that lifts them. Origin at the closed gate's lower edge."""
    p = [box((0.36, 0.09, 1.12 - 0.05 * (k % 2)), "wood", 0.012, loc=((k - 1.5) * 0.37, 0, 0)) for k in range(4)]
    for z in (0.18, 0.82):
        p.append(box((1.52, 0.14, 0.11), "iron", 0.015, loc=(0, 0, z)))
        for k in range(4):
            p.append(aim(cyl(0.028, 0.02, "brass", 8, 0.006), ((k - 1.5) * 0.37, -0.07, z + 0.055), (0, -1, 0)))
    p.append(cyl(0.05, 1.30, "brass", 10, 0.01, loc=(0, 0, 1.0)))
    for k in range(14):
        p.append(cyl(0.064, 0.035, "brass", 10, 0.008, loc=(0, 0, 1.16 + k * 0.08)))
    return p


def sluice_wheel():
    """Origin at the hub, which sits 1.61 up and 0.46 in front of the frame. Turns around Y."""
    R = 0.52
    p = [xf(arc(R - 0.055, R + 0.045, -0.045, 0.045, 0, 360, "red", 36, 0.015, 0.015), (0, 0, 0), (90, 0, 0)), aim(cyl(0.11, 0.12, "brass", 14, 0.02), (0, 0.05, 0), (0, -1, 0))]
    for k in range(5):
        a = TAU * k / 5 + 0.3
        d = Vector((math.cos(a), 0, math.sin(a)))
        p.append(tube([d * 0.07, d * 0.28 + Vector((0, -0.03, 0)), d * (R - 0.03)], [0.045, 0.032, 0.04], "red", 8, subdiv=3))
    a = 0.3 + TAU / 10
    p.append(aim(cyl(0.035, 0.17, "wood", 10, 0.012), (R * math.cos(a), -0.03, R * math.sin(a)), (0, -1, 0)))
    return p


# --------------------------------------------------------------- Golden Reach

LB = 3.7  # length of the launch


def hull(t, a, s, out=0.0):
    """t from stern to bow, a from rail (0) to keel (1)."""
    x = (t - 0.5) * LB
    half = 0.74 * (1 - max(0, (t - 0.42) / 0.60) ** 2.3) * (0.80 + 0.20 * min(1, t / 0.3)) + 0.012
    top, keel = 0.86 + 0.42 * max(0, t - 0.55) ** 1.6 * 2.2 + 0.10 * (1 - t) ** 3, 0.10 + 0.62 * max(0, t - 0.72) ** 1.5 * 6.0
    th = a * math.pi / 2
    y = (half + out) * max(math.cos(th), 0) ** 0.55
    return Vector((x + max(0, t - 0.7) * (1 - a) * 0.9, s * y, top - (top - min(keel, top - 0.05)) * math.sin(th) ** 1.1 - out * a))


def launch():
    """The ship's launch, bow towards +X. Fan, sail and lamp are separate."""
    p = []
    rows = 6
    for s in (-1, 1):
        for i in range(rows):  # overlapping planks
            a0, a1 = i / rows, (i + 1.18) / rows
            col = "cream" if i == 1 else "teal" if i < 4 else "wood"
            p.append(sheet(lambda u, v, a0=a0, a1=a1, s=s: hull(u, min(1, a0 + (a1 - a0) * v), s, 0.022 * (v)), 22, 2, col, 0.035))
        p.append(tube([hull(t / 10, 0, s) + Vector((0, 0, 0.02)) for t in range(11)], 0.045, "wood", 8, subdiv=3))
        for t in (0.22, 0.46, 0.68):
            p.append(xf(tube([(0, 0, 0), (0, 0, 0.13)], 0.022, "brass", 8, subdiv=1), hull(t, 0, s)))
            p.append(ball(hull(t, 0, s) + Vector((0, 0, 0.14)), 0.035, "brass", sides=10))
        p.append(tube([hull(t, 0, s) + Vector((0, 0, h)) for t, h in ((0.22, 0.12), (0.34, 0.06), (0.46, 0.12), (0.57, 0.06), (0.68, 0.12))], 0.014, "rope", 6, subdiv=4))
    p.append(tube([hull(0.0, 1, 0), hull(0.4, 1, 0), hull(0.78, 1, 0), hull(0.92, 0.9, 0), hull(1.0, 0.45, 0), hull(1.0, 0, 0) + Vector((0.06, 0, 0.16))], [0.05, 0.055, 0.055, 0.05, 0.05, 0.06], "wood", 10, subdiv=5))
    # deck boards, thwarts and transom
    for k in range(5):
        y = (k - 2) * 0.215
        L = 2.7 - abs(k - 2) * 0.34
        p.append(box((L, 0.20, 0.035), "wood", 0.008, loc=(-0.38 + (2.7 - L) * -0.12, y, 0.40)))
    for x, w in ((-0.95, 1.22), (0.55, 1.28)):
        p.append(box((0.30, w, 0.055), "wood", 0.012, loc=(x, 0, 0.66)))
    p.append(xf(prism([(-0.58, 0), (0.58, 0), (0.55, -0.52), (0.30, -0.74), (-0.30, -0.74), (-0.55, -0.52)], 0.07, "teal", 0.015), (-LB / 2 + 0.03, 0, 0.93), (0, 0, 90)))
    # mast, fan mount at the stern, lamp post at the bow
    p.append(tube([(0.12, 0, 0.36), (0.12, 0, 2.5)], [0.055, 0.035], "wood", 10, subdiv=1))
    p.append(cyl(0.09, 0.10, "brass", 12, 0.015, loc=(0.12, 0, 0.42)))
    p.append(tube([(-1.80, 0, 0.62), (-2.05, 0, 0.72), (-2.12, 0, 0.98)], 0.055, "iron", 10, subdiv=4))
    for s in (-1, 1):
        p.append(tube([(-1.82, s * 0.40, 0.86), (-2.04, s * 0.20, 0.96), (-2.12, 0, 1.0)], 0.026, "iron", 8, subdiv=4))
    p.append(xf(cyl(0.10, 0.16, "brass", 14, 0.02), (-2.04, 0, 1.02), (0, -90, 0)))
    p.append(tube([(1.72, 0, 1.30), (1.86, 0, 1.62), (2.05, 0, 1.74), (2.18, 0, 1.66)], 0.024, "iron", 8, subdiv=5))
    p.append(xf(tube([(0, 0, 0), (0.25, 0.08, 0.02), (0.1, 0.30, 0.03), (-0.2, 0.22, 0.04), (-0.1, -0.05, 0.05), (0.2, 0, 0.06)], 0.03, "rope", 8, subdiv=5), (-0.45, -0.18, 0.46)))
    return p


def trestle():
    """What the launch rests on ashore."""
    p = []
    for x in (-0.95, 0.85):
        for s in (-1, 1):
            p.append(tube([(x, s * 0.62, 0), (x, s * 0.14, 0.42)], 0.05, "wood", 8, subdiv=1))
        p.append(box((0.10, 1.05, 0.09), "wood", 0.015, loc=(x, 0, 0.20)))
    return p


def fan():
    """Origin at the hub, turns around X, 0.62 across the blades' radius."""
    p = [xf(arc(0.60, 0.68, -0.07, 0.07, 0, 360, "red", 32, 0.015, 0.012), (0, 0, 0), (0, 90, 0)), aim(lathe([(0.02, -0.10), (0.11, -0.08), (0.12, 0.02), (0.07, 0.12), (0.01, 0.15)], "brass", 14), (0, 0, 0), (-1, 0, 0))]
    for k in range(4):
        a = TAU * k / 4 + 0.4

        def blade(u, v, a=a):
            r, w = 0.08 + 0.53 * v, (u - 0.5) * (0.12 + 0.24 * math.sin(math.pi * min(1, 0.18 + v * 0.72)))
            pit = math.radians(52 - 24 * v)
            t, x = w * math.cos(pit), w * math.sin(pit)
            return Vector((x, r * math.cos(a) - t * math.sin(a), r * math.sin(a) + t * math.cos(a)))
        p.append(sheet(blade, 6, 8, "brass" if k % 2 else "cream", 0.022))
    return p


def sail():
    """Set sail on its two spars. Origin at the foot of the mast's sail, 0.62 above the deck line; hangs in the XZ plane."""
    H, L = 1.55, 1.45

    def f(u, v):
        w = L * (1 - v) * u
        return Vector((-w - 0.05, 0.24 * math.sin(math.pi * u) * math.sin(math.pi * min(1, v + 0.14)), H * v + 0.10 * u * (1 - v)))
    n, p = 6, []
    for i in range(n):  # sewn stripes
        p.append(sheet(lambda u, v, i=i: f((i + u) / n, v * 0.985), 3, 16, "teal" if i % 3 == 0 else "cream", 0.016))
    p.append(tube([(0.06, 0, -0.02), (-L - 0.12, 0, 0.09)], 0.030, "wood", 8, subdiv=1))
    for k in range(5):
        z = 0.1 + k * 0.32
        p.append(arc(0.052, 0.072, 0, 0.03, 0, 360, "rope", 10, 0.004, 0.004, loc=(0, 0, z)))
    return p


def launch_lamp():
    """Bow lantern frame. Origin at its ring."""
    return [xf(o, scale=1.5) for o in walker_lamp()]


def launch_glass():
    """LIT."""
    return [xf(o, scale=1.5) for o in walker_glass()]


# --------------------------------------------------------------- Glasswood

def stand():
    """Iron foot and fork for a piece of lamp glass."""
    p = [chisel((0.95, 0.90, 0.26), "stone", 91, 9, depth=(0.84, 0.96), bevel=0.05, nicks=10, loc=(0, 0, -0.10)), cyl(0.30, 0.10, "iron", 20, 0.02, loc=(0, 0, 0.14)),
         cyl(0.23, 0.05, "brass", 20, 0.012, loc=(0, 0, 0.23)), tube([(0, 0, 0.2), (0, 0, 0.62)], [0.085, 0.06], "iron", 12, subdiv=1), ball((0, 0, 0.42), 0.095, "brass")]
    return p


def lens():
    """A slab of clear crystal in a ring. Origin at its foot on the stand's axis. Light leaves it towards -Y, where the brass horn points."""
    z = 1.36
    p = [cyl(0.12, 0.09, "brass", 14, 0.02, loc=(0, 0, 0.60))]
    for s in (-1, 1):
        p.append(tube([(0, 0, 0.66), (s * 0.34, 0, 0.74), (s * 0.60, 0, 1.02), (s * 0.66, 0, z)], [0.055, 0.050, 0.045, 0.05], "iron", 10, subdiv=5))
        p.append(aim(cyl(0.075, 0.09, "brass", 12, 0.015), (s * 0.60, 0, z), (s, 0, 0)))
    p.append(xf(arc(0.52, 0.60, -0.06, 0.06, 0, 360, "brass", 40, 0.015, 0.015), (0, 0, z), (90, 0, 0)))
    for k in range(3):  # prongs that show where the light goes
        a = math.radians(90 + k * 120)
        o = Vector((0.56 * math.cos(a), -0.05, z + 0.56 * math.sin(a)))
        p.append(tube([o, o + Vector((-0.10 * math.cos(a), -0.26, -0.10 * math.sin(a))), o + Vector((-0.30 * math.cos(a), -0.42, -0.30 * math.sin(a)))], [0.032, 0.026, 0.012], "brass", 8, subdiv=4))
    return p


def lens_glass():
    """LIT. Cut like a gem, same origin as the lens."""
    o = lathe([(0.10, -0.17), (0.30, -0.13), (0.48, -0.03), (0.48, 0.03), (0.30, 0.13), (0.10, 0.17)], "glass", 8, 0.012)
    for poly in o.data.polygons:
        poly.use_smooth = False
    return [xf(o, (0, 0, 1.36), (90, 0, 0))]


PARTS = {
    "bell_ice0": lambda: bell_ice(0), "bell_ice1": lambda: bell_ice(1), "bell_ice2": lambda: bell_ice(2),
    "walker0": lambda: walker(1, 1.62, 0.44), "walker1": lambda: walker(2, 1.40, 0.46), "walker2": lambda: walker(3, 1.02, 0.36), "walker_lamp": walker_lamp, "walker_glass": walker_glass,
    "sluice": sluice, "sluice_gate": sluice_gate, "sluice_wheel": sluice_wheel,
    "launch": launch, "trestle": trestle, "fan": fan, "sail": sail, "launch_lamp": launch_lamp, "launch_glass": launch_glass,
    "stand": stand, "lens": lens, "lens_glass": lens_glass,
}


# Seen from 30 m away these keep their shape with fewer triangles, and Moonwater has few to spare.
KEEP = {"sluice": 0.55, "sluice_gate": 0.5, "sluice_wheel": 0.4, "launch": 0.7, "fan": 0.6, "sail": 0.45, "walker0": 0.7, "walker1": 0.7, "walker2": 0.7}


def thin(ob, keep):
    import bpy
    ob.modifiers.new("d", "DECIMATE").ratio = keep
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier="d")
    return ob


def build(at=None):
    reset()
    mats()
    out = []
    for i, (n, make) in enumerate(PARTS.items()):
        ob = group(n, make(), at[n] if at and n in at else (i * 4.4, 0, 0))
        out.append(thin(ob, KEEP[n]) if n in KEEP else ob)
    return out


if __name__ == "__main__":
    draft, prev = args()
    if prev:  # everything put together, as the game shows it
        W = -9.5
        objs = build({
            "walker0": (W, 0, 0), "walker1": (W + 1.3, 0, 0), "walker2": (W + 2.5, 0, 0), "walker_lamp": (W - 0.32, -0.41, 1.10), "walker_glass": (W - 0.32, -0.41, 1.10),
            "sluice": (-4.6, 0, 0), "sluice_gate": (-4.6, 0, 0.1), "sluice_wheel": (-4.6, -0.46, 1.61),
            "launch": (0, 0, 0.32), "trestle": (0, 0, 0), "fan": (-2.24, 0, 1.34), "sail": (0.12, 0, 1.30), "launch_lamp": (2.18, 0, 1.98), "launch_glass": (2.18, 0, 1.98),
            "stand": (4.6, 0, 0), "lens": (4.6, 0, 0), "lens_glass": (4.6, 0, 0), "bell_ice0": (8.4, 0, 3.6), "bell_ice1": (8.4, 0, 3.6), "bell_ice2": (8.4, 0, 3.6),
        })
        preview("errands", objs, prev, cam=(-1, -15, 11), look=(-0.6, 0, 1.0), fov=68, res=(1600, 620), spp=10)
    else:
        bake("errands", build(), 2048, spp=8, emissive=True, draft=draft)
