"""The orchard before the Amber Cliffs: planted apple trees, and what the pickers put down when their light went out.
Leaves hang on the pads in src/maps/autumn/orchard.json, as with trees.py; the fruit is part of the wood, so it sits where the leaves end."""
import json
import random

from kit import *

# pads: x, y, z, horizontal radius, vertical radius (Blender axes). Low and wide, the way a tree is pruned so that people can reach the fruit.
TREES = {
    "appleA": dict(h=1.35, r=0.27, lean=(0.12, 0.06), seed=3, pads=[
        (0.15, 1.15, 2.75, 1.0, 0.72), (-1.2, 0.35, 2.6, 0.98, 0.7), (1.25, 0.2, 2.65, 1.0, 0.7), (-0.75, -1.0, 2.3, 0.9, 0.62), (0.8, -1.05, 2.35, 0.92, 0.62), (0.05, 0.1, 3.15, 0.85, 0.55)]),
    "appleB": dict(h=1.2, r=0.24, lean=(-0.14, 0.05), seed=8, pads=[
        (-0.3, 0.95, 2.6, 0.98, 0.7), (1.05, 0.5, 2.4, 0.9, 0.62), (-1.15, -0.25, 2.35, 0.9, 0.62), (0.35, -1.0, 2.15, 0.88, 0.58), (0.0, 0.0, 2.95, 0.78, 0.5)]),
    # the oldest one leans to the east and would lie down without the pole under it
    "appleOld": dict(h=2.0, r=0.5, lean=(1.15, 0.1), seed=5, pads=[
        (1.2, 1.7, 3.7, 1.3, 0.85), (2.9, 0.7, 3.3, 1.35, 0.85), (3.3, -0.9, 2.9, 1.1, 0.72), (-0.5, 1.0, 3.7, 1.15, 0.78), (0.0, -0.9, 3.3, 1.1, 0.72), (1.6, -1.5, 2.8, 1.05, 0.66), (1.3, 0.2, 4.25, 1.1, 0.66)]),
}
APPLE = [(0.012, -0.075), (0.07, -0.085), (0.105, -0.03), (0.105, 0.03), (0.068, 0.082), (0.012, 0.06)]


def apple(p, s=1.0, mat="apple", r=random, sides=7):
    return lathe([(a * s, b * s) for a, b in APPLE], mat, sides, loc=p, rot=(r.uniform(-35, 35), r.uniform(-35, 35), r.uniform(0, 360)))


def tree(h, r, lean, seed, pads, fruit=7):
    rnd = random.Random(seed)
    top = Vector((lean[0], lean[1], h))
    pts = [Vector((0, 0, -0.4)), Vector((0, 0, 0.2)), Vector((lean[0] * 0.25, lean[1] - 0.05, h * 0.5)), top]
    parts = [tube(pts, [r * 1.7, r * 1.25, r * 0.95, r * 0.8], "bark", sides=14, ridges=4, ridge=0.13, twist=0.35, subdiv=5, wobble=0.3, seed=seed)]
    for k in range(5):
        a = TAU * k / 5 + rnd.uniform(-0.3, 0.3)
        d, L = Vector((math.cos(a), math.sin(a), 0)), r * rnd.uniform(2.4, 3.6)
        parts.append(tube([d * r * 0.4 + Vector((0, 0, r * 1.2)), d * r * 1.3 + Vector((0, 0, r * 0.4)), d * L + Vector((0, 0, -0.22))], [r * 0.45, r * 0.36, r * 0.08], "bark", sides=8, ridges=3, ridge=0.1, subdiv=4, wobble=0.2, seed=seed + k))
    # a pruned knuckle where the boughs part
    parts.append(chisel((r * 2.3, r * 2.2, r * 1.6), "bark", seed, 16, (0.75, 0.95), bevel=0.04, loc=(top.x, top.y, h - r * 0.7)))
    for i, (x, y, z, pr, ph) in enumerate(pads):
        end = Vector((x, y, z - ph * 0.15))
        run = end - top
        elbow = top + Vector((run.x * 0.6, run.y * 0.6, run.z * 0.28))
        rr = r * 0.5
        parts.append(tube([top - Vector((0, 0, r * 0.4)), elbow, end], [rr, rr * 0.72, rr * 0.25], "bark", sides=8, ridges=3, ridge=0.12, twist=0.4, subdiv=5, wobble=0.25, seed=seed + 20 + i))
        for k in range(fruit):  # round the shoulder and under the skirt, where the high camera sees them
            a, up = TAU * (k + rnd.uniform(-0.3, 0.3)) / fruit, rnd.uniform(-0.25, 0.75)
            q = math.sqrt(1 - up * up) * pr * 1.0
            parts.append(apple((x + math.cos(a) * q, y + math.sin(a) * q, z + up * ph * 1.02), rnd.uniform(0.95, 1.25), r=rnd))
    return parts


def ladder(a, b, w=0.44, steps=8):
    """Two poles and rungs from a to b, closing towards the top as pickers' ladders do."""
    a, b = Vector(a), Vector(b)
    run = b - a
    side = Vector((-run.y, run.x, 0)).normalized()
    out = [tube([a + side * s * w * 0.62, b + side * s * w * 0.34], [0.05, 0.04], "pole", sides=8, wobble=0.12, seed=s + 4) for s in (-1, 1)]
    for k in range(steps):
        t = (k + 0.7) / (steps + 0.2)
        c, half = a + run * t, side * w * (0.62 - 0.28 * t)
        out.append(tube([c - half * 1.12, c + half * 1.12], 0.027, "pole", sides=6, subdiv=1))
    return out


def old():
    out = tree(fruit=9, **TREES["appleOld"])
    # the forked pole under the heavy bough, its foot on a flat stone
    foot, fork = Vector((3.0, -0.5, 0)), Vector((2.35, 0.05, 2.15))
    out.append(tube([foot, foot.lerp(fork, 0.5) + Vector((0.03, 0.04, 0)), fork], [0.1, 0.085, 0.08], "pole", sides=9, wobble=0.2, seed=2))
    out += [tube([fork - Vector((0, 0, 0.08)), fork + Vector((s * 0.12, 0.05 * s, 0.16)), fork + Vector((s * 0.17, 0.1 * s, 0.42))], [0.075, 0.06, 0.035], "pole", sides=8, seed=s + 9) for s in (-1, 1)]
    out.append(chisel((0.55, 0.5, 0.16), "stone", 4, 9, bevel=0.03, loc=(3.0, -0.5, 0)))
    out += [box((0.24, 0.24, 0.07), "cloth", 0.02, 2, loc=(2.36, 0.06, 2.24), rot=(0, 0, 20))]  # a rag, so the bark isn't chafed
    out += ladder((0.1, -3.5, 0), (0.45, -1.2, 3.3), w=0.52, steps=9)
    return out


def weave(r0, r1, h, rows=5):
    out = [cyl(r0, 0.03, "straw", 16, 0)]
    for k in range(rows):
        a = r0 + (r1 - r0) * k / (rows - 1)
        out.append(arc(a, a + 0.03, h * k / rows, h * (k + 1) / rows + 0.004, 0, 360, "straw" if k != rows - 2 else "band", 18, 0, 0.012))
    out.append(arc(r1 - 0.012, r1 + 0.05, h, h + 0.04, 0, 360, "straw", 18, 0, 0.016))
    return out


def pile(r, x, y, z, w, n, up=0.07):
    out = []
    for k in range(n):
        q, a = w * math.sqrt((k + 0.4) / n), k * 2.4
        out.append(apple((x + math.cos(a) * q, y + math.sin(a) * q, z + up * (1 - q / w)), r.uniform(0.9, 1.12), r=r))
    return out


def basket(full=True):
    r = random.Random(7)
    out = weave(0.24, 0.32, 0.34)
    out.append(tube([(-0.33, 0, 0.32), (-0.27, 0, 0.6), (0, 0, 0.72), (0.27, 0, 0.6), (0.33, 0, 0.32)], 0.024, "straw", 8))
    return out + (pile(r, 0, 0, 0.33, 0.27, 14) if full else [])


def upset():
    """Knocked over by somebody who didn't stop."""
    out = [xf(o, (0, 0, 0.3), (0, 97, 0)) for o in basket(False)]
    r = random.Random(12)
    for x, y, z in ((0.32, 0.05, 0.2), (0.36, -0.12, 0.13), (0.42, 0.16, 0.1), (0.5, 0.0, 0.1), (0.56, -0.2, 0.09), (0.68, 0.12, 0.09), (0.74, -0.06, 0.09), (0.47, 0.3, 0.09), (0.92, 0.02, 0.09)):
        out.append(apple((x, y, z), r.uniform(0.9, 1.1), r=r))
    return out


def cart():
    """A two-wheeled apple cart, tipped on its handles with its load slid to the front."""
    out, r = [], random.Random(3)
    body = [box((0.23, 1.7, 0.05), "wood", 0.015, loc=(-0.48 + 0.24 * k, 0, 0.55)) for k in range(5)]
    for s in (-1, 1):
        body += [box((0.05, 1.75, 0.17), "wood", 0.015, loc=(s * 0.6, 0, 0.58 + 0.19 * k), rot=(0, s * 6, 0)) for k in range(2)]
        body += [box((0.07, 0.07, 0.5), "wood", 0.015, loc=(s * 0.62, y, 0.52)) for y in (-0.75, 0, 0.75)]
        body.append(tube([(s * 0.5, 0.7, 0.5), (s * 0.5, -1.1, 0.5), (s * 0.42, -2.05, 0.62)], [0.05, 0.05, 0.035], "wood", 8, subdiv=3))
        c = (s * 0.76, 0.1, 0.5)
        body.append(xf(arc(0.42, 0.5, -0.04, 0.04, 0, 360, "wood", 22, 0, 0.012), c, (0, 90, 0)))
        body.append(xf(arc(0.495, 0.515, -0.043, 0.043, 0, 360, "iron", 22, 0, 0.004), c, (0, 90, 0)))
        body.append(xf(cyl(0.09, 0.17, "wood", 12, 0.018, loc=(0, 0, -0.085)), c, (0, 90, 0)))
        body += [xf(box((0.045, 0.045, 0.4), "wood", 0.008, 1, loc=(0, 0, 0.06)), c, (k * 45, 0, 0)) for k in range(8)]
    body.append(xf(cyl(0.035, 1.62, "iron", 8, 0, loc=(0, 0, -0.81)), (0, 0.1, 0.5), (0, 90, 0)))
    body += [box((1.2, 0.05, 0.17), "wood", 0.015, loc=(0, y, 0.58 + 0.19 * k)) for y in (0.86,) for k in range(2)]
    for k in range(34):  # the load, heaped where it slid
        body.append(apple((r.uniform(-0.48, 0.48), r.uniform(-0.8, -0.1), 0.66 + 0.1 * (k % 3) * r.uniform(0.4, 1)), r.uniform(0.95, 1.12), r=r))
    body.append(box((0.8, 0.6, 0.035), "cloth", 0.014, 2, loc=(0.1, 0.45, 0.62), rot=(4, 3, 12)))
    # tipped forward until the handles rest on the ground
    out += [xf(o, (0, 0, -0.02), (15, 0, 0)) for o in body]
    for x, y in ((0.3, -1.5), (-0.25, -1.75), (0.05, -2.1), (0.62, -1.9), (-0.55, -1.35)):
        out.append(apple((x, y, 0.09), r.uniform(0.95, 1.1), r=r))
    return out


def jacket():
    """A work jacket thrown over a fence rail, both sleeves hanging. Lying flat it can't be taken for somebody standing there."""
    out = [tube([(x, 0, -0.2), (x + 0.02, 0, 0.45), (x, 0.01, 1.0)], [0.085, 0.08, 0.07], "pole", 9, wobble=0.2, seed=6 + int(x)) for x in (-1.15, 1.15)]
    out += [tube([(-1.45, -0.09, z), (0, -0.1, z - 0.05), (1.45, -0.08, z + 0.02)], [0.05, 0.055, 0.045], "pole", 8, wobble=0.15, seed=int(z * 9)) for z in (0.45, 0.84)]
    # one cloth over the rail: down the front, across, down the back
    prof = [(-0.24, 0.3), (-0.21, 0.62), (-0.165, 0.86), (-0.1, 0.9), (-0.03, 0.86), (0.0, 0.62), (0.02, 0.4)]
    for a, b in zip(prof, prof[1:]):
        run, up = b[0] - a[0], b[1] - a[1]
        out.append(box((0.74, math.hypot(run, up) + 0.03, 0.045), "jacket", 0.016, 2, loc=(-0.1, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.02), rot=(math.degrees(math.atan2(up, run)), 0, 2)))
    out += [tube([(-0.1 + s * 0.36, -0.12, 0.88), (-0.1 + s * 0.46, -0.21, 0.66), (-0.1 + s * 0.43, -0.22, 0.34)], [0.1, 0.085, 0.075], "jacket", 9) for s in (-1, 1)]
    out += [cyl(0.075, 0.05, "cloth", 10, 0.01, loc=(-0.1 + s * 0.43, -0.22, 0.29)) for s in (-1, 1)]
    out.append(box((0.3, 0.12, 0.05), "cloth", 0.02, 2, loc=(-0.1, -0.11, 0.925), rot=(0, 0, 2)))
    return out


def bitten():
    """One apple with a bite out of it. Nobody puts one down half eaten."""
    a = lathe([(x * 1.25, y * 1.25) for x, y in APPLE], "apple", 14, loc=(0, 0, 0.1))
    return [a, lathe([(0.004, -0.06), (0.05, -0.045), (0.066, 0), (0.05, 0.045), (0.004, 0.06)], "flesh", 10, loc=(0.085, -0.05, 0.13)), tube([(0, 0, 0.17), (0.02, 0.01, 0.25)], 0.009, "bark", 5, subdiv=2)]


def farlamp():
    """Hearthwick's great lamp and a few roofs on their rock, for the mist far away. Shapes only."""
    # a tall open lantern: post, floor, four corner posts round the dark flame, a stepped roof
    out = [lathe([(1.7, 0), (1.6, 0.5), (0.6, 0.8), (0.5, 5.2), (1.3, 5.7), (1.9, 5.9), (1.9, 6.2), (0.02, 6.2)], "dark", 6), lathe([(0.02, 6.2), (0.5, 6.3), (0.62, 7.4), (0.2, 8.6), (0.02, 8.7)], "dark", 8)]
    out += [box((0.24, 0.24, 3), "dark", 0.03, 1, loc=(1.5 * math.cos(TAU * k / 6), 1.5 * math.sin(TAU * k / 6), 6.1)) for k in range(6)]
    out.append(lathe([(0.3, 9.0), (2.5, 8.9), (2.3, 9.3), (1.3, 10.3), (1.35, 10.5), (0.4, 11.8), (0.12, 12.1), (0.1, 13.4), (0.01, 13.5)], "dark", 6))
    for x, y, r, h in ((-3.6, 0.6, 1.7, 2.9), (3.5, 1.0, 1.9, 3.3), (-1.7, 3.2, 1.8, 3.3), (1.8, -2.9, 1.3, 2.0), (-2.6, -2.7, 1.2, 1.8)):
        out.append(lathe([(r, -0.6), (r * 1.04, h * 0.25), (r * 0.86, h * 0.62), (r * 0.42, h * 0.92), (0.05, h)], "dark", 12, loc=(x, y, 0)))
    out += [chisel((11.5, 9.5, 5), "dark", 21, 22, (0.72, 0.95), bevel=0.2, loc=(0, 0, -2.7)), chisel((8.5, 7.5, 9), "dark", 33, 22, (0.7, 0.93), bevel=0.2, loc=(0.8, 0.4, -8)), chisel((6, 5.5, 16), "dark", 40, 22, (0.7, 0.93), bevel=0.2, loc=(0.2, 0.6, -17))]
    return [xf(o, scale=0.12) for o in out]  # small here, so it takes little of the picture; the map makes it large


PARTS = {"appleA": (lambda: tree(**TREES["appleA"]), (-9, 0)), "appleB": (lambda: tree(**TREES["appleB"]), (-4, 0)), "appleOld": (old, (2, 0)), "cart": (cart, (9, 0)), "basket": (basket, (-9, -5)), "upset": (upset, (-7, -5)),
         "jacket": (jacket, (-5, -5)), "bitten": (bitten, (-3.8, -5)), "apple": (lambda: [apple((0, 0, 0.09), 1.15, r=random.Random(1), sides=10)], (-3, -5)), "farlamp": (farlamp, (6, -5))}


def build():
    reset()
    paint("bark", dark="#4a3c38", mid="#75604f", light="#a08a70", edge="#cbb490", cavity="#241a20", top="#7d7448", wear=0.6, wear_r=0.03, bump=0.7, ao_dist=0.35, scale=2.2, streak=(1, 1, 0.25), rough=0.92, lichen=0.35, lichen_col="#b9b886")
    paint("apple", dark="#8e1f16", mid="#c22e1c", light="#e5572e", edge="#ffb060", cavity="#5a1414", wear=0.25, wear_r=0.02, bump=0.04, ao_dist=0.1, scale=3, island=0.45, rough=0.42)
    paint("flesh", dark="#e0c48a", mid="#f4e2b0", light="#fff6d8", wear=0, bump=0.1, ao_dist=0.05)
    paint("pole", dark="#6a5342", mid="#9a7f62", light="#c6ab84", edge="#ecd6a8", cavity="#33241f", wear=0.7, wear_r=0.014, bump=0.35, ao_dist=0.2, streak=(1.4, 1.4, 0.4), strokes=0.5, island=0.25)
    paint("wood", dark="#4d3830", mid="#80604a", light="#ad8a66", edge="#dcbf90", cavity="#26181c", wear=0.8, wear_r=0.016, bump=0.35, ao_dist=0.25, streak=(1.2, 1.2, 1.2), strokes=0.8, island=0.3)
    paint("iron", dark="#2a2830", mid="#45434c", light="#6c6a70", edge="#a8a4a0", rough=0.5, metal=0.7, wear=0.6, wear_r=0.01)
    paint("straw", dark="#7a5a2c", mid="#b08a48", light="#dcbc78", edge="#f4dea0", cavity="#38241a", wear=0.4, wear_r=0.01, bump=0.8, scale=4, ao_dist=0.1, streak=(1, 1, 5), island=0.25)
    paint("band", dark="#2e5a5c", mid="#4a8480", light="#84b4a4", edge="#cfe0c0", wear=0.4, wear_r=0.01, bump=0.8, scale=4, ao_dist=0.1, streak=(1, 1, 5))
    paint("cloth", dark="#a08c68", mid="#d0bd94", light="#eee2c0", wear=0.2, bump=0.3, scale=2, ao_dist=0.2, calm=0.4)
    paint("jacket", dark="#2c4e58", mid="#44747a", light="#7aa8a0", edge="#c4d8c0", cavity="#1a2430", wear=0.35, wear_r=0.014, bump=0.35, scale=2, ao_dist=0.2, calm=0.3)
    paint("stone", dark="#625a5e", mid="#8d8480", light="#b8ac9c", edge="#e0d2bc", cavity="#26202c", wear=0.8, wear_r=0.03, bump=0.5, ao_dist=0.4)
    paint("dark", dark="#4a3c4c", mid="#5c4a58", light="#7a6470", edge="#9a8288", wear=0.5, wear_r=0.12, bump=0.3, ao_dist=2, scale=0.4)
    return [group(n, make(), (*at, 0)) for n, (make, at) in PARTS.items()]


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    if prev:
        preview("orchard", o, prev, cam=(0, -22, 13), look=(0, 0, 1.2), fov=52, res=(1280, 720), spp=12)
    else:
        bake("orchard", o, 1024, spp=8, draft=draft)
        json.dump({n: [[x, z, -y, pr, ph] for x, y, z, pr, ph in t["pads"]] for n, t in TREES.items()}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../src/maps/autumn/orchard.json"), "w"))
