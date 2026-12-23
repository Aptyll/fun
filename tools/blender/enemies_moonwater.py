"""Moonwater Gardens' troublemakers.

padcroak    big toad under a lily pad; its tongue drags you out of position
nightbloom  walking lotus: shut it is armour, open it scatters pollen sparks and can be hurt
"""
from jointed import *


def mats():
    paint("toad", dark="#2f8a86", mid="#56bfa8", light="#a0ecc8", edge="#e0ffec", cavity="#24486c", wear=0.35, wear_r=0.02, bump=0.3, ao_dist=0.18, scale=2.6, pits=0.4, rough=0.45)
    paint("cream", dark="#d8c69a", mid="#f4e8c0", light="#fffbe4", cavity="#7f8c84", wear=0.2, wear_r=0.01, bump=0.12, ao_dist=0.14, scale=3, rough=0.5)
    paint("pad", dark="#4d9450", mid="#86c95e", light="#c8f088", edge="#f0ffbe", cavity="#2c5a58", wear=0.9, wear_r=0.015, bump=0.2, ao_dist=0.14, scale=2.2, rough=0.5)
    paint("petal", dark="#9aa2ec", mid="#d6d6ff", light="#ffffff", edge="#ffffff", cavity="#6a62b4", wear=0.7, wear_r=0.012, bump=0.1, ao_dist=0.16, scale=2.0, streak=(1.6, 1.6, 0.4), rough=0.5)
    paint("petal2", dark="#7a86e0", mid="#aab6fa", light="#dfe6ff", edge="#ffffff", cavity="#5450a4", wear=0.7, wear_r=0.012, bump=0.1, ao_dist=0.16, scale=2.0, streak=(1.6, 1.6, 0.4), rough=0.5)
    paint("gold", dark="#d89a34", mid="#ffcc58", light="#fff0a0", edge="#fffbe0", cavity="#8c5a34", wear=0.4, wear_r=0.01, bump=0.1, ao_dist=0.1, scale=3, rough=0.5)
    paint("root", dark="#4c8a78", mid="#7cbc98", light="#b8e8b8", edge="#e8ffd8", cavity="#2c4e66", wear=0.5, wear_r=0.015, bump=0.35, ao_dist=0.14, scale=3, streak=(1.6, 1.6, 0.4), rough=0.65)
    paint("tongue", dark="#e0709a", mid="#ff96b4", light="#ffc4d2", cavity="#9c3c64", wear=0, bump=0.12, ao_dist=0.1, scale=3, rough=0.35)


def lilypad(r, mat="pad", notch=26, wave=0.05, seed=0):
    def fn(u, v):
        a = math.radians(-90 + notch / 2 + (360 - notch) * u)
        k = r * v * (1 + 0.03 * math.sin(a * 5 + seed))
        return (math.cos(a) * k, math.sin(a) * k, 0.10 * r * v ** 3 * (1 + 0.6 * math.sin(a * 4 + seed)) + wave * r * (v - 0.4))
    return shade(fn, 20, 3, mat, 0.03)


def lotus(r, rows=((8, 0.95, 12), (6, 0.75, 50)), mat="petal"):
    p = []
    for n, L, el in rows:
        for k in range(n):
            a, e = TAU * (k + 0.5 * (n % 4)) / n, math.radians(el)
            g = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
            p.append(lay(lock(r * L, r * 0.52, mat, 0.18, 0.35), g * r * 0.15, g, Vector((-g.x, -g.y, 0.6))))
    p.append(ball((0, 0, r * 0.2), (r * 0.22, r * 0.22, r * 0.2), "gold", sides=8))
    return p


def padcroak():
    f = Figure("padcroak")
    f.size, f.floor, f.wide = 1.35, "#7f92b8", 2.1
    f.joint("root", None, (0, 0, 0))
    f.joint("body", "root", (0, 0.10, 0.50))
    f.joint("head", "body", (0, -0.12, 0.74))
    f.joint("jaw", "body", (0, -0.12, 0.62))
    f.joint("pouch", "jaw", (0, -0.42, 0.46))
    f.joint("eye_l", "head", (0.27, -0.34, 0.98))
    f.joint("eye_r", "head", (-0.27, -0.34, 0.98))
    f.joint("pad", "body", (0, 0.10, 0.98))
    # the shot tongue: one metre long, so stretching it along its length by n makes it n metres
    f.joint("tongue", "root", (0, -0.55, 0.66), spare=True)
    f.joint("tongue_tip", "root", (0, -0.55, 0.66), spare=True)
    f.fx("mouth", "body", (0, -0.62, 0.66))
    f.add("body", skin([ball((0, 0.12, 0.52), (0.50, 0.50, 0.40), "toad"), ball((0, 0.38, 0.42), (0.34, 0.32, 0.28), "toad"), ball((0, -0.12, 0.60), (0.47, 0.36, 0.30), "toad")], 620, 0.05, 5, 0.02, 5))
    f.add("body", ball((0, -0.14, 0.655), (0.44, 0.36, 0.10), "tongue", sides=16))  # inside of the mouth
    # upper head: one wide lip-to-lip dome
    f.add("head", skin([ball((0, -0.22, 0.80), (0.52, 0.42, 0.19), "toad"), ball((0.27, -0.29, 0.93), 0.155, "toad"), ball((-0.27, -0.29, 0.93), 0.155, "toad"), ball((0, -0.50, 0.77), (0.28, 0.16, 0.12), "toad")], 620, 0.035, 5))
    f.add("head", tube([(math.sin(a) * 0.51, -0.21 - math.cos(a) * 0.425, 0.71 + 0.035 * abs(math.sin(a))) for a in [math.radians(-105 + 21 * k) for k in range(11)]], 0.036, "cream", 6, subdiv=2))
    for s, n in ((1, "eye_l"), (-1, "eye_r")):
        f.add("head", ball((s * 0.075, -0.64, 0.845), (0.022, 0.018, 0.016), "ink", sides=6))
        c = Vector((s * 0.27, -0.35, 1.005))
        f.add(n, eye(c, (s * 0.38, -0.86, 0.34), 0.112, sides=14))
        d = Vector((s * 0.38, -0.86, 0.34)).normalized()
        f.add(n, aim(ball((0, 0, 0), (0.026, 0.066, 0.02), "ink", sides=8), c + d * 0.078, d))
        # heavy lid slanting inwards, open towards the front
        lid = lathe([(0.150, -0.02), (0.158, 0.03), (0.135, 0.09), (0.07, 0.135), (0.005, 0.145)], "toad", 12)
        f.add(n, xf(lid, c + Vector((0, 0.028, 0.018)), (-34, s * 20, 0)))
    f.add("jaw", skin([ball((0, -0.20, 0.55), (0.49, 0.40, 0.14), "cream"), ball((0, -0.36, 0.50), (0.36, 0.22, 0.12), "cream")], 340, 0.04))
    f.add("jaw", tube([(math.sin(a) * 0.49, -0.21 - math.cos(a) * 0.405, 0.645 + 0.035 * abs(math.sin(a))) for a in [math.radians(-105 + 21 * k) for k in range(11)]], 0.028, "toad", 6, subdiv=2))
    f.add("pouch", ball((0, -0.42, 0.44), (0.30, 0.20, 0.17), "cream", sides=16))
    f.add("pouch", *[aim(ball((0, 0, 0), (0.05, 0.05, 0.02), "glow", sides=8), Vector((0, -0.42, 0.44)) + Vector((d[0] * 0.30, d[1] * 0.20, d[2] * 0.17)), (d[0] / 0.3, d[1] / 0.2, d[2] / 0.17)) for d in ((0, -0.96, -0.28), (0.42, -0.88, -0.2), (-0.42, -0.88, -0.2))])
    # warts, then the lily pad worn as a hat and cloak, with a bloom on it
    rnd = random.Random(2)
    for k in range(16):
        a, e = rnd.uniform(-0.3, math.pi + 0.3), rnd.uniform(0.0, 0.7)
        d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
        f.add("body", ball(Vector((0, 0.14, 0.52)) + Vector((d.x * 0.50, d.y * 0.52, d.z * 0.40)), rnd.uniform(0.028, 0.055), "toad", sides=6))
    f.add("pad", xf(lilypad(0.58), (0, 0.27, 0.95), (-17, 4, 170)), xf(lilypad(0.27, seed=2), (-0.34, 0.52, 0.86), (-40, -30, 60)))
    f.add("pad", [xf(o, (0.12, 0.34, 0.945), (-17, 8, 0)) for o in lotus(0.25)])
    for s, k in ((1, "l"), (-1, "r")):
        limb(f, f"arm_{k}", f"hand_{k}", "body", (s * 0.38, -0.12, 0.44), (s * 0.55, -0.12, 0.26), (s * 0.52, -0.30, 0.10), (0.145, 0.105, 0.09), "toad", (120, 120))
        limb(f, f"leg_{k}", f"shin_{k}", "root", (s * 0.38, 0.34, 0.40), (s * 0.68, 0.08, 0.36), (s * 0.60, 0.36, 0.10), (0.21, 0.155, 0.095), "toad", (170, 150))
        for j, c, L in ((f"hand_{k}", Vector((s * 0.52, -0.32, 0.05)), 0.20), (f"shin_{k}", Vector((s * 0.60, 0.30, 0.05)), 0.30)):
            for q in (-1, 0, 1):
                d = Vector((s * 0.15 + q * 0.55, -1, 0)).normalized()
                e = c + d * L
                f.add(j, tube([c + Vector((0, 0, 0.03)), c + d * L * 0.6 + Vector((0, 0, 0.015)), e], [0.05, 0.036, 0.034], "toad", 6, subdiv=1), ball(e, (0.055, 0.055, 0.036), "cream", sides=8))
    f.add("tongue", tube([(0, -0.55, 0.66), (0, -1.05, 0.66), (0, -1.55, 0.66)], [0.075, 0.055, 0.055], "tongue", 8, subdiv=2))
    f.add("tongue_tip", ball((0, -0.62, 0.66), (0.13, 0.15, 0.10), "tongue", sides=12), ball((0, -0.70, 0.67), (0.085, 0.09, 0.07), "glow", sides=8))
    f.test = {"head": (-24, 0, 0), "jaw": (16, 0, 0), "arm_l": (-40, 0, 0), "leg_l": (0, 0, -25), "shin_r": (40, 0, 0), "pad": (6, 0, 0), "eye_l": (0, 0, 15)}
    return f


def nightbloom():
    f = Figure("nightbloom")
    f.size, f.floor, f.wide = 1.8, "#7f92b8", 2.7
    f.joint("root", None, (0, 0, 0))
    f.joint("body", "root", (0, 0, 0.62))
    f.joint("head", "body", (0, 0, 1.02))
    f.fx("pollen", "head", (0, 0, 1.45))
    f.add("body", skin([ball((0, 0, 0.66), (0.36, 0.36, 0.26), "root"), ball((0, 0, 0.88), (0.22, 0.22, 0.22), "root"), ball((0, 0, 0.46), (0.20, 0.20, 0.16), "root")], 420, 0.045, 5, 0.03, 4))
    for k in range(5):  # skirt of small pads
        a = TAU * k / 5 + 0.3
        o = xf(lilypad(0.27, seed=k), (0, -0.30, 0), (24, 0, 0))
        f.add("body", xf(o, (0, 0, 0.93 - 0.03 * (k % 2)), (0, 0, math.degrees(a))))
    # the heart of the flower is a round, cross little face
    HC = Vector((0, 0, 1.27))
    f.add("head", skin([ball(HC, (0.27, 0.26, 0.25), "gold"), ball(HC + Vector((0, 0, -0.2)), 0.16, "gold")], 300, 0.035))
    for s in (-1, 1):
        f.add("head", eye(HC + Vector((s * 0.108, -0.225, 0.045)), (s * 0.42, -1, 0.28), 0.066, lid="root", tilt=s * 15))
    f.add("head", tube([(-0.07, -0.243, 1.165), (0, -0.262, 1.185), (0.07, -0.243, 1.165)], 0.013, "ink", 5, subdiv=3))
    for k in range(9):  # stamens
        a = TAU * k / 9
        o = Vector((math.cos(a), math.sin(a), 0))
        t = HC + o * 0.20 + Vector((0, 0, 0.36))
        f.add("head", tube([HC + o * 0.10 + Vector((0, 0, 0.2)), HC + o * 0.11 + Vector((0, 0, 0.29)), t], 0.014, "root", 4, subdiv=1), ball(t, (0.034, 0.034, 0.045), "glow" if k % 3 == 0 else "gold", sides=6))

    def petal(L, W, cup, mat, az, base, el):
        def fn(u, v):
            x = u * 2 - 1
            w = W / 2 * math.sin(math.pi * min(1, 0.16 + 0.84 * v) ** 0.85) ** 0.75 if v < 1 else 0.004
            w = max(w, 0.004)
            bend = cup * L * (0.55 * v * v - 0.35 * v)
            return (x * w, -bend - W * 0.16 * x * x * (w / (W / 2)), L * v)
        o = shade(fn, 4, 6, mat, 0.028)
        # grow outwards from the middle at elevation el, hollow side in
        xf(o, rot=(-(90 - el), 0, 180))
        a = math.degrees(az) - 90
        return xf(o, base, (0, 0, a))
    # rest pose is open; turning a petal about its own tangent by about 55 degrees shuts it over the face
    N = 6
    for k in range(N):
        a = -math.pi / 2 + TAU * k / N
        o = Vector((math.cos(a), math.sin(a), 0))
        n = f"petal_{k + 1}"
        base = Vector((0, 0, 1.00)) + o * 0.18
        f.joint(n, "head", base)
        f.add(n, petal(0.80, 0.72, -0.55, "petal2", a, base, 16))
        b = a + TAU / N / 2
        q = Vector((math.cos(b), math.sin(b), 0))
        f.add(n, petal(0.60, 0.50, -0.5, "petal", b, Vector((0, 0, 1.05)) + q * 0.16, 36))
    for n, a in (("fl", -50), ("fr", -130), ("bl", 40), ("br", 140)):
        r = math.radians(a)
        o = Vector((math.cos(r), math.sin(r), 0))
        up = Vector((0, 0, 1))
        A, B, D = o * 0.22 + up * 0.56, o * 0.62 + up * 0.52, o * 0.74 + up * 0.10
        limb(f, f"leg_{n}", f"shin_{n}", "body", A, B, D, (0.125, 0.105, 0.075), "root", (110, 110))
        t = Vector((-o.y, o.x, 0))
        for q in (-1, 0, 1):
            w = (o + t * q * 0.9).normalized()
            f.add(f"shin_{n}", tube([D + up * 0.03, D + w * 0.11, D + w * 0.23 - up * 0.075], [0.05, 0.036, 0.012], "root", 5, subdiv=2))
        f.add(f"leg_{n}", lay(lock(0.24, 0.17, "pad", 0.3, 0.3), B + up * 0.06, o * 0.7 + up * 0.5, up - o * 0.4))
    f.test = {}
    for k in range(N):
        a = -math.pi / 2 + TAU * k / N
        q = Vector((-math.sin(a), math.cos(a), 0))
        f.test[f"petal_{k + 1}"] = [math.degrees(v) for v in Matrix.Rotation(math.radians(-58), 3, q).to_euler()]
    f.test["leg_fl"] = (0, 0, 20)
    return f


def _with(fn):
    def go():
        mats()
        return fn()
    return go


ALL = {"padcroak": _with(padcroak), "nightbloom": _with(nightbloom)}

if __name__ == "__main__":
    main(ALL)
