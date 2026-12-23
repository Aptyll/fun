"""Clay-style modelling on top of kit.py: blended volumes, trimmed armour plates, hair locks and skin weights."""
import numpy as np
from skimage.measure import marching_cubes

from kit import *
import kit


# ------------------------------------------------------------------ blended volumes
# Each shape is a function from points (N,3) to signed distance, negative inside.

def ball(c, r):
    c, r = np.array(c, float), np.array(r if hasattr(r, "__len__") else (r,) * 3, float)

    def f(p):
        q = p - c
        k0 = np.linalg.norm(q / r, axis=1)
        k1 = np.linalg.norm(q / (r * r), axis=1)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
    return f


def limb(a, b, r0, r1, squash=(1, 1, 1)):
    """Tapered capsule from a to b."""
    s = np.array(squash, float)
    a, b = np.array(a, float) / s, np.array(b, float) / s

    def f(p):
        p = p / s
        d = b - a
        t = np.clip((p - a) @ d / (d @ d), 0, 1)
        return (np.linalg.norm(p - a - t[:, None] * d, axis=1) - (r0 + (r1 - r0) * t)) * s.min()
    return f


def brick(c, half, rnd, rot=(0, 0, 0)):
    m = Matrix.Identity(3)
    for ax, a in zip("XYZ", rot):
        m = m @ Matrix.Rotation(math.radians(a), 3, ax)
    m, c, h = np.array(m), np.array(c, float), np.array(half, float) - rnd

    def f(p):
        q = np.abs((p - c) @ m) - h
        return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(axis=1), 0) - rnd
    return f


def column(table):
    """Upright body with elliptical sections: rows of (z, half width, half depth, y centre)."""
    T = np.array(table, float)

    def f(p):
        z = np.clip(p[:, 2], T[0, 0], T[-1, 0])
        a, b, c = (np.interp(z, T[:, 0], T[:, i]) for i in (1, 2, 3))
        d = (np.sqrt((p[:, 0] / a) ** 2 + ((p[:, 1] - c) / b) ** 2) - 1) * np.minimum(a, b)
        return np.maximum(d, np.abs(p[:, 2] - z))
    return f


def blend(k, *fs):
    def f(p):
        d = fs[0](p)
        for g in fs[1:]:
            e = g(p)
            h = np.clip(0.5 + 0.5 * (e - d) / k, 0, 1)
            d = e * (1 - h) + d * h - k * h * (1 - h)
        return d
    return f


def carve(k, base, *cuts):
    def f(p):
        d = base(p)
        for g in cuts:
            e = -g(p)
            h = np.clip(0.5 - 0.5 * (e - d) / k, 0, 1)
            d = e * (1 - h) + d * h + k * h * (1 - h)
        return d
    return f


def ripple(base, amp, fn):
    return lambda p: base(p) - amp * fn(p)


def clay(f, lo, hi, vox, mat, tris, smooth=2):
    """Turn a blended volume into a mesh of about `tris` triangles."""
    lo, hi = np.array(lo, float), np.array(hi, float)
    n = np.ceil((hi - lo) / vox).astype(int) + 1
    ax = [lo[i] + vox * np.arange(n[i]) for i in range(3)]
    P = np.stack(np.meshgrid(*ax, indexing="ij"), -1).reshape(-1, 3)
    v, fc, _, _ = marching_cubes(f(P).reshape(n), 0.0, spacing=(vox,) * 3)
    me = bpy.data.meshes.new("clay")
    me.from_pydata((v + lo).tolist(), [], fc.tolist())
    me.validate()
    ob = bpy.data.objects.new("clay", me)
    bpy.context.collection.objects.link(ob)
    if smooth:
        m = ob.modifiers.new("s", "SMOOTH")
        m.factor, m.iterations = 0.5, smooth
    if len(fc) > tris:
        m = ob.modifiers.new("d", "DECIMATE")
        m.ratio = tris / len(fc)
    apply(ob)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bpy.data.objects.remove(ob)
    return kit._finish(bm, "clay", mat, 0, 0)


# ------------------------------------------------------------------ sheets, plates, locks

def grid(nu, nv, pt, mat, wrap=False):
    bm = bmesh.new()
    V = [[bm.verts.new(pt(i / nu, j / nv)) for i in range(nu if wrap else nu + 1)] for j in range(nv + 1)]
    for a, b in zip(V, V[1:]):
        for i in range(nu):
            bm.faces.new((a[i], a[(i + 1) % len(a)], b[(i + 1) % len(a)], b[i]))
    return bm, V


def plate(S, nu, nv, thick, mat, trim=None, trim_r=0.009, sides="LRTB", bulge=0.0):
    """Curved armour plate over S(u, v) in 0..1, with a rolled trim along the chosen edges.
    The outside is whichever way S's u x v normal points."""
    def nrm(u, v):
        e = 1e-3
        u, v = min(max(u, e), 1 - e), min(max(v, e), 1 - e)
        du = Vector(S(u + e, v)) - Vector(S(u - e, v))
        dv = Vector(S(u, v + e)) - Vector(S(u, v - e))
        return du.cross(dv).normalized()
    bm = bmesh.new()
    L = []
    for s in (1, 0):
        L.append([[bm.verts.new(Vector(S(i / nu, j / nv)) + nrm(i / nu, j / nv) *
                                (s * (thick + bulge * math.sin(math.pi * i / nu) * math.sin(math.pi * j / nv))))
                   for i in range(nu + 1)] for j in range(nv + 1)])
    A, B = L
    for j in range(nv):
        for i in range(nu):
            bm.faces.new((A[j][i], A[j][i + 1], A[j + 1][i + 1], A[j + 1][i]))
            bm.faces.new((B[j][i + 1], B[j][i], B[j + 1][i], B[j + 1][i + 1]))
    for j in range(nv):
        for i in (0, nu):
            bm.faces.new((A[j][i], A[j + 1][i], B[j + 1][i], B[j][i]))
    for i in range(nu):
        for j in (0, nv):
            bm.faces.new((A[j][i], B[j][i], B[j][i + 1], A[j][i + 1]))
    out = [_sharp(kit._finish(bm, "plate", mat, 0, 0))]
    if trim:
        runs = {"B": [(i / nu, 0) for i in range(nu + 1)], "R": [(1, j / nv) for j in range(nv + 1)],
                "T": [(1 - i / nu, 1) for i in range(nu + 1)], "L": [(0, 1 - j / nv) for j in range(nv + 1)]}
        for k in sides:
            pts = [Vector(S(u, v)) + nrm(u, v) * thick * 0.6 for u, v in runs[k]]
            pts = [p for i, p in enumerate(pts) if i == 0 or (p - pts[i - 1]).length > 1e-4]
            if len(pts) > 2:
                out.append(tube(pts, trim_r, trim, 5, subdiv=1))
    return out


def _sharp(ob, angle=50):
    ob.data.set_sharp_from_angle(angle=math.radians(angle))
    return ob


def lock(points, width, thick, mat, centre, sub=4, sides=8, root=0.55, belly=0.35):
    """Tapering lock of hair whose flat side faces away from `centre`."""
    P = [Vector(p) for p in points]
    C, n = Vector(centre), len(P) - 1
    pts = []
    for i in range(n):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, n)]
        for k in range(sub):
            t = k / sub
            pts.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    pts.append(P[-1])
    bm, rings = bmesh.new(), []
    for i, p in enumerate(pts):
        t = i / (len(pts) - 1)
        T = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        O = p - C
        O = (O - T * O.dot(T)).normalized()
        W = T.cross(O)
        g = root + (1 - root) * math.sin(min(t / belly, 1) * math.pi / 2)
        g *= max(0.03, 1 - max(0, (t - belly) / (1 - belly)) ** 1.7)
        ring = []
        for k in range(sides):
            a = TAU * k / sides
            c, s = math.cos(a), math.sin(a)
            # a raised centre ridge catches the light like a carved lock
            ring.append(bm.verts.new(p + W * c * width * g + O * s * thick * g * (1.25 if k == sides // 4 else 1)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    return kit._finish(bm, "lock", mat, 0, 0)


def cloth_panel(F, cols, rows, thick, mat, trim, nu, nv, hem=0.9, side=0.05, lining=None):
    """Sheet for the runtime cloth: F(u, v) is the rest surface. Each vertex stores (u, v, offset)."""
    bm = bmesh.new()
    lay = bm.verts.layers.float_vector.new("_cloth")
    mats = [mat, trim, lining or mat]

    def nrm(u, v):
        e = 1e-3
        u, v = min(max(u, e), 1 - e), min(max(v, e), 1 - e)
        return (Vector(F(u + e, v)) - Vector(F(u - e, v))).cross(Vector(F(u, v + e)) - Vector(F(u, v - e))).normalized()
    us = sorted({0, side, 1 - side, 1} | {side + (1 - 2 * side) * i / nu for i in range(nu + 1)})
    vs = sorted({0, hem, 1} | {hem * j / nv for j in range(nv + 1)})
    S = []
    for s in (1, -1):
        g = []
        for v in vs:
            row = []
            for u in us:
                edge = u in (0, 1) or v == 1 or u in (side, 1 - side) or v == hem
                off = s * thick * (0.5 if not edge else 0.75)
                p = bm.verts.new(Vector(F(u, v)) + nrm(u, v) * off)
                p[lay] = (u, v, off)
                row.append(p)
            g.append(row)
        S.append(g)
    A, B = S
    nU, nV = len(us) - 1, len(vs) - 1
    for j in range(nV):
        for i in range(nU):
            e = i == 0 or i == nU - 1 or vs[j] >= hem
            f = bm.faces.new((A[j][i], A[j][i + 1], A[j + 1][i + 1], A[j + 1][i]))
            f.material_index = 1 if e else 0
            f = bm.faces.new((B[j][i + 1], B[j][i], B[j + 1][i], B[j + 1][i + 1]))
            f.material_index = 1 if e else 2
    for j in range(nV):
        for i in (0, nU):
            bm.faces.new((A[j][i], A[j + 1][i], B[j + 1][i], B[j][i])).material_index = 1
    for i in range(nU):
        for j in (0, nV):
            bm.faces.new((A[j][i], B[j][i], B[j][i + 1], A[j][i + 1])).material_index = 1
    ob = kit._finish(bm, "cloth", None, 0, 0)
    for m in mats:
        ob.data.materials.append(MATS[m])
    rest = [list(F(i / (cols - 1), j / (rows - 1))) for j in range(rows) for i in range(cols)]
    return ob, rest


def sheet(F, cols, rows, cut, thick, mat, trim, lining, nu, nv, side=0.035, edge=0.05, hem=None, fold=None, lift=0.0):
    """Like cloth_panel, but the lower edge follows v = cut(u). Cutting in cloth space keeps the simulated grid coarse and the outline sharp.
    `hem` is another material for the lower border. `fold(u, v)` pushes the sheet out into pleats finer than the simulated grid, and `lift` lays it
    over another sheet with the same F."""
    fold = fold or (lambda u, v: 0.0)
    bm = bmesh.new()
    lay = bm.verts.layers.float_vector.new("_cloth")

    us = sorted({0, 1, side, 1 - side} | {i / nu for i in range(nu + 1) if side * 1.3 < i / nu < 1 - side * 1.3})
    S = []
    for s in (1, -1):
        g = []
        for u in us:
            e = 0.5 / nu
            lean = (cut(min(1, u + e)) - cut(max(0, u - e))) / (min(1, u + e) - max(0, u - e))
            low, band = cut(u), edge * min(2.6, math.hypot(1, lean * 1.6))  # keeps the border even along steep cuts
            col = []
            for v in [(low - band) * j / nv for j in range(nv + 1)] + [low]:
                off = s * thick * (0.75 if u in (0, 1, side, 1 - side) or v >= low - band - 1e-6 else 0.5)
                off += lift + fold(u, v)
                p = bm.verts.new(Vector(F(u, v)) + out_of(F, u, v) * off)
                p[lay] = (u, v, off)
                col.append(p)
            g.append(col)
        S.append(g)
    A, B = S
    n, m = len(us) - 1, nv + 1
    for i in range(n):
        for j in range(m):
            e = 3 if hem and j == m - 1 else 1 if i in (0, n - 1) or j == m - 1 else 0
            bm.faces.new((A[i][j], A[i + 1][j], A[i + 1][j + 1], A[i][j + 1])).material_index = e
            bm.faces.new((B[i + 1][j], B[i][j], B[i][j + 1], B[i + 1][j + 1])).material_index = e or 2
        for j in (0, m):
            bm.faces.new((A[i][j], B[i][j], B[i + 1][j], A[i + 1][j])).material_index = 3 if hem and j else 1
    for i in (0, n):
        for j in range(m):
            bm.faces.new((A[i][j], A[i][j + 1], B[i][j + 1], B[i][j])).material_index = 1
    ob = kit._finish(bm, "sheet", None, 0, 0)
    for k in (mat, trim, lining) + ((hem,) if hem else ()):
        ob.data.materials.append(MATS[k])
    return ob, dict(cols=cols, rows=rows, rest=[list(F(i / (cols - 1), j / (rows - 1))) for j in range(rows) for i in range(cols)])


def out_of(F, u, v):
    e = 1e-3
    u, v = min(max(u, e), 1 - e), min(max(v, e), 1 - e)
    return (Vector(F(u + e, v)) - Vector(F(u - e, v))).cross(Vector(F(u, v + e)) - Vector(F(u, v - e))).normalized()


# ------------------------------------------------------------------ skin weights

def skin(obs, weight, order):
    """Store up to four bone influences per vertex. `weight` is a bone name or a function p -> {bone: w}."""
    for ob in obs if isinstance(obs, (list, tuple)) else [obs]:
        me = ob.data
        J = me.attributes.new("_joints", "QUATERNION", "POINT")
        W = me.attributes.new("_weights", "QUATERNION", "POINT")
        for i, v in enumerate(me.vertices):
            w = {weight: 1.0} if isinstance(weight, str) else weight(v.co)
            top = sorted(((x, k) for k, x in w.items() if x > 1e-3), reverse=True)[:4]
            s = sum(x for x, _ in top)
            top += [(0, top[0][1])] * (4 - len(top))
            J.data[i].value = [order.index(k) for _, k in top]
            W.data[i].value = [x / s for x, _ in top]
    return obs


def along(*stops):
    """Weights that hand over between bones along an axis: (bone, axis value) with smooth crossovers.
    stops: [(bone, start, softness)], measured by `key(p)`, first bone needs no start."""
    def mk(key):
        def f(p):
            x, w, rest = key(p), {}, 1.0
            for bone, start, soft in reversed(stops):
                t = 1.0 if start is None else min(1, max(0, (x - start) / soft + 0.5))
                t = t * t * (3 - 2 * t)
                w[bone] = w.get(bone, 0) + rest * t
                rest *= 1 - t
            return w
        return f
    return mk
