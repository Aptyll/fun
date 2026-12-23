"""Shared pieces for the friendly characters of the later maps: paint, eyes, fur, clothes that follow a body, lanterns, and the build itself.

Friendly characters stay clear of the enemies' hot pink. Each stands about 80 pixels tall in play and is seen from high in front,
so silhouettes are bold, faces are large and nothing important hides under a hat brim.
They face -Y with their feet on z = 0 and come apart into rigid parts, each modelled around its own joint. The joints are repeated in
src/folk/<name>.ts as [x, z, -y], so change both.
"""
from kit import *
from enemies import aim, ball, fuse, leaf, sheet, spike

V = Vector


# ------------------------------------------------------------------ paint

def fur(name, dark, mid, light, edge, cavity, **k):
    paint(name, dark=dark, mid=mid, light=light, edge=edge, cavity=cavity, **{**dict(wear=0.35, wear_r=0.02, bump=0.4, ao_dist=0.16, scale=4.2, streak=(1.5, 1.5, 0.35), rough=0.9), **k})


def cloth(name, dark, mid, light, edge, cavity, **k):
    paint(name, dark=dark, mid=mid, light=light, edge=edge, cavity=cavity, **{**dict(wear=0.45, wear_r=0.015, bump=0.2, ao_dist=0.14, scale=3, streak=(1.4, 1.4, 0.35), rough=0.88), **k})


def mats():
    """What everyone shares."""
    paint("leather", dark="#6e4430", mid="#9c6844", light="#cc9664", edge="#f0c898", cavity="#38222a", wear=0.7, wear_r=0.012, bump=0.2, ao_dist=0.1, scale=4, rough=0.65)
    paint("wood", dark="#7d5746", mid="#b08660", light="#dcb68a", edge="#f6dcb2", cavity="#4a2c34", wear=0.5, wear_r=0.012,
          bump=0.4, ao_dist=0.12, scale=4, streak=(1.8, 1.8, 0.3), rough=0.85)
    paint("brass", dark="#9a6a2c", mid="#dca044", light="#ffd37a", edge="#fff0be", cavity="#50282c", wear=0.8, wear_r=0.01,
          bump=0.1, ao_dist=0.1, scale=4, rough=0.4, metal=0.8)
    paint("iron", dark="#4c5268", mid="#787f98", light="#a6aec4", edge="#dfe4ee", cavity="#2a2638", wear=0.8, wear_r=0.012,
          bump=0.15, ao_dist=0.12, scale=4, rough=0.45, metal=0.7)
    paint("white", dark="#dcd6d2", mid="#f6f2ea", light="#ffffff", edge="#ffffff", cavity="#8c8088", wear=0.2, wear_r=0.01, bump=0.12, ao_dist=0.05, scale=5, rough=0.8)
    paint("pupil", dark="#2c1c1c", mid="#3a2622", light="#4a322a", cavity="#201418", wear=0, bump=0, rough=0.15)
    paint("glass", dark="#ffb347", mid="#ffc56a", light="#ffe0a0", emit="#ff9a34", bump=0, wear=0, rough=0.4)


# ------------------------------------------------------------------ shapes

def melt(parts, voxel=0.022, smooth=5, keep=0.34):
    """Fused skin with a third of the triangles."""
    ob = fuse(parts, voxel, smooth)
    ob.modifiers.new("d", "DECIMATE").ratio = keep
    return apply(ob)


def curve(keys):
    """Smooth radius by height through (z, r) pairs."""
    def f(z):
        if z <= keys[0][0]:
            return keys[0][1]
        for (z0, r0), (z1, r1) in zip(keys, keys[1:]):
            if z <= z1:
                t = (z - z0) / (z1 - z0)
                return r0 + (r1 - r0) * t * t * (3 - 2 * t)
        return keys[-1][1]
    return f


def trunk(r, z0, z1, deep, mat, lean=lambda z: 0.0, sides=28, rows=18):
    """Solid of revolution, flattened front to back by `deep` and shifted along y by `lean`."""
    p = [(max(r(z0 + (z1 - z0) * i / rows), 0.005), z0 + (z1 - z0) * i / rows) for i in range(rows + 1)]
    ob = lathe(p, mat, sides)
    for v in ob.data.vertices:
        v.co.y = v.co.y * deep + lean(v.co.z)
    return ob


def wrap(r, z0, z1, a0, a1, off, deep, mat, lean=lambda z: 0.0, thick=0.022, folds=0, fold=0.0, flare=0.0, nu=26, nv=9, hem=None):
    """Cloth that follows a trunk between two angles in degrees: 0 is the front, positive towards +x. Folds and flare grow towards the hem."""
    def f(u, v):
        a = math.radians(a0 + (a1 - a0) * u)
        low = z0 + (hem(a) if hem else 0)
        z = low + (z1 - low) * v
        k = (1 - v) ** 1.5
        q = r(z) + off + flare * k + fold * k * math.sin(folds * a)
        return V((q * math.sin(a), -q * math.cos(a) * deep + lean(z), z))
    return sheet(f, nu, nv, mat, thick)


def tufts(at, mat):
    """Locks of fur: (root, direction, length, width) each."""
    out = []
    for o, d, L, w in at:
        o, d = V(o), V(d).normalized()
        out.append(spike([o - d * w * 0.4, o + d * L * 0.5 + V((0, 0, 0.05 * L)), o + d * L], w, mat, 7))
    return out


def eye(e, d, r, spark=True, white="white", size=0.62, tall=1.06):
    """Round eye looking along d."""
    e, d = V(e), V(d).normalized()
    p = [aim(ball((0, 0, 0), (r, r * tall, r * 0.85), white, sides=18), e, d), aim(ball((0, 0, 0), (r * size, r * size * 1.08, r * 0.30), "pupil", sides=14), e + d * r * 0.70, d)]
    if spark:
        p.append(ball(e + d * r * 0.97 + V((-0.22 * r, 0, 0.30 * r)), r * 0.15, "white", sides=8))
    return p


def lid(e, d, r, mat, seam, tall=1.06):
    """The same eye closed, with a soft line across it."""
    e, d = V(e), V(d).normalized()
    side = V((-d.y, d.x, 0)).normalized()
    line = tube([e + d * r * 0.80 + side * k * r * 0.85 + V((0, 0, -r * (0.42 - 0.22 * k * k))) - d * r * 0.42 * k * k for k in (-1, -0.5, 0, 0.5, 1)], r * 0.10, seam, 6, subdiv=2)
    return [aim(ball((0, 0, 0), (r * 1.10, r * tall * 1.10, r * 0.98), mat, sides=16), e, d), line]


def buttons(points, r=0.026, mat="brass"):
    return [aim(cyl(r, 0.016, mat, 12, 0.005, 1), p, d) for p, d in points]


def lamp(o, s=1.0, frame="brass", cage="iron"):
    """Small round lantern hanging from o; the middle of its glass is 0.24 below at scale 1."""
    q = [arc(0.026, 0.040, -0.007, 0.007, 0, 360, frame, 14, 0.002, 0.002, rot=(90, 0, 0)), lathe([(0.02, -0.03), (0.05, -0.055), (0.125, -0.125), (0.132, -0.142), (0.02, -0.142)], frame, 12, 0.006),
         lathe([(0.03, -0.145), (0.075, -0.17), (0.092, -0.24), (0.075, -0.31), (0.03, -0.335)], "glass", 14), lathe([(0.02, -0.375), (0.095, -0.375), (0.118, -0.352), (0.108, -0.322), (0.02, -0.316)], frame, 12, 0.006)]
    for i in range(5):
        a = TAU * i / 5
        q.append(tube([(math.cos(a) * r, math.sin(a) * r, z) for r, z in ((0.095, -0.335), (0.112, -0.24), (0.10, -0.14))], 0.009, cage, 6, subdiv=3))
    return [xf(x, o, scale=s) for x in q]


# ------------------------------------------------------------------ build

def make(name, joints, parts, paints, res=1024, look=1.0, fov=24):
    """Builds one character and bakes it, or renders it with --preview=FILE [--turn=DEGREES] [--rise=METRES] [--blink]."""
    draft, prev = args()
    reset()
    mats()
    paints()
    out = []
    for i, (n, fn) in enumerate(parts.items()):
        group_ = fn()
        for o in group_:
            o.data.transform(Matrix.Translation(-V(joints[n])))
        out.append(group(n, group_, joints[n] if prev else (i * 3.0 - 6, 0, 0)))
    if not prev:
        return bake(name, out, res, spp=8, emissive=True, draft=draft)
    num = lambda k, d: next((float(x.split("=")[1]) for x in sys.argv if x.startswith(f"--{k}=")), d)
    if "--blink" not in sys.argv:
        out[list(parts).index("lids")].hide_render = True
    a, el = math.radians(num("turn", 25)), num("rise", 2.4)
    print(name, sum(len(p.vertices) - 2 for o in out for p in o.data.polygons), "tris")
    preview(name, out, prev, cam=(6 * math.sin(a), -6 * math.cos(a), look + el), look=(0, 0, look), fov=fov, res=(800, 800), spp=12)
