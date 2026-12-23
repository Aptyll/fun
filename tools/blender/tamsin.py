"""Tamsin: the last hand of the sky-ship at Golden Reach, a jerboa in her captain's coat.

She is small, so everything else about her is big: ears, feet, eyes, tail, and a navy coat made for someone three times her size.
The coat is the darkest thing on the sand, and its brass catches the sun.
"""
from folkparts import *

JOINTS = {"body": (0, 0, 0), "head": (0, -0.04, 0.80), "lids": (0, -0.04, 0.80), "arm": (-0.20, -0.02, 0.74), "lantern": (0.575, -0.36, 1.30), "ears": (0, 0.02, 1.17), "tail": (0, 0.24, 0.20)}
R = curve([(0.10, 0.20), (0.20, 0.27), (0.40, 0.275), (0.60, 0.225), (0.76, 0.155), (0.86, 0.09)])
COAT = curve([(0.05, 0.43), (0.25, 0.345), (0.45, 0.285), (0.62, 0.245), (0.76, 0.185), (0.86, 0.125)])
DEEP = 0.95


def paints():
    fur("sand", "#b07a44", "#dba868", "#f6d096", "#ffeac4", "#6a4030", bump=0.25)
    fur("cream", "#d8c0a0", "#f4e4c8", "#fff8ea", "#ffffff", "#8a6658", bump=0.2)
    fur("dusk", "#4a3630", "#6a4e42", "#8e6e5c", "#b89880", "#2c1e20", bump=0.2)
    paint("pink", dark="#c8806a", mid="#eaa88e", light="#ffcdb4", edge="#ffe4d4", cavity="#7c443c", wear=0.3, wear_r=0.01, bump=0.08, ao_dist=0.12, scale=4, rough=0.7)
    cloth("navy", "#1c2850", "#2f4180", "#5670b4", "#a4b8e4", "#12162e")
    cloth("lining", "#8c2f2a", "#c04e3c", "#e87e5c", "#ffc0a0", "#481a20")
    paint("gilt", dark="#b07820", mid="#f0b63c", light="#ffe07c", edge="#fff6c8", cavity="#6a3c1c", wear=0.7, wear_r=0.01, bump=0.15, ao_dist=0.08, scale=5, rough=0.4, metal=0.5)
    paint("lens", dark="#2c6a78", mid="#54a4ac", light="#a8e4dc", edge="#e8fff8", cavity="#1c3c4c", wear=0.1, bump=0.02, scale=3, rough=0.12)


def co(deg, z, off=0.0):
    a, q = math.radians(deg), COAT(z) + off
    return V((q * math.sin(a), -q * math.cos(a) * DEEP, z))


def sleeve(pts, rr, end, d):
    """Turned-back cuff far too wide for the arm in it."""
    d = V(d).normalized()
    return [melt([tube(pts, rr, "navy", 14)], 0.018, 4), aim(arc(0.075, 0.118, 0, 0.115, 0, 360, "lining", 18, 0.0, 0.016), V(end) - d * 0.02, d),
            aim(arc(0.112, 0.124, 0.085, 0.102, 0, 360, "gilt", 18, 0.002, 0.003), V(end) - d * 0.02, d)]


def body():
    p = [melt([trunk(R, 0.10, 0.86, DEEP, "sand")] + [ball((s * 0.17, -0.04, 0.17), (0.115, 0.17, 0.13), "sand") for s in (-1, 1)], 0.020, 5)]
    p.append(wrap(R, 0.16, 0.80, -48, 48, 0.012, DEEP, "cream", nu=12, thick=0.02))
    for s in (-1, 1):  # enormous feet
        p.append(melt([ball((s * 0.175, -0.22, 0.048), (0.072, 0.225, 0.052), "sand", (0, 0, s * 9)), ball((s * 0.165, -0.03, 0.09), (0.08, 0.11, 0.085), "sand")]
                      + [ball((s * (0.205 + 0.045 * k), -0.43 + 0.012 * abs(k), 0.04), (0.031, 0.052, 0.033), "sand", (0, 0, s * (9 + 10 * k))) for k in (-1, 0, 1)], 0.016, 3))
        for k in (-1, 0, 1):
            p.append(ball((s * (0.212 + 0.052 * k), -0.476 + 0.012 * abs(k), 0.038), (0.012, 0.022, 0.012), "cream", (0, 0, s * (9 + 10 * k)), 8))
    # the coat: open at the front, trailing behind
    hem = lambda a: -0.035 * max(0.0, -math.cos(a)) + 0.10 * max(0.0, math.cos(a)) ** 2
    p.append(wrap(COAT, 0.055, 0.84, 34, 326, 0.012, DEEP, "navy", thick=0.028, folds=8, fold=0.022, flare=0.05, nu=46, nv=13, hem=hem))
    p.append(wrap(COAT, 0.075, 0.80, 36, 324, -0.012, DEEP, "lining", thick=0.012, folds=8, fold=0.022, flare=0.05, nu=30, nv=8, hem=hem))
    for s in (-1, 1):
        # turned-back front edge, gold braid, buttons
        front, z0 = [], 0.055 + 0.10 * math.cos(math.radians(34)) ** 2
        for k in range(9):
            z = z0 + (0.84 - z0) * k / 8
            low = (1 - k / 8) ** 1.5
            front.append(co(s * 34, z, 0.03 + 0.05 * low + 0.022 * low * math.sin(8 * math.radians(s * 34))))
        p.append(tube(front, 0.017, "gilt", 7, subdiv=2))
        p.append(wrap(COAT, 0.52, 0.80, s * 35, s * 62, 0.032, DEEP, "lining", nu=6, nv=5, thick=0.018))
        p += buttons([(co(s * 57, z, 0.052), co(s * 57, z) - V((0, 0, z))) for z in (0.58, 0.67, 0.755)], 0.021, "gilt")
        p += buttons([(co(s * 46, z, 0.045 + 0.05 * (1 - z) ** 4), co(s * 46, z) - V((0, 0, z))) for z in (0.24, 0.36, 0.47)], 0.021, "gilt")
        # epaulettes as wide as her head
        o = V((s * 0.215, 0.0, 0.815))
        p.append(xf(ball((0, 0, 0), (0.115, 0.095, 0.034), "gilt", (0, s * 17, 0)), o))
        p.append(xf(arc(0.082, 0.105, -0.012, 0.012, 0, 360, "lining", 20, 0.003, 0.004), o + V((0, 0, 0.022)), (0, s * 17, 0)))
        for k in range(11):
            a = math.radians(-90 * s + s * (k + 0.5) * 180 / 11) if s > 0 else math.radians(90 + (k + 0.5) * 180 / 11)
            q = o + V((0.105 * math.cos(a), 0.088 * math.sin(a), -0.030 * abs(math.cos(a))))
            p.append(tube([q, q + V((0.018 * math.cos(a), 0.018 * math.sin(a), -0.030)), q + V((0.020 * math.cos(a), 0.02 * math.sin(a), -0.075))], [0.013, 0.014, 0.011], "gilt", 6, subdiv=2))
    # stand-up collar
    p.append(wrap(curve([(0.78, 0.165), (0.92, 0.215)]), 0.79, 0.93, 42, 318, 0.0, DEEP, "navy", thick=0.026, nu=30, nv=4))
    p.append(tube([V((0.217 * math.sin(math.radians(a)), -0.217 * math.cos(math.radians(a)) * DEEP, 0.932)) for a in range(42, 319, 23)], 0.013, "gilt", 6, subdiv=3))
    # belt with a spyglass and a rolled log pushed through it
    p.append(tube([V((0, 0, 0.40)) + V((math.sin(a) * 0.300, -math.cos(a) * 0.300 * DEEP, 0)) for a in [math.radians(x) for x in range(-32, 33, 8)]], 0.020, "leather", 8, subdiv=2))
    p.append(xf(arc(0.026, 0.046, -0.01, 0.01, 0, 360, "gilt", 4, 0.0, 0.004, rot=(90, 45, 0)), (0, -0.305, 0.40)))
    sp, d = V((-0.17, -0.345, 0.30)), V((0.35, -0.10, 1)).normalized()
    for z, r, h, m in ((0, 0.040, 0.11, "brass"), (0.10, 0.033, 0.10, "leather"), (0.19, 0.027, 0.07, "brass")):
        p.append(aim(cyl(r, h, m, 14, 0.006), sp + d * z, d))
    # left sleeve holding a signal pole
    g = V((0.50, -0.32, 0.63))
    p += sleeve([(0.17, -0.02, 0.75), (0.34, -0.03, 0.63), (0.43, -0.14, 0.60), (0.475, -0.23, 0.62)], [0.105, 0.10, 0.098, 0.095], (0.465, -0.20, 0.615), (0.32, -1, 0.12))
    p.append(ball(g, (0.052, 0.060, 0.052), "sand"))
    for k in range(3):
        p.append(ball(g + V((-0.005, -0.050, 0.030 - 0.030 * k)), (0.030, 0.022, 0.016), "sand", sides=10))
    p.append(tube([(0.52, -0.335, 0.0), (0.515, -0.33, 0.7), (0.52, -0.33, 1.42)], 0.021, "wood", 9, wobble=0.12))
    p.append(ball((0.52, -0.33, 1.45), 0.034, "gilt", sides=14))
    p.append(cyl(0.030, 0.06, "gilt", 10, 0.006, loc=(0.52, -0.335, 0)))
    p.append(tube([(0.52, -0.33, 1.36), (0.56, -0.355, 1.375), (0.575, -0.36, 1.34)], 0.011, "iron", 6))
    # a little signal flag, blown to one side
    p.append(sheet(lambda u, v: V((0.535 + 0.29 * u, -0.33 + 0.12 * u + 0.030 * math.sin(u * 6 + v), 1.09 + 0.20 * v * (1 - 0.55 * u) + 0.055 * u + 0.012 * math.sin(u * 7))), 10, 5, "lining", 0.012))
    p.append(sheet(lambda u, v: V((0.535 + 0.29 * u, -0.33 + 0.12 * u + 0.030 * math.sin(u * 6 + v), 1.165 + 0.055 * v * (1 - 0.55 * u) + 0.040 * u + 0.012 * math.sin(u * 7))), 10, 2, "cream", 0.022))
    return p


C = V((0, -0.10, 1.00))
EYES = [(C + V((s * 0.128, -0.120, 0.020)), V((s * 0.62, -1, 0.10))) for s in (-1, 1)]


def head():
    p = [melt([ball(C, (0.200, 0.190, 0.175), "sand"), ball(C + V((0, -0.155, -0.050)), (0.095, 0.110, 0.080), "sand"), ball((0, -0.03, 0.83), (0.12, 0.11, 0.10), "sand")]
              + [ball(C + V((s * 0.115, -0.085, -0.070)), (0.085, 0.09, 0.075), "sand") for s in (-1, 1)], 0.018, 5)]
    for s in (-1, 1):
        p.append(ball(C + V((s * 0.075, -0.170, -0.085)), (0.072, 0.070, 0.052), "cream"))
        p.append(tube([C + V((0, -0.262, -0.070)), C + V((s * 0.028, -0.250, -0.100)), C + V((s * 0.066, -0.225, -0.098))], [0.006, 0.007, 0.004], "dusk", 6))
        for k in range(3):  # whiskers
            o = C + V((s * 0.075, -0.225, -0.070 - 0.012 * k))
            p.append(tube([o, o + V((s * 0.13, -0.02, 0.030 - 0.030 * k)), o + V((s * 0.25, 0.03, 0.020 - 0.055 * k))], [0.0055, 0.0045, 0.002], "dusk", 5, subdiv=3))
        p.append(tube([C + V((s * 0.075, -0.150, 0.118)), C + V((s * 0.120, -0.140, 0.137)), C + V((s * 0.165, -0.100, 0.122))], [0.008, 0.013, 0.007], "dusk", 6))
        p += tufts([(C + V((s * 0.175, -0.03, -0.05 - 0.04 * k)), (s, 0.05, -0.5 - 0.3 * k), 0.10, 0.036) for k in range(3)], "cream")
    p.append(ball(C + V((0, -0.262, -0.035)), (0.030, 0.022, 0.023), "pink", sides=14))
    p.append(box((0.040, 0.014, 0.034), "white", 0.004, loc=tuple(C + V((0, -0.232, -0.136))), taper=1.1))
    for e, d in EYES:
        p += eye(e, d, 0.072, size=0.84)
    # flying goggles pushed up on the forehead
    q = C + V((0, -0.110, 0.158))
    for s in (-1, 1):
        o, d = q + V((s * 0.072, -0.008, 0)), V((s * 0.32, -1, 0.95)).normalized()
        p.append(aim(arc(0.044, 0.066, -0.020, 0.026, 0, 360, "gilt", 20, 0.006, 0.006), o, d))
        p.append(aim(ball((0, 0, 0.008), (0.050, 0.050, 0.016), "lens", sides=16), o, d))
        p.append(tube([o + V((s * 0.055, 0.02, 0)), C + V((s * 0.185, 0.02, 0.105)), C + V((s * 0.13, 0.15, 0.07)), C + V((0, 0.195, 0.05))], 0.017, "leather", 7))
    p.append(ball(q + V((0, -0.012, 0)), (0.022, 0.016, 0.014), "gilt", sides=10))
    # a lock of hair that will not lie down
    p += tufts([(C + V((x, 0.00, 0.165)), (x * 3, -0.15, 1), L, 0.034) for x, L in ((-0.035, 0.09), (0.0, 0.13), (0.035, 0.10))], "dusk")
    return p


def ears():
    """Longer than her head, and they give away every mood."""
    p = []
    for s in (-1, 1):
        o, d = V((s * 0.105, 0.0, 1.13)), V((s * 0.42, 0.10, 1)).normalized()
        side, n = V((-d.z, 0, d.x * 1.0)).normalized(), None
        side = V((1, 0, 0)) - d * d.x
        side.normalize()
        n = side.cross(d).normalized()
        if n.y > 0:
            n = -n
        L = 0.56
        prof = curve([(0, 0.035), (0.25, 0.095), (0.55, 0.135), (0.80, 0.105), (0.95, 0.045), (1.0, 0.012)])

        def f(u, v, w=1.0, lift=0.0):
            x = u * 2 - 1
            return o + d * L * v + side * x * prof(v) * w + n * (lift - 0.055 * (1 - x * x) * math.sin(math.pi * min(1, v * 1.1)) - 0.03 * v * v)
        p.append(sheet(f, 10, 12, "sand", 0.026))
        p.append(sheet(lambda u, v: f(u, 0.06 + 0.86 * v, 0.72, 0.022), 8, 9, "pink", 0.008))
        p.append(tube([f(0.5, v, 1, -0.012) for v in (0.0, 0.10, 0.22)], [0.050, 0.046, 0.02], "sand", 10))
        p += tufts([(f(0.5 + 0.16 * k, 0.10, 1, 0.02), d + n * 0.5 + side * 0.4 * k, 0.12, 0.022) for k in (-1, 0, 1)], "cream")
    return p


def lids():
    return [o for e, d in EYES for o in lid(e, d, 0.072, "sand", "dusk")]


def arm():
    p = sleeve([(-0.17, -0.02, 0.75), (-0.33, -0.03, 0.62), (-0.37, -0.17, 0.57), (-0.37, -0.26, 0.58)], [0.105, 0.10, 0.098, 0.095], (-0.37, -0.23, 0.575), (0.02, -1, 0.10))
    h = V((-0.365, -0.355, 0.585))
    p.append(ball(h, (0.052, 0.062, 0.042), "sand"))
    for k in (-1, 0, 1):
        p.append(ball(h + V((0.030 * k, -0.062, 0.004)), (0.016, 0.034, 0.015), "sand", (0, 0, -14 * k), 10))
    p.append(ball(h + V((0.052, -0.012, 0.022)), (0.016, 0.028, 0.016), "sand", (0, 0, 40), 10))
    return p


def tail():
    o = V(JOINTS["tail"])
    pts = [o, o + V((0.05, 0.22, -0.06)), o + V((0.18, 0.44, 0.10)), o + V((0.22, 0.52, 0.42)), o + V((0.14, 0.50, 0.70))]
    p = [tube(pts, [0.036, 0.030, 0.024, 0.020, 0.020], "sand", 10, subdiv=6)]
    e, d = pts[-1], V((-0.30, -0.10, 1)).normalized()
    p.append(aim(ball((0, 0, 0.08), (0.050, 0.050, 0.13), "dusk"), e, d))
    for n, up, L, lean, m in ((7, 0.02, 0.17, 0.42, "dusk"), (5, 0.10, 0.19, 0.24, "cream"), (1, 0.12, 0.23, 0.0, "cream")):
        p += tufts([(e + d * up + V((0.034 * math.cos(a), 0.034 * math.sin(a), 0)) * (n > 1), d + V((lean * math.cos(a), lean * math.sin(a), 0)), L, 0.040) for a in [TAU * k / n for k in range(n)]], m)
    return p


def lantern():
    return lamp(JOINTS["lantern"], 1.0, "gilt")


if __name__ == "__main__":
    make("tamsin", JOINTS, {"body": body, "head": head, "lids": lids, "arm": arm, "lantern": lantern, "ears": ears, "tail": tail}, paints, look=0.8, fov=20)
