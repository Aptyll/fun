"""What the people of the road and the later lands hold or hang up: a lamp each, and what it hangs from. Usage: lights.py [--preview=out.png] [--draft]

Everything long stands on the ground at its own origin; the lamp and Ansel's bell hang from theirs, and Umber's pipe starts in her hand. Where each goes on whom: src/folk/*.ts.
"""
import math

import bpy
from mathutils import Matrix, Vector

from kit import *
from villager import ball

HOOK = {"crook": (0.0, -0.215, 1.905), "signal": (0.0, -0.115, 1.520)}


def mesh(name, vs, fs, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in vs], [], fs)
    me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    me.materials.append(MATS[mat])
    return o


def mats():
    paint("wood", dark="#5e4334", mid="#86644c", light="#b08c6c", edge="#dcbc96", cavity="#2e1f20", wear=0.6, wear_r=0.010, bump=0.30, ao_dist=0.08, scale=4, streak=(1.8, 1.8, 0.3), rough=0.8)
    paint("iron", dark="#3c4252", mid="#5e667a", light="#8a92a6", edge="#c4cad6", cavity="#1e1c28", wear=0.7, wear_r=0.008, bump=0.12, ao_dist=0.08, scale=4, rough=0.45, metal=0.6)
    paint("brass", dark="#8c6030", mid="#bf8f48", light="#e6c07a", edge="#fff0c4", cavity="#46281e", wear=0.8, wear_r=0.006, bump=0.08, ao_dist=0.06, scale=4, rough=0.38, metal=0.7)
    paint("straw", dark="#7e6438", mid="#a98c58", light="#d0b482", edge="#f0dcb0", cavity="#46342a", wear=0.6, wear_r=0.010, bump=0.25, ao_dist=0.05, rough=0.85)
    paint("wool", dark="#8a4038", mid="#b46054", light="#d88c78", edge="#f4bca4", cavity="#46201f", bump=0.3, wear=0.3, wear_r=0.01, rough=0.95)
    paint("leafy", dark="#46582e", mid="#6b8246", light="#98ac66", edge="#c8d694", cavity="#263424", bump=0.10, wear=0.3, wear_r=0.006, rough=0.75)
    paint("flag", dark="#2c4c5c", mid="#46707e", light="#7aa0a6", edge="#bcd6d0", cavity="#182c3a", bump=0.12, wear=0.4, wear_r=0.01, rough=0.9)
    paint("linen", dark="#c6b496", mid="#e6d8bc", light="#f6ecd6", edge="#fff8e8", cavity="#7e6858", bump=0.12, wear=0.4, wear_r=0.01, rough=0.9)
    paint("glow", dark="#e8a24c", mid="#f4bd70", light="#ffe0a8", emit="#ff9a34", bump=0, wear=0, rough=0.4)


def lamp():
    """Horn panes behind four ribs, a small roof with a chimney, a ring. `lamp_lit` is what glows."""
    p = [arc(0.026, 0.036, -0.0045, 0.0045, 0, 360, "brass", 18, 0.001, 0.002, loc=(0, 0, -0.026), rot=(90, 0, 0)),
         lathe([(0.0, 0.0), (0.020, -0.002), (0.024, -0.026), (0.042, -0.040), (0.098, -0.082), (0.102, -0.094), (0.072, -0.097), (0.0, -0.097)], "iron", 24, loc=(0, 0, -0.052)),
         lathe([(0.0, 0.0), (0.082, 0.0), (0.092, -0.012), (0.088, -0.034), (0.060, -0.044), (0.0, -0.044)], "iron", 24, loc=(0, 0, -0.330))]
    for i in range(4):
        a = math.tau * (i + 0.5) / 4
        p.append(tube([(math.cos(a) * r, math.sin(a) * r, z) for r, z in ((0.070, -0.145), (0.089, -0.195), (0.091, -0.265), (0.078, -0.334))], 0.0068, "brass", 7))
    p.append(tube([(0.0905 * math.cos(a), 0.0905 * math.sin(a), -0.232) for a in [math.tau * i / 22 for i in range(23)]], 0.0055, "brass", 6, subdiv=1))
    return p


def flame():
    return [lathe([(0.020, -0.328), (0.062, -0.322), (0.078, -0.265), (0.076, -0.205), (0.058, -0.152), (0.020, -0.146)], "glow", 20)]


def stick():
    return [tube([(0.010, 0, 0.0), (-0.010, 0.006, 0.40), (0.012, -0.004, 0.82), (-0.004, 0.0, 1.16), (0.022, -0.010, 1.34), (0.085, -0.020, 1.405), (0.135, -0.022, 1.350), (0.120, -0.020, 1.285)], [0.0155, 0.018, 0.019, 0.022, 0.027, 0.027, 0.024, 0.026], "wood", 12, wobble=0.22, subdiv=6),
            cyl(0.0215, 0.045, "iron", 12, 0.004, loc=(0.010, 0, 0)), ball((0.004, 0.022, 1.06), (0.014, 0.012, 0.018), "wood", sides=9)] + [
            tube([(0.021 * math.cos(a), 0.021 * math.sin(a), 0.98 + 0.013 * a / math.tau * 3 + 0.02) for a in [k * 0.55 for k in range(36)]], 0.0062, "straw", 6, subdiv=1)]


def handbell():
    """His own bell, with a ball of wool in its mouth so that it cannot give him away."""
    prof = [(0.0, -0.046), (0.030, -0.048), (0.044, -0.064), (0.050, -0.100), (0.060, -0.142), (0.086, -0.176), (0.090, -0.186), (0.078, -0.186), (0.052, -0.140), (0.040, -0.076), (0.0, -0.068)]
    r = [ball((0.000, 0.0, -0.176), 0.060, "wool", sides=18)]
    for i in range(7):
        a = i * 0.45
        r.append(tube([(0.061 * math.cos(t) * math.cos(a), 0.061 * math.cos(t) * math.sin(a), -0.176 + 0.061 * math.sin(t)) for t in [math.tau * k / 16 for k in range(17)]], 0.0055, "wool", 5, subdiv=1))
    return [lathe(prof, "brass", 28), arc(0.018, 0.027, -0.004, 0.004, 0, 360, "brass", 16, 0.001, 0.002, loc=(0, 0, -0.022), rot=(90, 0, 0)), tube([(0.012, -0.05, -0.215), (0.018, -0.055, -0.265), (0.008, -0.050, -0.310)], 0.005, "wool", 5)] + r


def crook():
    """A shepherd's crook for beans: one has climbed it since spring."""
    pole = [(0, 0, 0.0), (0.008, 0.004, 0.55), (-0.006, 0.0, 1.10), (0.0, 0.0, 1.62), (0.0, -0.010, 1.86), (0.0, -0.075, 1.995), (0.0, -0.165, 2.000), (0.0, -0.215, 1.925)]
    p = [tube(pole, [0.015, 0.0165, 0.017, 0.0165, 0.0165, 0.0155, 0.0135, 0.0105], "wood", 11, wobble=0.18, subdiv=6), cyl(0.020, 0.05, "iron", 12, 0.004)]
    vine = [(0.026 * math.cos(a * 1.25), 0.026 * math.sin(a * 1.25), 1.16 + 0.058 * a) for a in range(12)]
    p.append(tube(vine, 0.0048, "leafy", 6, subdiv=4))
    for k in range(1, 12, 2):
        a = k * 1.25
        d = Vector((math.cos(a), math.sin(a), 0.35)).normalized()
        o = Vector(vine[k])
        lf = sheet_leaf(0.066, 0.052)
        lf.data.transform(Matrix.Translation(o + d * 0.008) @ d.to_track_quat("Y", "Z").to_matrix().to_4x4())
        p.append(lf)
    for z, s in ((1.42, 1), (1.62, -1)):
        p.append(tube([(0.02 * s, -0.018, z), (0.034 * s, -0.026, z - 0.05), (0.030 * s, -0.024, z - 0.115)], [0.004, 0.0095, 0.0045], "leafy", 7))
    return p


def sheet_leaf(L, W):
    n, m = 7, 5
    vs, fs = [], []
    for i in range(n):
        t = i / (n - 1)
        w = W * math.sin(math.pi * min(1, 0.10 + 0.86 * t)) ** 0.8 * (1 - 0.30 * t)
        for j in range(m):
            x = (j / (m - 1) - 0.5) * w
            vs.append((x, L * t, 0.5 * abs(x) - 0.35 * L * t * t))
    for i in range(n - 1):
        for j in range(m - 1):
            a = i * m + j
            fs.append((a, a + 1, a + m + 1, a + m))
    o = mesh("leaf", vs, fs, "leafy")
    o.modifiers.new("s", "SOLIDIFY").thickness = 0.003
    return apply(o)


def signal():
    """A pole for talking to ships. None has answered."""
    p = [tube([(0, 0, 0), (0, 0, 0.8), (0, 0, 1.62)], [0.0165, 0.0165, 0.0135], "wood", 11, subdiv=2), cyl(0.021, 0.05, "brass", 12, 0.004), ball((0, 0, 1.636), 0.022, "brass", sides=14),
         tube([(0, 0, 1.565), (0, -0.060, 1.572), (0, -0.115, 1.545)], [0.0085, 0.008, 0.006], "iron", 8, subdiv=4)]
    for z in (0.52, 1.10):
        p.append(tube([(0.0185 * math.cos(a), 0.0185 * math.sin(a), z + 0.011 * a / math.tau * 1.05) for a in [k * 0.6 for k in range(48)]], 0.0056, "straw", 6, subdiv=1))
    for z0, c, L in ((1.30, "flag", 0.30), (1.10, "linen", 0.26)):  # two flags, blown to one side
        n, m = 12, 6
        vs = [(0.016 + L * i / n, 0.020 * math.sin(i * 0.85 + 0.6 * (j / m) + z0 * 9) * (i / n), z0 + 0.17 * (j / m - 0.0) * (1 - 0.42 * i / n) + 0.036 * i / n - 0.030 * (i / n) ** 2) for i in range(n + 1) for j in range(m + 1)]
        fs = [(i * (m + 1) + j, (i + 1) * (m + 1) + j, (i + 1) * (m + 1) + j + 1, i * (m + 1) + j + 1) for i in range(n) for j in range(m)]
        o = mesh("flag", vs, fs, c)
        o.modifiers.new("s", "SOLIDIFY").thickness = 0.006
        p.append(apply(o))
    return p


def pipe():
    """From her hand, up and away: an iron blowpipe with a wooden grip. The bubble at its end is her lamp."""
    d = Vector((0.12, -0.42, 0.90)).normalized()
    at = lambda t: tuple(d * t)
    return [tube([at(-0.52), at(0.0), at(0.62)], [0.0095, 0.0095, 0.0085], "iron", 10, subdiv=2), tube([at(-0.12), at(0.0), at(0.13)], [0.0155, 0.0180, 0.0155], "wood", 11, subdiv=3), tube([at(-0.50), at(-0.545)], [0.0125, 0.0135], "brass", 10, subdiv=1), tube([at(0.60), at(0.635)], [0.0130, 0.0165], "iron", 10, subdiv=1)]


def bubble():
    d = Vector((0.12, -0.42, 0.90)).normalized()
    c = d * 0.755
    return [ball(tuple(c), (0.118, 0.118, 0.126), "glow", sides=26), tube([tuple(d * 0.625), tuple(d * 0.665)], [0.018, 0.040], "glow", 12, subdiv=1)]


if __name__ == "__main__":
    draft, prev = args()
    reset()
    mats()
    out = [group(n, f(), (x, 0, 0)) for n, f, x in (("lamp", lamp, 0), ("lamp_lit", flame, 0), ("stick", stick, 0.5), ("handbell", handbell, 1.0), ("crook", crook, 1.5), ("signal", signal, 2.0), ("pipe", pipe, 2.8), ("pipe_lit", bubble, 2.8))]
    if prev:
        preview("lights", out, prev, cam=(1.4, -5.2, 1.5), look=(1.4, 0, 0.9), fov=34, res=(1400, 900), spp=16)
    else:
        bake("lights", out, 1024, spp=10, emissive=True, draft=draft)
