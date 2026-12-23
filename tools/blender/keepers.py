"""The two who keep shop in Hearthwick. Usage: keepers.py orla|pim [as nell.py]

Orla the smith is the largest person in the village and the most careful one: she mends thimbles. Pim the trader stands on an apple crate to see over his own counter,
hears everything, and never sells the last of anything, because somebody might need it.
"""
from heads import FACES, SKIN, WHO
from wardrobe import *


def straw(name="straw"):
    paint(name, dark="#7e5e34", mid="#b0904e", light="#d8bc7c", edge="#f4e2b0", cavity="#443024", wear=0.6, wear_r=0.010, bump=0.25, ao_dist=0.1, scale=5, rough=0.85)


def coil(at, r, n, thick, mat="straw", turns=2, rot=(0, 0, 0)):
    """A few loops of rope, hung or worn."""
    out = []
    for i in range(turns):
        pts = [V((r * (1 + 0.05 * i) * math.sin(TAU * k / n), 0.030 * i + 0.012 * math.sin(TAU * k / n * 3 + i), r * (1.12 + 0.05 * i) * math.cos(TAU * k / n))) for k in range(n + 1)]
        out.append(xf(tube(pts, thick, mat, 7, subdiv=1), at, rot))
    return out


def paints():
    straw()
    stuff("shirt", "#8e7c66", "#b6a38a", "#d8c8ae", "#f4e8d0", "#4e4038")
    stuff("slate", "#34383e", "#4c5258", "#70777a", "#a0a8a8", "#1e2028")
    stuff("blue", "#2c4e60", "#436e80", "#6a96a4", "#a8ccd2", "#182e3c", bump=0.10, wear=0.35)
    paint("scorched", dark="#4e3226", mid="#785038", light="#a47654", edge="#d8ac80", cavity="#26181a", wear=0.8, wear_r=0.014, bump=0.14, ao_dist=0.12, scale=3, rough=0.62, calm=0.7)
    stuff("plum", "#573c50", "#78566c", "#9f8094", "#ccb2c2", "#2c1c2c")
    stuff("trouser", "#4a4238", "#6a5f4e", "#8f826c", "#b8ac94", "#28221e")


def orla():
    v = Human("orla", 1.88, 0.325, FACES["orla"], SKIN["orla"], shoulder=(0.265, 1.385), hip=0.90, leg=(0.125, 0.145), arm=(0.315, 0.285), hand=1.42, head_y=-0.055)
    WHO["orla"](v)
    B = Trunk([(0.50, 0.225, 0.190, 0.0), (0.80, 0.232, 0.198, 0.0), (0.94, 0.222, 0.182, -0.004), (1.06, 0.216, 0.172, -0.010), (1.20, 0.250, 0.190, -0.026), (1.32, 0.246, 0.166, -0.006), (1.42, 0.175, 0.128, 0.010), (1.50, 0.100, 0.100, 0.008)])
    v.boots("boot", high=0.33, w=1.42, long=1.30, tris=700, wrinkle=0.006)
    for n in "LR":  # straps of rope, for the sparks
        F, K = v.at("foot" + n), v.at("shin" + n)
        for i in range(2):
            c = F.lerp(K, 0.30 + 0.13 * i)
            v.by(tube([c + V((0.090 * math.sin(a), -0.094 * math.cos(a), 0.005 * math.sin(a + i))) for a in [TAU * j / 14 for j in range(15)]], 0.010, "straw", 6, subdiv=1, cap=False), "shin" + n)
    trousers(v, "slate", (0.138, 0.104, 0.090), low=0.30, seed=2, tris=1500, baggy=0.012)
    arms = sleeves(v, [0.114, 0.112, 0.104, 0.098], 0.0, 0.47, crease=0.010, seed=4)
    garment(v, B, "shirt", arms, 0.012, (0.90, 1.50), tris=2300, bag=(1.00, 0.020, 0.05), wrinkle=0.006, seed=3)
    for n in "LR":
        rolled(v, n, 0.105, "shirt", "shirt", 0.021)
        bare_arm(v, n, [0.082, 0.092, 0.080, 0.058, 0.050], 0.46, 1.02, 560)
        E, H = v.at("fore" + n), v.at("hand" + n)
        v.on_arm(aim(arc(0.052, 0.068, -0.035, 0.035, 0, 360, "scorched", 18, 0.004, 0.006), E.lerp(H, 0.84), H - E), n)
    v.hands(slim=1.20, claw=0.40, rough=1.3, tris=760)
    # the hide apron, scorched, tied with rope
    v.by(B.hang(0.46, 0.995, "scorched", -64, 62, off=0.034, thick=0.020, fold=folds(6, 3), amp=0.026, flare=0.060, nu=34, nv=8, roll=0.006, hem=lambda a: 0.02 * math.sin(a * 5) - 0.02 * math.cos(a)), v.skirt(0.6))
    v.by(B.hang(0.98, 1.345, "scorched", -33, 32, off=0.032, thick=0.018, nu=12, nv=7), v.torso)
    for s in (-1, 1):
        v.by(tube([B.on(s * 29, 1.33, 0.040), B.on(s * 33, 1.43, 0.050), V((s * 0.150, 0.010, 1.500)), B.on(180 - s * 26, 1.40, 0.034), B.on(180 - s * 5, 1.02, 0.034)], 0.017, "scorched", 7, subdiv=5), v.torso)
        v.by(aim(cyl(0.017, 0.010, "iron", 12, 0.003), B.on(s * 28, 1.318, 0.048), V((s * 0.5, -1, 0.1))), v.torso)
    for i in range(2):
        v.by(B.ring(0.985 + 0.030 * i, 0.046, 0.0165, "straw", 7, wave=lambda a, i=i: 0.004 * math.sin(3 * a + i)), v.torso)
    v.by(B.hang(0.66, 0.82, "scorched", -28, 26, off=0.086, thick=0.014, nu=12, nv=3), v.skirt(0.5))
    v.by(stitches([B.on(-26 + 50 * t / 12, 0.672, 0.097) for t in range(13)], "thread"), v.skirt(0.5))
    a = B.on(-14, 0.79, 0.106)  # a small hammer: for thimbles
    v.by([tube([a + V((0, 0, -0.10)), a + V((-0.006, -0.008, 0.07))], 0.0095, "wood", 7), aim(cyl(0.017, 0.070, "iron", 10, 0.004), a + V((-0.007, -0.009, 0.082)), (1, 0.1, 0.1))], v.skirt(0.4))
    v.by(coil(B.on(72, 0.86, 0.075), 0.088, 16, 0.014, rot=(0, 8, 68)), v.skirt(0.3))
    shawl(v, (0, -0.012, 1.500), 0.142, 0.138, 0.034, "blue", 1500, ribs=3.0, knot=((0.020, -0.172, 1.462), (0.034, 0.030, 0.032)))
    for s in (-1, 1):
        v.by(spike([V((0.020, -0.176, 1.46)), V((0.020 + s * 0.036, -0.232, 1.41)), V((0.020 + s * 0.046, -0.245, 1.345))], 0.026, "blue", 7), "chest")
    for s in (-1, 1):
        v.by(aim(arc(0.009, 0.0135, -0.002, 0.002, 0, 360, "brass", 12, 0.001, 0.001), v.C + V((s * 0.345, 0.030, -0.170)) * v.h, V((1, 0, 0))), "head")
    return v


def pim():
    v = Human("pim", 1.30, 0.300, FACES["pim"], SKIN["pim"], shoulder=(0.130, 0.925), hip=0.58, leg=(0.074, 0.082), arm=(0.205, 0.185), hand=0.88, head_y=-0.045)
    WHO["pim"](v)
    B = Trunk([(0.42, 0.140, 0.134, 0.0), (0.54, 0.150, 0.146, -0.006), (0.66, 0.152, 0.150, -0.020), (0.78, 0.142, 0.126, -0.010), (0.88, 0.128, 0.100, 0.004), (0.97, 0.062, 0.064, 0.004)])
    v.boots("boot", high=0.13, w=0.92, long=1.04, tris=520)
    trousers(v, "trouser", (0.084, 0.064, 0.055), low=0.115, seed=4, tris=1200, baggy=0.012)
    arms = sleeves(v, [0.062, 0.058, 0.054, 0.050, 0.044], 0.0, 0.98, crease=0.010, bunch=0.008, seed=7)
    garment(v, B, "linen", arms, 0.006, (0.52, 0.985), tris=2200, wrinkle=0.005, seed=7)
    for n in "LR":  # sleeve garters keep his cuffs out of the ink
        A, E = v.at("arm" + n), v.at("fore" + n)
        v.on_arm(aim(arc(0.050, 0.0645, -0.010, 0.010, 0, 360, "plum", 16, 0.003, 0.003), A.lerp(E, 0.72), E - A), n)
    cuffs(v, "linen", 0.93, 0.050, 0.034)
    garment(v, B, "plum", None, 0.022, (0.50, 0.965), gap=[(0.50, 14), (0.56, 1), (0.78, 1), (0.90, 26), (0.97, 50)], tris=1500, wrinkle=0.005, inner=0.004, seed=1)
    lapels(v, B, "plum", 0.034, 0.79, 0.895, 2, 22, w=18, thick=0.009)
    studs(v, B, [(4, h) for h in (0.59, 0.655, 0.72, 0.785)], 0.036, 0.0115)
    patch_pocket(v, B, 38, 0.60, 0.032, "plum", 26, 0.060, flap=False, w=v.torso)
    v.by(tube([B.on(4, 0.655, 0.044), B.on(20, 0.615, 0.050), B.on(36, 0.650, 0.046)], 0.0038, "brass", 6, subdiv=4), v.torso)  # the chain of a watch nobody has seen
    collar(v, B, "linen", 0.955, 0.004, 0.034, gap=16, flare=0.016, thick=0.010)
    for s in (-1, 1):  # a bow at the neck
        v.by(ball((s * 0.034, -0.098, 0.955), (0.034, 0.015, 0.021), "plum", (0, s * -12, 0), 12), "chest")
    v.by(ball((0, -0.104, 0.955), (0.012, 0.013, 0.014), "plum", sides=10), "chest")
    v.by(B.ring(0.505, 0.024, 0.012, "straw", 7), v.torso)
    # pockets on both hips, stuffed: string, chalk, a spoon, an apple
    for s in (-1, 1):
        o = B.on(s * 82, 0.455, 0.062)
        v.by([xf(box((0.105, 0.066, 0.110), "hide", 0.018, 2, 0.94), o, (0, 0, s * 82)), xf(box((0.112, 0.074, 0.020), "hide", 0.008, 2), o + V((0, 0, 0.052)), (0, s * 6, s * 82))], v.skirt(0.3))
    v.by(ball(B.on(80, 0.545, 0.064), (0.036, 0.036, 0.033), "apple", sides=14), v.skirt(0.3))
    v.by([tube([B.on(-78, 0.49, 0.06), B.on(-80, 0.61, 0.085)], 0.006, "wood", 6), tube([B.on(-90, 0.49, 0.06), B.on(-92, 0.575, 0.080)], 0.007, "paper", 6)], v.skirt(0.3))
    v.hands(slim=0.90, claw=0.42, rough=1.05, tris=560)
    # a pencil behind the ear he hears everything with
    v.by(xf(tube([V((0, -0.052, 0)), V((0, 0.052, 0))], 0.0055, "wood", 6), v.C + V((0.355, 0.0, 0.10)) * v.h, (12, 0, 4)), "head")
    return v


if __name__ == "__main__":
    for n in [a for a in sys.argv[1:] if a in ("orla", "pim")] or ("orla", "pim"):
        person({"orla": orla, "pim": pim}[n], paints)
