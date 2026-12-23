"""Hearthwick as it is seen from far away, in the opening: its real homes from holds.py and its great lamp, built with fewer and thicker pieces.

loaf, kettle, foxes, hare, chapel, smithy, keep, site  the homes, with their firelight and their signs in the glow map; the game sets how brightly each burns.
lamp and lamp_lit  the great lamp and the light in it. wall  a stretch of old wall.
Faces -Y, metres, base on z = 0. Run it again when a home's shape changes; it takes about ten minutes.

Usage: python3 tools/blender/hamlet.py [--draft] [--preview=FILE.jpg]
"""
import math
import random

import holdkit
import holds
import kit
import market
from kit import *

SMALLEST = 0.8  # metres; what is smaller can't be seen from the table
FIRST = {}  # every paint in use, by who uses it


def keep(who):
    """Puts the present paints aside, so that the next home can mix its own."""
    FIRST.update({f"{who}:{k}": m for k, m in kit.MATS.items()})
    kit.MATS.clear()


def coarse(path, out, rad, tint, phase=0.0, sides=6, spread=112, tips=(False, False), free=0, worn=None, calm=None, rope=holdkit.rope):
    """The same rope from a quarter of the rings and four sides."""
    pick = sorted({*range(0, len(path), 4), len(path) - 1})
    return rope([path[i] for i in pick], [out[i] for i in pick], [rad[i] * 1.04 for i in pick], lambda u, i: tint(u, pick[i]), phase, 4, spread, tips, free // 4, worn)


def straw():
    """Straw, coloured by what each rope is."""
    m = paint("straw", dark="#8a7256", mid="#b89c74", light="#dcc498", edge="#fff0c8", cavity="#4a3020", wear=0.4, wear_r=0.05, bump=0.3, ao_dist=0.7, scale=1.4, rough=0.9)
    g = kit.G.__new__(kit.G)
    g.t = m.node_tree
    r = g.t.nodes["R_color"]
    was = r.inputs[0].links[0].from_socket
    bright = g.n("ShaderNodeVectorMath", {0: g.n("ShaderNodeAttribute", attribute_name="tint").outputs["Color"], 3: 1.25}, operation="SCALE").outputs[0]
    g.put(r.inputs[0], g.mix(1.0, was, bright, "MULTIPLY"))
    holdkit.STRAW[:] = [m]


def thinned(o):
    """None for what is too small to be seen, otherwise with as few faces as its size deserves."""
    size = max(o.dimensions)
    bright = o.data.materials[0].name.split(".")[0] in ("amber", "ruby", "sky", "fire")
    if size < SMALLEST and not bright:
        bpy.data.objects.remove(o)
        return None
    n = sum(len(f.vertices) - 2 for f in o.data.polygons)
    want = max(12, 22 * size)
    if n > want * 1.3:
        m = o.modifiers.new("d", "DECIMATE")
        m.ratio = want / n
        apply(o)
    return o


def home(name):
    holdkit.ROPES.clear()
    holdkit.mats(holds.CLOTH[name]) if name in holds.CLOTH else holdkit.mats()
    straw()
    parts, spots, fires, _ = holds.HOMES[name]()
    still = []
    for n, ps in parts.items():
        at, turn = spots.get(n, ((0, 0, 0), 0))  # doors hang where they belong, shut
        still += [xf(o, at, (0, 0, turn)) for o in ps if thinned(o)]
    ob = group(name, still + list(holdkit.ROPES))
    lights = holds.hearths(fires)
    if lights:
        for m in kit.MATS.values():  # firelight falls on plain walls, their colour comes in later
            t = m.node_tree
            t.links.new(t.nodes["BAKE_DIFF"].outputs[0], t.nodes["OUT"].inputs[0])
        bpy.context.scene.cycles.max_bounces = 3
        holds.corners([ob], "glow", "DIFFUSE", 32, pass_filter={"DIRECT", "INDIRECT"})
        for l in lights:
            bpy.data.objects.remove(l)
    ob.hide_render = True  # out of the light of the next one
    keep(name)
    return ob


def plain(objs):
    """Light and straw are in the pictures by now, so their colour per corner stays behind."""
    for o in objs:
        for a in [a.name for a in o.data.color_attributes]:
            o.data.color_attributes.remove(o.data.color_attributes[a])


def wall():
    paint("stone", dark="#6b5a5c", mid="#97807a", light="#c4aa94", edge="#e8d0b0", cavity="#2f2030", wear=0.7, wear_r=0.05, bump=0.5, ao_dist=0.6, strokes=0.7, island=0.3)
    p, rnd = [], random.Random(9)
    for row in range(4):
        for k in range(5):
            p.append(chisel((1.25, 0.9, 0.72), "stone", 60 + row * 9 + k, 5, (0.86, 0.97), 0.05, loc=((k - 2) * 1.2 + (row % 2) * 0.5 - 0.25 + rnd.uniform(-0.05, 0.05), 0, row * 0.66)))
    for k in range(3):
        p.append(chisel((0.95, 0.85, 0.7), "stone", 120 + k, 5, (0.86, 0.97), 0.05, loc=((k - 1) * 2.0, 0, 2.62)))
    ob = group("wall", [o for o in p if thinned(o)])
    keep("wall")
    return ob


def lamp():
    market.mats()
    ob = group("lamp", [o for o in market.lamp() if thinned(o)])
    paint("light", dark="#ffa02c", mid="#ffb848", light="#ffd880", emit="#ffa83a", bump=0, wear=0)
    z = 4.5 + 0.35 * market.BIG
    lit = group("lamp_lit", [lathe([(0.30, 0), (0.62, 0.3), (0.72, 0.9), (0.62, 1.35), (0.3, 1.6)], "light", 12, loc=(0, 0, z))])
    keep("lamp")
    return [ob, lit]


if __name__ == "__main__":
    draft, prev = args()
    reset()
    holdkit.rope = holds.rope = coarse
    holdkit.fray = lambda *a, **k: None
    out = [home(n) for n in holds.HOMES] + lamp() + [wall()]
    kit.MATS.update(FIRST)
    x = 0
    for o in out:
        o.hide_render = False
        if o.name != "lamp_lit":
            x += 14
        o.location.x = x  # apart, so that nobody shades a neighbour
        print(o.name, sum(len(f.vertices) - 2 for f in o.data.polygons), "tris", [round(v, 1) for v in o.dimensions])
    if prev:
        for i, o in enumerate(out):
            o.location = ((i % 4) * 15, -(i // 4) * 15, 0)
        out[9].location = out[8].location
        preview("hamlet", out, prev, cam=(22, -62, 40), look=(22, -14, 1), fov=46, res=(1500, 900), spp=16)
    else:
        bake("hamlet", out, 1024, spp=12, emissive=True, draft=draft, settle=plain)
