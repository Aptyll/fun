"""Sharp figures: tapering solids and folded plates with crisp ridges, for characters built from clear planes.

Everything is given by a few control points. Along its length a form is a smooth curve; across it, the corners stay corners, so every ridge
runs the whole length and catches one line of light. `bow` bulges the planes between two ridges a little: straight against curve.
"""
import numpy as np
from scipy.interpolate import PchipInterpolator

from kit import *
import kit

V = Vector


def _along(rows, n):
    """Rows of control points, smoothly refined to n + 1 rows. A row may carry its own place in the length."""
    P = np.array(rows, float)
    if len(P) == 2:
        t = np.linspace(0, 1, n + 1)[:, None, None]
        return P[0] * (1 - t) + P[1] * t
    d = np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1)
    s = np.concatenate([[0], np.cumsum(np.maximum(d, 1e-5))])
    q = sorted(set(np.linspace(0, s[-1], n + 1)))
    return PchipInterpolator(s, P, axis=0)(q)


def _across(P, cuts, bow, closed=False):
    """Splits the planes between ridges `cuts` times and bulges them by a share of their width."""
    if cuts < 2:
        return P
    out = []
    n = P.shape[1]
    m = n if closed else n - 1
    mid = P.mean(1, keepdims=True) if closed else None
    for i in range(m):
        a, b = P[:, i], P[:, (i + 1) % n]
        w = np.linalg.norm(b - a, axis=1, keepdims=True)
        if closed:
            away = (a + b) / 2 - mid[:, 0]
        else:
            t = np.gradient(a + b, axis=0)
            away = np.cross(b - a, t)
        away = away - (b - a) * ((away * (b - a)).sum(1, keepdims=True) / np.maximum(w * w, 1e-12))
        away /= np.maximum(np.linalg.norm(away, axis=1, keepdims=True), 1e-9)
        for k in range(cuts):
            t = k / cuts
            out.append(a + (b - a) * t + away * w * bow * 4 * t * (1 - t))
    if not closed:
        out.append(P[:, -1])
    return np.stack(out, 1)


def solid(rows, mat, n=10, cuts=1, bow=0.0, bevel=0.004, cap=True, crease=9):
    """A closed form through sections of equally many corners."""
    P = _across(_along(rows, n), cuts, bow, True)
    bm = bmesh.new()
    bm.edges.layers.float.new("bevel_weight_edge")
    G_ = [[bm.verts.new(p) for p in r] for r in P]
    m, lines = len(G_[0]), []
    for a, b in zip(G_, G_[1:]):
        for i in range(m):
            bm.faces.new((a[i], a[(i + 1) % m], b[(i + 1) % m], b[i]))
            if i % cuts == 0:
                lines.append(bm.edges.get((a[i], b[i])))
    if cap:
        bm.faces.new(G_[0][::-1])
        bm.faces.new(G_[-1])
        lines += [bm.edges.get((r[i], r[(i + 1) % m])) for r in (G_[0], G_[-1]) for i in range(m)]
    return done(bm, mat, bevel, lines, crease)


def fold(rows, mat, thick=0.010, n=10, cuts=1, bow=0.0, bevel=0.003, out=None, edge=1.0, hard=False, crease=9):
    """A plate over rows of control points, outside where the rows' across x along points, or away from the point `out`. `edge` below 1 thins it toward its rim, like a blade.
    `hard` leaves the rows as creases too: a plate beaten out of flat facets."""
    P = _across(np.array(rows, float) if hard else _along(rows, n), cuts, bow)
    du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0)
    N = np.cross(du, dv)
    N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
    if out is not None and ((P - np.array(out, float)) * N).sum() < 0:
        N = -N
    k = np.full(P.shape[:2], thick)
    if edge < 1:
        k[:, 0] *= edge; k[:, -1] *= edge; k[0] *= edge; k[-1] *= edge
    Q = P - N * k[..., None]
    bm = bmesh.new()
    bm.edges.layers.float.new("bevel_weight_edge")
    A, B = ([[bm.verts.new(p) for p in r] for r in X] for X in (P, Q))
    J, I = len(A) - 1, len(A[0]) - 1
    lines = []
    for j in range(J):
        for i in range(I):
            bm.faces.new((A[j][i], A[j][i + 1], A[j + 1][i + 1], A[j + 1][i]))
            bm.faces.new((B[j][i + 1], B[j][i], B[j + 1][i], B[j + 1][i + 1]))
        for i in (0, I):
            bm.faces.new((A[j][i], A[j + 1][i], B[j + 1][i], B[j][i]))
        lines += [bm.edges.get((A[j][i], A[j + 1][i])) for i in range(0, I + 1, cuts)]
    if hard:
        lines += [bm.edges.get((A[j][i], A[j][i + 1])) for j in range(1, J) for i in range(I)]
    for i in range(I):
        for j in (0, J):
            bm.faces.new((A[j][i], B[j][i], B[j][i + 1], A[j][i + 1]))
            lines.append(bm.edges.get((A[j][i], A[j][i + 1])))
    return done(bm, mat, bevel, lines, crease)


def done(bm, mat, bevel, lines=(), crease=9):
    """Planes stay calm and flat; every ridge in `lines` becomes a narrow chamfer of its own, painted with `mat` + '+' so it can catch the light."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    w = bm.edges.layers.float.get("bevel_weight_edge")
    for e in lines:
        if e and len(e.link_faces) == 2 and (not e.is_convex or e.calc_face_angle(0) > math.radians(crease)) and e.is_convex:
            e[w] = 1.0
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    me = bpy.data.meshes.new("form")
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("form", me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(MATS[mat])
    me.materials.append(MATS.get(mat + "+") or MATS[mat])
    if bevel:
        m = ob.modifiers.new("b", "BEVEL")
        m.width, m.segments, m.limit_method, m.material, m.use_clamp_overlap = bevel, 1, "WEIGHT", 1, True
        apply(ob)
        me = ob.data
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.set_sharp_from_angle(angle=math.radians(max(20, crease + 8)))
    bm = bmesh.new()
    bm.from_mesh(me)
    for e in bm.edges:  # the chamfer ends hard on both sides
        f = e.link_faces
        if len(f) == 2 and f[0].material_index != f[1].material_index:
            e.smooth = False
    bm.to_mesh(me)
    bm.free()
    # how high each point lies within its own form (1 bottom, 2 top; 0 means "not told"), so the brush can lighten every plane toward its top
    z = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", z)
    z = z[2::3]
    a = me.attributes.new("height_in", "FLOAT", "POINT")
    a.data.foreach_set("value", 1 + (z - z.min()) / max(z.max() - z.min(), 1e-5))
    return ob


def frame(a, b, front=(0, -1, 0)):
    """Axes for a form that runs from a to b: side, front, along."""
    a, b = V(a), V(b)
    z = (b - a).normalized()
    y = V(front)
    y = (y - z * y.dot(z)).normalized()
    return a, y.cross(z).normalized() * -1, y, z, (b - a).length


def local(a, b, rows, front=(0, -1, 0)):
    """Control points given as (side, front, share of the length) along a line from a to b."""
    o, x, y, z, L = frame(a, b, front)
    return [[tuple(o + x * p[0] + y * p[1] + z * p[2] * L) for p in r] for r in rows]


def strut(a, b, sizes, mat, front=(0, -1, 0), corner=0.35, n=6, bevel=0.003):
    """A tapering bar of eight corners: sizes are (share of the length, half width, half depth)."""
    rows = []
    for t, w, d in sizes:
        c, e = w * (1 - corner), d * (1 - corner)
        rows.append([(-c, d, t), (c, d, t), (w, e, t), (w, -e, t), (c, -d, t), (-c, -d, t), (-w, -e, t), (-w, e, t)])
    return solid(local(a, b, rows, front), mat, n, bevel=bevel)


def disc(at, axis, r, half, mat, ring=None, sides=28, bevel=0.004, seat=None):
    """A precise joint: a drum across the limb with a sunken face, a raised rim and a small pin."""
    axis = V(axis).normalized()
    out = []
    prof = [(0.001, -half), (r * 0.80, -half), (r, -half * 0.80), (r, half * 0.80), (r * 0.80, half), (r * 0.62, half), (r * 0.56, half * 0.82), (0.24 * r, half * 0.82), (0.20 * r, half * 0.98), (0.001, half * 0.98)]
    prof = [(0.001, -half * 0.98), (0.20 * r, -half * 0.98), (0.24 * r, -half * 0.82), (r * 0.56, -half * 0.82), (r * 0.62, -half)] + prof[1:]
    o = lathe(prof, mat, sides)
    o.data.set_sharp_from_angle(angle=math.radians(28))
    q = axis.to_track_quat("Z", "Y").to_matrix().to_4x4()
    o.data.transform(Matrix.Translation(at) @ q)
    out.append(o)
    return out


def flip(obs):
    """The same parts on the other side."""
    res = []
    for o in obs:
        c = o.copy()
        c.data = o.data.copy()
        bpy.context.collection.objects.link(c)
        c.data.transform(Matrix.Diagonal((-1, 1, 1, 1)))
        c.data.flip_normals()
        res.append(c)
    return res


def line(points, w, mat, up=0.004, front=(0, -1, 0)):
    """A thin inlaid strip of light along points; `front` is the way it faces."""
    P = [V(p) for p in points]
    rows = []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        f = V(front)
        f = (f - d * f.dot(d)).normalized()
        s = f.cross(d).normalized() * w * 0.5
        rows.append([p - s - f * up, p - s * 0.6 + f * up, p + s * 0.6 + f * up, p + s - f * up])
    return solid(rows, mat, max(2, (len(P) - 1) * 4), bevel=0)
