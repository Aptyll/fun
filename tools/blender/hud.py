"""The frame of the on-screen display: public/hud/frame.webp. Two brass rings for the orbs, a rail of ability places, the
groove for experience and the seat of the level number. What moves is drawn over it by src/ui/hud.ts.

One unit is 100 CSS pixels of the display at full size; LAYOUT holds the same numbers as `L` in src/ui/hud.ts, in pixels from the top left.
Usage: hud.py [--draft]
"""
from sculpt import *
import weapons as W

LAYOUT = dict(w=820, h=184, orb=(132, 104, 52), slots=(218, 57, 54, 9, 14), xp=(212, 608, 141, 9), level=(410, 145, 19))
Wd, Hg = LAYOUT["w"], LAYOUT["h"]
SCALE = 3  # pixels kept for each CSS pixel; screens draw it at 1 to 2.8


def at(x, y, d=0.0):
    """Pixel position to a point on the wall that faces the viewer; `d` comes closer."""
    return ((x - Wd / 2) / 100, -d, (Hg / 2 - y) / 100)


def mats():
    W.mats()
    metal = dict(cavity="#1a0f16", ao_dist=0.12, wear=1.0)
    paint("brass", dark="#7a4a26", mid="#a06a34", light="#cf9848", edge="#ffe6a8", wear_r=0.016, bump=0.10, scale=3.4, rough=0.36, metal=0.75, scratches=0.35, pits=0.3, **metal)
    paint("rail", dark="#2b2029", mid="#43323a", light="#5c454a", edge="#a88878", wear_r=0.018, bump=0.22, scale=3, rough=0.6, metal=0.35, strokes=0.6, scratches=0.4, **metal)
    paint("well", dark="#120b12", mid="#1b1119", light="#281a22", edge="#3a2830", wear_r=0.01, bump=0.12, scale=4, rough=0.8, cavity="#080508", ao_dist=0.2, wear=0.3)
    leaf = dict(cavity="#4a1016", wear=0.9, wear_r=0.014, bump=0.10, ao_dist=0.10, scale=3.5, rough=0.55)
    paint("leafred", dark="#8e2417", mid="#c23d1c", light="#e0602a", edge="#ffb45e", **leaf)
    paint("leaforange", dark="#b34a18", mid="#dc701f", light="#f0963a", edge="#ffd98a", **leaf)
    paint("leafgold", dark="#b87a22", mid="#dca038", light="#f2c45a", edge="#fff0b0", **leaf)
    paint("bark", dark="#2c1a1c", mid="#4a2e28", light="#6b4636", edge="#a87850", cavity="#120a10", wear=0.8, wear_r=0.012, bump=0.4, ao_dist=0.08, scale=5, rough=0.85, strokes=0.6)


def frame(x0, y0, x1, y1, t, depth, mat, cut=0.0, z=0.0, bevel=0.018):
    """A four-sided moulding around an opening, with its corners cut by `cut` pixels."""
    def ring(g, c):
        a, b, p, q = x0 - g, y0 - g, x1 + g, y1 + g
        return [(a + c, b), (p - c, b), (p, b + c), (p, q - c), (p - c, q), (a + c, q), (a, q - c), (a, b + c)]
    bm = bmesh.new()
    rows = [[bm.verts.new(at(x, y, d)) for x, y in ring(g, c)] for g, c, d in ((0, max(0.6, cut * 0.5), z), (t, max(0.8, cut), z), (t, max(0.8, cut), z + depth * 0.7), (t * 0.55, max(0.7, cut * 0.8), z + depth), (0, max(0.6, cut * 0.5), z + depth * 0.55))]
    for a, b in zip(rows, rows[1:] + rows[:1]):
        for k in range(8):
            bm.faces.new((a[k], a[(k + 1) % 8], b[(k + 1) % 8], b[k]))
    return kit._finish(bm, "frame", mat, bevel, 2)


def slab(pts, depth, mat, z=0.0, bevel=0.03):
    return prism([(at(x, y)[0], at(x, y)[2]) for x, y in pts], depth, mat, bevel, 3, loc=(0, -z - depth / 2, 0))


def round_(cx, cy, r0, r1, depth, mat, z=0.0, inset=0.03, bevel=0.02, seg=72, a0=0, a1=360):
    return arc(r0 / 100, r1 / 100, 0, depth, a0, a1, mat, seg=seg, inset=inset, bevel=bevel, loc=at(cx, cy, z), rot=(90, 0, 0))


def cog(cx, cy, r, teeth, depth, mat, z=0.0, turn=0.0):
    pts = []
    for k in range(teeth):
        for f, g in ((-0.30, 0.90), (-0.19, 1.0), (0.19, 1.0), (0.30, 0.90)):
            a = TAU * (k + f) / teeth + turn
            pts.append((cx + math.cos(a) * r * g, cy + math.sin(a) * r * g))
    return slab(pts, depth, mat, z, 0.016)


def cogring(cx, cy, r, hole, teeth, depth, mat, z=0.0):
    """A cog with a round opening."""
    bm, n = bmesh.new(), teeth * 6
    rows = []
    for k in range(n):
        a = TAU * k / n
        g = r if k % 6 in (1, 2, 3) else r * 0.91
        rows.append([bm.verts.new(at(cx + math.cos(a) * q, cy + math.sin(a) * q, d)) for q, d in ((hole, z), (g, z), (g, z + depth), (hole, z + depth))])
    for a, b in zip(rows, rows[1:] + rows[:1]):
        for k in range(4):
            bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
    return kit._finish(bm, "cogring", mat, 0.012, 2)


def rivet(x, y, r=3.2, z=0.0, mat="brass"):
    return xf(lathe([(r / 100, 0), (r / 100 * 0.92, r / 100 * 0.45), (r / 100 * 0.5, r / 100 * 0.8), (0.0005, r / 100 * 0.9)], mat, 14), at(x, y, z), (90, 0, 0))


def leaf(x, y, size, turn, mat, z=0.2, tip=0.0, seed=0):
    """A maple leaf: five lobes, each folded along its vein. `turn` is where it points, in degrees clockwise from up."""
    rnd = random.Random(seed)
    lobes = [(-118, 0.52), (-58, 0.86), (0, 1.0), (58, 0.86), (118, 0.52)]
    bm = bmesh.new()
    P = lambda a, r, d: bm.verts.new((math.sin(math.radians(a)) * r, -d, math.cos(math.radians(a)) * r))
    mid = P(0, 0, 0.10)
    ring = [P(180, 0.16, 0.0)]
    for i, (a, l) in enumerate(lobes):
        l *= rnd.uniform(0.92, 1.06)
        droop = rnd.uniform(-0.02, 0.10)
        ring += [P(a - 21, l * 0.56, -0.05), P(a - 14, l * 0.76, -0.03 - droop * 0.5), (P(a, l * 0.6, 0.10), P(a, l, -droop)), P(a + 14, l * 0.76, -0.03 - droop * 0.5), P(a + 21, l * 0.56, -0.05)]
        if i < 4:
            ring.append(P((a + lobes[i + 1][0]) / 2, 0.36, -0.09))
    prev = None
    tri = []
    for v in ring + [ring[0]]:
        if isinstance(v, tuple):
            vein, end = v
            tri += [(mid, prev[1], vein), (prev[1], end, vein)] if prev else []
            prev = ("vein", vein, end)
            continue
        if prev:
            if prev[0] == "vein":
                tri += [(mid, prev[1], v), (prev[1], prev[2], v)]
            else:
                tri.append((mid, prev[1], v))
        prev = ("rim", v)
    for t in tri:
        bm.faces.new(t)
    bm.normal_update()
    for f in bm.faces:
        if f.normal.y > 0:
            f.normal_flip()
    ob = kit._finish(bm, "leaf", mat, 0, 0, smooth=False)
    m = ob.modifiers.new("s", "SOLIDIFY")
    m.thickness, m.offset = 0.05, 0
    m = ob.modifiers.new("b", "BEVEL")
    m.width, m.segments, m.limit_method, m.angle_limit = 0.018, 2, "ANGLE", math.radians(20)
    apply(ob)
    stem = tube([(0, -0.05, 0.02), (0.02, -0.02, -0.25), (0.08, 0.03, -0.48)], [0.035, 0.028, 0.02], mat, 6, subdiv=2)
    out = [xf(o, at(x, y, z), (tip, turn, 0), size / 100) for o in (ob, stem)]
    return out


def side(m):
    """One end: the ring with its cog behind it, and the branch around it. `m` mirrors: -1 left, 1 right."""
    cx, cy, r = LAYOUT["orb"]
    X = lambda x: x if m < 0 else Wd - x
    c = X(cx)
    p = [cogring(c, cy, r + 19, r + 6, 20, 0.10, "iron", -0.14), round_(c, cy, r, r + 14, 0.14, "rail", -0.06, 0.02),
         round_(c, cy, r - 1, r + 5, 0.24, "brass", 0.0, 0.022, 0.018), round_(c, cy, r + 10, r + 15, 0.13, "brass", 0.02, 0.016, 0.012)]
    for k in range(12):
        a = TAU * (k + 0.5) / 12
        p.append(rivet(c + math.cos(a) * (r + 7.6), cy + math.sin(a) * (r + 7.6), 2.1, 0.08))
    # claws that hold the glass
    for a in (45, 135, 225, 315):
        b = math.radians(a)
        q = [xf(prism([(-0.075, 0), (0.075, 0), (0.055, 0.17), (0, 0.25), (-0.055, 0.17)], 0.10, "brass", 0.018, 3), (0, 0, 0))]
        for o in q:
            p.append(xf(o, at(c + math.cos(b) * (r + 12), cy + math.sin(b) * (r + 12), 0.26), (0, 90 + a + 180, 0)))
    # a branch grows around the outside
    def pt(deg, rad, d):
        a = math.radians(deg)
        return at(X(cx + math.cos(a) * rad), cy + math.sin(a) * rad, d)
    p.append(tube([pt(82, r + 27, 0.10), pt(108, r + 23, 0.22), pt(140, r + 24, 0.20), pt(172, r + 20, 0.24), pt(205, r + 23, 0.18), pt(236, r + 19, 0.2), pt(262, r + 24, 0.1), pt(276, r + 30, 0.04)],
                  [0.03, 0.055, 0.07, 0.066, 0.055, 0.045, 0.03, 0.012], "bark", 9, ridges=4, ridge=0.12, twist=0.3, wobble=0.35, seed=3))
    p.append(tube([pt(150, r + 24, 0.18), pt(158, r + 38, 0.2), pt(170, r + 50, 0.16)], [0.045, 0.03, 0.012], "bark", 7, wobble=0.3, seed=5))
    p.append(tube([pt(205, r + 22, 0.18), pt(212, r + 38, 0.2), pt(214, r + 52, 0.12)], [0.04, 0.026, 0.01], "bark", 7, wobble=0.3, seed=7))
    #          degrees, distance, size, turn, colour, closeness
    for k, (deg, rad, s, turn, mat, d) in enumerate((
            (172, 45, 30, -96, "leafred", 0.10), (197, 41, 33, -62, "leaforange", 0.24), (150, 42, 31, -128, "leaforange", 0.22), (221, 40, 29, -34, "leafred", 0.18),
            (127, 38, 27, -158, "leafgold", 0.16), (243, 32, 24, -8, "leafgold", 0.26), (183, 27, 20, -84, "leafgold", 0.40), (106, 34, 20, -186, "leafred", 0.2), (264, 31, 17, 22, "leaforange", 0.14))):
        a = math.radians(deg)
        p += leaf(X(cx + math.cos(a) * (r + rad - 8)), cy + math.sin(a) * (r + rad - 8), s, turn * -m, mat, d, (-14, 12, -8)[k % 3], seed=k + (20 if m > 0 else 0))
    return p


def rail():
    sx, sy, s, gap, wide = LAYOUT["slots"]
    x0, x1, xy, xh = LAYOUT["xp"]
    lx, ly, lr = LAYOUT["level"]
    a, b = 189, Wd - 189
    top, low = sy - 11, xy + xh + 9
    p = [slab([(a, top + 6), (a + 30, top), (b - 30, top), (b, top + 6), (b, low - 5), (b - 34, low), (a + 34, low), (a, low - 5)], 0.10, "rail", -0.18, 0.03)]
    # rolled edges above and below, thicker towards the middle
    p.append(tube([at(a + 6, top + 3, -0.05), at(a + 34, top - 1, -0.03), at(Wd / 2, top - 1, -0.03), at(b - 34, top - 1, -0.03), at(b - 6, top + 3, -0.05)], 0.035, "brass", 10, subdiv=4))
    p.append(tube([at(a + 6, low - 3, -0.05), at(a + 36, low, -0.03), at(Wd / 2, low, -0.03), at(b - 36, low, -0.03), at(b - 6, low - 3, -0.05)], 0.035, "brass", 10, subdiv=4))
    x = sx
    for k in range(6):
        if k == 5:
            x += wide
        p += [slab([(x, sy), (x + s, sy), (x + s, sy + s), (x, sy + s)], 0.03, "well", -0.09, 0.0), frame(x, sy, x + s, sy + s, 4.6, 0.12, "brass", 7, -0.05)]
        x += s + gap
    # the groove for experience
    p += [slab([(x0, xy), (x1, xy), (x1, xy + xh), (x0, xy + xh)], 0.03, "well", -0.09, 0.0), frame(x0, xy, x1, xy + xh, 3.2, 0.09, "brass", 3, -0.05, 0.012)]
    # the seat of the level number, held by two leaves
    p += leaf(lx - 21, ly + 4, 19, -78, "leaforange", 0.0, -10, 41) + leaf(lx + 21, ly + 4, 19, 78, "leafred", 0.0, 10, 42)
    p += [cog(lx, ly, lr + 7, 14, 0.10, "iron", 0.0, 0.1), round_(lx, ly, 0.5, lr, 0.05, "well", 0.06, 0.0, 0.0), round_(lx, ly, lr - 2, lr + 4, 0.18, "brass", 0.06, 0.02, 0.016)]
    for x, y in ((a + 40, top + 9), (b - 40, top + 9), (a + 40, low - 9), (b - 40, low - 9)):
        p.append(rivet(x, y, 2.6, -0.08))
    return p


def render(path, draft):
    from PIL import Image
    W.lit()
    sc = bpy.context.scene
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type, cam.data.ortho_scale = "ORTHO", Wd / 100
    cam.location, cam.rotation_euler = (0, -8, 0), (math.radians(90), 0, 0)
    sc.collection.objects.link(cam)
    sc.camera = cam
    # warm sun from the upper left, as in the world, and a cool rim from below right
    for rot, power, col, soft in (((38, 0, -34), 2.9, (1, 0.88, 0.70), 0.25), ((112, 0, 40), 1.1, (0.66, 0.60, 1.0), 0.5), ((75, 0, 0), 0.5, (1, 0.8, 0.62), 0.8)):
        s = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
        s.data.energy, s.data.color, s.data.angle = power, col, soft
        s.rotation_euler = [math.radians(a) for a in rot]
        sc.collection.objects.link(s)
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value, bg.inputs[1].default_value = (0.60, 0.52, 0.66, 1), 0.5
    k = 1.5 if draft else SCALE
    sc.render.resolution_x, sc.render.resolution_y = int(Wd * k), int(Hg * k)
    sc.render.film_transparent = True
    sc.cycles.samples, sc.cycles.use_denoising = (12 if draft else 32), True
    sc.view_settings.view_transform = "Standard"
    png = f"/tmp/{os.path.basename(path)}.png"
    sc.render.filepath = png
    bpy.ops.render.render(write_still=True)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    Image.open(png).convert("RGBA").save(path, quality=88, method=6)


if __name__ == "__main__":
    draft, _ = args()
    reset()
    mats()
    side(-1), side(1), rail()
    render("/tmp/hud-draft.webp" if draft else os.path.join(ROOT, "public", "hud", "frame.webp"), draft)
