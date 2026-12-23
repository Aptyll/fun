"""The four who travel with the lamp caravan. The wagon moves as stiff parts, so each is a body, a head and what hangs from them, around the joints in caravan.py.

The driver has done this road longer than anyone. A grandchild rides on the chest behind, wrapped in a blanket. The guide carries a lamp ahead on a long crook, and the
caravan's cook walks beside with bread on her back.
"""
from face import Face
from heads import FACES, SIDES, beard, cap, freckles, hairline, stubble, whiskers
from human import *


def _face(of, **k):
    f = FACES[of]
    return Face(extra=f.extra, cuts=f.cuts, bend=f.bend, **{**f.k, **k})


LOOKS = {
    "driver": (_face("thistle", chin_z=0.0, fold=1.4, corner=0.016, mouth_w=0.122, ear=1.15, cheek=0.085), "ruddy", ("#20262c", "#5c6c78", "#98a8b2")),
    "child": (_face("bean", nose_out=-0.070, corner=0.014, mouth_w=0.100), "ruddy", ("#1a1a10", "#50582e", "#8c9450")),
    "guide": (_face("tamsin", jaw_w=0.246, chin_z=-0.012, chin=(0.078, 0.070, 0.058), nose_out=-0.004, nose_l=0.010, lip_up=0.013, lip_low=0.021), "dark", ("#120a08", "#3a2014", "#6e4226")),
    "cook": (_face("umber", nose_out=0.010, corner=0.022, fold=0.9, up=24, cheek=0.150), "rosy", ("#1c2028", "#4c6278", "#8aa2b6")),
}


def flesh(ob, who):
    """Bare skin: a hand, a wrist."""
    a, b = (np.array(HEX(c)) for c in SKINS[LOOKS[who][1]][:2])
    n = len(ob.data.vertices)
    tone(ob, a + (b - a) * np.full((n, 1), 0.45))
    return ob


def fist(at, along, who, r=0.040, thumb=1):
    """A closed hand round something that runs `along`: four fingers side by side and a thumb over them."""
    at, d = V(at), V(along).normalized()
    out = V((0, -1, 0)) - d * V((0, -1, 0)).dot(d)
    out.normalize()
    side = d.cross(out) * thumb
    c = np.array(at)
    n = lambda *k: c + np.array(d * k[0] + out * k[1] + side * k[2]) * r
    fs = [sball(c, (r * 0.92,) * 3)]
    for i in range(4):
        z = (i - 1.5) * 0.50
        fs.append(slimb(n(z, 0.35, 0.80), n(z, 0.98, 0.10), 0.30 * r, 0.29 * r))
        fs.append(slimb(n(z, 0.98, 0.10), n(z, 0.75, -0.50), 0.29 * r, 0.25 * r))
    fs.append(slimb(n(0.9, 0.10, -0.55), n(1.05, 0.95, -0.25), 0.32 * r, 0.26 * r))
    return flesh(model(blend(r * 0.14, *fs), c - r * 2.2, c + r * 2.2, r * 0.13, "skin", 260), who)


def _put(v, f, lo, hi, vox, mat, tris):
    o = model(f, lo, hi, vox, mat, tris)
    o.data.transform(Matrix.Translation(v.C) @ Matrix.Scale(v.h, 4))
    v.still.append(weigh(o, v.order, {"head": 1.0}))


def head(who, at, top, h, turn=0, tris=1900, paint_=None):
    """Everything above the collar. `top` is the height of the bare crown; the face looks along -Y, tipped by `turn` degrees towards the ground."""
    face, skin, iris = LOOKS[who]
    v = Human(who, top, h, face, skin, head_y=0)
    v.iris = iris
    v.head(paint=paint_, tris=tris)
    return v, at, turn


def placed(v, at, turn):
    parts = [*v.still, *(o for a in v.apart.values() for o in a)]
    m = Matrix.Translation(V((at[0], at[1], v.C.z))) @ Matrix.Rotation(math.radians(turn), 4, "X") @ Matrix.Translation(-v.C)
    for o in parts:
        o.vertex_groups.clear()
        n = sum(len(p.vertices) - 2 for p in o.data.polygons)
        if o is not v.skull and n > 90:  # seen from the play camera only, never in a talk window
            thin(o, int(n * 0.42))
        o.data.transform(m)
    return parts


def driver_head(at, top, h):
    v, *w = head("driver", at, top, h, 5)
    v.brows("#a49a90", "#eee6da", thick=1.25, arch=0.024, z=0.018, x0=0.050, x1=0.250, shag=2.0)
    v.hair(cap(((0.25, 0.12, -0.02), (0.112, 0.200, 0.180)), ((0, 0.29, -0.05), (0.24, 0.13, 0.19)), k=0.04), hairline((-0.45, 0.60), (-0.10, 0.22), (-0.03, 0.02), (0.06, -0.06), (0.12, -0.28)),
           (-0.44, -0.30, -0.40), (0.44, 0.56, 0.34), "#8c847c", "#ece4d8", pole=(0, 0.0, 0.36), n=16, seed=5, depth=0.032, edge=0.04, tris=800)
    beard(v, "#9c948a", "#f2eadf", length=0.30, width=0.215, side=1.0, n=11, seed=4)
    # a wide straw hat, pushed back so the face shows from above
    tilt = lambda p: p[:, 2] - 0.215 + 0.30 * (p[:, 1] - 0.03)
    r = lambda p: np.hypot(p[:, 0], (p[:, 1] - 0.05) * 0.96)
    ring = lambda p: 0.004 * np.sin(r(p) * 190)
    brim = lambda p: smax(0.012, np.abs(tilt(p) + 0.34 * r(p) ** 2 - 0.10 + 0.02 * np.sin(np.arctan2(p[:, 0], p[:, 1]) * 3 + 1)) - 0.016 - ring(p), r(p) - 0.80)
    crown = lambda p: smax(0.030, np.maximum(r(p) - 0.385 + 0.22 * np.clip(tilt(p), 0, 1), -tilt(p) + 0.02), tilt(p) - 0.27)
    _put(v, lambda p: smin(0.02, brim(p), crown(p) + 0.5 * ring(p)), (-0.9, -0.85, -0.30), (0.9, 0.95, 0.80), 0.014, "sack", 1300)
    _put(v, lambda p: smax(0.008, np.abs(tilt(p) - 0.085) - 0.040, r(p) - 0.392), (-0.5, -0.5, 0.0), (0.5, 0.6, 0.6), 0.012, "red", 320)
    return placed(v, *w)


def child_head(at, top, h):
    v, *w = head("child", at, top, h, 4, 1700, freckles)
    v.brows("#8a4a28", "#c07a48", thick=0.50, arch=0.028, z=0.040, x0=0.072, x1=0.208)
    v.hair(cap(((0, 0.05, 0.110), (0.395, 0.420, 0.300)), ((0.28, 0.05, 0.00), (0.140, 0.23, 0.21)), ((0, 0.26, -0.06), (0.28, 0.17, 0.20))), hairline((-0.45, 0.20), (-0.33, 0.17), (-0.20, 0.07), (-0.08, -0.06), (0.02, -0.12), (0.12, -0.26)),
           (-0.52, -0.50, -0.42), (0.52, 0.60, 0.50), "#8c4a22", "#d08a4c", pole=(0.05, -0.05, 0.42), n=17, seed=8, depth=0.030, tris=1000)
    hat = lambda p: smax(0.02, sball((0, 0.060, 0.175), (0.430, 0.455, 0.345))(p), 0.175 - 0.20 * (p[:, 1] + 0.1) - p[:, 2]) + 0.0055 * np.sin(np.arctan2(p[:, 0], p[:, 1] - 0.06) * 34)
    _put(v, hat, (-0.6, -0.6, 0.0), (0.6, 0.7, 0.62), 0.012, "teal", 800)
    band = lambda p: smax(0.020, np.abs(np.hypot(p[:, 0] / 0.432, (p[:, 1] - 0.055) / 0.458) - 1) * 0.43 - 0.036, np.abs(p[:, 2] - 0.205 + 0.20 * (p[:, 1] + 0.1)) - 0.058) + 0.006 * np.sin(np.arctan2(p[:, 0], p[:, 1] - 0.06) * 30)
    _put(v, band, (-0.6, -0.6, -0.05), (0.6, 0.7, 0.45), 0.012, "cream", 700)
    _put(v, lambda p: sball((0, 0.10, 0.575), (0.115,) * 3)(p) + 0.012 * np.sin(p[:, 0] * 80) * np.sin(p[:, 1] * 80) * np.sin(p[:, 2] * 80), (-0.2, -0.1, 0.4), (0.2, 0.3, 0.75), 0.012, "cream", 260)
    return placed(v, *w)


def guide_head(at, top, h):
    v, *w = head("guide", at, top, h, 2, 1900, stubble("#3c2620", 0.35))
    v.brows("#1a1012", "#3a2622", thick=0.95, arch=0.018, z=0.026, x0=0.056, x1=0.240)
    v.hair(cap(((0, 0.045, 0.120), (0.360, 0.410, 0.300)), ((0.24, 0.05, 0.04), (0.112, 0.22, 0.17)), ((0, 0.25, -0.04), (0.23, 0.15, 0.17))), hairline((-0.45, 0.27), (-0.33, 0.24), (-0.20, 0.14), (-0.10, 0.00), (0.0, -0.02), (0.10, -0.24)),
           (-0.48, -0.48, -0.36), (0.48, 0.58, 0.54), "#17100f", "#40302a", curls=0.030, curl_size=0.062, depth=0.0, tris=1100)
    # a flat cap, a little to one side
    c = lambda p: p[:, 2] - 0.255 - 0.10 * p[:, 0] - 0.10 * p[:, 1]
    top_ = lambda p: smax(0.03, sball((0.03, 0.05, 0.300), (0.440, 0.480, 0.155))(p), -c(p)) + 0.004 * np.sin(np.arctan2(p[:, 0], p[:, 1]) * 8)
    _put(v, top_, (-0.6, -0.6, 0.1), (0.6, 0.7, 0.6), 0.012, "teal", 700)
    peak = lambda p: smax(0.010, np.abs(c(p) - 0.010 + 0.55 * p[:, 0] ** 2 - 0.25 * (p[:, 1] + 0.38)) - 0.018, np.hypot(p[:, 0] / 0.29, (p[:, 1] + 0.36) / 0.215) - 1)
    _put(v, peak, (-0.4, -0.7, 0.0), (0.4, -0.1, 0.4), 0.011, "teal", 300)
    _put(v, sball((0.03, 0.05, 0.455), (0.034, 0.034, 0.022)), (-0.05, -0.05, 0.40), (0.10, 0.15, 0.50), 0.008, "trim", 80)
    return placed(v, *w)


def cook_head(at, top, h):
    v, *w = head("cook", at, top, h, 3)
    v.brows("#6e4a34", "#a87a58", thick=0.70, arch=0.034, z=0.030, x0=0.062, x1=0.246)
    v.hair(cap(((0, 0.03, 0.105), (0.372, 0.415, 0.300)), ((0.27, -0.02, 0.04), (0.125, 0.20, 0.18))), hairline((-0.45, 0.235), (-0.33, 0.195), (-0.20, 0.07), (-0.10, -0.06), (0.0, -0.10), (0.05, 0.10)),
           (-0.50, -0.48, -0.30), (0.50, 0.40, 0.50), "#7a4a2c", "#bc8450", pole=(0, 0.10, 0.44), n=17, seed=3, depth=0.022, tris=800)
    # a kerchief over it, tied at the nape
    edge = lambda p: p[:, 2] - 0.215 + 0.95 * np.clip(p[:, 1] + 0.18, -0.3, 0.62)
    fold = lambda p: 0.006 * np.sin((p[:, 2] * 1.5 + p[:, 1] - 0.5 * np.abs(p[:, 0])) * 42)
    cloth_ = lambda p: smax(0.014, blend(0.05, sball((0, 0.050, 0.125), (0.418, 0.452, 0.338)), sball((0, 0.33, -0.09), (0.26, 0.15, 0.17)))(p), -edge(p)) + fold(p)
    _put(v, cloth_, (-0.6, -0.6, -0.4), (0.6, 0.7, 0.6), 0.012, "mustard", 1200)
    _put(v, blend(0.02, sball((0, 0.49, -0.12), (0.075, 0.060, 0.060)), slimb((0.02, 0.50, -0.14), (0.15, 0.56, -0.36), 0.045, 0.080), slimb((-0.02, 0.50, -0.14), (-0.10, 0.57, -0.42), 0.045, 0.072)), (-0.35, 0.35, -0.6), (0.35, 0.75, 0.05), 0.012, "mustard", 420)
    return placed(v, *w)
