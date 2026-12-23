"""The old sky harbour of Golden Reach: a mooring pier on tall piles, the crane that loaded the ships, and a flat-topped thorn tree.

Piers run towards +X from their near end, deck at z = 0. Paint and plank bars come from skyship.py, so ship and harbour match.
"""
import random

from kit import *
from skyship import mats, strip


def plank(a, b, w, t, mat, sag=0.0):
    """Board from a to b, lying flat, `w` wide."""
    a, b = Vector(a), Vector(b)
    s = (b - a).cross(Vector((0, 0, 1))).normalized() * w / 2
    up = Vector((0, 0, t))
    mid = (a + b) / 2 - Vector((0, 0, sag))
    return strip([[p - s + up, p + s + up, p + s, p - s] for p in (a, mid, b)], mat)


def bent(x, w, r, low, lean=0.0):
    """Two piles and the beams that tie them."""
    P = []
    for s in (-1, 1):
        y = s * w * 0.42
        P.append(tube([(x + lean, y * 1.35, low), (x + lean * 0.5, y * 1.15, low * 0.5), (x, y, 0.55 + r.uniform(0, 0.5))], [0.24, 0.23, 0.2], "wood", 9, subdiv=3, wobble=0.03, seed=int(x * 7 + s)))
        P.append(xf(lathe([(0.19, -0.1), (0.27, -0.07), (0.27, 0.07), (0.19, 0.1)], "rope", 10), (x, y, 0.28)))
        P.append(xf(lathe([(0.2, -0.05), (0.27, -0.04), (0.27, 0.04), (0.2, 0.05)], "iron", 10), (x, y * 1.02, -0.62)))
    P.append(box((0.28, w * 1.12, 0.3), "wood", 0.03, loc=(x, 0, -0.33)))
    for z in (-2.6, -6.2):
        P.append(box((0.2, w * 1.1, 0.22), "wood", 0.03, loc=(x + lean * z / low, 0, z)))
    P.append(tube([(x + 0.12, -w * 0.45, -0.6), (x + 0.12, w * 0.5, -2.6)], 0.085, "wood", 6, subdiv=1))
    P.append(tube([(x - 0.12, w * 0.48, -2.7), (x - 0.12, -w * 0.52, -6.1)], 0.085, "wood", 6, subdiv=1))
    return P


def pier(seed, length, w, torn=0.0, low=-15.0):
    r = random.Random(seed)
    P = []
    n = max(2, round(length / 3.6))
    for k in range(n + 1):
        P += bent(k * length / n * (0.97 if torn else 1), w, r, low, r.uniform(-0.6, 0.6))
    for y in (-w * 0.36, 0, w * 0.36):
        end = length * (1 - torn * r.uniform(0.0, 0.25))
        P.append(plank((-0.3, y, -0.2), (end, y, -0.2 - torn * 0.25), 0.2, 0.2, "wood"))
    x = -0.2
    while x < length:
        gone = x / length > 0.62 and r.random() < torn * 0.62
        if not gone and r.random() > 0.05:
            j = 0.35 if torn and x / length > 0.5 else 0.12
            tip = -torn * 0.3 * max(0, x / length - 0.6) * 2
            P.append(plank((x + r.uniform(-j, j) * 0.4, -w / 2 - r.uniform(0, 0.3), r.uniform(0, 0.03) + tip), (x + r.uniform(-j, j) * 0.4, w / 2 + r.uniform(0, 0.3) - (r.uniform(0, w * 0.5) if torn and r.random() < 0.3 else 0), r.uniform(0, 0.03) + tip),
                           r.uniform(0.27, 0.36), 0.07, r.choice(["deck", "deck", "deck", "wood"]), 0.02))
        x += 0.385
    # rope rail on the far side, bollards on the near one
    for s in (-1, 1):
        for k in range(n):
            x0, x1 = k * length / n, (k + 1) * length / n
            if torn and x1 > length * 0.7:
                continue
            P.append(tube([(x0, s * w * 0.42, 0.42), ((x0 + x1) / 2, s * w * 0.44, 0.12), (x1, s * w * 0.42, 0.42)], 0.045, "rope", 6, subdiv=5))
    P.append(lathe([(0.02, 0.62), (0.24, 0.56), (0.24, 0.46), (0.13, 0.4), (0.13, 0.12), (0.26, 0.05), (0.26, 0)], "iron", 12, loc=(length * 0.3, -w * 0.2, 0.06)))
    P.append(xf(tube([(0.2 * math.cos(k * 0.8), 0.2 * math.sin(k * 0.8), k * 0.012) for k in range(26)], 0.035, "rope", 5, subdiv=1), (length * 0.3, -w * 0.2, 0.14)))
    return P


def crane():
    """Harbour derrick: braced mast, long jib, a drum of rope and a hook. 8 m tall."""
    P = [box((2.6, 2.4, 0.35), "wood", 0.05, loc=(0, 0, 0.1)), box((2.3, 0.35, 0.3), "iron", 0.03, loc=(0, -0.8, 0.42)), box((2.3, 0.35, 0.3), "iron", 0.03, loc=(0, 0.8, 0.42))]
    P.append(tube([(0, 0, 0.2), (0, 0, 4), (0.1, 0, 7.6)], [0.27, 0.23, 0.17], "wood", 10, subdiv=3))
    for x, y in ((-1.1, -0.95), (-1.1, 0.95), (1.0, 0.95)):
        P.append(tube([(x, y, 0.4), (0, 0, 4.4)], 0.1, "wood", 7, subdiv=2))
    for z in (1.2, 4.4, 7.3):
        P.append(lathe([(0.2, -0.13), (0.31, -0.1), (0.31, 0.1), (0.2, 0.13)], "iron" if z != 7.3 else "brass", 12, loc=(0.03, 0, z)))
    tip = Vector((6.6, 0, 7.9))
    for y in (-0.17, 0.17):
        P.append(tube([(0.2, y, 1.7), (3.4, y, 4.75), tip + Vector((0, y * 0.4, 0))], [0.13, 0.12, 0.09], "wood", 8, subdiv=3))
    for f in (0.2, 0.4, 0.6, 0.8):
        p = Vector((0.2, 0, 1.7)).lerp(tip, f)
        P.append(xf(lathe([(0.02, -0.1), (0.05, -0.1), (0.05, 0.1), (0.02, 0.1)], "iron", 8), p, (90, 0, 0), (1, 1, 2.4)))
    P.append(xf(arc(0.1, 0.34, -0.09, 0.09, 0, 360, "red", 18, 0.03, 0.01), tip, (90, 0, 0)))
    P.append(tube([(0.1, 0, 7.5), tip], 0.03, "rope", 5, subdiv=1))
    P.append(tube([(-1.0, 0, 0.6), (0.1, 0, 7.5)], 0.03, "rope", 5, subdiv=1))
    P.append(tube([tip + Vector((0.32, 0, 0)), tip + Vector((0.34, 0, -2)), tip + Vector((0.3, 0.05, -4.4))], 0.035, "rope", 6, subdiv=2))
    P.append(tube([tip + Vector((0.3, 0.05, -4.3)), tip + Vector((0.3, 0.05, -4.75)), tip + Vector((0.5, 0.05, -5.0)), tip + Vector((0.3, 0.05, -5.25)), tip + Vector((0.08, 0.05, -5.05))], [0.09, 0.07, 0.07, 0.06, 0.02], "iron", 8, subdiv=4))
    # winding drum and its wheel
    P.append(cyl(0.36, 1.1, "rope", 16, 0.02, loc=(-0.15, 0.55, 1.1), rot=(90, 0, 0)))
    for y in (-0.62, 0.62):
        P.append(xf(arc(0.12, 0.58, -0.05, 0.05, 0, 360, "red", 20, 0.03, 0.01), (-0.15, y, 1.1), (90, 0, 0)))
    P.append(xf(arc(0.5, 0.62, -0.04, 0.04, 0, 360, "brass", 20, 0.02, 0.01), (-0.15, -0.86, 1.1), (90, 0, 0)))
    for k in range(6):
        a = k * TAU / 6
        P.append(tube([(-0.15, -0.86, 1.1), (-0.15 + 0.56 * math.cos(a), -0.86, 1.1 + 0.56 * math.sin(a))], 0.03, "brass", 5, subdiv=1))
    return P


#           where each bough ends; src/maps/reach/thorn.ts grows a flat crown on every one
BOUGHS = [(-1.9, 0.5, 3.7), (0.2, 1.7, 4.5), (2.1, 0.2, 3.9), (0.4, -1.6, 3.4), (-0.4, 0.1, 5.0)]


def thorn():
    """Umbrella thorn: a leaning trunk that forks low into boughs which level off under flat crowns."""
    r = random.Random(3)
    fork = Vector((0.25, 0, 1.45))
    P = [tube([(-0.15, 0, -0.4), (-0.02, 0.02, 0.4), (0.18, -0.03, 1.0), fork], [0.42, 0.30, 0.25, 0.24], "bark", 11, subdiv=5, wobble=0.05, seed=2)]
    for k in range(5):
        a = k * TAU / 5 + 0.3
        P.append(tube([(0, 0, 0.35), (math.cos(a) * 0.42, math.sin(a) * 0.42, 0.04), (math.cos(a) * 0.95, math.sin(a) * 0.95, -0.22)], [0.2, 0.15, 0.05], "bark", 7, subdiv=3))
    for x, y, z in BOUGHS:
        e = Vector((x, y, z))
        m = fork.lerp(e, 0.45) + Vector((0, 0, 0.42 if z < 4.2 else 0.0))
        P.append(tube([fork - Vector((0, 0, 0.15)), m, e], [0.19, 0.125, 0.055], "bark", 8, subdiv=5, wobble=0.04, seed=int(x * 9)))
        for k in range(4):
            a = r.uniform(0, TAU)
            f = r.uniform(0.62, 0.85)
            b = m.lerp(e, f)
            P.append(tube([b, b + Vector((math.cos(a) * 0.45, math.sin(a) * 0.45, 0.22)), b + Vector((math.cos(a) * 1.0, math.sin(a) * 1.0, 0.34))], [0.055, 0.035, 0.012], "bark", 5, subdiv=2))
    return P


def build():
    reset()
    mats()
    paint("bark", dark="#4a332c", mid="#7c5a45", light="#b08a68", edge="#e2bd90", cavity="#22141a", wear=0.5, wear_r=0.02, bump=0.6, ao_dist=0.4, scale=1.5, streak=(3, 3, 0.5), island=0.2)
    return [group("pier", pier(4, 7.2, 2.6), (-12, 0, 0)), group("pier_end", pier(9, 7.2, 2.6, 1.0), (0, 0, 0)), group("crane", crane(), (0, 12, 0)), group("thorn", thorn(), (-10, 12, 0))]


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    print({x.name: sum(len(p.vertices) - 2 for p in x.data.polygons) for x in o}, flush=True)
    if prev:
        preview("harbour", o, prev, cam=(0, -34, 24), look=(-1, 3, 0), fov=40, res=(1440, 900), spp=8)
    else:
        bake("harbour", o, 1024, spp=4, draft=draft, margin=0.003)
