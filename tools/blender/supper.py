"""The supper of the forty: one long table, laid for everybody who lives in Hearthwick, bent halfway round the great lamp so that each of them can
see it. It has stood like this for nine days. Also the nine loaves on the baker's sill, one for each day her husband has not come home.
The table's origin is the lamp's foot. It curves from north to west; leaves lie on it while the village sleeps, and food once people are home.
"""
import random

from frost import beam
from kit import *
from market import mats as market_mats
from town import b, seen, turn

A0, A1 = 78, 172  # degrees from east, counted over north
IN, OUT = 5.64, 6.60  # the table top's edges
TOP = 0.80
SEATS = 20  # on each side


def mats():
    market_mats()
    paint("autumn", dark="#a8481e", mid="#d8742c", light="#f4ac4c", edge="#ffdc90", cavity="#5a2418", wear=0.4, wear_r=0.01, bump=0.1, ao_dist=0.05, scale=5, island=0.9)
    paint("stale", dark="#6d4a34", mid="#96704c", light="#b89468", edge="#d8bc90", cavity="#3a241c", wear=0.5, wear_r=0.02, bump=0.5, ao_dist=0.1, scale=5, island=0.5)
    paint("soup", dark="#a4561e", mid="#cf7c2c", light="#eeaa50", edge="#f8d08c", cavity="#6a3414", wear=0.1, bump=0.1, ao_dist=0.05, scale=6, rough=0.45)
    paint("clay", dark="#8d6a50", mid="#c09a74", light="#e2c49c", edge="#f8e8c8", cavity="#4a3028", wear=0.7, wear_r=0.02, bump=0.12, ao_dist=0.12, scale=3, island=0.35, rough=0.6)


def at(r, a, z=0.0):
    q = math.radians(a)
    return (r * math.cos(q), r * math.sin(q), z)


def seats():
    """Middle of every place: (side, number, angle, radius of the plate)."""
    step = (A1 - A0) / SEATS
    return [(s, k, A0 + (k + 0.5) * step, 5.86 if s == 0 else 6.38) for s in (0, 1) for k in range(SEATS)]


def boards(r0, r1, z, h, seed, spans, lanes):
    """A curved top of planks laid end to end, each a little longer, higher or shorter than the next."""
    r, p, w = random.Random(seed), [], (r1 - r0) / lanes
    for lane in range(lanes):
        a = A0 - r.uniform(0, 1.0)
        end = A1 + r.uniform(0, 1.0)
        n = spans + lane % 2
        cuts = [a + (end - a) * (i + (r.uniform(-0.18, 0.18) if 0 < i < n else 0)) / n for i in range(n + 1)]
        for q0, q1 in zip(cuts, cuts[1:]):
            dz = r.uniform(-0.006, 0.006)
            p.append(arc(r0 + lane * w + 0.006, r0 + (lane + 1) * w - 0.006, z - h + dz, z + dz, q0 + 0.07, q1 - 0.07, "timber", max(3, round((q1 - q0) / 3)), 0.004, 0.014))
    return p


def table():
    r = random.Random(40)
    p = boards(IN, OUT, TOP, 0.07, 41, 5, 4)
    n = 7
    for k in range(n):  # trestles
        a = A0 + 3 + (A1 - A0 - 6) * k / (n - 1)
        mid = (IN + OUT) / 2
        for s in (-1, 1):
            p.append(beam(at(mid + s * 0.40, a, 0), at(mid + s * 0.16, a, TOP - 0.1), 0.1, 0.1, "timber_up", seed=420 + k * 2 + s))
        p.append(beam(at(IN + 0.06, a, TOP - 0.11), at(OUT - 0.06, a, TOP - 0.11), 0.12, 0.09, "timber_up", seed=440 + k))
        p.append(beam(at(mid - 0.27, a, 0.34), at(mid + 0.27, a, 0.34), 0.07, 0.07, "timber_up", seed=450 + k))
    # benches: seven on each side, none of them quite in line
    for s, (r0, r1) in enumerate(((4.98, 5.28), (6.96, 7.26))):
        m, w = 7, (A1 - A0) / 7
        for k in range(m):
            a, dr = A0 + (k + 0.5) * w, r.uniform(-0.05, 0.05)
            half = w / 2 - 0.55
            t = r.uniform(-0.5, 0.5)
            p.append(arc(r0 + dr, r1 + dr, 0.40, 0.46, a - half + t, a + half + t, "timber", 5, 0.006, 0.018))
            for q in (-0.68, 0.68):
                f = a + half * q + t
                p.append(beam(at((r0 + r1) / 2 + dr, f, 0), at((r0 + r1) / 2 + dr, f, 0.41), 0.24, 0.07, "timber_up", seed=460 + k * 4 + s * 40 + int(q > 0)))
    # one cloth down the whole length, sewn from what every house could spare
    pieces = ("tealcloth", "cream", "goldcloth", "cream", "plumcloth", "cream", "tealcloth", "cream", "goldcloth")
    c0, c1, w = 5.98, 6.26, (A1 - A0 - 1.6) / len(pieces)
    for k, m in enumerate(pieces):
        a = A0 + 0.8 + k * w
        p.append(arc(c0 + r.uniform(-0.015, 0.015), c1 + r.uniform(-0.015, 0.015), TOP + 0.002, TOP + 0.014, a, a + w + 0.12, m, 5, 0.002, 0.004))
    # forty places
    for s, k, a, q in seats():
        j, ja = r.uniform(-0.02, 0.02), r.uniform(-0.5, 0.5)
        kind = ("clay", "cream", "clay", "cream", "tealcloth")[(k * 3 + s * 2) % 5]  # nobody's plates match
        p.append(lathe([(0.01, 0.012), (0.085, 0.012), (0.142, 0.034), (0.148, 0.03), (0.09, 0), (0.01, 0)], kind, 14, loc=at(q + j, a + ja, TOP + 0.002)))
        out = 0.17 if s == 0 else -0.17
        cx, cy, cz = at(q + out * 0.9, a + 1.25, TOP)
        if (k * 7 + s * 5) % 13 == 3:  # someone left in a hurry
            p.append(xf(lathe([(0.01, 0), (0.042, 0), (0.05, 0.1), (0.04, 0.1), (0.034, 0.02), (0.01, 0.015)], "clay", 9), (cx, cy, cz + 0.048), (90, 0, r.uniform(0, 360))))
        else:
            p.append(lathe([(0.01, 0), (0.042, 0), (0.05, 0.1), (0.04, 0.1), (0.034, 0.02), (0.01, 0.015)], ("clay", "brass", "clay")[k % 3], 9, loc=(cx, cy, cz)))
        t = a - 1.55
        p.append(tube([at(q - 0.09, t, TOP + 0.012), at(q + 0.09, t, TOP + 0.012)], [0.012, 0.009], "timber_up", 5, subdiv=1))
        p.append(xf(lathe([(0.004, 0), (0.026, 0.008), (0.022, 0.012), (0.004, 0.006)], "timber_up", 8, scale=(1, 1.3, 1)), at(q + (0.11 if s else -0.11), t, TOP + 0.006)))
    # jugs, candles, and a high seat for the smallest
    for k in range(6):
        a = A0 + 8 + k * 15.6
        p.append(lathe([(0.01, 0), (0.085, 0), (0.115, 0.1), (0.07, 0.2), (0.075, 0.27), (0.055, 0.27), (0.05, 0.2), (0.01, 0.14)], ("tealcloth", "clay", "cream")[k % 3], 12, loc=at(6.12, a, TOP + 0.012)))
    for k in range(7):
        a = A0 + 2.5 + k * 14.9
        p.append(lathe([(0.01, 0), (0.07, 0), (0.075, 0.02), (0.03, 0.03), (0.03, 0.06), (0.01, 0.06)], "brass", 10, loc=at(6.12, a, TOP + 0.012)))
        p.append(cyl(0.022, 0.10 + 0.03 * (k % 3), "cream", 7, 0, loc=at(6.12, a, TOP + 0.05)))
    a = A0 + 10.5 * (A1 - A0) / SEATS
    p.append(xf(b((0.3, 0.3, 0.16), "plumcloth", bevel=0.05), at(7.1, a, 0.46), (0, 0, a)))
    return p


def leaves():
    """Nine days of maple leaves, on the plates, the cloth and the benches."""
    r, p = random.Random(9), []
    spots = [(q + r.uniform(-0.05, 0.05), a + r.uniform(-0.6, 0.6), TOP + 0.05) for s, k, a, q in seats() if r.random() < 0.55]
    spots += [(r.uniform(IN + 0.05, OUT - 0.05), r.uniform(A0, A1), TOP + 0.03) for _ in range(46)]
    spots += [(r.uniform(*(q)), r.uniform(A0 + 1, A1 - 1), 0.485) for q in ((5.0, 5.26), (6.98, 7.24)) for _ in range(20)]
    for q, a, z in spots:
        n, size = 10, r.uniform(0.08, 0.13)
        pts = []
        for i in range(n):
            t = TAU * i / n
            m = (1.0, 0.46, 0.92, 0.42, 0.6, 0.3, 0.6, 0.42, 0.92, 0.46)[i]  # five lobes, as a maple leaf has
            pts.append((size * m * math.cos(t), size * m * math.sin(t)))
        o = prism(pts, 0.006, "autumn", 0)
        p.append(xf(o, at(q, a, z), (90 + r.uniform(-24, 24), r.uniform(-24, 24), r.uniform(0, 360))))
    return p


def feast():
    """Everybody is home: soup in every plate, bread, pies, the apples they went for, and all the candles lit."""
    r, p = random.Random(17), []
    for s, k, a, q in seats():
        if (k + s) % 4 != 3:
            p.append(cyl(0.1, 0.012, "soup", 12, 0, loc=at(q, a, TOP + 0.016)))
        else:
            p += [xf(lathe([(0.01, -0.09), (0.045, -0.06), (0.055, 0), (0.04, 0.07), (0.01, 0.09)], "bread", 8), at(q, a, TOP + 0.06), (90, 0, r.uniform(0, 360)))]
    for k in range(6):
        a = A0 + 12 + k * 15.2
        if k % 3 == 0:  # apples in a bowl
            p.append(lathe([(0.01, 0), (0.09, 0), (0.19, 0.09), (0.175, 0.09), (0.01, 0.02)], "timber_up", 14, loc=at(6.12, a, TOP + 0.012)))
            for i in range(9):
                t, d = i * 2.4, 0.045 * i ** 0.55
                x, y, z = at(6.12, a, TOP + 0.13 - d * 0.35)
                p.append(lathe([(0.005, -0.045), (0.04, -0.035), (0.052, 0.005), (0.035, 0.042), (0.005, 0.034)], "fruit", 8, loc=(x + d * math.cos(t), y + d * math.sin(t), z)))
        elif k % 3 == 1:  # a pie with a slice gone
            x, y, z = at(6.12, a, TOP + 0.012)
            p.append(arc(0.01, 0.17, 0, 0.07, 40, 345, "bread", 14, 0.01, 0.012, loc=(x, y, z)))
            p += [xf(b((0.3, 0.025, 0.012), "bread"), (x, y, z + 0.07), (0, 0, t)) for t in (10, 100)]
        else:  # long loaves on a board
            x, y, z = at(6.12, a, TOP + 0.012)
            p.append(xf(b((0.24, 0.5, 0.025), "timber_up", bevel=0.01), (x, y, z), (0, 0, a)))
            p += [xf(lathe([(0.01, -0.19), (0.05, -0.14), (0.065, 0), (0.05, 0.14), (0.01, 0.19)], "bread", 9), (x + d * math.cos(math.radians(a)), y + d * math.sin(math.radians(a)), z + 0.075), (90, 0, a + r.uniform(-8, 8))) for d in (-0.06, 0.07)]
    for k in range(7):
        x, y, z = at(6.12, A0 + 2.5 + k * 14.9, TOP + 0.145 + 0.03 * (k % 3))
        p.append(lathe([(0.003, 0), (0.017, 0.018), (0.012, 0.05), (0.002, 0.085)], "fire", 7, loc=(x, y, z)))
    return p


def loaves():
    """Nine loaves in a row, 2 m: the first gone hard and grey, the last from this morning. Origin in the middle of the board's underside."""
    r, p = random.Random(3), [b((2.05, 0.34, 0.035), "timber", bevel=0.012)]
    for k in range(9):
        old = 1 - k / 8
        s = 0.88 + 0.12 * (1 - old)
        x = -0.88 + 0.22 * k
        p.append(xf(lathe([(0.01, -0.135), (0.065, -0.105), (0.088, 0), (0.065, 0.105), (0.01, 0.135)], "stale" if k < 5 else "bread", 12, scale=(1, 0.82, 1)), (x, 0, 0.035 + 0.07 * s), (90, 0, r.uniform(-7, 7)), (s, s, s)))
        for q in (-0.05, 0.005, 0.06):  # the cuts across its back
            p.append(xf(b((0.10 * s, 0.012, 0.012), "cream" if k > 4 else "clay"), (x, q * s, 0.035 + 0.137 * s), (0, 0, 24)))
    return p


PARTS = {"supper": (table, (0, 0, 0)), "leaves": (leaves, (0, 0, 0)), "feast": (feast, (0, 0, 0)), "loaves": (loaves, (1.2, 3.2, 0))}

if __name__ == "__main__":
    draft, prev = args()
    reset()
    mats()
    only = [a[7:] for a in sys.argv if a.startswith("--only=")]
    o = [group(n, f(), at) for n, (f, at) in PARTS.items() if not only or n in only[0].split(",")]
    print({x.name: sum(len(q.vertices) - 2 for q in x.data.polygons) for x in o}, flush=True)
    if prev:
        preview("supper", o, prev, cam=(-2.6, -8.5, 13.5), look=(-2.6, 3.8, 0.6), fov=44, res=(1500, 900), spp=8)
    else:
        bake("supper", o, 2048, spp=5, emissive=True, draft=draft, margin=0.0015)
