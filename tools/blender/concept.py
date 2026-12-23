"""Lit renders of the baked enemies (run enemies.py first) for concept sheets.

Usage: python concept.py OUTDIR view[,view] [enemy ...]    views: hero front side back, or lineup on its own
Every view writes NAME_VIEW.png (transparent) and NAME_VIEW_glow.png (emission only, used for bloom).
"""
import enemies
from kit import *

ART = os.path.join(ROOT, "art", "enemies")
BAKED = []
SIZE = {"rustling": 1.25, "scrapjaw": 2.0, "ruinbound": 3.25, "lampwright": 2.8}
LIGHTS = {  # where the magenta light spills from: position, watts
    "rustling": [((0, -0.95, 0.62), 5)],
    "scrapjaw": [((0, -1.05, 0.95), 22), ((0, -0.45, 2.45), 14)],
    "ruinbound": [((0, -0.62, 1.80), 40), ((-1.24, -0.55, 1.36), 8), ((1.3, -0.5, 1.13), 8)],
    "lampwright": [((-0.57, -0.75, 1.15), 14), ((0, -0.62, 2.2), 14), ((1.02, -0.72, 2.12), 12)],
}


def route(mode):
    """Shade every painted material with its real roughness, metal and glow, or with the glow alone."""
    for mat in MATS.values():
        t, ns = mat.node_tree, mat.node_tree.nodes
        g = object.__new__(G)
        g.t = t
        if "LIT" not in ns:
            sp = g.n("ShaderNodeSeparateColor", {0: ns["R_orm"].outputs[0]})
            b = g.n("ShaderNodeBsdfPrincipled", {"Base Color": ns["R_color"].outputs[0], "Roughness": sp.outputs[1], "Metallic": sp.outputs[2]})
            t.links.new(ns["BAKE_DIFF"].inputs["Normal"].links[0].from_socket, b.inputs["Normal"])
            b.name = "LIT"
            e = g.n("ShaderNodeEmission", {"Color": (0, 0, 0, 1)})
            e.name = "GLOW_ONLY"
        t.links.new(ns["LIT" if mode == "lit" else "GLOW_ONLY"].outputs[0], ns["OUT"].inputs[0])

    for mat in BAKED:
        t, ns = mat.node_tree, mat.node_tree.nodes
        b = next(n for n in ns if n.type == "BSDF_PRINCIPLED")
        out = next(n for n in ns if n.type == "OUTPUT_MATERIAL")
        if "GLOW_ONLY" not in ns:
            g = object.__new__(G)
            g.t = t
            src = b.inputs["Emission Color"].links
            em = src[0].from_socket if src else g.n("ShaderNodeRGB").outputs[0]
            if not src:
                em.default_value = (0, 0, 0, 1)
            # hot pale centre, saturated rim
            rgb = g.n("ShaderNodeSeparateColor", {0: em}).outputs
            on = g.m("MULTIPLY", g.rng(rgb[0], 0.2, 0.6), g.rng(rgb[1], 0.2, 0.05))  # pink only, not the hero's gold
            face = g.rng(g.n("ShaderNodeLayerWeight", {0: 0.35}).outputs["Facing"], 0.42, 0.0)
            g.put(b.inputs["Emission Color"], g.mix(g.m("MULTIPLY", on, face), em, (1.0, 0.42, 0.62, 1)))
            b.inputs["Emission Strength"].default_value = 1.35
            e = g.n("ShaderNodeEmission", {"Color": em})
            e.name = "GLOW_ONLY"
        t.links.new(b.outputs[0] if mode == "lit" else ns["GLOW_ONLY"].outputs[0], out.inputs[0])


def light(kind, at, energy, color, size=0.05, look=(0, 0, 1)):
    d = bpy.data.lights.new(kind, kind)
    d.energy, d.color = energy, color
    if kind == "SUN":
        d.angle = size
    elif kind == "AREA":
        d.size = size
    else:
        d.shadow_soft_size = size
    o = bpy.data.objects.new(kind, d)
    o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(o)
    return o


def smooth_edge(q):
    return max(0.0, min(1.0, (q - 0.68) / 0.3))


def stage(r, seed=2):
    """Island of paving broken out of the path, with leaf litter."""
    rnd = random.Random(seed)
    p, tops = [], []
    y = -r
    while y < r - 0.2:
        d = rnd.uniform(0.42, 0.62)
        x = -r - rnd.uniform(0, 0.5)
        while x < r:
            w = rnd.uniform(0.5, 1.05)
            q = math.hypot(x + w / 2, y + d / 2)
            if q < r:
                edge = smooth_edge(q / r)
                h = 0.16 + min(0.9, (1 - q / r) * r * 0.45) + rnd.uniform(0, 0.18)
                top = rnd.uniform(-0.035, 0.0) - edge * rnd.uniform(0.02, 0.28)
                p.append(chisel((w - 0.035, d - 0.035, h), "paving", rnd.randrange(9999), 5, (0.88, 0.97), 0.022, loc=(x + w / 2, y + d / 2, top - h), rot=(rnd.uniform(-1, 1) * (1 + 5 * edge), rnd.uniform(-1, 1) * (1 + 5 * edge), rnd.uniform(-1, 1))))
                tops.append((x, y, w, d, top))
            x += w
        y += d
    for k in range(int(13 * r * r)):
        x, y, w, d, top = rnd.choice(tops)
        L = rnd.uniform(0.07, 0.12)
        lf = enemies.leaf(L, L * 0.7, rnd.choice(["leafA", "leafB", "leafC"]), rnd.uniform(0.0, 0.25))
        p.append(xf(lf, (x + w * rnd.uniform(0.2, 0.8), y + d * rnd.uniform(0.2, 0.8), top + 0.012), (rnd.uniform(84, 94), 0, rnd.uniform(0, 360))))
    return group("stage", p)


def camera(at, look, fov=None, ortho=None):
    c = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    bpy.context.collection.objects.link(c)
    c.location = at
    c.rotation_euler = (Vector(look) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    if ortho:
        c.data.type, c.data.ortho_scale = "ORTHO", ortho
    else:
        c.data.angle = math.radians(fov)
    bpy.context.scene.camera = c


def render(path, res, spp, no_glow=()):
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.compression = 15
    sc.view_settings.view_transform = "Standard"
    for mode, n, sfx in (("lit", spp, ""), ("glow", 4, "_glow")):
        route(mode)
        for o in no_glow:
            o.hide_render = mode == "glow"
        sc.cycles.samples, sc.cycles.use_denoising = n, mode == "lit"
        sc.render.filepath = path + sfx + ".png"
        bpy.ops.render.render(write_still=True)


def world():
    sc = bpy.context.scene
    sc.cycles.max_bounces = 4
    w = sc.world
    if w.node_tree is None:
        w.use_nodes = True
    g = G(w)
    nz = g.n("ShaderNodeSeparateXYZ", {0: g.n("ShaderNodeTexCoord").outputs["Generated"]}).outputs[2]
    col = g.mix(g.rng(nz, -0.35, 0.45), (0.30, 0.12, 0.09, 1), (0.40, 0.36, 0.66, 1))
    g.put(g.n("ShaderNodeOutputWorld").inputs[0], g.n("ShaderNodeBackground", {0: col, 1: 0.85}).outputs[0])


def key_rig(s=1.0):
    light("SUN", (-5, -5.0, 7.5), 4.5, (1.0, 0.86, 0.68), 0.04)
    light("AREA", (4.2 * s, 4.0 * s, 3.4 * s), 480 * s * s, (0.55, 0.42, 1.0), 2.5 * s)
    light("AREA", (-4.0 * s, 3.4 * s, 1.6 * s), 120 * s * s, (1.0, 0.5, 0.28), 2.0 * s)


def spill(name, at=(0, 0, 0)):
    for p, w in LIGHTS[name]:
        light("POINT", Vector(p) + Vector(at), w * 0.4, (1.0, 0.10, 0.45), 0.08)


def one(name, view, out, spp=48, res=None):
    reset()
    BAKED.clear()
    enemies.mats()
    ob = enemy(name)
    h = SIZE[name]
    world()
    key_rig(max(1, h / 2))
    if view == "hero":
        spill(name)
        k = 0.6 if name == "rustling" else 1.0
        stage({"rustling": 1.75, "scrapjaw": 1.75, "ruinbound": 2.15, "lampwright": 1.35}[name]).scale = (k,) * 3
        ob.rotation_euler.z = math.radians({"rustling": -28, "scrapjaw": -26, "ruinbound": 20, "lampwright": -16}[name])
        d = h * 3.3 + {"rustling": 2.1, "scrapjaw": 3.0}.get(name, 1.6)
        look = Vector((0, 0, h * (0.30 if name == "rustling" else 0.38 if name == "scrapjaw" else 0.43)))
        camera(look + Vector((0, -math.cos(math.radians(17)), math.sin(math.radians(17)))) * d, look, fov=27)
        render(f"{out}/{name}_hero", res or (1400, 1400), spp)
    else:
        a = {"front": 0, "side": 90, "back": 180}[view]
        ob.rotation_euler.z = math.radians(a)
        look = Vector((0, 0, h * 0.5 - 0.05))
        camera(look + Vector((0, -9.95, 1.2)), look, ortho=h * (1.7 if name == "rustling" else 1.32))
        render(f"{out}/{name}_{view}", res or (640, 640), spp // 2)


def figure(path):
    """Load a baked model as one object."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    parts = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    for o in parts:
        o.rotation_mode = "XYZ"
        o.parent, o.matrix_basis = None, Matrix()  # baking spaces models apart; their geometry is already at the origin
    ob = group("figure", parts)
    for m in ob.data.materials:
        if m not in BAKED:
            BAKED.append(m)
    return ob


def enemy(name):
    return figure(os.path.join(ART, f"enemy_{name}.glb"))


def hero(at, turn):
    """The player as the game poses it, for scale. Run tools/pose.mjs first."""
    ob = figure(os.path.join(ROOT, "shots", "hero-posed.glb"))
    ob.location, ob.rotation_euler.z = at, math.radians(turn)
    return [ob]


def lineup(out, spp, res):
    reset()
    BAKED.clear()
    enemies.mats()
    world()
    light("SUN", (-5, -5.0, 7.5), 4.5, (1.0, 0.86, 0.68), 0.04)
    light("AREA", (5, 6, 6), 1500, (0.55, 0.42, 1.0), 6, look=(0, 0, 1))
    light("AREA", (-7, 5, 3), 500, (1.0, 0.5, 0.28), 4, look=(-2, 0, 1))
    for n, x, y, a in (("rustling", -4.75, -0.5, 24), ("lampwright", -2.55, 0.35, 12), ("scrapjaw", 1.95, -0.1, -8), ("ruinbound", 5.75, 0.55, -10)):
        ob = enemy(n)
        ob.location = (x, y, 0)
        ob.rotation_euler.z = math.radians(a)
        r = Matrix.Rotation(math.radians(a), 4, "Z")
        for p, w in LIGHTS[n]:
            light("POINT", r @ Vector(p) + Vector((x, y, 0)), w * 0.4, (1.0, 0.10, 0.45), 0.08)
    st = stage(8.0, 5)
    st.scale.y = 0.30
    hs = hero((-0.35, -0.35, 0), -14)
    look = Vector((0.55, 0, 1.2))
    camera(look + Vector((0, -math.cos(math.radians(13)), math.sin(math.radians(13)))) * 19, look, fov=42)
    render(f"{out}/lineup", res, spp, hs)


if __name__ == "__main__":
    out, views, names = sys.argv[1], sys.argv[2].split(","), [a for a in sys.argv[3:] if a in enemies.ALL] or list(enemies.ALL)
    draft = "--draft" in sys.argv
    os.makedirs(out, exist_ok=True)
    if views == ["lineup"]:
        lineup(out, 10 if draft else 24, (1200, 560) if draft else (2400, 1120))
        names = []
    for n in names:
        for v in views:
            one(n, v, out, 12 if draft else 24, (800, 800) if draft else None)
