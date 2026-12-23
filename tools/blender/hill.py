"""The Wandering Hill: the giant of a world event. A hill that stood up: calm boulders held together by moss and roots, with one maple on its shoulder.

Every moving part is its own rigid mesh around its joint, as for the bosses (see gatewarden.py). Written in rest-pose space (Z up, facing -Y,
ground at z = 0), resting on its knuckles; joints go to hill.json together with the maple's leaf clumps, which the game grows itself.
Crystals of the Glare are parts of their own, so the game can break them off. The eyes keep their amber: nothing is tinted.

Usage: python hill.py [--draft] [--preview=FILE.png] [--back | --top]
"""
import json

from kit import *
from kit import _finish
from enemies import aim, ball

J = {  # joint: (parent, position)
    "hips": (None, (0, 1.55, 2.75)), "chest": ("hips", (0, 0.55, 3.25)), "head": ("chest", (0, -1.55, 3.75)), "tree": ("chest", (1.25, 0.85, 5.75)),
}
for s, n in ((1, "L"), (-1, "R")):
    J["upper" + n] = ("chest", (s * 2.35, -0.45, 4.15))
    J["fore" + n] = ("upper" + n, (s * 3.02, 0.10, 2.70))
    J["hand" + n] = ("fore" + n, (s * 3.05, -0.75, 0.80))
    J["thigh" + n] = ("hips", (s * 1.30, 1.60, 2.55))
    J["shin" + n] = ("thigh" + n, (s * 1.62, 1.05, 1.52))
    J["foot" + n] = ("shin" + n, (s * 1.62, 1.62, 0.52))
    J["glareFore" + n] = ("fore" + n, (s * 3.55, -0.95, 1.75))
    J["glareShin" + n] = ("shin" + n, (s * 2.25, 1.25, 1.15))
J["glareBack"] = ("chest", (-1.75, -0.95, 5.35))

# leaf clumps of the maple: x, y, z, radius, height, around its joint (grown by canopy() in src/world/foliage.ts)
PADS = [(0.10, 0.05, 2.05, 1.05, 0.72), (-0.85, 0.10, 1.65, 0.82, 0.58), (0.95, -0.25, 1.60, 0.85, 0.58), (0.10, -0.90, 1.50, 0.78, 0.54), (0.25, 0.85, 1.55, 0.80, 0.55)]


def mats():
    stone = dict(dark="#594b49", mid="#80706a", light="#a7937f", edge="#e2c08e", cavity="#291e2e", wear=0.8, wear_r=0.10, bump=0.45, ao_dist=1.1, cracks=0.55,
                 scale=0.55, rough=0.9, strokes=0.35, pits=0.25, runs=0.35, run_col="#4c3d3e", lichen=0.25, lichen_col="#b9a36c", calm=0.35)
    paint("stone", **stone, top="#c39a58", crisp_top=True, rise=(0.0, 5.6, 0.34))
    paint("low", **{**stone, "dark": "#4c4144", "mid": "#6d6060", "light": "#93827a"}, top="#8a8a44", crisp_top=True)
    paint("moss", dark="#544a26", mid="#7c6b30", light="#a58a45", edge="#d6b56c", cavity="#33291f", wear=0.35, wear_r=0.05, bump=0.9, ao_dist=0.4, scale=1.5, rough=0.95)
    paint("root", dark="#4e3730", mid="#7a5945", light="#a5815c", edge="#cfab7c", cavity="#271a22", wear=0.5, wear_r=0.03, bump=0.4, ao_dist=0.25, scale=1.6, streak=(5, 5, 0.6), rough=0.9)
    paint("void", dark="#3a2a30", mid="#48353a", light="#574244", cavity="#2a1d24", wear=0, bump=0.05, rough=0.95)
    paint("eye", dark="#ffb03c", mid="#ffc45a", light="#ffe0a0", emit="#ffa826", bump=0, wear=0)
    paint("glint", dark="#fff0c8", mid="#fff6dc", light="#ffffff", emit="#fff0c8", bump=0, wear=0)
    paint("pupil", dark="#4a1e0c", mid="#5c280e", light="#743714", bump=0, wear=0)
    # cut stone, not a lamp: every facet has one of three tones, and a pale heart shows at the foot. `own` is how much light it gives itself.
    for name, dark, mid, light, own in (("glare", "#d8327e", "#ea4a94", "#f86cad", 0.62), ("glare_lit", "#fa78b4", "#ff98c8", "#ffbedd", 0.75), ("glare_deep", "#7c164c", "#981f60", "#b43274", 0.50), ("glare_core", "#ffa8cf", "#ffc2de", "#ffe0ee", 0.7)):
        paint(name, dark=dark, mid=mid, light=light, edge="#ffd0e4", emit=mid, bump=0.03, wear=0.4, wear_r=0.02, rough=0.3)
        between(name, "R_emit", lambda g, c, k=own: g.mix(k, (0, 0, 0), c))
    # the Glare has soaked into the stone and moss round every group of crystals
    for name in ("stone", "low", "moss"):
        between(name, "R_color", lambda g, c: g.mix(g.m("MULTIPLY", g.n("ShaderNodeAttribute", attribute_name="soaked").outputs["Fac"], 0.22), c, srgb("#c4447e")))


def rock(at, r, seed, mat="stone", cuts=10, depth=(0.86, 1.02), bevel=0.10, rot=(0, 0, 0)):
    """Boulder with half sizes `r` centred on `at`: a block whose corners and edges have long worn away, with a few flat breaks."""
    rnd = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2)
    ways = [(Vector((x, y, z)), 1.10) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    ways += [(Vector(v), 1.13) for a in (-1, 1) for b in (-1, 1) for v in ((a, b, 0), (a, 0, b), (0, a, b))]
    cut = [((v + Vector((rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3)))).normalized(), d * rnd.uniform(0.92, 1.06)) for v, d in ways]
    cut += [(Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 0.8))).normalized(), rnd.uniform(*depth)) for _ in range(cuts)]
    for n, d in cut:
        res = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-4, plane_co=n * d, plane_no=n, clear_outer=True)
        edges = [e for e in res["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
        if edges:
            bmesh.ops.holes_fill(bm, edges=edges, sides=0)
    for v in bm.verts:
        v.co = Vector((v.co.x * r[0], v.co.y * r[1], v.co.z * r[2]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=min(r) * 0.12)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(4), verts=bm.verts, edges=bm.edges)
    return xf(_finish(bm, "rock", mat, bevel, 2), at, rot)


def cap(ob, least=0.35, thick=0.09, voxel=0.11, seed=0, keep=lambda p: True):
    """Moss lying on whatever of a boulder faces the sky: a ragged, slightly swollen copy of its upper side."""
    c = ob.copy()
    c.data = ob.data.copy()
    bpy.context.collection.objects.link(c)
    m = c.modifiers.new("r", "REMESH")
    m.mode, m.voxel_size = "VOXEL", voxel
    s = c.modifiers.new("s", "SMOOTH")
    s.factor, s.iterations = 0.5, 4
    apply(c)
    bm = bmesh.new()
    bm.from_mesh(c.data)
    bm.normal_update()
    off = Vector((seed, 0, 0))
    grown = {v: v.normal.z + 0.42 * noise.noise(v.co * 0.9 + off) + 0.22 * noise.noise(v.co * 2.6 + off) - least for v in bm.verts}
    shift = {v: v.normal * (thick * min(1, max(-0.6, grown[v] * 5)) * (1 + 0.5 * noise.noise(v.co * 3.1 + off))) for v in bm.verts}
    gone = [f for f in bm.faces if all(grown[v] < 0 for v in f.verts) or not keep(f.calc_center_median())]
    for v, d in shift.items():
        v.co += d
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    bm.to_mesh(c.data)
    bm.free()
    c.data.materials.clear()
    c.data.materials.append(MATS["moss"])
    d = c.modifiers.new("d", "DECIMATE")
    d.ratio = 0.45
    apply(c)
    for p in c.data.polygons:
        p.use_smooth, p.material_index = True, 0
    return c


def between(name, node, change):
    """Slip one more step in before a finished paint's output."""
    g = G.__new__(G)  # a plain G() would start the paint over
    g.t = MATS[name].node_tree
    end = g.t.nodes[node].inputs[0]
    g.put(end, change(g, end.links[0].from_socket))


def soak(P):
    """Write how near every point of the body is to a group of crystals, for the paint to use."""
    at = [(Vector(p), 1.5 if k == "glareBack" else 1.15) for k, (_, p) in J.items() if k.startswith("glare")]
    for o in (o for k, v in P.items() if not k.startswith("glare") for o in v):
        near = o.data.attributes.new("soaked", "FLOAT", "POINT")
        for v, d in zip(o.data.vertices, near.data):
            t = max(1 - (o.matrix_basis @ v.co - p).length / far for p, far in at)
            t = min(max(t * 1.5, 0), 1)
            d.value = t * t * (3 - 2 * t)


def cut_crystal(L, r):
    """A crystal in four rings: pale at the foot, then facets that take turns between the three tones up to the point."""
    n, bm = 6, bmesh.new()
    rings = [[bm.verts.new((r * k * math.cos(TAU * i / n), r * k * math.sin(TAU * i / n), z * L)) for i in range(n)] for k, z in ((0.60, 0), (0.84, 0.30), (1, 0.60))]
    top = bm.verts.new((r * 0.10, r * 0.07, L))
    tone = (1, 0, 2, 0, 1, 2)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i])).material_index = 3
        bm.faces.new((rings[1][i], rings[1][j], rings[2][j], rings[2][i])).material_index = tone[i]
        bm.faces.new((rings[2][i], rings[2][j], top)).material_index = tone[(i + 1) % n]
    c = _finish(bm, "crystal", "glare", 0, 0, smooth=False)
    for m in ("glare_lit", "glare_deep", "glare_core"):
        c.data.materials.append(MATS[m])
    return c


def fuse(obs, mat, voxel=0.05):
    """One soft body out of several overlapping ones."""
    bm = bmesh.new()
    for o in obs:
        o.data.transform(o.matrix_basis)
        bm.from_mesh(o.data)
        bpy.data.objects.remove(o)
    c = _finish(bm, "fused", mat, 0, 0)
    m = c.modifiers.new("r", "REMESH")
    m.mode, m.voxel_size = "VOXEL", voxel
    s = c.modifiers.new("s", "SMOOTH")
    s.factor, s.iterations = 0.5, 7
    d = c.modifiers.new("d", "DECIMATE")
    d.ratio = 0.35
    apply(c)
    for p in c.data.polygons:
        p.use_smooth, p.material_index = True, 0
    return c


def shards(at, out, size, seed):
    """A chunky group of crystals growing out of `at` along `out`: one large, the rest leaning away from it."""
    rnd, out, ps = random.Random(seed), Vector(out).normalized(), []
    side = out.orthogonal().normalized()
    for k in range(5):
        big = k == 0
        turn = Matrix.Rotation(TAU * k / 4 + rnd.uniform(-0.3, 0.3), 3, out)
        way = out if big else (out + turn @ side * rnd.uniform(0.55, 0.95)).normalized()
        L = size * (1.22 if big else rnd.uniform(0.46, 0.66))
        ps.append(aim(cut_crystal(L, L * (0.165 if big else 0.21)), Vector(at) + (Vector() if big else turn @ side * size * 0.16) - way * L * 0.02, way, rnd.uniform(0, 60)))
    return ps


def build():
    P = {k: [] for k in J}
    add = lambda k, *o: P[k].extend(o)

    # --- the back: one huge calm boulder that carries the meadow, a second behind it
    hump = rock((0.05, 0.55, 4.45), (2.75, 2.25, 1.85), 11, cuts=13, bevel=0.16)
    add("chest", hump, cap(hump, 0.30, 0.13, 0.16, 3))
    chin = rock((0, -1.05, 3.45), (1.55, 1.05, 0.98), 12)
    add("chest", chin)
    for s, k in ((1, 21), (-1, 22)):  # plates between back and shoulders
        o = rock((s * 1.75, -0.95, 4.75), (0.95, 0.90, 0.85), k, rot=(0, s * 14, s * 20))
        add("chest", o, cap(o, 0.42, 0.07, 0.10, k))
    for k, (x, y, z, r) in enumerate([(-0.75, -1.75, 4.25, 0.42), (0.72, -1.78, 4.20, 0.46), (0.05, -1.72, 4.62, 0.40)]):  # rubble at the neck
        add("chest", rock((x, y, z), (r, r * 0.9, r * 0.8), 30 + k, cuts=6, bevel=0.05))
    nape = rock((0, -1.30, 4.62), (1.05, 0.95, 0.52), 34, cuts=8, bevel=0.10, rot=(16, 0, 0))  # closes the slope from back to brow: a hill first, a creature second
    add("chest", nape, cap(nape, 0.35, 0.09, 0.10, 34))
    # roots that hold it together: down from the tree over the shoulder, and round the chest
    add("chest", tube([(1.25, 0.8, 6.15), (1.75, 0.1, 5.98), (2.25, -0.75, 5.35), (2.35, -1.35, 4.5), (1.7, -1.75, 3.7)], [0.24, 0.20, 0.16, 0.12, 0.05], "root", 9, ridges=4, twist=0.5))
    add("chest", tube([(1.2, 0.9, 6.15), (0.5, 0.2, 6.22), (-0.2, -0.6, 6.0), (-0.55, -1.35, 5.3), (-0.6, -1.95, 4.3)], [0.22, 0.17, 0.14, 0.10, 0.04], "root", 9, ridges=4, twist=0.4))
    add("chest", tube([(1.35, 0.9, 6.1), (1.95, 1.5, 5.8), (2.35, 1.9, 4.9), (2.2, 2.2, 3.9)], [0.22, 0.17, 0.12, 0.04], "root", 9, ridges=4, twist=0.5))
    add("chest", tube([(1.1, 1.0, 6.1), (0.5, 1.8, 6.0), (0.2, 2.5, 5.2), (0.4, 2.75, 4.2)], [0.20, 0.15, 0.10, 0.04], "root", 9, ridges=4, twist=0.5))

    # --- hips
    hip = rock((0, 1.75, 2.95), (1.70, 1.45, 1.25), 41, cuts=11, bevel=0.12)
    add("hips", hip, cap(hip, 0.45, 0.09, 0.13, 6))
    add("hips", rock((0, 2.95, 2.45), (0.75, 0.55, 0.62), 42, cuts=7, bevel=0.07))

    # --- head: low between the shoulders, a stone brow over kind eyes
    skull = rock((0, -2.35, 3.88), (1.00, 0.98, 0.80), 51, cuts=9, bevel=0.10)
    add("head", skull)
    add("head", rock((0, -2.72, 3.18), (0.82, 0.70, 0.42), 52, "stone", 7, bevel=0.08, rot=(8, 0, 0)))  # jaw
    add("head", rock((0, -3.34, 3.52), (0.24, 0.24, 0.26), 53, "stone", 5, bevel=0.05, rot=(-14, 0, 0)))  # nose
    for s in (-1, 1):
        brow = rock((s * 0.46, -3.10, 4.24), (0.56, 0.36, 0.19), 54 + s, "stone", 4, bevel=0.06, rot=(10, s * 13, s * -12))
        add("head", brow)
        e, d = Vector((s * 0.45, -3.24, 3.84)), Vector((s * 0.26, -1, 0.16))
        add("head", aim(ball((0, 0, 0), (0.29, 0.25, 0.14), "void", sides=20), e - d.normalized() * 0.03, d), aim(ball((0, 0, 0), (0.20, 0.20, 0.12), "eye", sides=18), e + d.normalized() * 0.055, d))
        add("head", aim(ball((0, 0, 0), (0.112, 0.122, 0.05), "pupil", sides=16), e + d.normalized() * 0.145 + Vector((-s * 0.02, 0, -0.03)), d))
        add("head", aim(ball((0, 0, 0), (0.034, 0.034, 0.02), "glint", sides=10), e + d.normalized() * 0.185 + Vector((-0.05, 0, 0.035)), d))  # the light it looks into
        add("head", rock((s * 0.46, -3.27, 4.06), (0.31, 0.20, 0.125), 90 + s, "stone", 3, bevel=0.05, rot=(-8, s * 21, 0)))  # a heavy lid, lower at the outer corner
        add("head", rock((s * 0.72, -2.95, 3.48), (0.34, 0.32, 0.28), 57 + s, "stone", 6, bevel=0.06))  # cheek
    # a full, soft beard of moss, longest in the middle
    lobes = [ball((x, -3.16 + 0.42 * x * x, 3.02 - L * 0.62), (0.21, 0.20, L), "moss", sides=14) for x, L in ((-0.66, 0.30), (-0.44, 0.44), (-0.21, 0.54), (0.03, 0.58), (0.25, 0.53), (0.47, 0.43), (0.67, 0.29))]
    add("head", fuse(lobes, "moss"))

    # --- the maple's trunk
    t = Vector(J["tree"][1])
    add("tree", tube([t + Vector(p) for p in ((0, 0, -0.1), (0.05, 0, 0.45), (-0.05, 0.05, 0.95), (0.08, 0.0, 1.6))], [0.36, 0.23, 0.19, 0.10], "root", 12, ridges=5, twist=0.35))
    for x, y, z, r, _ in PADS[1:]:
        add("tree", tube([t + Vector((0, 0, 0.75)), t + Vector((x * 0.45, y * 0.45, z * 0.72)), t + Vector((x * 0.85, y * 0.85, z * 0.95))], [0.13, 0.09, 0.04], "root", 8))

    for s, n in ((1, "L"), (-1, "R")):
        a, b, c = (Vector(J[k + n][1]) for k in ("upper", "fore", "hand"))
        q = 60 if s > 0 else 80
        # --- arms: a great shoulder, a small elbow, a heavy forearm and a fist
        o = rock(a + Vector((s * 0.35, 0, 0.12)), (1.18, 1.22, 1.12), q + 1, cuts=10, bevel=0.12, rot=(0, s * 12, 0))
        add("upper" + n, o, cap(o, 0.62, 0.10, 0.12, q))
        add("upper" + n, rock((a + b) / 2 + Vector((s * 0.12, 0.05, -0.18)), (0.72, 0.74, 0.80), q + 2, cuts=8, bevel=0.08))
        add("fore" + n, rock(b, (0.62, 0.64, 0.60), q + 3, "stone", 7, bevel=0.07))
        o = rock(b * 0.42 + c * 0.58 + Vector((s * 0.05, 0, 0.05)), (0.94, 0.98, 1.18), q + 4, "stone", 10, bevel=0.11, rot=(-22, 0, 0))
        add("fore" + n, o, cap(o, 0.62, 0.06, 0.10, q + 4))
        add("fore" + n, tube([b + Vector((s * 0.35, 0.45, 0.4)), b + Vector((s * 0.75, 0.0, -0.3)), b + Vector((s * 0.55, -0.95, -0.75)), b + Vector((-s * 0.35, -1.35, -1.15))], [0.11, 0.10, 0.09, 0.03], "root", 8, ridges=3, twist=0.6))
        add("hand" + n, rock(c + Vector((0, -0.12, -0.10)), (1.02, 0.92, 0.70), q + 5, "low", 8, bevel=0.10))
        for k in range(3):
            x = (k - 1) * 0.62
            add("hand" + n, rock(c + Vector((x, -0.92 + abs(x) * 0.14, -0.34)), (0.35, 0.40, 0.44), q + 6 + k, "low", 4, bevel=0.06))
        add("hand" + n, rock(c + Vector((-s * 0.98, -0.42, -0.32)), (0.28, 0.42, 0.34), q + 10, "low", 4, bevel=0.06))
        # --- legs: short and sturdy
        a, b, c = (Vector(J[k + n][1]) for k in ("thigh", "shin", "foot"))
        add("thigh" + n, rock((a + b) / 2 + Vector((s * 0.10, 0.10, 0.12)), (0.88, 0.95, 0.92), q + 11, "stone", 9, bevel=0.10))
        add("shin" + n, rock((b + c) / 2 + Vector((0, 0, 0.05)), (0.70, 0.74, 0.76), q + 12, "low", 8, bevel=0.08))
        add("foot" + n, rock(c + Vector((0, -0.18, -0.10)), (0.80, 1.00, 0.42), q + 13, "low", 7, bevel=0.08))
        for k in range(3):
            add("foot" + n, rock(c + Vector(((k - 1) * 0.47, -1.08 + abs(k - 1) * 0.12, -0.24)), (0.25, 0.32, 0.28), q + 14 + k, "low", 4, bevel=0.05))
        # --- the Glare
        add("glareFore" + n, *shards(J["glareFore" + n][1], (s * 0.75, -0.75, 0.45), 1.65, q + 20))
        add("glareShin" + n, *shards(J["glareShin" + n][1], (s * 1.0, -0.15, 0.45), 1.40, q + 21))
    add("glareBack", *shards(J["glareBack"][1], (-0.45, -0.55, 0.9), 1.95, 99))
    return P


def three(v):
    return [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]


if __name__ == "__main__":
    draft, prev = args()
    reset()
    mats()
    P = build()
    soak(P)
    if prev:
        obs = [group(k, v) for k, v in P.items()]
        for x, y, z, r, h in PADS:  # the leaves only stand in here
            leaves = ball(Vector(J["tree"][1]) + Vector((x, y, z)), (r, r, h), "stone")
            leaves.data.materials[0] = MATS.get("leaves") or paint("leaves", dark="#8a2c12", mid="#c94a15", light="#ec742a")
        cam = (9, 24, 20) if "--back" in sys.argv else (0, -26, 28) if "--top" in sys.argv else (-11, -24, 13)
        preview("hill", obs, prev, cam=cam, look=(0, 0, 3.3), fov=26, res=(1000, 900), spp=8)
        print(sum(len(p.vertices) - 2 for o in obs for p in o.data.polygons), "tris")
    else:
        obs = []
        for i, (k, v) in enumerate(P.items()):  # spread out, so no part shades another in the bake
            for o in v:
                xf(o, tuple(-c for c in J[k][1]))
            obs.append(group(k, v, ((i % 5) * 9, (i // 5) * 9, 0)))
        bake("hill", obs, 2048, spp=8, emissive=True, draft=draft)
        with open(os.path.join(OUT, "hill.json"), "w") as f:
            json.dump({"joints": {k: {"parent": p, "at": three(at)} for k, (p, at) in J.items()},
                       "pads": [[round(x, 3), round(z, 3), round(-y, 3), r, h] for x, y, z, r, h in PADS]}, f, separators=(",", ":"))
