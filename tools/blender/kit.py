"""Shared modelling, painting and baking helpers for every asset kit.

Assets are modelled as clean bevelled low-poly shapes, painted by procedural
shaders (edge wear, cavity tint, brushy colour patches), then baked down to one
base colour / normal / ORM / emissive atlas per kit and exported as a GLB.
Blender axes: Z up, -Y is towards the camera (exported as +Z in three.js).
"""
import math
import os
import random
import sys

import bpy  # must come before bmesh: it registers the bundled modules
import bmesh
from mathutils import Matrix, Vector, noise

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "public", "models")
TAU = math.tau


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.use_denoising = False
    sc.world = bpy.data.worlds.new("w")
    MATS.clear()


# ------------------------------------------------------------------ geometry

def _finish(bm, name, mat, bevel, segments, smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    if mat:
        me.materials.append(MATS[mat])
    for p in me.polygons:
        p.use_smooth = smooth
    if bevel:
        m = ob.modifiers.new("b", "BEVEL")
        m.width, m.segments, m.limit_method = bevel, segments, "ANGLE"
        m.angle_limit = math.radians(25)
        m.use_clamp_overlap = True
        w = ob.modifiers.new("w", "WEIGHTED_NORMAL")
        w.keep_sharp = True
        apply(ob)
    return ob


def apply(ob):
    deps = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(deps))
    ob.modifiers.clear()
    old = ob.data
    ob.data = me
    bpy.data.meshes.remove(old)
    return ob


def xf(ob, loc=(0, 0, 0), rot=(0, 0, 0), scale=None):
    m = Matrix.Translation(loc)
    for ax, a in zip("XYZ", rot):
        m = m @ Matrix.Rotation(math.radians(a), 4, ax)
    if scale:
        s = (scale,) * 3 if isinstance(scale, (int, float)) else scale
        m = m @ Matrix.Diagonal((*s, 1))
    ob.data.transform(m)
    return ob


def box(size, mat, bevel=0.04, seg=2, taper=1.0, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Box whose origin is the centre of its base."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        t = taper if v.co.z > 0 else 1
        v.co = Vector((v.co.x * size[0] * t, v.co.y * size[1] * t, (v.co.z + 0.5) * size[2]))
    return xf(_finish(bm, "box", mat, bevel, seg), loc, rot)


def prism(pts, depth, mat, bevel=0.03, seg=2, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Extrude an XZ outline along Y, centred on Y."""
    bm = bmesh.new()
    a = [bm.verts.new((x, -depth / 2, z)) for x, z in pts]
    b = [bm.verts.new((x, depth / 2, z)) for x, z in pts]
    bm.faces.new(a)
    bm.faces.new(b[::-1])
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[j], a[i], b[i], b[j]))
    return xf(_finish(bm, "prism", mat, bevel, seg), loc, rot)


def cyl(r, h, mat, sides=20, bevel=0.03, seg=2, r2=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r,
                          radius2=r if r2 is None else r2, depth=h)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, h / 2))
    return xf(_finish(bm, "cyl", mat, bevel, seg), loc, rot)


def arc(r0, r1, z0, z1, a0, a1, mat, seg=8, inset=0.0, bevel=0.04, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Curved block, angles in degrees. `inset` slopes the top edges in."""
    bm = bmesh.new()
    full = abs(a1 - a0) >= 360
    rows = []
    for i in range(seg if full else seg + 1):
        a = math.radians(a0 + (a1 - a0) * i / seg)
        c, s = math.cos(a), math.sin(a)
        rows.append([bm.verts.new((r * c, r * s, z)) for r, z in
                     ((r0, z0), (r1, z0), (r1 - inset, z1), (r0 + inset, z1))])
    n = len(rows)
    for i in range(n if full else n - 1):
        p, q = rows[i], rows[(i + 1) % n]
        for k in range(4):
            bm.faces.new((p[k], p[(k + 1) % 4], q[(k + 1) % 4], q[k]))
    if not full:
        bm.faces.new(rows[0])
        bm.faces.new(rows[-1][::-1])
    return xf(_finish(bm, "arc", mat, bevel, 2), loc, rot)


def tube(points, radii, mat, sides=10, ridges=0, ridge=0.15, twist=0.0, subdiv=4, wobble=0.0, seed=0, cap=True):
    """Sweep a round (optionally ridged) section along a smoothed polyline."""
    P = [Vector(p) for p in points]
    R = radii if isinstance(radii, (list, tuple)) else [radii] * len(P)
    pts, rs = [], []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for k in range(subdiv):
            t = k / subdiv
            pts.append(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                              + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
            rs.append(R[i] * (1 - t) + R[i + 1] * t)
    pts.append(P[-1])
    rs.append(R[-1])
    bm = bmesh.new()
    up = Vector((0.31, 0.77, 0.55)).normalized()
    rings = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        side = d.cross(up)
        side = side.normalized() if side.length > 1e-4 else d.orthogonal().normalized()
        up = side.cross(d).normalized()
        ring = []
        for k in range(sides):
            a = TAU * k / sides
            r = rs[i]
            if ridges:
                r *= 1 + ridge * math.sin(ridges * a + twist * i)
            if wobble:
                r *= 1 + wobble * noise.noise(p * 1.7 + Vector((seed, k * 0.6, 0)))
            ring.append(bm.verts.new(p + (side * math.cos(a) + up * math.sin(a)) * r))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    if cap:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
    return _finish(bm, "tube", mat, 0, 0)


def lathe(profile, mat, sides=24, bevel=0, loc=(0, 0, 0), rot=(0, 0, 0), scale=None):
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        rings.append([bm.verts.new((r * math.cos(TAU * k / sides), r * math.sin(TAU * k / sides), z))
                      for k in range(sides)])
    for a, b in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((a[k], a[(k + 1) % sides], b[(k + 1) % sides], b[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    return xf(_finish(bm, "lathe", mat, bevel, 2), loc, rot, scale)


def chisel(size, mat, seed, cuts=14, depth=(0.70, 0.93), bevel=0.07, up_bias=0.0, loc=(0, 0, 0), rot=(0, 0, 0), nicks=0):
    """Chunky carved stone: a box repeatedly sliced by random planes. Base-centred.
    `nicks` knocks small chips off corners and edges afterwards."""
    rnd = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    s = Vector(size)
    for v in bm.verts:
        v.co = Vector((v.co.x * s.x, v.co.y * s.y, v.co.z * s.z))
    for k in range(cuts + nicks):
        n = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(up_bias, 0.8))).normalized()
        if k >= cuts:  # aim at a corner or along an edge, mostly the upper ones
            n = Vector((rnd.choice((-1, 1)) * rnd.uniform(0.5, 1), rnd.choice((-1, 1)) * rnd.uniform(0.5, 1), rnd.choice((-1, 1, 1)) * rnd.uniform(0.4, 1)))
            if rnd.random() < 0.35:
                n[rnd.randrange(3)] *= 0.12
            n.normalize()
        sup = max(v.co.dot(n) for v in bm.verts)
        d = sup * rnd.uniform(*depth) if k < cuts else sup - min(s) * rnd.uniform(0.05, 0.13)
        geo = bm.verts[:] + bm.edges[:] + bm.faces[:]
        res = bmesh.ops.bisect_plane(bm, geom=geo, dist=1e-4, plane_co=n * d, plane_no=n, clear_outer=True)
        edges = [e for e in res["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
        if edges:
            bmesh.ops.holes_fill(bm, edges=edges, sides=0)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=min(size) * 0.04)
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(4), verts=bm.verts, edges=bm.edges)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, s.z / 2))
    return xf(_finish(bm, "rock", mat, bevel, 2), loc, rot)


def flag(outline, top, mat, seed=0, lip=0.03, skirt=0.16, loc=(0, 0, 0), rot=(0, 0, 0)):
    """Worn paving stone from a counter-clockwise XY outline. Open underneath, since it always sits in soil."""
    rnd = random.Random(seed)
    n = len(outline)
    P = [Vector((x, y, 0)) for x, y in outline]
    inn = []
    for i in range(n):
        a, b = (P[i] - P[i - 1]).normalized(), (P[(i + 1) % n] - P[i]).normalized()
        m = Vector((-(a + b).y, (a + b).x, 0))
        inn.append(m.normalized() if m.length > 1e-4 else Vector((-a.y, a.x, 0)))
    bm = bmesh.new()
    rows = [[], [], []]
    for p, m in zip(P, inn):
        w = lip * rnd.uniform(0.6, 1.5)
        if rnd.random() < 0.16:
            w *= 2.0  # knocked edge
        rows[0].append(bm.verts.new((*(p - m * 0.012).xy, top - skirt)))
        rows[1].append(bm.verts.new((*p.xy, top - w * 0.85)))
        rows[2].append(bm.verts.new((*(p + m * w).xy, top)))
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(rows[2])
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    ob = _finish(bm, "flag", mat, 0, 0)
    # _finish recalculates normals; an open shell can come out inverted
    if sum(p.normal.z * p.area for p in ob.data.polygons) < 0:
        ob.data.flip_normals()
    return xf(ob, loc, rot)


def group(name, parts, at=(0, 0, 0)):
    """Join parts into one named object; geometry keeps its own origin, `at` spaces it for baking."""
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = ob.data.name = name
    ob.location = at
    return ob


# ------------------------------------------------------------------ painting

MATS = {}


class G:
    """Tiny node-graph builder."""

    def __init__(self, mat):
        self.t = mat.node_tree
        self.t.nodes.clear()

    def n(self, kind, inputs=None, **props):
        nd = self.t.nodes.new(kind)
        for k, v in props.items():
            setattr(nd, k, v)
        for k, v in (inputs or {}).items():
            self.put(nd.inputs[k], v)
        return nd

    def put(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, sock)
        else:
            if sock.type == "RGBA" and len(v) == 3:
                v = (*v, 1)
            sock.default_value = v

    def m(self, op, a, b=0.0, c=None, clamp=False):
        nd = self.t.nodes.new("ShaderNodeMath")
        nd.operation, nd.use_clamp = op, clamp
        self.put(nd.inputs[0], a)
        self.put(nd.inputs[1], b)
        if c is not None:
            self.put(nd.inputs[2], c)
        return nd.outputs[0]

    def rng(self, v, a, b, c=0.0, d=1.0):
        return self.n("ShaderNodeMapRange", {0: v, 1: a, 2: b, 3: c, 4: d}, interpolation_type="SMOOTHSTEP").outputs[0]

    def mix(self, f, a, b, mode="MIX"):
        nd = self.t.nodes.new("ShaderNodeMix")
        nd.data_type, nd.blend_type = "RGBA", mode
        self.put(nd.inputs[0], f)
        self.put(nd.inputs[6], a)
        self.put(nd.inputs[7], b)
        return nd.outputs[2]

    def noise(self, co, scale, detail=3.0, rough=0.55, out=0):
        return self.n("ShaderNodeTexNoise", {"Vector": co, "Scale": scale, "Detail": detail, "Roughness": rough}).outputs[out]

    def scale(self, co, s):
        return self.n("ShaderNodeMapping", {"Vector": co, "Scale": s}).outputs[0]


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def paint(name, dark, mid, light, edge=None, cavity="#2a1a2c", top=None, rough=0.85, metal=0.0,
          wear=0.5, wear_r=0.05, bump=0.25, ao_dist=0.6, scale=1.0, cracks=0.0, streak=None,
          emit=None, emit_power=1.0, worn_metal=0.0, strokes=0.0, pits=0.0, island=0.0, chips=0.0,
          chip_col="#2a2630", chip_metal=0.0, runs=0.0, run_col="#5a3226", scratches=0.0, lichen=0.0,
          lichen_col="#c8b48a", crisp_top=False, height_out=False, embers=None, calm=0.0, rise=None, ember_scale=1.0):
    """Register a hand-painted looking material.

    dark/mid/light drive brushy patches, `edge` the worn edge highlight, `top`
    tints upward faces (dust, moss), `streak` gives directional grain (x,y,z).
    `embers` lights a net of glowing cracks in that colour, `ember_scale` makes it finer.
    `calm` (0..1) quiets the brushy patches, for cloth and plate that should read as one shape from afar.
    `rise` (low, high, amount) darkens toward the ground and lightens toward the top, the way figures are painted for a high camera.
    Age: `strokes` chisel marks, `pits` pockmarks, `island` tone per loose part,
    `chips` flaked edges showing `chip_col`, `runs` stains down walls,
    `crisp_top` breaks the top tint into flecks that sit in the grain,
    `scratches` thin bright scores, `lichen` pale crusts.
    `height_out` stores surface height instead of occlusion, for shaders that settle dust into it.
    """
    mat = bpy.data.materials.new(name)
    if mat.node_tree is None:
        mat.use_nodes = True
    g = G(mat)
    co = g.n("ShaderNodeTexCoord").outputs["Object"]
    geo = g.n("ShaderNodeNewGeometry")
    warp = g.noise(co, 1.3 * scale, 3, out=1)
    off = g.n("ShaderNodeVectorMath", {0: warp, 1: (0.5, 0.5, 0.5)}, operation="SUBTRACT").outputs[0]
    off = g.n("ShaderNodeVectorMath", {0: off, 3: 0.55 / scale}, operation="SCALE").outputs[0]
    wco = g.n("ShaderNodeVectorMath", {0: co, 1: off}, operation="ADD").outputs[0]
    sco = g.scale(wco, streak) if streak else wco

    big = g.noise(co, 0.55 * scale, 2)
    fine = g.noise(sco, 4.5 * scale, 5, 0.6)
    patch = g.n("ShaderNodeTexVoronoi", {"Vector": sco, "Scale": 2.3 * scale, "Smoothness": 0.35}, feature="SMOOTH_F1")
    pv = g.n("ShaderNodeSeparateColor", {0: patch.outputs["Color"]}).outputs[0]
    patch2 = g.n("ShaderNodeTexVoronoi", {"Vector": sco, "Scale": 6.0 * scale, "Smoothness": 0.25}, feature="SMOOTH_F1")
    pv2 = g.n("ShaderNodeSeparateColor", {0: patch2.outputs["Color"]}).outputs[1]

    v = g.m("ADD", g.m("MULTIPLY", big, 0.55), g.m("MULTIPLY", pv, 0.32))
    v = g.m("ADD", v, g.m("MULTIPLY", pv2, 0.2))
    v = g.m("ADD", v, g.m("MULTIPLY", fine, 0.28))
    if calm:
        v = g.m("ADD", g.m("MULTIPLY", v, 1 - calm), 0.66 * calm)
    if island:
        v = g.m("ADD", v, g.m("MULTIPLY", g.m("SUBTRACT", geo.outputs["Random Per Island"], 0.5), island))
    if strokes:
        # every facet gets its own tool direction; a little of the warp keeps strokes hand-cut, more makes them swirl
        sway = g.n("ShaderNodeVectorMath", {0: co, 1: g.n("ShaderNodeVectorMath", {0: off, 3: 0.2}, operation="SCALE").outputs[0]}, operation="ADD").outputs[0]
        cut = g.n("ShaderNodeTexVoronoi", {"Vector": wco, "Scale": 1.9 * scale})
        ang = g.n("ShaderNodeVectorMath", {0: cut.outputs["Color"], 3: TAU}, operation="SCALE").outputs[0]
        turned = g.n("ShaderNodeVectorRotate", {"Vector": sway, "Rotation": ang}, rotation_type="EULER_XYZ").outputs[0]
        grain = g.noise(g.scale(turned, (1.3 * scale, 13 * scale, 13 * scale)), 1.0, 4, 0.62)
        v = g.m("ADD", v, g.m("MULTIPLY", g.m("SUBTRACT", grain, 0.5), 0.75 * strokes))
    col = g.mix(g.rng(v, 0.42, 0.66), srgb(dark), srgb(mid))
    col = g.mix(g.rng(v, 0.64, 0.9), col, srgb(light))

    if rise:
        h = g.rng(g.n("ShaderNodeSeparateXYZ", {0: co}).outputs[2], rise[0], rise[1])
        col = g.mix(g.m("MULTIPLY", g.m("SUBTRACT", 1.0, h), rise[2]), col, srgb(cavity))
        col = g.mix(g.m("MULTIPLY", g.rng(h, 0.55, 1.0), rise[2] * 0.6), col, srgb(light))

    nz = g.n("ShaderNodeSeparateXYZ", {0: geo.outputs["Normal"]}).outputs[2]
    # painters lighten planes that face the sky and cool the ones that face down
    col = g.mix(g.rng(nz, 0.0, 1.0, 0.0, 0.30), col, srgb(light))
    col = g.mix(g.rng(nz, 0.1, -0.9, 0.0, 0.45), col, srgb(cavity))
    if top:
        f = g.m("MULTIPLY", g.rng(nz, 0.55, 0.95), g.rng(g.noise(wco, 1.6 * scale, 4), 0.42, 0.6))
        if crisp_top:
            f = g.m("MULTIPLY", g.rng(nz, 0.5, 0.9), g.rng(g.m("ADD", g.m("MULTIPLY", g.noise(co, 1.2 * scale, 3), 0.75), g.m("MULTIPLY", g.noise(wco, 11 * scale, 5, 0.7), 0.45)), 0.57, 0.65))
        col = g.mix(g.m("MULTIPLY", f, 0.8), col, srgb(top))

    height = g.m("ADD", g.m("MULTIPLY", patch.outputs["Distance"], 0.7), g.m("MULTIPLY", fine, 0.5))
    if cracks:
        cr = g.n("ShaderNodeTexVoronoi", {"Vector": wco, "Scale": 0.75 * scale}, feature="DISTANCE_TO_EDGE").outputs[0]
        gate = g.rng(g.noise(co, 0.9 * scale, 2), 0.5, 0.62)
        line = g.m("MULTIPLY", g.rng(cr, 0.035, 0.004), gate)
        col = g.mix(g.m("MULTIPLY", line, cracks), col, srgb(cavity))
        height = g.m("SUBTRACT", height, g.m("MULTIPLY", line, 1.2))

    if strokes:
        height = g.m("ADD", height, g.m("MULTIPLY", grain, 1.1 * strokes))
    if pits:
        pit = g.n("ShaderNodeTexVoronoi", {"Vector": wco, "Scale": 13 * scale}).outputs["Distance"]
        pit = g.m("MULTIPLY", g.rng(pit, 0.26, 0.12), g.rng(g.noise(co, 2.4 * scale, 3), 0.5, 0.62))
        col = g.mix(g.m("MULTIPLY", pit, 0.55 * pits), col, srgb(cavity))
        height = g.m("SUBTRACT", height, g.m("MULTIPLY", pit, 0.6 * pits))
    if runs:
        rn = g.noise(g.scale(co, (7 * scale, 7 * scale, 0.45 * scale)), 1.0, 4, 0.6)
        wall = g.rng(g.m("ABSOLUTE", nz), 0.75, 0.3)
        rn = g.m("MULTIPLY", g.rng(rn, 0.50, 0.68), g.m("MULTIPLY", wall, g.rng(g.noise(co, 0.9 * scale, 2), 0.4, 0.6)))
        col = g.mix(g.m("MULTIPLY", rn, runs), col, srgb(run_col))
    if lichen:
        li = g.m("MULTIPLY", g.rng(g.noise(wco, 9 * scale, 5, 0.7), 0.56, 0.60), g.rng(g.noise(co, 1.1 * scale, 2), 0.5, 0.64))
        col = g.mix(g.m("MULTIPLY", li, lichen), col, srgb(lichen_col))
        height = g.m("ADD", height, g.m("MULTIPLY", li, 0.2))

    bev = g.n("ShaderNodeBevel", {"Radius": wear_r}, samples=6).outputs[0]
    dot = g.n("ShaderNodeVectorMath", {0: bev, 1: geo.outputs["Normal"]}, operation="DOT_PRODUCT").outputs[1]
    # convex only: a tight outside occlusion probe rejects concave creases
    near = g.n("ShaderNodeAmbientOcclusion", {"Distance": wear_r * 1.6}, samples=6).outputs["AO"]
    ed = g.m("MULTIPLY", g.rng(dot, 0.995, 0.88), g.rng(near, 0.72, 0.95))
    ed = g.m("MULTIPLY", ed, g.rng(g.noise(wco, 5 * scale, 4), 0.3, 0.55))
    ed = g.m("MULTIPLY", ed, wear, clamp=True)
    col = g.mix(ed, col, srgb(edge or light))

    bare = 0.0
    if scratches:
        lines = 0.0
        for k, turn in enumerate(((0.4, 0.9, 0.3), (1.9, 0.2, 1.4))):
            q = g.n("ShaderNodeVectorRotate", {"Vector": co, "Rotation": turn}, rotation_type="EULER_XYZ").outputs[0]
            sc_ = g.noise(g.scale(q, (0.9 * scale, 30 * scale, 30 * scale)), 1.0, 1, 0.4)
            lines = g.m("MAXIMUM", lines, g.m("MULTIPLY", g.rng(sc_, 0.70, 0.74), g.rng(g.noise(co, 1.7 * scale + k, 2), 0.48, 0.6)))
        col = g.mix(g.m("MULTIPLY", lines, scratches), col, srgb(edge or light))
    if chips:
        wide = g.n("ShaderNodeBevel", {"Radius": wear_r * 2.4}, samples=6).outputs[0]
        curve = g.rng(g.n("ShaderNodeVectorMath", {0: wide, 1: geo.outputs["True Normal"]}, operation="DOT_PRODUCT").outputs[1], 0.995, 0.90)
        rough_n = g.noise(wco, 8 * scale, 5, 0.65)
        area = g.rng(g.noise(co, 1.5 * scale, 3), 0.40, 0.64)
        lvl = g.m("ADD", g.m("MULTIPLY", g.m("MULTIPLY", curve, near), 0.5), g.m("MULTIPLY", area, 0.16))
        lvl = g.m("ADD", lvl, g.m("MULTIPLY", rough_n, 0.8))
        rim_ = g.rng(lvl, 0.665, 0.68)
        bare = g.m("MULTIPLY", g.rng(lvl, 0.70, 0.715), chips)
        # a pale lip of broken paint around the bare patch
        col = g.mix(g.m("MULTIPLY", rim_, 0.55 * chips), col, srgb(edge or light))
        col = g.mix(bare, col, srgb(chip_col))
        height = g.m("SUBTRACT", height, g.m("MULTIPLY", bare, 0.35))

    ao = g.n("ShaderNodeAmbientOcclusion", {"Distance": ao_dist}, samples=12).outputs["AO"]
    cav = g.rng(g.m("ADD", ao, g.m("MULTIPLY", g.m("SUBTRACT", fine, 0.5), 0.25)), 0.85, 0.2)
    col = g.mix(g.m("MULTIPLY", cav, 0.85), col, srgb(cavity))

    rgh = g.m("ADD", rough, g.m("MULTIPLY", g.m("SUBTRACT", pv, 0.5), 0.25), clamp=True)
    met = g.m("MAXIMUM", metal, g.m("MULTIPLY", ed, worn_metal))
    if chips and chip_metal:
        met = g.m("MAXIMUM", met, g.m("MULTIPLY", bare, chip_metal))
    first = g.rng(g.m("MULTIPLY", height, g.rng(ao, 0.3, 0.9, 0.3, 1.0)), 0.1, 1.15) if height_out else ao
    orm = g.n("ShaderNodeCombineColor", {0: first, 1: rgh, 2: met}).outputs[0]
    bmp = g.n("ShaderNodeBump", {"Height": height, "Strength": bump, "Distance": 0.09 / scale, "Normal": bev}).outputs[0]

    em = (0, 0, 0)
    if emit:
        em = tuple(min(c, 1.0) for c in srgb(emit))
        col = g.mix(0.6, col, em)
    mat["emit_power"] = emit_power
    out = g.n("ShaderNodeOutputMaterial")
    e = g.n("ShaderNodeEmission")
    e.name = "BAKE_EMIT"
    d = g.n("ShaderNodeBsdfDiffuse", {"Normal": bmp})
    d.name = "BAKE_DIFF"
    for nm, s in (("color", col), ("orm", orm)):
        r = g.n("NodeReroute")
        r.name = "R_" + nm
        g.put(r.inputs[0], s)
    if embers:
        cr = g.n("ShaderNodeTexVoronoi", {"Vector": wco, "Scale": 2.6 * scale * ember_scale}, feature="DISTANCE_TO_EDGE").outputs[0]
        hot = g.m("MULTIPLY", g.rng(cr, 0.034, 0.006), g.rng(g.noise(co, 1.5 * scale, 2), 0.46, 0.62))
        glow = g.mix(hot, (0, 0, 0), srgb(embers))
    else:
        glow = g.n("ShaderNodeCombineColor", {0: em[0], 1: em[1], 2: em[2]}).outputs[0]
    r = g.n("NodeReroute")
    r.name = "R_emit"
    g.put(r.inputs[0], glow)
    out.name = "OUT"
    MATS[name] = mat
    return mat


def _route(mode):
    for mat in MATS.values():
        t = mat.node_tree
        ns = t.nodes
        if mode == "normal":
            t.links.new(ns["BAKE_DIFF"].outputs[0], ns["OUT"].inputs[0])
        else:
            t.links.new(ns["R_" + mode].outputs[0], ns["BAKE_EMIT"].inputs[0])
            t.links.new(ns["BAKE_EMIT"].outputs[0], ns["OUT"].inputs[0])


# ------------------------------------------------------------------ bake + export

def bake(name, objs, res=1024, spp=12, emissive=False, margin=0.004, draft=False, attributes=False, settle=None, relief=1, quality=88, closer=None):
    """Pack UVs for all objs in one atlas, bake it, and export public/models/<name>.glb. `settle` may rearrange the objects before export.
    `relief` shrinks the pictures of relief and roughness (0.5 is half as wide): for things only seen from far off, nobody can tell. `quality` is that of the WebP files.
    `closer` gives some paints more of the picture than their size would ({"skin": 2} is twice as wide): for what is seen from close by, such as a face."""
    if draft:
        res, spp = res // 2, 3
    for o in objs:
        me = o.data
        while me.uv_layers:
            me.uv_layers.remove(me.uv_layers[0])
        me.uv_layers.new(name="UVMap")
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=0.0,
                             correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    if closer:
        for o in objs:
            uv, k = o.data.uv_layers[0].uv, [closer.get(m.name, 1) for m in o.data.materials]
            for p in o.data.polygons:
                for i in p.loop_indices:
                    uv[i].vector *= k[p.material_index]
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.select_all(action="SELECT")
        bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=margin)
        bpy.ops.object.mode_set(mode="OBJECT")

    # bake a joined copy so atlas margins never overwrite a neighbour
    bpy.ops.object.duplicate()
    bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    for o in objs:
        o.hide_render = True
    sc = bpy.context.scene
    sc.cycles.samples = spp
    sc.render.bake.margin = 6
    imgs = {}
    for mode in ["color", "normal", "orm"] + (["emit"] if emissive else []):
        im = bpy.data.images.new(f"{name}_{mode}", res, res)
        im.colorspace_settings.name = "sRGB" if mode in ("color", "emit") else "Non-Color"
        for mat in joined.data.materials:
            ns = mat.node_tree.nodes
            t = ns.get("TARGET") or ns.new("ShaderNodeTexImage")
            t.name = "TARGET"
            t.image = im
            ns.active = t
        _route(mode)
        if mode == "emit":
            sc.cycles.samples = 1
        bpy.ops.object.bake(type="NORMAL" if mode == "normal" else "EMIT", use_clear=True)
        imgs[mode] = im
        if relief < 1 and mode in ("normal", "orm") and not draft:
            im.scale(round(res * relief), round(res * relief))
        im.pack()
        print("baked", name, mode, flush=True)
    bpy.data.objects.remove(joined)

    fin = bpy.data.materials.new(name)
    if fin.node_tree is None:
        fin.use_nodes = True
    g = G(fin)
    b = g.n("ShaderNodeBsdfPrincipled")
    o_ = g.n("ShaderNodeOutputMaterial")
    g.put(o_.inputs[0], b.outputs[0])

    def tex(m):
        return g.n("ShaderNodeTexImage", image=imgs[m]).outputs[0]
    g.put(b.inputs["Base Color"], tex("color"))
    g.put(b.inputs["Normal"], g.n("ShaderNodeNormalMap", {"Color": tex("normal")}).outputs[0])
    sp = g.n("ShaderNodeSeparateColor", {0: tex("orm")})
    g.put(b.inputs["Roughness"], sp.outputs[1])
    g.put(b.inputs["Metallic"], sp.outputs[2])
    if emissive:
        g.put(b.inputs["Emission Color"], tex("emit"))
        b.inputs["Emission Strength"].default_value = 1.0
    bpy.ops.object.select_all(action="DESELECT")
    tris = 0
    for o in objs:
        o.data.materials.clear()
        o.data.materials.append(fin)
        for p in o.data.polygons:
            p.material_index = 0
            tris += len(p.vertices) - 2
        o.select_set(True)
        o.hide_render = False
    if settle:
        settle(objs)
    os.makedirs(OUT, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + ".glb"), use_selection=True,
                              export_image_format="WEBP", export_image_quality=quality, export_yup=True,
                              export_apply=False, export_animations=False, export_extras=True, export_attributes=attributes)
    print(f"exported {name}: {len(objs)} meshes, {tris} tris, "
          f"{os.path.getsize(os.path.join(OUT, name + '.glb')) // 1024} KB", flush=True)


def preview(name, objs, path, cam=(0, -30, 26), look=(0, 0, 1), fov=30, res=(1280, 720), spp=24):
    """Quick lit Cycles render of an unbaked kit, used to judge shapes and paint."""
    for mat in MATS.values():
        t = mat.node_tree
        d = t.nodes["BAKE_DIFF"]
        t.links.new(t.nodes["R_color"].outputs[0], d.inputs["Color"])
        t.links.new(d.outputs[0], t.nodes["OUT"].inputs[0])
    sc = bpy.context.scene
    c = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(c)
    c.location = cam
    c.rotation_euler = (Vector(look) - Vector(cam)).to_track_quat("-Z", "Y").to_euler()
    c.data.angle = math.radians(fov)
    sc.camera = c
    s = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    s.data.energy, s.data.angle, s.data.color = 4.0, 0.05, (1, 0.83, 0.65)
    s.rotation_euler = (math.radians(48), 0, math.radians(-50))
    sc.collection.objects.link(s)
    if sc.world.node_tree is None:
        sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background") or sc.world.node_tree.nodes.new("ShaderNodeBackground")
    ow = next((n for n in sc.world.node_tree.nodes if n.type == "OUTPUT_WORLD"), None) or sc.world.node_tree.nodes.new("ShaderNodeOutputWorld")
    sc.world.node_tree.links.new(bg.outputs[0], ow.inputs[0])
    bg.inputs[0].default_value = (0.35, 0.33, 0.5, 1)
    bg.inputs[1].default_value = 0.8
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.cycles.samples = spp
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = "Standard"
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def args():
    a = sys.argv[1:]
    return "--draft" in a, next((x.split("=", 1)[1] for x in a if x.startswith("--preview=")), None)
