"""Maren: an old hedgehog, the keeper who gave her hood away and walked on with one small lamp.

She is mostly seen from behind, so her back is the portrait: a great round of soft spines, silver at the tips, over a plain grey-green cloak that
sweeps the ground. The clasp that once held a hood is still at her neck, with nothing in it. Small, upright, brisk; nothing about her asks for pity.
"""
import random

from villager import *

R = curve([(0.06, 0.330), (0.25, 0.300), (0.45, 0.265), (0.60, 0.250), (0.72, 0.205), (0.82, 0.125)])
DEEP, C = 0.90, V((0, -0.040, 1.010))
f_ = lambda x, y, h: tuple(C + V((x, y, h)))
BONES = rig(hips=(0, 0.01, 0.42), spine=(0, 0.012, 0.52), chest=(0, 0.012, 0.64), neck=(0, 0.0, 0.795), head=(0, -0.005, 0.85),
            arm=(0.170, 0.0, 0.725), elbow=(0.270, 0.0, 0.575), wrist=(0.320, -0.045, 0.430), thigh=(0.095, 0, 0.40), knee=(0.105, -0.010, 0.235), ankle=(0.110, 0.012, 0.070),
            jaw=f_(0, -0.11, -0.070), eye=f_(0.076, -0.160, 0.015), brow=f_(0.078, -0.192, 0.075), mouth=f_(0.050, -0.235, -0.055), ear=f_(0.150, -0.030, 0.090))


def paints():
    fur("fur", "#8a705e", "#b89a80", "#dcc2a4", "#f6e6cc", "#4a3638", scale=5)
    fur("cream", "#d4c4b0", "#f0e4d2", "#fffaf0", "#ffffff", "#86706c", scale=5)
    # spines go from dark roots to silver ends: `rise` works along the height, so three tones are mixed by hand instead
    fur("spine", "#4c4248", "#6c6064", "#948a88", "#c8c0b8", "#2a2028", scale=4)
    fur("silver", "#908888", "#b8b0aa", "#dcd6cc", "#ffffff", "#50464c", scale=4)
    fur("dark", "#3a2e32", "#54464a", "#746466", "#a09090", "#1e161a", scale=5)
    cloth("cloak", "#3c4a44", "#5a6c62", "#849488", "#bcc8b8", "#222c30", rise=(0.05, 0.85, 0.34))
    cloth("hem", "#4a4240", "#685c54", "#8c7e70", "#b8a894", "#28222a")
    cloth("dress", "#4a3c44", "#6a5660", "#927c82", "#c0aab0", "#281e2a")
    paint("nose", dark="#241a1e", mid="#38282c", light="#584248", edge="#a08890", cavity="#160c12", wear=0.3, wear_r=0.01, bump=0.05, rough=0.28)
    paint("line", dark="#2e2024", mid="#403034", light="#5a464a", cavity="#1c1216", wear=0, bump=0, rough=0.5)
    paint("iris", dark="#3a3a44", mid="#5c6070", light="#8a92a4", cavity="#3a3a44", wear=0, bump=0, rough=0.2)
    paint("maw", dark="#5a1e2a", mid="#7a2c38", light="#944450", cavity="#2c0e18", wear=0, bump=0.05, rough=0.5)
    paint("tongue", dark="#c05a60", mid="#e0807e", light="#f4a8a0", cavity="#7a3040", wear=0, bump=0.05, rough=0.45)
    marks("fur", "#f3e6d2", [((0.040, -0.24, 0.930), (0.085, 0.10, 0.045)), ((0.10, -0.12, 0.925), (0.085, 0.10, 0.055))], light="#fffaf0")


def on(deg, z, off):
    a, q = math.radians(deg), R(z) + off
    return V((q * math.sin(a), -q * math.cos(a) * DEEP, z))


def quills(v):
    """Thick soft spines in rows over the back of the head and down between the shoulders, each lying back over the next."""
    rnd = random.Random(4)
    rows, back = 9, []
    for i in range(rows):
        t = i / (rows - 1)  # from above the brow, over the crown, to the nape
        a = math.radians(66 + 146 * t)
        n = round(8 + 5 * math.sin(math.pi * (0.15 + 0.75 * t)))
        for j in range(n):
            u = (j + 0.5) / n * 2 - 1 + (0.5 / n if i % 2 else -0.5 / n)
            side = math.radians(84 * u)
            d = V((math.sin(side), -math.cos(side) * math.cos(a), math.cos(side) * math.sin(a)))
            o = C + V((d.x * 0.176, d.y * 0.172 + 0.016, d.z * 0.166))
            way = (d * (0.9 if t > 0.1 else 0.6) + V((0, 0.62, 0.10 - 0.62 * t))).normalized()  # combed back, and down towards the nape
            L = (0.13 + 0.075 * math.sin(math.pi * min(1, 0.1 + t * 0.85))) * rnd.uniform(0.9, 1.12)
            w = 0.034 * rnd.uniform(0.92, 1.1)
            bend = V((0, 0.010, -0.030))
            back.append(tube([o - way * 0.03, o + way * L * 0.42, o + way * L * 0.76 + bend * 0.45], [w, w * 0.94, w * 0.60], "spine", 6, subdiv=1))
            back.append(tube([o + way * L * 0.68 + bend * 0.36, o + way * L * 0.78 + bend * 0.48, o + way * L + bend], [w * 0.78, w * 0.66, w * 0.10], "silver", 6, subdiv=1))
    v.add(back, "head", 1)


def head(v):
    k = lambda x, y, z: C + V((x, y, z))
    p = [ball(C, (0.180, 0.175, 0.168), "fur"), ball(k(0, 0.02, -0.11), (0.12, 0.12, 0.10), "fur"), ball(k(0, -0.165, -0.030), (0.080, 0.115, 0.066), "fur"), tube([k(0, -0.18, -0.030), k(0, -0.25, -0.030), k(0, -0.295, -0.022)], [0.062, 0.044, 0.030], "fur", 12)]
    for s in (-1, 1):
        p += [ball(k(s * 0.105, -0.075, -0.055), (0.090, 0.095, 0.075), "fur"), ball(k(s * 0.024, -0.235, -0.050), (0.034, 0.052, 0.030), "fur"), ball(k(s * 0.070, -0.125, 0.062), (0.060, 0.050, 0.040), "fur")]
    skull = melt(p, 0.0110, 5, 0.42)
    v.add(skull, v.face, 0.8)
    for n, s in SIDES:
        e = v.at("ear" + n)
        v.add([melt([ball(e + V((s * 0.010, -0.004, 0.020)), (0.046, 0.026, 0.044), "fur", (0, s * 30, 0)), ball(e, 0.034, "fur")], 0.0105, 3, 0.4), ball(e + V((s * 0.014, -0.026, 0.022)), (0.028, 0.010, 0.027), "cream", (0, s * 30, 0), 12)], v.ear(n))
        b = v.at("brow" + n)  # bushy and grey: she has opinions
        v.add([tube([b + V((-s * 0.034, -0.004, 0.006)), b + V((0, -0.008, 0.016)), b + V((s * 0.040, 0.010, 0.008))], [0.011, 0.016, 0.007], "silver", 8, subdiv=3)], "brow" + n)
    v.add(ball(k(0, -0.318, -0.012), (0.028, 0.024, 0.023), "nose", sides=16), "head")
    v.mouth(k(0, -0.322, -0.030), k(0, -0.292, -0.062), "line", 0.0058, 0.012, skull)
    v.add(ball(k(0, -0.170, -0.072), (0.038, 0.090, 0.018), "maw", sides=16), "head")
    v.add(melt([ball(k(0, -0.190, -0.082), (0.038, 0.088, 0.017), "cream"), ball(k(0, -0.090, -0.090), (0.062, 0.065, 0.032), "cream")], 0.0092, 4, 0.4), "jaw")
    v.add(ball(k(0, -0.190, -0.068), (0.022, 0.065, 0.008), "tongue", sides=14), "jaw")
    v.eyes(0.034, (0.34, -1, 0.05), "iris", "fur", "line", size=0.80)


def body(v):
    v.add(trunk(R, 0.36, 0.82, DEEP, "dress", rows=10, sides=26), v.torso)
    v.add(wrap(R, 0.10, 0.50, 0, 360, 0.006, DEEP, "dress", thick=0.018, folds=9, fold=0.012, flare=0.010, nu=48, nv=7), v.skirt())
    # the cloak: open in front, long folds down to a worn hem, and a deep collar with nothing on it
    v.add(wrap(R, 0.035, 0.800, 24, 336, 0.034, DEEP, "cloak", thick=0.024, folds=9, fold=0.020, flare=0.085, nu=66, nv=14), v.skirt(0.6))
    v.add(tube([on(a, 0.048, 0.118 + 0.020 * math.sin(9 * math.radians(a))) for a in range(26, 335, 8)], 0.016, "hem", 6, subdiv=1), v.skirt(0.6))
    v.add(xf(arc(0.108, 0.160, 0, 0.070, -55, 235, "cloak", 24, 0.0, 0.014, rot=(8, 0, 0)), (0, 0.006, 0.765)), "chest")
    v.add([aim(arc(0.016, 0.027, -0.005, 0.005, 0, 360, "brass", 18, 0.002, 0.0), on(s * 25, 0.765, 0.052), (s * 0.35, -1, 0.2)) for s in (-1, 1)], "chest")  # two empty rings: a hood hung here
    v.add(tube([on(-25, 0.765, 0.060), on(0, 0.748, 0.066), on(25, 0.765, 0.060)], 0.008, "leather", 6), "chest")
    # a patch, neatly sewn
    v.add(wrap(R, 0.20, 0.30, 196, 220, 0.076, DEEP, "hem", thick=0.010, nu=5, nv=3), v.skirt(0.6))
    for n, s in SIDES:
        T, K, F, A, E, H = (v.at(b + n) for b in ("thigh", "shin", "foot", "arm", "fore", "hand"))
        v.add(tube([T, K, F], [0.070, 0.058, 0.046], "dark", 12), v.leg(n))
        v.add(melt([ball(F + V((s * 0.006, -0.075, -0.024)), (0.060, 0.115, 0.042), "leather"), ball(F + V((0, 0.0, -0.010)), (0.054, 0.060, 0.056), "leather")], 0.0115, 4, 0.4), "foot" + n)
        v.add(melt([ball(A, (0.082, 0.080, 0.076), "cloak"), tube([A, A.lerp(E, 0.5), E, E.lerp(H, 0.6)], [0.078, 0.074, 0.068, 0.076], "cloak", 14)], 0.0125, 4, 0.4), v.limb(n))
        d = (H - E).normalized()
        v.add(tube([E.lerp(H, 0.4), H], [0.040, 0.032], "dress", 10), "fore" + n)
        m, _ = paw(H, d, (s * 0.92, 0.25, 0.30), s, "fur", 0.92)
        v.add([m], "hand" + n)


def maren():
    v = Villager("maren", BONES, 1.24, palm=0.062)
    body(v)
    head(v)
    quills(v)
    return v


if __name__ == "__main__":
    reset()
    mats()
    paints()
    maren().finish(look=0.62, fov=20)
