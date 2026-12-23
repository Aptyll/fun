"""Ansel: the bell-ringer of Bellfrost, a very large and very quiet bear.

He was told to silence the great bell and he did. His own handbell hangs on his chest with a ball of wool stuffed in its mouth.
Honey-brown fur, a mustard hat and a blue waistcoat, so he stands out warm against snow.
"""
from folkparts import *

JOINTS = {"body": (0, 0, 0), "head": (0, -0.06, 1.52), "lids": (0, -0.06, 1.52), "arm": (-0.43, -0.02, 1.38), "lantern": (0.56, -0.52, 1.06), "bell": (0, -0.42, 1.32)}
R = curve([(0.26, 0.10), (0.40, 0.40), (0.72, 0.525), (1.02, 0.50), (1.34, 0.42), (1.52, 0.27), (1.62, 0.14)])
DEEP = 0.84


def paints():
    fur("fur", "#7a4c30", "#a8703f", "#d09a5c", "#f2cc90", "#40242a")
    fur("pale", "#c49a6a", "#e6c898", "#f8e6c0", "#fff6dc", "#7a5040")
    cloth("vest", "#2c4674", "#4468a0", "#7698c8", "#b8d0ea", "#202848")
    cloth("knit", "#b8761e", "#e8a634", "#ffd068", "#ffeaa8", "#6a3c20", bump=0.35)
    cloth("wool", "#cfc0a8", "#ece0ca", "#fffaec", "#ffffff", "#85706a", bump=0.5)
    cloth("felt", "#3c3a5c", "#5c5a80", "#8a88ac", "#bcbad8", "#28243c")
    cloth("rope", "#9a7a50", "#ccaa74", "#eed4a2", "#fff0cc", "#58402e")
    paint("nose", dark="#2e2022", mid="#46302e", light="#6a4c46", edge="#a08078", cavity="#1c1216", wear=0.3, wear_r=0.01, bump=0.05, rough=0.3)


def limb(pts, rr, mat="fur"):
    return tube(pts, rr, mat, 14)


def mitten(h, s):
    """Knitted mitten with a thick cuff; `s` is the side its thumb is on."""
    h = V(h)
    return [melt([ball(h, (0.118, 0.135, 0.105), "knit"), ball(h + V((s * 0.10, -0.035, 0.035)), (0.055, 0.065, 0.05), "knit")], 0.02, 4)]


def body():
    p = [melt([trunk(R, 0.26, 1.62, DEEP, "fur")] + [limb([(s * 0.25, 0.0, 0.52), (s * 0.27, -0.01, 0.28), (s * 0.27, -0.03, 0.10)], [0.22, 0.20, 0.17]) for s in (-1, 1)]
              + [ball((s * 0.36, 0.0, 1.38), (0.20, 0.19, 0.19), "fur") for s in (-1, 1)] + [ball((0, 0.42, 0.60), 0.12, "fur")], 0.03, 6)]
    for s in (-1, 1):  # felt boots
        p.append(melt([ball((s * 0.275, -0.10, 0.10), (0.165, 0.235, 0.105), "felt"), ball((s * 0.27, -0.01, 0.20), (0.165, 0.165, 0.11), "felt")], 0.024, 4))
        p.append(xf(arc(0.135, 0.225, 0, 0.10, 0, 360, "wool", 18, 0.02, 0.025), (s * 0.27, -0.01, 0.27)))
    # pale belly between the waistcoat's edges
    p.append(wrap(R, 0.44, 1.44, -26, 26, 0.012, DEEP, "pale", nu=10, thick=0.03))
    p.append(wrap(R, 0.50, 1.50, 21, 339, 0.035, DEEP, "vest", thick=0.035, folds=9, fold=0.012, flare=0.035, nu=44, nv=12))
    for s in (-1, 1):  # bound edges, and a pocket each side
        edge = []
        for k in range(9):
            z = 0.50 + 1.0 * k / 8
            q, a = R(z) + 0.055 + 0.035 * (1 - k / 8) ** 1.5, math.radians(s * 21)
            edge.append(V((q * math.sin(a), -q * math.cos(a) * DEEP, z)))
        p.append(tube(edge, 0.022, "wool", 8, subdiv=2))
        p.append(wrap(R, 0.60, 0.80, s * 34, s * 62, 0.075, DEEP, "vest", nu=6, nv=3))
        p.append(tube([wrap_at(s * a, 0.81, 0.085) for a in (33, 48, 63)], 0.017, "wool", 6))
    for z in (0.66, 0.90, 1.14):
        a = V((math.sin(math.radians(28)), -math.cos(math.radians(28)), 0))
        p += buttons([(wrap_at(28, z, 0.055), a)], 0.036)
    p.append(xf(ball((0, 0, 0), (0.075, 0.03, 0.03), "knit"), wrap_at(-46, 0.835, 0.10)))  # a mitten's string, tucked away
    # bell rope over one shoulder, wound twice
    for k in range(3):
        o = 0.045 * k
        loop = [V((-0.34 + o, -0.16, 1.50 - o * 0.2)), V((-0.10 + o, -0.41, 1.26)), V((0.24 + o, -0.47, 0.88)), V((0.50 + o * 0.4, -0.18, 0.66 + o)),
                V((0.46, 0.26, 0.80 + o)), V((0.12 + o, 0.47, 1.16)), V((-0.22 + o, 0.26, 1.50)), V((-0.34 + o, -0.16, 1.50 - o * 0.2))]
        p.append(tube(loop, 0.024, "rope", 7, ridges=3, ridge=0.18, twist=0.9, subdiv=6))
    # scruff of fur over the collar
    p += tufts([((0.30 * math.sin(a), -0.05 - 0.24 * math.cos(a), 1.50), (math.sin(a), -math.cos(a), -0.9), 0.17, 0.062) for a in [TAU * (k + 0.5) / 14 for k in range(14)]], "fur")
    # left arm, holding the lantern out
    h = V((0.56, -0.50, 1.13))
    p.append(melt([limb([(0.40, -0.02, 1.38), (0.60, -0.08, 1.14), (0.61, -0.28, 1.06), h + V((0, 0.10, 0))], [0.17, 0.15, 0.125, 0.11])], 0.024, 4))
    p += mitten(h, -1)
    p.append(aim(arc(0.085, 0.145, 0, 0.075, 0, 360, "wool", 16, 0.015, 0.02), h + V((0.01, 0.175, -0.02)), (0, -1, 0.12)))
    return p


def wrap_at(deg, z, off):
    a, q = math.radians(deg), R(z) + off
    return V((q * math.sin(a), -q * math.cos(a) * DEEP, z))


C = V((0, -0.20, 1.76))
EYES = [(V((s * 0.112, -0.408, 1.815)), V((s * 0.30, -1, 0.12))) for s in (-1, 1)]


def head():
    p = [melt([ball(C, (0.285, 0.255, 0.245), "fur"), ball((0, -0.10, 1.56), (0.22, 0.20, 0.15), "fur")] + [ball(C + V((s * 0.17, -0.07, -0.085)), (0.135, 0.13, 0.12), "fur") for s in (-1, 1)]
              + [ball(C + V((s * 0.085, -0.205, 0.105)), (0.085, 0.05, 0.045), "fur") for s in (-1, 1)], 0.022, 5)]
    p.append(melt([ball(C + V((0, -0.235, -0.065)), (0.145, 0.135, 0.100), "pale"), ball(C + V((0, -0.19, -0.125)), (0.115, 0.115, 0.07), "pale")], 0.018, 4))
    p.append(ball(C + V((0, -0.365, -0.015)), (0.068, 0.045, 0.048), "nose"))
    p.append(tube([C + V((0, -0.372, -0.05)), C + V((0, -0.366, -0.095))], 0.009, "nose", 6))
    for s in (-1, 1):
        p.append(tube([C + V((0, -0.366, -0.095)), C + V((s * 0.045, -0.350, -0.118)), C + V((s * 0.095, -0.300, -0.108))], [0.010, 0.011, 0.007], "nose", 6))
        # round ears, poking out from under the hat
        p.append(melt([ball(C + V((s * 0.275, 0.03, 0.150)), (0.105, 0.055, 0.105), "fur", (0, s * 24, 0)), ball(C + V((s * 0.21, 0.03, 0.10)), 0.07, "fur")], 0.02, 3))
        p.append(ball(C + V((s * 0.283, -0.022, 0.152)), (0.066, 0.022, 0.066), "pale", (0, s * 24, 0), 14))
        # worried brows
        e = EYES[(s + 1) // 2][0]
        p.append(tube([e + V((s * 0.075, 0.010, 0.066)), e + V((s * 0.01, -0.030, 0.098)), e + V((-s * 0.055, -0.028, 0.122))], [0.013, 0.021, 0.015], "nose", 7))
        p += tufts([(C + V((s * 0.25, -0.08, -0.09 - 0.05 * k)), (s * 1, -0.15, -0.45 - 0.3 * k), 0.13, 0.05) for k in range(3)], "fur")
    for e, d in EYES:
        p += eye(e, d, 0.052, size=0.80)
    # knitted hat, pushed back, with a pompom
    hat = [lathe([(0.272, 0.0), (0.275, 0.06), (0.245, 0.15), (0.175, 0.225), (0.08, 0.265), (0.01, 0.275)], "knit", 40)]
    for v in hat[0].data.vertices:
        a = math.atan2(v.co.y, v.co.x)
        v.co.xy *= 1 + 0.035 * math.cos(a * 20)
    brim = arc(0.255, 0.318, -0.035, 0.065, 0, 360, "wool", 40, 0.012, 0.025)
    for v in brim.data.vertices:
        v.co.xy *= 1 + 0.018 * math.cos(math.atan2(v.co.y, v.co.x) * 20)
    pom = ball((0.02, 0.03, 0.335), 0.095, "wool", sides=20)
    for v in pom.data.vertices:
        v.co += v.normal * 0.018 * noise.noise(v.co * 22)
    for o in hat + [brim, pom]:
        p.append(xf(o, C + V((0, 0.045, 0.125)), (-15, 0, 4), (1.0, 0.93, 1.0)))
    return p


def lids():
    return [o for e, d in EYES for o in lid(e, d, 0.052, "fur", "nose")]


def arm():
    h = V((-0.52, -0.40, 0.98))
    p = [melt([limb([(-0.40, -0.02, 1.38), (-0.61, -0.04, 1.12), (-0.60, -0.22, 0.99), h + V((0, 0.10, 0))], [0.17, 0.15, 0.125, 0.11])], 0.024, 4)]
    p += mitten(h, 1)
    p.append(aim(arc(0.085, 0.145, 0, 0.075, 0, 360, "wool", 16, 0.015, 0.02), h + V((-0.012, 0.165, -0.005)), (0, -1, 0)))
    return p


def lantern():
    return lamp(JOINTS["lantern"], 1.0)


def bell():
    """Hangs from the collar and swings, but cannot ring."""
    o = V(JOINTS["bell"])
    b = lathe([(0.03, -0.03), (0.075, -0.045), (0.098, -0.10), (0.108, -0.19), (0.135, -0.245), (0.158, -0.275), (0.158, -0.292), (0.125, -0.292), (0.09, -0.24), (0.02, -0.23)], "brass", 28)
    p = [b, arc(0.108, 0.118, -0.175, -0.155, 0, 360, "brass", 28, 0.003, 0.003), arc(0.030, 0.048, -0.012, 0.012, 0, 360, "brass", 14, 0.003, 0.003, rot=(90, 0, 0))]
    w = ball((0, -0.012, -0.315), (0.140, 0.140, 0.095), "white", sides=22)
    for v in w.data.vertices:
        v.co += v.normal * 0.020 * noise.noise(v.co * 24)
    p.append(w)
    for k in range(3):  # yarn wound round it, and a loose end
        p.append(xf(arc(0.128, 0.148, -0.008, 0.008, 0, 360, "vest", 20, 0.004, 0.004), (0, -0.012, -0.325), (14 * k - 14, 20 - 22 * k, 0)))
    p.append(tube([(0.07, -0.09, -0.38), (0.09, -0.12, -0.45), (0.06, -0.11, -0.52)], 0.012, "vest", 6))
    p.append(tube([(-0.20, 0.17, 0.10), (-0.09, 0.03, 0.03), (0, -0.005, 0.035), (0.09, 0.03, 0.03), (0.20, 0.17, 0.10)], 0.018, "rope", 7, ridges=3, ridge=0.18, twist=0.9))
    return [xf(x, o) for x in p]


if __name__ == "__main__":
    make("ansel", JOINTS, {"body": body, "head": head, "lids": lids, "arm": arm, "lantern": lantern, "bell": bell}, paints, look=1.05, fov=26)
