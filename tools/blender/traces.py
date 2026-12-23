"""What people left behind on the Amber Cliffs: a small house with supper on the table, a line of bundles before a shut gate,
a keeper's chair, and the things to read that lie among them. Placed by src/maps/autumn/traces.ts.

Everything stands on its origin. The house's origin is the middle of its front wall, at the ground.
"""
import random

from garden import courses
from kit import *


def plank(size, loc, rot=(0, 0, 0), mat="wood", bevel=0.018):
    return box(size, mat, bevel, 1, loc=loc, rot=rot)


# ------------------------------------------------------------------ the house
W, D, EAVE, RIDGE = 5.2, 3.3, 2.35, 4.35  # wide, deep, wall height, ridge height


def house():
    r, out = random.Random(3), []
    out += courses(W + 0.2, 0.3, -0.3, 0.55, 5, 0.42, y=0.0, mat="stone")  # footing all round
    for s in (-1, 1):
        out += [xf(o, (s * (W / 2 - 0.05), D / 2, 0), (0, 0, 90)) for o in courses(D, 0.3, -0.3, 0.55, 8 + s, 0.42, mat="stone")]
    # plastered walls, thick enough that door and window sit in a reveal
    door, win = (-1.25, 0.98, 1.95), (0.95, 1.15, 0.95)  # middle, width, height
    sill = 0.95
    a, b = door[0] - door[1] / 2, door[0] + door[1] / 2
    c, d = win[0] - win[1] / 2, win[0] + win[1] / 2
    L, top = -W / 2 + 0.05, EAVE - 0.13  # the roof's inside starts there
    for x0, x1, z0, z1 in ((L, a, 0.5, top), (a, b, door[2], top), (b, c, 0.5, top), (c, d, 0.5, sill), (c, d, sill + win[2], top), (d, -L, 0.5, top)):
        out.append(box((x1 - x0, 0.22, z1 - z0), "plaster", 0, loc=((x0 + x1) / 2, 0.02, z0)))
    for s in (-1, 1):
        out.append(box((0.22, D - 0.1, EAVE - 0.5), "plaster", 0, loc=(s * (W / 2 - 0.1), D / 2, 0.5)))
        out.append(prism([(-D / 2, 0), (D / 2, 0), (0, RIDGE - EAVE)], 0.2, "plaster", 0, loc=(s * (W / 2 - 0.1), D / 2, EAVE), rot=(0, 0, 90)))
    out.append(box((W - 0.2, 0.2, EAVE - 0.4), "plaster", 0, loc=(0, D, 0.4)))
    # the room, dark behind the glass and the open door
    out.append(box((W - 0.5, 0.05, EAVE), "dark", 0, loc=(0, 1.1, 0.05)))
    out.append(box((W - 0.5, 1.1, 0.06), "dark", 0, loc=(0, 0.6, 0.06)))
    # timber: corner posts, a rail, braces, frames
    for x in (-W / 2 + 0.02, W / 2 - 0.02):
        out.append(plank((0.24, 0.3, EAVE - 0.63), (x, 0.0, 0.5), (0, r.uniform(-1, 1), 0), bevel=0.03))
    out.append(plank((W + 0.16, 0.28, 0.15), (0, -0.02, EAVE - 0.33), (0, 0.4, 0), bevel=0.03))
    out.append(plank((0.18, 0.27, 1.55), (-0.2, -0.02, 0.55), (0, 1, 0)))
    out.append(plank((0.16, 0.26, 1.35), (2.12, -0.02, 0.66), (0, -26, 0)))
    for x in (a - 0.09, b + 0.09):
        out.append(plank((0.18, 0.32, door[2] + 0.05), (x, -0.03, 0.02), bevel=0.025))
    out.append(plank((door[1] + 0.5, 0.36, 0.2), (door[0], -0.04, door[2]), (0, -0.8, 0), bevel=0.03))
    out.append(chisel((1.35, 0.62, 0.2), "stone", 41, 0, bevel=0.035, nicks=8, loc=(door[0], -0.3, -0.06)))
    for x in (c - 0.06, d + 0.06):
        out.append(plank((0.13, 0.3, win[2] + 0.1), (x, -0.04, sill - 0.05)))
    out.append(plank((win[1] + 0.34, 0.3, 0.13), (win[0], -0.04, sill + win[2])))
    out.append(plank((win[1] + 0.44, 0.46, 0.1), (win[0], -0.1, sill - 0.1)))  # sill, deep enough for a candle
    out.append(plank((0.055, 0.07, win[2]), (win[0], 0.03, sill), bevel=0.01))
    out.append(plank((win[1], 0.07, 0.055), (win[0], 0.03, sill + win[2] * 0.52), bevel=0.01))
    out.append(box((win[1], 0.02, win[2]), "pane", 0, loc=(win[0], 0.07, sill)))
    # shutters folded back, one of them swinging
    for s, tilt in ((-1, 0), (1, 1)):
        for k in range(3):
            out.append(plank((0.17, 0.05, win[2] + 0.04), (win[0] + s * (win[1] / 2 + 0.24 + 0.18 * k), -0.16, sill - 0.02 - (0.05 if tilt else 0) * k), (0, s * tilt, 0), "shutter", 0.012))
        for z in (0.16, 0.7):
            out.append(plank((0.52, 0.04, 0.08), (win[0] + s * (win[1] / 2 + 0.42), -0.2, sill + z - (0.05 if tilt else 0)), (0, s * tilt, 0), "shutter", 0.01))
    # the door stands ajar: whoever left did not stop to shut it
    leaf = [plank((0.19, 0.07, door[2] - 0.06), (0.11 + 0.195 * k, 0, 0.03), mat="shutter", bevel=0.014) for k in range(5)]
    leaf += [plank((0.95, 0.05, 0.12), (0.5, -0.05, z), mat="shutter", bevel=0.012) for z in (0.35, 1.45)]
    leaf.append(lathe([(0.02, 0), (0.05, 0.02), (0.05, 0.05), (0.02, 0.07)], "iron", 8, loc=(0.84, -0.04, 0.95), rot=(90, 0, 0)))
    out += [xf(o, (a + 0.02, -0.08, 0), (0, 0, -68)) for o in leaf]
    # roof: courses of split shingles, a little swaybacked but sound: people lived here nine days ago
    slope = math.degrees(math.atan2(RIDGE - EAVE, D / 2))
    for s in (-1, 1):
        n, run = 9, math.hypot(D / 2 + 0.34, RIDGE - EAVE + 0.5)
        for row in range(n):
            t = (row + 0.5) / n  # 0 at the eave
            x = -W / 2 - 0.35 - r.uniform(0, 0.15)
            while x < W / 2 + 0.3:
                w = min(r.uniform(0.26, 0.5), W / 2 + 0.42 - x)
                sag = -0.05 * math.cos(x / W * math.pi)
                if w > 0.08:
                    y = D / 2 + s * (D / 2 + 0.34) * (1 - t)
                    z = EAVE - 0.38 + (RIDGE - EAVE + 0.42) * t + sag
                    out.append(box((w - 0.015, run / n * 1.65, 0.05), "shingle", 0.012, 1, loc=(x + w / 2, y, z + r.uniform(-0.01, 0.015)), rot=(-s * slope, r.uniform(-1.5, 1.5), r.uniform(-2, 2))))
                x += w
        out.append(prism([(-W / 2 - 0.3, 0), (W / 2 + 0.3, 0), (W / 2 + 0.3, 0.05), (-W / 2 - 0.3, 0.05)], run * 0.98, "dark", 0,
                         loc=(0, D / 2 + s * (D / 4 + 0.2), (EAVE + RIDGE) / 2 - 0.40), rot=(-s * slope, 0, 0)))
        for x in (-W / 2 - 0.34, W / 2 + 0.34):  # bargeboards
            out.append(plank((0.09, run * 1.02, 0.2), (x, D / 2 + s * (D / 4 + 0.22), (EAVE + RIDGE) / 2 - 0.24), (-s * slope, 0, 0)))
    for k in range(6):
        out.append(plank((1.02, 0.2, 0.1), (-W / 2 - 0.1 + 1.08 * k, D / 2, RIDGE - 0.02 - 0.05 * math.cos((k - 2.5) / 5 * math.pi)), (0, r.uniform(-2, 2), 0), "shingle", 0.03))
    # chimney
    out += courses(0.72, 0.72, 2.7, 5.0, 60, 0.36, x=1.5, y=D / 2 + 0.55, mat="stone", per=2)
    out.append(chisel((0.95, 0.95, 0.16), "stone", 61, 0, bevel=0.03, nicks=8, loc=(1.5, D / 2 + 0.55, 4.98)))
    for s in (-1, 1):
        out.append(cyl(0.13, 0.3, "clay", 10, 0.015, loc=(1.5 + s * 0.2, D / 2 + 0.55, 5.1), r2=0.1))
    # what a household keeps by its front wall
    out.append(cyl(0.36, 0.72, "wood", 12, 0.03, loc=(2.35, -0.5, 0), r2=0.33))
    out += [cyl(0.375, 0.05, "iron", 12, 0.008, loc=(2.35, -0.5, z)) for z in (0.12, 0.52)]
    out.append(cyl(0.29, 0.02, "water", 12, 0, loc=(2.35, -0.5, 0.715)))
    for k in range(9):  # firewood under the window
        row = 0 if k < 5 else 1
        out.append(cyl(0.095, 0.62, "bark", 7, 0.01, loc=(0.35 + 0.215 * (k - 5 * row) + 0.1 * row, -0.14, 0.1 + 0.18 * row), rot=(90, 0, 0)))
    out += boots(-2.42, -0.36)
    return out


def boots(x, y):
    """Four pairs in a row by the door, large to small."""
    out = []
    for k, s in enumerate((1.0, 0.88, 0.62, 0.5)):
        for q in (-1, 1):
            at = (x + 0.02 + 0.30 * k * 0.72 + q * 0.055 * s, y, 0)
            out.append(cyl(0.05 * s, 0.25 * s, "leather", 8, 0.01, loc=at, r2=0.056 * s))
            out.append(box((0.085 * s, 0.22 * s, 0.085 * s), "leather", 0.025 * s, loc=(at[0], at[1] - 0.06 * s, 0)))
    return out


# ------------------------------------------------------------------ supper
TOP = 0.74


def table():
    r, out = random.Random(9), []
    for k in range(4):
        out.append(plank((2.7, 0.235, 0.06), (r.uniform(-0.02, 0.02), -0.36 + 0.24 * k, TOP - 0.06), (0, 0, r.uniform(-0.6, 0.6))))
    for s in (-1, 1):
        out.append(plank((0.1, 0.92, 0.1), (s * 1.02, 0, TOP - 0.16)))
        for q in (-1, 1):
            out.append(plank((0.1, 0.1, TOP - 0.1), (s * 1.02, q * 0.32, 0), (q * 6, 0, 0)))
    out.append(plank((1.95, 0.07, 0.1), (0, 0, 0.26)))
    out.append(box((0.62, 1.12, 0.012), "cloth", 0.004, 1, loc=(0, 0, TOP - 0.002)))
    for q in (-1, 1):
        out.append(box((0.62, 0.012, 0.2), "cloth", 0.004, 1, loc=(0, q * 0.555, TOP - 0.19), rot=(q * 3, 0, 0)))
        for k in range(3):
            out.append(box((0.62, 0.014, 0.022), "cloth2", 0, loc=(0, q * 0.563, TOP - 0.17 + 0.05 * k), rot=(q * 3, 0, 0)))
    return out


def bench():
    return [plank((2.3, 0.3, 0.06), (0, 0, 0.4), (0, 0.4, 0))] + [plank((0.08, 0.28, 0.42), (s * 0.86, 0, 0), (0, s * 5, 0)) for s in (-1, 1)] + [plank((1.7, 0.05, 0.08), (0, 0, 0.2))]


def stool(h=0.46, w=0.18):
    out = [cyl(w, 0.055, "wood", 12, 0.015, loc=(0, 0, h - 0.05))]
    for k in range(3):
        a = k * TAU / 3 + 0.4
        out.append(cyl(0.026, h, "wood", 7, 0.005, loc=(w * 0.8 * math.cos(a), w * 0.8 * math.sin(a), 0), rot=(math.sin(a) * 9, -math.cos(a) * 9, 0)))
    return out


def bowl(x, y, full, s=1.0, mat="glaze"):
    out = [lathe([(0.05, 0), (0.06, 0.012), (0.125, 0.07), (0.135, 0.085), (0.12, 0.08), (0.045, 0.03)], mat, 14, loc=(x, y, TOP), scale=s)]
    if full:
        out.append(cyl(0.112 * s, 0.006, "soup", 14, 0, loc=(x, y, TOP + 0.062 * s)))
    return out


def spoon(x, y, a):
    return [xf(o, (x, y, TOP + 0.008), (0, 0, a)) for o in (box((0.015, 0.15, 0.01), "wood", 0.003, 1, loc=(0, 0, 0)), lathe([(0.004, 0), (0.024, 0.006), (0.02, 0.012), (0.003, 0.012)], "wood", 8, loc=(0, 0.09, 0), scale=(1, 1.4, 1)))]


def cup(x, y, s=1.0, mat="clay", z=TOP):
    return [lathe([(0.04, 0), (0.045, 0.01), (0.05, 0.1), (0.042, 0.1), (0.036, 0.02)], mat, 10, loc=(x, y, z), scale=s)]


SEATS = [(-0.92, -0.33), (0.02, -0.36), (0.88, -0.33), (-0.9, 0.33), (0.0, 0.36), (0.9, 0.32)]


def jug(x, y):
    return [lathe([(0.07, 0), (0.1, 0.05), (0.105, 0.14), (0.055, 0.22), (0.06, 0.27), (0.045, 0.27)], "clay", 14, loc=(x, y, TOP)),
            tube([(x + 0.09, y, TOP + 0.08), (x + 0.17, y, TOP + 0.15), (x + 0.06, y, TOP + 0.24)], 0.013, "clay", 6)]


def supper():
    """Six bowls filled and never touched. Leaves have begun to settle among them."""
    out, r = [], random.Random(17)
    for k, (x, y) in enumerate(SEATS):
        out += bowl(x, y, True, 0.82 if k == 2 else 1.0, "glaze" if k % 2 else "clay")
        out += spoon(x + 0.17, y - 0.02, r.uniform(-8, 8))
        out += cup(x + (0.2 if k % 3 == 0 else -0.19), y + (0.13 if y < 0 else -0.13), 0.8 if k == 2 else 1.0)
    out.append(lathe([(0.02, 0), (0.17, 0.02), (0.2, 0.08), (0.15, 0.15), (0.03, 0.18)], "bread", 14, loc=(0.42, 0.02, TOP + 0.02), scale=(1.15, 0.8, 1)))
    out.append(box((0.6, 0.34, 0.025), "wood", 0.01, 1, loc=(0.42, 0.02, TOP), rot=(0, 0, 4)))
    out += jug(-0.42, 0.02)
    out += candle(0.0, 0.0, TOP + 0.01, 0.09)
    for k in range(11):
        x, y = r.uniform(-1.2, 1.2), r.uniform(-0.42, 0.42)
        out.append(prism([(-0.07, 0), (-0.02, 0.04), (0.05, 0.035), (0.09, 0), (0.05, -0.035), (-0.02, -0.04)], 0.004, "leaf" if k % 3 else "leaf2", 0, loc=(x, y, TOP + 0.016 + 0.07 * (min(math.hypot(x - a, y - b) for a, b in SEATS) < 0.12)), rot=(90 + r.uniform(-14, 14), 0, r.uniform(0, 360)), seg=1))
    return out


def cleared():
    """The same table once they are home: bowls stacked, a heel of bread, a fresh candle."""
    out = []
    for k in range(6):
        out += [xf(o, (0, 0, 0.034 * k)) for o in bowl(0.9, 0.05, False, 1.0 if k < 5 else 0.82, "glaze" if k % 2 else "clay")]
    out += [o for k in range(5) for o in cup(0.52 + 0.11 * (k % 3), 0.28 - 0.12 * (k // 3))]
    out.append(box((0.6, 0.34, 0.025), "wood", 0.01, 1, loc=(-0.42, -0.02, TOP), rot=(0, 0, -7)))
    out.append(lathe([(0.02, 0), (0.12, 0.02), (0.14, 0.07), (0.1, 0.12), (0.03, 0.14)], "bread", 12, loc=(-0.54, -0.02, TOP + 0.02), scale=(0.7, 0.9, 1)))
    out += jug(-0.95, 0.2)
    out += lit_candle(0.0, 0.0, TOP + 0.01)
    return out


def dish(x, y, z):
    return [lathe([(0.075, 0), (0.09, 0.015), (0.075, 0.022), (0.03, 0.02), (0.034, 0.045), (0.028, 0.045)], "brass", 12, loc=(x, y, z)),
            tube([(x + 0.08, y, z + 0.012), (x + 0.125, y, z + 0.035), (x + 0.085, y, z + 0.04)], 0.008, "brass", 6)]


def candle(x, y, z, h):
    """Burned down: a stub in a pool of wax."""
    return dish(x, y, z) + [cyl(0.03, h, "wax", 9, 0.008, loc=(x, y, z + 0.02), r2=0.024), lathe([(0.055, 0), (0.05, 0.012), (0.02, 0.016)], "wax", 9, loc=(x, y, z + 0.018)), cyl(0.005, 0.025, "soot", 5, 0, loc=(x, y, z + 0.02 + h))]


def flame(x, y, z, s=1.0):
    return [lathe([(0.006, 0), (0.022, 0.02), (0.017, 0.055), (0.006, 0.09), (0.001, 0.11)], "flame", 7, loc=(x, y, z), scale=s)]


def lit_candle(x, y, z, h=0.2):
    return dish(x, y, z) + [cyl(0.027, h, "wax", 9, 0.006, loc=(x, y, z + 0.02))] + flame(x, y, z + 0.03 + h)


# ------------------------------------------------------------------ the line before the gate
def sack(seed=1, s=1.0, mat="sack"):
    """A bundle tied at the neck."""
    r = random.Random(seed)
    out = [lathe([(0.12, 0), (0.24, 0.05), (0.27, 0.18), (0.2, 0.33), (0.07, 0.41), (0.06, 0.44), (0.11, 0.52), (0.09, 0.53), (0.02, 0.46)], mat, 11, scale=(s, s * r.uniform(0.8, 0.95), s), rot=(r.uniform(-7, 7), r.uniform(-7, 7), 0))]
    out.append(cyl(0.072 * s, 0.035 * s, "rope", 9, 0.01, loc=(0, 0, 0.41 * s)))
    return out


def basket():
    out = []
    for k in range(5):
        out.append(arc(0.16 + 0.017 * k, 0.185 + 0.017 * k, 0.055 * k, 0.055 * k + 0.056, 0, 360, "straw", 16, 0, 0.01))
    out.append(cyl(0.17, 0.03, "straw", 14, 0))
    out.append(tube([(-0.23, 0, 0.24), (-0.18, 0, 0.44), (0, 0, 0.52), (0.18, 0, 0.44), (0.23, 0, 0.24)], 0.017, "straw", 7))
    out.append(lathe([(0.2, 0), (0.19, 0.05), (0.1, 0.09), (0.01, 0.1)], "cloth", 9, loc=(0, 0, 0.23)))
    out.append(box((0.24, 0.2, 0.012), "cloth", 0.004, 1, loc=(0.1, -0.17, 0.2), rot=(62, 0, 20)))
    return out


def apples():
    """A picking basket, full, set down where somebody stopped."""
    r, out = random.Random(23), []
    for k in range(5):
        out.append(arc(0.17 + 0.02 * k, 0.195 + 0.02 * k, 0.055 * k, 0.055 * k + 0.056, 0, 360, "straw", 16, 0, 0.01))
    out.append(cyl(0.18, 0.03, "straw", 14, 0))
    out.append(tube([(-0.25, 0, 0.24), (-0.2, 0, 0.44), (0, 0, 0.52), (0.2, 0, 0.44), (0.25, 0, 0.24)], 0.018, "straw", 7))
    ring = [(0, 0, 0.27)] + [(0.115 * math.cos(a), 0.115 * math.sin(a), 0.25) for a in (0.3, 1.55, 2.8, 4.1, 5.3)] + [(0.2 * math.cos(a), 0.2 * math.sin(a), 0.2) for a in (0.1, 0.9, 1.7, 2.5, 3.3, 4.1, 4.9, 5.7)]
    for k, at in enumerate(ring):
        out += [xf(o, at, (r.uniform(-30, 30), r.uniform(-30, 30), 0)) for o in fruit(k % 4 != 1)]
    return out


def fruit(red=True):
    return [lathe([(0.012, 0.012), (0.05, 0), (0.066, 0.045), (0.055, 0.092), (0.012, 0.085)], "apple" if red else "apple2", 9), cyl(0.006, 0.035, "bark", 5, 0, loc=(0, 0, 0.08), rot=(8, 0, 0))]


def fallen():
    """Three that rolled out."""
    return [xf(o, at, (a, 0, 0)) for at, a, red in (((0, 0, 0), 0, True), ((0.24, 0.12, 0.03), 60, False), ((-0.13, 0.31, 0.02), -50, True)) for o in fruit(red)]


def cart():
    """A handcart with the day's picking on it."""
    out = [plank((0.24, 1.5, 0.05), (-0.36 + 0.245 * k, 0, 0.5)) for k in range(4)]
    for s in (-1, 1):
        out.append(plank((0.06, 1.55, 0.26), (s * 0.5, 0, 0.5)))
        out.append(plank((0.07, 1.3, 0.07), (s * 0.4, -1.2, 0.47), (-3, 0, 0)))
        c = (s * 0.62, 0.12, 0.42)  # wheel
        rim = arc(0.35, 0.42, -0.035, 0.035, 0, 360, "wood", 20, 0, 0.012)
        out.append(xf(rim, c, (0, 90, 0)))
        out.append(xf(cyl(0.075, 0.14, "wood", 10, 0.015, loc=(0, 0, -0.07)), c, (0, 90, 0)))
        for k in range(8):
            out.append(xf(box((0.035, 0.035, 0.33), "wood", 0.006, 1, loc=(0, 0, 0.05)), c, (k * 45, 0, 0)))
        out.append(plank((0.06, 0.06, 0.48), (s * 0.4, -0.7, 0.02), (4, 0, 0)))
    out.append(plank((1.0, 0.06, 0.26), (0, 0.74, 0.5)))
    out.append(cyl(0.03, 1.3, "iron", 8, 0, loc=(-0.65, 0.12, 0.42), rot=(0, 90, 0)))
    for x, y, turn in ((-0.23, 0.44, 20), (0.24, 0.42, 130), (-0.22, -0.08, 250), (0.23, -0.1, 70)):
        out += [xf(o, (x, y, 0.55), (0, 0, turn), 0.84) for o in apples()]
    out.append(box((0.7, 0.3, 0.09), "cloth", 0.035, 2, loc=(0.02, -0.52, 0.55), rot=(0, 1, 5)))
    out.append(box((0.71, 0.05, 0.095), "cloth2", 0.012, 1, loc=(0.02, -0.56, 0.55), rot=(0, 1, 5)))
    return out


def duck():
    """A wooden duck on wheels with a pull cord, the size of a small child's shoe but made a little larger so it reads from above."""
    out = [box((0.17, 0.32, 0.035), "wood", 0.012, loc=(0, 0, 0.07))]
    out.append(lathe([(0.02, 0), (0.09, 0.03), (0.115, 0.09), (0.09, 0.15), (0.02, 0.17)], "duck", 12, loc=(0, 0.02, 0.1), scale=(0.85, 1.3, 1)))
    out.append(lathe([(0.02, 0), (0.06, 0.03), (0.066, 0.07), (0.045, 0.11), (0.01, 0.125)], "duck", 12, loc=(0, -0.11, 0.22)))
    out.append(box((0.05, 0.09, 0.022), "bill", 0.009, loc=(0, -0.2, 0.265)))
    out.append(box((0.06, 0.1, 0.03), "duck", 0.012, loc=(0, 0.19, 0.2), rot=(35, 0, 0)))
    for sx in (-1, 1):
        for y in (-0.11, 0.11):
            out.append(cyl(0.055, 0.03, "cloth2", 12, 0.008, loc=(sx * 0.115 - 0.015, y, 0.055), rot=(0, 90, 0)))
        out.append(lathe([(0.001, 0), (0.011, 0.003), (0.001, 0.01)], "soot", 6, loc=(sx * 0.055, -0.135, 0.3), rot=(0, sx * 80, 0)))
    out.append(tube([(0, -0.16, 0.085), (0.08, -0.34, 0.02), (-0.06, -0.52, 0.015), (0.1, -0.68, 0.015)], 0.009, "rope", 5))
    return out


def letter():
    """A folded page under a stone, big enough to notice."""
    return [prism([(-0.15, -0.11), (0.15, -0.11), (0.15, 0.11), (-0.15, 0.11)], 0.006, "paper", 0, loc=(0, 0, 0.012), rot=(90, 0, 0)),
            prism([(-0.15, 0), (0.15, 0), (0.15, 0.1), (-0.15, 0.1)], 0.006, "paper", 0, loc=(0, 0.11, 0.014), rot=(52, 0, 0)),
            chisel((0.09, 0.07, 0.05), "stone", 90, 5, (0.8, 0.95), bevel=0.01, loc=(0.07, -0.05, 0.016))]


# ------------------------------------------------------------------ the keeper's place
def chair():
    """High-backed, with a blanket thrown over one arm as if somebody meant to come straight back."""
    out = [plank((0.56, 0.5, 0.055), (0, 0, 0.42), bevel=0.015)]
    for s in (-1, 1):
        out.append(plank((0.065, 0.065, 0.66), (s * 0.25, -0.21, 0)))
        out.append(plank((0.065, 0.07, 1.22), (s * 0.25, 0.22, 0), (-5, 0, 0)))
        out.append(plank((0.085, 0.52, 0.045), (s * 0.26, -0.01, 0.64)))
    for k in range(3):
        out.append(plank((0.105, 0.035, 0.6), (-0.13 + 0.13 * k, 0.265, 0.5), (-5, 0, 0)))
    out.append(plank((0.62, 0.075, 0.13), (0, 0.325, 1.1), (-5, 0, 0)))
    out.append(box((0.42, 0.4, 0.07), "cloth", 0.03, 2, loc=(0, -0.01, 0.47)))
    # blanket: over the arm and down to the ground
    out.append(tube([(0.12, 0.0, 0.56), (0.24, -0.01, 0.71), (0.33, -0.02, 0.66), (0.37, -0.04, 0.36), (0.44, -0.08, 0.06), (0.58, -0.13, 0.025)], [0.06, 0.05, 0.05, 0.06, 0.07, 0.05], "cloth2", 10, 5, 0.22, 0.1, 4))
    out.append(box((0.05, 0.34, 0.42), "cloth2", 0.022, 2, loc=(0.335, -0.02, 0.27), rot=(0, -4, 3)))
    return out


def crate():
    """Her table: a box on its end with two cups, a kettle gone cold and a row of candle ends, one for every few nights."""
    out = [plank((0.62, 0.46, 0.045), (0, 0, 0.5))]
    for s in (-1, 1):
        out.append(plank((0.045, 0.44, 0.5), (s * 0.27, 0, 0)))
        out.append(plank((0.55, 0.04, 0.14), (0, s * 0.2, 0.36)))
    out.append(plank((0.52, 0.42, 0.04), (0, 0, 0.16)))
    z = 0.545
    out += cup(-0.2, -0.13, 1.0, "clay", z) + cup(-0.08, -0.16, 1.0, "glaze", z)
    out.append(lathe([(0.075, 0), (0.1, 0.03), (0.1, 0.09), (0.055, 0.14), (0.02, 0.15), (0.018, 0.17)], "iron", 12, loc=(-0.17, 0.09, z)))
    out.append(tube([(-0.25, 0.09, z + 0.11), (-0.17, 0.09, z + 0.24), (-0.09, 0.09, z + 0.11)], 0.009, "iron", 6))
    for k in range(7):
        h = (0.05, 0.03, 0.07, 0.025, 0.04, 0.06, 0.03)[k]
        out += [cyl(0.021, h, "wax", 7, 0.005, loc=(-0.02 + 0.045 * k, 0.18, z)), cyl(0.004, 0.016, "soot", 4, 0, loc=(-0.02 + 0.045 * k, 0.18, z + h))]
    return out


def diary():
    """Open, face up, a ribbon across it."""
    out = [box((0.38, 0.25, 0.025), "leather", 0.008, 1)]
    for s in (-1, 1):
        out.append(prism([(0.002, 0.0), (s * 0.17, 0.0), (s * 0.17, 0.022), (s * 0.06, 0.045), (0.002, 0.03)], 0.225, "paper", 0, loc=(0, 0, 0.022)))
        for k in range(6):
            out.append(box((0.10 if k < 5 else 0.05, 0.007, 0.002), "ink", 0, loc=(s * 0.1 - (0.025 if k == 5 else 0), 0.075 - 0.03 * k, 0.0555), rot=(0, s * 12, 0)))
    out.append(box((0.018, 0.34, 0.004), "cloth2", 0, loc=(0.01, -0.05, 0.052)))
    return out


def hook():
    """A stand for a hand lamp. The lamp has gone with whoever carried it."""
    return [cyl(0.03, 1.5, "iron", 8, 0.006), cyl(0.13, 0.05, "iron", 10, 0.015),
            tube([(0, 0, 1.48), (0, 0, 1.64), (0.12, 0, 1.72), (0.26, 0, 1.66), (0.28, 0, 1.55), (0.23, 0, 1.52)], 0.018, "iron", 7),
            tube([(0, 0, 1.2), (0.1, 0, 1.28), (0.03, 0, 1.4)], 0.012, "iron", 6)]


# ------------------------------------------------------------------ to read
def firststone():
    """A wayside lantern built of rough stone, chest high: words cut in its foot, and above them a small open window for a light."""
    out = [chisel((1.3, 0.92, 0.26), "stone", 72, 0, bevel=0.05, nicks=12, loc=(0, 0, -0.1)),
           chisel((0.8, 0.6, 0.66), "stone", 71, 0, bevel=0.045, nicks=14, up_bias=0.4, loc=(0, 0, 0.12), rot=(0, 0, 1)),
           chisel((0.92, 0.7, 0.12), "stone", 73, 0, bevel=0.035, nicks=8, loc=(0, 0, 0.75), rot=(0, 0, -2)),
           chisel((0.74, 0.16, 0.42), "stone", 74, 0, bevel=0.03, nicks=5, loc=(0, 0.19, 0.84)),
           chisel((0.17, 0.5, 0.42), "stone", 75, 0, bevel=0.03, nicks=5, loc=(-0.29, 0, 0.84), rot=(0, 1.5, 0)),
           chisel((0.17, 0.5, 0.42), "stone", 76, 0, bevel=0.03, nicks=5, loc=(0.29, 0, 0.84), rot=(0, -1, 0)),
           chisel((1.02, 0.82, 0.2), "stone", 77, 0, bevel=0.06, nicks=14, up_bias=0.4, loc=(0, 0, 1.23), rot=(0, 1.5, 3)),
           chisel((0.6, 0.48, 0.17), "stone", 78, 0, bevel=0.05, nicks=8, up_bias=0.4, loc=(0.02, 0, 1.4), rot=(0, -2, -4))]
    y = -0.302
    def cut(w, h, x, z, a=0):
        out.append(box((w, 0.03, h), "carve", 0, loc=(x, y, z), rot=(0, a, 0)))
    for k, line in enumerate(((0.05, 0.09, 0.04, 0.1, 0.07, 0.05), (0.08, 0.05, 0.1, 0.06))):
        x = -sum(line) / 2 - 0.03 * (len(line) - 1) / 2
        for w in line:
            cut(w, 0.055, x + w / 2, 0.62 - 0.11 * k)
            x += w + 0.03
    # M and T, by a less practised hand
    for x in (-0.17, -0.05):
        cut(0.022, 0.13, x, 0.3)
    cut(0.02, 0.08, -0.138, 0.35, -38); cut(0.02, 0.08, -0.082, 0.35, 38)
    cut(0.13, 0.022, 0.12, 0.415); cut(0.022, 0.13, 0.12, 0.29)
    return out


def heights():
    """A doorpost set against the wall, notched on both edges: two children measured on it, year after year."""
    out = [plank((0.3, 0.09, 1.75), (0, 0, 0), (-5, 1, 0), bevel=0.02)]
    left, right = (0.92, 1.0, 1.07, 1.22, 1.28, 1.33, 1.37, 1.40), (0.62, 0.70, 0.79, 1.02, 1.13, 1.27, 1.41, 1.54)
    for s, marks in ((-1, left), (1, right)):
        for k, z in enumerate(marks):
            f = -0.054 + z * 0.087
            out.append(box((0.1, 0.02, 0.016), "cut", 0, loc=(s * 0.09 + 0.017 * z, f, z), rot=(-5, 1, 0)))
            if s > 0 and k > 2:  # a tiny candle beside every mark after the gap
                out.append(box((0.012, 0.02, 0.03), "cut", 0, loc=(0.012 + 0.017 * z, f, z - 0.004), rot=(-5, 1, 0)))
                out.append(box((0.014, 0.02, 0.014), "cut", 0, loc=(0.012 + 0.017 * z, f, z + 0.03), rot=(-5, 46, 0)))
    return out


def picture():
    """A child's drawing in a driftwood frame, hung by the door: a black hill, and a light in every house on it."""
    w, h, out = 0.52, 0.4, []
    for s in (-1, 1):
        out.append(plank((w + 0.1, 0.045, 0.055), (0, 0, h / 2 + s * h / 2 - 0.027), (0, s * 1.5, 0), bevel=0.01))
        out.append(plank((0.055, 0.045, h + 0.08), (s * w / 2, 0, -0.04), (0, s, 0), bevel=0.01))
    out.append(box((w, 0.012, h), "paper", 0, loc=(0, 0.01, 0)))
    hill = [(-0.25, 0.03), (0.25, 0.03), (0.25, 0.12), (0.12, 0.2), (0.02, 0.3), (-0.08, 0.29), (-0.16, 0.18), (-0.25, 0.11)]
    out.append(prism(hill, 0.006, "crayon", 0, loc=(0, 0.002, 0)))
    for x, z in ((-0.19, 0.08), (-0.1, 0.06), (-0.12, 0.15), (-0.03, 0.11), (-0.05, 0.2), (0.04, 0.17), (0.06, 0.07), (0.13, 0.13), (0.19, 0.07), (0.0, 0.25), (0.1, 0.2)):
        out.append(box((0.026, 0.006, 0.03), "yellow", 0, loc=(x, -0.003, z)))
    return out


def rag():
    """A length of washing line with a few small things still pegged to it."""
    out, n = [], 14
    pts = [(-2.2 + 4.4 * k / n, 0, 1.75 - 0.22 * math.sin(math.pi * k / n)) for k in range(n + 1)]
    out.append(tube(pts, 0.011, "rope", 5, subdiv=1))
    for s in (-1, 1):
        out.append(plank((0.09, 0.09, 1.95), (s * 2.2, 0, 0), (0, s * 3, 0)))
    def cloth(x, w, h, mat, slant=0.0):
        z = 1.75 - 0.22 * math.sin(math.pi * (x + 2.2) / 4.4)
        out.append(prism([(-w / 2, 0), (w / 2, 0), (w / 2 * 0.96, -h), (0, -h * 0.97), (-w / 2 * 0.98, -h * 1.02)], 0.02, mat, 0.006, 1, loc=(x, 0, z), rot=(slant, 0, 0)))
    cloth(-1.45, 0.62, 0.72, "cloth", 7); cloth(-0.72, 0.34, 0.42, "cloth2", 10); cloth(0.45, 0.24, 0.3, "cloth", 9); cloth(1.1, 0.5, 0.62, "blue", 6)
    return out


def build():
    reset()
    paint("stone", dark="#625a5e", mid="#8d8480", light="#b8ac9c", edge="#e0d2bc", cavity="#26202c", top="#7a6a3a", crisp_top=True, wear=0.8, wear_r=0.03, bump=0.5, ao_dist=0.4,
          cracks=0.5, strokes=0.65, pits=0.6, island=0.22, chips=0.35, chip_col="#a89c90", runs=0.35, run_col="#5a4a38", lichen=0.4, lichen_col="#c9a766")
    paint("carve", dark="#241c24", mid="#352a32", light="#4a3c40", wear=0, bump=0.2)
    paint("plaster", dark="#a08468", mid="#cbb08c", light="#e8d6b4", edge="#f6ead0", cavity="#4c3532", wear=0.4, wear_r=0.02, bump=0.35, ao_dist=0.7, cracks=0.55, chips=0.45, chip_col="#8a6a50",
          runs=0.45, run_col="#7a5a44", strokes=0.3, scale=0.9)
    paint("wood", dark="#4a3226", mid="#7a573c", light="#a88058", edge="#d8b888", cavity="#24161c", wear=0.8, wear_r=0.018, bump=0.35, ao_dist=0.28, streak=(1.2, 1.2, 1.2), strokes=0.9, runs=0.2, island=0.3)
    paint("shutter", dark="#274a50", mid="#3f7072", light="#6b9c94", edge="#c4b48e", cavity="#1a1c28", wear=0.8, wear_r=0.016, bump=0.3, ao_dist=0.25, strokes=0.6, chips=0.5, chip_col="#7a5a40", island=0.2)
    paint("shingle", dark="#4c342e", mid="#7e5a46", light="#a98468", edge="#d6b592", cavity="#20141a", top="#a8662c", crisp_top=True, wear=0.7, wear_r=0.014, bump=0.4, ao_dist=0.2, streak=(3, 0.6, 1), strokes=0.6, island=0.5)
    paint("bark", dark="#3a2822", mid="#5c4132", light="#8c6a4c", edge="#c09a6c", wear=0.5, wear_r=0.015, bump=0.6, scale=3, ao_dist=0.15, island=0.3)
    paint("dark", dark="#0f0b12", mid="#17111a", light="#241a22", wear=0)
    paint("pane", dark="#1c2030", mid="#2a3044", light="#485068", wear=0, rough=0.3)
    paint("water", dark="#28344a", mid="#3a4c62", light="#62788c", wear=0, rough=0.15)
    paint("iron", dark="#2a2830", mid="#45434c", light="#6c6a70", edge="#a8a4a0", rough=0.5, metal=0.7, wear=0.6, wear_r=0.01)
    paint("brass", dark="#6a4420", mid="#a87434", light="#dcae5c", edge="#ffe2a0", rough=0.4, metal=0.7, wear=0.6, wear_r=0.008)
    paint("clay", dark="#8a4a30", mid="#b8694a", light="#d8936c", edge="#f0c09a", wear=0.5, wear_r=0.012, ao_dist=0.12)
    paint("glaze", dark="#24585c", mid="#3c8a86", light="#78bcae", edge="#c8e8d8", wear=0.5, wear_r=0.012, ao_dist=0.12, rough=0.4)
    paint("soup", dark="#6a3a1c", mid="#8a5228", light="#a86c36", wear=0, rough=0.35)
    paint("bread", dark="#8a4e22", mid="#b87634", light="#e0aa5e", edge="#f4d49a", wear=0.5, wear_r=0.02, bump=0.5, scale=3, ao_dist=0.12)
    paint("cloth", dark="#a08c68", mid="#d0bd94", light="#eee2c0", wear=0.2, bump=0.3, scale=2, ao_dist=0.2, calm=0.4)
    paint("cloth2", dark="#6e2a2a", mid="#a3423a", light="#cc6e58", wear=0.2, bump=0.3, scale=2, ao_dist=0.2, calm=0.3)
    paint("blue", dark="#3a4a6c", mid="#5c7296", light="#92a8c0", wear=0.2, bump=0.3, scale=2, ao_dist=0.2, calm=0.3)
    paint("sack", dark="#6a5236", mid="#9a7c52", light="#c4a878", edge="#e2cca0", wear=0.3, bump=0.5, scale=2.6, ao_dist=0.2, runs=0.3, run_col="#5a4028")
    paint("leather", dark="#432820", mid="#6c4230", light="#986446", edge="#c89a70", wear=0.7, wear_r=0.014, bump=0.35, scale=2, ao_dist=0.2, scratches=0.3)
    paint("strap", dark="#2a1a18", mid="#42291f", light="#64422f", edge="#a87c54", wear=0.6, wear_r=0.01, ao_dist=0.1)
    paint("rope", dark="#6a5434", mid="#98804f", light="#c4ac76", wear=0.2, bump=0.6, scale=5, ao_dist=0.06)
    paint("straw", dark="#7a5a2c", mid="#ac8644", light="#d8b670", edge="#f0d898", wear=0.4, wear_r=0.01, bump=0.7, scale=4, ao_dist=0.1, streak=(1, 1, 4))
    paint("wax", dark="#c8b088", mid="#e8d6b0", light="#fff4d8", wear=0, bump=0.1, ao_dist=0.06, rough=0.5)
    paint("soot", dark="#120d10", mid="#1c1416", light="#2a1d1b", wear=0)
    paint("paper", dark="#d8c49a", mid="#eedfba", light="#fbf2d8", wear=0.1, bump=0.08, ao_dist=0.04, calm=0.4)
    paint("ink", dark="#32242c", mid="#443238", light="#5a444a", wear=0)
    paint("crayon", dark="#1c1a2c", mid="#2a2840", light="#454468", wear=0, bump=0.1, scale=6)
    paint("yellow", dark="#e8a820", mid="#ffc838", light="#ffe070", wear=0, bump=0)
    paint("cut", dark="#e0c492", mid="#f0d8a8", light="#fff0cc", wear=0, bump=0)
    paint("duck", dark="#b8801c", mid="#e8b030", light="#ffd868", edge="#fff0b8", wear=0.6, wear_r=0.012, ao_dist=0.08, chips=0.4, chip_col="#a87c50")
    paint("apple", dark="#8a2418", mid="#c23c26", light="#e8713c", edge="#ffc48c", wear=0.3, wear_r=0.012, ao_dist=0.08, rough=0.4)
    paint("apple2", dark="#a87a20", mid="#d8ac38", light="#f2d468", edge="#fff0b0", wear=0.3, wear_r=0.012, ao_dist=0.08, rough=0.4)
    paint("bill", dark="#a84a1c", mid="#d86a2a", light="#f09450", wear=0.4, wear_r=0.008)
    paint("leaf", dark="#8a3414", mid="#c8581c", light="#ee9038", wear=0, bump=0.1)
    paint("leaf2", dark="#9a6a18", mid="#d09a2c", light="#f0c654", wear=0, bump=0.1)
    paint("flame", dark="#ff8a2a", mid="#ffb040", light="#ffe08a", emit="#ff9a38", wear=0)
    # spaced well apart: parts that touch in the layout bake black
    kit = [("house", house()), ("table", table()), ("bench", bench()), ("stool", stool()), ("supper", supper()), ("cleared", cleared()),
           ("candle", candle(0, 0, 0, 0.05)), ("candle_lit", lit_candle(0, 0, 0, 0.24)), ("sack0", sack(1)), ("sack1", sack(2, 0.8, "cloth2")), ("sack2", sack(3, 1.15)),
           ("basket", basket()), ("apples", apples()), ("fallen", fallen()), ("cart", cart()), ("duck", duck()), ("letter", letter()), ("chair", chair()), ("crate", crate()), ("diary", diary()),
           ("hook", hook()), ("firststone", firststone()), ("heights", heights()), ("picture", picture()), ("rag", rag())]
    out, x = [], 0.0
    for n, parts in kit:
        lo = min(v.co.x for p in parts for v in p.data.vertices)
        hi = max(v.co.x for p in parts for v in p.data.vertices)
        out.append(group(n, parts, (x - lo, 0, 0)))
        x += hi - lo + 1.0
    return out


if __name__ == "__main__":
    draft, prev = args()
    o = build()
    if prev:
        # laid out in rows, so that small things can be seen
        rows = [["house", "rag", "firststone", "heights"], ["table", "bench", "stool", "cart", "chair", "crate", "hook"], ["sack0", "sack1", "sack2", "basket", "apples", "fallen", "duck", "supper", "cleared", "diary", "picture", "letter", "candle", "candle_lit"]]
        by = {b.name: b for b in o}
        for k, row in enumerate(rows):
            x = -5.5
            for n in row:
                xs = [v.co.x for v in by[n].data.vertices]
                by[n].location = (x - min(xs), -2.6 * k, 0)
                x += max(xs) - min(xs) + 0.45
        preview("traces", o, prev, cam=(0, -17, 13), look=(0, -1.6, 0.6), fov=44, res=(1700, 1100), spp=14)
    else:
        bake("traces", o, 2048, spp=5, emissive=True, draft=draft)
