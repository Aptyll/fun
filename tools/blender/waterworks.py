"""Moonwater Gardens landmarks: the great water wheel with its frame, the round garden gate and pieces of fallen aqueduct.

The wheel turns in play, so it is a model of its own with its origin on the axle. The axle runs along x.
"""
from garden import STONE, arch, courses, pier
from kit import *
from machines import bolt, mats

AXLE, RIM, HALF = 2.6, 2.75, 0.92  # height of the axle, radius of the wheel, half its width


def on_axle(x, r, a, size, mat, bevel=0.02, tilt=0.0):
    """A box standing on the wheel at radius `r`, angle `a` (degrees round the axle): size is (along x, along the rim, outward)."""
    b = box(size, mat, bevel, 1, rot=(tilt, 0, 0))
    return xf(b, (x, -r * math.sin(math.radians(a)), r * math.cos(math.radians(a))), (a, 0, 0))


def wheel():
    p, flat = [], (0, 90, 0)
    for s in (-1, 1):
        x = s * HALF
        p.append(arc(RIM - 0.42, RIM - 0.04, -0.07, 0.07, 0, 360, "iron", 42, 0, 0.02, loc=(x, 0, 0), rot=flat))
        for k in range(7):
            a = k * 360 / 7
            p.append(arc(RIM - 0.36, RIM + 0.03, -0.1, 0.1, a + 2.5, a + 48.9, "red", 7, 0, 0.03, loc=(x + s * 0.03, 0, 0), rot=flat))
            p.append(arc(RIM - 0.38, RIM + 0.05, -0.11, 0.11, a - 2, a + 2, "brass", 1, 0, 0.015, loc=(x + s * 0.03, 0, 0), rot=flat))
            p.append(arc(RIM - 0.24, RIM - 0.1, 0.0, 0.112, a + 18, a + 33, "marking", 3, 0, 0, loc=(x + s * 0.03, 0, 0), rot=(0, 90 * s, 0)))
        for k in range(7):
            a = k * 360 / 7 + 25.7
            p.append(on_axle(x, 0.4, a, (0.13, 0.24, RIM - 0.8), "red", 0.03))
            p.append(on_axle(x, 0.42, a, (0.19, 0.34, 0.3), "iron", 0.03))
            p.append(on_axle(x, RIM - 0.62, a, (0.19, 0.34, 0.26), "iron", 0.03))
        p.append(cyl(0.56, 0.2, "red", 20, 0.04, loc=(x - 0.1 + s * 0.02, 0, 0), rot=flat))
        p.append(arc(0.3, 0.42, 0.1, 0.17, 0, 360, "glow", 20, 0, 0.01, loc=(x + s * 0.02, 0, 0), rot=(0, 90 * s, 0)))
        p.append(cyl(0.24, 0.24, "brass", 14, 0.04, loc=(x + s * 0.06, 0, 0), rot=(0, 90 * s, 0)))
    p.append(cyl(0.34, HALF * 2, "iron", 16, 0.03, loc=(-HALF, 0, 0), rot=flat))
    p.append(arc(RIM - 0.62, RIM - 0.56, -HALF, HALF, 0, 360, "wood", 28, 0, 0, rot=flat))  # the drum behind the buckets
    for k in range(14):
        a = k * 360 / 14
        # each bucket is a board and a lip, leaning so it holds water on the way down
        p.append(on_axle(0, RIM - 0.6, a, (HALF * 2 - 0.12, 0.07, 0.62), "wood", 0.015, 14))
        p.append(on_axle(0, RIM - 0.06, a + 3.4, (HALF * 2 - 0.12, 0.30, 0.06), "wood", 0.015))
        p.append(on_axle(0, RIM - 0.02, a + 3.4, (0.12, 0.34, 0.06), "iron", 0.01))
    return p


def frame():
    p = [cyl(0.15, 5.3, "iron", 14, 0.02, loc=(-2.65, 0, AXLE), rot=(0, 90, 0))]
    for s in (-1, 1):
        x = s * 2.42
        p += [chisel((1.05, 3.3, 0.5), "moon", 11 + s, 1, (0.93, 0.98), bevel=0.05, nicks=10, loc=(x, 0, -0.2)),
              chisel((0.8, 1.5, 0.3), "moon", 14 + s, 1, (0.93, 0.98), bevel=0.05, nicks=6, loc=(x, 0, 0.28))]
        for q in (-1, 1):
            p.append(tube([(x, q * 1.35, 0.25), (x, q * 1.1, 0.9), (x, q * 0.3, 2.35)], 0.15, "red", 12, subdiv=3))
            p.append(cyl(0.25, 0.16, "iron", 12, 0.03, loc=(x, q * 1.36, 0.26)))
            p.append(tube([(x, q * 0.98, 1.1), (x, q * 0.9, 1.27)], 0.18, "ceramic", 12, subdiv=1))
            p.append(tube([(x, q * 0.62, 1.75), (x, q * 0.56, 1.86)], 0.158, "marking", 12, subdiv=1))
        p.append(tube([(x, -0.85, 1.25), (x, 0.85, 1.25)], 0.08, "iron", 10, subdiv=1))
        p.append(prism([(-0.42, -0.35), (0.42, -0.35), (0.5, 0.1), (0.3, 0.42), (-0.3, 0.42), (-0.5, 0.1)], 0.5, "red", 0.05, loc=(x, 0, AXLE), rot=(0, 0, 90)))
        p.append(cyl(0.29, 0.62, "brass", 16, 0.04, loc=(x - 0.31, 0, AXLE), rot=(0, 90, 0)))
        p.append(cyl(0.17, 0.72, "iron", 12, 0.04, loc=(x - 0.36, 0, AXLE), rot=(0, 90, 0)))
        p += [bolt(x + 0.18, q * 0.22, AXLE + 0.41, 0.05) for q in (-1, 1)] + [bolt(x - 0.18, q * 0.22, AXLE + 0.41, 0.05) for q in (-1, 1)]
    # what the wheel drives: a gear case with two lit gauges, and a fat pipe into the ground
    p += [box((0.7, 1.25, 1.0), "red", 0.09, taper=0.88, loc=(3.2, -0.1, 0.1)), box((0.8, 1.38, 0.16), "iron", 0.03, loc=(3.2, -0.1, 0.0)),
          box((0.5, 0.9, 0.12), "iron", 0.03, loc=(3.2, -0.1, 1.08)),
          tube([(3.2, 0.15, 1.12), (3.2, 0.15, 1.5), (3.05, 0.1, 1.95), (2.7, 0.02, 2.3)], 0.11, "iron", 10, ridges=0, subdiv=4),
          tube([(3.3, -0.45, 0.62), (3.62, -0.6, 0.66), (3.86, -0.68, 0.4), (3.9, -0.7, -0.15)], 0.17, "red", 12, subdiv=4),
          cyl(0.25, 0.12, "iron", 12, 0.02, loc=(3.9, -0.7, -0.02)), cyl(0.21, 0.1, "ceramic", 12, 0.02, loc=(3.58, -0.6, 0.66), rot=(0, 90, -20))]
    for y in (-0.45, 0.15):
        p += [box((0.34, 0.05, 0.34), "iron", 0.02, 1, loc=(3.2 + (y + 0.15) * 0.62, -0.73, 0.42), rot=(4, 0, 0)), box((0.22, 0.04, 0.22), "glow", 0.015, 1, loc=(3.2 + (y + 0.15) * 0.62, -0.765, 0.48), rot=(4, 0, 0))]
    return p


def gate():
    """A round gate in a short run of wall: you walk through a full moon."""
    p, C, n = [], 1.72, 18
    for i in range(n):
        a, long = 360 * i / n - 90, 0.62 if i % 3 == 0 else 0.5
        p.append(arc(1.9, 1.9 + long, -0.46 - 0.05 * (i % 3 == 0), 0.46 + 0.05 * (i % 3 == 0), a + 0.5, a + 19.5, "moon", 2, 0, 0.035, loc=(0, 0, C), rot=(90, 0, 0)))
    p.append(arc(1.82, 1.93, -0.3, 0.3, 0, 360, "brass", 40, 0, 0.02, loc=(0, 0, C), rot=(90, 0, 0)))
    z, k = -0.4, 0
    while z < 2.35:
        h = 0.5
        d = max(abs(z + h * 0.3 - C), 0)
        inner = math.sqrt(max(0.0, 2.3 ** 2 - d * d))
        for s in (-1, 1):
            w = 3.55 - inner
            p += courses(w, 0.72, z, z + h, 40 + k, h, x=s * (inner + w / 2), per=max(1, round(w / 0.85)))
            k += 1
        z += h
    for s in (-1, 1):
        for i in range(2):
            p.append(chisel((0.86, 1.0, 0.22), "moon", 60 + i + s * 3, 1, (0.94, 0.99), bevel=0.035, nicks=7, loc=(s * (2.72 + i * 0.86), 0, 2.58)))
        p.append(chisel((0.9, 0.98, 3.2), "moon", 70 + s, 0, bevel=0.04, nicks=8, loc=(s * 3.9, 0, -0.4)))
        p.append(chisel((1.12, 1.2, 0.22), "moon", 73 + s, 0, bevel=0.04, nicks=8, loc=(s * 3.9, 0, 2.8)))
        p.append(lathe([(0.05, 0), (0.2, 0.02), (0.15, 0.1), (0.29, 0.23), (0.33, 0.38), (0.24, 0.56), (0.1, 0.72), (0.02, 0.82)], "moon", 14, loc=(s * 3.9, 0, 3.02)))
    return p


def fallen():
    # one leg and most of an arch still standing
    a = 2.6
    yield "ruin_arch", pier(-a, 81) + arch(0, 82, a0=78) + [
        chisel((0.9, 1.3, 0.6), "moon", 83, 6, (0.8, 0.95), bevel=0.05, nicks=8, loc=(1.3, 0.5, -0.15), rot=(8, 12, 30)),
        chisel((0.7, 0.9, 0.5), "moon", 84, 6, (0.8, 0.95), bevel=0.05, nicks=8, loc=(2.3, -0.6, -0.15), rot=(-6, 9, 70))], BAY_W
    # a slice of arch lying where it fell, half under water
    yield "ruin_ring", [arc(1.98, 2.5, -0.72, 0.72 + 0.06 * (i % 2), i * 16.4 + 0.5, i * 16.4 + 15.9, "moon", 2, 0, 0.04, loc=(0, -1.9, 0.1), rot=(12, -9, 38)) for i in range(5)] + [
        chisel((0.8, 1.2, 0.55), "moon", 91, 5, (0.8, 0.95), bevel=0.05, nicks=8, loc=(-1.6, 0.9, -0.2), rot=(10, 6, 20))], 6.2


BAY_W = 7.4


def build():
    reset()
    mats()
    paint("moon", **STONE)
    paint("wood", dark="#453a3c", mid="#6f5c50", light="#9a8468", edge="#cbb490", cavity="#1a1822", top="#4d6248", crisp_top=True,
          wear=0.7, wear_r=0.03, bump=0.6, ao_dist=0.3, scale=1.8, streak=(0.2, 1, 1), rough=0.75)
    objs, x = [], -18.0
    for name, parts, w in [("wheel", wheel(), 7.0), ("wheel_frame", frame(), 7.6), ("moon_gate", gate(), 10), *fallen()]:
        objs.append(group(name, parts, (x + w / 2, 0, 3 if name == "wheel" else 0)))
        x += w
    return objs


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    if prev:
        preview("waterworks", o, prev, cam=(1, -34, 26), look=(1, -1, 2), fov=52, res=(1600, 720), spp=10)
    else:
        bake("waterworks", o, 2048, spp=4, emissive=True, draft=draft)
