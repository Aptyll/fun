"""Maren: the oldest of the keepers, who gave her hood away and walked on with one small lamp.

Small, upright, brisk; nothing about her asks for pity. She is mostly seen from behind: white hair that will not lie down over a plain grey-green cloak that sweeps the ground.
The clasp that once held a hood is still at her neck, with nothing in it. Usage: maren.py [as nell.py]
"""
from heads import FACES, SKIN, WHO
from wardrobe import *


def paints():
    stuff("cloak", "#3a4442", "#58645f", "#7e8a84", "#b2bcb2", "#20292b")
    stuff("hem", "#46403c", "#645a52", "#887c6e", "#b4a894", "#24201f")
    stuff("dress", "#4c4049", "#6c5a64", "#927e86", "#bcaab0", "#281f28")


def maren():
    v = Human("maren", 1.28, 0.285, FACES["maren"], SKIN["maren"], shoulder=(0.130, 0.925), hip=0.57, leg=(0.070, 0.078), arm=(0.205, 0.190), hand=0.86, head_y=-0.060)
    WHO["maren"](v)
    B = Trunk([(0.05, 0.215, 0.205, 0.0), (0.35, 0.185, 0.172, 0.0), (0.58, 0.160, 0.145, 0.0), (0.72, 0.146, 0.128, 0.004), (0.84, 0.150, 0.122, 0.012), (0.92, 0.130, 0.106, 0.014), (1.00, 0.062, 0.066, 0.004)])
    v.boots("boot", high=0.13, w=0.86, long=0.88, tris=480)
    garment(v, B, "dress", sleeves(v, [0.058, 0.050, 0.046, 0.044, 0.046], 0.0, 0.97, crease=0.007, seed=5), 0.006, (0.50, 1.02), tris=2000)
    skirts(v, B, "dress", 0.075, 0.56, 0.008, n=9, seed=3, amp=0.030, flare=0.020, nu=56, nv=7, full=0.8)
    v.by(B.ring(0.60, 0.018, 0.012, "hide", 7), v.torso)
    v.hands(slim=0.84, claw=0.42, rough=1.35, tris=520)
    # the cloak: from the shoulders to the ground, open in front, its hem dark with a hundred roads
    f = folds(11, 6)
    top = 0.955
    def fall(u, w, off=0.0):
        d = 26 + 308 * u
        a = math.radians(d)
        z = top + (0.045 + 0.014 * math.sin(a * 2 + 1) - top) * (1 - w)
        t = 1 - w
        side = abs(math.sin(a)) ** 1.5
        k = t ** 1.15
        shoulder = 0.052 * side * math.exp(-((t - 0.10) / 0.16) ** 2) + 0.030 * side
        p = B.on(d, z, 0.022 + off + shoulder + 0.060 * k + 0.048 * k * f(a))
        return p
    def carried(p):
        w = v.torso(p) if p.z > v.at("hips").z else v.skirt(0.55)(p)
        return w
    v.by(sheet(fall, 74, 13, "cloak", 0.016), carried)
    v.by(sheet(lambda u, w: fall(u, 0.075 * w, 0.006), 74, 2, "hem", 0.014), carried)
    # a short cape over it, and the standing collar
    def cape(u, w):
        d = 20 + 320 * u
        a = math.radians(d)
        t = 1 - w
        side = abs(math.sin(a)) ** 1.5
        return B.on(d, 0.985 - 0.215 * t - 0.018 * math.sin(a * 5 + 1) * t, 0.034 + 0.072 * side * math.sin(min(1, t * 1.6) * math.pi / 2) + 0.030 * t + 0.016 * t * f(a * 1.0 + 1))
    v.by(sheet(cape, 52, 6, "cloak", 0.017), v.torso)
    collar(v, B, "cloak", 0.965, 0.034, 0.062, gap=34, flare=0.022, thick=0.016)
    # the empty clasp
    for s in (-1, 1):
        p = B.on(s * 17, 0.955, 0.060)
        v.by(aim(arc(0.017, 0.026, -0.005, 0.005, 0, 360, "brass", 16, 0.002, 0.002), p, V((s * 0.3, -1, 0.25))), "chest")
        v.by(aim(cyl(0.007, 0.012, "brass", 8, 0.002), p, V((s * 0.3, -1, 0.25))), "chest")
    v.by(tube([B.on(-13, 0.950, 0.064), B.on(0, 0.935, 0.066), B.on(13, 0.950, 0.064)], 0.0045, "brass", 6, subdiv=3), "chest")
    return v


if __name__ == "__main__":
    person(maren, paints)
