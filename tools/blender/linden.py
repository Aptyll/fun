"""Linden: the postman of Hearthwick, a hare, all ears and feet. The fastest runner in the village, and the first to run that night.

Slate-blue coat, a cap too small for his ears, and the bag with everybody's letters, which he has not dared to open.
"""
from villager import *

R = curve([(0.50, 0.215), (0.66, 0.200), (0.82, 0.200), (0.98, 0.195), (1.08, 0.150), (1.16, 0.080)])
DEEP, C = 0.84, V((0, -0.035, 1.355))
f_ = lambda x, y, h: tuple(C + V((x, y, h)))
BONES = rig(hips=(0, 0.01, 0.64), spine=(0, 0.012, 0.76), chest=(0, 0.012, 0.91), neck=(0, 0.0, 1.105), head=(0, -0.005, 1.18),
            arm=(0.185, 0.012, 1.030), elbow=(0.300, 0.02, 0.825), wrist=(0.375, -0.025, 0.635), thigh=(0.100, 0, 0.62), knee=(0.115, -0.03, 0.36), ankle=(0.115, 0.045, 0.105),
            tail=((0, 0.18, 0.62), (0, 0.24, 0.64)), jaw=f_(0, -0.09, -0.085), eye=f_(0.105, -0.140, 0.028), brow=f_(0.100, -0.176, 0.110), mouth=f_(0.060, -0.188, -0.074), ear=f_(0.072, 0.045, 0.150), tip=f_(0.130, 0.115, 0.400))


def paints():
    fur("fur", "#8a6c54", "#b89472", "#dcbc96", "#f6e2c2", "#4a3438", scale=5)
    fur("cream", "#d8c8b4", "#f6ead8", "#fffaf0", "#ffffff", "#8a7470", scale=5)
    fur("dark", "#3a2c30", "#54424a", "#746068", "#a08c8a", "#1e1418", scale=5)
    cloth("coat", "#38434f", "#56646f", "#808f98", "#bcc8cc", "#222a36")
    cloth("linen", "#cdb898", "#eedfc4", "#fff6e4", "#ffffff", "#85706a")
    cloth("trouser", "#5a4a40", "#7e6a58", "#a4907a", "#ccb89c", "#2e2428")
    cloth("rust", "#7c3a24", "#b05c34", "#dc8c54", "#f4bc84", "#40202a")
    paint("bag", dark="#7c4a28", mid="#b87c44", light="#e0a868", edge="#fcdca4", cavity="#40242a", wear=0.8, wear_r=0.012, bump=0.2, ao_dist=0.1, scale=4, rough=0.6)
    paint("pink", dark="#b87468", mid="#dc9c8c", light="#f0beac", edge="#ffdccc", cavity="#6e4048", wear=0.2, wear_r=0.01, bump=0.05, rough=0.6)
    paint("nose", dark="#6a3c3c", mid="#8c5450", light="#b07a70", edge="#dcb0a4", cavity="#38202a", wear=0.3, wear_r=0.01, bump=0.05, rough=0.35)
    paint("line", dark="#2e2024", mid="#403034", light="#5a464a", cavity="#1c1216", wear=0, bump=0, rough=0.5)
    paint("iris", dark="#4a2c1a", mid="#74482a", light="#a06c3c", cavity="#4a2c1a", wear=0, bump=0, rough=0.2)
    paint("maw", dark="#5a1e2a", mid="#7a2c38", light="#944450", cavity="#2c0e18", wear=0, bump=0.05, rough=0.5)
    paint("tongue", dark="#c05a60", mid="#e0807e", light="#f4a8a0", cavity="#7a3040", wear=0, bump=0.05, rough=0.45)
    q = lambda x, y, h: C + V((x, y, h))
    marks("fur", "#f3e6d2", [(q(0.03, -0.185, -0.085), (0.085, 0.080, 0.058)), (q(0.105, -0.13, 0.030), (0.070, 0.075, 0.066)), (q(0, -0.02, -0.165), (0.14, 0.17, 0.070)), (q(0.10, -0.09, -0.12), (0.080, 0.09, 0.05))], light="#fffaf0")
    marks("fur", "#33262a", [(q(0.155, 0.145, 0.500), (0.09, 0.10, 0.095))], light="#4e3e42")


def on(deg, z, off):
    a, q = math.radians(deg), R(z) + off
    return V((q * math.sin(a), -q * math.cos(a) * DEEP, z))


def head(v):
    k = lambda x, y, z: C + V((x, y, z))
    p = [ball(C, (0.178, 0.180, 0.180), "fur"), ball(k(0, 0.03, -0.12), (0.12, 0.12, 0.12), "fur"), ball(k(0, -0.125, -0.040), (0.100, 0.115, 0.088), "fur")]
    for s in (-1, 1):
        p += [ball(k(s * 0.105, -0.055, -0.075), (0.098, 0.105, 0.085), "fur"), ball(k(s * 0.040, -0.190, -0.066), (0.052, 0.052, 0.046), "fur"), ball(k(s * 0.085, -0.115, 0.080), (0.070, 0.052, 0.046), "fur")]
        # cheek fur in soft locks along the jaw, one body with the head
        p += tufts([(k(s * 0.150, -0.010, -0.085), (s * 0.85, 0.20, -0.65), 0.100, 0.052), (k(s * 0.130, 0.0, -0.125), (s * 0.55, 0.20, -1.0), 0.090, 0.046)], "fur")
    skull = melt(p, 0.0115, 5, 0.42)
    v.add(skull, v.face, 0.8)
    for n, s in SIDES:
        e, t = v.at("ear" + n), v.at("tip" + n)
        d = t - e
        out = V((s * 0.55, -0.80, 0.1)).normalized()  # the way the hollow faces
        side = d.normalized().cross(out).normalized() * -1
        def shell(a, q, e=e, d=d, side=side, out=out):
            th = (a - 0.5) * 2
            r = 0.060 * math.sin(math.pi * min(1, 0.16 + 0.84 * q)) ** 0.62 + 0.006
            return e - d * 0.12 + d * 1.66 * q + side * th * r - out * 0.040 * (1 - th * th) * math.sin(math.pi * min(1, 0.2 + 0.8 * q))
        v.add(sheet(shell, 8, 14, "fur", 0.022), v.ear(n), 0.8)
        v.add(sheet(lambda a, q, sh=shell, out=out: sh(0.5 + (a - 0.5) * 0.62, 0.10 + 0.68 * q) + out * 0.014, 5, 9, "pink", 0.006), v.ear(n), 1)
        b = v.at("brow" + n)
        v.add(tube([b + V((-s * 0.030, -0.004, 0.012)), b + V((0, -0.004, 0.013)), b + V((s * 0.032, 0.016, -0.004))], [0.008, 0.011, 0.006], "dark", 8, subdiv=3), "brow" + n)
        v.add(tufts([(k(s * 0.060, -0.225, -0.060 - 0.016 * i), (s, -0.10, 0.02 - 0.42 * i), 0.075, 0.0045) for i in range(2)], "cream"), v.face)
    v.add(ball(k(0, -0.238, -0.036), (0.025, 0.018, 0.018), "nose", sides=16), "head")
    v.mouth(k(0, -0.244, -0.050), k(0, -0.232, -0.090), "line", 0.006, 0.014, skull)
    v.add(ball(k(0, -0.135, -0.098), (0.046, 0.085, 0.022), "maw", sides=16), "head")
    v.add([box((0.017, 0.010, 0.030), "white", 0.003, 1, loc=k(s * 0.0095, -0.226, -0.121)) for s in (-1, 1)], "head")  # two front teeth
    v.add(melt([ball(k(0, -0.150, -0.112), (0.048, 0.074, 0.024), "cream"), ball(k(0, -0.080, -0.115), (0.066, 0.070, 0.035), "cream")], 0.0095, 4, 0.4), "jaw")
    v.add(ball(k(0, -0.150, -0.094), (0.026, 0.055, 0.009), "tongue", sides=14), "jaw")
    v.eyes(0.045, (0.42, -1, 0.05), "iris", "cream", "line", size=0.80)
    v.add([xf(lathe([(0.086, 0.0), (0.092, 0.030), (0.112, 0.062), (0.106, 0.080), (0.02, 0.090)], "coat", 24), k(0, -0.030, 0.142), (6, 0, 0)), xf(arc(0.084, 0.0945, 0.0, 0.024, 0, 360, "rust", 24, 0, 0.004), k(0, -0.030, 0.144), (6, 0, 0)),
           xf(ball((0, 0, 0), (0.078, 0.052, 0.012), "leather"), k(0, -0.112, 0.146), (14, 0, 0)), aim(cyl(0.018, 0.010, "brass", 14, 0.003), k(0, -0.126, 0.180), (0, -1, 0.1))], "head")


def body(v):
    v.add(trunk(R, 0.56, 1.16, DEEP, "linen", rows=12, sides=26), v.torso)
    v.add(wrap(R, 0.70, 1.115, 14, 346, 0.026, DEEP, "coat", thick=0.024, nu=36, nv=8), v.torso)
    v.add(wrap(R, 0.42, 0.735, 17, 343, 0.028, DEEP, "coat", thick=0.022, folds=7, fold=0.012, flare=0.060, nu=40, nv=7), v.skirt(0.7))
    v.add(tube([on(a, 0.735, 0.042) for a in range(0, 361, 20)], 0.019, "leather", 8, subdiv=2), v.torso)
    for s in (-1, 1):
        v.add(sheet(lambda a, b, s=s: on(s * (14 + 24 * a * (0.3 + 0.7 * b)), 0.84 + 0.27 * b, 0.046), 3, 5, "rust", 0.013), v.torso)
        v.add(buttons([(on(s * 22, h, 0.050), (s * 0.35, -1, 0)) for h in (0.79, 0.86)], 0.015), v.torso)
    v.add(scarf((0, -0.004, 1.125), 0.092, 0.088, 0.026, "rust", 10, 4, 20), lambda p: {"chest": 0.5, "neck": 0.5})
    # the post bag on his left hip, stuffed with letters
    strap = [on(-32, 1.105, 0.050), on(4, 0.98, 0.062), on(38, 0.83, 0.066), on(74, 0.70, 0.072), on(112, 0.70, 0.075), on(160, 0.90, 0.070), on(202, 1.06, 0.056), on(-110, 1.13, 0.05), on(-32, 1.105, 0.050)]
    v.add(tube(strap, 0.018, "bag", 8, subdiv=3), v.torso)
    o, turn = on(84, 0.435, 0.175), 84
    put = lambda q: xf(xf(q, scale=(1.32, 1.25, 1.30), rot=(0, 0, turn)), o)
    bag = [box((0.280, 0.110, 0.205), "bag", 0.030, 2, 0.94), box((0.292, 0.026, 0.150), "bag", 0.012, 2, loc=(0, -0.064, 0.075)), box((0.292, 0.130, 0.024), "bag", 0.010, 2, loc=(0, 0.0, 0.200), rot=(-8, 0, 0)), aim(cyl(0.020, 0.014, "brass", 14, 0.004), (0, -0.078, 0.098), (0, -1, 0))]
    v.add([put(q) for q in bag], v.skirt(0.35))
    for i, (x, r, h) in enumerate(((-0.09, -14, 0.10), (-0.02, 6, 0.125), (0.06, 16, 0.095), (0.02, -6, 0.085))):
        v.add([put(box((0.095, 0.010, h), "linen", 0.003, 1, loc=(x, -0.030 + 0.022 * i, 0.165), rot=(-6 + 5 * i, r, 0)))] + ([put(aim(cyl(0.013, 0.006, "rust", 10, 0.002), (x + 0.012, -0.042 + 0.022 * i, 0.245), (0, -1, 0.05)))] if i == 1 else []), v.skirt(0.35))
    for n, s in SIDES:
        T, K, F, A, E, H = (v.at(b + n) for b in ("thigh", "shin", "foot", "arm", "fore", "hand"))
        v.add(tube([T + V((0, 0, 0.04)), T.lerp(K, 0.5) + V((0, -0.015, 0)), K, K.lerp(F, 0.35)], [0.112, 0.108, 0.078, 0.074], "trouser", 14, subdiv=5), v.leg(n))
        v.add(aim(arc(0.050, 0.086, -0.022, 0.022, 0, 360, "trouser", 18, 0.004, 0.010), K.lerp(F, 0.36), K - F), "shin" + n)
        # long bare feet
        v.add(melt([tube([K.lerp(F, 0.3), F + V((0, 0, 0.02))], [0.056, 0.046], "fur", 12), ball(F + V((0, 0.000, -0.045)), (0.052, 0.062, 0.052), "fur"), tube([F + V((0, 0.0, -0.058)), F + V((s * 0.012, -0.115, -0.062)), F + V((s * 0.022, -0.230, -0.068))], [0.050, 0.052, 0.038], "fur", 12)], 0.0125, 4, 0.4), v.leg(n))
        v.add(melt([ball(A, (0.080, 0.078, 0.078), "coat"), tube([A, A.lerp(E, 0.5), E, E.lerp(H, 0.55), E.lerp(H, 0.84)], [0.077, 0.068, 0.058, 0.055, 0.060], "coat", 14)], 0.0130, 4, 0.4), v.limb(n))
        d = (H - E).normalized()
        v.add(aim(arc(0.038, 0.072, -0.03, 0.020, 0, 360, "rust", 18, 0.004, 0.009), E.lerp(H, 0.82), d), "fore" + n)
        m, _ = paw(H, d, (s * 0.92, 0.25, 0.30), s, "fur", 1.08)
        v.add([m], "hand" + n)
    b = ball(v.at("tail1"), 0.070, "cream", sides=18)
    for q in b.data.vertices:
        q.co += q.normal * 0.014 * noise.noise(q.co * 24)
    v.add(b, "tail0")


def linden():
    v = Villager("linden", BONES, 1.62)
    body(v)
    head(v)
    return v


if __name__ == "__main__":
    reset()
    mats()
    paints()
    linden().finish(look=0.95, fov=26)
