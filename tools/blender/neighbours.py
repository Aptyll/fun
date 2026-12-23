"""The neighbours of Hearthwick, who come home along the rope. Usage: neighbours.py hale|nib|moss|wenna|bean|thistle [as nell.py]

Hale builds: he bends the ribs of houses, and people hang their lanterns on the frame he carries on his back. Nib measures and sews, and corrects Hale. Moss keeps the Warm
Kettle and hums, badly. Wenna keeps what others leave with her; Bean is her youngest. Thistle is old, complains about everything, and counts heads at every supper.
Each has one body shape nobody else has: tall, tiny, round, soft, small and round, bent.
"""
from heads import FACES, SKIN, WHO
from keepers import coil, straw
from wardrobe import *


def paints():
    straw()
    stuff("shirt", "#41586a", "#627e90", "#8fa8b4", "#c4d6da", "#22303e")
    stuff("rust", "#7e4a34", "#a46a4c", "#c8967a", "#e8c4a4", "#40241e")
    stuff("olive", "#464a3e", "#626858", "#888e78", "#b8bca2", "#25282a")
    stuff("denim", "#3a4c62", "#566e86", "#8098ac", "#b8cad6", "#1e2a3c")
    stuff("berry", "#7a3830", "#a4564a", "#c88472", "#e8b8a4", "#3a1c1e", bump=0.10, wear=0.35)
    stuff("moss", "#48543a", "#66754f", "#8f9d74", "#bec8a2", "#262e24")
    stuff("trouser", "#4a4440", "#686058", "#8e8478", "#b8aea0", "#26222a")
    stuff("lilac", "#544a62", "#74678a", "#9c90ac", "#c8bed2", "#2a2438")
    stuff("wool", "#b4a48c", "#d8cab2", "#f0e6d2", "#fff8ea", "#76685c", bump=0.12, wear=0.3)
    stuff("green", "#4c6448", "#6a865e", "#94ac82", "#c6d6b0", "#283828", bump=0.10, wear=0.3)
    stuff("brown", "#523c32", "#735746", "#9a7c66", "#ccb096", "#2a1e1e")
    stuff("mustard", "#8c6a30", "#b48e48", "#d4b474", "#f0dcaa", "#4c3622", bump=0.10, wear=0.35)


def hale():
    v = Human("hale", 2.06, 0.330, FACES["hale"], SKIN["hale"], shoulder=(0.215, 1.550), hip=1.03, leg=(0.105, 0.125), arm=(0.350, 0.320), hand=1.32, head_y=-0.075)
    WHO["hale"](v)
    B = Trunk([(0.80, 0.190, 0.160, 0.0), (0.98, 0.192, 0.162, 0.0), (1.12, 0.184, 0.148, 0.0), (1.28, 0.196, 0.150, 0.0), (1.44, 0.212, 0.146, 0.004), (1.54, 0.180, 0.118, 0.012), (1.63, 0.088, 0.090, 0.006)])
    v.boots("boot", high=0.30, w=1.24, long=1.22, wrinkle=0.006)
    trousers(v, "olive", (0.114, 0.092, 0.092), low=0.25, seed=5, tris=1600, baggy=0.012)
    arms = sleeves(v, [0.098, 0.088, 0.080, 0.074], 0.0, 0.50, crease=0.010, seed=9)
    garment(v, B, "shirt", arms, 0.012, (1.00, 1.64), tris=2300, bag=(1.16, 0.010, 0.05), wrinkle=0.006, seed=4)
    for n in "LR":
        rolled(v, n, 0.084, "shirt", "shirt", 0.018)
        bare_arm(v, n, [0.064, 0.068, 0.060, 0.046, 0.042], 0.49, 1.02, 520)
    v.hands(slim=1.02, claw=0.40, rough=1.35, tris=700)
    # overalls with a bib; one knee has been mended
    garment(v, B, "olive", None, 0.034, (0.98, 1.155), tris=700, wrinkle=0.004)
    v.by(B.hang(1.14, 1.38, "olive", -37, 36, off=0.034, thick=0.014, nu=12, nv=6), v.torso)
    v.by(B.hang(1.19, 1.29, "olive", -20, 20, off=0.046, thick=0.011, nu=8, nv=3), v.torso)
    v.by(stitches([B.on(-18 + 36 * i / 8, 1.20, 0.055) for i in range(9)], "thread"), v.torso)
    for s in (-1, 1):
        v.by(tube([B.on(s * 32, 1.36, 0.034), B.on(s * 36, 1.48, 0.036), V((s * 0.130, 0.012, 1.612)), B.on(180 - s * 28, 1.50, 0.026), B.on(180 - s * 8, 1.13, 0.026)], 0.017, "olive", 7, subdiv=5), v.torso)
        v.by(aim(cyl(0.016, 0.010, "brass", 12, 0.003), B.on(s * 31, 1.352, 0.042), V((s * 0.5, -1, 0.1))), v.torso)
    K = v.at("shinR")
    v.by(aim(sheet(lambda a, b: V(((a - 0.5) * 0.085, (b - 0.5) * 0.10, -0.012 * (2 * a - 1) ** 2)), 4, 4, "denim", 0.008), K + V((0, -0.094, 0.02)), V((0, -1, 0))), v.leg("R"))
    belt(v, B, 1.065, 0.046, "straw", 0.014, None)
    # a rolled kerchief round his brow, a pencil behind the ear
    ring = lambda p: (lambda q: np.hypot((np.hypot(q[:, 0] / 0.322, q[:, 1] / 0.388) - 1) * 0.35, q[:, 2] - 0.20 * q[:, 1]) - 0.040 - 0.006 * np.sin(np.arctan2(q[:, 0], q[:, 1]) * 9 + q[:, 2] * 60))(p - (0, 0.045, 0.262))
    onhead(v, ring, (-0.46, -0.46, 0.08), (0.46, 0.56, 0.44), "berry", 900)
    v.by(xf(tube([V((0, -0.065, 0)), V((0, 0.060, 0))], 0.006, "wood", 6), v.C + V((-0.360, -0.02, 0.10)) * v.h, (14, 0, -4)), "head")
    # the frame: two ash poles bent forward over his head, and the lanterns of whoever walks behind him
    P = lambda s, y, z: V((s, y, z))
    parts = []
    for s in (-1, 1):
        parts.append(tube([P(s * 0.150, 0.185, 1.06), P(s * 0.165, 0.200, 1.35), P(s * 0.200, 0.215, 1.70), P(s * 0.250, 0.200, 2.02), P(s * 0.300, 0.120, 2.25), P(s * 0.330, 0.000, 2.33)], [0.017, 0.018, 0.018, 0.016, 0.014, 0.010], "wood", 8, subdiv=3))
        parts.append(tube([P(s * 0.225, 0.208, 1.86), P(s * 0.360, 0.190, 1.98), P(s * 0.470, 0.130, 2.02)], [0.013, 0.012, 0.009], "wood", 7, subdiv=3))
        v.by(tube([B.on(180 - s * 40, 1.10, 0.05), B.on(s * 70, 1.24, 0.030), B.on(s * 44, 1.46, 0.036), V((s * 0.150, 0.0, 1.600)), P(s * 0.175, 0.19, 1.52)], 0.015, "hide", 7, subdiv=5), v.torso)
    for z, w in ((1.12, 0.155), (1.38, 0.170), (1.68, 0.200), (1.94, 0.236)):
        parts.append(tube([P(-w - 0.02, 0.205, z), P(0, 0.222, z + 0.006), P(w + 0.02, 0.205, z)], 0.0125, "wood", 7, subdiv=1))
        for s in (-1, 1):
            parts.append(ball(P(s * w, 0.207, z), (0.024, 0.027, 0.021), "straw", sides=9))
    v.by(parts, "chest")
    v.by(coil(P(0.0, 0.250, 1.42), 0.115, 18, 0.0145, turns=2, rot=(0, 0, 0)), "chest")
    v.by(aim(cyl(0.050, 0.34, "linen", 14, 0.012), P(0, 0.262, 1.80), (1, 0, 0.05)), "chest")  # the plan of the next house, which Nib has corrected
    for s, x, y, z, k in ((1, 0.330, -0.004, 2.315, 0.40), (-1, 0.462, 0.132, 2.005, 0.46), (1, 0.462, 0.132, 2.005, 0.36)):
        v.by(lantern(P(s * x, y, z), k), "chest")
    return v


def lantern(o, s):
    """A small lamp with horn panes, dark until somebody lights it."""
    q = [arc(0.026, 0.040, -0.007, 0.007, 0, 360, "brass", 10, 0.002, 0, rot=(90, 0, 0)), lathe([(0.02, -0.03), (0.05, -0.055), (0.125, -0.125), (0.132, -0.142), (0.02, -0.142)], "brass", 10, 0.0),
         lathe([(0.03, -0.140), (0.085, -0.155), (0.096, -0.24), (0.085, -0.325), (0.03, -0.340)], "pane", 10), lathe([(0.02, -0.375), (0.095, -0.375), (0.118, -0.352), (0.108, -0.322), (0.02, -0.316)], "brass", 10, 0.0)]
    for i in range(4):
        a = TAU * i / 4
        q.append(tube([(math.cos(a) * r, math.sin(a) * r, z) for r, z in ((0.095, -0.335), (0.112, -0.24), (0.10, -0.14))], 0.009, "brass", 4, subdiv=1))
    return [xf(x, o, scale=s) for x in q]


def nib():
    v = Human("nib", 1.16, 0.270, FACES["nib"], SKIN["nib"], shoulder=(0.100, 0.815), hip=0.52, leg=(0.054, 0.062), arm=(0.180, 0.165), hand=0.76, head_y=-0.035)
    WHO["nib"](v)
    B = Trunk([(0.30, 0.118, 0.108, 0.0), (0.44, 0.112, 0.102, 0.0), (0.53, 0.102, 0.092, 0.0), (0.62, 0.092, 0.082, 0.0), (0.72, 0.106, 0.086, -0.004), (0.80, 0.094, 0.074, 0.006), (0.875, 0.046, 0.050, 0.004)])
    for n in "LR":
        T, K, F = v.at("thigh" + n), v.at("shin" + n), v.at("foot" + n)
        v.by(tube([T, K, F.lerp(K, 0.1)], [0.050, 0.038, 0.033], "berry", 10, subdiv=3), v.leg(n))
    v.boots("boot", high=0.17, w=0.78, long=0.90, tris=480)
    arms = sleeves(v, [0.052, 0.046, 0.043, 0.041], 0.0, 0.52, crease=0.006, seed=2)
    garment(v, B, "denim", arms, 0.010, (0.50, 0.885), tris=1900, wrinkle=0.004, k=0.026, seed=6)
    for n in "LR":
        rolled(v, n, 0.044, "denim", "linen", 0.0105)
        bare_arm(v, n, [0.033, 0.034, 0.029, 0.025, 0.023], 0.50, 1.02, 340)
    v.by(B.hang(0.245, 0.55, "linen", off=0.006, thick=0.008, fold=folds(8, 3), amp=0.020, flare=0.040, nu=44, nv=4), v.skirt(0.6))
    skirts(v, B, "denim", 0.270, 0.555, 0.012, n=8, seed=5, amp=0.032, flare=0.058, nu=56, nv=7, thick=0.012, full=0.6)
    # an apron that is all pockets
    v.by(B.hang(0.335, 0.560, "linen", -66, 64, off=0.028, thick=0.010, fold=folds(5, 2), amp=0.016, flare=0.050, nu=28, nv=6), v.skirt(0.6))
    v.by(B.ring(0.556, 0.026, 0.0095, "linen", 7), v.torso)
    for a in (-34, 0, 34):
        v.by(B.hang(0.400, 0.480, "linen", a - 14, a + 14, off=0.048 + 0.004, thick=0.009, nu=6, nv=3), v.skirt(0.5))
        v.by(stitches([B.on(a - 13 + 26 * i / 6, 0.406, 0.060) for i in range(7)], "berry"), v.skirt(0.5))
    v.by([tube([B.on(-38, 0.44, 0.052), B.on(-40, 0.53, 0.062)], 0.0055, "iron", 6), tube([B.on(-31, 0.44, 0.052), B.on(-30, 0.545, 0.064)], 0.0055, "wood", 6), tube([B.on(4, 0.44, 0.054), B.on(6, 0.520, 0.064)], 0.007, "paper", 6)], v.skirt(0.5))
    # scissors, larger than they need to be
    o = B.on(34, 0.505, 0.066)
    v.by([aim(arc(0.012, 0.018, -0.003, 0.003, 0, 360, "iron", 12, 0.001, 0.001), o + V((s * 0.015, 0, 0.020)), V((0.5, -1, 0))) for s in (-1, 1)] + [tube([o, o + V((0, 0.004, -0.05))], 0.0065, "iron", 5)], v.skirt(0.5))
    collar(v, B, "linen", 0.850, 0.011, 0.024, gap=5, flare=0.012, thick=0.010)
    # the measure: a cord with a knot at every hand's breadth, round her neck
    for s in (-1, 1):
        way = [V((s * 0.050, 0.045, 0.895)), B.on(s * 52, 0.850, 0.026), B.on(s * 26, 0.76, 0.024), B.on(s * 22, 0.66, 0.026), B.on(s * 25, 0.60 + 0.03 * s, 0.032)]
        v.by([tube(way, 0.0065, "straw", 6, subdiv=4)] + [ball(way[i].lerp(way[i + 1], q), 0.0115, "straw", sides=8) for i in range(1, 4) for q in (0.15, 0.65)], v.torso)
    v.hands(slim=0.86, claw=0.40, rough=1.0, tris=500)
    # pins in a cushion on her wrist
    E, H = v.at("foreL"), v.at("handL")
    d = (H - E).normalized()
    c = E.lerp(H, 0.80)
    out = V((0.9, -0.1, 0.45)).normalized()
    v.on_arm(aim(arc(0.024, 0.030, -0.008, 0.008, 0, 360, "hide", 14, 0.002, 0.002), c, d), "L")
    v.on_arm(aim(ball((0, 0, 0), (0.024, 0.024, 0.016), "berry", sides=12), c + out * 0.034, out), "L")
    for i in range(4):
        q = c + out * 0.044 + V((0.012 * math.cos(i * 1.7), 0.012 * math.sin(i * 1.7), 0))
        v.on_arm(tube([q, q + out * 0.018], 0.0014, "iron", 4), "L")
        v.on_arm(ball(q + out * 0.019, 0.0040, "brass", sides=6), "L")
    # and a needle with thread in her hair
    a, b = v.C + V((0.13, 0.05, 0.64)) * v.h, v.C + V((-0.17, 0.12, 0.55)) * v.h
    v.by([tube([a, b], 0.0042, "wood", 6), ball(a, 0.0085, "berry", sides=8)], "head")
    return v


def moss():
    v = Human("moss", 1.45, 0.335, FACES["moss"], SKIN["moss"], shoulder=(0.225, 1.000), hip=0.56, leg=(0.112, 0.128), arm=(0.225, 0.210), hand=1.12, head_y=-0.060, spread=36)
    WHO["moss"](v)
    B = Trunk([(0.40, 0.235, 0.230, 0.0), (0.52, 0.272, 0.268, -0.012), (0.66, 0.288, 0.288, -0.030), (0.80, 0.272, 0.258, -0.026), (0.92, 0.236, 0.196, -0.008), (1.02, 0.176, 0.140, 0.010), (1.11, 0.110, 0.108, 0.008)])
    v.boots("boot", high=0.15, w=1.22, long=1.10, tris=560)
    trousers(v, "trouser", (0.128, 0.098, 0.084), low=0.13, seed=6, tris=1300, baggy=0.012, wide=1.25)
    arms = sleeves(v, [0.092, 0.084, 0.078, 0.074], 0.0, 0.50, crease=0.010, seed=1)
    garment(v, B, "linen", arms, 0.008, (0.46, 1.12), tris=2300, wrinkle=0.006, seed=2)
    for n in "LR":
        rolled(v, n, 0.080, "linen", "linen", 0.017)
        bare_arm(v, n, [0.062, 0.068, 0.060, 0.046, 0.042], 0.49, 1.02, 480)
    garment(v, B, "moss", None, 0.024, (0.50, 1.04), gap=[(0.48, 16), (0.56, 5), (0.80, 5), (1.05, 26)], tris=1700, wrinkle=0.006, inner=0.003, seed=3)
    lapels(v, B, "moss", 0.036, 0.83, 1.02, 6, 23, w=17, thick=0.011)
    studs(v, B, [(7, h) for h in (0.62, 0.70, 0.78)], 0.038, 0.0155)  # the lowest has gone the way of the last pudding
    # half an apron
    v.by(B.hang(0.265, 0.555, "linen", -62, 60, off=0.040, thick=0.013, fold=folds(6, 8), amp=0.024, flare=0.020, nu=34, nv=6), v.skirt(0.5))
    v.by(B.ring(0.552, 0.036, 0.0125, "linen", 7), v.torso)
    v.by(B.hang(0.37, 0.455, "linen", 12, 38, off=0.062, thick=0.010, nu=8, nv=3), v.skirt(0.45))
    a = B.on(27, 0.45, 0.066)
    v.by([tube([a, a + V((0.012, -0.012, 0.10))], 0.0065, "wood", 6), ball(a + V((0.014, -0.014, 0.118)), (0.017, 0.009, 0.024), "wood", sides=10)], v.skirt(0.45))
    # the tea cloth on his shoulder has been there for eleven years
    S = v.at("armL")
    def cloth_(u, w):
        t = (w - 0.5) * 2
        x = S.x - 0.045 + (u - 0.5) * 0.115 + 0.02 * t
        drop = 0.19 * abs(t) ** 1.6 if t < 0 else 0.15 * t ** 1.6
        return V((x, 0.110 * math.sin(t * 1.35) - 0.006 + 0.006 * math.sin(u * 7) * abs(t), S.z + 0.128 - drop - 0.020 * abs(u - 0.4)))
    v.by(sheet(cloth_, 7, 14, "wool", 0.011), lambda p: {"chest": 0.75, "armL": 0.25})
    for k in (0.10, 0.17, 0.83, 0.90):  # two woven stripes at each end
        v.by(tube([cloth_(u / 6, k) + V((0, -0.0072 if k < 0.5 else 0.0072, 0.001)) for u in range(7)], 0.0035, "berry", 5, subdiv=1), lambda p: {"chest": 0.75, "armL": 0.25})
    collar(v, B, "linen", 1.065, 0.010, 0.036, gap=24, flare=0.020, thick=0.011)
    v.by(ball((0, -0.128, 1.055), (0.020, 0.013, 0.017), "berry", sides=10), "chest")
    for s in (-1, 1):
        v.by(ball((s * 0.036, -0.124, 1.052), (0.030, 0.012, 0.019), "berry", (0, s * 14, 0), 12), "chest")
    v.hands(slim=1.12, claw=0.42, rough=0.95, tris=620)
    flatcap(v, "trouser", rx=0.362, ry=0.410, y=0.050, z=0.232, tilt=-10)
    return v


def wenna():
    v = Human("wenna", 1.48, 0.305, FACES["wenna"], SKIN["wenna"], shoulder=(0.150, 1.075), hip=0.67, leg=(0.085, 0.095), arm=(0.240, 0.220), hand=0.94, head_y=-0.040)
    WHO["wenna"](v)
    B = Trunk([(0.40, 0.215, 0.205, 0.0), (0.56, 0.212, 0.198, 0.0), (0.68, 0.190, 0.172, 0.0), (0.78, 0.158, 0.140, 0.0), (0.90, 0.162, 0.140, -0.012), (1.00, 0.158, 0.124, -0.006), (1.08, 0.124, 0.094, 0.008), (1.16, 0.062, 0.064, 0.004)])
    for n in "LR":
        T, K, F = v.at("thigh" + n), v.at("shin" + n), v.at("foot" + n)
        v.by(tube([T, K, F], [0.080, 0.056, 0.042], "wool", 9), v.leg(n))
    v.boots("boot", high=0.17, w=0.92, long=0.95, tris=500)
    v.by(B.hang(0.130, 0.62, "wool", off=0.010, thick=0.010, fold=folds(9, 4), amp=0.020, flare=0.026, nu=44, nv=5), v.skirt())
    skirts(v, B, "lilac", 0.155, 0.78, 0.014, n=11, seed=6, amp=0.050, flare=0.055, nu=80, nv=9, full=0.8)
    garment(v, B, "lilac", sleeves(v, [0.070, 0.060, 0.055, 0.052, 0.050], 0.0, 0.96, crease=0.009, bunch=0.007, seed=3), 0.010, (0.75, 1.17), tris=2200, wrinkle=0.005, bag=(0.82, 0.014, 0.04))
    cuffs(v, "wool", 0.94, 0.053, 0.034)
    v.hands(slim=0.94, claw=0.42, rough=1.05, tris=560)
    belt(v, B, 0.775, 0.022, "hide", 0.0165, "brass", at=-3)
    # everything on this belt belongs to somebody else: keys, a flute, one small shoe, a ball of yarn, a cup
    at = lambda a, z, o: B.on(a, z, o)
    w = v.skirt(0.4)
    o = at(44, 0.735, 0.062)
    v.by([xf(arc(0.026, 0.032, -0.003, 0.003, 0, 360, "brass", 14, 0.001, 0, rot=(90, 0, 48)), o)] + [tube([o + V((0, 0, -0.028)), o + V((0.012 * i, -0.012, -0.085 - 0.012 * i))], 0.005, "brass", 6) for i in range(-1, 2)], w)
    v.by([tube([at(74, 0.77, 0.03), at(76, 0.60, 0.066)], 0.0095, "wood", 8)] + [ball(at(74.6, 0.72 - 0.026 * i, 0.047 + 0.004 * i), 0.0036, "boot", sides=6) for i in range(4)], w)
    v.by([ball(at(-42, 0.665, 0.070), 0.040, "berry", sides=14), tube([at(-40, 0.775, 0.026), at(-42, 0.70, 0.066)], 0.0045, "berry", 5)], w)
    s_ = at(-72, 0.63, 0.078)
    v.by(melt([ball(s_, (0.026, 0.050, 0.022), "mustard", (0, 0, 20)), ball(s_ + V((-0.006, 0.026, 0.016)), (0.024, 0.024, 0.026), "mustard")], 0.0075, 3, 0.5), w)
    v.by(tube([at(-66, 0.775, 0.026), at(-70, 0.70, 0.06), s_ + V((0, 0.02, 0.03))], 0.0038, "straw", 5, subdiv=2), w)
    v.by([xf(lathe([(0.0, 0.0), (0.026, 0.0), (0.030, 0.048), (0.025, 0.048), (0.021, 0.006), (0.0, 0.006)], "iron", 14), at(-104, 0.68, 0.062)), tube([at(-104, 0.775, 0.024), at(-104, 0.73, 0.075)], 0.004, "straw", 5)], w)
    # a shawl of her own knitting, crossed in front and pinned
    f = folds(9, 12)
    def wrap_(u, t):
        d = -8 + 350 * u
        a = math.radians(d)
        k = 1 - t
        side = abs(math.sin(a)) ** 1.6
        point = 0.13 * max(0, -math.cos(a)) ** 3
        return B.on(d, 1.125 - (0.20 + point) * k + 0.090 * side * math.sin(math.pi * min(1, k * 1.5)), 0.024 + 0.096 * side * math.sin(min(1, k * 2.0) * math.pi / 2) + 0.030 * k + 0.018 * k * f(a) + 0.018 * (u > 0.93) * (u - 0.93) / 0.07)
    v.by(sheet(wrap_, 64, 8, "wool", 0.015), v.torso)
    for i in range(44):
        q = wrap_((i + 0.5) / 44, 0.0)
        v.by(tube([q, q + V((0, 0, -0.022)), q + V((0.002 * (i % 3 - 1), 0, -0.042))], [0.0055, 0.0045, 0.0065], "wool", 4), v.torso)
    shawl(v, (0, -0.004, 1.135), 0.082, 0.080, 0.022, "wool", 900, ribs=3.5)
    p = B.on(-3, 1.035, 0.052)
    v.by([aim(arc(0.016, 0.023, -0.004, 0.004, 0, 360, "wood", 14, 0.001, 0.001), p, V((0, -1, 0.3))), tube([p + V((-0.034, -0.004, -0.010)), p + V((0.034, -0.004, 0.012))], 0.0036, "wood", 6)], "chest")
    return v


def bean():
    v = Human("bean", 0.84, 0.250, FACES["bean"], SKIN["bean"], shoulder=(0.090, 0.535), hip=0.300, leg=(0.048, 0.054), arm=(0.118, 0.105), hand=0.60, head_y=-0.030)
    WHO["bean"](v)
    B = Trunk([(0.22, 0.112, 0.110, 0.0), (0.31, 0.118, 0.118, -0.006), (0.40, 0.112, 0.112, -0.012), (0.49, 0.100, 0.088, 0.0), (0.54, 0.080, 0.068, 0.004), (0.60, 0.046, 0.048, 0.004)])
    v.boots("boot", high=0.095, w=0.78, long=0.68, tris=460)
    trousers(v, "brown", (0.062, 0.050, 0.047), low=0.085, seed=7, tris=1000, baggy=0.010, wide=1.1)
    # his brother's jumper: the sleeves are rolled twice and it still reaches his knees
    arms = sleeves(v, [0.054, 0.050, 0.048, 0.047, 0.050], 0.0, 0.94, crease=0.009, bunch=0.008, seed=8)
    garment(v, B, "green", arms, 0.012, (0.205, 0.605), tris=2300, bag=(0.250, 0.016, 0.045), wrinkle=0.006, k=0.024, seed=9)
    v.by(B.ring(0.212, 0.020, 0.0125, "green", 7, wave=lambda a: 0.005 * math.sin(2 * a + 1)), v.skirt(0.4))
    for i, z in enumerate((0.395, 0.420)):  # two stripes, knitted from what was left
        v.by(B.ring(z, 0.0135 + 0.001 * i, 0.0052, "mustard" if i else "wool", 5), v.torso)
    for n in "LR":
        for i, t in enumerate((0.80, 0.92)):
            E, H = v.at("fore" + n), v.at("hand" + n)
            v.on_arm(aim(arc(0.030, 0.0545 - 0.002 * i, -0.0085, 0.0085, 0, 360, "green", 14, 0.003, 0.004), E.lerp(H, t), H - E), n)
    v.by(tube([V((0.062 * math.sin(a), -0.004 - 0.060 * math.cos(a), 0.590 + 0.004 * math.sin(2 * a))) for a in [TAU * i / 18 for i in range(19)]], 0.0155, "green", 8, subdiv=1, cap=False), "chest")
    # one pocket, with a feather and a stone in it that matter
    v.by(B.hang(0.265, 0.335, "green", 14, 48, off=0.026, thick=0.010, nu=7, nv=3), v.torso)
    p = B.on(30, 0.325, 0.034)
    v.by([sheet(lambda a, b: p + V(((a - 0.5) * 0.022 * math.sin(math.pi * min(1, b + 0.12)) + 0.018 * b, -0.010 * b, 0.075 * b)), 2, 6, "wool", 0.003), ball(p + V((-0.022, 0.0, 0.012)), (0.012, 0.010, 0.011), "iron", sides=9)], v.torso)
    v.hands(slim=1.05, claw=0.48, rough=0.85, tris=460)
    return v


def thistle():
    v = Human("thistle", 1.56, 0.310, FACES["thistle"], SKIN["thistle"], shoulder=(0.148, 1.130), hip=0.74, leg=(0.082, 0.096), arm=(0.255, 0.235), hand=1.02, head_y=-0.100)
    WHO["thistle"](v)
    B = Trunk([(0.40, 0.150, 0.140, 0.0), (0.64, 0.154, 0.142, 0.0), (0.76, 0.146, 0.128, 0.0), (0.88, 0.140, 0.122, 0.004), (1.00, 0.150, 0.124, 0.014), (1.10, 0.136, 0.106, 0.020), (1.20, 0.062, 0.070, -0.004)])
    v.boots("boot", high=0.20, w=1.0, long=1.16, tris=560, wrinkle=0.007)
    trousers(v, "trouser", (0.084, 0.066, 0.058), low=0.17, seed=9, tris=1200, baggy=0.012)
    garment(v, B, "olive", None, 0.010, (0.68, 1.16), gap=[(0.68, 0), (1.02, 0), (1.17, 20)], tris=900, inner=-0.004)
    garment(v, B, "linen", None, 0.002, (0.90, 1.21), tris=500)
    studs(v, B, [(2, h) for h in (0.74, 0.81, 0.88, 0.95)], 0.017, 0.011, "wood")
    # a coat older than most of the village; one elbow is another cloth
    arms = sleeves(v, [0.074, 0.064, 0.058, 0.056, 0.060], 0.0, 0.98, crease=0.012, bunch=0.010, seed=12)
    garment(v, B, "brown", arms, 0.032, (0.72, 1.205), gap=[(0.70, 22), (0.90, 22), (1.08, 30), (1.22, 56)], tris=3000, wrinkle=0.008, inner=-0.006, seed=13)
    skirts(v, B, "brown", 0.340, 0.78, 0.036, gap=21, n=8, seed=11, amp=0.044, flare=0.052, nu=60, nv=9, full=0.65, hem=lambda a: 0.016 * math.sin(a * 3))
    lapels(v, B, "brown", 0.046, 0.86, 1.13, 23, 38, w=22)
    for s in (-1, 1):
        patch_pocket(v, B, s * 60, 0.560, 0.070, "brown", 34, 0.115)
    E, A = v.at("foreR"), v.at("armR")
    v.on_arm(aim(ball((0, 0, 0), (0.040, 0.050, 0.010), "rust", sides=14), E + V((-0.022, 0.056, 0.006)), V((-0.35, 1, 0.15))), "R")
    studs(v, B, [(26, h) for h in (0.80, 0.90)] + [(-26, 0.90)], 0.050, 0.0145, "wood")  # and one is missing; he knows who has it
    cuffs(v, "olive", 0.95, 0.064, 0.030)
    v.hands(slim=0.90, claw=0.46, rough=1.45, tris=600)
    # two scarves' worth of scarf
    shawl(v, (0, -0.030, 1.150), 0.128, 0.122, 0.030, "mustard", 1200)
    shawl(v, (0, -0.040, 1.200), 0.100, 0.098, 0.030, "mustard", 1300, tail=(tail_on(B, -24, 0.76, 1.125, 0.066, 0.070), 11), knot=((-0.045, -0.150, 1.140), (0.032, 0.028, 0.032)))
    return v


WHO_ = dict(hale=hale, nib=nib, moss=moss, wenna=wenna, bean=bean, thistle=thistle)
if __name__ == "__main__":
    for n in [a for a in sys.argv[1:] if a in WHO_] or WHO_:
        person(WHO_[n], paints)
