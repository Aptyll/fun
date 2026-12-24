"""Paint for figures built from planes: every form gets two or three clear values by the way its planes face, with a broken brush edge between them.

The painter's light stands high, in front and to the figure's right, the same for every character. Real light in the game then falls on top of it.
"""
from kit import *
import kit

LIGHT = Vector((-0.42, -0.50, 0.76)).normalized()


def brushed(name, low=(0.60, 0.55, 0.68), high=(1.24, 1.18, 1.06), a=0.40, b=0.74, soft=0.05, stroke=0.50, scale=6.0, deep=None, ao=0.10, down=None, ramp=1.0):
    """Takes the colour a material already has and lays shade, middle and light over it as strokes. `a` and `b` are where shade ends and light begins (0 faces away, 1 faces the light)."""
    m = MATS[name]
    t = m.node_tree
    g = G.__new__(G)
    g.t = t
    r = t.nodes["R_color"]
    col = r.inputs[0].links[0].from_socket
    t.links.remove(r.inputs[0].links[0])
    co = g.n("ShaderNodeTexCoord").outputs["Object"]
    geo = g.n("ShaderNodeNewGeometry")
    d = g.n("ShaderNodeVectorMath", {0: geo.outputs["Normal"], 1: tuple(LIGHT)}, operation="DOT_PRODUCT").outputs[1]
    v = g.m("ADD", g.m("MULTIPLY", d, 0.5), 0.5)
    # strokes: long marks, each patch of the surface with its own direction
    cut = g.n("ShaderNodeTexVoronoi", {"Vector": co, "Scale": 1.1 * scale})
    ang = g.n("ShaderNodeVectorMath", {0: cut.outputs["Color"], 3: 1.6}, operation="SCALE").outputs[0]
    q = g.n("ShaderNodeVectorRotate", {"Vector": co, "Rotation": ang}, rotation_type="EULER_XYZ").outputs[0]
    s = g.noise(g.scale(q, (4.2 * scale, 4.2 * scale, 0.75 * scale)), 1.0, 2, 0.5)
    v = g.m("ADD", v, g.m("MULTIPLY", g.m("SUBTRACT", s, 0.5), stroke))
    v = g.m("ADD", v, g.m("MULTIPLY", g.m("SUBTRACT", g.noise(co, 0.5 * scale, 1), 0.5), stroke * 0.7))
    dark = g.mix(1.0, col, low, "MULTIPLY")
    lit = g.mix(1.0, col, high, "MULTIPLY")
    c = g.mix(g.rng(v, a - soft, a + soft), dark, col)
    c = g.mix(g.rng(v, b - soft, b + soft), c, lit)
    # inside a value the brush still shows a little
    c = g.mix(g.rng(s, 0.30, 0.72, 0.0, 0.16), c, g.mix(1.0, c, (1.14, 1.10, 1.02), "MULTIPLY"))
    if deep:
        w = g.n("ShaderNodeAmbientOcclusion", {"Distance": ao}, samples=12).outputs["AO"]
        w = g.m("ADD", w, g.m("MULTIPLY", g.m("SUBTRACT", s, 0.5), 0.22))
        c = g.mix(g.rng(w, 0.66, 0.18, 0, 0.80), c, srgb(deep))
    # every form warms and lightens toward its top and cools toward its foot, in broad torn strokes
    t_ = g.n("ShaderNodeAttribute", attribute_name="height_in").outputs["Fac"]
    broad = g.noise(g.scale(q, (1.5 * scale, 1.5 * scale, 0.40 * scale)), 1.0, 3, 0.55)
    h = g.m("ADD", g.m("SUBTRACT", t_, 1.0), g.m("MULTIPLY", g.m("SUBTRACT", broad, 0.5), 1.1))
    told = g.rng(t_, 0.4, 0.9)
    c = g.mix(g.m("MULTIPLY", told, g.rng(h, 0.42, 0.16, 0, ramp)), c, g.mix(1.0, c, (0.60, 0.60, 0.80), "MULTIPLY"))
    c = g.mix(g.m("MULTIPLY", told, g.rng(h, 0.58, 0.84, 0, ramp)), c, g.mix(1.0, c, (1.42, 1.30, 1.10), "MULTIPLY"))
    if down:  # (feet, head, how much): the whole figure leads up to the head
        z = g.n("ShaderNodeSeparateXYZ", {0: co}).outputs[2]
        c = g.mix(g.rng(z, down[1], down[0], 0, down[2]), c, g.mix(1.0, c, (0.58, 0.56, 0.68), "MULTIPLY"))
    g.put(r.inputs[0], c)
    return m


def pigment(name, col, light, edge, deep, rough=0.85, metal=0.0, bump=0.05, worn=0.75, scale=6.0, ao=0.10, down=None, low=(0.60, 0.55, 0.68), high=None, chip=None, **k):
    """One colour laid on in three values, and the pale worn ridge that belongs to it as `name` + '+'."""
    hi = high or tuple(min(2.2, l / max(c, 1e-3)) for l, c in zip(srgb(light), srgb(col)))
    paint(name, dark=col, mid=col, light=col, cavity=col, wear=0, bump=bump, rough=rough, metal=metal, ao_dist=ao, scale=scale)
    brushed(name, low=low, high=hi, scale=scale, deep=deep, ao=ao, down=down, **k)
    # the ridge carries the same three values as the planes beside it; only where it faces the light is it worn pale, in broken touches
    paint(name + "+", dark=col, mid=col, light=col, cavity=col, wear=0, bump=0, rough=rough * 0.9, metal=metal, ao_dist=ao, scale=scale)
    brushed(name + "+", low=low, high=hi, scale=scale, deep=deep, ao=ao, down=down, **k)
    m = MATS[name + "+"]
    g = G.__new__(G)
    g.t = m.node_tree
    r = g.t.nodes["R_color"]
    c = r.inputs[0].links[0].from_socket
    g.t.links.remove(r.inputs[0].links[0])
    co = g.n("ShaderNodeTexCoord").outputs["Object"]
    nz = g.n("ShaderNodeVectorMath", {0: g.n("ShaderNodeNewGeometry").outputs["Normal"], 1: tuple(LIGHT)}, operation="DOT_PRODUCT").outputs[1]
    broken = g.rng(g.noise(co, 1.1 * scale, 3), 0.46, 0.60, 0.0, 1.0)
    f = g.m("MULTIPLY", g.m("MULTIPLY", broken, g.rng(nz, 0.25, 0.80, 0.0, 1.0)), worn)
    c = g.mix(f, c, srgb(edge))
    if chip:  # on a few corners the paint is gone
        c = g.mix(g.rng(g.noise(co, 0.9 * scale, 4, 0.6), 0.555, 0.58), c, srgb(chip))
    g.put(r.inputs[0], c)


def glowing(name, col, core=None):
    paint(name, dark=col, mid=core or col, light=core or col, wear=0, emit=col, rough=0.4)
    MATS[name + "+"] = MATS[name]
