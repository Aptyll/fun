"""Nell: the baker of Hearthwick, broad and brisk, in her fifties. She stayed when everybody else was lost, and waits for her husband.

A square loaf of a woman: widest at cheeks and jaw, hardly any neck, a short round nose. Dark hair pinned up behind, with a white streak from each temple. Sleeves rolled above
strong forearms, flour to the elbow, a great brown apron, and her husband's scarf, faded and turned once round.
"""
from heads import FACES, SKIN, WHO
from human import *
from wardrobe import tied

BODY = Trunk([(0.40, 0.235, 0.215, 0.0), (0.56, 0.250, 0.225, 0.0), (0.68, 0.246, 0.215, -0.005), (0.79, 0.226, 0.196, -0.012), (0.90, 0.238, 0.206, -0.030), (1.00, 0.226, 0.178, -0.018), (1.08, 0.170, 0.134, 0.010), (1.17, 0.095, 0.095, 0.015)])


def paints():
    stuff("dress", "#27454c", "#3f6a6e", "#66928f", "#a9c8be", "#17262d")
    stuff("apron", "#4e3427", "#74503a", "#97704f", "#c8a27e", "#281a1a", scale=4)
    stuff("linen", "#c6b496", "#e6d8bc", "#f6ecd6", "#fff8e8", "#7e6858")
    stuff("scarf", "#7a4434", "#a4614a", "#c4846a", "#e0b094", "#40202a", bump=0.10, wear=0.35)
    paint("boot", dark="#3e2a24", mid="#5c4034", light="#7e5c48", edge="#b08a68", cavity="#1c1216", wear=0.7, wear_r=0.010, bump=0.2, ao_dist=0.08, scale=5, rough=0.62)
    stuff("thread", "#a89878", "#c8b894", "#dccfae", "#eee2c4", "#6a5a4c")


def body(v):
    B = BODY
    # legs in stockings, under two skirts
    for n, s in SIDES:
        T, K, F = v.at("thigh" + n), v.at("shin" + n), v.at("foot" + n)
        v.by(tube([T, K, F], [0.095, 0.072, 0.052], "linen", 10), v.leg(n))
    v.boots("boot", high=0.19, w=1.12)
    v.by(B.hang(0.155, 0.60, "linen", off=0.016, thick=0.012, fold=folds(9, 5), amp=0.022, flare=0.030, nu=44, nv=5), v.skirt())
    fold = folds(11, 2)
    v.by(B.hang(0.185, 0.79, "dress", off=0.018, thick=0.018, fold=fold, amp=0.050, flare=0.060, nu=80, nv=9, roll=0.007), v.skirt())
    # bodice and rolled sleeves in one piece
    arms = [v.arm_volume(n, [0.098, 0.088, 0.078, 0.074], 0.0, 0.47, crease=0.008, seed=4) for n in "LR"]
    def bodice(p, B=B.volume):
        pull = 0.0045 * np.sin(p[:, 2] * 62 + np.abs(p[:, 0]) * 26) * np.exp(-((p[:, 2] - 0.82) / 0.055) ** 2)  # gathered into the apron's band
        pit = 0.006 * np.sin((np.abs(p[:, 0]) * 0.7 - p[:, 2]) * 78) * np.exp(-((np.abs(p[:, 0]) - 0.20) / 0.05) ** 2 - ((p[:, 2] - 0.99) / 0.07) ** 2)
        blouse = 0.040 * np.exp(-((p[:, 2] - 0.835) / 0.050) ** 2) * (1 - S2((0.22 - np.abs(p[:, 0])) / 0.07) * (p[:, 1] < 0))  # it bags over the band, except under the bib
        return B(p) - 0.010 - pull - pit - blouse
    v.top(bodice, arms, "dress", 2300, z=(0.70, 1.22), x=0.50)
    for n, s in SIDES:
        E, H, A = v.at("fore" + n), v.at("hand" + n), v.at("arm" + n)
        # the roll of the sleeve: three turns of cloth, none quite level
        d = (E - A).normalized()
        for i, (o, r, w) in enumerate(((-0.030, 0.078, 0.019), (-0.004, 0.081, 0.020), (0.018, 0.077, 0.016))):
            c = E + d * o
            u = d.cross(V((0, 1, 0))).normalized()
            q = d.cross(u)
            pts = [c + (u * math.cos(t) + q * math.sin(t)) * r * (1 + 0.03 * math.sin(3 * t + i)) + d * 0.006 * math.sin(t * 2 + i * 2) for t in [TAU * k / 18 for k in range(19)]]
            v.on_arm(tube(pts, w, "dress" if i else "linen", 8, subdiv=1, cap=False), n)
        # strong forearms, flour to the elbow
        f = v.arm_volume(n, [0.060, 0.066, 0.056, 0.041, 0.038], 0.48, 1.02, crease=0, bunch=0)
        base, light, red, *_ = v.tones
        Hn, En = np.array(H), np.array(E)
        def rgb(p, nr):
            t = np.clip(((p - En) @ (Hn - En)) / ((Hn - En) @ (Hn - En)), 0, 1)
            c = base + (light - base) * (0.35 * np.exp(-((t - 0.45) / 0.25) ** 2))[:, None]
            return flour(p, c, 0.62 * S2((t - 0.58 + 0.10 * np.sin(p[:, 1] * 90 + p[:, 2] * 40)) / 0.16))
        lo, hi = np.minimum(En, Hn) - 0.09, np.maximum(En, Hn) + 0.09
        v.on_arm(model(f, lo, hi, 0.0075, "skin", 520, rgb), n)
    v.hands(rough=1.25, slim=1.12, paint=lambda q, c: flour(q, c, 0.50 + 0.25 * S2((q[:, 1] - 0.05) / 0.06)), claw=0.42)
    # apron: skirt with three slow folds, bib, pocket, band and bow
    lap = lambda a: 0.55 * math.sin(a * 4.0 + 0.7) + 0.35 * math.sin(a * 7.3 + 2)
    v.by(B.hang(0.215, 0.80, "apron", -80, 76, off=0.034, thick=0.016, fold=lambda a: fold(a) * 0.7 + 0.25 * lap(a), amp=0.050, flare=0.062, nu=42, nv=8, roll=0.006), v.skirt())
    v.by(B.hang(0.79, 1.02, "apron", -37, 35, off=0.026, thick=0.014, nu=14, nv=7), v.torso)
    v.by(B.ring(0.795, 0.042, 0.017, "apron", 8, wave=lambda a: 0.004 * math.sin(3 * a)), v.torso)
    v.by(B.ring(0.813, 0.040, 0.007, "linen", 6), v.torso)
    for s in (-1, 1):
        a = [B.on(s * 33, 1.015, 0.036), B.on(s * 38, 1.075, 0.034), V((s * 0.135, 0.02, 1.150)), B.on(180 - s * 22, 1.06, 0.03), B.on(180 - s * 6, 0.82, 0.036)]
        v.by(tube(a, 0.014, "apron", 6, subdiv=5), v.torso)
        v.by(aim(cyl(0.017, 0.010, "wood", 12, 0.003), B.on(s * 32, 0.998, 0.040), V((s * 0.5, -1, 0.1))), v.torso)
    v.by(B.hang(0.545, 0.685, "apron", -31, 17, off=0.062, thick=0.014, nu=12, nv=5, roll=-0.004), v.skirt())
    v.by(stitches([B.on(-31 + 48 * t / 12, 0.557, 0.078) for t in range(13)] , "thread"), v.skirt())
    v.by(stitches([B.on(-30, 0.68 - 0.012 * t, 0.077) for t in range(11)] + [], "thread"), v.skirt())
    v.by(stitches([B.on(16, 0.68 - 0.012 * t, 0.077) for t in range(11)], "thread"), v.skirt())
    o = B.on(-18, 0.60, 0.070)
    v.by([tube([o, o + V((-0.010, -0.010, 0.15))], 0.0095, "wood", 7), ball(o + V((-0.012, -0.013, 0.175)), (0.027, 0.013, 0.036), "wood", sides=12)], v.skirt(0.5))
    b = B.on(180, 0.80, 0.055)
    for s in (-1, 1):
        def loop(p, s=s):
            return blend(0.010, sball(b + V((s * 0.055, 0.010, 0.012)), (0.052, 0.022, 0.032)), sball(b, (0.020, 0.024, 0.022)))(p) + 0.004 * np.sin(p[:, 2] * 160)
        v.add(melt([ball(b + V((s * 0.052, 0.012, 0.010)), (0.054, 0.020, 0.034), "apron", (0, s * -20, 0)), ball(b, 0.024, "apron")], 0.010, 3, 0.5), "spine")
        v.by(sheet(lambda a, c, s=s: B.on(180 + s * (5 + 6 * c), 0.79 - 0.22 * c, 0.058 + 0.05 * c) + V(((a - 0.5) * 0.045, 0.006 * math.sin(a * 6), 0)), 4, 7, "apron", 0.011), v.skirt(0.5))
    # Oswin's scarf, once round, its end tucked down
    def roll(p):
        q = p - np.array((0, -0.012, 1.150))
        q = np.stack([q[:, 0], q[:, 1], q[:, 2] - 0.16 * q[:, 1]], 1)
        a = np.arctan2(q[:, 0], -q[:, 1])
        r = np.hypot(q[:, 0] / 1.10, q[:, 1])
        z = q[:, 2] - 0.012 * np.sin(a * 2 + 0.6)
        d = np.sqrt(((r - 0.142) / 1.0) ** 2 + (z / 1.12) ** 2) - 0.045 - 0.005 * np.sin(a * 3 + 1)
        t = np.arctan2(z, r - 0.142) + 0.35 * np.sin(a * 2)  # knitted ribs run along it, with a slow twist, and give way in soft folds
        return 0.8 * (d - 0.0042 * np.abs(np.sin(t * 5.5)) - 0.007 * np.sin(a * 4 + t))
    o = model(roll, (-0.26, -0.26, 1.03), (0.26, 0.26, 1.27), 0.0065, "scarf", 2400)
    p = points(o)
    v.still.append(weigh(o, v.order, {"chest": 0.62, "neck": 0.38}))
    tied(v, (0.080, -0.182, 1.104), (0.046, 0.036, 0.040), "scarf")
    def end(a, c):
        z = 1.095 - 0.21 * c
        q = B.on(17 + 5 * math.sin(c * 4), z, 0.046 + 0.008 * math.sin(c * 6 + a * 2) + 0.005 * abs(math.sin(a * math.pi * 4)))
        return q + V(((a - 0.5) * (0.078 + 0.02 * c), -0.004 * math.cos(a * 9), 0))
    v.by(sheet(end, 16, 9, "scarf", 0.016), v.torso)
    for i in range(6):
        q = end((i + 0.5) / 6, 1.0)
        v.by(tube([q, q + V((0.001 * i, 0, -0.022)), q + V((0.003 * (i - 3), 0, -0.046))], [0.007, 0.006, 0.009], "scarf", 5, subdiv=1), v.torso)


def flour(p, c, k):
    """Dry flour rubbed into the skin: thickest on fingers and the outer side of the arm, in cloudy patches."""
    q = np.asarray(p)
    n = np.array([noise.noise(V(x) * 26) * 0.6 + noise.noise(V(x) * 60) * 0.4 for x in q])
    w = np.clip(np.asarray(k) * (0.62 + 0.9 * n), 0, 0.85)
    return c + (HEX("#efe6d6") - c) * w[:, None]


def nell(headonly=False):
    v = Human("nell", 1.52, 0.330, FACES["nell"], SKIN["nell"], shoulder=(0.205, 1.105), hip=0.66, leg=(0.105, 0.120), arm=(0.235, 0.215), hand=1.12, head_y=-0.045, brow=(0.158, -0.36, 0.150))
    WHO["nell"](v)
    if not headonly:
        body(v)
    return v


if __name__ == "__main__":
    reset()
    basics()
    paints()
    nell().finish()
