"""Nell: the baker of Hearthwick, a badger, broad and brisk. She stayed when everybody else was lost, and waits for her husband.

Her great brown apron, with one pale pocket, sets her off from her white face and from pale stone in the mist: in cream she looked like a snowman. She wears his scarf, faded and turned once round, the end tucked down. Flour on the apron, sleeves rolled up, a kerchief that never hides her face.
"""
from villager import *

R = curve([(0.10, 0.345), (0.30, 0.350), (0.52, 0.330), (0.66, 0.300), (0.80, 0.290), (0.92, 0.215), (1.00, 0.13)])
DEEP = 0.86
C = V((0, -0.045, 1.235))  # middle of the skull

BONES = rig(hips=(0, 0.01, 0.50), spine=(0, 0.01, 0.62), chest=(0, 0.01, 0.78), neck=(0, 0.0, 0.97), head=(0, -0.005, 1.05),
            arm=(0.235, 0.01, 0.89), elbow=(0.365, 0.015, 0.71), wrist=(0.445, -0.03, 0.54), thigh=(0.125, 0.0, 0.46), knee=(0.135, -0.01, 0.27), ankle=(0.14, 0.015, 0.085),
            tail=((0, 0.27, 0.42), (0, 0.38, 0.40), (0, 0.46, 0.42)),
            jaw=(0, -0.13, 1.155), eye=(0.098, -0.212, 1.268), brow=(0.100, -0.255, 1.345), mouth=(0.080, -0.310, 1.166), ear=(0.178, 0.03, 1.365))


def paints():
    fur("fur", "#6d6468", "#978c88", "#bfb4a8", "#e4dccc", "#362c36", scale=5)
    fur("cream", "#d8c8b4", "#f3e8d6", "#fffaf0", "#ffffff", "#8a7470", scale=5)
    fur("dark", "#2b2430", "#40363e", "#5c4e54", "#8a7a7c", "#18121a", scale=5)
    cloth("dress", "#1f5058", "#347e82", "#5caaa6", "#a8dcd0", "#16303c")
    cloth("apron", "#553629", "#7a4f3a", "#97694c", "#c49c7a", "#2e1f1d")
    cloth("linen", "#dccbb0", "#faefd8", "#fffcf2", "#ffffff", "#94806f")
    cloth("scarf", "#6e3a30", "#985044", "#bc7660", "#dca488", "#3c1c28")
    cloth("kerchief", "#2a666a", "#46908e", "#78bcb2", "#c0e6da", "#1a3a44")
    paint("nose", dark="#2a1e22", mid="#3e2c30", light="#604850", edge="#a8909a", cavity="#180e14", wear=0.3, wear_r=0.01, bump=0.05, rough=0.28)
    paint("iris", dark="#5a3418", mid="#8a5426", light="#b87a3a", cavity="#5a3418", wear=0, bump=0, rough=0.2)
    paint("maw", dark="#5a1e2a", mid="#7a2c38", light="#944450", cavity="#2c0e18", wear=0, bump=0.05, rough=0.5)
    paint("tongue", dark="#c05a60", mid="#e0807e", light="#f4a8a0", cavity="#7a3040", wear=0, bump=0.05, rough=0.45)
    # grey behind a white face; the dark bands are painted in head(), once there is a face to lay them on
    marks("cream", "#8d8280", [((0.0, 0.17, 1.20), (0.30, 0.20, 0.30)), ((0.0, 0.05, 1.02), (0.30, 0.22, 0.085))], light="#b0a49c")


def on(deg, z, off):
    a, q = math.radians(deg), R(z) + off
    return V((q * math.sin(a), -q * math.cos(a) * DEEP, z))


def head(v):
    k = lambda x, y, z: C + V((x, y, z))
    p = [ball(C, (0.215, 0.205, 0.190), "cream"), ball(k(0, 0.05, -0.12), (0.17, 0.16, 0.13), "cream"),
         ball(k(0, -0.18, -0.040), (0.108, 0.170, 0.080), "cream"), ball(k(0, -0.255, -0.055), (0.076, 0.115, 0.056), "cream")]
    for s in (-1, 1):
        p += [ball(k(s * 0.135, -0.075, -0.085), (0.105, 0.115, 0.095), "cream"), ball(k(s * 0.040, -0.285, -0.074), (0.050, 0.066, 0.046), "cream"),
              ball(k(s * 0.085, -0.130, 0.085), (0.075, 0.065, 0.050), "cream")]
        # cheek fur in soft locks along the jaw, one body with the head
        p += tufts([(k(s * 0.185, -0.020, -0.075), (s * 0.85, 0.30, -0.55), 0.105, 0.062), (k(s * 0.165, -0.010, -0.125), (s * 0.60, 0.25, -1.0), 0.100, 0.058)], "cream")
    skull = melt(p, 0.0125, 5, 0.42)
    # a band from beside the nose, through the eye, up to the ear, laid on the fur itself
    way, band = [((0.060, -0.340, -0.030), 0.024), ((0.078, -0.265, 0.002), 0.031), ((0.098, -0.205, 0.036), 0.042), ((0.106, -0.165, 0.100), 0.042), ((0.114, -0.105, 0.160), 0.046), ((0.130, -0.030, 0.185), 0.054), ((0.160, 0.040, 0.150), 0.070)], []
    for (a, r), (b, q) in zip(way, way[1:]):
        for i in range(3):
            on_fur = skull.closest_point_on_mesh(k(*a).lerp(k(*b), i / 3))[1]
            band.append((on_fur, (r + (q - r) * i / 3,) * 3))
    marks("cream", "#332a33", band, light="#51444c")
    v.add(skull, v.face)
    for n, s in SIDES:
        # round ears with a pale edge
        e = v.at("ear" + n)
        v.add([melt([ball(e + V((s * 0.012, 0.005, 0.040)), (0.056, 0.032, 0.054), "dark", (0, s * 26, 0)), ball(e, 0.045, "dark")], 0.0115, 3, 0.4),
               ball(e + V((s * 0.017, -0.024, 0.044)), (0.034, 0.013, 0.033), "cream", (0, s * 26, 0), 12)], v.ear(n))
        # brows
        b = v.at("brow" + n)
        v.add(tube([b + V((-s * 0.040, -0.008, 0.012)), b + V((-s * 0.006, -0.006, 0.018)), b + V((s * 0.036, 0.018, 0.002))], [0.011, 0.014, 0.008], "cream", 8, subdiv=3), "brow" + n)
        v.add(tufts([(k(s * 0.070, -0.305, -0.055 - 0.016 * i), (s, -0.15, 0.02 - 0.45 * i), 0.065, 0.0055) for i in range(2)], "linen"), v.face)
    v.add(ball(k(0, -0.372, -0.022), (0.042, 0.034, 0.030), "nose", sides=18), "head")
    v.mouth(k(0, -0.378, -0.044), k(0, -0.356, -0.094), "nose", 0.0075, 0.016, skull)
    v.add(ball(k(0, -0.215, -0.100), (0.060, 0.120, 0.028), "maw", sides=16), "head")
    v.add([melt([ball(k(0, -0.235, -0.114), (0.064, 0.108, 0.028), "cream"), ball(k(0, -0.120, -0.120), (0.085, 0.085, 0.045), "cream")], 0.011, 4, 0.4)], "jaw")
    v.add(ball(k(0, -0.240, -0.094), (0.036, 0.085, 0.012), "tongue", sides=14), "jaw")
    v.eyes(0.047, (0.22, -1, 0.06), "iris", "dark", "nose", size=0.74, lash=True)
    # kerchief, tied at the nape
    v.add(kerchief(C, (0.232, 0.222, 0.206), "kerchief"), v.face)
    o = C + V((0, 0.215, -0.085))
    v.add([ball(o, (0.034, 0.028, 0.028), "kerchief", sides=12)] + [spike([o, o + V((s * 0.045, 0.030, -0.045)), o + V((s * 0.060, 0.030, -0.115))], 0.028, "kerchief", 7) for s in (-1, 1)], v.face)


def body(v):
    # trunk, dress and skirt
    v.add(trunk(R, 0.44, 1.00, DEEP, "dress", rows=16, sides=36), v.torso)
    v.add(wrap(R, 0.170, 0.60, 0, 360, 0.012, DEEP, "dress", thick=0.022, folds=13, fold=0.020, flare=0.035, nu=66, nv=11), v.skirt())
    v.add(tube([on(a, 0.183, 0.050 + 0.020 * math.sin(13 * math.radians(a))) for a in range(0, 361, 9)], 0.013, "linen", 6, subdiv=1), v.skirt())
    # apron: skirt, bib, pocket, strings
    v.add(wrap(R, 0.200, 0.625, -76, 76, 0.044, DEEP, "apron", thick=0.020, folds=7, fold=0.012, flare=0.030, nu=30, nv=9), v.skirt())
    v.add(wrap(R, 0.60, 0.875, -36, 36, 0.030, DEEP, "apron", thick=0.018, nu=10, nv=5), v.torso)
    v.add(tube([on(a, 0.612, 0.046) for a in range(0, 361, 20)], 0.021, "linen", 8, subdiv=2), v.torso)
    v.add(wrap(R, 0.36, 0.49, -26, 26, 0.066, DEEP, "linen", thick=0.018, nu=9, nv=3), v.skirt())
    for s in (-1, 1):  # the bow at her back
        v.add(melt([ball(on(180, 0.62, 0.075) + V((s * 0.060, 0.015, 0.010)), (0.060, 0.022, 0.038), "linen", (0, s * -22, 0)), ball(on(180, 0.62, 0.075), 0.026, "linen")], 0.011, 3, 0.4), "spine")
        v.add(sheet(lambda a, b, s=s: on(180 + s * (4 + 5 * b), 0.61 - 0.20 * b, 0.075 + 0.02 * b) + V(((a - 0.5) * 0.05, 0, 0)), 3, 5, "linen", 0.012), v.skirt(0.5))
    # a wooden spoon in the pocket
    o = on(-14, 0.47, 0.082)
    v.add([tube([o, o + V((-0.012, -0.020, 0.13))], 0.010, "wood", 7), ball(o + V((-0.014, -0.022, 0.155)), (0.028, 0.014, 0.036), "wood", sides=12)], v.skirt(0.5))
    for n, s in SIDES:
        A, E, H = v.at("arm" + n), v.at("fore" + n), v.at("hand" + n)
        # puffed sleeve rolled above the elbow, then her own arm
        v.add(melt([ball(A + V((-s * 0.02, 0, 0.0)), (0.105, 0.105, 0.100), "dress"), tube([A, A.lerp(E, 0.55), E], [0.098, 0.096, 0.076], "dress", 14)], 0.0165, 4, 0.36), v.limb(n))
        d = (H - E).normalized()
        v.add(aim(arc(0.056, 0.088, -0.024, 0.024, 0, 360, "linen", 20, 0.006, 0.012), E + (E - A).normalized() * 0.000 + d * 0.012, d), v.limb(n))
        v.add(tube([E - d * 0.02, E.lerp(H, 0.45), H + d * 0.01], [0.062, 0.060, 0.043], "fur", 14, subdiv=5), v.limb(n))
        m, claws = paw(H, d, (s * 0.92, 0.25, 0.35), s, "dark", 1.12, "cream")
        v.add([m] + claws, "hand" + n)
        # legs and clogs
        T, K, F = v.at("thigh" + n), v.at("shin" + n), v.at("foot" + n)
        v.add(tube([T, K, F], [0.095, 0.075, 0.058], "dark", 12), v.leg(n))
        v.add(melt([ball(F + V((s * 0.020, -0.175, -0.024)), (0.092, 0.150, 0.060), "leather"), ball(F + V((s * 0.008, -0.07, -0.028)), (0.082, 0.13, 0.054), "leather"), ball(F + V((0, 0.005, -0.012)), (0.070, 0.075, 0.065), "leather")], 0.0135, 4, 0.36), "foot" + n)
    # short brush of a tail
    v.add(melt([tube([v.at("tail0") + V((0, -0.03, 0)), v.at("tail1"), v.at("tail2")], [0.055, 0.062, 0.030], "fur", 12)], 0.014, 3, 0.4), v.tail)
    # Oswin's scarf
    v.add([scarf((0, -0.014, 0.960), 0.168, 0.154, 0.046, "scarf", 9)], lambda p: {"chest": 0.6, "neck": 0.4})
    v.add(ball((0.075, -0.180, 0.925), (0.052, 0.046, 0.050), "scarf", sides=14), "chest")
    for back in (0,):
        x, L = (0.105, 0.17) if not back else (-0.09, 0.24)
        def end(a, b, back=back, x=x, L=L):
            z = 0.915 - L * b
            q = on((math.degrees(math.atan2(x, 0.25)) + (4 * math.sin(b * 5))) + (180 if back else 0), z, 0.058 + 0.012 * math.sin(b * 7))
            return q + V((0, 0, 0)) + (V((1, 0, 0)) if not back else V((-1, 0, 0))) * (a - 0.5) * 0.088
        v.add(sheet(end, 5, 12, "scarf", 0.024), v.torso)
        for i in range(5):  # fringe
            q = end((i + 0.5) / 5, 1.0)
            v.add(tube([q, q + V((0, 0, -0.022)), q + V((0.002, 0, -0.045))], [0.009, 0.008, 0.011], "scarf", 5, subdiv=1), v.torso)


def nell():
    v = Villager("nell", BONES, 1.50)
    body(v)
    head(v)
    return v


if __name__ == "__main__":
    reset()
    mats()
    paints()
    nell().finish()
