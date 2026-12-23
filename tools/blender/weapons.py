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
    # the sun: a ring with rays, a burning heart
    sun = 0.150
    p.append(arc(0.088, 0.112, -0.021, 0.021, 0, 360, "gold", 28, 0, 0.005, loc=(0, 0, sun), rot=(90, 0, 0)))
    for k in range(-4, 5):
        a, long = math.radians(90 + k * 26), 0.080 if k % 2 == 0 else 0.046
        if k == 0:
            continue
        d, n = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
        q = [d * 0.106 + n * 0.017, d * (0.112 + long), d * 0.106 - n * 0.017]
        p.append(prism([(v.x, v.z + sun) for v in q][::-1], 0.026, "gold", 0.003, 1))
    p += [lathe([(0.001, -0.050), (0.030, -0.044), (0.047, -0.022), (0.050, 0.0), (0.047, 0.022), (0.030, 0.044), (0.001, 0.050)], "core", 12, loc=(0, 0, sun), rot=(90, 0, 0)),
          arc(0.046, 0.064, -0.040, 0.040, 0, 360, "gold", 20, 0.004, 0.004, loc=(0, 0, sun), rot=(90, 0, 0))]
    # wings: three feathers a side, longest on top
    p += both(lambda s: [plate([(0.080, 0.118), (0.180, 0.142), (0.268, 0.214), (0.338, 0.345), (0.300, 0.318), (0.215, 0.236), (0.130, 0.192), (0.085, 0.180)], s, 0.036, "gold", 0.006),
                         plate([(0.075, 0.082), (0.170, 0.092), (0.250, 0.140), (0.322, 0.246), (0.268, 0.204), (0.180, 0.150), (0.085, 0.130)], s, 0.046, "pale", 0.006),
                         plate([(0.050, 0.050), (0.140, 0.048), (0.215, 0.082), (0.276, 0.160), (0.220, 0.130), (0.150, 0.104), (0.070, 0.098)], s, 0.056, "gold", 0.006)])
    p.append(box((0.092, 0.070, 0.066), "gold", 0.012, 2, 1.12, loc=(0, 0, 0.026)))
    p += grip("crimson", 11, z1=0.05, band="gold")
    p += [lathe([(0.020, -0.352), (0.038, -0.344), (0.038, -0.332), (0.024, -0.320)], "gold", 10), lathe([(0.001, -0.440), (0.022, -0.428), (0.034, -0.398), (0.026, -0.366), (0.016, -0.350)], "core", 10)]
    for k in range(4):
        p.append(tube([(0.020, 0, -0.345), (0.041, 0, -0.392), (0.026, 0, -0.436), (0.002, 0, -0.452)], [0.007, 0.007, 0.006, 0.004], "gold", 5, subdiv=2))
        xf(p[-1], rot=(0, 0, 45 + 90 * k))
    return p


BLADES = {f"{k}-{r}": globals()[f"{k}_{r}"] for k in ("greatsword",) for r in ("common", "magic", "rare", "legendary")}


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


def icons(objs):
    """Each item alone on a clear square, laid corner to corner, filling about 85% of it."""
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
        # turned a little to show its thickness, broadened a little because a true sword is a thread at this size
        ob.matrix_world = Matrix.Rotation(math.radians(42), 4, "Y") @ Matrix.Rotation(math.radians(-24), 4, "Z") @ Matrix.Diagonal((1.45, 1.45, 1, 1))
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
        bake("weapons", objs, 1024, spp=10, emissive=True, margin=0.003, draft=draft)
