"""Worn copies of the two garments in finds.py: the Drift Cloak and the Geode Mail. worn.py builds them; run that."""
import __main__ as K  # worn.py itself, running as a script: its helpers, without loading it a second time

import finds
import hero as H
from finds import CLOTH, DYE, cluster, shard
from hero import AT, ORDER, body_at
from sculpt import *
from weapons import both, lozenge, sun

METAL = dict(magic="bronze", rare="gold", legendary="gold")


def tuft(at, way, size, out=(0, -1, 0), flat=0.26):
    """One lock of fur, thick at the root."""
    at, way = Vector(at), Vector(way).normalized()
    return lock([at, at + way * size * 0.5 + Vector(out) * size * 0.16, at + way * size], size * 0.46, size * flat, "fur", at - Vector(out) * 0.1, sub=2, sides=6)


def driftcloak(r):
    m, cloth = METAL[r], CLOTH[r]
    n = dict(magic=1, rare=5, legendary=7)[r]
    F = H.cape_shape(*dict(magic=(1.12, 0.30), rare=(1.18, 0.34), legendary=(1.22, 0.42))[r])

    def cut(u):
        a = abs(2 * u - 1)
        return 0.90 + 0.05 * a ** 2 if r == "magic" else 0.95 - 0.06 * a - 0.10 * (0.5 + 0.5 * math.cos(math.tau * n * u))
    ob, info = K.sheet(F, 9, 10, cut, 0.018, cloth, cloth, "fur", dict(magic=28, rare=50, legendary=70)[r], 18, edge=0.03)
    info["bone"] = "chest"
    rnd = random.Random(3)
    sewn = [ob]
    # fur along the lower edge, sewn on so that it swings with the cloth
    count = 30
    for k in range(count):
        u = 0.02 + 0.96 * (k + 0.5) / count
        sewn += K.stitch(F, u, cut(u) - 0.045, [tuft((0, 0.006, 0.02), (rnd.uniform(-0.25, 0.25), -0.10, -1), 0.105 * rnd.uniform(0.85, 1.15))], 0.012)
    # a deep collar in two rows, thickest in front, where the camera sees it
    stiff = [K.collar_roll(cloth, 0.036)]
    for row, (drop, size, num) in enumerate(((-0.022, 0.120, 22), (0.022, 0.098, 20))):
        for k in range(num):
            a = TAU * (k + 0.5 * row) / num
            c = 0.5 + 0.5 * math.cos(a)
            at = Vector((0.236 * math.sin(a) * (1 - 0.10 * c), 0.022 - (0.158 + 0.066 * c ** 2) * math.cos(a), 1.492 + 0.020 * (1 - c) - 0.034 * c ** 3 - 0.012 * abs(math.sin(a)) ** 3 + drop))
            out = Vector((math.sin(a), -math.cos(a), 0))
            stiff.append(tuft(at, out * (0.9 - 0.2 * row) + Vector((rnd.uniform(-0.12, 0.12), 0, -0.75 + 0.55 * row)), size * rnd.uniform(0.88, 1.12) * (1 + 0.12 * c), out + Vector((0, 0, 0.4))))
    stiff += both(lambda s: K.brooch(s, m, dict(magic=0.95, rare=1.05, legendary=1.2)[r])) + [K.chain(m, 0.045)]
    if r == "magic":
        sewn += [K.seam(F, [(0.5 + s * q, v) for q, v in ((0.10, 0.34), (0.20, 0.55), (0.27, 0.76))], 0.011, m) for s in (1, -1)]
        sewn += K.stitch(F, 0.5, 0.42, [lozenge(0, 0.052, 0.080, 0.044, "core"), lozenge(0, 0.080, 0.116, 0.026, m)], 0.012)
        return sewn, stiff, info
    for k in range(n):
        u = (k + 0.5) / n
        sewn += [K.seam(F, [(0.5 + (u - 0.5) * q, v) for q, v in ((0.50, 0.40), (0.78, 0.55), (0.94, 0.70), (1.0, cut(u) - 0.13))], 0.011, m if r == "rare" or k % 2 else "core")]
    if r == "rare":
        for k in range(n):
            sewn += K.stitch(F, (k + 0.5) / n, cut((k + 0.5) / n) - 0.15, [lozenge(0, 0.026, 0.048, 0.046, "core"), lozenge(0, 0.040, 0.070, 0.030, m)], 0.010)
        K.fins([(m, 0.21, 0.28, 0.090), ("frost", 0.27, 0.16, 0.085)], stiff)
    else:
        sewn += K.stitch(F, 0.5, 0.40, sun(0, 1.12, range(-7, 7), ()), 0.014, 0.8)
        K.fins([(m, 0.23, 0.36, 0.105), ("frost", 0.30, 0.24, 0.100), (m, 0.30, 0.11, 0.090)], stiff)
    return sewn, stiff, info


def geodemail(r):
    m = METAL[r]
    front = float(body_at(1.355, 0, 0.018, 0.022)[1])
    with K.dyed(steel="rock", ivory=DYE[r], gold=m):
        p = H.cuisse(1) + H.cuisse(-1) + H.hand(1)[1] + H.hand(-1)[1]
    chest = K.breast(1.155, 1.475, 84, 0.018, "rock", m)
    # split over the heart: light inside, a gilt lip, crystals leaning in
    tall, wide, mid = *dict(magic=(0.080, 0.036), rare=(0.105, 0.046), legendary=(0.112, 0.060))[r], 1.345
    jag = [(math.sin(TAU * k / 12) * wide * (1 if k % 2 else 0.72), math.cos(TAU * k / 12) * tall * (1 if k % 2 == 0 else 0.86)) for k in range(12)]
    face = lambda x, z, g=0.030: Vector(body_at(mid + z, math.degrees(math.asin(max(-1, min(1, x / 0.19)))), g, 0.018))
    chest += [xf(prism([(x * 0.92, z * 0.92) for x, z in jag][::-1], 0.034, "core", 0.003, 1), (0, front - 0.004, mid)), tube([face(x, z, 0.034) for x, z in jag + jag[:1]], 0.012, m, 6, subdiv=1)]
    for k, (x, z) in enumerate(jag[::2] if r == "magic" else jag):
        o = face(x * 0.95, z * 0.95, 0.024)
        chest.append(shard(o, o + Vector((-x * 0.5, -0.050 - 0.02 * (k % 2), -z * 0.28)), 0.017, turn=17 * k))
    if r == "rare":
        chest += both(lambda s: [K.line([(z, s * a) for z, a in q], [0.010, 0.012, 0.005], m, 0.032) for q in (((1.205, 10), (1.260, 36), (1.345, 62)), ((1.300, 24), (1.360, 46), (1.430, 66)))])
    if r == "legendary":
        for k in range(12):
            a = TAU * (k + 0.5) / 12
            q = [(math.sin(a + d) * wide * R, math.cos(a + d) * tall * R) for d, R in ((-0.10, 1.14), (0, 1.75 if k % 2 else 1.48), (0.10, 1.14))]
            chest.append(xf(prism(q[::-1], 0.020, m, 0.003, 1), (0, front - 0.012, mid)))
    p += K.waist("rock", m)
    size = dict(magic=0.22, rare=0.27, legendary=0.32)[r]
    for s in (1, -1):
        g = 1.0 if s > 0 else 0.80
        q, c = K.shoulder(s, (1.40 if s > 0 else 1.24), [(66, 112), (-40, 78)] if r == "magic" else [(82, 122), (44, 92), (-36, 56)], "rock", DYE[r] if r == "magic" else "rock", m, None if r == "magic" else "core", 0.022)
        p += q
        # crystals crowd the crown of the shoulder, leaning back and out, clear of the hood
        p += K.on_pad(s, c, cluster((0, 0, 0), (s * 0.55, 0.30, 1.0), size * g, dict(magic=4, rare=6, legendary=7)[r], 5 + s), (0.055, 0.020, 0.140 * g), (0, 0, 0))
        if r != "magic":
            p += K.on_pad(s, c, cluster((0, 0, 0), (s * 1.0, 0.35, 0.45), size * 0.70 * g, 5, 11 + s), (0.120, 0.045, 0.075 * g), (0, 0, 0))
        if r == "legendary":
            for i, (x, z, a, b) in enumerate(((0.050, 0.040, 0.32, 0.27), (0.085, -0.030, 0.32, 0.13))):
                p += K.on_pad(s, c, [K.feather(a * g, b * g, 0.110 * g, s, m)], (x * g, 0.070 + 0.010 * i, z * g), (4, 0, 14))
    p += skin(chest, "chest", ORDER)
    sheets, infos = {}, {}
    H.CLOTH.clear()
    for s, n in ((1, "tailL"), (-1, "tailR")):
        sheets[n] = [H.tails(s, CLOTH[r], m)]
        infos[n] = H.CLOTH[n]
    F = H.tabard_shape()
    ob, infos["tabard"] = K.sheet(F, 4, 6, lambda u: 1 - 0.30 * abs(2 * u - 1), 0.014, CLOTH[r], m, "lining", 10, 10, side=0.12, edge=0.07)
    infos["tabard"]["bone"] = "hips"
    sheets["tabard"] = [ob] + K.stitch(F, 0.5, 0.62, [lozenge(0, 0.022, 0.044, 0.036, "core"), lozenge(0, 0.034, 0.062, 0.022, m)], 0.008)
    return p, sheets, infos
