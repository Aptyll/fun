"""The far side of the drop: layered crags, needles, and a ruined causeway city, all modelled at true size.

These are only seen small and through mist, so edges stay unbevelled and flat shaded.
"""
import random

from kit import *


def crag(seed, w, d, h, faces=4000):
    """A sheer rock mass shaped the way cliffs break: tall columns with sharp joints, each stepping out at its own
    bedding ledges, then narrower ribs on those, then chips. Highest shelf at z = 0, foot at z = -h.
    """
    r = random.Random(seed)
    # work around the footprint by arc length so joints keep the same width on every side
    m = 720
    ring = []
    for i in range(m):
        a = TAU * i / m
        c, s = math.cos(a), math.sin(a)
        k = (abs(c) ** 3.2 + abs(s) ** 3.2) ** (-1 / 3.2)
        ring.append(Vector((c * k * w / 2, s * k * d / 2, 0)))
    acc = [0.0]
    for i in range(m):
        acc.append(acc[-1] + (ring[(i + 1) % m] - ring[i]).length)
    P = acc[-1]

    def split(lo, hi):
        cuts, x = [0.0], 0.0
        while x < P - lo * 1.4:
            x += r.uniform(lo, hi)
            cuts.append(min(x, P - lo * 0.4))
        return cuts

    def ledges(lo, hi, out0, out1, top):
        z, o, L = top, 0.0, []
        while z > -h:
            z -= r.uniform(lo, hi)
            o += r.uniform(out0, out1)
            L.append((z, o))
        return L

    big, rib = split(w * 0.16, w * 0.34), split(1.0, 4.6)
    B = []
    for i in range(len(big)):
        top = -r.choice([0.02, 0.06, 0.10, 0.17, 0.26]) * h * r.uniform(0.7, 1.2)
        B.append(dict(top=top, off=r.uniform(-0.9, 0.7), lean=r.uniform(-0.02, 0.03), led=ledges(h * 0.09, h * 0.30, -0.25, 1.2, top)))
    R = [dict(off=r.uniform(-0.42, 0.34), led=[(r.uniform(-h, 0), r.uniform(-0.55, 0.45)) for _ in range(3)]) for _ in rib]

    def find(cuts, x):
        lo = 0
        for i, c in enumerate(cuts):
            if c <= x:
                lo = i
            else:
                break
        nxt = cuts[lo + 1] if lo + 1 < len(cuts) else P
        return lo, min(x - cuts[lo], nxt - x)

    nu, nv = 210, max(110, int(h * 2.9))
    bm = bmesh.new()
    rows = []
    for j in range(nv + 1):
        z = -h * j / nv
        row = []
        for i in range(nu):
            x = P * i / nu
            wob = noise.noise(Vector((x * 0.18, z * 0.07, seed))) * 0.7 + noise.noise(Vector((x * 0.6, z * 0.35, seed + 9))) * 0.35
            xs = (x + wob) % P
            k = next(n for n in range(int(x / P * m) - 2 if x / P * m > 2 else 0, m) if acc[n + 1] >= x)
            f = (x - acc[k]) / (acc[k + 1] - acc[k])
            base = ring[k].lerp(ring[(k + 1) % m], f)
            n = Vector((base.x / (w * w), base.y / (d * d), 0)).normalized()
            bi, bd = find(big, xs)
            ri, rd = find(rib, xs)
            c = B[bi]
            zz = z + noise.noise(Vector((x * 0.35, 3.3, seed))) * 0.8  # ledges are not ruler straight
            o = c["off"] + c["lean"] * -z
            for lz, lo in c["led"]:
                if zz < lz:
                    o = c["off"] + lo + c["lean"] * -z
            o += R[ri]["off"] + sum(q for lz, q in R[ri]["led"] if zz < lz) * 0.5
            o -= 1.1 * max(0.0, 1 - bd / 0.45) + 0.35 * max(0.0, 1 - rd / 0.3)
            o += -z / h * w * 0.09 + noise.noise(Vector((x * 1.1, z * 0.8, seed + 4))) * 0.22
            p = base + n * o
            if zz > c["top"]:  # above its own summit a column gives way to the taller ones behind
                p *= 0.62 - 0.10 * (bi % 3)
                p += Vector((noise.noise(Vector((bi, 0, seed))), noise.noise(Vector((0, bi, seed))), 0)) * 0.9
            row.append(bm.verts.new((p.x, p.y, z + noise.noise(Vector((x * 0.5, z * 0.5, seed + 20))) * 0.18)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(nu):
            q = (i + 1) % nu
            bm.faces.new((a[i], b[i], b[q], a[q]))
    bm.faces.new(rows[0])
    ob = _finish_flat(bm, "crag", "crag", faces)
    parts = [ob]
    # fallen blocks resting on the shelves: found by dropping them onto the finished rock
    deps = bpy.context.evaluated_depsgraph_get()
    deps.update()
    n = 0
    for _ in range(260):
        x, y = r.uniform(-0.62, 0.62) * w, r.uniform(-0.75, 0.2) * d
        hit, loc, nor, _i = ob.ray_cast(Vector((x, y, 5)), Vector((0, 0, -1)))
        if hit and nor.z > 0.8 and loc.z > -h * 0.75:
            q = r.uniform(0.35, 1.2)
            parts.append(chisel((q, q * 0.9, q * r.uniform(0.5, 1.0)), "crag", r.randrange(9999), 9, (0.78, 0.95), 0,
                                loc=(x, y, loc.z - q * 0.12), rot=(r.uniform(-8, 8), r.uniform(-8, 8), r.uniform(0, 90))))
            n += 1
            if n > 22:
                break
    for p in parts[1:]:
        flat(p)
    return parts


def flat(ob):
    for p in ob.data.polygons:
        p.use_smooth = False
    return ob


def _finish_flat(bm, name, mat, faces):
    """Collapse a dense sculpt into broad planes with crisp breaks."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(MATS[mat])
    m = ob.modifiers.new("d", "DECIMATE")
    m.ratio = faces / (sum(len(p.vertices) - 2 for p in me.polygons))
    apply(ob)
    return flat(ob)


def stone(size, loc, rot=(0, 0, 0), seed=0, cuts=3):
    return flat(chisel(size, "ruin", seed, cuts=cuts, depth=(0.86, 0.98), bevel=0, loc=loc, rot=rot))


def causeway(seed, L=12.0, broken=0):
    """A raised road 4 m wide with a toothed parapet, on a deep arch pier. `broken` eats the +X end."""
    r = random.Random(seed)
    P, x = [], -L / 2
    end = L / 2 - broken * L * 0.45
    while x < end:
        s = r.uniform(1.3, 2.1)
        lost = broken and x > end - 3.5
        for k in (-1, 0, 1):
            if lost and r.random() < 0.45:
                continue
            P.append(stone((s * 1.02, 1.45, 0.9), (x + s / 2, k * 1.38, -0.9 - (r.uniform(0, 0.5) if lost else r.uniform(0, 0.08))),
                           (r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1)), r.randrange(9999)))
        x += s
    x = -L / 2 + 0.5
    while x < end - 0.4:
        for side in (-1, 1):
            if r.random() < (0.16 if not lost_near(x, end, broken) else 0.6):
                continue
            tooth = r.random() < 0.55
            P.append(stone((0.98, 0.55, 1.35 if tooth else 0.65), (x, side * 1.95, -0.05), (0, 0, r.uniform(-4, 4)), r.randrange(9999)))
        x += 1.0
    # pier: battered shaft with shoulders that carry the arches
    P.append(box((2.6, 3.4, 26), "ruin", 0, 1, taper=0.72, loc=(-L / 2 + 1.4, 0, -26.8)))
    for k, (o, z) in enumerate(((2.2, -1.8), (3.0, -1.35), (1.5, -2.9))):
        P.append(stone((1.5, 3.2, 1.0), (-L / 2 + 1.4 + o, 0, z - 0.4), (0, 24 - k * 4, 0), 40 + k))
        P.append(stone((1.5, 3.2, 1.0), (-L / 2 + 1.4 - o, 0, z - 0.4), (0, -24 + k * 4, 0), 50 + k))
    return P


def lost_near(x, end, broken):
    return broken and x > end - 4


def tower(seed, w, h, floors):
    """Square keep with buttresses, slit windows and a broken crown. Base at z = 0, foundation runs below."""
    r = random.Random(seed)
    P = [box((w * 1.15, w * 1.15, 9), "ruin", 0, 1, loc=(0, 0, -8.6))]
    for f in range(floors):
        fh, k = h / floors, 1 - f * 0.07
        P.append(box((w * k, w * k, fh), "ruin", 0, 1, taper=0.97, loc=(0, 0, f * fh)))
        P.append(box((w * k * 1.1, w * k * 1.1, 0.45), "ruin", 0, 1, loc=(0, 0, (f + 1) * fh - 0.45)))
        for sx in (-1, 1):
            P.append(box((0.9, w * k * 1.08, fh), "ruin", 0, 1, taper=0.9, loc=(sx * w * k * 0.46, 0, f * fh)))
            P.append(box((0.55, 0.2, fh * 0.42), "dark", 0, 1, loc=(sx * w * k * 0.2, -w * k * 0.5, f * fh + fh * 0.3)))
    k = 1 - (floors - 1) * 0.07
    for i in range(14):
        a, side = (i % 4) / 3 - 0.5, i // 4
        if r.random() < 0.25:
            continue
        p = [(a, -0.5), (0.5, a), (a, 0.5), (-0.5, a)][side % 4]
        P.append(stone((1.2, 1.2, r.uniform(0.6, 2.6)), (p[0] * w * k, p[1] * w * k, h - 0.1), (0, 0, r.uniform(-5, 5)), r.randrange(9999)))
    return P


def court(seed):
    """Roofless hall on a terrace with a stair: the far city seen from above."""
    r = random.Random(seed)
    P = [box((15, 11, 7), "ruin", 0, 1, taper=0.97, loc=(0, 0, -7)), box((17.5, 13.5, 6), "ruin", 0, 1, taper=0.97, loc=(0, 0, -8.6))]
    runs = [((-7, 5), (7, 5), 5.0), ((-7, -5), (-7, 5), 4.4), ((7, 0), (7, 5), 3.2), ((-7, -5), (-1.6, -5), 2.4), ((2.4, -5), (7, -5), 1.6), ((-2, 0), (-2, 5), 3.0)]
    for (x0, y0), (x1, y1), hh in runs:
        n = max(2, round(math.hypot(x1 - x0, y1 - y0) / 1.3))
        ang = math.degrees(math.atan2(y1 - y0, x1 - x0))
        for i in range(n):
            t = (i + 0.5) / n
            z = hh * max(0.12, 0.45 + 0.75 * noise.noise(Vector((x0 + t * 5, y0 * 1.7, seed))) + r.uniform(-0.1, 0.25))
            P.append(stone((1.36, 1.0, z), (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, -0.05), (0, 0, ang), r.randrange(9999), 2))
    for i in range(6):
        if i != 3:
            P.append(cyl(0.5, r.uniform(1.2, 4.6), "ruin", 7, 0, loc=(0.6 + (i % 3) * 2.2, -2.6 + (i // 3) * 4.4, 0)))
    for k in range(9):
        P.append(box((4, 0.7, 0.4), "ruin", 0, 1, loc=(0.4, -5.6 - k * 0.65, -0.4 - k * 0.42)))
    for _ in range(9):
        P.append(stone((1, 0.9, 0.7), (r.uniform(-6, 6), r.uniform(-4, 4), -0.1), (r.uniform(-12, 12), 0, r.uniform(0, 90)), r.randrange(9999), 5))
    return P


def build():
    reset()
    base = dict(cavity="#33202f", wear=0.8, bump=0.6, rough=0.92)
    paint("crag", dark="#644a50", mid="#98766c", light="#c69c84", edge="#e8c5a2", top="#a55d2a", wear_r=0.22, ao_dist=3.4,
          scale=0.28, cracks=0.7, streak=(1.0, 1.0, 0.35), **base)
    paint("ruin", dark="#6d6470", mid="#978b8e", light="#bcaea6", edge="#eadbc9", top="#9c7050", wear_r=0.12, ao_dist=1.6,
          scale=0.6, cracks=0.5, **base)
    paint("dark", dark="#1d1420", mid="#241826", light="#2c1e2c")
    o = [
        group("crag0", crag(11, 17, 11, 46, 3800), (-46, 0, 0)),
        group("crag1", crag(23, 25, 13, 54, 4800), (-20, 0, 0)),
        group("crag2", crag(37, 12, 10, 40, 3000), (4, 0, 0)),
        group("needle", crag(51, 6.5, 6, 44, 2200), (20, 0, 0)),
    ]
    for i in range(3):
        o.append(group(f"causeway{i}", causeway(70 + i, broken=[0, 0, 1][i]), (36 + i * 16, 0, 0)))
    o.append(group("tower0", tower(5, 6, 17, 3), (34, -24, 0)))
    o.append(group("tower1", tower(9, 4.4, 9, 2), (46, -24, 0)))
    o.append(group("court", court(3), (62, -24, 0)))
    return o


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    if prev:
        preview("canyon", o, prev, cam=(10, -120, 70), look=(10, 0, -16), fov=54, res=(1600, 900), spp=6)
        print(sum(len(p.vertices) - 2 for x in o for p in x.data.polygons), {x.name: sum(len(p.vertices) - 2 for p in x.data.polygons) for x in o})
    else:
        bake("canyon", o, 2048, spp=4, draft=draft)
