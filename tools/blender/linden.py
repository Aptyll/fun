"""Linden: the postman of Hearthwick, all legs and elbows. The fastest runner in the village, and the first to run that night.

Slate-blue coat with short sleeves he has grown out of, breeches, long rust stockings and enormous boots. The bag with everybody's letters pulls him to one side; he has not
dared to open it. Usage: linden.py [as nell.py]
"""
from heads import FACES, SKIN, WHO
from wardrobe import *


def paints():
    stuff("wheat", "#97784a", "#c2a268", "#dcc48e", "#f2e4ba", "#523e2c", bump=0.10, wear=0.35)
    stuff("coat", "#36424e", "#53626e", "#7a8a94", "#b4c4c8", "#1e2630")
    stuff("cap", "#36424e", "#53626e", "#7a8a94", "#b4c4c8", "#1e2630")
    paint("capband", dark="#2a2c38", mid="#40444f", light="#606874", cavity="#181a24", rough=.6, wear=.4, wear_r=.01, scale=5)
    stuff("rust", "#7c3f2a", "#a8603e", "#cc8a60", "#ecbc94", "#40202a", bump=0.10, wear=0.35)
    stuff("trouser", "#51463e", "#756658", "#9a8974", "#c2b098", "#29211f")
    paint("bag", dark="#6e4630", mid="#a07048", light="#cc9a68", edge="#f0cc9c", cavity="#38222a", wear=0.8, wear_r=0.012, bump=0.2, ao_dist=0.1, scale=4, rough=0.6)


def linden():
    v = Human("linden", 1.685, 0.310, FACES["linden"], SKIN["linden"], shoulder=(0.162, 1.235), hip=0.90, leg=(0.086, 0.098), arm=(0.290, 0.270), hand=1.06, head_y=-0.040)
    WHO["linden"](v)
    B = Trunk([(0.56, 0.150, 0.132, 0.0), (0.78, 0.152, 0.134, 0.0), (0.90, 0.146, 0.122, 0.0), (1.00, 0.136, 0.110, 0.0), (1.12, 0.156, 0.116, 0.004), (1.22, 0.144, 0.098, 0.010), (1.315, 0.066, 0.070, 0.006)])
    T, K, F = v.at("thighL"), v.at("shinL"), v.at("footL")
    trousers(v, "trouser", (0.086, 0.074, 0.074), low=0.40, seed=8, baggy=0.014)
    for n, s in SIDES:
        K, F = v.at("shin" + n), v.at("foot" + n)
        at = lambda z: F.lerp(K, (z - F.z) / (K.z - F.z))
        v.by(tube([at(0.44), at(0.36), at(0.28), at(0.18)], [0.052, 0.057, 0.050, 0.042], "rust", 28, subdiv=3, ridges=14, ridge=0.055), v.leg(n))
        for z, r in ((0.340, 0.0575), (0.322, 0.0565), (0.262, 0.050)):  # striped, by whoever knitted them
            v.by(tube([at(z) + V((math.cos(a) * r, math.sin(a) * r, 0)) for a in [TAU * j / 14 for j in range(15)]], 0.0048, "linen", 5, subdiv=1, cap=False), v.leg(n))
        for i, z in enumerate((0.402, 0.386)):
            v.by(tube([at(z) + V((math.cos(a) * 0.064, math.sin(a) * 0.066, 0.004 * math.sin(2 * a + i))) for a in [TAU * j / 14 for j in range(15)]], 0.010, "trouser", 6, subdiv=1, cap=False), v.leg(n))
    v.boots("boot", high=0.235, w=1.08, long=1.32, wrinkle=0.006)
    garment(v, B, "linen", None, 0.006, (0.86, 1.33), tris=700)
    arms = sleeves(v, [0.074, 0.064, 0.058, 0.055, 0.058], 0.0, 0.90, crease=0.010, bunch=0.006, seed=3)
    for n in "LR":
        bare_arm(v, n, [0.036, 0.031, 0.030], 0.86, 1.02, 260)
    garment(v, B, "coat", arms, 0.030, (0.86, 1.325), gap=[(0.86, 7), (1.02, 7), (1.20, 20), (1.34, 40)], tris=3000, wrinkle=0.007, inner=0.004, seed=8)
    skirts(v, B, "coat", 0.62, 0.93, 0.034, gap=9, n=8, seed=9, amp=0.034, flare=0.050, nu=60, nv=6, full=0.7)
    lapels(v, B, "rust", 0.044, 1.04, 1.275, 8, 27, w=24)
    collar(v, B, "coat", 1.285, 0.018, 0.060, gap=40, flare=0.026)
    belt(v, B, 0.930, 0.046, r=0.018, at=2)
    studs(v, B, [(s * 17, h) for s in (-1, 1) for h in (0.975, 1.035)], 0.043, 0.013)
    cuffs(v, "rust", 0.80, 0.062, 0.040)
    v.hands(slim=0.92, claw=0.40, rough=1.1)
    shawl(v, (0, -0.012, 1.338), 0.088, 0.088, 0.034, "wheat", 1500, knot=((0.030, -0.118, 1.288), (0.030, 0.026, 0.030)), tail=(tail_on(B, 13, 1.10, 1.27, 0.060, 0.056), 7))
    # the bag, stuffed with letters
    local, c, X, N = satchel(v, B, 82, 0.735, 0.085, (0.300, 0.115, 0.235), "bag", strap=(-30, 1.265, 40), strap_r=0.015)
    for i, (x, r, h) in enumerate(((-0.10, -14, 0.105), (-0.03, 7, 0.135), (0.055, 15, 0.100), (0.10, -8, 0.080))):
        q = box((0.085, 0.007, h), "paper", 0.002, 1)
        q = xf(q, V(c + X * x + N * (-0.030 + 0.016 * i)) + V((0, 0, 0.118 + 0.02 * (i == 1))), (-6 + 5 * i, r, 82))
        v.by(q, v.skirt(0.35))
    return v


if __name__ == "__main__":
    person(linden, paints)
