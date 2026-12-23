"""What the homes of Hearthwick are made of: hands of straw rope, homemarks, and the things people keep and build with.
The homes themselves are in holds.py.
"""
import json
import math
import os
import random
import re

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

    def __init__(self, side, gap, wrist, splay, b, r0, r1, h0, jamb, top, skew=0.0, foot=0.42, fingers=4, each=4, seed=1, panes=()):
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

SPAN = 2.6  # metres of rope in one repeat of the texture
ROPES = []
STRAW = []  # its one material
BLOCKS = []  # places besides the hands where nobody can walk


def rope(path, out, rad, tint, phase=0.0, sides=6, spread=112, tips=(False, False), free=0, worn=None, calm=None):
    """A rope lying on a surface: only the part that shows is built, `spread` degrees either side of `out`. The first `free` rings hang free and are whole. `worn(colour, up)` weathers a corner by how far it faces the sky, -1 to 1. `calm(i)`, 0 to 1, is how faint its twist is at ring i; the game reads it from a second UV map."""
    wide = [spread + (180 - spread) * ease(free + 3, free, i) if free else spread for i in range(len(path))]
    n = len(path)
    own = 0.82 + 0.4 * (phase * 7.3 % 1)  # nobody sews at quite the same distance
    rings, sky = [], {}
    dist = [0.0]
    for a, b in zip(path, path[1:]):
        dist.append(dist[-1] + (b - a).length)
    bm = bmesh.new()
    uv, still, cl = bm.loops.layers.uv.new("UVMap"), bm.loops.layers.uv.new("calm"), bm.verts.layers.float_color.new("tint")
    quiet = {}
    for i, p in enumerate(path):
        d = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        o = (out[i] - d * out[i].dot(d)).normalized()
        s = d.cross(o)
        ring = []
        for k in range(sides + 1):
            a = math.radians(-wide[i] + 2 * wide[i] * k / sides)
            face = o * math.cos(a) + s * math.sin(a)
            ring.append(bm.verts.new(p + face * rad[i]))
            sky[ring[-1]], quiet[ring[-1]] = face.z, calm(i) if calm else 0
        rings.append(ring)
    lookup = {}
    for i, ring in enumerate(rings):
        for k, v in enumerate(ring):
            lookup[v] = (dist[i] / (SPAN * own) + phase, 0.5 + (k / sides - 0.5) * wide[i] / 180, worn(tint(i / (n - 1), i), sky[v]) if worn else tint(i / (n - 1), i))
    for j, on in ((0, tips[0]), (n - 1, tips[1])):
        if on:  # cut off blunt
            q = path[j] + (path[j] - path[1 if j == 0 else n - 2]).normalized() * rad[j] * 0.12
            v = bm.verts.new(q)
            u, _, c = lookup[rings[j][0]]
            lookup[v] = (u + (0.1 if j else -0.1), 0.5, tuple(x * 0.55 for x in c))
            for k in range(sides):
                f = (rings[j][k], rings[j][k + 1], v)
                bm.faces.new(f if j else f[::-1])
    for a, b in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    for f in bm.faces:
        for l in f.loops:
            l[uv].uv = lookup[l.vert][:2]
            l[still].uv = (quiet.get(l.vert, 0), 0)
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


SILVER, HONEY, DAMP = Vector((0.92, 0.80, 0.62)), Vector((0.62, 0.38, 0.19)), Vector((0.50, 0.38, 0.27))
RAIN, CORD = Vector((0.50, 0.445, 0.42)), (0.13, 0.085, 0.08)  # straw that has stood in the rain; tarred cord


def weathered(much):
    """Grey-brown on top, where rain falls, golden only underneath."""
    return lambda c, up: tuple(clamp(x) for x in Vector(c).lerp(RAIN * (0.75 + 0.35 * c[0]), much * ease(-0.25, 0.75, up)))


def slack(p, d, down, along, step=0.16):
    """The way of a rope end nobody has sewn yet: on for a little, over the edge, and along the ground. `down` is how far on it lands, `along` how much of it lies there."""
    flat = Vector((d.x, d.y, 0)).normalized()
    aside = Vector((-flat.y, flat.x, 0))
    land = p + flat * down
    land.z = 0.13
    P = []
    for i in range(1, 9):  # a hanging rope leaves level and arrives steep
        u = i / 8
        q = p.lerp(land, ease(0, 1, u) * 0.35 + u * 0.65)
        q.z = p.z + (land.z - p.z) * u ** 2.2
        P.append(q)
    for i in range(1, round(along / step) + 1):
        P.append(P[-1] + (flat + aside * 0.5 * math.sin(i * 0.75)).normalized() * step)
    return P


def hood(h, upto=1.0, whole=False, fresh=False, ends=None):
    """The ropes of one hand, gathered into fingers. `upto` stops part of the way up, for a home still being built. `ends` says for each of its ropes how far it runs on past the opening, in metres (below zero: it stops short), or (down, along) for one that hangs slack."""
    rnd = random.Random(h.seed)
    n, seg = h.n, 30
    for k in range(round(n * upto)):
        finger, place = divmod(k, h.each)
        g = 1 - ((place - (h.each - 1) / 2) / (h.each / 2)) ** 2  # 0 at the groove between fingers, 1 on its back
        reach = [0.55, 1.05, 0.35, 0.85, 0.62, 0.95][(finger + h.seed) % 6] * (0.62 + 0.38 * g) * h.b / 3.6  # fingertips end at different places
        path, out, rad, high = [], [], [], []
        own, rain = rnd.uniform(0.74, 1.10), rnd.uniform(0.40, 1.0)  # no two evenings' rope alike
        for i in range(seg + 1):
            th = -HALF + math.pi * i / seg
            t = (k + 0.5) / n
            for (ec, et, ew, eh) in h.panes:  # ropes part around a window
                d = t - et
                pull = math.exp(-((th - ec) / ew) ** 2 * 1.4)
                t += eh * pull * (1 if d > 0 else -1) * math.exp(-abs(d) / (eh * 2.2))
            part = ease(-0.95, -HALF, th)  # fingers part where they end
            mid = (finger + 0.5) / h.fingers
            t = mid + (t - mid) * (1 - 0.30 * part)
            step = 0.5 / n
            wide = (h.surf(th, t + step) - h.surf(th, t - step)).length
            nn = h.norm(th, t)
            fade = 1 - 0.75 * ease(0.7, HALF, th)
            r = clamp(wide * 0.66, 0.045, 0.27) if not ends else 0.165 + 0.02 * math.sin(k * 2.4)  # pressed against its neighbours; a rope not yet sewn down is as thick at its end as anywhere
            path.append(h.surf(th, t) + nn * ((0.42 * g - 0.19) * fade + 0.015 * math.sin(i * 1.7 + k * 2.1)))
            out.append(nn)
            rad.append(r)
            high.append(path[-1].z)
        # the fingertips run on past the opening and curl in towards the flame
        d = (path[0] - path[1]).normalized()
        above = n - 1 - k  # the topmost ropes end at very different lengths, as fingertips do
        if above < 4 and upto == 1.0:
            reach = (0.45, 1.25, 0.75, 1.55)[(above + h.seed) % 4] * h.b / 3.6
        end = ends[k % len(ends)] if ends else None
        if end is not None and not isinstance(end, tuple):
            reach = max(end, 0.05)
            while end < -0.1 and len(path) > 8:  # cut short
                end += (path[0] - path[1]).length
                del path[0], out[0], rad[0], high[0]
        for q in slack(h.m @ path[0], h.m.to_3x3() @ (d * 0.35 + out[0]), *end) if isinstance(end, tuple) else ():
            path.insert(0, h.m.inverted() @ q)
            out.insert(0, Vector((0, 0, 1)) if abs((path[0] - path[1]).normalized().z) < 0.8 else out[0])
            rad.insert(0, rad[0])
            high.insert(0, high[0])
        for _ in range(12 if isinstance(end, tuple) else 0):  # thick rope bends wide
            path[1:20] = [path[i] * 0.5 + (path[i - 1] + path[i + 1]) * 0.25 for i in range(1, 20)]
        for s in () if isinstance(end, tuple) else range(1, 4):
            path.insert(0, path[0] + (d + Vector((-0.30, 0, -0.10)) * s).normalized() * reach / 3)
            out.insert(0, out[0])
            rad.insert(0, rad[0])
            high.insert(0, high[0])

        def tint(u, i, g=g, own=own, high=tuple(high)):
            if fresh:  # new straw is gold; rain and years make it silver
                return tuple(clamp(x * own) for x in Vector((0.66, 0.52, 0.34)).lerp(Vector((0.90, 0.83, 0.67)), clamp(1.2 * g)))
            c = HONEY.lerp(SILVER, clamp(1.15 * g - 0.05))
            z = high[min(i, len(high) - 1)]
            c = c.lerp(DAMP, 0.62 * (1 - ease(0.35, 1.5, z + 0.25 * math.sin(i * 0.9 + k))))
            c = c * own * (0.88 + 0.16 * ease(1.5, h.r1 + 1.2, z))
            return tuple(clamp(x) for x in c)
        rope([h.m @ p for p in path], [h.m.to_3x3() @ o for o in out], rad, tint, rnd.random(), sides=9 if whole else 7, tips=(True, False), free=0 if whole else 5, spread=180 if whole else 112, worn=weathered(rain * (0.25 if fresh else 1)), calm=None if fresh else lambda i, k=k: ease(5, 15, i) * (1 - ease(0.65, 0.95, (k + 0.5) / n)))  # full at the tips and round the opening, faint towards the back; few loose ropes need all of it, or they look like fruit
        R3 = h.m.to_3x3()
        off = (R3 @ (path[0] - path[1])).normalized()
        end, face = h.m @ path[0], (R3 @ out[0]).normalized()
        fray(end - off * 0.03, off, face, rad[0], (0.90, 0.74, 0.47), k + h.seed * 20, n=26 if ends else 15, long=0.42 if ends else 0.30)
        # bound with tarred cord a hand's width before the end, so the twist can't open
        rope([end - off * v for v in (0.30, 0.265, 0.20, 0.165)], [face] * 4, [rad[0] * v for v in (0.98, 1.09, 1.09, 0.98)], lambda u, i: CORD, 0.1, sides=8, spread=180)


def fray(p, d, up, r, tint, seed, n=6, long=0.34):
    """Loose stalks that stick out where a rope ends, so that no outline is quite clean."""
    rnd = random.Random(seed)
    bm = bmesh.new()
    uv, cl = bm.loops.layers.uv.new("UVMap"), bm.verts.layers.float_color.new("tint")
    bm.loops.layers.uv.new("calm")
    s = d.cross(up).normalized()
    up = s.cross(d)
    for k in range(n):
        a, reach = rnd.uniform(0, TAU), long * rnd.uniform(0.5, 1.15)
        side = up * math.sin(a) + s * math.cos(a)
        q = p + side * r * rnd.uniform(0.35, 0.95)
        w = d.cross(side).normalized() * 0.028
        far = q + d * reach + side * reach * rnd.uniform(0.1, 0.55) - Vector((0, 0, reach * 0.18))
        mid = q + (far - q) * 0.5 + d * 0.03
        vs = [bm.verts.new(v) for v in (q - w, q + w, mid + w * 0.8, far, mid - w * 0.8)]
        for v in vs:
            v[cl] = (*tint, 1)
        for order in (vs, vs[::-1]):
            if order is not vs:
                order = [bm.verts.new(v.co) for v in order]
                for v in order:
                    v[cl] = (*tint, 1)
            f = bm.faces.new(order)
            for l, t in zip(f.loops, ((0.2, 0.5), (0.2, 0.51), (0.25, 0.51), (0.3, 0.505), (0.25, 0.5))):
                l[uv].uv = t
    me = bpy.data.meshes.new("fray")
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("fray", me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(STRAW[0])
    ROPES.append(ob)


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

def mats(cloth=("#1c5058", "#2f7a80", "#5aa8a2")):
    """All paints. `cloth` is the family's one cool colour, for its door, its cord and what it weaves."""
    P = paint
    deep, own, pale = cloth
    P("maple", dark="#4a2c28", mid="#6d4335", light="#96634a", edge="#d9a779", cavity="#22121a", wear=0.8, wear_r=0.025, bump=0.35, ao_dist=0.35, scale=1.6,
      streak=(3.0, 3.0, 0.35), island=0.22, scratches=0.25, pits=0.2, rough=0.8)
    P("plank", dark="#5a3a30", mid="#86593f", light="#b48458", edge="#e2b884", cavity="#26141c", wear=0.8, wear_r=0.02, bump=0.35, ao_dist=0.3, scale=1.7,
      streak=(0.35, 3.0, 3.0), island=0.34, scratches=0.3, pits=0.2, rough=0.82)
    P("floor", dark="#5e4236", mid="#876048", light="#ad8260", edge="#d8ae82", cavity="#28161c", wear=0.5, wear_r=0.015, bump=0.25, ao_dist=0.5, scale=1.7,
      streak=(3.0, 0.35, 3.0), island=0.36, scratches=0.25, rough=0.85)
    P("slab", dark="#8a5636", mid="#b87c4c", light="#dba86c", edge="#f6d6a0", cavity="#3a1c1a", wear=1.0, wear_r=0.04, bump=0.25, ao_dist=0.25, scale=1.0, calm=0.4, scratches=0.15, rough=0.7)
    P("fresh", dark="#b08a58", mid="#dcb880", light="#f0d8a4", edge="#fdf0cc", cavity="#5a3a28", wear=0.7, wear_r=0.02, bump=0.25, ao_dist=0.2, scale=1.6, streak=(3.0, 3.0, 0.35), island=0.15, rough=0.85)  # cut this morning, for tools that are taken down again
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
    P("teal", dark=deep, mid=own, light=pale, edge="#d8c8a0", cavity="#10222c", wear=0.9, wear_r=0.02, bump=0.2, ao_dist=0.25, scale=1.8, streak=(3.0, 3.0, 0.4), island=0.2, chips=0.5, chip_col="#7a5642", rough=0.7)
    P("wool", dark=deep, mid=own, light=pale, edge="#c8dcd0", cavity="#12262e", wear=0.4, wear_r=0.02, bump=0.3, ao_dist=0.15, scale=2.5, calm=0.4, rough=0.95)
    P("linen", dark="#b8a48c", mid="#d9cab0", light="#f2e8d2", edge="#fffaea", cavity="#66504a", wear=0.4, wear_r=0.02, bump=0.25, ao_dist=0.2, scale=2, calm=0.3, rough=0.95)
    P("crust", dark="#8a4a24", mid="#c07a38", light="#e6b064", edge="#fbe0a8", cavity="#48201a", top="#f0dcb0", crisp_top=True, wear=0.8, wear_r=0.02, bump=0.4, ao_dist=0.1, scale=4, rough=0.85)
    P("dough", dark="#d8c4a0", mid="#eedfc0", light="#fdf4dc", cavity="#8a6a50", wear=0.2, bump=0.1, ao_dist=0.1, scale=3, rough=0.8)
    P("apple", dark="#8e2a22", mid="#c04a2c", light="#e8924a", edge="#ffd49a", cavity="#3a1016", wear=0.4, wear_r=0.01, bump=0.05, ao_dist=0.06, scale=6, rough=0.45)
    P("leafy", dark="#4e5a30", mid="#75803e", light="#a4a85a", edge="#d8d08a", cavity="#22281c", wear=0.4, wear_r=0.01, bump=0.2, ao_dist=0.08, scale=5, rough=0.85)
    P("amber", dark="#ffa02c", mid="#ffb848", light="#ffd880", emit="#ffa83a", bump=0.15, wear=0, rough=0.25, scale=1.5)
    P("ruby", dark="#b03028", mid="#d8483a", light="#f08058", emit="#ff4a2a", bump=0.15, wear=0, rough=0.25, scale=1.5)
    P("sky", dark="#2c6aa0", mid="#4a90c8", light="#8cc4e8", emit="#3a90e0", bump=0.15, wear=0, rough=0.25, scale=1.5)
    P("fire", dark="#ff8a30", mid="#ffa040", light="#ffd080", emit="#ff9630", bump=0, wear=0)
    rings(MATS["slab"])
    uneven(MATS["amber"], "#a03a08", "#ffb44c")
    uneven(MATS["ruby"], "#7c1208", "#ff6a40")
    uneven(MATS["sky"], "#123a78", "#60b4f0")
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


def window(h, th, t, w=0.44, tall=0.70, shut=1):
    """A window where the ropes part: small panes of amber under an arch, on a flat sill, its shutter in the family's colour thrown open to one side (`shut`).
    One to a hand and never in the middle. Two almond shapes side by side on a round body were a face, and one would still be an eye."""
    p, n = h.on(th, t, 0.25), (h.m.to_3x3() @ h.norm(th, t)).normalized()
    along = (h.on(th + 0.03, t) - h.on(th - 0.03, t)).normalized()
    up = n.cross(along).normalized()
    if up.z < 0:
        up, along = -up, -along
    m = Matrix((along, up, n)).transposed().to_4x4()
    m.translation = p
    low, spring = -0.45 * tall, 0.12 * tall
    top = 0.55 * tall - spring
    arch = [(w * math.cos(math.pi * i / 10), spring + top * math.sin(math.pi * i / 10)) for i in range(11)]
    shape = [(-w, (low + spring) / 2), (-w, low), (0, low), (w, low), (w, (low + spring) / 2)] + arch
    ring = tube([m @ Vector((x * 1.05, y * 1.05, 0.03)) for x, y in shape + shape[:1]], 0.06, "maple", sides=6, subdiv=1, cap=False)
    rows = [[m @ Vector((x * s, y * s, 0.03 + 0.05 * (1 - s * s))) for x, y in shape + shape[:1]] for s in (1.0, 0.6, 0.0)]
    glass = sheet(rows, "amber")
    if sum(q.normal.dot(n) for q in glass.data.polygons) < 0:
        glass.data.flip_normals()
    bars = [tube([m @ Vector((x, low, 0.07)), m @ Vector((x, spring + top * 0.94, 0.07))], 0.022, "maple", sides=5, subdiv=1) for x in (-w / 3, w / 3)]
    bars += [tube([m @ Vector((-w, y, 0.07)), m @ Vector((w, y, 0.07))], 0.022, "maple", sides=5, subdiv=1) for y in (low + tall * 0.27, spring)]
    sill = b((w * 2.5, 0.10, 0.24), "plank", (0, low - 0.06, 0.09), bevel=0.02)
    # the shutter lies open against the ropes, two boards on two ledges
    leaf = [b((w * 0.80, tall * 0.92, 0.045), "teal", (shut * w * 1.62, low + tall * 0.48, 0.17), bevel=0.02)]
    leaf += [b((w * 0.86, 0.075, 0.035), "maple", (shut * w * 1.62, low + tall * y, 0.205), bevel=0.012) for y in (0.22, 0.74)]
    for o in [sill] + leaf:
        o.data.transform(m)
    return [ring, glass, sill] + bars + leaf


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


# ------------------------------------------------------------------ the closed side of a hand

def entry(Q, dc, dw, dt, mat="teal", steps=2):
    """A wall across the hand with one round-headed door. Returns the fixed parts, the leaf, and where the leaf hangs."""
    p = wall(Q, 0.30, (dc, dw, dt + Q.foot - 0.12))
    zb = Q.foot - 0.12
    fr = [Q.at(0.22, dc - dw / 2 - 0.05, zb - 0.15)] + [Q.at(0.22, dc - (dw / 2 + 0.05) * math.cos(math.pi * i / 10), zb + dt - dw / 2 + (dw / 2 + 0.05) * math.sin(math.pi * i / 10)) for i in range(11)] + [Q.at(0.22, dc + dw / 2 + 0.05, zb - 0.15)]
    p.append(tube(fr, 0.095, "maple", sides=7, subdiv=1))
    p += Q.put([chisel((1.45, 0.60, 0.24), "stone", 78, cuts=5, depth=(0.86, 0.97), bevel=0.05)], -0.22, dc)
    if steps > 1:
        p += Q.put([chisel((1.2, 0.45, 0.14), "stone", 79, cuts=5, depth=(0.86, 0.97), bevel=0.04)], -0.62, dc)
    pw = (dw - 0.04) / 5
    leaf = []
    for k in range(5):
        x = pw * (k + 0.5)
        tall = dt - dw / 2 + math.sqrt(max(0, (dw / 2) ** 2 - (x - dw / 2) ** 2)) - 0.03
        leaf.append(b((pw - 0.012, 0.07, tall), mat, (x, 0, 0), bevel=0.015))
    for z in (0.5, 1.5):
        leaf.append(b((dw * 0.86, 0.025, 0.08), "iron", (dw * 0.45, -0.045, z), bevel=0.008))
    leaf.append(tube([(dw - 0.2, -0.04, 1.02), (dw - 0.2, -0.13, 1.05), (dw - 0.2, -0.13, 1.17), (dw - 0.2, -0.04, 1.2)], 0.02, "iron", sides=5))
    hinge = Q.at(0.27, dc - dw / 2, zb + 0.02) if Q.side > 0 else Q.at(0.27, dc + dw / 2, zb + 0.02)
    return p, leaf, (hinge, Q.turn() + 90)


def porthole(Q, y, z, x=0.24, sill=True, r=0.36):
    """A round window of amber in a hand's inner wall, with a sill under it."""
    q = [xf(tube([(r * math.cos(a), 0, r * math.sin(a)) for a in (TAU * i / 20 for i in range(21))], 0.065, "maple", sides=7, subdiv=1, cap=False))]
    q.append(cyl(r - 0.01, 0.04, "amber", 20, 0, 0, loc=(0, 0.02, 0), rot=(90, 0, 0)))
    q.append(tube([(-r + 0.01, -0.03, 0.02), (0, -0.05, 0), (r - 0.01, -0.03, 0.02)], 0.026, "maple", sides=5, subdiv=1))
    q.append(tube([(0.03, -0.03, -r + 0.01), (0, -0.05, 0), (-0.02, -0.03, r - 0.01)], 0.026, "maple", sides=5, subdiv=1))
    if sill:
        q.append(b((1.15, 0.34, 0.075), "plank", (0, -0.12, -r - 0.32), bevel=0.025, seg=2))
        for x_ in (-0.4, 0.4):
            q.append(log([(x_, -0.02, -r - 0.59), (x_, -0.22, -r - 0.30)], 0.035, sides=5))
    for o in q:
        xf(o, Q.at(x, y, z), (0, 0, Q.turn() + 90))
    return q


def set_up(hands, sign, inner, y=3.15, z=1.98, r=1.42, seed=2, lips=(0.115, 0.10)):
    """Ropes, stone, floor, windows and ribs of a finished home, and its board held between the two wrists."""
    p = []
    for h, at, thick in zip(hands, inner, lips):
        hood(h)
        lip(h, thick)
        p += plinth(h, h.seed)
        p.append(shell(h))
        p += boards(h, 0.02)
        for q in h.panes:
            p += window(h, q[0], q[1], 0.17 * h.r0 + 0.04, 0.27 * h.r0 + 0.06, 1 if q[0] > 0 else -1)
        p += ribs(h, at, r=0.075 if h is hands[0] else 0.065, tips=0.55)
    if sign:
        bp, amber, m = slab("board", sign, y, z, r=r, seed=seed)
        p += bp + amber
        for h in hands[:2]:
            p += grip(h, m, r, h.side)
    return p


def opening(W, posts, rolls=True):
    """Posts and a bowed beam across a hand's open side, with straw mats rolled up under it; let down, they close the room for the night."""
    p, top = [], lambda y: max(1.9, outline(W, 0.93, y) - 0.16)
    for k, y in enumerate(posts):
        r = (0.16, 0.12, 0.11)[k % 3]
        p.append(log([W.at(0.10, y, 0.02), W.at(0.06, y, top(y) * 0.5), W.at(0.10, y, top(y) + 0.1)], [r * 1.15, r, r * 0.95], seed=k + 1))
        p.append(lashing(W.at(0.06, y, top(y) - 0.08), (0, 0, 1), r, turns=5))
    ends = [posts[0] - 0.15] + [posts[0] + (posts[-1] - posts[0]) * i / 4 for i in (1, 2, 3)] + [posts[-1] + 0.15]
    p.append(log([W.at(0.04, y, top(y)) for y in ends], [0.12, 0.13, 0.13, 0.12, 0.11], seed=6))
    for y0, y1 in zip(posts, posts[1:]) if rolls else ():
        y0, y1 = y0 + 0.2, y1 - 0.2
        rope([W.at(0.0, y0 + (y1 - y0) * i / 10, top(y0 + (y1 - y0) * i / 10) - 0.23) for i in range(11)], [Vector((0, 0, 1))] * 11, [0.12] * 11, lambda u, i: (0.92, 0.78, 0.58), 0.2, sides=8, spread=180, tips=(True, True))
        for f in (0.15, 0.85):
            y = y0 + (y1 - y0) * f
            p.append(lashing(W.at(0.0, y, top(y) - 0.18), W.at(0, 1) - W.at(0, 0), 0.15, turns=2))
    return p


def footing(W, y0, y1):
    """The low wall and the wide sill along a part of the opening."""
    p, n = [], max(1, round((y1 - y0) / 0.56))
    for i in range(n):
        for row in range(2):
            s = chisel(((y1 - y0) / n * (1.02 if row else 0.98), 0.34, 0.30), "stone", 300 + i * 2 + row, cuts=4, depth=(0.88, 0.98), bevel=0.035)
            s.data.transform(W.m @ Matrix.Translation((0.12, y0 + (i + 0.5) * (y1 - y0) / n, 0.12 + row * 0.29)) @ Matrix.Rotation(HALF, 4, "Z"))
            if W.side < 0:
                s.data.flip_normals()
            p.append(s)
    for k in range(2):
        o = b((y1 - y0 + 0.16, 0.30, 0.10), "plank", (0, (k - 0.5) * 0.31, 0), bevel=0.03, seg=2)
        o.data.transform(W.m @ Matrix.Translation((0.06, (y0 + y1) / 2, 0.78)) @ Matrix.Rotation(HALF, 4, "Z"))
        if W.side < 0:
            o.data.flip_normals()
        p.append(o)
    return p


def pipe(W, x, y, z0, t, tall, th=None):
    """A chimney from an old machine's pipe: up from the hearth and out between the ropes. Returns parts and its tip."""
    th = math.asin(clamp(y / W.b, -0.95, 0.95)) if th is None else th
    top = W.on(th, t)
    base, tip = W.at(x, y, z0), Vector((top.x, top.y, top.z + tall))
    p = [tube([base, base.lerp(top, 0.6), Vector((tip.x, tip.y, top.z + 0.35)), tip], [0.20, 0.19, 0.19, 0.19], "red", sides=12, subdiv=4)]
    for z in (top.z + 0.42, tip.z - 0.12):
        p.append(cyl(0.27, 0.10, "red", 12, 0.02, 1, loc=(tip.x, tip.y, z)))
    p += [b((0.05, 0.03, 0.26), "iron", (tip.x + 0.19 * math.cos(a), tip.y + 0.19 * math.sin(a), tip.z - 0.04), (0, 0, math.degrees(a)), bevel=0.008) for a in (TAU * k / 4 + 0.4 for k in range(4))]
    p.append(lathe([(0.36, 0), (0.33, 0.05), (0.12, 0.19), (0.05, 0.28), (0.02, 0.30)], "red", sides=14, loc=(tip.x, tip.y, tip.z + 0.2)))
    return p, tip


def barrel(s=1.0, mat="plank"):
    p = [lathe([(0.27 * s, 0), (0.335 * s, 0.22 * s), (0.35 * s, 0.40 * s), (0.335 * s, 0.58 * s), (0.27 * s, 0.80 * s), (0.25 * s, 0.80 * s), (0.25 * s, 0.77 * s)], mat, sides=14)]
    p += [tube([(r * s * math.cos(a), r * s * math.sin(a), z * s) for a in (TAU * i / 14 for i in range(15))], 0.02, "iron", sides=4, subdiv=1, cap=False) for z, r in ((0.12, 0.315), (0.68, 0.315))]
    return p


def great_kettle(s=1.0):
    """As big as a cow. It is never empty and never cold, and whoever comes in is handed a cup before a word is said."""
    p = [lathe([(0.30, 0), (0.60, 0.10), (0.74, 0.34), (0.72, 0.58), (0.54, 0.82), (0.30, 0.94), (0.27, 0.97)], "copper", sides=22), lathe([(0.30, 0.95), (0.26, 1.02), (0.10, 1.08), (0.05, 1.11), (0.08, 1.17), (0.03, 1.21)], "copper", sides=14)]
    p.append(tube([(0.60, 0, 0.34), (0.90, 0, 0.44), (1.00, 0, 0.72), (1.18, 0, 0.88)], [0.15, 0.115, 0.085, 0.07], "copper", sides=10))
    p.append(tube([(0, -0.62, 0.66), (0, -0.60, 1.10), (0, -0.30, 1.42), (0, 0.30, 1.42), (0, 0.60, 1.10), (0, 0.62, 0.66)], 0.045, "iron", sides=7))
    for o in p:
        xf(o, scale=s)
    return p


def fire_ring(r=0.75, tall=0.42, seed=60):
    p = [chisel((0.44, 0.34, tall), "stone", seed + k, cuts=5, depth=(0.86, 0.97), bevel=0.05, loc=(r * math.cos(a), r * math.sin(a), -0.02), rot=(0, 0, math.degrees(a) + 90)) for k, a in enumerate(TAU * i / 11 for i in range(11))]
    p += [log([(0.42 * math.cos(a), 0.42 * math.sin(a), 0.12), (-0.05 * math.cos(a), -0.05 * math.sin(a), 0.42)], 0.07, "bark", sides=6, seed=k) for k, a in enumerate((0.2, 1.7, 3.3, 4.8))]
    p += [ball(0.16, "fire", (0.15 * math.cos(k * 1.7), 0.15 * math.sin(k * 1.7), 0.22 + 0.05 * (k % 2)), (1, 1, 1.4), 8, 6) for k in range(4)]
    return p


def lantern(s=1.0):
    """The road lanterns people carry and hang: a cage of iron about a lump of amber."""
    p = [lathe([(0.09, 0), (0.105, 0.03), (0.10, 0.05)], "iron", sides=8), lathe([(0.07, 0.05), (0.088, 0.13), (0.07, 0.25)], "amber", sides=8), lathe([(0.12, 0.25), (0.09, 0.31), (0.035, 0.36), (0.02, 0.38)], "iron", sides=8)]
    p += [tube([(0.098 * math.cos(a), 0.098 * math.sin(a), 0.04), (0.105 * math.cos(a), 0.105 * math.sin(a), 0.26)], 0.010, "iron", sides=4, subdiv=1) for a in (TAU * k / 4 for k in range(4))]
    p.append(tube([(-0.05, 0, 0.36), (-0.035, 0, 0.45), (0.035, 0, 0.45), (0.05, 0, 0.36)], 0.010, "iron", sides=4, subdiv=2))
    for o in p:
        xf(o, scale=s)
    return p


def bed():
    return [b((1.0, 1.75, 0.38), "maple", bevel=0.04), b((0.94, 1.66, 0.16), "linen", (0, 0, 0.36), bevel=0.07, seg=3), b((0.98, 1.18, 0.10), "wool", (0, -0.26, 0.47), bevel=0.045, seg=3), ball(0.22, "linen", (0, 0.62, 0.56), (1.6, 0.9, 0.5))]


def bench(w=1.75, d=0.46, tall=0.5):
    return [b((w, d, 0.08), "plank", (0, 0, tall - 0.08), bevel=0.025, seg=2)] + [log([(x, 0, 0), (x * 0.95, 0, tall - 0.08)], 0.085, sides=6) for x in (-w * 0.39, w * 0.39)]


def mug(at, mat="clay"):
    return [lathe([(0.05, 0), (0.06, 0.02), (0.055, 0.12), (0.045, 0.12), (0.042, 0.04)], mat, sides=9, loc=at), tube([(at[0] + 0.05, at[1], at[2] + 0.1), (at[0] + 0.10, at[1], at[2] + 0.07), (at[0] + 0.05, at[1], at[2] + 0.03)], 0.012, mat, sides=4, subdiv=2)]
