"""Hester: the gardener of Moonwater Gardens, a tall heron who counts everything and still lays a place for guests.

Pale feathers and a rust-red apron stand out against wet green and moonlight. Her straw hat sits far back so the camera above still sees her face.
Her free wing works as an arm; the other holds a crook with a lantern on it.
"""
from folkparts import *

JOINTS = {"body": (0, 0, 0), "head": (0, -0.17, 1.30), "lids": (0, -0.17, 1.30), "arm": (-0.25, 0.0, 1.26), "lantern": (0.60, -0.56, 1.86)}
R = curve([(0.80, 0.10), (0.90, 0.24), (1.08, 0.315), (1.26, 0.27), (1.40, 0.15), (1.48, 0.09)])
SKIRT = curve([(0.55, 0.345), (0.80, 0.300), (1.06, 0.310), (1.12, 0.305)])
DEEP = 1.12
LEAN = lambda z: 0.13 - 0.42 * max(0.0, z - 0.95) ** 1.25


def paints():
    fur("down", "#8e9cba", "#c2cde0", "#eef2f8", "#ffffff", "#4c4e74", bump=0.25)
    fur("slate", "#3e4c78", "#5e70a2", "#8fa2cc", "#c4d2ee", "#262a4c", bump=0.35)
    fur("night", "#23243e", "#363a5e", "#565c88", "#8c94c0", "#151628", bump=0.25)
    paint("bill", dark="#c07a22", mid="#eaa83c", light="#ffd476", edge="#ffeeb8", cavity="#6e3c20", wear=0.5, wear_r=0.01, bump=0.08, ao_dist=0.08, scale=4, rough=0.45)
    paint("shank", dark="#a8683a", mid="#d2935a", light="#f0be88", edge="#ffe2bc", cavity="#5c3428", wear=0.5, wear_r=0.012, bump=0.25, ao_dist=0.08, scale=6, rough=0.6)
    cloth("apron", "#8e3426", "#c4543a", "#ec8460", "#ffc4a2", "#4c1c24")
    cloth("linen", "#c8bca4", "#e8dec6", "#fbf5e4", "#ffffff", "#7e6c68")
    paint("straw", dark="#b88a3c", mid="#e4bc62", light="#fbe09a", edge="#fff4c8", cavity="#74502c", wear=0.6, wear_r=0.012, bump=0.4, ao_dist=0.1, scale=5, rough=0.85)
    paint("leafy", dark="#3e6a3a", mid="#6a9a4c", light="#a4c870", edge="#d8eca8", cavity="#24402e", wear=0.4, wear_r=0.01, bump=0.12, ao_dist=0.1, scale=4, rough=0.7)
    paint("petal", dark="#e8b8a4", mid="#fadccc", light="#fff4ea", edge="#ffffff", cavity="#c08878", wear=0.3, wear_r=0.01, bump=0.08, ao_dist=0.08, scale=4, rough=0.6)


def feather(o, d, L, W, mat, up=(0, -1, 0), roll=0.0, curl=0.10):
    """Broad rounded feather from o along d."""
    prof = [0.30, 0.72, 0.96, 1.0, 0.86, 0.50, 0.12]

    def f(u, v):
        i = min(int(v * 6), 5)
        w = prof[i] + (prof[i + 1] - prof[i]) * (v * 6 - i)
        x = u * 2 - 1
        return V((x * W / 2 * w, abs(x) * W * 0.12 * w - curl * L * v * v, L * v))
    d, up = V(d).normalized(), V(up)
    y = (up - d * up.dot(d)).normalized()
    ob = sheet(f, 4, 6, mat, 0.012)
    ob.data.transform(Matrix.Translation(V(o)) @ Matrix((y.cross(d), y, d)).transposed().to_4x4() @ Matrix.Rotation(math.radians(roll), 4, "Z"))
    return ob


def body():
    p = [melt([trunk(R, 0.80, 1.48, DEEP, "down", LEAN)] + [ball((s * 0.13, 0.12, 0.84), (0.105, 0.13, 0.14), "down") for s in (-1, 1)]
              + [ball((s * 0.21, 0.0, 1.26), (0.11, 0.14, 0.13), "down") for s in (-1, 1)] + [ball((0, 0.42, 1.0), (0.13, 0.20, 0.10), "down", (18, 0, 0))], 0.022, 5)]
    for s, fy in ((-1, 0.0), (1, 0.05)):  # legs that bend the wrong way
        knee, foot = V((s * 0.14, 0.17, 0.46)), V((s * 0.155, fy, 0.035))
        p.append(tube([(s * 0.13, 0.11, 0.78), knee + V((0, -0.01, 0.10)), knee, knee + V((0, -0.02, -0.08)), foot], [0.034, 0.026, 0.040, 0.026, 0.028], "shank", 10))
        for a, L in ((-34, 0.20), (0, 0.24), (34, 0.20), (180, 0.13)):
            t = math.radians(a)
            d = V((math.sin(t), -math.cos(t), 0))
            p.append(tube([foot + V((0, 0, 0.012)), foot + d * L * 0.55 + V((0, 0, 0.018)), foot + d * L + V((0, 0, -0.022))], [0.027, 0.024, 0.010], "shank", 8, subdiv=3))
    # folded tail and back: long slate feathers with dark tips
    for k in range(7):
        x = (k - 3) / 3
        p.append(feather((x * 0.13, 0.34, 1.14 - abs(x) * 0.02), (x * 0.24, 0.62, -0.62), 0.52 - 0.10 * abs(x), 0.15, "night" if k % 2 else "slate", (0, 0.7, 0.7)))
    for k in range(5):
        x = (k - 2) / 2
        p.append(feather((x * 0.16, 0.20, 1.32), (x * 0.16, 0.66, -0.52), 0.40, 0.17, "slate", (0, 0.7, 0.7)))
    # ruff of long breast feathers where the neck starts
    for a in [TAU * (k + 0.5) / 13 for k in range(13)]:
        o = V((0.115 * math.sin(a), LEAN(1.42) - 0.125 * math.cos(a), 1.43))
        p.append(feather(o, (0.55 * math.sin(a), -0.55 * math.cos(a), -1), 0.24, 0.085, "down", (math.sin(a), -math.cos(a), 0.3), curl=-0.05))
    # apron with a bib and three pockets
    p.append(wrap(SKIRT, 0.60, 1.10, -72, 72, 0.030, DEEP, "apron", LEAN, 0.022, folds=10, fold=0.016, flare=0.045, nu=26, nv=9))
    p.append(wrap(R, 1.09, 1.33, -34, 34, 0.030, DEEP, "apron", LEAN, 0.022, nu=10, nv=5))
    p.append(tube([on(a, 1.095, 0.032) for a in range(0, 361, 20)], 0.020, "linen", 8, subdiv=2))
    p.append(tube([on(a, 0.612, 0.072 + 0.016 * math.sin(10 * math.radians(a))) for a in range(-72, 73, 8)], 0.012, "linen", 6, subdiv=2))
    for s in (-1, 1):
        p.append(tube([on(s * 31, 1.32, 0.045), on(s * 60, 1.40, 0.05), on(s * 120, 1.40, 0.045), on(s * 180, 1.10, 0.05)], 0.014, "apron", 6))
        p.append(xf(ball((0, 0, 0), (0.075, 0.03, 0.048), "linen", (0, s * 25, 0), 12), on(180 - s * 12, 1.105, 0.075)))  # bow
        p.append(wrap(SKIRT, 0.80, 0.98, s * 20, s * 50, 0.055, DEEP, "apron", LEAN, 0.02, flare=0.02, nu=6, nv=3))
        p.append(tube([on(s * a, 0.985, 0.075) for a in (19, 35, 51)], 0.012, "linen", 6))
    # in the pockets: seedlings and a trowel
    q = on(35, 0.98, 0.065)
    for k, (dx, tilt) in enumerate(((-0.05, -14), (0.0, 4), (0.05, 18))):
        o = q + V((dx, 0, -0.01))
        d = V((math.sin(math.radians(tilt)), -0.25, 1))
        p.append(tube([o, o + d * 0.10], 0.008, "leafy", 6))
        for r in (-40, 40, 180):
            lf = leaf(0.085, 0.05, "leafy", 0.2)
            p.append(aim(lf, o + d * 0.095, V((math.sin(math.radians(tilt + r * 0.9)), -0.5, 0.9)), r))
    q = on(-35, 0.98, 0.07)
    p.append(tube([q + V((0, 0, -0.02)), q + V((-0.01, -0.02, 0.05))], 0.010, "iron", 6))
    p.append(tube([q + V((-0.01, -0.02, 0.05)), q + V((-0.02, -0.035, 0.15))], [0.022, 0.019], "wood", 8))
    # left wing holding the crook
    grip = V((0.49, -0.42, 1.20))
    p.append(melt([tube([(0.22, 0.0, 1.27), (0.38, 0.02, 1.08), (0.45, -0.20, 1.09), grip], [0.10, 0.085, 0.065, 0.06], "down", 12)], 0.02, 4))
    for k in range(6):  # flight feathers hang under it
        t = k / 5
        o = V((0.36, 0.06, 1.10)).lerp(V((0.47, -0.34, 1.14)), t)
        p.append(feather(o, (0.25, 0.55 - 0.35 * t, -1), 0.44 - 0.20 * t, 0.13, "slate" if k % 2 else "night", (1, 0.2, 0.2), curl=-0.04))
        p.append(feather(o + V((0.025, 0, 0.03)), (0.25, 0.45 - 0.3 * t, -1), 0.24 - 0.08 * t, 0.12, "down", (1, 0.2, 0.2), curl=-0.04))
    for k in range(3):
        p.append(tube([grip + V((-0.03, 0.02, 0.05 - 0.045 * k)), grip + V((0.035, -0.055, 0.05 - 0.045 * k)), grip + V((0.075, -0.005, 0.045 - 0.045 * k))], [0.026, 0.025, 0.018], "slate", 8))
    s0 = V((0.53, -0.44, 0))
    p.append(tube([s0, s0 + V((-0.01, 0.01, 0.7)), s0 + V((0.01, 0, 1.4)), s0 + V((0.0, 0.01, 1.86)), s0 + V((0.01, -0.02, 2.05)), s0 + V((0.06, -0.10, 2.10)), s0 + V((0.085, -0.15, 2.02)), V(JOINTS["lantern"]) + V((0, 0, 0.03))],
                  [0.026, 0.028, 0.027, 0.027, 0.027, 0.026, 0.022, 0.013], "wood", 9, wobble=0.18, subdiv=5))
    p.append(cyl(0.034, 0.08, "iron", 10, 0.008, loc=tuple(s0)))
    # bean tendrils climbing the crook
    vine = [s0 + V((0.036 * math.cos(a * 1.7), 0.036 * math.sin(a * 1.7), 1.36 + 0.055 * a)) for a in range(10)]
    p.append(tube(vine, 0.008, "leafy", 5, subdiv=3))
    for k in (1, 3, 5, 7, 9):
        p.append(aim(leaf(0.11, 0.085, "leafy", 0.25), vine[k], (math.cos(k * 1.7), math.sin(k * 1.7) - 0.3, 0.25), 90))
    return p


def on(deg, z, off):
    a, q = math.radians(deg), (R if z > 1.1 else SKIRT)(z) + off
    return V((q * math.sin(a), -q * math.cos(a) * DEEP + LEAN(z), z))


C = V((0, -0.36, 1.98))
EYES = [(C + V((s * 0.082, -0.080, 0.030)), V((s * 0.72, -1, 0.16))) for s in (-1, 1)]


def head():
    p = [melt([tube([(0, -0.10, 1.26), (0, -0.28, 1.36), (0, -0.33, 1.52), (0, -0.22, 1.68), (0, -0.20, 1.82), C + V((0, 0.04, -0.03))], [0.125, 0.098, 0.074, 0.066, 0.070, 0.09], "down", 14, subdiv=6),
               ball(C, (0.118, 0.150, 0.110), "down"), ball(C + V((0, -0.11, -0.012)), (0.075, 0.09, 0.066), "down")], 0.017, 4)]
    # bill in two halves, slightly open at the corners like a dry smile
    b = C + V((0, -0.175, -0.012))
    p.append(tube([b + V((0, 0.05, 0.012)), b + V((0, -0.10, 0.008)), b + V((0, -0.28, -0.022)), b + V((0, -0.44, -0.060))], [0.052, 0.040, 0.023, 0.005], "bill", 12))
    p.append(tube([b + V((0, 0.06, -0.024)), b + V((0, -0.10, -0.034)), b + V((0, -0.26, -0.054)), b + V((0, -0.39, -0.072))], [0.044, 0.031, 0.018, 0.005], "bill", 12))
    for s in (-1, 1):
        p.append(tube([b + V((s * 0.040, 0.03, -0.006)), b + V((s * 0.034, -0.10, -0.014)), b + V((s * 0.016, -0.28, -0.040))], [0.008, 0.007, 0.004], "night", 5))
        # dark stripe behind the eye, running into two long plumes; none above it, which would look like a scowl
        o = C + V((s * 0.060, -0.112, 0.092))
        p.append(tube([o + V((s * -0.022, 0.002, 0.004)), o + V((s * 0.012, 0.012, 0.014)), o + V((s * 0.042, 0.045, 0.004))], [0.006, 0.010, 0.006], "slate", 6))
        p.append(tube([C + V((s * 0.119, -0.030, 0.052)), C + V((s * 0.116, 0.02, 0.066)), C + V((s * 0.100, 0.09, 0.070)), C + V((s * 0.07, 0.17, 0.05)), C + V((s * 0.09, 0.34, -0.03)), C + V((s * 0.12, 0.47, -0.17))], [0.010, 0.026, 0.032, 0.026, 0.016, 0.004], "night", 8))
    for e, d in EYES:
        p += eye(e, d, 0.044, white="bill", size=0.60)
        p.append(aim(arc(0.040, 0.052, -0.006, 0.008, 0, 360, "white", 18, 0.003, 0.003), V(e) + d.normalized() * 0.012, d))
    # long beard of neck feathers
    for k in range(5):
        x = (k - 2) * 0.035
        p.append(feather((x, -0.375 + abs(x) * 0.4, 1.50 - abs(x)), (x * 1.6, -0.22, -1), 0.26 - abs(x), 0.05, "slate" if k % 2 else "down", (0, -1, 0), curl=-0.12))
    # straw hat, far back on the head, with a lily in the band
    hat = [lathe([(0.02, 0.125), (0.070, 0.120), (0.110, 0.085), (0.122, 0.0), (0.140, -0.012), (0.21, -0.030), (0.30, -0.058), (0.305, -0.070), (0.20, -0.046), (0.11, -0.022), (0.02, -0.02)], "straw", 40),
           arc(0.112, 0.131, 0.0, 0.036, 0, 360, "apron", 30, 0.004, 0.006)]
    for v in hat[0].data.vertices:
        r = v.co.xy.length
        if r > 0.13:
            v.co.z += 0.020 * math.sin(3 * math.atan2(v.co.y, v.co.x) + 0.6) * (r - 0.13) / 0.17
            v.co.xy *= 1 + 0.02 * noise.noise(v.co * 30)
    for r in (0.165, 0.21, 0.255):  # braided rings
        hat.append(tube([(r * math.cos(a), r * math.sin(a), -0.014 - 0.24 * (r - 0.14) + 0.020 * math.sin(3 * a + 0.6) * (r - 0.13) / 0.17) for a in [TAU * k / 24 for k in range(25)]], 0.0055, "straw", 5, subdiv=2))
    f = V((-0.10, -0.085, 0.03))
    for ring, (n, L, tilt) in enumerate(((7, 0.095, 62), (5, 0.075, 34))):
        for k in range(n):
            a = TAU * (k + ring * 0.5) / n
            hat.append(aim(leaf(L, 0.046, "petal", -0.22), f, (math.sin(math.radians(tilt)) * math.cos(a) - 0.45, math.sin(math.radians(tilt)) * math.sin(a) - 0.45, math.cos(math.radians(tilt)) + 0.2), 90 + 0 * k))
    hat.append(ball(f + V((-0.015, -0.015, 0.012)), 0.020, "bill", sides=10))
    for a in (20, 100):
        hat.append(aim(leaf(0.12, 0.08, "leafy", 0.1), f, (-math.cos(math.radians(a)), 0.6 - math.sin(math.radians(a)), 0.1), 90))
    for o in hat:
        p.append(xf(o, C + V((0, 0.070, 0.082)), (-27, 0, 5)))
    return p


def lids():
    return [o for e, d in EYES for o in lid(e, d, 0.045, "down", "night")]


def arm():
    """Free wing. Hanging, it is folded along her side; lifted, its feathers spread like fingers."""
    o = V(JOINTS["arm"])
    wrist = V((-0.40, -0.22, 0.98))
    p = [melt([tube([o + V((0.03, 0, 0)), (-0.37, 0.02, 1.10), wrist], [0.105, 0.085, 0.058], "down", 12)], 0.02, 4)]
    for k in range(8):
        t = k / 7
        q = V((-0.37, 0.05, 1.12)).lerp(wrist, t)
        d = V((-0.12, 0.42 - 0.85 * t, -1))
        p.append(feather(q, d, 0.50 - 0.16 * t, 0.13 - 0.04 * t, "slate" if k % 2 else "night", (-1, 0.1, 0.2), curl=-0.05))
        p.append(feather(q + V((-0.028, 0, 0.05)), d, 0.27 - 0.08 * t, 0.13 - 0.03 * t, "down", (-1, 0.1, 0.2), curl=-0.05))
    return p


def lantern():
    return lamp(JOINTS["lantern"], 1.0)


if __name__ == "__main__":
    make("hester", JOINTS, {"body": body, "head": head, "lids": lids, "arm": arm, "lantern": lantern}, paints, look=1.1, fov=26)
