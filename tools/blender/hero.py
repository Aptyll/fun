"""The Warden: ivory coat, crimson trim, oversized ember greatsword.

Every body part is its own mesh with its origin at the joint, so the game can
pose the figure with plain node rotations. Joint offsets live in hero.json.
"""
import json

from kit import *

# joint: (parent, offset from parent) in Blender axes, facing -Y
RIG = {
    "hips": (None, (0, 0, 1.02)), "torso": ("hips", (0, 0, 0.08)), "head": ("torso", (0, -0.03, 0.60)),
    "armL": ("torso", (0.33, 0, 0.44)), "foreL": ("armL", (0.05, 0, -0.34)),
    "armR": ("torso", (-0.33, 0, 0.44)), "foreR": ("armR", (-0.05, 0, -0.34)),
    "legL": ("hips", (0.14, 0, -0.04)), "shinL": ("legL", (0.02, 0, -0.46)),
    "legR": ("hips", (-0.14, 0, -0.04)), "shinR": ("legR", (-0.02, 0, -0.46)),
    "skirt": ("hips", (0, 0, 0.06)), "cape": ("torso", (0, 0.17, 0.48)), "sword": ("foreR", (-0.02, -0.06, -0.36)),
}


def mats():
    paint("ivory", dark="#a897a0", mid="#d8cbc4", light="#f6ece0", edge="#fffaf0", cavity="#4c3448", wear=0.5, wear_r=0.02, bump=0.12, ao_dist=0.18, scale=3, streak=(1, 1, 0.3), rough=0.8)
    paint("crimson", dark="#6d1524", mid="#a82734", light="#d24a48", edge="#ff9d80", cavity="#2a0a1c", wear=0.6, wear_r=0.015, bump=0.12, ao_dist=0.15, scale=3, streak=(1, 1, 0.3), rough=0.7)
    paint("steel", dark="#3a3a48", mid="#686b7c", light="#9a9fb4", edge="#d8dcea", cavity="#14101c", wear=0.9, wear_r=0.018, bump=0.1, ao_dist=0.15, scale=3, rough=0.38, metal=0.7)
    paint("gold", dark="#7a4a1c", mid="#c68a38", light="#f0c468", edge="#fff0b8", cavity="#30141c", wear=0.8, wear_r=0.012, bump=0.05, ao_dist=0.1, scale=4, rough=0.35, metal=0.8)
    paint("leather", dark="#38242a", mid="#5b3c38", light="#805a4a", edge="#b08a6a", cavity="#180c14", wear=0.6, wear_r=0.015, bump=0.15, ao_dist=0.12, scale=4, rough=0.75)
    paint("skin", dark="#a06a58", mid="#cf9478", light="#eebb98", cavity="#58283a", wear=0.2, wear_r=0.02, bump=0.03, ao_dist=0.1, scale=4, rough=0.6)
    paint("hair", dark="#a59aac", mid="#d6ced6", light="#ffffff", edge="#ffffff", cavity="#4c3c58", wear=0.6, wear_r=0.02, bump=0.3, ao_dist=0.1, scale=4, streak=(2, 2, 0.3), rough=0.6)
    paint("glow", dark="#ff7a20", mid="#ff9a38", light="#ffd080", emit="#ff7a1c", bump=0, wear=0)


def ell(profile, mat, sx=1.0, sy=0.72, sides=16, loc=(0, 0, 0), rot=(0, 0, 0)):
    return lathe(profile, mat, sides, loc=loc, rot=rot, scale=(sx, sy, 1))


def cloth(name_mat, trim, width0, width1, length, thick, rows=8, cols=8, curve=0.25, flare=0.2, folds=3, notch=0.0):
    """Hanging panel from z=0 down, slightly wrapped and folded, with a contrasting hem."""
    parts = []
    for mat, t0, t1, grow in ((name_mat, 0.0, 0.9, 0), (trim, 0.86, 1.0, 0.012)):
        bm = bmesh.new()
        rr = max(2, int(rows * (t1 - t0)) + 1)
        grids = []
        for side in (0, 1):
            g = []
            for i in range(rr + 1):
                t = t0 + (t1 - t0) * i / rr
                w = width0 + (width1 - width0) * t
                row = []
                for k in range(cols + 1):
                    u = k / cols * 2 - 1
                    y = -curve * (1 - u * u) + flare * t ** 1.5 + 0.045 * t * math.sin(u * math.pi * folds)
                    z = -length * t * (1 - notch * (1 - abs(u)) * t)
                    row.append(bm.verts.new((u * w / 2 * (1 + grow), -(y) * 1 + (side - 0.5) * -(thick + grow * 2), z)))
                g.append(row)
            grids.append(g)
        A, B = grids
        for i in range(rr):
            for k in range(cols):
                bm.faces.new((A[i][k], A[i][k + 1], A[i + 1][k + 1], A[i + 1][k]))
                bm.faces.new((B[i][k + 1], B[i][k], B[i + 1][k], B[i + 1][k + 1]))
        for i in range(rr):
            for k, o in ((0, 0), (cols, 1)):
                bm.faces.new((A[i][k], A[i + 1][k], B[i + 1][k], B[i][k]))
        for k in range(cols):
            for i in (0, rr):
                bm.faces.new((A[i][k], B[i][k], B[i][k + 1], A[i][k + 1]))
        parts.append(_f(bm, mat))
    return parts


def _f(bm, mat):
    import kit
    return kit._finish(bm, "cloth", mat, 0, 0)


def arm(s):
    up = [ell([(0.02, 0.05), (0.09, 0.02), (0.105, -0.1), (0.085, -0.32), (0.02, -0.36)], "ivory", 1, 1, 10, loc=(s * 0.02, 0, 0)),
          # layered pauldron
          ell([(0.24, -0.09), (0.235, 0.0), (0.18, 0.11), (0.07, 0.17), (0.01, 0.18)], "ivory", 0.88, 0.86, 12, loc=(s * 0.07, 0, 0.02), rot=(0, s * 24, 0)),
          ell([(0.25, -0.11), (0.262, -0.08), (0.25, -0.05)], "gold", 0.88, 0.86, 12, loc=(s * 0.07, 0, 0.02), rot=(0, s * 24, 0)),
          ell([(0.19, -0.09), (0.2, -0.02), (0.13, 0.05), (0.01, 0.06)], "crimson", 1, 0.95, 12, loc=(s * 0.085, 0, -0.1), rot=(0, s * 14, 0)),
          prism([(-0.03, 0), (0, 0.17), (0.03, 0)], 0.16, "gold", 0.01, loc=(s * 0.12, 0, 0.17), rot=(0, s * 24, 0))]
    fore = [ell([(0.02, 0.04), (0.085, 0.0), (0.1, -0.08), (0.085, -0.24), (0.06, -0.27)], "leather", 1, 1, 10),
            ell([(0.10, 0.02), (0.125, -0.02), (0.098, -0.22), (0.11, -0.25), (0.06, -0.25)], "steel", 1, 1, 8),
            ell([(0.115, -0.21), (0.122, -0.235), (0.112, -0.26)], "gold", 1, 1, 8),
            box((0.12, 0.15, 0.15), "leather", 0.035, 2, 0.85, loc=(0, -0.01, -0.42)),
            box((0.05, 0.05, 0.12), "leather", 0.018, 2, loc=(-s * 0.07, -0.05, -0.38), rot=(20, 0, 0))]
    return up, fore


def leg(s):
    th = [ell([(0.02, 0.06), (0.13, 0.0), (0.125, -0.15), (0.095, -0.42), (0.02, -0.48)], "leather", 1, 1, 10),
          ell([(0.12, -0.08), (0.145, -0.14), (0.115, -0.34), (0.08, -0.36)], "steel", 1, 1, 8, loc=(s * 0.02, -0.01, 0))]
    sh = [ell([(0.05, 0.05), (0.10, 0.02), (0.115, -0.12), (0.085, -0.38), (0.10, -0.44)], "leather", 1, 1, 10),
          ell([(0.09, 0.06), (0.128, 0.0), (0.13, -0.14), (0.105, -0.34), (0.06, -0.34)], "steel", 1, 1.02, 8, loc=(0, -0.012, 0)),
          box((0.13, 0.1, 0.14), "gold", 0.03, 2, 0.7, loc=(0, -0.10, -0.05), rot=(-12, 0, 0)),
          box((0.18, 0.34, 0.12), "steel", 0.04, 2, 0.8, loc=(0, -0.06, -0.52)), box((0.19, 0.12, 0.05), "gold", 0.015, loc=(0, -0.18, -0.505))]
    return th, sh


def sword():
    """Blade along +Z from the grip."""
    p = [cyl(0.028, 0.44, "leather", 8, 0.005, loc=(0, 0, -0.26)), lathe([(0.03, -0.36), (0.06, -0.33), (0.05, -0.27), (0.03, -0.25)], "gold", 8),
         prism([(-0.27, 0.14), (-0.30, 0.24), (-0.1, 0.25), (0, 0.33), (0.1, 0.25), (0.30, 0.24), (0.27, 0.14), (0.0, 0.18)], 0.11, "gold", 0.018),
         prism([(-0.10, 0.22), (-0.125, 0.5), (-0.10, 0.62), (-0.15, 0.8), (-0.15, 1.65), (0.02, 2.05), (0.13, 1.72), (0.12, 0.8), (0.10, 0.6), (0.12, 0.5), (0.10, 0.22)], 0.055, "steel", 0.02),
         prism([(-0.02, 0.36), (-0.028, 1.5), (0.0, 1.78), (0.024, 1.5), (0.02, 0.36)], 0.074, "glow", 0.006),
         box((0.13, 0.09, 0.13), "crimson", 0.02, loc=(0, 0, 0.16), rot=(0, 0, 0))]
    return p


def build():
    reset()
    mats()
    P = {}
    P["hips"] = [ell([(0.05, -0.12), (0.2, -0.06), (0.22, 0.06), (0.19, 0.14)], "leather"),
                 ell([(0.215, 0.02), (0.24, 0.045), (0.24, 0.10), (0.215, 0.125)], "crimson"), box((0.13, 0.05, 0.12), "gold", 0.02, loc=(0, -0.18, 0.01)),
                 box((0.12, 0.09, 0.13), "leather", 0.025, loc=(0.22, -0.05, -0.08)), box((0.10, 0.08, 0.11), "leather", 0.025, loc=(-0.2, -0.09, -0.07))]
    P["torso"] = [ell([(0.18, 0.0), (0.2, 0.08), (0.27, 0.28), (0.29, 0.42), (0.2, 0.53), (0.09, 0.58)], "ivory", 1, 0.66),
                  ell([(0.20, 0.17), (0.285, 0.28), (0.298, 0.41), (0.22, 0.5), (0.1, 0.52)], "steel", 0.96, 0.72, 10, loc=(0, -0.018, 0)),
                  prism([(-0.05, 0.12), (-0.09, 0.42), (0, 0.47), (0.09, 0.42), (0.05, 0.12)], 0.05, "crimson", 0.012, loc=(0, -0.2, 0)),
                  prism([(0, 0.27), (-0.045, 0.34), (0, 0.41), (0.045, 0.34)], 0.05, "glow", 0.01, loc=(0, -0.222, 0)),
                  ell([(0.10, 0.5), (0.17, 0.56), (0.185, 0.66), (0.15, 0.665), (0.11, 0.56)], "ivory", 1, 0.95, 14, loc=(0, 0.02, 0)),
                  ell([(0.178, 0.64), (0.198, 0.66), (0.178, 0.68)], "crimson", 1, 0.95, 14, loc=(0, 0.02, 0))]
    head = [lathe([(0.03, -0.04), (0.085, -0.01), (0.115, 0.07), (0.12, 0.16), (0.09, 0.25), (0.01, 0.285)], "skin", 14, scale=(0.95, 1.05, 1)),
            lathe([(0.12, 0.04), (0.145, 0.12), (0.14, 0.22), (0.095, 0.3), (0.01, 0.325)], "hair", 14, loc=(0, 0.03, 0)),
            prism([(-0.13, 0.13), (-0.13, 0.185), (0.13, 0.185), (0.13, 0.13)], 0.06, "steel", 0.012, loc=(0, -0.11, 0)),
            box((0.2, 0.02, 0.018), "glow", 0.004, 1, loc=(0, -0.142, 0.148))]
    for k, (x, y, z, rx, ry, L) in enumerate([(-0.10, -0.08, 0.27, -40, -25, 0.2), (0.02, -0.11, 0.3, -50, 5, 0.2), (0.11, -0.06, 0.27, -35, 30, 0.2), (-0.12, 0.06, 0.22, 30, -45, 0.22),
                                             (0.12, 0.07, 0.22, 30, 45, 0.22), (0, 0.13, 0.26, 60, 0, 0.27), (-0.07, 0.15, 0.14, 100, -20, 0.27), (0.08, 0.15, 0.12, 105, 20, 0.27), (0, 0.17, 0.06, 130, 0, 0.32)]):
        head.append(lathe([(0.055, -0.03), (0.06, 0.03), (0.035, L * 0.6), (0.004, L)], "hair", 6, loc=(x, y, z), rot=(-rx, ry, 0)))
    P["head"] = head
    P["armL"], P["foreL"] = arm(1)
    P["armR"], P["foreR"] = arm(-1)
    P["legL"], P["shinL"] = leg(1)
    P["legR"], P["shinR"] = leg(-1)
    sk = []
    for a, w0, w1, L, fl in ((0, 0.22, 0.26, 0.6, 0.03), (58, 0.24, 0.40, 0.74, 0.14), (-58, 0.24, 0.40, 0.74, 0.14), (118, 0.24, 0.44, 0.82, 0.2), (-118, 0.24, 0.44, 0.82, 0.2), (180, 0.22, 0.42, 0.84, 0.22)):
        for o in cloth("crimson" if a == 0 else "ivory", "gold" if a == 0 else "crimson", w0, w1, L, 0.018, curve=0.02, flare=fl, folds=2):
            # panels are modelled facing -Y with flare toward -Y after negation
            sk.append(xf(xf(o, (0, -0.185, 0)), rot=(0, 0, a)))
    P["skirt"] = sk
    P["cape"] = [xf(o, rot=(0, 0, 180)) for o in cloth("crimson", "gold", 0.46, 0.86, 1.22, 0.02, rows=12, cols=12, curve=0.03, flare=0.3, folds=3, notch=0.12)]
    P["sword"] = sword()
    out = []
    for i, k in enumerate(RIG):
        out.append(group(k, P[k], (i % 7 * 1.6 - 5, -(i // 7) * 3.0, 0)))
    return out


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    if prev:
        for ob in o:  # assemble the figure
            p, k = Vector(), ob.name
            while k:
                p += Vector(RIG[k][1])
                k = RIG[k][0]
            ob.location = p
        o[-1].rotation_euler = (math.radians(100), 0, math.radians(-10))
        for x in range(1):
            preview("hero", o, prev, cam=(2.6, -5.2, 3.2), look=(-0.1, -0.2, 1.0), fov=30, res=(720, 720), spp=10)
    else:
        bake("hero", o, 1024, spp=10, emissive=True, draft=draft)
        js = {k: dict(parent=p, at=[x, z, -y]) for k, (p, (x, y, z)) in RIG.items()}
        json.dump(js, open(os.path.join(OUT, "hero.json"), "w"))
