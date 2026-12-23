"""The neighbours of Hearthwick, who come home along the rope. Usage: neighbours.py hale|nib|moss|wenna|bean|thistle [as villager.py]

Hale the elk builds: he bends the ribs of houses and lets people hang their lanterns on his antlers. Nib the squirrel measures and sews, and
corrects Hale. Moss the toad keeps the Warm Kettle and hums, badly. Wenna the ewe keeps what others leave with her; Bean is her youngest.
Thistle the goat is old, complains about everything, and counts heads at every supper.
Each has one body shape nobody else has: tall, tiny, round, woolly, small and round, bent.
"""
import random

from keepers import coil, eyes_and_mouth, straw
from villager import *


class Build:
    """Dresses a body: every measure comes from the joints and the outline, so one set of clothes fits anybody."""

    def __init__(self, v, R, deep, z):
        self.v, self.R, self.deep, self.z = v, R, deep, z

    def on(self, deg, h, off):
        a, q = math.radians(deg), self.R(h) + off
        return V((q * math.sin(a), -q * math.cos(a) * self.deep, h))

    def trunk(self, a, b, mat, weight=None, rows=9, sides=26):
        self.v.add(trunk(self.R, a, b, self.deep, mat, rows=rows, sides=sides), weight or self.v.torso)

    def wrap(self, a, b, l, r, off, mat, weight=None, **k):
        self.v.add(wrap(self.R, a, b, l, r, off, self.deep, mat, **{**dict(thick=0.018, nu=max(6, int(abs(r - l) / 9)), nv=7), **k}), weight or self.v.torso)

    def belt(self, h, off, r, mat="straw", turns=1):
        self.v.add([tube([self.on(a, h + r * 1.7 * i, off) for a in range(0, 361, 18)], r, mat, 7, subdiv=2) for i in range(turns)], self.v.torso)

    def arms(self, sleeve, skin, r, to=0.85, cuff=None, size=1.0, hand=None):
        v = self.v
        for n, s in SIDES:
            A, E, H = v.at("arm" + n), v.at("fore" + n), v.at("hand" + n)
            d = (H - E).normalized()
            v.add(melt([ball(A, (r * 1.18, r * 1.15, r * 1.12), sleeve), tube([A, A.lerp(E, 0.5), E] + ([E.lerp(H, to)] if to > 0 else []), [r * 1.10, r, r * 0.88] + ([r * 0.92] if to > 0 else []), sleeve, 14)], r * 0.19, 4, 0.38), v.limb(n))
            if to < 0.8:
                v.add(tube([E.lerp(H, max(0, to - 0.15)), H], [r * 0.68, r * 0.50], skin, 12, subdiv=3), v.limb(n))
            v.add(aim(arc(r * 0.62, r * 1.02, -0.022, 0.022, 0, 360, cuff or sleeve, 18, 0.004, 0.009), E.lerp(H, to), d), ("fore" + n) if to > 0.2 else v.limb(n))
            m, _ = paw(H, d, (s * 0.92, 0.25, 0.30), s, hand or skin, size)
            v.add([m], "hand" + n)

    def legs(self, mat, r, shoe, size, length=1.0, long=0.0):
        """Trousers and shoes; `long` puts bare fur between them."""
        v = self.v
        for n, s in SIDES:
            T, K, F = v.at("thigh" + n), v.at("shin" + n), v.at("foot" + n)
            v.add(tube([T + V((0, 0, 0.03)), T.lerp(K, 0.5), K, K.lerp(F, 0.72)], [r * 1.16, r * 1.05, r * 0.86, r * 0.82], mat, 14, subdiv=4), v.leg(n))
            v.add(melt([ball(F + V((s * 0.008, -0.55 * size * length, -F.z * 0.42)), (0.46 * size, 0.90 * size * length, F.z * 0.56), shoe), ball(F + V((0, 0, -F.z * 0.15)), (0.44 * size, 0.48 * size, F.z * 0.80), shoe)], 0.105 * size, 4, 0.4), "foot" + n)


def brows(v, w, thick, mat):
    for n, s in SIDES:
        b = v.at("brow" + n)
        v.add(tube([b + V((-s * w, -0.004, 0.006)), b + V((0, -0.008, 0.014)), b + V((s * w, w * 0.35, 0.0))], [thick * 0.75, thick, thick * 0.55], mat, 8, subdiv=3), "brow" + n)


def jaw(v, C, y0, y1, h, w, mat):
    """Lower jaw, mouth inside and tongue, from y0 at the lip back to y1."""
    k = lambda x, y, z: C + V((x, y, z))
    m, L = (y0 + y1) / 2, abs(y0 - y1) / 2
    v.add(ball(k(0, m, h + 0.012), (w, L, 0.018), "maw", sides=16), "head")
    v.add(melt([ball(k(0, m, h), (w * 1.02, L * 0.98, 0.020), mat), ball(k(0, y1, h - 0.004), (w * 1.3, L * 0.7, 0.030), mat)], 0.0098, 4, 0.4), "jaw")
    v.add(ball(k(0, m, h + 0.015), (w * 0.6, L * 0.7, 0.008), "tongue", sides=14), "jaw")


def limbs(hip, chest, neck, head, sh, reach, foot, out=0.0):
    """Usual joints for somebody of this build. `sh` is the shoulder (x, z), `reach` the length of an arm, `foot` the ankle's height and half the stance,
    `out` how far the arms stand off a wide belly."""
    sx, sz = sh
    fz, fx = foot
    return dict(hips=(0, 0.01, hip), spine=(0, 0.012, hip + (chest - hip) * 0.45), chest=(0, 0.012, chest), neck=(0, 0, neck), head=(0, -0.005, head),
                arm=(sx, 0.01, sz), elbow=(sx + reach * 0.24 + out * 0.9, 0.018, sz - reach * 0.44), wrist=(sx + reach * 0.37 + out, -0.03, sz - reach * 0.88),
                thigh=(fx * 0.88, 0, hip - 0.02), knee=(fx * 0.97, -0.012, (hip + fz) / 2 + 0.01), ankle=(fx, 0.015, fz))


# ---------------------------------------------------------------- the six

def hale():
    fur("fur", "#5e4c40", "#80695a", "#a89080", "#d8c4b0", "#30242a", scale=4)
    fur("cream", "#c8b8a4", "#e4d6c4", "#fbf0e0", "#ffffff", "#80685e", scale=5)
    paint("horn", dark="#8a7458", mid="#b89e7c", light="#dcc8a4", edge="#fff0d4", cavity="#4a3830", wear=0.6, wear_r=0.012, bump=0.15, ao_dist=0.1, scale=3, rough=0.65)
    cloth("shirt", "#8e4e30", "#b66c44", "#d8946a", "#f4c49c", "#46241e", rise=(0.6, 1.6, 0.25))
    cloth("over", "#4a4e40", "#666c58", "#8c927a", "#c0c4a8", "#26282a", rise=(0.2, 1.5, 0.30))
    paint("nose", dark="#2e2426", mid="#453638", light="#64504e", edge="#a08c88", cavity="#1a1214", wear=0.3, wear_r=0.01, bump=0.06, rough=0.35)
    R = curve([(0.80, 0.235), (0.98, 0.240), (1.18, 0.250), (1.40, 0.275), (1.52, 0.215), (1.62, 0.12)])
    C = V((0, -0.120, 1.930))
    f = lambda x, y, h: tuple(C + V((x, y, h)))
    v = Villager("hale", rig(**limbs(0.98, 1.30, 1.56, 1.76, (0.250, 1.440), 0.72, (0.115, 0.135)), tail=((0, 0.23, 0.96), (0, 0.29, 0.94)),
                             jaw=f(0, -0.09, -0.100), eye=f(0.112, -0.120, 0.045), brow=f(0.112, -0.160, 0.115), mouth=f(0.066, -0.330, -0.105), ear=f(0.165, 0.030, 0.085)), 2.12, palm=0.095)
    k = lambda x, y, h: C + V((x, y, h))
    p = [ball(C, (0.172, 0.180, 0.170), "fur"), ball(k(0, 0.06, -0.15), (0.125, 0.14, 0.16), "fur"), tube([k(0, -0.10, -0.02), k(0, -0.22, -0.050), k(0, -0.335, -0.075)], [0.120, 0.098, 0.090], "fur", 14), ball(k(0, -0.345, -0.078), (0.094, 0.080, 0.074), "fur")]
    for s in (-1, 1):
        p += [ball(k(s * 0.09, -0.05, -0.06), (0.085, 0.11, 0.09), "fur"), ball(k(s * 0.045, -0.375, -0.088), (0.056, 0.054, 0.054), "fur"), ball(k(s * 0.09, -0.09, 0.085), (0.066, 0.054, 0.042), "fur")]
        p += tufts([(k(s * 0.10, 0.03, -0.14), (s * 0.5, 0.2, -1), 0.15, 0.055)], "fur")
    p += tufts([(k(0, -0.08, -0.17), (0, -0.25, -1), 0.20, 0.065)], "fur")
    skull = melt(p, 0.0130, 5, 0.42)
    marks("fur", "#e0d2c0", [(k(0.03, -0.40, -0.10), (0.09, 0.08, 0.075))], light="#f8ecdc")
    v.add(skull, v.face, 0.8)
    for n, s in SIDES:
        # broad antlers, like two open hands, with straw rings where lanterns hang
        a = [k(s * 0.075, 0.03, 0.150), k(s * 0.180, 0.045, 0.215), k(s * 0.320, 0.050, 0.265), k(s * 0.425, 0.045, 0.375)]
        palm = [ball(k(s * 0.330, 0.048, 0.320), (0.110, 0.028, 0.075), "horn", (0, -s * 38, 0)), tube(a, [0.034, 0.034, 0.040, 0.012], "horn", 10)]
        for x, h, ex, eh in ((0.225, 0.270, 0.200, 0.400), (0.300, 0.330, 0.285, 0.475), (0.370, 0.360, 0.365, 0.495), (0.410, 0.300, 0.500, 0.350)):
            palm.append(tube([k(s * x, 0.048, h), k(s * (x + ex) / 2, 0.040, (h + eh) / 2), k(s * ex, 0.020, eh)], [0.030, 0.024, 0.008], "horn", 8))
        v.add(melt(palm, 0.0135, 4, 0.45), "head")
        v.add(aim(arc(0.036, 0.046, -0.012, 0.012, 0, 360, "straw", 14, 0.002, 0.0), k(s * 0.215, 0.047, 0.232), (s, 0, 0.35)), "head")
        e = v.at("ear" + n)
        v.add([melt([ball(e + V((s * 0.070, 0.012, 0.004)), (0.086, 0.026, 0.040), "fur", (0, -s * 6, 0)), ball(e, 0.034, "fur")], 0.0115, 3, 0.4), ball(e + V((s * 0.076, -0.012, 0.004)), (0.060, 0.010, 0.025), "cream", (0, -s * 6, 0), 12)],
              lambda q, n=n, e=e: {"ear" + n: smooth((abs(q.x) - abs(e.x)) / 0.04 + 0.3), "head": 1 - smooth((abs(q.x) - abs(e.x)) / 0.04 + 0.3)})
        v.add(ball(k(s * 0.036, -0.432, -0.062), (0.014, 0.010, 0.012), "line", sides=8), "head")
    v.add(melt([ball(k(0, -0.415, -0.044), (0.060, 0.034, 0.034), "nose")], 0.0105, 3, 0.4), "head")
    brows(v, 0.040, 0.013, "line")
    v.mouth(k(0, -0.436, -0.072), k(0, -0.418, -0.122), "line", 0.0075, 0.010, skull)
    jaw(v, C, -0.400, -0.180, -0.138, 0.062, "fur")
    v.eyes(0.036, (0.55, -1, 0.02), "iris", "fur", "line", size=0.84)
    b = Build(v, R, 0.80, 1)
    b.trunk(0.95, 1.62, "shirt", rows=11, sides=28)
    b.trunk(0.84, 1.04, "over", v.trousers, rows=4)
    b.wrap(1.00, 1.36, -44, 44, 0.014, "over")
    for s in (-1, 1):
        v.add(tube([b.on(s * 34, 1.35, 0.026), b.on(s * 40, 1.50, 0.030), V((s * 0.15, 0.01, 1.600)), b.on(s * 150, 1.44, 0.024), b.on(s * 168, 1.02, 0.020)], 0.020, "over", 8), v.torso)
        v.add(ball(b.on(s * 33, 1.335, 0.036), (0.018, 0.012, 0.018), "brass", sides=10), "chest")
    b.wrap(1.10, 1.24, -20, 20, 0.032, "over", nv=3, thick=0.012)
    b.belt(1.02, 0.030, 0.018, turns=2)
    v.add([o for o in coil((-0.06, 0.0, 1.30), 0.27, 22, 0.020, turns=3, rot=(0, 34, 90))], v.torso)  # a coil of rope across the chest
    b.arms("shirt", "fur", 0.092, to=0.30, size=1.45)
    b.legs("over", 0.112, "wood", 0.170, 0.95)
    v.add(ball(v.at("tail1"), (0.045, 0.050, 0.060), "cream", sides=12), "tail0")
    return v.finish(look=1.25, fov=30)


def nib():
    fur("fur", "#6e4a34", "#946a4c", "#bc926c", "#ecc89c", "#38222a", scale=5)
    fur("cream", "#d8c8b4", "#f6ead8", "#fffaf0", "#ffffff", "#8a7470", scale=5)
    cloth("coat", "#3a5470", "#547292", "#7e9ab4", "#bcd0e0", "#1e2c42", rise=(0.1, 0.7, 0.22))
    cloth("linen", "#cdb898", "#eedfc4", "#fff6e4", "#ffffff", "#85706a", rise=(0.1, 0.7, 0.2))
    R = curve([(0.22, 0.140), (0.32, 0.148), (0.42, 0.135), (0.50, 0.110), (0.56, 0.06)])
    C = V((0, -0.030, 0.690))
    f = lambda x, y, h: tuple(C + V((x, y, h)))
    v = Villager("nib", rig(**limbs(0.28, 0.42, 0.535, 0.58, (0.105, 0.490), 0.31, (0.052, 0.066)), tail=((0, 0.12, 0.26), (0, 0.24, 0.34), (0, 0.29, 0.52), (0, 0.25, 0.70)),
                            jaw=f(0, -0.075, -0.066), eye=f(0.078, -0.108, 0.020), brow=f(0.076, -0.140, 0.080), mouth=f(0.040, -0.150, -0.060), ear=f(0.082, 0.015, 0.110), tip=f(0.105, 0.018, 0.180)), 0.92, palm=0.048)
    k = lambda x, y, h: C + V((x, y, h))
    p = [ball(C, (0.140, 0.138, 0.136), "fur"), ball(k(0, 0.02, -0.09), (0.09, 0.09, 0.09), "fur"), ball(k(0, -0.105, -0.034), (0.066, 0.076, 0.054), "fur")]
    for s in (-1, 1):
        p += [ball(k(s * 0.075, -0.055, -0.052), (0.080, 0.080, 0.064), "fur"), ball(k(s * 0.024, -0.145, -0.046), (0.032, 0.034, 0.028), "fur")]
        p += tufts([(k(s * 0.110, -0.005, -0.060), (s * 0.85, 0.2, -0.7), 0.080, 0.038)], "fur")
    skull = melt(p, 0.0098, 5, 0.42)
    marks("fur", "#f3e6d2", [(k(0.02, -0.14, -0.075), (0.065, 0.065, 0.036)), (k(0.08, -0.06, -0.085), (0.065, 0.075, 0.038)), (k(0.074, -0.12, -0.010), (0.034, 0.045, 0.030)), (k(0, 0, -0.13), (0.10, 0.11, 0.05))], light="#fffaf0")
    v.add(skull, v.face, 0.8)
    for n, s in SIDES:
        e, t = v.at("ear" + n), v.at("tip" + n)
        v.add([melt([tube([e - V((0, 0, 0.03)), e.lerp(t, 0.5), t], [0.034, 0.032, 0.014], "fur", 10)], 0.0095, 3, 0.4)] + tufts([(t + V((s * 0.006 * i, 0, -0.01)), (s * (0.05 + 0.16 * i), 0.1, 1), 0.070 - 0.012 * i, 0.021) for i in range(3)], "fur") + [ball(e.lerp(t, 0.40) + V((0, -0.026, 0)), (0.020, 0.008, 0.032), "cream", sides=10)], v.ear(n))
        v.add(tufts([(k(s * 0.036, -0.165, -0.042 - 0.012 * i), (s, -0.10, 0.06 - 0.36 * i), 0.055, 0.0024) for i in range(2)], "line"), v.face)
    v.add(ball(k(0, -0.182, -0.026), (0.018, 0.014, 0.014), "line", sides=12), "head")
    brows(v, 0.024, 0.0085, "line")
    v.mouth(k(0, -0.182, -0.038), k(0, -0.172, -0.066), "line", 0.0050, 0.010, skull)
    v.add([box((0.011, 0.007, 0.018), "white", 0.002, 1, loc=k(s * 0.006, -0.168, -0.082)) for s in (-1, 1)], "head")
    jaw(v, C, -0.170, -0.060, -0.080, 0.032, "cream")
    v.eyes(0.040, (0.36, -1, 0.05), "iris", "fur", "line", size=0.88)
    # a tail larger than the rest: it is what you see coming
    J = [v.at(f"tail{i}") for i in range(4)]
    v.add(melt([tube([J[0] + V((0, -0.03, 0.01)), J[0], J[1], J[2], J[3], J[3] + V((0, 0.10, 0.09)), J[3] + V((0, 0.17, 0.05))], [0.025, 0.040, 0.085, 0.105, 0.105, 0.075, 0.030], "fur", 14, subdiv=5)], 0.0165, 3, 0.45), v.tail)
    b = Build(v, R, 0.88, 1)
    b.trunk(0.20, 0.56, "linen", rows=8, sides=22)
    b.wrap(0.17, 0.53, 14, 346, 0.012, "coat", v.skirt(0.6), nu=32, nv=8, flare=0.030, folds=5, fold=0.006)
    v.add(scarf((0, -0.004, 0.535), 0.074, 0.070, 0.022, "apple", 8, 4, 18), lambda p: {"chest": 0.6, "neck": 0.4})
    b.belt(0.285, 0.036, 0.011)
    # the measure: a cord with a knot at every hand's breadth, round the neck like a sash
    way = [b.on(a, h, 0.036) for a, h in ((-38, 0.515), (-10, 0.45), (18, 0.38), (48, 0.31), (70, 0.25), (74, 0.17))]
    cord = tube(way, 0.0075, "straw", 6, subdiv=3)
    v.add([cord] + [ball(way[i].lerp(way[i + 1], q), 0.0135, "straw", sides=8) for i in range(5) for q in (0.15, 0.65)], v.torso)
    v.add([tube([b.on(-62, 0.23, 0.050), b.on(-58, 0.37, 0.060)], 0.006, "iron", 6), tube([b.on(-52, 0.23, 0.050), b.on(-50, 0.34, 0.058)], 0.006, "wood", 6)], v.torso)
    b.arms("coat", "fur", 0.044, size=0.66, cuff="linen")
    b.legs("linen", 0.058, "straw", 0.090, 1.0)
    return v.finish(look=0.46, fov=16)


def moss():
    fur("fur", "#5e6a42", "#7e8a5a", "#a6ae7e", "#d8dcae", "#2e3428", scale=4, rough=0.6, streak=None)
    fur("cream", "#c8c09a", "#e2dcb8", "#f8f4d8", "#ffffff", "#7c765c", scale=5, streak=None)
    cloth("vest", "#7a3e34", "#a05848", "#c48470", "#ecbca8", "#3c1e20", rise=(0.1, 1.0, 0.25))
    cloth("linen", "#d2bfa0", "#f3e6cc", "#fffaea", "#ffffff", "#8c7468", rise=(0.1, 1.0, 0.2))
    cloth("trouser", "#4a4440", "#686058", "#8e8478", "#bcb2a4", "#26222a", rise=(0.0, 0.6, 0.2))
    R = curve([(0.28, 0.340), (0.44, 0.420), (0.62, 0.400), (0.78, 0.310), (0.88, 0.210), (0.94, 0.12)])
    C = V((0, -0.080, 1.030))
    f = lambda x, y, h: tuple(C + V((x, y, h)))
    v = Villager("moss", rig(**limbs(0.40, 0.68, 0.875, 0.93, (0.325, 0.790), 0.50, (0.070, 0.180), out=0.10), jaw=f(0, -0.02, -0.075), eye=f(0.140, -0.075, 0.110), brow=f(0.142, -0.105, 0.176), mouth=f(0.170, -0.130, -0.040), ear=f(0.20, 0.05, 0.03)), 1.24, palm=0.085)
    k = lambda x, y, h: C + V((x, y, h))
    p = [ball(C, (0.250, 0.200, 0.130), "fur"), ball(k(0, -0.09, -0.020), (0.215, 0.150, 0.085), "fur"), ball(k(0, 0.05, -0.08), (0.200, 0.16, 0.12), "fur")]
    for s in (-1, 1):
        p += [ball(k(s * 0.140, -0.050, 0.095), (0.082, 0.080, 0.082), "fur"), ball(k(s * 0.155, -0.02, -0.03), (0.110, 0.13, 0.090), "fur")]
        p += [ball(k(s * x, y, h), r, "fur") for x, y, h, r in ((0.06, 0.02, 0.122, 0.022), (0.11, 0.10, 0.105, 0.026), (0.19, 0.08, 0.060, 0.022), (0.04, 0.12, 0.110, 0.018))]
    skull = melt(p, 0.0150, 4, 0.42)
    marks("fur", "#dcd8b0", [(k(0.0, -0.12, -0.085), (0.24, 0.16, 0.055))], light="#f4f0cc", ragged=0.12)
    v.add(skull, v.face, 0.8)
    v.add([ball(k(s * 0.022, -0.232, 0.018), (0.008, 0.006, 0.006), "line", sides=8) for s in (-1, 1)], "head")
    brows(v, 0.036, 0.0125, "line")
    v.mouth(k(0, -0.236, -0.030), k(0, -0.232, -0.046), "line", 0.0085, 0.006, skull)
    v.add(ball(k(0, -0.110, -0.070), (0.165, 0.115, 0.022), "maw", sides=20), "head")
    v.add(melt([ball(k(0, -0.105, -0.092), (0.185, 0.130, 0.034), "cream"), ball(k(0, 0.0, -0.105), (0.180, 0.12, 0.070), "cream")], 0.0140, 4, 0.4), "jaw")
    v.add(ball(k(0, -0.115, -0.060), (0.095, 0.085, 0.012), "tongue", sides=14), "jaw")
    v.eyes(0.052, (0.40, -1, 0.10), "iris", "fur", "line", size=0.84)
    # a cook's flat cap, too small
    v.add([xf(lathe([(0.0, 0.066), (0.060, 0.062), (0.086, 0.040), (0.076, 0.014), (0.070, 0.0)], "linen", 22), k(0, 0.040, 0.096), (-12, 0, 6))], "head")
    b = Build(v, R, 0.92, 1)
    b.trunk(0.34, 0.94, "linen", rows=11, sides=30)
    b.trunk(0.26, 0.42, "trouser", v.trousers, rows=4, sides=28)
    b.wrap(0.44, 0.88, 22, 338, 0.014, "vest", nu=36, nv=8, flare=0.012)
    v.add(buttons([(b.on(23, h, 0.036), (0.4, -1, 0)) for h in (0.52, 0.62, 0.72)], 0.017), v.torso)
    b.wrap(0.20, 0.46, -62, 62, 0.034, "linen", v.skirt(0.5), folds=5, fold=0.008, flare=0.020)
    b.belt(0.445, 0.040, 0.017, turns=1)
    v.add(sheet(lambda a, q: b.on(74 + 14 * a, 0.44 - 0.20 * q, 0.060 + 0.008 * math.sin(q * 5)), 4, 6, "vest", 0.012), v.skirt(0.4))  # tea towel
    b.arms("linen", "fur", 0.074, to=0.32, size=1.18)
    b.legs("trouser", 0.115, "straw", 0.130, 1.05)
    return v.finish(look=0.62, fov=20)


def wool(v, C, spots, r, seed, weight):
    """Curls of wool, one soft mass."""
    rnd = random.Random(seed)
    v.add(melt([ball(C + V(q), r * rnd.uniform(0.85, 1.15), "wool") for q in spots], r * 0.26, 3, 0.36), weight)


def sheep(name, z, child):
    fur("fur", "#4a3e42", "#645459", "#867478", "#b4a4a4", "#241c22", scale=5)
    fur("cream", "#b8a49c", "#d8c6bc", "#f0e2d8", "#ffffff", "#6e5a58", scale=5)
    fur("wool", "#cabda6", "#ebe0ca", "#fffaec", "#ffffff", "#8c7c70", scale=3, streak=None, bump=0.5)
    cloth("dress", "#5e4a70", "#7e6690", "#a68eb4", "#d8c4e0", "#302440", rise=(0.0, 1.0 * z, 0.28))
    cloth("linen", "#d2bfa0", "#f3e6cc", "#fffaea", "#ffffff", "#8c7468", rise=(0.0, 1.0 * z, 0.2))
    cloth("green", "#4c6a44", "#6a8c5c", "#94b482", "#cce0b4", "#263826", rise=(0.0, 0.7 * z, 0.22))
    q = z
    R = curve([(0.10 * q, 0.320 * q), (0.30 * q, 0.330 * q), (0.54 * q, 0.300 * q), (0.74 * q, 0.265 * q), (0.90 * q, 0.205 * q), (0.99 * q, 0.10 * q)])
    hz = 1.0 if not child else 1.30  # a child's head is large
    C = V((0, -0.060, 1.215)) * q + V((0, 0, 0.05 * (hz - 1)))
    f = lambda x, y, h: tuple(C + V((x, y, h)) * q * hz)
    k = lambda x, y, h: C + V((x, y, h)) * q * hz
    g = q * hz
    L = limbs(0.52, 0.78, 0.945, 1.01, (0.230, 0.850), 0.50, (0.075, 0.115))
    L = {n: tuple(c * q for c in p) for n, p in L.items()}
    v = Villager(name, rig(**L, tail=((0, 0.30 * q, 0.50 * q), (0, 0.36 * q, 0.48 * q)), jaw=f(0, -0.075, -0.080), eye=f(0.092, -0.128, 0.018), brow=f(0.092, -0.160, 0.082), mouth=f(0.046, -0.212, -0.080), ear=f(0.150, 0.0, 0.035)), C.z + 0.20 * g, palm=0.066 * q)
    p = [ball(C, (0.148 * g, 0.155 * g, 0.155 * g), "fur"), ball(k(0, 0.03, -0.11), (0.105 * g, 0.11 * g, 0.11 * g), "fur"), tube([k(0, -0.08, -0.02), k(0, -0.16, -0.048), k(0, -0.215, -0.062)], [0.105 * g, 0.080 * g, 0.056 * g], "fur", 12)]
    for s in (-1, 1):
        p += [ball(k(s * 0.075, -0.055, -0.055), (0.080 * g, 0.090 * g, 0.075 * g), "fur"), ball(k(s * 0.026, -0.225, -0.070), (0.034 * g, 0.038 * g, 0.032 * g), "fur")]
    skull = melt(p, 0.0110 * g, 5, 0.42)
    v.add(skull, v.face, 0.8)
    for n, s in SIDES:
        e = v.at("ear" + n)
        v.add([melt([ball(e + V((s * 0.075, 0.006, -0.020)) * g, (0.090 * g, 0.026 * g, 0.038 * g), "fur", (0, s * 20, 0)), ball(e, 0.032 * g, "fur")], 0.0108 * g, 3, 0.4), ball(e + V((s * 0.082, -0.018, -0.022)) * g, (0.060 * g, 0.010 * g, 0.024 * g), "cream", (0, s * 20, 0), 12)],
              lambda q_, n=n, e=e: {"ear" + n: smooth((abs(q_.x) - abs(e.x)) / 0.04 + 0.3), "head": 1 - smooth((abs(q_.x) - abs(e.x)) / 0.04 + 0.3)})
        v.add(ball(k(s * 0.018, -0.262, -0.048), (0.009 * g, 0.006 * g, 0.006 * g), "line", (0, s * 30, 0), 8), "head")
    v.add(ball(k(0, -0.255, -0.050), (0.026 * g, 0.016 * g, 0.018 * g), "pink", sides=12), "head")
    brows(v, 0.030 * g, 0.0105 * g, "cream")
    v.mouth(k(0, -0.268, -0.062), k(0, -0.252, -0.092), "line", 0.0058 * g, 0.011 * g, skull)
    v.add(ball(k(0, -0.150, -0.096), (0.036 * g, 0.090 * g, 0.015 * g), "maw", sides=16), "head")
    v.add(melt([ball(k(0, -0.165, -0.106), (0.038 * g, 0.080 * g, 0.017 * g), "fur"), ball(k(0, -0.07, -0.105), (0.060 * g, 0.06 * g, 0.032 * g), "fur")], 0.0092 * g, 4, 0.4), "jaw")
    v.add(ball(k(0, -0.165, -0.092), (0.022 * g, 0.058 * g, 0.007 * g), "tongue", sides=14), "jaw")
    v.eyes((0.040 if not child else 0.043) * g, (0.38, -1, 0.05), "iris", "fur", "cream", size=0.86, lash=not child)
    curls = [(x * g, y * g, h * g) for x, y, h in ((0, -0.105, 0.150), (-0.07, -0.08, 0.150), (0.07, -0.08, 0.150), (0, -0.02, 0.185), (-0.09, 0.0, 0.150), (0.09, 0.0, 0.150), (0, 0.08, 0.160), (-0.08, 0.10, 0.115), (0.08, 0.10, 0.115), (-0.13, 0.07, 0.06), (0.13, 0.07, 0.06), (0, 0.15, 0.08), (-0.10, 0.14, 0.02), (0.10, 0.14, 0.02), (0, 0.16, -0.01), (-0.12, 0.10, -0.05), (0.12, 0.10, -0.05), (0, 0.14, -0.08))]
    wool(v, C, curls, 0.062 * g, 5, "head")
    b = Build(v, R, 0.92, q)
    if child:
        b.trunk(0.36 * q, 0.99 * q, "green", rows=10, sides=24)
        b.wrap(0.30 * q, 0.80 * q, 0, 360, 0.010, "green", v.skirt(0.6), nu=40, folds=7, fold=0.007, flare=0.020)
        b.legs("fur", 0.060 * q + 0.004, "straw", 0.105 * q, 1.0)
        v.add([wrap(R, 0.40 * q, 0.54 * q, a - 20, a + 20, 0.034, 0.92, "linen", thick=0.010, nu=5, nv=2) for a in (-38, 38)], v.skirt(0.5))
    else:
        b.trunk(0.44, 0.99, "dress", rows=11, sides=28)
        b.wrap(0.125, 0.60, 0, 360, 0.010, "dress", v.skirt(), nu=60, nv=10, folds=11, fold=0.016, flare=0.045)
        b.wrap(0.20, 0.62, -34, 34, 0.036, "linen", v.skirt(), nu=12, nv=8, folds=3, fold=0.008, flare=0.030)
        b.belt(0.615, 0.034, 0.016, turns=2)
        # keys, tags and a ball of wool: everything here belongs to somebody else
        o = b.on(52, 0.575, 0.055)
        v.add([xf(arc(0.034, 0.041, -0.004, 0.004, 0, 360, "brass", 16, 0.001, 0, rot=(90, 0, 52)), o)] + [tube([o + V((0, 0, -0.035)), o + V((0.012 * i, -0.010, -0.095 - 0.010 * i))], 0.006, "brass", 6) for i in range(-1, 2)], v.skirt(0.4))
        v.add(ball(b.on(-50, 0.52, 0.065), 0.050, "apple", sides=16), v.skirt(0.4))
        b.legs("fur", 0.075, "wood", 0.120, 1.5)
        # shawl of her own wool
        v.add(wrap(R, 0.70, 0.965, 10, 350, 0.030, 0.92, "wool", thick=0.030, nu=40, nv=7, folds=9, fold=0.008, flare=0.035), v.torso)
        v.add(aim(cyl(0.022, 0.014, "wood", 14, 0.004), b.on(0, 0.90, 0.060), (0, -1, 0.2)), "chest")
    wool(v, V((0, 0, 0)), [(x * q * hz * 0.9, y * q * hz * 0.9, C.z - 0.20 * g + h * q) for x, y, h in ((0.09, -0.07, 0), (-0.09, -0.07, 0), (0.13, 0.02, 0), (-0.13, 0.02, 0), (0.07, 0.10, 0.01), (-0.07, 0.10, 0.01), (0, -0.11, -0.015))], 0.050 * g, 8, lambda p: {"chest": 0.5, "neck": 0.5})
    b.arms("dress" if not child else "green", "fur", 0.066 * q * (1 if not child else 1.12), size=1.0 * q, cuff="wool")
    v.add(ball(v.at("tail1"), 0.075 * q, "wool", sides=14), "tail0")
    return v.finish(look=(0.66 if not child else 0.42), fov=20 if not child else 15)


def wenna():
    return sheep("wenna", 1.0, False)


def bean():
    return sheep("bean", 0.56, True)


def thistle():
    fur("fur", "#8e8a86", "#b4aea6", "#dad4c8", "#ffffff", "#4e484c", scale=4)
    fur("cream", "#d4c8b8", "#f0e8da", "#fffcf4", "#ffffff", "#8a7e78", scale=5)
    paint("horn", dark="#6a5c50", mid="#94836e", light="#bcac90", edge="#ecdcc0", cavity="#342a28", wear=0.6, wear_r=0.010, bump=0.3, ao_dist=0.08, scale=5, rough=0.6)
    cloth("coat", "#5a3c30", "#7c5644", "#a27c64", "#d4b294", "#2c1c1e", rise=(0.1, 1.3, 0.28))
    cloth("scarf", "#a07424", "#cc9c3c", "#e8c468", "#ffe8a8", "#5a3a20", rise=(0.6, 1.3, 0.1))
    cloth("trouser", "#3e4244", "#585e60", "#7c8484", "#b0b6b0", "#202226", rise=(0.0, 0.7, 0.2))
    R = curve([(0.48, 0.200), (0.66, 0.205), (0.84, 0.210), (1.02, 0.205), (1.12, 0.150), (1.20, 0.08)])
    C = V((0, -0.110, 1.375))
    f = lambda x, y, h: tuple(C + V((x, y, h)))
    v = Villager("thistle", rig(**limbs(0.62, 0.94, 1.145, 1.21, (0.190, 1.060), 0.60, (0.090, 0.110)), tail=((0, 0.20, 0.62), (0, 0.26, 0.68)), jaw=f(0, -0.080, -0.085), eye=f(0.088, -0.120, 0.028), brow=f(0.090, -0.155, 0.095), mouth=f(0.046, -0.262, -0.090), ear=f(0.140, 0.010, 0.045)), 1.56, palm=0.078)
    k = lambda x, y, h: C + V((x, y, h))
    p = [ball(C, (0.146, 0.155, 0.152), "fur"), ball(k(0, 0.05, -0.12), (0.10, 0.12, 0.12), "fur"), tube([k(0, -0.08, -0.01), k(0, -0.18, -0.045), k(0, -0.270, -0.068)], [0.104, 0.078, 0.055], "fur", 12)]
    for s in (-1, 1):
        p += [ball(k(s * 0.075, -0.05, -0.055), (0.076, 0.090, 0.075), "fur"), ball(k(s * 0.026, -0.275, -0.076), (0.034, 0.040, 0.032), "fur"), ball(k(s * 0.078, -0.090, 0.070), (0.060, 0.050, 0.040), "fur")]
    skull = melt(p, 0.0112, 5, 0.42)
    v.add(skull, v.face, 0.8)
    for n, s in SIDES:
        v.add(tube([k(s * 0.055, -0.01, 0.135), k(s * 0.085, 0.055, 0.225), k(s * 0.130, 0.165, 0.235), k(s * 0.165, 0.225, 0.150), k(s * 0.175, 0.205, 0.065)], [0.038, 0.034, 0.029, 0.021, 0.006], "horn", 12, subdiv=5), "head")
        e = v.at("ear" + n)
        v.add([melt([ball(e + V((s * 0.068, 0.010, -0.034)), (0.085, 0.024, 0.034), "fur", (0, s * 32, 0)), ball(e, 0.030, "fur")], 0.0105, 3, 0.4), ball(e + V((s * 0.074, -0.012, -0.038)), (0.056, 0.009, 0.021), "cream", (0, s * 32, 0), 12)],
              lambda q, n=n, e=e: {"ear" + n: smooth((abs(q.x) - abs(e.x)) / 0.04 + 0.3), "head": 1 - smooth((abs(q.x) - abs(e.x)) / 0.04 + 0.3)})
        b_ = v.at("brow" + n)  # brows like two brushes
        v.add(melt(tufts([(b_ + V((s * (-0.024 + 0.024 * i), -0.004, 0.0)), (s * (0.45 + 0.35 * i), -0.45, 0.10), 0.046, 0.019) for i in range(3)], "cream"), 0.0070, 3, 0.45), "brow" + n)
        v.add(ball(k(s * 0.018, -0.318, -0.052), (0.009, 0.006, 0.006), "line", (0, s * 30, 0), 8), "head")
    v.add(ball(k(0, -0.310, -0.054), (0.026, 0.016, 0.018), "pink", sides=12), "head")
    v.mouth(k(0, -0.322, -0.066), k(0, -0.304, -0.098), "line", 0.0062, 0.010, skull)
    jaw(v, C, -0.290, -0.110, -0.110, 0.038, "fur")
    v.add(melt(tufts([(k(x, -0.250 + abs(x), -0.112), (x * 2.0, -0.10, -1), L, 0.036) for x, L in ((-0.026, 0.19), (0.0, 0.25), (0.024, 0.20))], "cream"), 0.0095, 3, 0.45), "jaw")
    v.eyes(0.034, (0.42, -1, 0.03), "iris", "fur", "line", size=0.82)
    b = Build(v, R, 0.86, 1)
    b.trunk(0.52, 1.20, "coat", rows=11, sides=26)
    b.trunk(0.48, 0.70, "trouser", v.trousers, rows=4)
    b.wrap(0.30, 1.16, 5, 355, 0.016, "coat", v.skirt(0.6), nu=46, nv=14, folds=6, fold=0.010, flare=0.050)
    v.add(buttons([(b.on(8, h, 0.044), (0.1, -1, 0)) for h in (0.62, 0.74, 0.86, 0.98)], 0.017, "wood"), v.torso)
    b.belt(0.70, 0.044, 0.014)
    v.add([scarf((0, -0.014, 1.150), 0.112, 0.108, 0.036, "scarf", 9, 4, 20), scarf((0, -0.020, 1.105), 0.140, 0.132, 0.034, "scarf", 6, 4, 20)], lambda p: {"chest": 0.6, "neck": 0.4})
    v.add(sheet(lambda a, q: b.on(-30 + 5 * math.sin(q * 5), 1.09 - 0.34 * q, 0.064 + 0.010 * math.sin(q * 7)) + V(((a - 0.5) * 0.074, 0, 0)), 4, 12, "scarf", 0.018), v.torso)
    b.arms("coat", "fur", 0.068, size=1.10, cuff="scarf")
    b.legs("trouser", 0.076, "wood", 0.115, 1.0)
    v.add(tufts([(v.at("tail0"), (0, 0.5, 0.8), 0.13, 0.036)], "cream"), "tail0")
    return v.finish(look=0.90, fov=25)


if __name__ == "__main__":
    for n in [a for a in sys.argv[1:] if a in ("hale", "nib", "moss", "wenna", "bean", "thistle")] or ("hale", "nib", "moss", "wenna", "bean", "thistle"):
        reset()
        mats()
        eyes_and_mouth()
        straw()
        paint("pink", dark="#9a625e", mid="#c08880", light="#dcaea4", edge="#f8d8cc", cavity="#5a343c", wear=0.2, wear_r=0.01, bump=0.05, rough=0.5)
        paint("apple", dark="#8a2e20", mid="#b84e30", light="#dc8450", edge="#ffc090", cavity="#401418", wear=0.2, wear_r=0.01, bump=0.08, rough=0.6)
        {"hale": hale, "nib": nib, "moss": moss, "wenna": wenna, "bean": bean, "thistle": thistle}[n]()
