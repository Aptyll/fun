"""Clean plates with real creases, and paint laid on in planes: what the tall, sharp figures are made of.

`forged` turns a small grid of points into a plate: every row and column of the grid stays a crease, or is rounded by asking for steps in between.
`oil` is the paint: two or three values for each form, chosen by the way a plane faces, with a broken brush edge where one meets the next.
"""
import numpy as np

from sculpt import *
import kit

V3 = Vector


def curve(P, n, axis=0):
    """Smooth curve through the points of a grid along one axis, with n steps between neighbours. n = 1 leaves the corners."""
    P = np.asarray(P, float)
    if n <= 1:
        return P
    P = np.moveaxis(P, axis, 0)
    m, out = len(P) - 1, []
    for i in range(m):
        b, c = P[i], P[i + 1]
        a = P[i - 1] if i else 2 * b - c
        d = P[i + 2] if i + 2 <= m else 2 * c - b
        for k in range(n):
            t = k / n
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-1])
    return np.moveaxis(np.array(out), 0, axis)


def smooth(P, su=4, sv=3, ridges=(), folds=()):
    """Rounds a grid, but keeps the columns in `ridges` and the rows in `folds` as hard edges."""
    def part(P, n, axis, keep):
        P = np.moveaxis(np.asarray(P, float), axis, 0)
        cut = [0, *sorted(keep), len(P) - 1]
        out = [curve(P[a:b + 1], n)[(1 if i else 0):] for i, (a, b) in enumerate(zip(cut, cut[1:]))]
        return np.moveaxis(np.concatenate(out), 0, axis)
    return part(part(P, sv, 0, folds), su, 1, ridges)


def normals(P):
    du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0)
    n = np.cross(du, dv)
    return n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9)


def forged(P, mat, thick=0.008, bevel=0.0025, su=1, sv=1, away=(0, 0, 0), sharp=20, edge=1.0, seg=2):
    """Plate over a grid P[row][column] of points, which lie on its outer face. `away` is a point behind it. `su` and `sv` round it along columns and rows.
    `edge` below 1 thins the plate toward its rim, so it ends in a blade and not in a wall."""
    P = curve(curve(P, sv, 0), su, 1)
    n = normals(P)
    if ((P - np.array(away)) * n).sum() < 0:
        n = -n
    R, C = P.shape[:2]
    t = np.full((R, C), thick)
    if edge < 1:
        t[[0, -1], :] *= edge
        t[:, [0, -1]] *= edge
    Q = P - n * t[..., None]
    bm = bmesh.new()
    A, B = ([[bm.verts.new(p) for p in row] for row in G] for G in (P, Q))
    for j in range(R - 1):
        for i in range(C - 1):
            bm.faces.new((A[j][i], A[j][i + 1], A[j + 1][i + 1], A[j + 1][i]))
            bm.faces.new((B[j][i + 1], B[j][i], B[j + 1][i], B[j + 1][i + 1]))
    for j in range(R - 1):
        for i in (0, C - 1):
            bm.faces.new((A[j][i], A[j + 1][i], B[j + 1][i], B[j][i]))
    for i in range(C - 1):
        for j in (0, R - 1):
            bm.faces.new((A[j][i], B[j][i], B[j][i + 1], A[j][i + 1]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)
    ob = kit._finish(bm, "forged", mat, 0, 0)
    return edged(ob, bevel, sharp, seg)


def edged(ob, bevel, sharp=20, seg=2):
    if bevel:
        m = ob.modifiers.new("b", "BEVEL")
        m.width, m.segments, m.limit_method, m.angle_limit, m.use_clamp_overlap, m.harden_normals = bevel, seg, "ANGLE", math.radians(sharp), True, False
        w = ob.modifiers.new("w", "WEIGHTED_NORMAL")
        w.keep_sharp, w.weight = True, 80
        kit.apply(ob)
    return ob


def on(P, path, lift=0.0, su=1, sv=1, away=(0, 0, 0)):
    """Points on the face of a plate made by `forged`, from (u, v) in 0..1 along its columns and rows."""
    P = curve(curve(P, sv, 0), su, 1)
    n = normals(P)
    if ((P - np.array(away)) * n).sum() < 0:
        n = -n
    R, C = P.shape[:2]
    out = []
    for u, v in path:
        x, y = min(max(u, 0), 1) * (C - 1), min(max(v, 0), 1) * (R - 1)
        i, j = min(int(x), C - 2), min(int(y), R - 2)
        a, b = x - i, y - j
        g = lambda G: (G[j, i] * (1 - a) + G[j, i + 1] * a) * (1 - b) + (G[j + 1, i] * (1 - a) + G[j + 1, i + 1] * a) * b
        q = g(n)
        out.append(Vector(g(P) + q / np.linalg.norm(q) * lift))
    return out


def walk(path, step=0.05):
    """More points along a polyline in (u, v), so that a line laid on a plate follows its creases."""
    out = []
    for (a, b), (c, d) in zip(path, path[1:]):
        n = max(1, math.ceil(math.hypot(c - a, d - b) / step))
        out += [(a + (c - a) * k / n, b + (d - b) * k / n) for k in range(n)]
    return out + [path[-1]]


def inlay(P, path, width, mat="ember", rim="gold", away=(0, 0, 0), su=1, sv=1, taper=0.0, proud=0.0012, step=0.05):
    """A thin line of light let into a plate, between two finer lips of metal. Ends in points when `taper` is 1."""
    uv = walk(path, step)
    c = [np.array(p) for p in on(P, uv, 0, su, sv, away)]
    up = [np.array(a) - b for a, b in zip(on(P, uv, 1, su, sv, away), c)]
    n = len(c)
    parts = []
    for m, w, h in ((rim, width * 0.5 + 0.0028, proud * 0.6), (mat, width * 0.5, proud * 1.6)):
        if m is None:
            continue
        bm, rows = bmesh.new(), []
        for i in range(n):
            t = c[min(i + 1, n - 1)] - c[max(i - 1, 0)]
            s = np.cross(t, up[i])
            s /= np.linalg.norm(s) + 1e-9
            f = i / (n - 1)
            k = 1 - taper * (1 - min(1, min(f, 1 - f) / 0.18)) * 0.92
            rows.append([bm.verts.new(c[i] + s * w * k * x + up[i] * y) for x, y in ((-1, -0.0022), (-0.9, h), (0.9, h), (1, -0.0022))])
        for a, b in zip(rows, rows[1:]):
            for k in range(3):
                bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
            bm.faces.new((a[3], a[0], b[0], b[3]))
        bm.faces.new(rows[0])
        bm.faces.new(rows[-1][::-1])
        parts.append(kit._finish(bm, "inlay", m, 0, 0, smooth=False))
    return parts


def rimmed(P, sides, r, mat="gold", away=(0, 0, 0), su=1, sv=1):
    """A fine bead along the chosen edges (L, R, T for the first row, B for the last)."""
    runs = dict(T=[(0, 0), (1, 0)], B=[(0, 1), (1, 1)], L=[(0, 0), (0, 1)], R=[(1, 0), (1, 1)])
    out = []
    for s in sides:
        pts = on(P, walk(runs[s], 0.04), 0.0, su, sv, away)
        pts = [p for i, p in enumerate(pts) if i == 0 or (p - pts[i - 1]).length > 1e-3]
        if len(pts) < 3:  # an edge drawn together to a point needs no bead
            continue
        out.append(tube(pts, r, mat, 5, subdiv=1))
    return out


# ------------------------------------------------------------------ paint

def oil(name, shade, base, light, edge=None, deep="#241a26", rough=0.8, metal=0.0, cuts=(0.34, 0.66), brush=0.30, size=1.0, grain=(1, 1, 1), soft=0.10, wear=0.35, wear_r=0.006,
        ao_dist=0.07, ao=0.8, rise=None, bump=0.05, emit=None, emit_power=1.0, key=(-0.42, -0.50, 0.76), tint=None, vary=0.0):
    """Paint set down in planes. `cuts` are the two places where shade turns to base and base to light, on a scale from facing away from the light (0) to facing it (1).
    `brush` breaks up those borders with strokes, `soft` blurs them. `tint` is a list of (centre, radius, colour, amount): a blush laid into the paint."""
    mat = bpy.data.materials.new(name)
    if mat.node_tree is None:
        mat.use_nodes = True
    g = kit.G(mat)
    co = g.n("ShaderNodeTexCoord").outputs["Object"]
    geo = g.n("ShaderNodeNewGeometry")
    k = Vector(key).normalized()
    bev = g.n("ShaderNodeBevel", {"Radius": wear_r}, samples=6).outputs[0]
    dot = g.n("ShaderNodeVectorMath", {0: geo.outputs["Normal"], 1: tuple(k)}, operation="DOT_PRODUCT").outputs[1]
    lit = g.m("ADD", g.m("MULTIPLY", dot, 0.5), 0.5)
    # strokes: long blotches turned a different way in every patch, as a flat brush leaves them
    warp = g.noise(co, 5 * size, 2, out=1)
    off = g.n("ShaderNodeVectorMath", {0: g.n("ShaderNodeVectorMath", {0: warp, 1: (0.5, 0.5, 0.5)}, operation="SUBTRACT").outputs[0], 3: 0.10 / size}, operation="SCALE").outputs[0]
    wco = g.scale(g.n("ShaderNodeVectorMath", {0: co, 1: off}, operation="ADD").outputs[0], grain)
    cell = g.n("ShaderNodeTexVoronoi", {"Vector": wco, "Scale": 7 * size})
    turn = g.n("ShaderNodeVectorMath", {0: cell.outputs["Color"], 3: 1.6}, operation="SCALE").outputs[0]
    lay = g.n("ShaderNodeVectorRotate", {"Vector": wco, "Rotation": turn}, rotation_type="EULER_XYZ").outputs[0]
    stroke = g.noise(g.scale(lay, (9 * size, 34 * size, 34 * size)), 1.0, 3, 0.55)
    patch = g.n("ShaderNodeSeparateColor", {0: cell.outputs["Color"]}).outputs[0]
    v = g.m("ADD", lit, g.m("MULTIPLY", g.m("SUBTRACT", stroke, 0.5), brush))
    v = g.m("ADD", v, g.m("MULTIPLY", g.m("SUBTRACT", patch, 0.5), brush * 0.35))
    if rise:
        h = g.rng(g.n("ShaderNodeSeparateXYZ", {0: co}).outputs[2], rise[0], rise[1])
        v = g.m("ADD", v, g.m("MULTIPLY", g.m("SUBTRACT", h, 0.6), rise[2]))
    col = g.mix(g.rng(v, cuts[0] - soft, cuts[0] + soft), srgb(shade), srgb(base))
    col = g.mix(g.rng(v, cuts[1] - soft, cuts[1] + soft), col, srgb(light))
    if vary:
        q = g.rng(g.noise(co, 3.0 * size, 2), 0.35, 0.65, -vary, vary)
        col = g.n("ShaderNodeHueSaturation", {"Hue": g.m("ADD", 0.5, g.m("MULTIPLY", q, 0.10)), "Value": g.m("ADD", 1.0, q), "Color": col}).outputs[0]
    for c, r, colour, amount, *full in tint or ():  # full: how far out it is at full strength; close to 1 is a clear edge
        d = g.n("ShaderNodeVectorMath", {0: co, 1: tuple(c)}, operation="SUBTRACT").outputs[0]
        d = g.n("ShaderNodeVectorMath", {0: g.scale(d, tuple(1 / x for x in (r if hasattr(r, "__len__") else (r,) * 3)))}, operation="LENGTH").outputs[1]
        d = g.m("ADD", d, g.m("MULTIPLY", g.m("SUBTRACT", stroke, 0.5), 0.10 if full else 0.35))
        col = g.mix(g.m("MULTIPLY", g.rng(d, 1.0, full[0] if full else 0.25), amount), col, srgb(colour))
    near = g.n("ShaderNodeAmbientOcclusion", {"Distance": wear_r * 1.8}, samples=6).outputs["AO"]
    bd = g.n("ShaderNodeVectorMath", {0: bev, 1: geo.outputs["Normal"]}, operation="DOT_PRODUCT").outputs[1]
    ed = g.m("MULTIPLY", g.rng(bd, 0.992, 0.90), g.rng(near, 0.70, 0.95))
    ed = g.m("MULTIPLY", g.m("MULTIPLY", ed, g.rng(g.noise(co, 16 * size, 3), 0.30, 0.55)), wear, clamp=True)
    col = g.mix(ed, col, srgb(edge or light))
    occ = g.n("ShaderNodeAmbientOcclusion", {"Distance": ao_dist}, samples=12).outputs["AO"]
    col = g.mix(g.m("MULTIPLY", g.rng(occ, 0.80, 0.20), ao), col, srgb(deep))
    em = (0, 0, 0)
    if emit:
        em = tuple(min(c, 1.0) for c in srgb(emit))
    mat["emit_power"] = emit_power
    rgh = g.m("ADD", rough, g.m("MULTIPLY", g.m("SUBTRACT", stroke, 0.5), 0.22), clamp=True)
    orm = g.n("ShaderNodeCombineColor", {0: occ, 1: rgh, 2: metal}).outputs[0]
    bmp = g.n("ShaderNodeBump", {"Height": stroke, "Strength": bump, "Distance": 0.02 / size, "Normal": bev}).outputs[0]
    out = g.n("ShaderNodeOutputMaterial")
    e, d = g.n("ShaderNodeEmission"), g.n("ShaderNodeBsdfDiffuse", {"Normal": bmp})
    e.name, d.name, out.name = "BAKE_EMIT", "BAKE_DIFF", "OUT"
    for nm, s in (("color", col), ("orm", orm), ("emit", g.n("ShaderNodeCombineColor", {0: em[0], 1: em[1], 2: em[2]}).outputs[0])):
        r = g.n("NodeReroute")
        r.name = "R_" + nm
        g.put(r.inputs[0], s)
    kit.MATS[name] = mat
    return mat
