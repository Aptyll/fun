"""Boulders, hewn blocks, broken walls and pillars. Flagstones are in paving.py."""
import random

from kit import *

STONE = dict(dark="#6d6470", mid="#978b8e", light="#bcaea6", edge="#e2d3c2", cavity="#2f2233",
             wear=0.8, wear_r=0.04, bump=0.5, ao_dist=0.5, cracks=0.7, rough=0.88, strokes=0.7, pits=0.7, island=0.16,
             chips=0.45, chip_col="#a3958f", runs=0.32, run_col="#5d484a", lichen=0.35)


def build():
    reset()
    paint("stone", **STONE)
    paint("mossy", **{**STONE, "top": "#9a5a30", "crisp_top": True})
    paint("rock", dark="#6b5a5c", mid="#9a8278", light="#c4a690", edge="#e6cfb4", cavity="#33202e",
          top="#9c5f34", crisp_top=True, wear=0.75, wear_r=0.07, bump=0.5, ao_dist=0.9, cracks=0.7, scale=0.8,
          strokes=0.8, pits=0.5, chips=0.35, chip_col="#b39a88", runs=0.4, run_col="#5a4040", lichen=0.3)
    objs = []
    x = 0

    def put(name, parts, w):
        nonlocal x
        objs.append(group(name, parts, (x % 26 - 13, 7 - (x // 26) * 4.4, 0)))
        x += w

    for i, s in enumerate([(1.5, 1.2, 1.0), (2.0, 1.5, 1.3), (1.1, 1.0, 0.8), (2.6, 1.8, 1.7), (0.8, 0.7, 0.5)]):
        put(f"rock{i}", [chisel(s, "rock", 40 + i, cuts=18, depth=(0.68, 0.92), bevel=0.05)], 3)
    put("rockpile", [chisel((1.6, 1.3, 1.1), "rock", 61, 16, bevel=0.05),
                     chisel((1.0, 0.9, 0.7), "rock", 62, 16, bevel=0.05, loc=(1.0, -0.4, 0), rot=(0, 0, 40)),
                     chisel((0.7, 0.6, 0.45), "rock", 63, 14, bevel=0.04, loc=(0.4, -1.0, 0)),
                     chisel((0.9, 0.8, 0.6), "rock", 64, 14, bevel=0.04, loc=(-0.8, -0.7, -0.05), rot=(8, 0, 20))], 4)

    # hewn blocks with knocked corners
    for i, s in enumerate([(1.0, 1.0, 1.0), (1.5, 1.0, 0.9), (1.1, 0.9, 1.6), (0.8, 0.8, 0.6), (1.9, 0.9, 0.7)]):
        put(f"block{i}", [chisel(s, "mossy", 80 + i, cuts=5, depth=(0.80, 0.94), bevel=0.03, nicks=9)], 3)

    # broken wall runs
    x += 3  # walls reach left of their origin; touching a neighbour would bake it black
    for w in range(2):
        parts = []
        r = random.Random(300 + w)
        z = 0
        for row in range(5):
            h = r.uniform(0.62, 0.85)
            cx = -2.4 + (row % 2) * 0.4
            limit = 2.6 - max(0, row - 1) * r.uniform(0.7, 1.15)
            while cx < limit:
                L = r.uniform(0.8, 1.6)
                parts.append(chisel((L, r.uniform(0.95, 1.15), h), "mossy", r.randrange(9999), cuts=4,
                                    depth=(0.86, 0.97), bevel=0.03, nicks=5,
                                    loc=(cx + L / 2, r.uniform(-0.09, 0.09), z), rot=(0, 0, r.uniform(-3.5, 3.5))))
                cx += L + 0.02
            z += h - 0.01
        put(f"wall{w}", parts, 6)

    # pillar with plinth and broken crown
    p = [chisel((1.5, 1.5, 0.45), "mossy", 21, 0, bevel=0.03, nicks=10), chisel((1.2, 1.2, 0.25), "mossy", 22, 0, bevel=0.025, nicks=6, loc=(0, 0, 0.45))]
    z = 0.7
    for k in range(4):
        h = [0.95, 0.8, 1.0, 0.7][k]
        p.append(cyl(0.46 - k * 0.015, h - 0.02, "stone", sides=8, bevel=0.06, loc=(0.02 * k, 0, z), rot=(0, 0, k * 9)))
        z += h
    put("pillar_broken", p + [chisel((0.85, 0.85, 0.6), "stone", 7, 12, bevel=0.05, loc=(0.05, 0, z - 0.12))], 3)
    p2 = [chisel((1.5, 1.5, 0.45), "mossy", 31, 0, bevel=0.03, nicks=10), chisel((1.2, 1.2, 0.25), "mossy", 32, 0, bevel=0.025, nicks=6, loc=(0, 0, 0.45))]
    p2 += [cyl(0.48, 1.3, "stone", sides=8, bevel=0.06, loc=(0, 0, 0.7 + k * 1.31), rot=(0, 0, k * 7)) for k in range(3)]
    p2 += [chisel((1.15, 1.15, 0.3), "stone", 33, 0, bevel=0.025, nicks=5, loc=(0, 0, 4.62)), chisel((1.5, 1.5, 0.4), "mossy", 34, 1, (0.86, 0.9), bevel=0.03, nicks=12, loc=(0, 0, 4.92))]
    put("pillar", p2, 3)
    # stairs
    put("steps", [chisel((3.2, 2.0 - k * 0.5, 0.26), "mossy", 50 + k, 0, bevel=0.025, nicks=12, loc=(0, k * 0.25, k * 0.26)) for k in range(4)], 5)
    return objs


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    bake("stone", o, 2048, spp=5, draft=draft)
    if prev:
        preview("stone", o, prev, cam=(0, -30, 24), look=(0, -1, 0), fov=44)
