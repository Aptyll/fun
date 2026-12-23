"""The two who keep shop in Hearthwick. Usage: keepers.py orla|pim [as villager.py]

Orla the smith is an ox, the largest person in the village and the most careful one: she mends thimbles. Pim the trader is a mouse who stands
on an apple crate to see over his own counter, and never sells the last of anything, because somebody might need it.
"""
from villager import *


def eyes_and_mouth():
    paint("line", dark="#2e2024", mid="#403034", light="#5a464a", cavity="#1c1216", wear=0, bump=0, rough=0.5)
    paint("iris", dark="#4a2c1a", mid="#74482a", light="#a06c3c", cavity="#4a2c1a", wear=0, bump=0, rough=0.2)
    paint("maw", dark="#5a1e2a", mid="#7a2c38", light="#944450", cavity="#2c0e18", wear=0, bump=0.05, rough=0.5)
    paint("tongue", dark="#c05a60", mid="#e0807e", light="#f4a8a0", cavity="#7a3040", wear=0, bump=0.05, rough=0.45)


def straw(name="straw"):
    paint(name, dark="#8a6430", mid="#c09a50", light="#e6c880", edge="#fff0b8", cavity="#4a3026", wear=0.6, wear_r=0.010, bump=0.25, ao_dist=0.1, scale=5, rough=0.8)


def coil(at, r, n, thick, mat="straw", turns=2, squash=0.35, rot=(0, 0, 0)):
    """A few loops of rope, hung or worn."""
    out = []
    for i in range(turns):
        pts = [V((r * (1 + 0.05 * i) * math.sin(TAU * k / n), 0.030 * i + 0.012 * math.sin(TAU * k / n * 3 + i), r * (1.12 + 0.05 * i) * math.cos(TAU * k / n))) for k in range(n + 1)]
        out.append(xf(tube(pts, thick, mat, 7, subdiv=2), at, rot))
    return out


def orla():
    fur("fur", "#5a3e34", "#7e5a48", "#a68066", "#d8b494", "#2e1c20", scale=4)
    fur("cream", "#d4bfa8", "#ecdcc6", "#fff4e4", "#ffffff", "#86685e", scale=5)
    fur("mop", "#8a4a2a", "#b46c3c", "#dc9c60", "#ffcf94", "#46221e", scale=4)
    cloth("shirt", "#a08c74", "#c8b498", "#e8d8bc", "#fff4dc", "#5c4840", rise=(0.4, 1.7, 0.28))
    cloth("trouser", "#34383e", "#4c5258", "#6e767a", "#a0a8a8", "#1e2028", rise=(0.1, 1.2, 0.25))
    cloth("blue", "#244a5c", "#37687c", "#5a92a2", "#a4ccd4", "#142a38")
    paint("hide", dark="#5e3a28", mid="#885a3c", light="#b48458", edge="#e4bc88", cavity="#2e1a1c", wear=0.8, wear_r=0.014, bump=0.12, ao_dist=0.12, scale=3, rough=0.6, calm=0.7)
    paint("horn", dark="#a08a70", mid="#d2bd9c", light="#f2e4c8", edge="#fff8e4", cavity="#5a463c", wear=0.5, wear_r=0.01, bump=0.12, ao_dist=0.1, scale=3, rough=0.5, rise=(1.9, 2.15, 0.3))
    paint("nose", dark="#7a4e48", mid="#a06e64", light="#c49488", edge="#ecc8ba", cavity="#40242a", wear=0.3, wear_r=0.01, bump=0.06, rough=0.4)
    eyes_and_mouth()
    straw()
    R = curve([(0.62, 0.36), (0.85, 0.385), (1.10, 0.40), (1.34, 0.43), (1.50, 0.36), (1.62, 0.18)])
    DEEP, C = 0.80, V((0, -0.130, 1.780))
    f = lambda x, y, h: tuple(C + V((x, y, h)))
    v = Villager("orla", rig(hips=(0, 0.02, 0.86), spine=(0, 0.02, 1.02), chest=(0, 0.02, 1.24), neck=(0, -0.02, 1.54), head=(0, -0.06, 1.63),
                             arm=(0.395, 0.01, 1.42), elbow=(0.545, 0.02, 1.12), wrist=(0.625, -0.05, 0.84), thigh=(0.170, 0, 0.82), knee=(0.185, -0.02, 0.47), ankle=(0.190, 0.03, 0.12),
                             tail=((0, 0.30, 0.86), (0, 0.38, 0.70), (0, 0.41, 0.52)),
                             jaw=f(0, -0.10, -0.110), eye=f(0.140, -0.165, 0.050), brow=f(0.140, -0.205, 0.128), mouth=f(0.096, -0.300, -0.095), ear=f(0.215, 0.02, 0.060)), 2.08, palm=0.115)
    on = lambda deg, h, off: V(((R(h) + off) * math.sin(math.radians(deg)), -(R(h) + off) * math.cos(math.radians(deg)) * DEEP, h))
    k = lambda x, y, h: C + V((x, y, h))
    # ---- head: broad brow, soft wide muzzle, a mop of red hair, short horns
    p = [ball(C, (0.225, 0.205, 0.205), "fur"), ball(k(0, 0.09, -0.12), (0.19, 0.20, 0.17), "fur"), ball(k(0, -0.16, -0.055), (0.150, 0.165, 0.110), "fur"), ball(k(0, -0.265, -0.080), (0.150, 0.095, 0.092), "fur")]
    for s in (-1, 1):
        p += [ball(k(s * 0.13, -0.08, -0.07), (0.115, 0.13, 0.110), "fur"), ball(k(s * 0.075, -0.295, -0.085), (0.082, 0.070, 0.075), "fur"), ball(k(s * 0.120, -0.135, 0.105), (0.085, 0.066, 0.048), "fur")]
    skull = melt(p, 0.0150, 5, 0.42)
    marks("fur", "#e8d2ba", [(k(0.04, -0.33, -0.09), (0.15, 0.10, 0.085)), (k(0.0, -0.20, -0.165), (0.14, 0.17, 0.06))], light="#fbeedc")
    v.add(skull, v.face, 0.8)
    for n, s in SIDES:
        v.add(tube([k(s * 0.150, 0.02, 0.120), k(s * 0.255, 0.02, 0.165), k(s * 0.320, 0.0, 0.245), k(s * 0.315, -0.02, 0.310)], [0.052, 0.046, 0.030, 0.007], "horn", 12, subdiv=4), "head")
        v.add(aim(arc(0.044, 0.056, -0.014, 0.014, 0, 360, "brass", 18, 0.003, 0.0), k(s * 0.235, 0.02, 0.155), (s * 1, 0, 0.45)), "head")
        e = v.at("ear" + n)
        v.add([melt([ball(e + V((s * 0.075, 0.010, -0.020)), (0.100, 0.030, 0.050), "fur", (0, s * 16, 0)), ball(e, 0.044, "fur")], 0.0125, 3, 0.4), ball(e + V((s * 0.082, -0.016, -0.024)), (0.070, 0.012, 0.031), "cream", (0, s * 16, 0), 12)],
              lambda q, n=n, e=e: {"ear" + n: smooth((abs(q.x) - abs(e.x)) / 0.05 + 0.3), "head": 1 - smooth((abs(q.x) - abs(e.x)) / 0.05 + 0.3)})
        b = v.at("brow" + n)
        v.add(tube([b + V((-s * 0.052, -0.004, 0.006)), b + V((0, -0.008, 0.016)), b + V((s * 0.050, 0.020, 0.0))], [0.012, 0.018, 0.009], "mop", 8, subdiv=3), "brow" + n)
        v.add(ball(k(s * 0.058, -0.352, -0.052), (0.020, 0.014, 0.014), "line", (0, s * 24, 0), 10), "head")
    v.add(melt([ball(k(0, -0.330, -0.040), (0.085, 0.042, 0.036), "nose")], 0.012, 3, 0.4), "head")
    v.mouth(k(0, -0.366, -0.072), k(0, -0.350, -0.120), "line", 0.0085, 0.012, skull)
    v.add(ball(k(0, -0.225, -0.135), (0.095, 0.115, 0.030), "maw", sides=16), "head")
    v.add(melt([ball(k(0, -0.245, -0.152), (0.100, 0.110, 0.034), "cream"), ball(k(0, -0.11, -0.150), (0.120, 0.10, 0.055), "cream")], 0.0125, 4, 0.4), "jaw")
    v.add(ball(k(0, -0.250, -0.124), (0.055, 0.080, 0.012), "tongue", sides=14), "jaw")
    v.eyes(0.047, (0.42, -1, 0.02), "iris", "fur", "line", size=0.82, lash=True)
    v.add(melt(tufts([(k(x, -0.02 - 0.05 * (i % 2), 0.165), (x * 2.2, -0.85, 0.28 - 0.5 * (i % 2)), 0.20 + 0.03 * (i % 3), 0.066) for i, x in enumerate((-0.12, -0.07, -0.02, 0.04, 0.09, 0.13))], "mop") + [ball(k(0, 0.02, 0.150), (0.150, 0.13, 0.070), "mop")], 0.0135, 4, 0.45), "head")
    # a straw band keeps it out of her eyes when she works, pushed up now
    v.add([xf(tube([V((0.205 * math.sin(a), 0.195 * -math.cos(a), 0.0)) for a in [TAU * i / 22 for i in range(23)]], 0.017, "straw", 7, subdiv=2), k(0, 0.045, 0.140 + 0.026 * i), (-16, 0, 0)) for i in range(2)], "head")
    # ---- body
    v.add(trunk(R, 0.92, 1.62, DEEP, "shirt", rows=14, sides=32), v.torso)
    v.add(trunk(R, 0.66, 0.98, DEEP, "trouser", rows=5, sides=28), v.trousers)
    v.add(scarf((0, -0.030, 1.570), 0.236, 0.205, 0.046, "blue", 9, 4, 22), lambda p: {"chest": 0.6, "neck": 0.4})
    v.add(ball((0.02, -0.255, 1.520), (0.050, 0.042, 0.046), "blue", sides=12), "chest")
    v.add([spike([V((0.02, -0.255, 1.52)), V((0.02 + s * 0.045, -0.340, 1.45)), V((0.02 + s * 0.060, -0.385, 1.36))], 0.036, "blue", 7) for s in (-1, 1)], "chest")
    # the hide apron, scorched, tied with rope
    v.add(wrap(R, 0.44, 1.00, -58, 58, 0.030, DEEP, "hide", thick=0.026, folds=5, fold=0.010, flare=0.055, nu=24, nv=9), v.skirt(0.6))
    v.add(wrap(R, 0.98, 1.44, -30, 30, 0.026, DEEP, "hide", thick=0.024, nu=10, nv=7), v.torso)
    for s in (-1, 1):
        v.add(tube([on(s * 27, 1.425, 0.040), on(s * 30, 1.52, 0.050), on(s * 60, 1.57, 0.050), on(s * 120, 1.50, 0.040), on(s * 165, 1.30, 0.034)], 0.022, "hide", 8, subdiv=3), v.torso)
    v.add([tube([on(a, 0.985 + 0.036 * i, 0.055) for a in range(0, 361, 15)], 0.021, "straw", 8, subdiv=2) for i in range(2)], v.torso)
    v.add(wrap(R, 0.66, 0.82, -24, 24, 0.062, DEEP, "hide", thick=0.018, nu=8, nv=3), v.skirt(0.5))
    v.add([tube([on(-12, 0.80, 0.085), on(-13, 0.93, 0.095)], 0.011, "iron", 7), aim(cyl(0.020, 0.05, "wood", 10, 0.004), on(-12, 0.86, 0.09), (0, 0, 1))], v.skirt(0.4))
    v.add(coil(on(70, 0.86, 0.10), 0.105, 18, 0.017, rot=(0, 8, 66)), v.skirt(0.3))
    for n, s in SIDES:
        T, K, F, A, E, H = (v.at(b + n) for b in ("thigh", "shin", "foot", "arm", "fore", "hand"))
        v.add(tube([T + V((0, 0, 0.05)), T.lerp(K, 0.5), K, K.lerp(F, 0.75)], [0.180, 0.160, 0.130, 0.120], "trouser", 16, subdiv=5), v.leg(n))
        v.add(melt([ball(F + V((s * 0.01, -0.105, -0.050)), (0.108, 0.175, 0.066), "hide"), ball(F + V((0, 0.0, -0.02)), (0.100, 0.105, 0.095), "hide"), tube([K.lerp(F, 0.62), F], [0.115, 0.098], "hide", 14)], 0.0175, 4, 0.4), v.leg(n))
        v.add([tube([K.lerp(F, 0.66 + 0.09 * i) + V((0.118 * math.sin(a), -0.118 * math.cos(a), 0)) for a in [TAU * j / 16 for j in range(17)]], 0.012, "straw", 6, subdiv=1) for i in range(3)], "shin" + n)
        # sleeves rolled to the elbow over great arms
        v.add(melt([ball(A + V((-s * 0.03, 0, 0)), (0.170, 0.165, 0.160), "shirt"), tube([A, A.lerp(E, 0.55), E], [0.160, 0.148, 0.122], "shirt", 16)], 0.021, 4, 0.36), v.limb(n))
        d = (H - E).normalized()
        v.add(aim(arc(0.090, 0.135, -0.030, 0.034, 0, 360, "shirt", 22, 0.006, 0.014), E + d * 0.012, d), v.limb(n))
        v.add(tube([E - d * 0.02, E.lerp(H, 0.35), H + d * 0.01], [0.102, 0.108, 0.072], "fur", 16, subdiv=5), v.limb(n))
        v.add(aim(arc(0.074, 0.090, -0.040, 0.040, 0, 360, "hide", 18, 0.004, 0.006), E.lerp(H, 0.80), d), "fore" + n)
        m, _ = paw(H, d, (s * 0.92, 0.25, 0.30), s, "fur", 1.75)
        v.add([m], "hand" + n)
    v.add([tube([v.at("tail0"), v.at("tail1"), v.at("tail2")], [0.032, 0.024, 0.020], "fur", 10)], v.tail)
    e = v.at("tail2")
    v.add(melt([ball(e + V((0, 0.01, -0.05)), (0.045, 0.045, 0.085), "mop")], 0.014, 3, 0.45), "tail2")
    return v.finish(look=1.05, fov=28)


def pim():
    fur("fur", "#7a7078", "#a0949a", "#c8bcbe", "#f0e4e0", "#40343e", scale=6)
    fur("cream", "#d8c8b8", "#f4e8da", "#fffaf2", "#ffffff", "#8a7470", scale=5)
    paint("pink", dark="#c07a74", mid="#e2a298", light="#f4c4b6", edge="#ffe0d4", cavity="#743f48", wear=0.2, wear_r=0.01, bump=0.05, rough=0.55)
    cloth("vest", "#6a3458", "#8e4c76", "#b4769a", "#e0b0cc", "#381a34", rise=(0.2, 0.8, 0.25))
    cloth("linen", "#cdb898", "#eedfc4", "#fff6e4", "#ffffff", "#85706a", rise=(0.2, 0.8, 0.2))
    cloth("trouser", "#4e4438", "#70634e", "#968870", "#c4b698", "#2a221e", rise=(0.0, 0.5, 0.25))
    eyes_and_mouth()
    straw()
    R = curve([(0.26, 0.170), (0.38, 0.190), (0.50, 0.165), (0.60, 0.130), (0.67, 0.07)])
    DEEP, C = 0.88, V((0, -0.035, 0.820))
    f = lambda x, y, h: tuple(C + V((x, y, h)))
    v = Villager("pim", rig(hips=(0, 0.01, 0.33), spine=(0, 0.01, 0.40), chest=(0, 0.01, 0.49), neck=(0, 0, 0.630), head=(0, -0.005, 0.68),
                            arm=(0.128, 0.01, 0.585), elbow=(0.212, 0.015, 0.470), wrist=(0.262, -0.015, 0.358), thigh=(0.080, 0, 0.32), knee=(0.090, -0.010, 0.185), ankle=(0.092, 0.014, 0.058),
                            tail=((0, 0.17, 0.28), (0, 0.30, 0.20), (0.03, 0.43, 0.20), (0.08, 0.54, 0.30)),
                            jaw=f(0, -0.09, -0.075), eye=f(0.080, -0.128, 0.020), brow=f(0.080, -0.160, 0.088), mouth=f(0.048, -0.200, -0.062), ear=f(0.125, 0.030, 0.110)), 1.13, palm=0.055)
    on = lambda deg, h, off: V(((R(h) + off) * math.sin(math.radians(deg)), -(R(h) + off) * math.cos(math.radians(deg)) * DEEP, h))
    k = lambda x, y, h: C + V((x, y, h))
    p = [ball(C, (0.165, 0.160, 0.155), "fur"), ball(k(0, 0.03, -0.10), (0.11, 0.11, 0.10), "fur"), ball(k(0, -0.140, -0.035), (0.080, 0.100, 0.064), "fur"), ball(k(0, -0.210, -0.030), (0.038, 0.050, 0.034), "fur")]
    for s in (-1, 1):
        p += [ball(k(s * 0.095, -0.060, -0.055), (0.088, 0.090, 0.072), "fur"), ball(k(s * 0.028, -0.195, -0.048), (0.036, 0.042, 0.032), "fur")]
        p += tufts([(k(s * 0.130, -0.010, -0.070), (s * 0.85, 0.20, -0.7), 0.080, 0.042)], "fur")
    skull = melt(p, 0.0105, 5, 0.42)
    marks("fur", "#f4e8da", [(k(0.03, -0.17, -0.080), (0.085, 0.09, 0.040)), (k(0.09, -0.08, -0.095), (0.075, 0.09, 0.045)), (k(0, 0, -0.15), (0.12, 0.13, 0.06))], light="#fffaf2")
    v.add(skull, v.face, 0.8)
    for n, s in SIDES:  # ears like two dishes: what he hears of the village is his other trade
        e = v.at("ear" + n)
        v.add([aim(lathe([(0.0, -0.016), (0.075, -0.012), (0.118, 0.006), (0.126, 0.016), (0.116, 0.018), (0.070, 0.0), (0.0, -0.004)], "fur", 24), e + V((s * 0.065, 0.005, 0.070)), (s * 0.42, -1, 0.10)),
               aim(lathe([(0.0, 0.0), (0.066, 0.004), (0.104, 0.017)], "pink", 22), e + V((s * 0.065, 0.003, 0.070)), (s * 0.42, -1, 0.10)), ball(e, 0.030, "fur", sides=10)], v.ear(n), 0.8)
        b = v.at("brow" + n)
        v.add(tube([b + V((-s * 0.026, -0.004, 0.006)), b + V((0, -0.006, 0.012)), b + V((s * 0.030, 0.012, 0.0))], [0.0075, 0.011, 0.005], "line", 8, subdiv=3), "brow" + n)
        v.add(tufts([(k(s * 0.040, -0.215, -0.040 - 0.012 * i), (s, -0.12, 0.10 - 0.36 * i), 0.105, 0.0042) for i in range(3)], "cream"), v.face)
    v.add(ball(k(0, -0.258, -0.022), (0.022, 0.018, 0.018), "pink", sides=14), "head")
    v.mouth(k(0, -0.258, -0.036), k(0, -0.232, -0.072), "line", 0.0055, 0.012, skull)
    v.add(ball(k(0, -0.150, -0.078), (0.036, 0.070, 0.016), "maw", sides=16), "head")
    v.add([box((0.013, 0.008, 0.022), "white", 0.003, 1, loc=k(s * 0.0072, -0.224, -0.093)) for s in (-1, 1)], "head")
    v.add(melt([ball(k(0, -0.160, -0.090), (0.038, 0.066, 0.017), "cream"), ball(k(0, -0.085, -0.092), (0.058, 0.060, 0.030), "cream")], 0.0090, 4, 0.4), "jaw")
    v.add(ball(k(0, -0.160, -0.076), (0.022, 0.050, 0.007), "tongue", sides=14), "jaw")
    v.eyes(0.040, (0.36, -1, 0.05), "iris", "fur", "line", size=0.86)
    # a flat straw hat hangs between his ears, with the price of apples in the band
    hat = [xf(lathe([(0.0, 0.070), (0.070, 0.066), (0.084, 0.050), (0.088, 0.008), (0.150, 0.0), (0.162, -0.006), (0.150, -0.012), (0.080, -0.008)], "straw", 26), k(0, 0.010, 0.150), (-8, 0, 0)), xf(arc(0.086, 0.093, 0.004, 0.030, 0, 360, "vest", 24, 0, 0.003), k(0, 0.010, 0.150), (-8, 0, 0)),
           xf(box((0.036, 0.004, 0.044), "linen", 0.002, 1), k(0.052, -0.072, 0.190), (-14, 12, 30))]
    v.add(hat, "head")
    v.add(trunk(R, 0.37, 0.67, DEEP, "linen", rows=10, sides=26), v.torso)
    v.add(trunk(R, 0.24, 0.40, DEEP, "trouser", rows=5, sides=24), v.trousers)
    v.add(wrap(R, 0.33, 0.635, 16, 344, 0.012, DEEP, "vest", thick=0.018, nu=34, nv=8, flare=0.012), v.torso)
    v.add(buttons([(on(17, h, 0.030), (0.3, -1, 0)) for h in (0.40, 0.47, 0.54)], 0.013), v.torso)
    v.add(wrap(R, 0.36, 0.43, 34, 66, 0.032, DEEP, "vest", thick=0.010, nu=5, nv=2), v.torso)
    v.add([tube([on(a, 0.352, 0.036) for a in range(0, 361, 20)], 0.012, "straw", 7, subdiv=2)], v.torso)
    # pockets on both hips, stuffed: string, chalk, a spoon, an apple
    for s in (-1, 1):
        o = on(s * 78, 0.300, 0.058)
        v.add([xf(box((0.105, 0.070, 0.105), "leather", 0.018, 2, 0.94), o, (0, 0, s * 78)), xf(box((0.112, 0.078, 0.022), "leather", 0.008, 2), o + V((0, 0, 0.050)), (0, s * 6, s * 78))], v.skirt(0.3))
    v.add(ball(on(78, 0.385, 0.062), (0.036, 0.036, 0.034), "apple", sides=14), v.skirt(0.3))
    v.add(tube([on(-74, 0.34, 0.06), on(-76, 0.44, 0.085)], 0.007, "wood", 6), v.skirt(0.3))
    for n, s in SIDES:
        T, K, F, A, E, H = (v.at(b + n) for b in ("thigh", "shin", "foot", "arm", "fore", "hand"))
        v.add(tube([T + V((0, 0, 0.02)), T.lerp(K, 0.5), K, K.lerp(F, 0.45)], [0.090, 0.082, 0.066, 0.066], "trouser", 14, subdiv=4), v.leg(n))
        v.add(tube([K.lerp(F, 0.4), F], [0.034, 0.030], "fur", 10), "shin" + n)
        v.add(melt([ball(F + V((0, 0.0, -0.022)), (0.036, 0.044, 0.034), "pink"), tube([F + V((0, 0.0, -0.030)), F + V((s * 0.012, -0.075, -0.034)), F + V((s * 0.020, -0.135, -0.036))], [0.032, 0.036, 0.026], "pink", 12)], 0.0095, 4, 0.4), "foot" + n)
        v.add(melt([ball(A, (0.064, 0.062, 0.060), "linen"), tube([A, A.lerp(E, 0.5), E, E.lerp(H, 0.45)], [0.060, 0.056, 0.050, 0.054], "linen", 14)], 0.0105, 4, 0.4), v.limb(n))
        d = (H - E).normalized()
        v.add(tube([E.lerp(H, 0.3), H], [0.034, 0.026], "fur", 10), "fore" + n)
        m, _ = paw(H, d, (s * 0.92, 0.25, 0.30), s, "pink", 0.78)
        v.add([m], "hand" + n)
    J = [v.at(f"tail{i}") for i in range(4)]
    v.add(tube([J[0] + V((0, -0.05, 0.02))] + J + [J[3] + V((0.03, 0.06, 0.09))], [0.022, 0.020, 0.017, 0.014, 0.011, 0.005], "pink", 9, subdiv=5), v.tail)
    return v.finish(look=0.56, fov=18)


if __name__ == "__main__":
    for n in [a for a in sys.argv[1:] if a in ("orla", "pim")] or ("orla", "pim"):
        reset()
        mats()
        paint("apple", dark="#8a2e20", mid="#c4502c", light="#e88a48", edge="#ffc888", cavity="#401418", wear=0.2, wear_r=0.01, bump=0.05, rough=0.35)
        {"orla": orla, "pim": pim}[n]()
