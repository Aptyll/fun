"""Barnaby: an old pedlar tortoise with his whole shop on his shell.

Friendly characters stay clear of the enemies' hot pink. Sage skin and a teal scarf stand out against the orange world,
and the lantern above his shell is the thing to look at once it burns.
He faces -Y with his feet on z = 0 and comes apart into rigid parts, each modelled around its own joint:
JOINTS below is repeated in src/folk/barnaby.ts, so change both.
"""
from kit import *
from enemies import aim, ball, fuse, leaf, spike

JOINTS = {"body": (0, 0, 0), "head": (0, -0.26, 1.02), "lids": (0, -0.26, 1.02), "arm": (-0.34, -0.10, 0.98), "lantern": (0.30, 0.02, 1.96)}


def mats():
    paint("skin", dark="#4e6644", mid="#7c9660", light="#a4b67c", edge="#ccd69c", cavity="#263a30", wear=0.3, wear_r=0.02,
          bump=0.22, ao_dist=0.18, scale=3.2, rough=0.72)
    paint("belly", dark="#a88850", mid="#d0b47a", light="#ecd8a6", edge="#fbf0cc", cavity="#7c5a40", wear=0.4, wear_r=0.015,
          bump=0.12, ao_dist=0.12, scale=2.5, rough=0.65)
    paint("shell", dark="#7a4a30", mid="#b0743f", light="#e0a85c", edge="#ffdf9c", cavity="#40242a", top="#8fa04a", wear=0.7, wear_r=0.018,
          bump=0.3, ao_dist=0.12, scale=3.4, rough=0.5, island=0.35)
    paint("seam", dark="#4a3030", mid="#5e3e36", light="#7a5242", cavity="#2c1c22", wear=0.1, bump=0.2, ao_dist=0.12, scale=3, rough=0.85)
    paint("horn", dark="#b89a6a", mid="#dcc391", light="#f8e8c0", edge="#fff8e0", cavity="#6a4c3c", wear=0.4, wear_r=0.01, bump=0.1, ao_dist=0.08, scale=4, rough=0.5)
    paint("scarf", dark="#12545e", mid="#1d7f88", light="#4cb0ae", edge="#9cdcd2", cavity="#143c4c", wear=0.35, wear_r=0.015,
          bump=0.2, ao_dist=0.12, scale=3, streak=(1.5, 1.5, 0.3), rough=0.85)
    paint("cloth", dark="#a88e6a", mid="#cdb68c", light="#e8d6ae", edge="#f8ecce", cavity="#7a5a50", wear=0.3, wear_r=0.015,
          bump=0.2, ao_dist=0.15, scale=3, rough=0.9)
    paint("red", dark="#93362c", mid="#cc5640", light="#f08a62", edge="#ffd2ae", cavity="#4c1e28", wear=0.4, wear_r=0.015,
          bump=0.2, ao_dist=0.15, scale=3, rough=0.85)
    paint("leather", dark="#6e4430", mid="#9c6844", light="#cc9664", edge="#f0c898", cavity="#38222a", wear=0.7, wear_r=0.012, bump=0.2, ao_dist=0.1, scale=4, rough=0.65)
    paint("wood", dark="#7d5746", mid="#b08660", light="#dcb68a", edge="#f6dcb2", cavity="#4a2c34", wear=0.5, wear_r=0.012,
          bump=0.4, ao_dist=0.12, scale=4, streak=(1.8, 1.8, 0.3), rough=0.85)
    paint("brass", dark="#9a6a2c", mid="#dca044", light="#ffd37a", edge="#fff0be", cavity="#50282c", wear=0.8, wear_r=0.01,
          bump=0.1, ao_dist=0.1, scale=4, rough=0.4, metal=0.8)
    paint("iron", dark="#4c5268", mid="#787f98", light="#a6aec4", edge="#dfe4ee", cavity="#2a2638", wear=0.8, wear_r=0.012,
          bump=0.15, ao_dist=0.12, scale=4, rough=0.45, metal=0.7)
    paint("white", dark="#dcd6d2", mid="#f6f2ea", light="#ffffff", edge="#ffffff", cavity="#8c8088", wear=0.2, wear_r=0.01, bump=0.12, ao_dist=0.05, scale=5, rough=0.8)
    paint("pupil", dark="#2c1c1c", mid="#3a2622", light="#4a322a", cavity="#201418", wear=0, bump=0, rough=0.15)
    paint("glass", dark="#ffb347", mid="#ffc56a", light="#ffe0a0", emit="#ff9a34", bump=0, wear=0, rough=0.4)


def melt(parts, voxel, smooth):
    """Fused skin with a third of the triangles: he is about 80 pixels tall in play."""
    ob = fuse(parts, voxel, smooth)
    ob.modifiers.new("d", "DECIMATE").ratio = 0.34
    return apply(ob)


SHELL_C, SHELL_AX = Vector((0, 0.17, 0.80)), Vector((0, 1, 0.50)).normalized()
SHELL_R = Vector((0.50, 0.58, 0.42))  # half width, half length, depth


def on_shell(tilt, turn, lift=0.0):
    """Point and normal on the dome; `tilt` from its crown and `turn` around it, in degrees. Turn 90 is towards the head."""
    a, b = math.radians(tilt), math.radians(turn)
    n = Vector((math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)))
    q = Matrix((Vector((1, 0, 0)), SHELL_AX.cross(Vector((1, 0, 0))), SHELL_AX)).transposed()
    at = Vector((n.x * SHELL_R.x, n.y * SHELL_R.y, n.z * SHELL_R.z))
    nn = Vector((n.x / SHELL_R.x, n.y / SHELL_R.y, n.z / SHELL_R.z)).normalized()
    return SHELL_C + q @ (at + nn * lift), q @ nn


def torso():
    p = []
    skin = [ball((0, 0.02, 0.74), (0.35, 0.30, 0.44), "skin"), tube([(0, 0.40, 0.44), (0, 0.56, 0.30), (0.02, 0.66, 0.24)], [0.10, 0.06, 0.02], "skin", 10)]
    for s in (-1, 1):
        skin += [tube([(s * 0.19, 0.02, 0.46), (s * 0.22, 0.0, 0.24), (s * 0.22, -0.02, 0.07)], [0.17, 0.145, 0.15], "skin", 14),
                 ball((s * 0.225, -0.10, 0.075), (0.145, 0.18, 0.085), "skin"), ball((s * 0.30, -0.08, 0.96), 0.14, "skin")]
    p.append(melt(skin, 0.024, 6))
    for s in (-1, 1):
        for a in (-34, 0, 34):
            d = Vector((math.sin(math.radians(a)) , -math.cos(math.radians(a)), 0))
            o = Vector((s * 0.225, -0.115, 0.045)) + d * 0.135
            p.append(ball(o, (0.042, 0.05, 0.036), "horn", (0, 0, a), 10))
    # belly plates
    for k, (z, w) in enumerate(((0.42, 0.24), (0.585, 0.285), (0.755, 0.29), (0.92, 0.25))):
        y = -0.215 - 0.075 * math.sin(math.pi * (k + 0.7) / 4)
        for s in (-1, 1):
            p.append(xf(ball((0, 0, 0), (w * 0.56, 0.080, 0.100), "belly", (0, 0, s * 20), 14), (s * w * 0.49, y + 0.03, z), (-9 + k * 7, 0, 0)))
    # shell: a dark dome under raised plates, with a rolled rim
    q = SHELL_AX.to_track_quat("Z", "X").to_matrix().to_4x4()
    dome = lathe([(math.sin(math.radians(a)), math.cos(math.radians(a))) for a in range(98, 0, -8)] + [(0.01, 1)], "seam", 32)
    m = Matrix((Vector((1, 0, 0)), SHELL_AX.cross(Vector((1, 0, 0))), SHELL_AX)).transposed().to_4x4()
    dome.data.transform(Matrix.Translation(SHELL_C) @ m @ Matrix.Diagonal((SHELL_R.x, SHELL_R.y, SHELL_R.z, 1)))
    p.append(dome)
    for tilt, n, r, off in ((0, 1, 0.215, 0), (40, 6, 0.205, 30), (72, 12, 0.150, 15)):
        for k in range(n):
            at, d = on_shell(tilt, off + 360 * k / n, -0.012)
            spin = 0 if tilt == 0 else off + 360 * k / n
            plate = group("plate", [cyl(r, 0.052, "shell", 6, 0.016, 2, r2=r * 0.72), cyl(r * 0.52, 0.018, "shell", 6, 0.007, 1, r2=r * 0.42, loc=(0, 0, 0.050))])
            up = d.cross(Vector((1, 0, 0)) if abs(d.x) < 0.9 else Vector((0, 0, 1))).normalized()
            out = (at - SHELL_C - SHELL_AX * (at - SHELL_C).dot(SHELL_AX))
            if out.length > 0.05:
                up = (out - d * out.dot(d)).normalized()
            side = up.cross(d)
            fr = Matrix((side, up, d)).transposed().to_4x4()
            plate.data.transform(Matrix.Translation(at) @ fr)
            p.append(plate)
    for k in range(22):  # rim plates
        at, d = on_shell(97, 360 * (k + 0.5) / 22, 0.015)
        o = ball((0, 0, 0), (0.088, 0.055, 0.050), "shell", sides=12)
        t = SHELL_AX.cross(d).normalized()
        o.data.transform(Matrix.Translation(at) @ Matrix((t, d, SHELL_AX)).transposed().to_4x4())
        p.append(o)
    # scarf wound round the neck, one end down the front
    ring = [Vector((0.225 * math.cos(a), -0.20 + 0.17 * math.sin(a), 1.075 + 0.075 * math.sin(a) + 0.012 * math.sin(a * 3))) for a in [TAU * k / 12 for k in range(13)]]
    p.append(tube(ring, 0.074, "scarf", 12, ridges=6, ridge=0.10, twist=0.5))
    p.append(tube([(0.12, -0.36, 1.02), (0.15, -0.42, 0.88), (0.145, -0.43, 0.70), (0.16, -0.42, 0.56)], [0.055, 0.066, 0.07, 0.078], "scarf", 12, ridges=6, ridge=0.10))
    for k in range(5):
        p.append(tube([(0.115 + k * 0.023, -0.42, 0.555), (0.112 + k * 0.025, -0.425, 0.49)], [0.015, 0.009], "scarf", 6))
    # satchel on a strap
    p.append(tube([(0.32, -0.20, 1.06), (0.12, -0.385, 0.86), (-0.14, -0.375, 0.62), (-0.35, -0.14, 0.50)], 0.022, "leather", 6))
    p.append(xf(box((0.13, 0.24, 0.20), "leather", 0.03, 3, 0.92), (-0.42, -0.06, 0.32), (0, -6, 6)))
    p.append(xf(box((0.15, 0.255, 0.10), "leather", 0.03, 3, 0.95), (-0.425, -0.06, 0.44), (0, -6, 6)))
    p.append(xf(box((0.02, 0.05, 0.05), "brass", 0.008), (-0.51, -0.06, 0.43), (0, -6, 6)))
    # left arm holding a crooked stick
    grip = Vector((0.52, -0.40, 0.92))
    p.append(melt([tube([(0.30, -0.08, 0.96), (0.47, -0.12, 0.80), (0.53, -0.28, 0.82), grip], [0.115, 0.095, 0.085, 0.09], "skin", 12), ball(grip, (0.095, 0.085, 0.10), "skin"),
                   ball(grip + Vector((-0.045, -0.06, 0.045)), 0.045, "skin")], 0.02, 4))
    p.append(tube([(0.54, -0.42, 0.0), (0.52, -0.40, 0.5), (0.53, -0.41, 0.95), (0.50, -0.40, 1.34), (0.55, -0.42, 1.50), (0.65, -0.44, 1.50), (0.67, -0.44, 1.40)],
                  [0.030, 0.034, 0.036, 0.042, 0.046, 0.044, 0.05], "wood", 10, wobble=0.25, subdiv=5))
    p.append(cyl(0.042, 0.07, "brass", 10, 0.008, loc=(0.54, -0.42, 0)))
    p.append(tube([(0.50, -0.40, 1.27), (0.545, -0.42, 1.275), (0.53, -0.36, 1.29), (0.49, -0.38, 1.30), (0.50, -0.445, 1.29), (0.58, -0.47, 1.20)], 0.016, "red", 6))
    # his shop: a frame on the shell with bedrolls, a crate, a kettle and rolled maps
    top, up = on_shell(42, 90)  # near the neck end of the shell
    p.append(xf(cyl(0.105, 0.84, "red", 18, 0.03), (-0.42, 0.20, 1.40), (0, 90, 0)))
    p.append(xf(cyl(0.085, 0.70, "cloth", 18, 0.03), (-0.35, 0.10, 1.525), (0, 90, 0)))
    for x in (-0.26, 0.24):
        p.append(xf(arc(0.100, 0.124, 0, 0.05, 0, 360, "leather", 18, 0.006, 0.006), (x, 0.20, 1.40), (0, 90, 0)))
        p.append(xf(arc(0.080, 0.104, 0, 0.05, 0, 360, "leather", 18, 0.006, 0.006), (x, 0.10, 1.525), (0, 90, 0)))
    for s, col in ((-1, "cloth"), (1, "scarf")):  # spiral ends of the rolls
        p.append(aim(arc(0.045, 0.062, 0, 0.012, 0, 360, "leather", 14, 0, 0), (s * 0.425, 0.20, 1.40), (s, 0, 0)))
    p.append(xf(box((0.40, 0.26, 0.20), "wood", 0.018), (0.0, 0.38, 1.34), (-24, 0, 4)))
    for x in (-0.14, 0.14):
        p.append(xf(box((0.045, 0.275, 0.215), "leather", 0.008), (x, 0.38, 1.336), (-24, 0, 4)))
    for x, y, tilt, L, c in ((-0.13, 0.40, -8, 0.42, "cloth"), (-0.06, 0.45, 6, 0.36, "cloth"), (-0.17, 0.47, -16, 0.34, "horn")):
        p.append(xf(cyl(0.034, L, c, 12, 0.006), (x, y, 1.46), (-16, tilt, 0)))
        p.append(xf(arc(0.033, 0.043, 0, 0.035, 0, 360, "red", 12, 0.003, 0.003), (x + 0.12 * math.sin(math.radians(tilt)), y + 0.035, 1.46 + 0.14), (-16, tilt, 0)))
    k0 = Vector((-0.47, 0.34, 1.13))  # kettle swinging off the side
    p.append(xf(lathe([(0.02, -0.10), (0.09, -0.10), (0.115, -0.03), (0.10, 0.05), (0.05, 0.085), (0.02, 0.09)], "iron", 18, 0.006), k0))
    p.append(ball(k0 + Vector((0, 0, 0.105)), 0.02, "brass", sides=10))
    p.append(tube([k0 + Vector((-0.08, -0.03, 0.0)), k0 + Vector((-0.15, -0.05, 0.03)), k0 + Vector((-0.175, -0.06, 0.09))], [0.028, 0.02, 0.016], "iron", 8))
    p.append(tube([k0 + Vector((0.0, -0.09, 0.05)), k0 + Vector((0, -0.05, 0.17)), k0 + Vector((0, 0.05, 0.17)), k0 + Vector((0, 0.09, 0.05))], 0.011, "brass", 6))
    # lantern bracket, curling over from the back of the frame
    hook = Vector(JOINTS["lantern"])
    p.append(tube([(0.17, 0.34, 1.36), (0.18, 0.38, 1.75), (0.20, 0.32, 2.05), (0.27, 0.13, 2.11), hook + Vector((0, 0, 0.04))], [0.026, 0.022, 0.020, 0.018, 0.012], "iron", 8, subdiv=6))
    p.append(cyl(0.036, 0.06, "brass", 10, 0.008, loc=(0.18, 0.375, 1.62)))
    # a few leaves caught along the way
    rnd = random.Random(5)
    for tilt, turn in ((30, 200), (52, 330), (58, 160), (20, 300)):
        at, d = on_shell(tilt, turn, 0.055)
        lf = leaf(0.13, 0.085, "red", 0.15)
        p.append(aim(lf, at, d.cross(Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0.3))), rnd.uniform(0, 360)))
    return p


EYE = Vector((0.098, -0.525, 1.375))


def head():
    c = Vector((0, -0.50, 1.33))
    p = [melt([tube([(0, -0.18, 0.98), (0, -0.36, 1.12), c + Vector((0, 0.03, -0.03))], [0.135, 0.115, 0.13], "skin", 14),
               ball(c, (0.185, 0.205, 0.160), "skin"), ball(c + Vector((0, -0.165, -0.045)), (0.128, 0.115, 0.095), "skin"),
               ball(c + Vector((0, -0.05, -0.085)), (0.150, 0.165, 0.080), "skin")]
              + [ball(c + Vector((s * 0.105, -0.06, 0.035)), 0.088, "skin") for s in (-1, 1)], 0.017, 5)]
    skin = p[0]
    # beak and a gentle smile
    p.append(ball(c + Vector((0, -0.245, -0.040)), (0.092, 0.055, 0.034), "horn", (24, 0, 0), 18))
    for s in (-1, 1):
        p.append(ball(c + Vector((s * 0.022, -0.279, 0.006)), (0.006, 0.006, 0.005), "pupil", sides=8))
        line = []
        for k in range(9):  # laid on the finished skin, or the cheek swallows it halfway
            t = k / 8
            want = c + Vector((s * 0.155 * math.sin(t * 1.35), -0.283 + 0.165 * t ** 1.6, -0.074 - 0.006 * math.sin(t * math.pi) + 0.046 * t ** 2.2))
            _, at, n, _ = skin.closest_point_on_mesh(want)
            line.append(at + n * 0.002 if k > 2 else want)
        p.append(tube(line, [0.008] * 3 + [0.009] * 4 + [0.007, 0.004], "pupil", 6))
        e = Vector((s * EYE.x, EYE.y - 0.072, EYE.z))
        d = Vector((s * 0.38, -1, 0.14)).normalized()
        p.append(ball(e, (0.060, 0.050, 0.064), "white", (0, 0, s * 18), 18))
        p.append(aim(ball((0, 0, 0), (0.033, 0.036, 0.014), "pupil", sides=14), e + d * 0.045, d))
        p.append(ball(e + d * 0.060 + Vector((-0.012, 0, 0.015)), 0.008, "white", sides=8))
        # spectacles
        g = e + d * 0.070
        p.append(aim(arc(0.068, 0.084, -0.008, 0.012, 0, 360, "brass", 24, 0.004, 0.004), g, d))
        p.append(tube([g + Vector((s * 0.074, 0.012, 0.01)), g + Vector((s * 0.105, 0.12, 0.02)), c + Vector((s * 0.172, 0.05, 0.05))], 0.009, "brass", 6))
        # bushy brows
        for k in range(5):
            o = e + Vector((s * (-0.045 + 0.026 * k), -0.030 + 0.010 * k, 0.078 + 0.012 * math.sin(k * 0.8)))
            p.append(spike([o, o + Vector((s * 0.022, -0.030, 0.026)), o + Vector((s * 0.062, -0.030, 0.026 - 0.010 * k))], 0.024, "white", 7))
    p.append(tube([(-0.034, -0.672, 1.392), (0, -0.690, 1.404), (0.034, -0.672, 1.392)], 0.009, "brass", 6))
    # one soft tuft of white beard, well under the chin: loose points right below the mouth read as fangs in his portrait
    o = c + Vector((0, -0.150, -0.150))
    tuft = [ball(o + Vector((0, 0.012, 0.006)), (0.070, 0.050, 0.030), "white", sides=14)]
    for x, y, L, curl in ((-0.056, 0.004, 0.062, -0.016), (-0.036, -0.022, 0.092, -0.010), (-0.012, -0.034, 0.120, -0.008), (0.014, -0.032, 0.132, 0.016), (0.038, -0.020, 0.098, 0.014), (0.058, 0.006, 0.066, 0.018)):
        tuft.append(tube([o + Vector((x, y, 0.004)), o + Vector((x * 1.05, y - 0.018, -L * 0.45)), o + Vector((x * 0.75, y - 0.012, -L * 0.8)), o + Vector((x * 0.6 + curl, y + 0.004, -L))], [0.022, 0.021, 0.014, 0.005], "white", 9, subdiv=3))
    p.append(fuse(tuft, 0.0058, 2))
    p[-1].modifiers.new("d", "DECIMATE").ratio = 0.22
    apply(p[-1])
    return p


def lids():
    p = []
    for s in (-1, 1):
        p.append(ball((s * EYE.x, EYE.y - 0.074, EYE.z), (0.066, 0.058, 0.069), "skin", (0, 0, s * 18), 16))
        p.append(ball((s * (EYE.x + 0.004), EYE.y - 0.090, EYE.z - 0.018), (0.058, 0.046, 0.008), "seam", (0, 0, s * 18), 12))
    return p


def arm():
    """Free arm, bent forward with an open hand. It lifts from the shoulder to wave."""
    h = Vector((-0.54, -0.42, 0.80))
    parts = [tube([(-0.31, -0.08, 0.96), (-0.48, -0.10, 0.78), (-0.54, -0.26, 0.76), h], [0.115, 0.095, 0.082, 0.085], "skin", 12), ball(h + Vector((0, -0.05, 0.01)), (0.095, 0.10, 0.060), "skin")]
    p = [melt(parts + [ball(h + Vector((0.075, -0.05, 0.035)), 0.045, "skin")], 0.019, 4)]
    for x in (-0.055, 0.0, 0.055):
        p.append(ball(h + Vector((x, -0.145, 0.012)), (0.030, 0.040, 0.026), "horn", sides=10))
    p.append(aim(arc(0.085, 0.105, 0, 0.055, 0, 360, "leather", 16, 0.008, 0.006), (-0.541, -0.33, 0.779), (0, -1, 0.2)))
    return p


def lantern():
    o = Vector(JOINTS["lantern"])
    q = [tube([(0, 0, 0.03), (0, 0, -0.06)], 0.010, "brass", 6, subdiv=1), lathe([(0.02, -0.06), (0.05, -0.085), (0.13, -0.13), (0.135, -0.145), (0.02, -0.145)], "brass", 10, 0.006),
         cyl(0.082, 0.17, "glass", 10, 0.014, loc=(0, 0, -0.32)), lathe([(0.02, -0.365), (0.10, -0.365), (0.125, -0.345), (0.115, -0.315), (0.02, -0.31)], "brass", 10, 0.006)]
    for i in range(5):
        a = TAU * i / 5
        q.append(tube([(0.10 * math.cos(a), 0.10 * math.sin(a), -0.33), (0.112 * math.cos(a), 0.112 * math.sin(a), -0.24), (0.10 * math.cos(a), 0.10 * math.sin(a), -0.14)], 0.010, "iron", 6))
    return [xf(x, o) for x in q]


PARTS = {"body": torso, "head": head, "lids": lids, "arm": arm, "lantern": lantern}


def build(spread=True):
    reset()
    mats()
    out = []
    for i, (n, make) in enumerate(PARTS.items()):
        parts = make()
        for o in parts:
            o.data.transform(Matrix.Translation(-Vector(JOINTS[n])))
        out.append(group(n, parts, (i * 2.2 - 4, 0, 0) if spread else JOINTS[n]))
    return out


if __name__ == "__main__":
    draft, prev = args()
    if prev:
        objs = build(False)
        if "--blink" not in sys.argv:
            objs[2].hide_render = True
        a = math.radians(next((float(x.split("=")[1]) for x in sys.argv if x.startswith("--turn=")), 25))
        el = next((float(x.split("=")[1]) for x in sys.argv if x.startswith("--rise=")), 2.4)
        preview("barnaby", objs, prev, cam=(6 * math.sin(a), -6 * math.cos(a), 1.0 + el), look=(0, 0, 1.02), fov=24, res=(800, 800), spp=12)
    else:
        bake("barnaby", build(), 1024, spp=8, emissive=True, draft=draft)
