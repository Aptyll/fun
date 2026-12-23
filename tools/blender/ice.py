"""Frozen waterfall, ice crystals and icicles. Shape only: the game's ice material supplies all colour."""
import random

from kit import *


def fuse(parts, name, voxel, faces, smooth=2):
    """Melts parts into one skin, the way layers of ice freeze together."""
    ob = group(name, parts)
    m = ob.modifiers.new("r", "REMESH")
    m.mode, m.voxel_size = "VOXEL", voxel
    s = ob.modifiers.new("s", "SMOOTH")
    s.iterations, s.factor = smooth, 0.5
    apply(ob)
    d = ob.modifiers.new("d", "DECIMATE")
    d.ratio = min(1, faces / sum(len(p.vertices) - 2 for p in ob.data.polygons))
    apply(ob)
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.name = name
    return ob


def icefall():
    """About 7 m wide and 9 m tall, in three curtains, each frozen over the lip of the one behind.
    Lip at the back top, foot spreading toward -Y. Base at z = 0."""
    r = random.Random(21)
    p = []
    for top, low, y, half, n in ((9.0, 4.6, 0.9, 2.3, 30), (6.0, 2.0, 0.1, 2.9, 34), (3.1, 0.0, -0.8, 3.3, 34)):
        for i in range(n):
            t = (i + r.random()) / n * 2 - 1
            x, w = t * half, r.uniform(0.09, 0.27)
            z1 = top - 0.55 * t * t + r.uniform(-.25, .1)
            out = r.uniform(0.0, 0.75) * (1.2 - abs(t) * 0.7) + 0.25 * math.sin(t * 7)
            end = -0.3 if low == 0 and r.random() < 0.75 else low + r.uniform(-1.4, 1.6)
            pts = [(x * 0.95, y + 1.0, z1), (x * 0.97, y + 0.25, z1 - 0.05), (x, y - 0.25 - out * 0.5, z1 - 0.55), (x * 1.02, y - 0.3 - out * 0.8, (z1 + end) / 2), (x * 1.03, y - 0.35 - out * 0.9, end)]
            p.append(tube(pts, [w * 1.5, w * 1.6, w * 1.35, w * r.uniform(0.7, 1.1), 0.03 if end > 0.3 else w * 1.7], None, 8, subdiv=5, wobble=0.4, seed=i + int(top * 10)))
        p.append(chisel((half * 1.7, 0.9, top - 0.5), None, int(top * 3), 9, (0.8, 0.95), bevel=0, loc=(0, y + 0.55, 0)))
    for i in range(22):  # frozen spray heaped at the foot
        q = r.uniform(0.35, 0.95)
        p.append(xf(lathe([(0.02, 0.6), (0.45, 0.5), (0.85, 0.2), (1.0, -0.2), (0.4, -0.5)], None, 10), (r.uniform(-3.7, 3.7), r.uniform(-2.7, -1.0), 0), (0, 0, 0), (q, q * 0.9, q * r.uniform(0.5, 1.2))))
    return fuse(p, "icefall", 0.085, 16000, 1)


def shard(r, h, w, lean, at):
    n = 6
    bm = bmesh.new()
    rings = []
    for z, k in ((-0.3, 1.0), (h * 0.72, 0.82)):
        rings.append([bm.verts.new((w * k * math.cos(TAU * i / n) * r.uniform(0.75, 1.1), w * k * math.sin(TAU * i / n) * r.uniform(0.75, 1.1), z + (r.uniform(-.1, .1) * h if k < 1 else 0))) for i in range(n)])
    tip = bm.verts.new((r.uniform(-.3, .3) * w, r.uniform(-.3, .3) * w, h))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i]))
        bm.faces.new((rings[1][i], rings[1][j], tip))
    bm.faces.new(rings[0][::-1])
    return xf(_f(bm), at, lean)


def _f(bm):
    from kit import _finish
    o = _finish(bm, "shard", None, 0.018, 1, smooth=False)
    return o


def cluster(seed, n, h, spread):
    r = random.Random(seed)
    p = [shard(r, h, h * 0.17, (r.uniform(-8, 8), r.uniform(-8, 8), 0), (0, 0, 0))]
    for i in range(n):
        a = TAU * i / n + r.uniform(-.3, .3)
        q = spread * r.uniform(0.5, 1.1)
        k = h * r.uniform(0.3, 0.75)
        p.append(shard(r, k, k * r.uniform(0.17, 0.26), (-math.sin(a) * r.uniform(15, 42), math.cos(a) * r.uniform(15, 42), 0), (math.cos(a) * q, math.sin(a) * q, 0)))
    return p


def icicles(seed, w):
    """A row hanging below z = 0 along X."""
    r = random.Random(seed)
    p, x = [], -w / 2
    while x < w / 2:
        L, k = 0.15 + r.random() ** 2.2 * 1.0, r.uniform(0.035, 0.075)
        p.append(tube([(x, 0, 0.05), (x, 0, -L * 0.5), (x + r.uniform(-.02, .02), 0, -L)], [k, k * 0.6, 0.006], None, 6, subdiv=2, wobble=0.3, seed=int(x * 50)))
        x += r.uniform(0.07, 0.2)
    return p


def build():
    reset()
    return [icefall(), group("shard0", cluster(3, 7, 1.7, 0.42), (8, 0, 0)), group("shard1", cluster(8, 5, 1.0, 0.3), (11, 0, 0)), group("shard2", cluster(13, 9, 2.6, 0.7), (14, 0, 0)),
            group("icicles", icicles(4, 3.0), (10, 4, 2))]


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    if prev:
        paint("ice", dark="#5f9fc4", mid="#9fd0e6", light="#e2f6ff", bump=0, wear=0)
        for x in o:
            x.data.materials.clear()
            x.data.materials.append(MATS["ice"])
        preview("ice", o, prev, cam=(4, -26, 20), look=(4, 0, 3), fov=40, res=(960, 540), spp=8)
    else:
        m = bpy.data.materials.new("ice")
        for x in o:
            x.data.materials.clear()
            x.data.materials.append(m)
            x.location = (0, 0, 0)
        bpy.ops.object.select_all(action="SELECT")
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "ice.glb"), use_selection=True, export_yup=True, export_texcoords=False, export_animations=False)
        print({x.name: len(x.data.polygons) for x in o}, os.path.getsize(os.path.join(OUT, "ice.glb")) // 1024, "KB")
