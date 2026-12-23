"""Glasswood's troublemakers.

prismsnail  slow crystal-shelled snail that sweeps a bright beam across the floor
geodling    walking geode; crack it and each half carries on by itself
"""
from jointed import *
from kit import _finish


def mats():
    paint("slug", dark="#dc9a80", mid="#ffcaa4", light="#fff0d4", edge="#fffaf0", cavity="#94586c", wear=0.25, wear_r=0.015, bump=0.2, ao_dist=0.18, scale=2.6, pits=0.3, rough=0.35)
    paint("frill", dark="#c8789a", mid="#f0a4b4", light="#ffd4d4", edge="#fff0ee", cavity="#7c4468", wear=0.3, wear_r=0.012, bump=0.15, ao_dist=0.12, scale=3, rough=0.4)
    paint("shell", dark="#2f9aa8", mid="#5cd2cc", light="#b4fbe8", edge="#f4fffa", cavity="#28508c", wear=1.0, wear_r=0.022, bump=0.1, ao_dist=0.2, scale=1.6, rough=0.18)
    paint("gem", dark="#38a8c4", mid="#78e4e4", light="#d4fff4", edge="#ffffff", cavity="#3468b0", wear=1.0, wear_r=0.012, bump=0.06, ao_dist=0.14, scale=2, streak=(1.6, 1.6, 0.4), rough=0.12)
    paint("violet", dark="#7c60d4", mid="#b094ff", light="#e6d8ff", edge="#ffffff", cavity="#4a3a9c", wear=1.0, wear_r=0.012, bump=0.06, ao_dist=0.14, scale=2, streak=(1.6, 1.6, 0.4), rough=0.14)
    paint("rock", dark="#a08c84", mid="#d0beac", light="#f6e8d2", edge="#fff8ea", cavity="#5c4a62", wear=0.9, wear_r=0.03, bump=0.35, ao_dist=0.25, cracks=0.7, scale=1.8, rough=0.85)
    paint("rind", dark="#6884b8", mid="#94b4e0", light="#ccdeff", edge="#f4faff", cavity="#444a84", wear=0.6, wear_r=0.015, bump=0.2, ao_dist=0.12, scale=2.5, rough=0.4)
    paint("moss", dark="#4c9c78", mid="#7ccf90", light="#c4f4ac", cavity="#2c5c60", wear=0, bump=0.3, ao_dist=0.12, scale=3.5, rough=0.9)


def cluster(at, d, n, L, r, mats_, seed=0, spread=0.6):
    rnd = random.Random(seed)
    p, d = [], Vector(d).normalized()
    side = d.orthogonal().normalized()
    for k in range(n):
        a = TAU * k / max(1, n - 1)
        o = (side * math.cos(a) + d.cross(side) * math.sin(a)) * (spread if k else 0)
        s = 1 if k == 0 else rnd.uniform(0.5, 0.8)
        p.append(aim(crystal(L * s, r * (0.7 + 0.3 * s), mats_[k % len(mats_)], 6), Vector(at) + o * r * 1.3 - d * 0.04, d + o * 0.75, rnd.uniform(0, 60)))
    return p


def prismsnail():
    f = Figure("prismsnail")
    f.size, f.floor, f.wide = 1.85, "#6f7cae", 2.7
    f.joint("root", None, (0, 0, 0))
    f.joint("body", "root", (0, 0.05, 0.22))
    f.joint("tail_1", "body", (0, 0.62, 0.16))
    f.joint("neck", "body", (0, -0.50, 0.26))
    f.joint("head", "neck", (0, -0.80, 0.62))
    f.joint("jaw", "head", (0, -0.96, 0.60))
    f.joint("stalk_l", "head", (0.10, -0.86, 0.80))
    f.joint("stalk_r", "head", (-0.10, -0.86, 0.80))
    f.joint("shell", "body", (0, 0.10, 0.48))
    f.joint("prism", "shell", (0, -0.12, 1.42))
    # fleshy foot in three pieces that ripple along
    f.add("body", skin([ball((0, 0.05, 0.18), (0.34, 0.66, 0.18), "slug"), ball((0, 0.05, 0.34), (0.25, 0.42, 0.20), "slug")], 340, 0.045))
    f.add("tail_1", skin([ball((0, 0.62, 0.14), (0.26, 0.26, 0.14), "slug"), ball((0, 0.90, 0.09), (0.16, 0.28, 0.09), "slug"), ball((0, 1.14, 0.06), (0.08, 0.18, 0.055), "slug")], 220, 0.035))
    f.add("neck", skin([ball((0, -0.46, 0.20), (0.30, 0.30, 0.20), "slug"), tube([(0, -0.50, 0.26), (0, -0.70, 0.42), (0, -0.80, 0.62)], [0.22, 0.19, 0.17], "slug", 12)], 300, 0.04))
    for s in (-1, 1):  # frilled hem
        for j, y0, y1, x0, x1, n in (("body", -0.42, 0.56, 0.30, 0.30, 6), ("tail_1", 0.66, 1.06, 0.23, 0.10, 3), ("neck", -0.66, -0.46, 0.20, 0.28, 2)):
            for k in range(n):
                t = (k + 0.5) / n
                bow = 0.05 * math.sin(math.pi * t) if j == "body" else 0
                f.add(j, lay(lock(0.17, 0.20, "frill", 0.2, 0.3), (s * (x0 + (x1 - x0) * t + bow - 0.02), y0 + (y1 - y0) * t, 0.10), (s, 0.15, -0.38), (s * 0.4, 0, 1)))
    f.add("head", skin([ball((0, -0.86, 0.70), (0.205, 0.22, 0.175), "slug"), ball((0, -1.00, 0.665), (0.155, 0.12, 0.11), "slug")], 320, 0.03))
    f.add("head", tube([(-0.09, -1.085, 0.655), (0, -1.115, 0.635), (0.09, -1.085, 0.655)], 0.012, "ink", 5, subdiv=3))
    f.add("jaw", ball((0, -0.98, 0.585), (0.13, 0.12, 0.055), "frill", sides=10))
    for s, n in ((1, "stalk_l"), (-1, "stalk_r")):
        f.add(n, tube([(s * 0.10, -0.86, 0.80), (s * 0.15, -0.90, 0.98), (s * 0.20, -0.96, 1.10)], [0.055, 0.042, 0.045], "slug", 7, subdiv=3))
        c = Vector((s * 0.205, -0.965, 1.14))
        f.add(n, ball(c + Vector((0, 0.025, 0.005)), (0.105, 0.10, 0.105), "slug", sides=12), eye(c + Vector((0, -0.055, 0)), (s * 0.22, -1, 0.15), 0.076, lid="slug", tilt=s * 15))
        f.add("head", tube([(s * 0.13, -1.05, 0.64), (s * 0.19, -1.13, 0.58), (s * 0.21, -1.19, 0.60)], [0.032, 0.024, 0.022], "frill", 6, subdiv=2))
    # shell: a faceted coil that steps outwards to the sides like a carved gem
    C = Vector((0, 0.16, 0.92))
    turns, seg = 2.35, 9
    m = int(turns * seg)
    for s in (-1, 1):
        bm = bmesh.new()
        rings = []
        for i in range(m + 1):
            t = i / m
            a = math.radians(-128) + TAU * turns * (1 - t) * -1 + TAU * turns
            k = math.exp(-1.72 * t)
            R, w = 0.60 * k, 0.285 * k ** 0.92
            o = Vector((0, math.cos(a), math.sin(a)))
            x = s * (0.05 + 0.33 * (1 - k))
            c = C + o * (R - w * 0.55) + Vector((x, 0, 0))
            ring_ = []
            for q in range(6):
                b = TAU * (q + 0.5) / 6
                ring_.append(bm.verts.new(c + o * math.sin(b) * w + Vector((s * math.cos(b) * w * 1.02, 0, 0))))
            rings.append(ring_)
        for A, B in zip(rings, rings[1:]):
            for q in range(6):
                bm.faces.new((A[q], A[(q + 1) % 6], B[(q + 1) % 6], B[q]))
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
        ob = _finish(bm, "coil", "shell", 0.012, 1, smooth=False)
        f.add("shell", flat(ob))
        f.add("shell", aim(crystal(0.17, 0.075, "gem", 6), C + Vector((s * 0.36, 0, 0)), (s, 0, 0.0)))
        f.add("shell", aim(ring(0.075, 0.115, -0.02, 0.03, "brass", 10), C + Vector((s * 0.375, 0, 0)), (s, 0, 0)))
    f.add("shell", flat(cyl(0.50, 0.30, "shell", 11, 0.012, 1, loc=C + Vector((-0.15, 0, 0)), rot=(0, 90, 0))))  # solid middle between the coils
    # crystals growing along the crest, tallest behind the lens
    for k, (deg, L, r) in enumerate(((66, 0.34, 0.10), (44, 0.46, 0.12), (22, 0.38, 0.11), (0, 0.30, 0.095), (-22, 0.22, 0.08))):
        a = math.radians(deg)
        o = Vector((0, math.cos(a), math.sin(a)))
        for x in (-1, 1):
            f.add("shell", aim(crystal(L * (1 if (k + x) % 2 else 0.78), r, "gem" if (k + (x > 0)) % 2 else "violet", 6), C + o * 0.54 + Vector((x * 0.11, 0, 0)), o + Vector((x * 0.38, 0, 0)), k * 17))
    # the focusing prism, cradled in brass: it swings to aim the beam
    P = Vector((0, -0.12, 1.50))
    d = Vector((0, -1, 0.10)).normalized()
    f.fx("beam", "prism", P + d * 0.36)
    f.add("prism", aim(crystal(0.44, 0.13, "glow", 6, 0.55, 0.42), P - d * 0.12, d))
    f.add("prism", aim(ring(0.115, 0.165, 0, 0.06, "brass", 12), P + d * 0.02, d), aim(ring(0.10, 0.15, 0, 0.05, "brass", 12), P - d * 0.10, d))
    for s in (-1, 1):
        f.add("prism", tube([P + Vector((s * 0.15, 0.04, 0)), P + Vector((s * 0.16, 0.05, -0.12)), P + Vector((0, 0.06, -0.24))], 0.026, "brass", 6, subdiv=3))
    f.test = {"neck": (12, 0, 14), "head": (-15, 0, 10), "jaw": (15, 0, 0), "stalk_l": (15, 0, -15), "stalk_r": (-20, 0, 10), "tail_1": (0, 0, 22), "shell": (-6, 0, 0), "prism": (0, 0, 30)}
    return f


def geodling():
    f = Figure("geodling")
    f.size, f.floor, f.wide = 1.5, "#6f7cae", 2.1
    f.joint("root", None, (0, 0, 0))
    C = Vector((0, 0.02, 0.80))
    f.joint("body", "root", (0, 0.02, 0.36))
    f.fx("split", "body", C)
    f.add("body", aim(crystal(0.34, 0.13, "glow", 6, 0.6, 0.45), C, (0, 0, 1)), aim(crystal(0.34, 0.13, "glow", 6, 0.6, 0.45), C, (0, 0, -1)))  # the core that holds both halves
    rnd = random.Random(9)

    def shellpoint(a, e, k=1.0, s=1):
        """Outer rock surface of one half: a from front over the side to the back, e up and down."""
        return C + Vector((s * math.sin(a) * math.cos(e) * 0.50 * k, -math.cos(a) * math.cos(e) * 0.52 * k, math.sin(e) * 0.60 * k))
    for s, side in ((1, "l"), (-1, "r")):
        h = f.joint(f"half_{side}", "body", (s * 0.10, 0.02, 0.36))
        gap = Vector((s * 0.055, 0, 0))
        # rough shell: knobbly outside, blue rind along the break
        bm = bmesh.new()
        nu, nv = 9, 8
        for k, flip in ((1.0, False),):
            g = []
            for j in range(nv + 1):
                e = math.radians(-90 + 180 * j / nv)
                row = []
                for i in range(nu + 1):
                    a = math.radians(180 * i / nu)
                    p = shellpoint(a, e, 1.0, s)
                    n = (p - C).normalized()
                    if 0 < i < nu:
                        p += n * 0.085 * noise.noise(p * 3.1 + Vector((s * 4, 0, 0)))
                    row.append(bm.verts.new(p + gap))
                g.append(row)
            for r0, r1 in zip(g, g[1:]):
                for i in range(nu):
                    bm.faces.new((r0[i], r0[i + 1], r1[i + 1], r1[i]))
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        rock = flat(_finish(bm, "rock", "rock", 0, 0, smooth=False))
        if sum(p.normal.dot(p.center - C) for p in rock.data.polygons) < 0:
            rock.data.flip_normals()
        f.add(h, rock)

        def lip(k0, k1, x, mat):
            q = bmesh.new()
            N = 22
            A = [q.verts.new(C + gap + Vector((s * x, -math.cos(TAU * i / N) * 0.52 * k0, math.sin(TAU * i / N) * 0.60 * k0))) for i in range(N)]
            B = [q.verts.new(C + gap + Vector((s * (x + 0.05 * (k1 < 0.8)), -math.cos(TAU * i / N) * 0.52 * k1, math.sin(TAU * i / N) * 0.60 * k1))) for i in range(N)]
            for i in range(N):
                q.faces.new((A[i], A[(i + 1) % N], B[(i + 1) % N], B[i]))
            if k1 < 0.8:
                q.faces.new(B)
            o = _finish(q, "lip", mat, 0, 0, smooth=False)
            if sum(p.normal.x for p in o.data.polygons) * s > 0:
                o.data.flip_normals()
            return o
        f.add(h, lip(1.0, 0.84, 0.0, "rind"), lip(0.84, 0.70, 0.0, "tooth"), lip(0.70, 0.5, 0.0, "violet"))
        # crystals lining the hollow, leaning out of the break
        for k in range(15):
            a = TAU * k / 15 + 0.2 * s
            q = Vector((0, -math.cos(a) * 0.52, math.sin(a) * 0.60)) * (0.60 if k % 2 else 0.40)
            f.add(h, aim(crystal(rnd.uniform(0.14, 0.22), 0.062, "gem" if k % 3 == 0 else "violet", 5), C + gap + q + Vector((s * 0.05, 0, 0)), Vector((-s * 1.0, -q.y * 1.2, -q.z * 1.2)), k * 20))
        f.add(h, aim(crystal(0.20, 0.10, "glow", 6), C + gap + Vector((s * 0.05, 0, 0)), (-s, 0, 0)))
        # one eye each, so every half can glare on its own
        d = Vector((s * 0.42, -1, 0.26)).normalized()
        f.add(h, eye(C + gap + Vector((s * 0.215, -0.455, 0.15)), d, 0.092, lid="rind", tilt=s * 15))
        # boulders and crystals riding on the back
        for a, e, r, seed in ((60, 10, 0.17, 1), (115, 35, 0.19, 2), (140, -12, 0.17, 3), (45, -28, 0.15, 4)):
            p = shellpoint(math.radians(a), math.radians(e), 0.97, s) + gap
            o = chisel((r * 1.7, r * 1.7, r * 0.9), "rock", seed + (10 if s > 0 else 0), 8, (0.74, 0.95), 0.012)
            f.add(h, aim(o, p - (p - C).normalized() * r * 0.35, p - C, seed * 40))
        f.add(h, cluster(shellpoint(math.radians(100), math.radians(64), 0.96, s) + gap, (s * 0.35, 0.25, 1), 5 if s > 0 else 4, 0.40 if s > 0 else 0.30, 0.085, ["violet", "gem"], 3 + s))
        f.add(h, cluster(shellpoint(math.radians(128), math.radians(14), 0.96, s) + gap, (s * 0.8, 0.7, 0.3), 3, 0.24, 0.07, ["gem", "violet"], 8 + s))
        f.add(h, aim(skin([ball((0, 0, 0), (0.12, 0.10, 0.04), "moss"), ball((0.10, 0.05, 0), (0.08, 0.08, 0.035), "moss"), ball((-0.07, 0.08, 0), (0.09, 0.06, 0.035), "moss")], 90, 0.022), shellpoint(math.radians(52), math.radians(52), 1.03, s) + gap, (s * 0.5, -0.4, 0.9)))
        # stubby legs of stacked stone
        for q, y in (("f", -0.24), ("b", 0.28)):
            u, l = f"leg_{q}{side}", f"shin_{q}{side}"
            x = s * 0.27
            bend = Vector((x + s * 0.07, y - 0.06, 0.24))
            f.joint(u, h, (x, y, 0.40))
            f.joint(l, u, bend)
            f.add(u, xf(chisel((0.24, 0.25, 0.27), "rock", 20 + int(y * 10) + s, 7, (0.78, 0.96), 0.02), (x + s * 0.02, y - 0.02, 0.23), (0, s * -12, 0)), ball(bend, 0.092, "rind", sides=8))
            f.add(l, ball(bend, 0.090, "rind", sides=8), xf(chisel((0.29, 0.32, 0.19), "rock", 30 + int(y * 10) + s, 7, (0.80, 0.97), 0.022), (x + s * 0.08, y - 0.06, 0.0)))
            for t in (-1, 0, 1):
                f.add(l, xf(box((0.082, 0.09, 0.085), "rock", 0.015, 1, 0.8), (x + s * 0.08 + t * 0.09, y - 0.215 + abs(t) * 0.02, 0.0)))
    f.test = {"half_l": (0, 24, 0, 0.16, 0, 0), "half_r": (0, -24, 0, -0.16, 0, 0), "leg_fl": (-25, -20, 0), "leg_fr": (0, 20, 0), "leg_bl": (20, -20, 0), "leg_br": (0, 20, 0)}
    return f


def _with(fn):
    def go():
        mats()
        return fn()
    return go


ALL = {"prismsnail": _with(prismsnail), "geodling": _with(geodling)}

if __name__ == "__main__":
    main(ALL)
