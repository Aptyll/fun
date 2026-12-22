"""Twisted trunks. Canopy pads are exported as JSON so the leaf builder can hang foliage on them."""
import json
import random

from kit import *

# pads: x, y, z, horizontal radius, vertical radius (Blender axes)
TREES = {
    "treeA": dict(h=4.4, r=0.62, lean=(0.5, -0.3), seed=1, pads=[
        (0.3, 0.2, 6.6, 2.1, 1.25), (-2.2, 0.1, 5.5, 1.75, 1.05), (2.5, 0.3, 5.6, 1.8, 1.05), (0.4, -2.2, 4.9, 1.7, 0.95),
        (-1.5, -1.9, 4.5, 1.35, 0.8), (2.3, -1.7, 4.4, 1.35, 0.8), (-0.4, 2.1, 5.6, 1.7, 1.0), (3.6, -0.6, 4.6, 1.1, 0.7), (-3.3, -0.8, 4.4, 1.1, 0.7)]),
    "treeB": dict(h=3.4, r=0.45, lean=(-0.6, -0.2), seed=2, pads=[
        (-0.7, 0, 5.1, 1.75, 1.05), (1.1, 0.3, 4.4, 1.45, 0.9), (-2.2, -0.5, 3.9, 1.3, 0.8), (0.1, -1.6, 3.8, 1.35, 0.8),
        (-0.8, 1.5, 4.2, 1.3, 0.8), (1.9, -0.9, 3.5, 0.95, 0.6)]),
    "treeC": dict(h=2.4, r=0.3, lean=(0.3, 0.1), seed=3, pads=[
        (0.3, 0, 3.6, 1.35, 0.95), (-0.9, -0.4, 2.8, 1.0, 0.65), (1.3, -0.3, 2.9, 1.0, 0.65), (0.2, 0.9, 2.9, 0.95, 0.6)]),
}


def tree(name, h, r, lean, seed, pads):
    rnd = random.Random(seed)
    top = Vector((lean[0], lean[1], h))
    pts = [Vector((0, 0, -0.5)), Vector((0, 0, 0.35)), Vector((-lean[0] * 0.5, 0.12, h * 0.36)), Vector((lean[0] * 0.3, -0.1, h * 0.7)), top]
    parts = [tube(pts, [r * 1.9, r * 1.2, r * 0.86, r * 0.74, r * 0.5], "bark", sides=16, ridges=5, ridge=0.16, twist=0.42, subdiv=5, wobble=0.25, seed=seed)]
    for k in range(7):
        a = TAU * k / 7 + rnd.uniform(-0.3, 0.3)
        L = r * rnd.uniform(3.0, 5.0)
        d = Vector((math.cos(a), math.sin(a), 0))
        s = Vector((-d.y, d.x, 0)) * rnd.uniform(-0.5, 0.5) * L * 0.4
        parts.append(tube([d * r * 0.35 + Vector((0, 0, r * 1.7)), d * r * 1.35 + Vector((0, 0, r * 0.6)), d * L * 0.6 + s + Vector((0, 0, r * 0.12)), d * L + s * 1.8 + Vector((0, 0, -0.3))],
                          [r * 0.46, r * 0.42, r * 0.24, r * 0.08], "bark", sides=9, ridges=3, ridge=0.12, twist=0.3, subdiv=4, wobble=0.2, seed=seed + k))
    for i, (x, y, z, pr, ph) in enumerate(pads):
        end = Vector((x, y, z - ph * 0.15))
        t = rnd.uniform(0.62, 0.98)
        start = pts[3].lerp(top, (t - 0.62) / 0.36)
        mid = start.lerp(end, 0.5) + Vector((rnd.uniform(-0.25, 0.25), rnd.uniform(-0.25, 0.25), -0.18 * (end - start).length))
        rr = r * (0.42 if i < 5 else 0.28)
        parts.append(tube([start, mid, end], [rr, rr * 0.68, rr * 0.2], "bark", sides=8, ridges=3, ridge=0.12, twist=0.5, subdiv=5, wobble=0.2, seed=seed + 20 + i))
    return parts


def build():
    reset()
    paint("bark", dark="#3f2a2b", mid="#6b4a40", light="#96705a", edge="#c49a76", cavity="#22131d", top="#7a4a2a",
          wear=0.6, wear_r=0.05, bump=0.7, ao_dist=0.5, scale=1.6, streak=(1, 1, 0.22), rough=0.92)
    return [group(n, tree(n, **t), (i * 9 - 9, 0, 0)) for i, (n, t) in enumerate(TREES.items())]


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    if prev:
        preview("trees", o, prev, cam=(0, -30, 16), look=(0, 0, 2.5), fov=40, res=(960, 540), spp=8)
    else:
        bake("trees", o, 1024, spp=8, draft=draft)
        # three.js axes: x, up, -y
        js = {n: [[x, z, -y, pr, ph] for x, y, z, pr, ph in t["pads"]] for n, t in TREES.items()}
        json.dump(js, open(os.path.join(OUT, "trees.json"), "w"))
