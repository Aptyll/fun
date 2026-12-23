"""Twisted trunks. Canopy pads are exported as JSON so the leaf builder can hang foliage on them."""
import json
import random

from kit import *

# pads: x, y, z, horizontal radius, vertical radius (Blender axes)
# They ring an open middle, so the high camera looks down onto the boughs and sees dark gaps between clumps.
TREES = {
    "treeA": dict(h=3.5, r=0.62, lean=(0.35, -0.2), seed=1, pads=[
        (0.5, 2.5, 6.0, 1.98, 1.24), (-2.3, 1.3, 5.7, 1.81, 1.13), (2.9, 0.8, 5.5, 1.86, 1.13), (-2.7, -1.3, 4.8, 1.64, 1.03),
        (-0.4, -2.8, 4.4, 1.58, 0.97), (2.2, -2.1, 4.7, 1.75, 1.03), (-0.9, 0.5, 6.5, 1.24, 0.81), (3.9, -0.9, 4.3, 1.07, 0.7)]),
    "treeB": dict(h=2.7, r=0.45, lean=(-0.3, -0.15), seed=2, pads=[
        (-0.4, 1.4, 5.0, 1.53, 1.03), (1.5, 0.5, 4.6, 1.36, 0.92), (-1.9, -0.1, 4.3, 1.36, 0.92), (-0.6, -1.8, 3.7, 1.3, 0.81),
        (1.3, -1.3, 3.8, 1.19, 0.76), (-2.0, 1.5, 4.0, 0.96, 0.65)]),
    "treeC": dict(h=1.9, r=0.3, lean=(0.2, 0.1), seed=3, pads=[
        (0.2, 0.7, 3.5, 1.19, 0.92), (-0.9, -0.4, 2.8, 1.02, 0.7), (1.1, -0.2, 3.0, 1.02, 0.7), (0.2, -1.1, 2.4, 0.85, 0.54)]),
}


def tree(name, h, r, lean, seed, pads):
    rnd = random.Random(seed)
    top = Vector((lean[0], lean[1], h))
    pts = [Vector((0, 0, -0.5)), Vector((0, 0, 0.35)), Vector((-lean[0] * 0.5, 0.12, h * 0.36)), Vector((lean[0] * 0.3, -0.1, h * 0.7)), top]
    parts = [tube(pts, [r * 1.9, r * 1.2, r * 0.86, r * 0.8, r * 0.62], "bark", sides=16, ridges=5, ridge=0.16, twist=0.42, subdiv=5, wobble=0.25, seed=seed)]
    for k in range(7):
        a = TAU * k / 7 + rnd.uniform(-0.3, 0.3)
        L = r * rnd.uniform(3.0, 5.0)
        d = Vector((math.cos(a), math.sin(a), 0))
        s = Vector((-d.y, d.x, 0)) * rnd.uniform(-0.5, 0.5) * L * 0.4
        parts.append(tube([d * r * 0.35 + Vector((0, 0, r * 1.7)), d * r * 1.35 + Vector((0, 0, r * 0.6)), d * L * 0.6 + s + Vector((0, 0, r * 0.12)), d * L + s * 1.8 + Vector((0, 0, -0.3))],
                          [r * 0.46, r * 0.42, r * 0.24, r * 0.08], "bark", sides=9, ridges=3, ridge=0.12, twist=0.3, subdiv=4, wobble=0.2, seed=seed + k))
    biggest = max(p[3] for p in pads)
    for i, (x, y, z, pr, ph) in enumerate(pads):
        end = Vector((x, y, z - ph * 0.1))
        start = pts[3].lerp(top, rnd.uniform(0.35, 0.95))
        run = end - start
        side = Vector((-run.y, run.x, 0)).normalized() * rnd.uniform(-0.3, 0.3)
        # boughs sweep outward first, then lift into their clump
        elbow = start + Vector((run.x * 0.5, run.y * 0.5, run.z * 0.3)) + side
        rr = r * (0.34 + 0.2 * pr / biggest)
        parts.append(tube([start, elbow, end], [rr, rr * 0.7, rr * 0.22], "bark", sides=9, ridges=3, ridge=0.14, twist=0.5, subdiv=5, wobble=0.25, seed=seed + 20 + i))
        # forks reach under the leaves and show through the gaps
        for f in (-1, 1):
            a = math.atan2(run.y, run.x) + f * rnd.uniform(0.7, 1.2)
            tip = end + Vector((math.cos(a) * pr * 0.75, math.sin(a) * pr * 0.75, ph * rnd.uniform(-0.05, 0.25)))
            root = elbow.lerp(end, rnd.uniform(0.15, 0.5))
            parts.append(tube([root, root.lerp(tip, 0.55) + Vector((0, 0, -0.08)), tip], [rr * 0.42, rr * 0.28, rr * 0.08], "bark", sides=6, subdiv=3, wobble=0.2, seed=seed + 40 + i * 2 + f))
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
