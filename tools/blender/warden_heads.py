"""The Emberblade's head, twice: a face cut in clear planes with the hood laid back, or the same face lost in the dark of a raised hood.

A head is measured in its own height: 1.0 from chin to crown, z = 0 on the line of the eyes, facing -Y (as in face.py). It is made the way a carver begins:
flat planes meet, the edges between them are eased, and only then come lids, nose and lips.
"""
from forge import *
from face import S2, smin, smax, both, surface, chain, front
import warden as W

SIZE, MID = 0.262, np.array((0, 0.018, 1.958))  # head height, and where the line of the eyes lies in the body
EX, EY, ER = 0.134, -0.300, 0.060  # the left eye: how far out, how deep, how big
UP, LOW, WIDE, SLANT = 15.0, 14.5, 51.0, 6.5


def plane(n, p):
    n, p = np.array(n, float), np.array(p, float)
    n /= np.linalg.norm(n)
    return lambda q: (q - p) @ n


def solid(k, *planes):
    def f(q):
        d = planes[0](q)
        for g in planes[1:]:
            d = smax(k, d, g(q))
        return d
    return f


def rims(th):
    """Upper and lower edge of the eye's opening, in degrees, at a sideways angle: highest a little toward the nose, lowest a little toward the temple."""
    t = np.clip(th / WIDE, -1, 1)
    tilt = SLANT * t
    up = UP * np.maximum(0, 1 - np.abs(t + 0.16 * (1 - t * t)) ** 2.6) ** 0.8 + tilt
    low = -LOW * np.maximum(0, 1 - np.abs(t - 0.20 * (1 - t * t)) ** 2.2) ** 0.85 + tilt
    return up, low


def eye_angles(p):
    q = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1) - np.array((EX, EY, 0))
    r = np.linalg.norm(q, axis=1)
    a = math.radians(8)
    x, y = q[:, 0] * math.cos(a) + q[:, 1] * math.sin(a), -q[:, 0] * math.sin(a) + q[:, 1] * math.cos(a)
    return np.degrees(np.arctan2(x, -y)), np.degrees(np.arcsin(np.clip(q[:, 2] / np.maximum(r, 1e-6), -1, 1))), r


MOUTH, MW = -0.292, 0.130


def seam(x):
    return MOUTH + 0.0045 * np.minimum(np.abs(x) / MW, 1.2) ** 2 - 0.005 * np.exp(-(x / 0.018) ** 2)


def face_field():
    skull = blend(0.06, ball((0, 0.045, 0.135), (0.322, 0.405, 0.352)), ball((0, -0.150, 0.160), (0.262, 0.236, 0.250)))
    mask = solid(0.030,
                 plane((0, -1, 0.20), (0, -0.392, 0.20)),            # forehead
                 plane((0.66, -0.75, 0.24), (0.172, -0.335, 0.13)),    # its corner, down to the temple
                 plane((1, -0.06, -0.09), (0.290, -0.05, 0.05)),       # side
                 plane((0.62, -0.78, -0.26), (0.165, -0.330, -0.235)),   # hollow under the cheekbone
                 plane((0, -1, -0.04), (0, -0.384, -0.30)),             # round the mouth
                 plane((0.80, -0.28, -0.53), (0.240, -0.06, -0.356)),   # edge of the jaw
                 plane((0, 0.42, -0.90), (0, -0.33, -0.500)),          # under the chin
                 plane((0, 1, 0.1), (0, 0.12, -0.2)),
                 plane((0, 0.10, 1), (0, 0, 0.17)))
    mask = both(mask)
    d = blend(0.055, skull, mask)
    # brow: a straight shelf, and the bones of the cheek
    d = blend(0.030, d, both(limb((0.030, -0.392, 0.078), (0.150, -0.366, 0.104), 0.030, 0.030)), both(limb((0.150, -0.366, 0.104), (0.238, -0.270, 0.080), 0.030, 0.026)))
    d = blend(0.045, d, both(limb((0.150, -0.322, -0.105), (0.262, -0.170, -0.050), 0.044, 0.036)))
    d = blend(0.045, d, ball((0, -0.330, -0.285), (0.105, 0.082, 0.110)))
    # sockets
    d = carve(0.034, d, both(ball((0.122, -0.412, -0.004), (0.092, 0.066, 0.058))))
    d = carve(0.030, d, both(ball((0.052, -0.420, 0.020), (0.030, 0.040, 0.050))))
    # chin: square, with its own front plane
    d = blend(0.050, d, brick((0, -0.348, -0.436), (0.078, 0.046, 0.050), 0.030, (-8, 0, 0)))
    # lids
    e = np.array((EX, EY, 0))
    d = blend(0.024, d, both(ball(e, (ER * 1.13, ER * 1.13, ER * 1.12))))
    d = blend(0.010, d, both(chain([tuple(e + ER * np.array(q)) for q in ((-0.80, -0.86, 0.12), (-0.40, -1.10, 0.36), (0.10, -1.14, 0.42), (0.62, -0.94, 0.33), (0.98, -0.58, 0.12))], 0.0085)))  # the weight of the upper lid
    # nose: a wedge of five planes
    nose = both(solid(0.012,
                      plane((0, -1, 0.50), (0, -0.504, -0.155)),           # ridge
                      plane((0.86, -0.50, -0.12), (0.024, -0.478, -0.120)),
                      plane((0, -0.34, -0.94), (0, -0.500, -0.182)),
                      plane((0, 1, 0), (0, -0.30, 0)),
                      plane((0, 0, 1), (0, 0, 0.13)),
                      plane((1, -0.1, 0.12), (0.062, -0.42, -0.150))))
    d = blend(0.020, d, nose)
    d = blend(0.024, d, ball((0, -0.474, -0.150), (0.032, 0.032, 0.028)), both(ball((0.044, -0.415, -0.162), (0.024, 0.046, 0.026))))
    d = carve(0.012, d, both(ball((0.026, -0.440, -0.194), (0.012, 0.022, 0.010))))
    # lips: planes too, the upper one in shade, the lower one catching light
    up = both(limb((0.018, -0.397, MOUTH + 0.019), (MW * 0.95, -0.348, MOUTH + 0.004), 0.0200, 0.0075))
    lo = both(limb((0.0, -0.394, MOUTH - 0.025), (MW * 0.86, -0.348, MOUTH - 0.010), 0.0275, 0.010))
    d = blend(0.012, d, up)
    d = blend(0.012, d, lo)
    d = carve(0.022, d, ball((0, -0.418, MOUTH - 0.070), (0.066, 0.024, 0.015)), limb((0, -0.418, MOUTH + 0.050), (0, -0.426, MOUTH + 0.085), 0.008, 0.007))
    d = carve(0.008, d, chain([(x, -0.409 + 0.36 * abs(x) ** 1.35, float(seam(np.array(x)))) for x in np.linspace(-MW * 0.98, MW * 0.98, 15)], 0.0075))
    d = carve(0.016, d, both(ball((MW * 1.05, -0.366, MOUTH + 0.002), (0.012, 0.012, 0.010))))
    # neck: two tendons and the hollow between them
    neck = blend(0.05, limb((0, 0.055, -0.30), (0, 0.040, -1.0), 0.205, 0.225), both(limb((0.200, 0.040, -0.230), (0.050, -0.170, -0.93), 0.040, 0.034)), ball((0, -0.150, -0.68), (0.040, 0.045, 0.060)))
    d = blend(0.014, d, neck)  # a clear edge under the jaw
    d = blend(0.012, d, both(ear()))

    def f(p):
        v = d(p)
        th, ph, r = eye_angles(p)
        u, l = rims(th)
        hole = np.maximum(np.maximum(ph - u, l - ph) * math.pi / 180 * ER, (np.abs(th) - WIDE) * math.pi / 180 * ER)
        v = np.where((r < ER + 0.05) & (p[:, 1] < EY), np.maximum(v, -hole), v)
        return np.maximum(v, ER * 1.01 - r)
    return f


def ear():
    c = np.array((0.300, 0.045, -0.055))
    a = lambda x, y, h: tuple(c + np.array((x, y, h)))
    plate_ = ball(a(0.012, 0.010, 0.006), (0.018, 0.062, 0.098))
    pts = [a(0.020 + 0.012 * math.sin(math.radians(t)), 0.010 + 0.066 * math.cos(math.radians(t)), 0.022 + 0.084 * math.sin(math.radians(t))) for t in range(-60, 200, 20)]
    e = blend(0.010, plate_, chain(pts, 0.013), ball(a(0.010, -0.018, -0.072), (0.013, 0.024, 0.026)))
    return carve(0.012, e, ball(a(0.040, 0.002, -0.012), (0.020, 0.028, 0.044)))


def put(ob, scale=SIZE, at=None):
    ob.data.transform(Matrix.Translation(Vector(MID if at is None else at)) @ Matrix.Scale(scale, 4))
    return ob


def skin_mesh(mat="skin", tris=9000, low=-1.0, vox=0.0062):
    v, t = surface(face_field(), np.array((-0.45, -0.60, low)), np.array((0.45, 0.52, 0.56)), vox)
    th, ph, r = eye_angles(v)
    u, l = rims(th)
    hidden = (r < ER * 1.05) & ((ph > u + 14) | (ph < l - 14) | (np.abs(th) > WIDE + 12)) | (v[:, 2] < low + 0.02)
    t = t[~hidden[t].any(1)]
    me = bpy.data.meshes.new("face")
    me.from_pydata(v.tolist(), [], t[:, ::-1].tolist())
    me.validate()
    ob = bpy.data.objects.new("face", me)
    bpy.context.collection.objects.link(ob)
    g = ob.vertex_groups.new(name="keep")  # triangles go where a close view looks
    w = np.exp(-((np.minimum(np.linalg.norm((np.c_[np.abs(v[:, 0]), v[:, 1:]] - (EX, -0.36, 0)) / (0.12, 0.12, 0.09), axis=1), np.linalg.norm((v - (0, -0.42, -0.22)) / (0.13, 0.14, 0.13), axis=1))) ** 2))
    for i in np.nonzero(w > 0.02)[0]:
        g.add([int(i)], float(w[i]), "REPLACE")
    s = ob.modifiers.new("s", "SMOOTH")
    s.factor, s.iterations = 0.35, 1
    m = ob.modifiers.new("d", "DECIMATE")
    m.ratio, m.vertex_group, m.invert_vertex_group, m.vertex_group_factor = min(1, tris / len(t)), "keep", True, 1.4
    kit.apply(ob)
    ob.vertex_groups.clear()
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bpy.data.objects.remove(ob)
    return kit._finish(bm, "face", mat, 0, 0)


def eyeballs(glow=False):
    """A ball with the iris drawn as rings of its own, so it stays sharp however small the picture is."""
    out = []
    for s in (1, -1):
        rings = [(0, "pupil"), (9.5, "pupil"), (10.5, "iris"), (17, "iris"), (24.5, "iris"), (26.5, "limbus"), (28, "white"), (45, "white"), (70, "white"), (100, "white")]
        bm = bmesh.new()
        n, prev, mats_ = 24, None, []
        names = ["pupil", "iris", "limbus", "white"]
        look = Matrix.Rotation(math.radians(3.0 * s), 3, "Z") @ Matrix.Rotation(math.radians(1.5), 3, "X")
        for deg, name in rings:
            a = math.radians(deg)
            bulge = 1.0 + 0.045 * max(0, 1 - deg / 28)
            row = [bm.verts.new(look @ Vector((math.sin(a) * math.cos(TAU * k / n), -math.cos(a), math.sin(a) * math.sin(TAU * k / n))) * ER * bulge) for k in range(1 if deg == 0 else n)]
            if prev:
                for k in range(n):
                    j = (k + 1) % n
                    fc = bm.faces.new((prev[0], row[k], row[j]) if len(prev) == 1 else (prev[k], row[k], row[j], prev[j]))
                    fc.material_index = names.index(name)
            prev = row
        ob = kit._finish(bm, "eyeball", None, 0, 0)
        for m in names:
            ob.data.materials.append(MATS[m])
        g = bmesh.new()  # one small light, up toward the sun that he is painted by
        bmesh.ops.create_circle(g, cap_ends=True, segments=8, radius=0.0048)
        g.transform(Matrix.Rotation(math.radians(-8), 4, "Z") @ Matrix.Rotation(math.radians(-10), 4, "X") @ Matrix.Translation((0, -ER * 1.052, 0)) @ Matrix.Rotation(math.radians(90), 4, "X"))
        spark = kit._finish(g, "glint", "glint", 0, 0)
        spark.data.transform(Matrix.Translation((s * EX, EY, 0)))
        out.append(put(spark))
        ob.data.transform(Matrix.Translation((s * EX, EY, 0)))
        out.append(put(ob))
    return out


def on_head(d, start, toward, off=0.0):
    """Where a ray toward a point inside meets the head."""
    p, q = np.array(start, float), np.array(toward, float)
    u = (q - p) / np.linalg.norm(q - p)
    for _ in range(60):
        p = p + u * float(d(p[None])[0]) * 0.8
    return p - u * off


def hairline(p):
    """How far below the edge of the hair a point lies, negative inside it: a slight peak in front, set back at the temples, square before the ear."""
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    fore = np.interp(x, [0, 0.05, 0.13, 0.20, 0.245, 0.30], [0.262, 0.274, 0.292, 0.262, 0.170, 0.10])
    side = np.interp(y, [-0.16, -0.105, -0.095, -0.02, 0.0, 0.06, 0.12, 0.20, 0.34, 0.5], [0.16, 0.05, -0.06, -0.10, 0.03, 0.06, -0.02, -0.20, -0.33, -0.36])
    k = np.clip((y + 0.21) / 0.05, 0, 1)
    return fore * (1 - k) + side * k - z


def hair(under=False):
    """Short at the sides, longer on top, swept back in blades that end sharp."""
    skull = blend(0.06, ball((0, 0.045, 0.135), (0.322, 0.405, 0.352)), ball((0, -0.150, 0.160), (0.262, 0.236, 0.250)))
    rnd = random.Random(11)

    def mass(p):  # combed back: grooves run from the brow over the crown, each with one hard side
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        top = np.clip((z - 0.20 + 0.25 * np.clip(y, 0, 1)) / 0.12, 0, 1) * np.clip((0.27 - np.abs(x)) / 0.08, 0, 1)
        thick = 0.028 + top * (0.066 + 0.036 * np.exp(-((y + 0.22) / 0.14) ** 2))
        root = S2(np.clip(-hairline(p) / 0.17, 0, 1)) ** 0.8
        thick = 0.004 + (thick - 0.004) * root
        a = np.arctan2(x + (0.03 + 0.16 * np.clip(y, -0.4, 0.4)) * top, z + 0.10)
        t = np.mod(a * 3.6 + 0.10 * np.sin(y * 6 + a * 2) + 0.35, 1)
        groove = np.where(t < 0.82, t / 0.82, (1 - t) / 0.18) - 0.5
        t2 = np.mod(a * 13 + 0.5 * np.sin(y * 9), 1)
        fine = np.where(t2 < 0.65, t2 / 0.65, (1 - t2) / 0.35) - 0.5
        d = skull(p) - thick - groove * (0.006 + 0.036 * top) * (0.35 + 0.65 * root) - fine * 0.003
        return smax(0.006, d, (hairline(p) - 0.020 * (groove + 0.2) * top) * 0.8)
    if under:  # pressed flat by the hood
        out = [clay(lambda p: smax(0.010, smax(0.010, skull(p) - 0.022, hairline(p) * 0.8), -(skull(p) + 0.03)), (-0.42, -0.54, -0.44), (0.42, 0.56, 0.62), 0.012, "hair", 1500, smooth=2)]
    else:
        out = [clay(lambda p: np.maximum(mass(p), -(skull(p) + 0.035)), (-0.42, -0.54, -0.44), (0.42, 0.56, 0.62), 0.0095, "hair", 4200, smooth=1)]
    # longer blades over the mass give it an outline: they rise from the brow and end sharp behind the crown
    f = lambda p: skull(p) - 0.045 * np.clip((p[:, 2] - 0.10) / 0.2, 0, 1)
    for i, (u, y0, long, wide) in enumerate(((-0.42, -0.27, 0.92, 0.062), (0.02, -0.25, 0.98, 0.066), (0.46, -0.27, 0.90, 0.060), (-0.20, 0.02, 0.76, 0.052), (0.26, 0.04, 0.74, 0.050)) if not under else ()):
        pts = []
        for k in range(7):
            t = k / 6
            w = -1.02 + (y0 + 0.36) * 2.1 + long * 2.15 * t  # angle over the crown, from the brow (-1) to the nape
            c = np.array((0.20 * u * (1 + 0.15 * math.sin(math.pi * t)) - 0.10 * t * t + 0.03, 0.04, 0.10))
            a = c + np.array((0.15 * u, math.sin(w) * 1.0, math.cos(w) * 1.0))
            h = -0.030 + 0.058 * math.sin(math.pi * min(1, 0.02 + t) ** 0.9) + 0.075 * max(0, t - 0.70)
            pts.append(tuple(on_head(f, a, c, h)))
        out.append(lock(pts, wide, 0.015, "hair", (0, 0.05, 0.05), sub=3, sides=6, root=0.35, belly=0.40))
    if not under:  # one lock out of line
        out.append(lock([(0.055, -0.335, 0.350), (0.105, -0.425, 0.385), (0.158, -0.462, 0.330), (0.190, -0.448, 0.245), (0.200, -0.405, 0.165)], 0.034, 0.014, "hair", (0, -0.1, 0.1), sub=4, sides=6, root=0.6, belly=0.35))
    for s in (1, -1):  # brows, low and straight
        d = face_only()
        P = [(0.046, 0.082), (0.090, 0.095), (0.140, 0.107), (0.190, 0.108), (0.236, 0.088)]
        pts = [tuple(on_head(d, (s * x, -0.7, z), (s * x * 0.9, 0.1, z), 0.003)) for x, z in P]
        out.append(lock(pts, 0.0150, 0.0075, "brow", (0, 0.1, 0.05), sub=3, sides=6, root=0.75, belly=0.35))
    return [put(o) for o in out]


_face = []


def face_only():
    if not _face:
        _face.append(face_field())
    return _face[0]


def mats():
    L = lambda x, y, z: tuple(MID + np.array((x, y, z)) * SIZE)
    R = lambda *r: tuple(np.array(r) * SIZE)
    pair = lambda x, y, z, rad, *c: [(L(q * x, y, z), R(*rad), *c) for q in (1, -1)]
    blush = pair(0.20, -0.30, -0.10, (0.15, 0.18, 0.13), "#cb8164", 0.45) + [(L(0, -0.48, -0.13), R(0.08, 0.12, 0.10), "#cb8164", 0.40), (L(0, -0.34, 0.20), R(0.30, 0.22, 0.15), "#ecc7a2", 0.45),
             (L(0, -0.30, -0.44), R(0.34, 0.34, 0.20), "#a08073", 0.42), (L(0, -0.44, -0.225), R(0.10, 0.08, 0.040), "#a08073", 0.25),  # jaw and lip a little cooler, where a beard would stand
             (L(0, -0.02, -0.82), R(0.50, 0.50, 0.36), "#9a6652", 0.62, 0.8)] + pair(EX, -0.36, 0.012, (0.115, 0.10, 0.060), "#a5674f", 0.35)
    blush += [(L(0, -0.40, MOUTH - 0.070), R(0.085, 0.07, 0.022), "#96604f", 0.45), (L(0, -0.40, MOUTH - 0.024), R(0.112, 0.09, 0.031), "#c4735f", 0.80, 0.75), (L(0, -0.40, MOUTH + 0.018), R(0.130, 0.09, 0.026), "#96493f", 0.80, 0.75)]
    oil("skin", "#b9806a", "#cb9577", "#dfb08c", edge="#ecc6a0", deep="#8d5649", rough=0.88, cuts=(0.36, 0.68), brush=0.10, size=2.4, soft=0.18, wear=0.12, wear_r=0.003, ao_dist=0.018, ao=0.45, bump=0.02, tint=blush, key=(-0.42, -0.58, 0.70))
    oil("hair", "#2c1416", "#47211d", "#6c3324", edge="#8f4d2e", deep="#16090d", rough=1.0, cuts=(0.46, 0.76), brush=0.24, size=2.2, grain=(2, 0.6, 2), wear=0.45, wear_r=0.003, ao_dist=0.04, bump=0.05, rise=(1.93, 2.09, 0.40))
    oil("brow", "#24110f", "#3a1c18", "#55291f", deep="#1c0c0c", rough=0.8, brush=0.2, size=3, wear=0, ao=0.3)
    oil("white", "#91837f", "#b9aea8", "#cac0b9", deep="#5a3a3c", rough=0.45, brush=0.03, size=3, wear=0, ao_dist=0.012, ao=0.8)
    oil("iris", "#4a220f", "#743c16", "#a5652a", deep="#2c130a", rough=0.40, brush=0.10, size=8, wear=0, ao_dist=0.014, ao=0.9)
    oil("glint", "#fff4e0", "#fff4e0", "#fff4e0", rough=0.5, brush=0, wear=0, ao=0, emit="#6a6258")
    oil("limbus", "#241009", "#30170c", "#3c1e10", rough=0.4, brush=0, wear=0, ao=0)
    oil("pupil", "#0e0709", "#120a0c", "#180e10", rough=0.3, brush=0, wear=0, ao=0)
    night = [(L(0, -0.30, 0.22), R(0.55, 0.60, 0.46), "#4a262a", 0.70)]  # what the hood's shade leaves of it: mouth and chin
    oil("shaded", "#99665a", "#b17e66", "#cb9b7a", edge="#dcae88", deep="#6a3d38", rough=0.88, cuts=(0.36, 0.68), brush=0.10, size=2.4, soft=0.18, wear=0.1, wear_r=0.003, ao_dist=0.018, ao=0.45, bump=0.02, tint=blush + night, key=(-0.42, -0.58, 0.70))


def scarf():
    """Heavy cloth round the neck, falling to a point on the breast. As a volume: the raised hood grows out of the same."""
    A = np.linspace(0, TAU, 73)
    C = 0.5 + 0.5 * np.cos(A)  # 1 in front, 0 at the back
    Q = np.stack([0.128 * np.sin(A), 0.022 - (0.118 + 0.022 * C ** 3) * np.cos(A) + 0.010 * (1 - C), 1.775 - 0.030 * C - 0.085 * C ** 6], 1)
    thick = 0.022 + 0.020 * (1 - C) ** 1.4

    def f(p):
        a = np.mod(np.arctan2(p[:, 0], -(p[:, 1] - 0.022)), TAU)
        q = np.stack([np.interp(a, A, Q[:, i]) for i in range(3)], 1)
        r, c = np.interp(a, A, thick), 0.5 + 0.5 * np.cos(a)
        rad = np.hypot(p[:, 0], p[:, 1] - 0.022) - np.hypot(q[:, 0], q[:, 1] - 0.022)
        h = p[:, 2] - q[:, 2]
        x = rad + 0.42 * h  # wider below
        d = (np.hypot(x / 0.80, h / 1.55) - r) * 0.8
        t = np.mod(h / 0.052 + 1.3 * np.sin(a + 0.5) + 0.25 * np.sin(a * 2 + 1.0) - 1.0 * c ** 4, 1)
        saw = np.where(t < 0.72, S2(t / 0.72), S2((1 - t) / 0.28)) - 0.5
        return d - 0.012 * saw
    return f


CLOTHED = lambda p: {"chest": 0.8, "neck": 0.2} if p.z < 1.775 else {"chest": 0.5, "neck": 0.5}


def cowl():
    bag = blend(0.030, limb((0, 0.160, 1.790), (0.0, 0.196, 1.650), 0.078, 0.046, (1.40, 0.55, 1)), limb((0, 0.196, 1.650), (0.0, 0.206, 1.480), 0.046, 0.004, (1.40, 0.55, 1)))

    def pleat(p):
        t = np.mod(p[:, 0] * 15 + 0.2 + p[:, 2] * 2.5, 1)
        return np.where(t < 0.70, S2(t / 0.70), S2((1 - t) / 0.30)) - 0.5
    whole = blend(0.022, scarf(), ripple(bag, 0.010, pleat))
    hole = limb((0, 0.018, 1.70), (0, 0.030, 1.93), 0.086, 0.106)
    ob = clay(carve(0.006, whole, hole), (-0.27, -0.25, 1.44), (0.27, 0.34, 1.93), 0.0072, "crimson", 6500, smooth=6)
    skin(ob, CLOTHED, W.ORDER)
    return [ob]


def hood():
    """Raised, and cut sharp: a keel over the crown, a brow like the bow of a ship, an opening drawn in to a point."""
    V = lambda x, y, z: tuple(MID + np.array((x, y, z)) * SIZE)
    mid = np.array(V(0, 0, 0.0))
    crown = blend(0.030, ball(V(0, 0.05, 0.09), np.array((0.415, 0.50, 0.46)) * SIZE), ball(V(0, -0.25, 0.06), np.array((0.345, 0.38, 0.45)) * SIZE))
    keel = limb(V(0, -0.62, 0.36), V(0, 0.05, 0.560), 0.010 * SIZE, 0.018 * SIZE)
    keel2 = limb(V(0, 0.05, 0.560), V(0, 0.62, 0.30), 0.018 * SIZE, 0.012 * SIZE)
    cheek = both(lambda p: limb(V(0.30, -0.36, -0.05), V(0.16, -0.36, -0.60), 0.055 * SIZE, 0.05 * SIZE)(p))
    fall = limb(V(0, 0.03, -0.15), V(0, 0.03, -0.80), 0.37 * SIZE, 0.44 * SIZE, (1.05, 1.0, 1))
    form = blend(0.040, crown, keel, keel2, fall, cheek)

    def folds(p):  # from the brow back and down over the shoulders, each hard on one side
        a = np.arctan2(np.abs(p[:, 0]), -(p[:, 1] - 0.03))
        t = np.mod(a * 2.2 + 3.0 * (p[:, 2] - 1.95), 1)
        saw = np.where(t < 0.74, S2(t / 0.74), S2((1 - t) / 0.26)) - 0.5
        return saw * np.clip((2.06 - p[:, 2]) / 0.18, 0, 1) * np.clip((a - 0.6) / 0.5, 0, 1)
    draped = ripple(form, 0.012, folds)
    tilt = math.radians(22)
    D, Up = np.array((0, -math.cos(tilt), math.sin(tilt))), np.array((0, math.sin(tilt), math.cos(tilt)))
    zs = np.array([-1.30, -0.80, -0.50, -0.25, 0.0, 0.14, 0.26, 0.37]) * SIZE
    ws = np.array([0.20, 0.205, 0.220, 0.245, 0.270, 0.250, 0.150, 0.0]) * SIZE

    def opening(p):
        q = p - mid
        x, z, d = np.abs(q[:, 0]), q @ Up, q @ D
        return np.maximum(np.maximum((x - np.interp(z, zs, ws)) * 0.8, np.maximum(zs[0] - z, z - zs[-1])), p[:, 1] - mid[1] + 0.030)
    hollow = lambda p: form(p) + 0.013
    ob = clay(blend(0.012, carve(0.003, draped, hollow, opening), carve(0.006, scarf(), limb((0, 0.018, 1.70), (0, 0.030, 1.90), 0.092, 0.100))), (-0.27, -0.26, 1.60), (0.27, 0.28, 2.22), 0.0066, "crimson", 9500, smooth=5)
    ob.data.materials.append(MATS["lining"])
    C = np.array([tuple(q.center) for q in ob.data.polygons])
    for q, a in zip(ob.data.polygons, form(C)):
        q.material_index = int(a < -0.007)
    follow = along(("chest", None, 0), ("neck", 1.775, 0.06), ("head", 1.835, 0.09))(lambda q: q.z)
    skin(ob, follow, W.ORDER)
    # a narrow gold band along the edge of the opening
    zz = np.linspace(-0.86, 0.365, 28) * SIZE
    pts = [(float(np.interp(z, zs, ws)) * 1.03 + 0.0005, z) for z in zz]
    edge = []
    for x, z in pts + [(-x, z) for x, z in pts[::-1]]:
        p = mid + np.array((x, 0, 0)) + Up * z + D * 0.30
        for _ in range(90):
            p = p - D * float(draped(p[None])[0]) * 0.7
        edge.append(Vector(p))
    trim = tube(edge, 0.0046, "gold", 6, subdiv=1)
    skin(trim, follow, W.ORDER)
    return [ob, trim]


def head(kind):
    mats()
    W.EYES.clear()
    W.EYES.extend(Vector(MID + np.array((s * EX, EY - ER, 0)) * SIZE) - W.AT["head"] for s in (1, -1))
    follow = along(("neck", None, 0), ("head", 1.818, 0.06))(lambda q: q.z)
    if kind == "hood":
        return skin([put(skin_mesh("shaded"))] + eyeballs() + hair(True), follow, W.ORDER) + hood()
    return skin([put(skin_mesh())] + eyeballs() + hair(), follow, W.ORDER) + cowl()
