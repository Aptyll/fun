"""What the villagers carry: Posy's duck, the lantern everybody has on the rope, a basket of apples. And Nell's board with her dough, which lies on a crate by her fire. Usage: things.py [--preview=out.png] [--draft]

Each stands at its own origin the way it is held: the duck by its belly, the lantern by its ring, the basket by its rim.
The duck is a third larger than a real toy: it has to be seen from the game's camera.
"""
import random

import bpy

from kit import *
from villager import ball, melt, smooth


def mats():
    paint("duck", dark="#d09a34", mid="#f0c25a", light="#ffe08c", edge="#fff6d0", cavity="#7a4a24", wear=0.7, wear_r=0.012, ao_dist=0.08, bump=0.06, chips=0.25, chip_col="#c89a6c", rough=0.6)
    paint("bill", dark="#a04a20", mid="#d0682e", light="#f09050", edge="#ffc898", cavity="#4a1c18", wear=0.4, wear_r=0.01, rough=0.6)
    paint("wood", dark="#8a6242", mid="#b88a5e", light="#dcb284", edge="#fbe0b8", cavity="#48302a", wear=0.6, wear_r=0.012, bump=0.10, ao_dist=0.08, rough=0.75)
    paint("wheel", dark="#6e2c26", mid="#984338", light="#c06a54", edge="#eeb090", cavity="#301218", wear=0.6, wear_r=0.012, rough=0.65)
    paint("soot", dark="#181216", mid="#241a20", light="#3a2c34", rough=0.3)
    paint("straw", dark="#8e6a30", mid="#c09a4c", light="#e6c478", edge="#fff0b8", cavity="#4e3420", wear=0.6, wear_r=0.010, bump=0.25, ao_dist=0.05, rough=0.85)
    paint("brass", dark="#7a5424", mid="#b48438", light="#e6ba64", edge="#fff0b0", cavity="#3a2418", metal=0.7, rough=0.42, wear=0.6, wear_r=0.010)
    paint("apple", dark="#8a2a20", mid="#bc4630", light="#e07c4c", edge="#ffc094", cavity="#401418", wear=0.2, wear_r=0.01, bump=0.05, rough=0.45)
    paint("green", dark="#5a7030", mid="#86a048", light="#b6c878", edge="#e4f0b0", cavity="#2a3420", rough=0.5)
    paint("dough", dark="#c8ac84", mid="#ead6b0", light="#f8ecd0", edge="#fffaea", cavity="#a07c54", wear=0.2, wear_r=0.012, ao_dist=0.05, bump=0.05, rough=0.7)
    paint("flour", dark="#d8cdb8", mid="#efe7d6", light="#fbf6ea", edge="#ffffff", cavity="#b8a888", wear=0.1, wear_r=0.01, bump=0.12, rough=0.95)
    paint("glow", dark="#e08a28", mid="#ffb44a", light="#ffdc90", edge="#fff4cc", emit="#ffa63c")


def duck():
    V = Vector
    body = melt([ball((0, 0.02, 0.0), (0.082, 0.150, 0.078), "duck"), ball((0, -0.080, 0.045), (0.060, 0.070, 0.072), "duck"), ball((0, -0.112, 0.125), (0.064, 0.070, 0.062), "duck"),
                 tube([V((0, 0.12, 0.02)), V((0, 0.185, 0.060)), V((0, 0.215, 0.105))], [0.060, 0.038, 0.014], "duck", 12)], 0.0085, 4, 0.5)
    p = [body, box((0.056, 0.080, 0.018), "bill", 0.008, 2, loc=(0, -0.195, 0.118), rot=(6, 0, 0)), box((0.046, 0.062, 0.012), "bill", 0.005, 2, loc=(0, -0.186, 0.104), rot=(-4, 0, 0))]
    for s in (-1, 1):
        p.append(melt([ball((s * 0.074, 0.035, 0.018), (0.020, 0.090, 0.045), "duck", (12, 0, s * 6)), ball((s * 0.076, 0.105, 0.036), (0.014, 0.045, 0.022), "duck", (24, 0, 0))], 0.0070, 3, 0.5))
        p.append(ball((s * 0.052, -0.148, 0.142), (0.010, 0.010, 0.012), "soot", sides=10))
        p += [cyl(0.044, 0.024, "wheel", 14, 0.007, loc=(s * 0.074 - 0.012, y, -0.092), rot=(0, 90, 0)) for y in (-0.075, 0.085)]
        p += [ball((s * 0.088, y, -0.092), (0.008, 0.012, 0.012), "wood", sides=8) for y in (-0.075, 0.085)]
    p.append(box((0.090, 0.260, 0.024), "wood", 0.008, 2, loc=(0, 0.005, -0.082)))
    p.append(tube([(0, -0.125, -0.080), (0.02, -0.160, -0.120), (0.0, -0.150, -0.190), (0.018, -0.135, -0.250)], 0.0055, "straw", 6))
    p.append(ball((0.018, -0.135, -0.258), 0.013, "wheel", sides=8))
    return p


def lantern():
    """A straw-bound lantern: a ring for the hand, a small roof, four thin ribs."""
    p = [arc(0.030, 0.039, -0.0045, 0.0045, 0, 360, "brass", 18, 0.001, 0.002, loc=(0, 0, -0.030), rot=(90, 0, 0)),
         lathe([(0.0, 0.050), (0.018, 0.046), (0.030, 0.022), (0.074, 0.0), (0.078, -0.010), (0.060, -0.012)], "brass", 20, loc=(0, 0, -0.120)),
         lathe([(0.060, 0.0), (0.066, -0.006), (0.066, -0.026), (0.050, -0.036), (0.0, -0.036)], "wood", 20, loc=(0, 0, -0.268))]
    p += [tube([(0.055 * c, 0.055 * s, -0.128), (0.066 * c, 0.066 * s, -0.200), (0.056 * c, 0.056 * s, -0.272)], 0.0055, "brass", 6) for c, s in ((math.cos(a), math.sin(a)) for a in (0.785, 2.356, 3.927, 5.498))]
    p += [tube([(0.069 * math.cos(a), 0.069 * math.sin(a), h) for a in [i * math.tau / 16 for i in range(17)]], 0.0085, "straw", 7, subdiv=1) for h in (-0.276, -0.289)]
    return p


def flame():
    return [lathe([(0.030, -0.268), (0.052, -0.245), (0.058, -0.200), (0.052, -0.155), (0.034, -0.130)], "glow", 16)]


def basket():
    rnd = random.Random(4)
    ring = lambda r, h, t, m="straw": tube([(r * math.cos(a), r * 0.82 * math.sin(a), h) for a in [i * math.tau / 20 for i in range(21)]], t, m, 7, subdiv=1)
    p = [ring(0.120 + 0.060 * math.sin(i / 7 * 1.5), -0.170 + 0.024 * i, 0.0145) for i in range(8)] + [ring(0.184, 0.006, 0.018)]
    p.append(cyl(0.118, 0.02, "straw", 18, 0.004, loc=(0, 0, -0.182)))
    p[-1].scale = (1, 0.82, 1)
    for x, y, h in ((0, 0, 0.040), (0.082, 0.015, 0.022), (-0.080, 0.025, 0.024), (0.035, -0.080, 0.018), (-0.045, -0.072, 0.022), (0.040, 0.085, 0.018), (-0.030, 0.088, 0.014), (0.115, -0.045, 0.002), (-0.118, -0.035, 0.0)):
        r = rnd.uniform(0.042, 0.050)
        p.append(xf(lathe([(0.0, r * 0.62), (r * 0.30, r * 0.82), (r * 0.80, r * 0.60), (r, 0), (r * 0.70, -r * 0.70), (0.0, -r * 0.78)], "green" if rnd.random() < 0.25 else "apple", 12), (x, y, h), (rnd.uniform(-25, 25), rnd.uniform(-25, 25), 0)))
        p.append(xf(tube([(0, 0, r * 0.5), (0.004, 0, r * 1.15)], 0.0035, "wood", 5), (x, y, h)))
    return p


def rib():
    """A steamed maple rib for a roof, 3 m long along y and bent like a bow, its ends bound with rope. Its middle is the origin."""
    way = [(0, -1.5 + 0.25 * i, 0.20 * math.cos((i - 6) / 6 * 1.45) - 0.05) for i in range(13)]
    p = [tube(way, [0.030] + [0.040] * 11 + [0.028], "wood", 9, subdiv=2)]
    for y, h in ((-1.28, 0.0), (1.28, 0.0), (-1.20, 0.01), (1.20, 0.01)):
        z = 0.20 * math.cos(y / 1.5 * 1.45) - 0.05
        p.append(tube([(0.046 * math.cos(a), y + 0.012 * a / 3, z + 0.046 * math.sin(a)) for a in [i * math.tau / 10 for i in range(31)]], 0.0095, "straw", 6, subdiv=1))
    return p


def needle():
    """A maple needle as long as an arm, for sewing rope into walls: 0.75 m, held near its eye, its point forward, with the end of the rope through it."""
    return [tube([(0, 0.16, 0), (0, 0.10, 0), (0, -0.30, 0), (0, -0.59, 0)], [0.013, 0.021, 0.017, 0.004], "wood", 9, subdiv=3),
            tube([(0.024 * math.cos(a), 0.13 + 0.016 * math.sin(a), 0.010 * math.sin(a)) for a in [i * math.tau / 10 for i in range(11)]], 0.0085, "straw", 6, subdiv=1),
            tube([(0.018, 0.135, 0), (0.05, 0.20, -0.05), (0.03, 0.25, -0.16), (0.05, 0.24, -0.27)], 0.0095, "straw", 6)]


def board():
    """Her maple board, floured, with two loaves already shaped, their tops cut with the village's three strokes. The underside of its planks is the origin; -y is where she stands."""
    rnd = random.Random(9)
    p = [box((0.241, 0.46, 0.034), "wood", 0.005, 2, loc=(x, 0, 0.0)) for x in (-0.24, 0.0, 0.24)]
    p += [box((0.76, 0.050, 0.020), "wood", 0.006, 2, loc=(0, y, -0.012)) for y in (-0.15, 0.15)]
    for x, y, a, b in ((-0.13, -0.05, 0.20, 0.15), (-0.29, 0.06, 0.06, 0.08), (0.10, -0.15, 0.09, 0.05), (0.03, 0.13, 0.08, 0.05)):  # flour lies where the hands have been
        rim = [rnd.uniform(0.82, 1.12) for _ in range(20)]
        d = lathe([(0.0, 0.0050), (0.80, 0.0040), (1.0, 0.0)], "flour", 20)
        for v in d.data.vertices:
            k = rim[int((math.atan2(v.co.y, v.co.x) % math.tau) / math.tau * 20) % 20]
            v.co.x *= a * k; v.co.y *= b * k
        p.append(xf(d, (x, y, 0.0345)))
    for y in (0.095, -0.095):
        p.append(ball((0.255, y, 0.060), (0.078, 0.070, 0.050), "dough", sides=18))
        p += [tube([(0.255 + dx, y - 0.035, 0.099), (0.255 + dx * 1.1, y, 0.1085), (0.255 + dx, y + 0.035, 0.099)], 0.0045, "flour", 5) for dx in (-0.026, 0.0, 0.026)]
    return p


def dough():
    """The lump under her fists: flat where they land, thick at its rim. It has its own origin, so the game can press it down."""
    lump = melt([ball((0, 0, 0.040), (0.150, 0.115, 0.050), "dough"), ball((-0.085, 0.030, 0.050), (0.065, 0.060, 0.050), "dough"), ball((0.080, 0.035, 0.048), (0.070, 0.055, 0.048), "dough"), ball((0.0, 0.070, 0.058), (0.090, 0.045, 0.048), "dough")], 0.0085, 4, 0.5)
    return [lump]


def thin(ob, keep):
    ob.modifiers.new("d", "DECIMATE").ratio = keep
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier="d")
    return ob


if __name__ == "__main__":
    draft, prev = args()
    reset()
    mats()
    out = [group("duck", duck(), (0, 0, 0)), group("lantern", lantern(), (0.55, 0, 0)), group("lantern_lit", flame(), (0.55, 0, 0)), group("basket", basket(), (1.15, 0, 0)), group("rib", rib(), (1.7, 0, 0)), group("needle", needle(), (2.1, 0, 0)), group("board", board(), (2.7, 0, 0)), group("dough", dough(), (3.4, 0, 0))]
    for ob, keep in zip(out, (0.45, 0.40, 1, 0.30, 0.6, 0.6, 0.6, 0.5)):  # small in the picture, and forty people may carry them
        thin(ob, keep)
    if prev:
        out[0].location.x = 0.05
        preview("things", out, prev, cam=(2.75, -1.6, 1.1), look=(3.0, 0, 0.0), fov=40, res=(1200, 640), spp=16)
    else:
        bake("things", out, 512, spp=10, emissive=True, draft=draft)
