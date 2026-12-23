"""Everybody's face and hair, side by side, so that no two come out of one mould.

All numbers are shares of a head's height (see face.py): z = 0 is the line of the eyes, the chin lies at -0.5, a face looks along -Y. The big shape comes first, then nose and
brow, then the eyes; age is shape and not lines. Hair is one mass that can be told from above, with a few loose locks.
"""
from human import *


def cap(*balls, k=0.05):
    """Hair as a few soft volumes: (centre, radii), mirrored where x is not 0."""
    fs = []
    for c, r in balls:
        fs.append(both(sball(c, r)) if c[0] else sball(c, r))
    return blend(k, *fs) if len(fs) > 1 else fs[0]


def hairline(*keys, wave=0.012, seed=0, part=0.0):
    """Negative where hair grows. `keys` are (y, z): how low it comes at that depth of the head, from the brow (y about -0.4) to the nape."""
    K = np.array(sorted(keys), float)

    def f(p):
        y = p[:, 1] + 0.10 * np.clip(np.abs(p[:, 0]) - 0.20, 0, 1)
        return np.interp(y, K[:, 0], K[:, 1]) - p[:, 2] + wave * np.sin(p[:, 0] * 31 + seed) + 0.5 * wave * np.sin(p[:, 0] * 67 + p[:, 1] * 40 + seed) + part * p[:, 0]
    return f


def knot(c, r, turns=2.0, deep=0.012, lean=0.6):
    """Hair wound up: a ball with a spiral in it."""
    c = np.array(c, float)
    b = sball(c, r)

    def f(p):
        q = p - c
        t = np.arctan2(q[:, 0], q[:, 2] * math.cos(lean) - q[:, 1] * math.sin(lean))
        axis = q[:, 1] * math.cos(lean) + q[:, 2] * math.sin(lean)
        return b(p) - deep * (np.abs(np.sin(t * 0.5 * round(turns) + axis * 24)) ** 0.6 * 1.6 - 1)
    return f


# ------------------------------------------------------------------ Hearthwick

def nell(v):
    v.iris = ("#1e100a", "#55331b", "#8a5c36")
    line = hairline((-0.45, 0.265), (-0.33, 0.225), (-0.20, 0.100), (-0.08, 0.000), (0.02, -0.06), (0.10, -0.30), wave=0.020)
    v.head(paint=rooted(line, "#33262a"))
    v.brows("#4a3834", "#8a7870", thick=0.66, arch=0.034, z=0.036, x0=0.066, x1=0.262, tilt=-0.020, shag=0.8)
    v.hair(cap(((0, 0.045, 0.115), (0.385, 0.420, 0.330)), ((0.270, 0.02, 0.060), (0.160, 0.250, 0.215)), ((0, 0.26, -0.05), (0.27, 0.19, 0.22))), line,
           (-0.52, -0.46, -0.44), (0.52, 0.66, 0.66), "#33262a", "#6a514c", pole=(0.03, 0.36, 0.30), axis=(0, 0.75, 0.66), n=15, seed=8, depth=0.026, white=(62,), grey=0.22, bun=knot((0.035, 0.345, 0.355), (0.185, 0.165, 0.160), 3, 0.012), still=0.16, tris=3600)
    fine = lambda s, x, y, z, k: [(s * (x + 0.012 * k), y + 0.018 * k, z), (s * (x + 0.050), y - 0.030 + 0.02 * k, z - 0.075), (s * (x + 0.046 - 0.012 * k), y + 0.018 * k, z - 0.165), (s * (x + 0.058 + 0.020 * k), y - 0.024, z - 0.255 + 0.05 * k)]
    v.strands([(fine(1, 0.318, -0.135, 0.085, 0), 1.0), (fine(1, 0.318, -0.120, 0.075, 1), 0.7), (fine(-1, 0.318, -0.130, 0.080, 0), 0.9), (fine(-1, 0.318, -0.112, 0.070, 1), 0.7),
               ([(0.10, 0.36, -0.20), (0.135, 0.385, -0.29), (0.105, 0.36, -0.38), (0.125, 0.375, -0.44)], 0.9), ([(-0.05, 0.38, -0.20), (-0.04, 0.40, -0.30), (-0.075, 0.375, -0.37)], 0.7)], "#5a4c4c", "#a89a92", width=0.015, thick=0.010)


def corin(v):
    v.iris = ("#1c1c10", "#5c6236", "#98a05c")
    v.head(paint=stubble("#8a5a44", 0.42))
    v.brows("#8a4424", "#c0784a", thick=0.80, arch=0.010, z=0.012, x0=0.050, x1=0.235, tilt=-0.030)
    v.hair(cap(((0, 0.055, 0.110), (0.335, 0.405, 0.325)), ((0.24, 0.08, 0.00), (0.115, 0.210, 0.200)), ((0, 0.30, -0.16), (0.22, 0.15, 0.24))), hairline((-0.45, 0.42), (-0.33, 0.345), (-0.22, 0.215), (-0.10, 0.06), (-0.02, -0.16), (0.05, -0.17), (0.12, -0.42), wave=0.016),
           (-0.46, -0.46, -0.52), (0.46, 0.60, 0.56), "#7c3216", "#d0682e", pole=(0.05, -0.30, 0.34), axis=(0, -0.6, 0.8), n=17, seed=4, depth=0.026, grey=0.35, floor=-0.47)


def posy(v):
    v.iris = ("#1a180e", "#4e5228", "#868a48")
    line = hairline((-0.45, 0.190), (-0.33, 0.165), (-0.20, 0.05), (-0.08, -0.05), (0.02, -0.11), (0.10, -0.28), wave=0.022)
    v.head(paint=rooted(line, "#a43c14", freckles))
    v.brows("#a4522a", "#d8884e", thick=0.80, arch=0.026, z=0.024, x0=0.066, x1=0.222)
    tuft = lambda s: blend(0.03, slimb((s * 0.235, 0.09, 0.30), (s * 0.36, 0.10, 0.43), 0.055, 0.105), sball((s * 0.42, 0.12, 0.47), (0.135, 0.125, 0.125)))
    fringe = ((-0.262, 0.120, 0.044, -0.02), (-0.180, 0.150, 0.054, -0.03), (-0.080, 0.138, 0.060, -0.03), (0.030, 0.158, 0.058, 0.04), (0.130, 0.135, 0.058, 0.03), (0.225, 0.150, 0.050, 0.03))  # cut by her father, not quite straight
    face = lambda x: -0.392 + 1.35 * x * x
    locks = [f for x, z, r, d in fringe for f in (slimb((x * 0.80, face(x) + 0.128, 0.335), (x * 0.96, face(x) + 0.034, 0.250), r, r), slimb((x * 0.96, face(x) + 0.034, 0.250), (x + d, face(x + d) + 0.004, z), r, 0.010))]
    tufts_ = blend(0.012, tuft(1), tuft(-1), *locks)
    v.hair(cap(((0, 0.045, 0.120), (0.385, 0.420, 0.315)), ((0.27, 0.06, 0.04), (0.125, 0.23, 0.19)), ((0, 0.26, -0.06), (0.25, 0.17, 0.18))), line,
           (-0.66, -0.48, -0.40), (0.66, 0.60, 0.70), "#a43c14", "#ee8240", pole=(0.0, 0.0, 0.46), n=18, seed=3, depth=0.022, tris=3900, bun=lambda p: tufts_(p) - 0.018 * np.abs(np.sin(np.arctan2(p[:, 1] - 0.11, p[:, 2] - 0.40) * 3.5 + np.abs(p[:, 0]) * 9)))
    for s in (1, -1):  # ends that stick out every which way
        v.strands([([(s * 0.42, 0.12 + dy, 0.50 + dz * 0.4), (s * (0.50 + dx), 0.12 + dy * 1.8, 0.56 + dz), (s * (0.57 + dx * 1.6), 0.13 + dy * 2.4, 0.55 + dz * 1.9)], 1.3 - 0.1 * i) for i, (dx, dy, dz) in enumerate(((0.0, 0.0, 0.05), (0.03, 0.05, -0.05), (-0.04, -0.06, 0.08), (-0.02, 0.05, 0.07), (0.02, -0.05, -0.06)))], "#a43c14", "#ee8240", width=0.034, seed=5)
    v.strands([([(0.33, -0.10, 0.06), (0.37, -0.14, -0.05), (0.36, -0.11, -0.13)], 0.8), ([(-0.33, -0.12, 0.06), (-0.365, -0.15, -0.02), (-0.35, -0.12, -0.09)], 0.7)], "#a43c14", "#ee8240", width=0.030)


def linden(v):
    v.iris = ("#120a08", "#3e2416", "#74482a")
    v.head()
    v.brows("#241a1a", "#4a3630", thick=0.72, arch=0.026, z=0.030, x0=0.055, x1=0.225, tilt=-0.014)
    v.hair(cap(((0, 0.05, 0.105), (0.345, 0.395, 0.290)), ((0, 0.26, -0.04), (0.23, 0.15, 0.18))), hairline((-0.45, 0.24), (-0.33, 0.215), (-0.20, 0.13), (-0.08, 0.02), (0.02, -0.02), (0.12, -0.26)),
           (-0.46, -0.48, -0.36), (0.46, 0.56, 0.52), "#1e1618", "#4a3830", curls=0.040, curl_size=0.072, depth=0.0, tris=3000)
    postcap(v)


def maren(v):
    v.iris = ("#1c2028", "#56647a", "#92a4b8")
    line = hairline((-0.45, 0.30), (-0.33, 0.25), (-0.20, 0.12), (-0.08, 0.00), (0.02, -0.05), (0.10, -0.28), wave=0.020)
    v.head(paint=rooted(line, "#6c666a"))
    v.brows("#a8a09a", "#dcd6cc", thick=0.72, arch=0.022, z=0.020, x0=0.055, x1=0.225, shag=1.5)
    v.hair(cap(((0, 0.055, 0.115), (0.365, 0.415, 0.320)), ((0.26, 0.07, 0.03), (0.13, 0.23, 0.20)), ((0, 0.28, -0.05), (0.26, 0.17, 0.20))), line,
           (-0.50, -0.46, -0.40), (0.50, 0.62, 0.60), "#6c666a", "#d8d2c8", pole=(0, -0.24, 0.26), axis=(0, -0.8, 0.6), n=21, seed=6, depth=0.022)
    rnd, out = random.Random(4), []
    for i in range(34):  # short grey hair that won't lie down, thickest at the back
        a, b = rnd.uniform(-1.0, 1.0) * 2.35, 0.10 + 1.35 * (i % 5) / 4 + rnd.uniform(-0.1, 0.1)
        d = V((math.sin(a) * math.cos(b), math.cos(a) * math.cos(b) * 0.9 + 0.10, math.sin(b))).normalized()
        if d.y < -0.35 and d.z < 0.55 or d.y > 0.80:
            continue
        L = 0.085 + 0.045 * max(0, d.y) + rnd.uniform(0, 0.03)
        root = V((0, 0.055, 0.105)) + V((d.x * 0.335, d.y * 0.385, d.z * 0.295))
        w = d * 0.62 + V((0.25 * d.x, 0.75, 0.02 - 0.45 * (d.z < 0.35)))
        out.append(([tuple(root), tuple(root + w * L * 0.5), tuple(root + w * L * 0.92 + V((0, 0.02, -0.02)))], rnd.uniform(0.8, 1.25)))
    v.strands(out, "#77706f", "#ece6dc", width=0.062, thick=0.034, sides=6, sub=3, root=1.0)


def orla(v):
    v.iris = ("#120a08", "#3a2014", "#6e4226")
    v.head()
    v.brows("#241616", "#4e302a", thick=0.70, arch=0.020, z=0.030, x0=0.062, x1=0.250, tilt=-0.004)
    v.hair(cap(((0, 0.035, 0.115), (0.362, 0.425, 0.325)), ((0.24, 0.02, 0.10), (0.125, 0.24, 0.15)), ((0, 0.24, -0.04), (0.25, 0.16, 0.18))), hairline((-0.45, 0.25), (-0.33, 0.215), (-0.20, 0.09), (-0.08, 0.03), (0.02, -0.01), (0.12, -0.25)),
           (-0.48, -0.46, -0.36), (0.48, 0.58, 0.54), "#1e0f0e", "#4c261c", pole=(0, 0.02, 0.45), n=20, seed=12, depth=0.030)
    v.plait([(0.000, -0.356, 0.285), (0.205, -0.285, 0.295), (0.349, -0.057, 0.220), (0.349, 0.190, 0.150), (0.186, 0.399, 0.125), (-0.056, 0.432, 0.130), (-0.270, 0.323, 0.150), (-0.358, 0.076, 0.200), (-0.312, -0.171, 0.260), (-0.112, -0.342, 0.300), (0.037, -0.366, 0.285)], 0.098, "#2c1612", "#a05a3a", turns=13, tris=3000)
    # its end hangs down beside her neck
    v.plait([(0.300, 0.150, 0.060), (0.345, 0.075, -0.080), (0.330, -0.020, -0.240), (0.285, -0.115, -0.400), (0.262, -0.185, -0.560), (0.262, -0.215, -0.690)], 0.066, "#2c1612", "#a05a3a", turns=8, tris=1200)
    v.strands([([(0.262, -0.215, -0.680), (0.266, -0.225, -0.760), (0.262, -0.215, -0.850)], 1.5)], "#2c1612", "#a05a3a", width=0.055, thick=0.050)


def pim(v):
    v.iris = ("#1a120c", "#4c3826", "#86684a")
    v.head(paint=stubble("#6c5448", 0.30))
    v.brows("#4c3a34", "#8a7466", thick=0.70, arch=0.040, z=0.034, x0=0.055, x1=0.215, tilt=0.010)
    v.hair(cap(((0.20, 0.215, 0.00), (0.130, 0.175, 0.170)), ((0, 0.28, -0.02), (0.26, 0.15, 0.20)), k=0.04), hairline((-0.45, 0.60), (-0.02, 0.30), (0.05, 0.12), (0.12, -0.03), (0.17, -0.25)),
           (-0.46, -0.20, -0.36), (0.46, 0.56, 0.42), "#43322e", "#86705f", pole=(0, -0.10, 0.30), axis=(0, -0.5, 0.8), n=17, seed=9, depth=0.026, grey=0.25, edge=0.04)
    v.strands([([(0.02, -0.05, 0.345), (0.03, -0.16, 0.44), (0.07, -0.25, 0.42)], 1.2), ([(-0.02, -0.02, 0.350), (-0.05, -0.10, 0.44), (-0.10, -0.20, 0.43)], 1.1), ([(0.0, 0.03, 0.350), (0.02, -0.02, 0.46), (0.0, -0.12, 0.49)], 1.0)], "#43322e", "#86705f", width=0.034)
    whiskers(v, "#4c3a34", "#94806e", drop=-0.020, out=0.165, thick=0.022, up=0.040)


def hale(v):
    v.iris = ("#1a1410", "#52402e", "#8a7050")
    v.head()
    v.brows("#4a3024", "#7e5a40", thick=1.05, arch=0.014, z=0.020, x0=0.050, x1=0.235, shag=1.2)
    v.hair(cap(((0, 0.055, 0.120), (0.335, 0.405, 0.315)), ((0.235, 0.09, 0.00), (0.115, 0.20, 0.20)), ((0, 0.28, -0.04), (0.25, 0.16, 0.19))), hairline((-0.45, 0.34), (-0.33, 0.285), (-0.21, 0.16), (-0.10, 0.02), (0.02, -0.06), (0.10, -0.24)),
           (-0.46, -0.46, -0.48), (0.46, 0.60, 0.56), "#3e281e", "#805a3e", pole=(0.10, -0.20, 0.42), axis=(0.1, -0.4, 0.9), n=19, seed=2, depth=0.024, floor=-0.30)
    beard(v, "#442a1e", "#96684a", length=0.07, width=0.235, side=1.0, n=13, seed=3)
    whiskers(v, "#442a1e", "#96684a", drop=0.045, out=0.150, thick=0.034, up=-0.02)


def nib(v):
    v.iris = ("#101614", "#2c4a40", "#58806e")
    v.head(paint=freckles)
    v.brows("#5e3018", "#9c5c34", thick=0.52, arch=0.030, z=0.044, x0=0.060, x1=0.225, tilt=0.014)
    top = blend(0.03, slimb((0.0, 0.08, 0.36), (0.01, 0.10, 0.50), 0.085, 0.070), knot((0.02, 0.11, 0.585), (0.145, 0.140, 0.125), 3, 0.013, 0.2))
    v.hair(cap(((0, 0.045, 0.120), (0.368, 0.415, 0.310)), ((0.26, 0.03, 0.05), (0.120, 0.24, 0.18)), ((0, 0.25, -0.05), (0.23, 0.15, 0.18))), hairline((-0.45, 0.235), (-0.33, 0.195), (-0.20, 0.06), (-0.08, -0.02), (0.02, -0.06), (0.12, -0.25)),
           (-0.50, -0.48, -0.36), (0.50, 0.58, 0.78), "#5c2c18", "#a8602e", pole=(0, 0.08, 0.46), n=19, seed=7, depth=0.020, bun=top, tris=3900)
    v.strands([([(0.31, -0.13, 0.12), (0.36, -0.19, 0.02), (0.34, -0.16, -0.10)], 0.9), ([(-0.31, -0.13, 0.12), (-0.37, -0.17, 0.03), (-0.36, -0.13, -0.05)], 0.8), ([(0.04, 0.12, 0.68), (0.10, 0.10, 0.78), (0.18, 0.09, 0.77)], 0.9)], "#5c2c18", "#a8602e", width=0.026)


def moss(v):
    v.iris = ("#14180e", "#4c5a30", "#828e52")
    v.head(paint=stubble("#6a6050", 0.40))
    v.brows("#3a302c", "#6a5c52", thick=0.95, arch=0.030, z=0.024, x0=0.062, x1=0.250, tilt=-0.030, shag=1.1)
    v.hair(cap(((0.27, 0.10, -0.01), (0.140, 0.260, 0.165)), ((0, 0.27, -0.04), (0.29, 0.16, 0.18)), k=0.04), hairline((-0.45, 0.60), (-0.15, 0.26), (-0.08, 0.06), (0.02, -0.04), (0.10, -0.26)),
           (-0.52, -0.36, -0.36), (0.52, 0.56, 0.36), "#38302e", "#786c60", pole=(0, 0.0, 0.40), n=21, seed=5, depth=0.022, grey=0.35, edge=0.035)


def wenna(v):
    v.iris = ("#120a08", "#46281a", "#7c5030")
    v.head()
    v.brows("#8c8078", "#cfc4b8", thick=0.62, arch=0.030, z=0.036, x0=0.065, x1=0.240, tilt=-0.010)
    v.hair(cap(((0, 0.07, 0.165), (0.440, 0.440, 0.380)), ((0.32, 0.07, 0.03), (0.185, 0.26, 0.24)), ((0, 0.28, -0.02), (0.34, 0.22, 0.26))), hairline((-0.45, 0.27), (-0.33, 0.235), (-0.22, 0.12), (-0.10, -0.03), (-0.02, -0.16), (0.10, -0.32)),
           (-0.62, -0.52, -0.44), (0.62, 0.66, 0.68), "#b4a898", "#f6eee0", curls=0.075, curl_size=0.125, depth=0.0, tris=5200, vox=0.010)


def bean(v):
    v.iris = ("#120a08", "#4a2a1a", "#865634")
    v.head()
    v.brows("#5a3a28", "#8c6244", thick=0.45, arch=0.026, z=0.040, x0=0.075, x1=0.205)
    v.hair(cap(((0, 0.055, 0.150), (0.430, 0.435, 0.345)), ((0.31, 0.07, 0.04), (0.150, 0.24, 0.20)), ((0, 0.26, -0.04), (0.30, 0.18, 0.20))), hairline((-0.45, 0.225), (-0.33, 0.19), (-0.20, 0.08), (-0.08, -0.02), (0.02, -0.08), (0.10, -0.26)),
           (-0.58, -0.52, -0.38), (0.58, 0.60, 0.60), "#6e4828", "#c08e54", curls=0.070, curl_size=0.135, depth=0.0, tris=4200, vox=0.010)


def thistle(v):
    v.iris = ("#1a1e24", "#566270", "#8e9ca8")
    v.head()
    v.brows("#a49a90", "#e4dccf", thick=1.15, arch=0.020, z=0.012, x0=0.052, x1=0.250, tilt=0.030, shag=1.8)
    v.hair(cap(((0.24, 0.13, -0.02), (0.110, 0.200, 0.175)), ((0, 0.29, -0.05), (0.24, 0.13, 0.19)), k=0.04), hairline((-0.45, 0.60), (-0.10, 0.22), (-0.03, 0.02), (0.06, -0.06), (0.12, -0.28)),
           (-0.44, -0.30, -0.40), (0.44, 0.56, 0.34), "#8c847c", "#ece4d8", pole=(0, 0.0, 0.36), n=16, seed=3, depth=0.032, edge=0.04)
    beard(v, "#9c948a", "#f0e8dc", length=0.30, width=0.165, side=1.0, n=17, seed=8)
    tufts = [([(s * 0.300, y, z), (s * (0.340 + 0.02 * k), y + 0.025, z + 0.030 * k), (s * (0.375 + 0.03 * k), y + 0.075, z + 0.035 * k + 0.012), (s * (0.390 + 0.045 * k), y + 0.130, z + 0.060 * k)], w)
             for s in (-1, 1) for y, z, k, w in ((0.10, 0.125, 0.3, 1.0), (0.15, 0.190, 0.9, 1.0), (0.20, 0.140, 0.4, 1.1), (0.23, 0.060, 0.0, 1.1))]
    v.strands(tufts, "#9c948a", "#ece4d8", width=0.062, thick=0.034, root=1.0)


# ------------------------------------------------------------------ on the road and in the later lands

def barnaby(v):
    v.iris = ("#181a14", "#58583a", "#94926a")
    v.head()
    v.brows("#b4aca0", "#fbf5ea", thick=1.50, arch=0.030, z=0.022, x0=0.055, x1=0.265, tilt=-0.004, shag=1.8)
    v.hair(cap(((0.29, 0.10, -0.05), (0.115, 0.190, 0.150)), ((0, 0.29, -0.09), (0.25, 0.12, 0.13)), k=0.04), hairline((-0.45, 0.60), (-0.10, 0.12), (-0.02, 0.00), (0.06, -0.10), (0.12, -0.26)),
           (-0.50, -0.30, -0.34), (0.50, 0.52, 0.24), "#aca498", "#fbf5ea", pole=(0, 0.0, 0.30), n=17, seed=11, depth=0.034, edge=0.04)
    whiskers(v, "#aca498", "#fbf5ea", drop=0.020, out=0.205, thick=0.042, up=0.0)
    glasses(v)


def ansel(v):
    v.iris = ("#120e0c", "#3e2c22", "#745640")
    v.head()
    v.brows("#3a302e", "#7e7470", thick=1.10, arch=0.010, z=0.014, x0=0.048, x1=0.262, tilt=-0.044, shag=1.6)
    v.hair(cap(((0, 0.05, 0.130), (0.375, 0.420, 0.315)), ((0.29, 0.07, 0.00), (0.140, 0.24, 0.22)), ((0, 0.28, -0.08), (0.30, 0.18, 0.24))), hairline((-0.45, 0.31), (-0.33, 0.265), (-0.21, 0.13), (-0.12, -0.02), (-0.03, -0.20), (0.10, -0.38)),
           (-0.52, -0.46, -0.48), (0.52, 0.62, 0.58), "#332a2a", "#7a6e6a", pole=(-0.05, 0.05, 0.47), n=20, seed=5, depth=0.034, grey=0.40, swirl=0.6)
    beard(v, "#362c2c", "#8c807a", length=0.36, width=0.310, side=1.25, n=17, seed=6)
    whiskers(v, "#362c2c", "#8c807a", drop=0.050, out=0.185, thick=0.044, up=-0.02)


def hester(v):
    v.iris = ("#14181c", "#4a5a64", "#8498a4")
    v.head()
    v.brows("#6c6a70", "#a8a6a8", thick=0.50, arch=0.040, z=0.026, x0=0.050, x1=0.232, tilt=0.010)
    v.hair(cap(((0, 0.045, 0.120), (0.345, 0.420, 0.325)), ((0.225, 0.06, 0.04), (0.115, 0.23, 0.18)), ((0, 0.30, 0.02), (0.20, 0.17, 0.20))), hairline((-0.45, 0.285), (-0.33, 0.240), (-0.21, 0.13), (-0.09, 0.02), (0.02, -0.03), (0.12, -0.22)),
           (-0.44, -0.46, -0.34), (0.44, 0.80, 0.56), "#5c5c68", "#b4b4be", pole=(0, 0.42, 0.10), axis=(0, 1, 0.1), n=21, seed=9, depth=0.016, white=(170,), bun=blend(0.03, knot((0, 0.46, 0.05), (0.120, 0.150, 0.150), 4, 0.010, 0.0), sball((0, 0.36, 0.06), (0.11, 0.10, 0.12))), still=0.14)


def tamsin(v):
    v.iris = ("#140e08", "#6a4418", "#b88436")
    v.head(paint=freckles)
    v.brows("#2e1e1c", "#5a3c30", thick=0.70, arch=0.026, z=0.034, x0=0.060, x1=0.232, tilt=0.010)
    tail_ = blend(0.04, sball((0.0, 0.42, 0.20), (0.13, 0.14, 0.14)), slimb((0.02, 0.50, 0.12), (0.06, 0.56, -0.16), 0.115, 0.06))
    v.hair(cap(((0, 0.04, 0.125), (0.380, 0.425, 0.325)), ((0.27, 0.02, 0.05), (0.13, 0.24, 0.19)), ((0, 0.26, 0.00), (0.25, 0.17, 0.20))), hairline((-0.45, 0.245), (-0.33, 0.205), (-0.20, 0.10), (-0.08, 0.00), (0.02, -0.03), (0.12, -0.22), wave=0.02),
           (-0.50, -0.48, -0.36), (0.50, 0.76, 0.56), "#2a1a18", "#6c4634", pole=(0, 0.38, 0.22), axis=(0, 0.9, 0.4), n=14, seed=4, depth=0.030, tris=4200, bun=lambda p: tail_(p) - 0.022 * np.abs(np.sin(np.arctan2(p[:, 0], p[:, 1] - 0.45) * 2.5 + p[:, 2] * 12)))


def umber(v):
    v.iris = ("#16120e", "#4a3c34", "#80706a")
    v.head()
    v.brows("#6a5e5a", "#a89a92", thick=0.80, arch=0.016, z=0.006, x0=0.058, x1=0.245, tilt=-0.012)
    v.hair(cap(((0, 0.04, 0.115), (0.385, 0.420, 0.295)), ((0.29, 0.03, -0.04), (0.145, 0.24, 0.26)), ((0, 0.25, -0.10), (0.31, 0.18, 0.24))), hairline((-0.45, 0.205), (-0.33, 0.175), (-0.22, 0.09), (-0.16, -0.06), (-0.10, -0.24), (0.10, -0.38)),
           (-0.54, -0.50, -0.44), (0.54, 0.58, 0.54), "#4c4448", "#968a88", pole=(0.0, 0.05, 0.42), n=24, seed=15, depth=0.018, grey=0.3, edge=0.02)


# ------------------------------------------------------------------ what several share

def freckles(q, rgb, near):
    """A soft band of them over nose and cheeks: round, few, of different size."""
    rnd = np.random.default_rng(3)
    k = np.zeros(len(q))
    for x, z, r in zip(rnd.uniform(-0.25, 0.25, 34), rnd.normal(-0.115, 0.040, 34), rnd.uniform(0.0065, 0.0115, 34)):
        k = np.maximum(k, 1 - S2((np.hypot(q[:, 0] - x, q[:, 2] - z) - r * 0.5) / r))
    k *= (q[:, 1] < -0.15)
    return rgb + (rgb * (0.66, 0.50, 0.40) - rgb) * (0.62 * k)[:, None]


def stubble(col, much=0.35):
    """The cool shade of a shaved beard."""
    c = HEX(col)

    def f(q, rgb, near):
        k = S2((-0.20 - q[:, 2] - 0.35 * np.clip(-q[:, 1] - 0.36, 0, 1)) / 0.07) * S2((0.06 - q[:, 1]) / 0.10) * S2((q[:, 2] + 0.60) / 0.08)
        lips = near(q, (0, -0.44, -0.31), (0.13, 0.10, 0.040))
        return rgb + (c - rgb) * (much * k * (1 - lips))[:, None]
    return f


def rooted(line, col, then=None):
    """A soft shade on the skin where the hair begins, so that it grows out of the head instead of lying on it."""
    c = HEX(col)

    def f(q, rgb, near):
        if then:
            rgb = then(q, rgb, near)
        k = 0.55 * np.exp(-(np.maximum(line(q) - 0.004, 0) / 0.026) ** 2) * S2((0.10 - q[:, 1]) / 0.10)
        return rgb + (rgb * 0.62 + c * 0.12 - rgb) * k[:, None]
    return f


def beard(v, col, light, length, width, side=1.0, n=11, seed=1):
    """Grows from cheeks and chin as one mass and hangs in locks; it goes with the jaw."""
    F = v.F
    mz = F.mouth_z
    skin = F.skin
    tip = (0, -0.30 - 0.05 * length, -0.44 - length)
    hangs = blend(0.06, slimb((0, -0.27, -0.42), tip, width * 0.86, width * 0.30), sball((0, -0.29, -0.43), (width, 0.17, 0.13)))
    rnd = np.random.default_rng(seed)
    ph = rnd.uniform(0, 6, 3)

    def f(p):
        x = np.abs(p[:, 0])
        cover = skin(p)
        # where it grows: under a line from the ear to the corner of the mouth, not on the lips
        edge = -0.165 - 0.28 * np.clip(-p[:, 1] - 0.10, 0, 0.35) * 1.15
        edge = np.where(x < F.mouth_w * 1.25, np.minimum(edge, mz - 0.062 + 0.05 * (x / F.mouth_w) ** 3), edge) if side else np.full(len(p), mz - 0.075)
        cover = cover - 0.046 * max(side, 0.6) ** 0.5 * S2((edge - p[:, 2] + 0.01) / 0.10) + 0.012  # thin where it begins
        area = np.maximum(p[:, 2] - edge, p[:, 1] - (0.03 if side else -0.20))
        under = S2((-0.40 + F.chin_z - p[:, 2] + 0.25 * np.clip(p[:, 1] + 0.10, 0, 1)) / 0.11)
        cover = smax(0.022, cover + 0.075 * under, np.maximum(area, -0.62 - p[:, 2]))
        d = smin(0.05, cover, smax(0.02, hangs(p), p[:, 2] - (mz - 0.058)))
        a = np.arctan2(p[:, 0], -(p[:, 1] + 0.10))
        g = np.abs(np.sin(a * n * 0.5 + 0.7 * np.sin(a * 3 + ph[0]) + p[:, 2] * 5 + ph[1])) ** 0.7
        return d - 0.026 * (g - 0.55) - 0.003 * np.sin(a * n * 3.1 + p[:, 2] * 14)
    A, B = HEX(col), HEX(light)

    def rgb(p, nr):
        a = np.arctan2(p[:, 0], -(p[:, 1] + 0.10))
        g = np.abs(np.sin(a * n * 0.5 + 0.7 * np.sin(a * 3 + ph[0]) + p[:, 2] * 5 + ph[1])) ** 0.7
        return A + (B - A) * np.clip(0.10 + 0.55 * g + 0.45 * S2((-0.40 - p[:, 2]) / max(length, 0.1)), 0, 1)[:, None]

    def weights(q):
        # on the cheeks it goes wherever the skin under it goes, or a gap opens when they smile; what hangs goes with the jaw
        j = S2((-0.10 - q[:, 1]) / 0.20)
        k = S2((-0.40 + F.chin_z - q[:, 2]) / 0.10)
        d, i = tree.query(q, k=6)
        w = 1 / (d + 0.01)
        w /= w.sum(1, keepdims=True)
        W = {n: (1 - k) * (np.asarray(a)[i] * w).sum(1) for n, a in v.act.items() if n in ("jaw", "head", "neck", "mouthL", "mouthR")}
        W["jaw"], W["head"] = W["jaw"] + k * 0.92 * j, W["head"] + k * (1 - 0.92 * j)
        return W
    from scipy.spatial import cKDTree
    tree = cKDTree((points(v.skull) - np.array(v.C)) / v.h)
    v.mass(f, (-0.46, -0.66, -0.50 - length - 0.12), (0.46, 0.12, -0.06), 2400, rgb, 0.0085, weights)


def whiskers(v, col, light, drop, out, thick, up=0.0):
    """A moustache in two halves which lie on the upper lip and go with the corners of the mouth."""
    F, h, C = v.F, v.h, np.array(v.C)
    A, B = HEX(col), HEX(light)
    nz = -0.172 - F.nose_l + F.tip_z
    z0 = (nz - 0.045 + F.mouth_z + 0.02) / 2 + 0.010
    for m, s in SIDES:
        P = []
        for t in (0, 0.25, 0.5, 0.75, 1.0):
            x, z = 0.008 + out * t, z0 - 0.016 * t - drop * t ** 2 + up * t ** 3
            ok, hit, d, _ = v.skull.ray_cast(v.C + V((s * x, -0.9, z)) * h, V((0, 1, 0)))
            P.append((np.array(hit + d * 0.006 * h) - C) / h)
        P = np.array(P)
        r = [thick * k for k in (0.80, 1.0, 0.86, 0.58, 0.22)]
        body = blend(0.008, *[slimb(P[i], P[i + 1], r[i], r[i + 1]) for i in range(4)])
        d = (P[-1] - P[0]) / np.linalg.norm(P[-1] - P[0])

        def g(p, d=d, P=P):
            t = (p - P[0]) @ d
            return np.sin((p[:, 2] - P[0, 2] - 0.15 * np.sin(t * 9)) * 210 + t * 30)
        o = model(lambda p: body(p) + 0.0042 * g(p), P.min(0) - 0.08, P.max(0) + 0.08, 0.0048, "hair", 460, lambda p, n: A + (B - A) * np.clip(0.5 - 0.5 * g(p), 0, 1)[:, None])
        q = points(o)
        t = np.clip(((q - P[0]) @ d) / np.linalg.norm(P[-1] - P[0]), 0, 1)
        o.data.transform(Matrix.Translation(v.C) @ Matrix.Scale(h, 4))
        v.still.append(weigh(o, v.order, {"mouth" + m: 0.8 * S2(t), "head": 1 - 0.8 * S2(t)}))


def glasses(v, r=0.098, gap=0.150, z=-0.030, y=-0.445):
    """Small round spectacles low on the nose, wire over the ears; he looks over them as often as through."""
    h, C = v.h, v.C
    w = lambda pts, t, sub=1: v.still.append(weigh(tube([C + V(p) * h for p in pts], t * h, "wire", 7, subdiv=sub), v.order, {"head": 1.0}))
    for s in (-1, 1):
        w([(s * gap + math.cos(t) * r, y + 0.30 * (s * math.cos(t) * r + r) * 0.5 + 0.10 * math.sin(t) * r, z + math.sin(t) * r) for t in [TAU * k / 20 for k in range(21)]], 0.0085)
        w([(s * (gap + r), y + 0.03 + 0.03, z + 0.01), (s * 0.325, -0.22, z + 0.03), (s * 0.375, 0.02, z + 0.045), (s * 0.37, 0.10, z - 0.02)], 0.0075, 3)
    w([(-gap + r, y + 0.012, z + 0.02), (-0.022, y - 0.030, z + 0.045), (0.022, y - 0.030, z + 0.045), (gap - r, y + 0.012, z + 0.02)], 0.0085, 2)


def postcap(v):
    """The postman's cap: soft crown, short peak, and a letter in the band that nobody has come for."""
    h, C = v.h, v.C
    crown = blend(0.04, sball((0, 0.06, 0.300), (0.385, 0.430, 0.150)), sball((0.02, 0.10, 0.385), (0.330, 0.360, 0.100)))
    f = lambda p: np.maximum(crown(p) - 0.006 * np.sin(np.arctan2(p[:, 0], p[:, 1] - 0.05) * 7 + 2) * S2((p[:, 2] - 0.30) / 0.1), 0.245 - p[:, 2])
    def put(o, w="head"):
        q = points(o)
        o.data.transform(Matrix.Translation(C) @ Matrix.Scale(h, 4))
        v.still.append(weigh(o, v.order, w(q) if callable(w) else {w: 1.0}))
    put(model(f, (-0.5, -0.5, 0.2), (0.5, 0.6, 0.55), 0.010, "cap", 1100))
    put(model(lambda p: smax(0.012, np.abs(np.hypot(p[:, 0] / 0.375, (p[:, 1] - 0.04) / 0.425) - 1) * 0.38 - 0.020, np.abs(p[:, 2] - 0.268 - 0.02 * p[:, 1]) - 0.036), (-0.5, -0.5, 0.18), (0.5, 0.6, 0.36), 0.009, "capband", 900))
    peak = lambda p: smax(0.010, np.abs(p[:, 2] - 0.255 + 0.45 * (p[:, 1] + 0.36) ** 2 * 0 - 0.32 * (p[:, 1] + 0.38) + 0.9 * p[:, 0] ** 2) - 0.013, np.hypot(p[:, 0] / 0.27, (p[:, 1] + 0.33) / 0.215) - 1)
    put(model(lambda p: np.maximum(peak(p), p[:, 1] + 0.28), (-0.4, -0.66, 0.02), (0.4, -0.2, 0.40), 0.0085, "capband", 420))
    # a letter which has been waiting in the band for a long time
    a, u, w = np.array((0.335, -0.115, 0.375)), np.array((0.22, -0.30, 0.93)), np.array((0.40, 0.90, 0.18))
    u /= np.linalg.norm(u); w -= u * (w @ u); w /= np.linalg.norm(w)
    o = np.cross(u, w)
    def letter(p):
        q = p - a
        x, y, z = q @ w, q @ u, q @ o
        flap = 0.004 * (y > 0.055 + 0.0 * x) + 0.003 * (np.abs(np.abs(x) * 0.62 + y - 0.085) < 0.006)
        return smax(0.006, smax(0.004, np.abs(z - 0.35 * x ** 2) - 0.010 - flap, np.abs(x) - 0.105), np.abs(y) - 0.135)
    put(model(letter, a - 0.2, a + 0.2, 0.0075, "paper", 260))


WHO = dict(nell=nell, corin=corin, posy=posy, linden=linden, maren=maren, orla=orla, pim=pim, hale=hale, nib=nib, moss=moss, wenna=wenna, bean=bean, thistle=thistle, barnaby=barnaby, ansel=ansel, hester=hester, tamsin=tamsin, umber=umber)

FACES = {
    "nell": Face(skull=(0.318, 0.365, 0.262), crown=-0.030, forehead=(0.265, 0.20, 0.17), face_w=1.16, jaw_w=0.336, jaw_z=-0.29, cheek=0.155, cheek_z=-0.030, cheekbone=0.100, jowl=1.55, under=1.55, chin=(0.088, 0.075, 0.052), chin_z=0.022,
                 eye_x=0.158, eye_y=-0.262, eye_r=0.112, up=23, low=15, wide=51, slant=-2.0, hood=1.15, bag=1.05, iris=43, brow=0.048, brow_z=0.140, brow_out=0.016, nose_w=0.060, nose_l=-0.030, nose_out=-0.026, tip=0.080, tip_z=0.030, wing=0.050, bridge=0.036, hump=-0.022,
                 mouth_w=0.138, mouth_z=-0.278, corner=0.022, lip_up=0.016, lip_low=0.028, muzzle=0.150, muzzle_y=-0.018, fold=1.3, ear=0.90, ear_z=-0.06, neck=0.235, neck_y=0.09, bend=dict(nose=0.010, side=0.007, mouth=-0.006, smirk=0.010)),
    "corin": Face(skull=(0.280, 0.365, 0.325), forehead=(0.220, 0.20, 0.25), face_w=0.90, jaw_w=0.208, jaw_z=-0.33, cheek=0.070, cheekbone=0.092, chin=(0.072, 0.070, 0.070), chin_z=-0.045, eye_x=0.124, eye_y=-0.268, eye_r=0.087, up=21, low=17, slant=-8, hood=1.25, bag=1.15, iris=42,
                  brow=0.046, brow_z=0.112, brow_out=0.018, nose_w=0.040, nose_l=0.040, nose_out=0.050, tip=0.052, wing=0.036, bridge=0.034, hump=0.034, mouth_w=0.118, mouth_z=-0.345, corner=-0.010, lip_up=0.012, lip_low=0.019, muzzle=0.105, fold=1.25, ear=1.02, ear_z=-0.03, ear_out=13, neck=0.135, bend=dict(nose=-0.014, side=-0.006, mouth=0.006)),
    "posy": Face(skull=(0.350, 0.385, 0.300), crown=0.005, forehead=(0.285, 0.215, 0.20), face_w=1.05, jaw_w=0.270, jaw_z=-0.26, cheek=0.150, cheek_z=-0.010, cheekbone=0.080, chin=(0.066, 0.062, 0.045), chin_z=0.060, eye_x=0.162, eye_y=-0.258, eye_r=0.114, up=25, low=20, slant=2, iris=46,
                 brow=0.034, brow_z=0.135, nose_w=0.034, nose_l=-0.030, nose_out=-0.055, tip=0.050, tip_z=0.012, wing=0.028, bridge=0.026, hump=-0.034, mouth_w=0.108, mouth_z=-0.272, corner=0.016, lip_up=0.013, lip_low=0.020, muzzle=0.120, muzzle_y=-0.02, fold=0.3, ear=0.85, ear_z=-0.05, ear_out=16, neck=0.130, bend=dict(nose=0.006, mouth=0.008, smirk=0.016)),
    "linden": Face(skull=(0.332, 0.360, 0.268), forehead=(0.262, 0.20, 0.18), face_w=1.0, jaw_w=0.218, jaw_z=-0.30, cheek=0.085, cheekbone=0.094, chin=(0.064, 0.060, 0.050), chin_z=0.015, chin_y=0.022, eye_x=0.160, eye_y=-0.262, eye_r=0.116, up=28, low=20, slant=-2, iris=43, hood=0.4, brow=0.040, brow_z=0.125,
                   nose_w=0.050, nose_l=0.004, nose_out=0.004, tip=0.058, tip_z=0.008, wing=0.044, bridge=0.036, hump=0.004, mouth_w=0.130, mouth_z=-0.312, corner=-0.004, lip_up=0.021, lip_low=0.030, muzzle=0.125, muzzle_y=0.012, fold=0.5, ear=1.15, ear_out=20, ear_z=-0.04, neck=0.125, bend=dict(nose=0.006, side=0.006, mouth=-0.010)),
    "maren": Face(skull=(0.315, 0.365, 0.275), forehead=(0.255, 0.205, 0.20), face_w=0.98, jaw_w=0.212, jaw_z=-0.27, cheek=0.11, cheek_z=-0.040, cheekbone=0.118, jowl=0, under=0.8, chin=(0.060, 0.062, 0.044), chin_z=0.062, chin_y=-0.040, eye_x=0.138, eye_y=-0.246, eye_r=0.094, up=25, low=15, slant=-5, hood=0.8, bag=1.1, iris=44,
                  brow=0.042, brow_z=0.118, brow_out=0.008, nose_w=0.046, nose_l=0.022, nose_out=0.008, tip=0.062, tip_z=0.02, wing=0.038, bridge=0.028, hump=-0.012, mouth_w=0.112, mouth_z=-0.292, corner=0.012, lip_up=0.01, lip_low=0.018, muzzle=0.108, muzzle_y=-0.006, fold=1.3, ear=1.05, ear_z=-0.05, neck=0.130, bend=dict(nose=0.008, side=-0.006, smirk=0.012)),
    "orla": Face(skull=(0.322, 0.375, 0.282), forehead=(0.265, 0.205, 0.19), face_w=1.12, jaw_w=0.300, jaw_z=-0.32, cheek=0.130, cheekbone=0.112, under=0.5, chin=(0.098, 0.080, 0.062), chin_z=0.000, eye_x=0.160, eye_y=-0.266, eye_r=0.098, up=23, low=17, slant=2, hood=0.8, bag=0.4, iris=43, brow=0.050, brow_z=0.120, brow_out=0.018,
                 nose_w=0.066, nose_l=0.000, nose_out=-0.010, tip=0.068, wing=0.056, bridge=0.046, hump=-0.004, mouth_w=0.150, mouth_z=-0.312, corner=0.006, lip_up=0.024, lip_low=0.034, muzzle=0.150, fold=0.7, ear=0.90, neck=0.195, neck_y=0.09, bend=dict(nose=0.012, side=0.005, smirk=0.008)),
    "pim": Face(skull=(0.320, 0.370, 0.290), forehead=(0.260, 0.205, 0.215), face_w=1.07, jaw_w=0.268, jaw_z=-0.28, cheek=0.14, cheek_z=-0.02, cheekbone=0.098, chin=(0.056, 0.058, 0.046), chin_z=0.035, chin_y=0.015, eye_x=0.140, eye_y=-0.266, eye_r=0.104, up=27, low=17, slant=3, hood=0.6, bag=0.8, iris=42, brow=0.040, brow_z=0.128,
                nose_w=0.048, nose_l=-0.014, nose_out=-0.012, tip=0.062, tip_z=0.02, wing=0.04, bridge=0.029, hump=-0.014, mouth_w=0.112, mouth_z=-0.318, corner=0.016, lip_up=0.012, lip_low=0.020, muzzle=0.105, fold=0.6, ear=1.08, ear_out=18, ear_z=-0.03, neck=0.135, jowl=0.6, under=0.6, bend=dict(nose=0.010, side=0.006, smirk=0.016)),
    "hale": Face(skull=(0.305, 0.370, 0.290), forehead=(0.245, 0.20, 0.20), face_w=1.0, jaw_w=0.262, jaw_z=-0.37, cheek=0.085, cheekbone=0.106, chin=(0.105, 0.080, 0.070), chin_z=-0.055, eye_x=0.138, eye_y=-0.262, eye_r=0.090, up=21, low=16, slant=-3, hood=1.0, bag=0.6, iris=42, brow=0.056, brow_z=0.106, brow_out=0.026,
                 nose_w=0.054, nose_l=0.046, nose_out=0.018, tip=0.064, wing=0.046, bridge=0.044, hump=0.014, mouth_w=0.128, mouth_z=-0.352, corner=0.004, lip_up=0.015, lip_low=0.024, muzzle=0.125, fold=0.8, ear=1.0, ear_out=10, neck=0.185, bend=dict(nose=-0.010, side=0.006)),
    "nib": Face(skull=(0.312, 0.345, 0.245), crown=-0.03, forehead=(0.262, 0.205, 0.16), face_w=1.0, jaw_w=0.182, jaw_z=-0.27, cheek=0.112, cheek_z=0.012, cheekbone=0.106, chin=(0.050, 0.056, 0.046), chin_z=0.030, chin_y=-0.012, eye_x=0.166, eye_y=-0.250, eye_r=0.100, up=24, low=16, slant=10, iris=45, hood=0.3, brow=0.034, brow_z=0.138,
                nose_w=0.032, nose_l=-0.006, nose_out=-0.018, tip=0.040, tip_z=0.030, wing=0.027, bridge=0.026, hump=-0.020, mouth_w=0.098, mouth_z=-0.300, corner=0.004, lip_up=0.017, lip_low=0.023, muzzle=0.105, fold=0.4, ear=0.92, neck=0.115, bend=dict(nose=0.005, side=0.008, mouth=0.008)),
    "moss": Face(skull=(0.330, 0.370, 0.255), crown=-0.035, forehead=(0.285, 0.20, 0.165), face_w=1.24, jaw_w=0.372, jaw_z=-0.30, cheek=0.155, cheek_z=-0.030, cheekbone=0.095, jowl=1.9, under=2.0, chin=(0.105, 0.070, 0.048), chin_z=0.025, chin_y=0.018, eye_x=0.182, eye_y=-0.240, eye_r=0.112, up=20, low=13, slant=-1, hood=1.6, bag=1.5, iris=41,
                 brow=0.050, brow_z=0.128, brow_out=0.008, nose_w=0.070, nose_l=-0.034, nose_out=-0.034, tip=0.074, wing=0.058, bridge=0.044, hump=-0.018, mouth_w=0.225, mouth_z=-0.292, corner=0.020, lip_up=0.014, lip_low=0.023, muzzle=0.190, muzzle_y=-0.012, fold=1.0, ear=0.82, ear_x=0.305, neck=0.300, neck_y=0.07, bend=dict(nose=0.008, side=-0.006, smirk=0.010)),
    "wenna": Face(skull=(0.315, 0.370, 0.280), forehead=(0.260, 0.205, 0.195), face_w=1.06, jaw_w=0.268, jaw_z=-0.29, cheek=0.128, cheek_z=-0.005, cheekbone=0.106, under=0.8, chin=(0.074, 0.068, 0.050), chin_z=0.015, eye_x=0.152, eye_y=-0.264, eye_r=0.106, up=22, low=15, slant=-3, hood=0.95, bag=0.7, iris=44, brow=0.040, brow_z=0.130,
                  nose_w=0.056, nose_l=-0.008, nose_out=-0.022, tip=0.060, wing=0.048, bridge=0.036, hump=-0.018, mouth_w=0.136, mouth_z=-0.302, corner=0.014, lip_up=0.023, lip_low=0.032, muzzle=0.135, fold=0.8, ear=0.88, neck=0.150, bend=dict(nose=-0.006, side=0.006, smirk=0.008)),
    "bean": Face(skull=(0.362, 0.390, 0.300), crown=0.005, forehead=(0.300, 0.22, 0.205), face_w=1.10, jaw_w=0.292, jaw_z=-0.25, cheek=0.165, cheek_z=-0.020, cheekbone=0.070, chin=(0.060, 0.056, 0.040), chin_z=0.085, under=0.7, eye_x=0.170, eye_y=-0.262, eye_r=0.117, up=26, low=21, slant=0, iris=47, brow=0.030, brow_z=0.140,
                 nose_w=0.038, nose_l=-0.040, nose_out=-0.075, tip=0.046, tip_z=0.000, wing=0.032, bridge=0.026, hump=-0.040, mouth_w=0.092, mouth_z=-0.262, corner=0.004, lip_up=0.018, lip_low=0.024, muzzle=0.115, muzzle_y=-0.028, fold=0.2, ear=0.80, ear_out=14, neck=0.120, bend=dict(nose=0.004, mouth=0.006)),
    "thistle": Face(skull=(0.300, 0.375, 0.305), forehead=(0.240, 0.205, 0.225), face_w=1.06, jaw_w=0.268, jaw_z=-0.32, cheek=0.115, cheekbone=0.104, jowl=0.6, chin=(0.085, 0.072, 0.060), chin_z=-0.010, chin_y=-0.024, eye_x=0.134, eye_y=-0.256, eye_r=0.096, up=24, low=15, slant=1, hood=0.8, bag=1.0, iris=42, brow=0.054, brow_z=0.100, brow_out=0.030,
                    nose_w=0.056, nose_l=0.004, nose_out=-0.004, tip=0.07, tip_z=0.012, wing=0.046, bridge=0.04, hump=-0.006, mouth_w=0.112, mouth_z=-0.345, corner=-0.012, lip_up=0.012, lip_low=0.017, muzzle=0.105, fold=0.9, ear=1.1, ear_out=14, neck=0.135, bend=dict(nose=0.016, side=0.008, mouth=-0.008)),
    "barnaby": Face(skull=(0.345, 0.375, 0.300), forehead=(0.290, 0.21, 0.21), face_w=1.14, jaw_w=0.318, jaw_z=-0.29, cheek=0.160, cheek_z=-0.005, cheekbone=0.106, jowl=1.4, under=1.5, chin=(0.082, 0.070, 0.050), chin_z=0.030, eye_x=0.158, eye_y=-0.258, eye_r=0.100, up=20, low=11, slant=-3, hood=1.3, bag=1.5, iris=43, brow=0.050, brow_z=0.118, brow_out=0.016,
                    nose_w=0.066, nose_l=-0.014, nose_out=0.004, tip=0.090, tip_z=0.006, wing=0.056, bridge=0.036, hump=-0.020, mouth_w=0.140, mouth_z=-0.312, corner=0.020, lip_up=0.011, lip_low=0.024, muzzle=0.145, fold=1.3, ear=1.12, ear_out=12, neck=0.215, neck_y=0.09, bend=dict(nose=-0.008, side=0.006, smirk=0.010)),
    "ansel": Face(skull=(0.330, 0.375, 0.280), forehead=(0.275, 0.205, 0.18), face_w=1.18, jaw_w=0.345, jaw_z=-0.32, cheek=0.140, cheek_z=0.000, cheekbone=0.122, chin=(0.115, 0.080, 0.062), chin_z=-0.010, eye_x=0.158, eye_y=-0.252, eye_r=0.090, up=19, low=13, slant=-3, hood=1.4, bag=1.0, iris=43, brow=0.062, brow_z=0.106, brow_out=0.034,
                  nose_w=0.072, nose_l=0.000, nose_out=0.004, tip=0.084, wing=0.060, bridge=0.050, hump=0.006, mouth_w=0.136, mouth_z=-0.318, corner=0.012, lip_up=0.013, lip_low=0.026, muzzle=0.150, fold=1.0, ear=0.92, neck=0.290, neck_y=0.08, bend=dict(nose=0.010, side=-0.006)),
    "hester": Face(skull=(0.272, 0.405, 0.268), forehead=(0.235, 0.205, 0.215), face_w=0.88, jaw_w=0.186, jaw_z=-0.32, cheek=0.066, cheekbone=0.110, chin=(0.058, 0.064, 0.058), chin_z=-0.030, chin_y=-0.014, eye_x=0.122, eye_y=-0.270, eye_r=0.080, up=17, low=14, slant=6, hood=1.15, bag=0.6, iris=43, brow=0.042, brow_z=0.112, brow_out=0.012,
                   nose_w=0.034, nose_l=0.052, nose_out=0.040, tip=0.038, tip_z=-0.004, wing=0.030, bridge=0.030, hump=0.024, mouth_w=0.106, mouth_z=-0.345, corner=0.002, lip_up=0.014, lip_low=0.018, muzzle=0.095, fold=1.0, ear=0.95, neck=0.098, neck_y=0.10, bend=dict(nose=0.006, side=0.005)),
    "tamsin": Face(skull=(0.322, 0.375, 0.288), forehead=(0.260, 0.205, 0.205), face_w=1.0, jaw_w=0.226, jaw_z=-0.28, cheek=0.112, cheekbone=0.104, chin=(0.062, 0.062, 0.052), chin_z=0.020, chin_y=-0.012, eye_x=0.152, eye_y=-0.260, eye_r=0.108, up=24, low=16, slant=5, iris=45, hood=0.3, brow=0.038, brow_z=0.134,
                   nose_w=0.044, nose_l=-0.014, nose_out=-0.026, tip=0.050, tip_z=0.018, wing=0.037, bridge=0.032, hump=-0.022, mouth_w=0.132, mouth_z=-0.302, corner=0.018, lip_up=0.018, lip_low=0.025, muzzle=0.125, fold=0.5, ear=1.18, ear_out=24, neck=0.115, bend=dict(nose=-0.006, side=0.007, smirk=0.020)),
    "umber": Face(skull=(0.335, 0.370, 0.265), crown=-0.020, forehead=(0.275, 0.205, 0.175), face_w=1.14, jaw_w=0.300, jaw_z=-0.27, cheek=0.142, cheek_z=-0.010, cheekbone=0.104, jowl=1.3, under=1.0, chin=(0.070, 0.066, 0.046), chin_z=0.048, chin_y=-0.030, eye_x=0.150, eye_y=-0.256, eye_r=0.084, up=13, low=10, slant=-4, hood=1.7, bag=1.5, iris=44, brow=0.046, brow_z=0.104, brow_out=0.016,
                  nose_w=0.050, nose_l=0.000, nose_out=0.050, tip=0.066, tip_z=0.012, wing=0.042, bridge=0.034, hump=0.000, mouth_w=0.118, mouth_z=-0.302, corner=0.012, lip_up=0.009, lip_low=0.018, muzzle=0.125, fold=1.5, ear=0.90, neck=0.225, neck_y=0.09, bend=dict(nose=0.008, side=-0.006, mouth=0.008)),
}
SKIN = dict(nell="rosy", corin="fair", posy="fair", linden="brown", maren="fair", orla="dark", pim="tan", hale="ruddy", nib="rosy", moss="tan", wenna="brown", bean="brown", thistle="ruddy", barnaby="rosy", ansel="ruddy", hester="dark", tamsin="brown", umber="rosy")
