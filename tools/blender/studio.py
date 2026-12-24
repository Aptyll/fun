"""Looks at a figure while it is being made: plain black, grey clay or its paint, from several sides in one sheet."""
from kit import *
import kit


def _cam(at, look, tall, res, ortho=True, fov=20):
    sc = bpy.context.scene
    c = bpy.data.objects.get("cam")
    if not c:
        c = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
        sc.collection.objects.link(c)
    c.location = at
    c.rotation_euler = (V3(look) - V3(at)).to_track_quat("-Z", "Y").to_euler()
    c.data.type = "ORTHO" if ortho else "PERSP"
    c.data.sensor_fit = "VERTICAL"
    c.data.ortho_scale = tall
    c.data.angle = math.radians(fov)
    sc.camera = c


V3 = Vector


def _light(name, turn, high, power, size, col):
    s = bpy.data.objects.get(name) or bpy.data.objects.new(name, bpy.data.lights.new(name, "SUN"))
    if s.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(s)
    s.data.energy, s.data.angle, s.data.color = power, size, col
    d = V3((math.sin(math.radians(turn)) * math.cos(math.radians(high)), -math.cos(math.radians(turn)) * math.cos(math.radians(high)), math.sin(math.radians(high))))
    s.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()


def set_up(mode="clay", sky=(0.50, 0.50, 0.58), floor=True, warm=1.0, follow=0):
    sc = bpy.context.scene
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 3
    sc.view_settings.view_transform = "Standard"
    sc.world.use_nodes = True
    n = sc.world.node_tree.nodes
    bg = n.get("Background") or n.new("ShaderNodeBackground")
    ow = next((x for x in n if x.type == "OUTPUT_WORLD"), None) or n.new("ShaderNodeOutputWorld")
    sc.world.node_tree.links.new(bg.outputs[0], ow.inputs[0])
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("floor"):
            bpy.data.objects.remove(o)
    if mode == "black":
        bg.inputs[0].default_value, bg.inputs[1].default_value = (0.86, 0.84, 0.80, 1), 1
        m = bpy.data.materials.get("ink") or bpy.data.materials.new("ink")
        m.use_nodes = True
        t = m.node_tree
        t.nodes.clear()
        e, o = t.nodes.new("ShaderNodeEmission"), t.nodes.new("ShaderNodeOutputMaterial")
        e.inputs[0].default_value = (0.012, 0.012, 0.016, 1)
        t.links.new(e.outputs[0], o.inputs[0])
        bpy.context.view_layer.material_override = m
        return
    bg.inputs[0].default_value, bg.inputs[1].default_value = (*sky, 1), 0.55
    bpy.context.view_layer.material_override = None
    if mode == "clay":
        m = bpy.data.materials.new("claymat")
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value, b.inputs["Roughness"].default_value = (0.36, 0.35, 0.36, 1), 0.75
        bpy.context.view_layer.material_override = m
    _light("key", -38 + follow, 48, 3.0, 0.06, (1, 0.93, 0.84))
    _light("rim", 150 + follow, 30, 1.6, 0.10, (0.74, 0.82, 1))


def views(path, which, tall=3.0, mid=1.4, w=420, h=720, spp=14, x=0.0):
    """`which`: list of (turn, rise) in degrees; the sheet lies side by side at `path`."""
    from PIL import Image
    sc = bpy.context.scene
    sc.cycles.samples = spp
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sheet = Image.new("RGB", (w * len(which), h))
    for i, (turn, rise, *more) in enumerate(which):
        t, m, x0 = (more + [tall, mid, x][len(more):])
        a, b = math.radians(turn), math.radians(rise)
        look = V3((x0 * math.cos(a), x0 * math.sin(a), m))
        d = V3((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b))) * 12
        _cam(look + d, look, t, (w, h))
        sc.render.filepath = f"/tmp/w/_v{os.getpid()}.png"
        bpy.ops.render.render(write_still=True)
        sheet.paste(Image.open(sc.render.filepath).convert("RGB"), (w * i, 0))
    sheet.save(path, quality=92)
    os.remove(sc.render.filepath)
    print("saved", path, flush=True)
