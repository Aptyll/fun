"""Moonwater Gardens: aqueduct bays, terrace walls, stairs, balustrades, a fountain, a bridge and a pergola.

Parts that sit on the ground have their origin on it. Terrace walls hang from the upper ground level instead.
"""
import random

from kit import *

R = random.Random(9)


def courses(w, d, z0, z1, seed, row=0.5, x=0.0, y=0.0, mat="moon", per=None, bulge=0.04):
    """A solid run of coursed blocks, w wide and d deep, centred on (x, y)."""
    r, out, z, k = random.Random(seed), [], z0, 0
    while z < z1 - 0.05:
        h = min(row * r.uniform(0.85, 1.15), z1 - z)
        if z1 - z - h < row * 0.4:
            h = z1 - z
        n = per or max(1, round(w / 0.95))
        cuts = [-w / 2] + [-w / 2 + w * (i + (0.18 if k % 2 else -0.18) * (n > 1)) / n for i in range(1, n)] + [w / 2]
        for a, b in zip(cuts, cuts[1:]):
            out.append(chisel((b - a - 0.015, d + r.uniform(-bulge, bulge), h - 0.012), mat, r.randrange(9999), cuts=2,
                              depth=(0.9, 0.98), bevel=0.028, nicks=5, loc=(x + (a + b) / 2, y + r.uniform(-0.02, 0.02), z)))
        z += h
        k += 1
    return out


# ------------------------------------------------------------------ aqueduct
BAY, SPRING, RAD, TOP = 5.2, 3.1, 1.98, 5.75


def pier(x, seed, foot=True):
    p = courses(1.24, 1.5, 0.35 if foot else 0, SPRING - 0.25, seed, 0.62, x=x, per=1)
    if foot:
        p.append(chisel((1.6, 1.86, 0.6), "moon", seed + 1, 0, bevel=0.04, nicks=12, loc=(x, 0, -0.2)))
    p.append(chisel((1.5, 1.76, 0.26), "moon", seed + 2, 0, bevel=0.035, nicks=8, loc=(x, 0, SPRING - 0.26)))
    return p


def channel(x0, x1, seed, ragged=False):
    """Cornice, trough floor and the two side walls that hold the water in."""
    r, out, x = random.Random(seed), [], x0
    while x < x1 - 0.05:
        L = min(r.uniform(1.1, 1.5), x1 - x)
        if x1 - x - L < 0.5:
            L = x1 - x
        c = x + L / 2
        out.append(chisel((L - 0.015, 1.96, 0.3), "moon", r.randrange(9999), 0, bevel=0.035, nicks=8, loc=(c, 0, TOP - 0.45)))
        last = ragged and x + L > x1 - 0.1
        for s in (-1, 1):
            if last and s > 0:
                continue
            out.append(chisel((L - 0.02, 0.36, 0.5 * r.uniform(0.92, 1.05)), "moon", r.randrange(9999), 1, (0.9, 0.97), bevel=0.03, nicks=6, loc=(c, s * 0.6, TOP - 0.15)))
        x += L
    return out


def arch(x, seed, a0=0, a1=180):
    """Ring of wedge stones, the wall above it and a dark core behind the joints."""
    r, out, n = random.Random(seed), [], 11
    for i in range(n):
        a = 180 * i / n
        if a < a0 - 1 or a + 180 / n > a1 + 1:
            continue
        g = 0.55
        dep = 0.8 + r.uniform(-0.02, 0.04) + (0.07 if i == n // 2 else 0)
        out.append(arc(RAD, RAD + 0.46 + (0.1 if i == n // 2 else 0), -dep, dep, a + g, a + 180 / n - g, "moon", seg=2, bevel=0.03, loc=(x, 0, SPRING), rot=(90, 0, 0)))
    z = SPRING
    while z < TOP - 0.46:
        h = 0.55 if TOP - 0.45 - z > 0.8 else TOP - 0.45 - z
        rr, dz = RAD + 0.42, z + h * 0.75 - SPRING
        inner = math.sqrt(max(0.0, rr * rr - dz * dz))
        for s in (-1, 1):
            if (s > 0 and a0 > 45) or (s < 0 and a1 < 135):
                continue
            w = BAY / 2 - inner
            if w > 0.1:
                out += courses(w, 1.44, z, z + h, r.randrange(9999), h, x=x + s * (inner + w / 2), per=max(1, round(w / 0.9)))
        z += h
    return out


def aqueduct():
    a = BAY / 2
    yield "aq_bay0", pier(-a, 11) + arch(0, 12) + channel(-a, a, 13), BAY + 2
    yield "aq_bay1", pier(-a, 21) + arch(0, 22) + channel(-a, a, 23), BAY + 2
    # the arch has fallen: its springing stones and the last of the channel jut out over nothing
    yield "aq_end", pier(-a, 31) + arch(0, 32, a0=114) + channel(-a, -0.9, 33, ragged=True), BAY + 2
    yield "aq_pier", pier(0, 41) + channel(-0.8, 0.8, 43), 3.2
    yield "aq_stump", pier(0, 51)[1:4] + [chisel((1.1, 1.3, 0.7), "moon", 52, 9, bevel=0.05, loc=(0.05, 0, 1.75), rot=(0, 4, 5))], 3.2
    yield "aq_leg", courses(1.3, 1.6, -9, 0, 61, 0.9, per=1), 3.2


# ------------------------------------------------------------------ terraces
def terraces():
    for i in range(3):
        cop, x = [], -1.2
        while x < 1.15:
            L = min(R.uniform(0.7, 1.0), 1.2 - x)
            L = L if 1.2 - x - L > 0.35 else 1.2 - x
            cop.append(chisel((L - 0.015, 1.02, 0.24), "moon", R.randrange(9999), 0, bevel=0.035, nicks=7, loc=(x + L / 2, R.uniform(-0.02, 0.02), -0.1)))
            x += L
        yield f"ret{i}", courses(2.4, 0.8, -1.9, -0.1, 100 + i, 0.45) + cop, 3.6
    # a gap in the coping with a worn lip that water runs over
    lip = [chisel((0.62, 1.02, 0.24), "moon", 120, 0, bevel=0.035, nicks=7, loc=(s * 0.89, 0, -0.1)) for s in (-1, 1)]
    lip.append(chisel((1.3, 1.5, 0.2), "moon", 121, 0, bevel=0.05, nicks=10, loc=(0, -0.2, -0.36)))
    yield "ret_spill", courses(2.4, 0.8, -1.9, -0.36, 122, 0.45) + lip, 3.6
    # posts at corners and stair heads, capped by a closed flower bud
    bud = [(0.05, 0), (0.17, 0.02), (0.13, 0.09), (0.24, 0.2), (0.27, 0.32), (0.2, 0.47), (0.08, 0.6), (0.02, 0.68)]
    yield "post", courses(0.72, 0.72, -1.9, 0.75, 130, 0.5, per=1) + [chisel((0.96, 0.96, 0.2), "moon", 131, 0, bevel=0.035, nicks=8, loc=(0, 0, 0.75)), lathe(bud, "moon", 14, loc=(0, 0, 0.94))], 2.2
    st = [chisel((3.6, 2.7 - k * 0.45, 0.225), "moon", 140 + k, 0, bevel=0.025, nicks=12, loc=(0, 0.225 * k, k * 0.2167)) for k in range(6)]
    for s in (-1, 1):
        st.append(chisel((0.5, 1.5, 0.75), "moon", 150 + s, 0, bevel=0.04, nicks=8, loc=(s * 2.02, -0.6, -0.1)))
        st.append(chisel((0.5, 1.5, 1.45), "moon", 153 + s, 0, bevel=0.04, nicks=8, loc=(s * 2.02, 0.75, -0.1)))
    yield "stairs", st, 6
    pro = [(0.1, 0), (0.1, 0.05), (0.055, 0.1), (0.1, 0.24), (0.075, 0.38), (0.045, 0.48), (0.09, 0.53), (0.09, 0.57)]
    for i, gone in enumerate(((), (2, 3, 4))):
        b = [chisel((2.4, 0.36, 0.16), "moon", 160 + i, 0, bevel=0.03, nicks=8)]
        b += [lathe(pro, "moon", 9, loc=(-1.0 + k * 0.4, 0, 0.15)) for k in range(6) if k not in gone]
        b += [chisel((2.4, 0.34, 0.15), "moon", 163, 0, bevel=0.03, nicks=9, loc=(0, 0, 0.71))] if not gone else [
            chisel((0.75, 0.34, 0.15), "moon", 164, 3, (0.8, 0.95), bevel=0.03, nicks=6, loc=(-0.85, 0, 0.71)),
            chisel((0.5, 0.34, 0.15), "moon", 165, 3, (0.8, 0.95), bevel=0.03, nicks=6, loc=(0.98, 0, 0.71)),
            chisel((0.7, 0.32, 0.15), "moon", 166, 3, (0.8, 0.95), bevel=0.03, nicks=6, loc=(0.1, -0.35, 0.02), rot=(6, 4, 35))]
        yield f"balus{i}", b, 3.6
    for i in range(3):
        yield f"rim{i}", [chisel((1.6, 0.62, 0.62), "moon", 170 + i, 2, (0.92, 0.98), bevel=0.04, nicks=10, loc=(0, 0, -0.45))], 2.4
    for i, (n, q) in enumerate(((7, 0.62), (6, 0.5), (8, 0.74))):
        r = random.Random(180 + i)
        pts = [(q * r.uniform(0.86, 1.1) * math.cos(TAU * k / n), q * r.uniform(0.86, 1.1) * math.sin(TAU * k / n)) for k in range(n)]
        yield f"stepstone{i}", [flag(pts, 0.14, "moon", 190 + i, lip=0.05, skirt=0.5)], 2.2


# ------------------------------------------------------------------ garden pieces
def pieces():
    bowl = lambda r, h, lip: [(r * 0.16, 0), (r * 0.3, h * 0.12), (r * 0.72, h * 0.5), (r * 0.98, h * 0.88), (r * 1.04, h), (r * (1.04 - lip), h), (r * 0.8, h * 0.72), (r * 0.3, h * 0.5)]
    f = [arc(2.25, 2.75, -0.3, 0.5, k * 30 + 0.6, k * 30 + 29.4, "moon", seg=3, inset=0.03, bevel=0.035) for k in range(12)]
    f += [arc(2.16, 2.9, 0.5, 0.66, k * 30 + 15.5, k * 30 + 44.5, "moon", seg=3, inset=0.02, bevel=0.035) for k in range(12)]
    f += [cyl(2.3, 0.1, "moon", 24, 0, loc=(0, 0, -0.12)), cyl(0.7, 0.4, "moon", 8, 0.05, loc=(0, 0, -0.05)),
          lathe([(0.5, 0.3), (0.42, 0.42), (0.26, 0.55), (0.22, 0.85), (0.3, 1.0), (0.2, 1.1), (0.24, 1.35)], "moon", 16),
          lathe(bowl(1.32, 0.5, 0.1), "moon", 28, loc=(0, 0, 1.2)),
          lathe([(0.24, 1.5), (0.15, 1.7), (0.13, 1.95), (0.2, 2.05), (0.15, 2.15)], "moon", 14),
          lathe(bowl(0.72, 0.32, 0.12), "moon", 22, loc=(0, 0, 2.08)),
          lathe([(0.1, 2.25), (0.15, 2.4), (0.22, 2.55), (0.17, 2.75), (0.05, 2.92), (0.01, 2.98)], "moon", 12)]
    yield "fountain", f, 7
    yield "urn", [chisel((0.72, 0.72, 0.22), "moon", 201, 0, bevel=0.03, nicks=7),
                  lathe([(0.2, 0.22), (0.13, 0.34), (0.16, 0.42), (0.36, 0.62), (0.43, 0.85), (0.36, 1.02), (0.46, 1.1), (0.46, 1.16), (0.36, 1.16), (0.3, 1.02)], "moon", 18)], 2.4
    # bridge along x: the deck rises 0.8 m. A solid core stands in for the shadowed barrel under the arch
    rise = lambda x: 0.8 * (1 - min(1, abs(x) / 3.3) ** 2)
    b, n = [], 12
    for i in range(n):
        x0, x1 = -3.3 + 6.6 * i / n, -3.3 + 6.6 * (i + 1) / n
        c, t = (x0 + x1) / 2, math.degrees(math.atan2(rise(x1) - rise(x0), x1 - x0))
        for k, y in enumerate((-0.98, 0.0, 0.98)):
            b.append(chisel((0.535, 0.96, 0.2), "moon", 220 + i * 3 + k, 0, bevel=0.025, nicks=7, loc=(c, y, rise(c) - 0.14 + R.uniform(-0.012, 0.012)), rot=(0, -t, 0)))
        for s in (-1, 1):
            b.append(chisel((0.56, 0.36, 0.46), "moon", 260 + i * 2 + s, 0, bevel=0.03, nicks=7, loc=(c, s * 1.62, rise(c) - 0.1), rot=(0, -t, 0)))
            if i in (0, n - 1):
                b.append(chisel((0.66, 0.6, 1.5), "moon", 290 + i + s, 0, bevel=0.04, nicks=8, loc=(c, s * 1.62, -0.7)))
    for s in (-1, 1):
        for i in range(9):
            a = 24 + 132 * i / 9
            b.append(arc(2.5, 2.86, -0.16, 0.16, a + 0.4, a + 14.27, "moon", seg=2, bevel=0.025, loc=(0, s * 1.58, -2.12), rot=(90, 0, 0)))
        b.append(prism([(-3.1, -0.9), (3.1, -0.9), (3.1, 0.0), (1.6, 0.5), (0, 0.72), (-1.6, 0.5), (-3.1, 0.0)], 0.1, "gloom", 0, loc=(0, s * 1.46, 0)))
    yield "bridge", b, 8.4
    # pergola over a path that runs along y
    p = []
    for sx in (-1, 1):
        for y in (-1.5, 1.5):
            p.append(box((0.26, 0.26, 2.7), "wood", 0.035, loc=(sx * 1.95, y, 0.2), rot=(R.uniform(-1, 1), R.uniform(-1.5, 1.5), R.uniform(-4, 4))))
            p.append(chisel((0.6, 0.6, 0.5), "moon", R.randrange(9999), 0, bevel=0.035, nicks=8, loc=(sx * 1.95, y, -0.15)))
            p.append(box((0.12, 0.14, 0.95), "wood", 0.02, loc=(sx * 1.93, y, 2.1), rot=(0, -sx * 42, 0)))
        p.append(box((0.2, 4.3, 0.26), "wood", 0.03, loc=(sx * 1.95, 0, 2.85), rot=(R.uniform(-1, 1), 0, 0)))
    for i in range(7):
        p.append(box((5.0 + R.uniform(-0.3, 0.3), 0.14, 0.2), "wood", 0.025, loc=(R.uniform(-0.08, 0.08), -1.8 + i * 0.6, 3.08), rot=(0, R.uniform(-1.2, 1.2), R.uniform(-2, 2))))
    yield "pergola", p, 6.4


def build():
    reset()
    stone = dict(dark="#6c7883", mid="#98a4a8", light="#c2cbc6", edge="#eaf0e4", cavity="#1c2436", top="#4d6b4c", crisp_top=True,
                 wear=0.8, wear_r=0.035, bump=0.5, ao_dist=0.55, cracks=0.6, rough=0.8, strokes=0.6, pits=0.6, island=0.2,
                 chips=0.4, chip_col="#b0b9b5", runs=0.5, run_col="#33463f", lichen=0.4, lichen_col="#b9c8a4")
    paint("moon", **stone)
    paint("gloom", dark="#10151f", mid="#161d2a", light="#1c2433", cavity="#0a0e16", wear=0, bump=0.1)
    paint("wood", dark="#45404a", mid="#6d666a", light="#978f88", edge="#c6beb0", cavity="#1a1a28", top="#506a4a", crisp_top=True,
          wear=0.7, wear_r=0.03, bump=0.6, ao_dist=0.3, scale=1.8, streak=(1, 1, 0.2), rough=0.9)
    objs, x, y = [], -20.0, 14.0
    for gen in (aqueduct, terraces, pieces):
        for name, parts, w in gen():
            if x + w > 22:
                x, y = -20.0, y - 9.0
            objs.append(group(name, parts, (x + w / 2, y, 0)))
            x += w
    return objs


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    if prev:
        preview("garden", o, prev, cam=(1, -46, 44), look=(1, -2, 0), fov=44, res=(1600, 900), spp=10)
    else:
        bake("garden", o, 2048, spp=4, draft=draft)
