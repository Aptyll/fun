"""Glasswood's own models: glowing mushrooms, dripstone and geodes. Crystals are grown in src/maps/glasswood/crystal.ts.

Caps carry a `ramp` attribute (0 at the crown, 1 at the rim) and `turn` (angle), so paint and glow can follow the form.
"""
import random

from kit import *
from kit import _finish

UP = Vector((0, 0, 1))


def attr(ob, name, values):
    a = ob.data.attributes.new(name, "FLOAT", "POINT")
    a.data.foreach_set("value", values)
    return ob


def refine(name, fn):
    """Adds nodes to a painted material: fn(g, colour, glow) returns the new colour and glow."""
    mat = MATS[name]
    g = object.__new__(G)
    g.t = mat.node_tree
    ends = [g.t.nodes["R_color"].inputs[0], g.t.nodes["R_emit"].inputs[0]]
    for s, v in zip(ends, fn(g, *[s.links[0].from_socket for s in ends])):
        g.put(s, v)


def cap_paint(name, crown, mid, rim, glow, leak=0.85, **kw):
    """Waxy cap: deep crown, streaked skirt, light leaking through the thin rim."""
    paint(name, dark=crown, mid=mid, light=mid, edge=rim, cavity="#101a2c", wear=0.35, wear_r=0.03, bump=0.35, ao_dist=0.5,
          scale=1.5, rough=0.42, strokes=0.25, **kw)

    def f(g, col, _):
        ramp = g.n("ShaderNodeAttribute", attribute_name="ramp").outputs["Fac"]
        turn = g.n("ShaderNodeAttribute", attribute_name="turn").outputs["Fac"]
        co = g.n("ShaderNodeTexCoord").outputs["Object"]
        q = g.n("ShaderNodeCombineXYZ", {0: g.m("MULTIPLY", turn, 9.0), 1: g.m("MULTIPLY", ramp, 1.1), 2: g.noise(co, 1.0)}).outputs[0]
        streak = g.noise(q, 1.6, 4, 0.6)
        edge = g.m("ADD", ramp, g.m("MULTIPLY", g.m("SUBTRACT", streak, 0.5), 0.55))
        col = g.mix(g.rng(edge, 0.42, 1.02, 0, 0.9), col, srgb(rim))
        col = g.mix(g.m("MULTIPLY", g.rng(streak, 0.56, 0.40), g.rng(ramp, 0.35, 0.7, 0, 0.45)), col, srgb(crown))
        lit = g.m("ADD", g.rng(edge, 0.52, 1.12, 0, leak), 0.05)
        return col, g.mix(lit, (0, 0, 0), srgb(glow))
    refine(name, f)


def cap(r, profile, mat, seed, sides=30, lump=0.06, sag=0.0, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Swept cap. `profile` is (radius, height, ramp) from crown to rim to the underside, in units of r."""
    bm, rows, ramp, turn = bmesh.new(), [], [], []
    for j, (pr, pz, k) in enumerate(profile):
        row = []
        for i in range(sides):
            a = TAU * i / sides
            d = Vector((math.cos(a), math.sin(a), 0))
            w = 1 + lump * 2.2 * noise.noise(d * 1.3 + Vector((seed, 0, 0))) * pr + lump * 0.7 * noise.noise(d * 4 + Vector((0, seed, 0))) * pr
            z = pz + sag * k * noise.noise(d * 1.7 + Vector((seed, 9, 0)))
            row.append(bm.verts.new((d.x * pr * w * r, d.y * pr * w * r, z * r)))
            ramp.append(k)
            turn.append(abs(i / sides * 2 - 1))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(sides):
            q = (i + 1) % sides
            bm.faces.new((a[i], b[i], b[q], a[q]))
    bm.faces.new(rows[0])
    bm.faces.new(rows[-1])
    ob = _finish(bm, "cap", mat, 0, 0)
    attr(ob, "ramp", ramp)
    attr(ob, "turn", turn)
    return xf(ob, loc, rot)


DOME = [(0.02, 0.60, 0), (0.22, 0.58, 0.04), (0.45, 0.50, 0.16), (0.66, 0.37, 0.34), (0.83, 0.19, 0.56), (0.95, -0.02, 0.78), (1.0, -0.15, 0.95),
        (0.985, -0.21, 1), (0.93, -0.2, 0.95), (0.6, -0.02, 0.5), (0.2, 0.06, 0.2)]
BELL = [(0.02, 1.35, 0), (0.17, 1.30, 0.03), (0.34, 1.15, 0.1), (0.50, 0.88, 0.24), (0.62, 0.54, 0.42), (0.74, 0.22, 0.6), (0.90, -0.04, 0.8), (1.06, -0.16, 0.96),
        (1.07, -0.21, 1), (0.98, -0.18, 0.95), (0.6, 0.2, 0.5), (0.2, 0.5, 0.2)]
FLAT = [(0.02, 0.20, 0), (0.16, 0.24, 0.05), (0.36, 0.27, 0.2), (0.58, 0.25, 0.42), (0.78, 0.18, 0.64), (0.93, 0.07, 0.85), (1.0, -0.02, 0.97),
        (0.985, -0.07, 1), (0.92, -0.05, 0.95), (0.5, 0.02, 0.5), (0.2, 0.0, 0.2)]


def height(profile, rr):
    for (r0, z0, _), (r1, z1, _k) in zip(profile, profile[1:]):
        if r0 <= rr <= r1:
            return z0 + (z1 - z0) * (rr - r0) / (r1 - r0)
    return profile[0][1]


def shroom(h, r, profile, skin, seed, lean=(0.2, 0.1), stem=0.17, spots=0, at=(0, 0), big=True):
    """One mushroom standing at `at`. Stem first, so caps overlap it cleanly."""
    rnd = random.Random(seed)
    o, L = Vector((at[0], at[1], 0)), Vector((lean[0], lean[1], 0))
    neck = o + L + Vector((0, 0, h))
    s = stem * r / 0.5 if big else stem * r / 0.55
    pts = [o + Vector((0, 0, -0.15 * h)), o + Vector((0, 0, h * 0.08)), o + L * 0.25 + Vector((0, 0, h * 0.4)), o + L * 0.7 + Vector((0, 0, h * 0.75)), neck + UP * r * 0.12]
    rad = [s * 1.9, s * 1.45, s * 0.92, s * 0.8, s * 1.0]
    P = [tube(pts, rad, "stem", sides=14 if big else 5, ridges=7 if big else 0, ridge=0.05, twist=0.12, subdiv=4 if big else 1, wobble=0.14, seed=seed)]
    tilt = (math.degrees(-L.y / h) * 0.7 + rnd.uniform(-5, 5), math.degrees(L.x / h) * 0.7 + rnd.uniform(-5, 5), rnd.uniform(0, 360))
    P.append(cap(r, profile if big else profile[1:-2:2] + profile[-2:-1], skin, seed, 34 if big else 11, 0.07 if big else 0.05, 0.10, neck, tilt))
    if big:  # torn skirt round the stem
        P.append(cap(s * 2.1, [(0.36, 0.55, 0), (0.55, 0.42, 0.3), (0.86, 0.10, 0.7), (1.0, -0.16, 1), (0.9, -0.06, 0.8), (0.4, 0.42, 0)], "stem", seed + 5, 18, 0.2, 0.7, neck - UP * h * 0.24 - L * 0.24))
    m = Matrix.Translation(neck)
    for ax, a in zip("XYZ", tilt):
        m = m @ Matrix.Rotation(math.radians(a), 4, ax)
    for i in range(spots):  # raised warts, larger near the crown
        rr, a = math.sqrt((i + 0.4) / spots) * 0.86, i * 2.4 + rnd.uniform(-0.3, 0.3)
        q = r * rnd.uniform(0.06, 0.13) * (1.15 - rr * 0.6)
        z = height(profile, rr)
        slope = math.degrees(math.atan2(height(profile, rr - 0.04) - height(profile, rr + 0.04), 0.08))
        w = lathe([(q * 0.9, 0), (q, q * 0.16), (q * 0.72, q * 0.4), (q * 0.2, q * 0.5)], "wart", 7)
        xf(w, scale=(rnd.uniform(0.8, 1.25), rnd.uniform(0.8, 1.25), 1))
        xf(w, rot=(0, slope, 0))
        w.data.transform(m @ Matrix.Rotation(a, 4, "Z") @ Matrix.Translation((rr * r, 0, z * r - q * 0.08)))
        P.append(w)
    return P


def clump(seed, n, skin, profile, size):
    """A family of small ones: tall in the middle, buttons round the edge."""
    r, P = random.Random(seed), []
    for i in range(n):
        t = i / max(1, n - 1)
        a, d = i * 2.4 + r.uniform(-0.4, 0.4), size * (0.05 + 0.62 * t ** 0.7)
        h, c = size * (1.0 - 0.72 * t) * r.uniform(0.85, 1.15), size * (0.36 - 0.2 * t) * r.uniform(0.85, 1.2)
        out = Vector((math.cos(a), math.sin(a), 0))
        P += shroom(h, c, profile, skin, seed * 31 + i, (out.x * h * 0.28, out.y * h * 0.28), 0.12, 0, (out.x * d, out.y * d), False)
    return P


def shelf(seed, n, skin):
    """Bracket fungus growing out of a wall at y = 0 toward -Y."""
    r, P = random.Random(seed), []
    for i in range(n):
        c = r.uniform(0.45, 1.05) * (1 - i * 0.09)
        ob = cap(c, FLAT, skin, seed * 7 + i, 20, 0.12, 0.3, (r.uniform(-0.75, 0.75), 0.12 * c, i * 0.62 + r.uniform(-0.1, 0.1)), (r.uniform(6, 16), r.uniform(-7, 7), 0))
        P.append(ob)
    return P


def drip(seed, h, r, seg=16):
    """Stalagmite: rings of old drips stacked into a fluted cone with a round tip."""
    rnd, bm, rows = random.Random(seed), bmesh.new(), []
    n = max(9, int(h * 5))
    lean = Vector((rnd.uniform(-0.12, 0.12), rnd.uniform(-0.12, 0.12), 0)) * h
    for j in range(n + 1):
        t = j / n
        base = r * ((1 - t) ** 1.25 * 0.86 + 0.42 * max(0, 0.16 - t) + 0.13 * (1 - t * 0.5)) * (0.4 if j == n else 1)
        ring = 1 + 0.10 * math.sin(t * h * 4.4 + noise.noise(Vector((t * 5, seed, 0))) * 4)
        row = []
        for i in range(seg):
            a = TAU * i / seg
            d = Vector((math.cos(a), math.sin(a), 0))
            fl = 1 + 0.13 * noise.noise(Vector((d.x * 2.6, d.y * 2.6, t * 0.9 + seed))) + 0.09 * noise.noise(Vector((d.x * 6, d.y * 6, t * 1.5 + seed)))
            row.append(bm.verts.new(d * base * ring * fl + lean * t * t + Vector((0, 0, h * t - 0.25 + 0.05 * noise.noise(d * 3 + Vector((0, 0, t * 7)))))))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(seg):
            q = (i + 1) % seg
            bm.faces.new((a[i], a[q], b[q], b[i]))
    bm.faces.new(rows[0])
    bm.faces.new(rows[-1])
    return _finish(bm, "drip", "drip", 0, 0)


def curtain(seed, w=4.6, h=5.2):
    """Flowstone: a frozen spill down a wall, ending in fringes and a pooled foot. Faces -Y, foot at z = 0."""
    bm, rows, nx, nz = bmesh.new(), [], 44, 26
    for j in range(nz + 1):
        t = j / nz  # 0 foot, 1 top
        row = []
        for i in range(nx + 1):
            u = i / nx * 2 - 1
            fold = abs(noise.noise(Vector((u * 3.1, seed, t * 0.25)))) * 0.95 + abs(noise.noise(Vector((u * 7.3, seed + 3, t * 0.4)))) * 0.35
            step = 0.22 * abs(math.sin(t * 7.5 + noise.noise(Vector((u * 2, seed, 5))) * 2.5))
            out = (1 - abs(u) ** 2.6) * (0.55 + 1.25 * (1 - t) ** 2.2 + step) * (1.12 - fold * 0.62)
            row.append(bm.verts.new((u * w / 2 * (0.78 + 0.22 * (1 - t) ** 2 + 0.06 * noise.noise(Vector((t * 4, u, seed)))), 0.35 - out, t * h * (1 + 0.10 * noise.noise(Vector((u * 2.3, 0, seed)))) - 0.3)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(nx):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    ob = _finish(bm, "curtain", "drip", 0, 0)
    if sum(p.normal.y * p.area for p in ob.data.polygons) > 0:
        ob.data.flip_normals()
    return ob


def shard(r, L, mat, loc, d, seed):
    """Six-sided crystal with an off-centre point, growing along d."""
    rnd = random.Random(seed)
    P = lathe([(r * 0.8, 0), (r, L * 0.7), (r * 0.12, L)], mat, 6)
    for v in P.data.vertices:
        if v.co.z > L * 0.9:
            v.co += Vector((rnd.uniform(-0.4, 0.4) * r, rnd.uniform(-0.4, 0.4) * r, 0))
    for p in P.data.polygons:
        p.use_smooth = False
    q = Vector(d).to_track_quat("Z", "Y").to_matrix().to_4x4()
    P.data.transform(Matrix.Translation(loc) @ q)
    return P


def geode(seed, s):
    """A split boulder, its hollow face turned up and forward, lined with crystal."""
    r = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1)
    cut = Vector((0.12, -0.62, 0.78)).normalized()
    for v in bm.verts:
        p = v.co.copy()
        k = 1 + 0.16 * noise.noise(p * 1.4 + Vector((seed, 0, 0))) + 0.05 * noise.noise(p * 4 + Vector((0, seed, 0)))
        p = Vector((p.x * 1.12, p.y, p.z * 0.9)) * k
        over = p.dot(cut) - 0.30
        if over > 0:  # fold the cap inward into a bowl
            flat = p - cut * over
            q = (flat - cut * 0.30).length
            p = flat - cut * max(0.0, 0.70 - q) * 0.95
            if q > 0.70:
                p += cut * 0.05 * noise.noise(p * 5)
        v.co = p * s + Vector((0, 0, s * 0.42))
    P = [_finish(bm, "geode", "geode", 0, 0)]
    c0 = Vector((0, 0, s * 0.42))
    side = cut.orthogonal().normalized()
    oth = cut.cross(side)
    for i in range(26):
        q, a = math.sqrt((i + 0.5) / 26) * 0.72, i * 2.4
        rad = side * math.cos(a) + oth * math.sin(a)
        base = c0 + (cut * (0.30 - max(0, 0.70 - q) * 0.95 - 0.05) + rad * q) * s
        d = (cut * 1.0 - rad * q * 1.1 + Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-1, 1))) * 0.28).normalized()
        P.append(shard(s * r.uniform(0.07, 0.14), s * r.uniform(0.35, 0.8) * (1.15 - q * 0.7), "gem", base, d, seed * 99 + i))
    return P


def build():
    reset()
    cap_paint("honey", "#a34a1c", "#e08a30", "#ffdc8a", "#ffae4a")
    cap_paint("aqua", "#0f4468", "#2f98a4", "#c4fff0", "#58f0d8")
    cap_paint("milk", "#4b4c9c", "#8a94d8", "#e4ecff", "#8fa4ff")
    cap_paint("honey_s", "#93401a", "#dd8630", "#ffcf7a", "#ff9c3a", 0.34)
    cap_paint("aqua_s", "#12506c", "#2f98a4", "#a4f4e4", "#46e4cc", 0.34)
    paint("stem", dark="#8d98a8", mid="#c0c8c6", light="#e8ead8", edge="#fffbe8", cavity="#27344e", wear=0.5, wear_r=0.02, bump=0.5, ao_dist=0.7,
          scale=2.0, streak=(1, 1, 0.18), rough=0.7, strokes=0.2)
    paint("wart", dark="#e6dcb8", mid="#fff2cf", light="#fffbe6", cavity="#8a5a34", wear=0.3, wear_r=0.02, ao_dist=0.12, scale=3, rough=0.6)
    refine("wart", lambda g, col, _: (col, g.mix(0.32, (0, 0, 0), srgb("#ffdf9a"))))
    paint("drip", dark="#4c5872", mid="#7f8ca2", light="#b3bfc6", edge="#e2ece6", cavity="#161c36", top="#5f8f90", wear=0.6, wear_r=0.05, bump=0.6,
          ao_dist=0.7, scale=1.0, streak=(1.4, 1.4, 0.25), rough=0.38, runs=0.55, run_col="#3a4668", pits=0.3)
    paint("geode", dark="#3c4560", mid="#5f6b86", light="#8d99ac", edge="#ccd8da", cavity="#141a32", top="#4f7f80", crisp_top=True, wear=0.7, wear_r=0.05,
          bump=0.5, ao_dist=0.7, cracks=0.6, strokes=0.6, pits=0.5, scale=1.1, rough=0.85)
    paint("gem", dark="#3f56d0", mid="#7f9af0", light="#cadcff", edge="#f0f6ff", cavity="#1c2a6c", wear=0.6, wear_r=0.02, ao_dist=0.35, scale=2, rough=0.18, bump=0.1)
    refine("gem", lambda g, col, _: (col, g.mix(g.rng(g.n("ShaderNodeAmbientOcclusion", {"Distance": 0.5}, samples=8).outputs["AO"], 0.9, 0.25, 0.06, 0.6), (0, 0, 0), srgb("#6484ff"))))

    o, x, y = [], -16.0, 7.0

    def put(name, parts, w):
        nonlocal x, y
        if x + w > 18:
            x, y = -16.0, y - 7.0
        o.append(group(name, parts, (x + w / 2, y, 0)))
        x += w

    put("giant0", shroom(3.3, 1.9, DOME, "honey", 11, (0.5, -0.25), spots=17), 5.4)
    put("giant1", shroom(4.3, 1.25, BELL, "aqua", 12, (-0.5, 0.1), 0.15), 4.4)
    put("giant2", shroom(2.5, 1.75, FLAT, "milk", 13, (0.3, 0.3), 0.12), 5.0)
    put("giant3", shroom(2.1, 1.2, DOME, "honey", 14, (-0.3, -0.2), spots=13), 3.6)
    for i in range(2):
        put(f"honey{i}", clump(20 + i, 7 + i * 2, "honey_s", DOME, 0.75 + i * 0.25), 2.6)
        put(f"aqua{i}", clump(30 + i, 8 + i * 2, "aqua_s", BELL if i else DOME, 0.65 + i * 0.3), 2.6)
        put(f"shelf{i}", shelf(40 + i, 4 + i, "honey" if i else "aqua"), 3.6)
    for i, (h, r) in enumerate(((1.3, 0.42), (2.5, 0.62), (4.2, 0.95))):
        young = [xf(drip(60 + i * 4 + k, h * q, r * (0.3 + q * 0.6), 12), (math.cos(k * 2.3 + i) * r * 1.05, math.sin(k * 2.3 + i) * r * 1.05, 0)) for k, q in enumerate((0.45, 0.3))]
        put(f"drip{i}", [drip(50 + i, h, r)] + young, 3.2)
    put("curtain", [curtain(3)], 5.6)
    put("geode0", geode(5, 1.0), 3.4)
    put("geode1", geode(8, 0.62), 2.6)
    return o


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    print({x.name: sum(len(p.vertices) - 2 for p in x.data.polygons) for x in o})
    if prev:
        preview("glasswood", o, prev, cam=(1, -26, 25), look=(1, 0.5, 0), fov=50, res=(1500, 900), spp=8)
    else:
        bake("glasswood", o, 2048, spp=6, emissive=True, draft=draft)
