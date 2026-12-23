"""Concept pictures of the jointed enemies, rendered from the exported game models (bake them first).

Usage: python sheets.py OUTDIR [name ...] [--draft]     writes NAME_key.png, NAME_act.png and their _glow.png passes
       python sheets.py OUTDIR lineup                   all eight beside the hero (run tools/pose.mjs first)
"""
import concept
import kit
from concept import camera, key_rig, light, render, world
from kit import *

DIR = os.path.join(ROOT, "public", "models", "enemies")
GROUND = {
    "frost": dict(dark="#a8b8dc", mid="#dce6fa", light="#ffffff", cavity="#6878b4"),
    "moon": dict(dark="#4c5c84", mid="#7084ac", light="#a0b4d0", edge="#c8dcec", cavity="#2c3460", top="#6c9c84"),
    "reach": dict(dark="#c88a4c", mid="#eabc74", light="#ffe0a0", edge="#fff0c4", cavity="#8c5440"),
    "glass": dict(dark="#5c5484", mid="#8478b0", light="#b4a8dc", edge="#dcd4fa", cavity="#342c5c"),
}
# ground, height, turn, test pose for the second picture ("spare": show only the alternative body)
FOES = {
    "drumlin": ("frost", 1.15, 32, {"spare": ["ball"], "ball": (-35, 0, 20)}),
    "floeguard": ("frost", 2.5, 14, {"body": (10, 0, -14), "head": (-6, 0, 16), "jaw": (18, 0, 0), "arm_r": (-150, 0, 14), "hand_r": (-20, 0, 0), "arm_l": (6, 0, 24), "leg_l": (-24, 0, 0), "shin_l": (24, 0, 0), "leg_r": (20, 0, 0)}),
    "padcroak": ("moon", 1.35, 30, {"head": (-28, 0, 0), "jaw": (16, 0, 0), "with": ["tongue", "tongue_tip"], "scale": {"tongue": 1.15}, "shift": {"tongue_tip": (0, -1.12, 0)}, "arm_l": (-8, 0, 0)}),
    "nightbloom": ("moon", 1.8, 18, "shut"),
    "dunedelver": ("reach", 1.35, 30, {"body": (-34, 0, 0), "head": (22, 0, -10), "jaw": (22, 0, 0), "arm_l": (-70, 0, 0), "hand_l": (-20, 0, 0), "arm_r": (-62, 0, 0), "hand_r": (-28, 0, 0), "scarf": (24, 0, 14), "drop": -0.12}),
    "galewing": ("reach", 2.0, 34, {"body": (-22, 0, 0), "head": (20, 0, 0), "jaw": (22, 0, 0), "wing_l": (0, -28, 0), "wing_r": (0, 28, 0), "wingtip_l": (0, -22, 0), "wingtip_r": (0, 22, 0), "tail_1": (-16, 0, 0), "foot_l": (-40, 0, 0), "foot_r": (-40, 0, 0)}),
    "prismsnail": ("glass", 1.85, 48, {"neck": (10, 0, 12), "head": (-12, 0, 8), "stalk_l": (14, 0, -14), "stalk_r": (-14, 0, 10), "prism": (4, 0, 10), "beam": True}),
    "geodling": ("glass", 1.5, 24, {"half_l": (0, 6, 24), "half_r": (0, -6, -24), "hide": ["body"], "shift": {"half_l": (0.50, 0, 0.03), "half_r": (-0.50, 0, 0.03)}}),
}

KEY = {"galewing": {"body": (24, 12, 0), "head": (-22, 0, 8), "wingtip_l": (0, 10, 0), "wingtip_r": (0, -10, 0), "foot_l": (-30, 0, 0), "foot_r": (-30, 0, 0)}}


def foe(name, pose=None):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(DIR, name + ".glb"))
    new = {o.name.split(".")[0]: o for o in bpy.data.objects if o not in before}
    pose = dict(pose or {})
    if pose.pop("shut", None):
        for k in range(6):
            a = -math.pi / 2 + TAU * k / 6
            pose[f"petal_{k + 1}"] = [math.degrees(v) for v in Matrix.Rotation(math.radians(-58), 3, Vector((-math.sin(a), math.cos(a), 0))).to_euler()]
    alone = pose.get("spare")
    for n, o in new.items():
        o.rotation_mode = "XYZ"
        spare = bool(o.get("spare"))
        if o.type == "MESH":
            o.hide_render = (n not in alone) if alone else (spare and n not in pose.get("with", ())) or n in pose.get("hide", ())
            for m in o.data.materials:
                if m not in concept.BAKED:
                    concept.BAKED.append(m)
        if isinstance(pose.get(n), (tuple, list)) and n not in ("spare", "with"):
            o.rotation_euler = [math.radians(a) for a in pose[n]]
        if n in pose.get("scale", {}):
            o.scale.y = pose["scale"][n]
        if n in pose.get("shift", {}):
            o.location += Vector(pose["shift"][n])
    if pose.get("beam"):
        m = bpy.data.materials.new("beam")
        if m.node_tree is None:
            m.use_nodes = True
        t = m.node_tree
        c = t.nodes.new("ShaderNodeRGB")
        c.outputs[0].default_value = (1.0, 0.03, 0.22, 1)
        t.links.new(c.outputs[0], next(q for q in t.nodes if q.type == "BSDF_PRINCIPLED").inputs["Emission Color"])
        concept.BAKED.append(m)
        b = cyl(0.045, 4.0, None, 12, 0)
        b.data.materials.append(m)
        xf(b, rot=(90, 0, 0))
        b.parent = new["fx_beam"]
    new["root"].location.z += pose.get("drop", 0)
    return new


def island(kind, r, seed=3):
    """A small, chunky piece of the map's ground."""
    paint("ground", bump=0.4, ao_dist=0.4, wear=0.6, wear_r=0.04, scale=1.1, cracks=0.5 if kind != "reach" else 0, rough=0.9, **GROUND[kind])
    rnd = random.Random(seed)
    p = [chisel((r * 1.75, r * 1.55, 0.5), "ground", seed, 10, (0.86, 0.97), 0.05, loc=(0, 0, -0.5))]
    for k in range(11):
        a = TAU * k / 11 + rnd.uniform(-0.2, 0.2)
        s = rnd.uniform(0.35, 0.62) * r
        p.append(chisel((s, s * 0.9, s * 0.7), "ground", seed + k + 1, 8, (0.78, 0.95), 0.03, loc=(math.cos(a) * r * 0.80, math.sin(a) * r * 0.72, -s * 0.72 - rnd.uniform(0.02, 0.14)), rot=(rnd.uniform(-5, 5), rnd.uniform(-5, 5), math.degrees(a))))
    return group("island", p)


def one(name, out, draft):
    ground, h, turn, act = FOES[name]
    for view in ("key", "act"):
        reset()
        concept.BAKED.clear()
        world()
        key_rig(max(1, h / 2))
        pose = KEY.get(name) if view == "key" else {"shut": True} if act == "shut" else act
        new = foe(name, pose)
        new["root"].rotation_euler.z = math.radians(turn)
        wide = {"galewing": 1.25, "prismsnail": 1.1, "padcroak": 1.1}.get(name, 1)
        island(ground, (0.55 + h * 0.42) * wide * (0.72 if name == "galewing" else 1))
        k = 1.12 if view == "key" else 1.28
        look = Vector((0, 0, h * 0.42))
        d = (h * 2.6 + 2.3) * k * wide
        el = math.radians(24)
        camera(look + Vector((0, -math.cos(el), math.sin(el))) * d, look, fov=29)
        n = 1000 if view == "key" else 560
        render(f"{out}/{name}_{view}", (n // 2, n // 2) if draft else (n, n), 8 if draft else 12)
        print("sheet", name, view, flush=True)


def lineup(out, draft):
    reset()
    concept.BAKED.clear()
    world()
    light("SUN", (-5, -5.0, 7.5), 4.5, (1.0, 0.86, 0.68), 0.04)
    light("AREA", (5, 6, 6), 1500, (0.55, 0.42, 1.0), 6, look=(0, 0, 1))
    spots = (("drumlin", -7.3, -0.5, 34), ("floeguard", -5.1, 0.4, 12), ("padcroak", -2.8, -0.4, 26), ("nightbloom", -0.95, 0.5, 14), (None, 0.72, -0.4, -8),
             ("dunedelver", 2.35, -0.5, -20), ("galewing", 4.15, 0.6, 14), ("prismsnail", 5.85, -0.4, 40), ("geodling", 8.1, 0.1, -16))
    for n, x, y, a in spots:
        if n:
            r = foe(n)["root"]
        else:
            r = concept.hero((0, 0, 0), 0)[0]
        r.location.x, r.location.y = x, y
        r.rotation_euler.z = math.radians(a)
    paint("ground", bump=0.35, ao_dist=0.4, wear=0.6, wear_r=0.03, scale=1.2, cracks=0.6, rough=0.9, **dict(GROUND["glass"], dark="#7c7494", mid="#a49cb8", light="#ccc4d8"))
    rnd, p, x = random.Random(4), [], -9.0
    while x < 9.2:
        w = rnd.uniform(0.7, 1.3)
        for k, y in enumerate((-1.35, -0.45, 0.45, 1.35)):
            top = -rnd.uniform(0, 0.03) - (0.08 if abs(y) > 1 else 0)
            hgt = rnd.uniform(0.35, 0.7)
            p.append(chisel((w - 0.03, 0.88, hgt), "ground", rnd.randrange(9999), 5, (0.9, 0.98), 0.025, loc=(x + w / 2, y + rnd.uniform(-0.05, 0.05), top - hgt)))
        x += w
    group("stage", p)
    look = Vector((0.1, 0, 0.95))
    camera(look + Vector((0, -math.cos(math.radians(16)), math.sin(math.radians(16)))) * 26, look, fov=39)
    render(f"{out}/lineup", (1200, 480) if draft else (2400, 960), 6 if draft else 16)


if __name__ == "__main__":
    out, names, draft = sys.argv[1], [a for a in sys.argv[2:] if a in FOES], "--draft" in sys.argv
    os.makedirs(out, exist_ok=True)
    if "lineup" in sys.argv:
        lineup(out, draft)
    for n in names or ([] if "lineup" in sys.argv else FOES):
        one(n, out, draft)
