"""Enemy concepts: four troublemakers, each made from something already in the ruin.

rustling    acorn-faced prankster that hides as an autumn shrub
scrapjaw    runaway salvage machine, lobs mist from range
ruinbound   slow giant of tumbled blocks and vines
lampwright  old lamp-keeping machine that has lost its way

Tone: storybook adventure. No skulls, horns, blood or ritual; beaten enemies fall apart into leaves, gears and blocks.
They share one hostile colour (hot magenta) that nothing friendly in the world uses.
Every enemy is modelled in a fixed key pose facing -Y with its feet on z = 0.
`--play` builds the versions the game loads: lighter, and divided into rigid parts by bone (see RIG).
Without it you get the full detail still models used for the concept sheets.
"""
import json
import kit
from kit import *
from kit import _finish

GLOW = "#ff1f7c"
LITE = False  # set by --play: fewer triangles, for enemies that appear in groups

# Joints of the enemies that are in the game: bone -> (parent, position). A bone's parts turn around its position.
# Limbs are named in pairs, arm_x and hand_x or leg_x and shin_x: src/enemies/body.ts finds them by name.
RIG = {
    "rustling": dict(body=(None, (0, 0.12, 0.42)), head=("body", (0, -0.27, 0.58)),
                     crown=("body", (0, 0.15, 0.50)), back_l=("body", (0, 0.15, 0.50)), back_r=("body", (0, 0.15, 0.50)), tail=("body", (0, 0.25, 0.45)),
                     **{k + n: v for n, s in (("_l", 1), ("_r", -1)) for k, v in dict(
                         arm=("body", (s * 0.25, -0.13, 0.56)), hand=("arm" + n, (s * 0.45, -0.22, 0.46)),
                         leg=("body", (s * 0.27, 0.30, 0.38)), shin=("leg" + n, (s * 0.34, 0.39, 0.17))).items()}),
}
SCRAP_LEGS = (("_fr", -1, -1, 1.02, -0.72), ("_fl", 1, -1, 1.10, -0.50), ("_br", -1, 1, 1.0, 0.85), ("_bl", 1, 1, 0.95, 0.95))


def scrap_leg(sx, sy, fx, fy):
    hip, foot = Vector((sx * 0.46, 0.08 + sy * 0.34, 0.95)), Vector((sx * fx, fy, 0.0))
    return hip, (hip + foot) / 2 + Vector((sx * 0.20, sy * 0.06, 0.72)), foot


RIG["scrapjaw"] = dict(
    body=(None, (0, 0.08, 0.95)), jaw=("body", (0, -0.10, 0.80)), mortar=("body", (0.05, 0.26, 1.34)),
    shell_l=("body", (0.35, 0.10, 1.15)), shell_r=("body", (-0.35, 0.10, 1.15)), shell_b=("body", (0, 0.45, 1.15)), stack=("body", (-0.34, 0.20, 1.36)),
    **{k + n: v for n, *q in SCRAP_LEGS for k, v in dict(leg=("body", tuple(scrap_leg(*q)[0])), shin=("leg" + n, tuple(scrap_leg(*q)[1]))).items()})

RIG["ruinbound"] = dict(
    body=(None, (0, 0.04, 1.06)), chest=("body", (0, 0.10, 1.32)), head=("chest", (0.02, -0.22, 2.26)), heart=("chest", (0, -0.06, 1.86)),
    slab_l=("chest", (0.88, 0.12, 1.98)), slab_r=("chest", (-0.88, 0.12, 1.98)), sapling=("chest", (0.42, 0.36, 2.22)), rubble=("body", (0, 0.20, 2.0)),
    arm_l=("chest", (0.92, 0.05, 1.98)), hand_l=("arm_l", (1.18, -0.02, 1.13)), arm_r=("chest", (-0.96, 0.02, 2.14)), hand_r=("arm_r", (-1.24, -0.12, 1.36)),
    **{k + n: v for n, s in (("_l", 1), ("_r", -1)) for k, v in dict(leg=("body", (s * 0.34, 0.03, 0.92)), shin=("leg" + n, (s * 0.42, -0.12, 0.50))).items()})
RIG["lampwright"] = dict(
    body=(None, (0, 0.04, 1.05)), coat=("body", (0, 0.03, 1.55)), cape=("body", (0, 0.02, 1.72)), scarf=("cape", (0.12, 0.14, 1.84)), head=("body", (0, -0.02, 1.88)),
    arm_l=("body", (0.26, 0.02, 1.62)), hand_l=("arm_l", (0.52, 0.02, 1.34)), lamp=("hand_l", (1.02, -0.42, 2.36)),
    arm_r=("body", (-0.26, 0.02, 1.62)), hand_r=("arm_r", (-0.50, -0.02, 1.36)), lantern=("hand_r", (-0.57, -0.47, 1.44)),
    **{k + n: v for n, s in (("_l", 1), ("_r", -1)) for k, v in dict(leg=("body", (s * 0.14, 0.05, 0.62)), shin=("leg" + n, (s * 0.15, 0.0, 0.36))).items()})


def on(bone, parts):
    """Marks parts as belonging to a bone."""
    for o in parts:
        o["bone"] = bone
    return parts
LEAF = dict(edge="#fff0b0", cavity="#8a3418", wear=0.35, wear_r=0.01, bump=0.08, ao_dist=0.16, scale=2.5, rough=0.75)


def mats():
    paint("bark", dark="#7d5746", mid="#b08660", light="#dcb68a", edge="#f6dcb2", cavity="#4a2c34", wear=0.5, wear_r=0.02,
          bump=0.45, ao_dist=0.2, scale=3, streak=(1.6, 1.6, 0.4), rough=0.85)
    paint("pale", dark="#c4ae9c", mid="#efe0c8", light="#fffaea", edge="#fffdf6", cavity="#6a4450", wear=0.6, wear_r=0.015,
          bump=0.12, ao_dist=0.12, scale=3, cracks=0.7, rough=0.6)
    paint("leafA", dark="#d0551a", mid="#f58a26", light="#ffbe4c", **LEAF)
    paint("leafB", dark="#dc8420", mid="#ffb634", light="#ffe07a", **LEAF)
    paint("leafC", dark="#b8401c", mid="#e8682a", light="#ff9a4a", **LEAF)
    paint("red", dark="#a43e34", mid="#e06a4c", light="#ff9c76", edge="#ffe0c4", cavity="#54202c", wear=0.95, wear_r=0.025,
          bump=0.14, ao_dist=0.25, scale=2, rough=0.5, metal=0.15, worn_metal=0.5)
    paint("iron", dark="#4c5268", mid="#787f98", light="#a6aec4", edge="#dfe4ee", cavity="#2a2638", wear=0.8, wear_r=0.02,
          bump=0.15, ao_dist=0.2, scale=2.4, rough=0.45, metal=0.7)
    paint("steel", dark="#8a93a8", mid="#bcc6d6", light="#e6eef6", edge="#ffffff", cavity="#4a4a62", wear=0.8, wear_r=0.015,
          bump=0.08, ao_dist=0.12, scale=3, rough=0.35, metal=0.6)
    paint("brass", dark="#9a6a2c", mid="#dca044", light="#ffd37a", edge="#fff0be", cavity="#50282c", wear=0.8, wear_r=0.015,
          bump=0.1, ao_dist=0.15, scale=3, rough=0.4, metal=0.8)
    paint("stone", dark="#94898c", mid="#c6b8ac", light="#ece0cc", edge="#fff6e4", cavity="#56465a", wear=0.85, wear_r=0.04,
          bump=0.35, ao_dist=0.35, cracks=0.85, scale=1.4, rough=0.88)
    paint("mossy", dark="#94898c", mid="#c6b8ac", light="#ece0cc", edge="#fff6e4", cavity="#56465a", top="#e0953c", wear=0.8,
          wear_r=0.04, bump=0.35, ao_dist=0.35, cracks=0.8, scale=1.4, rough=0.88)
    if LITE:  # the game's sun bleaches pale stone, and the paving is grey: warm sandstone keeps its shape and stands apart
        sand = dict(dark="#7e5a4a", mid="#b58a62", light="#d8b27e", edge="#f8dfb0", cavity="#442c3a", wear=0.9, wear_r=0.035, bump=0.4, ao_dist=0.4,
                    cracks=0.9, scale=1.5, rough=0.9, strokes=0.5, pits=0.4, island=0.5)
        paint("stone", **sand)
        paint("mossy", **sand, top="#8d9a3a", crisp_top=True)
    paint("moss", dark="#6f8a34", mid="#a2ba4c", light="#d6e07c", edge="#f6f8b8", cavity="#3c4a28", wear=0.3, wear_r=0.01,
          bump=0.08, ao_dist=0.12, scale=2.5, rough=0.75)
    paint("vine", dark="#66703a", mid="#8e9650", light="#bcbf78", cavity="#3c3c28", wear=0.3, wear_r=0.01, bump=0.2, ao_dist=0.1, scale=4)
    paint("paving", dark="#6d6474", mid="#928894", light="#b2a6a8", edge="#d8c8ba", cavity="#3c3044", wear=0.7, wear_r=0.03,
          bump=0.3, ao_dist=0.3, cracks=0.7, scale=2.2, rough=0.9)
    paint("cloak", dark="#6460a0", mid="#928ecb", light="#c4c0ee", edge="#e8e4ff", cavity="#38305c", wear=0.35, wear_r=0.015,
          bump=0.2, ao_dist=0.25, scale=2, streak=(1.5, 1.5, 0.25), rough=0.85)
    paint("scarf", dark="#c4782c", mid="#f0a93e", light="#ffd37c", edge="#fff0be", cavity="#7a3a20", wear=0.3, wear_r=0.015,
          bump=0.15, ao_dist=0.2, scale=2.5, streak=(1.5, 1.5, 0.25), rough=0.8)
    paint("husk", dark="#b8804c", mid="#e4b478", light="#ffe0ae", edge="#fff2d2", cavity="#7c4a34", wear=0.4, wear_r=0.02,
          bump=0.12, ao_dist=0.12, scale=2.5, streak=(1.5, 1.5, 0.35), rough=0.6)
    paint("glove", dark="#8a5a44", mid="#c08a62", light="#e6b98c", edge="#ffe2bc", cavity="#4c2c2c", wear=0.5, wear_r=0.012,
          bump=0.12, ao_dist=0.1, scale=4, rough=0.7)
    paint("void", dark="#3a2a38", mid="#4a3646", light="#5c4656", cavity="#2a1e2a", wear=0, bump=0.05, rough=0.95)
    paint("glow", dark="#ff2f9e", mid="#ff52b4", light="#ff9ad8", emit=GLOW, bump=0, wear=0, emit_power=4.5)


# ------------------------------------------------------------------ helpers

def aim(ob, at, direction, roll=0.0, scale=None):
    """Point an object's +Z along `direction`, then move its origin to `at`."""
    if scale:
        xf(ob, scale=scale)
    q = Vector(direction).normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
    ob.data.transform(Matrix.Translation(at) @ q @ Matrix.Rotation(math.radians(roll), 4, "Z"))
    return ob


def ball(at, r, mat, rot=(0, 0, 0), sides=20):
    if LITE:
        sides = max(5, sides // 2) if sides < 28 else 16
    s = (r,) * 3 if isinstance(r, (int, float)) else r
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=sides, v_segments=sides // 2 + 2, radius=1)
    return xf(_finish(bm, "ball", mat, 0, 0), at, rot, s)


def fuse(parts, voxel=0.03, smooth=8, rough=0.0, freq=3.0, seed=0):
    """Melt parts into one sculpted skin."""
    bone = parts[0].get("bone")
    ob = group("fused", parts)
    if bone:
        ob["bone"] = bone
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
    if LITE:
        ob.modifiers.new("d", "DECIMATE").ratio = 0.10
        apply(ob)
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
    return sheet(f, 2, 4, mat, 0) if LITE else sheet(f, 4, 6, mat, 0.012)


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
    return tube(pts, [max(r * (1 - i / n) ** 0.8, 0.004) for i in range(n + 1)], mat, 5 if LITE else sides, subdiv=2 if LITE else 5)


def bolt(at, d, r=0.035):
    return aim(cyl(r, 0.04, "brass", 6, 0.008, 1), at, d)


# ------------------------------------------------------------------ rustling

def rustling():
    rnd = random.Random(11)
    p = []
    skin = [on("body", [ball((0, 0.12, 0.50), (0.34, 0.42, 0.31), "bark", (18, 0, 0)), ball((0, -0.20, 0.56), (0.25, 0.24, 0.22), "bark"),
                        ball((0, 0.42, 0.40), (0.22, 0.25, 0.2), "bark")])]
    for s, n in ((-1, "_r"), (1, "_l")):  # long front arms, knuckles down; tucked hind legs
        elbow = (s * 0.45, -0.22, 0.46)
        if LITE:  # separate skins that overlap at a ball in each joint
            skin += [on("arm" + n, [ball((s * 0.27, -0.14, 0.54), 0.15, "bark"), tube([(s * 0.24, -0.12, 0.56), (s * 0.36, -0.165, 0.53), elbow], [0.11, 0.095, 0.085], "bark", 10), ball(elbow, 0.092, "bark")]),
                     on("hand" + n, [ball(elbow, 0.088, "bark"), tube([elbow, (s * 0.475, -0.33, 0.31), (s * 0.47, -0.42, 0.16)], [0.085, 0.085, 0.10], "bark", 10), ball((s * 0.47, -0.46, 0.12), (0.125, 0.14, 0.095), "bark")]),
                     on("leg" + n, [ball((s * 0.28, 0.34, 0.33), (0.13, 0.2, 0.17), "bark", (30, 0, 0)), tube([(s * 0.30, 0.24, 0.26), (s * 0.34, 0.37, 0.18)], [0.09, 0.07], "bark", 8)]),
                     on("shin" + n, [tube([(s * 0.34, 0.39, 0.17), (s * 0.35, 0.33, 0.10), (s * 0.35, 0.24, 0.06)], [0.07, 0.065, 0.075], "bark", 8), ball((s * 0.35, 0.25, 0.07), (0.10, 0.14, 0.085), "bark")])]
        else:
            skin[0] += [ball((s * 0.27, -0.14, 0.54), 0.15, "bark"),
                        tube([(s * 0.24, -0.12, 0.56), elbow, (s * 0.47, -0.42, 0.16)], [0.11, 0.085, 0.10], "bark", 10),
                        ball((s * 0.47, -0.46, 0.12), (0.125, 0.14, 0.095), "bark"),
                        ball((s * 0.28, 0.34, 0.33), (0.13, 0.2, 0.17), "bark", (30, 0, 0)),
                        ball((s * 0.35, 0.25, 0.07), (0.10, 0.14, 0.085), "bark"),
                        tube([(s * 0.30, 0.24, 0.26), (s * 0.35, 0.40, 0.14), (s * 0.35, 0.24, 0.06)], [0.09, 0.06, 0.075], "bark", 8)]
    p += [fuse(b, 0.026, 6, 0.03, 7) for b in skin]
    for s, n in ((-1, "_r"), (1, "_l")):
        for k, a in enumerate((-32, 0, 32)):
            d = Vector((math.sin(math.radians(a)), -math.cos(math.radians(a)), 0))
            o = Vector((s * 0.47, -0.52, 0.12)) + d * 0.04
            p += on("hand" + n, [spike([o, o + d * 0.08 + Vector((0, 0, 0.02)), o + d * 0.15 + Vector((0, 0, -0.07))], 0.046, "pale")])
        for a in (-20, 20):
            d = Vector((math.sin(math.radians(a)), -math.cos(math.radians(a)), 0))
            o = Vector((s * 0.35, 0.20, 0.06))
            p += on("shin" + n, [spike([o, o + d * 0.07 + Vector((0, 0, 0.02)), o + d * 0.13 + Vector((0, 0, -0.04))], 0.028, "pale")])

    # acorn face: chestnut cheeks, a scaly cap, leaf ears and a cheeky grin
    head = Matrix.Translation((0, -0.46, 0.62)) @ Matrix.Rotation(math.radians(-14), 4, "X") @ Matrix.Rotation(math.radians(9), 4, "Y")
    h = [ball((0, 0, 0), (0.265, 0.215, 0.235), "husk", sides=28), ball((0, -0.165, -0.075), (0.135, 0.085, 0.085), "pale"),
         ball((0, -0.245, -0.035), (0.040, 0.030, 0.028), "bark"),
         tube([(-0.105, -0.205, -0.095), (-0.05, -0.243, -0.125), (0.04, -0.246, -0.125), (0.125, -0.198, -0.075)], 0.009, "void", 6),
         box((0.034, 0.020, 0.044), "pale", 0.006, loc=(-0.019, -0.250, -0.166)), box((0.034, 0.020, 0.040), "pale", 0.006, loc=(0.019, -0.250, -0.162))]
    cap = lathe([(0.285, 0.055), (0.305, 0.075), (0.30, 0.115), (0.255, 0.185), (0.16, 0.245), (0.05, 0.27), (0.01, 0.272)], "bark", 24)
    h.append(xf(cap, (0, 0.01, 0.01), (0, 0, 0), (1, 0.88, 1)))
    for row, (z, r, m) in enumerate(((0.085, 0.305, 20), (0.135, 0.285, 18), (0.185, 0.235, 14), (0.23, 0.165, 9))):  # overlapping cap scales
        for k in range(m):
            a = TAU * (k + 0.5 * (row % 2)) / m
            h.append(ball((r * math.cos(a), 0.01 + 0.88 * r * math.sin(a), z), (0.043, 0.043, 0.026), "bark", (0, 0, math.degrees(a)), 8))
    h.append(tube([(0, 0.01, 0.26), (0.01, 0.02, 0.34), (0.05, 0.03, 0.40)], [0.034, 0.026, 0.030], "bark", 8))
    for s in (-1, 1):
        h.append(ball((s * 0.105, -0.180, 0.030), (0.066, 0.040, 0.066), "void", (0, 0, s * 26)))
        h.append(ball((s * 0.103, -0.196, 0.028), (0.052, 0.036, 0.052), "glow", (0, 0, s * 26)))
        h.append(tube([(s * 0.035, -0.236, 0.078), (s * 0.10, -0.226, 0.108), (s * 0.175, -0.175, 0.128)], [0.017, 0.021, 0.012], "bark", 7))
        h.append(aim(leaf(0.30, 0.17, "leafB", 0.15), (s * 0.25, 0.02, 0.07), (s * 0.85, 0.12, 0.42), s * 25))
    for o in h:
        o.data.transform(head)
    p += on("head", h)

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
        p += on("crown" if up > 0.72 else "tail" if d.y > 0.45 else "back_l" if d.x > 0 else "back_r", [lf])
    for s, n in ((-1, "_r"), (1, "_l")):  # leaf ruffs on the shoulders and wrists
        for k in range(9):
            a = math.radians(-40 + k * 27)
            o = Vector((s * (0.30 + 0.10 * math.cos(a)), -0.16 + 0.11 * math.sin(a), 0.63 + 0.03 * math.cos(a)))
            p += on("arm" + n, [aim(leaf(0.19, 0.13, rnd.choice(["leafA", "leafB", "leafC"]), 0.25), o, (s * (0.55 + 0.5 * math.cos(a)), 0.55 * math.sin(a) + 0.15, 0.25 - 0.1 * k / 9), 180 if k % 2 else 160)])
        for k in range(6):
            a = TAU * k / 6
            o = Vector((s * 0.47 + 0.085 * math.cos(a), -0.36 + 0.07 * math.sin(a), 0.25))
            p += on("hand" + n, [aim(leaf(0.14, 0.10, rnd.choice(["leafA", "leafC"]), 0.2), o, (0.7 * math.cos(a), 0.7 * math.sin(a) + 0.35, 0.75), rnd.uniform(0, 360))])
    for x, L in ((-0.12, 0.34), (0.02, 0.46), (0.15, 0.3)):  # twigs poking out of the mantle
        first = len(p)
        p.append(spike([(x, 0.12, 0.76), (x * 1.6, 0.18, 0.76 + L * 0.55), (x * 1.5 + 0.05, 0.12, 0.76 + L)], 0.026, "bark", 6))
        p.append(spike([(x * 1.5, 0.17, 0.76 + L * 0.5), (x * 1.5 - 0.09, 0.2, 0.76 + L * 0.72), (x * 1.5 - 0.10, 0.18, 0.76 + L * 0.9)], 0.014, "bark", 6))
        lf = leaf(0.17, 0.12, "leafB", 0.2)
        p.append(aim(lf, (x * 1.5 + 0.05, 0.12, 0.74 + L), (0.5, 0.1, 0.6), rnd.uniform(0, 360)))
        on("crown", p[first:])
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
        a, first = 90 + (k - 2) * 52, len(p)
        for r0, r1, z0, z1, ins in ((0.40, 0.67, 0.02, 0.30, 0.09), (0.18, 0.52, 0.27, 0.44, 0.08)):
            p.append(xf(arc(r0, r1, z0, z1, a - 24, a + 24, "red", 6, ins, 0.03), (0, 0.08, 1.0), (0, 0, 0), (1, 1.15, 1)))
        c = math.radians(a)
        for q in (-17, 17):
            b = math.radians(a + q)
            p.append(bolt((0.575 * math.cos(b), 0.08 + 0.66 * math.sin(b), 1.29), (0, 0, 1), 0.028))
        on(("shell_l", "shell_l", "shell_b", "shell_r", "shell_r")[k], p[first:])
    # jaw: hinged red scoop with iron teeth around a furnace throat
    p.append(ball((0, -0.44, 0.97), (0.33, 0.20, 0.20), "void"))
    p.append(ball((0, -0.50, 0.95), (0.22, 0.12, 0.10), "glow"))
    for r0, r1, z0, z1, a0, a1, at, tilt, n in ((0.30, 0.53, 0, 0.17, 200, 340, 1.10, 12, 3), (0.24, 0.57, -0.05, 0.16, 196, 344, 0.66, 20, 5)):
        step, first = (a1 - a0) / n, len(p)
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
        if at < 1:
            on("jaw", p[first:])
    p += on("jaw", [xf(arc(0.1, 0.40, 0.02, 0.12, 180, 360, "iron", 10, 0.03, 0.02), (0, -0.24, 0.68), (20, 0, 0))])
    for k in range(7):
        a = math.radians(212 + k * 19.4)
        c, s = math.cos(a), math.sin(a)
        big = (0.8, 1.45, 0.85, 1.05, 0.7, 1.45, 0.9)[k]
        b = Vector((c * 0.45, -0.24 + s * 0.46, 0.72 + s * -0.16))
        p += on("jaw", [spike([b, b + Vector((c * 0.03, s * 0.03, 0.11 * big)), b + Vector((0, 0, 0.17 * big))], 0.05, "steel", 6)])
        b = Vector((c * 0.42, -0.24 + s * 0.43, 1.10 + s * 0.09))
        p.append(spike([b, b + Vector((c * 0.02, s * 0.02, -0.08)), b + Vector((0, 0, -0.12 * big))], 0.042, "steel", 6))
    # three mismatched lenses
    for x, y, z, r, col in ((-0.20, -0.52, 1.33, 0.10, 1), (0.12, -0.56, 1.32, 0.065, 1), (0.27, -0.49, 1.34, 0.05, 1)):
        d = Vector((x * 0.5, -1, 0.18)).normalized()
        p.append(aim(cyl(r * 1.35, 0.20, "iron", 14, 0.015), Vector((x, y, z)) - d * 0.12, d))
        p.append(aim(arc(r * 0.95, r * 1.5, 0, 0.05, 0, 360, "brass", 14, 0.01, 0.01), Vector((x, y, z)) + d * 0.06, d))
        p.append(ball(Vector((x, y, z)) + d * 0.06, r * 0.92, "glow"))
    # mortar on the back, fed by hoses
    d = Vector((0.0, -0.42, 1)).normalized()
    base, first = Vector((0.05, 0.26, 1.34)), len(p)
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
    on("mortar", p[first:])
    for s in (-1, 1):
        p.append(tube([(s * 0.30, 0.30, 1.36), (s * 0.50, 0.44, 1.62), (s * 0.40, 0.70, 1.50), (s * 0.30, 0.72, 1.12)], 0.055, "iron", 10, ridges=0))
        p.append(tube([(s * 0.18, 0.36, 1.45), (s * 0.26, 0.62, 1.70), (s * 0.14, 0.80, 1.44), (s * 0.12, 0.72, 1.05)], 0.04, "red", 10))
    # exhaust stack with a torn cap
    p += on("stack", [xf(cyl(0.09, 0.45, "iron", 10, 0.015), (-0.34, 0.20, 1.36), (-14, -16, 0)),
                      xf(arc(0.06, 0.125, 0, 0.09, 0, 360, "brass", 10, 0.01, 0.01), (-0.46, 0.30, 1.76), (-14, -16, 0))])
    # four pistoned legs; one is a mismatched iron replacement
    for n, sx, sy, fx, fy in SCRAP_LEGS:
        shell, first = "iron" if n == "_fl" else "red", len(p)
        hip, knee, foot = scrap_leg(sx, sy, fx, fy)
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
        on("leg" + n, p[first:])
        sh, first = foot - knee, len(p)
        p.append(aim(prism([(-0.13, 0), (-0.15, 0.24), (-0.06, sh.length * 0.64), (0.05, sh.length * 0.66), (0.10, 0.28), (0.09, 0)], 0.15, shell, 0.025), knee, sh, 0 if sx > 0 else 0))
        p.append(tube([knee + sh * 0.12 - out * 0.13, knee + sh * 0.6 - out * 0.10], 0.028, "brass", 8))
        p += on("leg" + n, [tube([hip + Vector((0, 0, -0.10)) + out * 0.1, knee + sh * 0.35 - out * 0.10], [0.035, 0.03], "iron", 8)])
        u = sh.normalized()
        p.append(aim(box((0.30, 0.20, 0.09), "iron", 0.02), foot - u * 0.46, u))
        p.append(aim(box((0.31, 0.03, 0.035), "glow", 0.005, 1), foot - u * 0.54 + Vector((0, -0.07, 0)), u))
        for g in (-1, 0, 1):  # three-toed grapple foot
            w = (out + out.cross(Vector((0, 0, 1))) * g * 0.8).normalized()
            b = foot - u * 0.38
            p.append(spike([b, b + w * 0.16 + Vector((0, 0, -0.08)), Vector((b.x, b.y, 0)) + w * 0.20], 0.075, "brass", 8))
        for o in p[first:]:
            if "bone" not in o:
                o["bone"] = "shin" + n
    return p


# ------------------------------------------------------------------ ruinbound

def ruinbound():
    p, at_bone = [], ["body"]

    def to(bone):
        """Everything added from here on belongs to this bone."""
        for o in p:
            if "bone" not in o:
                o["bone"] = at_bone[0]
        at_bone[0] = bone

    def st(size, seed, at, rot=(0, 0, 0), mat="stone", cuts=9, bevel=0.035):
        ob = chisel(size, mat, seed, min(cuts, 6) if LITE else cuts, (0.76, 0.95), bevel)
        xf(ob, (0, 0, -size[2] / 2))
        p.append(xf(ob, at, rot))
    # magenta heart seen through the gaps
    to("heart")
    p.append(ball((0, -0.06, 1.86), (0.30, 0.30, 0.42), "glow"))
    to("body")
    p.append(tube([(0, 0, 1.55), (0.02, 0.0, 1.2), (0, 0, 1.0)], 0.12, "glow", 8))
    # torso: split chest slabs, wide shoulders, small waist
    to("slab_r")
    st((0.78, 0.62, 0.74), 1, (-0.54, -0.10, 1.98), (0, -8, 6), "mossy")
    to("slab_l")
    st((0.70, 0.62, 0.66), 2, (0.54, -0.08, 2.00), (0, 10, -8), "mossy")
    to("chest")
    st((0.62, 0.52, 0.40), 3, (-0.26, -0.10, 1.50), (0, 6, 0))
    st((0.52, 0.50, 0.38), 4, (0.32, -0.08, 1.52), (0, -8, 4))
    st((1.25, 0.50, 0.85), 5, (0.0, 0.34, 1.98), (10, 0, 0), "mossy")
    to("body")
    st((0.86, 0.60, 0.40), 6, (0.02, 0.02, 1.06), (0, 3, 0))
    st((0.40, 0.36, 0.34), 7, (0.0, -0.30, 1.02), (12, 0, 45))
    # head: a carved corbel, sunk between the shoulders
    to("head")
    first = len(p)
    st((0.46, 0.46, 0.52), 8, (0.02, -0.42, 2.38), (10, 5, 4), "stone", 6)
    p.append(xf(box((0.30, 0.03, 0.10), "void", 0), (0.02, -0.645, 2.335), (10, 5, 4)))
    p.append(xf(box((0.52, 0.20, 0.13), "stone", 0.025), (0.02, -0.65, 2.425), (14, 5, 4)))
    for s in (-1, 1):
        p.append(ball((0.02 + s * 0.105, -0.655, 2.375), (0.066, 0.035, 0.032), "glow", (0, s * -16, 0)))
    p.append(xf(box((0.20, 0.10, 0.17), "stone", 0.02, 2, 0.8), (0.0, -0.63, 2.13), (6, 5, 4)))
    look = Matrix.Translation((0, -0.42, 2.28)) @ Matrix.Rotation(math.radians(-20), 4, "X") @ Matrix.Translation((0, 0.42, -2.24))
    for ob in p[first:]:  # chin up, so the face reads from the game camera
        ob.data.transform(look)
    # left shoulder: a broken arch segment used as a pauldron
    to("arm_l")
    for k in range(4):
        a = arc(0.42, 0.80, -0.32, 0.32, k * 33 + 2, k * 33 + 31, "mossy", 4, 0.03, 0.04)
        p.append(xf(a, (0.86, 0.10, 1.98), (90, 0, 0)))
    st((0.44, 0.44, 0.44), 10, (0.90, 0.05, 1.98), (0, 20, 0))
    st((0.40, 0.42, 0.62), 11, (1.12, -0.05, 1.47), (6, -14, 0))
    to("hand_l")
    p.append(ball((1.18, -0.10, 1.13), 0.13, "glow"))
    st((0.54, 0.56, 0.66), 12, (1.25, -0.22, 0.86), (18, -6, 8))
    st((0.36, 0.42, 0.26), 13, (1.28, -0.36, 0.44), (24, 0, 0))
    for k in range(3):
        st((0.13, 0.17, 0.26), 20 + k, (1.14 + k * 0.145, -0.47, 0.24), (24, 0, 0), bevel=0.02, cuts=5)
    # right arm swings a fluted pillar drum on a chain-wrapped wrist
    to("arm_r")
    st((0.62, 0.62, 0.52), 14, (-0.96, 0.02, 2.18), (0, -18, 10), "mossy")
    st((0.40, 0.42, 0.58), 15, (-1.18, -0.10, 1.68), (14, 14, 0))
    to("hand_r")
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
    # a flowering vine slung across the chest like a sash
    to("chest")
    pts = [Vector(q) for q in ((-0.98, -0.20, 2.46), (-0.60, -0.50, 2.10), (-0.05, -0.56, 1.70), (0.42, -0.50, 1.38), (0.66, -0.20, 1.18))]
    p.append(tube(pts, [0.035, 0.045, 0.045, 0.04, 0.025], "vine", 8, wobble=0.3))
    vr = random.Random(8)
    leaves = 20 if LITE else 34
    for k in range(leaves):
        t = k / leaves * 4
        i = min(int(t), 3)
        o = pts[i].lerp(pts[i + 1], t - i)
        p.append(aim(leaf(vr.uniform(0.13, 0.19), 0.11, vr.choice(["moss", "moss", "leafB"]), 0.25), o, (vr.uniform(-1, 1), -0.75, vr.uniform(-0.9, 0.7)), vr.uniform(-40, 40)))
    # legs
    for s, fy, seed in ((-1, -0.22, 30), (1, 0.16, 40)):
        if LITE:  # it walks: both knees forward, feet side by side
            fy = -0.02
        n = "_l" if s > 0 else "_r"
        to("leg" + n)
        st((0.44, 0.48, 0.50), seed, (s * 0.38, fy * 0.5 + 0.02, 0.78), (-8 if fy < 0 else 8, s * -8, 0))
        to("shin" + n)
        p.append(ball((s * 0.42, -0.10 if LITE else fy * 0.8, 0.50), 0.13, "glow"))
        st((0.50, 0.54, 0.42), seed + 1, (s * 0.45, fy, 0.30), (0, 0, s * 8), "mossy")
        st((0.60, 0.74, 0.22), seed + 2, (s * 0.46, fy - 0.08, 0.10), (0, 0, s * 8), bevel=0.03)
    # loose rubble held in orbit
    to("rubble")
    for k, (x, y, z, r) in enumerate(((-0.55, 0.2, 2.72, 0.17), (0.35, 0.35, 2.70, 0.13), (1.62, 0.2, 1.62, 0.12), (-1.62, 0.28, 1.7, 0.14), (0.05, 0.5, 2.92, 0.09))):
        st((r * 1.3, r, r * 1.1), 60 + k, (x, y, z), (k * 40, k * 25, k * 60), bevel=0.012, cuts=8)
    # an autumn sapling rooted in the back, so it carries the forest with it
    to("sapling")
    rnd = random.Random(4)
    p.append(tube([(0.42, 0.36, 2.25), (0.50, 0.42, 2.55), (0.42, 0.40, 2.85), (0.52, 0.42, 3.05)], [0.07, 0.05, 0.035, 0.015], "bark", 8))
    p.append(tube([(0.47, 0.42, 2.6), (0.66, 0.42, 2.8), (0.74, 0.4, 2.98)], [0.035, 0.025, 0.01], "bark", 8))
    for c, r, n in (((0.46, 0.42, 3.02), 0.28, 60), ((0.76, 0.40, 2.95), 0.20, 36), ((0.30, 0.42, 2.82), 0.16, 26)):
        for k in range(n * 2 // 3 if LITE else n):
            dd = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0.25, 0.8))).normalized()
            L = rnd.uniform(0.13, 0.19) * (1.2 if LITE else 1)
            p.append(aim(leaf(L, L * 0.75, rnd.choice(["leafA", "leafB", "leafA", "leafC"]), 0.3), Vector(c) + dd * r * rnd.uniform(0.6, 0.95), dd + Vector((rnd.gauss(0, .5), rnd.gauss(0, .5), -0.35)), rnd.uniform(0, 360)))
    to("")
    return p


# ------------------------------------------------------------------ lampwright

def lampwright():
    p, few = [], 2 if LITE else 1

    def mark(bone, first):
        for o in p[first:]:
            if "bone" not in o:
                o["bone"] = bone

    # long work coat, neatly hemmed, over a round boiler of a body
    def coat(grow, z1, r1, gap):
        def f(u, v):
            a = -math.pi / 2 + gap * v + (TAU - 2 * gap * v) * u
            r = 0.19 + (r1 - 0.19) * v ** 1.25 + grow + 0.10 * math.sin(math.pi * min(1, v * 1.6)) * (1 - v)
            r *= 1 + 0.045 * v * math.sin(a * 8)
            return (math.cos(a) * r, math.sin(a) * r * 0.88 + 0.10 * v * v, 1.66 + (z1 - 1.66) * v)
        return f
    p.append(sheet(coat(0, 0.34, 0.47, 0.30), 72 // few, 20 // few, "cloak", 0.035))
    p.append(sheet(lambda u, v: Vector(coat(0.012, 0.34, 0.47, 0.30)(u, 0.93 + 0.075 * v)), 72 // few, 2, "scarf", 0.045))
    mark("coat", 0)
    p.append(xf(lathe([(0.10, 0.45), (0.25, 0.55), (0.29, 0.85), (0.27, 1.2), (0.20, 1.5)], "iron", 20), (0, 0.04, 0)))
    for k in range(4):
        z = 1.40 - k * 0.17
        for s in (-1, 1):
            p.append(ball((s * (0.075 + 0.012 * k), -0.235 - 0.022 * k, z), (0.026, 0.016, 0.026), "brass", sides=10))
            p[-1]["bone"] = "coat"
    for s in (-1, 1):  # sturdy boots
        n, first = "_l" if s > 0 else "_r", len(p)
        p.append(tube([(s * 0.14, 0.05, 0.66), (s * 0.15, 0.0, 0.36)], [0.085, 0.082], "iron", 12 // few))
        mark("leg" + n, first)
        p.append(tube([(s * 0.15, 0.0, 0.40), (s * 0.155, 0.0, 0.14)], [0.08, 0.10], "iron", 12 // few))
        p.append(fuse([ball((s * 0.155, -0.02, 0.10), (0.115, 0.13, 0.10), "glove"), ball((s * 0.165, -0.15, 0.075), (0.11, 0.13, 0.078), "glove")], 0.02, 4))
        p.append(xf(box((0.23, 0.42, 0.045), "iron", 0.015), (s * 0.16, -0.08, 0.0)))
        p.append(xf(arc(0.095, 0.125, 0, 0.05, 0, 360, "brass", 16, 0.01, 0.01), (s * 0.153, 0.0, 0.24)))
        mark("shin" + n, first)
    first = len(p)
    # short shoulder cape with a scalloped edge
    def cape(u, v):
        a = TAU * u
        r = 0.10 + 0.34 * math.sin(min(1, v) * 1.42)
        return (math.cos(a) * r * 1.12, math.sin(a) * r * 0.84 + 0.02, 1.80 - 0.34 * v ** 1.8 - 0.03 * v * abs(math.sin(a * 6)))
    p.append(sheet(cape, 96 // few, 12 // few, "cloak", 0.035))
    p.append(sheet(lambda u, v: Vector(cape(u, 0.90 + 0.11 * v)) + Vector((0, 0, 0.004)), 96 // few, 2, "scarf", 0.045))
    # chunky knitted scarf, one end blowing back
    p.append(tube([(0.19 * math.cos(a), 0.165 * math.sin(a) + 0.0, 1.83 + 0.02 * math.sin(a * 2)) for a in [TAU * k / 12 for k in range(13)]], 0.075, "scarf", 10, ridges=5, ridge=0.10, twist=0.5, subdiv=4 // few))
    p.append(tube([(0.10, -0.17, 1.80), (0.15, -0.30, 1.66), (0.17, -0.31, 1.48), (0.18, -0.30, 1.30)], [0.055, 0.065, 0.07, 0.075], "scarf", 10, ridges=5, ridge=0.10))
    mark("cape", first)
    p.append(tube([(0.12, 0.14, 1.84), (0.28, 0.36, 1.86), (0.40, 0.56, 1.76), (0.55, 0.74, 1.80)], [0.055, 0.065, 0.07, 0.075], "scarf", 10, ridges=5, ridge=0.10))
    p[-1]["bone"] = "scarf"

    # head: a street lamp with round spectacles for eyes
    H = [lathe([(0.02, -0.04), (0.13, -0.03), (0.19, 0.02), (0.20, 0.06), (0.05, 0.07)], "brass", 8, 0.01),
         lathe([(0.05, 0.05), (0.13, 0.10), (0.165, 0.22), (0.15, 0.34), (0.07, 0.41)], "glow", 20)]
    for k in range(6):
        a = TAU * (k + 0.5) / 6
        c, s = math.cos(a), math.sin(a)
        H.append(tube([(c * 0.18, s * 0.18, 0.05), (c * 0.215, s * 0.215, 0.23), (c * 0.19, s * 0.19, 0.43)], 0.017, "iron", 8))
    H.append(lathe([(0.02, 0.41), (0.22, 0.41), (0.33, 0.425), (0.335, 0.45), (0.22, 0.50), (0.15, 0.60), (0.13, 0.66), (0.02, 0.67)], "iron", 24, 0.012))
    H.append(arc(0.145, 0.19, 0.50, 0.545, 0, 360, "scarf", 24, 0.01, 0.008))
    H.append(lathe([(0.02, 0.66), (0.055, 0.68), (0.06, 0.72), (0.03, 0.76), (0.004, 0.77)], "brass", 12))
    for s in (-1, 1):
        e = Vector((s * 0.088, -0.205, 0.235))
        d = Vector((s * 0.22, -1, 0.10)).normalized()
        H.append(aim(arc(0.055, 0.083, -0.02, 0.035, 0, 360, "brass", 20, 0.008, 0.008), e, d))
        H.append(aim(cyl(0.060, 0.02, "pale", 20, 0.004), e - d * 0.01, d))
        H.append(aim(cyl(0.030, 0.012, "iron", 16, 0.004), e + d * 0.012 + Vector((-s * 0.008, 0, -0.006)), d))
        H.append(xf(box((0.13, 0.03, 0.026), "iron", 0.008), e + Vector((s * 0.004, -0.045, 0.072)), (0, -s * 16, s * 10)))
    H.append(tube([(-0.02, -0.232, 0.235), (0, -0.242, 0.245), (0.02, -0.232, 0.235)], 0.012, "brass", 6))
    M = Matrix.Translation((0, -0.04, 1.90)) @ Matrix.Diagonal((1.3, 1.3, 1.3, 1)) @ Matrix.Rotation(math.radians(-9), 4, "X") @ Matrix.Rotation(math.radians(-7), 4, "Y")
    for o in H:
        o.data.transform(M)
    p += on("head", H)

    def arm(n, a, b, c, grip):
        """Sleeve with a turned cuff and a big work glove closed round something at `grip`."""
        a, b, c, grip = Vector(a), Vector(b), Vector(c), Vector(grip)
        d = (c - b).normalized()
        q = [ball(b, 0.094, "cloak"), tube([b, c], [0.092, 0.115], "cloak", 14 // few), tube([c - d * 0.07, c + d * 0.01], [0.128, 0.135], "scarf", 14), tube([c - d * 0.05, c + d * 0.07], 0.06, "glove", 10)]
        q.append(fuse([ball(c + d * 0.11, 0.082, "glove"), ball(grip, (0.085, 0.085, 0.092), "glove"), ball(grip + Vector((0, -0.05, 0.06)), (0.05, 0.05, 0.045), "glove")], 0.018, 4))
        return on("arm" + n, [tube([a, b], [0.105, 0.09], "cloak", 14 // few)]) + on("hand" + n, q)

    def lantern(o, k=1.0):
        q = [lathe([(0.01, 0.0), (0.085, 0.0), (0.10, 0.03), (0.03, 0.05)], "iron", 8, 0.006), ball((0, 0, 0.12), (0.066, 0.066, 0.08), "glow", sides=14),
             lathe([(0.02, 0.20), (0.115, 0.20), (0.14, 0.215), (0.06, 0.28), (0.015, 0.30)], "iron", 12, 0.006),
             tube([(-0.05, 0, 0.27), (-0.045, 0, 0.34), (0, 0, 0.37), (0.045, 0, 0.34), (0.05, 0, 0.27)], 0.010, "brass", 6)]
        for i in range(6):
            a = TAU * i / 6
            q.append(tube([(0.08 * math.cos(a), 0.08 * math.sin(a), 0.02), (0.1 * math.cos(a), 0.1 * math.sin(a), 0.21)], 0.009, "brass", 5))
        return [xf(x, o, scale=k) for x in q]
    # one hand holds a lantern out, the other a lamp post for a walking staff
    p += arm("_r", (-0.26, 0.02, 1.62), (-0.50, -0.02, 1.36), (-0.56, -0.28, 1.42), (-0.57, -0.44, 1.46))
    p += on("lantern", lantern((-0.57, -0.47, 0.98), 1.25))
    sx, sy = 0.58, -0.42
    p += arm("_l", (0.26, 0.02, 1.62), (0.52, 0.02, 1.34), (0.56, -0.24, 1.26), (sx, sy, 1.26))
    first = len(p)
    p.append(tube([(sx, sy, 0.03), (sx, sy, 1.2), (sx, sy, 2.10), (sx + 0.05, sy, 2.42), (sx + 0.24, sy, 2.56), (sx + 0.42, sy, 2.46), (sx + 0.44, sy, 2.36)], [0.036, 0.034, 0.032, 0.032, 0.030, 0.026, 0.02], "iron", 12 // few, subdiv=6 // few))
    p.append(lathe([(0.02, 0), (0.075, 0.0), (0.08, 0.03), (0.05, 0.09), (0.04, 0.14)], "brass", 12, 0.006, loc=(sx, sy, 0)))
    for z in (0.55, 0.98, 1.58, 2.02):
        p.append(cyl(0.054, 0.06, "brass", 12, 0.01, loc=(sx, sy, z)))
    mark("hand_l", first)
    p += on("lamp", lantern((sx + 0.44, sy, 1.99)))
    # tool belt: oil can, spare wick tins
    p.append(xf(arc(0.285, 0.325, 0, 0.06, 0, 360, "glove", 28, 0.01, 0.01), (0, 0.04, 1.10), (3, 4, 0), (1.0, 0.92, 1)))
    p.append(xf(box((0.10, 0.03, 0.085), "brass", 0.012), (0, -0.275, 1.09)))
    for x, y, m, h in ((-0.17, -0.235, "red", 0.14), (0.19, -0.23, "brass", 0.12), (0.27, -0.14, "steel", 0.15)):
        p.append(cyl(0.05, h, m, 14, 0.012, loc=(x, y, 0.96)))
        p.append(cyl(0.022, 0.04, "brass", 8, 0.004, loc=(x, y, 0.96 + h)))
    return p


ALL = {"rustling": rustling, "scrapjaw": scrapjaw, "ruinbound": ruinbound, "lampwright": lampwright}


def build(names=None):
    reset()
    mats()
    return [group(n, ALL[n](), (i * 4.0 - 6, 0, 0)) for i, n in enumerate(names or ALL)]


def build_play(name):
    """Game version: one mesh per bone, each measured in the shared model space."""
    global LITE
    LITE = True
    finish = kit._finish
    kit._finish = globals()["_finish"] = lambda bm, n, mat, bevel, segments, smooth=True: finish(bm, n, mat, bevel, min(segments, 1), smooth)
    reset()
    mats()
    parts = {}
    for o in ALL[name]():
        parts.setdefault(o.get("bone", "body"), []).append(o)
    assert set(parts) == set(RIG[name]), set(parts) ^ set(RIG[name])
    # limbs stand apart while baking so joints are not painted with each other's shadow; the rest shades itself in place
    out, x = [], 3.0
    for bone, obs in parts.items():
        limb = bone.split("_")[0] in ("arm", "hand", "leg", "shin", "head", "mortar", "jaw", "slab", "lantern", "lamp", "heart")
        out.append(group(bone, obs, (x if limb else 0, 0, 0)))
        x += 2.0 if limb else 0
        print(name, bone, sum(len(p.vertices) - 2 for p in out[-1].data.polygons), "tris", flush=True)
    return out


def joint(name, parts):
    """Moves every part's origin to its joint and hangs it on its parent."""
    by = {o.name: o for o in parts}
    for b, (parent, at) in RIG[name].items():
        by[b].data.transform(Matrix.Translation(-Vector(at)))
        by[b].parent = by[parent] if parent else None
        by[b].location = Vector(at) - (Vector(RIG[name][parent][1]) if parent else Vector())


if __name__ == "__main__":
    # one atlas each, so detail holds up when the camera zooms in
    draft, prev = args()
    picked = [a for a in sys.argv[1:] if a in ALL] or list(ALL)
    if "--play" in sys.argv:
        kit.OUT = os.path.join(kit.OUT, "enemies")
        for n in [n for n in picked if n in RIG]:
            bake(n, build_play(n), 1024, spp=8, emissive=True, margin=0.003, draft=draft, settle=lambda parts: joint(n, parts))
        sys.exit()
    # full detail models stay out of public/ so players do not download them
    kit.OUT = os.path.join(ROOT, "art", "enemies")
    if prev:
        preview("enemies", build(picked), prev, cam=(2, -15, 8), look=(-0.2, 0, 1.1), fov=48, res=(1600, 700), spp=8)
    else:
        for n in picked:
            bake("enemy_" + n, build([n]), 1024, spp=8, emissive=True, draft=draft)
