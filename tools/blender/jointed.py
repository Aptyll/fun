"""Enemies that can move: rigid parts on named joints, light enough to appear in numbers.

A Figure collects shapes per joint in one shared model space (facing -Y, feet on z = 0). On export every joint becomes a
node whose origin is its pivot and whose axes match the world at rest, so game code only has to turn nodes.
`fx` points become empty nodes: muzzles, places to spawn effects. A joint made with `spare=True` is an alternative body
(such as a rolled-up ball) that the game should hide until it is needed; it carries {"spare": true} in its extras.
"""
import tempfile
from collections import defaultdict

import enemies
import kit
from enemies import GLOW, aim, ball, smooth01
from kit import *
from kit import _finish

DEST = os.path.join(ROOT, "public", "models", "enemies")


class Figure:
    def __init__(self, name, res=1024):
        self.name, self.res = name, res
        self.joints, self.parts, self.points, self.spares = {}, defaultdict(list), {}, set()

    def joint(self, name, parent, at, spare=False):
        self.joints[name] = (parent, Vector(at))
        if spare:
            self.spares.add(name)
        return name

    def fx(self, name, parent, at):
        self.points["fx_" + name] = (parent, Vector(at))

    def add(self, joint, *obs):
        assert joint in self.joints, joint
        for o in obs:
            self.parts[joint] += o if isinstance(o, (list, tuple)) else [o]

    def build(self):
        """One object per joint, geometry relative to its pivot, parented like the skeleton."""
        self.nodes = {}
        for n, (_, at) in self.joints.items():
            if self.parts[n]:
                ob = group(n, self.parts[n])
                ob.data.transform(Matrix.Translation(-at))
            else:
                ob = bpy.data.objects.new(n, None)
                bpy.context.collection.objects.link(ob)
            ob["spare"] = n in self.spares
            self.nodes[n] = ob
        for n, (_, at) in self.points.items():
            self.nodes[n] = bpy.data.objects.new(n, None)
            bpy.context.collection.objects.link(self.nodes[n])
        self.meshes = [o for o in self.nodes.values() if o.type == "MESH"]
        return self

    def pose(self):
        for n, (parent, at) in {**self.joints, **self.points}.items():
            ob = self.nodes[n]
            ob.parent = self.nodes[parent] if parent else None
            ob.matrix_parent_inverse = Matrix()
            ob.location = at - (self.joints[parent][1] if parent else Vector())

    def tris(self):
        return {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in self.meshes}

    def bake(self, draft=False):
        # parts are painted apart from each other, so a turned joint never uncovers a baked-in black patch
        for i, ob in enumerate(self.meshes):
            ob.location = ((i % 5) * 6.0, (i // 5) * 6.0, 0)
        kit.OUT = tempfile.mkdtemp()
        bake("e_" + self.name, self.meshes, self.res, spp=10, emissive=True, margin=0.004, draft=draft)
        self.pose()
        im = bpy.data.images[f"e_{self.name}_orm"]  # gloss is soft; half size saves a quarter of the download
        im.scale(self.res // 2, self.res // 2)
        im.pack()
        bpy.ops.object.select_all(action="DESELECT")
        for ob in self.nodes.values():
            ob.select_set(True)
            if not ob.get("spare"):
                if "spare" in ob:
                    del ob["spare"]
        os.makedirs(DEST, exist_ok=True)
        path = os.path.join(DEST, self.name + ".glb")
        bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_image_format="WEBP", export_image_quality=86,
                                  export_yup=True, export_animations=False, export_extras=True)
        print(f"{self.name}: {sum(self.tris().values())} tris, {len(self.meshes)} parts, {os.path.getsize(path) // 1024} KB", flush=True)


# ------------------------------------------------------------------ shapes

def lighten(ob, tris):
    """Collapse a mesh to about `tris` triangles."""
    now = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if now > tris:
        m = ob.modifiers.new("d", "DECIMATE")
        m.ratio = tris / now
        apply(ob)
        for p in ob.data.polygons:
            p.use_smooth = True
    return ob


def skin(parts, tris, voxel=0.03, smooth=6, rough=0.0, freq=3.0, seed=0):
    """Melt parts into one sculpted surface, then thin it out."""
    return lighten(enemies.fuse(parts, voxel, smooth, rough, freq, seed), tris)


def lock(L, W, mat, curl=0.3, T=0.45):
    """Chunky tuft of fur, petal or blade growing along +Z and curling towards -Y."""
    bm = bmesh.new()
    rings = []
    for t, w in ((0, 0.62), (0.38, 1.0), (0.74, 0.62)):
        y0 = -curl * L * t * t
        rings.append([bm.verts.new((W / 2 * w * c, y0 + W / 2 * T * w * s, L * t)) for c, s in ((-1, 0), (0, -1), (1, 0), (0, 1))])
    tip = bm.verts.new((0, -curl * L, L))
    for a, b in zip(rings, rings[1:]):
        for i in range(4):
            bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]))
    for i in range(4):
        bm.faces.new((rings[-1][i], rings[-1][(i + 1) % 4], tip))
    return _finish(bm, "lock", mat, 0, 0)


def lay(ob, at, grow, out):
    """Place a lock with its length along `grow` and its flat face turned to `out`."""
    z = Vector(grow).normalized()
    y = -(Vector(out) - z * Vector(out).dot(z)).normalized()
    ob.data.transform(Matrix.Translation(at) @ Matrix((y.cross(z), y, z)).transposed().to_4x4())
    return ob


def plate(fn, mat, nu=3, nv=3, thick=0.05, gap=0.04, bulge=0.03):
    """Armour plate lying on a surface fn(u, v) with u, v in 0..1; edges drop, the middle swells."""
    eps = 1e-3

    def nrm(u, v):
        a = Vector(fn(u + eps, v)) - Vector(fn(u - eps, v))
        b = Vector(fn(u, v + eps)) - Vector(fn(u, v - eps))
        n = a.cross(b)
        return n.normalized() if n.length > 1e-12 else Vector((0, 0, 1))
    bm = bmesh.new()
    top, low = [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            u, v = gap + (1 - 2 * gap) * i / nu, gap + (1 - 2 * gap) * j / nv
            p, n = Vector(fn(u, v)), nrm(u, v)
            e = min(1, 4 * min(i / nu, 1 - i / nu)) * min(1, 4 * min(j / nv, 1 - j / nv))
            top.append(bm.verts.new(p + n * (thick + bulge * e)))
            low.append(bm.verts.new(p))
    w = nu + 1
    for j in range(nv):
        for i in range(nu):
            q = (j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i)
            bm.faces.new([top[k] for k in q])
    rim = list(range(w)) + [j * w + nu for j in range(1, nv + 1)] + [nv * w + i for i in range(nu - 1, -1, -1)] + [j * w for j in range(nv - 1, 0, -1)]
    for a, b in zip(rim, rim[1:] + rim[:1]):
        bm.faces.new((top[a], low[a], low[b], top[b]))
    ob = _finish(bm, "plate", mat, 0, 0)
    c = sum((v.co for v in ob.data.vertices), Vector()) / len(ob.data.vertices)
    mid = Vector(fn(0.5, 0.5))
    if sum(p.normal.dot(nrm(0.5, 0.5)) for p in ob.data.polygons[:nu * nv]) < 0:
        ob.data.flip_normals()
    m = ob.modifiers.new("b", "BEVEL")
    m.width, m.segments, m.limit_method, m.angle_limit = thick * 0.35, 1, "ANGLE", math.radians(40)
    w_ = ob.modifiers.new("w", "WEIGHTED_NORMAL")
    w_.keep_sharp = True
    return apply(ob)


def crystal(L, r, mat, sides=6, taper=0.72, tip=0.28):
    """Faceted crystal growing along +Z, flat shaded."""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * k * math.cos(TAU * i / sides), r * k * math.sin(TAU * i / sides), z)) for i in range(sides)] for k, z in ((taper, 0), (1, L * (1 - tip)))]
    top = bm.verts.new((r * 0.12, r * 0.08, L))
    for i in range(sides):
        j = (i + 1) % sides
        bm.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i]))
        bm.faces.new((rings[1][i], rings[1][j], top))
    return _finish(bm, "crystal", mat, 0, 0, smooth=False)


def flat(ob):
    for p in ob.data.polygons:
        p.use_smooth = False
    return ob


def shade(fn, nu, nv, mat, thick=0.02):
    """Thin curved surface with rounded shading: petals, pads, sails."""
    return enemies.sheet(fn, nu, nv, mat, thick)


def limb(f, upper, lower, parent, a, b, c, r, mat, tris=(150, 130), extra=()):
    """Two rigid pieces that share a ball at the bend `b`. `extra` shapes melt into the lower piece."""
    a, b, c = Vector(a), Vector(b), Vector(c)
    f.joint(upper, parent, a)
    f.joint(lower, upper, b)
    v = min(r) * 0.32
    f.add(upper, skin([ball(a, r[0], mat), tube([a, b], [r[0] * 0.9, r[1] * 0.94], mat, 12), ball(b, r[1], mat)], tris[0], v, 4))
    f.add(lower, skin([ball(b, r[1] * 0.99, mat), tube([b, c], [r[1] * 0.94, r[2] * 0.96], mat, 12), ball(c, r[2], mat), *extra], tris[1], v, 4))


def eye(at, d, r, lid=None, tilt=0, socket="ink", sides=12):
    """Hot pink eye in a dark socket. `lid` adds a heavy brow in that paint."""
    d, at = Vector(d).normalized(), Vector(at)
    p = [aim(ball((0, 0, 0), (r * 1.28, r * 1.28, r * 0.55), socket, sides=sides), at - d * r * 0.12, d),
         aim(ball((0, 0, 0), (r, r, r * 0.62), "glow", sides=sides), at + d * r * 0.10, d)]
    if lid:
        x = Vector((0, 0, 1)).cross(-d).normalized()
        z = x.cross(-d).normalized()
        z = z if z.z > 0 else -z
        b = box((r * 2.9, r * 0.9, r * 0.75), lid, r * 0.25, 1)
        b.data.transform(Matrix.Translation(at + d * r * 0.45 + z * r * 0.72) @ Matrix((x, z.cross(x), z)).transposed().to_4x4() @ Matrix.Rotation(math.radians(tilt), 4, "Y"))
        p.append(b)
    return p


def paint(name, dark, mid, light, **k):
    """Same as the kit's paint, in deeper body colours: the game's light washes characters out by about this much."""
    def deep(h, sat, val):
        r = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        top = max(r)
        return "#" + "".join(f"{round(255 * max(0, min(1, (top - (top - c) * sat) * val))):02x}" for c in r)
    if "emit" not in k:
        dark, mid, light = deep(dark, 1.25, 0.86), deep(mid, 1.25, 0.88), deep(light, 1.15, 0.94)
    return kit.paint(name, dark, mid, light, **k)


def ring(r0, r1, z0, z1, mat, seg=14, bevel=0.008):
    return arc(r0, r1, z0, z1, 0, 360, mat, seg, 0, bevel)


def common():
    paint("glow", dark="#ff2f9e", mid="#ff52b4", light="#ff9ad8", emit=GLOW, bump=0, wear=0, emit_power=4.5)
    paint("ink", dark="#33283c", mid="#41344a", light="#54455c", cavity="#241c2c", wear=0, bump=0.05, rough=0.8)
    paint("tooth", dark="#d8c4ac", mid="#f4e8d0", light="#fffaea", edge="#ffffff", cavity="#7a5a5c", wear=0.4, wear_r=0.01, bump=0.08, ao_dist=0.1, scale=3, rough=0.5)
    paint("brass", dark="#9a6a2c", mid="#dca044", light="#ffd37a", edge="#fff0be", cavity="#50282c", wear=0.8, wear_r=0.015, bump=0.1, ao_dist=0.15, scale=3, rough=0.4, metal=0.8)
    paint("strap", dark="#7c4a38", mid="#b07a54", light="#dcaa7c", edge="#ffe0b8", cavity="#42262a", wear=0.6, wear_r=0.012, bump=0.15, ao_dist=0.12, scale=3.5, rough=0.7)


# ------------------------------------------------------------------ looking at them

def look(f, path, poses=None, res=(1500, 434), spp=4):
    """The figure from the front quarter, the side, behind, in a test pose that turns its joints, and its spare body."""
    f.pose()
    for n in f.spares:
        f.nodes[n].hide_render = True
    h = f.size
    root = f.nodes["root"]
    views = [(25, False), (90, False), (-150, False), (-20, True)] + ([(-20, "spare")] if f.spares else [])
    gap = getattr(f, "wide", h * 1.45)
    base = list(f.nodes.values())
    for k, (turn, posed) in enumerate(views):
        m = {}
        for ob in base:
            c = ob.copy()
            bpy.context.collection.objects.link(c)
            m[ob] = c
        for ob, c in m.items():
            if ob.parent:
                c.parent = m[ob.parent]
            c.rotation_mode = "XYZ"
            if posed == "spare":
                c.hide_render = ob.name not in f.spares
            elif posed and poses:
                if ob.name in poses:
                    r = poses[ob.name]
                    c.rotation_euler = [math.radians(a) for a in r[:3]]
                    if len(r) > 3:
                        c.location = c.location + Vector(r[3:6])
        m[root].location = ((k - (len(views) - 1) / 2) * gap, 0, 0)
        m[root].rotation_euler.z = math.radians(turn)
    for ob in base:
        ob.hide_render = True
    floor = box((gap * 6, gap * 4, 0.02), None, 0, loc=(0, 0, -0.03))
    fm = bpy.data.materials.new("floor")
    if fm.node_tree is None:
        fm.use_nodes = True
    b = next(n for n in fm.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*srgb(f.floor), 1)
    b.inputs["Roughness"].default_value = 1
    floor.data.materials.append(fm)
    el = math.radians(26)
    d = gap * len(views) * 1.86
    preview(f.name, f.meshes, path, cam=(0, -math.cos(el) * d, math.sin(el) * d + h * 0.45), look=(0, 0, h * 0.42), fov=30, res=res, spp=spp)


def main(all_):
    draft, prev = args()
    for n in [a for a in sys.argv[1:] if a in all_] or list(all_):
        reset()
        common()
        f = all_[n]()
        f.build()
        t = f.tris()
        print(n, sum(t.values()), "tris", t, flush=True)
        if prev:
            look(f, os.path.join(prev, n + ".png"), f.test)
        else:
            f.bake(draft)
