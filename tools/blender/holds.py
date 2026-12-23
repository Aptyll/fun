"""The homes of Hearthwick, called holds. Each is two hoods of straw rope on either side of an open way for the lamp's light,
like two hands cupped around a flame. At the end of the way stands the homemark: a slice of a great maple with the family's
sign cut through it and filled with amber. How people live and why it is built this way: docs/HOLDS.md.

Front (-Y here, +Z in the game) faces the great lamp. The origin is on the ground in the middle of the way.
Every home is a kit of its own, `hold_loaf` and so on: a baked mesh, its door, and its straw, which wears the one repeating
texture in the kit `rope`, with shade painted per corner.
Usage: python3 tools/blender/holds.py [loaf|site ...] [--draft] [--preview=game,far,side,in,back,south,yard]   (add :lamp to a view for the great lamp's light)
"""
import json
import math
import os
import random
import re
import subprocess
import sys
import tempfile

import kit
from kit import *

HALF = math.pi / 2


def clamp(v, a=0.0, b=1.0):
    return max(a, min(b, v))


def ease(a, b, v):
    t = clamp((v - a) / (b - a))
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ one hand

class Hand:
    """One hood. Local axes: the open side is the plane x = 0, the body lies towards +x, the wrist (where every rope is
    gathered) at +y beside the homemark, the fingertips at -y towards the lamp."""

    def __init__(self, side, gap, wrist, splay, b, r0, r1, h0, jamb, top, skew=0.0, foot=0.42, fingers=4, each=4, seed=1, eyes=()):
        self.__dict__.update(locals())
        self.m = Matrix.Translation((side * gap / 2, wrist, 0)) @ Matrix.Rotation(math.radians(side * splay), 4, "Z") @ Matrix.Diagonal((side, 1, 1, 1)) @ Matrix.Translation((0, -b, 0))
        self.ts = 0.24  # share of the ropes that stand as a wall before the hood starts to curl
        self.n = fingers * each

    def surf(self, th, t):
        w, f = clamp(t / self.ts), clamp((t - self.ts) / (1 - self.ts), 0, 1.3)
        ph = math.radians(self.top) * f ** 0.92
        r = self.r0 + (self.r1 - self.r0) * math.sin(min(ph, HALF))
        c = max(0.0, math.cos(th))
        tip = ease(-0.55, -HALF, th)  # ropes spread like fingertips at the front, and meet at the wrist
        p = r * c ** 0.78 * (1 + 0.07 * math.sin(math.pi * w))
        q = self.b * (1 - 0.10 * f) * math.sin(th) + self.skew * math.sin(min(ph, HALF)) * c
        z = self.foot + self.h0 * w + p * math.sin(ph) + tip * self.jamb * f
        x = p * math.cos(ph) - tip * 0.25 * f
        return Vector((x, q, z))

    def norm(self, th, t):
        e = 0.02
        a = self.surf(min(th + e, HALF), t) - self.surf(max(th - e, -HALF), t)
        b = self.surf(th, min(t + e, 1.2)) - self.surf(th, max(t - e, 0))
        n = a.cross(b)
        if n.length < 1e-7:
            return Vector((0, 1 if th > 0 else -1, 0))
        n.normalize()
        mid = Vector((self.r0 * 0.25, 0, 1.2))
        return n if n.dot(self.surf(th, t) - mid) > 0 else -n

    def on(self, th, t, off=0.0):
        return self.m @ (self.surf(th, t) + self.norm(th, t) * off)

    def at(self, x, y, z=0.0):
        return self.m @ Vector((x, y, z))

    def turn(self):
        """Heading of the hand's own -x (out through its open side) in degrees, for parts that face out of it."""
        d = self.m.to_3x3() @ Vector((-1, 0, 0))
        return math.degrees(math.atan2(d.y, d.x))

    def put(self, obs, x, y, z=0.0, turn=0.0):
        """Stands parts, made facing -Y at the origin, in the room so that they face out of the open side, plus `turn`."""
        m = Matrix.Translation(self.at(x, y, z)) @ Matrix.Rotation(math.radians(self.turn() + 90 + turn * self.side), 4, "Z")
        for o in obs:
            o.data.transform(m)
        return obs


# ------------------------------------------------------------------ rope

SPAN = 1.3  # metres of rope in one repeat of the texture
ROPES = []
STRAW = []  # its one material
BLOCKS = []  # places besides the hands where nobody can walk


def rope(path, out, rad, tint, phase=0.0, sides=6, spread=112, tips=(False, False), free=0):
    """A rope lying on a surface: only the part that shows is built, `spread` degrees either side of `out`. The first `free` rings hang free and are whole."""
    wide = [spread + (180 - spread) * ease(free + 3, free, i) if free else spread for i in range(len(path))]
    n = len(path)
    rings = []
    dist = [0.0]
    for a, b in zip(path, path[1:]):
        dist.append(dist[-1] + (b - a).length)
    bm = bmesh.new()
    uv, cl = bm.loops.layers.uv.new("UVMap"), bm.verts.layers.float_color.new("tint")
    for i, p in enumerate(path):
        d = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        o = (out[i] - d * out[i].dot(d)).normalized()
        s = d.cross(o)
        ring = []
        for k in range(sides + 1):
            a = math.radians(-wide[i] + 2 * wide[i] * k / sides)
            ring.append(bm.verts.new(p + (o * math.cos(a) + s * math.sin(a)) * rad[i]))
        rings.append(ring)
    lookup = {}
    for i, ring in enumerate(rings):
        for k, v in enumerate(ring):
            lookup[v] = (dist[i] / SPAN + phase, 0.5 + (k / sides - 0.5) * wide[i] / 180, tint(i / (n - 1), i))
    for j, on in ((0, tips[0]), (n - 1, tips[1])):
        if on:  # a rounded end, bound off
            q = path[j] + (path[j] - path[1 if j == 0 else n - 2]).normalized() * rad[j] * 0.7
            v = bm.verts.new(q)
            u, _, c = lookup[rings[j][0]]
            lookup[v] = (u + (0.1 if j else -0.1), 0.5, tuple(x * 0.8 for x in c))
            for k in range(sides):
                f = (rings[j][k], rings[j][k + 1], v)
                bm.faces.new(f if j else f[::-1])
    for a, b in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    for f in bm.faces:
        for l in f.loops:
            l[uv].uv = lookup[l.vert][:2]
    for v, (_, _, c) in lookup.items():
        v[cl] = (*c, 1)
    me = bpy.data.meshes.new("rope")
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new("rope", me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(STRAW[0])
    ROPES.append(ob)
    return ob


SILVER, HONEY, DAMP = Vector((1.0, 0.98, 0.95)), Vector((0.58, 0.36, 0.20)), Vector((0.46, 0.40, 0.38))


def hood(h, upto=1.0, whole=False, fresh=False):
    """The ropes of one hand, gathered into fingers. `upto` stops part of the way up, for a home still being built."""
    rnd = random.Random(h.seed)
    n, seg = h.n, 30
    for k in range(round(n * upto)):
        finger, place = divmod(k, h.each)
        g = 1 - ((place - (h.each - 1) / 2) / (h.each / 2)) ** 2  # 0 at the groove between fingers, 1 on its back
        reach = [0.55, 1.05, 0.35, 0.85, 0.62, 0.95][(finger + h.seed) % 6] * (0.62 + 0.38 * g) * h.b / 3  # fingertips end at different places
        path, out, rad, high = [], [], [], []
        own = rnd.uniform(0.90, 1.06)
        for i in range(seg + 1):
            th = -HALF + math.pi * i / seg
            t = (k + 0.5) / n
            for (ec, et, ew, eh) in h.eyes:  # ropes part around a window like eyelids
                d = t - et
                pull = math.exp(-((th - ec) / ew) ** 2 * 1.4)
                t += eh * pull * (1 if d > 0 else -1) * math.exp(-abs(d) / (eh * 2.2))
            part = ease(-0.75, -HALF, th)  # fingers part where they end
            mid = (finger + 0.5) / h.fingers
            t = mid + (t - mid) * (1 - 0.30 * part)
            step = 0.5 / n
            wide = (h.surf(th, t + step) - h.surf(th, t - step)).length
            nn = h.norm(th, t)
            fade = 1 - 0.75 * ease(0.7, HALF, th)
            r = clamp(wide * 0.60, 0.045, 0.27)
            path.append(h.surf(th, t) + nn * ((0.52 * g - 0.24) * fade + 0.015 * math.sin(i * 1.7 + k * 2.1)))
            out.append(nn)
            rad.append(r)
            high.append(path[-1].z)
        # the fingertips run on past the opening and curl in towards the flame
        d = (path[0] - path[1]).normalized()
        for s in range(1, 4):
            path.insert(0, path[0] + (d + Vector((-0.30, 0, -0.10)) * s).normalized() * reach / 3)
            out.insert(0, out[0])
            rad.insert(0, rad[0] * (1 - 0.05 * s))
            high.insert(0, high[0])

        def tint(u, i, g=g, own=own, high=tuple(high)):
            if fresh:  # new straw is gold; rain and years make it silver
                return tuple(clamp(x * own) for x in Vector((0.80, 0.60, 0.36)).lerp(Vector((1.0, 0.90, 0.68)), clamp(1.2 * g)))
            c = HONEY.lerp(SILVER, clamp(1.15 * g - 0.05))
            z = high[min(i, len(high) - 1)]
            c = c.lerp(DAMP, 0.62 * (1 - ease(0.35, 1.5, z + 0.25 * math.sin(i * 0.9 + k))))
            c = c * own * (0.88 + 0.16 * ease(1.5, h.r1 + 1.2, z))
            return tuple(clamp(x) for x in c)
        rope([h.m @ p for p in path], [h.m.to_3x3() @ o for o in out], rad, tint, rnd.random(), sides=9 if whole else 7, tips=(True, False), free=0 if whole else 5, spread=180 if whole else 112)


def braid(points, outs, r=0.1, tint=(0.98, 0.93, 0.86), turns=1.5):
    """Three ropes plaited along a line: the lip that keeps a hood from fraying."""
    P = resample(points, 0.09)
    O = resample(outs, None, len(P))
    for s in range(3):
        path = []
        for i, p in enumerate(P):
            d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            o = O[i].normalized()
            side = d.cross(o).normalized()
            a = i * 0.09 * turns * TAU / 0.9 + s * TAU / 3
            path.append(p + side * math.sin(a) * r * 1.15 + o * math.sin(2 * a) * r * 0.55)
        rope(path, [O[i] for i in range(len(P))], [r] * len(P), lambda u, i: tint, s * 0.3, sides=6, spread=180)


def resample(P, step, count=None):
    P = [Vector(p) for p in P]
    L = [0.0]
    for a, b in zip(P, P[1:]):
        L.append(L[-1] + (b - a).length)
    n = (count or max(3, int(L[-1] / step) + 1))
    if count and L[-1] == 0:
        return [P[0].copy() for _ in range(count)]
    if count:  # directions: spread evenly by index
        out = []
        for i in range(n):
            f = i / (n - 1) * (len(P) - 1)
            a = min(int(f), len(P) - 2)
            out.append(P[a].lerp(P[a + 1], f - a))
        return out
    out, j = [], 0
    for i in range(n):
        d = L[-1] * i / (n - 1)
        while j < len(L) - 2 and L[j + 1] < d:
            j += 1
        out.append(P[j].lerp(P[j + 1], clamp((d - L[j]) / max(1e-6, L[j + 1] - L[j]))))
    return out


def lip(h, r=0.115):
    th = [-HALF + math.pi * i / 40 for i in range(41)]
    P = [h.on(a, 1.0, 0.05) for a in th]
    O = [h.m.to_3x3() @ (h.norm(a, 1.0) * 0.6 + Vector((-0.8, 0, 0.0))) for a in th]
    braid(P, O, r)


def skep(at, s=1.0, seed=0):
    """A straw beehive, where all of this began."""
    rnd = random.Random(seed)
    n, path, out, rad = 7 * 14, [], [], []
    for i in range(n + 1):
        u = i / n
        a = u * 7 * TAU
        r = 0.27 * math.cos(u * HALF * 0.97) ** 0.55 * s
        z = (0.04 + 0.44 * u) * s
        path.append(Vector(at) + Vector((r * math.cos(a), r * math.sin(a), z)))
        out.append(Vector((math.cos(a) * (1 - u), math.sin(a) * (1 - u), 0.25 + u)).normalized())
        rad.append(0.044 * s)
    k = rnd.uniform(0.85, 1)
    rope(path, out, rad, lambda u, i: (0.95 * k, 0.86 * k, 0.72 * k), rnd.random(), sides=4, spread=100, tips=(False, True))


def coil(at, r=0.3, rows=3, thick=0.045, up=(0, 0, 1), seed=0):
    """A coil of finished rope, one evening's work or several."""
    rnd = random.Random(seed)
    q = Vector(up).to_track_quat("Z", "Y")
    path, out = [], []
    n = rows * 18
    for i in range(n + 1):
        a = i / 18 * TAU
        rr = r + rnd.uniform(-0.012, 0.012)
        path.append(Vector(at) + q @ Vector((rr * math.cos(a), rr * math.sin(a), thick * (1 + 1.7 * i / 18))))
        out.append(q @ Vector((math.cos(a), math.sin(a), 0.5)))
    rope(path, out, [thick] * len(path), lambda u, i: (1, 0.93, 0.8), rnd.random(), sides=5, spread=180, tips=(True, True))


# ------------------------------------------------------------------ everything that is not straw

def mats():
    P = paint
    P("maple", dark="#4a2c28", mid="#6d4335", light="#96634a", edge="#d9a779", cavity="#22121a", wear=0.8, wear_r=0.025, bump=0.35, ao_dist=0.35, scale=1.6,
      streak=(3.0, 3.0, 0.35), island=0.22, scratches=0.25, pits=0.2, rough=0.8)
    P("plank", dark="#5a3a30", mid="#86593f", light="#b48458", edge="#e2b884", cavity="#26141c", wear=0.8, wear_r=0.02, bump=0.35, ao_dist=0.3, scale=1.7,
      streak=(0.35, 3.0, 3.0), island=0.34, scratches=0.3, pits=0.2, rough=0.82)
    P("floor", dark="#5e4236", mid="#876048", light="#ad8260", edge="#d8ae82", cavity="#28161c", wear=0.5, wear_r=0.015, bump=0.25, ao_dist=0.5, scale=1.7,
      streak=(3.0, 0.35, 3.0), island=0.36, scratches=0.25, rough=0.85)
    P("slab", dark="#8a5636", mid="#b87c4c", light="#dba86c", edge="#f6d6a0", cavity="#3a1c1a", wear=1.0, wear_r=0.04, bump=0.25, ao_dist=0.25, scale=1.0, calm=0.4, scratches=0.15, rough=0.7)
    P("bark", dark="#3a2624", mid="#5a3c34", light="#7e5a4a", edge="#b08a6c", cavity="#1c1016", wear=0.6, wear_r=0.03, bump=0.7, ao_dist=0.3, scale=2.4, rough=0.95)
    P("lime", dark="#94704e", mid="#bd9468", light="#dcb98a", edge="#f2dcb4", cavity="#5e4038", wear=0.3, wear_r=0.03, bump=0.18, ao_dist=0.6, scale=0.8, calm=0.45, runs=0.25, run_col="#9a7a5c", rough=0.92)
    P("stone", dark="#6c6070", mid="#968a90", light="#beb2aa", edge="#e6dac6", cavity="#2a2030", top="#8f8f5c", crisp_top=True, wear=0.9, wear_r=0.035, bump=0.5, ao_dist=0.4, scale=1.4,
      cracks=0.6, strokes=0.5, pits=0.4, island=0.24, lichen=0.35, rough=0.9)
    P("clay", dark="#8c4c38", mid="#b8724e", light="#dda27a", edge="#f6d4ac", cavity="#3a1a1c", wear=0.6, wear_r=0.03, bump=0.25, ao_dist=0.35, scale=1.3, calm=0.3, pits=0.25, rough=0.88)
    P("soot", dark="#241719", mid="#3a2422", light="#5a342a", cavity="#120a0e", wear=0, bump=0.2, rough=0.95)
    P("red", dark="#662a2c", mid="#9c4038", light="#c46a54", edge="#efb898", cavity="#2a1018", wear=0.85, wear_r=0.02, bump=0.12, ao_dist=0.25, scale=2, rough=0.55, metal=0.1, chips=0.9,
      chip_col="#3a3238", chip_metal=0.5, scratches=0.35, runs=0.5, run_col="#4c2622")
    P("iron", dark="#2b2932", mid="#46424e", light="#6a6470", edge="#b8aca6", cavity="#120e18", wear=0.8, wear_r=0.012, bump=0.12, ao_dist=0.12, scale=3, rough=0.5, metal=0.6)
    P("copper", dark="#7a3c26", mid="#b8683c", light="#e09a5c", edge="#ffd09a", cavity="#2c1418", wear=0.8, wear_r=0.012, bump=0.1, ao_dist=0.12, scale=3, rough=0.35, metal=0.8)
    P("teal", dark="#1c5058", mid="#2f7a80", light="#5aa8a2", edge="#d8c8a0", cavity="#10222c", wear=0.9, wear_r=0.02, bump=0.2, ao_dist=0.25, scale=1.8, streak=(3.0, 3.0, 0.4), island=0.2, chips=0.5, chip_col="#7a5642", rough=0.7)
    P("wool", dark="#22585e", mid="#367f82", light="#62aca2", edge="#a8d8c4", cavity="#12262e", wear=0.4, wear_r=0.02, bump=0.3, ao_dist=0.15, scale=2.5, calm=0.4, rough=0.95)
    P("linen", dark="#b8a48c", mid="#d9cab0", light="#f2e8d2", edge="#fffaea", cavity="#66504a", wear=0.4, wear_r=0.02, bump=0.25, ao_dist=0.2, scale=2, calm=0.3, rough=0.95)
    P("crust", dark="#8a4a24", mid="#c07a38", light="#e6b064", edge="#fbe0a8", cavity="#48201a", top="#f0dcb0", crisp_top=True, wear=0.8, wear_r=0.02, bump=0.4, ao_dist=0.1, scale=4, rough=0.85)
    P("dough", dark="#d8c4a0", mid="#eedfc0", light="#fdf4dc", cavity="#8a6a50", wear=0.2, bump=0.1, ao_dist=0.1, scale=3, rough=0.8)
    P("apple", dark="#8e2a22", mid="#c04a2c", light="#e8924a", edge="#ffd49a", cavity="#3a1016", wear=0.4, wear_r=0.01, bump=0.05, ao_dist=0.06, scale=6, rough=0.45)
    P("leafy", dark="#4e5a30", mid="#75803e", light="#a4a85a", edge="#d8d08a", cavity="#22281c", wear=0.4, wear_r=0.01, bump=0.2, ao_dist=0.08, scale=5, rough=0.85)
    P("amber", dark="#ffa02c", mid="#ffb848", light="#ffd880", emit="#ffa83a", bump=0.15, wear=0, rough=0.25, scale=1.5)
    P("fire", dark="#ff8a30", mid="#ffa040", light="#ffd080", emit="#ff9630", bump=0, wear=0)
    rings(MATS["slab"])
    uneven(MATS["amber"], "#a03a08", "#ffb44c")
    uneven(MATS["fire"], "#d84a10", "#ffd070", 5)
    for m in list(MATS.values()):
        warmed(m)


def rings(mat):
    """Year rings on the slice of maple: circles around the heart of the tree, read from the object's own centre."""
    t = mat.node_tree
    g = G.__new__(G)
    g.t = t
    r = t.nodes["R_color"]
    was = r.inputs[0].links[0].from_socket
    co = g.n("ShaderNodeAttribute", attribute_name="heart").outputs["Vector"]
    wob = g.noise(co, 1.1, 3)
    d = g.m("ADD", g.n("ShaderNodeVectorMath", {0: co}, operation="LENGTH").outputs[1], g.m("MULTIPLY", wob, 0.22))
    line = g.m("SINE", g.m("MULTIPLY", d, 46.0))
    f = g.m("MULTIPLY", g.rng(line, 0.15, 0.95), 0.36)
    crack = g.rng(g.n("ShaderNodeTexNoise", {"Vector": co, "Scale": 1.6, "Detail": 2.0}).outputs[0], 0.62, 0.8, 0, 0.3)
    c = g.mix(f, was, srgb("#8a4e2c"), "MIX")
    g.put(r.inputs[0], g.mix(crack, c, srgb("#a86838")))


def uneven(mat, deep, pale, scale=1.4):
    """Poured resin is never one flat glow: thick clouds, thin bright places."""
    t = mat.node_tree
    g = G.__new__(G)
    g.t = t
    co = g.n("ShaderNodeTexCoord").outputs["Object"]
    v = g.m("ADD", g.m("MULTIPLY", g.noise(co, scale, 4, 0.55), 0.75), g.m("MULTIPLY", g.noise(co, scale * 6, 2), 0.25))
    g.put(t.nodes["R_emit"].inputs[0], g.mix(g.rng(v, 0.34, 0.64), srgb(deep), srgb(pale)))
    g.put(t.nodes["R_color"].inputs[0], g.mix(g.rng(v, 0.34, 0.64), srgb("#7c2f0a"), srgb("#d98430")))


def warmed(mat):
    """Lets the light of the hearth, worked out per corner beforehand, show on what stands around it."""
    t = mat.node_tree
    g = G.__new__(G)
    g.t = t
    r = t.nodes["R_emit"]
    was = r.inputs[0].links[0].from_socket
    glow = g.n("ShaderNodeAttribute", attribute_name="glow").outputs["Color"]
    lit = g.mix(1.0, g.mix(1.0, glow, t.nodes["R_color"].outputs[0], "MULTIPLY"), (1.0, 0.50, 0.20, 1), "MULTIPLY")  # firelight on a pale wall stays the colour of fire
    g.put(r.inputs[0], g.mix(1.0, was, lit, "ADD"))


def b(size, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.02, taper=1.0, seg=1):
    return box(size, mat, bevel, seg, taper, loc, rot)


def log(P, r, mat="maple", sides=8, wobble=0.12, seed=0, subdiv=3):
    return tube(P, r, mat, sides=sides, subdiv=subdiv, wobble=wobble, seed=seed)


def ball(r, mat, loc=(0, 0, 0), scale=(1, 1, 1), u=10, v=7, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    return xf(kit._finish(bm, "ball", mat, 0, 0), loc, rot, scale)


def sheet(grid, mat, thick=0.0, name="sheet"):
    """A surface from rows of points."""
    bm = bmesh.new()
    V = [[bm.verts.new(p) for p in row] for row in grid]
    for a, c in zip(V, V[1:]):
        for i in range(len(a) - 1):
            bm.faces.new((a[i], a[i + 1], c[i + 1], c[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(MATS[mat])
    for p in me.polygons:
        p.use_smooth = True
    return ob


def shell(h, off=-0.2, upto=1.0, mat="lime"):
    """Clay and lime on the inside, brushed on over the ropes. Looks inwards."""
    rows = []
    for j in range(15):
        t = upto * j / 14
        rows.append([h.on(-HALF + math.pi * i / 22, t, off) for i in range(23)])
    ob = sheet(rows, mat)
    me = ob.data
    mid = h.at(h.r0 * 0.4, 0, 1.3)
    if sum((mid - p.center).dot(p.normal) for p in me.polygons) < 0:
        me.flip_normals()
    return ob


def outline(h, t, y):
    """Height of the inner edge of rope course t above the plane x = 0, at a place along the opening."""
    best = 0.0
    prev = None
    for i in range(61):
        p = h.surf(-HALF + math.pi * i / 60, t)
        if prev and min(prev.y, p.y) <= y <= max(prev.y, p.y) and abs(p.y - prev.y) > 1e-6:
            f = (y - prev.y) / (p.y - prev.y)
            best = max(best, prev.z + (p.z - prev.z) * f)
        prev = p
    return best


def wall(h, x, door=None, mat="lime", t=0.93):
    """Closes a hand. `door` is (middle, width, height): a real opening with a round head."""
    ys = [-h.b * 0.97 + h.b * 1.94 * i / 22 for i in range(23)]
    if door:
        c, w, tall = door
        ys = [y for y in ys if abs(y - c) > w / 2 + 0.05] + [c - w / 2 + w * i / 10 for i in range(11)]
        ys.sort()
    lo, hi = [], []
    for y in ys:
        top = outline(h, t, y)
        base = h.foot - 0.15
        if door and abs(y - c) <= w / 2 + 1e-6:
            base = tall - w / 2 + math.sqrt(max(0, (w / 2) ** 2 - (y - c) ** 2))
        lo.append(base)
        hi.append(max(top, base + 0.02))
    parts = []
    for face, dx in ((0, x), (1, x + 0.2)):
        rows = [[h.at(dx - 0.05 * math.sin(math.pi * k / 5) * (1 - face), y, l + (u - l) * k / 5) for y, l, u in zip(ys, lo, hi)] for k in range(6)]
        parts.append(sheet(rows, mat))
        want = h.m.to_3x3() @ Vector((-1 if face == 0 else 1, 0, 0))
        if sum(p.normal.dot(want) * p.area for p in parts[-1].data.polygons) < 0:
            parts[-1].data.flip_normals()
    return parts


def plinth(h, seed, high=0.55, gap=None):
    """Cliff stone under the ropes, laid dry. Straw must never touch wet ground."""
    rnd = random.Random(seed)
    parts, th = [], -HALF
    L = [h.m @ Vector((*(h.surf(-HALF + math.pi * i / 80, 0.02) * 1.0).xy, 0)) for i in range(81)]
    pts = resample(L, 0.05)
    i = 0
    while i < len(pts) - 6:
        n = min(int(rnd.uniform(11, 19)), len(pts) - 1 - i)
        a, c = pts[i], pts[i + n]
        d = c - a
        size = (d.length * 1.0, rnd.uniform(0.52, 0.66), high * rnd.uniform(0.86, 1.08))
        m = (a + c) / 2
        parts.append(chisel(size, "stone", seed * 50 + i, cuts=5, depth=(0.84, 0.97), bevel=0.05, loc=(m.x, m.y, -0.06), rot=(0, 0, math.degrees(math.atan2(d.y, d.x)))))
        i += n
    return parts


def boards(h, x0=0.0):
    """Floor: planks laid along the opening."""
    parts, x, rnd = [], x0, random.Random(h.seed + 5)
    while x < h.r0 - 0.35:
        w = rnd.uniform(0.26, 0.36)
        half = h.b * 0.93 * math.sqrt(max(0, 1 - ((x + w / 2) / (h.r0 * 1.02)) ** 2)) ** 1.05
        cut = rnd.uniform(-0.4, 0.4) * half
        for a, c in ((-half, cut), (cut + 0.015, half)):
            if c - a > 0.2:
                o = b((w - 0.018, c - a, 0.07), "floor", bevel=0.012)
                o.data.transform(h.m @ Matrix.Translation((x + w / 2, (a + c) / 2, h.foot - 0.13 + rnd.uniform(-0.006, 0.006))))
                if h.side < 0:
                    o.data.flip_normals()
                parts.append(o)
        x += w
    return parts


def ribs(h, at, inner=True, tips=0.6, bare=False, r=0.075):
    """Steamed maple, bent over the knee of the whole village. Inside they carry the hood; their tips show past the lip."""
    parts = []
    for k, th in enumerate(at):
        ts = [i / 9 for i in range(10)]
        P = [h.on(th * (1 + 0.0 * t), t, -0.24) for t in ts]
        end = P[-1]
        d = (P[-1] - P[-2]).normalized()
        up = Vector((0, 0, 1))
        P += [end + d * tips * 0.5 + up * 0.03, end + d * tips + up * 0.16]
        parts.append(tube(P, [r * 1.15] * 4 + [r] * 6 + [r * 0.85, r * 0.45], "maple", sides=6, subdiv=2, wobble=0.1, seed=k + h.seed))
    return parts


def lashing(p, axis, r, mat="wool", turns=4, thick=0.024):
    """Cord wound round a post, in the family's colour."""
    ax = Vector(axis).normalized()
    s = ax.orthogonal().normalized()
    q = ax.cross(s)
    P = [Vector(p) + ax * (i / 8 - turns / 2) * thick * 1.9 + (s * math.cos(TAU * i / 8) + q * math.sin(TAU * i / 8)) * (r + thick * 0.4) for i in range(turns * 8 + 1)]
    return tube(P, thick, mat, sides=4, subdiv=1)


def eye(h, th, t, w=0.4, tall=0.24):
    """A window: amber poured into a ring of bent ash, set where the ropes part."""
    p, n = h.on(th, t, 0.27), (h.m.to_3x3() @ h.norm(th, t)).normalized()
    along = (h.on(th + 0.03, t) - h.on(th - 0.03, t)).normalized()
    up = n.cross(along).normalized()
    if up.z < 0:
        up = -up
        along = -along
    m = Matrix((along, up, n)).transposed().to_4x4()
    m.translation = p
    N = 18
    shape = [((abs(math.cos(a)) ** 1.15) * math.copysign(1, math.cos(a)) * w, math.sin(a) * tall * (1 - 0.15 * abs(math.cos(a)))) for a in (TAU * i / N for i in range(N))]
    ring = tube([m @ Vector((x * 1.06, y * 1.1, 0.02)) for x, y in shape + shape[:1]], 0.055, "maple", sides=6, subdiv=1, cap=False)
    rows = [[m @ Vector((x * s, y * s, 0.02 + 0.09 * (1 - s * s))) for x, y in shape + shape[:1]] for s in (1.0, 0.7, 0.36, 0.0)]
    glass = sheet(rows, "amber")
    if sum(p.normal.dot(n) for p in glass.data.polygons) < 0:
        glass.data.flip_normals()
    bar = tube([m @ Vector((x, 0.0, 0.115 - 0.09 * (x / w) ** 2)) for x in (-w, -w / 2, 0, w / 2, w)], 0.022, "maple", sides=5, subdiv=1)
    bar2 = tube([m @ Vector((0.02, y, 0.125 - 0.1 * (y / tall) ** 2)) for y in (-tall, 0, tall)], 0.02, "maple", sides=5, subdiv=1)
    return [ring, glass, bar, bar2]


# ------------------------------------------------------------------ homemarks

def ring_pts(n, f):
    return [f(TAU * i / n) for i in range(n)]


def loops_of(path, n=9):
    """The closed outlines in an SVG path (M L H V Q C and half circles A), as in src/maps/town/marks.json."""
    tok = re.findall(r"[A-Za-z]|-?[\d.]+", path)
    out, cur, i, cmd = [], [], 0, "M"

    def num(k):
        nonlocal i
        i += k
        return [float(v) for v in tok[i - k:i]]
    while i < len(tok):
        if tok[i].isalpha():
            cmd = tok[i]
            i += 1
        if cmd == "Z":
            out.append(cur)
            cur = []
            continue
        p = cur[-1] if cur else (0, 0)
        if cmd in "ML":
            cur.append(tuple(num(2)))
        elif cmd == "H":
            cur.append((num(1)[0], p[1]))
        elif cmd == "V":
            cur.append((p[0], num(1)[0]))
        elif cmd in "QC":
            v = num(4 if cmd == "Q" else 6)
            c = [p] + [tuple(v[k:k + 2]) for k in range(0, len(v), 2)]
            for k in range(1, n + 1):
                q = c
                while len(q) > 1:
                    q = [tuple(a + (b - a) * k / n for a, b in zip(u, w)) for u, w in zip(q, q[1:])]
                cur.append(q[0])
        elif cmd == "A":
            v = num(7)
            mid, half = ((p[0] + v[5]) / 2, (p[1] + v[6]) / 2), (p[0] - (p[0] + v[5]) / 2, p[1] - (p[1] + v[6]) / 2)
            for k in range(1, n):
                a = math.pi * k / n * (1 if v[4] else -1)
                cur.append((mid[0] + half[0] * math.cos(a) - half[1] * math.sin(a), mid[1] + half[0] * math.sin(a) + half[1] * math.cos(a)))
            cur.append((v[5], v[6]))
    for q in out:
        if math.dist(q[0], q[-1]) < 1e-6:
            q.pop()
    return out


def inside(p, ring):
    odd = False
    for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]):
        if (ay > p[1]) != (by > p[1]) and p[0] < (bx - ax) * (p[1] - ay) / (by - ay) + ax:
            odd = not odd
    return odd


def grown(ring, d):
    """The outline moved outwards by d."""
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))
    out = []
    for i, p in enumerate(ring):
        a, b = Vector(ring[i - 1]), Vector(ring[(i + 1) % len(ring)])
        t = (b - a).normalized()
        out.append(tuple(Vector(p) + Vector((t.y, -t.x)) * (d if area > 0 else -d)))
    return out


def slab(name, sign, y, z, r=1.42, lean=24, seed=0, squash=0.88, fill=0.80, glass=True):
    """The homemark: a slice of a great maple, thick, hand-cut, its sign filled with amber. Returns board parts, amber, and where the board stands."""
    rnd = random.Random(seed)
    ph = [rnd.uniform(0, 6) for _ in range(3)]
    out = ring_pts(56, lambda a: ((r * (1 + 0.035 * math.sin(2 * a + ph[0]) + 0.025 * math.sin(3 * a + ph[1]) + 0.012 * math.sin(7 * a + ph[2]))) * math.cos(a), r * squash * (1 + 0.03 * math.sin(2 * a + ph[1])) * math.sin(a)))
    m = Matrix.Translation((0, y, z)) @ Matrix.Rotation(math.radians(-lean), 4, "X") @ Matrix.Rotation(math.pi / 2, 4, "X")
    raw = loops_of(json.load(open(os.path.join(ROOT, "src", "maps", "town", "marks.json")))[sign])
    xs, ys = [p[0] for q in raw for p in q], [p[1] for q in raw for p in q]
    cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    k = fill * r / max(math.hypot(px - cx, (py - cy) / squash) for q in raw for px, py in q)
    loops = [[((px - cx) * k, (cy - py) * k) for px, py in q] for q in raw]
    outer = [q for q in loops if not any(q is not o and inside(q[0], o) for o in loops)]

    def curve(loops, depth, bev, mat, z=0.0):
        cu = bpy.data.curves.new("c", "CURVE")
        cu.dimensions, cu.fill_mode = "2D", "BOTH"
        cu.extrude, cu.bevel_depth, cu.bevel_resolution = depth / 2 - bev, bev, 1
        cu.offset = -bev
        for pts in loops:
            sp = cu.splines.new("POLY")
            sp.points.add(len(pts) - 1)
            sp.use_cyclic_u = True
            for p, q in zip(sp.points, pts):
                p.co = (*q, 0, 1)
        o = bpy.data.objects.new("c", cu)
        me = bpy.data.meshes.new_from_object(o)
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        me.materials.clear()
        me.materials.append(MATS[mat])
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        heart = bm.verts.layers.float_vector.new("heart")
        bm.verts.ensure_lookup_table()
        for v in bm.verts:
            v[heart] = Vector((v.co.x + 0.18, v.co.y - 0.12, 0))
            v.co.z += z
        bm.to_mesh(me)
        bm.free()
        for p in me.polygons:
            p.use_smooth = abs(p.normal.z) < 0.98
        me.transform(m)
        return o
    parts = [curve([out] + loops, 0.24, 0.03, "slab")]
    parts.append(tube([m @ Vector((px * 1.012, q * 1.012, 0)) for px, q in out + out[:1]], 0.105, "bark", sides=7, subdiv=1, wobble=0.5, seed=seed, cap=False))
    for q in outer:  # a carved line follows the sign
        big = grown(q, 0.085)
        parts.append(tube([m @ Vector((*p, 0.112)) for p in big + big[:1]], 0.022 if glass else 0.012, "maple" if glass else "soot", sides=5, subdiv=1, cap=False))
    return parts, [curve(loops, 0.10, 0.01, "amber")] if glass else [], m


def grip(h, m, r, sgn, squash=0.88):
    """The wrist post grows up into two bent ribs that hold the board like a finger and a thumb."""
    parts = []
    foot = h.at(0.12, h.b - 0.02, 0)
    for a, bend in ((38, 0.35), (-34, 0.12)):
        c = m @ Vector((sgn * r * math.cos(math.radians(a)) * 1.02, r * squash * math.sin(math.radians(a)) * 1.02, -0.02))
        q = m @ Vector((sgn * r * math.cos(math.radians(a)) * 0.80, r * squash * math.sin(math.radians(a)) * 0.86, 0.20))
        mid = foot.lerp(c, 0.5) + Vector((sgn * bend, 0.25, 0.1))
        parts.append(tube([foot + Vector((0, 0, 0.1)), mid, c + Vector((sgn * 0.10, -0.06, 0)), q], [0.15, 0.12, 0.10, 0.05], "maple", sides=7, subdiv=4, wobble=0.1, seed=a))
        parts.append(lashing(c + Vector((sgn * 0.06, -0.02, 0)), (mid - c), 0.105, turns=5))
    parts.append(log([foot, foot + Vector((0, 0, 1.0)), foot + Vector((sgn * 0.05, 0.02, 2.1))], [0.24, 0.20, 0.15], seed=4))
    return parts


# ------------------------------------------------------------------ inside the bakery

def bread(kind, at, turn=0, s=1.0):
    if kind == 0:  # round
        o = [ball(0.17 * s, "crust", (0, 0, 0.085 * s), (1, 1, 0.62), 12, 7)]
        for k in (-1, 0, 1):
            o.append(b((0.16 * s, 0.022, 0.02), "dough", (0, k * 0.06 * s, 0.178 * s), bevel=0))
    elif kind == 1:  # long
        o = [ball(0.1 * s, "crust", (0, 0, 0.07 * s), (2.3, 1, 0.8), 12, 7)]
        for k in range(4):
            o.append(b((0.03, 0.12 * s, 0.02), "dough", ((k - 1.5) * 0.1 * s, 0, 0.142 * s), (0, 0, 28), bevel=0))
    else:  # bun
        o = [ball(0.085 * s, "crust", (0, 0, 0.05 * s), (1, 1, 0.75), 9, 6)]
    for p in o:
        xf(p, at, (0, 0, turn))
    return o


def sack(s=1.0, full=1.0):
    prof = [(0.20, 0), (0.27, 0.06), (0.29, 0.25), (0.25, 0.46 * full), (0.12, 0.60 * full), (0.09, 0.65 * full), (0.15, 0.74 * full), (0.10, 0.75 * full)]
    return [lathe([(r * s, z * s) for r, z in prof], "linen", sides=12), tube([(0.1 * s * math.cos(a), 0.1 * s * math.sin(a), 0.645 * full * s) for a in (TAU * i / 10 for i in range(11))], 0.018, "wool", sides=5, subdiv=1, cap=False)]


def basket(what="apple", seed=0, s=1.0):
    rnd = random.Random(seed)
    o = [lathe([(0.2 * s, 0), (0.27 * s, 0.24 * s), (0.29 * s, 0.26 * s), (0.25 * s, 0.24 * s), (0.18 * s, 0.05)], "plank", sides=14)]
    for z, r in ((0.05, 0.225), (0.15, 0.255), (0.25, 0.285)):
        o.append(tube([(r * s * math.cos(a), r * s * math.sin(a), z * s) for a in (TAU * i / 14 for i in range(15))], 0.022, "maple", sides=5, subdiv=1, cap=False))
    for i in range(11 if what == "apple" else 6):
        a, r = i * 2.4, 0.055 * s * math.sqrt(i) * 1.25
        o.append(ball(0.062 * s, what, (r * math.cos(a), r * math.sin(a), (0.27 - r * 0.5) * s), (1, 1, 0.9), 8, 6))
    return o


def oven():
    """A clay dome on a stone foot. Its mouth is the warmest place in the village."""
    p = [chisel((1.95, 1.8, 0.62), "stone", 91, cuts=6, depth=(0.86, 0.97), bevel=0.05)]
    dome = lathe([(0.92, 0.56), (0.95, 0.72), (0.90, 1.0), (0.76, 1.3), (0.52, 1.52), (0.24, 1.62), (0.05, 1.64)], "clay", sides=22)
    p.append(dome)
    # mouth: an arch of clay blocks standing proud of the dome, black inside, coals glowing at the back
    for i in range(9):
        a = math.pi * i / 8
        p.append(b((0.17, 0.24, 0.20), "clay", (0.44 * math.cos(a), -0.86, 0.74 + 0.42 * math.sin(a)), (0, 90 - math.degrees(a), 0), bevel=0.03))
    arch = [(0.36 * math.cos(math.pi * i / 10), 0.72 + 0.36 * math.sin(math.pi * i / 10)) for i in range(11)] + [(-0.36, 0.62), (0.36, 0.62)]
    p.append(prism(arch, 0.06, "fire", bevel=0, loc=(0, -0.90, 0)))
    p.append(b((1.15, 0.36, 0.09), "stone", (0, -1.0, 0.58), bevel=0.03))
    for i in range(5):  # two logs and coals in front of the glow
        p.append(ball(0.06 + 0.015 * (i % 2), "soot", (-0.24 + i * 0.12, -0.93, 0.68), (1, 0.7, 0.8), 7, 5))
    p.append(log([(-0.2, -0.95, 0.74), (0.22, -0.95, 0.70)], 0.045, "bark", sides=6))
    p.append(tube([(0.95 * math.cos(a), 0.95 * math.sin(a), 0.80) for a in (TAU * i / 24 for i in range(25))], 0.035, "clay", sides=6, subdiv=1, cap=False))
    return p


def table(w=1.7, d=0.82, tall=0.86):
    p = [b((w, d / 3 - 0.012, 0.085), "plank", (0, (k - 1) * d / 3, tall - 0.085), bevel=0.02) for k in range(3)]
    for x in (-1, 1):
        p.append(log([(x * (w / 2 - 0.12), -d * 0.42, 0), (x * (w / 2 - 0.2), 0, tall * 0.55), (x * (w / 2 - 0.14), -d * 0.36, tall - 0.08)], 0.05, sides=6))
        p.append(log([(x * (w / 2 - 0.12), d * 0.42, 0), (x * (w / 2 - 0.2), 0, tall * 0.55), (x * (w / 2 - 0.14), d * 0.36, tall - 0.08)], 0.05, sides=6))
    return p


def stool(r=0.2, tall=0.42):
    return [cyl(r, 0.07, "plank", 12, 0.02, 1, loc=(0, 0, tall - 0.07))] + [log([(math.cos(a) * r * 0.95, math.sin(a) * r * 0.95, 0), (math.cos(a) * r * 0.5, math.sin(a) * r * 0.5, tall - 0.05)], 0.026, sides=5) for a in (0.4, 2.5, 4.6)]


def jug(s=1.0, mat="teal"):
    return [lathe([(0.09 * s, 0), (0.15 * s, 0.09 * s), (0.155 * s, 0.17 * s), (0.08 * s, 0.29 * s), (0.10 * s, 0.35 * s), (0.075 * s, 0.35 * s)], mat, sides=14),
            tube([(0.09 * s, 0, 0.31 * s), (0.2 * s, 0, 0.27 * s), (0.15 * s, 0, 0.13 * s)], 0.018 * s, mat, sides=5)]


def loaf_home():
    """Nell's home and bakery. The warm hand is her open kitchen, the quiet hand is where she sleeps."""
    warm = Hand(1, 2.5, 2.9, 36, 3.0, 2.75, 3.25, 1.05, 1.9, 87, skew=0.25, fingers=4, each=3, seed=3, eyes=((-0.86, 0.5, 0.24, 0.05), (-0.22, 0.5, 0.24, 0.05)))
    quiet = Hand(-1, 2.5, 2.7, 27, 2.35, 2.05, 2.3, 0.95, 1.3, 78, skew=0.2, foot=0.40, fingers=3, each=3, seed=8, eyes=((-0.72, 1 / 3, 0.28, 0.06), (0.02, 1 / 3, 0.28, 0.06)))
    p = []
    for h in (warm, quiet):
        hood(h)
        lip(h, 0.115 if h is warm else 0.10)
        p += plinth(h, h.seed)
        p.append(shell(h))
        p += boards(h, 0.02)
        for e in h.eyes:
            p += eye(h, e[0], e[1], 0.42 if h is warm else 0.36, 0.25 if h is warm else 0.22)
    p += ribs(warm, (-1.05, -0.62, -0.18, 0.26, 0.70, 1.10))
    p += ribs(quiet, (-0.95, -0.42, 0.12, 0.66), tips=0.5, r=0.065)

    # ---- the board
    bp, amber, m = slab("board", "loaf", 3.15, 1.98, seed=2)
    p += grip(warm, m, 1.42, 1) + grip(quiet, m, 1.42, -1)

    # ---- warm hand: posts and a bowed beam carry the rolled mats that close it at night
    W, F = warm, warm.foot
    post = lambda y, r, tall, s: log([W.at(0.10, y, 0.02), W.at(0.06, y, 1.2), W.at(0.10, y, tall)], [r * 1.15, r, r * 0.95], seed=s)
    p += [post(-2.93, 0.17, 2.9, 1), post(0.15, 0.12, 2.72, 2), post(1.45, 0.11, 2.62, 3)]
    p.append(log([W.at(0.08, -3.05, 2.62), W.at(0.02, -1.5, 2.80), W.at(0.02, 0.2, 2.82), W.at(0.06, 1.6, 2.72), W.at(0.16, 2.95, 2.45)], [0.12, 0.13, 0.13, 0.12, 0.10], sides=8, seed=6))
    for y in (-2.93, 0.15, 1.45):
        p.append(lashing(W.at(0.06, y, 2.62 if y < -1 else 2.68), (0, 0, 1), 0.15 if y < -1 else 0.13, turns=5))
    # straw mats rolled up under the beam; let down they close the kitchen for the night
    for y0, y1 in ((-2.72, 0.02), (0.30, 1.34)):
        rope([W.at(0.0, y0 + (y1 - y0) * i / 12, 2.58 - 0.02 * math.sin(i * 1.3)) for i in range(13)], [Vector((0, 0, 1))] * 13, [0.125] * 13, lambda u, i: (0.92, 0.78, 0.58), 0.2, sides=8, spread=180, tips=(True, True))
        for f in (0.15, 0.85):
            p.append(lashing(W.at(0.0, y0 + (y1 - y0) * f, 2.63), W.at(0, 1) - W.at(0, 0), 0.15, turns=2))
    # counter on a low wall, open entry, then a wall that shields the oven
    n = 5
    for i in range(n):
        y0 = -2.78 + i * 2.8 / n
        for row in range(2):
            s = chisel((2.8 / n * (1.02 if row else 0.98), 0.34, 0.30), "stone", 300 + i * 2 + row, cuts=4, depth=(0.88, 0.98), bevel=0.035)
            s.data.transform(W.m @ Matrix.Translation((0.12, y0 + 0.28 + (0.12 if row else 0), 0.10 + row * 0.29 + 0.02)) @ Matrix.Rotation(HALF, 4, "Z"))
            if W.side < 0:
                s.data.flip_normals()
            p.append(s)
    for k in range(2):
        o = b((3.0, 0.30, 0.10), "plank", (0, (k - 0.5) * 0.31, 0), bevel=0.03, seg=2)
        o.data.transform(W.m @ Matrix.Translation((0.06, -1.42, 0.78)) @ Matrix.Rotation(HALF, 4, "Z"))
        p.append(o)
    rows = [[W.at(0.14, y, z) for y in (1.45, 1.85, 2.3, 2.85)] for z in (0.3, 0.9, 1.5, 2.1, 2.6)]
    s = sheet(rows, "lime")
    p.append(s)
    rows = [[W.at(0.30, y, z) for y in (1.45, 1.85, 2.3, 2.85)] for z in (0.3, 0.9, 1.5, 2.1, 2.6)]
    s2 = sheet(rows, "lime")
    for q, dx in ((s, -1), (s2, 1)):
        if sum(f.normal.dot(W.m.to_3x3() @ Vector((dx, 0, 0))) for f in q.data.polygons) < 0:
            q.data.flip_normals()
    p.append(s2)
    p += W.put([chisel((1.35, 0.55, 0.22), "stone", 77, cuts=5, depth=(0.86, 0.97), bevel=0.05)], -0.30, 0.8)  # step
    # oven, its pipe from an old machine
    p += W.put(oven(), 1.62, 1.22, F - 0.10, 24)
    top = W.on(0.36, 0.60, 0.0)
    base = W.at(1.70, 1.30, 1.9)
    tip = Vector((top.x + 0.10, top.y + 0.1, 5.15))
    p.append(tube([base, base.lerp(top, 0.6), Vector((tip.x, tip.y, top.z + 0.35)), tip], [0.20, 0.19, 0.19, 0.19], "red", sides=12, subdiv=5))
    for z in (top.z + 0.42, tip.z - 0.12):
        p.append(cyl(0.27, 0.10, "red", 12, 0.02, 1, loc=(tip.x, tip.y, z)))
    for k in range(6):
        a = TAU * k / 6
        p.append(cyl(0.032, 0.14, "iron", 6, 0.006, 1, loc=(tip.x + 0.225 * math.cos(a), tip.y + 0.225 * math.sin(a), top.z + 0.40)))
    for k in range(4):
        a = TAU * k / 4 + 0.4
        p.append(b((0.05, 0.03, 0.26), "iron", (tip.x + 0.19 * math.cos(a), tip.y + 0.19 * math.sin(a), tip.z - 0.04), (0, 0, math.degrees(a)), bevel=0.008))
    p.append(lathe([(0.36, 0), (0.33, 0.05), (0.12, 0.19), (0.05, 0.28), (0.02, 0.30)], "red", sides=14, loc=(tip.x, tip.y, tip.z + 0.2)))
    # table with the morning's dough
    p += W.put(table(), 1.42, -1.05, F - 0.06, 90)
    T = F - 0.06 + 0.86
    for i, (x, y, s) in enumerate(((1.30, -1.55, 1.15), (1.62, -1.35, 0.9), (1.25, -1.18, 1.0))):
        p.append(ball(0.13 * s, "dough", W.at(x, y, T + 0.06 * s), (1, 1, 0.62), 12, 7))
    p += [xf(o, W.at(1.42, -0.72, T), (0, 0, 60)) for o in (cyl(0.055, 0.44, "plank", 10, 0.012, 1, loc=(-0.22, 0, 0.055), rot=(0, 90, 0)), cyl(0.022, 0.70, "maple", 8, 0.006, 1, loc=(-0.35, 0, 0.055), rot=(0, 90, 0)))]
    p += [xf(o, W.at(1.66, -0.42, T)) for o in jug(0.8)]
    p += [xf(o, W.at(1.20, -0.36, T)) for o in (lathe([(0.10, 0), (0.19, 0.10), (0.21, 0.12), (0.18, 0.12), (0.10, 0.05)], "clay", sides=14), ball(0.155, "dough", (0, 0, 0.09), (1, 1, 0.4)))]
    # shelves follow the round wall
    rnd = random.Random(5)
    for j, (t, z) in enumerate(((0.10, 1.05), (0.30, 1.62))):
        inner, outer = [], []
        for i in range(13):
            th = -1.18 + 1.25 * i / 12
            q = W.surf(th, t)
            f = 1 - 0.26 / math.hypot(q.x, q.y)
            g = 1 - 0.60 / math.hypot(q.x, q.y)
            outer.append(W.at(q.x * f, q.y * f, z))
            inner.append(W.at(q.x * g, q.y * g, z))
        up = Vector((0, 0, 0.055))
        o = sheet([[v + up for v in outer], [v + up for v in inner], inner, outer], "plank")
        if sum(f.normal.z * f.area for f in o.data.polygons if abs(f.normal.z) > 0.5 and f.center.z > z + 0.03) < 0:
            o.data.flip_normals()
        p.append(o)
        for i in range(0, 12, 1):
            c = (outer[i] + inner[i] + outer[i + 1] + inner[i + 1]) / 4 + up
            k = (i * 5 + j * 2) % 7
            if k in (0, 1, 3, 5):
                p += bread(0 if k < 2 else 1, c, rnd.uniform(0, 90), 0.92)
            elif k == 2:
                p += [xf(o, c, (0, 0, rnd.uniform(0, 360))) for o in jug(0.72, "clay" if j else "teal")]
            elif k == 4:
                p += bread(2, c + Vector((0.05, 0.03, 0)), 0) + bread(2, c - Vector((0.07, 0.04, 0)), 0)
    # hanging along the beam: ladle, two pans, a string of apple rings
    hang = lambda y, z0: (W.at(0.24, y, 2.72), W.at(0.24, y, z0))
    for y, r in ((-2.25, 0.17), (-1.8, 0.13)):
        a, c = hang(y, 2.28)
        p.append(tube([a, c], 0.012, "iron", sides=5, subdiv=1))
        p += [xf(o, c, (90, 0, W.turn() + 90)) for o in (cyl(r, 0.07, "copper", 16, 0.015, 1, loc=(0, -r - 0.02, -0.03)),)]
    a, c = hang(-1.2, 2.34)
    p.append(tube([a, c], 0.012, "iron", sides=5, subdiv=1))
    p += [xf(o, c) for o in (lathe([(0.03, 0.02), (0.15, -0.05), (0.16, -0.08), (0.10, -0.08)], "copper", sides=12), lathe([(0.06, -0.38), (0.115, -0.32), (0.13, -0.18), (0.10, -0.08)], "amber", sides=10), cyl(0.085, 0.035, "copper", 10, 0.008, 1, loc=(0, 0, -0.41)))]
    a, c = hang(-0.55, 1.75)
    p.append(tube([a, c], 0.010, "linen", sides=4, subdiv=1))
    for i in range(9):
        q = a.lerp(c, 0.14 + 0.095 * i)
        p.append(ball(0.052, "apple", q, (1, 1, 0.42), 8, 5))
    # by the entry: sacks, baskets of apples, the long peel
    p += W.put(sack(1.0), 0.75, -2.15, F - 0.06) + W.put(sack(0.92, 0.9), 1.25, -2.12, F - 0.06, 20)
    p += W.put(stool(), 0.72, -0.62, F - 0.06)
    p.append(log([W.at(0.55, 1.75, F), W.at(0.42, 2.0, 2.25)], 0.024, "plank", sides=6))
    o = b((0.34, 0.03, 0.46), "plank", bevel=0.02)
    xf(o, W.at(0.415, 2.02, 2.15), (0, 0, W.turn() + 90))
    p.append(o)

    # ---- quiet hand: closed, with one round-headed door
    Q = quiet
    dc, dw, dt = -0.62, 1.16, 2.24
    p += wall(Q, 0.30, (dc, dw, dt + Q.foot - 0.12))
    zb = Q.foot - 0.12
    fr = [Q.at(0.22, dc - dw / 2 - 0.05, zb - 0.15)] + [Q.at(0.22, dc - (dw / 2 + 0.05) * math.cos(math.pi * i / 10), zb + dt - dw / 2 + (dw / 2 + 0.05) * math.sin(math.pi * i / 10)) for i in range(11)] + [Q.at(0.22, dc + dw / 2 + 0.05, zb - 0.15)]
    p.append(tube(fr, 0.095, "maple", sides=7, subdiv=1))
    p += Q.put([chisel((1.45, 0.60, 0.24), "stone", 78, cuts=5, depth=(0.86, 0.97), bevel=0.05)], -0.22, dc)
    p += Q.put([chisel((1.2, 0.45, 0.14), "stone", 79, cuts=5, depth=(0.86, 0.97), bevel=0.04)], -0.62, dc)
    p.append(log([Q.at(0.10, -2.28, 0.02), Q.at(0.06, -2.28, 1.1), Q.at(0.10, -2.26, 2.05)], [0.16, 0.14, 0.12], seed=9))
    p.append(lashing(Q.at(0.09, -2.27, 1.75), (0, 0, 1), 0.13, turns=5))
    # a round window beside the door, and under it the sill with the loaf for Oswin
    c = Q.at(0.24, 1.02, 1.62)
    q = [xf(tube([(0.36 * math.cos(a), 0, 0.36 * math.sin(a)) for a in (TAU * i / 20 for i in range(21))], 0.065, "maple", sides=7, subdiv=1, cap=False))]
    q.append(cyl(0.35, 0.04, "amber", 20, 0, 0, loc=(0, 0.02, 0), rot=(90, 0, 0)))
    q.append(tube([(-0.35, -0.03, 0.02), (0, -0.05, 0), (0.35, -0.03, 0.02)], 0.026, "maple", sides=5, subdiv=1))
    q.append(tube([(0.03, -0.03, -0.35), (0, -0.05, 0), (-0.02, -0.03, 0.35)], 0.026, "maple", sides=5, subdiv=1))
    q.append(b((1.15, 0.34, 0.075), "plank", (0, -0.12, -0.68), bevel=0.025, seg=2))
    for x in (-0.4, 0.4):
        q.append(log([(x, -0.02, -0.95), (x, -0.22, -0.66)], 0.035, sides=5))
    for o in q:
        xf(o, c, (0, 0, Q.turn() + 90))
    p += q
    # a bed glimpsed through the door: quilt in her colour, a candle on the shelf
    p += Q.put([b((1.0, 1.75, 0.38), "maple", bevel=0.04), b((0.94, 1.66, 0.16), "linen", (0, 0, 0.36), bevel=0.07, seg=3), b((0.98, 1.18, 0.10), "wool", (0, -0.26, 0.47), bevel=0.045, seg=3), ball(0.22, "linen", (0, 0.62, 0.56), (1.6, 0.9, 0.5))], 1.15, 0.55, Q.foot - 0.06, 78)
    p += Q.put([b((0.42, 0.36, 0.5), "plank", bevel=0.03), cyl(0.035, 0.13, "dough", 8, 0.006, 1, loc=(0, 0, 0.5)), ball(0.035, "fire", (0, 0, 0.665), (0.8, 0.8, 1.5), 8, 6)], 1.35, -0.95, Q.foot - 0.06)

    # ---- around the house
    back = lambda h, th, off: h.on(th, 0.02, off)
    s = back(quiet, -0.95, 0.72)
    turn = math.degrees(math.atan2(s.y - quiet.at(0.6, 0).y, s.x - quiet.at(0.6, 0).x)) + 90
    bench = [b((1.75, 0.46, 0.08), "plank", (0, 0, 0.42), bevel=0.025, seg=2)] + [log([(x, 0, 0), (x * 0.95, 0, 0.42)], 0.085, sides=6) for x in (-0.68, 0.68)]
    for o in bench:
        xf(o, (s.x, s.y, 0), (0, 0, turn))
    p += bench
    ax = Vector((math.cos(math.radians(turn)), math.sin(math.radians(turn)), 0))
    for k in (-1, 0, 1):
        skep(s + ax * k * 0.56 + Vector((0, 0, 0.5 - s.z)), (0.98, 1.08, 0.94)[k + 1], k + 5)
        front = Vector((ax.y, -ax.x, 0))
        p.append(b((0.12, 0.09, 0.055), "soot", (*(s + ax * k * 0.56 + front * 0.275).xy, 0.52), (0, 0, turn), bevel=0.02))
    # wood for the oven, split and stacked where the warm hand keeps it dry
    rnd = random.Random(11)
    for row in range(4):
        for k in range(8 - row):
            c = back(warm, -0.18 + (k + row * 0.5) * 0.082, 0.50)
            c.z = 0.11 + row * 0.185
            d = (warm.m.to_3x3() @ warm.norm(-0.18 + k * 0.082, 0.05))
            d.z = 0
            d.normalize()
            p.append(tube([c - d * 0.24, c + d * 0.24], 0.098 * rnd.uniform(0.86, 1.05), "bark", sides=7, subdiv=1))
            p.append(tube([c + d * 0.225, c + d * 0.252], 0.082, "slab", sides=7, subdiv=1))
    for k, (x, y) in enumerate(((-0.42, -2.35), (-0.50, -1.70))):
        p += W.put(basket("apple" if k == 0 else "leafy", k), x, y, 0)
    p += Q.put(jug(1.5, "clay"), -0.42, 0.42)
    coil(Q.at(0.10, -1.62, 1.35), 0.24, 3, 0.04, Q.m.to_3x3() @ Vector((-1, 0, 0)), 2)
    p.append(tube([Q.at(0.32, -1.62, 1.58), Q.at(0.02, -1.62, 1.60)], 0.03, "maple", sides=6, subdiv=1))
    coil(W.at(-0.55, 2.15, 0.0), 0.34, 4, 0.05, seed=4)

    # ---- parts that move
    pw = (dw - 0.04) / 5
    leaf = []
    for k in range(5):
        x = pw * (k + 0.5)
        tall = dt - dw / 2 + math.sqrt(max(0, (dw / 2) ** 2 - (x - dw / 2) ** 2)) - 0.03
        leaf.append(b((pw - 0.012, 0.07, tall), "teal", (x, 0, 0), bevel=0.015))
    for z in (0.5, 1.5):
        leaf.append(b((dw * 0.86, 0.025, 0.08), "iron", (dw * 0.45, -0.045, z), bevel=0.008))
    leaf.append(tube([(dw - 0.2, -0.04, 1.02), (dw - 0.2, -0.13, 1.05), (dw - 0.2, -0.13, 1.17), (dw - 0.2, -0.04, 1.2)], 0.02, "iron", sides=5))
    hinge = Q.at(0.27, dc - dw / 2, zb + 0.02) if Q.side > 0 else Q.at(0.27, dc + dw / 2, zb + 0.02)
    return {"loaf": p + bp + amber, "loaf_door": leaf}, {"loaf_door": (hinge, Q.turn() + 90)}, [
        (W.at(0.75, 0.55, 1.35), 260, 0.25), (W.at(0.75, -1.25, 1.95), 230, 0.15), (W.at(1.5, -1.6, 1.9), 150, 0.3), (Q.at(1.1, -0.75, 1.25), 140, 0.12), (Q.at(1.2, 0.7, 1.7), 90, 0.3)], (warm, quiet)


# ------------------------------------------------------------------ a home being built

STRAWY = lambda u, i: (1.0, 0.90, 0.68)


def ladder(a, c, wide=0.5, rung=0.32):
    """Two maple poles and rungs, from a on the ground to c."""
    a, c = Vector(a), Vector(c)
    d = (c - a).normalized()
    s = d.cross(Vector((0, 0, 1))).normalized() * wide / 2
    p = [log([a - d * 0.05 + s * k, (a + c) / 2 + s * k * 0.95, c + d * 0.35 + s * k * 0.9], [0.05, 0.045, 0.036], seed=k + 3) for k in (-1, 1)]
    for i in range(1, int((c - a).length / rung) + 1):
        q = a + d * rung * i
        p.append(cyl(0.026, wide + 0.10, "plank", 6, 0.005, 1))
        p[-1].data.transform(Matrix.Translation(q - s * 1.1) @ s.to_track_quat("Z", "Y").to_matrix().to_4x4())
        if i % 2:
            p += [lashing(q + s * k, d, 0.05, "linen", 2, 0.014) for k in (-1, 1)]
    return p


def drum(r=0.62, wide=0.7):
    """The village's evenings: every length of rope its people have twisted, wound on one drum and waiting."""
    p = []
    for y in (-wide / 2 - 0.05, wide / 2 + 0.05):
        for k in range(3):
            w = r * 0.66
            p.append(b((w - 0.015, 0.06, 2 * r * (1.0 if k == 1 else 0.80)), "plank", ((k - 1) * w, y, r + 0.18 - r * (1.0 if k == 1 else 0.80)), bevel=0.02))
        p.append(tube([(r * 0.98 * math.cos(a), y, r + 0.18 + r * 0.98 * math.sin(a)) for a in (TAU * i / 20 for i in range(21))], 0.05, "maple", sides=6, subdiv=1, cap=False))
        for x in (-1, 1):
            p.append(log([(x * r * 0.95, y * 1.22, 0), (x * 0.05, y * 1.22, r + 0.26)], 0.055, seed=x + 2))
    p.append(cyl(0.055, wide * 1.5, "maple", 8, 0.01, 1, loc=(0, wide * 0.75, r + 0.18), rot=(90, 0, 0)))
    p.append(tube([(0, -wide * 0.75, r + 0.18), (0.02, -wide * 0.92, r + 0.18), (0.36, -wide * 0.92, r + 0.10), (0.38, -wide * 1.15, r + 0.10)], 0.028, "iron", sides=6, subdiv=1))
    return p


def coiled(at, turn, r=0.44, wide=0.62, thick=0.082, rounds=7):
    """The rope on that drum."""
    m = Matrix.Translation(at) @ Matrix.Rotation(math.radians(turn), 4, "Z")
    P, O = [], []
    for i in range(rounds * 14 + 1):
        a, y = TAU * i / 14, (i / (rounds * 14) - 0.5) * (wide - thick)
        q = Vector((math.cos(a), 0, math.sin(a)))
        P.append(m @ (q * r + Vector((0, y, 0.80))))
        O.append(m.to_3x3() @ q)
    rope(P, O, [thick] * len(P), STRAWY, sides=6, spread=120, tips=(True, True))


def stook(at, n=5, seed=0):
    """Bundles of golden grass set up to dry, leaning on each other, each tied about its waist."""
    p, rnd = [], random.Random(seed)
    for k in range(n):
        a = TAU * k / n + rnd.uniform(-0.2, 0.2)
        d, s = Vector((math.cos(a), math.sin(a), 0)), rnd.uniform(0.92, 1.1)
        P = [Vector(at) + d * (0.46 - 0.36 * z) * s + Vector((0, 0, z * s)) for z in (0, 0.3, 0.72, 0.95, 1.18, 1.34)]
        rope(P, [d] * 6, [0.20 * s, 0.16 * s, 0.095 * s, 0.14 * s, 0.17 * s, 0.10 * s], lambda u, i, w=rnd.uniform(0.88, 1.05): (w, 0.90 * w, 0.72 * w), rnd.random(), sides=9, spread=180, tips=(False, True))
        p.append(lashing(P[2], P[3] - P[1], 0.098 * s, "wool", 3, 0.018))
    return p


def trough():
    """Maple is steamed here until it bends: a long box over a fire, the boiler a tank from an old machine. Lies along Y."""
    p = []
    for y in (-1.25, 0, 1.25):
        p += [chisel((0.36, 0.30, 0.44), "stone", 640 + int(y * 4) + k, cuts=5, depth=(0.86, 0.97), bevel=0.05, loc=(k * 0.27, y, -0.03)) for k in (-1, 1)]
        p.append(b((0.86, 0.12, 0.09), "maple", (0, y, 0.41), bevel=0.02))
    for x in (-0.25, 0.25):
        p.append(b((0.06, 3.5, 0.40), "plank", (x, 0, 0.50), bevel=0.015))
    p.append(b((0.46, 3.44, 0.05), "plank", (0, 0, 0.50), bevel=0.01))
    for i in range(5):  # lids; one stands open, and the ribs' ends look out
        if i == 1:
            p.append(b((0.60, 0.66, 0.045), "plank", (0.42, -1.38 + i * 0.69, 0.62), (0, 68, 4), bevel=0.012))
            continue
        p.append(b((0.62, 0.67, 0.05), "plank", (0, -1.38 + i * 0.69, 0.90), (0, 0, (-1) ** i * 1.2), bevel=0.012))
        p.append(b((0.10, 0.30, 0.05), "maple", (0, -1.38 + i * 0.69, 0.95), bevel=0.012))
    for k, x in enumerate((-0.12, 0.02, 0.14)):
        p.append(log([(x, -1.1, 0.64 + k * 0.05), (x, -2.35 - k * 0.12, 0.66 + k * 0.05)], 0.05, seed=k))
    # boiler
    p += [cyl(0.34, 0.75, "red", 16, 0.05, 2, loc=(0, 2.35, 0.36)), cyl(0.37, 0.07, "red", 16, 0.015, 1, loc=(0, 2.35, 0.55)), cyl(0.37, 0.07, "red", 16, 0.015, 1, loc=(0, 2.35, 0.92)), lathe([(0.34, 0), (0.28, 0.12), (0.10, 0.18), (0.09, 0.26), (0.02, 0.28)], "copper", sides=14, loc=(0, 2.35, 1.11))]
    p.append(tube([(0, 2.05, 0.95), (0, 1.9, 1.0), (0, 1.78, 0.9), (0, 1.70, 0.72)], 0.055, "copper", sides=8))
    p += [chisel((0.32, 0.24, 0.38), "stone", 660 + k, cuts=5, depth=(0.86, 0.97), bevel=0.04, loc=(0.42 * math.cos(a), 2.35 + 0.42 * math.sin(a), -0.03), rot=(0, 0, math.degrees(a) + 90)) for k, a in enumerate((0.3, 1.5, 2.6, 3.7, 5.2))]
    p += [ball(0.10, "fire", (0.10 * math.cos(k * 2.1), 2.35 + 0.10 * math.sin(k * 2.1), 0.14), (1, 1, 1.5), 7, 5) for k in range(3)]
    return p


def needle(at, d, up=(0, 0, 1)):
    """An arm long, of maple, its eye and tip dark from years of hands."""
    d = Vector(d).normalized()
    at = Vector(at)
    return [tube([at, at + d * 0.12, at + d * 0.45, at + d * 0.62, at + d * 0.75], [0.028, 0.045, 0.036, 0.026, 0.006], "slab", sides=6, subdiv=2)]


def paddle(at, turn, lean=70):
    p = [b((0.24, 0.06, 0.36), "plank", (0, 0, 0), bevel=0.025, seg=2), cyl(0.03, 0.36, "maple", 7, 0.008, 1, loc=(0, 0, -0.34))]
    for o in p:
        xf(o, (0, 0, 0.36))
        xf(o, (0, 0, 0), (90 - lean, 0, 0))
        xf(o, at, (0, 0, turn))
    return p


def turned_over(obs, hands):
    """The same home with its hands the other way round."""
    m = Matrix.Diagonal((-1, 1, 1, 1))
    for o in obs:
        o.data.transform(m)
        o.data.flip_normals()
    for h in hands:
        h.m, h.side = m @ h.m, -h.side
    BLOCKS[:] = [(-x, y) for x, y in BLOCKS]


def site_home():
    """The house nobody will say who it is for. Its board has a plain hole where the sign belongs; the quiet hand is half roped, the warm one
    is still bare ribs. Here everything people do to raise a home can be seen at once."""
    warm = Hand(1, 2.5, 2.9, 36, 2.9, 2.6, 3.0, 1.05, 1.8, 84, skew=0.25, fingers=4, each=3, seed=5)
    quiet = Hand(-1, 2.5, 2.7, 27, 2.4, 2.1, 2.4, 0.95, 1.3, 78, skew=0.2, foot=0.40, fingers=3, each=3, seed=12)
    p = []
    hood(warm, 2 / 12, whole=True, fresh=True)
    hood(quiet, 5 / 9, whole=True, fresh=True)
    for h in (warm, quiet):
        p += plinth(h, h.seed)
    p += [o for i, o in enumerate(boards(quiet, 0.02)) if i % 7 != 3]
    p += boards(warm, 0.02)[:7]
    bearers = [warm.at(x, y, 0.22) for x in (0.4, 1.4, 2.3) for y in (-2.4 + x * 0.3, 2.3 - x * 0.35)]
    p += [log(bearers[i:i + 2], 0.10, seed=i) for i in (0, 2, 4)]
    p += ribs(warm, (-1.08, -0.70, -0.30, 0.10, 0.50, 0.90, 1.22), tips=0.35, r=0.085)
    p += ribs(quiet, (-0.95, -0.42, 0.12, 0.66, 1.1), tips=0.35, r=0.075)
    for h, ts in ((warm, (0.36, 0.62, 0.90)), (quiet, (0.72, 0.93))):  # withies hold the ribs apart until the ropes do
        for t in ts:
            ends = (-1.2, 1.3)
            P = [h.on(ends[0] + (ends[1] - ends[0]) * i / 12, t, -0.15) for i in range(13)]
            p.append(tube(P, 0.034, "bark", sides=5, subdiv=2, wobble=0.1, seed=3))
            for th in ((-1.08, -0.70, -0.30, 0.10, 0.50, 0.90) if h is warm else (-0.95, -0.42, 0.12, 0.66, 1.1)):
                p.append(lashing(h.on(th, t, -0.19), h.on(th, t + 0.04) - h.on(th, t - 0.04), 0.095, "linen", 2, 0.02))
    bp, _, m = slab("board", "unfinished", 3.15, 1.98, seed=6, fill=0.62, glass=False)
    p += bp + grip(warm, m, 1.42, 1) + grip(quiet, m, 1.42, -1)
    # both rib-hands are propped while the ropes are still missing
    for y in (-1.7, 0.6):
        top = warm.on(-0.62 if y < 0 else 0.22, 0.97, -0.3)
        p.append(log([(top.x - 0.2, top.y, 0), top], [0.085, 0.07], seed=int(y * 3)))
        p.append(lashing(top - Vector((0, 0, 0.1)), (0, 0, 1), 0.075, "wool", 4))
    # platform on trestles inside the warm hand
    P0 = warm.at(1.05, -0.2)
    t0 = warm.turn() + 90
    plat = []
    for x in (-1.05, 1.05):
        for y in (-1, 1):
            plat.append(log([(x, y * 0.48, 0), (x, y * 0.20, 1.62)], 0.055, seed=y + 4))
        plat += [log([(x, -0.42, 1.52), (x, 0.42, 1.52)], 0.055, seed=2), log([(x, -0.38, 0.55), (x, 0.38, 0.55)], 0.035, seed=5)]
        plat += [lashing((x, y * 0.22, 1.52), (0, 0, 1), 0.07, "linen", 3) for y in (-1, 1)]
    plat += [b((3.1, 0.27, 0.06), "plank", (0.06 * k, (k - 1) * 0.29, 1.58), (0, 0, k - 1), bevel=0.015) for k in range(3)]
    plat += [xf(o, (0.95, 0.05, 1.64)) for o in basket("leafy", 4, 0.8)[:3]]
    for o in plat:
        o.data.transform(Matrix.Translation((P0.x, P0.y, warm.foot - 0.06)) @ Matrix.Rotation(math.radians(t0 + 90), 4, "Z"))
    p += plat
    foot = warm.at(-0.75, 1.35, 0)
    p += ladder(foot, warm.at(0.35, 0.75, warm.foot + 1.62))
    # the seat a roper hangs in, let down on two cords from the rib tips
    hung = -0.42
    c = quiet.on(hung, 0.44, 0.62)
    along = (quiet.on(hung + 0.2, 0.44) - quiet.on(hung - 0.2, 0.44)).normalized()
    outw = quiet.m.to_3x3() @ quiet.norm(hung, 0.44)
    outw.z = 0
    outw.normalize()
    seat = b((0.78, 0.32, 0.055), "plank", (0, 0, 0), bevel=0.02)
    seat.data.transform(Matrix((along, -outw, (0, 0, 1))).transposed().to_4x4())
    seat.data.transform(Matrix.Translation(c))
    p.append(seat)
    for k, q in ((-1, hung - 0.12), (1, hung + 0.12)):
        a = c + along * 0.34 * k
        over = quiet.on(q, 0.80, 0.05)
        p.append(tube([a - Vector((0, 0, 0.04)), a + Vector((0, 0, 0.7)), over + outw * 0.12, over, quiet.on(q, 0.96, -0.2)], 0.021, "linen", sides=5, subdiv=3))
    # the course being sewn: it leaves the wall, runs through the ring and back to the drum
    t = 5.5 / 9
    run = [quiet.on(-1.25 + (0.62 + 1.25) * i / 14, t, 0.02) for i in range(15)]
    outs = [quiet.m.to_3x3() @ quiet.norm(-1.25 + (0.62 + 1.25) * i / 14, t) for i in range(15)]
    ring, dr = Vector((-6.05, 2.05, 1.72)), Vector((-6.9, -0.35, 0))
    off = run[-1]
    hangs = [off.lerp(ring, k / 7) - Vector((0, 0, 1.1 * math.sin(math.pi * k / 7) ** 1.0 * 0.45)) for k in range(1, 7)]
    end = dr + Vector((0.0, 0.40, 1.22))
    hangs += [ring] + [ring.lerp(end, k / 6) - Vector((0, 0, 0.42 * math.sin(math.pi * k / 6))) for k in range(1, 7)]
    path = run + hangs
    rope(path, outs + [Vector((0, 0, 1))] * len(hangs), [0.19] * 13 + [0.15, 0.12] + [0.088] * len(hangs), STRAWY, sides=8, spread=180, tips=(True, True))
    p += needle(quiet.on(-0.30, t - 0.01, 0.20), quiet.m.to_3x3() @ Vector((0.45, 0.35, 0.75)))
    # three poles carry a ring from an old machine; rope pulled through it is always the same girth
    for k in range(3):
        a = TAU * k / 3 + 0.5
        p.append(log([(ring.x + 0.72 * math.cos(a), ring.y + 0.72 * math.sin(a), 0), (ring.x - 0.10 * math.cos(a), ring.y - 0.10 * math.sin(a), 2.42)], [0.055, 0.042], seed=k + 20))
    p.append(lashing((ring.x, ring.y, 2.15), (0, 0, 1), 0.12, "wool", 5))
    way = (end - hangs[5])
    way.z = 0
    q = way.to_track_quat("Z", "Y").to_matrix().to_4x4()
    band = tube([(0.17 * math.cos(a), 0.17 * math.sin(a), 0) for a in (TAU * i / 18 for i in range(19))], 0.055, "red", sides=8, subdiv=1, cap=False)
    bolts = [ball(0.032, "iron", (0.225 * math.cos(a), 0.225 * math.sin(a), 0), u=6, v=4) for a in (TAU * i / 6 for i in range(6))]
    for o in [band] + bolts:
        o.data.transform(Matrix.Translation(ring) @ q)
        p.append(o)
    p.append(tube([ring + Vector((0, 0, 0.20)), (ring.x, ring.y, 2.12)], 0.018, "iron", sides=5, subdiv=1))
    turn = math.degrees(math.atan2(way.y, way.x))
    p += [xf(o, dr, (0, 0, turn)) for o in drum()]
    coiled(dr, turn)
    # steam box with the boiler, in front of the quiet hand
    p += [xf(o, (-5.35, -3.7, 0), (0, 0, 62)) for o in trough()]
    # a rib just out of the steam, clamped to a row of pegs until it keeps its curve
    A = Vector((3.4, -5.0, 0))
    bend = [A + Vector((1.9 * math.cos(a) - 1.2, 1.35 * math.sin(a), 0.16)) for a in (math.radians(8 + 150 * i / 10) for i in range(11))]
    p.append(tube([bend[0] - Vector((-0.05, 0.6, 0))] + bend, 0.07, "maple", sides=7, subdiv=2))
    for i in (0, 2, 4, 6, 8, 10):
        c = bend[i] + (A + Vector((-1.2, 0, 0.16)) - bend[i]).normalized() * 0.13
        p.append(log([(c.x, c.y, -0.1), (c.x, c.y, 0.42)], 0.045, "bark", sides=6, seed=i))
    # stone waiting for the warm hand's foot, straw, a length of knotted cord pegged out along the way
    for i, (x, y, z, s) in enumerate(((4.9, -3.6, 0, 1), (5.35, -3.15, 0, 0.9), (4.75, -3.0, 0, 0.8), (5.05, -3.3, 0.34, 0.8), (1.0, -4.3, 0, 0.7))):
        p.append(chisel((0.66 * s, 0.5 * s, 0.38 * s), "stone", 700 + i, cuts=6, depth=(0.82, 0.96), bevel=0.05, loc=(x, y, z - 0.04), rot=(0, 0, i * 47)))
    p += stook((-4.75, 3.35, 0), 5, 1) + stook((-5.75, 4.05, 0), 4, 2)
    knots = [Vector((-0.95, 1.9 - 0.62 * i, 0.30)) for i in range(9)]
    p.append(tube(knots, 0.014, "linen", sides=4, subdiv=1))
    p += [ball(0.042, "wool", k, u=6, v=4) for k in knots]
    p += [log([(k.x, k.y, -0.05), (k.x, k.y, 0.42)], 0.035, "bark", sides=5, seed=2) for k in (knots[0], knots[-1])]
    p += paddle(quiet.on(-0.15, 0.02, 0.62) * 1.0 * Vector((1, 1, 0)), 150, 72)
    # chocks and shavings where the board was trimmed
    rnd = random.Random(4)
    for k in range(12):
        p.append(tube([(1.3 + rnd.uniform(-0.9, 1.0), -3.3 + rnd.uniform(-0.6, 0.6), 0.03) for _ in range(1)] * 1 + [(1.3 + rnd.uniform(-0.9, 1.0), -3.3 + rnd.uniform(-0.6, 0.6), 0.05)], 0.018, "slab", sides=4, subdiv=1) if k < 5 else ball(0.05, "slab", (1.3 + rnd.uniform(-1, 1), -3.3 + rnd.uniform(-0.7, 0.7), 0.02), (1.4, 0.7, 0.3), 6, 4))
    p += [cyl(0.24, 0.5, "bark", 12, 0.03, 1, loc=(1.6, -3.5, 0)), cyl(0.215, 0.012, "slab", 12, 0, 0, loc=(1.6, -3.5, 0.5))]
    adze = [cyl(0.022, 0.62, "maple", 6, 0.005, 1, loc=(0, 0, 0)), b((0.20, 0.05, 0.07), "iron", (0.05, 0, 0.55), bevel=0.01)]
    p += [xf(o, (1.62, -3.45, 0.50), (0, 14, 40)) for o in adze]
    BLOCKS.extend([(-6.9, -0.35), (-6.05, 2.05), (-4.75, 3.35), (-5.75, 4.05), (-7.2, -2.7), (-6.6, -3.0), (-6.0, -3.35), (-5.35, -3.7), (-4.7, -4.05), (-4.1, -4.4), (-7.5, -2.55), (3.4, -4.4), (2.2, -3.7), (1.1, -4.4), (4.95, -3.3), (1.6, -3.5)])
    turned_over(p + ROPES, (warm, quiet))
    return {"site": p}, {}, [], (warm, quiet)


# ------------------------------------------------------------------ light and shade worked out per corner

def hearths(spots):
    out = []
    for loc, power, size in spots:
        l = bpy.data.lights.new("hearth", "POINT")
        l.energy, l.color, l.shadow_soft_size = power, (1, 0.60, 0.27), size
        o = bpy.data.objects.new("hearth", l)
        o.location = loc
        bpy.context.scene.collection.objects.link(o)
        out.append(o)
    return out


def corners(objs, name, kind, spp=24, **kw):
    """Bakes light or shade into a colour per corner of every object."""
    sc = bpy.context.scene
    sc.cycles.samples = spp
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        a = o.data.color_attributes.new(name, "FLOAT_COLOR", "POINT")
        o.data.color_attributes.active_color = a
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.bake(type=kind, target="VERTEX_COLORS", **kw)


def rope_mat(folder):
    mat = bpy.data.materials.new("ROPE")
    mat.use_nodes = True
    g = G(mat)
    bs, out = g.n("ShaderNodeBsdfPrincipled"), g.n("ShaderNodeOutputMaterial")
    c = bpy.data.images.load(os.path.join(folder, "rope.png"))
    n = bpy.data.images.load(os.path.join(folder, "rope_n.png"))
    n.colorspace_settings.name = "Non-Color"
    tint = g.n("ShaderNodeVertexColor", layer_name="shade")
    g.put(bs.inputs["Base Color"], g.mix(1.0, g.n("ShaderNodeTexImage", image=c).outputs[0], tint.outputs[0], "MULTIPLY"))
    g.put(bs.inputs["Normal"], g.n("ShaderNodeNormalMap", {"Color": g.n("ShaderNodeTexImage", image=n).outputs[0]}).outputs[0])
    bs.inputs["Roughness"].default_value = 0.88
    bs.inputs["Metallic"].default_value = 0
    g.put(out.inputs[0], bs.outputs[0])
    STRAW.append(mat)


def shade_ropes(objs):
    """Colour of every corner: what the rope is, times how much sky it sees."""
    import numpy as np
    bpy.context.scene.world.light_settings.distance = 1.6
    corners(objs, "ao", "AO", 16 if "--draft" in sys.argv else 48)
    for o in objs:
        me, n = o.data, len(o.data.vertices)
        a, t = np.empty(n * 4, np.float32), np.empty(n * 4, np.float32)
        me.color_attributes["ao"].data.foreach_get("color", a)
        me.color_attributes["tint"].data.foreach_get("color", t)
        a, t = a.reshape(-1, 4), t.reshape(-1, 4)
        k = np.clip(a[:, :1] * 1.25, 0, 1)
        deep = np.array([[0.36, 0.20, 0.14]])  # shade in straw is warm, never grey
        t[:, :3] *= deep + (1 - deep) * k ** 0.9
        s = me.color_attributes.new("shade", "FLOAT_COLOR", "POINT")
        s.data.foreach_set("color", t.ravel())
        for x in [x for x in ("ao", "tint") if x in me.color_attributes]:
            me.color_attributes.remove(me.color_attributes[x])
        me.color_attributes.active_color = me.color_attributes["shade"]
        me.color_attributes.render_color_index = 0


# ------------------------------------------------------------------ pictures and export

def look(path, cam, at, fov=27, res=(1120, 630), spp=24, lamp=False, day=True):
    """A quick picture of the unbaked home, lit by day or by the great lamp at dusk."""
    sc = bpy.context.scene
    for mat in MATS.values():
        t = mat.node_tree
        g = G.__new__(G)
        g.t = t
        t.links.new(t.nodes["R_color"].outputs[0], t.nodes["BAKE_DIFF"].inputs["Color"])
        t.links.new(t.nodes["R_emit"].outputs[0], t.nodes["BAKE_EMIT"].inputs[0])
        t.nodes["BAKE_EMIT"].inputs[1].default_value = 1.7 if lamp else 0.8
        t.links.new(g.n("ShaderNodeAddShader", {0: t.nodes["BAKE_DIFF"].outputs[0], 1: t.nodes["BAKE_EMIT"].outputs[0]}).outputs[0], t.nodes["OUT"].inputs[0])
    if sc.camera is None:
        c = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
        sc.collection.objects.link(c)
        sc.camera = c
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=60)
        me = bpy.data.meshes.new("ground")
        bm.to_mesh(me)
        o = bpy.data.objects.new("ground", me)
        m = bpy.data.materials.new("ground")
        m.use_nodes = True
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.20, 0.13, 0.085, 1)
        m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1
        me.materials.append(m)
        sc.collection.objects.link(o)
        s = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
        s.rotation_euler = (math.radians(46), 0, math.radians(-48))
        sc.collection.objects.link(s)
        l = bpy.data.objects.new("lamp", bpy.data.lights.new("lamp", "POINT"))
        l.location = (0, -12.5, 5.5)
        sc.collection.objects.link(l)
        sc.world.use_nodes = True
    s, l, c = (bpy.data.objects[n] for n in ("sun", "lamp", "cam"))
    s.data.energy, s.data.angle, s.data.color = (0.3, 0.3, (0.55, 0.7, 1)) if lamp else (4.2, 0.04, (1, 0.84, 0.66))
    l.data.energy, l.data.color, l.data.shadow_soft_size = (7000 if lamp else 0), (1, 0.66, 0.34), 0.25
    bg = sc.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.20, 0.30, 0.62, 1) if lamp else (0.42, 0.42, 0.60, 1)
    bg.inputs[1].default_value = 0.35 if lamp else 0.9
    c.location = cam
    c.rotation_euler = (Vector(at) - Vector(cam)).to_track_quat("-Z", "Y").to_euler()
    c.data.sensor_fit = "VERTICAL"
    c.data.angle_y = math.radians(fov)
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.max_bounces = spp, True, 3
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = 0.35
    sc.render.image_settings.file_format = "JPEG"
    sc.render.image_settings.quality = 92
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def lighten(o):
    """Rough stone hides a coarser mesh: the bevels are kept where they show and thinned elsewhere."""
    if o.data.materials[0].name == "stone" and len(o.data.polygons) > 60:
        m = o.modifiers.new("d", "DECIMATE")
        m.ratio = 0.45
        apply(o)


def game_view(at=(0, 0, 0.8), zoom=1.0):
    d, p = 33 * zoom, math.radians(47)
    return (at[0], at[1] - math.cos(p) * d, at[2] + math.sin(p) * d), at


HOMES = {"loaf": loaf_home, "site": site_home}


def main():
    draft, prev = args()
    named = [a for a in sys.argv[1:] if a in HOMES]
    if len(named) != 1:  # one after another, each in a fresh Blender
        for n in named or HOMES:
            subprocess.run([sys.executable, __file__, n] + [a for a in sys.argv[1:] if a.startswith("-")], check=True)
        return
    name = named[0]
    reset()
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([sys.executable, os.path.join(ROOT, "tools", "textures", "make_rope.py"), tmp], check=True)
        rope_mat(tmp)
        for im in bpy.data.images:
            im.pack()
    mats()
    parts, spots, fires, hands = HOMES[name]()
    tally = {}
    for ps in parts.values():
        for o in ps:
            lighten(o)
            k = o.data.materials[0].name
            tally[k] = tally.get(k, 0) + sum(len(f.vertices) - 2 for f in o.data.polygons)
    print("triangles by paint:", tally)
    objs = {n: group(n, ps) for n, ps in parts.items()}
    for n, (at, turn) in spots.items():
        objs[n].location = at
        objs[n].rotation_euler = (0, 0, math.radians(turn))
    bpy.context.view_layer.update()
    straw = group(f"{name}_rope", ROPES)
    if prev:
        shade_ropes([straw])
        views = {"game": game_view((0, 0.6, 1.2), 0.62), "far": game_view((0, 0, 0.8), 1), "side": ((-9, -10, 3.2), (0.2, 0.6, 1.9)), "in": ((-2.6, -5.8, 3.4), (2.6, 0.4, 1.5)), "back": ((5, 13, 6), (0, 0.5, 1.6)), "east": ((19, -10.5, 24.5), (0, 0, 0.8)), "south": ((-14.5, 17.5, 24), (-1.6, -0.2, 0.8)), "yard": ((-10.5, 9.5, 6.5), (-3.4, 0, 1.1))}
        for v in prev.split(","):
            n, _, light = v.partition(":")
            cam, at = views[n]
            look(f"/tmp/w/{name}_{n}{light}.jpg", cam, at, fov=27 if n in ("game", "far") else 38, lamp=light == "lamp", spp=10)

        return

    # light of oven, lantern and candle, kept per corner: it becomes part of the glow that wakes with the village
    everything = list(objs.values())
    kit._route("normal")
    for mat in MATS.values():
        mat.node_tree.links.new(mat.node_tree.nodes["R_color"].outputs[0], mat.node_tree.nodes["BAKE_DIFF"].inputs["Color"])
        mat.node_tree.nodes["BAKE_DIFF"].inputs["Color"].default_value = (0.8, 0.8, 0.8, 1)
    lights = hearths(fires)
    bpy.context.scene.cycles.max_bounces = 4
    if not lights:  # nobody lives here yet
        lights = hearths([((0, 0, -50), 0.001, 0.1)])
    corners(everything, "glow", "DIFFUSE", 8 if draft else 64, pass_filter={"DIRECT", "INDIRECT"})
    for l in lights:
        bpy.data.objects.remove(l)
    shade_ropes([straw])
    plain = bpy.data.materials.new("straw")  # goes out without its picture, which is the same for every home
    plain.use_nodes = True
    plain.node_tree.links.new(plain.node_tree.nodes["Principled BSDF"].inputs["Base Color"], plain.node_tree.nodes.new("ShaderNodeVertexColor").outputs[0])

    def with_straw(objs):
        straw.data.materials.clear()
        straw.data.materials.append(plain)
        straw.select_set(True)
    bake(f"hold_{name}", everything, res=2048, spp=10, emissive=True, margin=0.002, draft=draft, settle=with_straw)
    print("of rope:", sum(len(q.vertices) - 2 for q in straw.data.polygons), "tris")
    # the picture itself, on one short piece
    ROPES.clear()
    bit = rope([Vector((0, 0, 0)), Vector((0, 0, 1))], [Vector((0, -1, 0))] * 2, [0.1] * 2, STRAWY, sides=3)
    bit.data.color_attributes[0].name = "shade"
    bit.name = bit.data.name = "bit"
    bpy.ops.object.select_all(action="DESELECT")
    bit.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "rope.glb"), use_selection=True, export_image_format="WEBP", export_image_quality=86, export_yup=True, export_apply=False, export_animations=False)
    # what the game must know of it, in the game's axes
    path = os.path.join(ROOT, "src", "maps", "town", "holds.json")
    known = json.load(open(path)) if os.path.exists(path) else {}
    solid = [(x, -y) for x, y in BLOCKS]
    for h in hands:  # circles that keep people out
        ring = resample([h.m @ Vector((*(h.surf(-HALF * 0.93 + 2 * HALF * 0.93 * i / 40, 0.02) - Vector((0.12, 0, 0))).xy, 0)) for i in range(41)], 0.62)
        front = [h.at(0.42, y) for y in [-h.b * 0.8 + h.b * 1.6 * i / 7 for i in range(8)]]
        solid += [(q.x, -q.y) for q in ring + front]
    known[name] = {"solid": [[round(x, 2), round(z, 2)] for x, z in solid]}
    for n, (at, turn) in spots.items():
        known[name][n.split("_")[1]] = {"at": [round(at.x, 3), round(at.z, 3), round(-at.y, 3)], "ry": round(math.radians(turn), 4)}
    if name == "loaf":
        c, d = hands[0].at(0.06, -1.42, 0.885), hands[0].m.to_3x3() @ Vector((0, 1, 0))
        known[name]["sill"] = {"at": [round(c.x, 3), round(c.z, 3), round(-c.y, 3)], "ry": round(math.atan2(d.y, d.x), 4)}
    with open(path, "w") as f:
        f.write("{\n" + ",\n".join(f' "{k}": {json.dumps(v)}' for k, v in known.items()) + "\n}\n")


if __name__ == "__main__":
    main()
