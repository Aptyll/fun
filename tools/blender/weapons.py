"""Blades by kind and rarity: public/models/weapons.glb, and one icon each in public/icons.

Rarity shows in the outline first: common is a plain bar, magic has one curve and one stone, rare is pierced and hooked,
legendary carries the rising sun. Dyed grips repeat the loot colour. Glow stays warm: blue is the teleporter, pink is enemies.
Every blade runs along +Z from the middle of the grip, edges facing X, point at 1.66, so any of them fits the hero's hands and trail.
Usage: weapons.py [--draft] [--preview=out.png] [--icons] [name ...]   (--icons draws icons only; names limit preview and icons)
"""
from kit import *
import kit

ICONS = os.path.join(ROOT, "public", "icons")
ICON = 192


def mats():
    metal = dict(cavity="#1c1826", wear=1.0, ao_dist=0.05)
    paint("iron", dark="#4a4a58", mid="#6f7082", light="#989aaa", edge="#c9ccd8", wear_r=0.012, bump=0.16, scale=3.2, streak=(1.5, 1, 0.3), rough=0.5, metal=0.5, pits=0.5, scratches=0.6, **metal)
    paint("black", dark="#1f1d26", mid="#33303b", light="#4b4750", edge="#8d8b98", wear_r=0.01, bump=0.3, scale=5, rough=0.7, metal=0.3, strokes=0.5, **metal)
    paint("steel", dark="#5d6880", mid="#8592ae", light="#b6c2dc", edge="#f4f7ff", wear_r=0.012, bump=0.05, scale=2.2, streak=(1.5, 1, 0.25), rough=0.3, metal=0.6, scratches=0.25, **metal)
    paint("pale", dark="#8b8ea6", mid="#bcc0d2", light="#e4e6f0", edge="#ffffff", wear_r=0.012, bump=0.04, scale=2.0, streak=(1.5, 1, 0.25), rough=0.26, metal=0.55, **metal)
    paint("bronze", dark="#82502f", mid="#96623a", light="#b9844e", edge="#f0cf98", cavity="#24121a", wear=0.9, wear_r=0.008, bump=0.08, ao_dist=0.05, scale=5, rough=0.4, metal=0.7)
    paint("gold", dark="#b47632", mid="#cb8e3a", light="#e8b858", edge="#fff3c0", cavity="#30141c", wear=0.9, wear_r=0.009, bump=0.04, ao_dist=0.05, scale=8, rough=0.33, metal=0.75)
    wrap = dict(cavity="#120a14", wear=0.7, wear_r=0.01, bump=0.15, ao_dist=0.06, scale=5, rough=0.75)
    paint("leather", dark="#33212a", mid="#573a38", light="#80594a", edge="#b8906e", **wrap)
    paint("blue", dark="#152a58", mid="#24478c", light="#4674c0", edge="#93b6ee", **wrap)
    paint("violet", dark="#331a5c", mid="#573092", light="#8455c4", edge="#c4a2f2", **wrap)
    paint("crimson", dark="#5c0f1e", mid="#a02232", light="#d24642", edge="#ff9d80", **wrap)
    paint("glow", dark="#ff7a20", mid="#ff9a38", light="#ffd080", emit="#ff7a1c", bump=0, wear=0)
    paint("core", dark="#ffb040", mid="#ffc860", light="#ffe8a8", emit="#ffb03a", bump=0, wear=0)


# ------------------------------------------------------------------ parts

def blade(rows, mat, soft=0.003):
    """Hexagonal section swept upward. rows: (z, left edge, right edge, half thickness, share of the width that is flat)."""
    bm, R = bmesh.new(), []
    for z, l, r, t, f in rows:
        m, h = (l + r) / 2, (r - l) / 2
        R.append([bm.verts.new((x, y, z)) for x, y in ((l, 0), (m - h * f, -t), (m + h * f, -t), (r, 0), (m + h * f, t), (m - h * f, t))])
    for a, b in zip(R, R[1:]):
        for k in range(6):
            bm.faces.new((a[k], a[(k + 1) % 6], b[(k + 1) % 6], b[k]))
    bm.faces.new(R[0][::-1])
    bm.faces.new(R[-1])
    ob = kit._finish(bm, "blade", mat, 0, 0, smooth=False)
    m = ob.modifiers.new("b", "BEVEL")
    m.width, m.segments, m.limit_method, m.angle_limit = soft, 1, "ANGLE", math.radians(12)
    return apply(ob)


def even(rows):
    """Rows for a blade that is the same on both sides: (z, half width, half thickness, flat share)."""
    return [(z, -w, w, t, f) for z, w, t, f in rows]


def both(f):
    """Builds a part for the right and the left side. f(s) gets +1 or -1."""
    return [o for s in (1, -1) for o in f(s)]


def plate(pts, s, depth, mat, bevel=0.006, y=0.0):
    """Extruded outline, given for the right side and mirrored for s = -1."""
    return prism([(s * x, z) for x, z in pts][::s], depth, mat, bevel, 2, loc=(0, y, 0))


def lozenge(z, w, h, depth, mat, x=0.0):
    return prism([(x, z + h), (x + w, z), (x, z - h), (x - w, z)], depth, mat, 0.004, 1)


def grip(mat, turns=11, z0=-0.33, z1=0.09, r=0.0205, band=None):
    p = [cyl(r, z1 - z0, "leather" if band else mat, 10, 0.003, loc=(0, 0, z0))]
    step = (z1 - z0 - 0.08) / turns
    for i in range(turns):
        m = band if band and i % 4 == 3 else mat
        p.append(lathe([(r, -0.004), (r + 0.0057, 0.0), (r + 0.0057, step * 0.34), (r, step * 0.5)], m, 10, loc=(0, 0, z0 + 0.04 + step * i), rot=(9, 0, 0)))
    return p


def sun(z, size=1.0, rays=range(-4, 5), skip=(0,)):
    """A gilt ring with rays around a burning heart. Rays are 26 degrees apart, counted from straight up."""
    c, flat = (0, 0, z), (90, 0, 0)
    k_ = lambda *v: [q * size for q in v]
    p = [arc(*k_(0.088, 0.112), -0.021, 0.021, 0, 360, "gold", 28, 0, 0.005, loc=c, rot=flat)]
    for k in rays:
        if k in skip:
            continue
        a, r, w, far = math.radians(90 + k * 26), *k_(0.106, 0.017, 0.192 if k % 2 == 0 else 0.158)
        d, n = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
        q = [d * r + n * w, d * far, d * r - n * w]
        p.append(prism([(v.x, v.z + z) for v in q][::-1], 0.026, "gold", 0.003, 1))
    p.append(lathe([(0.001, -0.050), (0.030 * size, -0.044), (0.047 * size, -0.022), (0.050 * size, 0.0), (0.047 * size, 0.022), (0.030 * size, 0.044), (0.001, 0.050)], "core", 12, loc=c, rot=flat))
    p.append(arc(*k_(0.046, 0.064), -0.040, 0.040, 0, 360, "gold", 20, 0.004, 0.004, loc=c, rot=flat))
    return p


def ember_pommel():
    """A coal in a gilt cage."""
    p = [lathe([(0.020, -0.352), (0.038, -0.344), (0.038, -0.332), (0.024, -0.320)], "gold", 10), lathe([(0.001, -0.440), (0.022, -0.428), (0.034, -0.398), (0.026, -0.366), (0.016, -0.350)], "core", 10)]
    for k in range(4):
        p.append(tube([(0.020, 0, -0.345), (0.041, 0, -0.392), (0.026, 0, -0.436), (0.002, 0, -0.452)], [0.007, 0.007, 0.006, 0.004], "gold", 5, subdiv=2))
        xf(p[-1], rot=(0, 0, 45 + 90 * k))
    return p


def edge(rows, mat, bevel_share=0.42, soft=0.003):
    """One-edged section: a thick back and a single cutting edge. rows: (z, back x, edge x, half thickness)."""
    bm, R = bmesh.new(), []
    for z, b, e, t in rows:
        m = e - (e - b) * bevel_share
        R.append([bm.verts.new((x, y, z)) for x, y in ((b, -t), (m, -t), (e, 0), (m, t), (b, t))])
    for a, c in zip(R, R[1:]):
        for k in range(5):
            bm.faces.new((a[k], a[(k + 1) % 5], c[(k + 1) % 5], c[k]))
    bm.faces.new(R[0][::-1])
    bm.faces.new(R[-1])
    ob = kit._finish(bm, "edge", mat, 0, 0, smooth=False)
    m = ob.modifiers.new("b", "BEVEL")
    m.width, m.segments, m.limit_method, m.angle_limit = soft, 1, "ANGLE", math.radians(12)
    return apply(ob)


def strip(zs, lo, hi, depth, mat, bevel=0.003):
    """Inlay between two curves x = lo(z) and x = hi(z)."""
    return prism([(lo(z), z) for z in reversed(zs)] + [(hi(z), z) for z in zs], depth, mat, bevel, 1)


def span(a, b, n):
    return [a + (b - a) * i / (n - 1) for i in range(n)]


# ------------------------------------------------------------------ greatswords

def greatsword_common():
    """A smith's plain work: one straight bar of iron, a bolted crosspiece, nicks along the edge."""
    p = [blade([(0.10, -0.056, 0.056, 0.020, 0.6), (0.52, -0.070, 0.070, 0.019, 0.5), (0.545, -0.063, 0.070, 0.019, 0.5), (0.565, -0.070, 0.070, 0.019, 0.5), (0.93, -0.070, 0.070, 0.018, 0.5), (0.950, -0.070, 0.060, 0.018, 0.5),
                (0.975, -0.070, 0.069, 0.018, 0.5), (1.20, -0.069, 0.069, 0.017, 0.5), (1.225, -0.060, 0.069, 0.017, 0.5), (1.245, -0.068, 0.068, 0.017, 0.5), (1.50, -0.066, 0.066, 0.015, 0.5), (1.66, -0.004, 0.004, 0.004, 0.4)], "iron")]
    p.append(prism([(-0.021, 0.10), (0.021, 0.10), (0.017, 1.12), (0, 1.17), (-0.017, 1.12)], 0.047, "black", 0.004))
    p.append(box((0.35, 0.052, 0.050), "black", 0.009, 2, loc=(0, 0, 0.075)))
    p.append(box((0.088, 0.074, 0.082), "iron", 0.010, 2, loc=(0, 0, 0.060)))
    for x in (-0.145, 0.145):
        p.append(box((0.040, 0.066, 0.066), "iron", 0.009, 2, loc=(x, 0, 0.067)))
    p += grip("leather", 9)
    p.append(lathe([(0.024, -0.405), (0.041, -0.392), (0.041, -0.352), (0.024, -0.335)], "iron", 6, 0.004))
    return p


def greatsword_magic():
    """Leaf-shaped steel on a swept bronze guard, with one amber stone and one lit groove."""
    p = [blade(even([(0.13, 0.050, 0.021, 0.6), (0.30, 0.052, 0.021, 0.55), (0.34, 0.066, 0.020, 0.5), (0.60, 0.068, 0.020, 0.45), (0.90, 0.084, 0.019, 0.42), (1.14, 0.101, 0.018, 0.42), (1.28, 0.102, 0.017, 0.42), (1.42, 0.083, 0.015, 0.4), (1.56, 0.044, 0.011, 0.35), (1.66, 0.003, 0.003, 0.3)]), "steel")]
    p.append(prism([(-0.013, 0.36), (0, 0.345), (0.013, 0.36), (0.010, 0.90), (0, 0.935), (-0.010, 0.90)], 0.046, "glow", 0.0025, 1))
    p += both(lambda s: [plate([(0, 0.055), (0.095, 0.062), (0.165, 0.100), (0.205, 0.175), (0.200, 0.262), (0.168, 0.186), (0.120, 0.136), (0.060, 0.128), (0, 0.140)], s, 0.046, "bronze", 0.009),
                         plate([(0.040, 0.300), (0.066, 0.312), (0.112, 0.372), (0.066, 0.352), (0.040, 0.345)], s, 0.036, "bronze", 0.005)])
    p += [box((0.112, 0.070, 0.110), "bronze", 0.014, 2, 0.88, loc=(0, 0, 0.055)), lozenge(0.112, 0.030, 0.044, 0.094, "core"), lozenge(0.112, 0.044, 0.060, 0.080, "bronze")]
    p += grip("blue", 11, band="bronze")
    p += [lathe([(0.014, -0.418), (0.036, -0.398), (0.043, -0.370), (0.030, -0.342), (0.024, -0.328)], "bronze", 8), lathe([(0.001, -0.430), (0.016, -0.421), (0.018, -0.408)], "core", 8)]
    return p


def greatsword_rare():
    """Pale steel pierced by a long window with lit stones hung in it; hooked shoulders and a two-tier guard."""
    p = both(lambda s: [blade([(z, *sorted((s * a, s * b)), t, 0.35) for z, a, b, t in ((0.36, 0.024, 0.098, 0.020), (0.44, 0.026, 0.092, 0.020), (0.70, 0.032, 0.090, 0.019), (0.96, 0.034, 0.100, 0.018), (1.08, 0.024, 0.108, 0.018), (1.15, 0.000, 0.112, 0.018), (1.27, 0.000, 0.114, 0.017), (1.33, 0.000, 0.090, 0.016), (1.37, 0.000, 0.099, 0.015), (1.53, 0.000, 0.050, 0.011), (1.66, 0.000, 0.002, 0.003))], "pale")])
    p.append(blade(even([(0.14, 0.058, 0.023, 0.6), (0.26, 0.060, 0.023, 0.55), (0.30, 0.085, 0.022, 0.5), (0.385, 0.099, 0.021, 0.45), (0.41, 0.040, 0.021, 0.4)]), "pale"))
    # stones hang in the window on a gilt thread
    p.append(prism([(-0.0065, 0.38), (0.0065, 0.38), (0.0065, 1.14), (-0.0065, 1.14)], 0.014, "gold", 0.002, 1))
    p += [lozenge(z, w, h, 0.044, "core") for z, w, h in ((0.53, 0.023, 0.062), (0.75, 0.026, 0.074), (0.97, 0.026, 0.062))]
    p.append(prism([(-0.012, 1.20), (0, 1.175), (0.012, 1.20), (0.005, 1.44), (0, 1.46), (-0.005, 1.44)], 0.040, "gold", 0.0025, 1))
    p += both(lambda s: [plate([(0.066, 0.296), (0.104, 0.306), (0.150, 0.350), (0.184, 0.440), (0.186, 0.520), (0.150, 0.446), (0.112, 0.408), (0.070, 0.400)], s, 0.030, "gold", 0.005),
                         plate([(0, 0.052), (0.110, 0.050), (0.200, 0.082), (0.262, 0.160), (0.268, 0.232), (0.222, 0.168), (0.150, 0.130), (0.060, 0.132), (0, 0.140)], s, 0.050, "gold", 0.009),
                         plate([(0.030, 0.056), (0.095, 0.040), (0.150, -0.012), (0.176, -0.070), (0.186, 0.000), (0.150, 0.056), (0.090, 0.085)], s, 0.038, "gold", 0.006),
                         plate([(0.046, 0.128), (0.110, 0.140), (0.160, 0.182), (0.184, 0.232), (0.128, 0.204), (0.046, 0.186)], s, 0.036, "pale", 0.005)])
    p += [box((0.126, 0.074, 0.130), "gold", 0.014, 2, 0.86, loc=(0, 0, 0.048)), lozenge(0.115, 0.033, 0.054, 0.100, "core"), lozenge(0.115, 0.048, 0.072, 0.084, "pale")]
    p += grip("violet", 11, band="gold")
    p += [lathe([(0.020, -0.372), (0.036, -0.360), (0.036, -0.345), (0.024, -0.328)], "gold", 10), lozenge(-0.410, 0.040, 0.052, 0.040, "gold"), lozenge(-0.410, 0.019, 0.028, 0.052, "core")]
    return p


def greatsword_legendary():
    """Dawn: flame-edged halves parted by a burning core, rising from a sun with spread wings."""
    flame = [(0.30, 0.076), (0.38, 0.104), (0.50, 0.146), (0.525, 0.104), (0.66, 0.100), (0.80, 0.150), (0.830, 0.106), (0.96, 0.106), (1.12, 0.160), (1.155, 0.112), (1.28, 0.104), (1.40, 0.084), (1.53, 0.046), (1.66, 0.002)]
    gap = [(0.30, 0.012), (0.45, 0.024), (0.80, 0.022), (1.15, 0.020), (1.36, 0.012), (1.46, 0.0), (1.70, 0.0)]

    def at(z):
        for (a, x), (b, y) in zip(gap, gap[1:]):
            if z <= b:
                return x + (y - x) * (z - a) / (b - a)
        return gap[-1][1]
    p = both(lambda s: [blade([(z, *sorted((s * at(z), s * w)), 0.023 - 0.009 * (z - 0.3) / 1.0 if z < 1.5 else (0.011 if z < 1.6 else 0.003), 0.36) for z, w in flame], "pale"),
                        # thin gilt lip along the split
                        plate([(at(z), z) for z in (0.36, 0.45, 0.8, 1.15, 1.36, 1.45)] + [(at(z) + g, z) for z, g in ((1.36, 0.009), (1.15, 0.011), (0.80, 0.012), (0.45, 0.013))], s, 0.050, "gold", 0.002)])
    p.append(prism([(-0.013, 0.30), (0.013, 0.30), (0.025, 0.45), (0.023, 0.80), (0.021, 1.15), (0.012, 1.36), (0, 1.46), (-0.012, 1.36), (-0.021, 1.15), (-0.023, 0.80), (-0.025, 0.45)], 0.022, "core", 0.004, 1))
    p.append(blade(even([(0.13, 0.060, 0.024, 0.6), (0.24, 0.066, 0.024, 0.55), (0.32, 0.082, 0.023, 0.5), (0.36, 0.040, 0.021, 0.4)]), "pale"))
    p += sun(0.150)
    # wings: three feathers a side, longest on top
    p += both(lambda s: [plate([(0.080, 0.118), (0.180, 0.142), (0.268, 0.214), (0.338, 0.345), (0.300, 0.318), (0.215, 0.236), (0.130, 0.192), (0.085, 0.180)], s, 0.036, "gold", 0.006),
                         plate([(0.075, 0.082), (0.170, 0.092), (0.250, 0.140), (0.322, 0.246), (0.268, 0.204), (0.180, 0.150), (0.085, 0.130)], s, 0.046, "pale", 0.006),
                         plate([(0.050, 0.050), (0.140, 0.048), (0.215, 0.082), (0.276, 0.160), (0.220, 0.130), (0.150, 0.104), (0.070, 0.098)], s, 0.056, "gold", 0.006)])
    p.append(box((0.092, 0.070, 0.066), "gold", 0.012, 2, 1.12, loc=(0, 0, 0.026)))
    p += grip("crimson", 11, z1=0.05, band="gold")
    return p + ember_pommel()


# ------------------------------------------------------------------ cleavers: broad, one edge, heavy towards the end

def cleaver_common():
    """A slab from the smith's yard: square end, a hole to hang it by, a back of black iron."""
    p = [edge([(0.13, -0.052, 0.050, 0.022), (0.27, -0.054, 0.056, 0.022), (0.34, -0.060, 0.138, 0.021), (0.70, -0.062, 0.150, 0.020), (0.72, -0.062, 0.139, 0.020), (0.745, -0.062, 0.151, 0.020), (1.08, -0.064, 0.160, 0.019), (1.10, -0.064, 0.146, 0.019), (1.13, -0.064, 0.161, 0.019), (1.52, -0.066, 0.170, 0.018), (1.66, -0.066, 0.092, 0.016)], "iron")]
    p.append(prism([(-0.074, 0.20), (-0.030, 0.20), (-0.034, 1.50), (-0.050, 1.60), (-0.078, 1.60)], 0.054, "black", 0.005))
    p += [cyl(0.013, 0.066, "iron", 8, 0.003, loc=(-0.054, 0.033, z), rot=(90, 0, 0)) for z in (0.34, 0.76, 1.18, 1.52)]
    p.append(arc(0.018, 0.034, -0.024, 0.024, 0, 360, "black", 12, 0, 0.003, loc=(0.040, 0, 1.52), rot=(90, 0, 0)))
    p += [box((0.250, 0.056, 0.050), "black", 0.009, 2, loc=(0.005, 0, 0.080)), box((0.092, 0.076, 0.080), "iron", 0.010, 2, loc=(0, 0, 0.066))]
    p += grip("leather", 9)
    p.append(arc(0.020, 0.042, -0.020, 0.020, 0, 360, "iron", 12, 0, 0.005, loc=(0, 0, -0.372), rot=(90, 0, 0)))
    return p


def cleaver_magic():
    """A swelling belly of bright steel under a bronze back that curls into a horn at the end."""
    belly = [(0.13, 0.050), (0.26, 0.052), (0.33, 0.092), (0.55, 0.116), (0.80, 0.150), (1.05, 0.190), (1.24, 0.206), (1.40, 0.186), (1.54, 0.118), (1.66, 0.006)]
    p = [edge([(z, -0.050 if z < 1.5 else -0.050 + (z - 1.5) * 0.28, w, 0.021 - 0.006 * z / 1.66) for z, w in belly], "steel")]
    p.append(prism([(-0.070, 0.22), (-0.026, 0.22), (-0.030, 1.26), (-0.048, 1.36), (-0.082, 1.45), (-0.140, 1.50), (-0.104, 1.40), (-0.080, 1.26)], 0.052, "bronze", 0.006))
    p.append(prism([(0.010, 0.44), (0.022, 0.42), (0.034, 0.44), (0.052, 0.90), (0.050, 0.98), (0.036, 0.92)], 0.046, "glow", 0.0025, 1))
    p += both(lambda s: [plate([(0, 0.060), (0.080, 0.062), (0.140, 0.088), (0.168, 0.140), (0.160, 0.202), (0.132, 0.150), (0.090, 0.130), (0, 0.140)], s, 0.050, "bronze", 0.009)])
    p += [box((0.112, 0.072, 0.110), "bronze", 0.014, 2, 0.88, loc=(0, 0, 0.055)), lozenge(0.112, 0.030, 0.044, 0.096, "core"), lozenge(0.112, 0.044, 0.060, 0.082, "bronze")]
    p += grip("blue", 11, band="bronze")
    p += [lathe([(0.020, -0.408), (0.044, -0.394), (0.048, -0.366), (0.030, -0.342), (0.024, -0.328)], "bronze", 6), lathe([(0.001, -0.424), (0.018, -0.416), (0.020, -0.402)], "core", 8)]
    return p


def cleaver_rare():
    """Three windows cut along the back, a stone in each, and gilt fangs behind them."""
    p = [edge([(0.36, 0.030, 0.150, 0.020), (0.70, 0.034, 0.172, 0.020), (0.76, 0.034, 0.158, 0.020), (0.80, 0.034, 0.182, 0.020), (1.14, 0.030, 0.200, 0.019), (1.20, 0.028, 0.182, 0.019), (1.24, 0.026, 0.204, 0.019), (1.33, 0.010, 0.188, 0.017)], "pale"),
         edge([(1.28, -0.076, 0.200, 0.018), (1.44, -0.080, 0.190, 0.017), (1.55, -0.066, 0.128, 0.015), (1.66, -0.046, -0.030, 0.008)], "pale"),
         edge([(0.13, -0.058, 0.056, 0.023), (0.27, -0.060, 0.060, 0.023), (0.33, -0.066, 0.130, 0.022), (0.42, -0.070, 0.150, 0.021)], "pale")]
    p.append(prism([(-0.074, 0.36), (-0.040, 0.36), (-0.044, 1.32), (-0.080, 1.32)], 0.044, "gold", 0.005))
    for z in (0.40, 0.70, 1.00, 1.30):  # bars between the windows
        p.append(prism([(-0.060, z - 0.022), (0.060, z - 0.010), (0.060, z + 0.026), (-0.060, z + 0.014)], 0.036, "pale", 0.004, 1))
    for z in (0.555, 0.855, 1.155):
        p += [lozenge(z, 0.024, 0.066, 0.046, "core", x=-0.004), prism([(-0.052, z - 0.008), (0.044, z - 0.008), (0.044, z + 0.008), (-0.052, z + 0.008)], 0.016, "gold", 0.002, 1)]
    for z in (0.52, 0.82, 1.12):
        p.append(prism([(-0.060, z), (-0.108, z + 0.050), (-0.150, z + 0.160), (-0.104, z + 0.118), (-0.060, z + 0.130)], 0.030, "gold", 0.005))
    p += both(lambda s: [plate([(0, 0.052), (0.100, 0.050), (0.180, 0.082), (0.226, 0.150), (0.222, 0.226), (0.186, 0.164), (0.130, 0.130), (0, 0.140)], s, 0.052, "gold", 0.009),
                         plate([(0.030, 0.056), (0.090, 0.040), (0.136, -0.010), (0.150, -0.066), (0.166, 0.000), (0.136, 0.056), (0.080, 0.085)], s, 0.038, "gold", 0.006)])
    p += [box((0.126, 0.078, 0.130), "gold", 0.014, 2, 0.86, loc=(0, 0, 0.048)), lozenge(0.115, 0.033, 0.054, 0.104, "core"), lozenge(0.115, 0.048, 0.072, 0.088, "pale")]
    p += grip("violet", 11, band="gold")
    p += [lathe([(0.020, -0.372), (0.036, -0.360), (0.036, -0.345), (0.024, -0.328)], "gold", 10), lozenge(-0.410, 0.040, 0.052, 0.044, "gold"), lozenge(-0.410, 0.019, 0.028, 0.056, "core")]
    return p


def cleaver_legendary():
    """One great wing: long feathers of pale steel fan out from a burning back, with the sun at the root."""
    p = []
    feathers = [(0.36, 0.190, 0.74), (0.56, 0.222, 0.98), (0.78, 0.246, 1.22), (1.00, 0.244, 1.44)]
    for i, (z, w, top) in enumerate(feathers):
        mid = (z + top) / 2
        p.append(edge([(z - 0.06, -0.040, 0.050, 0.019), (z + 0.04, -0.040, 0.110, 0.021), (mid, -0.040, w * 0.86, 0.020 - 0.001 * i), (top - 0.07, -0.030, w, 0.018), (top, 0.110, w - 0.004, 0.006)], "pale"))
        # gilt quill
        p.append(prism([(-0.046, z - 0.055), (-0.040, z - 0.080), (w * 0.62, mid + 0.075), (w * 0.84, top - 0.05), (w * 0.58, mid + 0.090)], 0.047, "gold", 0.002, 1))
    p.append(edge([(1.10, -0.044, 0.080, 0.019), (1.24, -0.046, 0.150, 0.018), (1.40, -0.044, 0.156, 0.016), (1.54, -0.030, 0.094, 0.013), (1.66, -0.004, 0.004, 0.004)], "pale"))
    p.append(edge([(0.13, -0.060, 0.060, 0.024), (0.24, -0.064, 0.064, 0.024), (0.36, -0.060, 0.090, 0.022)], "pale"))
    back = lambda z: -0.052 - 0.020 * math.sin((z - 0.3) / 1.1 * math.pi)
    p.append(strip(span(0.30, 1.42, 9), lambda z: back(z) - 0.030 * min(1, (1.46 - z) * 5), lambda z: back(z) + 0.032, 0.050, "gold", 0.005))
    p.append(strip(span(0.36, 1.34, 9), lambda z: back(z) - 0.012, lambda z: back(z) + 0.004, 0.062, "core", 0.002))
    for z in (0.62, 0.86, 1.10):  # sparks of gilt flame off the back
        p.append(prism([(back(z) - 0.022, z - 0.03), (back(z) - 0.074, z + 0.10), (back(z) - 0.022, z + 0.06)], 0.030, "gold", 0.004, 1))
    p += sun(0.150)
    p += both(lambda s: [plate([(0.080, 0.110), (0.170, 0.126), (0.244, 0.186), (0.292, 0.290), (0.226, 0.226), (0.140, 0.180), (0.085, 0.170)], s, 0.040, "gold", 0.006),
                         plate([(0.050, 0.050), (0.140, 0.052), (0.212, 0.094), (0.262, 0.176), (0.190, 0.130), (0.120, 0.106), (0.070, 0.098)], s, 0.054, "pale", 0.006)])
    p.append(box((0.092, 0.070, 0.066), "gold", 0.012, 2, 1.12, loc=(0, 0, 0.026)))
    return p + grip("crimson", 11, z1=0.05, band="gold") + ember_pommel()


# ------------------------------------------------------------------ longblades: slim and curved

def bow(z, deep=0.105):
    """How far the blade swings out from the straight line at height z; back to 0 at the point."""
    return deep * math.sin(math.pi * min(1, max(0, (z - 0.14) / 1.52))) ** 1.15


def curved(mat, back, front, z0=0.13, z1=1.66, n=13, t=0.017, deep=0.105):
    """back(k) and front(k) are widths either side of the curve, k from 0 at the guard to 1 at the point."""
    return edge([(z, bow(z, deep) - back((z - z0) / (z1 - z0)), bow(z, deep) + front((z - z0) / (z1 - z0)), t * (1 - 0.55 * (z - z0) / (z1 - z0))) for z in span(z0, z1, n)], mat, 0.5)


def taper(w, tip=0.72, end=0.002):
    return lambda k: w if k < tip else end + (w - end) * (1 - ((k - tip) / (1 - tip)) ** 1.7)


def root(w):
    """Solid steel between the guard and a divided blade, leaning into the curve and closing to a point."""
    return blade([(z, bow(z) - w * k, bow(z) + w * k, t, 0.5) for z, k, t in ((0.13, 1, 0.022), (0.24, 1.04, 0.022), (0.31, 0.95, 0.021), (0.38, 0.45, 0.019), (0.42, 0.05, 0.016))], "pale")


def longblade_common():
    """A long working blade with a plain collar and one short bar."""
    p = [curved("iron", taper(0.030), taper(0.040), n=15)]
    p.append(strip(span(0.16, 0.92, 7), lambda z: bow(z) - 0.034, lambda z: bow(z) - 0.012, 0.040, "black", 0.003))
    p += [box((0.200, 0.050, 0.036), "black", 0.008, 2, loc=(0, 0, 0.090)), box((0.074, 0.064, 0.074), "iron", 0.009, 2, loc=(0, 0, 0.070))]
    p += grip("leather", 9)
    p.append(lathe([(0.022, -0.392), (0.032, -0.382), (0.032, -0.350), (0.024, -0.335)], "iron", 8, 0.003))
    return p


def longblade_magic():
    """Bright steel with a lit groove and a bronze guard that turns up on one side and down on the other."""
    p = [curved("steel", taper(0.030), lambda k: taper(0.042, 0.80)(k) + 0.014 * math.sin(math.pi * k), n=17)]
    p.append(strip(span(0.36, 1.02, 7), lambda z: bow(z) - 0.012 - 0.004 * (z < 1.0), lambda z: bow(z) - 0.004 + 0.004 * (z < 1.0), 0.040, "glow", 0.002))
    for s in (1, -1):  # an S: the same arm turned half around
        p.append(prism([(s * x, 0.100 + s * (z - 0.100)) for x, z in ((0, 0.072), (0.090, 0.076), (0.150, 0.112), (0.172, 0.176), (0.150, 0.236), (0.140, 0.180), (0.112, 0.142), (0, 0.130))], 0.044, "bronze", 0.008))
    p += [box((0.084, 0.064, 0.100), "bronze", 0.012, 2, 0.9, loc=(0, 0, 0.055)), lozenge(0.106, 0.024, 0.038, 0.086, "core"), lozenge(0.106, 0.036, 0.052, 0.074, "bronze")]
    p += grip("blue", 11, band="bronze")
    p += [lathe([(0.012, -0.414), (0.030, -0.396), (0.034, -0.366), (0.024, -0.330)], "bronze", 8), lathe([(0.001, -0.424), (0.013, -0.417), (0.015, -0.404)], "core", 8)]
    return p


def longblade_rare():
    """Two slim blades run side by side with stones held between them, and meet in one point."""
    gap = lambda z: 0.020 * max(0.0, math.sin(math.pi * min(1, max(0, (z - 0.30) / 0.86)))) ** 0.6
    zs = span(0.26, 1.66, 17)
    out = lambda z: taper(0.056, 0.74)((z - 0.13) / 1.53) * min(1, 0.55 + (z - 0.26) * 4)
    p = [edge([(z, bow(z) + gap(z), bow(z) + out(z) + 0.004 + gap(z) * 0.6, 0.017 - 0.006 * z / 1.66) for z in zs], "pale", 0.6),
         edge([(z, bow(z) - gap(z), bow(z) - out(z) * 0.72 - gap(z) * 0.6, 0.017 - 0.006 * z / 1.66) for z in zs], "pale", 0.6)]
    p.append(root(0.046))
    p.append(strip(span(0.32, 1.12, 9), lambda z: bow(z) - 0.005, lambda z: bow(z) + 0.005, 0.012, "gold", 0.002))
    p += [lozenge(z, 0.018, 0.050, 0.042, "core", x=bow(z)) for z in (0.50, 0.72, 0.94)]
    # hooks along the back
    for z in (0.40, 0.62, 0.84):
        x = bow(z) - 0.034 - gap(z)
        p.append(prism([(x, z - 0.02), (x - 0.050, z + 0.050), (x - 0.062, z + 0.120), (x - 0.024, z + 0.070), (x + 0.012, z + 0.070)], 0.024, "gold", 0.004, 1))
    p += both(lambda s: [plate([(0, 0.060), (0.090, 0.052), (0.160, 0.078), (0.206, 0.144), (0.206, 0.226), (0.168, 0.158), (0.110, 0.122), (0, 0.134)], s, 0.044, "gold", 0.008),
                         plate([(0.030, 0.060), (0.080, 0.040), (0.112, -0.010), (0.118, -0.056), (0.136, 0.000), (0.112, 0.052), (0.070, 0.082)], s, 0.034, "gold", 0.005)])
    p += [box((0.096, 0.068, 0.116), "gold", 0.012, 2, 0.88, loc=(0, 0, 0.050)), lozenge(0.110, 0.027, 0.046, 0.090, "core"), lozenge(0.110, 0.040, 0.062, 0.076, "pale")]
    p += grip("violet", 11, band="gold")
    p += [lathe([(0.020, -0.366), (0.032, -0.356), (0.032, -0.342), (0.024, -0.328)], "gold", 10), lozenge(-0.404, 0.030, 0.050, 0.038, "gold"), lozenge(-0.404, 0.014, 0.026, 0.048, "core")]
    return p


def longblade_legendary():
    """A ray of the morning: a burning seam down a flame-edged curve, a small sun, and one tall wing guarding the hand."""
    lick = [(0.26, 0.034), (0.44, 0.052), (0.56, 0.086), (0.58, 0.052), (0.74, 0.056), (0.86, 0.092), (0.88, 0.054), (1.04, 0.056), (1.16, 0.090), (1.18, 0.052), (1.34, 0.044), (1.50, 0.026), (1.66, 0.002)]
    p = [edge([(z, bow(z) + 0.006 * (z < 1.5), bow(z) + w, 0.019 - 0.008 * z / 1.66) for z, w in lick], "pale", 0.6)]
    p.append(edge([(z, bow(z) - 0.012 * (z < 1.45), bow(z) - taper(0.040, 0.7)((z - 0.13) / 1.53), 0.019 - 0.008 * z / 1.66) for z in span(0.26, 1.66, 13)], "pale", 0.6))
    p.append(strip(span(0.30, 1.48, 13), lambda z: bow(z) - 0.013 * min(1, (1.50 - z) * 4), lambda z: bow(z) + 0.007 * min(1, (1.50 - z) * 4), 0.032, "core", 0.002))
    p.append(root(0.048))
    p += sun(0.140, 0.78)
    # tall wing on the back, short one under the edge
    p += [plate([(0.060, 0.120), (0.130, 0.140), (0.186, 0.214), (0.214, 0.350), (0.196, 0.470), (0.166, 0.340), (0.118, 0.236), (0.064, 0.180)], -1, 0.034, "gold", 0.006),
          plate([(0.056, 0.086), (0.140, 0.096), (0.214, 0.164), (0.256, 0.300), (0.212, 0.228), (0.140, 0.160), (0.064, 0.132)], -1, 0.042, "pale", 0.006),
          plate([(0.040, 0.050), (0.130, 0.050), (0.206, 0.096), (0.262, 0.190), (0.196, 0.144), (0.120, 0.106), (0.056, 0.096)], -1, 0.050, "gold", 0.006),
          plate([(0.056, 0.100), (0.130, 0.104), (0.190, 0.150), (0.222, 0.230), (0.160, 0.180), (0.064, 0.150)], 1, 0.036, "gold", 0.006),
          plate([(0.040, 0.052), (0.120, 0.054), (0.186, 0.096), (0.220, 0.150), (0.150, 0.118), (0.056, 0.098)], 1, 0.048, "pale", 0.006)]
    p.append(box((0.078, 0.064, 0.060), "gold", 0.011, 2, 1.1, loc=(0, 0, 0.026)))
    return p + grip("crimson", 11, z1=0.05, band="gold") + ember_pommel()


BLADES = {f"{k}-{r}": globals()[f"{k}_{r}"] for k in ("greatsword", "cleaver", "longblade") for r in ("common", "magic", "rare", "legendary")}


# ------------------------------------------------------------------ icons

def lit():
    """Shades the painted materials with their real roughness, metal and glow."""
    for name, mat in MATS.items():
        g = object.__new__(G)
        g.t, ns = mat.node_tree, mat.node_tree.nodes
        sp = g.n("ShaderNodeSeparateColor", {0: ns["R_orm"].outputs[0]})
        b = g.n("ShaderNodeBsdfPrincipled", {"Base Color": (0.1, 0.03, 0.01, 1) if name in ("glow", "core") else ns["R_color"].outputs[0], "Roughness": sp.outputs[1], "Metallic": g.m("MULTIPLY", sp.outputs[2], 0.6), "Emission Color": ns["R_emit"].outputs[0]})
        b.inputs["Emission Strength"].default_value = 0.9 if name in ("glow", "core") else 0
        g.put(ns["OUT"].inputs[0], b.outputs[0])


def slant(ob):
    """Corner to corner, turned to show its thickness, and broadened because a true sword is a thread at this size."""
    return Matrix.Rotation(math.radians(42), 4, "Y") @ Matrix.Rotation(math.radians(-24), 4, "Z") @ Matrix.Diagonal((1.45, 1.45, 1, 1))


def icons(objs, pose=slant):
    """Each item alone on a clear square, filling about 85% of it. `pose` turns an object towards the viewer."""
    import numpy as np
    from PIL import Image, ImageFilter
    os.makedirs(ICONS, exist_ok=True)
    lit()
    sc = bpy.context.scene
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    sc.collection.objects.link(cam)
    sc.camera = cam
    for rot, power, col, soft in (((50, 0, -38), 1.9, (1, 0.90, 0.76), 0.2), ((70, 0, 130), 1.3, (0.62, 0.66, 1.0), 0.4), ((15, 0, 60), 0.7, (1, 0.8, 0.6), 0.6)):
        s = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
        s.data.energy, s.data.color, s.data.angle = power, col, soft
        s.rotation_euler = [math.radians(a) for a in rot]
        sc.collection.objects.link(s)
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value, bg.inputs[1].default_value = (0.62, 0.58, 0.72, 1), 0.55
    big = ICON * 3
    sc.render.resolution_x = sc.render.resolution_y = big
    sc.render.film_transparent = True
    sc.cycles.samples, sc.cycles.use_denoising = 24, True
    sc.view_settings.view_transform = "Standard"
    for ob in objs:
        for o in objs:
            o.hide_render = o is not ob
        ob.matrix_world = pose(ob)
        bpy.context.view_layer.update()
        P = [ob.matrix_world @ v.co for v in ob.data.vertices]
        lo, hi = [min(p[i] for p in P) for i in (0, 2)], [max(p[i] for p in P) for i in (0, 2)]
        cam.location = ((lo[0] + hi[0]) / 2, -6, (lo[1] + hi[1]) / 2)
        cam.rotation_euler = (math.radians(90), 0, 0)
        cam.data.ortho_scale = max(hi[0] - lo[0], hi[1] - lo[1]) / 0.88
        path = os.path.join("/tmp", ob.name + ".png")
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
        im = Image.open(path).convert("RGBA")
        a = np.asarray(im).astype(np.float32) / 255
        # halo around lit parts, kept warm, so they read as light and not as orange paint
        hot = a[..., :3] * (np.clip((a[..., 0] - a[..., 2] - 0.50) * 4, 0, 1) * np.clip((a[..., 0] - 0.93) * 20, 0, 1) * a[..., 3])[..., None]
        halo = np.asarray(Image.fromarray((hot * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(big * 0.022))).astype(np.float32) / 255 * 1.2
        alpha = np.clip(a[..., 3] + halo.max(-1) * (1 - a[..., 3]), 0, 1)
        rgb = np.clip((a[..., :3] * a[..., 3:] + halo) / np.maximum(alpha, 1e-3)[..., None], 0, 1)
        out = Image.fromarray((np.dstack([rgb, alpha]) * 255).astype(np.uint8), "RGBA").resize((ICON, ICON), Image.LANCZOS)
        out.save(os.path.join(ICONS, ob.name + ".webp"), quality=88)
        os.remove(path)


if __name__ == "__main__":
    draft, prev = args()
    names = [a for a in sys.argv[1:] if not a.startswith("--")]
    reset()
    mats()
    objs = [group(n, f(), (3 * i, 0, 0)) for i, (n, f) in enumerate(BLADES.items()) if not names or n in names]
    for o in objs:
        o.data.validate()
        print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), "tris", flush=True)
    if prev:
        n = len(objs)
        for i, o in enumerate(objs):
            o.location = ((i - (n - 1) / 2) * 0.78, 0, 0.45)
        preview("weapons", objs, prev, cam=(0, -8, 2.6), look=(0, 0, 1.06), fov=5.7 * n + 1 if n > 1 else 17, res=(400 * n, 1100), spp=8)
    elif "--icons" in sys.argv:
        icons(objs)
    elif names:
        sys.exit("The atlas holds every blade: bake without names.")
    else:
        bake("weapons", objs, 1536, spp=10, emissive=True, margin=0.003, draft=draft)
