"""Golden Reach's troublemakers.

dunedelver  goggled mole that tunnels unseen and bursts up underfoot
galewing    wind-up bird of canvas and brass from the stranded sky-ship; its gusts shove you about
"""
from jointed import *


def mats():
    paint("fur", dark="#6a64a4", mid="#9a96d0", light="#cac8f2", edge="#eeecff", cavity="#3e3668", wear=0.4, wear_r=0.02, bump=0.25, ao_dist=0.2,
          scale=2.6, streak=(1.7, 1.7, 0.4), rough=0.88)
    paint("skinny", dark="#d08a78", mid="#f4b8a0", light="#ffdcc6", edge="#fff0e2", cavity="#8c4c54", wear=0.3, wear_r=0.01, bump=0.12, ao_dist=0.1, scale=3.5, rough=0.6)
    paint("cloth", dark="#1e8c98", mid="#3cc0c0", light="#8eeadc", edge="#dcfff2", cavity="#1c4c6c", wear=0.5, wear_r=0.012, bump=0.18, ao_dist=0.16, scale=2.6, streak=(1.5, 1.5, 0.4), rough=0.8)
    paint("sand", dark="#d49a50", mid="#f2c878", light="#ffe8ac", cavity="#a06a44", wear=0, bump=0.3, ao_dist=0.16, scale=3, rough=0.95)
    paint("sail", dark="#d8c09a", mid="#f6e8c8", light="#fffaea", edge="#ffffff", cavity="#94705c", wear=0.5, wear_r=0.012, bump=0.12, ao_dist=0.2, scale=1.8, streak=(1.6, 0.5, 1.6), rough=0.85)
    paint("hull", dark="#2a8f9c", mid="#4cc0bc", light="#a4ecd8", edge="#f6fff0", cavity="#24486a", wear=1.0, wear_r=0.02, bump=0.25, ao_dist=0.18, scale=2.4, streak=(2.2, 0.35, 2.2), chips=0.7, chip_col="#cc8a54", rough=0.55)
    paint("wood", dark="#9a5e3a", mid="#cc8a54", light="#f0b87c", edge="#ffe0b0", cavity="#54303a", wear=0.8, wear_r=0.015, bump=0.3, ao_dist=0.16, scale=3, streak=(2.2, 0.35, 2.2), rough=0.65)


def dunedelver():
    f = Figure("dunedelver")
    f.size, f.floor, f.wide = 1.35, "#e2bd7c", 2.2
    f.joint("root", None, (0, 0, 0))
    f.joint("body", "root", (0, 0.12, 0.50))
    f.joint("head", "body", (0, -0.26, 0.80))
    f.joint("jaw", "head", (0, -0.50, 0.70))
    f.joint("tail_1", "body", (0, 0.62, 0.36))
    f.joint("scarf", "body", (0.16, 0.20, 0.96))
    f.fx("burst", "root", (0, -0.1, 0))
    f.add("body", skin([ball((0, 0.20, 0.50), (0.45, 0.48, 0.40), "fur"), ball((0, -0.08, 0.66), (0.41, 0.36, 0.36), "fur"), ball((0, 0.45, 0.42), (0.32, 0.26, 0.28), "fur")], 460, 0.05))
    rnd = random.Random(6)
    for i, (y, z, r, n) in enumerate(((0.02, 0.62, 0.40, 9), (0.26, 0.54, 0.44, 10), (0.50, 0.44, 0.33, 8))):  # bristling back
        for k in range(n):
            a = math.radians(5 + 170 * k / (n - 1))
            o = Vector((math.cos(a), 0, math.sin(a)))
            f.add("body", lay(lock(0.30 * rnd.uniform(0.85, 1.15), 0.21, "fur", 0.1, 0.4), Vector((o.x * r, y, z + o.z * r * 0.88)) - o * 0.03, Vector((0, 1, 0)) + o * 0.38 - Vector((0, 0, 0.12)), o))
    # head: long tapering snout with a splayed, busy nose
    f.add("head", skin([ball((0, -0.38, 0.86), (0.27, 0.27, 0.24), "fur"), ball((0, -0.62, 0.80), (0.16, 0.20, 0.14), "fur"), ball((0, -0.80, 0.78), (0.10, 0.12, 0.09), "fur")], 420, 0.03))
    N = Vector((0, -0.90, 0.785))
    f.add("head", ball(N, (0.085, 0.07, 0.08), "skinny", sides=10))
    for k in range(9):
        a = TAU * (k + 0.5) / 9
        f.add("head", lay(lock(0.10, 0.052, "skinny", 0.25, 0.9), N + Vector((math.cos(a) * 0.05, -0.03, math.sin(a) * 0.05)), (math.cos(a), -0.45, math.sin(a)), (0, -1, 0)))
    # brass goggles pushed tight over the eyes
    for s in (-1, 1):
        d = Vector((s * 0.48, -1, 0.42)).normalized()
        c = Vector((s * 0.135, -0.575, 0.955))
        f.add("head", aim(cyl(0.105, 0.11, "strap", 12, 0.012, 1), c - d * 0.06, d), aim(ring(0.075, 0.118, 0, 0.05, "brass", 12), c + d * 0.045, d), aim(ball((0, 0, 0), (0.08, 0.08, 0.04), "glow", sides=12), c + d * 0.055, d))
    f.add("head", tube([(-0.05, -0.655, 0.975), (0, -0.675, 0.985), (0.05, -0.655, 0.975)], 0.022, "brass", 6, subdiv=2))
    f.add("head", xf(arc(0.255, 0.285, -0.035, 0.035, -28, 208, "strap", 14, 0.004, 0.006), (0, -0.38, 0.93), (6, 0, 0), (1.04, 1.0, 1)))
    # desert headscarf, knotted at the back
    def hood(u, v):
        a = math.radians(-22 + 224 * u)
        e = math.radians(88 - 78 * v)
        return (math.cos(a) * math.cos(e) * 0.30, -0.36 + math.sin(a) * math.cos(e) * 0.30, 0.87 + math.sin(e) * 0.275)
    f.add("head", shade(hood, 12, 5, "cloth", 0.03), ball((0, -0.05, 0.90), (0.075, 0.06, 0.06), "cloth", sides=8))
    f.add("body", tube([(0.30 * math.sin(a), -0.13 - 0.29 * math.cos(a), 0.70 + 0.10 * math.cos(a) * -1 + 0.03 * math.sin(a * 3)) for a in [TAU * k / 10 for k in range(11)]], 0.082, "cloth", 7, subdiv=2, wobble=0.25))
    f.add("scarf", lay(lock(0.62, 0.21, "cloth", -0.12, 0.2), (0.13, 0.10, 0.93), (0.45, 1, 0.12), (0, 0, 1)), lay(lock(0.48, 0.17, "cloth", -0.15, 0.2), (0.07, 0.12, 0.92), (0.05, 1, 0.05), (0, 0, 1)))
    f.add("jaw", lighten(ball((0, -0.64, 0.685), (0.095, 0.17, 0.05), "skinny", sides=10), 110))
    for s in (-1, 1):
        f.add("jaw", box((0.032, 0.02, 0.055), "tooth", 0.005, 1, loc=(s * 0.02, -0.785, 0.70)))
    # digging arms: big pink shovels with five blunt nails
    for s, k in ((1, "l"), (-1, "r")):
        W = Vector((s * 0.60, -0.42, 0.26))
        limb(f, f"arm_{k}", f"hand_{k}", "body", (s * 0.34, -0.14, 0.60), (s * 0.60, -0.16, 0.46), W, (0.18, 0.15, 0.13), "fur", (130, 110))
        d = Vector((s * 0.12, -0.86, -0.42)).normalized()
        side = Vector((1, 0, 0))
        n = side.cross(d).normalized()
        palm = [ball(W + d * 0.10, (0.17, 0.15, 0.10), "skinny"), ball(W + d * 0.20, (0.19, 0.13, 0.085), "skinny")]
        f.add(f"hand_{k}", skin(palm, 160, 0.03))
        for q in range(5):
            x = (q - 2) * 0.082
            f.add(f"hand_{k}", lay(lock(0.27 - abs(q - 2) * 0.025, 0.092, "tooth", 0.28, 0.6), W + d * 0.24 + side * x, d + side * (q - 2) * 0.14, -n if n.z < 0 else n))
        limb(f, f"leg_{k}", f"shin_{k}", "root", (s * 0.27, 0.36, 0.36), (s * 0.34, 0.24, 0.20), (s * 0.35, 0.34, 0.09), (0.18, 0.125, 0.09), "fur", (110, 100))
        f.add(f"shin_{k}", skin([ball((s * 0.36, 0.22, 0.055), (0.10, 0.18, 0.055), "skinny"), ball((s * 0.36, 0.34, 0.07), (0.08, 0.08, 0.07), "skinny")], 110, 0.03))
        for q in (-1, 0, 1):
            f.add(f"shin_{k}", lay(lock(0.10, 0.052, "tooth", 0.3, 0.8), (s * 0.36 + q * 0.058, 0.07, 0.05), (q * 0.2, -1, -0.1), (0, 0, 1)))
    f.add("tail_1", tube([(0, 0.60, 0.36), (0.02, 0.76, 0.34), (0.05, 0.90, 0.40)], [0.07, 0.05, 0.02], "skinny", 7, ridges=0, subdiv=3))
    for c, r in (((-0.10, 0.24, 0.945), (0.17, 0.15, 0.05)), ((0.24, 0.44, 0.77), (0.12, 0.12, 0.05)), ((-0.06, 0.52, 0.76), (0.12, 0.10, 0.045))):  # sand it has not shaken off
        f.add("body", ball(c, r, "sand", (-14, 0, 0), sides=8))
    f.test = {"body": (14, 0, 0), "head": (-14, 0, -20), "jaw": (18, 0, 0), "arm_l": (-75, 0, 0), "hand_l": (-25, 0, 0), "arm_r": (20, 0, 0), "scarf": (20, 0, 10), "leg_l": (-25, 0, 0), "tail_1": (0, 0, 25)}
    return f


def galewing():
    f = Figure("galewing")
    f.size, f.floor, f.wide = 2.2, "#e2bd7c", 3.7
    Z = 1.35  # it hovers: the body hangs this high over the ground point
    f.joint("root", None, (0, 0, 0))
    f.joint("body", "root", (0, 0, Z))
    f.joint("head", "body", (0, -0.44, Z + 0.20))
    f.joint("jaw", "head", (0, -0.66, Z + 0.22))
    f.joint("tail_1", "body", (0, 0.52, Z + 0.06))
    f.joint("key", "body", (0, 0.10, Z + 0.34))
    f.fx("gust", "body", (0, -0.7, Z - 0.3))
    # hull: a plump little ship of planks with brass hoops
    prof = [(0.02, -0.60), (0.17, -0.55), (0.28, -0.38), (0.335, -0.10), (0.32, 0.16), (0.22, 0.42), (0.11, 0.58), (0.02, 0.62)]
    f.add("body", xf(lathe(prof, "hull", 14), (0, 0, Z), (-90, 0, 0), (1, 0.94, 1)))
    for y, r in ((-0.30, 0.305), (0.02, 0.338), (0.32, 0.262)):
        f.add("body", xf(ring(r - 0.02, r + 0.018, -0.035, 0.035, "brass", 16), (0, y, Z), (-90, 0, 0), (1, 0.94, 1)))
    f.add("body", tube([(0, -0.52, Z - 0.17), (0, -0.1, Z - 0.35), (0, 0.42, Z - 0.20)], 0.036, "brass", 6, subdiv=3))
    for s in (-1, 1):  # portholes that show the pink workings
        d = Vector((s, -0.22, 0.10)).normalized()
        c = Vector((s * 0.315, -0.14, Z + 0.05))
        f.add("body", aim(ring(0.055, 0.092, 0, 0.04, "brass", 10), c, d), aim(ball((0, 0, 0), (0.06, 0.06, 0.025), "glow", sides=8), c + d * 0.012, d))
    # clockwork key on the back
    f.add("key", cyl(0.035, 0.18, "brass", 8, 0.006, 1, loc=(0, 0.10, Z + 0.28)))
    for s in (-1, 1):
        f.add("key", xf(ring(0.05, 0.095, -0.022, 0.022, "brass", 10), (s * 0.095, 0.10, Z + 0.50), (90, 0, 0)))
    # head: carved figurehead with a proud brass beak and a canvas crest
    HC = Vector((0, -0.58, Z + 0.36))
    f.add("head", skin([ball(HC, (0.215, 0.23, 0.20), "wood"), tube([(0, -0.40, Z + 0.14), (0, -0.50, Z + 0.26)], [0.17, 0.17], "wood", 12)], 380, 0.03))
    f.add("head", xf(ring(0.165, 0.205, -0.03, 0.03, "brass", 12), (0, -0.44, Z + 0.17), (-42, 0, 0)))
    f.add("head", tube([HC + Vector((0, -0.17, 0.0)), HC + Vector((0, -0.34, -0.015)), HC + Vector((0, -0.46, -0.12))], [0.105, 0.07, 0.008], "brass", 8, subdiv=3))
    f.add("jaw", tube([HC + Vector((0, -0.12, -0.10)), HC + Vector((0, -0.26, -0.11)), HC + Vector((0, -0.34, -0.125))], [0.07, 0.05, 0.008], "brass", 8, subdiv=2))
    for s in (-1, 1):
        d = Vector((s * 0.80, -0.62, 0.22)).normalized()
        c = HC + Vector((s * 0.155, -0.125, 0.055))
        f.add("head", aim(ring(0.055, 0.090, -0.02, 0.035, "brass", 12), c, d), eye(c, d, 0.062, lid="wood", tilt=s * 16))
    for k, (L, a) in enumerate(((0.34, 70), (0.40, 48), (0.36, 26), (0.28, 6))):
        r = math.radians(a)
        f.add("head", lay(lock(L, 0.15, "cloth" if k % 2 else "sail", -0.18, 0.3), HC + Vector((0, 0.02 + k * 0.045, 0.17 - k * 0.035)), (0, math.cos(r), math.sin(r)), (0, -math.sin(r), math.cos(r))))

    # wings: canvas laced over wooden fingers, in two rigid halves
    def wing(s, j, j2):
        A, E, T = Vector((s * 0.28, -0.12, Z + 0.14)), Vector((s * 0.98, -0.30, Z + 0.46)), Vector((s * 1.72, -0.02, Z + 0.38))
        f.joint(j, "body", A)
        f.joint(j2, j, E)
        f.add(j, tube([A, A.lerp(E, 0.5) + Vector((0, -0.03, 0.03)), E], [0.06, 0.048, 0.045], "wood", 7, subdiv=2), ball(A, 0.085, "brass", sides=10))
        f.add(j2, ball(E, 0.075, "brass", sides=10), tube([E, E.lerp(T, 0.5) + Vector((0, -0.04, 0.02)), T], [0.045, 0.034, 0.018], "wood", 7, subdiv=2))
        tips = [Vector((s * 0.34, 0.62, Z - 0.02)), Vector((s * 0.72, 0.80, Z + 0.02)), Vector((s * 1.16, 0.84, Z + 0.10)), Vector((s * 1.52, 0.62, Z + 0.20)), T]

        def panel(p0, p1, q0, q1, sag):
            def fn(u, v):
                a, b = p0.lerp(p1, u), q0.lerp(q1, u)
                c = a.lerp(b, v)
                m = math.sin(math.pi * u)
                return c + Vector((0, 0.05 * m * v * v * v, sag * m * (0.3 + 0.7 * v)))
            return fn
        R = A.lerp(E, 0.55)
        for jn, p0, p1, q0, q1, m in ((j, A, R, tips[0], tips[1], "sail"), (j, R, E, tips[1], tips[2], "cloth"), (j2, E, E, tips[2], tips[3], "sail"), (j2, E, T, tips[3], T, "sail")):
            f.add(jn, shade(panel(p0, p1, q0, q1, 0.07), 5, 5, m, 0.022))
        for jn, a, b in ((j, A, tips[0]), (j, R, tips[1]), (j, E, tips[2]), (j2, E, tips[2]), (j2, E, tips[3])):
            f.add(jn, tube([a, a.lerp(b, 0.5) + Vector((0, 0, 0.035)), b + (b - a).normalized() * 0.05], [0.030, 0.024, 0.012], "wood", 5, subdiv=2))
            f.add(jn, ball(b + (b - a).normalized() * 0.05, 0.026, "brass", sides=6))
    wing(1, "wing_l", "wingtip_l")
    wing(-1, "wing_r", "wingtip_r")
    # rudder tail
    for k in (-1, 0, 1):
        f.add("tail_1", lay(lock(0.62 - abs(k) * 0.08, 0.24, "cloth" if k == 0 else "sail", -0.12, 0.16), (k * 0.05, 0.50, Z + 0.06), (k * 0.42, 1, 0.16), (0, 0, 1)))
    f.add("tail_1", ball((0, 0.55, Z + 0.06), 0.085, "brass", sides=8))
    f.add("tail_1", shade(lambda u, v: (0, 0.60 + 0.42 * u + 0.10 * v, Z + 0.10 + 0.32 * v * (0.35 + 0.65 * u)), 4, 3, "sail", 0.022))
    # little folded landing feet
    for s, k in ((1, "l"), (-1, "r")):
        j = f.joint(f"foot_{k}", "body", (s * 0.13, 0.08, Z - 0.28))
        c = Vector((s * 0.15, 0.0, Z - 0.52))
        f.add(j, tube([(s * 0.13, 0.08, Z - 0.26), (s * 0.15, 0.14, Z - 0.40), c], [0.035, 0.028, 0.03], "wood", 6, subdiv=2))
        for q in (-1, 0, 1, 2):
            d = Vector((q * 0.55, -1, -0.25)) if q < 2 else Vector((0, 1, -0.3))
            d.normalize()
            f.add(j, tube([c, c + d * 0.10, c + d * 0.16 + Vector((0, 0, -0.06))], [0.032, 0.026, 0.008], "brass", 5, subdiv=2))
    f.test = {"wing_l": (0, 35, 0), "wing_r": (0, -35, 0), "wingtip_l": (0, 30, 0), "wingtip_r": (0, -30, 0), "head": (15, 0, 15), "jaw": (20, 0, 0), "tail_1": (-20, 0, 0), "body": (-25, 0, 0), "foot_l": (-35, 0, 0), "foot_r": (-35, 0, 0), "key": (0, 0, 60)}
    return f


def _with(fn):
    def go():
        mats()
        return fn()
    return go


ALL = {"dunedelver": _with(dunedelver), "galewing": _with(galewing)}

if __name__ == "__main__":
    main(ALL)
