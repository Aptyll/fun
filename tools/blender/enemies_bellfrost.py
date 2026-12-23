"""Bellfrost's troublemakers.

drumlin    snow-backed burrower that curls up and rolls at you like a runaway snowball
floeguard  shaggy lake keeper behind a slab of ice; go round it
"""
from jointed import *


def mats():
    paint("shell", dark="#3f5f8c", mid="#6590bd", light="#a4cbe6", edge="#f2fbff", cavity="#2c3160", top="#f4f8ff", wear=1.0, wear_r=0.022,
          bump=0.25, ao_dist=0.14, cracks=0.4, scale=2.6, rough=0.55)
    paint("snow", dark="#cfdcf2", mid="#eef4ff", light="#ffffff", cavity="#8fa4d0", wear=0, bump=0.12, ao_dist=0.16, scale=2, rough=0.8)
    paint("hide", dark="#a8705a", mid="#d69c78", light="#f6caa0", edge="#ffe6c8", cavity="#6a3c46", wear=0.3, wear_r=0.015, bump=0.2, ao_dist=0.14,
          scale=3.2, streak=(1.4, 1.4, 0.5), rough=0.85)
    paint("belly", dark="#dcb896", mid="#f6dcba", light="#fff4de", cavity="#94605c", wear=0.2, wear_r=0.01, bump=0.15, ao_dist=0.12, scale=3.4, rough=0.85)
    paint("fur", dark="#8f9cd0", mid="#c6d0f0", light="#f2f5ff", edge="#ffffff", cavity="#5a5a96", wear=0.4, wear_r=0.02, bump=0.25, ao_dist=0.22,
          scale=2.2, streak=(1.8, 1.8, 0.35), rough=0.9)
    paint("face", dark="#4c6a98", mid="#7698c2", light="#a8c6e4", edge="#d8ecff", cavity="#343462", wear=0.3, wear_r=0.015, bump=0.15, ao_dist=0.14, scale=3, rough=0.7)
    paint("ice", dark="#6fb8dc", mid="#a4def2", light="#e2faff", edge="#ffffff", cavity="#3f78b4", top="#ffffff", wear=1.0, wear_r=0.03, bump=0.18,
          ao_dist=0.2, cracks=0.8, scale=1.5, rough=0.2)


def drumlin():
    f = Figure("drumlin")
    f.size, f.floor = 1.15, "#c8d2ea"
    C = Vector((0, 0.06, 0.52))
    f.joint("root", None, (0, 0, 0))
    f.joint("body", "root", C)
    for k, t in enumerate((49, 99, 149)):  # front, middle and rear of the shell, hinged at its lower edge
        a = math.radians(t)
        f.joint(f"shell_{k + 1}", "body", C + Vector((0, -math.cos(a) * 0.45, math.sin(a) * 0.30)))
    f.joint("head", "body", (0, -0.46, 0.50))
    f.joint("jaw", "head", (0, -0.60, 0.42))
    f.joint("ear_l", "head", (0.12, -0.52, 0.66))
    f.joint("ear_r", "head", (-0.12, -0.52, 0.66))
    f.joint("tail_1", "body", (0, 0.60, 0.40))
    f.joint("tail_2", "tail_1", (0, 0.84, 0.28))
    f.joint("ball", "root", (0, 0, 0.56), spare=True)
    f.fx("roll", "root", (0, 0, 0.05))
    f.add("body", skin([ball(C + Vector((0, 0, -0.06)), (0.36, 0.52, 0.32), "hide"), ball((0, -0.36, 0.48), (0.24, 0.22, 0.22), "hide")], 420, 0.04))

    def dome(t0, t1, l0, l1, sx, sy, sz, c, flare=0.05):
        """Patch of an egg: t runs from front over the top to the back, l from side to side."""
        def fn(u, v):
            t, l = math.radians(t0 + (t1 - t0) * v), math.radians(l0 + (l1 - l0) * u)
            k = 1 + flare * v
            return c + Vector((math.sin(l) * sx * k, -math.cos(t) * math.cos(l) * sy * k, math.sin(t) * math.cos(l) * sz * k))
        return fn
    bands, across = 6, 5
    for b in range(bands):
        t0 = 24 + b * 25
        for k in range(across):
            l0 = -80 + k * 160 / across
            f.add(f"shell_{b // 2 + 1}", plate(dome(t0, t0 + 28, l0, l0 + 160 / across, 0.45, 0.60, 0.47, C, 0.07), "shell", 2, 2, 0.05, 0.03, 0.03))
    # snow caught between the plates, draped over the crown
    def drift(j, spots, tris):
        q = []
        for t, l, w in spots:
            t, l = math.radians(t), math.radians(l)
            n = Vector((math.sin(l), -math.cos(t) * math.cos(l), math.sin(t) * math.cos(l)))
            q.append(aim(ball((0, 0, 0), (w, w * 0.9, 0.055), "snow"), C + Vector((n.x * 0.53, n.y * 0.70, n.z * 0.565)), (n.x, n.y * 0.75, n.z)))
        f.add(j, skin(q, tris, 0.024, 5))
    drift("shell_1", ((66, -4, 0.15), (60, 22, 0.12), (68, -30, 0.13), (50, 4, 0.10)), 110)
    drift("shell_2", ((90, 0, 0.17), (84, 26, 0.15), (96, -26, 0.15), (92, 44, 0.09), (112, 12, 0.15), (108, -40, 0.09)), 170)
    drift("shell_3", ((134, 4, 0.13), (138, -20, 0.10), (150, 8, 0.08)), 80)
    # rolled up: the same plates all the way round, caked in snow
    B = Vector((0, 0, 0.56))
    for b in range(9):
        for k in range(4):
            l0 = -84 + k * 42
            f.add("ball", plate(dome(b * 40, b * 40 + 44, l0, l0 + 42, 0.47, 0.49, 0.49, B, 0.05), "shell", 2, 2, 0.05, 0.03, 0.03))
    f.add("ball", ball(B, (0.46, 0.47, 0.47), "hide", sides=14))
    rnd = random.Random(3)
    for k in range(7):  # ragged patches of packed snow
        q, d0 = [], Vector((rnd.uniform(-0.6, 0.6), math.sin(k * 0.9), math.cos(k * 0.9))).normalized()
        for i in range(4):
            d = (d0 + Vector([rnd.uniform(-0.34, 0.34) for _ in "xyz"]) * (i > 0)).normalized()
            q.append(aim(ball((0, 0, 0), (rnd.uniform(0.09, 0.17), rnd.uniform(0.09, 0.15), 0.05), "snow"), B + d * 0.545, d))
        f.add("ball", skin(q, 90, 0.026, 4))
    for s in (-1, 1):
        f.add("ball", aim(ball((0, 0, 0), (0.17, 0.17, 0.06), "belly", sides=12), B + Vector((s * 0.47, 0, 0)), (s, 0, 0)))

    # head: long curious snout under a plated brow
    H = [skin([ball((0, -0.56, 0.53), (0.19, 0.20, 0.17), "hide"), ball((0, -0.76, 0.46), (0.115, 0.17, 0.095), "hide"), ball((0, -0.90, 0.45), (0.075, 0.08, 0.07), "hide")], 520, 0.025),
         ball((0, -0.975, 0.475), (0.055, 0.045, 0.042), "ink", sides=10)]
    HC = Vector((0, -0.54, 0.52))
    for t0, w in ((30, 26), (56, 34), (90, 40)):
        for k in range(3):
            l0 = -60 + k * 40
            H.append(plate(dome(t0, t0 + w, l0, l0 + 40, 0.215, 0.24, 0.205, HC, 0.05), "shell", 2, 2, 0.03, 0.03, 0.015))
    for s in (-1, 1):
        H += eye((s * 0.128, -0.71, 0.545), (s * 0.62, -0.78, 0.28), 0.052, lid="hide", tilt=s * 14)
    f.add("head", H)
    f.add("jaw", lighten(ball((0, -0.73, 0.40), (0.085, 0.18, 0.045), "belly", sides=10), 100), box((0.026, 0.018, 0.04), "tooth", 0.004, 1, loc=(-0.02, -0.885, 0.40)), box((0.026, 0.018, 0.04), "tooth", 0.004, 1, loc=(0.02, -0.885, 0.40)))
    for s, n in ((1, "ear_l"), (-1, "ear_r")):
        f.add(n, lay(lock(0.27, 0.17, "hide", 0.1, 0.35), (s * 0.12, -0.52, 0.64), (s * 0.55, 0.25, 0.9), (s * 0.35, -1, 0.1)), lay(lock(0.21, 0.10, "belly", 0.1, 0.3), (s * 0.13, -0.548, 0.66), (s * 0.55, 0.25, 0.9), (s * 0.35, -1, 0.1)))
    # legs: stout, with blunt digging nails
    for n, x, y in (("leg_fl", 0.28, -0.24), ("leg_fr", -0.28, -0.24), ("leg_bl", 0.28, 0.34), ("leg_br", -0.28, 0.34)):
        s = 1 if x > 0 else -1
        front = y < 0
        low = n.replace("leg", "shin")
        kx = x + s * 0.03
        limb(f, n, low, "body", (x, y, 0.36), (kx, y + (0.05 if front else -0.05), 0.21), (kx, y, 0.10), (0.135, 0.095, 0.085), "hide", (110, 130), [ball((kx, y - 0.05, 0.065), (0.105, 0.135, 0.065), "hide")])
        for k in (-1, 0, 1):
            f.add(low, lay(lock(0.12, 0.062, "tooth", 0.35, 0.8), (kx + k * 0.062, y - 0.14, 0.055), (k * 0.25, -1, -0.1), (0, -0.2, 1)))
    # tail: three nested cones
    for j, a, b, r in (("tail_1", (0, 0.52, 0.44), (0, 0.86, 0.27), 0.15), ("tail_2", (0, 0.80, 0.30), (0, 1.12, 0.22), 0.095)):
        a, b = Vector(a), Vector(b)
        d = b - a
        for k in range(2):
            f.add(j, aim(cyl(r * (1 - 0.3 * k), d.length * 0.58, "shell", 8, 0.012, 1, r2=r * (0.62 - 0.2 * k)), a + d * 0.44 * k, d))
    f.add("tail_2", aim(ball((0, 0, 0), (0.05, 0.05, 0.07), "snow", sides=8), (0, 1.13, 0.22), (0, 1, -0.1)))
    f.test = {"head": (-20, 0, 25), "jaw": (22, 0, 0), "leg_fl": (-35, 0, 0), "shin_fl": (40, 0, 0), "leg_fr": (25, 0, 0), "leg_bl": (25, 0, 0), "leg_br": (-30, 0, 0), "shell_1": (12, 0, 0), "shell_3": (-14, 0, 0), "tail_1": (0, 0, 30), "tail_2": (0, 0, 30)}
    return f


def floeguard():
    f = Figure("floeguard")
    f.size, f.floor = 2.5, "#c8d2ea"
    f.joint("root", None, (0, 0, 0))
    f.joint("body", "root", (0, 0.05, 0.85))
    f.joint("head", "body", (0, -0.30, 1.88))
    f.joint("jaw", "head", (0, -0.50, 1.74))
    f.joint("arm_l", "body", (0.62, -0.05, 1.72))
    f.joint("hand_l", "arm_l", (0.98, -0.22, 1.22))
    f.joint("shield", "hand_l", (0.62, -0.72, 1.02))
    f.joint("arm_r", "body", (-0.62, -0.02, 1.72))
    f.joint("hand_r", "arm_r", (-0.98, -0.08, 1.20))
    f.fx("shield", "shield", (0.45, -1.02, 1.0))
    f.fx("fist", "hand_r", (-1.02, -0.38, 0.62))
    rnd = random.Random(5)

    # shaggy pear of a body
    torso = [ball((0, 0.08, 1.02), (0.58, 0.48, 0.52), "fur"), ball((0, 0.05, 1.52), (0.62, 0.45, 0.48), "fur"), ball((0, 0.02, 1.80), (0.44, 0.36, 0.28), "fur")]
    f.add("body", skin(torso, 500, 0.06))

    def coat(j, c, r, rows, L, W, skip=lambda d: False, down=1.0):
        c, r = Vector(c), Vector(r)
        for i, (el, n) in enumerate(rows):
            e = math.radians(el)
            for k in range(n):
                a = TAU * (k + 0.5 * (i % 2)) / n + rnd.uniform(-0.06, 0.06)
                d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
                if skip(d):
                    continue
                at = c + Vector((d.x * r.x, d.y * r.y, d.z * r.z))
                out = Vector((d.x / r.x, d.y / r.y, d.z / r.z)).normalized()
                l = L * rnd.uniform(0.85, 1.2)
                f.add(j, lay(lock(l, W * rnd.uniform(0.9, 1.15), "fur", 0.12, 0.5), at - out * 0.03, Vector((0, 0, -down)) + out * 0.55 + Vector((d.x, d.y, 0)) * 0.2, out))
    coat("body", (0, 0.08, 1.02), (0.57, 0.47, 0.52), ((22, 14), (-8, 14), (-36, 12)), 0.40, 0.25)
    coat("body", (0, 0.05, 1.54), (0.61, 0.45, 0.48), ((48, 11), (20, 14), (-6, 14)), 0.40, 0.25, lambda d: d.y < -0.55 and d.z > 0.6)
    # broad blue face with a frosted moustache
    HC = Vector((0, -0.36, 1.98))
    f.add("head", skin([ball(HC, (0.31, 0.27, 0.29), "face"), ball(HC + Vector((0, -0.17, -0.07)), (0.21, 0.14, 0.12), "face")], 420, 0.035))
    f.add("head", ball(HC + Vector((0, -0.33, -0.005)), (0.088, 0.06, 0.062), "ink", sides=10))
    for s in (-1, 1):
        f.add("head", eye(HC + Vector((s * 0.122, -0.232, 0.085)), (s * 0.35, -1, 0.22), 0.058, lid="snow", tilt=s * 16))
        for k, (dx, L) in enumerate(((0.03, 0.24), (0.09, 0.28), (0.145, 0.24))):
            f.add("head", lay(lock(L, 0.13, "snow", 0.15, 0.55), HC + Vector((s * dx, -0.29 + dx * 0.3, -0.055)), (s * (0.5 + k * 0.35), -0.25, -0.9), (s * 0.2, -1, 0.1)))
        f.add("head", ball(HC + Vector((s * 0.31, 0.02, 0.03)), (0.06, 0.09, 0.10), "face", sides=8))
    for i, (el, n) in enumerate(((66, 7), (38, 10), (10, 12))):  # hood of hair
        e = math.radians(el)
        for k in range(n):
            a = TAU * (k + 0.5 * (i % 2)) / n
            d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
            if d.y < -0.30 and i > 0:
                continue
            f.add("head", lay(lock(0.27, 0.19, "fur", 0.1, 0.5), HC + Vector((d.x * 0.31, d.y * 0.27, d.z * 0.30)) - d * 0.03, Vector((d.x * 0.5, 0.55 + d.y * 0.4, -0.25 + 0.5 * d.z)), d))
    for k in (-1, 0, 1):
        f.add("head", lay(lock(0.24, 0.15, "fur", 0.5, 0.5), HC + Vector((k * 0.08, -0.14, 0.27)), (k * 0.4, -0.5, 0.8), (0, -0.6, 0.8)))
    f.add("jaw", ball((0, -0.52, 1.755), (0.17, 0.12, 0.07), "face", sides=12))
    for s in (-1, 1):
        f.add("jaw", lay(lock(0.10, 0.06, "tooth", 0.1, 0.8), (s * 0.095, -0.60, 1.775), (s * 0.15, -0.15, 1), (0, -1, 0)))
    for k in range(5):  # beard
        a = (k - 2) * 0.42
        f.add("jaw", lay(lock(0.30 - abs(k - 2) * 0.04, 0.14, "snow", 0.1, 0.55), (math.sin(a) * 0.15, -0.50 - math.cos(a) * 0.09, 1.72), (math.sin(a) * 0.4, -0.15, -1), (math.sin(a), -1, 0)))

    # arms: heavy sleeves of fur ending in blue mitts
    def arm(s, up, fo, sh, el, ha):
        sh, el, ha = Vector(sh), Vector(el), Vector(ha)
        f.add(up, skin([ball(sh, (0.23, 0.23, 0.24), "fur"), ball(sh.lerp(el, 0.5), (0.18, 0.18, 0.22), "fur"), ball(el, 0.16, "fur")], 220, 0.05))
        f.add(fo, skin([ball(el, 0.16, "fur"), ball(el.lerp(ha, 0.45), (0.165, 0.17, 0.2), "fur"), ball(el.lerp(ha, 0.75), 0.13, "fur")], 200, 0.05))
        for j, a, b, r, rows in ((up, sh, el, 0.215, 3), (fo, el, ha, 0.17, 2)):
            d = (b - a)
            q = d.normalized().to_track_quat("Z", "Y")
            for i in range(rows):
                for k in range(8):
                    an = TAU * (k + 0.5 * (i % 2)) / 8
                    o = q @ Vector((math.cos(an), math.sin(an), 0))
                    f.add(j, lay(lock(0.30, 0.20, "fur", 0.12, 0.5), a + d * (-0.12 + i * 0.30) + o * r * (1 - 0.08 * i), d.normalized() + o * 0.35 + Vector((0, 0, -0.25)), o))
        w = (ha - el).normalized()
        f.add(fo, skin([ball(ha, (0.15, 0.17, 0.15), "face"), ball(ha + w * 0.10 + Vector((0, -0.06, 0)), (0.145, 0.13, 0.12), "face"), ball(ha + Vector((-s * 0.11, -0.10, 0.05)), (0.06, 0.09, 0.06), "face")], 240, 0.035))
    arm(-1, "arm_r", "hand_r", (-0.62, -0.02, 1.70), (-0.95, -0.08, 1.22), (-1.02, -0.30, 0.74))
    arm(1, "arm_l", "hand_l", (0.62, -0.05, 1.70), (0.98, -0.20, 1.24), (0.72, -0.60, 1.08))

    # shield: a slab broken from the lake, roped to the wrist
    outline = [(-0.60, 0.16), (-0.30, 0.07), (0.22, 0.10), (0.58, 0.24), (0.70, 0.86), (0.60, 1.52), (0.30, 1.80), (0.02, 1.66), (-0.34, 1.88), (-0.62, 1.48), (-0.72, 0.74)]
    S = Matrix.Translation((0.46, -0.90, -0.04)) @ Matrix.Rotation(math.radians(12), 4, "Z") @ Matrix.Rotation(math.radians(-5), 4, "X")
    parts = [prism(outline, 0.17, "ice", 0.045, 1)]
    for pts, y in (([(-0.42, 0.30), (0.10, 0.22), (0.02, 0.86), (-0.46, 0.94)], -0.10), ([(0.12, 0.30), (0.48, 0.42), (0.54, 0.96), (0.12, 0.84)], -0.09), ([(-0.44, 1.06), (0.06, 0.98), (-0.02, 1.48), (-0.34, 1.66)], -0.095), ([(0.14, 0.98), (0.52, 1.10), (0.44, 1.44), (0.24, 1.60), (0.12, 1.50)], -0.105)):
        parts.append(prism(pts, 0.09, "ice", 0.03, 1, loc=(0, y, 0)))
    parts.append(lighten(skin([ball((-0.42, 0, 1.74), (0.20, 0.13, 0.09), "snow"), ball((0.16, 0, 1.74), (0.27, 0.13, 0.08), "snow"), ball((0.45, 0, 1.64), (0.18, 0.12, 0.08), "snow")], 260, 0.035), 260))
    for z, a in ((0.72, 6), (1.24, -5)):
        parts.append(xf(box((1.46, 0.34, 0.085), "strap", 0.02, 1), (0, 0.0, z), (0, a, 0)))
    parts.append(aim(ring(0.05, 0.13, 0, 0.05, "brass", 10), (0, -0.19, 1.02), (0, -1, 0)))
    parts.append(aim(ball((0, 0, 0), (0.075, 0.075, 0.05), "glow", sides=10), (0, -0.19, 1.02), (0, -1, 0)))
    for o in parts:
        o.data.transform(S)
    f.add("shield", parts)
    # harness, legs and big flat feet
    for s, n in ((1, "leg_l"), (-1, "leg_r")):
        x = s * 0.32
        low = n.replace("leg", "shin")
        fx = x + s * 0.03
        limb(f, n, low, "root", (x, 0.06, 0.70), (fx, 0.0, 0.42), (fx, 0.04, 0.22), (0.24, 0.195, 0.16), "fur", (110, 120))
        for i, (j, z, r) in enumerate(((n, 0.70, 0.215), (low, 0.44, 0.185))):
            for k in range(9):
                a = TAU * (k + 0.5 * i) / 9
                o = Vector((math.cos(a), math.sin(a), 0))
                f.add(j, lay(lock(0.33, 0.20, "fur", 0.1, 0.5), Vector((x + s * 0.02 * i, 0.03, z)) + o * r, o * 0.35 + Vector((0, 0, -1)), o))
        f.add(low, skin([ball((fx, -0.06, 0.09), (0.21, 0.28, 0.10), "face"), ball((fx, 0.02, 0.18), (0.15, 0.17, 0.14), "face")], 180, 0.04))
        for k in (-1, 0, 1):
            f.add(low, ball((fx + k * 0.125, -0.31 + abs(k) * 0.03, 0.075), (0.072, 0.085, 0.07), "face", sides=8))
    f.test = {"body": (8, 0, -8), "head": (0, 0, 22), "jaw": (15, 0, 0), "arm_r": (-70, 0, 0), "hand_r": (-35, 0, 0), "arm_l": (-10, 0, 15), "leg_l": (-30, 0, 0), "shin_l": (30, 0, 0), "leg_r": (22, 0, 0)}
    return f


def _with(fn):
    def go():
        mats()
        return fn()
    return go


ALL = {"drumlin": _with(drumlin), "floeguard": _with(floeguard)}

if __name__ == "__main__":
    main(ALL)
