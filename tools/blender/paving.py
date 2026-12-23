"""Flagstones worn round, cracked and broken, with the rubble they shed.

Kept apart from the other stone so the path gets its own full atlas; it fills half the screen.
Sizes are in 0.8 m cells and must match the grid in src/world/terrain.ts.
"""
import random

from kit import *

CELL = 0.8
SIZES = {"s": (1, 1), "m": (2, 1), "l": (2, 2), "x": (3, 2)}


def outline(a, b, rnd):
    """Rectangle with wandering sides and rounded or snapped corners, never larger than its cell."""
    w, h = a * CELL / 2 - 0.008, b * CELL / 2 - 0.008
    pts = []
    cs = [(-w, -h), (w, -h), (w, h), (-w, h)]
    cut = [rnd.choice((0.03, 0.05, 0.05, 0.08, 0.17)) * rnd.uniform(0.8, 1.2) for _ in cs]
    for k in range(4):
        (x0, y0), (x1, y1) = cs[k], cs[(k + 1) % 4]
        L = math.hypot(x1 - x0, y1 - y0)
        dx, dy = (x1 - x0) / L, (y1 - y0) / L
        t0, t1 = cut[k], L - cut[(k + 1) % 4]
        n = max(2, round((t1 - t0) / 0.21))
        lean = rnd.uniform(0, 0.03)
        for i in range(n + 1):
            t = t0 + (t1 - t0) * i / n
            if 0 < i < n:
                t += rnd.uniform(-0.05, 0.05)
            q = lean * t / L + rnd.uniform(0, 0.018) + (0.035 if rnd.random() < 0.1 and 0 < i < n else 0)
            pts.append((x0 + dx * t - dy * q, y0 + dy * t + dx * q))
    return pts


def split(pts, rnd, i, j):
    """Break an outline in two along a jagged line between points i and j."""
    a, b = Vector(pts[i]), Vector(pts[j])
    d = b - a
    n = max(3, round(d.length / 0.17))
    side = Vector((-d.y, d.x)).normalized()
    line = [a + d * (k / n) + side * rnd.uniform(-0.055, 0.055) for k in range(1, n)]
    line = [tuple(p) for p in line]
    return pts[i:j + 1] + line[::-1], pts[j:] + pts[:i + 1] + line


def shrink(pts, d):
    """Open the crack by pulling every point toward the inside."""
    n, out = len(pts), []
    for i in range(n):
        p, a, b = Vector(pts[i]), Vector(pts[i - 1]), Vector(pts[(i + 1) % n])
        u, v = (p - a).normalized(), (b - p).normalized()
        m = Vector((-(u + v).y, (u + v).x))
        out.append(tuple(p + (m.normalized() if m.length > 1e-4 else Vector((-u.y, u.x))) * d))
    return out


def cracked(a, b, rnd, pieces):
    whole = [outline(a, b, rnd)]
    while len(whole) < pieces:
        k = max(range(len(whole)), key=lambda q: len(whole[q]))
        p = whole.pop(k)
        n = len(p)
        i = rnd.randrange(n // 3)
        j = min(n - 2, i + n // 2 + rnd.randint(-1, 1))
        whole += split(p, rnd, i, j)
    return [shrink(p, 0.007) for p in whole]


def build():
    reset()
    base = dict(dark="#5f5662", mid="#8b7f82", light="#b3a69e", edge="#d9cabb", cavity="#2b2030", wear=0.8, wear_r=0.022,
                bump=0.5, ao_dist=0.22, rough=0.9, scale=1.25, cracks=0.55, strokes=0.85, pits=0.6, lichen=0.22,
                chips=0.3, chip_col="#a99c96", island=0.10, height_out=True)
    paint("flag", **base)
    objs, x = [], 0

    def put(name, parts):
        nonlocal x
        objs.append(group(name, parts, (x % 24 - 12, 8 - (x // 24) * 2.6, 0)))
        x += 3

    def stone(p, rnd, tilt=0.0, sink=0.0):
        return flag(p, 0.3 - sink, "flag", rnd.randrange(9999), rot=(rnd.uniform(-tilt, tilt), rnd.uniform(-tilt, tilt), 0))

    for key, (a, b) in SIZES.items():
        for i in range({"s": 4, "m": 4, "l": 3, "x": 2}[key]):
            rnd = random.Random(f"{key}{i}")
            put(f"{key}{i}", [stone(outline(a, b, rnd), rnd)])
        # cracked in place, then the same idea with pieces gone for the crumbling edges
        for i in range(2):
            rnd = random.Random(f"{key}crack{i}")
            ps = cracked(a, b, rnd, 2 + i + (key in "lx"))
            put(f"{key}_crack{i}", [stone(p, rnd, 1.3, rnd.uniform(0, 0.018)) for p in ps])
        for i in range(2):
            rnd = random.Random(f"{key}broke{i}")
            ps = cracked(a, b, rnd, 3 + i)
            ps.sort(key=len)
            put(f"{key}_broke{i}", [stone(p, rnd, 3.0, rnd.uniform(0, 0.05)) for p in ps[1:]])
    for i in range(4):
        put(f"chip{i}", [chisel((0.3, 0.22, 0.13), "flag", 700 + i, cuts=7, depth=(0.6, 0.9), bevel=0)])
    return objs


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    if prev:
        preview("paving", o, prev, cam=(0, -20, 20), look=(0, 2, 0), fov=50, res=(1600, 900), spp=8)
    else:
        bake("paving", o, 2048, spp=5, draft=draft)
