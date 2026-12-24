"""Corin the lamplighter in the tall, sharp style: a calm, capable man in his thirties with a long fitted coat, his guild's shoulder mantle and a slim lamp staff.

Built on the same skeleton and the same acting face as every villager, so all their walks, looks and gestures work on him.
Usage: warden_corin.py [--sheet=FILE [--black|--paint] [--head]] [--bake [--draft]]
"""
from human import *
from wardrobe import person, Trunk
from heads import cap, hairline, stubble
from sharpface import SharpFace
from planes import solid, fold, strut, line, local, frame, flip, disc
from brushwork import *
import studio

FACE = SharpFace(bend=dict(nose=0.004, side=0.003))
Z = 1.95


def ring8(z, w, f, b, y=0.0, c=0.55, d=0.35):
    return [(-w * c, y - f, z), (w * c, y - f, z), (w, y - f * d, z), (w, y + b * d, z), (w * c, y + b, z), (-w * c, y + b, z), (-w, y + b * d, z), (-w, y - f * d, z)]


def both_sides(v, obs, weight):
    """`weight(side)` gives the bones for each side."""
    v.by(flip(obs), weight("R"))
    v.by(obs, weight("L"))


def legs(v):
    T, K, F = (v.at(b + "L") for b in ("thigh", "shin", "foot"))
    leg = lambda q: tuple(V(q))
    # trousers: narrow, one pressed crease in front, two hard folds at the knee
    def sec(z, w, f, b, y=0.0):
        t = (T.z - z) / (T.z - F.z)
        c = T.lerp(F, min(1, max(0, t)))
        x = c.x
        return [(x - w * 0.62, y - f * 0.80, z), (x + w * 0.10, y - f, z), (x + w * 0.80, y - f * 0.62, z), (x + w, y + b * 0.10, z), (x + w * 0.62, y + b * 0.88, z), (x - w * 0.30, y + b, z), (x - w * 0.90, y + b * 0.45, z), (x - w * 0.96, y - f * 0.30, z)]
    L = [solid([sec(1.06, 0.082, 0.098, 0.108, 0.01), sec(0.93, 0.092, 0.100, 0.105, 0.005), sec(0.76, 0.080, 0.086, 0.084), sec(0.60, 0.066, 0.074, 0.068, -0.004), sec(0.555, 0.066, 0.078, 0.058, -0.006), sec(0.505, 0.060, 0.070, 0.060, -0.004), sec(0.42, 0.060, 0.062, 0.070, 0.004), sec(0.36, 0.052, 0.054, 0.062, 0.01)], "trouser", 22, bevel=0.004)]
    both_sides(v, L, lambda n: v.trousers)
    # boots to below the knee: a shaft with a straight shin, a turned top cut to a point, a strong foot
    x, y = F.x, F.y
    def shaft(z, w, f, b, y0=0.0):
        return [(x - w * 0.55, y + y0 - f * 0.86, z), (x, y + y0 - f, z), (x + w * 0.55, y + y0 - f * 0.86, z), (x + w, y + y0, z), (x + w * 0.60, y + y0 + b * 0.92, z), (x, y + y0 + b, z), (x - w * 0.60, y + y0 + b * 0.92, z), (x - w, y + y0, z)]
    B = [solid([shaft(0.445, 0.066, 0.076, 0.066, -0.012), shaft(0.36, 0.062, 0.068, 0.074, -0.008), shaft(0.22, 0.048, 0.056, 0.058, -0.004), shaft(0.12, 0.042, 0.056, 0.050), shaft(0.06, 0.042, 0.062, 0.050)], "boot", 12)]
    B.append(fold([[(x - 0.074, y + 0.010, 0.462), (x - 0.050, y - 0.078, 0.480), (x + 0.004, y - 0.112, 0.520), (x + 0.056, y - 0.078, 0.480), (x + 0.080, y + 0.010, 0.462)], [(x - 0.066, y + 0.010, 0.365), (x - 0.044, y - 0.066, 0.365), (x + 0.002, y - 0.092, 0.340), (x + 0.050, y - 0.066, 0.365), (x + 0.072, y + 0.010, 0.365)]], "hide", 0.009, 3, out=(x, y, 0.42)))
    s = [[(x - w, y + q, 0.022), (x - w * 0.95, y + q, h * 0.55), (x - w * 0.40, y + q, h), (x + w * 0.42, y + q, h), (x + w * 1.0, y + q, h * 0.55), (x + w * 1.05, y + q, 0.022)] for q, w, h in ((0.055, 0.032, 0.092), (0.0, 0.040, 0.112), (-0.070, 0.046, 0.088), (-0.140, 0.046, 0.062), (-0.196, 0.034, 0.045), (-0.222, 0.016, 0.034))]
    B.append(solid(s, "boot", 14))
    s = [[(x - w, y + q, 0.0 if q < 0 else 0.012), (x - w, y + q, 0.028), (x + w * 1.04, y + q, 0.028), (x + w * 1.04, y + q, 0.0 if q < 0 else 0.012)] for q, w in ((0.010, 0.036), (-0.050, 0.046), (-0.100, 0.052), (-0.165, 0.049), (-0.208, 0.036), (-0.234, 0.015))]
    B.append(solid(s, "sole", 12))
    B.append(solid([[(x - w, y + q, 0.0), (x - w, y + q, 0.034), (x + w, y + q, 0.034), (x + w, y + q, 0.0)] for q, w in ((0.068, 0.034), (0.050, 0.040), (0.004, 0.039))], "sole", 3))
    for z in (0.150, 0.300):
        B.append(solid([shaft(z, *(np.array((0.052, 0.062, 0.060)) if z < 0.2 else np.array((0.062, 0.070, 0.074)))), shaft(z + 0.018, *(np.array((0.053, 0.063, 0.061)) if z < 0.2 else np.array((0.063, 0.071, 0.075))))], "hide", 1, bevel=0.003))
    both_sides(v, B, v.leg)


def coat(v):
    W = v.torso
    # upper part, cut close: broad shoulders, a clean waist
    v.by(solid([ring8(1.055, 0.150, 0.112, 0.118, 0.010), ring8(1.15, 0.140, 0.108, 0.108, 0.010), ring8(1.27, 0.156, 0.120, 0.116, 0.006), ring8(1.42, 0.186, 0.140, 0.134, 0.004), ring8(1.54, 0.192, 0.124, 0.130, 0.010), ring8(1.615, 0.140, 0.086, 0.110, 0.020), ring8(1.655, 0.078, 0.062, 0.086, 0.026)], "coat", 14, cuts=2, bow=0.07, crease=32), W)
    # its front: the left side laid over the right on a slant, with a hard edge
    front_ = [[(-0.030, -0.072, 1.652), (0.050, -0.076, 1.655), (0.120, -0.045, 1.632)], [(-0.074, -0.122, 1.560), (0.056, -0.142, 1.565), (0.176, -0.075, 1.560)], [(-0.092, -0.142, 1.430), (0.060, -0.158, 1.425), (0.182, -0.070, 1.420)], [(-0.080, -0.128, 1.270), (0.052, -0.136, 1.270), (0.152, -0.060, 1.275)], [(-0.066, -0.120, 1.110), (0.046, -0.126, 1.110), (0.138, -0.056, 1.110)]]
    v.by(fold(front_, "coat", 0.012, 14, cuts=3, bow=0.06, crease=34, out=(0, 0.05, 1.4)), W)
    v.by(fold([[(-0.118, -0.050, 1.634), (-0.060, -0.078, 1.645), (-0.034, -0.071, 1.652)], [(-0.178, -0.078, 1.560), (-0.120, -0.126, 1.560), (-0.080, -0.121, 1.560)], [(-0.183, -0.070, 1.420), (-0.128, -0.140, 1.430), (-0.096, -0.139, 1.430)], [(-0.154, -0.060, 1.270), (-0.108, -0.121, 1.270), (-0.084, -0.124, 1.270)]], "lining", 0.008, 12, out=(0, 0.05, 1.4)), W)
    # a pale piping follows the slant edge
    v.by(line([(-0.0355, -0.0790, 1.645), (-0.0775, -0.1300, 1.560), (-0.0955, -0.1495, 1.430), (-0.0835, -0.1355, 1.270), (-0.0700, -0.1270, 1.112)], 0.010, "piping", 0.004), W)
    for z, x0, y0 in ((1.535, -0.052, -0.138), (1.435, -0.062, -0.1525), (1.335, -0.058, -0.1440), (1.235, -0.050, -0.1335)):
        v.by(aim(strut((0, 0, 0), (0, 0, 0.007), [(0, 0.012, 0.012), (0.7, 0.012, 0.012), (1, 0.008, 0.008)], "brass", (0, -1, 0), n=2, bevel=0.0015), V((x0, y0, z)), V((-0.10, -1, 0.05))), W)
    # high collar with two sharp points
    for s in (1, -1):
        c = fold([[(s * 0.036, -0.074, 1.640), (s * 0.086, -0.040, 1.648), (s * 0.098, 0.036, 1.662), (s * 0.060, 0.098, 1.676), (0.0, 0.112, 1.680)], [(s * 0.052, -0.098, 1.690), (s * 0.098, -0.056, 1.722), (s * 0.106, 0.036, 1.746), (s * 0.064, 0.108, 1.758), (0.0, 0.124, 1.762)]], "coat", 0.009, 3, out=(0, 0.02, 1.70))
        v.by(c, lambda p: {"chest": 0.75, "neck": 0.25})
        v.by(fold([[(s * 0.053, -0.101, 1.694), (s * 0.101, -0.058, 1.727), (s * 0.110, 0.036, 1.751), (s * 0.066, 0.112, 1.763), (0.0, 0.128, 1.767)], [(s * 0.085, -0.128, 1.628), (s * 0.120, -0.076, 1.668), (s * 0.128, 0.036, 1.694), (s * 0.080, 0.126, 1.704), (0.0, 0.142, 1.708)]], "coat", 0.007, 3, out=(0, 0.02, 1.70)), lambda p: {"chest": 0.85, "neck": 0.15})
    # belt
    v.by(solid([ring8(1.075, 0.152, 0.126, 0.120, 0.008), ring8(1.082, 0.158, 0.132, 0.126, 0.008), ring8(1.118, 0.155, 0.130, 0.124, 0.008), ring8(1.125, 0.149, 0.124, 0.118, 0.008)], "hide", 3), W)
    v.by(strut((0.0, -0.1250, 1.100), (0.0, -0.1430, 1.100), [(0, 0.034, 0.030), (0.6, 0.034, 0.030), (1, 0.026, 0.022)], "brass", (0, 0, 1), 0.5, 2, 0.002), W)
    # a slim case of wicks and a coil on the belt
    v.by(strut((-0.150, -0.075, 1.070), (-0.158, -0.080, 0.930), [(0, 0.026, 0.024), (0.08, 0.030, 0.028), (0.9, 0.024, 0.022), (1, 0.018, 0.016)], "hide", (-0.7, -0.7, 0), 0.5, 5), v.skirt(0.35))
    v.by(strut((-0.150, -0.075, 1.078), (-0.151, -0.0755, 1.055), [(0, 0.024, 0.022), (0.2, 0.032, 0.030), (1, 0.032, 0.030)], "brass", (-0.7, -0.7, 0), 0.5, 2), v.skirt(0.35))
    # skirts of the coat: long panels, each with one or two pleats that have a hard edge, open in front so the legs show
    K = v.skirt(0.66)
    def tail(pts, mat="coat", th=0.011, n=16):
        v.by(fold(pts, mat, th, n, out=(0, 0.02, 0.9)), K)
    for s in (1, -1):
        up = lambda z: z if z > 1.0 else 1.09 - (1.09 - z) * 0.745
        m = lambda R: [[(s * x, y, up(z)) for x, y, z in r] for r in R]
        low = 0.40 if s > 0 else 0.45
        # front: three folds, the first turned back at its edge
        tail(m([[(0.028, -0.128, 1.092), (0.066, -0.122, 1.092), (0.082, -0.112, 1.092), (0.118, -0.086, 1.092), (0.128, -0.068, 1.092), (0.152, -0.020, 1.092)],
                [(0.066, -0.146, 0.900), (0.102, -0.146, 0.900), (0.112, -0.122, 0.900), (0.150, -0.112, 0.905), (0.154, -0.080, 0.905), (0.182, -0.026, 0.905)],
                [(0.112, -0.140, 0.660), (0.146, -0.156, 0.650), (0.148, -0.116, 0.652), (0.188, -0.118, 0.655), (0.188, -0.068, 0.650), (0.214, -0.024, 0.650)],
                [(0.158, -0.110, low + 0.07), (0.184, -0.146, low + 0.03), (0.178, -0.098, low + 0.025), (0.216, -0.106, low + 0.01), (0.212, -0.052, low + 0.005), (0.238, -0.016, low)]]))
        # back: deeper folds, longer toward the slit
        tail(m([[(0.146, -0.036, 1.090), (0.153, 0.020, 1.090), (0.142, 0.050, 1.090), (0.112, 0.094, 1.090), (0.092, 0.104, 1.090), (0.050, 0.120, 1.090), (0.001, 0.124, 1.090)],
                [(0.176, -0.046, 0.900), (0.198, 0.012, 0.900), (0.168, 0.044, 0.900), (0.164, 0.100, 0.900), (0.122, 0.100, 0.900), (0.082, 0.150, 0.900), (0.001, 0.136, 0.900)],
                [(0.206, -0.044, 0.640), (0.236, 0.020, 0.630), (0.188, 0.046, 0.630), (0.194, 0.116, 0.630), (0.138, 0.104, 0.625), (0.102, 0.184, 0.615), (0.016, 0.150, 0.620)],
                [(0.226, -0.036, low - 0.01), (0.260, 0.030, low - 0.03), (0.204, 0.056, low - 0.035), (0.214, 0.134, low - 0.06), (0.152, 0.114, low - 0.06), (0.120, 0.212, low - 0.10), (0.040, 0.168, low - 0.05)]]))
        tail(m([[(0.024, -0.132, 1.088), (0.046, -0.130, 1.088)], [(0.061, -0.152, 0.900), (0.088, -0.153, 0.900)], [(0.106, -0.147, 0.660), (0.134, -0.161, 0.655)], [(0.153, -0.117, low + 0.07), (0.176, -0.150, low + 0.038)]]), "lining", 0.006)
        v.by(line([tuple(V(q) + V((0, -0.006, 0))) for q in ((s * 0.0605, -0.151, up(0.900)), (s * 0.1055, -0.146, up(0.660)), (s * 0.1525, -0.116, up(low + 0.072)))], 0.008, "piping", 0.004), K)


def arms_(v):
    A, E, H = (v.at(b + "L") for b in ("arm", "fore", "hand"))
    out = (E - A).cross(V((0, 1, 0))).normalized()
    if out.x < 0:
        out = -out
    def sec(c, d, r, k=1.0, lean=0.0):
        """Six corners round a limb: `out` is its outer ridge."""
        d = d.normalized()
        o = (out - d * out.dot(d)).normalized()
        f = d.cross(o).normalized()
        if f.y > 0:
            f = -f
        return [tuple(c + o * r * 1.06 + d * lean), tuple(c + o * r * 0.42 + f * r * 0.98 * k), tuple(c - o * r * 0.62 + f * r * 0.80 * k), tuple(c - o * r * 0.98), tuple(c - o * r * 0.55 - f * r * 0.86 * k), tuple(c + o * r * 0.46 - f * r * 0.98 * k)]
    d1, d2 = E - A, H - E
    m = d1.normalized() + d2.normalized()
    rows = [sec(A - d1 * 0.03 + V((-0.085, 0, -0.010)), d1, 0.026), sec(A - d1 * 0.005 + V((-0.044, 0, 0.004)), d1, 0.047), sec(A + d1 * 0.07 + V((-0.016, 0, 0)), d1, 0.054), sec(A + d1 * 0.24, d1, 0.054), sec(A + d1 * 0.52, d1, 0.052), sec(A + d1 * 0.80, d1, 0.046), sec(A + d1 * 0.87, d1, 0.053), sec(A + d1 * 0.93, d1, 0.046), sec(E, m, 0.052), sec(E + d2 * 0.08, d2, 0.046), sec(E + d2 * 0.28, d2, 0.047), sec(E + d2 * 0.62, d2, 0.040), sec(E + d2 * 0.90, d2, 0.036)]
    both_sides(v, [solid(rows, "coat", 34, cuts=2, bow=0.10, crease=30)], lambda n: v.limb(n))
    # long turned cuff, cut to a point on the outside
    c = [solid([sec(E + d2 * 0.46, d2, 0.053, 1, -0.055), sec(E + d2 * 0.60, d2, 0.051, 1, -0.020), sec(E + d2 * 0.95, d2, 0.045)], "lining", 5)]
    c.append(solid([sec(E + d2 * 0.93, d2, 0.047), sec(E + d2 * 0.965, d2, 0.047)], "hide", 1, bevel=0.002))
    both_sides(v, c, lambda n: v.limb(n))
    v.hands(slim=0.86, claw=0.85, rough=0.9, tris=1100)


def mantle(v):
    """The guild's mantle over the left shoulder: three stiff leather leaves, held by a strap across the chest. And a small plate on the right."""
    def w(p):
        k = clamp01((p.x - 0.13) / 0.16) * 0.55
        return {"chest": 1 - k, "armL": k}
    for i in range(3):
        d, g = 0.074 * i, 1 - 0.07 * i
        R = [[(0.090, -0.080, 1.668), (0.120, -0.010, 1.700), (0.118, 0.070, 1.695), (0.084, 0.122, 1.672)], [(0.196, -0.128, 1.625), (0.232, -0.020, 1.672), (0.232, 0.080, 1.668), (0.194, 0.158, 1.628)], [(0.262, -0.118, 1.520), (0.308, -0.016, 1.555), (0.308, 0.076, 1.550), (0.260, 0.150, 1.520)], [(0.300, -0.050, 1.400), (0.340, 0.012, 1.375), (0.338, 0.052, 1.375), (0.298, 0.096, 1.405)]]
        if i:
            R = R[1:]
        q = [[(x + 0.022 * i, 0.02 + (y - 0.02) * g, z - d) for x, y, z in r] for r in R]
        v.by(fold(q, "hide", 0.010, out=(0.12, 0.02, 1.42), hard=True), w)
    v.by(line([(0.121, 0.030, 1.7015), (0.232, 0.030, 1.6735), (0.308, 0.030, 1.5565), (0.339, 0.032, 1.379)], 0.011, "brass", 0.003, (0.4, 0, 1)), w)
    v.by(fold([[(0.128, -0.066, 1.655), (0.070, -0.098, 1.652)], [(0.030, -0.166, 1.480), (-0.022, -0.170, 1.460)], [(-0.090, -0.146, 1.300), (-0.128, -0.120, 1.270)], [(-0.150, -0.050, 1.180), (-0.152, -0.010, 1.140)]], "hide", 0.008, 14, out=(0, 0.05, 1.4)), v.torso)
    v.by(fold([[(0.128, 0.130, 1.655), (0.070, 0.140, 1.652)], [(0.030, 0.158, 1.480), (-0.022, 0.158, 1.460)], [(-0.090, 0.140, 1.300), (-0.128, 0.118, 1.270)], [(-0.150, 0.050, 1.180), (-0.152, 0.010, 1.140)]], "hide", 0.008, 14, out=(0, 0.0, 1.4)), v.torso)
    v.by(strut((0.062, -0.146, 1.548), (0.064, -0.160, 1.550), [(0, 0.028, 0.028), (0.6, 0.028, 0.028), (1, 0.020, 0.020)], "brass", (0.5, 0, 0.86), 0.5, 2, 0.002), v.torso)


def scarf(v):
    """Folded flat and crossed at the throat like a stock; one long end is thrown over the right shoulder and falls down the back."""
    N = lambda p: {"chest": 0.6, "neck": 0.4}
    for i, (z, r, h) in enumerate(((1.652, 1.10, 0.052), (1.684, 0.98, 0.044))):
        pts = lambda k, dz: [(math.sin(a) * 0.088 * k, 0.018 - math.cos(a) * 0.092 * k, z + dz + 0.030 * (1 - math.cos(a)) / 2) for a in [TAU * j / 12 + 0.26 * i for j in range(13)]]
        v.by(fold([pts(r * 1.02, h * 0.5), pts(r * 1.12, 0.0), pts(r * 1.04, -h * 0.5)], "teal", 0.008, out=(0, 0.018, z), hard=True), N)
    v.by(fold([[(-0.036, -0.100, 1.668), (0.0, -0.116, 1.676), (0.034, -0.102, 1.668)], [(-0.050, -0.142, 1.600), (-0.008, -0.162, 1.596), (0.034, -0.148, 1.606)], [(-0.044, -0.160, 1.520), (-0.012, -0.176, 1.500), (0.022, -0.166, 1.528)], [(-0.030, -0.164, 1.446), (-0.014, -0.174, 1.420), (0.006, -0.168, 1.450)]], "teal", 0.007, 8, out=(0, 0.05, 1.55)), v.torso)
    v.by(fold([[(-0.092, 0.010, 1.690), (-0.098, 0.050, 1.695), (-0.084, 0.092, 1.690)], [(-0.128, 0.110, 1.640), (-0.098, 0.150, 1.640), (-0.058, 0.158, 1.640)], [(-0.146, 0.160, 1.440), (-0.104, 0.186, 1.440), (-0.062, 0.176, 1.440)], [(-0.150, 0.172, 1.200), (-0.108, 0.206, 1.195), (-0.070, 0.184, 1.205)], [(-0.164, 0.214, 0.960), (-0.122, 0.236, 0.920), (-0.090, 0.212, 0.965)]], "teal", 0.007, 18, out=(-0.05, 0, 1.4)), v.torso)


def lock_(v, pts, w, t, n=12):
    """One big lock, like a carved leaf: round over its back with one hard keel, wide in the middle and drawn out to a point."""
    P = [v.C + V(p) * v.h for p in pts]
    c0 = v.C + V((0, 0.04, 0.08)) * v.h
    rows, m = [], len(P)
    for i, p in enumerate(P):
        d = (P[min(i + 1, m - 1)] - P[max(i - 1, 0)]).normalized()
        o = p - c0
        o = (o - d * o.dot(d)).normalized()
        s = d.cross(o)
        k = np.interp(i / (m - 1), (0, 0.30, 0.58, 0.82, 1), (0.62, 1.08, 0.86, 0.38, 0.01))
        a, b = w * v.h * k, t * v.h * max(k, 0.15)
        rows.append([tuple(p - s * a - o * b * 0.35), tuple(p - s * a * 0.55 + o * b * 0.62), tuple(p + s * a * 0.12 + o * b * 1.22), tuple(p + s * a * 0.72 + o * b * 0.40), tuple(p + s * a - o * b * 0.40), tuple(p - o * b * 0.8)])
    return solid(rows, "hair", n, bevel=0, crease=12)


def hair_(v):
    A, B = HEX("#4e2414"), HEX("#94502c")
    hl = hairline((-0.45, 0.235), (-0.33, 0.225), (-0.24, 0.175), (-0.17, 0.09), (-0.12, 0.02), (-0.09, -0.10), (-0.02, -0.11), (0.05, -0.10), (0.12, -0.33), wave=0.010, seed=2)
    v.hair(cap(((0, 0.045, 0.130), (0.350, 0.402, 0.356)), ((0, 0.24, -0.06), (0.24, 0.16, 0.20))), hl, (-0.44, -0.46, -0.44), (0.44, 0.56, 0.56), "#4e2414", "#7c4022", pole=(0.10, -0.30, 0.36), axis=(0, -0.6, 0.8), n=13, seed=4, depth=0.012, floor=-0.35, tris=2400, rise=0.10)
    L = [  # (points, width, thickness): front to back, right to left. No two are alike
        # over the brow: a strong sweep from his right to his left
        ([(-0.215, -0.235, 0.225), (-0.215, -0.265, 0.360), (-0.130, -0.130, 0.480), (0.000, 0.080, 0.510), (0.090, 0.260, 0.440)], 0.085, 0.050),
        ([(-0.120, -0.300, 0.250), (-0.110, -0.340, 0.390), (0.000, -0.215, 0.520), (0.140, 0.020, 0.530), (0.240, 0.250, 0.430)], 0.105, 0.060),
        ([(-0.010, -0.315, 0.250), (0.030, -0.355, 0.375), (0.145, -0.235, 0.485), (0.265, -0.020, 0.465), (0.345, 0.190, 0.330)], 0.100, 0.055),
        ([(0.100, -0.300, 0.245), (0.160, -0.325, 0.330), (0.265, -0.195, 0.390), (0.350, -0.010, 0.345), (0.385, 0.160, 0.200)], 0.080, 0.045),
        # the one that falls loose
        ([(0.035, -0.310, 0.275), (0.120, -0.390, 0.310), (0.200, -0.380, 0.220), (0.222, -0.330, 0.110)], 0.036, 0.024),
        # two that will not lie with the rest
        ([(0.060, 0.000, 0.500), (0.000, 0.090, 0.560), (-0.090, 0.200, 0.555), (-0.180, 0.290, 0.500)], 0.052, 0.030),
        ([(-0.200, -0.250, 0.270), (-0.262, -0.262, 0.290), (-0.310, -0.215, 0.225), (-0.322, -0.170, 0.130)], 0.046, 0.024),
        # crown and back
        ([(-0.255, -0.080, 0.330), (-0.260, 0.060, 0.440), (-0.190, 0.260, 0.400), (-0.120, 0.420, 0.230), (-0.110, 0.445, 0.060)], 0.115, 0.050),
        ([(-0.060, 0.060, 0.480), (-0.020, 0.250, 0.445), (0.010, 0.400, 0.300), (0.030, 0.460, 0.110), (0.020, 0.440, -0.060)], 0.125, 0.050),
        ([(0.170, 0.080, 0.430), (0.240, 0.250, 0.340), (0.240, 0.360, 0.180), (0.190, 0.405, 0.000), (0.150, 0.385, -0.140)], 0.115, 0.048),
        ([(-0.300, 0.120, 0.260), (-0.290, 0.250, 0.180), (-0.225, 0.340, 0.040), (-0.170, 0.360, -0.110), (-0.140, 0.340, -0.220)], 0.100, 0.044),
        ([(0.310, 0.090, 0.200), (0.300, 0.230, 0.110), (0.250, 0.310, -0.010), (0.190, 0.340, -0.130), (0.160, 0.320, -0.230)], 0.090, 0.042),
        ([(-0.060, 0.370, 0.080), (-0.070, 0.415, -0.030), (-0.060, 0.390, -0.150), (-0.030, 0.340, -0.270)], 0.110, 0.040),
        ([(0.070, 0.380, 0.040), (0.080, 0.405, -0.070), (0.080, 0.375, -0.180), (0.060, 0.330, -0.290)], 0.095, 0.038),
    ]
    for s in (1, -1):  # close at the sides, combed back over the ear in two sweeps
        L += [([(s * 0.265, -0.195, 0.180), (s * 0.325, -0.080, 0.220), (s * 0.362, 0.060, 0.185), (s * 0.340, 0.200, 0.120)], 0.076, 0.030),
              ([(s * 0.285, -0.170, 0.085), (s * 0.322, -0.080, 0.125), (s * 0.345, 0.020, 0.115), (s * 0.335, 0.130, 0.060)], 0.058, 0.022)]
    rnd = random.Random(5)
    for pts, w, t in L:
        o = lock_(v, pts, w, t)
        p = points(o)
        k = np.clip(0.20 + 0.5 * (p[:, 2] - (v.C.z - 0.1 * v.h)) / (0.6 * v.h) + rnd.uniform(-0.12, 0.18), 0, 1)
        tone(o, A + (B - A) * k[:, None])
        v.still.append(weigh(o, v.order, {"head": 1.0}))


def staff(v):
    """A slim lamp staff: ash wood, brass at both ends, a crescent to lift lanterns by, and in it a small clear flame."""
    H, E = v.at("handR"), v.at("foreR")
    d = (H - E).normalized()
    back = V((-0.90, 0.10, 0.42)); back = (back - d * back.dot(d)).normalized()
    c = H + d * 0.082 * v.hs - back * 0.030 + V((0, -0.012, 0))
    x, y = c.x, c.y
    at = lambda z: (x, y, z)
    o = []
    o.append(strut(at(0.02), at(1.98), [(0, 0.013, 0.013), (0.5, 0.0145, 0.0145), (1, 0.012, 0.012)], "wood", corner=0.42, n=8, bevel=0.002))
    for a, b, r in ((0.0, 0.16, 0.017), (0.86, 0.885, 0.018), (1.22, 1.245, 0.018), (1.86, 2.02, 0.020)):
        o.append(strut(at(a), at(b), [(0, r * (0.35 if a == 0 else 0.9), r * (0.35 if a == 0 else 0.9)), (0.2, r, r), (0.9, r, r), (1, r * 0.86, r * 0.86)], "brass", corner=0.42, n=5, bevel=0.002))
    # the crook: one blade of brass that rises, bends forward and carries the lamp under its point
    f = V((-0.42, -0.91, 0)).normalized()
    n = f.cross(V((0, 0, 1)))
    P = [V((x, y, 0)) + f * a_ + V((0, 0, b_)) for a_, b_ in ((0, 1.98), (-0.020, 2.14), (-0.012, 2.34), (0.050, 2.485), (0.155, 2.540), (0.255, 2.500), (0.315, 2.400))]
    rows = []
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        w, u = (0.013, 0.020, 0.027, 0.033, 0.029, 0.019, 0.002)[i], d.cross(n)
        t = 0.010 * (1 if i < 5 else 0.5)
        rows.append([tuple(p - u * w), tuple(p + n * t), tuple(p + u * w), tuple(p - n * t)])
    o.append(solid(rows, "brass", 26, bevel=0.0015))
    # the lamp: a long six-sided crystal held by a roof, a foot and four slender ribs
    c = V((x, y, 0)) + f * 0.170
    q = lambda z: (c.x, c.y, z)
    o.append(strut(q(2.520), q(2.340), [(0, 0.005, 0.005), (0.42, 0.005, 0.005), (0.45, 0.018, 0.018), (0.72, 0.040, 0.040), (0.90, 0.072, 0.072), (1, 0.070, 0.070)], "brass", corner=0.55, n=8, bevel=0.0015))
    o.append(strut(q(2.342), q(2.055), [(0, 0.046, 0.046), (0.30, 0.056, 0.056), (0.75, 0.038, 0.038), (1, 0.022, 0.022)], "flame", corner=0.55, n=8, bevel=0))
    o.append(strut(q(2.070), q(1.965), [(0, 0.044, 0.044), (0.15, 0.046, 0.046), (0.45, 0.022, 0.022), (1, 0.003, 0.003)], "brass", corner=0.55, n=6, bevel=0.0015))
    for i in range(4):
        r = V((math.cos(TAU * i / 4 + 0.4), math.sin(TAU * i / 4 + 0.4), 0))
        g_ = [V(q(z)) + r * k for z, k in ((2.345, 0.066), (2.26, 0.068), (2.15, 0.054), (2.062, 0.040))]
        s_ = r.cross(V((0, 0, 1))) * 0.0045
        o.append(solid([[tuple(p - s_), tuple(p + r * 0.007), tuple(p + s_), tuple(p - r * 0.004)] for p in g_], "brass", 8, bevel=0))
    v.by(o, "handR")


def corin():
    v = Human("corin", Z, 0.258, FACE, "ruddy", shoulder=(0.205, 1.585), hip=1.03, leg=(0.092, 0.108), arm=(0.315, 0.285), spread=20, hand=0.96, head_y=-0.030, brow=(0.140, -0.350, 0.085))
    v.iris = ("#1c2418", "#4e6a44", "#8aa868")
    v.head(paint=stubble("#7a4028", 0.52), tris=9000)
    v.brows("#4e2414", "#7a4022", thick=0.84, arch=0.006, z=-0.018, x0=0.054, x1=0.228, tilt=0.030, cocked=0.0, shag=0.7)
    hair_(v)
    for f in (legs, coat, arms_, mantle, scarf, staff):
        f(v)
    return v


def paints_():
    deep = "#241c30"
    down = (0.35, 1.25, 0.55)
    pigment("coat", "#4d6259", "#7c9484", "#c2cdb4", deep, 0.92, down=down, worn=0.28)
    pigment("lining", "#7a4f3a", "#a87454", "#d8ac84", deep, 0.90, down=down, worn=0.28)
    pigment("hide", "#6e4630", "#9c6a48", "#dcae80", deep, 0.78, down=down, worn=0.5)
    pigment("trouser", "#4c464e", "#6e6670", "#968e94", deep, 0.94, down=down, worn=0.28)
    pigment("boot", "#4a3630", "#74564a", "#b88e70", deep, 0.70)
    pigment("sole", "#2e2628", "#443a3a", "#6a5a54", deep, 0.9)
    pigment("teal", "#3f6664", "#668e88", "#a4bfb4", deep, 0.92, worn=0.3)
    pigment("piping", "#b79a6c", "#e0c48e", "#f0dcae", deep, 0.7)
    pigment("brass", "#a8793a", "#e0b464", "#ffe4a4", deep, 0.42, 0.55)
    pigment("wood", "#80583a", "#a87c54", "#d0a87c", deep, 0.75)
    glowing("flame", "#ffb040", "#ffe0a0")
    brushed("skin", low=(0.76, 0.62, 0.62), high=(1.15, 1.13, 1.08), scale=17, stroke=0.18, a=0.34, b=0.78, soft=0.09)
    brushed("hair", low=(0.55, 0.42, 0.50), high=(1.40, 1.32, 1.10), scale=12, stroke=0.3)


def groups(v, rest=True):
    """Everything as objects, with the eyes open the way the game holds them at rest."""
    body = group("body", v.still)
    parts = [body] + [group(n, obs) for n, obs in v.apart.items() if obs]
    return parts


if __name__ == "__main__":
    flag = lambda k, d=None: next((a.split("=", 1)[1] for a in sys.argv if a.startswith(f"--{k}=")), d)
    reset()
    basics()
    paints_()
    v = corin()
    if "--bake" in sys.argv:
        kit.OUT = flag("out", os.path.join(ROOT, "art", "study"))  # not to public/: it is a study until Noah has chosen
        v.finish(2048, emissive=True)
        sys.exit()
    parts = groups(v)
    print(sum(len(p.vertices) - 2 for o in parts for p in o.data.polygons), "tris")
    mode = "black" if "--black" in sys.argv else "paint" if "--paint" in sys.argv else "clay"
    if mode == "paint":
        from warden_scrapjaw import show_paint
        show_paint()
    studio.set_up(mode)
    if "--head" in sys.argv:
        studio.views(flag("sheet"), [(0, 4), (38, 6), (90, 3), (15, 42)], tall=0.52, mid=1.80, w=520, h=560, spp=8)
    elif "--big" in sys.argv:
        studio.views(flag("sheet"), [(-28, 14), (30, 47)], tall=2.95, mid=1.36, w=720, h=960, spp=6)
    else:
        studio.views(flag("sheet"), [(0, 8), (38, 14), (90, 5), (180, 14), (25, 47)], tall=2.95, mid=1.36)
