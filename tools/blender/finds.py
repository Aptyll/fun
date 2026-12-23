"""Gear made in one place: two items for each map, magic to legendary, in public/models/finds/<map>.glb, and one icon each in public/icons.

Every map has its own materials and one idea, so an item tells where it was found before its name is read:
autumn     red enamel, black iron and clockwork      Millblade, Weathervane
bellfrost  frosted steel, birch and white fur        Icebreaker (an axe), Drift Cloak
moonwater  pearl, sea-green bronze and the moon      Heronblade, Moonshell
reach      sun-worn gold, copper and turquoise       Duneblade, Hourglass
glasswood  cut crystal grown through dark root       Shardblade, Geode Mail
Rarity keeps the outline language of weapons.py: one curve and a stone, then pierced and hooked, then the sun and wings. Dye repeats the loot colour.
Blades fit the hero's hands as in weapons.py; the rest stands as in wear.py. The worn cloak and mail are in worn_finds.py.
Usage: finds.py [--draft] [--preview=out.png] [--icons] [map or item ...]
"""
from sculpt import *
import kit
import wear
import weapons as W
from wear import around, on_body, ring
from weapons import blade, both, edge, ember_pommel, even, grip, lozenge, plate as flat, span, strip, sun

RARITIES = ("magic", "rare", "legendary")
DYE = dict(magic="blue", rare="violet", legendary="crimson")
CLOTH = dict(magic="bluecloth", rare="violetcloth", legendary="redcloth")


def mats():
    wear.mats()
    metal = dict(cavity="#1c1826", ao_dist=0.05)
    paint("enamel", dark="#6e1512", mid="#a62a1c", light="#cf4a2c", edge="#f0b08a", wear=0.9, wear_r=0.010, bump=0.05, scale=4, rough=0.42, metal=0.1, chips=0.5, chip_col="#3a3238", chip_metal=0.4, **metal)
    paint("frost", dark="#7f97ad", mid="#b4cbdc", light="#e6f2fa", edge="#ffffff", wear=1.0, wear_r=0.014, bump=0.10, scale=3.5, streak=(2, 1, 0.3), rough=0.38, metal=0.35, strokes=0.25, **metal)
    paint("birch", dark="#8f7f70", mid="#c4b6a2", light="#e8dfcd", edge="#fff8ea", cavity="#2c2020", wear=0.6, wear_r=0.010, bump=0.2, ao_dist=0.05, scale=5, streak=(0.4, 0.4, 3.0), rough=0.8)
    paint("fur", dark="#a9a7b4", mid="#dcdbe2", light="#fbfaf8", edge="#ffffff", cavity="#5a5568", wear=0.4, wear_r=0.010, bump=0.3, ao_dist=0.09, scale=7, streak=(3, 3, 0.5), rough=0.95)
    paint("pearl", dark="#b9b4c4", mid="#dfdbe0", light="#fbf6ee", edge="#ffffff", wear=0.6, wear_r=0.012, bump=0.03, scale=2.6, rough=0.22, metal=0.2, **metal)
    paint("patina", dark="#23564e", mid="#3f8573", light="#74b89c", edge="#e2c27c", wear=1.0, wear_r=0.010, bump=0.12, scale=5, rough=0.55, metal=0.4, pits=0.3, **metal)
    paint("copper", dark="#8a4428", mid="#b96338", light="#e08d54", edge="#ffd8a4", wear=0.9, wear_r=0.010, bump=0.06, scale=4, rough=0.36, metal=0.7, **metal)
    paint("turquoise", dark="#146870", mid="#25979a", light="#62cfc4", edge="#c4fff0", wear=0.4, wear_r=0.006, bump=0.05, scale=9, rough=0.35, cracks=0.5, **metal)
    paint("linen", dark="#a48a68", mid="#d0b78e", light="#efdfbc", edge="#fff6de", cavity="#3a2620", wear=0.5, wear_r=0.010, bump=0.15, ao_dist=0.06, scale=5, rough=0.85)
    paint("crystal", dark="#4c9c96", mid="#8fd0c4", light="#dcfaf0", edge="#ffffff", cavity="#1e4a58", wear=1.0, wear_r=0.014, bump=0.03, ao_dist=0.06, scale=2.4, rough=0.16, metal=0.15, island=0.5)
    paint("root", dark="#2a1d26", mid="#4a3436", light="#74564c", edge="#a88468", cavity="#120a14", wear=0.7, wear_r=0.010, bump=0.35, ao_dist=0.05, scale=5, streak=(2, 2, 0.4), rough=0.85)
    paint("rock", dark="#3a3548", mid="#575066", light="#7d768a", edge="#aaa3b6", cavity="#191524", wear=0.9, wear_r=0.012, bump=0.35, ao_dist=0.06, scale=4, rough=0.85, strokes=0.6)


# ------------------------------------------------------------------ parts

def gear(z, r, mat, teeth=12, depth=0.050, hole=0.45, x=0.0, y=0.0, turn=0.0):
    """Cog facing the viewer."""
    rim = []
    for k in range(teeth):
        for q, R in ((-0.30, 0.82), (-0.20, 1.0), (0.20, 1.0), (0.30, 0.82)):
            a = TAU * (k + q) / teeth + math.radians(turn)
            rim.append((R * r * math.cos(a), R * r * math.sin(a)))
    p = [prism(rim, depth, mat, 0.004, 1, loc=(x, y, z)), arc(hole * r, hole * r + 0.012, -depth / 2 - 0.008, depth / 2 + 0.008, 0, 360, mat, 18, 0.003, 0.003, loc=(x, y, z), rot=(90, 0, 0))]
    return p


def knob(z, r, depth, mat, x=0.0, y=0.0):
    """Round stone or boss showing on both faces."""
    return lathe([(0.001, -depth / 2), (r * 0.6, -depth * 0.44), (r, -depth * 0.2), (r, depth * 0.2), (r * 0.6, depth * 0.44), (0.001, depth / 2)], mat, 12, loc=(x, y, z), rot=(90, 0, 0))


def moon(z, R, thick, mat, depth=0.040, open_=0.62, turn=0.0, x=0.0, y=0.0, n=15):
    """Crescent lying on its back, horns up, `R` from middle to rim; `open_` is how far the inner circle is lifted."""
    a0 = math.radians(200)
    out = [(R * math.cos(a), R * math.sin(a)) for a in np.linspace(-math.pi / 2 - a0 / 2, -math.pi / 2 + a0 / 2, n)]
    (x0, z0), r = out[0], None
    low = -R + thick  # lowest point of the inner curve; it passes through both horns
    c = (x0 * x0 + z0 * z0 - low * low) / (2 * (z0 - low))
    r = c - low
    b = math.atan2(z0 - c, x0) % TAU
    inn = [(r * math.cos(a), c + r * math.sin(a)) for a in np.linspace(b, 3 * math.pi - b, n)][1:-1]
    return prism([(px, pz) for px, pz in out + inn[::-1]], depth, mat, 0.005, 1, loc=(x, y, z), rot=(0, turn, 0))


def shard(a, b, r, mat="crystal", sides=6, head=0.24, foot=0.6, turn=0.0, wide=1.0):
    """Cut crystal from a to b: a prism with a leaning point. `wide` flattens it along Y when below 1."""
    a, b = Vector(a), Vector(b)
    L = (b - a).length
    bm = bmesh.new()
    rnd = random.Random(int(1e4 * (a.x + 3 * b.z + 7 * r)) & 0xffff)
    R = []
    for z, k in ((0, foot), (L * 0.16, 0.94), (L * (1 - head), 1.0)):
        R.append([bm.verts.new((r * k * math.cos(TAU * i / sides), r * k * wide * math.sin(TAU * i / sides), z + (rnd.uniform(-0.05, 0.05) * L if k == 1.0 else 0))) for i in range(sides)])
    tip = bm.verts.new((r * 0.10, 0, L))
    for p, q in zip(R, R[1:]):
        for k in range(sides):
            bm.faces.new((p[k], p[(k + 1) % sides], q[(k + 1) % sides], q[k]))
    for k in range(sides):
        bm.faces.new((R[-1][k], R[-1][(k + 1) % sides], tip))
    bm.faces.new(R[0][::-1])
    ob = kit._finish(bm, "shard", mat, 0, 0, smooth=False)
    m = ob.modifiers.new("b", "BEVEL")
    m.width, m.segments, m.limit_method, m.angle_limit = min(0.004, r * 0.12), 1, "ANGLE", math.radians(10)
    apply(ob)
    t = (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4() @ Matrix.Rotation(math.radians(turn), 4, "Z") if abs((b - a).normalized().z) < 0.999 else Matrix.Rotation(math.radians(turn), 4, "Z")
    ob.data.transform(Matrix.Translation(a) @ t)
    return ob


def winding(pts, r, mat="root", sides=6):
    return tube(pts, [r * 1.15] + [r] * (len(pts) - 2) + [r * 0.35], mat, sides, ridges=3, ridge=0.12, twist=0.4, subdiv=3)


def pommel(m, stone="core"):
    return [lathe([(0.016, -0.414), (0.036, -0.396), (0.042, -0.368), (0.030, -0.342), (0.024, -0.328)], m, 8), lathe([(0.001, -0.428), (0.016, -0.419), (0.018, -0.406)], stone, 8)]


# ------------------------------------------------------------------ Amber Cliffs

def millblade(r):
    """The old machines' own make: a steel bar gripped by a red housing, with clockwork where a guard would be."""
    if r == "magic":
        p = [blade(even([(0.30, 0.058, 0.020, 0.5), (0.52, 0.062, 0.020, 0.5), (0.58, 0.088, 0.019, 0.48), (1.30, 0.096, 0.017, 0.45), (1.40, 0.090, 0.016, 0.42), (1.66, 0.004, 0.003, 0.3)]), "steel")]
        p.append(prism([(-0.014, 0.52), (0.014, 0.52), (0.012, 1.22), (0, 1.27), (-0.012, 1.22)], 0.046, "black", 0.003, 1))
        p.append(prism([(-0.070, 0.13), (0.070, 0.13), (0.082, 0.30), (0.074, 0.46), (0.030, 0.55), (-0.030, 0.55), (-0.074, 0.46), (-0.082, 0.30)], 0.066, "enamel", 0.009))
        p += [prism([(-0.007, 0.30), (0.007, 0.30), (0.007, 0.45), (-0.007, 0.45)], 0.076, "glow", 0.002, 1)]
        p += both(lambda s: [cyl(0.010, 0.084, "bronze", 8, 0.003, loc=(s * 0.050, 0.042, z), rot=(90, 0, 0)) for z in (0.29, 0.42)])
        p += both(lambda s: [flat([(0.050, 0.100), (0.140, 0.096), (0.205, 0.130), (0.226, 0.196), (0.180, 0.160), (0.120, 0.148), (0.050, 0.156)], s, 0.040, "bronze", 0.007)])
        p += gear(0.125, 0.098, "bronze", 10, 0.076) + [knob(0.125, 0.040, 0.100, "core")]
        return p + grip("blue", 11, z1=0.05, band="bronze") + pommel("bronze")
    if r == "rare":  # a saw with a train of cogs running up the middle
        teeth = lambda s: [(z, *sorted((s * 0.030, s * w)), t, 0.35) for z, w, t in
                           [(0.40, 0.080, 0.020)] + [q for k in range(5) for q in ((0.46 + 0.17 * k, 0.082, 0.019), (0.585 + 0.17 * k, 0.122 - 0.004 * k, 0.018), (0.605 + 0.17 * k, 0.084, 0.018))] + [(1.36, 0.086, 0.016)]]
        p = both(lambda s: [blade(teeth(s), "pale")])
        p.append(blade(even([(1.315, 0.050, 0.019, 0.4), (1.345, 0.112, 0.018, 0.4), (1.40, 0.116, 0.016, 0.4), (1.66, 0.003, 0.003, 0.3)]), "pale"))
        p.append(prism([(-0.078, 0.13), (0.078, 0.13), (0.092, 0.26), (0.088, 0.40), (0.056, 0.46), (-0.056, 0.46), (-0.088, 0.40), (-0.092, 0.26)], 0.070, "enamel", 0.009))
        p.append(prism([(-0.008, 0.40), (0.008, 0.40), (0.008, 1.32), (-0.008, 1.32)], 0.018, "gold", 0.002, 1))
        for k, z in enumerate((0.55, 0.72, 0.89, 1.06, 1.23)):
            p += gear(z, 0.046, "gold", 8, 0.026, 0.40, turn=22 * k) + [knob(z, 0.017, 0.044, "core")]
        p += both(lambda s: [flat([(0.050, 0.060), (0.140, 0.052), (0.226, 0.090), (0.276, 0.176), (0.262, 0.262), (0.222, 0.182), (0.150, 0.140), (0.050, 0.140)], s, 0.046, "gold", 0.008),
                             flat([(0.040, 0.060), (0.110, 0.030), (0.146, -0.040), (0.166, 0.010), (0.140, 0.072), (0.080, 0.092)], s, 0.036, "enamel", 0.006)])
        p += both(lambda s: [prism([(s * 0.034, 0.24), (s * 0.052, 0.24), (s * 0.056, 0.40), (s * 0.038, 0.40)][::s], 0.080, "glow", 0.002, 1)])
        p += gear(0.130, 0.106, "gold", 12, 0.082) + [knob(0.130, 0.044, 0.108, "core")]
        return p + grip("violet", 11, z1=0.05, band="gold") + pommel("gold")
    # legendary: four sails of a mill folded into one blade, turning about a burning hub
    p = [prism([(-0.022, 0.30), (0.022, 0.30), (0.016, 1.42), (-0.016, 1.42)], 0.040, "enamel", 0.006)]
    p += [prism([(-0.008, 0.34), (0.008, 0.34), (0.006, 1.38), (-0.006, 1.38)], 0.052, "core", 0.002, 1)]
    for k in range(4):
        z, w = 0.36 + 0.255 * k, 0.168 - 0.010 * k
        p += both(lambda s: [blade([(q, *sorted((s * 0.028, s * x)), t, 0.4) for q, x, t in ((z, 0.070, 0.018), (z + 0.050, 0.084, 0.018), (z + 0.215, w, 0.016), (z + 0.238, w - 0.010, 0.014), (z + 0.250, 0.060, 0.014))], "pale"),
                             prism([(s * 0.026, z + 0.232), (s * (w - 0.006), z + 0.216), (s * (w + 0.010), z + 0.236), (s * 0.026, z + 0.256)][::s], 0.040, "gold", 0.003, 1),
                             knob(z + 0.243, 0.012, 0.056, "gold", s * 0.046)])
    p.append(blade(even([(1.37, 0.050, 0.017, 0.4), (1.42, 0.074, 0.016, 0.4), (1.52, 0.050, 0.012, 0.36), (1.66, 0.003, 0.003, 0.3)]), "pale"))
    p.append(prism([(-0.070, 0.13), (0.070, 0.13), (0.090, 0.24), (0.080, 0.35), (0.030, 0.40), (-0.030, 0.40), (-0.080, 0.35), (-0.090, 0.24)], 0.070, "enamel", 0.009))
    p += both(lambda s: [flat([(0.060, 0.100), (0.170, 0.108), (0.270, 0.170), (0.350, 0.300), (0.290, 0.260), (0.200, 0.196), (0.060, 0.170)], s, 0.036, "gold", 0.006),
                         flat([(0.060, 0.060), (0.170, 0.050), (0.268, 0.090), (0.336, 0.190), (0.250, 0.142), (0.160, 0.112), (0.060, 0.120)], s, 0.048, "enamel", 0.007)])
    return p + gear(0.150, 0.128, "gold", 14, 0.082, 0.62) + sun(0.150, 0.72) + grip("crimson", 11, z1=0.03, band="gold") + ember_pommel()


ROOSTER = [(-0.030, -0.080), (0.040, -0.085), (0.105, -0.050), (0.135, 0.020), (0.140, 0.090), (0.178, 0.104), (0.142, 0.128), (0.146, 0.158), (0.128, 0.150), (0.118, 0.186), (0.100, 0.160), (0.078, 0.180), (0.072, 0.140),
           (0.052, 0.090), (0.010, 0.050), (-0.040, 0.052), (-0.080, 0.110), (-0.120, 0.170), (-0.180, 0.190), (-0.150, 0.140), (-0.216, 0.130), (-0.166, 0.090), (-0.214, 0.050), (-0.150, 0.034), (-0.176, -0.020), (-0.110, -0.010), (-0.080, -0.055)]


def weathervane(r):
    """Off a farmhouse roof: an arrow, a rooster and the arms that name the winds."""
    m = dict(magic="bronze", rare="gold", legendary="gold")[r]
    p = [cyl(0.013, 0.46, "black" if r == "magic" else m, 8, 0.003, loc=(0, 0, -0.32)), lathe([(0.075, -0.345), (0.082, -0.325), (0.046, -0.300), (0.030, -0.262), (0.018, -0.250)], "enamel" if r != "legendary" else m, 10, 0.004)]
    arrow = lambda z, L: [box((2 * L, 0.018, 0.018), m, 0.004, 1, loc=(0, 0, z - 0.009)), flat([(L - 0.030, z - 0.050), (L + 0.090, z), (L - 0.030, z + 0.050), (L - 0.008, z)], 1, 0.022, m, 0.004)]
    winds = lambda z, L: [tube([(-L * c, -L * s, z), (0, 0, z), (L * c, L * s, z)], 0.008, m, 6, subdiv=1) for c, s in ((0.86, 0.5), (0.5, -0.86))] + [lathe([(0.001, -0.022), (0.020, 0), (0.001, 0.022)], m, 8, loc=(q * L * c, q * L * s, z)) for q in (1, -1) for c, s in ((0.86, 0.5), (0.5, -0.86))]
    if r == "magic":  # only the arrow, with a leaf for a tail
        p += arrow(0.090, 0.200) + winds(-0.090, 0.150)
        p += [flat([(0.120, 0.090), (0.170, 0.150), (0.250, 0.176), (0.350, 0.150), (0.300, 0.090), (0.350, 0.030), (0.250, 0.004), (0.170, 0.030)], -1, 0.022, "blue", 0.005), tube([(-0.13, -0.014, 0.090), (-0.32, -0.014, 0.090)], 0.007, m, 6, subdiv=1)]
        p += [knob(0.090, 0.038, 0.060, "core"), arc(0.036, 0.054, -0.020, 0.020, 0, 360, m, 18, 0.003, 0.003, loc=(0, 0, 0.090), rot=(90, 0, 0))]
        return p + [lathe([(0.014, 0.12), (0.024, 0.150), (0.010, 0.185), (0.001, 0.230)], m, 8)]
    bird = [(x * 1.35, z * 1.35 + 0.215) for x, z in ROOSTER]
    if r == "rare":
        p += arrow(0.075, 0.220) + winds(-0.110, 0.160)
        p += [prism(bird, 0.024, "violet", 0.005, 1), knob(0.385, 0.012, 0.036, "core", 0.140)]
        p += [tube([(x, -0.006, z) for x, z in bird + bird[:1]], 0.008, m, 6, subdiv=1)]
        p += [tube([(-0.02, -0.018, 0.185), (-0.11, -0.018, 0.23), (-0.20, -0.018, z)], [0.009, 0.008, 0.004], m, 5, subdiv=2) for z in (0.44, 0.375, 0.285)]
        p += both(lambda s: [flat([(0.070, 0.060), (0.120, 0.020), (0.130, -0.050), (0.100, -0.020), (0.050, 0.030)], s, 0.018, m, 0.004)])
        return p + [lozenge(-0.030, 0.026, 0.044, 0.050, "core"), lozenge(-0.030, 0.040, 0.062, 0.036, m)]
    p += arrow(0.060, 0.260) + winds(-0.130, 0.165)
    p += [arc(0.125, 0.160, -0.013, 0.013, 0, 360, m, 32, 0, 0.004, loc=(0, 0.030, 0.215), rot=(90, 0, 0))] + [xf(o, (0, 0.030, 0.215)) for o in [prism([(math.cos(a - 0.05) * 0.16, math.sin(a - 0.05) * 0.16), (math.cos(a) * R, math.sin(a) * R), (math.cos(a + 0.05) * 0.16, math.sin(a + 0.05) * 0.16)][::-1], 0.020, m, 0.003, 1) for a, R in [(TAU * k / 16, 0.300 if k % 2 else 0.250) for k in range(16)]]]
    p += [knob(0.215, 0.122, 0.022, "core", 0, 0.034), prism(bird, 0.030, "crimson", 0.006, 1), tube([(x, -0.010, z) for x, z in bird + bird[:1]], 0.009, m, 6, subdiv=1), knob(0.385, 0.012, 0.046, "core", 0.140)]
    return p + [tube([(-0.02, -0.022, 0.185), (-0.11, -0.022, 0.23), (-0.20, -0.022, z)], [0.010, 0.009, 0.004], m, 5, subdiv=2) for z in (0.44, 0.375, 0.285)]


# ------------------------------------------------------------------ Bellfrost

def haft(top, mat="birch", r=0.024):
    """The grip runs on as a straight pole."""
    return [cyl(r, top - 0.05, mat, 10, 0.003, loc=(0, 0, 0.05))]


def axe(pts, depth, mat, back, thin=0.004):
    """Axe head from its outline: thick at `back` (an x), thinning to nothing at the edge furthest from it."""
    ob = prism(pts, depth, mat, 0, 0)
    far = max(x for x, _ in pts)
    ob.data.materials.clear()
    ob.data.materials.append(MATS[mat])
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bm.to_mesh(ob.data)
    bm.free()
    for v in ob.data.vertices:
        k = min(1.0, max(0.0, (v.co.x - back) / (far - back)))
        v.co.y *= 1 - (1 - thin / depth) * k ** 1.3
    m = ob.modifiers.new("b", "BEVEL")
    m.width, m.segments, m.limit_method, m.angle_limit = 0.004, 1, "ANGLE", math.radians(30)
    return apply(ob)


def beard(z0, z1, reach, dip, n=9):
    """Outline of an axe head on the right: a waist at the haft, sweeping out to a curved edge from z0 to z1."""
    mid = (z0 + z1) / 2
    e = [(reach * (0.84 + 0.16 * math.sin(math.pi * k)), z0 + (z1 - z0) * k) for k in span(0, 1, n)]
    return [(0.0, mid - 0.09), (reach * 0.35, mid - 0.085 - dip * 0.25), (reach * 0.62, z0 + 0.10)] + e + [(reach * 0.60, z1 - 0.055), (reach * 0.32, mid + 0.130), (0.0, mid + 0.12)]


def icebreaker(r):
    """An axe for keeping a harbour open: birch pole, frosted steel, a fur wrap under the head."""
    m = dict(magic="bronze", rare="gold", legendary="gold")[r]
    p = grip(DYE[r], 11, band=m) + haft(1.50) + pommel(m)
    p += [lathe([(0.026, z), (0.034, z + 0.012), (0.034, z + 0.030), (0.026, z + 0.042)], m, 10) for z in (0.085, 0.62)]
    # tufts of fur tied below the head
    p += [lock([(0.020 * c, 0.020 * s, 0.76), (0.056 * c, 0.050 * s, 0.70 - 0.02 * (k % 3)), (0.046 * c, 0.044 * s, 0.61 - 0.03 * (k % 2))], 0.034, 0.020, "fur", (0, 0, 0.68), sub=2, sides=6) for k in range(8) for c, s in [(math.cos(TAU * k / 8), math.sin(TAU * k / 8))]]
    spike = lambda top, w: blade(even([(1.44, w, 0.020, 0.4), (1.50, w * 1.25, 0.018, 0.4), (top, 0.003, 0.003, 0.3)]), "frost")
    if r == "magic":
        p += [axe(beard(0.90, 1.56, 0.330, 0.10), 0.060, "frost", 0.02), box((0.095, 0.082, 0.260), m, 0.012, loc=(0.0, 0, 1.130)), spike(1.66, 0.030)]
        p += [axe([(-x, z) for x, z in ((0.0, 1.20), (0.0, 1.32), (0.080, 1.300), (0.150, 1.255), (0.080, 1.215))], 0.050, "frost", -0.2)]
        p.append(prism([(0.085, 1.235), (0.200, 1.262), (0.275, 1.300), (0.190, 1.248), (0.085, 1.215)], 0.052, "glow", 0.002, 1))
        return p + [lozenge(1.255, 0.030, 0.050, 0.104, "core"), lozenge(1.255, 0.044, 0.070, 0.092, m)]
    if r == "rare":  # windows cut through the head, icicles hooked behind it
        p += [axe([(0.0, 1.06), (0.110, 1.03), (0.190, 0.965), (0.235, 0.880), (0.330, 0.800), (0.372, 0.930), (0.386, 1.080), (0.290, 1.075), (0.170, 1.110), (0.0, 1.145)], 0.056, "frost", 0.02),
              axe([(0.0, 1.265), (0.170, 1.255), (0.290, 1.205), (0.386, 1.180), (0.384, 1.330), (0.350, 1.480), (0.290, 1.600), (0.240, 1.500), (0.170, 1.420), (0.0, 1.370)], 0.056, "frost", 0.02)]
        p += [prism([(0.310, 1.060), (0.352, 1.060), (0.352, 1.200), (0.310, 1.200)], 0.030, "frost", 0.004, 1), prism([(0.03, 1.198), (0.32, 1.128), (0.32, 1.140), (0.03, 1.210)], 0.018, m, 0.002, 1)]
        p += [lozenge(1.170, 0.024, 0.046, 0.044, "core", x=x) for x in (0.115, 0.195, 0.268)]
        for k in range(3):
            z = 1.36 - 0.115 * k
            p.append(prism([(-0.030, z + 0.030), (-0.100, z + 0.012), (-0.170 + 0.012 * k, z - 0.080), (-0.182 + 0.012 * k, z - 0.190), (-0.130, z - 0.090), (-0.030, z - 0.050)], 0.034, "frost" if k % 2 == 0 else m, 0.006))
        p += [box((0.100, 0.086, 0.380), m, 0.012, loc=(0, 0, 1.030)), spike(1.66, 0.034), lozenge(1.335, 0.030, 0.050, 0.108, "core"), lozenge(1.335, 0.044, 0.070, 0.096, "pale")]
        return p
    # legendary: one great blade breaking like ice along its edge, a wing behind it and the winter sun between
    p.append(axe([(0.0, 1.085), (0.110, 1.060), (0.190, 0.980), (0.225, 0.860), (0.300, 0.770), (0.405, 0.905), (0.378, 0.990), (0.440, 1.085), (0.402, 1.170), (0.446, 1.270), (0.398, 1.350), (0.410, 1.465), (0.320, 1.625), (0.262, 1.500), (0.180, 1.420), (0.0, 1.385)], 0.066, "frost", 0.02))
    for q in ([(0.080, 1.125), (0.230, 1.040), (0.330, 0.900), (0.262, 1.070), (0.080, 1.160)], [(0.080, 1.222), (0.250, 1.200), (0.392, 1.180), (0.250, 1.236), (0.080, 1.252)], [(0.080, 1.315), (0.250, 1.370), (0.352, 1.490), (0.226, 1.392), (0.080, 1.350)]):
        p.append(prism(q, 0.062, m, 0.002, 1))
    p.append(prism([(0.110, 1.170), (0.300, 1.112), (0.110, 1.188)], 0.060, "core", 0.001, 1))
    p.append(prism([(0.110, 1.284), (0.300, 1.300), (0.110, 1.302)], 0.060, "core", 0.001, 1))
    for a, b, z, mat in ((0.250, 0.230, 1.300, m), (0.290, 0.100, 1.225, "frost"), (0.250, 0.020, 1.140, m)):
        p.append(flat([(0.0, z - 0.045), (a * 0.45, z - 0.030 + b * 0.10), (a * 0.85, z + b * 0.42), (a, z + b), (a * 0.6, z + b * 0.72), (a * 0.25, z + b * 0.42 + 0.045), (0.0, z + 0.060)], -1, 0.040, mat, 0.006))
    p += [box((0.090, 0.084, 0.330), m, 0.012, loc=(0, 0, 1.060)), spike(1.66, 0.036)]
    return p + sun(1.235, 0.98, range(-7, 7), ())


def driftcloak(r):
    """Heavy cloth under a deep collar of white fur, snow caught along the hem. Shape as wear.cloak; worn copy in worn_finds.py."""
    m, cloth = dict(magic="bronze", rare="gold", legendary="gold")[r], CLOTH[r]
    long, wide = dict(magic=(0.86, 0.34), rare=(0.90, 0.39), legendary=(0.94, 0.44))[r]
    n = dict(magic=3, rare=5, legendary=7)[r]

    def hem(u):
        return (0.05 * math.cos(TAU * n * u) if r != "magic" else 0.09 * abs(2 * u - 1) ** 2) - 0.02

    def F(u, v):
        a = 2 * u - 1
        w = 0.165 + (wide - 0.165) * v ** 0.75
        return (a * w, 0.075 * a * a - 0.055 * math.sin(math.pi * min(1, v * 1.25)) + 0.030 * v ** 0.7 * math.cos(TAU * 3 * a + 0.6), 0.40 - long * v + hem(u) * v ** 5 - 0.055 * a * a * (1 - v))
    p = [cloth_panel(lambda u, v: F(1 - u, v), 4, 4, 0.018, cloth, cloth, 40, 14, hem=0.955, side=0.045, lining="fur")[0]]
    rnd = random.Random(7)

    def tuft(at, way, size):
        at, way = Vector(at), Vector(way).normalized()
        return lock([at, at + way * size * 0.5 + Vector((0, -size * 0.18, 0)), at + way * size], size * 0.42, size * 0.26, "fur", at + Vector((0, 0.1, 0)), sub=2, sides=6)
    # fur along the lower edge, then the collar in two rows
    for k in range(26):
        u = (k + 0.5) / 26
        p.append(tuft(Vector(F(u, 0.955)) + Vector((0, -0.006, 0)), (rnd.uniform(-0.3, 0.3), -0.25, -1), 0.082 * rnd.uniform(0.85, 1.2)))
    for row, (R, z, size, count) in enumerate(((0.205, 0.350, 0.150, 20), (0.165, 0.420, 0.130, 18))):
        for k in range(count):
            a = TAU * (k + 0.5 * row) / count
            c, s = math.cos(a), math.sin(a)
            p.append(tuft((R * 0.78 * c, 0.02 + R * 0.55 * s, z), (c, s * 0.9 - 0.1, -0.55 + 0.35 * row + rnd.uniform(-0.12, 0.12)), size * rnd.uniform(0.85, 1.15)))
    p.append(lock([(0, 0.02, 0.45), (0, -0.075, 0.40), (0, -0.115, 0.30), (0, -0.100, 0.17)], 0.140, 0.075, cloth, (0, 0.4, 0.25), root=0.9))
    quill = lambda u, v0, v1, mat, t: tube([Vector(F(u + (0.5 - u) * 0.25 * (1 - q), q)) + Vector((0, -0.022, 0)) for q in np.linspace(v0, v1, 7)], [t * 0.5] + [t] * 5 + [t * 0.4], mat, 5, subdiv=1)
    if r == "magic":
        return p + [lozenge(0.02, 0.034, 0.054, 0.235, "core"), lozenge(0.02, 0.050, 0.076, 0.215, m)] + both(lambda s: [quill(0.5 + s * 0.22, 0.45, 0.88, m, 0.010)])
    p += [quill((k + 0.5) / n, 0.45, 0.88, m if r == "rare" or k % 2 else "core", 0.010) for k in range(n)]
    if r == "rare":  # horn-like hooks of ice through the fur
        p += both(lambda s: [flat([(0.120, 0.360), (0.240, 0.390), (0.330, 0.470), (0.366, 0.590), (0.276, 0.510), (0.190, 0.460), (0.120, 0.440)], s, 0.036, m, 0.006, -0.02), flat([(0.150, 0.310), (0.270, 0.318), (0.370, 0.372), (0.424, 0.456), (0.316, 0.412), (0.210, 0.386), (0.150, 0.376)], s, 0.044, "frost", 0.006, -0.02)])
        return p + [xf(lozenge(0, 0.020, 0.036, 0.05, "core"), Vector(F((k + 0.5) / n, 0.84)) + Vector((0, -0.014, 0))) for k in range(n)]
    p += both(lambda s: [flat([(0.110, 0.390), (0.220, 0.430), (0.330, 0.535), (0.400, 0.710), (0.306, 0.620), (0.204, 0.525), (0.110, 0.470)], s, 0.030, m, 0.006), flat([(0.120, 0.345), (0.260, 0.365), (0.385, 0.460), (0.465, 0.605), (0.350, 0.505), (0.226, 0.440), (0.120, 0.415)], s, 0.040, "frost", 0.006), flat([(0.130, 0.295), (0.270, 0.300), (0.405, 0.375), (0.486, 0.480), (0.360, 0.410), (0.236, 0.375), (0.130, 0.365)], s, 0.050, m, 0.006)])
    return p + [xf(o, (0, -0.165, 0)) for o in sun(0.090, 0.85, range(-7, 7), ())]


# ------------------------------------------------------------------ Moonwater Gardens

def heronblade(r):
    """Slim as a reed: pearl steel on a sea-green back, with the moon to guard the hand."""
    m = dict(magic="patina", rare="gold", legendary="gold")[r]
    deep = 0.062
    B = lambda z: W.bow(z, deep)
    if r == "magic":
        p = [W.curved("pearl", W.taper(0.020), lambda k: W.taper(0.040, 0.78)(k) + 0.012 * math.sin(math.pi * k), n=17, deep=deep), strip(span(0.16, 1.22, 9), lambda z: B(z) - 0.034, lambda z: B(z) - 0.012, 0.038, m, 0.004)]
        p += [strip(span(0.34, 0.98, 7), lambda z: B(z) - 0.002, lambda z: B(z) + 0.005, 0.036, "glow", 0.002)]
        p += [moon(0.225, 0.165, 0.058, m, 0.046), box((0.074, 0.062, 0.110), m, 0.012, loc=(0, 0, 0.050)), knob(0.118, 0.028, 0.084, "core"), arc(0.028, 0.042, -0.032, 0.032, 0, 360, m, 16, 0.003, 0.003, loc=(0, 0, 0.118), rot=(90, 0, 0))]
        return p + grip("blue", 11, band=m) + pommel(m)
    if r == "rare":  # a reed split along its length, dew held in the gap, rushes hooked at the root
        g = lambda z: 0.019 * max(0.0, math.sin(math.pi * min(1, max(0, (z - 0.30) / 0.92)))) ** 0.6
        zs = span(0.26, 1.66, 17)
        w = lambda z: W.taper(0.050, 0.76)((z - 0.13) / 1.53)
        p = [edge([(z, B(z) + g(z), B(z) + w(z) + g(z) + 0.003, 0.017 - 0.006 * z / 1.66) for z in zs], "pearl", 0.6), edge([(z, B(z) - g(z), B(z) - w(z) * 0.62 - g(z), 0.017 - 0.006 * z / 1.66) for z in zs], "patina", 0.6)]
        p.append(blade([(z, B(z) - q, B(z) + q, t, 0.5) for z, q, t in ((0.13, 0.040, 0.022), (0.26, 0.042, 0.021), (0.34, 0.034, 0.020), (0.42, 0.003, 0.016))], "pearl"))
        p += [knob(z, q, 0.040, "core", B(z)) for z, q in ((0.52, 0.014), (0.66, 0.017), (0.81, 0.019), (0.96, 0.016), (1.08, 0.012))]
        p += [moon(0.262, 0.215, 0.070, m, 0.048), moon(0.232, 0.140, 0.040, "pearl", 0.060)]
        p += both(lambda s: [flat([(0.030, 0.060), (0.086, 0.040), (0.124, -0.020), (0.132, -0.080), (0.152, -0.010), (0.126, 0.056), (0.070, 0.088)], s, 0.034, m, 0.005), flat([(0.046, 0.280), (0.086, 0.330), (0.104, 0.420), (0.086, 0.510), (0.076, 0.420), (0.044, 0.350)], s, 0.026, "patina", 0.004)])
        p += [box((0.084, 0.066, 0.110), m, 0.012, loc=(0, 0, 0.050)), knob(0.122, 0.032, 0.092, "core"), arc(0.032, 0.048, -0.036, 0.036, 0, 360, "pearl", 16, 0.003, 0.003, loc=(0, 0, 0.122), rot=(90, 0, 0))]
        return p + grip("violet", 11, band=m) + pommel(m)
    # legendary: the heron itself, wings up around a full moon, the blade its long bill
    p = [W.curved("pearl", W.taper(0.030, 0.6), lambda k: W.taper(0.046, 0.7)(k) + 0.018 * math.sin(math.pi * k) ** 2, z0=0.24, n=17, t=0.019, deep=deep)]
    p.append(strip(span(0.36, 1.44, 13), lambda z: B(z) - 0.011 * min(1, (1.46 - z) * 5), lambda z: B(z) + 0.009 * min(1, (1.46 - z) * 5), 0.040, "core", 0.002))
    for k, (z, L) in enumerate(((0.40, 0.24), (0.58, 0.22), (0.76, 0.20), (0.94, 0.17))):  # long breast plumes off the back
        x = B(z) - 0.026
        p.append(prism([(x + 0.012, z - 0.03), (x - 0.040, z + L * 0.35), (x - 0.056, z + L), (x - 0.018, z + L * 0.60), (x + 0.012, z + 0.075)], 0.026, "patina" if k % 2 else m, 0.004, 1))
    for x, z, a, b, w, mat, d in ((0.060, 0.215, 0.150, 0.330, 0.080, m, 0.032), (0.070, 0.165, 0.235, 0.270, 0.080, "pearl", 0.042), (0.066, 0.110, 0.285, 0.170, 0.078, "patina", 0.052), (0.050, 0.062, 0.285, 0.060, 0.070, m, 0.060)):
        p += both(lambda s: [flat([(x - 0.02, z - w * 0.35), (x + a * 0.45, z - w * 0.25 + b * 0.10), (x + a * 0.85, z + b * 0.42), (x + a, z + b), (x + a * 0.62, z + b * 0.74), (x + a * 0.26, z + b * 0.42 + w * 0.45), (x - 0.02, z + w * 0.65)], s, d, mat, 0.006)])
    p += [knob(0.170, 0.074, 0.082, "core"), arc(0.074, 0.098, -0.030, 0.030, 0, 360, m, 26, 0.004, 0.004, loc=(0, 0, 0.170), rot=(90, 0, 0)), moon(0.176, 0.130, 0.040, "pearl", 0.070), box((0.078, 0.064, 0.056), m, 0.011, 2, 1.1, loc=(0, 0, 0.026))]
    return p + grip("crimson", 11, z1=0.05, band=m) + ember_pommel()


def moonshell(r):
    """A sea snail's house, wound flat, facing the viewer."""
    m = dict(magic="patina", rare="gold", legendary="gold")[r]
    body, stripe = "pearl", DYE[r]
    turns, n = 2.35, 40
    pts, rad = [], []
    for i in range(n):
        t = i / (n - 1)
        a = -TAU * turns * (1 - t) + math.radians(-35)
        R = 0.200 * math.exp(-1.62 * (1 - t) * turns / 1.6)
        pts.append((R * math.cos(a), -0.055 * (1 - t) ** 1.4 - 0.004, R * math.sin(a) + 0.01))
        rad.append(max(0.010, R * 0.52))
    p = [tube(pts, rad, body, 12, subdiv=1, cap=True)]
    # raised ribs follow each growth of the shell
    for i in range(10, n - 1, 2 if r != "magic" else 3):
        c, d = Vector(pts[i]), (Vector(pts[i + 1]) - Vector(pts[i - 1])).normalized()
        o = arc(rad[i] * 0.93, rad[i] * 1.06, -rad[i] * 0.10, rad[i] * 0.10, 0, 360, stripe if (i // 2) % 2 else m, 16, 0.002, 0.002)
        o.data.transform(Matrix.Translation(c) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4())
        p.append(o)
    mouth, way = Vector(pts[-1]), (Vector(pts[-1]) - Vector(pts[-2])).normalized()
    q = way.to_track_quat("Z", "Y").to_matrix().to_4x4()
    lip = [arc(rad[-1] * 0.86, rad[-1] * 1.18, -0.012, 0.016, 0, 360, m, 22, 0.004, 0.005), lathe([(0.001, -0.010), (rad[-1] * 0.88, -0.004), (rad[-1] * 0.60, 0.030), (0.001, 0.046)], "core", 14)]
    for o in lip:
        o.data.transform(Matrix.Translation(mouth) @ q)
    p += lip
    p += [knob(0.012, 0.026, 0.050, "core", pts[0][0] + 0.004, -0.085)]
    if r != "magic":  # spines round the outside
        for i in range(17, n - 2, 3):
            c = Vector(pts[i])
            d = Vector((c.x, 0, c.z - 0.01)).normalized()
            k = rad[i] * (1.0 if r == "rare" else 1.15)
            p.append(shard(c + d * rad[i] * 0.9, c + d * (rad[i] + k) + Vector((0, 0, 0.01)), k * 0.20, m if i % 2 else "pearl", 5, 0.8, 1.0))
    if r == "legendary":
        p += [xf(moon(0.0, 0.390, 0.085, m, 0.030, turn=-35), (0, 0.050, 0.02)), xf(moon(0.0, 0.330, 0.040, "pearl", 0.040, turn=-35), (0, 0.050, 0.02))]
        p += [knob(0.02 + 0.352 * math.sin(a), 0.026 - 0.004 * abs(k - 2), 0.058, "core", 0.352 * math.cos(a), 0.050) for k in range(5) for a in [math.radians(-55 + 26 * (k - 2))]]
    top = 0.30 if r != "magic" else 0.24
    return p + [ring(0.034, 0.009, m, top + 0.030), cyl(0.012, top - 0.11, m, 8, 0.003, loc=(0, 0.01, 0.11)), lathe([(0.012, -0.012), (0.024, 0), (0.012, 0.012)], m, 8, loc=(0, 0.01, top))]


# ------------------------------------------------------------------ Golden Reach

def duneblade(r):
    """Broad towards the end like a wave of sand, copper-backed, wrapped in linen."""
    m = dict(magic="copper", rare="gold", legendary="gold")[r]
    deep = 0.150
    B = lambda z: W.bow(z, deep) * (1 if z < 1.2 else 1 - 0.0 * z)
    swell = dict(magic=0.060, rare=0.072, legendary=0.080)[r]

    def front(z):
        k = (z - 0.13) / 1.53
        w = 0.036 + swell * max(0.0, math.sin(math.pi * min(1, max(0, (k - 0.30) / 0.68)))) ** 1.3
        return w if k < 0.86 else 0.002 + (w - 0.002) * max(0.0, 1 - ((k - 0.86) / 0.14) ** 1.6)
    back = lambda z: W.taper(0.028, 0.62)((z - 0.13) / 1.53)
    zs = span(0.13, 1.66, 19)
    face = "steel" if r == "magic" else "pale"
    if r == "magic":
        p = [edge([(z, B(z) - back(z), B(z) + front(z), 0.018 - 0.008 * z / 1.66) for z in zs], face, 0.5), strip(span(0.18, 1.20, 9), lambda z: B(z) - 0.040, lambda z: B(z) - 0.014, 0.040, m, 0.004)]
        p += [strip(span(0.70, 1.26, 7), lambda z: B(z) + 0.012, lambda z: B(z) + 0.020, 0.034, "glow", 0.002)] + [lozenge(z, 0.010, 0.020, 0.048, "turquoise", x=B(z) - 0.027) for z in span(0.30, 1.10, 6)]
        p += both(lambda s: [flat([(0, 0.072), (0.090, 0.066), (0.160, 0.082), (0.196, 0.060), (0.200, 0.110), (0.150, 0.134), (0.080, 0.122), (0, 0.130)], s, 0.044, m, 0.008), knob(0.086, 0.022, 0.056, "turquoise", s * 0.196)])
        p += [box((0.084, 0.064, 0.100), m, 0.012, loc=(0, 0, 0.055)), lozenge(0.106, 0.026, 0.040, 0.088, "core"), lozenge(0.106, 0.038, 0.054, 0.076, m)]
        return p + grip("linen", 11, band="blue") + pommel(m, "turquoise")
    if r == "rare":  # rings hang through the back and chime; moons of light cut in the belly
        cutz = (0.74, 0.92, 1.10)
        p = [edge([(z, B(z) + 0.034 + 0.010 * math.sin(z * 9), B(z) + front(z), 0.018 - 0.008 * z / 1.66) for z in span(0.52, 1.36, 11)], face, 0.6), edge([(z, B(z) - back(z), B(z) + 0.012, 0.018 - 0.008 * z / 1.66) for z in span(0.13, 1.40, 13)], face, 0.3)]
        p += [edge([(z, B(z) - back(z), B(z) + front(z), 0.018 - 0.008 * z / 1.66) for z in span(0.13, 0.60, 6)], face, 0.5), edge([(z, B(z) - back(z), B(z) + front(z) + 0.001, 0.0185 - 0.008 * z / 1.66) for z in span(1.24, 1.66, 7)], face, 0.5)]
        p += [prism([(B(z) - 0.004, z - 0.012), (B(z) + 0.050, z + 0.004), (B(z) + 0.050, z + 0.026), (B(z) - 0.004, z + 0.012)], 0.026, m, 0.003, 1) for z in (0.68, 0.83, 1.01, 1.18)]
        p += [knob(z + 0.004, 0.015, 0.036, "core", B(z) + 0.024) for z in (0.75, 0.92, 1.10)]
        p.append(strip(span(0.18, 1.30, 11), lambda z: B(z) - 0.040, lambda z: B(z) - 0.016, 0.040, m, 0.004))
        for z in (0.42, 0.62, 0.82, 1.02, 1.22):
            p += [xf(ring(0.026, 0.0065, m if z != 0.82 else "turquoise"), (B(z) - 0.054, 0, z), (0, 0, 24))]
        p += both(lambda s: [flat([(0, 0.060), (0.100, 0.050), (0.176, 0.070), (0.232, 0.130), (0.236, 0.210), (0.196, 0.150), (0.130, 0.128), (0, 0.136)], s, 0.046, m, 0.008), flat([(0.030, 0.058), (0.090, 0.036), (0.130, -0.020), (0.140, -0.080), (0.158, -0.010), (0.130, 0.052), (0.070, 0.086)], s, 0.036, "copper", 0.005)])
        p += [box((0.096, 0.068, 0.116), m, 0.012, loc=(0, 0, 0.050)), lozenge(0.110, 0.028, 0.048, 0.092, "core"), lozenge(0.110, 0.042, 0.064, 0.078, "turquoise")]
        return p + grip("violet", 11, band="linen") + pommel(m, "turquoise")
    # legendary: noon over the dunes, rays breaking off the back of a burning curve
    lick = [(z, front(z) + (0.022 if i % 3 == 2 else 0.0) - (0.006 if i % 3 == 0 else 0)) for i, z in enumerate(span(0.26, 1.50, 16))] + [(1.56, front(1.56)), (1.66, 0.002)]
    p = [edge([(z, B(z) + 0.004, B(z) + w, 0.019 - 0.008 * z / 1.66) for z, w in lick], "pale", 0.6), edge([(z, B(z) - 0.012, B(z) - back(z) - 0.012 * (z < 1.3), 0.019 - 0.008 * z / 1.66) for z in span(0.26, 1.60, 13)], "copper", 0.5)]
    p += [strip(span(0.32, 1.50, 13), lambda z: B(z) - 0.013 * min(1, (1.52 - z) * 4), lambda z: B(z) + 0.008 * min(1, (1.52 - z) * 4), 0.034, "core", 0.002)]
    for i, z in enumerate(span(0.40, 1.24, 7)):
        L, x = (0.110 if i % 2 else 0.075), B(z) - 0.034
        p.append(prism([(x, z - 0.030), (x - L, z + 0.030 + L * 0.35), (x, z + 0.034)], 0.028, "gold", 0.003, 1))
    p += [W.blade([(z, B(z) - q, B(z) + q, t, 0.5) for z, q, t in ((0.13, 0.044, 0.022), (0.26, 0.048, 0.021), (0.36, 0.030, 0.020), (0.42, 0.004, 0.016))], "pale")]
    p += sun(0.150, 1.02, range(-6, 7))
    p += both(lambda s: [flat([(0.070, 0.080), (0.170, 0.076), (0.250, 0.110), (0.320, 0.200), (0.230, 0.156), (0.150, 0.140), (0.070, 0.136)], s, 0.044, "gold", 0.006), flat([(0.040, 0.040), (0.140, 0.030), (0.226, 0.050), (0.300, 0.112), (0.210, 0.090), (0.130, 0.084), (0.060, 0.088)], s, 0.054, "copper", 0.006), knob(0.206, 0.018, 0.050, "turquoise", s * 0.322)])
    return p + [box((0.084, 0.066, 0.056), "gold", 0.011, 2, 1.1, loc=(0, 0, 0.022))] + grip("crimson", 11, z1=0.05, band="gold") + ember_pommel()


def hourglass(r):
    """Two drops of glass with a little sun still in them."""
    m = dict(magic="copper", rare="gold", legendary="gold")[r]
    sand = [lathe([(0.019, 0.004), (0.034, 0.030), (0.090, 0.088), (0.096, 0.118), (0.001, 0.106)], "core", 14), lathe([(0.001, -0.090), (0.056, -0.128), (0.105, -0.150), (0.096, -0.192), (0.062, -0.216)], "core", 14)]
    # the glass is only a rim and ribs, so the sand can be seen
    p = sand + [lathe([(0.093, z - 0.007), (0.108, z), (0.093, z + 0.007)], "pearl", 14) for z in (0.125, -0.145)] + [lathe([(0.018, -0.020), (0.030, 0), (0.018, 0.020)], m, 10)]
    p += around(6, lambda: [tube([(0.020, 0, 0.004), (0.042, 0, 0.034), (0.092, 0, 0.090), (0.106, 0, 0.142), (0.094, 0, 0.196)], 0.006, "pearl", 5), tube([(0.020, 0, -0.004), (0.042, 0, -0.034), (0.092, 0, -0.090), (0.106, 0, -0.142), (0.094, 0, -0.196)], 0.006, "pearl", 5)])
    cap = lambda s, mat: lathe([(0.095, s * 0.205), (0.150, s * 0.212), (0.156, s * 0.236), (0.118, s * 0.250), (0.060, s * 0.262)][::s], mat, 12, 0.005)
    if r == "magic":
        p += [cap(1, m), cap(-1, m)] + [lathe([(0.150, s * 0.236), (0.128, s * 0.268), (0.070, s * 0.290), (0.020, s * 0.296)][::s], "blue", 12, 0.004) for s in (1, -1)]
        p += around(4, lambda: [tube([(0.136, 0, -0.215), (0.144, 0, -0.10), (0.128, 0, 0), (0.144, 0, 0.10), (0.136, 0, 0.215)], 0.013, m, 7), lathe([(0.013, -0.018), (0.024, 0), (0.013, 0.018)], "turquoise", 8, loc=(0.128, 0, 0))], 45)
        return p + [ring(0.040, 0.010, m, 0.335), xf(lozenge(0.236, 0.022, 0.024, 0.02, "turquoise"), (0, -0.152, 0))]
    p += [cap(1, m), cap(-1, m)]
    if r == "rare":
        p += [lathe([(0.140, s * 0.238), (0.104, s * 0.285), (0.034, s * 0.330), (0.006, s * 0.395)][::s], "violet", 8, 0.004) for s in (1, -1)]
        hook = lambda: [prism([(0.118, -0.215), (0.140, -0.215), (0.168, -0.09), (0.150, 0.0), (0.168, 0.09), (0.140, 0.215), (0.118, 0.215), (0.144, 0.09), (0.126, 0.0), (0.144, -0.09)], 0.022, m, 0.004, 1)] + [prism([(0.140, s * 0.215), (0.196, s * 0.236), (0.226, s * 0.320), (0.180, s * 0.280), (0.130, s * 0.254)][::s], 0.022, "copper", 0.004, 1) for s in (1, -1)] + [lathe([(0.001, -0.026), (0.020, 0), (0.001, 0.026)], "turquoise", 6, loc=(0.162, 0, 0))]
        return p + around(4, hook, 45) + [ring(0.046, 0.010, m, 0.440)]
    # legendary: hung inside a sun that turns about it
    p += [lathe([(0.140, s * 0.238), (0.100, s * 0.276), (0.030, s * 0.310), (0.010, s * 0.330)][::s], "crimson", 10, 0.004) for s in (1, -1)] + around(3, lambda: [tube([(0.134, 0, -0.215), (0.148, 0, 0), (0.134, 0, 0.215)], 0.012, m, 7)], 90)
    p += [arc(0.335, 0.366, -0.016, 0.016, 0, 360, m, 36, 0, 0.005, loc=(0, 0.02, 0), rot=(90, 0, 0)), arc(0.306, 0.320, -0.010, 0.010, 0, 360, "copper", 36, 0, 0.003, loc=(0, 0.02, 0), rot=(90, 0, 0))]
    for k in range(16):
        a, far, w = TAU * k / 16, 0.470 if k % 4 == 0 else 0.420 if k % 2 == 0 else 0.400, 0.030 if k % 2 == 0 else 0.018
        d, n = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
        p.append(prism([(v.x, v.z) for v in (d * 0.356 + n * w, d * far, d * 0.356 - n * w)][::-1], 0.022, m, 0.003, 1, loc=(0, 0.02, 0)))
    p += [knob(0.350 * math.sin(a), 0.016, 0.046, "turquoise" if k % 2 else "core", 0.350 * math.cos(a), 0.02) for k in range(8) for a in [TAU * (k + 0.5) / 8]]
    return p + [ring(0.044, 0.011, m, 0.505)]


# ------------------------------------------------------------------ Glasswood

def shardblade(r):
    """Grown, not forged: cut crystal rising out of a root that closed around it."""
    m = dict(magic="bronze", rare="gold", legendary="gold")[r]
    p = grip(DYE[r], 11, z1=0.05, band=m) + [lathe([(0.026, 0.02), (0.052, 0.06), (0.060, 0.13), (0.044, 0.20)], "root", 9)]
    roots = lambda n, top, wide: [winding([(0.030 * math.cos(a), 0.030 * math.sin(a), 0.03), (0.062 * math.cos(a + 0.6), 0.044 * math.sin(a + 0.6), 0.14), (wide * math.cos(a + 1.3), 0.040 * math.sin(a + 1.3), top * 0.62), (wide * 0.8 * math.cos(a + 2.0), 0.034 * math.sin(a + 2.0), top + 0.03 * (k % 3))], 0.017) for k in range(n) for a in [TAU * k / n]]
    arms = lambda L, up, k=1.0: both(lambda s: [winding([(s * 0.030, 0, 0.085), (s * L * 0.45, 0.006, 0.070), (s * L * 0.82, 0, 0.100), (s * L, -0.004, 0.100 + up * 0.55), (s * L * 0.92, 0, 0.100 + up)], 0.024 * k)])
    tail = [winding([(0.020 * math.cos(a), 0.020 * math.sin(a), -0.32), (0.044 * math.cos(a + 0.5), 0.044 * math.sin(a + 0.5), -0.37), (0.012 * math.cos(a + 1), 0.012 * math.sin(a + 1), -0.425)], 0.013) for a in (0, TAU / 3, 2 * TAU / 3)]
    if r == "magic":
        p += [shard((0, 0, 0.12), (0, 0, 1.66), 0.088, head=0.20, wide=0.34), shard((0.045, -0.008, 0.15), (0.128, -0.010, 0.74), 0.044, head=0.32, wide=0.5), shard((-0.045, 0.004, 0.14), (-0.112, 0.006, 0.52), 0.038, head=0.34, wide=0.5)]
        return p + roots(5, 0.40, 0.078) + arms(0.190, 0.120) + tail + [lozenge(-0.392, 0.020, 0.030, 0.034, "core"), lozenge(0.135, 0.030, 0.048, 0.150, "core"), lozenge(0.135, 0.044, 0.066, 0.136, m)]
    if r == "rare":  # two crystals lean together around a vein of honey
        p += both(lambda s: [shard((s * 0.052, 0, 0.13), (s * 0.034, 0, 1.44 + 0.08 * s), 0.058, head=0.26, wide=0.42), shard((s * 0.080, -0.006, 0.17), (s * 0.176, -0.010, 0.86 - 0.10 * s), 0.046, head=0.34, wide=0.5), shard((s * 0.066, 0.010, 0.14), (s * 0.206, 0.012, 0.50), 0.034, head=0.36, wide=0.6)])
        p += [shard((0, 0, 1.10), (0, 0, 1.66), 0.070, head=0.55, foot=0.35, wide=0.36)]
        p += [prism([(-0.012, 0.20), (0.012, 0.20), (0.015, 0.70), (0.008, 1.24), (-0.008, 1.24), (-0.015, 0.70)], 0.030, "core", 0.003, 1)]
        p += [prism([(-0.110, z - 0.008), (0, z + 0.022), (0.110, z - 0.008), (0.110, z + 0.012), (0, z + 0.044), (-0.110, z + 0.012)], 0.066, m, 0.004, 1) for z in (0.46, 0.80, 1.12)] + [lozenge(z + 0.030, 0.018, 0.032, 0.084, "core") for z in (0.46, 0.80, 1.12)]
        p += roots(6, 0.44, 0.092) + arms(0.250, 0.170, 1.1) + both(lambda s: [winding([(s * 0.10, 0, 0.075), (s * 0.160, 0, 0.030), (s * 0.176, 0, -0.050)], 0.016), shard((s * 0.232, 0, 0.235), (s * 0.262, 0, 0.360), 0.020, head=0.5)])
        return p + tail + [lozenge(-0.396, 0.026, 0.040, 0.044, "core"), lozenge(0.140, 0.034, 0.056, 0.160, "core"), lozenge(0.140, 0.050, 0.076, 0.146, m)]
    # legendary: a sheaf of crystal about a heart of light, spread like wings
    p += [shard((0, 0, 0.20), (0, 0, 1.66), 0.074, head=0.24, wide=0.44)]
    p += [prism([(-0.010, 0.30), (0.010, 0.30), (0.007, 1.28), (0, 1.36), (-0.007, 1.28)], 0.078, "core", 0.003, 1)]
    for k, (x, top, w) in enumerate(((0.112, 1.34, 0.046), (0.182, 1.02, 0.044), (0.262, 0.74, 0.040), (0.336, 0.47, 0.034))):
        p += both(lambda s: [shard((s * (0.034 + 0.014 * k), 0.004 * k, 0.20 - 0.022 * k), (s * x, 0.004 * k, top + 0.03 * s), w, head=0.30, wide=0.46, turn=30 * (k % 2))])
        p += both(lambda s: [prism([(s * (0.050 + 0.014 * k), 0.30 - 0.03 * k), (s * (0.062 + 0.014 * k), 0.29 - 0.03 * k), (s * (0.034 + x * 0.66), 0.20 + (top - 0.2) * 0.62)][::s], 0.058, m, 0.002, 1)])
    p += roots(6, 0.40, 0.090) + arms(0.230, 0.060, 1.1)
    return p + sun(0.160, 0.95, range(-7, 7), ()) + tail + [knob(-0.400, 0.030, 0.056, "core")]


def cluster(at, out, size, n, seed, mat="crystal"):
    """Crystals crowding out of one spot along `out`."""
    rnd, at, out = random.Random(seed), Vector(at), Vector(out).normalized()
    side = out.orthogonal().normalized()
    up = out.cross(side)
    p = []
    for k in range(n):
        a, lean = TAU * k / max(1, n - 1) + rnd.uniform(-0.3, 0.3), 0 if k == 0 else rnd.uniform(0.35, 0.75)
        d = (out + (side * math.cos(a) + up * math.sin(a)) * lean).normalized()
        L = size * (1.0 if k == 0 else rnd.uniform(0.45, 0.78))
        p.append(shard(at - d * size * 0.12, at + d * L, L * (0.17 if k == 0 else 0.20), mat, 6, 0.34, 0.8, rnd.uniform(0, 60)))
    return p


def geodemail(r):
    """Plain stone outside, split open over the heart. Shape as wear.mail; worn copy in worn_finds.py."""
    m = dict(magic="bronze", rare="gold", legendary="gold")[r]
    cut = lambda a: float(np.interp(abs(a), (0, 20, 33, 49, 62, 90, 118, 131, 147, 160, 180), (0.180, 0.200, 0.298, 0.298, 0.170, 0.060, 0.170, 0.298, 0.298, 0.220, 0.205)))
    p = wear.plate(lambda u, v: on_body(-0.32 + (cut(-180 + 360 * u) + 0.32) * v, -180 + 360 * u, 0.006 * math.sin(40 * u + 11 * v)), 56, 9, 0.016, "rock", m, 0.007, sides="TB")
    p += both(lambda s: wear.plate(lambda u, v: (s * 0.092 + 0.050 * (u - 0.5), -0.088 * math.cos(math.pi * v), 0.282 + 0.050 * math.sin(math.pi * v)), 2, 8, 0.012, "rock", m, 0.006, sides="LR"))
    band = lambda z, h, mat, trim: wear.plate(lambda u, v: on_body(z - h * (1 - v), -180 + 360 * u, 0.018), 28, 1, 0.010, mat, trim, 0.007, sides="TB")
    p += band(-0.270, 0.045, m, None) + band(-0.120, 0.040, DYE[r], m)
    # the split: a jagged gilt lip, light inside, crystals across it
    tall, wide = dict(magic=(0.100, 0.040), rare=(0.150, 0.052), legendary=(0.165, 0.075))[r]
    jag = [(math.sin(TAU * k / 12) * wide * (1 if k % 2 else 0.72), math.cos(TAU * k / 12) * tall * (1 if k % 2 == 0 else 0.86)) for k in range(12)]
    mid = 0.050
    face = lambda x, z, g=0.014: on_body(mid + z, math.degrees(math.asin(max(-1, min(1, x / 0.2)))), g)
    p += [xf(prism([(x * 0.92, z * 0.92) for x, z in jag][::-1], 0.030, "core", 0.003, 1), (0, on_body(mid, 0, 0.004).y, mid)), tube([face(x, z, 0.018) for x, z in jag + jag[:1]], 0.012, m, 6, subdiv=1)]
    for k, (x, z) in enumerate(jag[::2] if r == "magic" else jag):
        o = face(x * 0.9, z * 0.9, 0.008)
        p.append(shard(o, o + Vector((-x * 0.55, -0.050 - 0.02 * (k % 2), -z * 0.30)), 0.016 if r == "magic" else 0.019, turn=17 * k))
    size = dict(magic=0.150, rare=0.205, legendary=0.260)[r]
    for s in (1, -1):
        dome = wear.plate(lambda u, v: (lambda ph, th: (s * (0.150 + 0.132 * math.sin(th) * math.cos(ph)), 0.138 * math.sin(ph) * (0.35 + 0.65 * math.sin(th)), 0.215 + 0.120 * math.cos(th)))(math.radians(-82 + 164 * (u if s > 0 else 1 - u)), math.radians(8 + 82 * v)), 10, 5, 0.014, "rock", m, 0.008, sides="LRTB")
        p += dome + cluster((s * 0.225, -0.030, 0.290), (s * 0.75, -0.25, 1.0), size, dict(magic=4, rare=6, legendary=7)[r], 5 + s)
        if r != "magic":
            p += cluster((s * 0.250, 0.060, 0.235), (s * 1.0, 0.2, 0.55), size * 0.72, 5, 11 + s)
            p.append(xf(lozenge(0, 0.020, 0.034, 0.050, "core"), (s * 0.205, -0.115, 0.225), (0, 0, s * 25)))
        if r == "legendary":
            p += [flat([(0.165, 0.200), (0.290, 0.215), (0.410, 0.300), (0.480, 0.430), (0.360, 0.345), (0.260, 0.290), (0.165, 0.270)], s, 0.034, m, 0.006, 0.05), flat([(0.190, 0.140), (0.310, 0.145), (0.430, 0.210), (0.505, 0.310), (0.380, 0.255), (0.280, 0.215), (0.190, 0.205)], s, 0.044, m, 0.006, 0.05)]
    if r == "rare":
        p += both(lambda s: [tube([on_body(z, s * a, 0.020) for z, a in q], [0.010, 0.012, 0.005], m, 6, subdiv=2) for q in (((-0.09, 10), (-0.03, 38), (0.06, 66)), ((0.03, 22), (0.09, 44), (0.16, 68)))])
    if r == "legendary":
        p += [xf(prism([(d.x * 1.0, d.z), (e.x, e.z), (f.x, f.z)][::-1], 0.020, m, 0.003, 1), (0, on_body(mid, 0, 0.020).y, mid)) for k in range(12) for a in [TAU * (k + 0.5) / 12] for d, e, f in [[Vector((math.sin(a + q) * wide * R, 0, math.cos(a + q) * tall * R)) for q, R in ((-0.10, 1.12), (0, 1.62 if k % 2 else 1.42), (0.10, 1.12))]]]
    return p + wear._tabard(CLOTH[r], m)


# ------------------------------------------------------------------ build

FINDS = dict(autumn=dict(millblade=millblade, weathervane=weathervane), bellfrost=dict(icebreaker=icebreaker, driftcloak=driftcloak), moonwater=dict(heronblade=heronblade, moonshell=moonshell),
             reach=dict(duneblade=duneblade, hourglass=hourglass), glasswood=dict(shardblade=shardblade, geodemail=geodemail))
SHAPES = {k: f for items in FINDS.values() for k, f in items.items()}
BLADES = ("millblade", "icebreaker", "heronblade", "duneblade", "shardblade")


def facing(ob):
    k = ob.name.split("-")[0]
    if k == "icebreaker":  # an axe is broad enough as it is
        return Matrix.Rotation(math.radians(38), 4, "Y") @ Matrix.Rotation(math.radians(-24), 4, "Z") @ Matrix.Diagonal((1.5, 1.5, 1, 1))
    if k in BLADES:
        return W.slant(ob)
    tilt = 0 if k in ("weathervane", "moonshell") else None
    return Matrix.Rotation(math.radians(8 if k in ("driftcloak", "weathervane", "moonshell") else 16), 4, "X") @ Matrix.Rotation(math.radians(-14 if k == "driftcloak" or tilt == 0 else -24), 4, "Z")


def build(names):
    objs = []
    for n in names:
        k, r = n.split("-")
        objs.append(group(n, SHAPES[k](r), (2 * len(objs), 0, 0)))
        objs[-1].data.validate()
        print(n, sum(len(p.vertices) - 2 for p in objs[-1].data.polygons), "tris", flush=True)
    return objs


if __name__ == "__main__":
    draft, prev = args()
    asked = [a for a in sys.argv[1:] if not a.startswith("--")]
    chosen = {place: [f"{k}-{r}" for k in items for r in RARITIES if not asked or place in asked or k in asked or f"{k}-{r}" in asked] for place, items in FINDS.items()}
    names = [n for l in chosen.values() for n in l]
    if prev:
        reset()
        mats()
        objs = build(names)
        for i, o in enumerate(objs):  # blades lie on their side, in rows of three
            b = o.name.split("-")[0] in BLADES
            o.location = ((i % 3 - 1) * 2.15 - (0.62 if b else 0), 0, -(i // 3) * 1.15)
            if b:
                o.rotation_euler = (0, math.radians(90), 0)
        rows = (len(objs) + 2) // 3
        preview("finds", objs, prev, cam=(0, -30, 4 - 0.575 * (rows - 1)), look=(0, 0, -0.575 * (rows - 1)), fov=2 * math.degrees(math.atan(max(3.3, 0.6 * rows * 1600 / (400 * rows) * 1.0) / 30)), res=(1600, 330 * rows), spp=8)
    elif "--icons" in sys.argv:
        reset()
        mats()
        W.icons(build(names), facing)
    else:
        os.makedirs(os.path.join(OUT, "finds"), exist_ok=True)
        for place, l in chosen.items():
            if not l:
                continue
            if len(l) < len(FINDS[place]) * len(RARITIES):
                sys.exit("Each map's atlas holds all of its items: bake whole maps.")
            reset()
            mats()
            objs = build(l)
            for o in objs:
                wear.lighten(o, 3000)
            bake("finds/" + place, objs, 1024, spp=10, emissive=True, margin=0.003, draft=draft)
