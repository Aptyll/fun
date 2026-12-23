"""Corin the lamplighter and Posy, his small daughter: two foxes who went into the mist to look for each other.

Corin is tall, thin and careful, in a long dark green coat, his brass lamp hook high over one shoulder. Posy is all head, ears and tail, in a lemon
coat he cut down for her, and carries a hook like his, only small. Usage: foxes.py corin|posy [as villager.py]
"""
from villager import *


def paints():
    fur("fur", "#a8481e", "#d9702e", "#f59a50", "#ffcf98", "#55202a", scale=5)
    fur("cream", "#d8c4ae", "#f6e8d4", "#fffaf0", "#ffffff", "#8a6e6a", scale=5)
    fur("dark", "#2c2026", "#46343a", "#66504e", "#94807a", "#1a1016", scale=5)
    cloth("coat", "#1e3a38", "#33564e", "#547a6c", "#93b09c", "#14242c")
    cloth("yellow", "#d0b458", "#f4e08c", "#fff2b8", "#fffbe0", "#7e6a48", rise=(0.1, 0.65, 0.22))
    cloth("linen", "#cdb898", "#eedfc4", "#fff6e4", "#ffffff", "#85706a")
    cloth("trouser", "#4a3a38", "#6e574e", "#947a68", "#c0a68c", "#2a1e26")
    cloth("teal", "#22585e", "#3a868a", "#66b2ac", "#b2dcd2", "#173640")
    paint("nose", dark="#241a1e", mid="#38282c", light="#584248", edge="#a08890", cavity="#160c12", wear=0.3, wear_r=0.01, bump=0.05, rough=0.28)
    paint("iris", dark="#5a4a18", mid="#97802c", light="#cdb450", cavity="#5a4a18", wear=0, bump=0, rough=0.2)
    paint("maw", dark="#5a1e2a", mid="#7a2c38", light="#944450", cavity="#2c0e18", wear=0, bump=0.05, rough=0.5)
    paint("tongue", dark="#c05a60", mid="#e0807e", light="#f4a8a0", cavity="#7a3040", wear=0, bump=0.05, rough=0.45)


def head(v, C, z, child=False):
    """A fox's head of size z round C."""
    k = lambda x, y, h: C + V((x, y, h)) * z
    b = lambda c, r, m="fur": ball(k(*c), tuple(q * z for q in r), m)
    long = 0.80 if child else 1.0  # a kit's nose is short
    m = lambda y: -0.10 + (y + 0.10) * long
    p = [b((0, 0, 0), (0.190, 0.180, 0.172)), b((0, 0.04, -0.12), (0.12, 0.12, 0.12)), b((0, m(-0.17), -0.045), (0.092, 0.150, 0.070)), tube([k(0, m(-0.18), -0.045), k(0, m(-0.28), -0.060), k(0, m(-0.345), -0.062)], [0.070 * z, 0.052 * z, 0.036 * z], "fur", 12)]
    for s in (-1, 1):
        p += [b((s * 0.125, -0.045, -0.070), (0.098, 0.105, 0.080)), b((s * 0.030, m(-0.275), -0.080), (0.036, 0.060, 0.034)), b((s * 0.075, -0.115, 0.075), (0.066, 0.055, 0.044))]
        # cheek fur in soft locks along the jaw, one body with the head
        p += tufts([(k(s * 0.165, -0.010, -0.070), (s * 1.0, 0.22, -0.40), 0.135 * z, 0.058 * z), (k(s * 0.145, 0.0, -0.115), (s * 0.75, 0.22, -0.95), 0.115 * z, 0.052 * z)], "fur")
    skull = melt(p, 0.0115 * z, 5, 0.42)
    v.add(skull, v.face, 0.8)
    top, k = k, lambda x, y, h: top(x, y, h) - V((0, 0, v.low))  # paint goes on after squat()
    marks("fur", "#f3e4ce", [(k(0.125, -0.085, -0.100), (0.098 * z, 0.125 * z, 0.070 * z)), (k(0.035, m(-0.26), -0.105), (0.070 * z, 0.14 * z, 0.040 * z)), (k(0.0, -0.05, -0.17), (0.13 * z, 0.16 * z, 0.075 * z)), (k(0.225, 0.02, -0.150), (0.12 * z, 0.13 * z, 0.085 * z)),
                             (k(0.072, -0.150, 0.112), (0.026 * z, 0.05 * z, 0.017 * z))] + v.pale, light="#fffaf0")
    marks("fur", "#2e2228", [(v.at("tipL") + (v.at("tipL") - v.at("earL")) * 0.5 - V((0, 0, v.low)), (0.085 * z, 0.09 * z, 0.110 * z))], light="#4c3a40")
    k = top
    for n, s in SIDES:
        e, t = v.at("ear" + n), v.at("tip" + n)
        d = (t - e)
        def shell(a, q, e=e, d=d, s=s, w=0.082 * z):
            th = (a - 0.5) * 2
            r = w * max(0.0, 1 - q) ** 0.72 * (1 + 0.55 * q)
            return e - d * 0.22 + d * 1.77 * q + V((s * r * th * 0.95 + s * 0.010 * z, -0.018 * z + 0.055 * z * (1 - th * th) * (1 - q * 0.8), 0))
        v.add(sheet(shell, 8, 7, "fur", 0.020 * z), v.ear(n), 0.8)
        v.add(sheet(lambda a, q, sh=shell: sh(0.5 + (a - 0.5) * 0.66, 0.05 + 0.72 * q) + V((0, -0.020 * z, 0)), 5, 5, "cream", 0.006 * z), v.ear(n), 1)
        w = v.at("brow" + n)
        v.add(tube([w + V((-s * 0.032, -0.006, 0.008)) * z, w + V((0, -0.004, 0.014)) * z, w + V((s * 0.032, 0.014, 0.002)) * z], [0.009 * z, 0.012 * z, 0.006 * z], "dark", 8, subdiv=3), "brow" + n)
        v.add(tufts([(k(s * 0.045, m(-0.30), -0.070 - 0.014 * i), (s, -0.10, 0.02 - 0.42 * i), 0.060 * z, 0.0045 * z) for i in range(2)], "dark"), v.face)
    v.add(ball(k(0, m(-0.378), -0.046), (0.030 * z, 0.026 * z, 0.024 * z), "nose", sides=16), "head")
    v.mouth(k(0, m(-0.384), -0.064), k(0, m(-0.362), -0.098), "nose", 0.0062 * z, 0.014 * z, skull)
    v.add(b((0, m(-0.210), -0.098), (0.045, 0.115 * long, 0.022), "maw"), "head")
    v.add(melt([b((0, m(-0.235), -0.108), (0.046, 0.110 * long, 0.020), "cream"), b((0, m(-0.11), -0.115), (0.070, 0.075, 0.035), "cream")], 0.0095 * z, 4, 0.4), "jaw")
    v.add(b((0, m(-0.24), -0.092), (0.026, 0.080 * long, 0.009), "tongue"), "jaw")


def brush(v, z):
    """A great soft tail with a pale tip."""
    J = [v.at(f"tail{i}") for i in range(4)]
    end = J[3] + (J[3] - J[2]) * 1.1
    v.add(melt([tube([J[0] + V((0, -0.05, 0)), J[0], J[1], J[2], J[3], end], [0.030 * z, 0.045 * z, 0.092 * z, 0.125 * z, 0.105 * z, 0.018 * z], "fur", 16, subdiv=5)], 0.017 * z, 3, 0.45), v.tail)
    q = J[3] + (end - J[3]) * 0.62
    v.pale.append((V((q.x, q.y, q.z - v.low if q.z > 0.62 else q.z * (0.62 - v.low) / 0.62)), (0.16 * z, 0.15 * z, 0.115 * z)))


def hook(a, b, z, mat="brass"):
    """The lamplighter's hook: a short staff with a curl and a wick holder."""
    a, b = V(a), V(b)
    d = (b - a).normalized()
    side = d.cross(V((0, 1, 0))).normalized()
    c = [b, b + d * 0.05 * z, b + d * 0.09 * z + side * 0.03 * z, b + d * 0.08 * z + side * 0.075 * z, b + d * 0.035 * z + side * 0.080 * z]
    return [tube([a, a.lerp(b, 0.5), b], 0.012 * z, "wood", 8, subdiv=2), tube(c, [0.012 * z, 0.012 * z, 0.011 * z, 0.010 * z, 0.006 * z], mat, 8), aim(cyl(0.019 * z, 0.05 * z, mat, 12, 0.004), b - d * 0.03 * z, d)]


def corin():
    R = curve([(0.62, 0.225), (0.80, 0.195), (0.98, 0.190), (1.18, 0.215), (1.31, 0.165), (1.40, 0.085)])
    DEEP, C, z = 0.80, V((0, -0.040, 1.622)), 1.20
    f = lambda x, y, h: tuple(C + V((x, y, h)) * z)
    v = Villager("corin", rig(hips=(0, 0.01, 0.80), spine=(0, 0.012, 0.94), chest=(0, 0.012, 1.12), neck=(0, 0.0, 1.345), head=(0, -0.005, 1.43),
                              arm=(0.195, 0.012, 1.265), elbow=(0.325, 0.02, 1.02), wrist=(0.405, -0.03, 0.80), thigh=(0.095, 0, 0.78), knee=(0.105, -0.012, 0.44), ankle=(0.11, 0.02, 0.095),
                              tail=((0, 0.18, 0.80), (0, 0.33, 0.66), (0, 0.46, 0.52), (0, 0.60, 0.44)),
                              jaw=f(0, -0.10, -0.085), eye=f(0.082, -0.148, 0.030), brow=f(0.085, -0.182, 0.096), mouth=f(0.058, -0.250, -0.072), ear=f(0.110, 0.02, 0.130), tip=f(0.150, 0.03, 0.285)), 1.86)
    v.pale, v.low = [], 0.13
    on = lambda deg, h, off: V(((R(h) + off) * math.sin(math.radians(deg)), -(R(h) + off) * math.cos(math.radians(deg)) * DEEP, h))
    brush(v, 1.0)
    # shirt, waistcoat, and the coat open over them
    v.add(trunk(R, 0.70, 1.40, DEEP, "linen", rows=12, sides=26), v.torso)
    v.add(wrap(R, 0.76, 1.28, -40, 40, 0.012, DEEP, "teal", thick=0.016, nu=10, nv=6), v.torso)
    v.add(buttons([(on(0, h, 0.026), (0, -1, 0)) for h in (0.86, 0.96, 1.06, 1.16)], 0.014), v.torso)
    v.add(wrap(R, 0.90, 1.345, 27, 333, 0.030, DEEP, "coat", thick=0.024, nu=34, nv=8), v.torso)
    v.add(wrap(R, 0.46, 0.925, 30, 330, 0.032, DEEP, "coat", thick=0.022, folds=7, fold=0.014, flare=0.075, nu=40, nv=9), v.skirt(0.7))
    v.add(tube([on(a, 0.925, 0.044) for a in range(30, 331, 20)], 0.017, "leather", 8, subdiv=2), v.torso)
    for s in (-1, 1):  # lapels
        v.add(sheet(lambda a, b, s=s: on(s * (27 + 22 * a * (0.35 + 0.65 * b)), 0.98 + 0.335 * b, 0.052), 3, 5, "coat", 0.014), v.torso)
        v.add(wrap(R, 0.66, 0.78, s * 60 - 17, s * 60 + 17, 0.062, DEEP, "coat", thick=0.014, nu=5, nv=2), v.skirt(0.5))
    v.add(xf(arc(0.095, 0.128, 0, 0.075, -62, 242, "coat", 20, 0.0, 0.012, rot=(10, 0, 0)), (0, 0.004, 1.325)), "chest")
    v.add(scarf((0, -0.006, 1.355), 0.092, 0.088, 0.027, "teal", 10, 4, 20), lambda p: {"chest": 0.5, "neck": 0.5})
    # trousers and boots
    for n, s in SIDES:
        T, K, F, A, E, H = (v.at(b + n) for b in ("thigh", "shin", "foot", "arm", "fore", "hand"))
        v.add(tube([T + V((0, 0, 0.05)), T.lerp(K, 0.5), K, K.lerp(F, 0.6)], [0.100, 0.088, 0.070, 0.066], "trouser", 14, subdiv=5), v.leg(n))
        v.add(melt([tube([K.lerp(F, 0.45), F + V((0, 0, 0.02))], [0.072, 0.062], "leather", 14), ball(F + V((0, 0, -0.035)), (0.062, 0.070, 0.058), "leather"), ball(F + V((0, -0.085, -0.052)), (0.064, 0.115, 0.043), "leather")], 0.0125, 4, 0.4), v.leg(n))
        v.add(aim(arc(0.066, 0.086, -0.02, 0.03, 0, 360, "leather", 18, 0.004, 0.008), K.lerp(F, 0.45), K - F), "shin" + n)
        v.add(melt([ball(A, (0.082, 0.080, 0.080), "coat"), tube([A, A.lerp(E, 0.5), E, E.lerp(H, 0.55), E.lerp(H, 0.86)], [0.080, 0.070, 0.060, 0.056, 0.060], "coat", 14)], 0.0135, 4, 0.4), v.limb(n))
        d = (H - E).normalized()
        v.add(aim(arc(0.040, 0.072, -0.03, 0.022, 0, 360, "coat", 18, 0.004, 0.009), E.lerp(H, 0.84), d), "fore" + n)
        m, claws = paw(H, d, (s * 0.92, 0.25, 0.30), s, "dark", 1.10)
        v.add([m], "hand" + n)
    # the hook, slung across his back
    v.add(hook((0.20, 0.225, 0.86), (-0.30, 0.200, 1.66), 1.75), "chest")
    v.add(tube([on(24, 1.335, 0.05), on(-8, 1.16, 0.050), on(-46, 0.98, 0.052), on(-100, 0.95, 0.055), on(-180, 1.05, 0.05)], 0.013, "leather", 7), v.torso)
    head(v, C, z)
    v.eyes(0.037 * z, (0.30, -1, 0.05), "iris", "fur", "nose", size=0.74)
    # flat cap, pushed back between the ears
    v.add([xf(ball((0, 0, 0), (0.158, 0.170, 0.066), "coat"), C + V((0, 0.045, 0.178)), (-12, 0, 0)), xf(ball((0, 0, 0), (0.098, 0.070, 0.016), "leather"), C + V((0, -0.125, 0.174)), (6, 0, 0)), ball(C + V((0, 0.05, 0.244)), 0.018, "coat", sides=10)], "head")
    v.squat(0.62, v.low)
    return v.finish(look=0.9, fov=26)


def posy():
    R = curve([(0.24, 0.235), (0.40, 0.195), (0.52, 0.165), (0.62, 0.125), (0.68, 0.07)])
    DEEP, C, z = 0.88, V((0, -0.03, 0.835)), 0.98
    f = lambda x, y, h: tuple(C + V((x, y, h)) * z)
    v = Villager("posy", rig(hips=(0, 0.01, 0.33), spine=(0, 0.01, 0.40), chest=(0, 0.01, 0.50), neck=(0, 0, 0.635), head=(0, -0.005, 0.69),
                             arm=(0.125, 0.01, 0.590), elbow=(0.205, 0.015, 0.475), wrist=(0.255, -0.015, 0.365), thigh=(0.070, 0, 0.32), knee=(0.076, -0.006, 0.19), ankle=(0.080, 0.012, 0.062),
                             tail=((0, 0.13, 0.33), (0, 0.23, 0.32), (0, 0.33, 0.36), (0, 0.41, 0.43)),
                             jaw=f(0, -0.10, -0.085), eye=f(0.088, -0.142, 0.014), brow=f(0.090, -0.178, 0.094), mouth=f(0.058, -0.214, -0.072), ear=f(0.112, 0.02, 0.120), tip=f(0.165, 0.03, 0.270)), 1.09, palm=0.055)
    v.pale, v.low = [], 0.0
    on = lambda deg, h, off: V(((R(h) + off) * math.sin(math.radians(deg)), -(R(h) + off) * math.cos(math.radians(deg)) * DEEP, h))
    brush(v, 0.66)
    v.add(trunk(R, 0.27, 0.68, DEEP, "yellow", rows=10, sides=26), v.torso)
    v.add(wrap(R, 0.185, 0.56, 7, 353, 0.012, DEEP, "yellow", thick=0.020, folds=8, fold=0.010, flare=0.050, nu=44, nv=9), v.skirt(0.75))
    v.add(tube([on(a, 0.192, 0.058 + 0.010 * math.sin(8 * math.radians(a))) for a in range(7, 354, 12)], 0.011, "linen", 6, subdiv=1), v.skirt(0.75))
    v.add([wrap(R, 0.29, 0.37, s * 42 - 20, s * 42 + 20, 0.042, DEEP, "yellow", thick=0.014, nu=6, nv=2) for s in (-1, 1)], v.skirt(0.6))
    v.add(buttons([(on(0, h, 0.034), (0, -1, 0.1)) for h in (0.36, 0.44, 0.52)], 0.019, "wood"), v.torso)
    v.add(scarf((0, -0.004, 0.640), 0.092, 0.086, 0.030, "teal", 8, 4, 20), lambda p: {"chest": 0.6, "neck": 0.4})
    v.add(sheet(lambda a, b: on(-26 + 4 * math.sin(b * 5), 0.625 - 0.135 * b, 0.050) + V(((a - 0.5) * 0.050, 0, 0)), 3, 7, "teal", 0.016), v.torso)
    for n, s in SIDES:
        T, K, F, A, E, H = (v.at(b + n) for b in ("thigh", "shin", "foot", "arm", "fore", "hand"))
        v.add(tube([T, K, F], [0.062, 0.050, 0.040], "dark", 12), v.leg(n))
        v.add(melt([tube([F + V((0, 0, 0.055)), F], [0.052, 0.048], "leather", 12), ball(F + V((0, -0.005, -0.022)), (0.050, 0.056, 0.040), "leather"), ball(F + V((0, -0.055, -0.030)), (0.052, 0.080, 0.032), "leather")], 0.0105, 4, 0.4), v.leg(n))
        v.add(melt([ball(A, (0.066, 0.064, 0.060), "yellow"), tube([A, A.lerp(E, 0.5), E, E.lerp(H, 0.8)], [0.062, 0.056, 0.050, 0.054], "yellow", 14)], 0.0105, 4, 0.4), v.limb(n))
        d = (H - E).normalized()
        v.add(aim(arc(0.034, 0.066, -0.020, 0.020, 0, 360, "yellow", 18, 0.004, 0.009), E.lerp(H, 0.78), d), "fore" + n)
        m, claws = paw(H, d, (s * 0.92, 0.25, 0.30), s, "dark", 0.80)
        v.add([m], "hand" + n)
    v.add(hook((0.105, 0.185, 0.33), (-0.115, 0.180, 0.63), 0.72), "chest")
    head(v, C, z, True)
    v.eyes(0.048 * z, (0.26, -1, 0.05), "iris", "fur", "nose", size=0.80)
    return v.finish(look=0.55, fov=17)


if __name__ == "__main__":
    for n in [a for a in sys.argv[1:] if a in ("corin", "posy")] or ("corin", "posy"):
        reset()
        mats()
        paints()
        {"corin": corin, "posy": posy}[n]()
