"""Corin the lamplighter and Posy, his small daughter, who went into the mist to look for each other. Usage: corin.py corin|posy [as nell.py]

Corin is long and thin and stands as if he were in somebody's way: a coat that once belonged to a broader man, a tall lamplighter's hat with a dent in it, his brass hook on
his back, and a teal scarf. Posy is cut from the same wool: a lemon coat with room to grow, the other half of the scarf, and a hook like his, only small.
"""
from heads import FACES, SKIN, WHO
from wardrobe import *
import wardrobe


def paints():
    stuff("coat", "#2e4039", "#485a4f", "#6a7c6c", "#a4b49c", "#1a2828")
    stuff("lining", "#5e4434", "#80604a", "#a4826a", "#c8a88c", "#2e1e1e")
    stuff("felt", "#3a3230", "#554a44", "#786a5e", "#a89884", "#1e181a", bump=0.10)
    stuff("teal", "#2e6163", "#4a8582", "#79aaa1", "#b4d3c8", "#1c3e42", bump=0.10, wear=0.35)
    stuff("yellow", "#b8933c", "#dcb95c", "#eed488", "#fff0be", "#6e5434")
    stuff("trouser", "#4a3e3a", "#695a50", "#8c7a6a", "#b4a08a", "#241c1e")
    stuff("knit", "#7a4a3c", "#a06a54", "#c08c72", "#dcb094", "#3e2224", bump=0.10)


def hook(a, b, z):
    """The lamplighter's hook: a short staff with a curl and a wick holder."""
    a, b = V(a), V(b)
    d = (b - a).normalized()
    side = d.cross(V((0, 1, 0))).normalized()
    c = [b, b + d * 0.05 * z, b + d * 0.09 * z + side * 0.03 * z, b + d * 0.08 * z + side * 0.075 * z, b + d * 0.035 * z + side * 0.080 * z]
    return [tube([a, a.lerp(b, 0.5), b], 0.012 * z, "wood", 8, subdiv=2), tube(c, [0.012 * z, 0.012 * z, 0.011 * z, 0.010 * z, 0.006 * z], "brass", 8), aim(cyl(0.019 * z, 0.05 * z, "brass", 12, 0.004), b - d * 0.03 * z, d)]


def corin():
    v = Human("corin", 1.84, 0.335, FACES["corin"], SKIN["corin"], shoulder=(0.180, 1.355), hip=0.92, leg=(0.088, 0.100), arm=(0.31, 0.28), hand=1.08, head_y=-0.055)
    WHO["corin"](v)
    B = Trunk([(0.46, 0.165, 0.150, 0.0), (0.80, 0.168, 0.148, 0.0), (0.94, 0.160, 0.132, 0.002), (1.08, 0.150, 0.120, 0.002), (1.22, 0.172, 0.126, 0.004), (1.33, 0.160, 0.108, 0.010), (1.42, 0.080, 0.080, 0.006)])
    v.boots("boot", high=0.34, w=1.0, long=1.12)
    trousers(v, "trouser", (0.092, 0.070, 0.060), low=0.31, seed=3, baggy=0.012)
    garment(v, B, "linen", None, 0.002, (0.86, 1.43), tris=700)
    garment(v, B, "lining", None, 0.014, (0.86, 1.28), gap=[(0.86, 0), (1.05, 0), (1.31, 34)], tris=1500, inner=0.004)
    studs(v, B, [(2, h) for h in (0.90, 0.97, 1.04)], 0.012, 0.011)
    # the coat: wide in the shoulders, sleeves over the knuckles
    arms = sleeves(v, [0.086, 0.074, 0.066, 0.064, 0.068], 0.0, 1.03, crease=0.012, bunch=0.010, seed=2)
    garment(v, B, "coat", arms, 0.042, (0.90, 1.44), gap=[(0.88, 20), (1.06, 20), (1.24, 27), (1.36, 46), (1.45, 70)], tris=3600, wrinkle=0.008, inner=-0.004, seed=5)
    skirts(v, B, "coat", 0.40, 0.96, 0.046, gap=17, n=8, seed=4, amp=0.050, flare=0.070, nu=66, nv=10, thick=0.018, full=0.7, hem=lambda a: 0.018 * math.sin(a * 2 + 1) + 0.03 * (math.cos(a) < 0))
    lapels(v, B, "coat", 0.058, 1.06, 1.375, 21, 46, w=26)
    collar(v, B, "coat", 1.385, 0.026, 0.085, gap=62, flare=0.035, thick=0.018)
    belt(v, B, 0.965, 0.060, r=0.018, at=4, tilt=0.008)
    for s in (-1, 1):
        patch_pocket(v, B, s * 62, 0.70, 0.088, "coat", 34, 0.13)
    cuffs(v, "lining", 1.02, 0.074, 0.030)
    v.hands(slim=0.90, claw=0.38, rough=1.15)
    # half of the scarf Posy has the other half of
    shawl(v, (0, -0.010, 1.420), 0.112, 0.108, 0.036, "teal", 2000, tail=(tail_on(B, -20, 1.06, 1.40, 0.066, 0.078), 9), knot=((-0.052, -0.138, 1.380), (0.044, 0.038, 0.042)))
    v.by(hook((0.17, 0.215, 0.92), (-0.30, 0.185, 1.66), 1.75), "chest")
    v.by(tube([B.on(-40, 1.36, 0.060), B.on(-14, 1.20, 0.062), B.on(34, 1.02, 0.066), B.on(100, 1.00, 0.066), B.on(170, 1.12, 0.066), B.on(-150, 1.30, 0.062)], 0.011, "hide", 7, subdiv=5), v.torso)
    # the hat of his guild; it was knocked in the night he gave the light away
    hat(v, "felt", "hide", rx=0.360, ry=0.420, y=0.060, z=0.225, high=0.54, top=0.54, brim=0.190, droop=0.095, dent=0.150, lean=(0.15, 0.13), curl=0.0, tilt=-8, tris=1600, soft=0.110, wave=0.030)
    return v


def posy():
    v = Human("posy", 1.06, 0.285, FACES["posy"], SKIN["posy"], shoulder=(0.112, 0.715), hip=0.42, leg=(0.058, 0.066), arm=(0.155, 0.140), hand=0.74, head_y=-0.035)
    WHO["posy"](v)
    B = Trunk([(0.28, 0.128, 0.122, 0.0), (0.40, 0.126, 0.118, -0.002), (0.50, 0.122, 0.112, -0.006), (0.60, 0.116, 0.100, 0.0), (0.69, 0.104, 0.082, 0.006), (0.765, 0.058, 0.060, 0.004)])
    T, K, F = v.at("thighL"), v.at("shinL"), v.at("footL")
    for n in "LR":
        T, K, F = v.at("thigh" + n), v.at("shin" + n), v.at("foot" + n)
        v.by(tube([T, K, F + V((0, 0, 0.02))], [0.056, 0.042, 0.038], "knit", 10, subdiv=3), v.leg(n))
        for i in range(2):  # one stocking has slipped
            z = 0.165 + 0.018 * i + (0.02 if n == "L" else 0)
            c = F.lerp(K, (z - F.z) / (K.z - F.z))
            v.by(tube([c + V((math.cos(a) * 0.043, math.sin(a) * 0.043, 0.004 * math.sin(2 * a + i))) for a in [TAU * j / 12 for j in range(13)]], 0.010, "knit", 6, subdiv=1, cap=False), v.leg(n))
    v.boots("boot", high=0.145, w=0.92, long=0.80, tris=560)
    arms = sleeves(v, [0.062, 0.056, 0.052, 0.050, 0.054], 0.0, 1.02, crease=0.008, bunch=0.007, seed=6)
    garment(v, B, "yellow", arms, 0.016, (0.42, 0.765), tris=2600, wrinkle=0.005, seed=2, k=0.028)
    skirts(v, B, "yellow", 0.235, 0.47, 0.020, gap=2, n=8, seed=7, amp=0.038, flare=0.062, nu=60, nv=7, thick=0.014, full=0.75)
    v.by(B.hang(0.245, 0.74, "yellow", -7, 7, off=0.026, thick=0.012, flare=0.062, nu=3, nv=8), v.skirt(0.75))  # the button strip
    studs(v, B, [(0, h) for h in (0.44, 0.53, 0.62)], 0.041, 0.0165, "wood")
    for s in (-1, 1):
        patch_pocket(v, B, s * 45, 0.315, 0.052, "yellow", 36, 0.080)
    v.by(B.ring(0.470, 0.026, 0.012, "yellow", 7), v.torso)
    collar(v, B, "yellow", 0.722, 0.022, 0.034, gap=24, flare=0.040, thick=0.013)
    cuffs(v, "yellow", 0.95, 0.063, 0.040, 0.013)
    v.hands(slim=1.02, claw=0.45, rough=0.95, tris=520)
    shawl(v, (0, -0.012, 0.782), 0.083, 0.082, 0.034, "teal", 1700, tail=(tail_on(B, 24, 0.50, 0.715, 0.054, 0.062), 8), knot=((0.045, -0.103, 0.728), (0.030, 0.027, 0.030)), vox=0.0060)
    v.by(hook((0.105, 0.165, 0.40), (-0.130, 0.150, 0.80), 0.80), "chest")
    return v


if __name__ == "__main__":
    for n in [a for a in sys.argv[1:] if a in ("corin", "posy")] or ("corin", "posy"):
        person({"corin": corin, "posy": posy}[n], paints)
