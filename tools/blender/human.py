"""The people of the villages: humans on one shared skeleton, with faces that can act.

`Human` takes a few measures (height, head, shoulders, legs), places the joints, and offers what everybody is made of: a head from face.py whose lids, brows, jaw and
corners of the mouth are part of one skin, hands with knuckles, hair as one mass with locks, and cloth with thickness and folds that start where it is held.
Skin and hair are painted point by point in Python (`tone`), cloth by the painters in kit.py. Everything ends as one skinned mesh, one draw call.
They face -Y with their feet on z = 0, arms hanging a little away from the body. Bones have no rest rotation; joints and a few numbers go to <name>.json.
"""
from villager import *
from villager import Villager, _cloth
from face import *
from face import S2
from sculpt import ball as sball, blend, brick, carve, limb as slimb, lock
from enemies import ball  # the mesh, not the volume of the same name
import kit

HEX = lambda h: np.array(srgb(h))


# ------------------------------------------------------------------ meshes out of volumes

def mesh_of(v, t, mat, name="clay"):
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.asarray(v).tolist(), [], np.asarray(t).tolist())
    me.validate()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    if mat:
        me.materials.append(MATS[mat])
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    return ob


def points(ob):
    a = np.empty(len(ob.data.vertices) * 3)
    ob.data.vertices.foreach_get("co", a)
    return a.reshape(-1, 3)


def thin(ob, tris, keep=None, pull=1.0):
    """Fewer triangles; `keep` (0 to 1 for each point) says where they matter."""
    n = len(ob.data.polygons)
    if n <= tris:
        return ob
    m = ob.modifiers.new("d", "DECIMATE")
    m.ratio = tris / n
    if keep is not None:
        keep = np.clip(keep, 0, 0.9)  # at 1 nothing would ever go
        g = ob.vertex_groups.new(name="keep")
        for lvl in np.unique(np.round(keep, 2)):
            g.add(np.where(np.round(keep, 2) == lvl)[0].tolist(), float(lvl), "REPLACE")
        m.vertex_group, m.invert_vertex_group, m.vertex_group_factor = "keep", True, 10 * pull
    apply(ob)
    ob.vertex_groups.clear()
    return ob


def slope(f, p, e=0.0015):
    """Which way the surface faces at each point, from the volume itself: smoother than any mesh."""
    g = np.stack([f(p + np.eye(3)[i] * e) - f(p - np.eye(3)[i] * e) for i in range(3)], 1)
    return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)


def settle_on(ob, f, e=0.0015):
    """Lays the thinned points back on the true surface and smooths any triangle that was turned over on the way."""
    me = ob.data
    t = np.array([x.vertices[:] for x in me.polygons])
    p = points(ob)
    for _ in range(6):
        n = slope(f, p, e)
        p = p - n * np.clip(f(p), -0.004, 0.004)[:, None]
        g = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
        bad = (g * n[t].sum(1)).sum(1) < 0
        if not bad.any():
            break
        s, c = np.zeros_like(p), np.zeros(len(p))
        for i in range(3):
            for j in range(3):
                np.add.at(s, t[:, i], p[t[:, j]]); np.add.at(c, t[:, i], 1)
        m = np.zeros(len(p), bool); m[t[bad].ravel()] = True
        p[m] = (s / c[:, None])[m]
    me.vertices.foreach_set("co", p.ravel())
    me.update()
    return p, slope(f, p, e)


def shade_by(ob, n):
    ob.data.normals_split_custom_set_from_vertices(n.tolist())


def tone(ob, rgb):
    """Paints each point; materials made by `toned` show it."""
    a = ob.data.color_attributes.new("tone", "FLOAT_COLOR", "POINT")
    a.data.foreach_set("color", np.concatenate([np.clip(rgb, 0, 1), np.ones((len(rgb), 1))], 1).ravel())


def one_piece(v, t, least=0.02):
    """Without crumbs: pieces smaller than `least` of the whole, such as a curl cut off at the hairline."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    v, t = np.asarray(v), np.asarray(t)
    n, k = connected_components(coo_matrix((np.ones(len(t) * 2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), (len(v), len(v))), False)
    if n == 1:
        return v, t
    keep = (np.bincount(k) >= least * len(v))[k]
    return v[keep], (np.cumsum(keep) - 1)[t[keep[t[:, 0]]]]


def model(f, lo, hi, vox, mat, tris, rgb=None, keep=None):
    """A blended volume as an object: true to its shape in light even with few triangles. `rgb(points, normals)` paints it."""
    v, t = one_piece(*surface(f, np.array(lo, float), np.array(hi, float), vox))
    ob = thin(mesh_of(v, t, mat), tris, keep(v) if keep else None)
    p, n = settle_on(ob, f)
    if rgb:
        tone(ob, rgb(p, n))
    shade_by(ob, n)
    return ob


def weigh(ob, order, W):
    """Skin weights from {bone: share for every point}."""
    me, names = ob.data, list(W)
    w = np.stack([np.broadcast_to(np.asarray(W[k], float), len(me.vertices)) for k in names], 1)
    top = np.argsort(-w, axis=1)[:, :4]
    x = np.take_along_axis(w, top, 1)
    if x.shape[1] < 4:
        x, top = np.pad(x, ((0, 0), (0, 4 - x.shape[1]))), np.pad(top, ((0, 0), (0, 4 - top.shape[1])))
    x = np.where(x < 2e-3, 0, x)
    x = x / x.sum(1, keepdims=True)
    J = np.array([order.index(k) for k in names])[top]
    J = np.where(x > 0, J, J[:, :1])
    for name, d in (("_joints", J), ("_weights", x)):
        me.attributes.new(name, "QUATERNION", "POINT").data.foreach_set("value", d.astype(float).ravel())
    return ob


def evened(ob, W, times):
    """Shares passed round between neighbours, so that no point is pulled away from the ones beside it when an arm swings back."""
    me = ob.data
    n = len(me.vertices)
    e = np.empty(len(me.edges) * 2, int)
    me.edges.foreach_get("vertices", e)
    a, b = np.r_[e[::2], e[1::2]], np.r_[e[1::2], e[::2]]
    many = np.maximum(np.bincount(a, minlength=n), 1)
    out = {}
    for k, w in W.items():
        w = np.broadcast_to(np.asarray(w, float), n).copy()
        for _ in range(times):
            w = 0.5 * w + 0.5 * np.bincount(a, w[b], n) / many
        out[k] = w
    return out


# ------------------------------------------------------------------ paint

def toned(name, warm="#7a2c22", deep="#2c1830", light="#fff0d8", lift=0.16, ao=0.10, rough=0.75, speck=0.0, speck_col="#8a4a30", bump=0.05, grain=(40, 40, 40), fleck=0.22):
    """Shows the tone of each point, lighter where it faces the sky, with shade that goes to `warm` at its edge and `deep` inside."""
    paint(name, dark="#808080", mid="#808080", light="#808080", cavity=deep, wear=0, bump=bump, rough=rough, ao_dist=ao, scale=5, streak=tuple(x / 40 for x in grain))
    m = MATS[name]
    g = G.__new__(G)
    g.t = m.node_tree
    co = g.n("ShaderNodeTexCoord").outputs["Object"]
    col = g.n("ShaderNodeAttribute", attribute_name="tone").outputs["Color"]
    fine = g.noise(g.scale(co, grain), 1.0, 3)
    col = g.mix(g.rng(fine, 0.35, 0.75, 0, fleck), col, g.mix(1.0, col, (1.18, 1.14, 1.10), "MULTIPLY"))
    if speck:
        dots = g.n("ShaderNodeTexVoronoi", {"Vector": co, "Scale": 95.0}).outputs["Distance"]
        where = g.n("ShaderNodeAttribute", attribute_name="speck").outputs["Fac"]
        col = g.mix(g.m("MULTIPLY", g.m("MULTIPLY", g.rng(dots, 0.32, 0.16), where), speck), col, srgb(speck_col))
    nz = g.n("ShaderNodeSeparateXYZ", {0: g.n("ShaderNodeNewGeometry").outputs["Normal"]}).outputs[2]
    col = g.mix(g.rng(nz, 0.1, 1.0, 0, lift), col, srgb(light))
    col = g.mix(g.rng(nz, 0.0, -0.9, 0, 0.30), col, srgb(warm))
    a = g.n("ShaderNodeAmbientOcclusion", {"Distance": ao}, samples=12).outputs["AO"]
    col = g.mix(g.rng(a, 0.92, 0.50, 0, 0.50), col, srgb(warm))
    col = g.mix(g.rng(a, 0.55, 0.12, 0, 0.75), col, srgb(deep))
    r = m.node_tree.nodes["R_color"]
    m.node_tree.links.remove(r.inputs[0].links[0])
    g.put(r.inputs[0], col)


def basics():
    """What every human is painted with."""
    mats()
    toned("skin", rough=0.62, grain=(9, 9, 9), fleck=0.10)
    toned("hair", warm="#3a2224", deep="#160e1a", light="#d8c0b0", lift=0.07, ao=0.05, rough=0.55, bump=0.12, grain=(90, 90, 14))
    toned("eye", warm="#6a4a44", deep="#1a1220", light="#ffffff", lift=0.0, ao=0.012, rough=0.12, bump=0.0)
    paint("teeth", dark="#c8b8a0", mid="#e4d8c4", light="#f4ecdc", cavity="#4a2028", wear=0, bump=0.02, rough=0.4)
    paint("tongue", dark="#a04a50", mid="#c46c6c", light="#dc8c86", cavity="#4a1828", wear=0, bump=0.05, rough=0.45)
    paint("paper", dark="#b8a688", mid="#dccdae", light="#efe4ca", edge="#fff6e2", cavity="#6e5a4a", wear=0.4, wear_r=0.006, bump=0.06, rough=0.9, scale=6)
    paint("wire", dark="#4e3a26", mid="#7e6240", light="#b0905e", edge="#dcc08a", cavity="#20161a", wear=0.5, wear_r=0.004, bump=0.02, rough=0.38)
    paint("spark", dark="#ffffff", mid="#ffffff", light="#ffffff", cavity="#ffffff", wear=0, bump=0, rough=0.3)


def stuff(name, dark, mid, light, edge, cavity, **k):
    """Woven cloth: dull, with a hand-made unevenness and pale worn edges."""
    _cloth(name, dark, mid, light, edge, cavity, **{"calm": 0.72, "bump": 0.16, "wear": 0.6, "wear_r": 0.010, "rough": 0.94, "ao_dist": 0.10, "scale": 5, "streak": (3.0, 3.0, 0.5), "rise": (0.0, 1.5, 0.34), **k})


# complexions: base, light, red (nose, cheeks, ears), lips, around the eyes
SKINS = {
    "rosy": ("#d8977a", "#efb798", "#cf5f4c", "#a84a42", "#b27a6c"),
    "fair": ("#dea68a", "#f3c5a6", "#d9705a", "#b25a50", "#b88880"),
    "ruddy": ("#c98a66", "#e0ab82", "#b85640", "#96443a", "#9c6656"),
    "tan": ("#b37a52", "#cd9668", "#a8543a", "#8a4034", "#845040"),
    "brown": ("#85523a", "#a06a4a", "#8c4030", "#74342e", "#5c3630"),
    "dark": ("#724736", "#91614a", "#8a3e30", "#6c302c", "#4e2e2c"),
}


class Human(Villager):
    """`h` is the head from chin to crown in metres, `z` the top of the bare head; the rest are joints of the left side."""

    def __init__(self, name, z, h, face, skin="rosy", shoulder=(0.17, 1.10), hip=0.68, leg=(0.095, 0.105), arm=(0.25, 0.23), spread=27, head_y=-0.02, hand=1.0, brow=(0.150, -0.330, 0.105), tail=()):
        self.h, self.F, self.tones = h, face, [HEX(x) for x in SKINS[skin]]
        self.C = C = V((0, head_y, z - 0.445 * h))
        k = lambda x, y, q: tuple(C + V((x, y, q)) * h)
        a, sx, sz = math.radians(spread), *shoulder
        b = math.radians(spread * 0.62)
        elbow = (sx + math.sin(a) * arm[0], 0.022, sz - math.cos(a) * arm[0])
        wrist = (elbow[0] + math.sin(b) * arm[1], -0.030, elbow[2] - math.cos(b) * arm[1])
        neck = C.z - 0.60 * h
        e = face.eye
        bones = rig(hips=(0, 0.01, hip), spine=(0, 0.012, hip + (sz - hip) * 0.33), chest=(0, 0.012, hip + (sz - hip) * 0.66), neck=(0, head_y * 0.4 + 0.02, min(neck, sz + 0.05)), head=k(0, 0.10, -0.30),
                    arm=(sx, 0.012, sz), elbow=elbow, wrist=wrist, thigh=(leg[0], 0.0, hip - 0.03), knee=((leg[0] + leg[1]) / 2, -0.012, 0.085 + (hip - 0.115) * 0.50), ankle=(leg[1], 0.020, 0.085), tail=tail,
                    jaw=k(0, -0.02, -0.20), eye=k(*e), brow=k(*brow), mouth=k(face.mouth_w, -0.35, face.mouth_z), ear=k(0.30, 0.03, 0.0))
        d = (V(wrist) - V(elbow)).normalized()
        self.hs = hand
        for n, s in SIDES:  # the fingers bend together
            bones["curl" + n] = ("hand" + n, V((wrist[0] * s, wrist[1], wrist[2])) + V((d.x * s, d.y, d.z)) * 0.088 * hand)
        super().__init__(name, bones, z, palm=0.078 * hand)
        self.up = face.up
        self.notes.update(eye=face.eye_r * h, shut=round(math.radians(face.up + face.low - 3), 3))

    # ---- the head

    def head(self, paint=None, tris=7200, vox=0.0052, beard=None):
        """One skin with everything in it. `paint(q, rgb, near)` may change the colours; q is in head heights."""
        F, h, C = self.F, self.h, np.array(self.C)
        v, t = F.mesh(vox)
        f = F.field()
        ob = mesh_of(v, t, "skin", "head")
        near = lambda q, c, r: np.exp(-(((np.stack([np.abs(q[:, 0]), q[:, 1], q[:, 2]], 1) - np.array(c)) / np.array(r)) ** 2).sum(1))
        eye = F.eye
        keep = np.clip(near(v, eye + (0, -0.06, 0), (0.12, 0.10, 0.085)) * 1.5 + near(v, (0, -0.43, F.mouth_z), (0.17, 0.12, 0.05)) * 1.7 + near(v, (0, -0.46, -0.17), (0.10, 0.12, 0.09)) * 1.1 + near(v, (F.ear_x * max(1, F.face_w) + 0.02, 0.06, F.ear_z), (0.05, 0.12, 0.15)) * 0.9 + 0.22 * (v[:, 1] < 0.0), 0.04, 1)
        thin(ob, tris, keep, 2.4)
        q, n = settle_on(ob, f, 0.003)
        rgb = self.complexion(q, near)
        if paint:
            rgb = paint(q, rgb, near)
        tone(ob, rgb)
        W = self.acting(q, near)
        # what looks into the mouth or the nose must not catch the light
        slit = S2(1.6 - np.abs(q[:, 2] - F.seam(q[:, 0])) / 0.006) * (np.abs(q[:, 0]) < F.mouth_w * 1.05) * (q[:, 1] < -0.28)
        k = np.maximum(slit, near(q, (F.nose_w * 0.66, -0.44 - F.nose_out * 0.8, -0.218 - F.nose_l + F.tip_z), (0.020, 0.030, 0.018)))[:, None]
        n = n * (1 - 0.85 * k) + np.array((0, -0.75, -0.66)) * 0.85 * k
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        w = F.warp(q) * h + C
        ob.data.vertices.foreach_set("co", w.ravel())
        ob.data.update()
        shade_by(ob, n)
        self.still.append(weigh(ob, self.order, W))
        self.skull = ob
        self.eyeballs()
        self.inside()
        return ob

    def complexion(self, q, near):
        base, light, red, lips, round_eyes = self.tones
        F, g = self.F, lambda c, r: near(q, c, r)[:, None]
        to = lambda a, b, k: a + (b - a) * np.clip(k, 0, 1)
        nz = -0.172 - F.nose_l + F.tip_z
        c = np.tile(base, (len(q), 1))
        c = to(c, light * (1.02, 1.0, 0.90), 0.60 * g((0, -0.34, 0.22), (0.22, 0.2, 0.16)))
        c = to(c, light, 0.45 * g((0, -0.46, -0.06), (0.035, 0.1, 0.12)) + 0.40 * g((0, -0.38, -0.45), (0.08, 0.1, 0.05)))
        c = to(c, red, 0.62 * g((0.175, -0.29, -0.155), (0.095, 0.12, 0.075)) + 0.62 * g((0.02, -0.50 - F.nose_out, nz), (0.065, 0.07, 0.055)) + 0.38 * S2((np.abs(q[:, 0]) - (F.ear_x + 0.005) * max(1, F.face_w)) / 0.03)[:, None] * g((0.36, 0.05, -0.05), (0.2, 0.15, 0.16)))
        c = to(c, round_eyes, 0.70 * g(F.eye + (0.0, -0.06, -0.035), (0.085, 0.07, 0.045)) + 0.55 * g(F.eye + (0.0, -0.06, 0.055), (0.085, 0.07, 0.035)))
        c = to(c, base * (0.90, 0.92, 0.98), 0.35 * g((0.14, -0.22, -0.40), (0.14, 0.2, 0.09)))
        # lips, the lower one lighter
        mz, mw = F.mouth_z, F.mouth_w
        x = np.abs(q[:, 0]) / mw
        line = F.seam(q[:, 0])
        top, low = line + 0.037 * np.clip(1 - x ** 1.7, 0, 1) * (1 - 0.18 * np.exp(-(x / 0.14) ** 2)), line - 0.050 * np.clip(1 - x ** 2.4, 0, 1)
        front = S2((-0.33 - q[:, 1]) / 0.02)
        lip = (S2((top - q[:, 2]) / 0.018 + 0.5) * S2((q[:, 2] - low) / 0.022 + 0.5) * S2((1.02 - x) / 0.16) * front)[:, None]
        c = to(c, lips * np.where(q[:, 2:3] > line[:, None], 0.86, 1.08), F.k.get('lip', 0.50) * lip)
        # the room behind the lips is dark
        lipfront = -0.440 + 0.085 * np.clip(x, 0, 1) ** 2
        deep = S2((q[:, 1] - lipfront - 0.030) / 0.010) * (np.abs(q[:, 2] - line) < 0.0085) * S2((0.90 - x) / 0.15) * (q[:, 1] < -0.30)
        c = to(c, HEX("#30101a"), deep[:, None])
        # a dark face loses its features in shade first: its planes and lips are set further apart, its colour stays
        dark = float(S2((0.20 - (base * (0.21, 0.72, 0.07)).sum()) / 0.14))
        if dark > 0:
            planes = 0.75 * g((0.165, -0.30, -0.085), (0.070, 0.10, 0.040)) + 0.90 * g((0, -0.46, -0.07), (0.026, 0.12, 0.10)) + 0.55 * g((0, -0.52 - F.nose_out, nz + 0.010), (0.024, 0.05, 0.022)) \
                + 0.45 * g((0.04, -0.36, 0.20), (0.15, 0.16, 0.09)) + 0.55 * g((0, -0.38, -0.44 + F.chin_z), (0.060, 0.10, 0.036)) + 0.60 * g(F.eye + (0.0, -0.07, 0.062), (0.080, 0.06, 0.022))
            c = to(c, light * (1.42, 1.22, 1.05), dark * 0.42 * np.clip(planes, 0, 1))
            lower = lip[:, 0] * (q[:, 2] < line)
            c = to(c, np.clip(lips * (2.0, 1.55, 1.5), 0, 1), dark * (0.62 * lower + 0.22 * (lip[:, 0] - lower))[:, None])
            c = to(c, light * (1.35, 1.25, 1.2), dark * (0.45 * S2(1.4 - np.abs(q[:, 2] - top - 0.007) / 0.006) * front * S2((0.95 - x) / 0.2))[:, None])
        # the edge of the lids, dark with lashes above, moist and pink below
        th, ph, r = F.lid_angles(q)
        u, l = F.rim(th)
        front = (q[:, 1] < F.eye_y + 0.02) & (np.abs(th) < F.wide + 9)
        c = to(c, HEX("#2a1618"), (0.88 * S2(1.3 - np.abs(ph - u - 1.5) / 5.0) * front * (r < F.eye_r * 1.24))[:, None])
        c = to(c, red * 0.62, (0.55 * S2(1.2 - np.abs(ph - l) / 3.5) * front * (r < F.eye_r * 1.2))[:, None])
        c = to(c, red * 0.42, (0.60 * near(q, (F.nose_w * 0.66, -0.44 - F.nose_out * 0.8, nz - 0.040), (0.020, 0.026, 0.016)))[:, None])
        return c

    def acting(self, q, near):
        """How much of the skin goes with each lid, brow, corner of the mouth and the jaw."""
        F, x = self.F, q[:, 0]
        side = {"L": S2(x / 0.02 + 0.5), "R": S2(-x / 0.02 + 0.5)}
        W = {}
        th, ph, r = F.lid_angles(q)
        u, l = F.rim(th)
        reach = np.clip(1 - np.abs(np.clip(th / F.wide, -1.15, 1.15)) ** 2.3, 0, 1) ** 0.75
        front = (r < F.eye_r * 1.45) & (q[:, 1] < F.eye_y + 0.03)
        mid = (u + l) / 2
        shell = S2((F.eye_r * 1.45 - r) / (F.eye_r * 0.20))
        up = front * reach * shell * (ph > mid) * (1 - S2((ph - u - 3) / 20))
        low = front * reach * shell * (ph <= mid) * (1 - S2((l - 2 - ph) / 18))
        brow = 0.85 * near(q, (0.150, -0.33, 0.105), (0.105, 0.12, 0.055))
        brow = brow * (1 - up)
        # jaw: below the line of the mouth, wide apart at its corners, gone before the ears and the throat
        mw = F.mouth_w
        line = F.seam(x)
        soft = 0.004 + 0.16 * S2((np.abs(x) - mw * 0.92) / 0.10) + 0.10 * S2((q[:, 1] + 0.33) / 0.10)
        jaw = S2((line - q[:, 2]) / soft + 0.5) * S2((0.04 - q[:, 1]) / 0.22) * S2((q[:, 2] + 0.62) / 0.12)
        neck = 1 - S2((q[:, 2] + 0.62 - 0.30 * np.clip(q[:, 1], -0.3, 0.2)) / 0.22)
        corner = np.exp(-((np.abs(x) - mw) / np.where(np.abs(x) < mw, 0.046, 0.095)) ** 2 - ((q[:, 1] + 0.36) / 0.13) ** 2 - ((q[:, 2] - F.mouth_z) / 0.075) ** 2) * 0.95  # little of the lips, or an open mouth would be a V
        corner = np.maximum(corner, 0.42 * near(q, (0.165, -0.28, -0.20), (0.10, 0.12, 0.08)))
        left = 1.0
        for k, w in (("lid", up), ("low", low), ("brow", brow), ("mouth", corner)):
            for n in "LR":
                W[k + n] = w * side[n]
            left = left - w
        left = np.maximum(left, 0)
        W["jaw"] = jaw * left
        W["neck"] = neck * (1 - jaw) * left
        W["head"] = np.maximum(0, left - W["jaw"] - W["neck"])
        self.act = W
        return W

    def eyeballs(self):
        F, h, r = self.F, self.h, self.F.eye_r * self.h
        iris = [HEX(x) for x in self.iris]
        for n, s in SIDES:
            bm = bmesh.new()
            R = [0, 9, 17, 21, 27, 33, 38, 42, 47, 58, 72, 86]
            pole, rows, ang = bm.verts.new((0, 0, 1)), [], [0]
            for a in R[1:]:
                b = math.radians(a)
                rows.append([bm.verts.new((math.sin(b) * math.cos(TAU * k / 22), math.sin(b) * math.sin(TAU * k / 22), math.cos(b))) for k in range(22)])
            for k in range(22):
                j = (k + 1) % 22
                bm.faces.new((pole, rows[0][k], rows[0][j]))
                for a, b in zip(rows, rows[1:]):
                    bm.faces.new((a[k], b[k], b[j], a[j]))
            ob = outward(kit._finish(bm, "eye", "eye", 0, 0))
            p = points(ob)
            a = np.degrees(np.arccos(np.clip(p[:, 2], -1, 1)))
            up = p[:, 1] / np.maximum(np.sin(np.radians(a)), 1e-3)  # after turning, y of the cap is up
            to = lambda c, d, k: c + (d - c) * np.clip(k, 0, 1)[:, None]
            I = self.F.k.get("iris", 34)
            c = to(np.tile(HEX("#e2d6c8"), (len(p), 1)), HEX("#a88078"), S2((a - 42) / 30))
            col = to(np.tile(iris[1] * 0.6 + iris[2] * 0.6, (len(p), 1)), iris[2] * 1.35, S2(-up * 0.7 + 0.35) * S2(a / I))
            col = to(col, iris[0], S2((a - I * 0.78) / (I * 0.22)))
            col = to(col, iris[0] * 0.8, S2(up * 0.9 - 0.2) * 0.45)
            c = to(c, col, S2((I + 1.5 - a) / 3 ))
            c = to(c, HEX("#140c10"), S2((I * 0.44 - a) / 3 + 0.5))
            tone(ob, c)
            k = r * (0.992 + 0.018 * np.exp(-(a / 26) ** 2))
            e = self.at("eye" + n)
            m = Matrix.Translation(e) @ Matrix.Rotation(math.radians(1.5 * s), 4, "Z") @ Matrix.Rotation(math.radians(90), 4, "X")
            ob.data.vertices.foreach_set("co", (p * k[:, None]).ravel())
            ob.data.transform(m)
            self.still.append(weigh(ob, self.order, {"eye" + n: 1.0}))
            d = (m.to_3x3() @ V((-0.30, 0.34, 0.89))).normalized()
            dot = aim(ball((0, 0, 0), (r * 0.13, r * 0.13, r * 0.03), "spark", sides=10), e + d * r * 1.012, d)
            self.still.append(weigh(dot, self.order, {"eye" + n: 1.0}))

    def inside(self):
        """Teeth, which hang behind the upper lip and show when the jaw drops, and the tongue."""
        F, h, C = self.F, self.h, self.C
        mz, mw = F.mouth_z, F.mouth_w
        def lip(x):  # where the skin of the upper lip lies: thin lips lie further back
            ok, hit, _, _ = self.skull.ray_cast(C + V((x, -0.9, float(F.seam(np.array([x]))[0]) + 0.011)) * h, V((0, 1, 0)))
            return (hit - C).y / h if ok else -0.40

        def row(a, b):  # one calm row, wholly behind the lip and ending just under its edge, so that nothing shows between closed lips
            x = (a - 0.5) * 1.12 * mw
            return C + V((x, lip(x) + 0.036, float(F.seam(np.array([x]))[0]) + 0.030 - 0.031 * b)) * h
        self.still.append(weigh(sheet(row, 14, 2, "teeth", 0.008 * h), self.order, {"head": 1.0}))
        self.still.append(weigh(ball(C + V((0, -0.345, mz - 0.030)) * h, (mw * 0.55 * h, 0.050 * h, 0.012 * h), "tongue", sides=14), self.order, {"jaw": 1.0}))

    closer = {"skin": 2.1, "eye": 2.4, "hair": 1.3, "teeth": 1.5}
    iris = ("#241a14", "#6a4a2c", "#a87c48")

    def on_skin(self, x, y, z, off=0.0):
        """The nearest point of the head to a place given in head heights, and the way the skin faces there."""
        _, q, d, _ = self.skull.closest_point_on_mesh(self.C + V((x, y, z)) * self.h)
        return q + d * off * self.h, d

    def brows(self, col, light=None, thick=1.0, arch=0.012, z=0.0, x0=0.050, x1=0.225, tilt=0.0, cocked=0.006, tris=420, shag=1.0):
        """One soft shape grown from the brow bone, combed outwards in strands, full at the nose and thin at the temple. It moves with the skin under it."""
        col, light, h, C = HEX(col), HEX(col) + (HEX(light or col) - HEX(col)) * 0.45, self.h, np.array(self.C)  # hairs, not frost
        for m, s in SIDES:
            N, P = 12, []
            for i in range(N + 1):
                t = i / N
                y = 0.098 + z + (cocked if s > 0 else 0) + arch * math.sin(math.pi * min(1, 0.10 + 0.80 * t)) + tilt * (t - 0.5) - 0.018 * t ** 3
                o_ = self.C + V((s * (x0 + (x1 - x0) * t), -0.9, y)) * h
                ok, hit, d_, _ = self.skull.ray_cast(o_, V((0, 1, 0)))
                P.append((np.array(hit + d_ * 0.002 * h) - C) / h)
            P = np.array(P)
            R = [0.0215 * thick * (0.72 + 0.6 * math.sin(math.pi * min(1, 0.22 + 0.5 * i / N))) * (1 - 0.72 * (i / N) ** 2.2) for i in range(N + 1)]
            fs = [slimb(P[i], P[i + 1], R[i], R[i + 1]) for i in range(N)]
            body = blend(0.004, *fs)
            way = P[-1] - P[0]; way /= np.linalg.norm(way)

            def comb(p, s=s, way=way, P=P):
                q = p - P[0]
                t = q @ way
                e = np.interp(np.clip(t / np.linalg.norm(P[-1] - P[0]), 0, 1), np.linspace(0, 1, N + 1), P[:, 2])
                return t, p[:, 2] - e
            def f(p):
                t, v = comb(p)
                k = np.sin((v - t * (0.85 - 2.2 * t)) * 330)
                flat = 0.45 * R[3]  # lies close to the bone
                return body(p) + 0.0011 * shag * k + 0.0016 * shag * np.sin(v * 420 - t * 38 + 2.0 * np.sin(t * 31))
            def rgb(p, n):
                t, v = comb(p)
                return col + (light - col) * np.clip(0.30 + 0.25 * np.sin(v * 420 - t * 38) + 0.4 * S2(v / 0.02 + 0.5), 0, 1)[:, None]
            o = model(f, P.min(0) - 0.045, P.max(0) + 0.045, 0.0036, "hair", tris, rgb)
            o.data.transform(Matrix.Translation(self.C) @ Matrix.Scale(h, 4))
            self.apart["brow" + m].append(weigh(o, self.order, {"brow" + m: 0.85, "head": 0.15}))  # painted by themselves, or their shade would stay behind on the skin when they rise

    def strands(self, paths, col, light, width=0.03, thick=0.014, bone="head", seed=1, sides=8, sub=4, root=0.7, lay=None):
        """Locks of hair, in head heights: (points, width factor[, colour])."""
        rnd = random.Random(seed)
        for path, w, *c in paths:
            P = [self.C + V(p) * self.h for p in path]
            if lay is not None:  # close to the skin, not in the air before it
                for i, p in enumerate(P):
                    _, q, d, _ = self.skull.closest_point_on_mesh(p)
                    P[i] = q + d * min(max((p - q).dot(d), 0), (lay + 0.022 * (i == 0)) * self.h)
            o = lock(P, width * w * self.h, thick * (0.5 + 0.5 * w) * self.h, "hair", self.C, sub=sub, sides=sides, root=root)
            a, b = (HEX(c[0]), HEX(c[1])) if c else (HEX(col), HEX(light))
            q = points(o)
            k = rnd.uniform(0.0, 0.5) + 0.5 * np.linspace(0, 1, len(q))
            tone(o, a + (b - a) * k[:, None])
            self.still.append(weigh(o, self.order, bone if isinstance(bone, dict) else {bone: 1.0}))

    def hair(self, volume, hairline, lo, hi, col, light, pole=(0, 0.1, 0.4), axis=(0, 0, 1), n=17, seed=1, depth=0.016, white=(), grey=0.0, fine=26, edge=0.030, tris=3600, bun=None, vox=0.0085, still=0.10, weights=None, swirl=0.0, curls=0.0, curl_size=0.085, floor=-0.42, rise=0.15):
        """One head of hair: a soft volume parted into locks of unequal width which run away from `pole` round `axis`. `hairline(p)` is negative where hair grows.
        `white` names whole locks that have turned white (by angle, degrees), `grey` how many more are on their way, `curls` rolls it all up. In head heights."""
        rnd = np.random.default_rng(seed)
        skin, under = self.F.skin, self.tones[0]
        w = rnd.uniform(0.45, 1.75, n)
        E = np.concatenate([[0], np.cumsum(w / w.sum())]) * TAU - math.pi
        H, S = rnd.uniform(0.35, 1.0, n), rnd.uniform(0, 1, n)
        Z = np.array(axis, float) / np.linalg.norm(axis)
        X = np.cross((0, -1, 0) if abs(Z[1]) < 0.9 else (0, 0, 1), Z); X /= np.linalg.norm(X)
        Y = np.cross(Z, X)
        P0 = np.array(pole, float)
        C0 = rnd.uniform(-1, 1, (900, 3)) * (0.62, 0.62, 0.72) if curls else None
        if curls:
            from scipy.spatial import cKDTree
            keep, kept = [], np.empty((0, 3))
            for c in C0:
                if not len(kept) or np.min(np.linalg.norm(kept - c, axis=1)) > curl_size:
                    kept = np.vstack([kept, c])
            tree = cKDTree(kept)

        def comb(p):
            q = p - P0
            far = np.linalg.norm(q, axis=1)
            a = np.arctan2(q @ X, q @ Y) + swirl * far + 0.05 * np.sin(far * 11 + 1)
            a = (a + math.pi) % TAU - math.pi
            i = np.clip(np.searchsorted(E, a, side="right") - 1, 0, n - 1)
            t = (a - E[i]) / (E[i + 1] - E[i])
            return i, t, far

        def f(p):
            i, t, far = comb(p)
            fade = S2((far - still) / 0.14)
            body = np.sin(math.pi * t) ** 0.65 * (0.55 + 0.75 * H[i])
            d = volume(p) - (depth * (body - 0.55) + 0.0022 * np.sin(t * fine * w[i])) * fade
            if curls:
                (d1, d2), (j, _) = (x.T for x in tree.query(p + 0.012 * np.sin(p[:, [1, 2, 0]] * 40), k=2))
                roll = np.sin(np.clip(d1 / curl_size, 0, 1) * 15 + j) * 0.18 + np.clip((d2 - d1) / curl_size, 0, 0.55) * 1.25
                d = d - curls * (roll - 0.35)
            hl = hairline(p) - 0.010 * np.sin(t * 9 + i)
            hl = hl - 0.045 * (H[i] - 0.65) * S2(t * (1 - t) * 5)
            k = S2(-hl / rise)  # it comes out of the skin and rises from there
            d = (skin(p) + 0.006) * (1 - k) + d * k
            d = smax(0.012, d, hl)
            d = np.maximum(d, floor - p[:, 2])
            return smin(0.018, d, bun(p)) if bun else d

        A, B, W = HEX(col), HEX(light), HEX("#e9e0d2")
        turned_ = np.clip(grey * 1.6 * rnd.uniform(0, 1, n), 0, 1)
        mid = np.degrees((E[1:] + E[:-1]) / 2)
        for a in white:
            turned_[np.argmin(np.abs((mid - a + 180) % 360 - 180))] = 1.0

        def rgb(p, nr):
            i, t, far = comb(p)
            k = 0.18 + 0.30 * S[i] + 0.34 * np.sin(math.pi * t) + 0.18 * np.sin(t * fine * w[i])
            c = A + (B - A) * np.clip(k, 0, 1)[:, None]
            g = turned_[i] * S2(np.minimum(t, 1 - t) / 0.10 + 0.25)
            c = c + (W - c) * np.clip(g * (0.80 + 0.2 * np.sin(t * fine)), 0, 1)[:, None]
            thin_ = np.exp(-(np.maximum(-hairline(p), 0) / (0.70 * rise)) ** 2) * S2((-0.10 - p[:, 1]) / 0.12) * (0.60 + 0.25 * np.sin(t * fine * w[i]))  # skin shines through at the roots
            c = c + (under * 0.82 - c) * np.clip(0.80 * thin_, 0, 1)[:, None]
            if curls:
                (d1, d2), _ = (x.T for x in tree.query(p + 0.012 * np.sin(p[:, [1, 2, 0]] * 40), k=2))
                e = np.clip((d2 - d1) / curl_size * 2.2, 0, 1)
                c = c * (0.62 + 0.38 * e)[:, None]
            return c
        return self.mass(f, lo, hi, tris, rgb, vox, weights)

    def plait(self, path, r, col, light, turns=12, tris=2600):
        """Three strands wound round each other along a line, in head heights."""
        P = [V(p) for p in path]
        line = []
        for i in range(len(P) - 1):
            a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
            line += [0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for t in (0, 0.25, 0.5, 0.75)]
        line.append(P[-1])
        A, B, N = HEX(col), HEX(light), len(line) - 1
        for k in range(3):
            pts = []
            for i in range(N * 2 + 1):
                j = min(N - 1, i // 2)
                p, d = line[j].lerp(line[j + 1], i / 2 - j), (line[j + 1] - line[j]).normalized()
                up = (p - V((0, 0.05, 0.05))); up = (up - d * up.dot(d)).normalized()
                a = TAU * (i / (2 * N) * turns / 2 + k / 3)
                pts.append(p + d.cross(up) * math.sin(a) * r * 0.62 + up * math.sin(2 * a) * r * 0.34)
            o = tube([self.C + p * self.h for p in pts], [r * 0.56 * self.h] * len(pts), "hair", 8, subdiv=1)
            q = points(o)
            tone(o, A + (B - A) * np.clip(0.35 + 0.5 * np.sin(np.arange(len(q)) * TAU / 8), 0, 1)[:, None])
            self.still.append(weigh(o, self.order, {"head": 1.0}))

    def hinge(self, n, a, b):
        """Puts the joints of whatever flaps on that side of the head (a braid, a flap of a cap), in head heights."""
        for bone, p in (("ear" + n, a), ("tip" + n, b)):
            self.B[bone] = (self.B[bone][0], self.C + V(p) * self.h)

    def mass(self, f, lo, hi, tris, rgb, vox=0.0085, weights=None):
        """The whole head of hair as one volume, in head heights; it grows out of the skin."""
        ob = model(f, lo, hi, vox, "hair", tris, rgb)
        q = points(ob)
        ob.data.transform(Matrix.Translation(self.C) @ Matrix.Scale(self.h, 4))
        self.still.append(weigh(ob, self.order, weights(q) if weights else {"head": 1.0}))
        return ob

    # ---- hands

    def hands(self, rough=1.0, paint=None, tris=700, slim=1.0, claw=0.35):
        """Broad palms with a pad under the thumb, stepped knuckles, fingers of different lengths which hang half closed."""
        z = self.hs
        E, H = np.array(self.at("foreL")), np.array(self.at("handL"))
        d = (H - E) / np.linalg.norm(H - E)
        back = np.array((0.90, 0.10, 0.42)); back -= d * (back @ d); back /= np.linalg.norm(back)  # the back of the hand looks outwards
        fwd = np.cross(d, back)  # towards the thumb
        if fwd[1] > 0:
            fwd = -fwd
        fr = np.stack([fwd, d, back], 1)
        w = 0.0205 * slim
        parts = [brick((0.002, 0.048, 0.0), (0.040 * slim, 0.046, 0.0165), 0.016), slimb((0, -0.03, 0), (0, 0.022, 0), 0.026 * slim, 0.031 * slim, (1, 1, 0.80)), sball((0.026 * slim, 0.036, -0.012), (0.021, 0.032, 0.018))]
        hand = blend(0.012, *parts)
        fingers = []
        for i, (x, L, y) in enumerate(((0.0290, 0.066, 0.088), (0.0095, 0.074, 0.091), (-0.0100, 0.068, 0.088), (-0.0285, 0.052, 0.081))):
            x *= slim
            fan = 0.05 * (1.5 - i)
            c = claw * (0.8 + 0.16 * i)
            a = np.array((x, y - 0.012, 0.002))
            p = [a]
            for j, l in enumerate((0.42, 0.33, 0.30)):
                b = c * (0.35 + j * 0.75)
                p.append(p[-1] + np.array((fan * 0.4, math.cos(b), -math.sin(b))) * L * l)
            r = [0.0122, 0.0112, 0.0104, 0.0088]
            fg = blend(0.004, *[slimb(p[j], p[j + 1], r[j] * slim ** 0.5, r[j + 1] * slim ** 0.5) for j in range(3)], sball(p[0] + (0, 0.004, 0.005), 0.0125 * rough))
            fingers.append(fg)
        four = lambda q: np.min([f(q) for f in fingers], 0)
        near = lambda q: blend(0.0045, *fingers)(q)
        t0, t1, t2, t3 = np.array((0.030 * slim, 0.022, -0.010)), np.array((0.056, 0.050, -0.016)), np.array((0.062, 0.077, -0.022)), np.array((0.060, 0.098, -0.028))
        thumb = blend(0.006, slimb(t0, t1, 0.0165, 0.0135), slimb(t1, t2, 0.0135, 0.0122), slimb(t2, t3, 0.0122, 0.0095))
        whole = blend(0.009, hand, near)
        whole = blend(0.012, whole, thumb)
        g = lambda q: whole(((q - H) @ fr) / z) * z
        lo, hi = H - 0.21 * z, H + 0.21 * z
        base, light, red, *_ = self.tones

        def rgb(p, n):
            q = ((p - H) @ fr) / z
            c = np.tile(base, (len(p), 1))
            k = np.exp(-((q[:, 1] - 0.086) / 0.014) ** 2) * (q[:, 2] > 0) + 0.9 * S2((q[:, 1] - 0.13) / 0.03) + 0.35 * (q[:, 2] < -0.010)
            c = c + (red - c) * np.clip(k * 0.45, 0, 1)[:, None]
            c = c + (light - c) * (0.35 * np.exp(-((q[:, 1] - 0.05) / 0.03) ** 2) * (q[:, 2] > 0))[:, None]
            return paint(q, c) if paint else c
        ob = model(g, lo, hi, 0.0034 * z, "skin", tris, rgb)
        p = points(ob)
        q = ((p - H) @ fr) / z
        curl = S2((q[:, 1] - 0.080) / 0.022 + 0.5) * (1 - S2((q[:, 0] - 0.040) / 0.008 + 0.5) * (q[:, 1] < 0.112))
        n = slope(g, p)
        self.notes["curl"] = [round(float(x), 4) for x in (fwd[0], fwd[2], -fwd[1])]
        fore = S2(-q[:, 1] / 0.05)
        T = np.array([len(x.vertices) for x in ob.data.polygons])
        tri = np.array([x.vertices[:] for x in ob.data.polygons if len(x.vertices) == 3])
        rgbs = np.empty(len(p) * 4); ob.data.color_attributes["tone"].data.foreach_get("color", rgbs)
        for m, s in SIDES:
            if s > 0:
                o = ob
            else:
                o = mesh_of(p * (-1, 1, 1), tri[:, ::-1], "skin")
                tone(o, rgbs.reshape(-1, 4)[:, :3])
                shade_by(o, n * (-1, 1, 1))
            self.still.append(weigh(o, self.order, {"curl" + m: curl, "fore" + m: fore * (1 - curl), "hand" + m: (1 - fore) * (1 - curl)}))

    # ---- cloth and body volumes, in metres

    def arm_volume(self, n, r, start=0.0, end=1.0, crease=0.006, bunch=0.004, seed=0, melted=0.02):
        """A sleeve (or bare arm) from the shoulder on: radii at shoulder, above the elbow, elbow, below it and at the end; folds gather inside the elbow and above the cuff."""
        s = 1 if n == "L" else -1
        A, E, H = (np.array(self.at(b + n)) for b in ("arm", "fore", "hand"))
        L1, L2 = np.linalg.norm(E - A), np.linalg.norm(H - E)
        total = L1 + L2
        def at(t):
            q = t * total
            return A + (E - A) * q / L1 if q < L1 else E + (H - E) * (q - L1) / L2
        ts = np.linspace(start, end, len(r))
        seg = [slimb(at(a), at(b), ra, rb) for a, b, ra, rb in zip(ts, ts[1:], r, r[1:])]
        f = blend(melted, *seg)
        rnd = np.random.default_rng(seed + (s > 0))
        ph = rnd.uniform(0, 6, 4)
        d = (H - A) / np.linalg.norm(H - A)

        def g(p):
            along_ = (p - E) @ d
            side = (p - E) @ np.array((s * 0.25, -0.95, 0.2))
            k = crease * np.exp(-(along_ / 0.065) ** 2) * np.sin(along_ * 105 + side * 34 + ph[0]) * S2(side / 0.05 + 0.6)
            k += bunch * np.exp(-((along_ - (end * total - L1) * 0.80) / 0.05) ** 2) * np.sin(along_ * 130 + side * 22 + ph[1]) if end * total > L1 + 0.05 else 0
            k += 0.45 * crease * np.sin(p[:, 2] * 40 + p[:, 0] * 25 + ph[2]) * np.exp(-((along_ + L1 * 0.55) / 0.07) ** 2)
            return f(p) - k
        return g

    def top(self, body, sleeves, mat, tris, vox=0.0078, z=(0.6, 1.3), x=0.55, k=0.035, cut=None, rgb=None):
        """Bodice and both sleeves in one piece of cloth, so no arm is ever pushed into a hole."""
        fs = {"L": sleeves[0], "R": sleeves[1]}
        whole = blend(k, body, fs["L"], fs["R"])
        if cut:
            whole = (lambda w: lambda p: np.maximum(w(p), cut(p)))(whole)
        ob = model(whole, (-x, -0.45, z[0]), (x, 0.45, z[1]), vox, mat, tris, rgb)
        p = points(ob)
        return self.dress(ob, p, body, fs)

    def dress(self, ob, p, body=None, fs=None):
        W = self.torso_np(p)
        if fs:
            t = body(p)
            for n, s in SIDES:
                own = S2((t - fs[n](p)) / 0.095 + 0.42) * (p[:, 0] * s > 0)
                L = self.limb_np(n, p)
                a = own * (1 - L["chest"])
                W = {b: w * (1 - a) for b, w in W.items()}
                for b in ("arm" + n, "fore" + n, "hand" + n):
                    W[b] = own * L[b]
        self.still.append(weigh(ob, self.order, evened(ob, W, 10)))
        return ob

    def torso_np(self, p):
        z = p[:, 2]
        a = {k: self.at(k).z for k in ("spine", "chest", "neck")}
        s1, s2, s3 = S2((z - a["spine"]) / 0.14 + 0.5), S2((z - a["chest"]) / 0.16 + 0.5), S2((z - a["neck"] - 0.03) / 0.07 + 0.5)
        return {"hips": 1 - s1, "spine": s1 * (1 - s2), "chest": s2 * (1 - s3), "neck": s3}

    def limb_np(self, n, p):
        A, E, H = (np.array(self.at(b + n)) for b in ("arm", "fore", "hand"))
        d1, d2 = (E - A) / np.linalg.norm(E - A), (H - E) / np.linalg.norm(H - E)
        m = (d1 + d2) / np.linalg.norm(d1 + d2)
        a, e, h = S2(((p - A) @ d1) / 0.12 + 0.50), S2(((p - E) @ m) / 0.09 + 0.5), S2(((p - H) @ d2) / 0.045 + 0.5)
        return {"chest": 1 - a, "arm" + n: a * (1 - e), "fore" + n: a * e * (1 - h), "hand" + n: a * e * h}

    def on_arm(self, ob, n):
        self.still.append(weigh(ob, self.order, self.limb_np(n, points(ob))))
        return ob

    def by(self, obs, weight):
        """Anything else, by bone or by one of the point functions of `Villager`."""
        self.add(obs, weight, 1)

    def boots(self, mat, sole="leather", high=0.20, w=1.0, long=1.0, tris=650, turn=6, cuff=None, wrinkle=0.004):
        F = np.array(self.at("footL"))
        K = np.array(self.at("shinL"))
        z0 = high
        shaft = slimb(F + (0, 0.0, -0.015), F + (K - F) * ((high - F[2]) / (K[2] - F[2])), 0.050 * w, 0.064 * w, (1, 1.1, 1))
        toe = blend(0.030, sball(F + (0.004, -0.105 * long, -0.036), (0.052 * w, 0.085 * long, 0.046)), sball(F + (0, -0.030 * long, -0.022), (0.047 * w, 0.080 * long, 0.050)), sball(F + (0, 0.022, -0.040), (0.045 * w, 0.050, 0.045)))
        up = blend(0.028, shaft, toe)
        f = lambda p: np.maximum(np.maximum(up(p) - wrinkle * np.exp(-((p[:, 2] - F[2] - 0.045) / 0.035) ** 2) * np.sin(p[:, 2] * 210 + p[:, 1] * 60), p[:, 2] - z0), 0.016 - p[:, 2])
        s = lambda p: np.maximum(up(p) - 0.006, np.maximum(p[:, 2] - 0.022, 0.001 - p[:, 2]))
        for m, sx in SIDES:
            mir = lambda g, sx=sx: (lambda p: g(p * (sx, 1, 1)))
            for g, mt, t in ((f, mat, tris), (s, sole, 220)):
                lo, hi = (F[0] - 0.12, F[1] - 0.26, -0.01), (F[0] + 0.12, F[1] + 0.13, high + 0.02)
                if sx < 0:
                    lo, hi = (-hi[0], lo[1], lo[2]), (-lo[0], hi[1], hi[2])
                ob = model(mir(g), lo, hi, 0.0065, mt, t)
                p = points(ob)
                a = S2((F[2] + 0.045 - p[:, 2]) / 0.06 + 0.5)
                kn = S2((K[2] - p[:, 2]) / 0.10 + 0.5)
                self.still.append(weigh(ob, self.order, {"foot" + m: a, "shin" + m: (1 - a) * kn, "thigh" + m: (1 - a) * (1 - kn)}))

    # ---- out

    def report(self):
        print(self.name, sum(len(p.vertices) - 2 for o in self.still + [o for a in self.apart.values() for o in a] for p in o.data.polygons), "tris")


def folds(n, seed=0, sharp=1.0):
    """Unequal folds round a skirt: a number from -1 to 1 for an angle in radians."""
    rnd = random.Random(seed)
    w = [rnd.uniform(0.45, 1.7) for _ in range(n)]
    h = [rnd.uniform(0.25, 1.0) for _ in range(n)]
    s = sum(w)
    edges = [0]
    for x in w:
        edges.append(edges[-1] + x / s * TAU)

    def f(a):
        a = a % TAU
        for i in range(n):
            if a <= edges[i + 1] + 1e-9:
                t = (a - edges[i]) / (edges[i + 1] - edges[i])
                return h[i] * (math.sin(math.pi * t) ** sharp) * 1.5 - 0.5
        return 0
    return f


def hang(R, z0, z1, mat, deep=lambda z: 0.86, y=lambda z: 0.0, a0=0, a1=360, off=0.0, thick=0.014, fold=None, amp=0.03, flare=0.0, nu=72, nv=12, hem=None, roll=0.0):
    """Cloth hanging round the body between two angles (0 is the front, positive towards +x). Folds begin at nothing under the belt and grow towards the hem, which is rolled over by `roll`."""
    fold = fold or (lambda a: 0)

    def F(u, v):
        a = math.radians(a0 + (a1 - a0) * u)
        low = z0 + (hem(a) if hem else 0)
        t = 1 - v
        z = z1 + (low - z1) * t
        k = t ** 1.25
        q = R(z) + off + flare * k + amp * k * fold(a) + roll * math.exp(-(t - 0.965) ** 2 / 0.0007)
        return V((q * math.sin(a), -q * math.cos(a) * deep(z) + y(z), z))
    ob = sheet(F, nu, nv, mat, thick)
    return ob


def stitches(pts, mat, L=0.010, gap=0.009, r=0.0016, lift=0.002, centre=None):
    """A line of hand sewing along points on the cloth."""
    P, out, left = [V(p) for p in pts], [], 0.0
    for a, b in zip(P, P[1:]):
        d = b - a
        n = d.length
        t = left
        while t + L < n:
            c, e = a + d * (t / n), a + d * ((t + L) / n)
            out.append(tube([c, (c + e) / 2, e], [r * 0.6, r, r * 0.6], mat, 4, subdiv=1))
            t += L + gap
        left = max(0, t - n)
    return out


class Trunk:
    """A body from hips to neck: rows of (height, half width, half depth, y centre). Gives the volume, and the places cloth is hung from."""

    def __init__(self, rows, p=2.15):
        from scipy.interpolate import PchipInterpolator
        T = np.array(sorted(rows), float)
        self.lo, self.hi, self.p = T[0, 0], T[-1, 0], p
        self._f = [PchipInterpolator(T[:, 0], T[:, i]) for i in (1, 2, 3)]
        self.volume = loft(sorted(rows), p)

    def _at(self, i, z):
        return float(self._f[i](min(self.hi, max(self.lo, z))))

    def R(self, z):
        return self._at(0, z)

    def deep(self, z):
        return self._at(1, z) / self._at(0, z)

    def y(self, z):
        return self._at(2, z)

    def on(self, deg, z, off=0.0):
        """A point on it at an angle (0 is the front, positive towards +x), `off` metres out."""
        a = math.radians(deg)
        s, c = math.sin(a), math.cos(a)
        k = (abs(s) ** self.p + abs(c) ** self.p) ** (-1 / self.p)
        return V((s * (self.R(z) * k + off), -c * (self.R(z) * self.deep(z) * k + off) + self.y(z), z))

    def hang(self, z0, z1, mat, a0=0, a1=360, off=0.01, thick=0.014, fold=None, amp=0.03, flare=0.0, nu=72, nv=12, hem=None, roll=0.0, deepen=1.0):
        """Cloth from height z1 down to z0. Folds begin at nothing where it is held and grow towards the hem, which is a rolled edge."""
        fold = fold or (lambda a: 0)

        def F(u, v):
            d = a0 + (a1 - a0) * u
            a = math.radians(d)
            low = z0 + (hem(a) if hem else 0)
            t = 1 - v
            z = z1 + (low - z1) * t
            k = t ** 1.2
            return self.on(d, z, off + flare * k + amp * k * fold(a) + roll * math.exp(-((t - 0.96) / 0.035) ** 2))
        return sheet(F, nu, nv, mat, thick)

    def ring(self, z, off, r, mat, sides=7, wave=lambda a: 0.0, a0=0, a1=360, n=40, **k):
        pts = [self.on(a0 + (a1 - a0) * i / n, z + wave(math.radians(a0 + (a1 - a0) * i / n)), off) for i in range(n + 1)]
        return tube(pts, r, mat, sides, subdiv=1, cap=a1 - a0 < 360, **k)
