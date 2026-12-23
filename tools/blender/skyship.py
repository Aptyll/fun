"""The stranded sky-ship: two halves of a wooden hull, masts, a ring engine, and the cargo it spilled.

Ship space: bow towards +X, deck up, z = 0 near the sand line, port side (-Y) facing the camera. Both halves are cut
from one hull shape, so they line up. src/maps/reach/ship.ts lists where masts and sails attach.
"""
import random

from kit import *
import kit

L, B, KEEL = 25.0, 3.9, 2.6  # length, half beam, depth below the sand line


def mats():
    wood = dict(cavity="#24161c", rough=0.86, streak=(0.22, 1.0, 1.0), island=0.34, strokes=0.25, pits=0.3)
    paint("wood", dark="#4d3029", mid="#80553d", light="#b48560", edge="#e6c292", wear=0.7, wear_r=0.03, bump=0.45, ao_dist=0.7, scale=1.1,
          runs=0.35, run_col="#3a2222", chips=0.25, chip_col="#c49a70", cracks=0.4, **wood)
    paint("deck", dark="#7a5c48", mid="#a98563", light="#d8b98c", edge="#f3deb2", wear=0.6, wear_r=0.025, bump=0.45, ao_dist=0.6, scale=1.1,
          cracks=0.5, top="#dcb478", crisp_top=True, **wood)
    paint("teal", dark="#14484f", mid="#237a7c", light="#5cb3a6", edge="#e8d8a8", wear=0.8, wear_r=0.03, bump=0.3, ao_dist=0.6, scale=1.1,
          chips=0.9, chip_col="#8a5c42", runs=0.55, run_col="#123238", scratches=0.4, **wood)
    paint("cream", dark="#a58c72", mid="#d6bf9a", light="#f2e4c4", edge="#fff6de", wear=0.6, wear_r=0.02, bump=0.2, ao_dist=0.4, scale=1.4,
          chips=0.6, chip_col="#8a5c42", runs=0.4, run_col="#8a6248", cavity="#4a3038")
    paint("red", dark="#6a2a2e", mid="#a63f38", light="#cc6c56", edge="#f0bd98", cavity="#2c1020", wear=0.85, wear_r=0.03, bump=0.12, ao_dist=0.35,
          scale=1.3, rough=0.52, metal=0.12, worn_metal=0.3, chips=0.9, chip_col="#3a3238", chip_metal=0.55, scratches=0.4, runs=0.5, run_col="#451a1c")
    paint("iron", dark="#25232c", mid="#3d3a44", light="#5b5660", edge="#a59a98", cavity="#120e18", wear=0.7, wear_r=0.03, bump=0.15, ao_dist=0.3,
          scale=1.6, rough=0.5, metal=0.7, chips=0.6, chip_col="#7a4a34", runs=0.4, run_col="#6b3a26")
    paint("brass", dark="#6b4420", mid="#b27a35", light="#e2b25c", edge="#ffe3a0", cavity="#2c1420", wear=0.8, wear_r=0.02, bump=0.12, ao_dist=0.25,
          scale=2, rough=0.4, metal=0.85, runs=0.45, run_col="#3f7f74")
    paint("rope", dark="#7a5c3c", mid="#b08a58", light="#dcbc84", cavity="#3a2622", wear=0.3, wear_r=0.02, bump=0.5, ao_dist=0.2, scale=3, streak=(1, 1, 3))
    paint("clay", dark="#8c4a34", mid="#c27650", light="#e6a578", edge="#f6d0a4", cavity="#3a1c22", wear=0.6, wear_r=0.03, bump=0.25, ao_dist=0.4,
          scale=1.4, chips=0.4, chip_col="#6a3426", runs=0.3, run_col="#7a4030", lichen=0.2)
    paint("cloth", dark="#8a3a34", mid="#bb5340", light="#e08a5c", edge="#f8c890", cavity="#3a1622", wear=0.4, wear_r=0.03, bump=0.35, ao_dist=0.4, scale=1.6)
    paint("void", dark="#160c12", mid="#1c1016", light="#241620", wear=0, bump=0)
    paint("pane", dark="#ffa040", mid="#ffb050", light="#ffd890", emit="#ffa03c", bump=0, wear=0)


# ------------------------------------------------------------------ hull shape

def lerp_table(T, x):
    for (a, *u), (b, *v) in zip(T, T[1:]):
        if x <= b:
            f = min(1, max(0, (x - a) / (b - a)))
            f = f * f * (3 - 2 * f) * 0.5 + f * 0.5
            return [p + (q - p) * f for p, q in zip(u, v)]
    return list(T[-1][1:])


#         along  half beam  rail height  keel
LINES = [(0.00, 0.66, 5.3, -1.2), (0.10, 0.80, 4.6, -2.2), (0.28, 0.96, 3.3, -2.6), (0.48, 1.00, 2.9, -2.6), (0.68, 0.90, 3.2, -2.5),
         (0.84, 0.62, 4.0, -1.8), (0.94, 0.30, 4.8, -0.4), (1.00, 0.04, 5.5, 1.6)]


def side(t, a, s=-1, out=0.0):
    """Point on the hull: t from stern to bow, a from rail (0) to keel (1), s = -1 for port."""
    def raw(t, a):
        b, top, keel = lerp_table(LINES, t)
        th = min(a, 1) * math.pi / 2
        y = B * b * max(math.cos(th), 0) ** 0.62 * (1 - 0.07 * (1 - a) ** 2)
        z = top - (top - keel) * math.sin(th) ** 1.15
        x = (t - 0.5) * L + max(0, t - 0.7) ** 2 * (z + 1) * 3.2 - max(0, 0.12 - t) * (z + 1) * 1.2  # raked stem and stern
        return Vector((x, y, z))
    p = raw(t, a)
    if out:
        e = 1e-3
        du = raw(min(t + e, 1), a) - raw(max(t - e, 0), a)
        dv = raw(t, min(a + e, 1)) - raw(t, max(a - e, 0))
        n = dv.cross(du).normalized()
        p += n * out if n.y >= 0 or abs(n.y) < 0.2 else -n * out
    return Vector((p.x, p.y * -s * -1, p.z))


def strip(rows, mat):
    """Closed bar from a list of 4-corner sections."""
    bm = bmesh.new()
    R = [[bm.verts.new(p) for p in r] for r in rows]
    for a, b in zip(R, R[1:]):
        for k in range(4):
            bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
    bm.faces.new(R[0][::-1])
    bm.faces.new(R[-1])
    return kit._finish(bm, "strip", mat, 0, 0, smooth=False)


STRAKES = [0, 0.055, 0.12, 0.19, 0.265, 0.34, 0.42, 0.50, 0.58, 0.67, 0.77, 0.88]


def shell(r, t0, t1, broken):
    """Overlapping planks on both sides. `broken` names the torn end: 'lo' or 'hi'."""
    P = []
    for s in (-1, 1):
        for j, (a0, a1) in enumerate(zip(STRAKES, STRAKES[1:])):
            lo = t0 + (r.uniform(0, 0.075) * (1.3 if 1 < j < 8 else 0.7) if broken == "lo" else 0)
            hi = t1 - (r.uniform(0, 0.09) * (1.3 if 1 < j < 8 else 0.7) if broken == "hi" else 0)
            mat = "cream" if j == 1 else "teal" if j < 6 else "wood"
            t = lo
            while t < hi - 0.005:
                e = min(hi, t + r.uniform(0.11, 0.22))
                if hi - e < 0.04:
                    e = hi
                torn_lo, torn_hi = broken == "lo" and t == lo, broken == "hi" and e == hi
                near = (e - t0 if broken == "lo" else t1 - t) < 0.30
                if near and j > 1 and not (torn_lo or torn_hi) and r.random() < 0.12:
                    t = e
                    continue  # sprung plank, long gone
                n = max(2, round((e - t) / 0.028))
                spring = r.uniform(0.02, 0.22) if (torn_lo or torn_hi) and r.random() < 0.6 else 0
                rows = []
                for i in range(n + 1):
                    f = i / n
                    tt, b0, b1 = t + (e - t) * f, a0, a1 + 0.012
                    q = (1 - f if torn_lo else f if torn_hi else 0)
                    if i == (0 if torn_lo else n if torn_hi else -1):  # splintered end
                        m = r.uniform(0.2, 0.8)
                        b0, b1 = b0 + (a1 - a0) * m * 0.8, b1 - (a1 - a0) * (1 - m) * 0.8
                    o = spring * q * q
                    gap = 0.0007 if i in (0, n) else 0
                    tt += gap if i == 0 else -gap
                    rows.append([side(tt, b0, s, o + 0.015), side(tt, b1, s, o + 0.085), side(tt, b1, s, o - 0.05), side(tt, b0, s, o - 0.075)])
                P.append(strip(rows, mat))
                t = e
        # rail cap, brass line and a heavy rubbing band
        for a, w, h, mat, out in ((-0.012, 0.20, 0.12, "wood", 0.0), (0.12, 0.05, 0.07, "brass", 0.10), (0.41, 0.10, 0.17, "wood", 0.10)):
            lo, hi = t0 + (0.05 if broken == "lo" else 0), t1 - (0.045 if broken == "hi" else 0)
            n = round((hi - lo) / 0.03)
            rows = []
            for i in range(n + 1):
                p = side(lo + (hi - lo) * i / n, max(a, 0), s, 0.001)
                q = side(lo + (hi - lo) * i / n, max(a, 0), s, 1.0) - p
                q = Vector((q.x, q.y, 0 if a < 0 else q.z)).normalized()
                u = Vector((0, 0, h))
                p = p + q * out + (u * 0.4 if a < 0 else Vector())
                rows.append([p - q * w * (1 if a < 0 else 0) + u / 2, p + q * w * 0.8 + u / 2, p + q * w * 0.8 - u / 2, p - q * w * (1 if a < 0 else 0) - u / 2])
            P.append(strip(rows, mat))
        # frames behind the planking
        t = t0 + 0.02
        while t < t1 - 0.01:
            rows = []
            for i in range(9):
                a = i / 8 * 0.9
                p, q = side(t, a, s, -0.07), side(t, a, s, -0.26)
                d = Vector((0.11, 0, 0))
                rows.append([p - d, p + d, q + d, q - d])
            P.append(strip(rows, "wood"))
            t += 0.052
    return P


def deck_z(t):
    return lerp_table(LINES, t)[1] - (0.95 if t > 0.24 else 0.85)


def deck(r, t0, t1, broken, holes=0.05):
    P, w, k = [], 0.40, 0
    y = -B
    while y < B:
        # this plank runs wherever the hull is wide enough for it
        T = [t0 + (t1 - t0) * i / 60 for i in range(61)]
        T = [t for t in T if B * lerp_table(LINES, t)[0] * 0.93 - 0.12 > max(abs(y), abs(y + w))]
        if len(T) > 4:
            lo, hi = T[0], T[-1]
            if broken == "lo":
                lo += r.uniform(0, 0.07)
            if broken == "hi":
                hi -= r.uniform(0, 0.09)
            t = lo
            while t < hi - 0.01:
                e = min(hi, t + r.uniform(0.09, 0.2))
                if hi - e < 0.03:
                    e = hi
                if r.random() > holes or e == hi or t == lo:
                    n = max(1, round((e - t) / 0.05))
                    rows = []
                    for i in range(n + 1):
                        tt = t + (e - t) * i / n
                        x, z = (tt - 0.5) * L + (0.012 if i == 0 else -0.012 if i == n else 0), deck_z(tt) + r.uniform(-0.008, 0.008)
                        y0, y1 = y + 0.012, y + w - 0.012
                        if (broken == "lo" and t == lo and i == 0) or (broken == "hi" and e == hi and i == n):
                            y0, y1 = y0 + r.uniform(0, 0.2), y1 - r.uniform(0, 0.14)
                        rows.append([Vector((x, y0, z)), Vector((x, y1, z)), Vector((x, y1, z - 0.09)), Vector((x, y0, z - 0.09))])
                    P.append(strip(rows, "deck"))
                t = e
        y += w
        k += 1
    # darkness under the boards
    rows = []
    a, b = t0 + (0.08 if broken == "lo" else 0.0), t1 - (0.1 if broken == "hi" else 0.02)
    for i in range(13):
        t = a + (b - a) * i / 12
        hb = max(0.05, B * lerp_table(LINES, t)[0] * 0.9 - 0.15)
        x, z = (t - 0.5) * L, deck_z(t) - 0.5
        rows.append([Vector((x, -hb, z)), Vector((x, hb, z)), Vector((x, hb, z - 0.1)), Vector((x, -hb, z - 0.1))])
    P.append(strip(rows, "void"))
    # beams showing at the torn end
    for i in range(6):
        t = (t0 + 0.01 + i * 0.03) if broken == "lo" else (t1 - 0.01 - i * 0.03)
        hb = B * lerp_table(LINES, t)[0] * 0.92 - 0.1
        P.append(box((0.2, hb * 2 * r.uniform(0.8, 1), 0.24), "wood", 0.02, 1, loc=((t - 0.5) * L, r.uniform(-0.3, 0.3), deck_z(t) - 0.34)))
    return P


def at(t, y=0.0, up=0.0):
    return Vector(((t - 0.5) * L, y, deck_z(t) + up))


def hatch(t, w=1.5):
    x, _, z = at(t)
    P = [box((w, 0.16, 0.34), "wood", 0.02, 1, loc=(x, s * w / 2, z)) for s in (-1, 1)] + [box((0.16, w, 0.34), "wood", 0.02, 1, loc=(x + s * w / 2, 0, z)) for s in (-1, 1)]
    P += [box((w, w, 0.03), "void", 0, loc=(x, 0, z + 0.06))]
    P += [cyl(0.03, w, "iron", 6, 0, loc=(x - w * 0.36 + k * w * 0.24, -w / 2, z + 0.27), rot=(-90, 0, 0)) for k in range(4)]
    P += [cyl(0.03, w, "iron", 6, 0, loc=(x - w / 2, -w * 0.36 + k * w * 0.24, z + 0.25), rot=(0, 90, 0)) for k in range(4)]
    return P


def porthole(t, a, s):
    p, n = side(t, a, s, 0.06), (side(t, a, s, 1.0) - side(t, a, s, 0.001)).normalized()
    m = n.to_track_quat("Z", "Y").to_matrix().to_4x4()
    P = [arc(0.21, 0.34, -0.05, 0.10, 0, 360, "brass", 16, 0.03, 0.012), cyl(0.22, 0.03, "void", 14, 0), box((0.44, 0.05, 0.05), "brass", 0.01, 1, loc=(0, 0, 0.03))]
    P += [cyl(0.03, 0.05, "brass", 6, 0.006, 1, loc=(0.275 * math.cos(k * TAU / 6), 0.275 * math.sin(k * TAU / 6), 0.08)) for k in range(6)]
    for o in P:
        o.data.transform(Matrix.Translation(p) @ m)
    return P


def cleats(r, t0, t1, n):
    P = []
    for s in (-1, 1):
        for i in range(n):
            t = t0 + (t1 - t0) * (i + 0.5) / n
            p = side(t, 0, s)
            P.append(box((0.12, 0.12, 0.5), "wood", 0.02, 1, 0.8, loc=(p.x, p.y - s * 0.02, p.z + 0.08)))
            P.append(xf(lathe([(0.03, -0.02), (0.085, 0.02), (0.085, 0.07), (0.03, 0.12)], "brass", 8), (p.x, p.y - s * 0.02, p.z + 0.56)))
        pts = [side(t0 + (t1 - t0) * (i + 0.5) / n, 0, s) + Vector((0, 0, 0.5)) for i in range(n)]
        sag = []
        for a, b in zip(pts, pts[1:]):
            if r.random() < 0.2:
                if len(sag) > 1:
                    P.append(tube(sag, 0.028, "rope", 5, subdiv=2))
                sag = []
                continue
            sag += ([a] if not sag else []) + [(a + b) / 2 - Vector((0, 0, 0.16)), b]
        if len(sag) > 1:
            P.append(tube(sag, 0.028, "rope", 5, subdiv=2))
    return P


def fore():
    r = random.Random(3)
    P = shell(r, 0.40, 1.0, "lo") + deck(r, 0.40, 0.95, "lo") + hatch(0.60, 1.7) + cleats(r, 0.47, 0.93, 8)
    for s in (-1, 1):
        for t in (0.55, 0.63, 0.71, 0.79):
            P += porthole(t, 0.265, s)
    # stem post sweeping up into a brass scroll
    stem = [side(1.0, a, 1) * 0.5 + side(1.0, a, -1) * 0.5 for a in (0.95, 0.6, 0.3, 0.0)]
    top = stem[-1]
    P.append(tube([p + Vector((0.12, 0, 0)) for p in stem] + [top + Vector((0.55, 0, 0.9)), top + Vector((1.15, 0, 1.5))], [0.2, 0.22, 0.22, 0.2, 0.17, 0.14], "wood", 8, subdiv=4))
    c, sp = top + Vector((1.2, 0, 1.95)), []
    for i in range(15):
        a = -1.9 + i * 0.48
        q = 0.62 * (1 - i / 17)
        sp.append(c + Vector((math.cos(a) * q, 0, math.sin(a) * q)))
    P.append(tube(sp, [0.15 - i * 0.006 for i in range(15)], "brass", 8, subdiv=2))
    # bowsprit
    P.append(tube([at(0.86, 0, 0.35), at(1.0, 0, 1.3) + Vector((0.8, 0, 0)), at(1.0, 0, 2.5) + Vector((4.2, 0, 0))], [0.19, 0.16, 0.09], "wood", 9, subdiv=3))
    P.append(cyl(0.22, 0.2, "brass", 10, 0.02, loc=at(0.97, 0, 0.95), rot=(0, 70, 0)))
    # windlass with rope, and mast collars
    x, _, z = at(0.80)
    P += [box((0.3, 0.2, 0.85), "wood", 0.03, 1, 0.8, loc=(x, s * 0.75, z)) for s in (-1, 1)]
    P += [cyl(0.22, 1.5, "rope", 14, 0.02, loc=(x, -0.75, z + 0.55), rot=(-90, 0, 0)), cyl(0.07, 2.1, "iron", 8, 0.01, loc=(x, -1.05, z + 0.55), rot=(-90, 0, 0))]
    P += [xf(lathe([(0.32, 0), (0.42, 0.04), (0.42, 0.2), (0.32, 0.26)], "brass", 14), at(t)) for t in (0.71, 0.50)]
    P.append(cyl(0.27, 1.5, "wood", 10, 0.03, r2=0.25, loc=at(0.50), rot=(4, 6, 0)))
    P += [chisel((0.2, 0.2, 0.7), "wood", 90 + k, 6, bevel=0, loc=at(0.50, -0.1 + 0.09 * k, 1.3) + Vector((0.14 - 0.1 * (k % 2), 0, 0)), rot=(8 * k - 8, 10, 0)) for k in range(4)]
    # engine pylon on the near side
    p = side(0.60, 0.12, -1)
    for dx in (-0.7, 0.7):
        P.append(tube([p + Vector((dx, 0.3, 0.1)), p + Vector((dx * 0.7, -0.7, 0.35)), p + Vector((dx * 0.35, -1.5, 0.3))], [0.13, 0.11, 0.1], "iron", 8, subdiv=3))
        P.append(box((0.42, 0.14, 0.5), "brass", 0.03, 1, loc=(p.x + dx, p.y - 0.06, p.z - 0.14)))
    return P


def aft():
    r = random.Random(9)
    P = shell(r, 0.0, 0.29, "hi") + deck(r, 0.115, 0.29, "hi", 0) + cleats(r, 0.02, 0.24, 4)
    # transom: a row of lit windows between carved posts
    prof = [side(0.0, a, -1) for a in STRAKES]
    pts = [(p.y, p.z, p.x) for p in prof] + [(-p.y, p.z, p.x) for p in reversed(prof)]
    bm = bmesh.new()
    a = [bm.verts.new((x + 0.02, y, z)) for y, z, x in pts]
    b = [bm.verts.new((x + 0.2, y * 0.97, z)) for y, z, x in pts]
    bm.faces.new(a)
    bm.faces.new(b[::-1])
    for i in range(len(a)):
        j = (i + 1) % len(a)
        bm.faces.new((a[i], a[j], b[j], b[i]))
    P.append(kit._finish(bm, "transom", "teal", 0, 0, False))
    # cabin across the stern with a railed roof, open towards the break
    x0, x1 = -0.485 * L, -0.33 * L
    z0 = deck_z(0.14)
    hw = B * 0.74
    cab = [box((x1 - x0, hw * 2, 1.95), "teal", 0.05, 2, 0.94, loc=((x0 + x1) / 2, 0, z0 - 0.1))]
    cab += [box((x1 - x0 + 0.5, hw * 2 + 0.5, 0.14), "deck", 0.03, 1, loc=((x0 + x1) / 2, 0, z0 + 1.84)), box((x1 - x0 + 0.3, hw * 2 + 0.3, 0.12), "cream", 0.02, 1, loc=((x0 + x1) / 2, 0, z0 + 1.72))]
    for k in range(int(hw * 2 / 0.42)):
        cab.append(box((x1 - x0 + 0.42, 0.39, 0.06), "deck", 0.01, 1, loc=((x0 + x1) / 2 + r.uniform(-0.04, 0.04), -hw + 0.24 + k * 0.42, z0 + 1.96), rot=(0, r.uniform(-0.4, 0.4), 0)))
    for s in (-1, 1):
        for k in range(3):
            x = x0 + (x1 - x0) * (0.2 + k * 0.3)
            y = s * hw * 0.975
            cab.append(box((0.62, 0.1, 0.86), "brass", 0.03, 1, loc=(x, y, z0 + 0.78)))
            cab.append(box((0.48, 0.13, 0.72), "pane", 0, loc=(x, y, z0 + 0.85)))
            cab += [box((0.04, 0.16, 0.72), "brass", 0, loc=(x, y, z0 + 0.85)), box((0.48, 0.16, 0.04), "brass", 0, loc=(x, y, z0 + 1.2))]
        for x in (x0 + 0.1, x1 - 0.1):
            cab.append(box((0.24, 0.24, 1.9), "wood", 0.03, 1, 0.96, loc=(x, s * hw * 0.98, z0 - 0.1)))
    cab += [box((0.1, 0.95, 1.55), "wood", 0.02, 1, loc=(x1 - 0.06, 0.3, z0)), box((0.14, 0.75, 1.4), "void", 0, loc=(x1 - 0.06, 0.3, z0))]
    cab += [cyl(0.16, 1.1, "iron", 10, 0.02, loc=(x0 + 0.8, 1.2, z0 + 1.95)), cyl(0.24, 0.14, "brass", 10, 0.03, r2=0.1, loc=(x0 + 0.8, 1.2, z0 + 3.0))]
    for y in (-hw - 0.05, hw + 0.05):
        P.append(tube([(x0 + 0.1, y, z0 + 2.62), ((x0 + x1) / 2, y, z0 + 2.6), (x1, y, z0 + 2.62)], 0.05, "wood", 6, subdiv=2))
        cab += [box((0.08, 0.08, 0.66), "wood", 0.01, 1, loc=(x0 + 0.1 + (x1 - x0 - 0.1) * k / 4, y, z0 + 1.96)) for k in range(5)]
    P += cab
    # tail fin: canvas-coloured panels between brass battens, like a fish tail
    for s, reach in ((1, 3.6), (-1, 2.0)):
        base = Vector((-0.5 * L - 0.5, 0, z0 + (1.3 if s > 0 else 0.6)))
        n = 5
        tips = [base + Vector((-1.0 - reach * math.cos(a), 0, s * reach * math.sin(a))) for a in (math.radians(10 + 70 * k / (n - 1)) for k in range(n))]
        for t_ in tips:
            P.append(tube([base, (base + t_) / 2 + Vector((0, 0, 0.1 * s)), t_], [0.08, 0.06, 0.035], "brass", 6, subdiv=2))
        for k, (u, v) in enumerate(zip(tips, tips[1:])):
            q0, q1 = base.lerp(u, 0.16), base.lerp(v, 0.16)
            e0, e1 = base.lerp(u, 0.96), base.lerp(v, 0.96)
            m = base.lerp((u + v) / 2, 0.84)
            bm = bmesh.new()
            rows = [[bm.verts.new(p + Vector((0, d, 0))) for p in (q0, e0, m, e1, q1)] for d in (-0.03, 0.03)]
            bm.faces.new(rows[0])
            bm.faces.new(rows[1][::-1])
            for i in range(5):
                j = (i + 1) % 5
                bm.faces.new((rows[0][i], rows[0][j], rows[1][j], rows[1][i]))
            P.append(kit._finish(bm, "fin", "cream" if k % 2 else "teal", 0, 0, False))
    return P


def ribs():
    """Bare frames and keel of the missing middle, spanning the way through."""
    r = random.Random(5)
    P = []
    for i, t in enumerate((0.305, 0.345, 0.385)):
        for s in (-1, 1):
            top = (0.0, 0.16, 0.3)[(i + (s > 0)) % 3]
            rows = []
            for k in range(10):
                a = top + (0.95 - top) * k / 9
                p, q = side(t, a, s, 0.0), side(t, a, s, -0.32)
                d = Vector((0.13, 0, 0)) * (0.55 if k == 0 else 1)
                rows.append([p - d, p + d, q + d, q - d])
            P.append(strip(rows, "wood"))
            for a in (top + 0.12, 0.5):
                p = side(t, a, s, -0.16)
                P.append(box((0.34, 0.44, 0.13), "brass", 0.02, 1, loc=p - Vector((0, 0, 0.06)), rot=(s * -12, 0, 0)))
    return P


def mast(h=11.5, seed=1):
    """Standing mast with a slanted yard and a boom; z = 0 is the deck."""
    P = [tube([(0, 0, -0.6), (0.02, 0, h * 0.4), (0.12, 0, h * 0.75), (0.2, 0, h)], [0.26, 0.24, 0.18, 0.11], "wood", 10, subdiv=4)]
    for z in (1.2, 1.5, h * 0.42, h * 0.45, h * 0.74, h * 0.9):
        P.append(xf(lathe([(0.20, -0.05), (0.285 - z * 0.012, -0.04), (0.285 - z * 0.012, 0.04), (0.20, 0.05)], "brass" if z > 2 else "rope", 10), (0.02 + z * 0.012, 0, z)))
    P.append(xf(lathe([(0.02, -0.12), (0.17, 0), (0.17, 0.08), (0.02, 0.26)], "brass", 10), (0.2, 0, h)))
    P.append(tube([(-4.8, 0, h * 0.60), (0.1, 0.24, h * 0.80), (3.6, 0.1, h * 0.97)], [0.07, 0.12, 0.05], "wood", 8, subdiv=4))
    P.append(tube([(-4.4, 0, 1.3), (0.2, 0.22, 1.75), (0.9, 0.2, 1.8)], [0.07, 0.11, 0.09], "wood", 8, subdiv=3))
    # crow's nest
    P.append(xf(lathe([(0.3, 0), (0.72, 0.02), (0.72, 0.1), (0.3, 0.1)], "wood", 12), (0.14, 0, h * 0.69)))
    P += [box((0.07, 0.05, 0.5), "wood", 0.01, 1, loc=(0.14 + 0.66 * math.cos(k * TAU / 9), 0.66 * math.sin(k * TAU / 9), h * 0.69 + 0.1), rot=(0, 0, k * 40)) for k in range(9)]
    P.append(xf(arc(0.62, 0.71, 0, 0.07, 0, 360, "brass", 16, 0.01, 0.01), (0.14, 0, h * 0.69 + 0.56)))
    return P


def spar():
    """The other mast, snapped off and lying on its side: along X, resting at z = 0."""
    P = [tube([(-4.6, 0, 0.5), (0, 0, 0.42), (4.6, 0, 0.2)], [0.25, 0.21, 0.12], "wood", 10, subdiv=4)]
    P += [chisel((0.2, 0.2, 0.8), "wood", 70 + k, 6, bevel=0, loc=(-4.5 - 0.1 * k, -0.1 + 0.08 * k, 0.45 + 0.05 * k), rot=(0, -88 + 8 * k, 0)) for k in range(4)]
    P += [xf(lathe([(0.18, -0.06), (0.29 - k * 0.03, -0.05), (0.29 - k * 0.03, 0.05), (0.18, 0.06)], "brass", 10), (-2.8 + k * 2.5, 0, 0.46 - k * 0.05), (0, 90, 0)) for k in range(3)]
    P.append(tube([(-0.6, -2.7, 0.16), (0.2, 0, 0.64), (1.3, 3.2, 0.3)], [0.05, 0.11, 0.05], "wood", 8, subdiv=4))
    return P


def engine():
    """Lifting fan: red enamel ring around a brass propeller. Lies flat, axis along Z, centre at the origin."""
    P = []
    for k in range(8):
        a = k * 45
        P.append(arc(1.62, 2.05, -0.36, 0.36, a + 1.5, a + 39, "red", 7, 0.09, 0.04))
        P.append(arc(1.98, 2.12, -0.2, 0.2, a + 8, a + 32, "cream" if k % 2 else "red", 5, 0.03, 0.02))
        P.append(arc(1.58, 2.12, -0.42, 0.42, a + 39.5, a + 46, "iron", 2, 0.05, 0.025))
        P.append(arc(1.7, 1.95, 0.355, 0.375, a + 10, a + 30, "iron" if k % 2 else "brass", 4, 0.01, 0.006))
        P += [cyl(0.05, 0.05, "brass", 6, 0.01, 1, loc=(1.85 * math.cos(math.radians(a + q)), 1.85 * math.sin(math.radians(a + q)), 0.35)) for q in (5, 35)]
    P.append(arc(1.52, 1.62, -0.05, 0.05, 0, 360, "brass", 40, 0, 0))
    for k in range(3):  # struts
        a = math.radians(k * 120 + 30)
        P.append(tube([(1.65 * math.cos(a), 1.65 * math.sin(a), -0.22), (0.3 * math.cos(a), 0.3 * math.sin(a), -0.26)], 0.06, "iron", 6, subdiv=2))
    P += [lathe([(0.1, -0.4), (0.34, -0.36), (0.36, -0.1), (0.32, 0.12), (0.22, 0.32), (0.02, 0.44)], "brass", 18), arc(0.33, 0.40, -0.16, -0.06, 0, 360, "red", 18, 0.01, 0.01)]
    for k in range(5):  # blades: twisted paddles
        a = TAU * k / 5
        rows = []
        for j in range(8):
            q, w = 0.26 + 1.2 * j / 7, 0.16 + 0.24 * math.sin(min(1, j / 5) * math.pi / 2) - (0.1 if j == 7 else 0)
            tw = math.radians(52 - 26 * j / 7)
            c, n = Vector((0, math.cos(tw), -math.sin(tw))) * w, Vector((0, math.sin(tw), math.cos(tw))) * 0.028
            m = Vector((q, 0, 0.03))
            rows.append([m - c - n, m + c - n, m + c + n, m - c + n])
        o = strip(rows, "cream" if k != 3 else "brass")
        P.append(xf(o, (0, 0, 0), (0, 0, math.degrees(a))))
    return P


# ------------------------------------------------------------------ cargo

def crate(s=1.0, seed=0, lid=True):
    r = random.Random(seed)
    P = [box((s * 0.92, s * 0.92, s * 0.86), "void" if not lid else "deck", 0, loc=(0, 0, 0.04))]
    for sx, sy, rot in ((0, -1, 0), (0, 1, 0), (1, 0, 90), (-1, 0, 90)):
        for k in range(4):
            if not lid and r.random() < 0.12:
                continue
            P.append(box((s * 0.98, 0.05, s * 0.21), "deck", 0.008, 1, loc=(sx * s * 0.475, sy * s * 0.475, s * (0.02 + k * 0.226)), rot=(0, r.uniform(-1, 1), rot)))
        brace = xf(box((s * 0.09, 0.05, s * 1.12), "wood", 0.008, 1, loc=(0, 0, -s * 0.56)), (0, -s * 0.515, s * 0.48), (0, 42, 0))
        P.append(xf(brace, (0, 0, 0), (0, 0, rot if sy == 0 and sx > 0 else -90 if sx < 0 else 0 if sy < 0 else 180)))
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(box((0.13, 0.13, s * 0.96), "wood", 0.015, 1, loc=(sx * s * 0.46, sy * s * 0.46, 0)))
            P.append(box((0.16, 0.16, 0.1), "brass", 0.01, 1, loc=(sx * s * 0.46, sy * s * 0.46, s * 0.88)))
    if lid:
        P += [box((s * 0.235, s, 0.06), "deck", 0.01, 1, loc=((k - 1.5) * s * 0.245, 0, s * 0.92), rot=(r.uniform(-1, 1), 0, 0)) for k in range(4)]
        P += [box((s * 1.0, 0.12, 0.05), "wood", 0.01, 1, loc=(0, y * s * 0.32, s * 0.98)) for y in (-1, 1)]
    else:
        P += [xf(lathe([(0.1, 0), (0.2, 0.1), (0.2, 0.22), (0.07, 0.34), (0.09, 0.38)], "clay", 10), (-0.2 * s + 0.4 * s * (k % 2), -0.2 * s + 0.4 * s * (k // 2), s * 0.62)) for k in range(4)]
        P.append(box((s, s * 0.9, 0.06), "deck", 0.01, 1, loc=(s * 0.72, 0.1, 0.0), rot=(0, -62, 12)))
    return P


def barrel(fallen=False):
    prof = [(0.33, 0), (0.40, 0.2), (0.435, 0.48), (0.40, 0.76), (0.33, 0.96)]
    P = []
    for k in range(14):
        a0, a1 = TAU * k / 14 + 0.012, TAU * (k + 1) / 14 - 0.012
        rows = []
        for q, z in prof:
            rows.append([Vector((q * math.cos(a0), q * math.sin(a0), z)), Vector((q * math.cos(a1), q * math.sin(a1), z)),
                         Vector(((q - 0.06) * math.cos(a1), (q - 0.06) * math.sin(a1), z)), Vector(((q - 0.06) * math.cos(a0), (q - 0.06) * math.sin(a0), z))])
        P.append(strip(rows, "wood"))
    P += [xf(lathe([(q - 0.03, -0.045), (q + 0.018, -0.04), (q + 0.018, 0.04), (q - 0.03, 0.045)], "iron", 18), (0, 0, z)) for z, q in ((0.12, 0.38), (0.34, 0.425), (0.64, 0.425), (0.85, 0.38))]
    P += [cyl(0.3, 0.05, "deck", 14, 0, loc=(0, 0, 0.87))]
    if fallen:
        P = [xf(o, (0, 0, 0.42), (0, 88, 0)) for o in P]
    return P


def jar(seed, s=1.0):
    r = random.Random(seed)
    w = r.uniform(0.9, 1.1)
    P = [lathe([(0.16 * w, 0), (0.24 * w, 0.08), (0.36 * w, 0.32), (0.37 * w, 0.5), (0.28 * w, 0.72), (0.15, 0.84), (0.14, 0.94), (0.19, 1.0), (0.16, 1.02), (0.11, 0.98)], "clay", 18)]
    P += [xf(lathe([(0.3 * w, -0.03), (0.378 * w, 0), (0.3 * w, 0.03)], "cream", 18), (0, 0, z)) for z in (0.40, 0.48)]
    P += [cyl(0.12, 0.02, "void", 12, 0, loc=(0, 0, 0.975))]
    for a in (0, 180):
        P.append(xf(tube([(0.13, 0, 0.9), (0.3, 0, 0.92), (0.31 * w, 0, 0.66)], 0.035, "clay", 6, subdiv=3), (0, 0, 0), (0, 0, a)))
    return [xf(o, scale=s) for o in P]


def coil():
    P = [tube([((0.42 - 0.02 * (k // 9)) * math.cos(k * 0.7), (0.42 - 0.02 * (k // 9)) * math.sin(k * 0.7), 0.06 + k * 0.0052) for k in range(46)], 0.055, "rope", 6, subdiv=1)]
    P.append(tube([(0.4, 0, 0.06), (0.8, -0.3, 0.05), (1.3, -0.1, 0.05), (1.6, -0.45, 0.04)], 0.055, "rope", 6, subdiv=3))
    return P


def anchor():
    """Grapnel anchor leaning in the sand, with chain."""
    P = [tube([(0, 0, 0), (0, 0, 1.4), (0, 0, 2.7)], [0.13, 0.10, 0.09], "iron", 8, subdiv=2), xf(arc(0.16, 0.27, -0.05, 0.05, 0, 360, "iron", 14, 0.02, 0.01), (0, 0, 2.92), (90, 0, 0)),
         tube([(-0.65, 0, 2.35), (0.65, 0, 2.35)], 0.075, "wood", 8, subdiv=1)]
    for k in range(4):
        a = math.radians(k * 90 + 45)
        d = Vector((math.cos(a), math.sin(a), 0))
        P.append(tube([Vector((0, 0, 0.05)), d * 0.62 + Vector((0, 0, 0.02)), d * 1.05 + Vector((0, 0, 0.42)), d * 1.12 + Vector((0, 0, 0.85))], [0.12, 0.12, 0.09, 0.03], "iron", 7, subdiv=3))
        P.append(xf(prism([(-0.17, 0), (0, 0.42), (0.17, 0), (0, -0.08)], 0.05, "iron", 0.01, 1), d * 1.08 + Vector((0, 0, 0.5)), (0, 0, k * 90 + 135)))
    P = [xf(o, (0, 0, 0.35), (24, -38, 0)) for o in P]
    tip = Matrix.Rotation(math.radians(24), 4, "X") @ Matrix.Rotation(math.radians(-38), 4, "Y") @ Vector((0, 0, 2.95)) + Vector((0, 0, 0.35))
    for k in range(9):
        f = k / 8
        p = tip + Vector((-0.22 * k - 0.1, 0.05 * math.sin(k), 0))
        p.z = max(0.05, tip.z * (1 - f * 1.5) ** 2 if f < 0.66 else 0.05)
        P.append(xf(arc(0.08, 0.14, -0.03, 0.03, 0, 360, "iron", 8, 0.01, 0), p, (90 if k % 2 else 10, 20, 0), (1.3, 1, 1)))
    return P


def planks():
    r = random.Random(8)
    P = []
    for k in range(9):
        Lk = r.uniform(1.4, 3.0)
        o = strip([[Vector((x, -0.15 + q, 0.05)), Vector((x, 0.15 - q, 0.05)), Vector((x, 0.15 - q, 0)), Vector((x, -0.15 + q, 0))] for x, q in ((-Lk / 2, r.uniform(0, 0.12)), (0, 0), (Lk / 2, r.uniform(0, 0.12)))],
                  r.choice(["deck", "wood", "teal", "wood"]))
        P.append(xf(o, (r.uniform(-0.7, 0.7), r.uniform(-0.7, 0.7), 0.02 + k * 0.045), (r.uniform(-5, 5), r.uniform(-7, 7), r.gauss(10, 28))))
    return P


def bedroll():
    P = [cyl(0.24, 1.2, "cloth", 14, 0.05, loc=(0, 0, 0.24), rot=(0, 90, 0))]
    P = [xf(o, (-0.6, 0, 0)) for o in P]
    P += [xf(lathe([(0.2, -0.04), (0.265, -0.03), (0.265, 0.03), (0.2, 0.04)], "rope", 14), (x, 0, 0.24), (0, 90, 0)) for x in (-0.35, 0.35)]
    P += [xf(tube([(0.23 * (1 - k / 14) * math.cos(k * 0.9), 0.23 * (1 - k / 14) * math.sin(k * 0.9), 0) for k in range(13)], 0.02, "cream", 5, subdiv=2), (x, 0, 0.24), (0, 90, 0)) for x in (-0.6, 0.6)]
    return P


def pole():
    """Tent pole for awnings: 2.6 m tall with a brass knob and a peg rope ring."""
    return [cyl(0.075, 2.7, "wood", 8, 0.01, r2=0.055, loc=(0, 0, -0.1)), xf(lathe([(0.02, -0.05), (0.10, 0.02), (0.08, 0.1), (0.02, 0.16)], "brass", 8), (0, 0, 2.62)),
            xf(lathe([(0.05, -0.08), (0.095, -0.06), (0.095, 0.06), (0.05, 0.08)], "rope", 8), (0, 0, 2.42))]


def build():
    reset()
    mats()
    o, x = [], -30
    for name, parts, y, x in [("hull_fore", fore(), 0, 0), ("hull_aft", aft(), 0, -6), ("ribs", ribs(), 0, -1.5), ("mast", mast(), 14, -14), ("spar", spar(), 14, 0), ("engine", engine(), 14, 9),
                              ("crate", crate(1.0, 1), -9, -12), ("crate_open", crate(1.1, 2, False), -9, -9), ("barrel", barrel(), -9, -6), ("barrel_down", barrel(True), -9, -4), ("jar0", jar(1), -9, -2.4),
                              ("jar1", jar(5, 0.75), -9, -1), ("coil", coil(), -9, 0.8), ("anchor", anchor(), -9, 5.5), ("planks", planks(), -9, 9.5), ("bedroll", bedroll(), -9, 12.5), ("pole", pole(), -9, 14.5)]:
        o.append(group(name, parts, (x, y, 0)))
    return o


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    print({x.name: sum(len(p.vertices) - 2 for p in x.data.polygons) for x in o}, flush=True)
    if prev:
        preview("skyship", o, prev, cam=(0, -44, 40), look=(0, 2, 1), fov=40, res=(1440, 900), spp=8)
    else:
        bake("skyship", o, 2048, spp=4, emissive=True, draft=draft, margin=0.002)
