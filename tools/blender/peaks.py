"""Bellfrost's cliffs: snowbound crags for the drop, and the bluffs that carry the plateau and wall the lake.

Rock is grown as solid stone rather than folded from a sheet: upright columns that share bedding planes, each bed a little
out of line with the next, merged with rounded breaks. Snow is real geometry, laid on every shelf the sky can reach.
  peaks.glb   crag0 crag1 crag2 needle   seen through mist, 40 m and more away
  bluffs.glb  cliff0 cliff1 cliff2       same names and size as the shared cliffs kit, so they can stand in for it
  caps.glb    cap_<model>                a pillow of snow fitted to each stone, wall, roof and rail of the other kits (run after they change)
"""
from kit import *  # first: it loads bpy, which brings mathutils

import numpy as np
from mathutils.bvhtree import BVHTree
from scipy import ndimage
from skimage.measure import marching_cubes


CRISP, BEVEL = 46.0, 0.045  # how sharp the upright joints are, and how worn the top edges, both relative to column width


def lattice(shape, step, seed, stretch=(1, 1, 1)):
    """Smooth noise in -1..1 on a grid, `step` metres between knots."""
    r = np.random.default_rng(seed)
    (nx, ny, nz), (vx, vy, vz) = shape
    knots = [max(4, int(n * v / (step * s)) + 4) for n, v, s in zip((nx, ny, nz), (vx, vy, vz), stretch)]
    k = r.uniform(-1, 1, knots).astype(np.float32)
    at = [np.arange(n, dtype=np.float32) * v / (step * s) + 1 for n, v, s in zip((nx, ny, nz), (vx, vy, vz), stretch)]
    # one axis at a time is far cheaper than a full 3D spline lookup
    for ax, a in enumerate(at):
        i = np.clip(a.astype(int), 0, k.shape[ax] - 2)
        f = a - i
        f = f * f * (3 - 2 * f)
        f = f.reshape([-1 if q == ax else 1 for q in range(3)])
        k = np.take(k, i, ax) * (1 - f) + np.take(k, i + 1, ax) * f
    return k


def rock(seed, w, d, h, col, vox, crown, front=0.55, bed=(1.8, 5.5), flare=0.07, rough=1.0, ledge=1.0, shift=0.0):
    """Mesh (verts, faces) of a rock mass `w` by `d`, from z = 0 down to -h. `col` is the usual column width, `crown` how far summits
    differ, `front` how much of the height the columns facing the camera (-Y) lose, `ledge` how far lower beds may jut, `shift` moves it all toward the back."""
    r = np.random.default_rng(seed)
    # joints cut rock into rough blocks: a staggered grid, turned a little, jittered, with some columns fused into wide ones
    P, turn = [], r.uniform(-0.35, 0.35)
    m = int(max(w, d) / col) + 3
    for j in range(-m, m + 1):
        for i in range(-m, m + 1):
            u, t = (i + 0.5 * (j % 2) + r.uniform(-0.24, 0.24)) * col, (j + r.uniform(-0.22, 0.22)) * col * 0.82
            p = np.array([u * math.cos(turn) - t * math.sin(turn), u * math.sin(turn) + t * math.cos(turn)])
            if (abs(p[0]) / (w / 2)) ** 2.6 + (abs(p[1]) / (d / 2)) ** 2.6 < 1 and r.random() > 0.13:
                P.append(p)
    P = np.array(P)
    rim = []
    for p in P:  # a ghost outside each border column gives it an outer face, turned a little at random
        e = np.array([p[0] / (w / 2) ** 2, p[1] / (d / 2) ** 2])
        k = math.hypot(p[0] / (w / 2), p[1] / (d / 2))
        if k > 0.45:
            n = e / np.hypot(*e)
            for t in (-0.55, 0.0, 0.55):
                c, s = math.cos(t + r.uniform(-0.2, 0.2)), math.sin(t)
                rim.append(p + np.array([n[0] * c - n[1] * s, n[0] * s + n[1] * c]) * col * r.uniform(0.95, 1.3))
    ghosts = np.array(rim)
    pad = 2.2 + h * flare
    lo, hi = np.array([-w / 2 - pad, -d / 2 - pad, -h]), np.array([w / 2 + pad, d / 2 + pad, 0.8])
    n = np.ceil((hi - lo) / vox).astype(int)
    X, Y, Z = [np.arange(n[i], dtype=np.float32) * vox + lo[i] for i in range(3)]
    size = (tuple(n), (vox, vox, vox))
    F = np.full(n, 9.0, np.float32)
    # bedding planes run through the whole mass
    beds, z = [0.0], 0.0
    while z > -h - 6:
        z -= r.uniform(*bed)
        beds.append(z)
    for ci, p in enumerate(P):
        near = (0.5 - p[1] / d)  # 0 at the back, 1 at the front
        out = math.hypot(p[0] / (w / 2), p[1] / (d / 2))
        top = -h * front * max(0.0, near - 0.32) ** 1.25 * r.uniform(0.35, 1.6) - crown * out * r.uniform(0.2, 1.3) - r.uniform(0, crown * 0.35)
        near_beds = [b for b in beds if b <= top + 0.6]
        near_beds = near_beds[:1] + [b for b in near_beds[1:] if r.random() < 0.55] + [-h - 6]  # not every bed breaks through every column
        top = near_beds[0] if near_beds else top
        others = np.vstack([np.delete(P, ci, 0), ghosts])
        q = others - p
        L = np.hypot(q[:, 0], q[:, 1])
        order = np.argsort(L)[:11]
        slide, foot = np.zeros(2), 0.0
        for bi in range(len(near_beds) - 1):
            z1, z0 = near_beds[bi], near_beds[bi + 1]
            slide = slide * 0.5 + r.normal(0, 0.075 * col ** 0.5, 2)
            grow = r.uniform(-0.13, 0.15) * col ** 0.5 + (-z1) * flare + foot
            foot += r.choice([0.0, 0.0, 0.28, 0.42]) * ledge  # now and then the rock below juts out and holds a ledge
            reach = col * 1.6 + grow
            c = p * (1 + grow * 0.12 / max(col, 1)) + slide
            ix = slice(max(0, int((c[0] - reach - lo[0]) / vox)), max(0, int((c[0] + reach - lo[0]) / vox) + 1))
            iy = slice(max(0, int((c[1] - reach - lo[1]) / vox)), max(0, int((c[1] + reach - lo[1]) / vox) + 1))
            iz = slice(max(0, int((z0 - 0.7 - lo[2]) / vox)), max(0, int((z1 + 0.7 - lo[2]) / vox) + 1))
            x, y = X[ix][:, None], Y[iy][None, :]
            if not x.size or not y.size or not Z[iz].size:
                continue
            a = np.zeros((x.shape[0], y.shape[1]), np.float32)  # soft maximum over the side planes
            for k in order:
                nrm = q[k] / L[k]
                s = (x - c[0]) * nrm[0] + (y - c[1]) * nrm[1] - L[k] / 2 - grow + 0.06
                a += np.exp(np.clip(s * CRISP / col, -40, 40))
            side = np.log(a + 1e-9) * col / CRISP
            tilt = r.normal(0, 0.035, 2)
            zz = Z[iz][None, None, :] - ((x - c[0]) * tilt[0] + (y - c[1]) * tilt[1])[:, :, None]
            cap = np.maximum(zz - z1, z0 - 0.25 - zz)
            s2 = side[:, :, None]
            m = np.maximum(s2, cap)
            # corners split off along slanted planes, mostly high up and facing outward
            for _ in range(3):
                g = math.atan2(p[1], p[0]) + r.uniform(-1.5, 1.5)
                up = r.uniform(0.25, 1.3)
                nn = np.array([math.cos(g), math.sin(g), up]) / math.sqrt(1 + up * up)
                corner = col * r.uniform(0.40, 0.56) + grow
                cut = (x - c[0])[:, :, None] * nn[0] + (y - c[1])[:, :, None] * nn[1] + (Z[iz][None, None, :] - z1) * nn[2] - corner * math.hypot(nn[0], nn[1])
                m = np.maximum(m, cut)
            soft = np.maximum(0.0, BEVEL * col - np.abs(s2 - cap))
            m = m + soft * soft / (4 * BEVEL * col)  # worn where top meets side
            F[ix, iy, iz] = np.minimum(F[ix, iy, iz], m)
    # weather: slow swell, chipped faces, and grain that runs down the stone
    F += lattice(size, 2.6, seed + 1) * 0.13 * rough + lattice(size, 0.85, seed + 2, (1, 1, 1.8)) * 0.09 * rough
    F += np.abs(lattice(size, 0.55, seed + 3, (1, 1, 5))) * 0.10 * rough
    F[[0, -1]] = 1; F[:, [0, -1]] = 1; F[:, :, -1] = 1
    F = np.pad(F, ((0, 0), (0, 0), (1, 0)), constant_values=1.0)
    v, f, _, _ = marching_cubes(F, 0.0, spacing=(vox,) * 3)
    v += lo - np.array([0, -shift, vox])
    return v, f


def mesh(name, v, f, mat, faces, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(v.tolist(), [], f.tolist())
    me.materials.append(MATS[mat])
    bm = bmesh.new()
    bm.from_mesh(me)
    # loose crumbs left by the noise would hang in the air
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = smooth
    if faces < len(me.polygons):
        dense = ob.copy()
        dense.data = me.copy()
        bpy.context.collection.objects.link(dense)
        m = ob.modifiers.new("d", "DECIMATE")
        m.ratio = faces / len(me.polygons)
        apply(ob)
        for p in ob.data.polygons:
            p.use_smooth = True
        # light the light mesh as if it were the dense one
        t = ob.modifiers.new("t", "DATA_TRANSFER")
        t.object, t.use_loop_data, t.data_types_loops, t.loop_mapping = dense, True, {"CUSTOM_NORMAL"}, "POLYINTERP_NEAREST"
        apply(ob)
        bpy.data.objects.remove(dense)
    return ob


def largest(v, f):
    """Only the biggest connected piece."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    e = np.vstack([f[:, :2], f[:, 1:]])
    _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(v),) * 2), directed=False)
    keep = np.bincount(lab).argmax()
    ok = lab[f[:, 0]] == keep
    used = np.unique(f[ok])
    new = np.full(len(v), -1)
    new[used] = np.arange(len(used))
    return v[used], new[f[ok]]


def snow(v, f, seed, step, deep, faces, floor=-1e9, small=0.55, lean=0.16, bare=None, fuse=0, wave=0.35):
    """Pillows of snow on every shelf wide enough to hold them. Returns the mesh, or None."""
    tree = BVHTree.FromPolygons(v.tolist(), f.tolist())
    x0, y0, x1, y1 = v[:, 0].min(), v[:, 1].min(), v[:, 0].max(), v[:, 1].max()
    nx, ny = int((x1 - x0) / step) + 3, int((y1 - y0) / step) + 3
    H, N = np.full((nx, ny), -1e6), np.zeros((nx, ny))
    dn = Vector((0, 0, -1))
    for i in range(nx):
        for j in range(ny):
            p, nor, _, _ = tree.ray_cast(Vector((x0 + (i - 1) * step, y0 + (j - 1) * step, 50)), dn)
            if p and p.z > floor:
                H[i, j], N[i, j] = p.z, abs(nor.z)
    if bare:  # places kept free, such as a warm roof round its chimney
        gx, gy = np.meshgrid(x0 + (np.arange(nx) - 1) * step, y0 + (np.arange(ny) - 1) * step, indexing="ij")
        H[bare(gx, gy)] = -1e6
    if fuse:  # bridge the steps between shingles
        H = ndimage.grey_closing(H, fuse)
        N = np.where(H > -1e5, np.maximum(N, 0.72), 0)
    # gentle on average, whatever the grain does
    ok = H > -1e5
    flat = ndimage.gaussian_filter(np.where(ok, N, 0), 1.0)
    c = np.stack([H[:-1, :-1], H[1:, :-1], H[:-1, 1:], H[1:, 1:]])
    fl = np.stack([flat[:-1, :-1], flat[1:, :-1], flat[:-1, 1:], flat[1:, 1:]]).mean(0)
    Q = (c.min(0) > -1e5) & (c.max(0) - c.min(0) < step * 1.5) & (fl > 0.66)
    Q = ndimage.binary_opening(Q, np.ones((2, 2)))
    lab, k = ndimage.label(Q)
    for i, a in enumerate(ndimage.sum(Q, lab, range(1, k + 1))):
        if a * step * step < small:
            Q[lab == i + 1] = False
    if not Q.any():
        return None
    D = ndimage.distance_transform_edt(np.pad(Q, 1))[1:-1, 1:-1] * step
    E = np.pad(D, 1)
    dist = np.minimum.reduce([E[:-1, :-1], E[1:, :-1], E[:-1, 1:], E[1:, 1:]])
    inner = dist > 0
    ids = np.full((nx, ny), -1)
    qi, qj = np.nonzero(Q)
    use = np.zeros((nx, ny), bool)
    for a, b in ((0, 0), (1, 0), (0, 1), (1, 1)):
        use[qi + a, qj + b] = True
    ui, uj = np.nonzero(use)
    ids[ui, uj] = np.arange(len(ui))
    x, y, z = x0 + (ui - 1) * step, y0 + (uj - 1) * step, H[ui, uj].copy()
    I = inner[ui, uj]
    quads = np.stack([ids[qi, qj], ids[qi + 1, qj], ids[qi + 1, qj + 1], ids[qi, qj + 1]], 1)
    ed = np.unique(np.sort(np.vstack([quads[:, [0, 1]], quads[:, [1, 2]], quads[:, [2, 3]], quads[:, [3, 0]]]), 1), axis=0)
    cnt = np.bincount(ed.ravel(), minlength=len(x))

    def avg(a, e=ed, n=cnt):
        return (np.bincount(e[:, 0], a[e[:, 1]], len(a)) + np.bincount(e[:, 1], a[e[:, 0]], len(a))) / np.maximum(n, 1)

    for _ in range(min(24, int(3 + deep * 1.4 / step))):
        z = np.where(I, z * 0.4 + avg(z) * 0.6, z)
    # round off the stair-stepped outline
    be = ed[~I[ed[:, 0]] & ~I[ed[:, 1]]]
    bn = np.bincount(be.ravel(), minlength=len(x))
    for _ in range(5):
        for a in (x, y):
            a[:] = np.where(~I & (bn >= 2), a * 0.4 + avg(a, be, bn) * 0.6, np.where(I, a * 0.7 + avg(a) * 0.3, a))
    r = np.random.default_rng(seed)
    dd = dist[ui, uj]
    lump = lattice(((nx, ny, 1), (step,) * 3), 2.2, seed)[ui, uj, 0]
    T = deep * (1 - np.exp(-dd / (deep * 0.7))) * (1.0 + wave * lump)
    z = z + np.where(I, T + lean * 0.2, -lean * (0.6 + 0.8 * r.random(len(x))))
    # cornice: the edge leans out over the drop
    cx, cy = avg(x), avg(y)
    gx, gy = x - cx, y - cy
    g = np.maximum(np.hypot(gx, gy), 1e-6)
    push = np.where(I, 0, lean)
    x, y = x + gx / g * push, y + gy / g * push
    tri = np.vstack([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]])
    return mesh("snow", np.stack([x, y, z], 1), tri, "snow", faces)


def icicles(v, f, seed, count, zone, long=(0.8, 2.6)):
    """Ice hanging under lips on the camera's side."""
    r = np.random.default_rng(seed)
    tree = BVHTree.FromPolygons(v.tolist(), f.tolist())
    P = []
    for _ in range(count * 14):
        if len(P) > count * 5:
            break
        x, z = r.uniform(zone[0], zone[1]), r.uniform(zone[2], zone[3])
        p, n, _, _ = tree.ray_cast(Vector((x, -60, z)), Vector((0, 1, 0)))
        q, _, _, _ = tree.ray_cast(Vector((x, -60, z - 0.7)), Vector((0, 1, 0)))
        if not p or not q or not 0.12 < q.y - p.y < 2.0:
            continue
        for k in range(5):  # a small family along the lip
            xx = x + (k - 2) * 0.26 + r.uniform(-0.08, 0.08)
            p2, _, _, _ = tree.ray_cast(Vector((xx, -60, z)), Vector((0, 1, 0)))
            if not p2 or abs(p2.y - p.y) > 0.5:
                continue
            L, R = r.uniform(*long) * (1 - abs(k - 2) * 0.22), r.uniform(0.09, 0.17)
            P.append(xf(lathe([(0.004, -L), (R * 0.35, -L * 0.6), (R * 0.8, -L * 0.2), (R, 0.0), (R * 0.6, 0.18)], "ice", 5), (xx, p2.y + 0.10, z)))
    return P


def paints(near):
    k = dict(cavity="#1d1930", wear=0.6, bump=0.5 if near else 0.7, rough=0.9, streak=(1.0, 1.0, 0.3), cracks=0.65, strokes=0.35 if near else 0.0, runs=0.35, run_col="#4a4558")
    paint("rock", dark="#4c4559", mid="#75686f", light="#9c867f", edge="#c8ab98", wear_r=0.10 if near else 0.2, ao_dist=1.6 if near else 3.2, scale=0.62 if near else 0.3, **k)
    paint("snow", dark="#e2e8f4", mid="#eef2fa", light="#fbfcff", cavity="#a9b8dc", wear=0, bump=0.15, rough=0.8, ao_dist=0.8 if near else 1.6, scale=0.5)
    paint("ice", dark="#4f9fbe", mid="#7cc3d8", light="#b5e4ee", cavity="#2f6f98", wear=0, bump=0.1, rough=0.2, ao_dist=0.3)


def mass(name, seed, at, faces, white, deep, step, ice=0, zone=None, keep_bottom=True, **shape):
    v, f = largest(*rock(seed, **shape))
    body = mesh(name, v, f, "rock", faces)
    parts = [body]
    s = snow(v, f, seed + 50, step, deep, white)
    if s:
        parts.append(s)
    if ice:
        parts += icicles(v, f, seed + 60, ice, zone or (-shape["w"] / 2, shape["w"] / 2, -shape["h"] * 0.5, -1.0))
    print(name, len(v), "verts dense", flush=True)
    return group(name, parts, at)


# model: grid, depth, triangles, smallest patch in square metres
CAPS = {"stone": {**{f"block{i}": (0.07, 0.21, 150, 0.12) for i in range(5)}, **{f"rock{i}": (0.07, 0.21, 150, 0.12) for i in range(5)}, "wall0": (0.08, 0.20, 700, 0.12), "wall1": (0.08, 0.20, 700, 0.12),
                  "pillar": (0.07, 0.22, 260, 0.1), "pillar_broken": (0.06, 0.16, 200, 0.06), "steps": (0.07, 0.10, 320, 0.1), "rockpile": (0.07, 0.15, 320, 0.08)},
        "frost": {"cabin": (0.11, 0.26, 2200, 0.5), "belfry": (0.06, 0.15, 700, 0.05), "fence": (0.035, 0.055, 180, 0.01), "fence_broken": (0.035, 0.055, 110, 0.01), "woodpile": (0.05, 0.13, 260, 0.05), "post": (0.035, 0.07, 110, 0.01)},
        "machines": {"pod": (0.06, 0.13, 220, 0.08), "wreck": (0.07, 0.14, 420, 0.08), "ring_post": (0.05, 0.09, 200, 0.03), "ring_gate": (0.07, 0.14, 400, 0.08), "handles": (0.04, 0.06, 160, 0.02)}}


def caps():
    reset()
    white = bpy.data.materials.new("snow")
    MATS["snow"] = white
    out = []
    for kit, models in CAPS.items():
        old = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=os.path.join(OUT, kit + ".glb"))
        new = [o for o in bpy.data.objects if o not in old]
        for o in new:
            if o.type != "MESH" or o.name not in models:
                continue
            step, deep, faces, small = models[o.name]
            o.data.calc_loop_triangles()
            v = np.array([tuple(p.co) for p in o.data.vertices])
            f = np.array([tuple(t.vertices) for t in o.data.loop_triangles])
            bare = (lambda x, y: (np.hypot((x - 1.7) * 0.8, y - 0.5) < 0.95 + 0.25 * np.sin(x * 5 + y * 3)) | ((y < -0.2) & (np.abs(x - 1.8 - 0.35 * np.sin(y * 2.6) - 0.12 * np.sin(y * 9 + x * 4)) < 0.52 + 0.2 * y * 0.5))) if o.name == "cabin" else None
            s = snow(v, f, len(out) + 900, step, deep, faces, floor=2.4 if o.name == "cabin" else v[:, 2].min() + 0.12, small=small, lean=min(0.09, deep * 0.4), bare=bare, **(dict(fuse=3, wave=0.75) if o.name == "cabin" else {}))
            if s:
                s.name = s.data.name = "cap_" + o.name
                out.append(s)
                print(s.name, len(s.data.polygons), flush=True)
        for o in new:
            bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in out:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "caps.glb"), use_selection=True, export_yup=True, export_texcoords=False, export_animations=False)
    print(f"exported caps: {len(out)} meshes, {os.path.getsize(os.path.join(OUT, 'caps.glb')) // 1024} KB", flush=True)


def build(kit, quick=False):
    reset()
    q = 1.6 if quick else 1.0
    if kit == "bluffs":
        paints(True)
        s = dict(vox=0.11 * q, bed=(1.0, 3.2), flare=0.04, front=0.13, crown=0.7, rough=0.55, ledge=1.3, shift=-0.8)
        return [mass("cliff0", 311, (-14, 0, 15), 3000, 900, 0.34, 0.2, 9, w=5.6, d=5.6, h=13, col=1.9, **s),
                mass("cliff1", 322, (-3, 0, 15), 3400, 1000, 0.36, 0.2, 11, w=6.4, d=6.0, h=15, col=2.1, **s),
                mass("cliff2", 333, (8, 0, 15), 2800, 900, 0.34, 0.2, 9, w=5.2, d=5.4, h=12, col=1.7, **s)]
    paints(False)
    s = dict(vox=0.26 * q, flare=0.03, ledge=3.2)
    return [mass("crag0", 11, (-46, 0, 0), 9000, 2600, 0.75, 0.28, 22, w=17, d=12, h=46, col=3.3, crown=5, front=0.72, bed=(2.4, 7.5), **s),
            mass("crag1", 23, (-20, 0, 0), 12000, 3600, 0.85, 0.28, 26, w=25, d=14, h=54, col=3.7, crown=7, front=0.72, bed=(2.6, 8.5), **s),
            mass("crag2", 37, (4, 0, 0), 8000, 2200, 0.7, 0.28, 18, w=12.5, d=10.5, h=40, col=2.8, crown=4, front=0.7, bed=(2.2, 7.0), **s),
            mass("needle", 51, (20, 0, 0), 5000, 1000, 0.6, 0.26, 10, w=7, d=6.4, h=44, col=2.3, crown=9, front=0.6, bed=(2.4, 7.0), **s)]


if __name__ == "__main__":
    draft, prev = args()
    for k in [a for a in sys.argv[1:] if not a.startswith("--")] or ["peaks", "bluffs", "caps"]:
        if k == "caps":
            caps()
            continue
        o = build(k, bool(prev) and "--fine" not in sys.argv)
        if prev:
            view = dict(cam=(-14, -95, 62), look=(-14, 0, -14), fov=52) if k == "peaks" else dict(cam=(-3, -26, 34), look=(-3, 0, 9), fov=46)
            preview(k, o, prev.replace(".", f"_{k}."), res=(1280, 720), spp=6, **view)
        else:
            bake(k, o, 2048, spp=4, draft=draft, margin=0.002)
