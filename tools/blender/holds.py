"""The homes of Hearthwick, called holds. Each is two hoods of straw rope on either side of an open way for the lamp's light,
like two hands cupped around a flame. At the end of the way stands the homemark: a slice of a great maple with the family's
sign cut through it and filled with amber. How people live and why it is built this way: docs/HOLDS.md.

Front (-Y here, +Z in the game) faces the great lamp. The origin is on the ground in the middle of the way.
Every home is a kit of its own, `hold_loaf` and so on: a baked mesh, its door, and its straw, which wears the one repeating
texture in the kit `rope`, with shade painted per corner.
Usage: python3 tools/blender/holds.py [loaf|site ...] [--draft] [--preview=game,far,side,in,back,south,yard]   (add :lamp to a view for the great lamp's light)
"""
import json
import math
import os
import random
import subprocess
import sys
import tempfile

import kit
from kit import *
from holdkit import *


def loaf_home():
    """Nell's home and bakery. The warm hand is her open kitchen, the quiet hand is where she sleeps."""
    warm = Hand(1, 2.5, 2.9, 36, 3.0, 2.75, 3.25, 1.05, 1.9, 87, skew=0.25, fingers=4, each=3, seed=3, panes=((-0.42, 0.5, 0.26, 0.085),))
    quiet = Hand(-1, 2.5, 2.7, 27, 2.35, 2.05, 2.3, 0.95, 1.3, 78, skew=0.2, foot=0.40, fingers=3, each=3, seed=8, panes=((-0.30, 1 / 3, 0.30, 0.10),))
    p = []
    for h in (warm, quiet):
        hood(h)
        lip(h, 0.115 if h is warm else 0.10)
        p += plinth(h, h.seed)
        p.append(shell(h))
        p += boards(h, 0.02)
        for q in h.panes:
            p += window(h, q[0], q[1], 0.17 * h.r0 + 0.04, 0.27 * h.r0 + 0.06, -1)
    p += ribs(warm, (-1.05, -0.62, -0.18, 0.26, 0.70, 1.10))
    p += ribs(quiet, (-0.95, -0.42, 0.12, 0.66), tips=0.5, r=0.065)

    # ---- the board
    bp, amber, m = slab("board", "loaf", 3.15, 1.98, seed=2)
    p += grip(warm, m, 1.42, 1) + grip(quiet, m, 1.42, -1)

    # ---- warm hand: posts and a bowed beam carry the rolled mats that close it at night
    W, F = warm, warm.foot
    post = lambda y, r, tall, s: log([W.at(0.10, y, 0.02), W.at(0.06, y, 1.2), W.at(0.10, y, tall)], [r * 1.15, r, r * 0.95], seed=s)
    p += [post(-2.93, 0.17, 2.9, 1), post(0.15, 0.12, 2.72, 2), post(1.45, 0.11, 2.62, 3)]
    p.append(log([W.at(0.08, -3.05, 2.62), W.at(0.02, -1.5, 2.80), W.at(0.02, 0.2, 2.82), W.at(0.06, 1.6, 2.72), W.at(0.16, 2.95, 2.45)], [0.12, 0.13, 0.13, 0.12, 0.10], sides=8, seed=6))
    for y in (-2.93, 0.15, 1.45):
        p.append(lashing(W.at(0.06, y, 2.62 if y < -1 else 2.68), (0, 0, 1), 0.15 if y < -1 else 0.13, turns=5))
    # straw mats rolled up under the beam; let down they close the kitchen for the night
    for y0, y1 in ((-2.72, 0.02), (0.30, 1.34)):
        rope([W.at(0.0, y0 + (y1 - y0) * i / 12, 2.58 - 0.02 * math.sin(i * 1.3)) for i in range(13)], [Vector((0, 0, 1))] * 13, [0.125] * 13, lambda u, i: (0.92, 0.78, 0.58), 0.2, sides=8, spread=180, tips=(True, True))
        for f in (0.15, 0.85):
            p.append(lashing(W.at(0.0, y0 + (y1 - y0) * f, 2.63), W.at(0, 1) - W.at(0, 0), 0.15, turns=2))
    # counter on a low wall, open entry, then a wall that shields the oven
    n = 5
    for i in range(n):
        y0 = -2.78 + i * 2.8 / n
        for row in range(2):
            s = chisel((2.8 / n * (1.02 if row else 0.98), 0.34, 0.30), "stone", 300 + i * 2 + row, cuts=4, depth=(0.88, 0.98), bevel=0.035)
            s.data.transform(W.m @ Matrix.Translation((0.12, y0 + 0.28 + (0.12 if row else 0), 0.10 + row * 0.29 + 0.02)) @ Matrix.Rotation(HALF, 4, "Z"))
            if W.side < 0:
                s.data.flip_normals()
            p.append(s)
    for k in range(2):
        o = b((3.0, 0.30, 0.10), "plank", (0, (k - 0.5) * 0.31, 0), bevel=0.03, seg=2)
        o.data.transform(W.m @ Matrix.Translation((0.06, -1.42, 0.78)) @ Matrix.Rotation(HALF, 4, "Z"))
        p.append(o)
    rows = [[W.at(0.14, y, z) for y in (1.45, 1.85, 2.3, 2.85)] for z in (0.3, 0.9, 1.5, 2.1, 2.6)]
    s = sheet(rows, "lime")
    p.append(s)
    rows = [[W.at(0.30, y, z) for y in (1.45, 1.85, 2.3, 2.85)] for z in (0.3, 0.9, 1.5, 2.1, 2.6)]
    s2 = sheet(rows, "lime")
    for q, dx in ((s, -1), (s2, 1)):
        if sum(f.normal.dot(W.m.to_3x3() @ Vector((dx, 0, 0))) for f in q.data.polygons) < 0:
            q.data.flip_normals()
    p.append(s2)
    p += W.put([chisel((1.35, 0.55, 0.22), "stone", 77, cuts=5, depth=(0.86, 0.97), bevel=0.05)], -0.30, 0.8)  # step
    # oven, its pipe from an old machine
    p += W.put(oven(), 1.62, 1.22, F - 0.10, 24)
    top = W.on(0.36, 0.60, 0.0)
    base = W.at(1.70, 1.30, 1.9)
    tip = Vector((top.x + 0.10, top.y + 0.1, 5.15))
    p.append(tube([base, base.lerp(top, 0.6), Vector((tip.x, tip.y, top.z + 0.35)), tip], [0.20, 0.19, 0.19, 0.19], "red", sides=12, subdiv=5))
    for z in (top.z + 0.42, tip.z - 0.12):
        p.append(cyl(0.27, 0.10, "red", 12, 0.02, 1, loc=(tip.x, tip.y, z)))
    for k in range(6):
        a = TAU * k / 6
        p.append(cyl(0.032, 0.14, "iron", 6, 0.006, 1, loc=(tip.x + 0.225 * math.cos(a), tip.y + 0.225 * math.sin(a), top.z + 0.40)))
    for k in range(4):
        a = TAU * k / 4 + 0.4
        p.append(b((0.05, 0.03, 0.26), "iron", (tip.x + 0.19 * math.cos(a), tip.y + 0.19 * math.sin(a), tip.z - 0.04), (0, 0, math.degrees(a)), bevel=0.008))
    p.append(lathe([(0.36, 0), (0.33, 0.05), (0.12, 0.19), (0.05, 0.28), (0.02, 0.30)], "red", sides=14, loc=(tip.x, tip.y, tip.z + 0.2)))
    # table with the morning's dough
    p += W.put(table(), 1.42, -1.05, F - 0.06, 90)
    T = F - 0.06 + 0.86
    for i, (x, y, s) in enumerate(((1.30, -1.55, 1.15), (1.62, -1.35, 0.9), (1.25, -1.18, 1.0))):
        p.append(ball(0.13 * s, "dough", W.at(x, y, T + 0.06 * s), (1, 1, 0.62), 12, 7))
    p += [xf(o, W.at(1.42, -0.72, T), (0, 0, 60)) for o in (cyl(0.055, 0.44, "plank", 10, 0.012, 1, loc=(-0.22, 0, 0.055), rot=(0, 90, 0)), cyl(0.022, 0.70, "maple", 8, 0.006, 1, loc=(-0.35, 0, 0.055), rot=(0, 90, 0)))]
    p += [xf(o, W.at(1.66, -0.42, T)) for o in jug(0.8)]
    p += [xf(o, W.at(1.20, -0.36, T)) for o in (lathe([(0.10, 0), (0.19, 0.10), (0.21, 0.12), (0.18, 0.12), (0.10, 0.05)], "clay", sides=14), ball(0.155, "dough", (0, 0, 0.09), (1, 1, 0.4)))]
    # shelves follow the round wall
    rnd = random.Random(5)
    for j, (t, z) in enumerate(((0.10, 1.05), (0.30, 1.62))):
        inner, outer = [], []
        for i in range(13):
            th = -1.18 + 1.25 * i / 12
            q = W.surf(th, t)
            f = 1 - 0.26 / math.hypot(q.x, q.y)
            g = 1 - 0.60 / math.hypot(q.x, q.y)
            outer.append(W.at(q.x * f, q.y * f, z))
            inner.append(W.at(q.x * g, q.y * g, z))
        up = Vector((0, 0, 0.055))
        o = sheet([[v + up for v in outer], [v + up for v in inner], inner, outer], "plank")
        if sum(f.normal.z * f.area for f in o.data.polygons if abs(f.normal.z) > 0.5 and f.center.z > z + 0.03) < 0:
            o.data.flip_normals()
        p.append(o)
        for i in range(0, 12, 1):
            c = (outer[i] + inner[i] + outer[i + 1] + inner[i + 1]) / 4 + up
            k = (i * 5 + j * 2) % 7
            if k in (0, 1, 3, 5):
                p += bread(0 if k < 2 else 1, c, rnd.uniform(0, 90), 0.92)
            elif k == 2:
                p += [xf(o, c, (0, 0, rnd.uniform(0, 360))) for o in jug(0.72, "clay" if j else "teal")]
            elif k == 4:
                p += bread(2, c + Vector((0.05, 0.03, 0)), 0) + bread(2, c - Vector((0.07, 0.04, 0)), 0)
    # hanging along the beam: ladle, two pans, a string of apple rings
    hang = lambda y, z0: (W.at(0.24, y, 2.72), W.at(0.24, y, z0))
    for y, r in ((-2.25, 0.17), (-1.8, 0.13)):
        a, c = hang(y, 2.28)
        p.append(tube([a, c], 0.012, "iron", sides=5, subdiv=1))
        p += [xf(o, c, (90, 0, W.turn() + 90)) for o in (cyl(r, 0.07, "copper", 16, 0.015, 1, loc=(0, -r - 0.02, -0.03)),)]
    a, c = hang(-1.2, 2.34)
    p.append(tube([a, c], 0.012, "iron", sides=5, subdiv=1))
    p += [xf(o, c) for o in (lathe([(0.03, 0.02), (0.15, -0.05), (0.16, -0.08), (0.10, -0.08)], "copper", sides=12), lathe([(0.06, -0.38), (0.115, -0.32), (0.13, -0.18), (0.10, -0.08)], "amber", sides=10), cyl(0.085, 0.035, "copper", 10, 0.008, 1, loc=(0, 0, -0.41)))]
    a, c = hang(-0.55, 1.75)
    p.append(tube([a, c], 0.010, "linen", sides=4, subdiv=1))
    for i in range(9):
        q = a.lerp(c, 0.14 + 0.095 * i)
        p.append(ball(0.052, "apple", q, (1, 1, 0.42), 8, 5))
    # by the entry: sacks, baskets of apples, the long peel
    p += W.put(sack(1.0), 0.75, -2.15, F - 0.06) + W.put(sack(0.92, 0.9), 1.25, -2.12, F - 0.06, 20)
    p += W.put(stool(), 0.72, -0.62, F - 0.06)
    p.append(log([W.at(0.55, 1.75, F), W.at(0.42, 2.0, 2.25)], 0.024, "plank", sides=6))
    o = b((0.34, 0.03, 0.46), "plank", bevel=0.02)
    xf(o, W.at(0.415, 2.02, 2.15), (0, 0, W.turn() + 90))
    p.append(o)

    # ---- quiet hand: closed, with one round-headed door
    Q = quiet
    more, leaf, hinge = entry(Q, -0.62, 1.16, 2.24)
    p += more
    p.append(log([Q.at(0.10, -2.28, 0.02), Q.at(0.06, -2.28, 1.1), Q.at(0.10, -2.26, 2.05)], [0.16, 0.14, 0.12], seed=9))
    p.append(lashing(Q.at(0.09, -2.27, 1.75), (0, 0, 1), 0.13, turns=5))
    p += porthole(Q, 1.02, 1.62)  # under it the sill with the loaf for Oswin
    # a bed glimpsed through the door: quilt in her colour, a candle on the shelf
    p += Q.put([b((1.0, 1.75, 0.38), "maple", bevel=0.04), b((0.94, 1.66, 0.16), "linen", (0, 0, 0.36), bevel=0.07, seg=3), b((0.98, 1.18, 0.10), "wool", (0, -0.26, 0.47), bevel=0.045, seg=3), ball(0.22, "linen", (0, 0.62, 0.56), (1.6, 0.9, 0.5))], 1.15, 0.55, Q.foot - 0.06, 78)
    p += Q.put([b((0.42, 0.36, 0.5), "plank", bevel=0.03), cyl(0.035, 0.13, "dough", 8, 0.006, 1, loc=(0, 0, 0.5)), ball(0.035, "fire", (0, 0, 0.665), (0.8, 0.8, 1.5), 8, 6)], 1.35, -0.95, Q.foot - 0.06)

    # ---- around the house
    back = lambda h, th, off: h.on(th, 0.02, off)
    s = back(quiet, -0.95, 0.72)
    turn = math.degrees(math.atan2(s.y - quiet.at(0.6, 0).y, s.x - quiet.at(0.6, 0).x)) + 90
    bench = [b((1.75, 0.46, 0.08), "plank", (0, 0, 0.42), bevel=0.025, seg=2)] + [log([(x, 0, 0), (x * 0.95, 0, 0.42)], 0.085, sides=6) for x in (-0.68, 0.68)]
    for o in bench:
        xf(o, (s.x, s.y, 0), (0, 0, turn))
    p += bench
    ax = Vector((math.cos(math.radians(turn)), math.sin(math.radians(turn)), 0))
    for k in (-1, 0, 1):
        skep(s + ax * k * 0.56 + Vector((0, 0, 0.5 - s.z)), (0.98, 1.08, 0.94)[k + 1], k + 5)
        front = Vector((ax.y, -ax.x, 0))
        p.append(b((0.12, 0.09, 0.055), "soot", (*(s + ax * k * 0.56 + front * 0.275).xy, 0.52), (0, 0, turn), bevel=0.02))
    # wood for the oven, split and stacked where the warm hand keeps it dry
    rnd = random.Random(11)
    for row in range(4):
        for k in range(8 - row):
            c = back(warm, -0.18 + (k + row * 0.5) * 0.082, 0.50)
            c.z = 0.11 + row * 0.185
            d = (warm.m.to_3x3() @ warm.norm(-0.18 + k * 0.082, 0.05))
            d.z = 0
            d.normalize()
            p.append(tube([c - d * 0.24, c + d * 0.24], 0.098 * rnd.uniform(0.86, 1.05), "bark", sides=7, subdiv=1))
            p.append(tube([c + d * 0.225, c + d * 0.252], 0.082, "slab", sides=7, subdiv=1))
    for k, (x, y) in enumerate(((-0.42, -2.35), (-0.50, -1.70))):
        p += W.put(basket("apple" if k == 0 else "leafy", k), x, y, 0)
    p += Q.put(jug(1.5, "clay"), -0.42, 0.42)
    coil(Q.at(0.10, -1.62, 1.35), 0.24, 3, 0.04, Q.m.to_3x3() @ Vector((-1, 0, 0)), 2)
    p.append(tube([Q.at(0.32, -1.62, 1.58), Q.at(0.02, -1.62, 1.60)], 0.03, "maple", sides=6, subdiv=1))
    coil(W.at(-0.55, 2.15, 0.0), 0.34, 4, 0.05, seed=4)

    return {"loaf": p + bp + amber, "loaf_door": leaf}, {"loaf_door": hinge}, [
        (W.at(0.75, 0.55, 1.35), 260, 0.25), (W.at(0.75, -1.25, 1.95), 230, 0.15), (W.at(1.5, -1.6, 1.9), 150, 0.3), (Q.at(1.1, -0.75, 1.25), 140, 0.12), (Q.at(1.2, 0.7, 1.7), 90, 0.3)], (warm, quiet)


def kettle_home():
    """The inn. An inn is many hands: a wide one held out over the fire, a lower one for the family, and a small one with bunks for whoever is on the road."""
    warm = Hand(1, 2.7, 3.3, 34, 3.75, 3.4, 3.3, 1.05, 2.0, 86, skew=0.25, fingers=5, each=3, seed=4, panes=((-0.30, 0.5, 0.24, 0.08),))
    quiet = Hand(-1, 2.7, 3.0, 24, 2.6, 2.2, 2.45, 1.0, 1.35, 78, skew=0.2, foot=0.40, fingers=3, each=3, seed=9, panes=((-0.28, 1 / 3, 0.30, 0.095),))
    guest = Hand(-1, 9.6, -1.3, 60, 1.95, 1.75, 1.8, 0.72, 1.15, 80, skew=0.1, foot=0.36, fingers=3, each=2, seed=14, panes=((-0.15, 0.5, 0.30, 0.11),))
    p = set_up((warm, quiet, guest), "kettle", ((-1.1, -0.7, -0.3, 0.1, 0.5, 0.9, 1.2), (-0.95, -0.42, 0.12, 0.66), (-0.8, 0.0, 0.8)), y=3.55, z=2.05, r=1.5, lips=(0.12, 0.10, 0.085))
    W, F = warm, warm.foot - 0.06
    p += opening(W, (-3.3, -0.9, 1.7)) + footing(W, -3.25, -1.2)
    p += W.put([chisel((1.9, 0.60, 0.22), "stone", 77, cuts=5, depth=(0.86, 0.97), bevel=0.05)], -0.32, 0.35)
    # the fire in the middle of the room, and over it the kettle
    c = W.at(1.75, 1.05, F)
    p += [xf(o, c) for o in fire_ring(0.72)]
    k = great_kettle(0.92)
    p += [xf(o, (c.x, c.y, F + 0.72), (0, 0, W.turn() + 20)) for o in k]
    hook = W.on(0.30, 0.98, -0.3)
    p.append(tube([(c.x, c.y, F + 0.72 + 1.30), (c.x, c.y, F + 2.4), hook], 0.026, "iron", sides=6, subdiv=2))
    q, tip = pipe(W, 2.55, 1.7, 1.5, 0.62, 1.25)
    p += q
    # one long table along the opening, two benches, and cups for more people than live here
    p += W.put(table(2.6, 0.85, 0.80), 1.35, -1.55, F, 90) + W.put(bench(2.4, 0.34, 0.46), 0.70, -1.55, F, 90) + W.put(bench(2.2, 0.34, 0.46), 2.02, -1.55, F, 90)
    rnd = random.Random(3)
    for i in range(7):
        a = W.at(1.35 + (0.24 if i % 2 else -0.24), -2.6 + i * 0.35, F + 0.80)
        p += mug(a, "clay" if i % 3 else "teal")
    p += [xf(o, W.at(1.35, -1.2, F + 0.80)) for o in jug(0.95)] + bread(0, W.at(1.38, -2.0, F + 0.80), 30, 1.2) + bread(2, W.at(1.5, -1.75, F + 0.80))
    # apple cider by the wall, each barrel older than the last
    for i, (x, y, s) in enumerate(((0.75, 2.6, 1.0), (1.35, 2.75, 0.9), (1.02, 2.68, 0.72))):
        p += [xf(o, W.at(x, y, F + (0.80 if i == 2 else 0)), (0, 0, i * 40)) for o in barrel(s)]
    # a shelf round the wall with everybody's own cup
    inner, outer = [], []
    for i in range(13):
        th = -1.15 + 1.55 * i / 12
        v = W.surf(th, 0.2)
        n = math.hypot(v.x, v.y)
        outer.append(W.at(v.x * (1 - 0.26 / n), v.y * (1 - 0.26 / n), 1.45))
        inner.append(W.at(v.x * (1 - 0.52 / n), v.y * (1 - 0.52 / n), 1.45))
    up = Vector((0, 0, 0.05))
    p.append(sheet([[v + up for v in outer], [v + up for v in inner], inner, outer], "plank"))
    if sum(f.normal.z * f.area for f in p[-1].data.polygons if f.center.z > 1.48 and abs(f.normal.z) > 0.5) < 0:
        p[-1].data.flip_normals()
    for i in range(1, 12):
        p += mug((inner[i] + outer[i]) / 2 + up, ("clay", "teal", "clay", "copper")[i * 3 % 4])
    for y in (-2.7, -0.2):
        p += [xf(o, W.at(0.35, y, 2.05)) for o in lantern(1.25)]
        p.append(tube([W.at(0.35, y, 2.6), W.at(0.30, y, 3.0)], 0.012, "iron", sides=4, subdiv=1))
    # the family's hand
    Q = quiet
    more, leaf, hinge = entry(Q, -0.55, 1.16, 2.24)
    p += more + porthole(Q, 1.15, 1.62) + Q.put(bed(), 1.2, 0.55, Q.foot - 0.06, 78)
    p.append(log([Q.at(0.10, -2.5, 0.02), Q.at(0.06, -2.5, 1.0), Q.at(0.10, -2.48, 2.0)], [0.16, 0.14, 0.12], seed=9))
    p.append(lashing(Q.at(0.09, -2.49, 1.7), (0, 0, 1), 0.13, turns=5))
    # bunks for travellers, curtained, one curtain drawn back
    G_ = guest
    for k, z in enumerate((0.42, 1.26)):
        o = [b((2.7 - k * 0.5, 0.95, 0.09), "plank", (0, 0, z), bevel=0.02), b((2.5 - k * 0.5, 0.85, 0.13), "linen", (0, 0, z + 0.08), bevel=0.05, seg=2), b((1.5, 0.88, 0.08), "wool", (0.3 - k * 0.3, 0, z + 0.19), bevel=0.035, seg=2), ball(0.17, "linen", (-0.85 + k * 0.25, 0, z + 0.27), (1.2, 1.5, 0.55))]
        p += G_.put(o, 0.72, 0, 0)
    p.append(log([G_.at(0.12, -1.55, 0.05), G_.at(0.10, -1.55, 1.9)], [0.10, 0.08], seed=3))
    p += ladder(G_.at(-0.35, 0.95, 0), G_.at(0.12, 0.85, 1.40), 0.42, 0.30)
    p += [xf(o, G_.at(0.10, -1.2, 1.55)) for o in lantern(1.1)]
    # in front: where muddy boots stay, wood, a stack of trays
    p += Q.put(bench(1.5, 0.38, 0.44), -0.55, 1.2, 0)
    for i in range(3):
        c = Q.at(-0.95, 0.75 + i * 0.42, 0)
        p += [xf(o, c, (0, 0, Q.turn() + 90 + i * 9)) for s in (-0.08, 0.08) for o in (ball(0.07, "bark", (s, -0.06, 0.05), (1, 1.8, 0.8), 7, 5), cyl(0.06, 0.2, "bark", 7, 0.01, 1, loc=(s, 0.03, 0.04)))]
    p += [xf(o, W.at(-0.55, -3.0, 0), (0, 0, 20)) for o in barrel(1.0)] + [xf(o, W.at(-0.75, -2.3, 0)) for o in basket("apple", 2, 1.1)]
    return {"kettle": p, "kettle_door": leaf}, {"kettle_door": hinge}, [
        (W.at(1.3, 0.6, 1.0), 300, 0.3), (W.at(1.0, -1.6, 2.1), 220, 0.2), (W.at(2.0, -1.6, 1.8), 120, 0.3), (W.at(2.4, 1.6, 1.9), 90, 0.3), (Q.at(1.1, -0.7, 1.3), 130, 0.15), (Q.at(1.2, 0.7, 1.7), 90, 0.3), (G_.at(0.25, -0.8, 1.5), 90, 0.15)], (warm, quiet, guest)


def foxes_home():
    """Corin keeps the village's lanterns, and Posy keeps Corin. It is seen mostly from behind, so the backs of both hands tell about them."""
    warm = Hand(1, 2.5, 3.0, 36, 3.0, 2.7, 3.5, 1.15, 2.0, 86, skew=0.25, fingers=4, each=3, seed=7, panes=((0.18, 0.5, 0.26, 0.085),))
    quiet = Hand(-1, 2.5, 2.6, 27, 2.25, 1.9, 1.8, 0.88, 1.15, 78, skew=0.2, foot=0.40, fingers=3, each=3, seed=16, panes=((0.42, 1 / 3, 0.32, 0.105),))
    p = set_up((warm, quiet), "foxes", ((-1.05, -0.62, -0.18, 0.26, 0.70, 1.10), (-0.95, -0.42, 0.12, 0.66)), seed=11)
    W, F = warm, warm.foot - 0.06
    p += opening(W, (-2.6, 0.0, 1.5)) + footing(W, -2.55, -0.25)
    p += W.put([chisel((1.35, 0.55, 0.22), "stone", 77, cuts=5, depth=(0.86, 0.97), bevel=0.05)], -0.30, 0.75)
    # his bench: lanterns in every state of repair
    p += W.put(table(2.1, 0.8, 0.86), 1.25, -1.2, F, 90)
    for i in range(5):
        p += [xf(o, W.at(1.15 + 0.2 * (i % 2), -2.05 + i * 0.4, F + 0.86), (0, 0, i * 33), (1.0, 0.85, 1.15)[i % 3]) for o in lantern(1.0)[: 5 if i % 3 != 1 else 1]]
    p += W.put(fire_ring(0.5, 0.34, 80), 1.7, 1.2, F)
    q, tip = pipe(W, 1.7, 1.2, 1.1, 0.62, 1.05)
    p += q + W.put(stool(), 0.72, -1.0, F) + W.put(stool(0.16, 0.30), 0.85, 0.6, F)
    Q = quiet
    more, leaf, hinge = entry(Q, -0.62, 1.16, 2.24)
    p += more + porthole(Q, 1.02, 1.62) + Q.put(bed(), 1.15, 0.6, Q.foot - 0.06, 78)
    p.append(log([Q.at(0.10, -2.28, 0.02), Q.at(0.06, -2.28, 1.1), Q.at(0.10, -2.26, 2.05)], [0.16, 0.14, 0.12], seed=9))
    # how tall she was, every autumn: marks up the door frame. And two hooks, one high, one low
    for i, z in enumerate((0.62, 0.74, 0.83, 0.95, 1.03, 1.10)):
        o = b((0.10 + 0.03 * (i % 2), 0.02, 0.018), "dough", (0, 0, 0), bevel=0)
        p.append(xf(o, Q.at(0.115, -1.27, Q.foot - 0.12 + z), (0, 0, Q.turn() + 90)))
    for y, z, s in ((-1.62, 1.75, 1.0), (-1.90, 1.12, 0.62)):
        a = Q.at(0.24, y, z)
        d = Q.at(0, y, z) - Q.at(0.24, y, z)
        p.append(tube([a, a + d * 0.7, a + d + Vector((0, 0, 0.07))], 0.02, "iron", sides=5, subdiv=2))
        p.append(xf(lathe([(0.06 * s, 0), (0.15 * s, -0.12 * s), (0.20 * s, -0.55 * s), (0.17 * s, -0.56 * s)][::-1], "wool", sides=9), a + d * 0.8, (0, 0, 0)))
    # behind the quiet hand: the ladder, a rail of lanterns for the road, oil
    h = quiet
    foot = h.on(-0.85, 0.02, 1.0)
    foot.z = 0
    p += ladder(foot, h.on(-0.72, 0.60, 0.2))
    a, c = Vector((-5.7, 1.0, 0)), Vector((-4.9, 3.3, 0))
    for v in (a, c):
        p.append(log([v, v + Vector((0.03, 0, 1.85))], [0.085, 0.065], seed=int(v.y * 3)))
    p.append(log([a + Vector((-0.1, -0.3, 1.72)), (a + c) / 2 + Vector((0, 0, 1.66)), c + Vector((0.1, 0.3, 1.72))], 0.05, seed=8))
    p += [lashing(v + Vector((0.03, 0, 1.70)), (0, 0, 1), 0.075, "wool", 4) for v in (a, c)]
    for i in range(5):
        v = a.lerp(c, 0.12 + 0.19 * i)
        if i == 3:  # one hook is empty: it is out on the road
            p.append(tube([v + Vector((0, 0, 1.63)), v + Vector((0, 0, 1.52)), v + Vector((0.05, 0, 1.49))], 0.012, "iron", sides=4, subdiv=2))
            continue
        p += [xf(o, (v.x, v.y, 1.13 - 0.03 * (i % 2)), (0, 0, i * 50)) for o in lantern(1.15)]
    for x, y, s in ((-5.35, 0.45, 1.6), (-5.75, 0.25, 1.25)):
        p += [xf(o, (x, y, 0), (0, 0, x * 90)) for o in jug(s, "clay")]
    # Posy has built a home as well. It took her eleven evenings
    small = [Hand(s, 0.62, 0.62, 34, w, w * 0.9, w * 1.0, 0.24, 0.42, 82, skew=0.05, foot=0.05, fingers=3, each=2, seed=s + 30) for s, w in ((1, 0.68), (-1, 0.56))]
    m = Matrix.Translation((-4.1, 4.9, 0)) @ Matrix.Rotation(math.radians(140), 4, "Z")
    for t in small:
        t.m = m @ t.m
        hood(t, whole=True, fresh=True)
        p += [tube([t.on(th, k / 5, -0.06) for k in range(6)], 0.022, "bark", sides=5, subdiv=1) for th in (-0.7, 0, 0.7)]
    disc = [cyl(0.30, 0.06, "slab", 14, 0.012, 1), cyl(0.15, 0.075, "amber", 10, 0.01, 1, loc=(0, 0, -0.005)), log([(0, -0.55, 0.02), (0, 0.1, 0.02)], 0.03, seed=2)]
    for o in disc:
        xf(o, (0, 0.70, 0.52), (66, 0, 0))
        o.data.transform(m)
    p += disc
    p += [xf(o, m @ Vector((0.05, -0.75, 0)), (0, 0, 20)) for o in stool(0.13, 0.2)]
    BLOCKS.extend([(-5.7, 1.0), (-5.3, 2.1), (-4.9, 3.3), (-5.4, 0.4), (-4.1, 4.9), (-3.6, 5.2), (-4.6, 4.5)])
    return {"foxes": p, "foxes_door": leaf}, {"foxes_door": hinge}, [
        (W.at(1.2, 0.9, 1.0), 220, 0.3), (W.at(0.8, -1.2, 2.0), 200, 0.15), (W.at(1.5, -1.5, 1.7), 130, 0.3), (Q.at(1.1, -0.75, 1.25), 140, 0.12), (Q.at(1.2, 0.7, 1.7), 90, 0.3), (m @ Vector((0, 0.1, 0.4)), 4, 0.05)], (warm, quiet)


def hare_home():
    """Linden carries the letters, and is never at home for long: a narrow house, tall as ears, with more pigeonholes than chairs."""
    warm = Hand(-1, 2.5, 2.8, 30, 2.2, 1.85, 3.5, 1.9, 1.9, 84, skew=0.35, fingers=4, each=3, seed=21, panes=((0.20, 0.5, 0.30, 0.08),))
    quiet = Hand(1, 2.5, 2.6, 25, 2.05, 1.7, 2.3, 1.15, 1.2, 78, skew=0.2, foot=0.40, fingers=3, each=3, seed=23, panes=((0.46, 1 / 3, 0.32, 0.105),))
    p = set_up((warm, quiet), "hare", ((-1.0, -0.5, 0.0, 0.5, 1.0), (-0.85, -0.2, 0.45)), seed=17)
    W, F = warm, warm.foot - 0.06
    p += opening(W, (-2.15, 1.2)) + footing(W, -2.1, -0.5)
    p += W.put([chisel((1.35, 0.55, 0.22), "stone", 77, cuts=5, depth=(0.86, 0.97), bevel=0.05)], -0.30, 0.45)
    p += W.put(table(1.5, 0.75, 0.86), 1.05, -1.15, F, 90) + W.put(stool(), 0.6, -0.75, F) + W.put(fire_ring(0.45, 0.32, 90), 1.25, 1.0, F)
    q, tip = pipe(W, 1.25, 1.0, 1.0, 0.62, 0.95)
    p += q

    def letters(w, tall, nx, nz, seed):
        """Pigeonholes: one for every hearth on the road, most of them full after nine days away."""
        o, rnd = [b((w, 0.03, tall), "plank", (0, 0.17, 0), bevel=0.005)], random.Random(seed)
        o += [b((0.035, 0.36, tall), "maple", (-w / 2 + w * i / nx, 0, 0), bevel=0.008) for i in range(nx + 1)]
        o += [b((w + 0.04, 0.37, 0.035), "maple", (0, 0, tall * i / nz), bevel=0.008) for i in range(nz + 1)]
        for i in range(nx):
            for k in range(nz):
                n = rnd.choice((0, 1, 2, 3, 3))
                for j in range(n):
                    o.append(b((w / nx * 0.72, 0.24, 0.022), ("linen", "dough", "linen", "teal")[rnd.randrange(4)], (-w / 2 + w * (i + 0.5) / nx, -0.05 - rnd.uniform(0, 0.05), tall * k / nz + 0.045 + j * 0.03), (0, 0, rnd.uniform(-7, 7)), bevel=0))
        return o
    p += W.put(letters(1.9, 1.35, 6, 5, 2), 1.62, -0.75, F + 0.95, 90)
    Q = quiet
    more, leaf, hinge = entry(Q, -0.5, 1.10, 2.24)
    leaf.append(b((0.34, 0.03, 0.07), "copper", (0.54, -0.045, 1.12), bevel=0.01))  # the slot for letters
    leaf.append(b((0.26, 0.035, 0.022), "soot", (0.54, -0.05, 1.145), bevel=0))
    p += more + porthole(Q, 0.98, 1.60) + Q.put(bed(), 1.0, 0.45, Q.foot - 0.06, 78)
    p.append(log([Q.at(0.10, -2.0, 0.02), Q.at(0.06, -2.0, 1.0), Q.at(0.10, -1.98, 1.95)], [0.15, 0.13, 0.11], seed=9))
    p += Q.put(bench(2.3, 0.36, 0.44), -0.60, 1.05, 0)  # long legs want a long bench
    # behind the quiet hand: a second rack under its own roof of rope, bags ready to go, and a kitchen garden
    a = quiet.on(-0.20, 0.02, 0.80)
    d = quiet.m.to_3x3() @ quiet.norm(-0.20, 0.05)
    turn = math.degrees(math.atan2(d.y, d.x)) + 90
    rack = [log([(x, 0.1, 0), (x, 0.1, 1.9)], [0.075, 0.06], seed=k) for k, x in enumerate((-0.95, 0.95))] + [xf(o, (0, 0, 0.62)) for o in letters(1.75, 0.95, 5, 4, 7)]
    for i in range(3):
        rack.append(b((2.2, 0.27, 0.05), "plank", (0, -0.27 + i * 0.23, 1.72 + i * 0.075), (18, 0, 0), bevel=0.012))
    for k, x in enumerate((-0.72, -0.25, 0.3)):  # satchels
        rack += [b((0.36, 0.17, 0.30), "teal" if k != 1 else "bark", (x, -0.02, 0.10), (0, 0, k * 6), bevel=0.05, seg=2), b((0.38, 0.19, 0.14), "bark" if k != 1 else "teal", (x, -0.02, 0.29), (0, 0, k * 6), bevel=0.05, seg=2)]
    p += [xf(o, (a.x, a.y, 0), (0, 0, turn)) for o in rack]
    BLOCKS.extend([(a.x + s * math.cos(math.radians(turn)), a.y + s * math.sin(math.radians(turn))) for s in (-0.7, 0, 0.7)])
    # the letter mast, seen from every door: one long cloth hangs for each home that has something waiting, and the bag for the next road is hauled up out of the wet
    side = Vector((math.cos(math.radians(turn)), math.sin(math.radians(turn)), 0))
    c = Vector((a.x, a.y, 0)) + side * 1.75 + Vector((d.x, d.y, 0)).normalized() * 0.35
    arm, off = Vector((-0.819, 0.574, 0)), Vector((0.574, 0.819, 0))  # square to the game's camera, where this house stands
    mast = lambda u, z, y=0.0: c + arm * u + off * y + Vector((0, 0, z))
    top = 6.3
    p += [log([mast(0, -0.1), mast(0.05, top * 0.35), mast(-0.03, top * 0.7), mast(0.02, top)], [0.12, 0.10, 0.08, 0.055], seed=31),
          log([mast(-0.95, top - 0.62), mast(0, top - 0.50), mast(1.25, top - 0.34)], [0.045, 0.06, 0.04], seed=32), ball(0.10, "copper", mast(0.02, top + 0.04), (1, 1, 0.8), 8, 6)]
    p.append(lashing(mast(0, top - 0.50), (0, 0, 1), 0.09, turns=6))
    for k, (u, long, mat) in enumerate(((0.42, 1.95, "wool"), (0.76, 1.35, "linen"), (1.10, 1.65, "apple"))):
        z0, wide = top - 0.44 + u * 0.09, 0.15
        grid = []
        for i in range(9):
            f = i / 8
            sway = 0.16 * f * math.sin(f * 4.2 + k * 1.3)
            w = wide * (1 - 0.35 * f)
            grid.append([mast(u + e * w + sway, z0 - long * f + (0.10 if i == 8 and e == 0 else 0), 0.10 * f * math.sin(f * 6 + k)) for e in (-1, 0, 1)])
        p.append(sheet(grid, mat))
        back = sheet([list(reversed(row)) for row in grid], mat)
        p.append(back)
    p.append(tube([mast(-0.72, top - 0.60), mast(-0.72, 3.7)], 0.014, "linen", sides=4))
    p.append(tube([mast(-0.66, top - 0.60), mast(-0.35, 2.6), mast(-0.07, 1.25)], 0.014, "linen", sides=4))
    p += [b((0.52, 0.30, 0.46), "bark", mast(-0.72, 3.42), (0, 0, 145), bevel=0.08, seg=2), b((0.55, 0.33, 0.20), "teal", mast(-0.72, 3.60), (0, 0, 145), bevel=0.07, seg=2)]
    BLOCKS.append((c.x, c.y))
    rnd = random.Random(8)
    gx = Vector((4.6, 3.4, 0))
    for row in range(3):
        for i in range(5):
            c = gx + Vector((row * 0.62, i * 0.5 - 1.0, 0)) + Vector((rnd.uniform(-0.05, 0.05), rnd.uniform(-0.05, 0.05), 0))
            if row == 1:
                p += [ball(0.13 * rnd.uniform(0.85, 1.15), "leafy", (c.x, c.y, 0.09), (1, 1, 0.85), 8, 5)] + [ball(0.12, "leafy", (c.x + 0.12 * math.cos(t), c.y + 0.12 * math.sin(t), 0.05), (1, 1, 0.35), 6, 4) for t in (0, 2.1, 4.2)]
            else:
                p.append(ball(0.05, "apple", (c.x, c.y, 0.02), (1, 1, 0.8), 6, 4))
                p += [tube([(c.x, c.y, 0.04), (c.x + 0.05 * math.cos(t), c.y + 0.05 * math.sin(t), 0.2), (c.x + 0.12 * math.cos(t), c.y + 0.12 * math.sin(t), 0.30)], [0.012, 0.022, 0.006], "leafy", sides=4, subdiv=1) for t in (0.3, 1.8, 3.4, 4.9)]
    for x, y0, y1 in ((4.25, 2.1, 4.7), (6.15, 2.1, 4.7)):
        p.append(log([(x, y0, 0.05), (x, y1, 0.05)], 0.055, "bark", sides=6, seed=int(x)))
    return {"hare": p, "hare_door": leaf}, {"hare_door": hinge}, [
        (W.at(1.0, 0.8, 1.0), 190, 0.3), (W.at(0.8, -1.0, 2.1), 190, 0.15), (W.at(1.0, 0, 2.6), 120, 0.3), (Q.at(1.0, -0.7, 1.25), 130, 0.12), (Q.at(1.0, 0.6, 1.6), 80, 0.3)], (warm, quiet)


# ------------------------------------------------------------------ what belongs to everybody

def chapel():
    """Two hands together. Its ropes stand upright like fingers and meet over the nave; this is the one house the whole village twisted for at once."""
    p, L, n = [], 3.35, 12

    def side(u, y=0.0, off=0.0):
        """The pointed arch: u from the foot (0) to where the fingertips meet (1), on the +x side."""
        q = [Vector(v) for v in ((2.45, 0.30), (3.25, 3.0), (2.05, 5.1), (0.0, 6.9))]
        a = (1 - u) ** 3 * q[0] + 3 * u * (1 - u) ** 2 * q[1] + 3 * u * u * (1 - u) * q[2] + u ** 3 * q[3]
        d = (3 * (1 - u) ** 2 * (q[1] - q[0]) + 6 * u * (1 - u) * (q[2] - q[1]) + 3 * u * u * (q[3] - q[2])).normalized()
        o = Vector((d.y, -d.x))
        return Vector((a.x + o.x * off, y, a.y + o.y * off)), Vector((o.x, 0, o.y)), Vector((d.x, 0, d.y))
    rnd = random.Random(31)
    for sx in (1, -1):
        flip = Vector((sx, 1, 1))
        for k in range(n):
            finger, place = divmod(k, 3)
            g = 1 - abs(place - 1) * 0.8
            y0 = -L + (k + 0.5) * 2 * L / n
            mid = -L + (finger + 0.5) * 6 * L / n
            path, out = [], []
            for i in range(15):
                u = i / 14
                y = mid + (y0 - mid) * (1 - 0.30 * u ** 2)
                q, o, d = side(u, y, 0.36 * g * (1 - 0.5 * u) - 0.10)
                path.append(q * flip)
                out.append(o * flip)
            reach = (0.62, 0.95, 0.50)[place] * rnd.uniform(0.85, 1.1)  # each tip rests against the one across
            q, o, d = side(1, path[-1].y, 0)
            tip = Vector((-0.16 * reach, 0, 0.62 * reach)) * flip
            path += [path[-1] + tip * 0.5, path[-1] + tip]
            out += [out[-1]] * 2
            rad = [0.34 - 0.13 * ease(0.35, 1, i / 14) for i in range(15)] + [0.19, 0.15]
            own = rnd.uniform(0.92, 1.05)

            def tint(u, i, g=g, own=own, path=tuple(path)):
                c = HONEY.lerp(SILVER, clamp(1.1 * g)).lerp(DAMP, 0.5 * (1 - ease(0.4, 1.6, path[i].z)))
                return tuple(clamp(v * own) for v in c)
            rope(path, out, rad, tint, rnd.random(), sides=7, spread=120, tips=(False, True))
        # stone foot, laid like the homes'
        for k in range(8):
            y = -L + (k + 0.5) * 2 * L / 8
            p.append(chisel((0.72, 2 * L / 8 * 1.0, 0.55 + 0.05 * (k % 2)), "stone", 900 + k + 20 * sx, cuts=5, depth=(0.84, 0.97), bevel=0.05, loc=(sx * 2.52, y, -0.08)))
        # inside, bent ribs and a plastered skin
        rows = [[side(i / 12, y, -0.22)[0] * flip for y in (-L + 0.05, 0, L - 0.05)] for i in range(13)]
        o = sheet(rows, "lime")
        if sum(f.normal.dot(Vector((-sx, 0, -0.3))) * f.area for f in o.data.polygons) < 0:
            o.data.flip_normals()
        p.append(o)
    # plaited lips at both ends
    for y in (-L - 0.10, L + 0.10):
        P, O = [], []
        for i in range(25):
            u = i / 24
            v = 2 * u if u < 0.5 else 2 - 2 * u
            q, o, d = side(v, y, 0.02)
            f = Vector((1 if u < 0.5 else -1, 1, 1))
            P.append(q * f)
            O.append((o * f + Vector((0, -1 if y < 0 else 1, 0))).normalized())
        braid(P, O, 0.15)
    # the front: a plastered wall with one tall door and the round window over it
    dw, dh, wy = 1.5, 2.75, -3.02
    arch = [side(u / 12, 0, -0.10)[0] for u in range(13)]
    ring = [(q.x, q.z) for q in arch] + [(-q.x, q.z) for q in arch[-2::-1]]
    door = [(-dw / 2, 0.0)] + [(-dw / 2 * math.cos(math.pi * i / 10), dh - dw / 2 + dw / 2 * math.sin(math.pi * i / 10)) for i in range(11)] + [(dw / 2, 0.0)]
    # built from slats of wall between outline and doorway, so that every face stays simple
    N = 30
    xs = [-2.6 + 5.2 * i / N for i in range(N + 1)]

    def top(x):
        pts = sorted((abs(a), b) for a, b in ((q.x, q.z) for q in arch) if b > 2.9)
        for (a, za), (c, zc) in zip(pts, pts[1:]):
            if a <= abs(x) <= c:
                return za + (zc - za) * (abs(x) - a) / max(c - a, 1e-6)
        return 3.0

    def low(x):
        return dh - dw / 2 + math.sqrt(max(0, (dw / 2) ** 2 - x * x)) if abs(x) < dw / 2 else 0.0
    for a, c in zip(xs, xs[1:]):
        rows = [[Vector((x, wy, low(x) + (top(x) - low(x)) * k / 4)) for x in (a, c)] for k in range(5)]
        o = sheet(rows, "lime")
        if o.data.polygons[0].normal.y > 0:
            o.data.flip_normals()
        p.append(o)
    p.append(tube([Vector((x * 1.09, wy - 0.06, z)) for x, z in door], 0.12, "maple", sides=7, subdiv=1))
    back = [Vector((q.x * s_, L - 0.35, q.z)) for s_, qs in ((1, arch), (-1, arch[-2::-1])) for q in qs]
    p.append(prism([(q.x, q.z) for q in back], 0.12, "lime", bevel=0, loc=(0, L - 0.35, 0)))
    wz = 4.30
    c = Vector((0, wy - 0.10, wz))
    p.append(tube([c + Vector((0.74 * math.cos(a), 0, 0.74 * math.sin(a))) for a in (TAU * i / 26 for i in range(27))], 0.085, "maple", sides=7, subdiv=1, cap=False))
    p.append(xf(cyl(0.17, 0.05, "amber", 14, 0, 0), c + Vector((0, 0.02, 0)), (90, 0, 0)))
    for k in range(8):  # eight hearths, eight panes: amber, red and blue in turn
        a = TAU * k / 8 + TAU / 16
        rows = [[c + Vector((r * math.cos(a + d), -0.01, r * math.sin(a + d))) for d in (-0.33, -0.11, 0.11, 0.33)] for r in (0.22, 0.45, 0.70)]
        o = sheet(rows, ("ruby", "amber", "sky", "amber")[k % 4])
        if o.data.polygons[0].normal.y > 0:
            o.data.flip_normals()
        p.append(o)
        a += TAU / 16
        p.append(tube([c + Vector((0.18 * math.cos(a), -0.03, 0.18 * math.sin(a))), c + Vector((0.72 * math.cos(a), -0.03, 0.72 * math.sin(a)))], 0.03, "maple", sides=5, subdiv=1))
    p.append(tube([c + Vector((0.20 * math.cos(a), -0.03, 0.20 * math.sin(a))) for a in (TAU * i / 14 for i in range(15))], 0.035, "maple", sides=5, subdiv=1, cap=False))
    for s_ in (-1, 1):
        p += [xf(o, (s_ * 1.22, wy - 0.22, 1.9), (0, 0, 20 * s_), 1.25) for o in lantern()]
        p.append(tube([(s_ * 1.22, wy, 2.55), (s_ * 1.22, wy - 0.22, 2.60), (s_ * 1.22, wy - 0.22, 2.44)], 0.02, "iron", sides=5, subdiv=2))
    # a plain cross where the first fingers meet
    z = 7.25
    p += [b((0.13, 0.12, 1.25), "slab", (0, -L + 0.45, z), bevel=0.025, seg=2), b((0.68, 0.12, 0.13), "slab", (0, -L + 0.45, z + 0.72), bevel=0.025, seg=2)]
    p.append(lashing((0, -L + 0.45, z + 0.78), (0, 0, 1), 0.10, "wool", 3))
    # floor, benches and a candle table, seen through the open door
    for k in range(7):
        p.append(b((0.62, 6.0, 0.06), "floor", (-1.92 + k * 0.64, 0.05, 0.02), bevel=0.012))
    for y in (-1.2, 0.0, 1.2):
        p += [xf(o, (s_ * 1.18, y, 0.06)) for s_ in (-1, 1) for o in bench(1.45, 0.36, 0.46)]
    p += [xf(o, (0, 2.3, 0.06)) for o in table(1.5, 0.7, 0.9)]
    for k in range(5):
        x, tall = (k - 2) * 0.26, 0.16 + 0.07 * (k % 2)
        p += [cyl(0.035, tall, "dough", 8, 0.006, 1, loc=(x, 2.3, 0.96)), ball(0.035, "fire", (x, 2.3, 0.96 + tall + 0.04), (0.8, 0.8, 1.5), 8, 6)]
    p += [chisel((2.3 - k * 0.0 + k * 0.5, 0.55, 0.20 - 0.07 * k), "stone", 940 + k, cuts=5, depth=(0.88, 0.97), bevel=0.05, loc=(0, -L - 0.12 - 0.5 * k, -0.04)) for k in range(2)]
    # the bell on its own two posts: rung when the mist rises, so that people out there can hear where home is
    B = Vector((3.35, -4.0, 0))
    for s_ in (-1, 1):
        p.append(log([B + Vector((s_ * 0.52, 0, 0)), B + Vector((s_ * 0.44, 0, 1.3)), B + Vector((s_ * 0.10, 0, 2.55))], [0.10, 0.09, 0.07], seed=s_ + 5))
    p.append(lashing(B + Vector((0, 0, 2.42)), (0, 0, 1), 0.15, "wool", 5))
    p.append(lathe([(0.03, 0.62), (0.12, 0.60), (0.18, 0.48), (0.21, 0.24), (0.31, 0.03), (0.33, 0.0), (0.28, 0.0), (0.16, 0.30)][::-1], "copper", sides=18, loc=(B.x, B.y, 1.55)))
    p += [tube([B + Vector((0, 0, 2.15)), B + Vector((0, 0, 2.4))], 0.02, "iron", sides=5, subdiv=1), ball(0.06, "iron", (B.x, B.y, 1.55), u=8, v=6), tube([B + Vector((0, 0, 1.52)), B + Vector((0.03, -0.05, 0.9))], 0.016, "linen", sides=4, subdiv=1)]
    leaf = []
    pw = (dw - 0.04) / 6
    for k in range(6):
        x = pw * (k + 0.5)
        leaf.append(b((pw - 0.012, 0.09, dh - dw / 2 + math.sqrt(max(0, (dw / 2) ** 2 - (x - dw / 2) ** 2)) - 0.03), "teal", (x, 0, 0), bevel=0.015))
    leaf += [b((dw * 0.86, 0.03, 0.09), "iron", (dw * 0.45, -0.06, z_), bevel=0.008) for z_ in (0.55, 1.75)]
    BLOCKS.extend([(3.35, -4.0)])
    return {"chapel": p, "chapel_door": leaf}, {"chapel_door": (Vector((-dw / 2, wy, 0.02)), 0)}, [((0, 1.4, 2.2), 300, 0.3), ((0, -1.6, 2.6), 200, 0.3), ((-1.22, wy - 0.55, 2.1), 14, 0.1), ((1.22, wy - 0.55, 2.1), 14, 0.1)], ()


def smithy():
    """One open hand. Sparks and straw don't mix, so its fingers are plates from the old machines, riveted over bent iron."""
    h = Hand(1, -7.6, -0.75, 90, 3.8, 2.4, 2.75, 1.6, 1.7, 70, skew=0.0, foot=0.35, fingers=5, each=1, seed=41)
    p, rnd = plinth(h, 41, 0.5), random.Random(9)
    for i in range(6):  # flagstones, black with years of scale
        for j in range(4):
            if (i, j) not in ((0, 3), (5, 3)):
                p.append(chisel((1.12, 0.92, 0.12), "stone", 980 + i * 5 + j, cuts=4, depth=(0.86, 0.97), bevel=0.03, loc=(-2.95 + i * 1.18 + 0.2 * (j % 2), -2.0 + j * 0.96, -0.03 - 0.01 * ((i + j) % 2)), rot=(0, 0, (i * 7 + j * 5) % 6 - 3)))
    for k in range(5):
        mat = ("red", "iron", "red", "red", "teal")[k]
        cuts = [-1.50, -0.62 + rnd.uniform(-0.12, 0.12), 0.38 + rnd.uniform(-0.12, 0.12), 1.38]
        for j, (a, c) in enumerate(zip(cuts, cuts[1:])):
            t0, t1 = k / 5 - 0.015, (k + 1) / 5 + 0.03
            rows = []
            for i in range(9):
                th = a - 0.03 + (c - a + 0.06) * i / 8
                squeeze = 0.35 * ease(-0.9, -1.5, th)  # each finger narrows to its tip
                mid = (t0 + t1) / 2
                rows.append([h.on(th, mid + (t - mid) * (1 - squeeze), 0.05 + 0.10 * math.sin(math.pi * v) + 0.045 * (j % 2) + 0.03 * (1 - v)) for v, t in ((v / 4, t0 + (t1 - t0) * v / 4) for v in range(5))])
            o = sheet(rows, mat if (k + j) % 4 else "iron", 0.05)
            p.append(o)
            for i in (0.6, 7.4):
                th = a + (c - a) * i / 8
                p += [ball(0.036, "copper" if k % 2 else "iron", h.on(th, t0 + (t1 - t0) * v, 0.13 + 0.10 * math.sin(math.pi * v) + 0.045 * (j % 2)), u=6, v=4) for v in (0.22, 0.5, 0.78)]
    p += [tube([h.on(th, i / 9, -0.10) for i in range(10)], 0.055, "iron", sides=6, subdiv=1) for th in (-1.1, -0.6, -0.1, 0.4, 0.9)]
    p.append(shell(h, off=-0.04, mat="soot"))
    for x in (-3.15, 3.15):
        top = h.on(-1.2 if x > 0 else 1.2, 0.93, -0.1)
        p.append(log([(top.x, top.y - 0.1, 0), (top.x, top.y, top.z)], [0.15, 0.12], seed=int(x)))
        p.append(lashing((top.x, top.y - 0.02, top.z - 0.25), (0, 0, 1), 0.13, "wool", 5))
    # anvil on its stump, trough, wheel, and everything hung where a hand finds it
    A = Vector((-0.9, -0.9, 0))
    p += [xf(o, A) for o in (cyl(0.36, 0.52, "bark", 14, 0.03, 1), cyl(0.33, 0.015, "slab", 14, 0, 0, loc=(0, 0, 0.52)), b((0.42, 0.26, 0.12), "iron", (0, 0, 0.53), bevel=0.02), b((0.24, 0.18, 0.12), "iron", (0, 0, 0.64), bevel=0.02), b((0.62, 0.26, 0.15), "iron", (-0.02, 0, 0.76), bevel=0.025), xf(cyl(0.12, 0.42, "iron", 10, 0.01, 1, r2=0.02), (0.28, 0, 0.84), (0, 90, 0)))]
    p += [xf(o, (1.1, -0.75, 0)) for o in barrel(0.95)]
    p.append(xf(cyl(0.24, 0.02, "sky", 12, 0, 0), (1.1, -0.75, 0.66)))
    W = Vector((2.35, -0.4, 0))
    p += [xf(cyl(0.42, 0.13, "stone", 20, 0.02, 1), (W.x - 0.065, W.y, 0.72), (0, 90, 0))] + [log([(W.x + sx * 0.2, W.y + sy * 0.34, 0), (W.x + sx * 0.15, W.y, 0.74)], 0.045, seed=3) for sx in (-1, 1) for sy in (-1, 1)]
    p += [tube([(W.x - 0.3, W.y, 0.72), (W.x + 0.34, W.y, 0.72), (W.x + 0.34, W.y - 0.2, 0.60), (W.x + 0.46, W.y - 0.2, 0.60)], 0.025, "iron", sides=5, subdiv=1)]
    p += [xf(o, (-2.0, 0.65, 0)) for o in table(1.6, 0.7, 0.86)]
    p += [xf(tube([(r * math.cos(a), r * math.sin(a), 0) for a in (TAU * i / 14 for i in range(15))], 0.05, "red", sides=6, subdiv=1, cap=False), (-2.35 + i * 0.5, 0.62, 0.93)) for i, r in enumerate((0.17, 0.14, 0.17))]  # rings for the ropes
    p.append(log([(-1.3, 1.45, 1.95), (1.9, 1.45, 1.95)], 0.045, seed=1))
    for i in range(9):
        x = -1.15 + i * 0.36
        p.append(tube([(x, 1.40, 1.96), (x, 1.36, 1.35 - 0.12 * (i % 3))], 0.02, "iron" if i % 2 else "maple", sides=5, subdiv=1))
        p.append(b((0.17, 0.08, 0.10) if i % 3 == 0 else (0.05, 0.05, 0.2), "iron", (x, 1.36, 1.22 - 0.12 * (i % 3)), bevel=0.012))
    p += [xf(o, (0.35, -0.95, 1.95), (0, 0, 20), 1.3) for o in lantern()] + [tube([(0.35, -0.95, 2.5), h.on(0.1, 0.96, -0.1)], 0.012, "iron", sides=4, subdiv=1)]
    for i in range(6):  # plates still to be used
        p.append(b((0.9 - 0.05 * i, 0.62, 0.045), ("red", "iron", "teal")[i % 3], (3.0, -1.6, 0.05 * i), (0, 0, i * 11 - 20), bevel=0.012))
    ROPES.clear()
    coil(Vector((-2.9, -1.3, 0)), 0.34, 4, 0.06, seed=4)
    return {"smithy": p}, {}, [((-0.9, -0.6, 1.9), 160, 0.3), ((0.35, -0.9, 1.9), 120, 0.15), ((-3.0, -0.2, 1.4), 200, 0.4)], ()


def storehouse():
    """A closed hand: what it holds, it keeps for everyone. It stands on stone mushrooms, which mice can't climb."""
    big = Hand(1, -0.5, 2.75, 9, 2.85, 2.35, 2.6, 0.95, 1.7, 112, skew=0.15, foot=0.95, fingers=4, each=3, seed=51)
    low = Hand(-1, 0.1, 2.65, 17, 2.7, 2.1, 2.2, 0.95, 1.6, 92, skew=0.15, foot=0.95, fingers=4, each=3, seed=52)
    p = []
    for h in (big, low):
        hood(h)
        lip(h, 0.12)
        p.append(shell(h))
        p += ribs(h, (-0.8, 0, 0.8), tips=0.4)
        P = [h.m @ Vector((*(h.surf(-1.45 + 2.9 * i / 16, 0.0) * 0.98).xy, 0.86)) for i in range(17)]
        p.append(tube(P, 0.12, "maple", sides=7, subdiv=1))
    for i, (x, y) in enumerate(((-1.9, -1.7), (0, -2.35), (1.9, -1.7), (-2.35, 0.4), (2.45, 0.4), (-1.4, 2.2), (1.5, 2.2), (0, 0.2))):
        p.append(lathe([(0.24, -0.05), (0.19, 0.25), (0.15, 0.55), (0.40, 0.58), (0.36, 0.70), (0.18, 0.80), (0.05, 0.82)], "stone", sides=12, loc=(x, y, 0), rot=(0, 0, i * 31)))
    p.append(b((4.4, 4.6, 0.12), "plank", (0, 0, 0.80), bevel=0.02))
    # between the fingertips a round hatch, closed with a wheel
    c = Vector((0, -2.78, 2.02))
    p.append(b((2.7, 0.10, 2.4), "plank", (0, -2.58, 0.85), bevel=0.02))
    p.append(tube([c + Vector((1.0 * math.cos(a), 0, 1.0 * math.sin(a))) for a in (TAU * i / 26 for i in range(27))], 0.12, "maple", sides=7, subdiv=1, cap=False))
    for k in range(6):
        x = -0.80 + k * 0.32
        tall = 2 * math.sqrt(max(0.05, 0.94 ** 2 - x * x))
        p.append(b((0.31, 0.08, tall), "teal", (x, c.y + 0.02, c.z - tall / 2), bevel=0.015))
    p.append(tube([c + Vector((0.34 * math.cos(a), -0.14, 0.34 * math.sin(a))) for a in (TAU * i / 16 for i in range(17))], 0.045, "red", sides=6, subdiv=1, cap=False))
    p += [tube([c + Vector((0.34 * math.cos(a), -0.14, 0.34 * math.sin(a))), c + Vector((-0.34 * math.cos(a), -0.14, -0.34 * math.sin(a)))], 0.03, "red", sides=5, subdiv=1) for a in (0.3, 0.3 + math.pi / 3, 0.3 + 2 * math.pi / 3)]
    p += [b((1.7, 0.07, 0.10), "iron", (0, c.y - 0.03, c.z + z), bevel=0.01) for z in (-0.55, 0.45)]
    # a ramp with treads, a hoist over the hatch
    for k in range(2):
        o = b((0.62, 2.0, 0.08), "plank", (0, 0, 0), bevel=0.02)
        p.append(xf(o, ((k - 0.5) * 0.65, -3.66, 0.46), (24, 0, 0)))
    p += [xf(b((1.2, 0.07, 0.05), "maple", bevel=0.01), (0, -4.36 + i * 0.36, 0.20 + i * 0.16), (24, 0, 0)) for i in range(5)]
    top = Vector((0, -2.6, 4.15))
    p.append(log([(0, 0.0, 4.6), (0, -1.6, 4.45), (0, -3.6, 4.25)], [0.13, 0.12, 0.09], seed=2))
    p += [cyl(0.15, 0.10, "red", 14, 0.02, 1, loc=(-0.05, -3.35, 3.98), rot=(0, 90, 0)), tube([(0.0, -3.50, 4.0), (0.0, -3.50, 1.5)], 0.018, "linen", sides=4, subdiv=1), tube([(0, -3.2, 4.0), (0.35, -2.7, 2.6), (0.95, -2.5, 1.25)], 0.018, "linen", sides=4, subdiv=2)]
    p += [xf(o, (0, -3.50, 0.80)) for o in sack(1.0)]
    # what has just come in
    for i, (x, y, s_) in enumerate(((2.0, -3.3, 1.0), (2.55, -3.0, 0.9), (2.3, -3.75, 0.8))):
        p += [xf(o, (x, y, 0), (0, 0, i * 50)) for o in sack(s_, 0.95)]
    p += [xf(o, (-1.9, -3.4, 0)) for o in barrel(1.0)] + [xf(o, (-2.5, -3.0, 0)) for o in barrel(0.85)] + [xf(o, (-1.45, -3.95, 0)) for o in basket("apple", 5, 1.2)]
    coil(Vector((-3.0, -3.7, 0)), 0.36, 4, 0.055, seed=6)
    p += [xf(o, (-0.95, -2.75, 2.55), (0, 0, 10), 1.3) for o in lantern()] + [tube([(-0.95, -2.75, 3.1), (-0.85, -2.5, 3.25)], 0.014, "iron", sides=4, subdiv=1)]
    return {"keep": p}, {}, [((-0.7, -3.1, 2.4), 60, 0.1)], ()


# ------------------------------------------------------------------ the home being built

def turned_over(obs, hands):
    """The same home with its hands the other way round."""
    m = Matrix.Diagonal((-1, 1, 1, 1))
    for o in obs:
        o.data.transform(m)
        o.data.flip_normals()
    for h in hands:
        h.m, h.side = m @ h.m, -h.side
    BLOCKS[:] = [(-x, y) for x, y in BLOCKS]


def site_home():
    """The house nobody will say who it is for. Its board has a plain hole where the sign belongs; the quiet hand is half roped, the warm one
    is still bare ribs. Here everything people do to raise a home can be seen at once."""
    warm = Hand(1, 2.5, 2.9, 36, 2.9, 2.6, 3.0, 1.05, 1.8, 84, skew=0.25, fingers=4, each=3, seed=5)
    quiet = Hand(-1, 2.5, 2.7, 27, 2.4, 2.1, 2.4, 0.95, 1.3, 78, skew=0.2, foot=0.40, fingers=3, each=3, seed=12)
    p = []
    # no two loose ends alike, or from above they are a bunch of fruit: one cut short, one far too long, one over the edge and along the ground
    hood(warm, 2 / 12, whole=True, fresh=True, ends=(1.1, 0.25))
    hood(quiet, 5 / 9, whole=True, fresh=True, ends=(0.5, 1.45, -0.8, (0.8, 1.0), -0.35))
    for h in (warm, quiet):
        p += plinth(h, h.seed)
    p += [o for i, o in enumerate(boards(quiet, 0.02)) if i % 7 != 3]
    p += boards(warm, 0.02)[:7]
    bearers = [warm.at(x, y, 0.22) for x in (0.4, 1.4, 2.3) for y in (-2.4 + x * 0.3, 2.3 - x * 0.35)]
    p += [log(bearers[i:i + 2], 0.10, seed=i) for i in (0, 2, 4)]
    p += ribs(warm, (-1.08, -0.70, -0.30, 0.10, 0.50, 0.90, 1.22), tips=0.35, r=0.085)
    p += ribs(quiet, (-0.95, -0.42, 0.12, 0.66, 1.1), tips=0.35, r=0.075)
    for h, ts in ((warm, (0.36, 0.62, 0.90)), (quiet, (0.72, 0.93))):  # withies hold the ribs apart until the ropes do
        for t in ts:
            ends = (-1.2, 1.3)
            P = [h.on(ends[0] + (ends[1] - ends[0]) * i / 12, t, -0.15) for i in range(13)]
            p.append(tube(P, 0.034, "bark", sides=5, subdiv=2, wobble=0.1, seed=3))
            for th in ((-1.08, -0.70, -0.30, 0.10, 0.50, 0.90) if h is warm else (-0.95, -0.42, 0.12, 0.66, 1.1)):
                p.append(lashing(h.on(th, t, -0.19), h.on(th, t + 0.04) - h.on(th, t - 0.04), 0.095, "linen", 2, 0.02))
    bp, _, m = slab("board", "unfinished", 3.15, 1.98, seed=6, fill=0.62, glass=False)
    p += bp + grip(warm, m, 1.42, 1) + grip(quiet, m, 1.42, -1)
    # both rib-hands are propped while the ropes are still missing
    for y in (-1.7, 0.6):
        top = warm.on(-0.62 if y < 0 else 0.22, 0.97, -0.3)
        p.append(log([(top.x - 0.2, top.y, 0), top], [0.085, 0.07], seed=int(y * 3)))
        p.append(lashing(top - Vector((0, 0, 0.1)), (0, 0, 1), 0.075, "wool", 4))
    # platform on trestles inside the warm hand
    P0 = warm.at(1.05, -0.2)
    t0 = warm.turn() + 90
    plat = []
    for x in (-1.05, 1.05):
        for y in (-1, 1):
            plat.append(log([(x, y * 0.48, 0), (x, y * 0.20, 1.62)], 0.055, seed=y + 4))
        plat += [log([(x, -0.42, 1.52), (x, 0.42, 1.52)], 0.055, seed=2), log([(x, -0.38, 0.55), (x, 0.38, 0.55)], 0.035, seed=5)]
        plat += [lashing((x, y * 0.22, 1.52), (0, 0, 1), 0.07, "linen", 3) for y in (-1, 1)]
    plat += [b((3.1, 0.27, 0.06), "plank", (0.06 * k, (k - 1) * 0.29, 1.58), (0, 0, k - 1), bevel=0.015) for k in range(3)]
    plat += [xf(o, (0.95, 0.05, 1.64)) for o in basket("leafy", 4, 0.8)[:3]]
    for o in plat:
        o.data.transform(Matrix.Translation((P0.x, P0.y, warm.foot - 0.06)) @ Matrix.Rotation(math.radians(t0 + 90), 4, "Z"))
    p += plat
    foot = warm.at(-0.75, 1.35, 0)
    p += ladder(foot, warm.at(0.35, 0.75, warm.foot + 1.62))
    # two fresh boards pinched over the loose courses keep them down until the needle has been through
    for th in (-0.98, 0.98):
        for off in (0.31, -0.27):
            a, c = quiet.on(th, 0.0, off), quiet.on(th, 0.76, off)
            p.append(log([a - (c - a).normalized() * 0.12, a.lerp(c, 0.5) + (quiet.on(th, 0.35, off) - a.lerp(c, 0.5)) * 0.9, c], [0.125, 0.125, 0.11], "fresh", sides=6, wobble=0.03, seed=int(off * 9) + 3))
        a, c = quiet.on(th, 0.66, 0.44), quiet.on(th, 0.66, -0.40)
        p.append(log([a, c], 0.042, "maple", sides=6, seed=4))  # the peg through both
        p += [lashing(quiet.on(th, 0.62, off), quiet.on(th, 0.68, off) - quiet.on(th, 0.56, off), 0.14, "wool", 5, 0.034) for off in (0.31, -0.27)]
    # the seat a roper hangs in, let down on two cords from the rib tips
    hung = -0.42
    c = quiet.on(hung, 0.44, 0.62)
    along = (quiet.on(hung + 0.2, 0.44) - quiet.on(hung - 0.2, 0.44)).normalized()
    outw = quiet.m.to_3x3() @ quiet.norm(hung, 0.44)
    outw.z = 0
    outw.normalize()
    seat = b((0.78, 0.32, 0.055), "plank", (0, 0, 0), bevel=0.02)
    seat.data.transform(Matrix((along, -outw, (0, 0, 1))).transposed().to_4x4())
    seat.data.transform(Matrix.Translation(c))
    p.append(seat)
    for k, q in ((-1, hung - 0.12), (1, hung + 0.12)):
        a = c + along * 0.34 * k
        over = quiet.on(q, 0.80, 0.05)
        p.append(tube([a - Vector((0, 0, 0.04)), a + Vector((0, 0, 0.7)), over + outw * 0.12, over, quiet.on(q, 0.96, -0.2)], 0.021, "linen", sides=5, subdiv=3))
    # the course being sewn: it leaves the wall, runs through the ring and back to the drum
    t = 5.5 / 9
    run = [quiet.on(-1.25 + (0.62 + 1.25) * i / 14, t, 0.02) for i in range(15)]
    outs = [quiet.m.to_3x3() @ quiet.norm(-1.25 + (0.62 + 1.25) * i / 14, t) for i in range(15)]
    ring, dr = Vector((-6.05, 2.05, 1.72)), Vector((-6.9, -0.35, 0))
    off = run[-1]
    hangs = [off.lerp(ring, k / 7) - Vector((0, 0, 1.1 * math.sin(math.pi * k / 7) ** 1.0 * 0.45)) for k in range(1, 7)]
    end = dr + Vector((0.0, 0.40, 1.22))
    hangs += [ring] + [ring.lerp(end, k / 6) - Vector((0, 0, 0.42 * math.sin(math.pi * k / 6))) for k in range(1, 7)]
    path = run + hangs
    rope(path, outs + [Vector((0, 0, 1))] * len(hangs), [0.13] * (len(run) + len(hangs)), STRAWY, sides=8, spread=180, tips=(True, True))
    p += needle(quiet.on(-0.30, t - 0.01, 0.20), quiet.m.to_3x3() @ Vector((0.45, 0.35, 0.75)))
    # three poles carry a ring from an old machine; rope pulled through it is always the same girth
    for k in range(3):
        a = TAU * k / 3 + 0.5
        p.append(log([(ring.x + 0.72 * math.cos(a), ring.y + 0.72 * math.sin(a), 0), (ring.x - 0.10 * math.cos(a), ring.y - 0.10 * math.sin(a), 2.42)], [0.055, 0.042], seed=k + 20))
    p.append(lashing((ring.x, ring.y, 2.15), (0, 0, 1), 0.12, "wool", 5))
    way = (end - hangs[5])
    way.z = 0
    q = way.to_track_quat("Z", "Y").to_matrix().to_4x4()
    band = tube([(0.215 * math.cos(a), 0.215 * math.sin(a), 0) for a in (TAU * i / 18 for i in range(19))], 0.055, "red", sides=8, subdiv=1, cap=False)
    bolts = [ball(0.032, "iron", (0.27 * math.cos(a), 0.27 * math.sin(a), 0), u=6, v=4) for a in (TAU * i / 6 for i in range(6))]
    for o in [band] + bolts:
        o.data.transform(Matrix.Translation(ring) @ q)
        p.append(o)
    p.append(tube([ring + Vector((0, 0, 0.25)), (ring.x, ring.y, 2.12)], 0.018, "iron", sides=5, subdiv=1))
    turn = math.degrees(math.atan2(way.y, way.x))
    p += [xf(o, dr, (0, 0, turn)) for o in drum()]
    coiled(dr, turn, thick=0.115, rounds=5)
    # steam box with the boiler, in front of the quiet hand
    p += [xf(o, (-5.35, -3.7, 0), (0, 0, 62)) for o in trough()]
    # a rib just out of the steam, clamped to a row of pegs until it keeps its curve
    A = Vector((3.4, -5.0, 0))
    bend = [A + Vector((1.9 * math.cos(a) - 1.2, 1.35 * math.sin(a), 0.16)) for a in (math.radians(8 + 150 * i / 10) for i in range(11))]
    p.append(tube([bend[0] - Vector((-0.05, 0.6, 0))] + bend, 0.07, "maple", sides=7, subdiv=2))
    for i in (0, 2, 4, 6, 8, 10):
        c = bend[i] + (A + Vector((-1.2, 0, 0.16)) - bend[i]).normalized() * 0.13
        p.append(log([(c.x, c.y, -0.1), (c.x, c.y, 0.42)], 0.045, "bark", sides=6, seed=i))
    # stone waiting for the warm hand's foot, straw, a length of knotted cord pegged out along the way
    for i, (x, y, z, s) in enumerate(((4.9, -3.6, 0, 1), (5.35, -3.15, 0, 0.9), (4.75, -3.0, 0, 0.8), (5.05, -3.3, 0.34, 0.8), (1.0, -4.3, 0, 0.7))):
        p.append(chisel((0.66 * s, 0.5 * s, 0.38 * s), "stone", 700 + i, cuts=6, depth=(0.82, 0.96), bevel=0.05, loc=(x, y, z - 0.04), rot=(0, 0, i * 47)))
    p += stook((-4.75, 3.35, 0), 5, 1) + stook((-5.75, 4.05, 0), 4, 2)
    knots = [Vector((-0.95, 1.9 - 0.62 * i, 0.30)) for i in range(9)]
    p.append(tube(knots, 0.014, "linen", sides=4, subdiv=1))
    p += [ball(0.042, "wool", k, u=6, v=4) for k in knots]
    p += [log([(k.x, k.y, -0.05), (k.x, k.y, 0.42)], 0.035, "bark", sides=5, seed=2) for k in (knots[0], knots[-1])]
    p += paddle(quiet.on(-0.15, 0.02, 0.62) * 1.0 * Vector((1, 1, 0)), 150, 72)
    # chocks and shavings where the board was trimmed
    rnd = random.Random(4)
    for k in range(12):
        p.append(tube([(1.3 + rnd.uniform(-0.9, 1.0), -3.3 + rnd.uniform(-0.6, 0.6), 0.03) for _ in range(1)] * 1 + [(1.3 + rnd.uniform(-0.9, 1.0), -3.3 + rnd.uniform(-0.6, 0.6), 0.05)], 0.018, "slab", sides=4, subdiv=1) if k < 5 else ball(0.05, "slab", (1.3 + rnd.uniform(-1, 1), -3.3 + rnd.uniform(-0.7, 0.7), 0.02), (1.4, 0.7, 0.3), 6, 4))
    p += [cyl(0.24, 0.5, "bark", 12, 0.03, 1, loc=(1.6, -3.5, 0)), cyl(0.215, 0.012, "slab", 12, 0, 0, loc=(1.6, -3.5, 0.5))]
    adze = [cyl(0.022, 0.62, "maple", 6, 0.005, 1, loc=(0, 0, 0)), b((0.20, 0.05, 0.07), "iron", (0.05, 0, 0.55), bevel=0.01)]
    p += [xf(o, (1.62, -3.45, 0.50), (0, 14, 40)) for o in adze]
    BLOCKS.extend([(-6.9, -0.35), (-6.05, 2.05), (-4.75, 3.35), (-5.75, 4.05), (-7.2, -2.7), (-6.6, -3.0), (-6.0, -3.35), (-5.35, -3.7), (-4.7, -4.05), (-4.1, -4.4), (-7.5, -2.55), (3.4, -4.4), (2.2, -3.7), (1.1, -4.4), (4.95, -3.3), (1.6, -3.5)])
    turned_over(p + ROPES, (warm, quiet))
    return {"site": p}, {}, [], (warm, quiet)


# ------------------------------------------------------------------ light and shade worked out per corner

def hearths(spots):
    out = []
    for loc, power, size in spots:
        l = bpy.data.lights.new("hearth", "POINT")
        l.energy, l.color, l.shadow_soft_size = power, (1, 0.60, 0.27), size
        o = bpy.data.objects.new("hearth", l)
        o.location = loc
        bpy.context.scene.collection.objects.link(o)
        out.append(o)
    return out


def corners(objs, name, kind, spp=24, **kw):
    """Bakes light or shade into a colour per corner of every object."""
    sc = bpy.context.scene
    sc.cycles.samples = spp
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        a = o.data.color_attributes.new(name, "FLOAT_COLOR", "POINT")
        o.data.color_attributes.active_color = a
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.bake(type=kind, target="VERTEX_COLORS", **kw)


def rope_mat(folder):
    mat = bpy.data.materials.new("ROPE")
    mat.use_nodes = True
    g = G(mat)
    bs, out = g.n("ShaderNodeBsdfPrincipled"), g.n("ShaderNodeOutputMaterial")
    c = bpy.data.images.load(os.path.join(folder, "rope.png"))
    n = bpy.data.images.load(os.path.join(folder, "rope_n.png"))
    n.colorspace_settings.name = "Non-Color"
    tint = g.n("ShaderNodeVertexColor", layer_name="shade")
    g.put(bs.inputs["Base Color"], g.mix(1.0, g.n("ShaderNodeTexImage", image=c).outputs[0], tint.outputs[0], "MULTIPLY"))
    g.put(bs.inputs["Normal"], g.n("ShaderNodeNormalMap", {"Color": g.n("ShaderNodeTexImage", image=n).outputs[0]}).outputs[0])
    bs.inputs["Roughness"].default_value = 0.88
    bs.inputs["Metallic"].default_value = 0
    g.put(out.inputs[0], bs.outputs[0])
    STRAW.append(mat)


def shade_ropes(objs):
    """Colour of every corner: what the rope is, times how much sky it sees."""
    import numpy as np
    bpy.context.scene.world.light_settings.distance = 1.6
    corners(objs, "ao", "AO", 16 if "--draft" in sys.argv else 48)
    for o in objs:
        me, n = o.data, len(o.data.vertices)
        a, t = np.empty(n * 4, np.float32), np.empty(n * 4, np.float32)
        me.color_attributes["ao"].data.foreach_get("color", a)
        me.color_attributes["tint"].data.foreach_get("color", t)
        a, t = a.reshape(-1, 4), t.reshape(-1, 4)
        k = np.clip(a[:, :1] * 1.25, 0, 1)
        deep = np.array([[0.36, 0.20, 0.14]])  # shade in straw is warm, never grey
        t[:, :3] *= deep + (1 - deep) * k ** 0.9
        s = me.color_attributes.new("shade", "FLOAT_COLOR", "POINT")
        s.data.foreach_set("color", t.ravel())
        for x in [x for x in ("ao", "tint") if x in me.color_attributes]:
            me.color_attributes.remove(me.color_attributes[x])
        me.color_attributes.active_color = me.color_attributes["shade"]
        me.color_attributes.render_color_index = 0


# ------------------------------------------------------------------ pictures and export

def look(path, cam, at, fov=27, res=(1120, 630), spp=24, lamp=False, day=True):
    """A quick picture of the unbaked home, lit by day or by the great lamp at dusk."""
    sc = bpy.context.scene
    for mat in MATS.values():
        t = mat.node_tree
        g = G.__new__(G)
        g.t = t
        t.links.new(t.nodes["R_color"].outputs[0], t.nodes["BAKE_DIFF"].inputs["Color"])
        t.links.new(t.nodes["R_emit"].outputs[0], t.nodes["BAKE_EMIT"].inputs[0])
        t.nodes["BAKE_EMIT"].inputs[1].default_value = 1.7 if lamp else 0.8
        t.links.new(g.n("ShaderNodeAddShader", {0: t.nodes["BAKE_DIFF"].outputs[0], 1: t.nodes["BAKE_EMIT"].outputs[0]}).outputs[0], t.nodes["OUT"].inputs[0])
    if sc.camera is None:
        c = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
        sc.collection.objects.link(c)
        sc.camera = c
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=60)
        me = bpy.data.meshes.new("ground")
        bm.to_mesh(me)
        o = bpy.data.objects.new("ground", me)
        m = bpy.data.materials.new("ground")
        m.use_nodes = True
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.20, 0.13, 0.085, 1)
        m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1
        me.materials.append(m)
        sc.collection.objects.link(o)
        s = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
        s.rotation_euler = (math.radians(46), 0, math.radians(-48))
        sc.collection.objects.link(s)
        l = bpy.data.objects.new("lamp", bpy.data.lights.new("lamp", "POINT"))
        l.location = (0, -12.5, 5.5)
        sc.collection.objects.link(l)
        sc.world.use_nodes = True
    s, l, c = (bpy.data.objects[n] for n in ("sun", "lamp", "cam"))
    s.data.energy, s.data.angle, s.data.color = (0.3, 0.3, (0.55, 0.7, 1)) if lamp else (4.2, 0.04, (1, 0.84, 0.66))
    l.data.energy, l.data.color, l.data.shadow_soft_size = (7000 if lamp else 0), (1, 0.66, 0.34), 0.25
    bg = sc.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.20, 0.30, 0.62, 1) if lamp else (0.42, 0.42, 0.60, 1)
    bg.inputs[1].default_value = 0.35 if lamp else 0.9
    c.location = cam
    c.rotation_euler = (Vector(at) - Vector(cam)).to_track_quat("-Z", "Y").to_euler()
    c.data.sensor_fit = "VERTICAL"
    c.data.angle_y = math.radians(fov)
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = spp, True, 3
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = 0.35
    sc.render.image_settings.file_format = "JPEG"
    sc.render.image_settings.quality = 92
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def lighten(o):
    """Rough stone hides a coarser mesh: the bevels are kept where they show and thinned elsewhere."""
    if o.data.materials[0].name == "stone" and len(o.data.polygons) > 60:
        m = o.modifiers.new("d", "DECIMATE")
        m.ratio = 0.45
        apply(o)


def game_view(at=(0, 0, 0.8), zoom=1.0):
    d, p = 33 * zoom, math.radians(47)
    return (at[0], at[1] - math.cos(p) * d, at[2] + math.sin(p) * d), at


HOMES = {"loaf": loaf_home, "kettle": kettle_home, "foxes": foxes_home, "hare": hare_home, "chapel": chapel, "smithy": smithy, "keep": storehouse, "site": site_home}
SMALL = ("chapel", "smithy", "keep")  # seen from further off, so half the texture
CLOTH = {"kettle": ("#26406e", "#3f66a0", "#7da2cc"), "foxes": ("#4a3a72", "#71589e", "#a892c8"), "hare": ("#2c5a44", "#4b8562", "#8cb890")}


def main():
    draft, prev = args()
    named = [a for a in sys.argv[1:] if a in HOMES]
    if len(named) != 1:  # one after another, each in a fresh Blender
        for n in named or HOMES:
            subprocess.run([sys.executable, __file__, n] + [a for a in sys.argv[1:] if a.startswith("-")], check=True)
        return
    name = named[0]
    reset()
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([sys.executable, os.path.join(ROOT, "tools", "textures", "make_rope.py"), tmp], check=True)
        rope_mat(tmp)
        for im in bpy.data.images:
            im.pack()
    mats(CLOTH[name]) if name in CLOTH else mats()
    parts, spots, fires, hands = HOMES[name]()
    tally = {}
    for ps in parts.values():
        for o in ps:
            lighten(o)
            k = o.data.materials[0].name
            tally[k] = tally.get(k, 0) + sum(len(f.vertices) - 2 for f in o.data.polygons)
    print("triangles by paint:", tally)
    objs = {n: group(n, ps) for n, ps in parts.items()}
    for n, (at, turn) in spots.items():
        objs[n].location = at
        objs[n].rotation_euler = (0, 0, math.radians(turn))
    bpy.context.view_layer.update()
    straw = group(f"{name}_rope", ROPES)
    if prev:
        shade_ropes([straw])
        views = {"game": game_view((0, 0.6, 1.2), 0.62), "far": game_view((0, 0, 0.8), 1), "side": ((-9, -10, 3.2), (0.2, 0.6, 1.9)), "in": ((-2.6, -5.8, 3.4), (2.6, 0.4, 1.5)), "back": ((5, 13, 6), (0, 0.5, 1.6)), "east": ((19, -10.5, 24.5), (0, 0, 0.8)), "south": ((-14.5, 17.5, 24), (-1.6, -0.2, 0.8)), "yard": ((-10.5, 9.5, 6.5), (-3.4, 0, 1.1))}
        for v in prev.split(","):
            n, _, light = v.partition(":")
            cam, at = views[n]
            look(f"/tmp/w/{name}_{n}{light}.jpg", cam, at, fov=27 if n in ("game", "far") else 38, lamp=light == "lamp", spp=10)

        return

    # light of oven, lantern and candle, kept per corner: it becomes part of the glow that wakes with the village
    everything = list(objs.values())
    kit._route("normal")
    for mat in MATS.values():
        mat.node_tree.links.new(mat.node_tree.nodes["R_color"].outputs[0], mat.node_tree.nodes["BAKE_DIFF"].inputs["Color"])
        mat.node_tree.nodes["BAKE_DIFF"].inputs["Color"].default_value = (0.8, 0.8, 0.8, 1)
    lights = hearths(fires)
    bpy.context.scene.cycles.max_bounces = 4
    if not lights:  # nobody lives here yet
        lights = hearths([((0, 0, -50), 0.001, 0.1)])
    corners(everything, "glow", "DIFFUSE", 8 if draft else 64, pass_filter={"DIRECT", "INDIRECT"})
    for l in lights:
        bpy.data.objects.remove(l)
    shade_ropes([straw])
    plain = bpy.data.materials.new("straw")  # goes out without its picture, which is the same for every home
    plain.use_nodes = True
    plain.node_tree.links.new(plain.node_tree.nodes["Principled BSDF"].inputs["Base Color"], plain.node_tree.nodes.new("ShaderNodeVertexColor").outputs[0])

    def with_straw(objs):
        straw.data.materials.clear()
        straw.data.materials.append(plain)
        straw.select_set(True)
    bake(f"hold_{name}", everything, res=1024 if name in SMALL and not draft else 2048, spp=10, emissive=True, margin=0.002, draft=draft, settle=with_straw, relief=0.5, quality=80)
    print("of rope:", sum(len(q.vertices) - 2 for q in straw.data.polygons), "tris")
    # the picture itself, on one short piece
    ROPES.clear()
    bit = rope([Vector((0, 0, 0)), Vector((0, 0, 1))], [Vector((0, -1, 0))] * 2, [0.1] * 2, STRAWY, sides=3)
    bit.data.color_attributes[0].name = "shade"
    bit.name = bit.data.name = "bit"
    bpy.ops.object.select_all(action="DESELECT")
    bit.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "rope.glb"), use_selection=True, export_image_format="WEBP", export_image_quality=86, export_yup=True, export_apply=False, export_animations=False)
    # what the game must know of it, in the game's axes
    path = os.path.join(ROOT, "src", "maps", "town", "holds.json")
    known = json.load(open(path)) if os.path.exists(path) else {}
    solid = [(x, -y) for x, y in BLOCKS]
    for h in hands:  # circles that keep people out
        ring = resample([h.m @ Vector((*(h.surf(-HALF * 0.93 + 2 * HALF * 0.93 * i / 40, 0.02) - Vector((0.12, 0, 0))).xy, 0)) for i in range(41)], 0.62)
        front = [h.at(0.42, y) for y in [-h.b * 0.8 + h.b * 1.6 * i / 7 for i in range(8)]]
        solid += [(q.x, -q.y) for q in ring + front]
    known[name] = {"solid": [[round(x, 2), round(z, 2)] for x, z in solid]}
    for n, (at, turn) in spots.items():
        known[name][n.split("_")[1]] = {"at": [round(at.x, 3), round(at.z, 3), round(-at.y, 3)], "ry": round(math.radians(turn), 4)}
    lit = [h.on(q[0], q[1], 1.1) for h in hands for q in h.panes]  # where a window's light falls on the ground
    if lit:
        known[name]["panes"] = [[round(q.x, 2), round(-q.y, 2)] for q in lit]
    if name == "loaf":
        c, d = hands[0].at(0.06, -1.42, 0.885), hands[0].m.to_3x3() @ Vector((0, 1, 0))
        known[name]["sill"] = {"at": [round(c.x, 3), round(c.z, 3), round(-c.y, 3)], "ry": round(math.atan2(d.y, d.x), 4)}
    with open(path, "w") as f:
        f.write("{\n" + ",\n".join(f' "{k}": {json.dumps(v)}' for k, v in known.items()) + "\n}\n")


if __name__ == "__main__":
    main()
