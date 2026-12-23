"""Enemy concepts: four creatures the mist has taken, each made from something already in the ruin.

rustling    small ambusher that hides as an autumn shrub
scrapjaw    walking salvage from the red machinery, lobs mist from range
ruinbound   slow heavy built from fallen masonry
lampwright  floating caster that carries off the path's lamps

They share one hostile colour (hot magenta) that nothing friendly in the world uses.
Every enemy is modelled in a fixed key pose facing -Y with its feet on z = 0. These are
concept models: they are not split into joints for animation yet.
"""
import kit
from kit import *
from kit import _finish

LEAF = dict(edge="#ffd98a", cavity="#3a1220", wear=0.35, wear_r=0.01, bump=0.08, ao_dist=0.16, scale=2.5, rough=0.75)


def mats():
    paint("bark", dark="#33222c", mid="#594043", light="#866258", edge="#b98d70", cavity="#160c16", wear=0.5, wear_r=0.02,
          bump=0.45, ao_dist=0.2, scale=3, streak=(1.6, 1.6, 0.4), rough=0.85)
    paint("bone", dark="#a08a80", mid="#d9c8b2", light="#f7ecd6", edge="#fffaf0", cavity="#40222e", wear=0.6, wear_r=0.015,
          bump=0.12, ao_dist=0.12, scale=3, cracks=0.7, rough=0.6)
    paint("leafA", dark="#9c3216", mid="#dc5a1c", light="#ff9236", **LEAF)
    paint("leafB", dark="#a8501a", mid="#e88a24", light="#ffc14c", **LEAF)
    paint("leafC", dark="#6c1c1c", mid="#ab3420", light="#e0602c", **LEAF)
    paint("red", dark="#6a2229", mid="#ab403a", light="#d06a58", edge="#f2bda0", cavity="#260c1a", wear=0.95, wear_r=0.025,
          bump=0.14, ao_dist=0.25, scale=2, rough=0.5, metal=0.15, worn_metal=0.5)
    paint("iron", dark="#25232c", mid="#413e49", light="#666070", edge="#b3a8a6", cavity="#100c16", wear=0.8, wear_r=0.02,
          bump=0.15, ao_dist=0.2, scale=2.4, rough=0.45, metal=0.7)
    paint("brass", dark="#6b4420", mid="#b27a35", light="#e2b25c", edge="#ffe3a0", cavity="#2c1420", wear=0.8, wear_r=0.015,
          bump=0.1, ao_dist=0.15, scale=3, rough=0.4, metal=0.8)
    paint("stone", dark="#625b6a", mid="#918790", light="#bdb0aa", edge="#eadccb", cavity="#291d30", wear=0.85, wear_r=0.04,
          bump=0.35, ao_dist=0.35, cracks=0.85, scale=1.4, rough=0.88)
    paint("mossy", dark="#625b6a", mid="#918790", light="#bdb0aa", edge="#eadccb", cavity="#291d30", top="#b8622a", wear=0.8,
          wear_r=0.04, bump=0.35, ao_dist=0.35, cracks=0.8, scale=1.4, rough=0.88)
    paint("paving", dark="#4f4758", mid="#6f6673", light="#8d8288", edge="#b5a59c", cavity="#241a2c", wear=0.7, wear_r=0.03,
          bump=0.3, ao_dist=0.3, cracks=0.7, scale=2.2, rough=0.9)
    paint("cloak", dark="#1d2238", mid="#333a58", light="#56607e", edge="#8c96b0", cavity="#0e0a1a", wear=0.35, wear_r=0.015,
          bump=0.2, ao_dist=0.25, scale=2, streak=(1.5, 1.5, 0.25), rough=0.85)
    paint("lining", dark="#4a1638", mid="#7a2456", light="#a83c74", edge="#d87aa0", cavity="#1c0818", wear=0.3, wear_r=0.015,
          bump=0.15, ao_dist=0.25, scale=2, streak=(1.5, 1.5, 0.25), rough=0.8)
    paint("skin", dark="#4e4660", mid="#7d7288", light="#aea0ac", edge="#d0c4c8", cavity="#1c1226", wear=0.4, wear_r=0.012,
          bump=0.12, ao_dist=0.1, scale=4, rough=0.65)
    paint("void", dark="#0c0812", mid="#120c1a", light="#1a1224", cavity="#060408", wear=0, bump=0.05, rough=0.95)
    paint("glow", dark="#ff2f9e", mid="#ff52b4", light="#ff9ad8", emit="#ff1f7c", bump=0, wear=0, emit_power=4.5)


# ------------------------------------------------------------------ helpers

def aim(ob, at, direction, roll=0.0, scale=None):
    """Point an object's +Z along `direction`, then move its origin to `at`."""
    if scale:
        xf(ob, scale=scale)
    q = Vector(direction).normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
    ob.data.transform(Matrix.Translation(at) @ q @ Matrix.Rotation(math.radians(roll), 4, "Z"))
    return ob


def ball(at, r, mat, rot=(0, 0, 0), sides=20):
    s = (r,) * 3 if isinstance(r, (int, float)) else r
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=sides, v_segments=sides // 2 + 2, radius=1)
    return xf(_finish(bm, "ball", mat, 0, 0), at, rot, s)


def fuse(parts, voxel=0.03, smooth=8, rough=0.0, freq=3.0, seed=0):
    """Melt parts into one sculpted skin."""
    ob = group("fused", parts)
    mat = ob.data.materials[0]
    m = ob.modifiers.new("r", "REMESH")
    m.mode, m.voxel_size, m.use_smooth_shade = "VOXEL", voxel, True
    s = ob.modifiers.new("s", "SMOOTH")
    s.factor, s.iterations = 0.5, smooth
    apply(ob)
    if rough:
        n = [v.normal.copy() for v in ob.data.vertices]
        for v, d in zip(ob.data.vertices, n):
            v.co += d * rough * noise.noise(v.co * freq + Vector((seed, 0, 0)))
    ob.data.materials.clear()
    ob.data.materials.append(mat)
    for p in ob.data.polygons:
        p.use_smooth = True
        p.material_index = 0
    return ob


def sheet(fn, nu, nv, mat, thick=0.02, closed=False):
    """Thin surface from fn(u, v) with u, v in 0..1."""
    bm = bmesh.new()
    rows = [[bm.verts.new(fn(i / nu, j / nv)) for i in range(nu if closed else nu + 1)] for j in range(nv + 1)]
    n = len(rows[0])
    for a, b in zip(rows, rows[1:]):
        for i in range(n if closed else n - 1):
            k = (i + 1) % n
            bm.faces.new((a[i], a[k], b[k], b[i]))
    ob = _finish(bm, "sheet", mat, 0, 0)
    if thick:
        m = ob.modifiers.new("t", "SOLIDIFY")
        m.thickness, m.offset = thick, 0
        apply(ob)
        for p in ob.data.polygons:
            p.use_smooth = True
    return ob


def leaf(L, W, mat, curl=0.35):
    """Pointed leaf growing along +Z, face towards -Y, with a raised fold and a curled tip."""
    prof = [0.18, 0.78, 1.0, 0.86, 0.5, 0.02]

    def f(u, v):
        i = min(int(v * 5), 4)
        w = prof[i] + (prof[i + 1] - prof[i]) * (v * 5 - i)
        x = (u * 2 - 1)
        return (x * W / 2 * w, abs(x) * W * 0.16 * w - curl * L * v * v, L * v)
    return sheet(f, 4, 6, mat, 0.012)


def mask(w, h, depth, mat, jaw=0.6, thick=0.03, brow=0.0):
    """Domed face plate, wide at the brow and narrowing to the jaw. Outline is polar, so its rim stays smooth."""
    def f(u, v):
        a = TAU * u
        c, s = math.cos(a), math.sin(a)
        e = 0.78
        x = math.copysign(abs(c) ** e, c) * v
        z = math.copysign(abs(s) ** e, s) * v
        nar = jaw + (1 - jaw) * smooth01(-1.0, 0.25, z)
        ridge = brow * math.exp(-((z - 0.34 - 0.22 * abs(x)) / 0.13) ** 2) * min(1, abs(x) * 5)
        return (x * w * nar, -depth * (1 - v ** 2.4) - ridge - depth * 0.35 * math.exp(-(x * 5) ** 2) * (1 - v), z * h)
    return sheet(f, 40, 14, mat, thick, closed=True)


def spike(pts, r, mat, sides=8):
    """Tapering horn, claw or root."""
    n = len(pts) - 1
    return tube(pts, [max(r * (1 - i / n) ** 0.8, 0.004) for i in range(n + 1)], mat, sides, subdiv=5)


def bolt(at, d, r=0.035):
    return aim(cyl(r, 0.04, "brass", 6, 0.008, 1), at, d)


# ------------------------------------------------------------------ rustling

def rustling():
    rnd = random.Random(11)
    p = []
    body = [ball((0, 0.12, 0.50), (0.34, 0.42, 0.31), "bark", (18, 0, 0)), ball((0, -0.20, 0.56), (0.25, 0.24, 0.22), "bark"),
            ball((0, 0.42, 0.40), (0.22, 0.25, 0.2), "bark")]
    for s in (-1, 1):  # long front arms, knuckles down; tucked hind legs
        body += [ball((s * 0.27, -0.14, 0.54), 0.15, "bark"),
                 tube([(s * 0.24, -0.12, 0.56), (s * 0.45, -0.22, 0.46), (s * 0.47, -0.42, 0.16)], [0.11, 0.085, 0.10], "bark", 10),
                 ball((s * 0.47, -0.46, 0.12), (0.125, 0.14, 0.095), "bark"),
                 ball((s * 0.28, 0.34, 0.33), (0.13, 0.2, 0.17), "bark", (30, 0, 0)),
                 ball((s * 0.35, 0.25, 0.07), (0.10, 0.14, 0.085), "bark"),
                 tube([(s * 0.30, 0.24, 0.26), (s * 0.35, 0.40, 0.14), (s * 0.35, 0.24, 0.06)], [0.09, 0.06, 0.075], "bark", 8)]
    p.append(fuse(body, 0.026, 6, 0.03, 7))
    for s in (-1, 1):
        for k, a in enumerate((-32, 0, 32)):
            d = Vector((math.sin(math.radians(a)), -math.cos(math.radians(a)), 0))
            o = Vector((s * 0.47, -0.52, 0.12)) + d * 0.04
            p.append(spike([o, o + d * 0.13 + Vector((0, 0, 0.05)), o + d * 0.25 + Vector((0, 0, -0.10))], 0.044, "bone"))
        for a in (-20, 20):
            d = Vector((math.sin(math.radians(a)), -math.cos(math.radians(a)), 0))
            o = Vector((s * 0.35, 0.20, 0.06))
            p.append(spike([o, o + d * 0.07 + Vector((0, 0, 0.02)), o + d * 0.13 + Vector((0, 0, -0.04))], 0.028, "bone"))

    # bone mask with a heavy brow over sunken eyes
    head = Matrix.Translation((0, -0.42, 0.60)) @ Matrix.Rotation(math.radians(-12), 4, "X") @ Matrix.Rotation(math.radians(9), 4, "Y")
    h = [mask(0.275, 0.245, 0.15, "bone", 0.58, 0.035, 0.05)]
    for s in (-1, 1):
        h.append(ball((s * 0.125, -0.100, 0.015), (0.092, 0.055, 0.056), "void", (0, s * -24, s * 22)))
        h.append(ball((s * 0.120, -0.140, 0.008), (0.056, 0.026, 0.026), "glow", (0, s * -24, s * 22)))
        h.append(spike([(s * 0.02, -0.185, 0.045), (s * 0.13, -0.165, 0.085), (s * 0.25, -0.07, 0.15), (s * 0.33, -0.02, 0.24)], 0.036, "bone"))
        h.append(ball((s * 0.022, -0.166, -0.075), (0.013, 0.02, 0.028), "void", (0, s * 14, 0)))
        h.append(spike([(s * 0.17, -0.02, 0.17), (s * 0.29, -0.03, 0.28), (s * 0.31, -0.10, 0.44)], 0.05, "bone"))
        h.append(spike([(s * 0.24, -0.02, 0.05), (s * 0.35, 0.0, 0.08), (s * 0.42, -0.05, 0.16)], 0.032, "bone"))
        for k in range(3):  # teeth
            x, L = s * (0.026 + 0.05 * k), (0.085, 0.13, 0.08)[k]
            h.append(spike([(x, -0.085 + 0.022 * k, -0.165 + 0.02 * k), (x, -0.098 + 0.022 * k, -0.20 + 0.02 * k), (x * 1.04, -0.08 + 0.022 * k, -0.20 + 0.02 * k - L)], 0.026, "bone", 6))
    h.append(ball((0, -0.02, -0.10), (0.16, 0.11, 0.13), "void"))
    for o in h:
        o.data.transform(head)
    p += h

    # leaf mantle in overlapping rows from tail to crown
    n = 118
    for k in range(n):
        t = (k + 0.5) / n
        phi = k * 2.39996
        up = 1 - t * 1.12
        rr = math.sqrt(max(0, 1 - up * up))
        d = Vector((rr * math.cos(phi), rr * math.sin(phi), up))
        c = Vector((d.x * 0.37, 0.15 + d.y * 0.50, 0.50 + d.z * 0.35 - 0.10 * d.y))
        if d.y < -0.62 and up < 0.62 or c.z < 0.30:
            continue
        back = Vector((d.x * 0.55, 0.85 + 0.3 * d.y, 0.10 + d.z * 0.35 + rnd.uniform(-0.12, 0.12)))
        grow = (back.normalized() + d * 0.62).normalized()
        L = rnd.uniform(0.21, 0.31)
        lf = leaf(L, L * 0.68, rnd.choice(["leafA", "leafA", "leafB", "leafC"]), rnd.uniform(0.1, 0.35))
        # face the leaf outward
        zc = grow
        yc = -(d - zc * d.dot(zc)).normalized()
        xc = yc.cross(zc)
        m = Matrix((xc, yc, zc)).transposed().to_4x4()
        lf.data.transform(Matrix.Translation(c - d * 0.03) @ m @ Matrix.Rotation(rnd.uniform(-0.3, 0.3), 4, "Z"))
        p.append(lf)
    for s in (-1, 1):  # leaf ruffs on the shoulders and wrists
        for k in range(9):
            a = math.radians(-40 + k * 27)
            o = Vector((s * (0.30 + 0.10 * math.cos(a)), -0.16 + 0.11 * math.sin(a), 0.63 + 0.03 * math.cos(a)))
            p.append(aim(leaf(0.19, 0.13, rnd.choice(["leafA", "leafB", "leafC"]), 0.25), o, (s * (0.55 + 0.5 * math.cos(a)), 0.55 * math.sin(a) + 0.15, 0.25 - 0.1 * k / 9), 180 if k % 2 else 160))
        for k in range(6):
            a = TAU * k / 6
            o = Vector((s * 0.47 + 0.085 * math.cos(a), -0.36 + 0.07 * math.sin(a), 0.25))
            p.append(aim(leaf(0.14, 0.10, rnd.choice(["leafA", "leafC"]), 0.2), o, (0.7 * math.cos(a), 0.7 * math.sin(a) + 0.35, 0.75), rnd.uniform(0, 360)))
    for x, L in ((-0.12, 0.34), (0.02, 0.46), (0.15, 0.3)):  # twigs poking out of the mantle
        p.append(spike([(x, 0.12, 0.76), (x * 1.6, 0.18, 0.76 + L * 0.55), (x * 1.5 + 0.05, 0.12, 0.76 + L)], 0.026, "bark", 6))
        p.append(spike([(x * 1.5, 0.17, 0.76 + L * 0.5), (x * 1.5 - 0.09, 0.2, 0.76 + L * 0.72), (x * 1.5 - 0.10, 0.18, 0.76 + L * 0.9)], 0.014, "bark", 6))
        lf = leaf(0.17, 0.12, "leafB", 0.2)
        p.append(aim(lf, (x * 1.5 + 0.05, 0.12, 0.74 + L), (0.5, 0.1, 0.6), rnd.uniform(0, 360)))
    return p


def smooth01(a, b, v):
    t = min(1, max(0, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ scrapjaw

def scrapjaw():
    p = []
    # iron hull with an enamel shell split into plates
    p.append(xf(lathe([(0.05, -0.30), (0.40, -0.26), (0.56, -0.05), (0.56, 0.10), (0.45, 0.26), (0.05, 0.30)], "iron", 20, 0.02), (0, 0.08, 1.0), (0, 0, 0), (1, 1.15, 1)))
    for k in range(5):
        a = 90 + (k - 2) * 52
        for r0, r1, z0, z1, ins in ((0.40, 0.67, 0.02, 0.30, 0.09), (0.18, 0.52, 0.27, 0.44, 0.08)):
            p.append(xf(arc(r0, r1, z0, z1, a - 24, a + 24, "red", 6, ins, 0.03), (0, 0.08, 1.0), (0, 0, 0), (1, 1.15, 1)))
        c = math.radians(a)
        for q in (-17, 17):
            b = math.radians(a + q)
            p.append(bolt((0.575 * math.cos(b), 0.08 + 0.66 * math.sin(b), 1.29), (0, 0, 1), 0.028))
    # jaw: hinged red scoop with iron teeth around a furnace throat
    p.append(ball((0, -0.44, 0.97), (0.33, 0.20, 0.20), "void"))
    p.append(ball((0, -0.50, 0.95), (0.22, 0.12, 0.10), "glow"))
    for r0, r1, z0, z1, a0, a1, at, tilt, n in ((0.30, 0.53, 0, 0.17, 200, 340, 1.10, 12, 3), (0.24, 0.57, -0.05, 0.16, 196, 344, 0.66, 20, 5)):
        step = (a1 - a0) / n
        p.append(xf(arc(r0, r1 - 0.045, z0 + 0.01, z1 - 0.015, a0, a1, "iron", 14, 0.03, 0.015), (0, -0.24, at), (tilt, 0, 0)))
        for k in range(n):
            q = a0 + step * k
            p.append(xf(arc(r0 + 0.03, r1, z0, z1, q + 1.6, q + step - 1.6, "red", 5, 0.055, 0.022), (0, -0.24, at), (tilt, 0, 0)))
            for e in (0.18, 0.82):
                c = math.radians(q + step * e)
                m = Matrix.Translation((0, -0.24, at)) @ Matrix.Rotation(math.radians(tilt), 4, "X")
                b = bolt((r1 * 0.985 * math.cos(c), r1 * 0.985 * math.sin(c), z0 + 0.045), (math.cos(c), math.sin(c), 0), 0.022)
                b.data.transform(m)
                p.append(b)
    p.append(xf(arc(0.1, 0.40, 0.02, 0.12, 180, 360, "iron", 10, 0.03, 0.02), (0, -0.24, 0.68), (20, 0, 0)))
    for k in range(7):
        a = math.radians(212 + k * 19.4)
        c, s = math.cos(a), math.sin(a)
        big = (0.8, 1.45, 0.85, 1.05, 0.7, 1.45, 0.9)[k]
        b = Vector((c * 0.45, -0.24 + s * 0.46, 0.72 + s * -0.16))
        p.append(spike([b, b + Vector((c * 0.03, s * 0.03, 0.11 * big)), b + Vector((0, 0, 0.21 * big))], 0.05, "bone", 6))
        b = Vector((c * 0.42, -0.24 + s * 0.43, 1.10 + s * 0.09))
        p.append(spike([b, b + Vector((c * 0.02, s * 0.02, -0.08)), b + Vector((0, 0, -0.15 * big))], 0.042, "bone", 6))
    # three mismatched lenses
    for x, y, z, r, col in ((-0.20, -0.52, 1.33, 0.10, 1), (0.12, -0.56, 1.32, 0.065, 1), (0.27, -0.49, 1.34, 0.05, 1)):
        d = Vector((x * 0.5, -1, 0.18)).normalized()
        p.append(aim(cyl(r * 1.35, 0.20, "iron", 14, 0.015), Vector((x, y, z)) - d * 0.12, d))
        p.append(aim(arc(r * 0.95, r * 1.5, 0, 0.05, 0, 360, "brass", 14, 0.01, 0.01), Vector((x, y, z)) + d * 0.06, d))
        p.append(ball(Vector((x, y, z)) + d * 0.06, r * 0.92, "glow"))
    # mortar on the back, fed by hoses
    d = Vector((0.0, -0.42, 1)).normalized()
    base = Vector((0.05, 0.26, 1.34))
    p.append(aim(cyl(0.29, 0.22, "iron", 16, 0.03), base - d * 0.05, d))
    p.append(aim(cyl(0.22, 0.52, "red", 14, 0.03, r2=0.24), base + d * 0.12, d))
    for t in (0.22, 0.40):
        p.append(aim(arc(0.2, 0.275, 0, 0.06, 0, 360, "iron", 16, 0.012, 0.01), base + d * t, d))
    p.append(aim(arc(0.17, 0.31, 0, 0.13, 0, 360, "iron", 16, 0.03, 0.02), base + d * 0.60, d))
    p.append(aim(cyl(0.175, 0.02, "glow", 16, 0), base + d * 0.67, d))
    for k in range(6):
        a = TAU * k / 6
        q = d.to_track_quat("Z", "Y") @ Vector((0.27 * math.cos(a), 0.27 * math.sin(a), 0))
        p.append(bolt(base + d * 0.72 + q * 0.93, d, 0.026))
    for s in (-1, 1):
        p.append(tube([(s * 0.30, 0.30, 1.36), (s * 0.50, 0.44, 1.62), (s * 0.40, 0.70, 1.50), (s * 0.30, 0.72, 1.12)], 0.055, "iron", 10, ridges=0))
        p.append(tube([(s * 0.18, 0.36, 1.45), (s * 0.26, 0.62, 1.70), (s * 0.14, 0.80, 1.44), (s * 0.12, 0.72, 1.05)], 0.04, "red", 10))
    # exhaust stack with a torn cap
    p.append(xf(cyl(0.09, 0.45, "iron", 10, 0.015), (-0.34, 0.20, 1.36), (-14, -16, 0)))
    p.append(xf(arc(0.06, 0.125, 0, 0.09, 0, 360, "brass", 10, 0.01, 0.01), (-0.46, 0.30, 1.76), (-14, -16, 0)))
    # four pistoned legs; one is a mismatched iron replacement
    for i, (sx, sy, fx, fy) in enumerate(((-1, -1, 1.02, -0.72), (1, -1, 1.10, -0.50), (-1, 1, 1.0, 0.85), (1, 1, 0.95, 0.95))):
        shell = "iron" if i == 1 else "red"
        hip = Vector((sx * 0.46, 0.08 + sy * 0.34, 0.95))
        foot = Vector((sx * fx, fy, 0.0))
        knee = (hip + foot) / 2 + Vector((sx * 0.20, sy * 0.06, 0.72))
        out = (foot - hip)
        out.z = 0
        out.normalize()
        p.append(ball(hip, 0.16, "iron"))
        th = knee - hip
        p.append(tube([hip, hip + th * 0.5, knee], [0.085, 0.075, 0.075], "iron", 10))
        plate = box((0.22, 0.17, th.length * 0.72), shell, 0.03, 2, 0.74)
        p.append(aim(arc(0.09, 0.135, 0, 0.07, 0, 360, "brass", 12, 0.01, 0.01), hip + th * 0.13, th))
        p.append(aim(plate, hip + th * 0.18 + Vector((0, 0, 0.05)), th))
        p.append(aim(cyl(0.13, 0.26, "iron", 12, 0.02), knee - out.cross(Vector((0, 0, 1))) * 0.13, out.cross(Vector((0, 0, 1)))))
        p.append(aim(cyl(0.075, 0.31, "brass", 8, 0.012), knee - out.cross(Vector((0, 0, 1))) * 0.155, out.cross(Vector((0, 0, 1)))))
        sh = foot - knee
        p.append(aim(prism([(-0.13, 0), (-0.15, 0.24), (-0.06, sh.length * 0.64), (0.05, sh.length * 0.66), (0.10, 0.28), (0.09, 0)], 0.15, shell, 0.025), knee, sh, 0 if sx > 0 else 0))
        p.append(tube([knee + sh * 0.12 - out * 0.13, knee + sh * 0.6 - out * 0.10], 0.028, "brass", 8))
        p.append(tube([hip + Vector((0, 0, -0.10)) + out * 0.1, knee + sh * 0.35 - out * 0.10], [0.035, 0.03], "iron", 8))
        u = sh.normalized()
        p.append(aim(box((0.30, 0.20, 0.09), "iron", 0.02), foot - u * 0.46, u))
        p.append(aim(box((0.31, 0.03, 0.035), "glow", 0.005, 1), foot - u * 0.54 + Vector((0, -0.07, 0)), u))
        for g in (-1, 0, 1):  # three-toed grapple foot
            w = (out + out.cross(Vector((0, 0, 1))) * g * 0.8).normalized()
            b = foot - u * 0.38
            p.append(spike([b, b + w * 0.16 + Vector((0, 0, -0.08)), Vector((b.x, b.y, 0)) + w * 0.20], 0.07, "bone", 8))
    return p


# ------------------------------------------------------------------ ruinbound

def ruinbound():
    p = []

    def st(size, seed, at, rot=(0, 0, 0), mat="stone", cuts=9, bevel=0.035):
        ob = chisel(size, mat, seed, cuts, (0.76, 0.95), bevel)
        xf(ob, (0, 0, -size[2] / 2))
        p.append(xf(ob, at, rot))
    # magenta heart seen through the gaps
    p.append(ball((0, -0.06, 1.86), (0.30, 0.30, 0.42), "glow"))
    p.append(tube([(0, 0, 1.55), (0.02, 0.0, 1.2), (0, 0, 1.0)], 0.12, "glow", 8))
    # torso: split chest slabs, wide shoulders, small waist
    st((0.78, 0.62, 0.74), 1, (-0.54, -0.10, 1.98), (0, -8, 6), "mossy")
    st((0.70, 0.62, 0.66), 2, (0.54, -0.08, 2.00), (0, 10, -8), "mossy")
    st((0.62, 0.52, 0.40), 3, (-0.26, -0.10, 1.50), (0, 6, 0))
    st((0.52, 0.50, 0.38), 4, (0.32, -0.08, 1.52), (0, -8, 4))
    st((1.25, 0.50, 0.85), 5, (0.0, 0.34, 1.98), (10, 0, 0), "mossy")
    st((0.86, 0.60, 0.40), 6, (0.02, 0.02, 1.06), (0, 3, 0))
    st((0.40, 0.36, 0.34), 7, (0.0, -0.30, 1.02), (12, 0, 45))
    # head: a carved corbel, sunk between the shoulders
    st((0.46, 0.46, 0.52), 8, (0.02, -0.42, 2.38), (10, 5, 4), "stone", 6)
    p.append(xf(box((0.30, 0.03, 0.10), "void", 0), (0.02, -0.645, 2.335), (10, 5, 4)))
    p.append(xf(box((0.52, 0.20, 0.13), "stone", 0.025), (0.02, -0.65, 2.425), (14, 5, 4)))
    for s in (-1, 1):
        p.append(ball((0.02 + s * 0.105, -0.655, 2.375), (0.066, 0.035, 0.032), "glow", (0, s * -16, 0)))
    p.append(xf(box((0.20, 0.10, 0.17), "stone", 0.02, 2, 0.8), (0.0, -0.63, 2.13), (6, 5, 4)))
    # left shoulder: a broken arch segment used as a pauldron
    for k in range(4):
        a = arc(0.42, 0.80, -0.32, 0.32, k * 33 + 2, k * 33 + 31, "mossy", 4, 0.03, 0.04)
        p.append(xf(a, (0.86, 0.10, 1.98), (90, 0, 0)))
    st((0.44, 0.44, 0.44), 10, (0.90, 0.05, 1.98), (0, 20, 0))
    st((0.40, 0.42, 0.62), 11, (1.12, -0.05, 1.47), (6, -14, 0))
    p.append(ball((1.18, -0.10, 1.13), 0.13, "glow"))
    st((0.54, 0.56, 0.66), 12, (1.25, -0.22, 0.86), (18, -6, 8))
    st((0.36, 0.42, 0.26), 13, (1.28, -0.36, 0.44), (24, 0, 0))
    for k in range(3):
        st((0.13, 0.17, 0.26), 20 + k, (1.14 + k * 0.145, -0.47, 0.24), (24, 0, 0), bevel=0.02, cuts=5)
    # right arm swings a fluted pillar drum on a chain-wrapped wrist
    st((0.62, 0.62, 0.52), 14, (-0.96, 0.02, 2.18), (0, -18, 10), "mossy")
    st((0.40, 0.42, 0.58), 15, (-1.18, -0.10, 1.68), (14, 14, 0))
    p.append(ball((-1.24, -0.18, 1.36), 0.14, "glow"))
    st((0.50, 0.52, 0.56), 16, (-1.26, -0.36, 1.14), (38, 6, 0))
    st((0.38, 0.40, 0.32), 17, (-1.26, -0.60, 0.88), (38, 0, 0))
    d = Vector((-0.22, -0.88, -0.30)).normalized()
    c0 = Vector((-1.18, -0.12, 1.02))
    p.append(aim(cyl(0.12, 1.4, "iron", 10, 0.02), c0, d))
    drum = lathe([(0.02, 0), (0.40, 0.0), (0.46, 0.05), (0.46, 0.14), (0.40, 0.18), (0.38, 0.80), (0.44, 0.84), (0.46, 0.92), (0.42, 1.0), (0.02, 1.0)], "mossy", 12, 0.03)
    p.append(aim(drum, c0 + d * 0.98, d))
    for k in range(6):
        a = TAU * k / 6
        q = d.to_track_quat("Z", "Y") @ Vector((math.cos(a), math.sin(a), 0))
        p.append(aim(box((0.10, 0.07, 0.52), "stone", 0.02), c0 + d * 1.2 + q * 0.375, d, k * 60 + 90))
    p.append(aim(arc(0.40, 0.475, 0, 0.12, 0, 360, "iron", 16, 0.015, 0.012), c0 + d * 1.40, d))
    p.append(aim(arc(0.20, 0.245, 0, 0.02, 0, 360, "glow", 28, 0, 0), c0 + d * 1.972, d))
    p.append(aim(arc(0.17, 0.275, 0, 0.012, 0, 360, "void", 28, 0, 0), c0 + d * 1.972, d))
    # iron chain across the chest
    pts = [(-0.95, -0.30, 2.42), (-0.55, -0.53, 2.05), (0.0, -0.56, 1.66), (0.42, -0.50, 1.36), (0.60, -0.25, 1.15)]
    for k in range(17):
        t = k / 16 * 4
        i = min(int(t), 3)
        a, b = Vector(pts[i]), Vector(pts[i + 1])
        o = a.lerp(b, t - i)
        ring = xf(arc(0.045, 0.085, -0.018, 0.018, 0, 360, "iron", 10, 0.008, 0.006), scale=(1, 1.5, 1))
        ax = (b - a).normalized()
        m = ax.to_track_quat("Y", "Z").to_matrix().to_4x4()
        ring.data.transform(Matrix.Translation(o) @ m @ Matrix.Rotation(math.radians(90 * (k % 2) + 15), 4, "Y"))
        p.append(ring)
    # legs
    for s, fy, seed in ((-1, -0.22, 30), (1, 0.16, 40)):
        st((0.44, 0.48, 0.50), seed, (s * 0.38, fy * 0.5 + 0.02, 0.78), (-8 if fy < 0 else 8, s * -8, 0))
        p.append(ball((s * 0.42, fy * 0.8, 0.50), 0.13, "glow"))
        st((0.50, 0.54, 0.42), seed + 1, (s * 0.45, fy, 0.30), (0, 0, s * 8), "mossy")
        st((0.60, 0.74, 0.22), seed + 2, (s * 0.46, fy - 0.08, 0.10), (0, 0, s * 8), bevel=0.03)
    # loose rubble held in orbit
    for k, (x, y, z, r) in enumerate(((-0.55, 0.2, 2.72, 0.17), (0.35, 0.35, 2.70, 0.13), (1.62, 0.2, 1.62, 0.12), (-1.62, 0.28, 1.7, 0.14), (0.05, 0.5, 2.92, 0.09))):
        st((r * 1.3, r, r * 1.1), 60 + k, (x, y, z), (k * 40, k * 25, k * 60), bevel=0.012, cuts=8)
    # an autumn sapling rooted in the back, so it carries the forest with it
    rnd = random.Random(4)
    p.append(tube([(0.42, 0.36, 2.25), (0.50, 0.42, 2.55), (0.42, 0.40, 2.85), (0.52, 0.42, 3.05)], [0.07, 0.05, 0.035, 0.015], "bark", 8))
    p.append(tube([(0.47, 0.42, 2.6), (0.66, 0.42, 2.8), (0.74, 0.4, 2.98)], [0.035, 0.025, 0.01], "bark", 8))
    for c, r, n in (((0.46, 0.42, 3.02), 0.28, 60), ((0.76, 0.40, 2.95), 0.20, 36), ((0.30, 0.42, 2.82), 0.16, 26)):
        for k in range(n):
            dd = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0.25, 0.8))).normalized()
            L = rnd.uniform(0.13, 0.19)
            p.append(aim(leaf(L, L * 0.75, rnd.choice(["leafA", "leafB", "leafA", "leafC"]), 0.3), Vector(c) + dd * r * rnd.uniform(0.6, 0.95), dd + Vector((rnd.gauss(0, .5), rnd.gauss(0, .5), -0.35)), rnd.uniform(0, 360)))
    return p


# ------------------------------------------------------------------ lampwright

def lampwright():
    p = []
    rnd = random.Random(3)
    hem = [rnd.uniform(-0.16, 0.30) for _ in range(26)]

    # cloak: closed bell with deepening folds and a torn hem that never touches the ground
    def cl(grow, z0, z1, r0, r1, open_front, seed):
        def f(u, v):
            a = -math.pi / 2 + open_front + (TAU - 2 * open_front) * u
            h = hem[(int(u * 25.99) + seed) % 26]
            t = v
            z = z0 + (z1 - z0) * t - h * max(0, t - 0.6) * 1.5
            r = r0 + (r1 - r0) * (t ** 1.35) + grow
            fold = 0.13 * t * math.sin(a * 9 + 1.8 * t + seed) + 0.05 * t * math.sin(a * 17 + seed)
            r *= 1 + fold
            sweep = 0.55 * t * t  # drifts behind as it glides
            return (math.cos(a) * r, math.sin(a) * r * 0.86 + sweep, z)
        return f
    p.append(sheet(cl(0, 1.52, 0.42, 0.15, 0.56, 0.0, 0), 90, 22, "lining", 0.02))
    p.append(sheet(cl(0.03, 1.60, 0.20, 0.17, 0.78, 0.48, 5), 90, 24, "cloak", 0.025))
    # ribbons trailing under the hem
    for k in range(7):
        a = k * 0.9 + 0.3
        x, y = 0.26 * math.cos(a), 0.24 + 0.22 * math.sin(a)
        p.append(spike([(x, y, 0.55), (x * 1.2, y + 0.12, 0.32), (x * 0.9, y + 0.34, 0.20 + 0.04 * (k % 3))], 0.05, "lining", 6))

    # shoulder mantle in two torn tiers
    def man(z0, drop, r, seed):
        def f(u, v):
            a = TAU * u
            jag = 0.10 * abs(((u * 13 + seed) % 1) - 0.5)
            rr = 0.09 + r * math.sin(min(1, v * 1.02) * 1.45)
            return (math.cos(a) * rr * 1.18, math.sin(a) * rr * 0.86 + 0.03, z0 - (drop + jag * 2) * v ** 1.9 + 0.012 * math.sin(a * 13))
        return f
    p.append(sheet(man(1.80, 0.44, 0.35, 0.0), 78, 10, "cloak", 0.025))
    p.append(sheet(man(1.86, 0.26, 0.26, 0.5), 78, 10, "lining", 0.025))
    p.append(xf(arc(0.12, 0.19, 0, 0.07, 0, 360, "brass", 16, 0.02, 0.012), (0, 0.02, 1.83)))

    # head: a street lamp torn from the path, with something living inside
    H = []
    H.append(lathe([(0.02, 0), (0.15, 0.0), (0.19, 0.04), (0.17, 0.08), (0.05, 0.09)], "iron", 6, 0.01))
    H.append(ball((0, 0, 0.25), (0.105, 0.105, 0.14), "glow"))
    for k in range(6):
        a = TAU * k / 6
        c, s = math.cos(a), math.sin(a)
        H.append(tube([(c * 0.165, s * 0.165, 0.05), (c * 0.215, s * 0.215, 0.24), (c * 0.185, s * 0.185, 0.44)], 0.018, "iron", 6))
    H.append(lathe([(0.02, 0.42), (0.215, 0.42), (0.27, 0.45), (0.245, 0.49), (0.12, 0.60), (0.07, 0.70), (0.02, 0.72)], "iron", 6, 0.012))
    H.append(arc(0.20, 0.235, 0.23, 0.26, 0, 360, "brass", 18, 0.005, 0.004))
    H.append(lathe([(0.02, 0.70), (0.045, 0.73), (0.03, 0.78), (0.004, 0.86)], "brass", 8))
    # a cracked bone mask wired across the cage
    H.append(xf(mask(0.135, 0.19, 0.05, "bone", 0.5, 0.02, 0.022), (0, -0.215, 0.245)))
    for s in (-1, 1):
        H.append(ball((s * 0.062, -0.262, 0.262), (0.050, 0.026, 0.032), "void", (0, s * -20, s * 12)))
        H.append(ball((s * 0.060, -0.284, 0.260), (0.028, 0.010, 0.012), "glow", (0, s * -20, s * 12)))
    H.append(prism([(-0.010, 0.33), (0.004, 0.41), (0.014, 0.33), (0.002, 0.29)], 0.012, "void", 0, loc=(0.02, -0.276, 0.02)))
    for s in (-1, 1):  # crown of bent lamp hooks
        H.append(spike([(s * 0.22, 0, 0.45), (s * 0.40, 0.02, 0.55), (s * 0.42, 0.02, 0.76), (s * 0.30, 0.02, 0.84)], 0.032, "iron"))
        H.append(spike([(s * 0.17, 0.12, 0.46), (s * 0.28, 0.24, 0.62), (s * 0.22, 0.26, 0.82)], 0.024, "iron"))
    M = Matrix.Translation((0, -0.05, 1.86)) @ Matrix.Diagonal((1.28, 1.28, 1.28, 1)) @ Matrix.Rotation(math.radians(8), 4, "X") @ Matrix.Rotation(math.radians(-9), 4, "Y")
    for o in H:
        o.data.transform(M)
    p += H

    # arms: long sleeves, thin hands
    def hand(o, d, up, s, spread, curl):
        """Palm at o with four long fingers along d."""
        d, up = Vector(d).normalized(), Vector(up).normalized()
        side = d.cross(up).normalized()
        q = [aim(ball((0, 0, 0), (0.050, 0.030, 0.062), "skin"), o, d)]
        for k in range(4):
            r = side * (k - 1.5) * 0.026
            f = (d + side * (k - 1.5) * spread).normalized()
            q.append(tube([o + r + d * 0.03, o + r + f * 0.13 + up * 0.03 * curl, o + r + f * 0.20 - up * 0.05 * curl, o + r + f * 0.24 - up * 0.12 * curl], [0.018, 0.015, 0.012, 0.003], "skin", 7))
        q.append(tube([o, o + side * s * 0.07 + d * 0.04, o + side * s * 0.08 + d * 0.12], [0.02, 0.015, 0.004], "skin", 7))
        return q

    def sleeve(a, b, c):
        a, b, c = Vector(a), Vector(b), Vector(c)
        q = [tube([a, b, c], [0.10, 0.085, 0.155], "cloak", 14, ridges=5, ridge=0.10)]
        d = (c - b).normalized()
        q.append(tube([b.lerp(c, 0.8), c + d * 0.012], [0.10, 0.135], "lining", 14))
        q.append(tube([c - d * 0.1, c + d * 0.12], [0.035, 0.03], "skin", 8))
        for k in range(3):  # torn strips off the cuff
            q.append(spike([c + Vector((0.05 * (k - 1), 0.02, -0.08)), c + Vector((0.07 * (k - 1), 0.06, -0.26)), c + Vector((0.05 * (k - 1), 0.12, -0.40 + 0.05 * k))], 0.045, "cloak", 6))
        return q
    p += sleeve((-0.28, 0.02, 1.62), (-0.52, -0.02, 1.34), (-0.60, -0.32, 1.38))
    p += hand(Vector((-0.625, -0.44, 1.41)), (-0.05, -0.6, 0.75), (0.1, 0.75, 0.6), 1, 0.35, 0.5)
    p += sleeve((0.28, 0.02, 1.62), (0.54, 0.02, 1.36), (0.60, -0.26, 1.24))
    p += hand(Vector((0.62, -0.38, 1.22)), (-0.55, -0.5, 0.1), (0, 0.1, 1), -1, 0.05, 1.2)
    # stolen flame over the open palm
    f = Vector((-0.66, -0.56, 1.78))
    p.append(lathe([(0.01, -0.12), (0.075, -0.05), (0.085, 0.02), (0.05, 0.12), (0.02, 0.21), (0.002, 0.29)], "glow", 12, loc=f))
    for k in range(5):
        a = k * TAU / 5
        p.append(ball(f + Vector((0.17 * math.cos(a), 0.17 * math.sin(a), 0.04 * math.sin(a * 2) - 0.02)), 0.016 + 0.006 * (k % 2), "glow", sides=8))
    # staff: a whole lamp post, snapped at the base
    sx, sy = 0.60, -0.46
    p.append(tube([(sx + 0.03, sy + 0.03, 0.12), (sx, sy, 1.2), (sx - 0.02, sy, 2.15), (sx + 0.06, sy, 2.52), (sx + 0.30, sy, 2.62), (sx + 0.46, sy, 2.44)], [0.045, 0.036, 0.034, 0.034, 0.032, 0.024], "iron", 10, subdiv=6))
    for z in (0.42, 0.98, 1.52, 2.05):
        p.append(cyl(0.056, 0.07, "brass" if z != 0.98 else "red", 8, 0.01, loc=(sx, sy, z)))
    p.append(spike([(sx + 0.03, sy + 0.03, 0.18), (sx + 0.05, sy + 0.03, 0.05), (sx + 0.02, sy + 0.05, -0.02)], 0.05, "iron", 6))
    p.append(spike([(sx, sy, 2.2), (sx - 0.10, sy, 2.36), (sx - 0.22, sy, 2.34)], 0.025, "iron"))
    L = [lathe([(0.01, 0.0), (0.085, 0.0), (0.10, 0.03), (0.03, 0.05)], "iron", 6, 0.006), ball((0, 0, 0.12), (0.055, 0.055, 0.075), "glow", sides=12),
         lathe([(0.02, 0.20), (0.115, 0.20), (0.135, 0.22), (0.05, 0.30), (0.015, 0.33)], "iron", 6, 0.006)]
    for k in range(6):
        a = TAU * k / 6
        L.append(tube([(0.08 * math.cos(a), 0.08 * math.sin(a), 0.02), (0.1 * math.cos(a), 0.1 * math.sin(a), 0.21)], 0.009, "iron", 5))
    for o in L:
        p.append(xf(o, (sx + 0.46, sy, 2.09)))
    # keys and wick tins on a belt of brass rings
    p.append(xf(arc(0.215, 0.25, 0, 0.05, 0, 360, "brass", 20, 0.01, 0.008), (0, 0.03, 1.22), (4, 6, 0), (1.05, 0.95, 1)))
    for k, a in enumerate((-125, -98, -62)):
        b = math.radians(a)
        o = Vector((0.27 * math.cos(b), 0.03 + 0.25 * math.sin(b), 1.12))
        p.append(xf(cyl(0.045, 0.12, "red" if k == 1 else "brass", 8, 0.01), o + Vector((0, 0, -0.06 - 0.02 * k)), (8, 0, 0)))
    return p


ALL = {"rustling": rustling, "scrapjaw": scrapjaw, "ruinbound": ruinbound, "lampwright": lampwright}


def build(names=None):
    reset()
    mats()
    return [group(n, ALL[n](), (i * 4.0 - 6, 0, 0)) for i, n in enumerate(names or ALL)]


if __name__ == "__main__":
    # kept out of public/ so players do not download models the game does not use yet
    kit.OUT = os.path.join(ROOT, "art", "enemies")
    # one atlas each, so detail holds up when the camera zooms in
    draft, prev = args()
    picked = [a for a in sys.argv[1:] if a in ALL] or list(ALL)
    if prev:
        preview("enemies", build(picked), prev, cam=(2, -15, 8), look=(-0.2, 0, 1.1), fov=48, res=(1600, 700), spp=8)
    else:
        for n in picked:
            bake("enemy_" + n, build([n]), 1024, spp=8, emissive=True, draft=draft)
