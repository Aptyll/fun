"""Tall cliff modules that skirt the plateau, plus distant spires."""
import random

from kit import *


def column(seed, w, h, d, steps, mat="cliff"):
    """A sheer cliff face: big planar masses leaning on each other, shelves near the top."""
    r = random.Random(seed)
    parts = []
    # core mass, broken into tall facets
    n = 3
    for i in range(n):
        x = (i - (n - 1) / 2) * w / n + r.uniform(-0.3, 0.3)
        hh = h * r.uniform(0.86, 1.0)
        parts.append(chisel((w / n * 1.5, d * r.uniform(0.85, 1.1), hh), mat, r.randrange(9999), cuts=15,
                            depth=(0.76, 0.94), bevel=0.12, up_bias=0.0,
                            loc=(x, r.uniform(-0.4, 0.4), -hh), rot=(0, 0, r.uniform(-14, 14))))
    # stacked slabs and shoulders stepping outward down the face
    for i in range(steps):
        t = (i + r.random() * 0.7) / steps
        s = (r.uniform(1.9, 3.6), r.uniform(1.4, 2.4), r.uniform(1.4, 4.2) * (1 + t * 0.5))
        parts.append(chisel(s, mat, r.randrange(9999), cuts=14, depth=(0.72, 0.93), bevel=0.09,
                            loc=(r.uniform(-w / 2, w / 2) * 0.9, -d * 0.42 - t * 0.8 + r.uniform(-0.25, 0.25), -0.6 - t * h * 0.85 - s[2]),
                            rot=(r.uniform(-7, 7), r.uniform(-7, 7), r.uniform(-25, 25))))
    return parts


def build():
    reset()
    base = dict(dark="#6a4c50", mid="#a47d6e", light="#d0a385", edge="#efcda6", cavity="#38202f",
                wear=0.75, bump=0.45, rough=0.9, streak=(1.0, 1.0, 0.45), cracks=0.6)
    paint("cliff", top="#a55d2a", wear_r=0.14, ao_dist=1.6, scale=0.55, **base)
    objs = []
    for i, (w, h, d, s) in enumerate([(5.0, 13, 3.4, 6), (5.6, 15, 3.8, 8), (4.6, 12, 3.2, 6)]):
        objs.append(group(f"cliff{i}", column(500 + i, w, h, d, s), (i * 10 - 14, 0, 15)))
    # free standing spire: stacked boulders narrowing upward (origin at the top of its base)
    for k in range(2):
        r = random.Random(700 + k)
        parts, z = [], -14
        w = 5.0
        while z < 5 + k * 3:
            hh = r.uniform(3.6, 6.4)
            parts.append(chisel((w, w * 0.85, hh), "cliff", r.randrange(9999), 16, (0.72, 0.93), 0.13,
                                loc=(r.uniform(-0.5, 0.5), r.uniform(-0.4, 0.4), z), rot=(0, 0, r.uniform(0, 90))))
            for _ in range(2):
                q = r.uniform(1.4, 2.4)
                a = r.uniform(0, TAU)
                parts.append(chisel((q, q, q * 1.2), "cliff", r.randrange(9999), 14, (0.72, 0.93), 0.09,
                                    loc=(math.cos(a) * w * 0.42, math.sin(a) * w * 0.42, z + r.uniform(0, hh * 0.5))))
            z += hh * 0.82
            w *= 0.86
        objs.append(group(f"spire{k}", parts, (16 + k * 11, 0, 15)))
    return objs


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    if prev:
        preview("cliffs", o, prev, cam=(6, -62, 34), look=(6, 0, 10), fov=42, res=(960, 540), spp=8)
    else:
        bake("cliffs", o, 2048, spp=4, draft=draft)
