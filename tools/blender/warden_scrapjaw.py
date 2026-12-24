"""The Scrapjaw in the tall, sharp style: a poised salvage machine with a long shear for a right hand and its mortar slung over its back like a sword.

Usage: warden_scrapjaw.py --sheet=FILE [--black] [--paint] [--pose=NAME]
It faces -Y, feet on z = 0; +x is its own left.
"""
from planes import *
from brushwork import *
import studio

RIG = dict(
    body=(None, (0, 0.02, 1.52)), chest=("body", (0, 0.03, 1.80)), head=("chest", (0, 0.0, 2.36)),
    arm_l=("chest", (0.330, 0.02, 2.20)), hand_l=("arm_l", (0.440, 0.055, 1.785)), arm_r=("chest", (-0.330, 0.02, 2.20)), hand_r=("arm_r", (-0.440, 0.055, 1.785)),
    jaw=("hand_r", (-0.485, -0.095, 1.375)), mortar=("chest", (0.02, 0.215, 1.95)),
    shell_l=("chest", (0.15, 0.17, 2.20)), shell_r=("chest", (-0.15, 0.17, 2.20)), tail_l=("chest", (0.10, 0.20, 2.12)), tail_r=("chest", (-0.10, 0.20, 2.12)),
    leg_l=("body", (0.135, 0.02, 1.47)), shin_l=("leg_l", (0.185, -0.085, 0.965)), leg_r=("body", (-0.135, 0.02, 1.47)), shin_r=("leg_r", (-0.185, -0.085, 0.965)))
J = {k: V(at) for k, (_, at) in RIG.items()}
PARTS = {}


def on(bone, *parts):
    for p in parts:
        for o in p if isinstance(p, (list, tuple)) else [p]:
            PARTS.setdefault(bone, []).append(o)


def two(bone, *parts):
    """Made for the left, and mirrored for the right."""
    L = [o for p in parts for o in (p if isinstance(p, (list, tuple)) else [p])]
    on(bone + "_l", L)
    on(bone + "_r", flip(L))


def half(bone, *parts):
    """Left half and its mirror image on one bone."""
    L = [o for p in parts for o in (p if isinstance(p, (list, tuple)) else [p])]
    on(bone, L, flip(L))


def ring8(z, w, f, b, y=0.0, c=0.5):
    """An eight-cornered section: half width, how far it reaches forward and back."""
    return [(-w * c, y - f, z), (w * c, y - f, z), (w, y - f * 0.35, z), (w, y + b * 0.35, z), (w * c, y + b, z), (-w * c, y + b, z), (-w, y + b * 0.35, z), (-w, y - f * 0.35, z)]


def trunk():
    # hips: a narrow wedge
    on("body", solid([ring8(1.40, 0.055, 0.05, 0.05, 0.02), ring8(1.47, 0.115, 0.075, 0.085, 0.02), ring8(1.56, 0.105, 0.080, 0.085, 0.02), ring8(1.61, 0.070, 0.060, 0.060, 0.025)], "iron", 8))
    for i, z in enumerate((1.615, 1.665, 1.715, 1.765)):  # the column of the waist
        r = 0.068 + 0.004 * i
        on("body" if i < 2 else "chest", solid([ring8(z, r * 0.9, r * 0.8, r * 0.9, 0.03), ring8(z + 0.010, r, r * 0.95, r, 0.03), ring8(z + 0.030, r, r * 0.95, r, 0.03), ring8(z + 0.040, r * 0.9, r * 0.8, r * 0.9, 0.03)], "iron", 3, bevel=0.003))
    half("body", strut((0.060, -0.035, 1.56), (0.085, -0.045, 1.86), [(0, 0.010, 0.010), (0.5, 0.013, 0.013), (1, 0.010, 0.010)], "steel"))
    # belly: three narrow blades folded over each other, pointing down
    for i, (z, w) in enumerate(((1.845, 0.092), (1.762, 0.080), (1.680, 0.070))):
        half("chest" if i < 2 else "body", fold([[(0.003, -0.118 + 0.008 * i, z + 0.050), (w * 0.55, -0.108 + 0.008 * i, z + 0.056), (w * 1.05, -0.050, z + 0.066)], [(0.003, -0.128 + 0.008 * i, z - 0.045), (w * 0.52, -0.114 + 0.008 * i, z - 0.010), (w * 0.98, -0.052, z + 0.012)]], "slate", 0.009, 3))
    # the long centre plate and one blade on each hip
    half("body", fold([[(0.002, -0.080, 1.625), (0.052, -0.066, 1.632), (0.082, -0.030, 1.640)], [(0.002, -0.112, 1.50), (0.056, -0.090, 1.51), (0.090, -0.044, 1.53)], [(0.002, -0.140, 1.30), (0.034, -0.126, 1.32), (0.052, -0.098, 1.36)], [(0.002, -0.150, 1.10), (0.004, -0.148, 1.13), (0.006, -0.144, 1.18)]], "shell", 0.009, 10))
    half("body", fold([[(0.086, -0.066, 1.600), (0.135, -0.010, 1.622), (0.105, 0.080, 1.610)], [(0.128, -0.078, 1.46), (0.188, 0.000, 1.47), (0.150, 0.098, 1.45)], [(0.158, -0.066, 1.25), (0.214, 0.020, 1.24), (0.176, 0.104, 1.20)], [(0.196, 0.018, 1.06), (0.216, 0.042, 1.035), (0.198, 0.066, 1.00)]], "shell", 0.010, 10, out=(0, 0, 1.4)))
    # chest: frame, then two breast plates that meet in a keel
    on("chest", solid([ring8(1.80, 0.085, 0.085, 0.090, 0.03), ring8(1.92, 0.150, 0.130, 0.120, 0.02), ring8(2.10, 0.225, 0.150, 0.140, 0.02), ring8(2.22, 0.230, 0.120, 0.130, 0.03), ring8(2.31, 0.120, 0.080, 0.090, 0.03)], "iron", 10))
    half("chest", fold([[(0.010, -0.112, 2.325), (0.100, -0.108, 2.345), (0.175, -0.040, 2.335)], [(0.010, -0.196, 2.235), (0.150, -0.176, 2.262), (0.275, -0.050, 2.250)], [(0.010, -0.236, 2.105), (0.150, -0.196, 2.085), (0.268, -0.052, 2.090)]], "shell", 0.013, 8, out=(0, 0, 2.1)))
    half("chest", fold([[(0.010, -0.212, 2.120), (0.135, -0.176, 2.100), (0.250, -0.045, 2.105)], [(0.010, -0.196, 2.000), (0.098, -0.158, 1.980), (0.190, -0.048, 1.960)], [(0.008, -0.150, 1.840), (0.034, -0.138, 1.850), (0.106, -0.046, 1.870)]], "bone", 0.011, 8, out=(0, 0, 2)))
    on("chest", line([(0, -0.1900, 2.230), (0, -0.2240, 2.110)], 0.013, "glow", 0.004))
    # flank plates under the arm
    half("chest", fold([[(0.236, -0.058, 2.13), (0.262, 0.030, 2.13), (0.210, 0.130, 2.13)], [(0.196, -0.052, 1.99), (0.218, 0.030, 1.99), (0.170, 0.125, 1.99)], [(0.118, -0.040, 1.84), (0.132, 0.030, 1.83), (0.100, 0.100, 1.85)]], "bone", 0.009, 6, out=(0, 0, 2)))
    # collar: high at the back, open in front, so the head sits deep and calm
    half("chest", fold([[(0.040, -0.106, 2.300), (0.125, -0.070, 2.318), (0.150, 0.040, 2.325), (0.085, 0.130, 2.325), (0.002, 0.150, 2.325)], [(0.052, -0.120, 2.330), (0.130, -0.080, 2.375), (0.148, 0.040, 2.420), (0.085, 0.142, 2.445), (0.002, 0.165, 2.455)]], "bone", 0.010, 3, out=(0, 0.02, 2.36)))
    # back plate between the blades
    half("chest", fold([[(0.002, 0.172, 2.315), (0.11, 0.150, 2.32), (0.20, 0.09, 2.30)], [(0.002, 0.196, 2.12), (0.15, 0.165, 2.12), (0.245, 0.09, 2.12)], [(0.002, 0.175, 1.93), (0.09, 0.150, 1.92), (0.16, 0.09, 1.92)], [(0.002, 0.135, 1.80), (0.03, 0.128, 1.80), (0.09, 0.09, 1.82)]], "bone", 0.010, 8, out=(0, 0, 2)))


def head():
    # neck
    on("head", strut((0, 0.03, 2.27), (0, 0.0, 2.44), [(0, 0.045, 0.050), (0.5, 0.040, 0.044), (1, 0.046, 0.050)], "iron"))
    for i in range(3):
        on("head", solid([ring8(2.335 + 0.026 * i, 0.052, 0.050, 0.055, 0.022 - 0.006 * i), ring8(2.349 + 0.026 * i, 0.052, 0.050, 0.055, 0.020 - 0.006 * i)], "steel", 1, bevel=0.003))
    # skull: narrow, long to the back
    on("head", solid([ring8(2.375, 0.030, 0.075, 0.050, -0.020), ring8(2.44, 0.066, 0.110, 0.085, -0.010), ring8(2.53, 0.080, 0.118, 0.120, 0.0), ring8(2.61, 0.066, 0.090, 0.120, 0.015), ring8(2.655, 0.030, 0.050, 0.080, 0.035)], "iron", 9))
    # crown: a brow that overhangs the slit, then flat facets back to the nape
    half("head", fold([[(0.002, -0.172, 2.541), (0.050, -0.146, 2.556), (0.100, -0.058, 2.580)], [(0.002, -0.150, 2.612), (0.048, -0.124, 2.616), (0.096, -0.040, 2.622)], [(0.002, -0.070, 2.664), (0.040, -0.060, 2.660), (0.084, 0.012, 2.640)], [(0.002, 0.070, 2.672), (0.036, 0.074, 2.660), (0.080, 0.088, 2.612)], [(0.002, 0.140, 2.615), (0.034, 0.130, 2.600), (0.074, 0.112, 2.560)], [(0.002, 0.138, 2.500), (0.030, 0.128, 2.490), (0.066, 0.104, 2.470)]], "shell", 0.011, out=(0, 0, 2.5), hard=True))
    half("head", fold([[(0.002, -0.156, 2.606), (0.036, -0.134, 2.612), (0.052, -0.116, 2.612)], [(0.002, -0.072, 2.671), (0.040, -0.062, 2.668), (0.066, -0.020, 2.656)], [(0.002, 0.070, 2.679), (0.036, 0.074, 2.668), (0.062, 0.082, 2.642)], [(0.002, 0.144, 2.622), (0.020, 0.140, 2.612), (0.030, 0.136, 2.604)]], "bone", 0.008, out=(0, 0, 2.5), hard=True))
    # crest: a low keel that lies along the helmet and runs out over the nape
    q = lambda y, lo, hi, w: [(-w, y, lo), (0, y - 0.004, lo - 0.006), (w, y, lo), (w * 0.5, y, hi - 0.004), (0, y, hi), (-w * 0.5, y, hi - 0.004)]
    on("head", solid([q(-0.176, 2.546, 2.558, 0.005), q(-0.130, 2.612, 2.640, 0.012), q(-0.030, 2.650, 2.682, 0.015), q(0.080, 2.650, 2.686, 0.015), q(0.165, 2.620, 2.652, 0.014), q(0.245, 2.610, 2.622, 0.002)], "steel", 14))
    # face: brow, nose, cheekbone and jaw as four clear planes under the slit
    half("head", fold([[(0.002, -0.162, 2.524), (0.026, -0.150, 2.520), (0.074, -0.108, 2.532), (0.096, -0.050, 2.552)], [(0.002, -0.190, 2.468), (0.018, -0.170, 2.468), (0.078, -0.112, 2.488), (0.098, -0.046, 2.500)], [(0.002, -0.176, 2.436), (0.022, -0.156, 2.434), (0.062, -0.094, 2.430), (0.086, -0.034, 2.440)], [(0.002, -0.166, 2.386), (0.022, -0.148, 2.384), (0.042, -0.092, 2.378), (0.056, -0.026, 2.392)], [(0.002, -0.140, 2.352), (0.014, -0.130, 2.352), (0.026, -0.086, 2.356), (0.034, -0.040, 2.366)]], "bone", 0.010, out=(0, 0, 2.47), hard=True))
    # cheek blades run back from the slit past the ear
    half("head", fold([[(0.096, -0.062, 2.574), (0.112, 0.020, 2.590), (0.092, 0.128, 2.606)], [(0.100, -0.060, 2.500), (0.116, 0.020, 2.505), (0.094, 0.116, 2.520)], [(0.078, -0.044, 2.412), (0.090, 0.010, 2.425), (0.082, 0.056, 2.450)]], "shell", 0.009, out=(0, 0, 2.5), hard=True))
    # the slit: one level line of light round the front
    half("head", line([(0.0, -0.1700, 2.5300), (0.050, -0.1440, 2.5370), (0.099, -0.062, 2.557)], 0.021, "glow", 0.005, (0, -1, 0.45)))


def barrel():
    """The mortar, one long line across the back from the right hip to above the left shoulder. It slides out along itself."""
    a, b = V((-0.105, 0.300, 1.36)), V((0.215, 0.225, 2.74))
    f = (0, 1, 0)
    on("mortar", strut(a, b, [(0.0, 0.020, 0.018), (0.04, 0.040, 0.034), (0.36, 0.048, 0.042), (0.62, 0.036, 0.032), (0.78, 0.031, 0.029), (1.0, 0.029, 0.027)], "iron", f, 0.42, 30))
    on("mortar", fold(local(a, b, [[(-0.052, 0.012, 0.05), (0, 0.062, 0.03), (0.052, 0.012, 0.05)], [(-0.064, 0.016, 0.22), (0, 0.074, 0.22), (0.064, 0.016, 0.22)], [(-0.050, 0.020, 0.50), (0, 0.060, 0.52), (0.050, 0.020, 0.50)], [(-0.034, 0.030, 0.80), (0, 0.048, 0.86), (0.034, 0.030, 0.80)]], f), "shell", 0.010, 12, out=a.lerp(b, 0.4)))
    o, x, y, z, L = frame(a, b, f)
    # muzzle: two slim sleeves with a gap of light between them, cut at a slant
    on("mortar", strut(b - z * 0.250, b - z * 0.120, [(0, 0.034, 0.032), (0.12, 0.042, 0.039), (0.9, 0.040, 0.037), (1, 0.036, 0.034)], "shell", f, 0.42, 4))
    on("mortar", strut(b - z * 0.120, b - z * 0.106, [(0, 0.031, 0.029), (1, 0.031, 0.029)], "glow", f, 0.42, 1, bevel=0))
    q = local(b - z * 0.106, b, [[(c * w - 0.0, d * w, t - s_ * d * 0.22) for c, d in ((-0.42, 1), (0.42, 1), (1, 0.42), (1, -0.42), (0.42, -1), (-0.42, -1), (-1, -0.42), (-1, 0.42))] for t, w, s_ in ((0, 0.036, 0), (0.10, 0.041, 0), (0.70, 0.038, 0.6), (1.10, 0.036, 1.0), (1.08, 0.025, 1.0), (0.55, 0.022, 0))], f)
    on("mortar", solid(q, "steel", 10, bevel=0.002))
    for s in (-1, 1):
        on("mortar", line([o + x * s * 0.0445 + y * 0.002 + z * L * t for t in (0.36, 0.44, 0.52)], 0.009, "glow", 0.004, x * s))
    # the two clasps that hold it
    for t in (0.46, 0.66):
        c = o + z * L * t
        on("chest", strut(c - y * 0.10, c + y * 0.030, [(0, 0.030, 0.026), (0.6, 0.050, 0.030), (1, 0.052, 0.026)], "steel", z))


def blades():
    """Two long plates on each side of the back, folded together like closed shears. They open when it braces to fire."""
    two("shell", fold([[(0.105, 0.165, 2.330), (0.185, 0.150, 2.335), (0.235, 0.085, 2.300)], [(0.092, 0.240, 2.14), (0.190, 0.222, 2.12), (0.246, 0.130, 2.12)], [(0.066, 0.292, 1.78), (0.150, 0.272, 1.76), (0.196, 0.180, 1.80)], [(0.080, 0.308, 1.36), (0.146, 0.292, 1.34), (0.186, 0.218, 1.42)], [(0.146, 0.288, 0.92), (0.156, 0.282, 0.93), (0.164, 0.266, 0.97)]], "shell", 0.012, 18, out=(0, 0, 1.8)),
        line([(0.1885, 0.2280, 2.06), (0.1480, 0.2780, 1.76), (0.1430, 0.2980, 1.40)], 0.010, "glow", 0.004, (0.2, 1, 0)))
    two("tail", fold([[(0.045, 0.175, 2.20), (0.105, 0.185, 2.20), (0.150, 0.150, 2.18)], [(0.034, 0.222, 1.90), (0.090, 0.216, 1.88), (0.140, 0.165, 1.90)], [(0.030, 0.240, 1.50), (0.084, 0.230, 1.48), (0.126, 0.180, 1.52)], [(0.072, 0.232, 1.10), (0.080, 0.228, 1.10), (0.090, 0.214, 1.14)]], "bone", 0.010, 12, out=(0, 0, 1.8)))


def shoulders():
    s = J["arm_l"]
    two("arm", disc(s, (1, 0, 0.15), 0.068, 0.050, "iron"))
    # one great plate with a ridge from the neck to its point, a second under it
    top = [[(0.114, -0.080, 2.335), (0.139, -0.026, 2.408), (0.139, 0.050, 2.412), (0.114, 0.108, 2.345)],
           [(0.279, -0.128, 2.330), (0.319, -0.036, 2.452), (0.319, 0.058, 2.455), (0.279, 0.142, 2.338)],
           [(0.394, -0.116, 2.190), (0.486, -0.020, 2.320), (0.486, 0.046, 2.322), (0.398, 0.132, 2.198)],
           [(0.510, 0.004, 1.965), (0.536, 0.010, 1.975), (0.536, 0.022, 1.975), (0.512, 0.030, 1.967)]]
    two("arm", fold(top, "shell", 0.014, out=(0.224, 0.01, 2.05), hard=True))
    mix = lambda a, b, t: tuple(V(a).lerp(V(b), t) + V((0, 0, 0.007)))
    cap = [[mix(r[0], r[1], u), mix(r[1], r[1], 0), mix(r[2], r[2], 0), mix(r[3], r[2], u)] for r, u in zip(top[:3], (0.35, 0.30, 0.55))]
    cap.append([tuple(V(top[2][i]).lerp(V(top[3][i]), 0.34) + V((0.008, 0, 0.004))) for i in (1, 1, 2, 2)])
    two("arm", fold(cap, "bone", 0.008, out=(0.224, 0.01, 2.05), hard=True))
    two("arm", line([(0.164, 0.0115, 2.4275), (0.319, 0.011, 2.4640)], 0.010, "glow", 0.0035, (0, 0, 1)))
    for i in range(2):  # two narrower ones slide out from under it
        d = V((0.034 * i - 0.030, 0.004 * i, -0.115 * i + 0.010))
        w = 1 - 0.14 * i
        q = [[(0.360, -0.112, 2.170), (0.452, -0.030, 2.250), (0.452, 0.064, 2.250), (0.362, 0.132, 2.175)], [(0.408, -0.106, 2.035), (0.500, -0.022, 2.085), (0.500, 0.060, 2.085), (0.410, 0.128, 2.040)], [(0.482, 0.004, 1.905), (0.520, 0.014, 1.915), (0.520, 0.034, 1.915), (0.484, 0.046, 1.907)]]
        two("arm", fold([[(x + d.x, 0.018 + (y - 0.018) * w + d.y, z + d.z) for x, y, z in r] for r in q], "bone" if i == 0 else "shell", 0.011, out=(0.25, 0.01, 1.95), hard=True))


def arms():
    s, e = J["arm_l"], J["hand_l"]
    w = V((0.485, -0.095, 1.375))
    side = V((1, 0.1, 0.2))
    two("arm", strut(s, e, [(0.0, 0.040, 0.042), (0.3, 0.046, 0.050), (0.75, 0.034, 0.038), (1, 0.036, 0.040)], "iron", side))
    two("hand", disc(e, side, 0.050, 0.052, "steel"))
    two("hand", strut(e, w, [(0.0, 0.034, 0.036), (0.25, 0.042, 0.040), (0.8, 0.028, 0.028), (1.0, 0.030, 0.026)], "iron", side))
    # vambrace: a ridge on the outside, its rear point standing past the elbow
    two("hand", fold(local(e, w, wide([[(-0.012, 0.050, -0.30), (0.004, 0.062, -0.34), (0.018, 0.050, -0.28)], [(-0.052, 0.044, 0.02), (0.004, 0.078, -0.02), (0.056, 0.040, 0.02)], [(-0.062, 0.026, 0.34), (0.004, 0.074, 0.34), (0.060, 0.022, 0.34)], [(-0.042, 0.022, 0.92), (0.002, 0.050, 0.98), (0.040, 0.020, 0.90)]], 1.24), side), "slate", 0.010, 12, out=e.lerp(w, 0.5)))
    two("hand", fold(local(e, w, wide([[(-0.036, 0.034, 0.16), (0.0, 0.060, 0.12), (0.036, 0.034, 0.16)], [(-0.040, 0.026, 0.5), (0.0, 0.054, 0.52), (0.040, 0.026, 0.5)], [(-0.022, 0.026, 0.92), (0.0, 0.040, 0.96), (0.022, 0.026, 0.92)]], 1.24), side * -1), "bone", 0.009, 8, out=e.lerp(w, 0.5)))
    # left hand: long, exact, at rest
    o, x, y, z, L = frame(e, w, side)
    on("hand_l", strut(w, w + z * 0.105, [(0, 0.022, 0.024), (0.5, 0.020, 0.044), (1, 0.018, 0.042)], "iron", x))
    on("hand_l", fold([[tuple(w + y * 0.024 + x * q + z * 0.005) for q in (-0.030, 0.0, 0.030)], [tuple(w + y * (0.028 if q == 0 else 0.018) + x * q * 1.3 + z * 0.10) for q in (-0.030, 0.0, 0.030)]], "bone", 0.007, 2, out=w))
    for i, q in enumerate((-0.033, -0.011, 0.011, 0.033)):
        p = [w + x * q + z * 0.10, w + x * q * 1.15 + z * (0.155 + 0.006 * (i in (1, 2))) - y * 0.004, w + x * q * 1.10 + z * (0.200 + 0.010 * (i in (1, 2))) - y * 0.022, w + x * q * 1.0 + z * (0.236 + 0.014 * (i in (1, 2))) - y * 0.050]
        for k, (a, b) in enumerate(zip(p, p[1:])):
            r = 0.0105 - 0.0018 * k
            on("hand_l", strut(a, b + (b - a) * (0.06 if k < 2 else 0.10), [(0, r, r), (0.8, r * 0.95, r * 0.95), (1, r * (0.8 if k < 2 else 0.25), r * (0.8 if k < 2 else 0.3))], "iron" if k else "steel", y, bevel=0.002, n=3))
    for a, b, r in ((w - x * 0.028 + z * 0.02, w - x * 0.066 + z * 0.078 - y * 0.016, 0.013), (w - x * 0.066 + z * 0.078 - y * 0.016, w - x * 0.068 + z * 0.142 - y * 0.038, 0.011)):
        on("hand_l", strut(a, b, [(0, r, r), (0.8, r * 0.9, r * 0.9), (1, r * 0.4, r * 0.4)], "iron", y, bevel=0.002, n=3))


def shear():
    """The jaw: two long blades on one pin where the right hand would be. Shut they are one sword."""
    e, w = J["hand_r"], J["jaw"]
    d = (w - e).normalized()
    side = V((-1, 0.1, 0.2))
    o, x, y, z, L = frame(w, w + d, side)  # x: across the blades, towards front or back; y: outwards
    fwd = x if x.y < 0 else -x
    pin = w + z * 0.02
    on("hand_r", disc(pin, y, 0.062, 0.044, "steel"))
    at = lambda f, t, h: tuple(pin + fwd * f * 1.25 + z * t + y * h * 1.1)

    def blade(s, bone, near):
        """s = 1 the front blade with a straight cutting edge, -1 the back one with the long curve."""
        H = 1.04 if s > 0 else 0.86
        inner, spine = 0.014 * s, lambda t: s * np.interp(t, (-0.09, 0.0, 0.10, 0.35, 0.75, 1.0), (0.040, 0.076, 0.088, 0.080, 0.052, 0.018) if s > 0 else (0.030, 0.066, 0.100, 0.114, 0.074, 0.020))
        rows = []
        for t in (-0.09, 0.02, 0.12, 0.35, 0.75, 1.0):
            q, k = spine(t), max(0.10, 1 - max(0, t) ** 2.2)
            r = q * 0.62
            rows.append([at(inner, t * H, 0.002 * k), at(r, t * H, 0.017 * k), at(q, t * H, 0.007 * k), at(q, t * H, -0.007 * k), at(r, t * H, -0.017 * k), at(inner, t * H, -0.002 * k)])
        on(bone, solid(rows, "steel", 20, bevel=0.0025))
        # a lacquered back over the first half
        rows = []
        for t in (-0.10, 0.03, 0.14, 0.34, 0.60):
            q = spine(t) * (1.12 - 0.05 * t) + s * 0.005
            k = 1 if t < 0.5 else 0.45
            rows.append([at(q * 0.55, t * H, 0.026 * k), at(q, t * H, 0.017 * k), at(q * 1.04, t * H, 0), at(q, t * H, -0.017 * k), at(q * 0.55, t * H, -0.026 * k)])
        on(bone, fold(rows, near, 0.008, 12, out=pin + z * 0.3))
    blade(1, "jaw", "slate")
    blade(-1, "hand_r", "slate")
    for h in (1, -1):  # light along both cutting edges, facing each other
        on("jaw", line([V(at(0.020, t, 0.006 * h)) for t in (0.12, 0.40, 0.66)], 0.007, "glow", 0.004, y * h))
        on("hand_r", line([V(at(-0.020, t, 0.006 * h)) for t in (0.12, 0.34, 0.56)], 0.007, "glow", 0.004, y * h))


def wide(rows, k):
    """The same plate, `k` times as broad and deep about its bone."""
    return [[(x * k, y * k, t) for x, y, t in r] for r in rows]


def legs():
    h, k = J["leg_l"], J["shin_l"]
    a = V((0.205, 0.085, 0.335))
    two("leg", disc(h, (1, 0, 0), 0.070, 0.060, "iron"))
    two("leg", strut(h, k, [(0.0, 0.050, 0.056), (0.25, 0.056, 0.066), (0.8, 0.036, 0.042), (1.0, 0.038, 0.040)], "iron"))
    two("leg", fold(local(h, k, [[(-0.064, 0.044, 0.02), (0.006, 0.100, -0.02), (0.084, 0.030, 0.04)], [(-0.080, 0.046, 0.26), (0.008, 0.118, 0.26), (0.104, 0.026, 0.26)], [(-0.062, 0.040, 0.62), (0.005, 0.092, 0.64), (0.076, 0.024, 0.60)], [(-0.022, 0.044, 0.90), (0.002, 0.062, 0.95), (0.030, 0.038, 0.88)]]), "slate", 0.011, 12, out=h.lerp(k, 0.5)))
    two("leg", fold(local(h, k, [[(-0.045, 0.040, 0.14), (0.0, 0.074, 0.12), (0.050, 0.036, 0.14)], [(-0.050, 0.034, 0.45), (0.0, 0.078, 0.46), (0.054, 0.030, 0.45)], [(-0.020, 0.036, 0.86), (0.0, 0.052, 0.90), (0.022, 0.034, 0.86)]], (0, 1, 0)), "bone", 0.009, 8, out=h.lerp(k, 0.5)))
    two("shin", disc(k, (1, 0, 0), 0.052, 0.056, "steel"))
    two("shin", strut(k, a, [(0.0, 0.034, 0.036), (0.22, 0.044, 0.050), (0.8, 0.026, 0.030), (1.0, 0.028, 0.032)], "iron"))
    # greave: starts in a sharp knee, falls in one straight line
    two("shin", fold(local(k, a, wide([[(-0.010, 0.066, -0.22), (0.000, 0.074, -0.24), (0.012, 0.066, -0.22)], [(-0.058, 0.048, -0.02), (0.000, 0.104, -0.03), (0.066, 0.044, -0.02)], [(-0.082, 0.026, 0.26), (0.002, 0.108, 0.26), (0.096, 0.016, 0.26)], [(-0.060, 0.018, 0.66), (0.001, 0.080, 0.66), (0.066, 0.012, 0.66)], [(-0.042, 0.022, 1.00), (0.000, 0.066, 1.12), (0.046, 0.020, 1.00)]], 1.22)), "shell", 0.011, 14, out=k.lerp(a, 0.5)))
    # calf: a blade whose point stands off behind
    two("shin", fold(local(k, a, wide([[(-0.040, 0.034, 0.10), (0.0, 0.068, 0.04), (0.044, 0.034, 0.10)], [(-0.066, 0.034, 0.36), (0.0, 0.112, 0.34), (0.074, 0.034, 0.36)], [(-0.044, 0.030, 0.72), (0.0, 0.092, 0.74), (0.048, 0.030, 0.72)], [(-0.004, 0.060, 1.02), (0.0, 0.066, 1.06), (0.004, 0.060, 1.02)]], 1.22), (0, 1, 0)), "bone", 0.009, 12, out=k.lerp(a, 0.5)))
    # foot: up on its toes, one long tapering bone and a split blade on the ground
    b = V((0.212, -0.060, 0.072))
    two("shin", disc(a, (1, 0, 0), 0.040, 0.044, "steel"))
    two("shin", strut(a, b, [(0, 0.026, 0.030), (0.3, 0.032, 0.034), (0.9, 0.030, 0.026), (1, 0.030, 0.024)], "iron"))
    two("shin", fold(local(a, b, [[(-0.036, 0.028, 0.02), (0, 0.062, -0.06), (0.040, 0.028, 0.02)], [(-0.052, 0.020, 0.4), (0, 0.066, 0.4), (0.056, 0.020, 0.4)], [(-0.046, 0.022, 0.92), (0, 0.052, 1.0), (0.050, 0.022, 0.92)]]), "slate", 0.010, 8, out=a.lerp(b, 0.5)))
    # sole: a long keel, split in front, with a heel that comes down behind
    for s in (-1, 1):
        x = b.x + s * 0.004
        q = [[(x, b.y + y0, 0.002), (x, b.y + y0, h), (x + s * w * 0.55, b.y + y0, h * 0.94), (x + s * w, b.y + y0, h * 0.40), (x + s * w, b.y + y0, 0.002)] for y0, w, h in ((0.070, 0.034, 0.052), (0.0, 0.052, 0.098), (-0.080, 0.050, 0.074), (-0.150, 0.036, 0.038))]
        q.append([(x + s * 0.016, b.y - 0.235, 0.0), (x + s * 0.016, b.y - 0.235, 0.006), (x + s * 0.018, b.y - 0.235, 0.006), (x + s * 0.021, b.y - 0.232, 0.004), (x + s * 0.021, b.y - 0.232, 0.0)])
        two("shin", solid(q, "steel", 10))
    two("shin", solid([[(b.x - 0.026, 0.015, 0.060), (b.x + 0.026, 0.015, 0.060), (b.x + 0.026, 0.0, 0.010), (b.x - 0.026, 0.0, 0.010)], [(b.x - 0.016, 0.085, 0.034), (b.x + 0.016, 0.085, 0.034), (b.x + 0.018, 0.085, 0.002), (b.x - 0.018, 0.085, 0.002)], [(b.x - 0.004, 0.150, 0.006), (b.x + 0.004, 0.150, 0.006), (b.x + 0.004, 0.150, 0.0), (b.x - 0.004, 0.150, 0.0)]], "steel", 5))


def build():
    PARTS.clear()
    for f in (trunk, head, barrel, blades, shoulders, arms, shear, legs):
        f()
    assert set(PARTS) == set(RIG), set(PARTS) ^ set(RIG)
    return {b: group(b, p) for b, p in PARTS.items()}


# ---- poses: joint -> turns round x, y, z in degrees, and a shift
POSES = {
    "rest": {},
    "stand": {"body": (0, 0, -16), "chest": (-2, 0, 10), "head": (4, 0, 18), "leg_l": (-10, -7, 6), "shin_l": (6, 0, 0), "leg_r": (10, 9, -14), "shin_r": (2, 0, 0), "arm_l": (6, -8, 4), "hand_l": (-18, 0, 0), "arm_r": (2, 20, 0), "hand_r": (-24, 0, 40), "jaw": (-10, 0, 0)},
    "fire": {"body": (10, 0, 0, 0, 0, -0.20), "chest": (12, 0, 0), "head": (-14, 0, 0), "leg_l": (-34, -14, 10), "shin_l": (46, 0, 0), "leg_r": (-10, 14, -12), "shin_r": (34, 0, 0), "arm_l": (-6, -26, 0), "hand_l": (-46, 0, 0), "arm_r": (10, 34, 0), "hand_r": (-20, 0, 0),
             "shell_l": (34, -20, 0), "shell_r": (34, 20, 0), "tail_l": (16, -9, 0), "tail_r": (16, 9, 0), "mortar": (0, 0, 0, 0.128, -0.030, 0.552)},
    "bite": {"body": (-6, 0, 26), "chest": (-8, 0, 16), "head": (8, 0, -34), "leg_l": (-26, -4, 0), "shin_l": (24, 0, 0), "leg_r": (20, 8, -10), "shin_r": (8, 0, 0), "arm_l": (-34, -22, 0), "hand_l": (-50, 0, 0), "arm_r": (28, 62, 0), "hand_r": (-88, 0, 10), "jaw": (-52, 0, 0)},
}


def pose(parts, name, ground=True):
    """Puts the parts where the pose wants them. The jaw turns on its own pin."""
    P, M = POSES[name], {}
    for b, (up, at) in RIG.items():
        x, y, z, *s = (*P.get(b, (0, 0, 0)), 0, 0, 0)[:6]
        R = Matrix.Rotation(math.radians(z), 4, "Z") @ Matrix.Rotation(math.radians(y), 4, "Y") @ Matrix.Rotation(math.radians(x), 4, "X")
        M[b] = (M[up] if up else Matrix()) @ Matrix.Translation(V(at) + V(s)) @ R @ Matrix.Translation(-V(at))
    for b, o in parts.items():
        o.matrix_world = M[b]
    bpy.context.view_layer.update()
    if ground:
        low = min((M[b] @ v.co).z for b in ("shin_l", "shin_r") for v in parts[b].data.vertices)
        for o in parts.values():
            o.matrix_world = Matrix.Translation((0, 0, -low)) @ o.matrix_world


def paints():
    deep = "#2a2236"
    down = (0.1, 2.0, 0.55)
    steel = "#8d97aa"
    pigment("shell", "#754030", "#a06148", "#d8ac8c", deep, 0.80, 0.0, worn=0.6, down=down, scale=4.0, chip=steel)
    pigment("bone", "#a2947e", "#d6c8ac", "#f0e4c8", deep, 0.86, worn=0.6, down=down, scale=4.0, chip=steel)
    pigment("slate", "#4f566a", "#7a859c", "#c2ccdc", deep, 0.62, 0.35, worn=0.8, down=down, scale=4.0)
    pigment("iron", "#3e4354", "#5e667c", "#98a2ba", "#1a1626", 0.66, 0.35, down=down, scale=5)
    pigment("steel", "#6c768a", "#a4b0c2", "#eef4fa", "#262238", 0.50, 0.45, worn=1.0, down=down, scale=5)
    glowing("glow", "#ff1f7c")


def show_paint():
    for mat in MATS.values():
        t = mat.node_tree
        d = t.nodes["BAKE_DIFF"]
        e = t.nodes["BAKE_EMIT"]
        if mat.name.startswith(("glow", "flame", "spark")):
            t.links.new(t.nodes["R_emit"].outputs[0], e.inputs[0])
            e.inputs[1].default_value = 2.2
            t.links.new(e.outputs[0], t.nodes["OUT"].inputs[0])
        else:
            t.links.new(t.nodes["R_color"].outputs[0], d.inputs["Color"])
            t.links.new(d.outputs[0], t.nodes["OUT"].inputs[0])


if __name__ == "__main__":
    flag = lambda k, d=None: next((a.split("=", 1)[1] for a in sys.argv if a.startswith(f"--{k}=")), d)
    reset()
    paints()
    parts = build()
    print(sum(len(p.vertices) - 2 for o in parts.values() for p in o.data.polygons), "tris")
    if "--bake" in sys.argv:  # to art/, not to public/: it is a study until Noah has chosen
        def settle(_):
            for b, (parent, at) in RIG.items():
                parts[b].data.transform(Matrix.Translation(-Vector(at)))
                parts[b].parent = parts[parent] if parent else None
                parts[b].location = Vector(at) - (Vector(RIG[parent][1]) if parent else Vector())
        kit.OUT = flag("out", os.path.join(ROOT, "art", "study"))
        os.makedirs(kit.OUT, exist_ok=True)
        bake("scrapjaw", list(parts.values()), 2048, spp=8, emissive=True, margin=0.003, draft="--draft" in sys.argv, settle=settle)
        sys.exit()
    pose(parts, flag("pose", "stand"))
    mode = "black" if "--black" in sys.argv else "paint" if "--paint" in sys.argv else "clay"
    if mode == "paint":
        show_paint()
    studio.set_up(mode)
    if "--head" in sys.argv:
        studio.views(flag("sheet"), [(0, 5), (40, 10), (90, 5), (15, 47)], tall=0.75, mid=2.42, w=480, h=480)
    elif "--big" in sys.argv:
        studio.views(flag("sheet"), [(-28, 14), (30, 47)], tall=3.0, mid=1.40, w=720, h=960, spp=6)
    else:
        studio.views(flag("sheet"), [(0, 8), (38, 14), (90, 5), (180, 14), (25, 47)], tall=3.15, mid=1.42)
