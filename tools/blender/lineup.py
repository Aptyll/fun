"""All the villagers beside the hero from the game's own camera, in grey, to judge shape and size.
Usage: lineup.py out.png"""
import nell, foxes, linden
from villager import *

sys.argv.append("--grey")
out = next(a for a in sys.argv[1:] if a.endswith(".png"))
reset()
mats()
x = -3.0
for mod, make in ((nell, nell.nell), (foxes, foxes.corin), (foxes, foxes.posy), (linden, linden.linden)):
    mod.paints()
    v = make()
    ob = group(v.name, v.still + [o for a in v.apart.values() for o in a])
    ob.location = (x, 0, 0)
    ob.rotation_euler.z = math.radians(20)
    x += 1.45 if v.name != "corin" else 1.2
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, "public", "models", "hero.glb"))
for o in list(bpy.context.selected_objects):
    o.location = (x + 0.2, 0, 0)
    if o.name.startswith("sword"):
        o.location = (x - 0.4, 0, 0.6)
floor = box((40, 40, 0.02), None, 0, loc=(0, 0, -0.02))
fm = bpy.data.materials.new("floor")
fm.use_nodes = True
floor.data.materials.append(fm)
g = bpy.data.materials.new("grey")
g.use_nodes = True
next(n for n in g.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value = (0.42, 0.42, 0.42, 1)
bpy.context.view_layer.material_override = g
el, d = math.radians(47), 16
preview("lineup", [], out, cam=(0, -math.cos(el) * d, math.sin(el) * d + 0.8), look=(0, 0, 0.8), fov=30, res=(1500, 560), spp=8)
