"""Barnaby, whom everybody meets on the road, and one person in each of the later lands. Usage: roadfolk.py barnaby|ansel|hester|tamsin|umber [as nell.py]

What they hold upright (his lantern and stick, Ansel's bell, Hester's crook, Tamsin's signal, Umber's pipe) is in props of their own: see lights.py.
"""
from heads import FACES, SKIN, WHO, glasses
from keepers import coil, straw
from wardrobe import *


def paints():
    straw()
    stuff("teal", "#1f5058", "#35747a", "#64a09e", "#a8d0c6", "#12303c", bump=0.10, wear=0.35)
    stuff("moss", "#454f38", "#626f4e", "#8c9871", "#bcc4a2", "#252c24")
    stuff("berry", "#74342e", "#9c5044", "#c47e6c", "#e4b29e", "#38191c", bump=0.10, wear=0.35)
    stuff("trouser", "#4a4440", "#686058", "#8e8478", "#b8aea0", "#26222a")
    stuff("fleece", "#a8967c", "#cdbda2", "#eadec8", "#fff6e6", "#6e6054", bump=0.22, wear=0.3)
    stuff("brown", "#4e3a32", "#6e5447", "#967a66", "#c8ac94", "#281d1e")
    stuff("slate", "#3c4c62", "#586e88", "#8298b0", "#b8c8d6", "#1e283a")
    stuff("mustard", "#8c6a30", "#b48e48", "#d4b474", "#f0dcaa", "#4c3622", bump=0.10, wear=0.35)
    stuff("mist", "#5c7078", "#7f959a", "#aabcbc", "#d6e2de", "#33424c")
    stuff("rust", "#7e4632", "#a5664a", "#ca9276", "#e8c2a4", "#40231e")
    stuff("navy", "#2b3144", "#40485c", "#667084", "#a0acc0", "#141828")
    stuff("mauve", "#4e3c50", "#6e5870", "#968098", "#c4b0c4", "#281e2e")
    stuff("honey", "#8e6838", "#b68c54", "#d6b27e", "#f0d8ac", "#4e3626", bump=0.12, wear=0.3)
    stuff("leatherapron", "#5e4232", "#7e5c46", "#a07e62", "#ccaa88", "#2c1e1c", wear=0.8)
    paint("honeyglass", dark="#9a6428", mid="#cc9444", light="#eec47c", edge="#fff0cc", cavity="#4e3020", wear=0.3, wear_r=0.004, bump=0.0, rough=0.16)
    stuff("felt", "#4e4038", "#6c5a4e", "#907c6c", "#bca894", "#28201e")


def barnaby():
    v = Human("barnaby", 1.60, 0.330, FACES["barnaby"], SKIN["barnaby"], shoulder=(0.185, 1.140), hip=0.68, leg=(0.100, 0.115), arm=(0.245, 0.225), hand=1.10, head_y=-0.085)
    WHO["barnaby"](v)
    B = Trunk([(0.44, 0.205, 0.195, 0.0), (0.60, 0.222, 0.215, -0.012), (0.76, 0.226, 0.220, -0.026), (0.90, 0.212, 0.186, -0.016), (1.04, 0.190, 0.146, 0.004), (1.14, 0.156, 0.116, 0.014), (1.23, 0.082, 0.086, -0.004)])
    v.boots("boot", high=0.24, w=1.14, long=1.16, wrinkle=0.007)
    trousers(v, "trouser", (0.112, 0.090, 0.088), low=0.20, seed=3, tris=1300, baggy=0.012)
    garment(v, B, "linen", None, 0.004, (0.66, 1.24), tris=700)
    garment(v, B, "berry", None, 0.016, (0.60, 1.18), gap=[(0.60, 8), (0.66, 1), (1.02, 1), (1.19, 28)], tris=1100, inner=0.006)
    studs(v, B, [(3, h) for h in (0.70, 0.78, 0.86, 0.94)], 0.026, 0.0135)
    arms = sleeves(v, [0.086, 0.074, 0.067, 0.064, 0.068], 0.0, 0.96, crease=0.011, bunch=0.010, seed=6)
    garment(v, B, "moss", arms, 0.036, (0.62, 1.235), gap=[(0.60, 24), (0.80, 20), (1.05, 28), (1.24, 54)], tris=2800, wrinkle=0.007, inner=-0.004, seed=2)
    skirts(v, B, "moss", 0.360, 0.68, 0.040, gap=23, n=8, seed=4, amp=0.040, flare=0.050, nu=56, nv=7, full=0.6)
    lapels(v, B, "moss", 0.050, 0.86, 1.14, 21, 38, w=20)
    for s in (-1, 1):
        patch_pocket(v, B, s * 58, 0.515, 0.074, "moss", 32, 0.105)
    v.by(tube([B.on(66, 0.60, 0.085), B.on(63, 0.72, 0.100)], 0.012, "paper", 8), v.skirt(0.4))
    cuffs(v, "berry", 0.93, 0.071, 0.034)
    v.hands(slim=1.05, claw=0.42, rough=1.35, tris=660)
    shawl(v, (0, -0.020, 1.180), 0.128, 0.122, 0.040, "teal", 2100, tail=(tail_on(B, 26, 0.76, 1.13, 0.074, 0.080), 11), knot=((0.075, -0.155, 1.140), (0.040, 0.034, 0.036)))
    # his whole shop, in one round bundle wider than himself: roped canvas, patched with whatever was left over
    back = lambda x, y, z: V((x, 0.235 + y, z))
    c, R = np.array((0.0, 0.310, 1.150)), np.array((0.415, 0.330, 0.470))
    ropes = [math.radians(k * 45 + 20) for k in range(8)]

    def bundle(p, grow=0.0):
        q = (p - c) / R
        r = np.linalg.norm(q, axis=1)
        a = np.arctan2(q[:, 0], q[:, 2])
        far = np.clip(np.arccos(np.clip(q[:, 1] / np.maximum(r, 1e-6), -1, 1)) / math.radians(60), 0, 1.4)
        full = 0.030 * (np.abs(np.sin((a - ropes[0]) * 4)) ** 0.6 - 0.6) * S2(far / 0.5) - 0.024 * np.exp(-((far - 1.0) / 0.10) ** 2)  # it swells between the ropes
        full += 0.006 * np.sin(q[:, 0] * 11 + q[:, 2] * 7) + 0.004 * np.sin(q[:, 2] * 19 - q[:, 0] * 9)
        return np.maximum((r - 1) * R.min() - full - grow, 0.262 - p[:, 1])
    v.by(model(bundle, c - R - 0.06, c + R + 0.06, 0.0105, "brown", 2600), "chest")

    def on(far, a):  # a place on the bundle: degrees from its hindmost point, and the way round
        f = math.radians(far)
        d = np.array((math.sin(f) * math.sin(a), math.cos(f), math.sin(f) * math.cos(a)))
        lo, hi = 0.5, 1.4
        for _ in range(18):
            m = (lo + hi) / 2
            lo, hi = (m, hi) if bundle((c + d * R * m)[None])[0] < 0 else (lo, m)
        return V(c + d * R * (lo + 0.012))
    for a in ropes:
        v.by(tube([on(f, a) for f in (3, 20, 40, 60, 78, 92)], 0.0125, "straw", 6, subdiv=2), "chest")
    v.by(tube([on(60, k * TAU / 32) for k in range(33)], 0.0125, "straw", 6, subdiv=1), "chest")
    v.by(ball(on(0, 0), 0.030, "straw", sides=10), "chest")
    for a0, a1, f0, f1, cloth_ in ((22, 62, 24, 56, "mustard"), (158, 198, 64, 88, "teal"), (-66, -28, 64, 90, "berry"), (-112, -72, 26, 55, "slate")):
        v.by(sheet(lambda s, t: on(f0 + (f1 - f0) * t, math.radians(a0 + (a1 - a0) * s)) * 1.0 + V((0, 0.004, 0)), 7, 6, cloth_, 0.010), "chest")
        edge = [(s, 0.08) for s in (0.1, 0.3, 0.5, 0.7, 0.9)] + [(s, 0.92) for s in (0.1, 0.3, 0.5, 0.7, 0.9)]
        v.by(stitches([on(f0 + (f1 - f0) * t, math.radians(a0 + (a1 - a0) * s)) + V((0, 0.012, 0)) for s, t in edge], "thread"), "chest")
    # what would not go in: a blanket across the top, and maps standing up behind it
    for s in (-1, 1):
        v.by(tube([B.on(180 - s * 38, 0.84, 0.05), B.on(s * 72, 0.92, 0.046), B.on(s * 46, 1.06, 0.056), V((s * 0.135, -0.01, 1.232)), back(s * 0.155, 0.04, 1.20)], 0.0175, "hide", 7, subdiv=5), v.torso)
    z, r, w, d = 1.655, 0.098, 0.70, 0.030
    v.by(aim(cyl(r, w, "berry", 20, 0.024), back(-w / 2, d, z), (1, 0, 0)), "chest")
    for s in (-1, 1):  # the end of a roll is a spiral
        v.by(tube([back(s * (w / 2 + 0.002), d + math.sin(t) * r * (1 - t / 17) * 0.88, z + math.cos(t) * r * (1 - t / 17) * 0.88) for t in [k * 0.74 for k in range(21)]], 0.0055, "thread", 4, subdiv=1), "chest")
        v.by(aim(arc(r - 0.004, r + 0.011, -0.016, 0.016, 0, 360, "hide", 20, 0.003, 0.003), back(s * w * 0.29, d, z), (1, 0, 0)), "chest")
    for x, L, tilt, m in ((-0.120, 0.44, -13, "paper"), (-0.045, 0.36, 3, "linen"), (-0.195, 0.33, -27, "paper"), (0.040, 0.40, 14, "paper"), (0.115, 0.30, 26, "linen")):
        o, d_ = back(x, 0.145, 1.500), V((math.sin(math.radians(tilt)), 0.16, 1)).normalized()
        v.by([aim(cyl(0.036, L, m, 12, 0.005), o, d_), aim(arc(0.035, 0.043, -0.010, 0.010, 0, 360, "teal", 12, 0.002, 0.002), o + d_ * L * 0.70, d_), aim(cyl(0.018, 0.004, "hide", 10, 0.001), o + d_ * (L - 0.001), d_)], "chest")
    k = back(-0.430, 0.060, 0.860)  # the kettle that goes with good advice
    v.by([xf(lathe([(0.0, -0.085), (0.070, -0.085), (0.096, -0.030), (0.084, 0.040), (0.045, 0.070), (0.0, 0.076)], "iron", 20, 0.0), k), ball(k + V((0, 0, 0.088)), 0.015, "brass", sides=10),
          tube([k + V((-0.070, 0.02, -0.01)), k + V((-0.125, 0.03, 0.02)), k + V((-0.145, 0.035, 0.070))], [0.023, 0.016, 0.012], "iron", 9), tube([k + V((0, -0.076, 0.035)), k + V((0, -0.045, 0.135)), k + V((0, 0.045, 0.135)), k + V((0, 0.076, 0.035))], 0.0085, "brass", 7),
          tube([k + V((0, 0, 0.128)), back(-0.385, 0.05, 1.10)], 0.007, "straw", 6)], "chest")
    q = back(0.435, 0.060, 0.900)  # a pan and a copper pot on the other side
    v.by([aim(lathe([(0.0, 0.0), (0.072, 0.0), (0.096, 0.030), (0.089, 0.030), (0.067, 0.008), (0.0, 0.008)], "brass", 20), q, (1, 0.1, 0.05)), tube([q + V((0.012, 0, 0.088)), q + V((0.0, 0.0, 0.250))], 0.009, "iron", 7)], "chest")
    e = back(0.330, 0.250, 0.700)
    v.by([xf(lathe([(0.0, -0.065), (0.062, -0.065), (0.086, -0.020), (0.070, 0.045), (0.082, 0.060), (0.072, 0.060), (0.0, 0.050)], "brass", 18, 0.0), e), tube([e + V((-0.060, 0, 0.05)), e + V((-0.02, 0, 0.16)), e + V((0.060, 0, 0.05))], 0.006, "iron", 6)], "chest")
    # the bracket his lantern hangs from, over the left shoulder where he can see by it
    v.by([tube([back(0.250, 0.060, 1.40), back(0.290, 0.06, 1.74), back(0.262, 0.02, 1.985), back(0.310, -0.10, 2.055), back(0.335, -0.215, 2.030)], [0.015, 0.014, 0.012, 0.010, 0.007], "iron", 8, subdiv=5), aim(cyl(0.022, 0.05, "brass", 10, 0.005), back(0.262, 0.06, 1.52), (0.1, 0.1, 1))], "chest")
    return v


def ansel():
    v = Human("ansel", 2.17, 0.370, FACES["ansel"], SKIN["ansel"], shoulder=(0.285, 1.660), hip=1.02, leg=(0.135, 0.150), arm=(0.360, 0.330), hand=1.42, head_y=-0.085)
    WHO["ansel"](v)
    B = Trunk([(0.74, 0.285, 0.265, 0.0), (0.92, 0.305, 0.292, -0.012), (1.12, 0.308, 0.296, -0.028), (1.32, 0.296, 0.254, -0.018), (1.50, 0.290, 0.206, 0.004), (1.64, 0.240, 0.164, 0.018), (1.75, 0.130, 0.124, 0.006)])
    v.boots("felt", high=0.40, w=1.42, long=1.34, tris=700, wrinkle=0.010)
    for n in "LR":  # fleece turned down over the tops
        K, F = v.at("shin" + n), v.at("foot" + n)
        v.by(aim(arc(0.098, 0.146, -0.040, 0.036, 0, 360, "fleece", 20, 0.016, 0.010), F.lerp(K, (0.40 - F.z) / (K.z - F.z)), K - F), v.leg(n))
    trousers(v, "trouser", (0.150, 0.118, 0.106), low=0.37, seed=5, tris=1200, baggy=0.014)
    garment(v, B, "linen", None, 0.004, (1.00, 1.76), tris=800)
    garment(v, B, "slate", None, 0.018, (0.92, 1.70), gap=[(0.92, 10), (1.00, 1), (1.46, 1), (1.71, 30)], tris=1300, inner=0.006)
    studs(v, B, [(3, h) for h in (1.06, 1.17, 1.28, 1.39)], 0.030, 0.0175)
    # a sheepskin coat, the wool inside
    arms = sleeves(v, [0.128, 0.112, 0.102, 0.096, 0.100], 0.0, 0.92, crease=0.014, bunch=0.012, seed=3)
    garment(v, B, "brown", arms, 0.044, (0.96, 1.755), gap=[(0.95, 30), (1.20, 25), (1.50, 32), (1.76, 58)], tris=3000, wrinkle=0.008, inner=-0.004, vox=0.0095, seed=8)
    skirts(v, B, "brown", 0.600, 1.03, 0.048, gap=29, n=8, seed=2, amp=0.040, flare=0.050, nu=56, nv=7, full=0.6)
    lump = lambda i: 1 + 0.16 * math.sin(i * 2.7) + 0.10 * math.sin(i * 5.1)
    for s in (-1, 1):
        g = [(0.62, 29), (0.80, 30), (1.00, 30), (1.20, 26), (1.50, 33), (1.66, 46), (1.735, 66)]
        v.by(tube([B.on(s * a, h, 0.062) for h, a in g], [0.030 * lump(i) for i in range(7)], "fleece", 9, subdiv=5, wobble=0.12, seed=s + 4), v.skirt(0.5))
    v.by(B.ring(0.604, 0.118, 0.034, "fleece", 9, wave=lambda a: 0.006 * math.sin(7 * a), a0=31, a1=329), v.skirt(0.6))
    v.by(tube([V((0.165 * math.sin(t) * 1.04, 0.006 - 0.150 * math.cos(t), 1.735 + 0.035 * -math.cos(t))) for t in [math.radians(40 + 280 * i / 12) for i in range(13)]], [0.048 * lump(i) for i in range(13)], "fleece", 11, subdiv=2, wobble=0.10, seed=3), "chest")
    for n in "LR":
        E, H = v.at("fore" + n), v.at("hand" + n)
        v.on_arm(aim(arc(0.074, 0.120, -0.034, 0.034, 0, 360, "fleece", 18, 0.016, 0.010), E.lerp(H, 0.915), H - E), n)
    v.hands(slim=1.10, claw=0.40, rough=1.30, tris=720)
    # the rope of the great bell, which he has worn since the night he took it down
    f = lambda t: (lambda a: B.on(math.degrees(a), 1.30 + 0.34 * math.cos(a - 0.95), 0.082 + 0.012 * abs(math.sin(a))))(t)
    for k in (0, 1):
        v.by(tube([f(TAU * i / 26) + V((0, 0, -0.045 * k)) for i in range(27)], 0.0195, "straw", 8, subdiv=1, cap=False), v.torso)
    v.by(coil(B.on(-64, 0.985, 0.110), 0.075, 14, 0.0175, turns=2, rot=(0, 0, -64)), v.skirt(0.4))
    v.by(tube([B.on(-60, 0.93, 0.115), B.on(-58, 0.80, 0.125), B.on(-61, 0.68, 0.135)], [0.018, 0.018, 0.026], "straw", 8), v.skirt(0.4))
    # a knitted hat with a bobble
    dome = blend(0.05, sball((0, 0.055, 0.235), (0.395, 0.440, 0.285)), sball((0.02, 0.13, 0.42), (0.23, 0.25, 0.18)))
    a_ = lambda p: np.arctan2(p[:, 0], p[:, 1] - 0.055)
    onhead(v, lambda p: np.maximum(dome(p) - 0.009 * np.abs(np.sin(a_(p) * 11)), 0.235 - 0.10 * p[:, 1] - p[:, 2]), (-0.50, -0.50, 0.14), (0.50, 0.60, 0.66), "mustard", 2000)
    onhead(v, lambda p: smax(0.02, np.abs(np.hypot(p[:, 0] / 0.392, (p[:, 1] - 0.055) / 0.440) - 1) * 0.40 - 0.036 - 0.007 * np.abs(np.sin(a_(p) * 15)), np.abs(p[:, 2] - 0.245 + 0.10 * p[:, 1]) - 0.066), (-0.52, -0.52, 0.10), (0.52, 0.62, 0.42), "mustard", 1300)
    onhead(v, lambda p: np.linalg.norm(p - (0.03, 0.17, 0.645), axis=1) - 0.092 - 0.012 * np.sin(p[:, 0] * 90) * np.sin(p[:, 1] * 90) * np.sin(p[:, 2] * 90), (-0.12, 0.02, 0.50), (0.18, 0.32, 0.80), "fleece", 420)
    return v


def hester():
    v = Human("hester", 1.86, 0.300, FACES["hester"], SKIN["hester"], shoulder=(0.140, 1.400), hip=0.98, leg=(0.074, 0.084), arm=(0.320, 0.295), hand=1.04, head_y=-0.055)
    WHO["hester"](v)
    B = Trunk([(0.50, 0.165, 0.158, 0.0), (0.80, 0.160, 0.150, 0.0), (0.98, 0.146, 0.132, 0.0), (1.10, 0.118, 0.104, 0.0), (1.24, 0.132, 0.108, -0.008), (1.36, 0.126, 0.092, 0.002), (1.48, 0.050, 0.054, 0.0)])
    for n in "LR":
        T, K, F = v.at("thigh" + n), v.at("shin" + n), v.at("foot" + n)
        v.by(tube([T, K, F.lerp(K, 0.1)], [0.076, 0.050, 0.040], "linen", 10), v.leg(n))
    v.boots("hide", high=0.34, w=0.96, long=1.14, wrinkle=0.006)
    skirts(v, B, "mist", 0.260, 1.10, 0.014, n=10, seed=3, amp=0.044, flare=0.060, nu=76, nv=11, full=0.8)
    arms = sleeves(v, [0.062, 0.054, 0.049, 0.047], 0.0, 0.50, crease=0.008, seed=2)
    garment(v, B, "mist", arms, 0.010, (1.07, 1.490), tris=2100, wrinkle=0.005, k=0.028)
    for n in "LR":
        rolled(v, n, 0.052, "mist", "linen", 0.0125)
        bare_arm(v, n, [0.040, 0.042, 0.036, 0.030, 0.028], 0.50, 1.02, 440)
    # an apron with a bib and three pockets, and what has to be planted today
    v.by(B.hang(0.420, 1.110, "rust", -70, 70, off=0.034, thick=0.013, fold=folds(6, 6), amp=0.022, flare=0.062, nu=34, nv=9), v.skirt(0.75))
    v.by(B.hang(1.115, 1.330, "rust", -34, 34, off=0.030, thick=0.012, nu=12, nv=5), v.torso)
    v.by(B.ring(1.110, 0.032, 0.0125, "rust", 7), v.torso)
    for s in (-1, 1):
        v.by(tube([B.on(s * 29, 1.32, 0.036), B.on(s * 36, 1.40, 0.034), V((s * 0.088, 0.010, 1.462)), B.on(180 - s * 26, 1.38, 0.026), B.on(180 - s * 8, 1.12, 0.028)], 0.0125, "rust", 7, subdiv=5), v.torso)
        v.by(aim(cyl(0.013, 0.009, "brass", 12, 0.002), B.on(s * 28, 1.312, 0.042), V((s * 0.5, -1, 0.1))), v.torso)
        v.by(ball(B.on(180 - s * 14, 1.10, 0.046), (0.054, 0.018, 0.030), "rust", (0, s * 24, 0), 12), v.torso)
    for a in (-42, 0, 42):
        v.by(B.hang(0.760, 0.905, "rust", a - 17, a + 17, off=0.062, thick=0.011, nu=8, nv=4, flare=0.010), v.skirt(0.5))
        v.by(stitches([B.on(a - 16 + 32 * i / 8, 0.770, 0.080) for i in range(9)], "thread"), v.skirt(0.5))
    for a, h, k in ((-47, 0.07, 1), (-42, 0.10, -1), (-37, 0.06, 1), (40, 0.085, -1), (45, 0.06, 1)):  # seedlings
        o = B.on(a, 0.895, 0.072)
        top = o + V((0.012 * k, -0.018, h))
        v.by([tube([o, o.lerp(top, 0.6) + V((0, -0.006, 0)), top], 0.0042, "moss", 5)] + [xf(ball((0, 0, 0), (0.024, 0.011, 0.0048), "moss", sides=9), top + V((s * 0.019, 0, 0.004)), (0, s * -28, 20 * k)) for s in (-1, 1)], v.skirt(0.5))
    o = B.on(-3, 0.90, 0.074)  # the trowel
    v.by([tube([o + V((0, 0, -0.02)), o + V((0.004, -0.010, 0.050))], 0.0075, "iron", 7), tube([o + V((0.004, -0.010, 0.048)), o + V((0.008, -0.018, 0.128))], [0.0115, 0.0135], "wood", 9)], v.skirt(0.5))
    v.hands(slim=0.92, claw=0.42, rough=1.30, tris=620)
    collar(v, B, "linen", 1.452, 0.004, 0.036, gap=12, flare=0.008, thick=0.010)
    hat(v, "straw", "rust", rx=0.340, ry=0.400, y=0.100, z=0.225, high=0.230, top=0.80, brim=0.300, droop=0.070, dent=0.0, curl=0.05, tilt=-15, tris=1900, soft=0.05, wave=0.022)
    # a few beans in the band, for luck or for planting
    for i, x in enumerate((0.10, 0.17, 0.235)):
        y = 0.10 - 0.415 * math.sqrt(max(0, 1 - (x / 0.355) ** 2))
        v.by(xf(ball((0, 0, 0), (0.0055, 0.0055, 0.021), "moss", sides=8), v.C + V((x, y - 0.030, 0.400 + 0.02 * i)) * v.h, (8, 24 - 14 * i, 0)), "head")
    return v


def tamsin():
    v = Human("tamsin", 1.44, 0.300, FACES["tamsin"], SKIN["tamsin"], shoulder=(0.124, 1.025), hip=0.67, leg=(0.066, 0.076), arm=(0.230, 0.212), hand=0.94, head_y=-0.030)
    WHO["tamsin"](v)
    B = Trunk([(0.36, 0.146, 0.138, 0.0), (0.56, 0.134, 0.126, 0.0), (0.68, 0.122, 0.112, 0.0), (0.78, 0.106, 0.094, 0.0), (0.90, 0.124, 0.100, -0.006), (1.00, 0.112, 0.084, 0.004), (1.10, 0.048, 0.052, 0.002)])
    v.boots("boot", high=0.27, w=1.06, long=1.10, wrinkle=0.006)
    trousers(v, "linen", (0.080, 0.068, 0.070), low=0.235, seed=4, tris=1100, baggy=0.014)
    garment(v, B, "linen", None, 0.004, (0.60, 1.105), tris=700)
    for i, z in enumerate((0.80, 0.855, 0.91, 0.965)):  # a sailor's stripes
        v.by(B.ring(z, 0.0055, 0.0066, "slate", 5), v.torso)
    belt(v, B, 0.700, 0.020, "hide", 0.020, "brass", at=-4)
    # her captain's coat, for somebody twice as wide
    arms = sleeves(v, [0.078, 0.068, 0.064, 0.064, 0.070], 0.0, 0.93, crease=0.012, bunch=0.013, seed=5)
    garment(v, B, "navy", arms, 0.038, (0.66, 1.095), gap=[(0.65, 32), (0.80, 28), (0.98, 34), (1.10, 58)], tris=2900, wrinkle=0.008, inner=-0.004, seed=7)
    skirts(v, B, "navy", 0.190, 0.72, 0.042, gap=31, n=8, seed=6, amp=0.046, flare=0.066, nu=60, nv=9, full=0.65, hem=lambda a: 0.012 * math.sin(a * 2))
    for s in (-1, 1):
        g = [(0.21, 34), (0.40, 33), (0.60, 32), (0.80, 30), (0.98, 37)]
        v.by(tube([B.on(s * a, h, 0.060 + 0.050 * max(0, 0.7 - h)) for h, a in g], 0.0072, "brass", 6, subdiv=5), v.skirt(0.65))  # braid along the edge
        for h, a in ((0.76, 40), (0.84, 39), (0.92, 42)):
            v.by(aim(ball((0, 0, 0), (0.0145, 0.0145, 0.007), "brass", sides=12), B.on(s * a, h, 0.054), B.on(s * a, h, 0.2) - B.on(s * a, h, 0.0)), v.torso)
        S = v.at("arm" + ("L" if s > 0 else "R"))  # epaulettes as wide as her ambition
        c = S + V((s * 0.004, 0.0, 0.074))
        v.by([xf(ball((0, 0, 0), (0.068, 0.058, 0.015), "brass", sides=16), c, (0, s * 20, 0))] + [tube([c + V((s * (0.016 + 0.046 * math.cos(t)), 0.054 * math.sin(t), -0.010 - 0.014 * math.cos(t))), c + V((s * (0.024 + 0.055 * math.cos(t)), 0.062 * math.sin(t), -0.050 - 0.016 * math.cos(t)))], [0.0060, 0.0072], "honey", 5, subdiv=1) for t in [math.radians(-78 + 156 * i / 10) for i in range(11)]],
             lambda p, n=("L" if s > 0 else "R"): {"chest": 0.6, "arm" + n: 0.4})
    collar(v, B, "navy", 1.055, 0.026, 0.070, gap=38, flare=0.026, thick=0.013)
    for n in "LR":  # sleeves turned back twice, and still over her knuckles
        E, H = v.at("fore" + n), v.at("hand" + n)
        v.on_arm(aim(arc(0.052, 0.076, -0.034, 0.034, 0, 360, "mustard", 18, 0.005, 0.007), E.lerp(H, 0.86), H - E), n)
        v.on_arm(aim(arc(0.070, 0.0795, -0.0045, 0.0045, 0, 360, "brass", 18, 0.002, 0.002), E.lerp(H, 0.78), H - E), n)
    v.hands(slim=0.90, claw=0.42, rough=1.0, tris=560)
    # a neckerchief, and the captain's spyglass through her belt
    shawl(v, (0, -0.004, 1.082), 0.074, 0.074, 0.018, "berry", 800, ribs=2.0, knot=((0.0, -0.086, 1.052), (0.021, 0.018, 0.020)))
    o, d = B.on(-22, 0.76, 0.060), V((-0.30, -0.16, -1)).normalized()
    v.by([aim(cyl(0.021, 0.115, "hide", 14, 0.004), o, d), aim(cyl(0.016, 0.075, "brass", 14, 0.003), o - d * 0.072, d), aim(arc(0.019, 0.0255, -0.007, 0.007, 0, 360, "brass", 14, 0.002, 0.002), o + d * 0.112, d), aim(arc(0.014, 0.0205, -0.005, 0.005, 0, 360, "brass", 14, 0.002, 0.002), o - d * 0.072, d)], v.torso)
    v.by([aim(cyl(0.024, 0.175, "paper", 14, 0.004), B.on(24, 0.79, 0.058), V((0.35, -0.10, -1))), aim(arc(0.023, 0.029, -0.008, 0.008, 0, 360, "berry", 14, 0.002, 0.002), B.on(24, 0.79, 0.058) + V((0.35, -0.10, -1)).normalized() * 0.05, V((0.35, -0.10, -1)))], v.torso)
    # his hat hangs down her back; she has not dared to put it on
    H_ = V((0.0, 0.250, 0.985))
    v.by([aim(melt([ball((0, 0, 0.030), (0.105, 0.105, 0.070), "navy", sides=20), ball((0, 0, 0), (0.205, 0.165, 0.016), "navy", sides=26)], 0.010, 4, 0.5), H_, V((0, 1, 0.10))), aim(arc(0.100, 0.112, 0.006, 0.026, 0, 360, "brass", 24, 0.002, 0.002), H_, V((0, 1, 0.10)))], "chest")
    return v


def umber():
    v = Human("umber", 1.46, 0.320, FACES["umber"], SKIN["umber"], shoulder=(0.180, 1.020), hip=0.62, leg=(0.098, 0.110), arm=(0.225, 0.205), hand=1.18, head_y=-0.085)
    WHO["umber"](v)
    glasses(v)
    B = Trunk([(0.36, 0.230, 0.215, 0.0), (0.52, 0.232, 0.214, 0.0), (0.66, 0.212, 0.192, 0.0), (0.76, 0.196, 0.172, -0.004), (0.88, 0.196, 0.166, -0.012), (0.98, 0.172, 0.136, 0.006), (1.10, 0.080, 0.086, -0.004)])
    for n in "LR":
        T, K, F = v.at("thigh" + n), v.at("shin" + n), v.at("foot" + n)
        v.by(tube([T, K, F], [0.090, 0.066, 0.050], "linen", 9), v.leg(n))
    v.boots("boot", high=0.17, w=1.08, long=1.02, tris=520)
    skirts(v, B, "mauve", 0.120, 0.765, 0.014, n=11, seed=8, amp=0.050, flare=0.050, nu=80, nv=9, full=0.8)
    arms = sleeves(v, [0.084, 0.074, 0.068, 0.066], 0.0, 0.50, crease=0.010, seed=4)
    garment(v, B, "mauve", arms, 0.010, (0.73, 1.105), tris=2100, wrinkle=0.006)
    for n in "LR":
        rolled(v, n, 0.072, "mauve", "linen", 0.0155)
        bare_arm(v, n, [0.056, 0.058, 0.050, 0.040, 0.037], 0.49, 1.02, 460)
    v.hands(slim=1.05, claw=0.44, rough=1.35, tris=640)
    # a leather apron with the scars of forty years of sparks
    v.by(B.hang(0.215, 0.770, "leatherapron", -64, 64, off=0.036, thick=0.015, fold=folds(4, 9), amp=0.014, flare=0.050, nu=30, nv=8), v.skirt(0.75))
    v.by(B.hang(0.770, 0.935, "leatherapron", -38, 38, off=0.030, thick=0.014, nu=12, nv=4), v.torso)
    belt(v, B, 0.768, 0.040, "boot", 0.018, "brass", at=8)
    v.by(B.hang(0.440, 0.600, "leatherapron", -40, 14, off=0.068, thick=0.013, nu=12, nv=4), v.skirt(0.6))
    v.by(stitches([B.on(-39 + 52 * i / 12, 0.452, 0.086) for i in range(13)], "thread"), v.skirt(0.6))
    w = v.skirt(0.6)
    o = B.on(-32, 0.59, 0.080)  # shears, paddle, rod
    v.by([aim(arc(0.016, 0.0225, -0.0035, 0.0035, 0, 360, "iron", 14, 0.001, 0.001), o + V((s * 0.020, -0.004, 0.052)), V((-0.5, -1, 0))) for s in (-1, 1)] + [tube([o + V((s * 0.012, 0, 0.034)), o + V((-s * 0.004, 0, -0.04))], 0.0055, "iron", 6) for s in (-1, 1)], w)
    o = B.on(-14, 0.59, 0.082)
    v.by([tube([o, o + V((0.0, -0.010, 0.075))], 0.0085, "wood", 7), xf(box((0.048, 0.013, 0.075), "wood", 0.006), o + V((0, -0.014, 0.108)), (6, 0, 0))], w)
    o = B.on(4, 0.59, 0.082)
    v.by([tube([o, o + V((0.006, -0.012, 0.130))], 0.0065, "iron", 7), ball(o + V((0.007, -0.013, 0.138)), 0.015, "honeyglass", sides=12)], w)
    # beads of glass at her waist, one for every apprentice
    P = [B.on(18 + 46 * i / 9, 0.745 - 0.10 * math.sin(math.pi * i / 9), 0.068 + 0.012 * math.sin(math.pi * i / 9)) for i in range(10)]
    v.by([tube(P, 0.003, "thread", 5, subdiv=2)] + [ball(q, 0.0135 + 0.003 * (i % 3), ("honeyglass", "teal", "honeyglass", "slate")[i % 4], sides=11) for i, q in enumerate(P[1:-1])], v.torso)
    # honey-coloured shawl, crossed and pinned
    f = folds(8, 5)
    def wrap_(u, t):
        d = -10 + 356 * u
        a, k = math.radians(d), 1 - t
        side = abs(math.sin(a)) ** 1.6
        return B.on(d, 1.062 - (0.20 + 0.15 * max(0, -math.cos(a)) ** 3) * k + 0.105 * side * math.sin(math.pi * min(1, k * 1.5)), 0.030 + 0.110 * side * math.sin(min(1, k * 2.0) * math.pi / 2) + 0.034 * k + 0.018 * k * f(a) + 0.018 * max(0, u - 0.93) / 0.07)
    v.by(sheet(wrap_, 64, 8, "honey", 0.016), v.torso)
    for i in range(44):
        q = wrap_((i + 0.5) / 44, 0.0)
        v.by(tube([q, q + V((0, 0, -0.024)), q + V((0.002 * (i % 3 - 1), 0, -0.046))], [0.0060, 0.0048, 0.0070], "honey", 4), v.torso)
    shawl(v, (0, -0.020, 1.085), 0.106, 0.100, 0.026, "honey", 1000, ribs=3.5)
    v.by([ball(B.on(-5, 0.975, 0.080), (0.022, 0.012, 0.026), "teal", sides=14), aim(arc(0.021, 0.029, -0.004, 0.004, 0, 360, "brass", 16, 0.002, 0.002), B.on(-5, 0.975, 0.082), V((0, -1, 0.15)))], "chest")
    hat(v, "felt", "honey", rx=0.360, ry=0.410, y=0.075, z=0.235, high=0.240, top=0.78, brim=0.235, droop=0.065, dent=0.130, curl=0.03, tilt=-14, tris=1700, soft=0.07, wave=0.026, crease=0.03)
    return v


WHO_ = dict(barnaby=barnaby, ansel=ansel, hester=hester, tamsin=tamsin, umber=umber)
if __name__ == "__main__":
    for n in [a for a in sys.argv[1:] if a in WHO_] or WHO_:
        person(WHO_[n], paints)
